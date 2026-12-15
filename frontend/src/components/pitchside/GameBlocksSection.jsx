import { useLabels } from '../../languages';
import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Flame, Gamepad2, Globe2, Sparkles, Trophy } from 'lucide-react';

const PLATFORMS = ['All', 'PC', 'PlayStation', 'Xbox', 'Nintendo', 'Mobile'];
const COUNTRIES = ['India', 'USA', 'Japan', 'United Kingdom', 'South Korea', 'Brazil', 'Germany'];

export default function GameBlocksSection({ articles = [], onSelectArticle, onQuickSearch }) {
  const labels = useLabels();
  const [platform, setPlatform] = useState('All');

  const platformFiltered = useMemo(() => {
    if (platform === 'All') return articles.slice(0, 4);
    const q = platform.toLowerCase();
    return articles
      .filter((a) =>
        `${a.title || ''} ${a.summary || ''} ${a.category || ''} ${a.seo_keywords || ''}`.toLowerCase().includes(q)
      )
      .slice(0, 4);
  }, [articles, platform]);

  const newReleases = useMemo(
    () => articles.filter((a) => a.article_type === 'NEWS').slice(0, 3),
    [articles]
  );

  const guidesTips = useMemo(
    () => articles.filter((a) => a.article_type !== 'NEWS').slice(0, 3),
    [articles]
  );

  const indiaPopular = useMemo(() => {
    const matched = articles.filter((a) =>
      `${a.title} ${a.origin_country} ${a.summary}`.toLowerCase().match(/india|cricket|kabaddi|bgmi|chess|kho/)
    );
    return (matched.length ? matched : articles).slice(0, 3);
  }, [articles]);

  if (!articles.length) return null;

  return (
    <section aria-label="Platform and regional game discovery" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-10">
      {/* Platform Tabs: PC, PlayStation, Xbox, Nintendo, Mobile */}
      <div className="wg-surface p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Gamepad2 className="w-5 h-5 text-[#7C3AED]" />
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[var(--wg-text)]">
              {labels.platforms}
            </h2>
          </div>

          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Gaming platforms">
            {PLATFORMS.map((p) => {
              const active = platform === p;
              return (
                <button
                  key={p}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setPlatform(p)}
                  className={`min-h-[40px] px-3.5 rounded-[12px] text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#7C3AED] text-white'
                      : 'bg-[var(--wg-input-bg)] border border-[var(--wg-border)] text-[var(--wg-muted)] hover:text-[var(--wg-text)]'
                  }`}
                >
                  {p}
                </button>
              );
            })}
          </div>
        </div>

        {platformFiltered.length === 0 ? (
          <div className="rounded-[12px] border border-dashed border-[var(--wg-border)] p-6 text-center space-y-3">
            <p className="text-xs text-[var(--wg-muted)]">
              No {platform} stories in the current batch.
            </p>
            <button
              type="button"
              onClick={() => onQuickSearch?.(platform)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-[#7C3AED] text-white text-xs font-semibold hover:brightness-110 transition cursor-pointer"
            >
              <span>Search all {platform} stories</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {platformFiltered.map((a) => (
              <button
                key={a.id || a.slug}
                type="button"
                onClick={() => onSelectArticle?.(a)}
                className="group text-left rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] p-4 hover:border-[#7C3AED] transition-colors cursor-pointer space-y-2"
              >
                <span className="inline-block rounded-md bg-[#7C3AED]/15 px-2 py-0.5 text-[11px] font-bold text-[#7C3AED]">
                  {platform === 'All' ? labels.category(a.category, a.category || 'Esports') : platform}
                </span>
                <p className="font-semibold text-sm text-[var(--wg-text)] line-clamp-2 group-hover:text-[#7C3AED]">
                  {a.title}
                </p>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* New Releases, Guides & Tips, Popular in India */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {[
          { title: labels.releases, icon: Flame, items: newReleases.length ? newReleases : articles.slice(0, 3) },
          { title: labels.tips, icon: Sparkles, items: guidesTips.length ? guidesTips : articles.slice(0, 3) },
          { title: labels.india, icon: Trophy, items: indiaPopular },
        ].map((block) => {
          const Icon = block.icon;
          return (
            <div key={block.title} className="wg-surface p-5 space-y-3">
              <h3 className="font-display text-base font-bold flex items-center gap-2 text-[var(--wg-text)]">
                <Icon className="w-4 h-4 text-[#7C3AED]" />
                <span>{block.title}</span>
              </h3>
              <div className="divide-y divide-[var(--wg-border)]">
                {block.items.map((item) => (
                  <button
                    key={item.id || item.slug}
                    type="button"
                    onClick={() => onSelectArticle?.(item)}
                    className="w-full py-3 text-left flex items-center justify-between gap-2 group cursor-pointer"
                  >
                    <span className="text-xs font-semibold text-[var(--wg-text)] line-clamp-2 group-hover:text-[#7C3AED]">
                      {item.title}
                    </span>
                    <ArrowUpRight className="w-4 h-4 shrink-0 text-[var(--wg-muted)] group-hover:text-[#7C3AED]" />
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Games around the world (Country chips) */}
      <div className="wg-surface p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-bold text-[var(--wg-text)]">
          <Globe2 className="w-4 h-4 text-[#7C3AED]" />
          <span className="font-display">{labels.world}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {COUNTRIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => onQuickSearch?.(c)}
              className="min-h-[38px] px-3.5 rounded-full border border-[var(--wg-border)] bg-[var(--wg-input-bg)] text-xs font-semibold text-[var(--wg-text)] hover:border-[#7C3AED] hover:text-[#7C3AED] transition-colors cursor-pointer"
            >
              {c}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
