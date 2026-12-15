import React, { useState } from 'react';
import { ArrowUpRight, Heart, Share2, Trophy } from 'lucide-react';
import { formatRelativeTime } from '../../utils/formatters';
import { getCategoryTheme } from '../../utils/categoryColors';

export function SmartStoryImage({ src, alt, className = '' }) {
  const [failed, setFailed] = useState(null);
  const showFallback = !src || failed === src;

  if (showFallback) {
    return (
      <div
        role="img"
        aria-label={alt || 'Sports dispatch'}
        className={`flex items-center justify-center bg-gradient-to-br from-[#12183A] via-[#173645] to-[#1E5B3A] ${className}`}
      >
        <Trophy className="w-10 h-10 text-[#F4F7FB]/25" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt || 'Pitchside sports story'}
      loading="lazy"
      onError={() => setFailed(src)}
      className={`object-cover ${className}`}
    />
  );
}

export default function TopStories({ stories = [], onSelectStory, onToggleLike, onOpenShare, likedMap = {} }) {
  if (!stories || stories.length === 0) {
    return (
      <section aria-label="Top stories" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <h2 className="font-display font-bold uppercase tracking-tight text-3xl sm:text-4xl mb-6">
          Top Stories
        </h2>
        <div className="pitch-glass rounded-3xl p-8 text-center text-[var(--text-secondary)]">
          No stories match the current filter. Clear search or switch sports to view dispatches.
        </div>
      </section>
    );
  }

  const featured = stories[0];
  const stack = stories.slice(1, 4);
  const featuredImg = featured.primary_image_url || featured.image_url || featured.image;
  const featuredType = featured.article_type === 'NEWS' ? 'Breaking News' : 'Playbook';
  const featuredDate = featured.published_at || featured.created_at;

  const featuredCat = getCategoryTheme(featured.category || featured.sport);

  return (
    <section aria-label="Top stories" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex items-end justify-between gap-4 mb-6">
        <h2 className="font-display font-bold uppercase tracking-tight text-3xl sm:text-4xl">
          Featured Playbooks & News
        </h2>
        <span className="text-xs font-medium text-[var(--text-muted)]">
          Top verified dispatches
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Featured Story (21:9 on md+) */}
        <article className="lg:col-span-7">
          <button
            type="button"
            onClick={() => onSelectStory?.(featured)}
            style={{
              backgroundImage: featuredCat.cardBg,
              borderColor: featuredCat.border,
            }}
            className="group w-full text-left pitch-glass rounded-3xl overflow-hidden block transition-transform duration-200 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6A2B]"
          >
            <div className="relative aspect-[16/10] md:aspect-[21/9] w-full overflow-hidden">
              <SmartStoryImage
                src={featuredImg}
                alt={featured.title}
                className="w-full h-full transition-transform duration-300 group-hover:scale-[1.02]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#090d22] via-[#090d22]/55 to-transparent"
              />
              <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7 text-[#F4F7FB]">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-white/85 mb-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-white ${
                      featured.article_type === 'NEWS' ? 'bg-[#FF6A2B]' : 'bg-[#1E5B3A]'
                    }`}
                  >
                    {featuredType}
                  </span>
                  <span
                    style={{ backgroundColor: featuredCat.pillBg, color: featuredCat.pillText }}
                    className="px-2.5 py-0.5 rounded-full font-bold"
                  >
                    {featuredCat.label}
                  </span>
                  <span>· {featuredDate ? formatRelativeTime(featuredDate) : featured.publishedAt || 'Latest'}</span>
                </div>
                <h3 className="font-display font-bold text-2xl sm:text-4xl leading-[1.02] tracking-tight">
                  {featured.title}
                </h3>
              </div>
            </div>

            <div className="p-5 sm:p-6 flex items-center justify-between gap-4">
              <p className="prose-measure text-sm sm:text-base text-[var(--text-secondary)] line-clamp-2">
                {featured.summary}
              </p>
              <span className="min-w-[44px] min-h-[44px] rounded-xl border border-[var(--glass-border)] flex items-center justify-center shrink-0 text-[var(--text-primary)]">
                <ArrowUpRight className="w-4 h-4" />
              </span>
            </div>
          </button>
        </article>

        {/* Stacked Smaller Stories (16:9 inset) */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          {stack.map((story) => {
            const imgUrl = story.primary_image_url || story.image_url || story.image;
            const sDate = story.published_at || story.created_at;
            const isLiked = Boolean(likedMap[story.id]);
            const sCat = getCategoryTheme(story.category || story.sport);
            return (
              <article
                key={story.id || story.slug}
                style={{
                  backgroundImage: sCat.cardBg,
                  borderColor: sCat.border,
                }}
                className="pitch-glass rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row gap-4 items-stretch"
              >
                <button
                  type="button"
                  onClick={() => onSelectStory?.(story)}
                  className="w-full sm:w-40 aspect-video rounded-xl overflow-hidden shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6A2B]"
                >
                  <SmartStoryImage
                    src={imgUrl}
                    alt={story.title}
                    className="w-full h-full"
                  />
                </button>
                <div className="min-w-0 flex-1 flex flex-col justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectStory?.(story)}
                    className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6A2B] rounded-lg"
                  >
                    <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold mb-1">
                      <span
                        style={{ backgroundColor: sCat.pillBg, color: sCat.pillText }}
                        className="px-2 py-0.5 rounded-md text-[10px] font-bold"
                      >
                        {sCat.label}
                      </span>
                      <span className="text-[var(--text-muted)] truncate">
                        {story.article_type === 'NEWS' ? 'News' : 'Playbook'} · {sDate ? formatRelativeTime(sDate) : story.publishedAt || 'Dispatch'}
                      </span>
                    </div>
                    <h3 className="font-display font-bold text-xl leading-tight line-clamp-2 text-[var(--text-primary)] hover:text-white transition-colors">
                      {story.title}
                    </h3>
                  </button>

                  <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] tabular-nums">
                    <button
                      type="button"
                      onClick={() => onToggleLike?.(story)}
                      aria-label={`Like ${story.title}`}
                      className={`min-h-[34px] px-2.5 rounded-lg border inline-flex items-center gap-1.5 transition-colors ${
                        isLiked
                          ? 'bg-[#FF6A2B]/15 border-[#FF6A2B] text-[#FF6A2B]'
                          : 'border-[var(--glass-border)] hover:border-[#FF6A2B] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-[#FF6A2B]' : ''}`} />
                      <span>{story.likes_count ?? 0}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenShare?.(story)}
                      aria-label={`Share ${story.title}`}
                      className="min-h-[34px] px-2.5 rounded-lg border border-[var(--glass-border)] hover:border-[#10B981] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>{story.shares_count ?? 0}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
