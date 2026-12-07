import React, { useState } from 'react';
import { ShieldCheck, Trophy } from 'lucide-react';

const SOCIAL_LINKS = [
  {
    name: 'YouTube',
    href: import.meta.env.VITE_YOUTUBE_URL || 'https://www.youtube.com',
    icon: (
      <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
        <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
      </svg>
    ),
  },
  {
    name: 'Instagram',
    href: import.meta.env.VITE_INSTAGRAM_URL || 'https://www.instagram.com',
    icon: (
      <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
      </svg>
    ),
  },
  {
    name: 'Facebook',
    href: import.meta.env.VITE_FACEBOOK_URL || 'https://www.facebook.com',
    icon: (
      <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
        <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
      </svg>
    ),
  },
  {
    name: 'X (Twitter)',
    href: import.meta.env.VITE_X_URL || 'https://x.com',
    icon: (
      <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    ),
  },
];

export default function NewsletterFooter({ onGoHome }) {
  const [showPrivacy, setShowPrivacy] = useState(false);
  const currentYear = new Date().getFullYear();

  return (
    <footer className="mt-10 pb-24 md:pb-10 pt-4">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="pitch-glass rounded-[28px] lg:rounded-full px-6 py-4 flex flex-col lg:flex-row items-center justify-between gap-4 text-xs text-[var(--text-secondary)]">
          <button
            type="button"
            onClick={onGoHome}
            className="min-h-[44px] inline-flex items-center gap-2.5 text-[var(--text-primary)] font-display text-base font-bold uppercase tracking-tight hover:text-[#FF6A2B] transition-colors cursor-pointer shrink-0"
          >
            <span className="w-7 h-7 rounded-lg bg-[#FF6A2B] text-white flex items-center justify-center shadow-sm">
              <Trophy className="w-3.5 h-3.5" />
            </span>
            <span>World Games</span>
          </button>

          <div className="text-center leading-relaxed">
            <span>&copy; {currentYear} World Games · Developed by </span>
            <a
              href="https://kalpitevolution.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#FF6A2B] font-semibold hover:underline"
            >
              Kalpit Evolution
            </a>
          </div>

          <div className="flex items-center gap-3 flex-wrap justify-center">
            <div className="flex items-center gap-2">
              {SOCIAL_LINKS.map((item) => (
                <a
                  key={item.name}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`World Games on ${item.name}`}
                  title={item.name}
                  className="w-9 h-9 rounded-full border border-[var(--glass-border)] bg-[var(--input-bg)] text-[var(--text-secondary)] hover:text-[#FF6A2B] hover:border-[#FF6A2B] flex items-center justify-center transition-colors"
                >
                  {item.icon}
                </a>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowPrivacy(true)}
              className="min-h-[44px] inline-flex items-center gap-1.5 text-[var(--text-secondary)] hover:text-[#FF6A2B] transition-colors cursor-pointer px-2"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#FF6A2B]" />
              <span>Privacy</span>
            </button>
          </div>
        </div>
      </div>

      {/* Privacy Policy Modal */}
      {showPrivacy && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="World Games Privacy Policy"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
        >
          <div className="pitch-glass max-w-lg w-full rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--divider)] pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#FF6A2B]" />
                <h3 className="font-display font-bold text-2xl">Privacy Policy · worldgame.in</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPrivacy(false)}
                className="min-w-[44px] min-h-[44px] rounded-xl border border-[var(--glass-border)] text-sm font-semibold"
              >
                Close
              </button>
            </div>
            <div className="space-y-3 text-sm text-[var(--text-secondary)] leading-relaxed">
              <p>
                World Games collects aggregate visit telemetry (page path, device family, approximate state/country geolocation, session duration, and AI/search crawler identification) solely to improve editorial coverage and site reliability.
              </p>
              <p>
                Reader comments, likes, and shares are stored without third-party ad tracking. Public media is attributed to Wikimedia Commons / Unsplash creators where applicable.
              </p>
            </div>
          </div>
        </div>
      )}
    </footer>
  );
}
