import React, { useRef } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

export default function SiteKnob({ site = 'verdict', onToggleSite }) {
  const shouldReduceMotion = useReducedMotion();
  const dragStartX = useRef(null);
  const isTourist = site === 'tourist';
  const angle = isTourist ? 42 : -42;

  const handlePointerDown = (e) => {
    dragStartX.current = e.clientX;
  };

  const handlePointerUp = (e) => {
    if (dragStartX.current === null) return;
    const dx = e.clientX - dragStartX.current;
    dragStartX.current = null;
    if (Math.abs(dx) > 14) {
      if (dx > 0 && !isTourist) onToggleSite?.('tourist');
      if (dx < 0 && isTourist) onToggleSite?.('verdict');
    } else {
      onToggleSite?.(isTourist ? 'verdict' : 'tourist');
    }
  };

  return (
    <div className="flex items-center gap-3">
      {/* Desktop / Tablet: Tactile Knurled Rotary Site Selector */}
      <div className="hidden sm:flex items-center gap-3">
        <button
          type="button"
          onClick={() => onToggleSite?.('verdict')}
          className={`text-xs font-slab font-semibold tracking-wider uppercase cursor-pointer px-1.5 py-1 rounded transition-opacity ${
            !isTourist ? 'text-[var(--accent)] opacity-100' : 'text-[var(--text-sub)] opacity-60 hover:opacity-90'
          }`}
        >
          Verdict Desk
        </button>

        <div className="relative flex items-center justify-center">
          {/* Dial Tick Marks */}
          <svg viewBox="0 0 84 84" className="w-[74px] h-[74px] pointer-events-none" aria-hidden="true">
            {[-42, -21, 0, 21, 42].map((deg, idx) => {
              const rad = ((deg - 90) * Math.PI) / 180;
              const x1 = 42 + Math.cos(rad) * 32;
              const y1 = 42 + Math.sin(rad) * 32;
              const x2 = 42 + Math.cos(rad) * (idx === 0 || idx === 4 ? 38 : 35);
              const y2 = 42 + Math.sin(rad) * (idx === 0 || idx === 4 ? 38 : 35);
              return (
                <line
                  key={deg}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={idx === 0 || idx === 4 ? 'var(--accent)' : 'rgba(255,255,255,0.35)'}
                  strokeWidth={idx === 0 || idx === 4 ? 2.2 : 1.3}
                  strokeLinecap="round"
                />
              );
            })}
          </svg>

          {/* Knurled Metal Rotary Knob */}
          <motion.button
            type="button"
            role="switch"
            aria-checked={isTourist}
            aria-label={`Site selector knob, currently ${isTourist ? 'World Tourist' : 'Verdict Desk'}. Click or drag to switch site.`}
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') onToggleSite?.('verdict');
              if (e.key === 'ArrowRight') onToggleSite?.('tourist');
            }}
            animate={{ rotate: angle }}
            transition={
              shouldReduceMotion
                ? { duration: 0 }
                : { type: 'spring', stiffness: 360, damping: 24 }
            }
            whileTap={shouldReduceMotion ? undefined : { scale: 0.96 }}
            className="absolute w-12 h-12 rounded-full cursor-grab active:cursor-grabbing flex items-center justify-center focus-visible:ring-2"
            style={{
              background:
                'repeating-conic-gradient(from 0deg, #525963 0deg 8deg, #2d3239 8deg 16deg)',
              boxShadow:
                '0 8px 16px rgba(0,0,0,0.75), inset 0 2px 3px rgba(255,255,255,0.35)',
              border: '2px solid rgba(0,0,0,0.7)',
            }}
          >
            {/* Brushed Inner Cap + Position Notch */}
            <span
              className="w-9 h-9 rounded-full relative flex items-start justify-center pt-1"
              style={{
                background: 'var(--bezel-metal)',
                boxShadow: 'inset 0 2px 3px rgba(255,255,255,0.55), 0 1px 2px rgba(0,0,0,0.8)',
              }}
            >
              <span className="w-1 h-3 rounded-full bg-[#121417] shadow-[0_0_2px_rgba(255,255,255,0.6)]" />
            </span>
          </motion.button>
        </div>

        <button
          type="button"
          onClick={() => onToggleSite?.('tourist')}
          className={`text-xs font-slab font-semibold tracking-wider uppercase cursor-pointer px-1.5 py-1 rounded transition-opacity ${
            isTourist ? 'text-[var(--accent)] opacity-100' : 'text-[var(--text-sub)] opacity-60 hover:opacity-90'
          }`}
        >
          World Tourist
        </button>
      </div>

      {/* Mobile: Large 44px+ Tappable Rocker Switch */}
      <button
        type="button"
        role="switch"
        aria-checked={isTourist}
        aria-label={`Switch active site, currently ${isTourist ? 'World Tourist' : 'Verdict Desk'}`}
        onClick={() => onToggleSite?.(isTourist ? 'verdict' : 'tourist')}
        className="sm:hidden min-h-[44px] px-3.5 py-2 rounded-xl recessed-well flex items-center gap-2.5 cursor-pointer"
      >
        <span
          className="w-3 h-3 rounded-full"
          style={{
            background: 'var(--signal)',
            boxShadow: '0 0 8px var(--signal)',
          }}
        />
        <span className="font-slab text-sm font-bold text-[var(--text-main)]">
          {isTourist ? 'World Tourist' : 'Verdict Desk'}
        </span>
      </button>
    </div>
  );
}
