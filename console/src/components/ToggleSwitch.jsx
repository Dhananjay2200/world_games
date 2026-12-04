import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';

export default function ToggleSwitch({ checked = false, onChange, label, id }) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label || 'Toggle switch'}
      onClick={() => onChange?.(!checked)}
      className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center gap-2.5 cursor-pointer select-none group"
    >
      {/* Recessed Metal Housing */}
      <span
        className="relative w-12 h-7 rounded-full p-1 inline-flex items-center transition-colors"
        style={{
          background: checked
            ? 'linear-gradient(180deg, #1b3123 0%, #244731 100%)'
            : 'linear-gradient(180deg, #12151a 0%, #21262e 100%)',
          boxShadow:
            'inset 0 2px 5px rgba(0,0,0,0.85), 0 1px 0 rgba(255,255,255,0.2)',
          border: '1px solid rgba(0,0,0,0.65)',
        }}
      >
        {/* Status Indicator Dot inside Well */}
        <span
          aria-hidden="true"
          className={`w-1.5 h-1.5 rounded-full ml-1 transition-all ${
            checked ? 'bg-emerald-400 shadow-[0_0_6px_#34d399]' : 'bg-stone-600'
          }`}
        />

        {/* Machined Metal Lever / Bat */}
        <motion.span
          animate={{ x: checked ? 18 : 0 }}
          transition={
            shouldReduceMotion
              ? { duration: 0 }
              : { type: 'spring', stiffness: 520, damping: 28 }
          }
          className="absolute left-1 w-5 h-5 rounded-full"
          style={{
            background: 'linear-gradient(145deg, #f3f5f7 0%, #9aa3ad 52%, #4a515a 100%)',
            boxShadow:
              '0 2px 4px rgba(0,0,0,0.7), inset 0 1px 1px rgba(255,255,255,0.85)',
          }}
        />
      </span>
    </button>
  );
}
