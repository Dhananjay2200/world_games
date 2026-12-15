import React, { useEffect, useState } from 'react';
import { apiUrl } from '../services/api';

const Ads = React.createContext(null);

export function AdsProvider({ children }) {
  const [ads, setAds] = useState(null);
  useEffect(() => {
    let controller;
    async function refresh() {
      if (document.hidden) return;
      controller?.abort();
      controller = new AbortController();
      try {
        const response = await fetch(apiUrl('/api/v1/admin-ops/public/site-config'), {
          cache: 'no-store', signal: controller.signal,
        });
        if (response.ok) setAds((await response.json()).ads);
      } catch {
        // Keep the last successful configuration until the next refresh.
      }
    }
    refresh();
    const timer = window.setInterval(refresh, 60000);
    window.addEventListener('focus', refresh);
    return () => {
      controller?.abort();
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, []);
  return <Ads.Provider value={ads}>{children}</Ads.Provider>;
}

export default function AdBanner({ slot = 'header', className = '' }) {
  const ads = React.useContext(Ads);
  const [failed, setFailed] = useState('');
  useEffect(() => setFailed(''), [ads]);
  if (!ads) return null;
  const enabled = Boolean(ads[`${slot}Slot`]);
  const rawImg = (ads[`${slot}ImageUrl`] || '').trim();
  if (!enabled || !rawImg || failed === rawImg) return null;

  const imgSrc = rawImg.startsWith('/api/') ? apiUrl(rawImg) : rawImg;
  const targetUrl = (ads[`${slot}TargetUrl`] || '').trim();

  const imgEl = (
    <img
      src={imgSrc}
      onError={() => setFailed(rawImg)}
      alt="Sponsored advertisement"
      loading="lazy"
      className="w-full max-h-[140px] object-contain rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)]"
    />
  );

  return (
    <div data-ad-slot={slot} className={`w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-3 ${className}`}>
      <div className="flex flex-col items-center gap-1">
        <span className="text-[10px] uppercase tracking-widest text-[var(--wg-muted)]">Sponsored</span>
        {targetUrl ? (
          <a href={targetUrl} target="_blank" rel="noopener noreferrer sponsored" className="block w-full">
            {imgEl}
          </a>
        ) : (
          <div className="w-full">{imgEl}</div>
        )}
      </div>
    </div>
  );
}
