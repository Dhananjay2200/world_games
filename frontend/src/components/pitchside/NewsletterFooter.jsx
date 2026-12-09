import React, { useState } from 'react';
import { ArrowRight, ArrowUpRight, Globe2, LoaderCircle, ShieldCheck } from 'lucide-react';
import { shortenCategory } from '../../utils/formatters';
import { sendFooterContactMail } from '../../services/api';

const SOCIAL_LINKS = [
  {
    name: 'YouTube',
    href: import.meta.env.VITE_YOUTUBE_URL || 'https://www.youtube.com',
    icon: (
      <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" aria-hidden="true">
        <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
      </svg>
    ),
  },
  {
    name: 'Instagram',
    href: import.meta.env.VITE_INSTAGRAM_URL || 'https://www.instagram.com',
    icon: (
      <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" aria-hidden="true">
        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
      </svg>
    ),
  },
  {
    name: 'Facebook',
    href: import.meta.env.VITE_FACEBOOK_URL || 'https://www.facebook.com',
    icon: (
      <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" aria-hidden="true">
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

export default function NewsletterFooter({ categories = [], onSelectCategory, onOpenAll, onGoHome }) {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [statusError, setStatusError] = useState(false);
  const [infoModal, setInfoModal] = useState(null);
  const currentYear = new Date().getFullYear();

  const topicList = (categories.length > 0
    ? categories.slice(0, 8)
    : ['Team Sports', 'Combat Sports', 'Racquet Sports', 'Board & Strategy', 'Traditional Games', 'Athletics']
  );

  const handleSubscribe = async (e) => {
    e.preventDefault();
    if (!email.trim() || sending) return;
    setSending(true);
    setStatusMsg('');
    setStatusError(false);
    try {
      await sendFooterContactMail(email.trim(), message.trim());
      setStatusMsg('Sent! Your message has been delivered.');
      setEmail('');
      setMessage('');
    } catch (err) {
      setStatusError(true);
      setStatusMsg(err.message || 'Could not send email right now.');
    } finally {
      setSending(false);
    }
  };

  return (
    <footer className="mt-14 pb-24 md:pb-10 px-3 sm:px-6 lg:px-8">
      <div
        className="max-w-7xl mx-auto pitch-glass rounded-[28px] p-6 sm:p-8 lg:p-10 text-[var(--text-primary)]"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 70% 50% at 15% 0%, rgba(16, 185, 129, 0.14) 0%, transparent 60%), radial-gradient(ellipse 65% 50% at 90% 10%, rgba(255, 106, 43, 0.12) 0%, transparent 55%)',
        }}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-[1.05fr_1.35fr_0.75fr_1fr] gap-8 items-start">
          {/* 1. Brand Column */}
          <div className="space-y-4">
            <button
              type="button"
              onClick={onGoHome}
              className="group w-full text-left bg-[var(--input-bg)] rounded-[28px] p-5 border border-[var(--glass-border)] flex items-center gap-4 cursor-pointer transition-colors hover:border-[#FF6A2B]/60"
            >
              <span className="w-12 h-12 rounded-full bg-[#FF6A2B] text-white flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:rotate-45 shadow-md">
                <Globe2 className="w-6 h-6" />
              </span>
              <div>
                <div className="font-display text-2xl font-bold tracking-tight leading-none text-[var(--text-primary)]">
                  World <span className="text-[#FF6A2B]">Games</span>
                </div>
                <div className="text-xs text-[var(--text-muted)] mt-1">
                  Playbooks &amp; stories from every arena
                </div>
              </div>
            </button>

            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              Definitive sports playbooks, traditional games, rules, and breaking global dispatches shared with readers worldwide.
            </p>

            <div className="flex items-center gap-2.5">
              {SOCIAL_LINKS.map((s) => (
                <a
                  key={s.name}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`World Games on ${s.name}`}
                  className="w-[46px] h-[46px] rounded-[14px] bg-[var(--input-bg)] border border-[var(--glass-border)] text-[var(--text-secondary)] hover:text-[#FF6A2B] hover:border-[#FF6A2B]/60 flex items-center justify-center transition-colors"
                >
                  {s.icon}
                </a>
              ))}
            </div>
          </div>

          {/* 2. Explore Topics Column */}
          <div className="space-y-4">
            <h3 className="text-center font-display text-xl font-bold uppercase tracking-tight text-[var(--text-primary)]">
              Explore Topics
            </h3>
            <div className="grid grid-cols-2 gap-x-6 gap-y-2.5">
              {topicList.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => onSelectCategory?.(cat)}
                  className="group cursor-pointer text-left text-sm font-medium text-[var(--text-secondary)] hover:text-[#FF6A2B] transition-all duration-200 hover:translate-x-1 inline-flex items-center justify-between gap-1 py-1"
                >
                  <span className="truncate">{shortenCategory(cat) || cat}</span>
                  <ArrowRight className="w-3.5 h-3.5 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all shrink-0" />
                </button>
              ))}
              <button
                type="button"
                onClick={onOpenAll}
                className="col-span-2 mt-2 pt-2 border-t border-[var(--divider)] cursor-pointer text-center text-sm font-bold text-[#FF6A2B] hover:underline inline-flex items-center justify-center gap-1"
              >
                <span>All stories</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 3. Quick Links Column */}
          <div className="space-y-4">
            <h3 className="font-display text-xl font-bold uppercase tracking-tight text-[var(--text-primary)]">
              Quick Links
            </h3>
            <div className="flex flex-col items-start gap-2.5">
              {[
                { label: 'Home', action: onGoHome },
                { label: 'About Us', action: () => setInfoModal('about') },
                { label: 'Contact Us', action: () => setInfoModal('contact') },
                { label: 'Privacy Policy', action: () => setInfoModal('privacy') },
              ].map((lnk) => (
                <button
                  key={lnk.label}
                  type="button"
                  onClick={lnk.action}
                  className="group cursor-pointer text-sm font-medium text-[var(--text-secondary)] hover:text-[#FF6A2B] transition-all duration-200 hover:translate-x-1 inline-flex items-center gap-1.5 py-1"
                >
                  <span>{lnk.label}</span>
                  <ArrowRight className="w-3.5 h-3.5 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
                </button>
              ))}
            </div>
          </div>

          {/* 4. Reach Us Column */}
          <div className="space-y-4">
            <h3 className="font-display text-xl font-bold uppercase tracking-tight text-[var(--text-primary)]">
              Reach Us
            </h3>
            <div className="bg-[var(--input-bg)] rounded-2xl p-4 border border-[var(--glass-border)] space-y-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                SEND US A MAIL
              </div>
              <form onSubmit={handleSubscribe} className="space-y-2.5">
                <input
                  type="text"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Your message (optional)"
                  aria-label="Your message"
                  className="w-full h-9 px-3.5 rounded-xl bg-[#070a18]/80 border border-[var(--glass-border)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[#FF6A2B]"
                />
                <div className="flex items-center gap-2">
                  <label htmlFor="wg-footer-email" className="sr-only">Your email</label>
                  <input
                    id="wg-footer-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Your email"
                    className="flex-1 min-w-0 h-10 px-4 rounded-full bg-[#070a18]/80 border border-[var(--glass-border)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[#FF6A2B]"
                  />
                  <button
                    type="submit"
                    disabled={sending}
                    aria-label="Send mail"
                    className="w-10 h-10 rounded-full bg-[#FF6A2B] hover:bg-[#ff7d47] disabled:opacity-60 text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                  >
                    {sending ? <LoaderCircle className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
                  </button>
                </div>
              </form>
              {statusMsg && (
                <p className={`text-xs font-medium ${statusError ? 'text-rose-400' : 'text-[#10B981]'}`}>{statusMsg}</p>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Divider Bar */}
        <div className="mt-8 pt-5 border-t border-[var(--divider)] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[var(--text-muted)]">
          <div>
            &copy; {currentYear}{' '}
            <a
              href="https://kalpitevolution.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#FF6A2B] hover:underline"
            >
              Kalpit Evolution
            </a>
            . All rights reserved.
          </div>

          <button
            type="button"
            onClick={() => setInfoModal('privacy')}
            className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-secondary)] hover:text-[#FF6A2B] cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4 text-[#FF6A2B]" />
            <span>Privacy Policy</span>
          </button>
        </div>
      </div>

      {/* Modal for Privacy Policy / About / Contact */}
      {infoModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setInfoModal(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="pitch-glass-elevated text-[var(--text-primary)] max-w-lg w-full rounded-3xl p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[var(--divider)] pb-3">
              <h3 className="font-display text-2xl font-bold uppercase">
                {infoModal === 'privacy'
                  ? 'Privacy Policy · worldgame.in'
                  : infoModal === 'about'
                  ? 'About World Games'
                  : 'Contact Us'}
              </h3>
              <button
                type="button"
                onClick={() => setInfoModal(null)}
                className="px-3 py-1.5 rounded-xl bg-[var(--input-bg)] border border-[var(--glass-border)] text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="text-sm text-[var(--text-secondary)] leading-relaxed space-y-2">
              {infoModal === 'privacy' ? (
                <>
                  <p>
                    World Games collects aggregate visit telemetry (path, device family, approximate state/country, session duration, and AI/bot crawler identification) solely to improve editorial coverage and site reliability.
                  </p>
                  <p>
                    Reader likes, shares, comments, and newsletter signups are stored without third-party ad tracking.
                  </p>
                </>
              ) : infoModal === 'about' ? (
                <p>
                  World Games (worldgame.in) publishes 12-section sports playbooks, traditional game profiles, and verified breaking sports news across global arenas, developed by Kalpit Evolution.
                </p>
              ) : (
                <p>
                  Reach our editorial and engineering team at <span className="font-semibold">hello@worldgame.in</span> or via{' '}
                  <a href="https://kalpitevolution.com/" target="_blank" rel="noopener noreferrer" className="text-[#FF6A2B] font-semibold hover:underline">
                    kalpitevolution.com
                  </a>.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </footer>
  );
}
