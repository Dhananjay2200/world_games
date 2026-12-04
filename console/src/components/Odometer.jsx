import React, { useEffect, useState } from 'react';
import { useReducedMotion } from 'framer-motion';

export default function Odometer({ label, value = 0, tone = 'amber' }) {
  const shouldReduceMotion = useReducedMotion();
  const [displayValue, setDisplayValue] = useState(shouldReduceMotion ? value : 0);

  useEffect(() => {
    if (shouldReduceMotion) {
      setDisplayValue(value);
      return;
    }
    let frame;
    const start = performance.now();
    const duration = 700;
    const from = Math.max(0, Math.floor(value * 0.72));

    const tick = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(Math.round(from + (value - from) * eased));
      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      }
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, shouldReduceMotion]);

  const digits = String(displayValue).padStart(5, '0').split('');
  const digitColor = tone === 'green' ? '#4ade80' : '#ffb84d';
  const digitGlow =
    tone === 'green'
      ? '0 0 10px rgba(74, 222, 128, 0.7)'
      : '0 0 10px rgba(255, 184, 77, 0.75)';

  return (
    <div className="console-panel rounded-2xl p-4 flex flex-col justify-between gap-2.5">
      <div className="flex items-center justify-between">
        <span className="engraved-label text-xs font-semibold uppercase">{label}</span>
        <span className="corner-screw" aria-hidden="true" />
      </div>

      {/* Dark Glass Nixie / Odometer Window */}
      <div
        className="recessed-well rounded-xl px-3 py-2.5 flex items-center justify-center gap-1.5 relative overflow-hidden"
        aria-label={`${label}: ${value.toLocaleString()}`}
      >
        {digits.map((d, i) => (
          <span
            key={i}
            className="font-nixie text-xl sm:text-2xl font-bold w-8 h-10 rounded-md flex items-center justify-center relative"
            style={{
              background: 'linear-gradient(180deg, #111419 0%, #07090c 50%, #141820 100%)',
              color: digitColor,
              textShadow: digitGlow,
              border: '1px solid rgba(255,255,255,0.08)',
              boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.9)',
            }}
          >
            {d}
            <span
              aria-hidden="true"
              className="absolute inset-x-0 top-1/2 h-px bg-black/70 pointer-events-none"
            />
          </span>
        ))}
        {/* Subtle Glass Reflection */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/10 via-transparent to-transparent"
        />
      </div>
    </div>
  );
}
