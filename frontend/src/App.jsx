import { languages, LanguageContext } from './languages';
import { prepareTranslation, useTranslations } from './useTranslations';
import { publicSiteConfig, useGoogleAnalytics } from './services/googleAnalytics';
import React, { Suspense, lazy, useState, useEffect, useCallback, useRef } from 'react';
import { ArrowLeft, ArrowUp, Shield } from 'lucide-react';
import {
  fetchFeed,
  fetchArticleBySlug,
  fetchTaxonomy,
  fetchSystemStats,
  likeArticle,
  unlikeArticle,
  getReaderSession,
  logoutReader,
} from './services/api';
import { SAMPLE_STORIES } from './data/pitchsideData';
import Navbar from './components/pitchside/Navbar';
import Hero from './components/pitchside/Hero';
import CatalogGrid from './components/pitchside/CatalogGrid';
import NewsletterFooter from './components/pitchside/NewsletterFooter';
import ShareModal from './components/pitchside/ShareModal';
import ReaderLoginModal from './components/pitchside/ReaderLoginModal';
import GameBlocksSection from './components/pitchside/GameBlocksSection';
import BrandLoader from './components/BrandLoader';
import PrivacyPolicyPage from './components/PrivacyPolicyPage';
import TrustPage from './components/TrustPage';
import RequestSourcePage from './components/RequestSourcePage';
import CookieConsentBanner from './components/CookieConsentBanner';
import AdBanner, { AdsProvider } from './components/AdBanner';
const ArticleDetail = lazy(() => import('./components/ArticleDetail'));
const AdminPortal = lazy(() => import('./components/AdminPortal'));
import { ArticleDetailSkeleton, ApiErrorState } from './components/Skeletons';

function isAdminHost() {
  if (typeof window === 'undefined') return false;
  return window.location.hostname.toLowerCase() === 'admin.worldgame.in';
}

function parseRoute(pathname) {
  if (isAdminHost()) {
    return { view: 'admin', slug: null };
  }
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/admin' || clean.startsWith('/admin/')) {
    return { view: 'not-found', slug: null };
  }
  if (clean === '/catalog' || clean.startsWith('/catalog/')) {
    return { view: 'catalog', slug: null };
  }
  if (clean === '/privacy-policy' || clean === '/privacy') {
    return { view: 'privacy', slug: null };
  }
  if (clean === '/request-source') {
    return { view: 'request-source', slug: null };
  }
  const trustMatch = clean.match(/^\/(editorial-policy|corrections|terms|disclaimer|grievance|credits)$/);
  if (trustMatch) {
    return { view: 'trust', slug: trustMatch[1] };
  }
  if (clean.startsWith('/article/')) {
    const slug = decodeURIComponent(clean.replace('/article/', ''));
    return { view: 'article', slug };
  }
  return { view: 'home', slug: null };
}

export default function App() {
  const [route, setRoute] = useState(() => parseRoute(window.location.pathname));
  const setAnalyticsConsent = useGoogleAnalytics(route);
  const [cookieBannerOpen, setCookieBannerOpen] = useState(() => {
    try {
      return !localStorage.getItem('wg_cookie_consent');
    } catch {
      return false;
    }
  });
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('wg_theme') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  useEffect(() => {
    if (route.view === 'admin') return;
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('wg_theme', theme);
    } catch {
      // ignore
    }
  }, [theme, route.view]);

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  // Taxonomy & Filters (Playbooks & Game News only)
  const feedRequest = useRef(0);
  const [categories, setCategories] = useState([]);
  const [subcategories, setSubcategories] = useState({});
  const [subcategory, setSubcategory] = useState('');
  const [regions, setRegions] = useState([]);
  const [selectedType, setSelectedType] = useState('All'); // All | PLAYBOOK | NEWS
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedRegion, setSelectedRegion] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');

  // Live Feed State
  const [articles, setArticles] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [catalogPage, setCatalogPage] = useState(1);
  const [feedLoading, setFeedLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  // Article Detail & Admin Stats
  const [activeArticle, setActiveArticle] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [stats, setStats] = useState(null);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [shareTarget, setShareTarget] = useState(null);
  const [reader, setReader] = useState(null);
  const [readerLoginOpen, setReaderLoginOpen] = useState(false);
  const [likedMap, setLikedMap] = useState(() => {
    const map = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('wg_liked_') && localStorage.getItem(k) === '1') {
        map[k.replace('wg_liked_', '')] = true;
      }
    }
    return map;
  });
  const catalogRef = useRef(null);

  const handleToggleLike = async (art) => {
    if (!art?.id) return;
    const isLiked = Boolean(likedMap[art.id]);
    try {
      const res = isLiked ? await unlikeArticle(art.id) : await likeArticle(art.id);
      const nextLikes = res?.likes_count ?? (isLiked ? Math.max(0, (art.likes_count ?? 0) - 1) : (art.likes_count ?? 0) + 1);
      setLikedMap((prev) => {
        const next = { ...prev, [art.id]: !isLiked };
        if (isLiked) localStorage.removeItem(`wg_liked_${art.id}`);
        else localStorage.setItem(`wg_liked_${art.id}`, '1');
        return next;
      });
      setArticles((prev) => prev.map((a) => (a.id === art.id ? { ...a, likes_count: nextLikes } : a)));
    } catch {
      // ignore transient errors
    }
  };

  const handleSharedUpdate = (articleId, nextShares) => {
    setArticles((prev) => prev.map((a) => (a.id === articleId ? { ...a, shares_count: nextShares } : a)));
  };

  useEffect(() => {
    getReaderSession().then(setReader).catch(() => {});
  }, []);

  const handleReaderLogin = useCallback((user) => {
    setReader(user);
    setReaderLoginOpen(false);
  }, []);

  const handleReaderLogout = useCallback(async () => {
    await logoutReader();
    setReader(null);
  }, []);

  useEffect(() => {
    const onScroll = () => setShowScrollTop((window.scrollY || 0) > 360);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onPopState = () => setRoute(parseRoute(window.location.pathname));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((path) => {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setRoute(parseRoute(path));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Load Categories, Regions & Overview Stats
  useEffect(() => {
    fetchTaxonomy()
      .then((tax) => {
        if (tax?.categories) {
          setCategories(tax.categories);
          setSubcategories(tax.subcategories || {});
        }
        if (tax?.regions) setRegions(tax.regions);
      })
      .catch(() => {});

    fetchSystemStats()
      .then((st) => setStats(st))
      .catch(() => {});
  }, [route.view]);

  // Reset catalog page to 1 when filters change
  useEffect(() => {
    setCatalogPage(1);
  }, [selectedCategory, subcategory, selectedRegion, selectedType, appliedSearch]);

  // Load Playbooks & Game News Feed
  const loadFeed = useCallback(async ({ offset = 0, limit = 30, append = false } = {}) => {
    const requestId = ++feedRequest.current;
    if (append) setLoadingMore(true);
    else setFeedLoading(true);

    try {
      const res = await fetchFeed({
        category: selectedCategory, subcategory,
        region: selectedRegion,
        articleType: selectedType,
        search: appliedSearch,
        limit,
        offset,
      });
      if (requestId !== feedRequest.current) return;
      const list = Array.isArray(res?.articles) ? res.articles : [];
      setTotalCount(res?.total ?? list.length);
      setArticles((prev) => (append ? [...prev, ...list] : list));
    } catch {
      if (requestId !== feedRequest.current) return;
      if (!append) {
        // Fallback to sample stories only if backend is unreachable
        const fallback = selectedCategory !== 'All' ? [] : SAMPLE_STORIES.map((s) => ({
          ...s,
          article_type: 'NEWS',
          category: s.sport || s.category,
          primary_image_url: s.image,
          origin_country: 'Global',
        }));
        setArticles(fallback);
        setTotalCount(fallback.length);
      }
    } finally {
      if (requestId === feedRequest.current) {
        setFeedLoading(false);
        setLoadingMore(false);
      }
    }
  }, [selectedCategory, subcategory, selectedRegion, selectedType, appliedSearch]);

  useEffect(() => {
    if (route.view === 'catalog') {
      loadFeed({ offset: (catalogPage - 1) * 100, limit: 100, append: false });
    } else if (route.view === 'home') {
      loadFeed({ offset: 0, limit: 30, append: false });
    }
  }, [route.view, catalogPage, loadFeed]);

  // Article Detail loader
  const loadArticleDetail = useCallback(
    async (slug) => {
      if (!slug) return;
      const cached = articles.find((a) => a.slug === slug);
      if (cached && cached.content) {
        setActiveArticle(cached);
        setDetailError('');
        setDetailLoading(false);
        return;
      }

      setDetailLoading(true);
      setDetailError('');
      try {
        const full = await fetchArticleBySlug(slug);
        setActiveArticle(full);
      } catch (err) {
        const sampleMatch = SAMPLE_STORIES.find((s) => s.slug === slug);
        if (sampleMatch) {
          setActiveArticle({
            ...sampleMatch,
            content: `## ${sampleMatch.title}\n\n${sampleMatch.summary}`,
            origin_country: 'Global',
            origin_region: sampleMatch.sport,
            article_type: 'NEWS',
            score: 9.2,
            image_url: sampleMatch.image,
          });
        } else {
          setDetailError(err.message || 'Story could not be loaded.');
          setActiveArticle(null);
        }
      } finally {
        setDetailLoading(false);
      }
    },
    [articles]
  );

  useEffect(() => {
    if (route.view === 'article' && route.slug) {
      loadArticleDetail(route.slug);
    }
  }, [route.view, route.slug, loadArticleDetail]);

  const loadStats = useCallback(async () => {
    try {
      const data = await fetchSystemStats();
      setStats(data);
    } catch {
      // handled inside AdminPortal
    }
  }, []);

  useEffect(() => {
    if (route.view === 'admin') {
      loadStats();
      const interval = setInterval(loadStats, 5000);
      return () => clearInterval(interval);
    }
  }, [route.view, loadStats]);

  const openStory = (story) => {
    if (!story?.slug) return;
    navigate(`/article/${encodeURIComponent(story.slug)}`);
  };

  const resetAllFilters = () => {
    setSelectedType('All');
    setSelectedCategory('All');
    setSubcategory('');
    setSelectedRegion('All');
    setSearchQuery('');
    setAppliedSearch('');
    navigate('/');
  };

  const [preference, setPreference] = useState(() => {
    try {
      const value = localStorage.getItem('wg-language');
      if (Object.hasOwn(languages, value)) return value;
    } catch {}
    return 'en';
  });
  const [menuCodes, setMenuCodes] = useState(null);
  useEffect(() => {
    if (route.view !== 'admin') publicSiteConfig().then(config => {
      if (Array.isArray(config?.enabledLanguages)) setMenuCodes(['en', ...config.enabledLanguages]);
    });
  }, [route.view]);
  const language = route.view === 'admin' || (menuCodes && !menuCodes.includes(preference)) ? 'en' : preference;
  const labels = languages[language];
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = ['ar', 'ur'].includes(language) ? 'rtl' : 'ltr';
  }, [language]);
  const { localize, message, retry } = useTranslations(language, route, articles, activeArticle);

  // Admin Console Route (only on admin.worldgame.in)
  if (route.view === 'admin') {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#0B0E17] flex items-center justify-center"><BrandLoader label="Loading World Game Admin…" /></div>}>
        <AdminPortal
          stats={stats}
          onRefreshStats={loadStats}
          onBackToSite={() => {
            if (isAdminHost()) {
              window.location.href = 'https://worldgame.in/';
            } else {
              navigate('/');
            }
          }}
        />
      </Suspense>
    );
  }

  if (route.view === 'not-found') {
    return (
      <div className="min-h-screen bg-[#0B0E17] text-[#E6E8F0] flex flex-col items-center justify-center p-6 text-center space-y-4">
        <h1 className="font-display text-3xl font-bold">404 — Page Not Found</h1>
        <p className="text-sm text-[#8A91A8]">The page you requested does not exist on this domain.</p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="px-5 py-2.5 rounded-[12px] bg-[#7C3AED] text-white text-sm font-semibold cursor-pointer"
        >
          Return to World Game
        </button>
      </div>
    );
  }

  const isFiltered =
    selectedType !== 'All' ||
    selectedCategory !== 'All' ||
    selectedRegion !== 'All' ||
    Boolean(appliedSearch);

  const localizedArticles = articles.map(localize);
  const frontPage = localizedArticles.slice(0, 13);
  const featuredArticle = frontPage.find(article => article.primary_image_url || article.image_url || article.image)
    || frontPage[0] || null;
  const homeGridArticles = frontPage.filter(article => article !== featuredArticle);
  const playbookCount =
    stats?.total_playbooks ??
    stats?.published_playbooks ??
    articles.filter((a) => a.article_type !== 'NEWS').length;
  const newsCount =
    stats?.total_news ??
    stats?.published_news ??
    articles.filter((a) => a.article_type === 'NEWS').length;

  const catalogHeading = isFiltered
    ? [
        selectedType === 'PLAYBOOK' ? labels.PLAYBOOK : selectedType === 'NEWS' ? labels.breaking : null,
        selectedCategory !== 'All' ? labels.category(selectedCategory, selectedCategory) : null,
        subcategory ? labels.category(subcategory, subcategory) : null,
        selectedRegion !== 'All' ? selectedRegion : null,
        appliedSearch ? `"${appliedSearch}"` : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : labels.catalog;

  return (
    <LanguageContext.Provider value={language}>
      <AdsProvider>
    <div className="min-h-screen flex flex-col">
      <Navbar
        menuCodes={menuCodes}
        language={language}
        onLanguage={value => {
          prepareTranslation(value);
          setPreference(value);
          try { localStorage.setItem('wg-language', value); } catch {}
        }}
        selectedType={selectedType}
        onSelectType={(tp) => {
          setSelectedType(tp);
          if (route.view !== 'home') navigate('/');
        }}
        categories={categories}
        regions={regions}
        selectedCategory={selectedCategory}
        subcategories={subcategories}
        selectedChild={subcategory}
        onSelectCategory={(cat, child) => {
          window.scrollTo({ top: 0, behavior: 'smooth' });
          setSelectedCategory(cat);
          setSubcategory(child);
          if (route.view !== 'home') navigate('/');
        }}
        selectedRegion={selectedRegion}
        onSelectRegion={(reg) => {
          setSelectedRegion(reg);
          if (route.view !== 'home') navigate('/');
        }}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        onSearchSubmit={() => {
          setAppliedSearch(searchQuery.trim());
          if (route.view !== 'home') navigate('/');
          catalogRef.current?.scrollIntoView({ behavior: 'smooth' });
        }}
        onGoHome={resetAllFilters}
        reader={reader}
        onOpenLogin={() => setReaderLoginOpen(true)}
        onLogoutReader={handleReaderLogout}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      {message && <p role="status" className={route.view === 'article'
        ? 'fixed bottom-5 left-1/2 -translate-x-1/2 z-40 w-max max-w-[90vw] rounded-xl bg-[#191d30] text-white px-4 py-3 text-center text-sm shadow-lg'
        : 'text-center py-2 text-sm text-[var(--wg-muted)]'}>
        {labels[message]}
        {route.view === 'article' && message === 'unavailable' && (
          <button type="button" className="ms-3 underline" onClick={() => {
            prepareTranslation(language);
            retry();
          }}>↻ {labels.name}</button>
        )}
      </p>}
      <AdBanner slot="header" />

      {route.view === 'privacy' ? (
        <PrivacyPolicyPage onBack={() => navigate('/')} />
      ) : route.view === 'request-source' ? (
        <RequestSourcePage onBack={() => navigate('/')} />
      ) : route.view === 'trust' ? (
        <TrustPage pageKey={route.slug} onBack={() => navigate('/')} />
      ) : route.view === 'article' ? (
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-20">
          {detailLoading ? (
            <BrandLoader label="Loading article…" />
          ) : detailError ? (
            <ApiErrorState message={detailError} onRetry={() => loadArticleDetail(route.slug)} />
          ) : (
            <Suspense fallback={<BrandLoader label="Loading article…" />}>
              <ArticleDetail
                article={localize(activeArticle)}
                onBack={() => navigate('/')}
                onSelectArticle={openStory}
              />
            </Suspense>
          )}
        </main>
      ) : route.view === 'catalog' ? (
        <main className="flex-1 pt-6 pb-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-2">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 rounded-[12px] wg-surface text-sm font-semibold hover:border-[#7C3AED] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-[#7C3AED]" />
              <span>{labels.home}</span>
            </button>
          </div>

          <CatalogGrid
            articles={localizedArticles}
            totalCount={totalCount}
            loading={feedLoading || loadingMore}
            currentPage={catalogPage}
            pageSize={100}
            onPageChange={(nextPage) => {
              setCatalogPage(nextPage);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onSelectArticle={openStory}
            onToggleLike={handleToggleLike}
            onOpenShare={(art) => setShareTarget(art)}
            likedMap={likedMap}
            heading={catalogHeading}
          />
        </main>
      ) : (
        <main className="flex-1">
          <Hero
            featuredArticle={featuredArticle}
            totalCount={stats?.total_articles ?? stats?.published_count ?? totalCount}
            playbookCount={playbookCount}
            newsCount={newsCount}
            categoriesCount={categories.length || 12}
            onOpenFeatured={openStory}
            onBrowseAll={() => navigate('/catalog')}
          />

          <div ref={catalogRef}>
            {(!featuredArticle || homeGridArticles.length > 0) && <CatalogGrid
              articles={homeGridArticles}
              totalCount={totalCount}
              loading={feedLoading}
              hasMore={totalCount > homeGridArticles.length + 1}
              onViewMore={totalCount > homeGridArticles.length + 1 ? () => navigate('/catalog') : undefined}
              onSelectArticle={openStory}
              onToggleLike={handleToggleLike}
              onOpenShare={(art) => setShareTarget(art)}
              likedMap={likedMap}
              heading={catalogHeading}
            />}
          </div>

          <GameBlocksSection
            articles={localizedArticles}
            onSelectArticle={openStory}
            onQuickSearch={(q) => {
              setSearchQuery(q);
              setAppliedSearch(q);
              catalogRef.current?.scrollIntoView({ behavior: 'smooth' });
            }}
          />
        </main>
      )}

      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Scroll back to top"
          title="Back to top"
          className="fixed bottom-20 md:bottom-6 right-5 z-40 w-11 h-11 rounded-full bg-[#7C3AED] hover:brightness-110 text-white shadow-lg flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
      )}

      <AdBanner slot="footer" />

      <NewsletterFooter
        categories={categories}
        onSelectCategory={(cat) => {
          window.scrollTo({ top: 0, behavior: 'smooth' });
          setSelectedCategory(cat);
          setSubcategory('');
          navigate('/catalog');
        }}
        onOpenAll={() => navigate('/catalog')}
        onGoHome={resetAllFilters}
        onOpenPrivacy={() => navigate('/privacy-policy')}
        onNavigatePage={(p) => navigate(p)}
        onOpenCookieSettings={() => setCookieBannerOpen(true)}
        theme={theme}
      />

      <CookieConsentBanner
        open={cookieBannerOpen}
        onAcceptAll={() => {
          setAnalyticsConsent(true);
          try { localStorage.setItem('wg_cookie_consent', 'all'); } catch {}
          setCookieBannerOpen(false);
        }}
        onNecessaryOnly={() => {
          setAnalyticsConsent(false);
          try { localStorage.setItem('wg_cookie_consent', 'necessary'); } catch {}
          setCookieBannerOpen(false);
        }}
      />

      {shareTarget && (
        <ShareModal
          article={shareTarget}
          onClose={() => setShareTarget(null)}
          onShared={handleSharedUpdate}
        />
      )}

      <ReaderLoginModal
        open={readerLoginOpen}
        onClose={() => setReaderLoginOpen(false)}
        onSuccess={handleReaderLogin}
      />
    </div>
      </AdsProvider>
    </LanguageContext.Provider>
  );
}
