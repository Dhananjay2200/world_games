import React from 'react';
import { ArrowUpRight, Calendar, ChevronLeft, ChevronRight, Heart, MapPin, Share2 } from 'lucide-react';
import { SmartStoryImage } from './TopStories';
import {
  formatPublishedDate,
  formatRelativeTime,
} from '../../utils/formatters';
import { getCategoryTheme } from '../../utils/categoryColors';

export default function CatalogGrid({
  articles = [],
  totalCount = 0,
  loading = false,
  hasMore = false,
  currentPage = 1,
  pageSize = 100,
  onPageChange,
  onViewMore,
  onLoadMore,
  onSelectArticle,
  onToggleLike,
  onOpenShare,
  likedMap = {},
  heading = 'All Playbooks & Game News',
}) {
  const totalPages = Math.max(1, Math.ceil((totalCount || articles.length) / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIdx = (safePage - 1) * pageSize;

  const getPageNumbers = () => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages = new Set([1, totalPages, safePage - 1, safePage, safePage + 1]);
    return Array.from(pages)
      .filter((p) => p >= 1 && p <= totalPages)
      .sort((a, b) => a - b);
  };
  if (loading && articles.length === 0) {
    return (
      <section aria-label="Loading games and news" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="pitch-glass rounded-3xl overflow-hidden animate-pulse">
              <div className="aspect-video bg-[var(--zebra-row)]" />
              <div className="p-5 space-y-3">
                <div className="h-4 w-28 rounded bg-[var(--zebra-row)]" />
                <div className="h-6 w-full rounded bg-[var(--zebra-row)]" />
                <div className="h-4 w-3/4 rounded bg-[var(--zebra-row)]" />
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section aria-label="Playbooks and game news catalog" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <h2 className="font-display font-bold uppercase tracking-tight text-3xl sm:text-4xl">
          {heading}
        </h2>
        <span className="text-xs font-medium text-[var(--text-muted)] tabular-nums">
          {onPageChange
            ? `Showing ${articles.length === 0 ? 0 : startIdx + 1}–${startIdx + articles.length} of ${totalCount || articles.length} stories · Page ${safePage} of ${totalPages}`
            : `Showing ${articles.length} of ${totalCount || articles.length} stories`}
        </span>
      </div>

      {articles.length === 0 ? (
        <div className="pitch-glass rounded-3xl p-10 text-center text-[var(--text-secondary)]">
          No playbooks or news found for this filter. Try another category, region, or search query.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {articles.map((art, idx) => {
              const isNews = art.article_type === 'NEWS';
              const dateStr = art.published_at || art.created_at;
              const isLiked = Boolean(likedMap[art.id]);
              const catTheme = getCategoryTheme(art.category || art.sport);
              const isLead = idx === 0 && articles.length >= 4;
              return (
                <article
                  key={art.id || art.slug}
                  style={{
                    backgroundImage: catTheme.cardBg,
                    borderColor: catTheme.border,
                  }}
                  className={`group pitch-glass pitch-card-hover rounded-3xl overflow-hidden flex flex-col justify-between transition-colors ${
                    isLead ? 'md:col-span-2 lg:col-span-2' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectArticle?.(art)}
                    className="w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6A2B]"
                  >
                    <div className={`relative w-full overflow-hidden ${isLead ? 'aspect-video md:aspect-[21/9]' : 'aspect-video'}`}>
                      <SmartStoryImage
                        src={art.primary_image_url || art.image_url || art.image}
                        alt={art.title}
                        className="w-full h-full transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-t from-[#090d22]/80 via-transparent to-black/30"
                      />
                      <span
                        className={`absolute top-3 left-3 px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider text-white shadow ${
                          isNews ? 'bg-[#FF6A2B]' : 'bg-[#1E5B3A]'
                        }`}
                      >
                        {isNews ? 'Breaking News' : 'Playbook'}
                      </span>
                      <span
                        style={{ backgroundColor: catTheme.pillBg, color: catTheme.pillText }}
                        className="absolute top-3 right-3 px-2.5 py-1 rounded-lg text-[11px] font-bold tracking-wide shadow max-w-[160px] truncate"
                      >
                        {catTheme.label}
                      </span>
                    </div>

                    <div className="p-5 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                        <span style={{ color: catTheme.accent }} className="font-semibold truncate max-w-[180px]">
                          {catTheme.label}
                        </span>
                        {art.origin_country && (
                          <>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1 truncate max-w-[130px]">
                              <MapPin className="w-3 h-3 shrink-0" />
                              <span className="truncate">{art.origin_country}</span>
                            </span>
                          </>
                        )}
                      </div>

                      <h3 className="font-display font-bold text-2xl leading-tight line-clamp-2 text-[var(--text-primary)] group-hover:text-white transition-colors">
                        {art.title}
                      </h3>

                      {art.summary && (
                        <p className="text-sm text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                          {art.summary}
                        </p>
                      )}
                    </div>
                  </button>

                  <div className="w-full px-5 pb-5 pt-3 border-t border-[var(--divider)] flex items-center justify-between gap-2 text-xs text-[var(--text-muted)] tabular-nums">
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <Calendar className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{dateStr ? `${formatPublishedDate(dateStr, false)} · ${formatRelativeTime(dateStr)}` : art.publishedAt || 'Recent'}</span>
                    </span>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleLike?.(art)}
                        aria-label={`Like ${art.title}`}
                        className={`min-h-[34px] px-2.5 rounded-lg border inline-flex items-center gap-1 transition-colors ${
                          isLiked
                            ? 'bg-[#FF6A2B]/15 border-[#FF6A2B] text-[#FF6A2B]'
                            : 'border-[var(--glass-border)] hover:border-[#FF6A2B] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-[#FF6A2B]' : ''}`} />
                        <span>{art.likes_count ?? 0}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenShare?.(art)}
                        aria-label={`Share ${art.title}`}
                        className="min-h-[34px] px-2.5 rounded-lg border border-[var(--glass-border)] hover:border-[#10B981] hover:text-[var(--text-primary)] inline-flex items-center gap-1 transition-colors"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>{art.shares_count ?? 0}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectArticle?.(art)}
                        aria-label={`Read ${art.title}`}
                        className="min-h-[34px] w-8 rounded-lg inline-flex items-center justify-center text-[var(--text-primary)] hover:text-[#FF6A2B]"
                      >
                        <ArrowUpRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {onPageChange && totalPages > 1 ? (
            <nav aria-label="Catalog Pagination" className="mt-8 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => onPageChange(Math.max(1, safePage - 1))}
                disabled={safePage <= 1 || loading}
                className="min-h-[40px] px-4 rounded-xl pitch-glass text-xs font-semibold inline-flex items-center gap-1 hover:border-[#FF6A2B] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Prev</span>
              </button>

              {getPageNumbers().map((pageNum, idx, arr) => {
                const prevNum = arr[idx - 1];
                const showEllipsis = prevNum && pageNum - prevNum > 1;
                return (
                  <React.Fragment key={pageNum}>
                    {showEllipsis && <span className="px-1.5 text-xs text-[var(--text-muted)]">…</span>}
                    <button
                      type="button"
                      onClick={() => onPageChange(pageNum)}
                      disabled={loading}
                      className={`min-w-[40px] h-[40px] px-3 rounded-xl text-xs font-semibold tabular-nums transition-colors ${
                        pageNum === safePage
                          ? 'bg-[#FF6A2B] text-white shadow'
                          : 'pitch-glass hover:border-[#FF6A2B]'
                      }`}
                    >
                      {pageNum}
                    </button>
                  </React.Fragment>
                );
              })}

              <button
                type="button"
                onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
                disabled={safePage >= totalPages || loading}
                className="min-h-[40px] px-4 rounded-xl pitch-glass text-xs font-semibold inline-flex items-center gap-1 hover:border-[#FF6A2B] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </nav>
          ) : (onViewMore || hasMore) && (
            <div className="mt-8 flex justify-center">
              {onViewMore ? (
                <button
                  type="button"
                  onClick={onViewMore}
                  className="min-h-[48px] px-7 rounded-xl bg-[#FF6A2B] hover:bg-[#ff7d47] text-white font-semibold text-sm inline-flex items-center gap-2 shadow-lg transition-colors"
                >
                  <span>View More ({totalCount || articles.length})</span>
                  <ArrowUpRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onLoadMore}
                  disabled={loading}
                  className="min-h-[48px] px-7 rounded-xl pitch-glass font-semibold text-sm hover:border-[#FF6A2B] transition-colors disabled:opacity-50"
                >
                  {loading ? 'Loading more...' : 'Load More Playbooks & News'}
                </button>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
