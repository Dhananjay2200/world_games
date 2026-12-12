import React, { useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight, ShieldCheck } from 'lucide-react';
import { shortenCategory } from '../../utils/formatters';
import { apiUrl, sendFooterContactMail } from '../../services/api';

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

export default function NewsletterFooter({ categories = [], onSelectCategory, onOpenAll, onGoHome, onOpenPrivacy, onNavigatePage, onOpenCookieSettings, theme = 'dark' }) {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [liveSocial, setLiveSocial] = useState(null);

  useEffect(() => {
    let active = true;
    fetch(apiUrl('/api/v1/admin-ops/public/site-config'))
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d?.social) setLiveSocial(d.social);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const resolvedSocials = SOCIAL_LINKS.map((s) => {
    const key = s.name === 'YouTube' ? 'youtube' : s.name === 'Instagram' ? 'instagram' : s.name === 'Facebook' ? 'facebook' : 'x';
    const href = liveSocial ? liveSocial[key] : s.href;
    return { ...s, href };
  }).filter((s) => Boolean(s.href && s.href.trim()));
  const [statusMsg, setStatusMsg] = useState('');
  const [statusError, setStatusError] = useState(false);
  const [infoModal, setInfoModal] = useState(null);
  const currentYear = new Date().getFullYear();
  const isLight = theme === 'light';

  const topicList = categories.length > 0
    ? categories.slice(0, 8)
    : ['Team Sports', 'Combat Sports', 'Racquet Sports', 'Board & Strategy', 'Traditional Games', 'Athletics'];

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
      <div className="max-w-7xl mx-auto overflow-hidden bg-[var(--wg-surface)] border border-[var(--wg-border)] rounded-[28px] p-6 sm:p-8 lg:p-10 text-[var(--wg-text)] shadow-[var(--wg-shadow)]">
        <div className="grid grid-cols-1 min-w-0 md:grid-cols-2 lg:grid-cols-[1.05fr_1.35fr_0.75fr_1fr] gap-8 items-start">
          {/* 1. Brand Column */}
          <div className="space-y-4">
            <button
              type="button"
              onClick={onGoHome}
              className="w-full text-left bg-[var(--wg-void)] rounded-[12px] p-5 border border-[var(--wg-border)] flex flex-col gap-2 cursor-pointer transition-colors hover:border-[#7C3AED]/70"
            >
              <img
                src={isLight ? '/brand/logo-light.svg' : '/brand/logo-dark-transparent.svg'}
                alt="World Game"
                className="h-8 w-auto self-start"
              />
            </button>

            <p className="text-sm text-[var(--wg-muted)] leading-relaxed">
              Game news, releases, updates, playbooks, esports, Indian gaming, and global guides.
            </p>

            <div className="flex items-center justify-center md:justify-start gap-2.5">
              {resolvedSocials.map((s) => (
                <a
                  key={s.name}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`World Game on ${s.name}`}
                  className="w-11 h-11 rounded-full bg-[var(--wg-input-bg)] border border-[var(--wg-border)] text-[var(--wg-muted)] hover:text-[#7C3AED] hover:border-[#7C3AED]/60 flex items-center justify-center transition-colors"
                >
                  {s.icon}
                </a>
              ))}
            </div>
          </div>

          {/* 2. Explore Topics Column */}
          <div className="space-y-4">
            <h3 className="text-center font-display text-lg font-bold tracking-tight text-[var(--wg-text)]">
              Explore Topics
            </h3>
            <div className="grid grid-cols-2 gap-x-6 gap-y-2.5">
              {topicList.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => onSelectCategory?.(cat)}
                  className="group cursor-pointer text-left text-sm font-medium text-[var(--wg-muted)] hover:text-[#7C3AED] dark:hover:text-[#A3E635] transition-all duration-200 hover:translate-x-1 inline-flex items-center justify-between gap-1 py-1"
                >
                  <span className="truncate">{shortenCategory(cat) || cat}</span>
                  <ArrowRight className="w-3.5 h-3.5 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all shrink-0" />
                </button>
              ))}
              <button
                type="button"
                onClick={onOpenAll}
                className="col-span-2 mt-2 pt-2 border-t border-[var(--wg-border)] cursor-pointer text-center text-sm font-bold text-[#7C3AED] hover:underline inline-flex items-center justify-center gap-1"
              >
                <span>All stories</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 3. Quick Links Column */}
          <div className="space-y-4 text-center md:text-left">
            <h3 className="font-display text-lg font-bold tracking-tight text-[var(--wg-text)]">
              Quick Links
            </h3>
            <div className="flex flex-col items-center md:items-start gap-2.5">
              {[
                { label: 'Home', action: onGoHome },
                { label: 'About Us', action: () => setInfoModal('about') },
                { label: 'Contact Us', action: () => setInfoModal('contact') },
                { label: 'Privacy Policy', action: () => (onOpenPrivacy ? onOpenPrivacy() : (window.location.href = '/privacy-policy')) },
              ].map((lnk) => (
                <button
                  key={lnk.label}
                  type="button"
                  onClick={lnk.action}
                  className="group cursor-pointer text-sm font-medium text-[var(--wg-muted)] hover:text-[#7C3AED] transition-all duration-200 hover:translate-x-1 inline-flex items-center gap-1.5 py-1"
                >
                  <span>{lnk.label}</span>
                  <ArrowRight className="w-3.5 h-3.5 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
                </button>
              ))}
            </div>
          </div>

          {/* 4. Reach Us Column */}
          <div className="space-y-4">
            <h3 className="font-display text-lg font-bold tracking-tight text-[var(--wg-text)]">
              Reach Us
            </h3>
            <div className="bg-[var(--wg-input-bg)] rounded-[12px] p-4 border border-[var(--wg-border)] space-y-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--wg-muted)]">
                SEND US A MAIL
              </div>
              <form onSubmit={handleSubscribe} className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <label htmlFor="wg-footer-email" className="sr-only">Your email</label>
                  <input
                    id="wg-footer-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Your email"
                    className="flex-1 min-w-0 h-11 px-4 rounded-full bg-[var(--wg-surface)] border border-[var(--wg-border)] text-sm text-[var(--wg-text)] placeholder:text-[var(--wg-muted)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sending}
                    aria-label="Send mail"
                    className="w-11 h-11 rounded-full bg-[#7C3AED] hover:brightness-110 disabled:opacity-60 text-white flex items-center justify-center shrink-0 cursor-pointer transition-all"
                  >
                    {sending ? (
                      <img src="/brand/loader.svg" alt="" className="w-5 h-5" />
                    ) : (
                      <ArrowRight className="w-4 h-4" />
                    )}
                  </button>
                </div>
                <input
                  type="text"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Your message (optional)"
                  aria-label="Your message"
                  className="w-full h-9 px-3.5 rounded-[12px] bg-[var(--wg-surface)] border border-[var(--wg-border)] text-xs text-[var(--wg-text)] placeholder:text-[var(--wg-muted)] focus:outline-none"
                />
              </form>
              {statusMsg && (
                <p className={`text-xs font-medium ${statusError ? 'text-rose-400' : 'text-[#A3E635]'}`}>{statusMsg}</p>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Divider Bar */}
        <div className="mt-8 pt-5 border-t border-[var(--wg-border)] flex flex-col items-center justify-center gap-3 text-xs text-[var(--wg-muted)] text-center">
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
            {[
              { label: 'Editorial Policy', path: '/editorial-policy' },
              { label: 'Corrections', path: '/corrections' },
              { label: 'Terms', path: '/terms' },
              { label: 'Disclaimer', path: '/disclaimer' },
              { label: 'Request a Source', path: '/request-source' },
              { label: 'Grievance Officer', path: '/grievance' },
              { label: 'Image Credits', path: '/credits' },
            ].map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => (onNavigatePage ? onNavigatePage(item.path) : (window.location.href = item.path))}
                className="hover:text-[#7C3AED] transition-colors cursor-pointer"
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => onOpenCookieSettings?.()}
              className="hover:text-[#7C3AED] transition-colors cursor-pointer"
            >
              Cookie Settings
            </button>
          </div>
          <div>
            &copy; {currentYear} World Game. All rights reserved.<span className="hidden md:inline"> |</span>{' '}
            Developed by{' '}
            <a
              href="https://kalpitevolution.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#7C3AED] hover:underline"
            >
              Kalpit Evolution
            </a>
          </div>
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
            className="wg-surface text-[var(--wg-text)] max-w-lg w-full p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[var(--wg-border)] pb-3">
              <h3 className="font-display text-xl font-bold">
                {infoModal === 'privacy'
                  ? 'Privacy Policy · worldgame.in'
                  : infoModal === 'about'
                  ? 'About World Game'
                  : 'Contact Us'}
              </h3>
              <button
                type="button"
                onClick={() => setInfoModal(null)}
                className="px-3 py-1.5 rounded-[12px] bg-[var(--wg-input-bg)] border border-[var(--wg-border)] text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="text-sm text-[var(--wg-muted)] leading-relaxed space-y-2">
              {infoModal === 'privacy' ? (
                <>
                  <p>
                    World Game collects aggregate visit telemetry (path, device family, approximate state/country, session duration, and AI/bot crawler identification) solely to improve editorial coverage and site reliability.
                  </p>
                  <p>
                    Reader likes, shares, comments, and newsletter signups are stored without third-party ad tracking.
                  </p>
                </>
              ) : infoModal === 'about' ? (
                <p>
                  World Game (worldgame.in) publishes game playbooks, news, releases, esports coverage, and global gaming guides, developed by Kalpit Evolution.
                </p>
              ) : (
                <p>
                  Reach our editorial and engineering team at <span className="font-semibold text-[var(--wg-text)]">hello@worldgame.in</span> or via{' '}
                  <a href="https://kalpitevolution.com/" target="_blank" rel="noopener noreferrer" className="text-[#7C3AED] font-semibold hover:underline">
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
