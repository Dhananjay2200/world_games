import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';

const LAMP_COLORS = {
  green: {
    core: 'radial-gradient(circle at 35% 30%, #b7ffd8 0%, #22c55e 52%, #0e5a2b 100%)',
    glow: '0 0 12px rgba(34, 197, 94, 0.85), 0 0 24px rgba(34, 197, 94, 0.4)',
  },
  amber: {
    core: 'radial-gradient(circle at 35% 30%, #fff1b8 0%, #f59e0b 52%, #783f04 100%)',
    glow: '0 0 12px rgba(245, 158, 11, 0.85), 0 0 24px rgba(245, 158, 11, 0.4)',
  },
  red: {
    core: 'radial-gradient(circle at 35% 30%, #ffc2c2 0%, #ef4444 52%, #741212 100%)',
    glow: '0 0 12px rgba(239, 68, 68, 0.85), 0 0 24px rgba(239, 68, 68, 0.4)',
  },
  off: {
    core: 'radial-gradient(circle at 35% 30%, #4b525c 0%, #24282e 65%, #121519 100%)',
    glow: 'none',
  },
};

export default function LedLamp({ state = 'green', label, delayIndex = 0, size = 'md' }) {
  const shouldReduceMotion = useReducedMotion();
  const palette = LAMP_COLORS[state] || LAMP_COLORS.green;
  const dims = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';

  return (
    <div className="inline-flex items-center gap-2.5" role="status" aria-label={label ? `${label}: ${state}` : state}>
      {/* Chrome Ring Bezel */}
      <span
        className="p-[2.5px] rounded-full inline-flex items-center justify-center shadow-[0_2px_4px_rgba(0,0,0,0.75)]"
        style={{ background: 'linear-gradient(145deg, #eef2f5 0%, #7d8590 50%, #2a2f36 100%)' }}
      >
        <motion.span
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0.2 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.35, delay: shouldReduceMotion ? 0 : 0.12 * delayIndex }}
          className={`${dims} rounded-full block relative`}
          style={{
            background: palette.core,
            boxShadow: `${palette.glow}, inset 0 1px 2px rgba(255,255,255,0.65)`,
          }}
        >
          <span
            aria-hidden="true"
            className="absolute top-[2px] left-[3px] w-1.5 h-1 rounded-full bg-white/75 pointer-events-none"
          />
        </motion.span>
      </span>
      {label && (
        <span className="text-sm font-medium text-[var(--text-main)] leading-none">
          {label}
        </span>
      )}
    </div>
  );
}
