import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Star, Trash2 } from 'lucide-react';


export default function CategoriesPage({ initialCategories = [], onSave }) {
  const [cats, setCats] = useState(() => initialCategories);
  const [newName, setNewName] = useState('');

  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try { setCats(await onSave(cats)); setNote('Categories saved.'); }
    catch (err) { setNote(err.message); }
    finally { setBusy(false); }
  };
  const persist = (next) => {
    setCats(next);
    setNote('Unsaved changes');
  };

  const move = (idx, dir) => {
    const t = idx + dir;
    if (t < 0 || t >= cats.length) return;
    const copy = [...cats];
    [copy[idx], copy[t]] = [copy[t], copy[idx]];
    persist(copy.map((c, i) => ({ ...c, order: i })));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Categories &amp; Tags</h1>
        <p className="text-xs text-[var(--wg-muted)]">Menu order and visibility apply on the next site load. Names do not reclassify existing articles. Daily share and SEO intro are planning fields.</p>
      </div>

      <div className="flex items-center gap-3 text-sm">
        <button type="button" onClick={save} disabled={busy} className="rounded-lg px-4 py-2 bg-[#7C3AED] text-white">Save categories</button>
        <span role="status">{note}</span>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!newName.trim()) return;
          persist([
            ...cats,
            {
              id: `wg-cat-${Date.now()}`,
              name: newName.trim(),
              slug: newName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-'),
              isDefault: false,
              showInMenu: true,
              dailySharePct: 5,
              seoIntro: `Guides & updates for ${newName.trim()}.`,
              order: cats.length,
            },
          ]);
          setNewName('');
        }}
        className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-4 flex gap-2 max-w-xl"
      >
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="New category name…"
          className="h-10 flex-1 rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] px-3 text-xs outline-none"
        />
        <button type="submit" className="h-10 rounded-[12px] bg-[#7C3AED] px-4 text-xs font-semibold text-white inline-flex items-center gap-1 cursor-pointer">
          <Plus className="w-4 h-4" /> Add
        </button>
      </form>

      <div className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-[var(--wg-border)] text-left text-[var(--wg-muted)] bg-[var(--wg-input-bg)]">
              <th className="p-3">Order</th>
              <th className="p-3">Name &amp; SEO Intro</th>
              <th className="p-3">Menu</th>
              <th className="p-3">Daily Share %</th>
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
                </td>
                <td className="p-3">
                  <input type="checkbox" checked={c.showInMenu} onChange={(e) => persist(cats.map((x) => (x.id === c.id ? { ...x, showInMenu: e.target.checked } : x)))} />
                </td>
                <td className="p-3">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={c.dailySharePct}
                    onChange={(e) => persist(cats.map((x) => (x.id === c.id ? { ...x, dailySharePct: Number(e.target.value) } : x)))}
                    className="w-16 rounded-lg border border-[var(--wg-border)] bg-[var(--wg-input-bg)] px-2 py-1"
                  />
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
                        if (cats.length > 1 && window.confirm('Reassign articles and delete category?')) {
                          persist(cats.filter((x) => x.id !== c.id));
                        }
                      }}
                      className="p-1.5 text-red-400 cursor-pointer"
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
    </div>
  );
}
