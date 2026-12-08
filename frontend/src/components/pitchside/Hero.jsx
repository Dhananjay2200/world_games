import React, { useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { ArrowUpRight, BookOpen, Globe2, Newspaper } from 'lucide-react';
import { STADIUM_LAYERS } from '../../data/pitchsideData';
import ChalkLines from './ChalkLines';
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
  const reduceMotion = useReducedMotion();
  const sectionRef = useRef(null);
  const slabRef = useRef(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 25 });

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  });
  const bgY = useTransform(scrollYProgress, [0, 1], reduceMotion ? ['0%', '0%'] : ['0%', '14%']);

  const handlePointerMove = (e) => {
    if (reduceMotion) return;
    if (typeof window !== 'undefined' && !window.matchMedia('(hover: hover)').matches) return;
    const el = slabRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 8,
      ry: (px - 0.5) * 10,
      gx: Math.round(px * 100),
      gy: Math.round(py * 100),
    });
  };

  const resetTilt = () => setTilt({ rx: 0, ry: 0, gx: 50, gy: 25 });

  const heroBg =
    featuredArticle?.primary_image_url ||
    featuredArticle?.image_url ||
    featuredArticle?.image ||
    STADIUM_LAYERS.sky;
  const catTheme = getCategoryTheme(featuredArticle?.category || 'World Games');
  const headline = featuredArticle?.title || 'Global Sports Playbooks & Breaking Game News';
  const summary =
    featuredArticle?.summary ||
    'Explore 12-section tactical playbooks, rules, arena dimensions, and verified sports news across global and traditional games.';

  return (
    <section
      ref={sectionRef}
      aria-label="Featured game playbook and news"
      className="relative min-h-[70dvh] flex items-end pb-12 sm:pb-16 pt-12 sm:pt-16 overflow-hidden border-b border-[var(--glass-border)]"
    >
      {/* Layer 0: Parallax Latest Dispatch Photo + Cinematic Stadium Scrim */}
      <motion.div
        style={{ y: bgY }}
        initial={reduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.65, ease: EASE_OUT }}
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
              'linear-gradient(180deg, rgba(7,10,24,0.68) 0%, rgba(9,13,31,0.58) 45%, rgba(9,13,31,0.96) 100%)',
          }}
        />
      </motion.div>

      {/* Layer 1: Mid-ground Perspective Arena Chalk Plane */}
      <motion.div
        initial={reduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 0.78 }}
        transition={{ duration: 0.7, delay: 0.14, ease: EASE_OUT }}
        className="absolute inset-x-0 bottom-0 h-[310px] z-[1]"
      >
        <ChalkLines sport="Football" className="w-full h-full" />
      </motion.div>

      {/* Layer 2 & 3: Foreground Headline + 3D Spatial HUD Slab */}
      <div className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-end">
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.24, ease: EASE_OUT }}
            className="lg:col-span-7 space-y-5 text-white"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider text-white ${
                  featuredArticle?.article_type === 'NEWS' ? 'bg-[#FF6A2B]' : 'bg-[#10B981]'
                }`}
              >
                {featuredArticle?.article_type === 'NEWS' ? 'Breaking News' : 'Latest Playbook'}
              </span>
              {featuredArticle && (
                <span
                  style={{ backgroundColor: catTheme.pillBg, color: catTheme.pillText }}
                  className="px-3 py-1 rounded-full text-xs font-bold"
                >
                  {catTheme.label}
                </span>
              )}
            </div>

            <h1 className="font-display font-bold uppercase tracking-tight leading-[0.94] text-4xl sm:text-6xl lg:text-7xl text-[#F5F7FC] drop-shadow-[0_6px_28px_rgba(0,0,0,0.65)] line-clamp-3">
              {headline}
            </h1>

            <p className="prose-measure text-base sm:text-lg text-[#F5F7FC]/85 leading-relaxed line-clamp-3">
              {summary}
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => (featuredArticle ? onOpenFeatured?.(featuredArticle) : onBrowseAll?.())}
                className="pitch-btn min-h-[48px] px-6 rounded-2xl bg-[#FF6A2B] hover:bg-[#ff7d47] text-white font-semibold text-base inline-flex items-center gap-2 shadow-[0_14px_32px_-6px_rgba(255,106,43,0.55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <span>{featuredArticle ? 'Read Full Dispatch' : 'Explore Catalog'}</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onBrowseAll}
                className="pitch-btn min-h-[48px] px-5 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/25 backdrop-blur-md text-white font-semibold text-sm transition-colors"
              >
                Browse All Playbooks & News
              </button>
            </div>
          </motion.div>

          {/* 3D Tilting Spatial Arena Telemetry HUD */}
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.16, ease: EASE_OUT }}
            className="lg:col-span-5"
          >
            <div
              ref={slabRef}
              onPointerMove={handlePointerMove}
              onPointerLeave={resetTilt}
              style={{
                transform: reduceMotion
                  ? 'none'
                  : `perspective(1100px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                transition: 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
              className="relative rounded-3xl p-6 sm:p-7 border border-white/20 border-t-white/45 bg-[#0c1229]/78 backdrop-blur-2xl shadow-[0_32px_68px_-14px_rgba(0,0,0,0.8)] text-[#F5F7FC] overflow-hidden"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-65 transition-opacity duration-200"
                style={{
                  background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.2) 0%, transparent 56%)`,
                }}
              />

              <div className="relative z-10 space-y-5">
                <div className="flex items-center justify-between text-xs font-semibold text-white/80">
                  <span className="inline-flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-[#10B981]" />
                    <span className="uppercase tracking-wider text-white/90">Arena Spatial Index</span>
                  </span>
                  <span className="tabular-nums px-2.5 py-1 rounded-lg bg-white/10 border border-white/15">
                    {totalCount} Published
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div className="rounded-2xl p-3.5 bg-white/8 border border-white/12">
                    <div className="flex items-center gap-1.5 text-[11px] text-white/75 mb-1">
                      <BookOpen className="w-3.5 h-3.5 text-[#10B981]" />
                      <span>Playbooks</span>
                    </div>
                    <div className="font-display text-3xl sm:text-4xl font-bold tabular-nums">{playbookCount}</div>
                  </div>
                  <div className="rounded-2xl p-3.5 bg-white/8 border border-white/12">
                    <div className="flex items-center gap-1.5 text-[11px] text-white/75 mb-1">
                      <Newspaper className="w-3.5 h-3.5 text-[#FF6A2B]" />
                      <span>News</span>
                    </div>
                    <div className="font-display text-3xl sm:text-4xl font-bold tabular-nums">{newsCount}</div>
                  </div>
                  <div className="rounded-2xl p-3.5 bg-white/8 border border-white/12">
                    <div className="flex items-center gap-1.5 text-[11px] text-white/75 mb-1">
                      <Globe2 className="w-3.5 h-3.5 text-sky-400" />
                      <span>Genres</span>
                    </div>
                    <div className="font-display text-3xl sm:text-4xl font-bold tabular-nums">{categoriesCount}</div>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/15 flex items-center justify-between text-xs text-white/75">
                  <span>Tactical rules, arenas & global news</span>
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
