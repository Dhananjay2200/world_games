import React from 'react';
import ChalkLines from './ChalkLines';

export default function StandingsFixtures({ sport, standings = [], fixtures = [] }) {
  return (
    <section
      aria-label="Standings and fixtures"
      className="relative py-14 overflow-hidden"
    >
      {/* Mid-ground Chalk Line Plane */}
      <ChalkLines sport={sport} className="absolute inset-0 z-0 opacity-75" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <h2 className="font-display font-bold uppercase tracking-tight text-3xl sm:text-4xl">
            {sport} Standings & Fixtures
          </h2>
          <span className="text-xs font-medium text-[var(--text-muted)]">
            Live table · IST schedule
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Standings Table (Desktop) / Stacked Cards (Mobile) */}
          <div className="lg:col-span-7 pitch-glass rounded-3xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--divider)] flex items-center justify-between">
              <h3 className="font-display font-bold uppercase text-xl tracking-tight">
                Table
              </h3>
              <span className="text-xs text-[var(--text-muted)] tabular-nums">
                {standings.length} teams
              </span>
            </div>

            {standings.length === 0 ? (
              <div className="p-8 text-center text-sm text-[var(--text-muted)]">
                Standings unavailable for {sport}.
              </div>
            ) : (
              <>
                {/* Desktop Sticky Table */}
                <div className="hidden md:block overflow-x-auto max-h-[340px]">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead className="sticky top-0 z-10 bg-[var(--glass-bg-elevated)] backdrop-blur-xl text-xs uppercase tracking-wider text-[var(--text-muted)] border-b border-[var(--divider)]">
                      <tr>
                        <th className="py-3 px-5 font-semibold w-14">#</th>
                        <th className="py-3 px-4 font-semibold">Side</th>
                        <th className="py-3 px-4 font-semibold text-right tabular-nums">P</th>
                        <th className="py-3 px-4 font-semibold text-right tabular-nums">W</th>
                        <th className="py-3 px-4 font-semibold text-right tabular-nums">Diff</th>
                        <th className="py-3 px-5 font-semibold text-right tabular-nums">Pts</th>
                      </tr>
                    </thead>
                    <tbody>
                      {standings.map((row, idx) => (
                        <tr
                          key={`${row.pos}-${row.team}`}
                          className={idx % 2 === 1 ? 'bg-[var(--zebra-row)]' : ''}
                        >
                          <td className="py-3.5 px-5 font-semibold tabular-nums text-[var(--text-muted)]">
                            {row.pos}
                          </td>
                          <td className="py-3.5 px-4 font-semibold text-[var(--text-primary)] max-w-[220px] truncate">
                            {row.team}
                          </td>
                          <td className="py-3.5 px-4 text-right tabular-nums text-[var(--text-secondary)]">
                            {row.played}
                          </td>
                          <td className="py-3.5 px-4 text-right tabular-nums text-[var(--text-secondary)]">
                            {row.won}
                          </td>
                          <td className="py-3.5 px-4 text-right tabular-nums text-[var(--text-secondary)]">
                            {row.diff}
                          </td>
                          <td className="py-3.5 px-5 text-right font-display text-lg font-bold tabular-nums">
                            {row.pts}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Stacked Cards */}
                <div className="md:hidden divide-y divide-[var(--divider)]">
                  {standings.map((row) => (
                    <div key={`${row.pos}-${row.team}`} className="p-4 flex items-center justify-between gap-3">
                      <div className="min-w-0 flex items-center gap-3">
                        <span className="w-7 h-7 rounded-lg bg-[var(--zebra-row)] flex items-center justify-center text-xs font-bold tabular-nums shrink-0">
                          {row.pos}
                        </span>
                        <div className="min-w-0">
                          <div className="font-semibold text-sm truncate">{row.team}</div>
                          <div className="text-xs text-[var(--text-muted)] tabular-nums">
                            P {row.played} · W {row.won} · {row.diff}
                          </div>
                        </div>
                      </div>
                      <div className="font-display text-2xl font-bold tabular-nums shrink-0">
                        {row.pts}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Upcoming Fixtures Card */}
          <div className="lg:col-span-5 pitch-glass rounded-3xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--divider)] flex items-center justify-between">
              <h3 className="font-display font-bold uppercase text-xl tracking-tight">
                Upcoming Fixtures
              </h3>
              <span className="text-xs text-[var(--text-muted)] tabular-nums">
                {fixtures.length} scheduled
              </span>
            </div>

            {fixtures.length === 0 ? (
              <div className="p-8 text-center text-sm text-[var(--text-muted)]">
                No upcoming fixtures scheduled for {sport}.
              </div>
            ) : (
              <div className="divide-y divide-[var(--divider)]">
                {fixtures.map((fx, idx) => (
                  <div
                    key={fx.id}
                    className={`p-4 sm:p-5 flex items-center justify-between gap-3 ${
                      idx % 2 === 1 ? 'bg-[var(--zebra-row)]' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-sm sm:text-base truncate">
                        {fx.match}
                      </div>
                      <div className="text-xs text-[var(--text-muted)] truncate mt-0.5">
                        {fx.venue}
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-[var(--input-bg)] border border-[var(--glass-border)] text-xs font-semibold tabular-nums shrink-0">
                      {fx.time}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
