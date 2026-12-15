import { useEffect, useState } from 'react';
import { apiUrl } from './config';

// Starting a language pack download requires a user gesture.
let selectedPack;
export function prepareTranslation(language) {
  if (selectedPack?.language === language) return;
  selectedPack?.ready.then(translator => translator?.destroy());
  selectedPack = null;
  if (language === 'en' || !window.Translator) return;
  const pack = { language };
  selectedPack = pack;
  pack.ready = openTranslator(language).catch(() => null);
}

async function openTranslator(language) {
  const options = { sourceLanguage: 'en', targetLanguage: language };
  if (!window.Translator || await window.Translator.availability(options) === 'unavailable') return null;
  return window.Translator.create(options);
}

async function browserTranslator(language) {
  const pack = selectedPack?.language === language ? selectedPack : null;
  if (pack) {
    selectedPack = null;
    const translator = await pack.ready;
    if (translator) return translator;
  }
  return openTranslator(language);
}

async function translateArticle(article, language, signal, update) {
  const translator = await browserTranslator(language);
  if (!translator) throw new Error('Translation unavailable');
  try {
    const result = {};
    for (const field of ['title', 'summary', 'content']) {
      if (!article[field]) continue;
      // Keep code, URLs, Markdown delimiters and paragraph breaks intact.
      const parts = article[field].split(/(```[\s\S]*?```|`[^`\n]*`|https?:\/\/[^\s)]+|\]\([^\n)]*\)|^[ \t]*(?:#{1,6}|[-*+>]|\d+[.)])[ \t]+|\n+|\*+|__|!?\[|\||<[^>\n]+>)/gm);
      for (let i = 0; i < parts.length; i += 2) {
        if (signal.aborted) return;
        const text = parts[i].trim();
        if (/[a-z]/i.test(text)) {
          const translated = await translator.translate(text, { signal });
          parts[i] = parts[i].replace(text, () => translated);
        }
      }
      result[field] = parts.join('');
      update({ [article.id]: { ...result } }, 'waiting');
    }
    update({ [article.id]: result }, '');
  } finally {
    translator.destroy();
  }
}

// A listing can read existing translations but cannot trigger paid translation.
async function translateCards(items, language, signal, update) {
  const query = new URLSearchParams();
  items.forEach(item => query.append('ids', item.id));
  let cards = {};
  try {
    const response = await fetch(apiUrl('/api/v1/articles/translations/' + language + '?' + query), { signal });
    if (response.ok) cards = await response.json();
  } catch {
    if (signal.aborted) return;
  }
  const missing = items.filter(item => !cards[item.id]);
  update({ ...cards }, missing.length ? 'waiting' : '');
  if (!missing.length) return;
  const translator = await browserTranslator(language);
  if (!translator) {
    update(cards, 'unavailable');
    return;
  }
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
  const [attempt, setAttempt] = useState(0);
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
        // Another reader may still be translating a long article.
        const deadline = Date.now() + 60000;
        for (let i = 0; !signal.aborted && Date.now() < deadline; i++) {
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
            await new Promise(resolve => setTimeout(resolve, Math.min(5000, 1000 * (i + 1))));
            continue;
          }
          if (!response.ok) throw new Error();
          update({ [article.id]: await response.json() }, '');
          return;
        }
        update(last, 'unavailable');
      } catch {
        if (full && !signal.aborted) {
          try {
            await translateArticle(article, language, signal, update);
            return;
          } catch { /* Keep any fields already translated. */ }
        }
        update(last, 'unavailable');
      }
    }
    const timer = setTimeout(load, full ? 300 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [key, attempt]);
  const current = state.key === key ? state : {};
  const localize = item => item && current.translations?.[item.id]
    ? { ...item, ...current.translations[item.id] } : item;
  return { localize, message: current.message, retry: () => setAttempt(n => n + 1) };
}
