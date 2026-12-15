import AdBanner from './AdBanner';
import { useLabels } from '../languages';
import ImageCredit from './ImageCredit';
import React, { useEffect, useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  ArrowLeft,
  Clock,
  MapPin,
  Calendar,
  ChevronDown,
  List,
  Sparkles,
  Tag,
  ShieldCheck,
  Heart,
  Share2,
  MessageSquare,
} from 'lucide-react';
import {
  fetchFeed,
  likeArticle,
  unlikeArticle,
  getArticleComments,
  postArticleComment,
} from '../services/api';
import ShareModal from './pitchside/ShareModal';
import {
  FALLBACK_IMAGE,
  formatPublishedDate,
  formatRelativeTime,
  getSafeImageUrl,
  getTagBadgeStyle,
  parseKeywords,
} from '../utils/formatters';
import { ArticleCard } from './NewsGrid';

export default function ArticleDetail({ article, onBack, onSelectArticle }) {
  const labels = useLabels();
  const [scrollProgress, setScrollProgress] = useState(0);
  const [relatedArticles, setRelatedArticles] = useState([]);
  const [likesCount, setLikesCount] = useState(article?.likes_count ?? 0);
  const [sharesCount, setSharesCount] = useState(article?.shares_count ?? 0);
  const [liked, setLiked] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [comments, setComments] = useState([]);
  const [commentAuthor, setCommentAuthor] = useState('');
  const [commentText, setCommentText] = useState('');
  const [commentStatus, setCommentStatus] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  // Scroll to top when article changes & attach reading progress listener
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setScrollProgress(0);

    const handleScroll = () => {
      const docHeight =
        document.documentElement.scrollHeight - document.documentElement.clientHeight;
      if (docHeight <= 0) {
        setScrollProgress(0);
        return;
      }
      const pct = Math.min(100, Math.max(0, (window.scrollY / docHeight) * 100));
      setScrollProgress(pct);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [article?.id, article?.slug]);

  // Load engagement counts & comments when article changes
  useEffect(() => {
    if (!article?.id) return;
    setLikesCount(article.likes_count ?? 0);
    setSharesCount(article.shares_count ?? 0);
    setLiked(localStorage.getItem(`wg_liked_${article.id}`) === '1');
    setShowShareModal(false);
    setCommentStatus('');

    if (typeof article.id === 'number') {
      getArticleComments(article.id)
        .then((res) => setComments(Array.isArray(res) ? res : res?.comments || []))
        .catch(() => setComments([]));
    } else {
      setComments([]);
    }
  }, [article?.id, article?.likes_count, article?.shares_count]);

  const handleToggleLike = async () => {
    if (!article?.id || typeof article.id !== 'number') {
      setLiked((v) => !v);
      setLikesCount((c) => (liked ? Math.max(0, c - 1) : c + 1));
      return;
    }
    try {
      if (liked) {
        const res = await unlikeArticle(article.id);
        setLikesCount(res.likes_count);
        setLiked(false);
        localStorage.removeItem(`wg_liked_${article.id}`);
      } else {
        const res = await likeArticle(article.id);
        setLikesCount(res.likes_count);
        setLiked(true);
        localStorage.setItem(`wg_liked_${article.id}`, '1');
      }
    } catch {
      // ignore transient network errors
    }
  };

  const handleShare = () => {
    setShowShareModal(true);
  };

  const handlePostComment = async (e) => {
    e.preventDefault();
    if (!commentAuthor.trim() || !commentText.trim()) return;
    if (typeof article?.id !== 'number') {
      setComments((prev) => [
        {
          id: Date.now(),
          author_name: commentAuthor.trim(),
          content: commentText.trim(),
          created_at: new Date().toISOString(),
        },
        ...prev,
      ]);
      setCommentAuthor('');
      setCommentText('');
      setCommentStatus('Comment posted');
      return;
    }
    setSubmittingComment(true);
    setCommentStatus('');
    try {
      const created = await postArticleComment(article.id, {
        author_name: commentAuthor.trim(),
        content: commentText.trim(),
      });
      setComments((prev) => [created, ...prev]);
      setCommentAuthor('');
      setCommentText('');
      setCommentStatus('Comment published');
    } catch (err) {
      setCommentStatus(err.message || 'Could not post comment');
    } finally {
      setSubmittingComment(false);
    }
  };

  // Load "More in Sports" related cards
  useEffect(() => {
    if (!article) return;
    let active = true;

    async function loadRelated() {
      try {
        const res = await fetchFeed({
          category: article.category || undefined,
          limit: 6,
        });
        let items = (res?.articles || []).filter((a) => a.id !== article.id);

        if (items.length < 3) {
          const fallbackRes = await fetchFeed({ limit: 6 });
          const existingIds = new Set([article.id, ...items.map((i) => i.id)]);
          const extras = (fallbackRes?.articles || []).filter((a) => !existingIds.has(a.id));
          items = [...items, ...extras];
        }

        if (active) {
          setRelatedArticles(items.slice(0, 3));
        }
      } catch {
        if (active) setRelatedArticles([]);
      }
    }

    loadRelated();
    return () => {
      active = false;
    };
  }, [article?.id, article?.category]);

  const [openFaq, setOpenFaq] = useState(0);

  const tocHeadings = useMemo(() => {
    const md = article?.content || '';
    const matches = md.match(/^##\s+(.+)$/gm) || [];
    return matches.map((line, i) => ({
      id: `wg-sec-${i}`,
      text: line.replace(/^##\s+/, '').trim(),
    }));
  }, [article?.content]);

  const keyTakeaways = useMemo(() => {
    if (Array.isArray(article?.key_takeaways) && article.key_takeaways.length) return article.key_takeaways;
    return tocHeadings.slice(0, 4).map((h) => h.text);
  }, [article?.key_takeaways, tocHeadings]);

  const faqList = useMemo(() => (Array.isArray(article?.faq) ? article.faq : []), [article?.faq]);
  const isAiImage = Boolean(article?.ai_image || article?.aiImage);
  const articleCode = article?.article_code || article?.articleCode || (article?.id ? `WG-${article.id}` : null);

  if (!article) return null;

  const badge = getTagBadgeStyle(article);
  const keywords = parseKeywords(article.seo_keywords);
  const publishedDate = article.published_at || article.created_at;

  return (
    <div className="pb-20">
      {/* Top Fixed Electric Violet Reading Progress Bar */}
      <div className="fixed top-0 left-0 right-0 z-50 h-1 bg-[var(--wg-surface)]">
        <div
          className="h-full bg-gradient-to-r from-[#7C3AED] to-[#A3E635] transition-[width] duration-75"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>

      {/* Article Reader + Desktop Sticky TOC */}
      <div className="max-w-6xl mx-auto lg:grid lg:grid-cols-[1fr_240px] lg:items-start lg:gap-8">
      <article className="min-w-0">
        {/* Back Button */}
        <div className="mb-6">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-[12px] bg-[var(--wg-surface)] border border-[var(--wg-border)] text-xs font-semibold text-[var(--wg-muted)] hover:text-[var(--wg-text)] hover:border-[#7C3AED]/60 transition-all cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-[#7C3AED]" />
            {labels.home}
          </button>
        </div>

        {/* Meta Badges Row */}
        <div className="flex flex-wrap items-center gap-2.5 mb-4">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-display font-bold uppercase tracking-wider border ${badge.classes}`}
          >
            {badge.label}
          </span>

          {article.origin_country && (
            <span className="inline-flex items-center gap-1 text-xs text-[#9CA3AF] bg-[#151A23] px-3 py-1 rounded-full border border-[#232A38]">
              <MapPin className="w-3.5 h-3.5 text-[#7C3AED]" />
              {article.origin_country}
              {article.origin_region ? ` · ${article.origin_region}` : ''}
            </span>
          )}
        </div>

        {/* Headline */}
        <h1 className="font-display text-3xl sm:text-4xl md:text-[42px] font-bold text-[var(--wg-text)] leading-[1.12] tracking-tight">
          {article.title}
        </h1>

        {/* Sub-meta strip */}
        <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-[var(--wg-muted)] pb-6 border-b border-[var(--wg-border)]">
          <span className="inline-flex items-center gap-1.5 text-[#7C3AED] font-semibold">
            <Clock className="w-3.5 h-3.5" />
            {article.reading_time_minutes || 6} min read
          </span>
          {publishedDate && (
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#7C3AED]" />
              {formatPublishedDate(publishedDate)} ({formatRelativeTime(publishedDate)})
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#A3E635]" />
            World Game Desk
          </span>
        </div>

        {/* Crisp Media Container (right after heading) */}
        <figure className="my-6 rounded-2xl overflow-hidden border border-[#232A38] bg-[#151A23] shadow-2xl">
          <div className="aspect-video w-full overflow-hidden bg-[#0B0E14]">
            <img
              src={getSafeImageUrl(article.primary_image_url)}
              alt={article.title}
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = FALLBACK_IMAGE;
              }}
              className="w-full h-full object-cover object-center"
            />
          </div>
          {(article.image_caption || article.image_attribution) && (
            <figcaption className="px-4 py-3 text-xs text-[#9CA3AF] flex flex-wrap items-center justify-between gap-2 border-t border-[#232A38] bg-[#151A23]">
              <div className="min-w-0">
                {article.image_caption && <p>{article.image_caption}</p>}
                <ImageCredit article={article} />
              </div>
              {article.image_license && (
                <span className="text-[#10B981] font-mono text-[11px] shrink-0">
                  {article.image_license}
                </span>
              )}
            </figcaption>
          )}
        </figure>

        {/* Lead Summary */}
        {article.summary && (
          <p className="mt-6 text-base sm:text-lg text-[var(--wg-text)]/90 leading-relaxed border-l-4 border-[#7C3AED] pl-4 py-2 bg-[var(--wg-surface)] rounded-r-[12px]">
            {article.summary}
          </p>
        )}

        {/* Key Takeaways Box */}
        {keyTakeaways.length > 0 && (
          <div className="mt-6 rounded-[12px] border border-[#7C3AED]/30 bg-[#7C3AED]/10 p-5">
            <h2 className="font-display text-sm font-bold flex items-center gap-2 text-[var(--wg-text)] mb-2.5">
              <Sparkles className="w-4 h-4 text-[#A3E635]" />
              Key Takeaways
            </h2>
            <ul className="list-disc pl-5 space-y-1 text-sm text-[var(--wg-text)]/90">
              {keyTakeaways.map((k, idx) => (
                <li key={idx}>{k}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Full Article Markdown Body */}
        <div className="prose-arena text-[#F3F4F6]/90">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              h1: () => null,
              h2: ({ children }) => (
                <h2 className="font-display text-2xl font-bold text-[#F3F4F6] mt-10 mb-4 pb-2 border-b border-[#232A38] flex items-center gap-2.5">
                  <span className="w-2 h-2 rounded-full bg-[#10B981] shrink-0" />
                  <span>{children}</span>
                </h2>
              ),
              h3: ({ children }) => (
                <h3 className="font-display text-lg sm:text-xl font-semibold text-[#A78BFA] mt-7 mb-2.5">
                  {children}
                </h3>
              ),
              h4: ({ children }) => (
                <h4 className="font-display text-base font-semibold text-[#F3F4F6] mt-5 mb-2">
                  {children}
                </h4>
              ),
              p: ({ children }) => (
                <p className="text-[#D1D5DB] leading-[1.8] my-4 text-base sm:text-[17px]">
                  {children}
                </p>
              ),
              strong: ({ children }) => (
                <strong className="font-semibold text-[#F3F4F6]">{children}</strong>
              ),
              em: ({ children }) => (
                <em className="italic text-[#10B981]/90">{children}</em>
              ),
              ul: ({ children }) => (
                <ul className="my-4 space-y-2 list-disc list-outside ml-6 text-[#D1D5DB]">
                  {children}
                </ul>
              ),
              ol: ({ children }) => (
                <ol className="my-4 space-y-2 list-decimal list-outside ml-6 text-[#D1D5DB]">
                  {children}
                </ol>
              ),
              li: ({ children }) => (
                <li className="leading-relaxed text-base">{children}</li>
              ),
              table: ({ children }) => (
                <div className="overflow-x-auto my-7 rounded-xl border border-[#232A38] bg-[#151A23]">
                  <table className="w-full text-left text-sm text-[#D1D5DB] border-collapse">
                    {children}
                  </table>
                </div>
              ),
              thead: ({ children }) => (
                <thead className="bg-[#1C2330] text-[#10B981] font-display font-semibold border-b border-[#232A38]">
                  {children}
                </thead>
              ),
              tbody: ({ children }) => (
                <tbody className="divide-y divide-[#232A38]">{children}</tbody>
              ),
              tr: ({ children }) => (
                <tr className="hover:bg-[#1C2330]/60 transition-colors">{children}</tr>
              ),
              th: ({ children }) => (
                <th className="px-4 py-3 font-semibold text-[#10B981]">{children}</th>
              ),
              td: ({ children }) => (
                <td className="px-4 py-3 text-[#D1D5DB]">{children}</td>
              ),
              blockquote: ({ children }) => (
                <blockquote className="border-l-4 border-[#7C3AED] pl-4 py-2 my-5 italic text-[#9CA3AF] bg-[#151A23] rounded-r-xl">
                  {children}
                </blockquote>
              ),
              code: ({ children }) => (
                <code className="bg-[#151A23] border border-[#232A38] text-[#10B981] px-1.5 py-0.5 rounded text-xs font-mono">
                  {children}
                </code>
              ),
              hr: () => <hr className="my-8 border-[#232A38]" />,
            }}
          >
            {article.content}
          </ReactMarkdown>
        </div>

        <AdBanner slot="inArticle" className="mt-6" />

        {/* Engagement Bar: Like, Share & Comments */}
        <section aria-label="Reader engagement" className="mt-10 pt-6 border-t border-[#232A38] space-y-8">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleToggleLike}
              className={`min-h-[44px] px-4 rounded-xl border text-sm font-semibold inline-flex items-center gap-2 transition-colors ${
                liked
                  ? 'bg-[#FF6A2B]/20 border-[#FF6A2B] text-[#FF6A2B]'
                  : 'bg-[#151A23] border-[#232A38] text-[#F3F4F6] hover:border-[#FF6A2B]/60'
              }`}
            >
              <Heart className={`w-4 h-4 ${liked ? 'fill-[#FF6A2B]' : ''}`} />
              <span className="tabular-nums">{likesCount}</span>
              <span>{liked ? 'Liked' : 'Like'}</span>
            </button>

            <button
              type="button"
              onClick={handleShare}
              className="min-h-[44px] px-4 rounded-xl bg-[#151A23] border border-[#232A38] text-[#F3F4F6] hover:border-[#10B981]/60 text-sm font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <Share2 className="w-4 h-4 text-[#10B981]" />
              <span className="tabular-nums">{sharesCount}</span>
              <span>{labels.share}</span>
            </button>

            <span className="inline-flex items-center gap-2 text-sm text-[#9CA3AF] ml-auto tabular-nums">
              <MessageSquare className="w-4 h-4" />
              {comments.length} {comments.length === 1 ? 'Comment' : 'Comments'}
            </span>
          </div>

          {/* Comment Composer */}
          <form onSubmit={handlePostComment} className="p-5 rounded-2xl bg-[#151A23] border border-[#232A38] space-y-3">
            <h3 className="font-display font-bold text-lg text-[#F3F4F6]">{labels.discussion}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                maxLength={80}
                value={commentAuthor}
                onChange={(e) => setCommentAuthor(e.target.value)}
                placeholder={labels.username}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#0B0E14] border border-[#232A38] text-base text-[#F3F4F6] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#FF6A2B]"
              />
              <input
                type="text"
                required
                maxLength={1200}
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Share tactical thoughts or match feedback..."
                className="sm:col-span-2 min-h-[44px] px-3.5 rounded-xl bg-[#0B0E14] border border-[#232A38] text-base text-[#F3F4F6] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#FF6A2B]"
              />
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-[#9CA3AF]">{commentStatus}</span>
              <button
                type="submit"
                disabled={submittingComment}
                className="min-h-[44px] px-5 rounded-[12px] bg-[#7C3AED] hover:brightness-110 text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
              >
                {submittingComment ? 'Posting...' : 'Post Comment'}
              </button>
            </div>
          </form>

          {/* Comments List */}
          {comments.length > 0 && (
            <div className="space-y-3">
              {comments.map((cm) => (
                <div key={cm.id} className="p-4 rounded-2xl bg-[#151A23]/80 border border-[#232A38]">
                  <div className="flex items-center justify-between text-xs text-[#9CA3AF] mb-1.5">
                    <span className="font-semibold text-[#F3F4F6]">{cm.author_name}</span>
                    <span>{formatRelativeTime(cm.created_at)}</span>
                  </div>
                  <p className="text-sm text-[#D1D5DB] leading-relaxed">{cm.content}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* FAQ Accordion */}
        {faqList.length > 0 && (
          <section className="mt-10 pt-6 border-t border-[var(--wg-border)] space-y-3">
            <h2 className="font-display text-lg font-bold text-[var(--wg-text)]">FAQ</h2>
            {faqList.map((f, idx) => (
              <div key={idx} className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === idx ? -1 : idx)}
                  className="w-full px-4 py-3 text-left text-sm font-semibold flex items-center justify-between cursor-pointer"
                >
                  <span>{f.q || f.question}</span>
                  <ChevronDown className={`w-4 h-4 text-[#7C3AED] transition-transform ${openFaq === idx ? 'rotate-180' : ''}`} />
                </button>
                {openFaq === idx && (
                  <div className="px-4 pb-3 text-sm text-[var(--wg-muted)]">{f.a || f.answer}</div>
                )}
              </div>
            ))}
          </section>
        )}

        {/* Tags & Article Code */}
        {(keywords.length > 0 || articleCode || isAiImage) && (
          <div className="mt-10 pt-6 border-t border-[var(--wg-border)] space-y-3">
            {isAiImage && (
              <p className="text-xs font-semibold text-[#7C3AED]">Image note: AI-generated illustration</p>
            )}
            {articleCode && (
              <p className="text-xs font-mono text-[var(--wg-muted)]">Article code: {articleCode}</p>
            )}
            {keywords.length > 0 && (
              <>
                <div className="flex items-center gap-2 text-xs font-display font-bold uppercase tracking-wider text-[var(--wg-muted)]">
                  <Tag className="w-3.5 h-3.5 text-[#7C3AED]" />
                  <span>Topics & Tags</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {keywords.map((kw, idx) => (
                    <span
                      key={idx}
                      className="px-3 py-1 rounded-[12px] text-xs font-medium bg-[var(--wg-surface)] border border-[var(--wg-border)] text-[var(--wg-muted)]"
                    >
                      #{kw}
                    </span>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </article>

      <div className="lg:sticky lg:top-24">
      <AdBanner slot="sidebar" />
      {tocHeadings.length > 0 && (
        <aside className="hidden lg:block rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-4 space-y-2.5">
          <h2 className="font-display text-xs font-bold flex items-center gap-1.5 text-[#7C3AED]">
            <List className="w-3.5 h-3.5" /> On This Page
          </h2>
          <ul className="space-y-2 text-xs">
            {tocHeadings.map((h) => (
              <li key={h.id}>
                <button
                  type="button"
                  onClick={() => {
                    const el = Array.from(document.querySelectorAll('article h2')).find((n) => n.textContent?.trim() === h.text);
                    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="text-left text-[var(--wg-muted)] hover:text-[var(--wg-text)] cursor-pointer line-clamp-2"
                >
                  {h.text}
                </button>
              </li>
            ))}
          </ul>
        </aside>
      )}
      </div>

      </div>

      {/* Related Stories Section */}
      {relatedArticles.length > 0 && (
        <section className="max-w-7xl mx-auto mt-16 pt-10 border-t border-[var(--wg-border)] space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[var(--wg-text)] flex items-center gap-2.5">
              <span className="w-1.5 h-6 rounded-full bg-[#A3E635]" />
              More on World Game
            </h2>
            <button
              type="button"
              onClick={onBack}
              className="text-xs font-display font-semibold text-[#7C3AED] hover:underline cursor-pointer"
            >
              View All Stories →
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {relatedArticles.map((rel) => (
              <ArticleCard
                key={rel.id}
                article={rel}
                onSelect={onSelectArticle}
              />
            ))}
          </div>
        </section>
      )}
      {showShareModal && (
        <ShareModal
          article={{ ...article, shares_count: sharesCount }}
          onClose={() => setShowShareModal(false)}
          onShared={(_, nextShares) => setSharesCount(nextShares)}
        />
      )}
    </div>
  );
}
