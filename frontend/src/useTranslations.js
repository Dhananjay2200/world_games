import { useEffect, useState } from 'react';
import { apiUrl } from './config';

export function useTranslations(language, route, articles, article) {
  const [state, setState] = useState({});
  const full = route.view === 'article';
  const items = full ? (article && article.slug === route.slug ? [article] : [])
    : route.view === 'home' ? articles : route.view === 'catalog' ? articles : [];
  const key = JSON.stringify([language, full, items.map(a => [a.id, a.updated_at, a.title, a.summary, full && a.content])]);
  useEffect(() => {
    if (language === 'en' || !items.length) return;
    const controller = new AbortController();
    const { signal } = controller;
    const translations = {};
    async function load() {
      setState({ key, translations, message: 'waiting' });
      let failed = false;
      for (const item of items) {
        if (signal.aborted) return;
        try {
          const response = await fetch(apiUrl('/api/v1/articles/id/' + item.id + '/translation/' + language + '?full=' + full), { signal });
          if (!response.ok) throw new Error();
          translations[item.id] = await response.json();
          if (!signal.aborted) setState({ key, translations: { ...translations }, message: 'waiting' });
        } catch {
          if (signal.aborted) return;
          failed = true;
          if (item === items[0]) break;
        }
      }
      if (!signal.aborted) setState({ key, translations, message: failed ? 'unavailable' : '' });
    }
    load();
    return () => controller.abort();
  }, [key]);
  const current = state.key === key ? state : {};
  const localize = item => item && current.translations?.[item.id]
    ? { ...item, ...current.translations[item.id] } : item;
  return { localize, message: current.message };
}
