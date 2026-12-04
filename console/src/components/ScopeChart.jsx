import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';

export default function ScopeChart({ series = [], site = 'verdict' }) {
  const shouldReduceMotion = useReducedMotion();
  const width = 560;
  const height = 190;
  const padX = 28;
  const padY = 20;

  const maxVal = Math.max(100, ...series.map((d) => d.value));
  const points = series.map((d, i) => {
    const x = padX + (i / Math.max(1, series.length - 1)) * (width - padX * 2);
    const y = height - padY - (d.value / maxVal) * (height - padY * 2);
    return { x, y, ...d };
  });

  const pathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const traceColor = site === 'tourist' ? '#ff9d3b' : '#4ade80';

  return (
    <div className="console-panel rounded-2xl p-4 sm:p-5 space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <span className="engraved-label text-xs font-bold uppercase">
            Traffic Oscilloscope
          </span>
          <p className="text-xs text-[var(--text-sub)] mt-0.5">
            Hourly reader signal waveform (24h trace)
          </p>
        </div>
        <span className="font-nixie text-xs font-bold px-2.5 py-1 rounded recessed-well text-emerald-400">
          LIVE · 60Hz
        </span>
      </div>

      {/* Dark Glass CRT Screen with Brass Corner Brackets */}
      <div className="relative recessed-well rounded-xl p-3 overflow-hidden">
        {/* Brass Corner Brackets */}
        <span aria-hidden="true" className="absolute top-1.5 left-1.5 w-3 h-3 border-t-2 border-l-2 border-[var(--accent)]/80" />
        <span aria-hidden="true" className="absolute top-1.5 right-1.5 w-3 h-3 border-t-2 border-r-2 border-[var(--accent)]/80" />
        <span aria-hidden="true" className="absolute bottom-1.5 left-1.5 w-3 h-3 border-b-2 border-l-2 border-[var(--accent)]/80" />
        <span aria-hidden="true" className="absolute bottom-1.5 right-1.5 w-3 h-3 border-b-2 border-r-2 border-[var(--accent)]/80" />

        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-44 block"
          role="img"
          aria-label="Hourly reader traffic oscilloscope chart"
        >
          {/* Faint CRT Grid */}
          {[0.25, 0.5, 0.75].map((ratio) => {
            const y = padY + ratio * (height - padY * 2);
            return (
              <line
                key={ratio}
                x1={padX}
                y1={y}
                x2={width - padX}
                y2={y}
                stroke="rgba(74, 222, 128, 0.14)"
                strokeDasharray="3 4"
              />
            );
          })}
          {points.map((p) => (
            <line
              key={p.label}
              x1={p.x}
              y1={padY}
              x2={p.x}
              y2={height - padY}
              stroke="rgba(74, 222, 128, 0.1)"
            />
          ))}

          {/* Glowing Trace Line */}
          <motion.path
            d={pathD}
            fill="none"
            stroke={traceColor}
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={shouldReduceMotion ? undefined : { pathLength: 0, opacity: 0.4 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.9, ease: 'easeOut' }}
            style={{ filter: `drop-shadow(0 0 6px ${traceColor})` }}
          />

          {/* Phosphor Data Nodes */}
          {points.map((p) => (
            <g key={p.label}>
              <circle cx={p.x} cy={p.y} r="4" fill={traceColor} />
              <text
                x={p.x}
                y={height - 4}
                textAnchor="middle"
                fill="rgba(220, 230, 225, 0.65)"
                fontSize="10"
                fontFamily="monospace"
              >
                {p.label}
              </text>
            </g>
          ))}
        </svg>

        {/* Screen Glare */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/[0.07] via-transparent to-transparent"
        />
      </div>
    </div>
  );
}
