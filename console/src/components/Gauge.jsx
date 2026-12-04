import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';

export default function Gauge({ label, value = 0, max = 100, unit = '' }) {
  const shouldReduceMotion = useReducedMotion();
  const ratio = Math.max(0, Math.min(1, value / Math.max(1, max)));
  // Sweep from -120deg to +120deg
  const targetAngle = -120 + ratio * 240;

  const ticks = Array.from({ length: 11 }, (_, i) => {
    const deg = -120 + i * 24;
    const rad = ((deg - 90) * Math.PI) / 180;
    const x1 = 70 + Math.cos(rad) * 44;
    const y1 = 70 + Math.sin(rad) * 44;
    const x2 = 70 + Math.cos(rad) * (i % 2 === 0 ? 52 : 49);
    const y2 = 70 + Math.sin(rad) * (i % 2 === 0 ? 52 : 49);
    return { x1, y1, x2, y2, major: i % 2 === 0, redZone: i >= 9 };
  });

  return (
    <div
      className="console-panel stitched-panel rounded-2xl p-4 flex flex-col items-center justify-between gap-2 min-w-[210px] snap-start shrink-0 md:shrink"
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
    >
      <span className="engraved-label text-xs font-semibold uppercase tracking-widest">
        {label}
      </span>

      {/* Machined Bezel Ring */}
      <div
        className="p-1.5 rounded-full shadow-[0_8px_18px_rgba(0,0,0,0.65)]"
        style={{ background: 'var(--bezel-metal)' }}
      >
        <div className="relative w-32 h-32 rounded-full bg-[#10141b] shadow-[inset_0_4px_12px_rgba(0,0,0,0.95)] flex items-center justify-center overflow-hidden">
          <svg viewBox="0 0 140 140" className="w-full h-full" aria-hidden="true">
            {ticks.map((t, i) => (
              <line
                key={i}
                x1={t.x1}
                y1={t.y1}
                x2={t.x2}
                y2={t.y2}
                stroke={t.redZone ? '#ef4444' : t.major ? '#f3ecda' : '#7f8794'}
                strokeWidth={t.major ? 2 : 1.2}
                strokeLinecap="round"
              />
            ))}

            {/* Animated Needle */}
            <motion.g
              initial={shouldReduceMotion ? { rotate: targetAngle } : { rotate: -120 }}
              animate={{ rotate: targetAngle }}
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : { type: 'spring', stiffness: 90, damping: 13, mass: 1.1 }
              }
              style={{ originX: '70px', originY: '70px' }}
            >
              <polygon points="68,74 72,74 70.6,23 69.4,23" fill="var(--signal)" />
            </motion.g>

            {/* Brass Center Cap */}
            <circle cx="70" cy="70" r="6.5" fill="#d4a64a" stroke="#221908" strokeWidth="1.5" />
          </svg>

          {/* Digital Value Readout at Bottom of Dial */}
          <div className="absolute bottom-3.5 text-center">
            <span className="font-nixie text-xs font-bold text-amber-300 tracking-wider">
              {value.toLocaleString()}
            </span>
            {unit && (
              <span className="block text-[10px] text-slate-400 leading-none mt-0.5">
                {unit}
              </span>
            )}
          </div>

          {/* Subtle Glass Reflection */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full"
            style={{
              background:
                'linear-gradient(135deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.03) 42%, transparent 52%)',
            }}
          />
        </div>
      </div>
    </div>
  );
}
