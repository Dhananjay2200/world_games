import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Star, Trash2 } from 'lucide-react';


import { CheckCircle2, Clock, Layers, RefreshCw, Repeat } from 'lucide-react';
import { apiUrl } from '../../config';

export default function CategoriesPage({ initialCategories, articleCategories, onSave }) {
  const [editing, setEditing] = useState(false);
  const requestId = useRef(0);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadCycles = useCallback(async () => {
    const id = ++requestId.current;
    setError('');
    try {
      const res = await fetch(apiUrl('/api/v1/automation/topic-cycles'), { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (id === requestId.current) setData(json);
    } catch (err) {
      if (id === requestId.current) setError(err?.message || 'Failed to load topic cycles.');
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCycles();
    const timer = setInterval(loadCycles, 15000);
    return () => clearInterval(timer);
  }, [loadCycles]);

  const topics = data?.topics || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Category and Tag</h1>
          <p className="text-xs text-[var(--wg-muted)]">
            Each full round covers all {data?.total_topics ?? '...'} enabled categories once. Extra slots rotate daily at midnight IST.
          </p>
        </div>
        <button type="button" aria-expanded={editing} aria-controls="category-editor" onClick={() => setEditing(value => !value)} className="ml-auto rounded-xl bg-[#7C3AED] px-4 py-3 text-xs font-semibold text-white">{editing ? 'Hide editor' : 'Add or edit categories'}</button>
        <button
          type="button"
          onClick={loadCycles}
          className="h-10 rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] px-4 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:border-[#7C3AED]"
        >
          <RefreshCw className="w-3.5 h-3.5 text-[#7C3AED]" /> Refresh
        </button>
      </div>

      <div id="category-editor" hidden={!editing}>
        {initialCategories.length ? (
          <CategoryEditor articleCategories={articleCategories} initialCategories={initialCategories} onSave={async items => {
            const saved = await onSave(items);
            await loadCycles();
            return saved;
          }} />
        ) : <p>Waiting for category settings...</p>}
      </div>

      <h2 className="font-display text-base font-bold">Publishing tracker</h2>
      {error && (
        <div className="rounded-[12px] border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-400 font-semibold">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="wg-surface p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[var(--wg-muted)]">
            <span>Current Cycle</span>
            <Repeat className="w-4 h-4 text-[#7C3AED]" />
          </div>
          <p className="font-display text-2xl font-bold">
            {data ? `${data.current_cycle} / ${data.total_cycles}` : '-'}
          </p>
          <p className="text-[11px] text-[var(--wg-muted)]">
            Completed today: {data?.completed_cycles ?? 0}
          </p>
        </div>

        <div className="wg-surface p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[var(--wg-muted)]">
            <span>Published / Target</span>
            <CheckCircle2 className="w-4 h-4 text-[#A3E635]" />
          </div>
          <p className="font-display text-2xl font-bold">
            {data ? `${data.published_today} / ${data.daily_limit}` : '-'}
          </p>
          <p className="text-[11px] text-[var(--wg-muted)]">Today (IST) / {data?.outside_cycle ?? 0} outside rotation</p>
        </div>

        <div className="wg-surface p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[var(--wg-muted)]">
            <span>Next category</span>
            <Clock className="w-4 h-4 text-[#7C3AED]" />
          </div>
          <p className="font-display text-xl font-bold truncate">
            {data?.next_topic || (data ? 'Quota Reached' : '-')}
          </p>
          <p className="text-[11px] text-[var(--wg-muted)]">Next scheduled category</p>
        </div>

        <div className="wg-surface p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[var(--wg-muted)]">
            <span>All-Time Published</span>
            <Layers className="w-4 h-4 text-[#A3E635]" />
          </div>
          <p className="font-display text-2xl font-bold">
            {data ? data.total_published_all_time.toLocaleString() : '-'}
          </p>
          <p className="text-[11px] text-[var(--wg-muted)]">Total published articles</p>
        </div>
      </div>

      <div className="wg-surface overflow-x-auto">
        {loading && !data ? (
          <p className="p-6 text-xs text-[var(--wg-muted)]">Loading publishing progress...</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--wg-border)] text-[var(--wg-muted)] uppercase text-[11px]">
              <tr>
                <th className="p-3.5">#</th>
                <th className="p-3.5">Category</th>
                <th className="p-3.5">Type</th>
                <th className="p-3.5">Published / Target</th>
                <th className="p-3.5">Progress</th>
                <th className="p-3.5 text-right">All-Time Published</th>
                <th className="p-3.5 text-right">Cycle #{data?.current_cycle ?? 1} Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--wg-border)]">
              {topics.map((t) => {
                const pct = t.target_today > 0 ? Math.min(100, Math.round((t.written_today / t.target_today) * 100)) : 0;
                return (
                  <tr key={t.key} className="hover:bg-[var(--wg-input-bg)]/40">
                    <td className="p-3.5 font-mono text-[var(--wg-muted)]">{t.order}</td>
                    <td className="p-3.5 font-semibold text-[var(--wg-text)]">{t.name}
                      {t.children?.length > 0 && <div className="mt-2 flex max-w-sm flex-wrap gap-1">
                        {t.children.map(child => <span key={child.id}
                          className={child.name === t.subcategory ? 'rounded-lg bg-[#7C3AED] text-white px-2 py-1 text-xs' : 'rounded-lg bg-[var(--wg-input-bg)] px-2 py-1 text-xs'}>
                          {child.name === t.subcategory && 'Next ? '}{child.name} {child.written_today}/{child.target_today}
                        </span>)}
                      </div>}
                    </td>
                    <td className="p-3.5">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--wg-input-bg)] border border-[var(--wg-border)]">
                        {t.article_type}
                      </span>
                    </td>
                    <td className="p-3.5 font-mono font-bold">
                      {t.written_today} / {t.target_today}
                    </td>
                    <td className="p-3.5 w-40">
                      <div className="h-2 rounded-full bg-[var(--wg-input-bg)] overflow-hidden">
                        <div className="h-full bg-[#7C3AED]" style={{ width: `${pct}%` }} />
                      </div>
                    </td>
                    <td className="p-3.5 text-right font-mono">{t.total_written.toLocaleString()}</td>
                    <td className="p-3.5 text-right">
                      {t.is_next ? (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#7C3AED] text-white">
                          Up Next
                        </span>
                      ) : t.in_current_cycle_done ? (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#A3E635]/20 text-[#A3E635]">
                          Done
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-[var(--wg-input-bg)] text-[var(--wg-muted)]">
                          Pending
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function CategoryEditor({ initialCategories = [], articleCategories = [], onSave }) {
  const [cats, setCats] = useState(() => initialCategories);
  const [newName, setNewName] = useState('');
  const [source, setSource] = useState('');
  const [destination, setDestination] = useState('');
  const pending = cats.flatMap(c => c.mergeFrom || []);
  const sources = [...new Set([...cats.map(c => c.name), ...articleCategories])]
    .filter(name => !pending.includes(name));

  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (pending.length && !window.confirm('Move all affected articles and save these merges?')) return;
    setBusy(true);
    try { setCats(await onSave(cats)); setNote('Categories saved.'); }
    catch (err) { setNote(err.message); }
    finally { setBusy(false); }
  };
  const persist = (next) => {
    setCats(next);
    setNote('Unsaved changes');
  };

  const setChildren = (row, children) => persist(cats.map(c => c.id === row.id ? {...c, children} : c));

  const move = (idx, dir) => {
    const t = idx + dir;
    if (t < 0 || t >= cats.length) return;
    const copy = [...cats];
    [copy[idx], copy[t]] = [copy[t], copy[idx]];
    persist(copy.map((c, i) => ({ ...c, order: i })));
  };

  return (
    <fieldset disabled={busy} className="min-w-0 space-y-4">
      <p className="text-xs text-[var(--wg-muted)]">Publishing gives a category an equal share of the daily target. Menu visibility is independent. Renaming moves articles with the category. Enabled subcategories share its quota. Removing a subcategory keeps its articles under the parent.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!newName.trim()) return;
          if (cats.some(c => c.name.trim().toLowerCase() === newName.trim().toLowerCase())) {
            setNote('This category already exists.');
            return;
          }
          persist([
            ...cats,
            {
              id: `wg-cat-${Date.now()}`,
              name: newName.trim(),
              slug: newName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-'),
              isDefault: false,
              showInMenu: true,
              inCycle: true,
              seoIntro: `Guides & updates for ${newName.trim()}.`,
              order: cats.length,
            },
          ]);
          setNewName('');
        }}
        className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-4 flex flex-wrap gap-2 max-w-xl"
      >
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="New category name…"
          className="h-10 min-w-0 flex-1 rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] px-3 text-xs outline-none"
        />
        <button type="submit" className="h-10 rounded-[12px] bg-[#7C3AED] px-4 text-xs font-semibold text-white inline-flex items-center gap-1 cursor-pointer">
          <Plus className="w-4 h-4" /> Add
        </button>
      </form>
      <details className="rounded-xl border border-[var(--wg-border)] p-4">
        <summary className="cursor-pointer text-sm font-semibold">Merge existing categories</summary>
        <p className="my-2 text-xs text-[var(--wg-muted)]">Moves all articles and removes the old menu entry when saved. Matching subcategory names are retained. Other articles stay under the destination parent.</p>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select aria-label="Merge from" value={source} onChange={e => setSource(e.target.value)} className="rounded-lg bg-[var(--wg-input-bg)] p-2">
            <option value="">Old category</option>
            {sources.map(name => <option key={name}>{name}</option>)}
          </select>
          <select aria-label="Merge into" value={destination} onChange={e => setDestination(e.target.value)} className="rounded-lg bg-[var(--wg-input-bg)] p-2">
            <option value="">Destination</option>
            {cats.filter(c => c.name !== source).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <button type="button" className="rounded-lg bg-[#7C3AED] px-3 py-2 text-white disabled:opacity-50"
            disabled={!source || !cats.some(c => c.id === destination && c.name !== source)}
            onClick={() => {
              const previous = cats.find(c => c.name === source);
              persist(cats.filter(c => c.name !== source).map(c => c.id === destination
                ? {...c, mergeFrom: [...(c.mergeFrom || []), ...(previous?.mergeFrom || []), source]} : c));
              setSource('');
              setDestination('');
            }}>Queue merge</button>
        </div>
        {cats.filter(c => c.mergeFrom?.length).map(c => <p key={c.id} className="mt-2 text-xs">{c.mergeFrom.join(', ')} ? {c.name}</p>)}
      </details>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <button type="button" onClick={save} disabled={busy || !cats.length} className="rounded-lg px-4 py-2 bg-[#7C3AED] text-white disabled:opacity-50">{busy ? 'Saving...' : 'Save categories'}</button>
        <span role="status">{note}</span>
        <span className="text-xs text-[var(--wg-muted)]">{cats.filter(c => c.inCycle).length} selected for publishing</span>
      </div>

      <div className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-[var(--wg-border)] text-left text-[var(--wg-muted)] bg-[var(--wg-input-bg)]">
              <th className="p-3">Order</th>
              <th className="p-3">Name &amp; SEO Intro</th>
              <th className="p-3">Menu</th>
              <th className="p-3">Publishing</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--wg-border)]">
            {cats.map((c, idx) => (
              <tr key={c.id}>
                <td className="p-3">
                  <button type="button" onClick={() => move(idx, -1)} className="p-1 cursor-pointer"><ArrowUp className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => move(idx, 1)} className="p-1 cursor-pointer"><ArrowDown className="w-3.5 h-3.5" /></button>
                </td>
                <td className="p-3 space-y-1">
                  <input
                    type="text"
                    value={c.name}
                    onChange={(e) => persist(cats.map((x) => (x.id === c.id ? { ...x, name: e.target.value } : x)))}
                    className="font-semibold bg-transparent w-full outline-none"
                  />
                  <input
                    type="text"
                    value={c.seoIntro}
                    onChange={(e) => persist(cats.map((x) => (x.id === c.id ? { ...x, seoIntro: e.target.value } : x)))}
                    className="text-[11px] text-[var(--wg-muted)] bg-transparent w-full outline-none"
                  />
                  <details className="pt-2 min-w-56">
                    <summary className="cursor-pointer text-xs font-semibold text-[var(--wg-muted)]">
                      Subcategories ({(c.children || []).filter(child => child.enabled).length} enabled)
                    </summary>
                    {(c.children || []).map(child => (
                      <div key={child.id} className="mt-2 flex items-center gap-2">
                        <input type="checkbox" aria-label={'Enable ' + child.name} checked={child.enabled}
                          onChange={e => setChildren(c, c.children.map(x => x.id === child.id ? {...x, enabled: e.target.checked} : x))} />
                        <input aria-label={'Subcategory of ' + c.name} value={child.name} maxLength={100}
                          className="min-w-0 flex-1 rounded-lg bg-[var(--wg-input-bg)] px-2 py-2 text-xs"
                          onChange={e => setChildren(c, c.children.map(x => x.id === child.id ? {...x, name: e.target.value} : x))} />
                        <button type="button" aria-label={'Remove ' + child.name} className="text-rose-400"
                          onClick={() => setChildren(c, c.children.filter(x => x.id !== child.id))}><Trash2 size={14} /></button>
                      </div>
                    ))}
                    <button type="button" className="mt-2 rounded-lg bg-[#7C3AED] px-3 py-2 text-xs text-white"
                      onClick={() => setChildren(c, [...(c.children || []), {id: 'child-' + Date.now(), name: '', enabled: true}])}>
                      Add subcategory
                    </button>
                  </details>
                </td>
                <td className="p-3">
                  <input type="checkbox" checked={c.showInMenu} onChange={(e) => persist(cats.map((x) => (x.id === c.id ? { ...x, showInMenu: e.target.checked } : x)))} />
                </td>
                <td className="p-3">
                  <label className="inline-flex items-center gap-2 whitespace-nowrap">
                    <input type="checkbox" checked={!!c.inCycle}
                      onChange={(e) => persist(cats.map(x => x.id === c.id ? {...x, inCycle: e.target.checked} : x))} />
                    {c.cycleType === 'NEWS' ? 'News' : 'Playbook'}
                  </label>
                </td>
                <td className="p-3 text-right">
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => persist(cats.map((x) => ({ ...x, isDefault: x.id === c.id })))}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                        c.isDefault ? 'bg-[#7C3AED] text-white' : 'border border-[var(--wg-border)]'
                      }`}
                    >
                      <Star className="w-3 h-3" /> {c.isDefault ? 'Default' : 'Set default'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (cats.length > 1 && window.confirm('Remove this empty category? Merge categories with articles first.')) {
                          persist(cats.filter((x) => x.id !== c.id));
                        }
                      }}
                      className="p-1.5 text-red-400 cursor-pointer disabled:invisible"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </fieldset>
  );
}
