import { useEffect, useState } from 'react';
import { apiUrl } from '../config';

let installedId;
let lastPage;
let configRequest;

export function publicSiteConfig() {
  if (!configRequest) {
    configRequest = fetch(apiUrl('/api/v1/admin-ops/public/site-config'), { cache: 'no-store' })
      .then(res => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .catch(() => { configRequest = null; });
  }
  return configRequest;
}

function install(id) {
  installedId = id;
  window.dataLayer ||= [];
  window.gtag ||= function () { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', id, {
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
  document.head.appendChild(script);
}

export function useGoogleAnalytics(route) {
  const [accepted, setAccepted] = useState(() => {
    try { return localStorage.getItem('wg_cookie_consent') === 'all'; }
    catch { return false; }
  });

  useEffect(() => {
    if (!accepted || route.view === 'admin') {
      if (installedId) window['ga-disable-' + installedId] = true;
      lastPage = null;
      return;
    }
    let cancelled = false;
    const page = location.origin + location.pathname;
    publicSiteConfig().then(config => {
      const id = config?.ga4Id;
      if (cancelled || !/^G-[A-Z0-9]{4,20}$/.test(id) || lastPage === page) return;
      window['ga-disable-' + id] = false;
      if (!installedId) install(id);
      window.gtag('event', 'page_view', {
        send_to: id,
        page_location: page,
        page_referrer: lastPage || document.referrer.split(/[?#]/)[0],
        page_title: route.slug || route.view,
      });
      lastPage = page;
    });
    return () => { cancelled = true; };
  }, [accepted, route]);
  return setAccepted;
}
