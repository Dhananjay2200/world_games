import React, { useState } from 'react';
import { Play } from 'lucide-react';
import { SmartStoryImage } from './TopStories';

export default function HighlightsRow({ highlights = [] }) {
  const [activeClip, setActiveClip] = useState(null);

  return (
    <section aria-label="Video and highlights" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex items-end justify-between gap-4 mb-6">
        <h2 className="font-display font-bold uppercase tracking-tight text-3xl sm:text-4xl">
          Match Highlights
        </h2>
        <span className="text-xs font-medium text-[var(--text-muted)]">
          Multi-angle stadium reels
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {highlights.map((clip) => (
          <button
            key={clip.id}
            type="button"
            onClick={() => setActiveClip(clip)}
            className="group text-left pitch-glass rounded-2xl overflow-hidden transition-transform duration-200 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6A2B]"
          >
            <div className="relative aspect-video w-full overflow-hidden">
              <SmartStoryImage
                src={clip.image}
                alt={clip.title}
                className="w-full h-full transition-transform duration-300 group-hover:scale-[1.03]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#090d22]/85 via-[#090d22]/20 to-transparent"
              />

              {/* Glass Play Button (expands on hover where hover is supported) */}
              <span
                aria-hidden="true"
                className="absolute inset-0 flex items-center justify-center"
              >
                <span className="w-12 h-12 rounded-full bg-white/20 backdrop-blur-xl border border-white/40 flex items-center justify-center text-white shadow-lg transition-transform duration-200 [@media(hover:hover)]:group-hover:scale-110">
                  <Play className="w-5 h-5 fill-white ml-0.5" />
                </span>
              </span>

              <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-md bg-black/65 text-white text-xs font-semibold tabular-nums">
                {clip.duration}
              </span>
            </div>

            <div className="p-4 space-y-1">
              <div className="text-xs font-semibold text-[#FF6A2B]">{clip.sport}</div>
              <h3 className="font-display font-bold text-xl leading-snug line-clamp-2">
                {clip.title}
              </h3>
            </div>
          </button>
        ))}
      </div>

      {activeClip && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeClip.title}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
        >
          <div className="pitch-glass max-w-lg w-full rounded-3xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-semibold text-[#FF6A2B]">{activeClip.sport} · {activeClip.duration}</div>
                <h3 className="font-display font-bold text-2xl mt-1">{activeClip.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveClip(null)}
                className="min-w-[44px] min-h-[44px] rounded-xl border border-[var(--glass-border)] text-sm font-semibold"
              >
                Close
              </button>
            </div>
            <div className="aspect-video rounded-2xl overflow-hidden">
              <SmartStoryImage src={activeClip.image} alt={activeClip.title} className="w-full h-full" />
            </div>
            <p className="text-sm text-[var(--text-secondary)]">
              Preview reel frame loaded from worldgame.in match archive.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
