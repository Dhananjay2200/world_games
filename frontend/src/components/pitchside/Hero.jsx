import { useLabels } from '../../languages';
import React, { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { STADIUM_LAYERS } from '../../data/pitchsideData';
import { getCategoryTheme } from '../../utils/categoryColors';

const EASE_OUT = [0.22, 1, 0.36, 1];

export default function Hero({
  featuredArticle,
  totalCount = 0,
  playbookCount = 0,
  newsCount = 0,
  categoriesCount = 0,
  onOpenFeatured,
  onBrowseAll,
}) {
  const labels = useLabels();
  const reduceMotion = useReducedMotion();
  const sectionRef = useRef(null);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  });
  const bgY = useTransform(scrollYProgress, [0, 1], reduceMotion ? ['0%', '0%'] : ['0%', '14%']);

  const heroBg =
    featuredArticle?.primary_image_url ||
    featuredArticle?.image_url ||
    featuredArticle?.image ||
    STADIUM_LAYERS.sky;
  const catTheme = getCategoryTheme(featuredArticle?.category || 'World Game');
  const headline = featuredArticle?.title || 'Global Game Playbooks & Breaking News';
  const summary =
    featuredArticle?.summary ||
    'Game news, releases, updates, tactical guides, esports, and Indian gaming coverage across every platform.';

  return (
    <section
      ref={sectionRef}
      aria-label="Featured game playbook and news"
      className="relative min-h-[68dvh] flex items-end pb-12 sm:pb-16 pt-12 sm:pt-16 overflow-hidden border-b border-[var(--wg-border)] bg-[#0B0E17]"
    >
      {/* Full-bleed background image + dark void scrim */}
      <motion.div
        style={{ y: bgY }}
        initial={reduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.65, ease: EASE_OUT }}
        className="absolute inset-0 z-0"
      >
        <img
          src={heroBg}
          alt={featuredArticle?.title || 'World Game featured dispatch'}
          onError={(e) => {
            if (e.currentTarget.src !== STADIUM_LAYERS.sky) {
              e.currentTarget.src = STADIUM_LAYERS.sky;
            }
          }}
          className="w-full h-full object-cover object-center scale-105"
          loading="eager"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(11,14,23,0.68) 0%, rgba(11,14,23,0.58) 45%, rgba(11,14,23,0.97) 100%)',
          }}
        />
      </motion.div>

      <div className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-end">
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2, ease: EASE_OUT }}
            className="lg:col-span-9 max-w-4xl space-y-5 text-white"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`px-3 py-1 rounded-[12px] text-xs font-bold uppercase tracking-wider ${
                  featuredArticle?.article_type === 'NEWS'
                    ? 'bg-[#7C3AED] text-white'
                    : 'bg-[#A3E635] text-[#0B0E17]'
                }`}
              >
                {featuredArticle?.article_type === 'NEWS' ? labels.breaking : labels.guide}
              </span>
              {featuredArticle && (
                <span
                  style={{ backgroundColor: catTheme.pillBg, color: catTheme.pillText }}
                  className="px-3 py-1 rounded-[12px] text-xs font-bold"
                >
                  {labels.category(featuredArticle?.category, catTheme.label)}
                </span>
              )}
            </div>

            <h1 className="font-display font-bold uppercase tracking-tight leading-[0.96] text-3xl sm:text-5xl lg:text-6xl text-[#E6E8F0] drop-shadow-[0_6px_28px_rgba(0,0,0,0.65)] line-clamp-3">
              {headline}
            </h1>

            <p className="prose-measure text-base sm:text-lg text-[#E6E8F0]/85 leading-relaxed line-clamp-3">
              {summary}
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => (featuredArticle ? onOpenFeatured?.(featuredArticle) : onBrowseAll?.())}
                className="pitch-btn min-h-[48px] px-6 rounded-[12px] bg-[#7C3AED] hover:brightness-110 text-white font-semibold text-base inline-flex items-center gap-2 shadow-[0_14px_32px_-6px_rgba(124,58,237,0.55)] cursor-pointer"
              >
                <span>{featuredArticle ? labels.read : labels.All}</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onBrowseAll}
                className="pitch-btn min-h-[48px] px-5 rounded-[12px] bg-transparent hover:bg-[#A3E635]/10 border-2 border-[#A3E635] text-[#A3E635] font-semibold text-sm transition-colors cursor-pointer"
              >
                {labels.catalog}
              </button>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
