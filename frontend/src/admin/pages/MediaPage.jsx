import React, { useEffect, useState } from 'react';
import { apiUrl } from '../../config';

export default function MediaPage({ duplicatesOnly = false, onReplace }) {
  const [working, setWorking] = useState(null);
  const [notice, setNotice] = useState('');
  const [visible, setVisible] = useState(12);
  const [gridLimit, setGridLimit] = useState(24);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState(duplicatesOnly);
  const [reload, setReload] = useState(0);
  const [report, setReport] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setError(false);
      setReport(null);
      try {
        const token = localStorage.getItem('worldgames_admin_token');
        const res = await fetch(apiUrl('/api/v1/admin-ops/image-usage'), {
          signal: controller.signal, cache: 'no-store',
          headers: { Authorization: 'Bearer ' + token },
        });
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (!controller.signal.aborted) setReport(data);
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    }
    load();
    return () => controller.abort();
  }, [reload]);

  const q = search.trim().toLowerCase();
  const items = (report?.items || [])
    .filter(item => (!filter || item.ids.length > 1) && (!q || `${item.title} ${item.license || ''} ${item.ids.map(id => `wg-${id}`).join(' ')}`.toLowerCase().includes(q)))
    .slice()
    .sort((a, b) => {
      if (filter && b.ids.length !== a.ids.length) return b.ids.length - a.ids.length;
      return Math.max(...b.ids) - Math.max(...a.ids);
    });
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-lg font-bold">Published images</h2>
        <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
          <input
            type="search"
            value={search}
            onChange={e => { setSearch(e.target.value); setGridLimit(24); }}
            placeholder="Search title, WG-id, licence..."
            className="h-9 rounded-lg border border-[var(--wg-border)] bg-[var(--wg-input-bg)] px-3 text-xs font-normal"
          />
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={filter} onChange={e => { setFilter(e.target.checked); setGridLimit(24); }} />
            Reused only
          </label>
          <button className="rounded-lg border border-[var(--wg-border)] px-3 py-2 cursor-pointer" onClick={() => setReload(n => n + 1)}>Refresh</button>
        </div>
      </div>
      {!report ? <p role="status">{error ? 'Unable to load image usage.' : 'Checking published images...'}</p> : <>
        <dl className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          {[
            ['Articles', report.total], ['Distinct images', report.items.length],
            ['Reused images', report.reused], ['Extra uses', report.duplicates], ['Missing', report.missing.length],
          ].map(([label, value]) => (
            <div key={label} className="wg-surface p-4">
              <dt className="text-xs text-[var(--wg-muted)]">{label}</dt>
              <dd className="font-display text-2xl font-bold">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="text-xs text-[var(--wg-muted)]">Compared image URLs and available visual fingerprints. {report.hashed} articles have fingerprints.</p>
        {notice && <p role="status" className="text-sm">{notice}</p>}
        {[
          ['Missing images', report.missing_articles, 'Find a relevant photo or generate an illustration.'],
          ['Check image relevance', report.mismatches, 'Review the photo and caption before replacing it.'],
        ].map(([label, articles, hint]) => articles?.length > 0 && (
          <details key={label} className="wg-surface p-4">
            <summary className="cursor-pointer font-semibold">{label} ({articles.length})</summary>
            <p className="my-3 text-xs text-[var(--wg-muted)]">{hint} Generation may use image credits.</p>
            {articles.slice(-visible).reverse().map(item => (
              <div key={item.id} className="flex flex-wrap items-center gap-3 border-t border-[var(--wg-border)] py-3 text-xs">
                {item.url && <img src={item.url} alt="" loading="lazy" className="w-28 aspect-video object-cover rounded-lg" />}
                <div className="flex-1 min-w-40">
                  <strong>WG-{item.id} - {item.title}</strong>
                  <p className="mt-1 text-[var(--wg-muted)]">{item.caption || 'No caption'}</p>
                </div>
                {onReplace && <button type="button" disabled={working !== null}
                  className="rounded-lg bg-[#7C3AED] px-3 py-2 text-white disabled:opacity-50"
                  onClick={async () => {
                    setWorking(item.id);
                    setNotice('');
                    try {
                      await onReplace(item.id);
                      setNotice('Image replaced for WG-' + item.id);
                      setReload(n => n + 1);
                    } catch (err) { setNotice(err.message); }
                    finally { setWorking(null); }
                  }}>{working === item.id ? 'Finding image...' : item.url ? 'Replace image' : 'Find image'}</button>}
              </div>
            ))}
            {visible < articles.length && <button className="text-sm" onClick={() => setVisible(n => n + 12)}>Show more</button>}
          </details>
        ))}
        {!items.length && <p className="text-sm">{filter ? 'No reused images found.' : 'No published images.'}</p>}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {items.slice(0, gridLimit).map(m => {
            const latestId = Math.max(...m.ids);
            return (
              <article key={`${latestId}-${m.url}`} className="wg-surface overflow-hidden">
                <img src={m.url} alt={m.title} loading="lazy" className="aspect-video w-full object-cover" />
                <div className="p-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <strong className={m.ids.length > 1 ? 'text-amber-500' : ''}>{m.ids.length} {m.ids.length === 1 ? 'article' : 'articles'}</strong>
                    <span className="text-[11px] font-mono text-[var(--wg-muted)]">WG-{latestId}</span>
                  </div>
                  <p className="line-clamp-2">{m.title}</p>
                  <p className="text-[var(--wg-muted)] break-words">{m.license || 'License unavailable'}</p>
                  <details>
                    <summary className="cursor-pointer">Attribution and article IDs</summary>
                    <p className="break-all mt-2">{m.credit || 'Attribution unavailable'}</p>
                    <p className="mt-2">{m.ids.slice().sort((a, b) => b - a).join(', ')}</p>
                  </details>
                </div>
              </article>
            );
          })}
        </div>
        {gridLimit < items.length && (
          <div className="flex justify-center pt-2">
            <button type="button" onClick={() => setGridLimit(n => n + 24)} className="rounded-lg border border-[var(--wg-border)] px-4 py-2 text-xs font-semibold cursor-pointer hover:border-[#7C3AED]">
              Show more ({items.length - gridLimit} remaining)
            </button>
          </div>
        )}
      </>}
    </section>
  );
}
