import React from 'react';

export default function BrandLoader({ label = 'Loading World Game…', className = 'py-16' }) {
  return (
    <div className={`flex flex-col items-center justify-center gap-3 ${className}`} role="status" aria-live="polite">
      <img src="/brand/loader.svg" alt="" width={64} height={64} className="w-16 h-16" />
      {label && <p className="text-sm font-medium text-[var(--wg-muted)]">{label}</p>}
    </div>
  );
}
