import React from 'react';
import { Cookie } from 'lucide-react';

export default function CookieConsentBanner({ open, onAcceptAll, onNecessaryOnly }) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-label="Cookie settings"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:max-w-md z-50 wg-surface border border-[var(--wg-border)] p-4 sm:p-5 shadow-2xl space-y-3"
    >
      <div className="flex items-start gap-3">
        <span className="w-8 h-8 rounded-[10px] bg-[#7C3AED]/15 text-[#7C3AED] flex items-center justify-center shrink-0">
          <Cookie className="w-4 h-4" />
        </span>
        <div className="space-y-1">
          <h3 className="font-display text-sm font-bold text-[var(--wg-text)]">Cookie &amp; Privacy Settings</h3>
          <p className="text-xs text-[var(--wg-muted)] leading-relaxed">
            Necessary cookies keep worldgame.in working. Optional analytics cookies help us measure readership under India&apos;s DPDP Act.
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={onNecessaryOnly}
          className="px-3.5 h-9 rounded-[10px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] text-xs font-semibold text-[var(--wg-text)] cursor-pointer"
        >
          Necessary Only
        </button>
        <button
          type="button"
          onClick={onAcceptAll}
          className="px-4 h-9 rounded-[10px] bg-[#7C3AED] text-white text-xs font-bold cursor-pointer"
        >
          Accept All
        </button>
      </div>
    </div>
  );
}
