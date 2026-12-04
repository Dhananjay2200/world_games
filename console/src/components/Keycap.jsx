import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';

export default function Keycap({
  children,
  icon: Icon,
  onClick,
  variant = 'ivory',
  ariaLabel,
  className = '',
}) {
  const shouldReduceMotion = useReducedMotion();

  const isAccent = variant === 'accent';
  const bg = isAccent
    ? 'linear-gradient(180deg, var(--accent) 0%, var(--accent-deep) 100%)'
    : 'var(--keycap-bg)';
  const textColor = isAccent ? '#14110d' : 'var(--keycap-text)';

  return (
    <motion.button
      type="button"
      aria-label={ariaLabel}
      onClick={onClick}
      whileTap={shouldReduceMotion ? undefined : { y: 2 }}
      transition={{ type: 'spring', stiffness: 600, damping: 28 }}
      className={`min-h-[44px] px-4 py-2.5 rounded-xl font-slab font-semibold text-sm tracking-wide inline-flex items-center justify-center gap-2 cursor-pointer select-none ${className}`}
      style={{
        background: bg,
        color: textColor,
        borderTop: '1px solid rgba(255, 255, 255, 0.72)',
        borderLeft: '1px solid rgba(255, 255, 255, 0.45)',
        borderRight: '1px solid rgba(0, 0, 0, 0.45)',
        borderBottom: '3px solid rgba(0, 0, 0, 0.55)',
        boxShadow:
          '0 5px 10px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.6)',
      }}
    >
      {Icon && <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />}
      <span>{children}</span>
    </motion.button>
  );
}
