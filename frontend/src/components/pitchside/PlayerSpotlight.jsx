import React from 'react';
import { SmartStoryImage } from './TopStories';

export default function PlayerSpotlight({ player }) {
  if (!player) return null;

  return (
    <section aria-label="Player spotlight" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
      <div className="relative pitch-glass rounded-3xl p-6 sm:p-10 overflow-visible">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Player Visual + Outlined Jersey Number Depth Layer */}
          <div className="lg:col-span-5 relative flex items-center justify-center min-h-[300px] sm:min-h-[350px]">
            <span
              aria-hidden="true"
              className="font-display font-bold select-none pointer-events-none absolute -top-2 right-4 sm:right-8 text-[10rem] sm:text-[13rem] leading-none tracking-tighter text-transparent"
              style={{
                WebkitTextStroke: '2.5px var(--glass-border)',
              }}
            >
              {player.jersey}
            </span>

            <div className="relative z-10 -mt-10 sm:-mt-14 w-52 sm:w-64 aspect-[3/4] rounded-3xl overflow-hidden border border-[var(--glass-top-edge)] shadow-[0_28px_60px_-14px_rgba(0,0,0,0.65)]">
              <SmartStoryImage
                src={player.image}
                alt={`${player.name} — ${player.role}`}
                className="w-full h-full object-top"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#12183A]/75 via-transparent to-transparent"
              />
            </div>
          </div>

          {/* Telemetry & Quote */}
          <div className="lg:col-span-7 space-y-6">
            <div>
              <p className="text-sm font-semibold text-[#FF6A2B] mb-1">
                {player.role} · {player.club}
              </p>
              <h2 className="font-display font-bold uppercase tracking-tight text-4xl sm:text-5xl">
                {player.name}
              </h2>
            </div>

            <p className="prose-measure text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed">
              {player.quote}
            </p>

            <div className="grid grid-cols-3 gap-3 sm:gap-4 pt-2">
              {player.stats.map((st) => (
                <div
                  key={st.label}
                  className="rounded-2xl p-4 bg-[var(--zebra-row)] border border-[var(--glass-border)]"
                >
                  <div className="font-display font-bold text-3xl sm:text-4xl tabular-nums">
                    {st.value}
                  </div>
                  <div className="text-xs text-[var(--text-muted)] mt-1">{st.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
