import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Clock, Lock } from 'lucide-react';
import { CATEGORY_CONFIG } from '../utils/sportsIcons';
import PlaybookModal from './PlaybookModal';
import BrandLoader from './BrandLoader';
import AdminShell from '../admin/AdminShell';
import DashboardPage from '../admin/pages/DashboardPage';
const ArticlesPage = lazy(() => import('../admin/pages/ArticlesPage'));
const GeneratePage = lazy(() => import('../admin/pages/GeneratePage'));
const CategoriesPage = lazy(() => import('../admin/pages/CategoriesPage'));
const MediaPage = lazy(() => import('../admin/pages/MediaPage'));
const PipelinePage = lazy(() => import('../admin/pages/PipelinePage'));
const AnalyticsPage = lazy(() => import('../admin/pages/AnalyticsPage'));
const SourceRequestsPage = lazy(() => import('../admin/pages/SourceRequestsPage'));
const SettingsPage = lazy(() => import('../admin/pages/SettingsPage'));
const UsersPage = lazy(() => import('../admin/pages/UsersPage'));
import { adminMockService } from '../admin/api/adminMockService';
import { apiUrl } from '../config';
import {
  getAuthLockoutStatus,
  loginAdmin,
  getAdminComments,
  setCommentVisibility,
  deleteAdminComment,
  getTrafficAnalytics,
} from '../services/api';

const ADMIN_SESSION_TTL_MS = 15 * 24 * 60 * 60 * 1000;
const ADMIN_THEME_KEY = 'wg_admin_theme';

export default function AdminPortal({ stats, onRefreshStats, onBackToSite }) {
  const [token, setToken] = useState(() => {
    try {
      const savedToken = localStorage.getItem('worldgames_admin_token');
      const loginAt = Number(localStorage.getItem('worldgames_admin_login_at') || 0);
      if (savedToken && loginAt > 0 && Date.now() - loginAt < ADMIN_SESSION_TTL_MS) {
        return savedToken;
      }
      localStorage.removeItem('worldgames_admin_token');
      localStorage.removeItem('worldgames_admin_login_at');
    } catch {
      // ignore
    }
    return '';
  });
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [lockSeconds, setLockSeconds] = useState(0);

  const [adminTheme, setAdminTheme] = useState(() => {
    try {
      return localStorage.getItem(ADMIN_THEME_KEY) === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const [activeTab, setActiveTab] = useState('dashboard');

  const [articles, setArticles] = useState([]);
  const [totalArticlesCount, setTotalArticlesCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [comments, setComments] = useState([]);
  const [trafficData, setTrafficData] = useState(null);
  const [automationStatus, setAutomationStatus] = useState(null);
  const [toggling, setToggling] = useState(false);
  const [previewArticle, setPreviewArticle] = useState(null);

  const categories = useMemo(() => Object.keys(CATEGORY_CONFIG || {}), []);

  useEffect(() => {
    if (token) return undefined;
    getAuthLockoutStatus()
      .then((res) => {
        if (res?.locked && res?.retry_after > 0) setLockSeconds(res.retry_after);
      })
      .catch(() => {});
  }, [token]);

  useEffect(() => {
    if (lockSeconds <= 0) return undefined;
    const t = setInterval(() => setLockSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [lockSeconds > 0]);

  const [trafficRange, setTrafficRange] = useState({ days: 30 });
  const [trafficRefresh, setTrafficRefresh] = useState(0);
  const [trafficError, setTrafficError] = useState(false);
  useEffect(() => {
    if (activeTab !== 'analytics') setTrafficRange({ days: 30 });
  }, [activeTab]);

  useEffect(() => {
    setTrafficData(null);
    setTrafficError(false);
    if (!token || !['analytics', 'dashboard'].includes(activeTab)) return;
    let cancelled = false;
    let timer;
    const load = async () => {
      try {
        const { days, start, end } = trafficRange;
        const data = await getTrafficAnalytics(token, days, 200, start, end);
        if (!cancelled) {
          setTrafficData(data);
          setTrafficError(false);
        }
      } catch {
        if (!cancelled) {
          setTrafficData(null);
          setTrafficError(true);
        }
      }
      if (!cancelled) timer = setTimeout(load, 25000);
    };
    load();
    return () => { cancelled = true; clearTimeout(timer); };
  }, [token, activeTab, trafficRange, trafficRefresh]);

  const loadAll = useCallback(async ({ silent = false } = {}) => {
    if (!token) return;
    if (!silent) setLoading(true);
    try {
      const headers = { Authorization: `Bearer ${token}` };

      const [firstRes, revRes, autoRes, cmts] = await Promise.all([
        fetch(apiUrl('/api/v1/articles?limit=100&offset=0'), { headers }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch(apiUrl('/api/v1/publish/review-queue?limit=100&offset=0'), { headers }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch(apiUrl('/api/v1/automation/status'), { headers }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        getAdminComments(token).catch(() => []),
      ]);

      const firstRows = Array.isArray(firstRes?.articles) ? firstRes.articles : Array.isArray(firstRes) ? firstRes : [];
      const total = Number(firstRes?.total ?? firstRows.length);
      const revRows = (Array.isArray(revRes?.articles) ? revRes.articles : []).map((item) => ({
        ...item,
        status: item.status || 'IN_REVIEW',
      }));
      if (total > 0) setTotalArticlesCount(total);

      const mergeItems = (existing, incoming) => {
        const byId = new Map(existing.map((a) => [a.id, a]));
        for (const item of incoming) {
          if (item && item.id != null) byId.set(item.id, item);
        }
        return Array.from(byId.values());
      };

      setArticles((prev) => (silent ? mergeItems(prev, [...firstRows, ...revRows]) : mergeItems([], [...firstRows, ...revRows])));
      if (autoRes) setAutomationStatus(autoRes);
      setComments(Array.isArray(cmts) ? cmts : cmts?.comments || []);

      if (!silent && total > firstRows.length) {
        (async () => {
          const offsets = [];
          for (let off = firstRows.length; off < Math.min(total, 5000); off += 100) {
            offsets.push(off);
          }
          for (let i = 0; i < offsets.length; i += 4) {
            const chunk = offsets.slice(i, i + 4);
            const pages = await Promise.all(
              chunk.map((off) =>
                fetch(apiUrl(`/api/v1/articles?limit=100&offset=${off}`), { headers })
                  .then((r) => (r.ok ? r.json() : null))
                  .catch(() => null)
              )
            );
            const batch = pages.flatMap((p) => (Array.isArray(p?.articles) ? p.articles : []));
            if (batch.length) {
              setArticles((prev) => mergeItems(prev, batch));
            }
          }
        })();
      }
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!token) return undefined;
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadAll({ silent: true });
      }
    }, 25000);
    return () => clearInterval(id);
  }, [token, loadAll]);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (lockSeconds > 0) return;
    setAuthError('');
    try {
      const res = await loginAdmin(username.trim(), password);
      if (res?.token) {
        localStorage.setItem('worldgames_admin_token', res.token);
        localStorage.setItem('worldgames_admin_login_at', String(Date.now()));
        setToken(res.token);
      }
    } catch (err) {
      if (err?.retryAfter > 0) setLockSeconds(err.retryAfter);
      setAuthError(err?.message || 'Invalid credentials');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('worldgames_admin_token');
    localStorage.removeItem('worldgames_admin_login_at');
    setToken('');
  };

  const toggleTheme = () => {
    setAdminTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem(ADMIN_THEME_KEY, next);
      } catch {
        // ignore
      }
      return next;
    });
  };

  const publishedToday = useMemo(() => {
    const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
    return articles.filter((a) => {
      if (a.status !== 'PUBLISHED' || !a.published_at) return false;
      const d = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(a.published_at));
      return d === todayStr;
    }).length;
  }, [articles]);

  const extra = useMemo(() => adminMockService.getDashboardExtra(articles), [articles]);

  if (!token) {
    return (
      <div className="min-h-screen bg-[#0B0E17] text-[#E6E8F0] flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-[12px] border border-[#E6E8F0]/15 bg-[#151A28] p-6 sm:p-8 shadow-2xl space-y-6">
          <div className="text-center space-y-3">
            <div className="flex justify-center">
              <img src="/brand/logo-dark-transparent.svg" alt="World Game" className="h-9 w-auto" />
            </div>
            <h1 className="font-display text-xl font-bold">World Game Admin</h1>
            <p className="text-xs text-[#8A91A8]">Editorial, Pipeline &amp; Analytics Desk</p>
          </div>

          {lockSeconds > 0 && (
            <div className="p-3 rounded-[12px] bg-amber-500/15 border border-amber-400/40 text-amber-200 text-xs flex items-center justify-between">
              <span className="inline-flex items-center gap-2"><Clock className="w-4 h-4" /> Locked</span>
              <span className="font-mono font-bold">{lockSeconds}s</span>
            </div>
          )}

          {authError && lockSeconds <= 0 && (
            <div className="p-3 rounded-[12px] bg-red-500/15 border border-red-400/40 text-red-200 text-xs">{authError}</div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <input
              type="text"
              value={username}
              disabled={lockSeconds > 0}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Admin username"
              className="h-11 w-full rounded-[12px] border border-[#E6E8F0]/15 bg-[#0B0E17] px-3.5 text-sm outline-none"
              required
            />
            <input
              type="password"
              value={password}
              disabled={lockSeconds > 0}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Admin password"
              className="h-11 w-full rounded-[12px] border border-[#E6E8F0]/15 bg-[#0B0E17] px-3.5 text-sm outline-none"
              required
            />
            <button
              type="submit"
              disabled={lockSeconds > 0}
              className="w-full h-11 rounded-[12px] bg-[#7C3AED] hover:brightness-110 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Lock className="w-4 h-4" /> Sign In
            </button>
          </form>

          {onBackToSite && (
            <div className="text-center">
              <button type="button" onClick={onBackToSite} className="text-xs font-semibold text-[#A3E635] hover:underline inline-flex items-center gap-1.5 cursor-pointer">
                <ArrowLeft className="w-3.5 h-3.5" /> Return to World Game
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      <AdminShell
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        adminTheme={adminTheme}
        onToggleTheme={toggleTheme}
        onExitToPublic={onBackToSite}
        onLogout={handleLogout}
        publishedToday={publishedToday}
        dailyTarget={200}
        alerts={extra.alerts}
        activities={[]}
        articles={articles}
        categories={categories}
        onSelectArticle={(a) => setPreviewArticle(a)}
      >
        {loading && articles.length === 0 ? (
          <BrandLoader label="Loading World Game Admin…" className="py-24" />
        ) : (
          <Suspense fallback={<BrandLoader label="Loading section…" className="py-16" />}>
            {activeTab === 'dashboard' ? (
              <DashboardPage trafficError={trafficError} articles={articles} totalArticlesCount={totalArticlesCount} trafficData={trafficData} automationStatus={automationStatus} />
            ) : activeTab === 'articles' ? (
              <ArticlesPage
                articles={articles}
                categories={categories}
                comments={comments}
                onPreviewArticle={(a) => setPreviewArticle(a)}
                onPublishArticle={async (id) => {
                  const res = await fetch(apiUrl('/api/v1/publish/batch'), {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                    body: JSON.stringify({ article_ids: [id] }),
                  });
                  if (res.status === 401) {
                    handleLogout();
                    throw new Error('Session expired. Please sign in again.');
                  }
                  if (!res.ok) {
                    const err = await res.json().catch(() => ({}));
                    throw new Error(err.detail || `Failed to publish article (HTTP ${res.status})`);
                  }
                  const nowIso = new Date().toISOString();
                  setArticles((prev) => prev.map((a) => (a.id === id ? { ...a, status: 'PUBLISHED', published_at: a.published_at || nowIso } : a)));
                  await loadAll({ silent: true });
                  onRefreshStats?.();
                }}
                onBatchPublish={async (ids) => {
                  if (!Array.isArray(ids) || ids.length === 0) return;
                  const res = await fetch(apiUrl('/api/v1/publish/batch'), {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                    body: JSON.stringify({ article_ids: ids }),
                  });
                  if (res.status === 401) {
                    handleLogout();
                    throw new Error('Session expired. Please sign in again.');
                  }
                  if (!res.ok) {
                    const err = await res.json().catch(() => ({}));
                    throw new Error(err.detail || `Failed to publish articles (HTTP ${res.status})`);
                  }
                  const idSet = new Set(ids);
                  const nowIso = new Date().toISOString();
                  setArticles((prev) => prev.map((a) => (idSet.has(a.id) ? { ...a, status: 'PUBLISHED', published_at: a.published_at || nowIso } : a)));
                  await loadAll({ silent: true });
                  onRefreshStats?.();
                }}
                onDeleteArticle={async (id) => {
                  await fetch(apiUrl(`/api/v1/articles/${id}`), {
                    method: 'DELETE',
                    headers: { Authorization: `Bearer ${token}` },
                  });
                  loadAll({ silent: true });
                }}
                onToggleCommentVisibility={async (id, curHidden) => {
                  await setCommentVisibility(token, id, curHidden);
                  loadAll({ silent: true });
                }}
                onDeleteComment={async (id) => {
                  await deleteAdminComment(token, id);
                  loadAll({ silent: true });
                }}
                onRefresh={() => loadAll({ silent: true })}
              />
            ) : activeTab === 'generate' ? (
              <GeneratePage
                categories={categories}
                onTriggerGenerate={async ({ brief, category }) => {
                  await fetch(apiUrl('/api/v1/workflow/run'), {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                    body: JSON.stringify({ name: brief, category, article_type: 'PLAYBOOK' }),
                  });
                  loadAll({ silent: true });
                }}
              />
            ) : activeTab === 'categories' ? (
              <CategoriesPage initialCategories={categories} />
            ) : activeTab === 'media' ? (
              <MediaPage articles={articles} />
            ) : activeTab === 'pipeline' ? (
              <PipelinePage
                automationStatus={automationStatus}
                toggling={toggling}
                onToggleAutopilot={async () => {
                  setToggling(true);
                  try {
                    const isRunning = Boolean(automationStatus?.is_running);
                    const ep = isRunning ? '/api/v1/automation/stop' : '/api/v1/automation/start';
                    const res = await fetch(apiUrl(ep), {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                      ...(isRunning ? {} : { body: JSON.stringify({ interval_seconds: 300 }) }),
                    }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
                    if (res && typeof res.is_running === 'boolean') {
                      setAutomationStatus(res);
                    } else if (res?.automation && typeof res.automation.is_running === 'boolean') {
                      setAutomationStatus(res.automation);
                    } else {
                      setAutomationStatus((prev) => ({ ...(prev || {}), is_running: !isRunning }));
                    }
                    loadAll({ silent: true });
                  } finally {
                    setToggling(false);
                  }
                }}
                onTriggerSingle={async () => {
                  await fetch(apiUrl('/api/v1/workflow/run'), {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                    body: JSON.stringify({ article_type: 'PLAYBOOK' }),
                  }).catch(() => {});
                  setTimeout(() => loadAll({ silent: true }), 2500);
                }}
              />
            ) : activeTab === 'analytics' ? (
              <AnalyticsPage
                trafficData={trafficData}
                articles={articles}
                trafficError={trafficError}
                onRefresh={() => setTrafficRefresh(n => n + 1)}
                onDaysChange={days => setTrafficRange({ days })}
                onDateRangeChange={(start, end) => setTrafficRange({ days: 3650, start, end })}
              />
            ) : activeTab === 'sources' ? (
              <SourceRequestsPage token={token} articles={articles} />
            ) : activeTab === 'settings' ? (
              <SettingsPage token={token} onAuthExpired={handleLogout} />
            ) : (
              <UsersPage token={token} />
            )}
          </Suspense>
        )}
      </AdminShell>

      {previewArticle && (
        <PlaybookModal article={previewArticle} onClose={() => setPreviewArticle(null)} />
      )}
    </>
  );
}
