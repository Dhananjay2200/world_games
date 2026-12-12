import React, { useEffect, useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import { apiUrl, shareArticle } from '../../services/api';

function resolveShareLink(template, fallback, vars) {
  const raw = (template || '').trim() || fallback;
  return raw
    .replaceAll('{url}', encodeURIComponent(vars.url))
    .replaceAll('{title}', encodeURIComponent(vars.title))
    .replaceAll('{text}', encodeURIComponent(vars.text));
}

export default function ShareModal({ article, onClose, onShared }) {
  const [copied, setCopied] = useState('');
  const [shareCfg, setShareCfg] = useState(null);

  useEffect(() => {
    let active = true;
    fetch(apiUrl('/api/v1/admin-ops/public/site-config'), { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d?.share) setShareCfg(d.share);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  if (!article) return null;

  const shareUrl = `${window.location.origin}/article/${encodeURIComponent(article.slug)}`;
  const shareText = `${article.title} — ${shareUrl}`;

  const recordShare = () => {
    if (typeof article.id === 'number') {
      shareArticle(article.id)
        .then((res) => {
          if (typeof res?.shares_count === 'number') {
            onShared?.(article.id, res.shares_count);
          }
        })
        .catch(() => {});
    } else {
      onShared?.(article.id, (article.shares_count ?? 0) + 1);
    }
  };

  const handleCopy = async (label = 'Link copied') => {
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      // ignore clipboard errors
    }
    recordShare();
    setCopied(label);
    setTimeout(() => setCopied(''), 2200);
  };

  const handleInstagram = async () => {
    await handleCopy('Link copied for Instagram');
    const igHref = resolveShareLink(shareCfg?.instagram, 'https://www.instagram.com/', {
      url: shareUrl,
      title: article.title || '',
      text: shareText,
    });
    window.open(igHref, '_blank', 'noopener,noreferrer');
  };

  const platforms = [
    {
      name: 'WhatsApp',
      href: resolveShareLink(shareCfg?.whatsapp, 'https://wa.me/?text={text}', {
        url: shareUrl,
        title: article.title || '',
        text: shareText,
      }),
      accent: 'bg-[#25D366]/15 text-[#25D366] border-[#25D366]/35',
      icon: (
        <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.79 14.12c-.24.68-1.41 1.3-1.95 1.38-.5.08-1.13.11-1.82-.11-.42-.13-.96-.31-1.65-.61-2.91-1.26-4.81-4.2-4.96-4.4-.14-.2-1.18-1.57-1.18-3 0-1.43.75-2.13 1.01-2.42.27-.29.58-.36.77-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.82 2 .89 2.14.07.15.12.32.02.52-.1.2-.15.32-.29.49-.15.17-.31.38-.44.51-.15.15-.3.31-.13.6.17.29.75 1.24 1.61 2.01 1.11.99 2.04 1.3 2.33 1.44.29.15.46.12.63-.07.17-.19.73-.85.92-1.14.19-.29.39-.24.65-.15.27.1 1.69.8 1.98.94.29.15.48.22.55.34.07.12.07.7-.17 1.38z" />
        </svg>
      ),
    },
    {
      name: 'X (Twitter)',
      href: resolveShareLink(shareCfg?.x, 'https://twitter.com/intent/tweet?text={title}&url={url}', {
        url: shareUrl,
        title: article.title || '',
        text: shareText,
      }),
      accent: 'bg-white/10 text-[var(--text-primary)] border-[var(--glass-border)]',
      icon: (
        <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M18.244 2H21.5l-7.11 8.13L22.75 22h-6.54l-5.12-6.7L5.23 22H1.97l7.6-8.69L1.5 2h6.7l4.63 6.12L18.244 2zm-1.14 18h1.8L7.23 3.9H5.3L17.104 20z" />
        </svg>
      ),
    },
    {
      name: 'Facebook',
      href: resolveShareLink(shareCfg?.facebook, 'https://www.facebook.com/sharer/sharer.php?u={url}', {
        url: shareUrl,
        title: article.title || '',
        text: shareText,
      }),
      accent: 'bg-[#1877F2]/15 text-[#3b82f6] border-[#1877F2]/35',
      icon: (
        <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
        </svg>
      ),
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Share dispatch"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="pitch-glass max-w-md w-full rounded-3xl p-6 space-y-5"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--divider)] pb-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#FF6A2B] uppercase tracking-wider">Share Story</div>
            <h3 className="font-display font-bold text-xl leading-snug line-clamp-2 mt-1">
              {article.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="min-w-[44px] min-h-[44px] rounded-xl border border-[var(--glass-border)] flex items-center justify-center shrink-0 hover:border-[#FF6A2B]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {platforms.map((p) => (
            <a
              key={p.name}
              href={p.href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={recordShare}
              className={`min-h-[48px] px-4 rounded-2xl border flex items-center gap-3 font-semibold text-sm transition-transform active:scale-[0.98] ${p.accent}`}
            >
              {p.icon}
              <span>{p.name}</span>
            </a>
          ))}

          <button
            type="button"
            onClick={handleInstagram}
            className="min-h-[48px] px-4 rounded-2xl border bg-[#E4405F]/15 text-[#E4405F] border-[#E4405F]/35 flex items-center gap-3 font-semibold text-sm transition-transform active:scale-[0.98]"
          >
            <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2zm-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6zm9.65 1.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5zM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" />
            </svg>
            <span>Instagram</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => handleCopy('Link copied to clipboard')}
          className="w-full min-h-[48px] px-4 rounded-2xl border border-[var(--glass-border)] bg-[var(--input-bg)] flex items-center justify-between gap-3 text-sm font-semibold hover:border-[#FF6A2B]"
        >
          <span className="truncate text-[var(--text-secondary)]">{copied || shareUrl}</span>
          {copied ? <Check className="w-4 h-4 text-[#10B981] shrink-0" /> : <Copy className="w-4 h-4 shrink-0" />}
        </button>
      </div>
    </div>
  );
}
