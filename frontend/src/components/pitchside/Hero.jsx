import React, { useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { ArrowUpRight, BookOpen, Newspaper } from 'lucide-react';
import { STADIUM_LAYERS } from '../../data/pitchsideData';
import ChalkLines from './ChalkLines';
import { shortenCategory } from '../../utils/formatters';

const EASE_OUT = [0.22, 1, 0.36, 1];

export default function Hero({
  featuredArticle,
  totalCount = 0,
  playbookCount = 0,
  newsCount = 0,
  onOpenFeatured,
  onBrowseAll,
}) {
  const reduceMotion = useReducedMotion();
  const sectionRef = useRef(null);
  const slabRef = useRef(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 25 });

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  });
  const skyY = useTransform(scrollYProgress, [0, 1], reduceMotion ? ['0%', '0%'] : ['0%', '14%']);
  const crowdY = useTransform(scrollYProgress, [0, 1], reduceMotion ? ['0%', '0%'] : ['0%', '24%']);

  const handlePointerMove = (e) => {
    if (reduceMotion) return;
    if (typeof window !== 'undefined' && !window.matchMedia('(hover: hover)').matches) return;
    const el = slabRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 7,
      ry: (px - 0.5) * 9,
      gx: Math.round(px * 100),
      gy: Math.round(py * 100),
    });
  };

  const resetTilt = () => setTilt({ rx: 0, ry: 0, gx: 50, gy: 25 });

  const headline =
    featuredArticle?.title ||
    'Global Sports Playbooks & Breaking Game News';
  const summary =
    featuredArticle?.summary ||
    'Explore 12-section tactical playbooks, rules, arena dimensions, and verified sports news across global and traditional games.';
  const badgeLabel = featuredArticle
    ? `${featuredArticle.article_type === 'NEWS' ? 'Breaking News' : 'Game Playbook'} · ${shortenCategory(featuredArticle.category)}`
    : 'World Games · Global Archive';

  const heroBg =
    featuredArticle?.primary_image_url ||
    featuredArticle?.image_url ||
    featuredArticle?.image ||
    STADIUM_LAYERS.sky;

  return (
    <section
      ref={sectionRef}
      aria-label="Featured game playbook and news"
      className="relative min-h-[72dvh] flex items-end pb-12 sm:pb-16 pt-12 sm:pt-16 overflow-hidden"
    >
      {/* Layer 1: Latest Playbook / News Background Image */}
      <motion.div
        style={{ y: skyY }}
        initial={reduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.7, ease: EASE_OUT }}
        className="absolute inset-0 z-0"
      >
        <img
          src={heroBg}
          alt={featuredArticle?.title || 'World Games featured sports dispatch'}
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
              'linear-gradient(180deg, rgba(12,18,44,0.58) 0%, rgba(18,24,58,0.50) 45%, rgba(12,18,40,0.92) 100%)',
          }}
        />
      </motion.div>

      {/* Layer 2: Mid-ground Chalk Markings */}
      <motion.div
        initial={reduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 0.85 }}
        transition={{ duration: 0.7, delay: 0.18, ease: EASE_OUT }}
        className="absolute inset-x-0 bottom-0 h-[320px] z-[2]"
      >
        <ChalkLines sport="Football" className="w-full h-full" />
      </motion.div>

      {/* Layer 4 & 5: Headline + Frosted-Glass Catalog Slab */}
      <div className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-end">
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.3, ease: EASE_OUT }}
            className="lg:col-span-7 space-y-5 text-white"
          >
            <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-black/45 border border-white/20 backdrop-blur-md text-xs font-semibold text-white/95">
              <span className="w-2 h-2 rounded-full bg-[#FF6A2B]" />
              <span>{badgeLabel}</span>
            </div>

            <h1 className="font-display font-bold uppercase tracking-tight leading-[0.95] text-4xl sm:text-6xl lg:text-7xl text-[#F4F7FB] drop-shadow-[0_4px_24px_rgba(0,0,0,0.55)] line-clamp-3">
              {headline}
            </h1>

            <p className="prose-measure text-base sm:text-lg text-[#F4F7FB]/85 leading-relaxed line-clamp-3">
              {summary}
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => (featuredArticle ? onOpenFeatured?.(featuredArticle) : onBrowseAll?.())}
                className="min-h-[48px] px-6 rounded-xl bg-[#FF6A2B] hover:bg-[#ff7d47] active:scale-[0.97] transition-transform duration-150 text-white font-semibold text-base inline-flex items-center gap-2 shadow-[0_12px_28px_-6px_rgba(255,106,43,0.55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <span>{featuredArticle ? 'Read Full Dispatch' : 'Explore Playbooks & News'}</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>
              {featuredArticle && (
                <button
                  type="button"
                  onClick={onBrowseAll}
                  className="min-h-[48px] px-5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 backdrop-blur-md text-white font-semibold text-sm transition-colors"
                >
                  Browse Full Catalog
                </button>
              )}
            </div>
          </motion.div>

          {/* Frosted-Glass Archive Telemetry Slab */}
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: -18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.2, ease: EASE_OUT }}
            className="lg:col-span-5"
          >
            <div
              ref={slabRef}
              onPointerMove={handlePointerMove}
              onPointerLeave={resetTilt}
              style={{
                transform: reduceMotion
                  ? 'none'
                  : `perspective(1000px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                transition: 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
              className="relative rounded-3xl p-6 sm:p-7 border border-white/25 border-t-white/50 bg-[#12183A]/75 backdrop-blur-2xl shadow-[0_28px_60px_-14px_rgba(0,0,0,0.7)] text-[#F4F7FB] overflow-hidden"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-60 transition-opacity duration-200"
                style={{
                  background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.18) 0%, transparent 58%)`,
                }}
              />

              <div className="relative z-10 space-y-5">
                <div className="flex items-center justify-between text-xs font-semibold text-white/80">
                  <span className="inline-flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-[#FF6A2B]" />
                    <span className="text-[#FF6A2B] uppercase tracking-wider">World Games Index</span>
                  </span>
                  <span className="tabular-nums px-2.5 py-1 rounded-lg bg-white/10 border border-white/15">
                    {totalCount} Published
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl p-4 bg-white/10 border border-white/15">
                    <div className="flex items-center gap-2 text-xs text-white/75 mb-1">
                      <BookOpen className="w-3.5 h-3.5 text-[#FF6A2B]" />
                      <span>Game Playbooks</span>
                    </div>
                    <div className="font-display text-4xl font-bold tabular-nums">{playbookCount}</div>
                  </div>
                  <div className="rounded-2xl p-4 bg-white/10 border border-white/15">
                    <div className="flex items-center gap-2 text-xs text-white/75 mb-1">
                      <Newspaper className="w-3.5 h-3.5 text-[#10B981]" />
                      <span>Breaking News</span>
                    </div>
                    <div className="font-display text-4xl font-bold tabular-nums">{newsCount}</div>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/15 flex items-center justify-between text-xs text-white/75">
                  <span>12-section playbooks & verified news</span>
                  <span className="font-semibold text-white">worldgame.in</span>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
