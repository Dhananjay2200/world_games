import { useLabels } from '../../languages';
import React, { useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { ArrowUpRight, BookOpen, Globe2, Newspaper } from 'lucide-react';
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
            className="lg:col-span-7 space-y-5 text-white"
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

          {/* Arena Telemetry HUD */}
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: -14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.14, ease: EASE_OUT }}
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
              className="relative rounded-[12px] p-6 sm:p-7 border border-[#E6E8F0]/15 bg-[#151A28]/88 backdrop-blur-2xl shadow-[0_32px_68px_-14px_rgba(0,0,0,0.8)] text-[#E6E8F0] overflow-hidden"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-60 transition-opacity duration-200"
                style={{
                  background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(124,58,237,0.28) 0%, transparent 56%)`,
                }}
              />

              <div className="relative z-10 space-y-5">
                <div className="flex items-center justify-between text-xs font-semibold text-[#E6E8F0]/80">
                  <span className="inline-flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#A3E635]" />
                    <span className="uppercase tracking-wider text-[#E6E8F0]">{labels.categories}</span>
                  </span>
                  <span className="tabular-nums px-2.5 py-1 rounded-[12px] bg-[#0B0E17]/70 border border-white/15">
                    {totalCount} Published
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div className="rounded-[12px] p-3.5 bg-[#0B0E17]/60 border border-white/10">
                    <div className="flex items-center gap-1.5 text-[11px] text-[#8A91A8] mb-1">
                      <BookOpen className="w-3.5 h-3.5 text-[#A3E635]" />
                      <span>{labels.PLAYBOOK}</span>
                    </div>
                    <div className="font-display text-2xl sm:text-3xl font-bold tabular-nums">{playbookCount}</div>
                  </div>
                  <div className="rounded-[12px] p-3.5 bg-[#0B0E17]/60 border border-white/10">
                    <div className="flex items-center gap-1.5 text-[11px] text-[#8A91A8] mb-1">
                      <Newspaper className="w-3.5 h-3.5 text-[#7C3AED]" />
                      <span>{labels.NEWS}</span>
                    </div>
                    <div className="font-display text-2xl sm:text-3xl font-bold tabular-nums">{newsCount}</div>
                  </div>
                  <div className="rounded-[12px] p-3.5 bg-[#0B0E17]/60 border border-white/10">
                    <div className="flex items-center gap-1.5 text-[11px] text-[#8A91A8] mb-1">
                      <Globe2 className="w-3.5 h-3.5 text-sky-400" />
                      <span>{labels.genres}</span>
                    </div>
                    <div className="font-display text-2xl sm:text-3xl font-bold tabular-nums">{categoriesCount}</div>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs text-[#8A91A8]">
                  <span>{labels.catalog}</span>
                  <span className="font-semibold text-[#A3E635]">worldgame.in</span>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
