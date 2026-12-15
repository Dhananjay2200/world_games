import { useEffect, useState } from 'react';
import { apiUrl } from './config';

// A listing can read existing translations but cannot trigger paid translation.
async function translateCards(items, language, signal, update) {
  const query = new URLSearchParams();
  items.forEach(item => query.append('ids', item.id));
  const response = await fetch(apiUrl('/api/v1/articles/translations/' + language + '?' + query), { signal });
  if (!response.ok) throw new Error();
  const cards = await response.json();
  const missing = items.filter(item => !cards[item.id]);
  update({ ...cards }, missing.length ? 'waiting' : '');
  if (!missing.length) return;
  const options = { sourceLanguage: 'en', targetLanguage: language };
  if (!window.Translator || await window.Translator.availability(options) !== 'available') {
    update(cards, 'unavailable');
    return;
  }
  const translator = await window.Translator.create({ ...options, signal });
  try {
    for (const item of missing) {
      if (signal.aborted) return;
      const title = await translator.translate(item.title, { signal });
      const summary = item.summary ? await translator.translate(item.summary, { signal }) : '';
      cards[item.id] = { title, summary };
      update({ ...cards }, 'waiting');
    }
    update(cards, '');
  } finally {
    translator.destroy();
  }
}

export function useTranslations(language, route, articles, article) {
  const [state, setState] = useState({});
  const full = route.view === 'article';
  const items = full ? (article && article.slug === route.slug ? [article] : [])
    : ['home', 'catalog'].includes(route.view) ? articles : [];
  const key = JSON.stringify([language, full, items.map(a => [a.id, a.updated_at, a.title, a.summary, full && a.content])]);

  useEffect(() => {
    if (language === 'en' || !items.length) return;
    const controller = new AbortController();
    const { signal } = controller;
    let last = {};
    const update = (translations, message) => {
      last = translations;
      if (!signal.aborted) setState({ key, translations, message });
    };
    async function load() {
      update({}, 'waiting');
      try {
        if (!full) {
          await translateCards(items, language, signal, update);
          return;
        }
        const path = '/api/v1/articles/id/' + article.id + '/translation/' + language;
        for (let i = 0; i < 6 && !signal.aborted; i++) {
          const response = await fetch(apiUrl(path), { method: 'POST', signal });
          if (response.status === 422) {
            update({}, 'unsupported');
            return;
          }
          if (response.status === 429) {
            update({}, 'quota');
            return;
          }
          if (response.status === 409) {
            await new Promise(resolve => setTimeout(resolve, 2000));
            continue;
          }
          if (!response.ok) throw new Error();
          update({ [article.id]: await response.json() }, '');
          return;
        }
        update(last, 'unavailable');
      } catch {
        update(last, 'unavailable');
      }
    }
    const timer = setTimeout(load, full ? 300 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [key]);
  const current = state.key === key ? state : {};
  const localize = item => item && current.translations?.[item.id]
    ? { ...item, ...current.translations[item.id] } : item;
  return { localize, message: current.message };
}
