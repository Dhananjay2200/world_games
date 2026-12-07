import React from 'react';
import { Shield } from 'lucide-react';

export default function LiveScoresRail({ scores = [], selectedSport, onSelectSport }) {
  return (
    <section aria-label="Live scores rail" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-6">
      <div className="flex items-center justify-between gap-4 mb-4">
        <h2 className="font-display font-bold uppercase tracking-tight text-2xl sm:text-3xl">
          Live Scores
        </h2>
        <span className="text-xs font-medium text-[var(--text-muted)]">
          Scroll rail for active venues
        </span>
      </div>

      <div className="flex items-stretch gap-3.5 overflow-x-auto pb-2 no-scrollbar snap-x snap-mandatory">
        {scores.map((item) => {
          const isCurrent = item.sport === selectedSport;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSport?.(item.sport)}
              className={`snap-start min-w-[236px] max-w-[260px] shrink-0 text-left pitch-glass rounded-2xl p-4 transition-transform duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6A2B] ${
                isCurrent ? 'ring-1 ring-[#FF6A2B]/70' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)] mb-3">
                <span className="font-semibold truncate">
                  {item.sport} · {item.league}
                </span>
                <span className="inline-flex items-center gap-1.5 font-semibold tabular-nums shrink-0">
                  {item.live && (
                    <span className="w-2 h-2 rounded-full bg-[#FF6A2B] animate-pulse" aria-hidden="true" />
                  )}
                  <span className={item.live ? 'text-[#FF6A2B]' : ''}>{item.status}</span>
                </span>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 min-w-0 font-semibold text-sm">
                    <Shield className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                    <span className="truncate">{item.home}</span>
                  </span>
                  <span className="font-display text-xl font-bold tabular-nums">{item.homeScore}</span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 min-w-0 font-semibold text-sm">
                    <Shield className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                    <span className="truncate">{item.away}</span>
                  </span>
                  <span className="font-display text-xl font-bold tabular-nums">{item.awayScore}</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
