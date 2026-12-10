import React, { useMemo, useState } from 'react';
import { Edit3 } from 'lucide-react';
import { adminMockService } from '../api/adminMockService';

const LICENCES = ['All', 'Pixabay', 'Pexels', 'AI', 'Own'];

export default function MediaPage({ articles = [] }) {
  const [items, setItems] = useState(() => adminMockService.getMediaItems(articles));
  const [licence, setLicence] = useState('All');
  const [editingId, setEditingId] = useState(null);
  const [altDraft, setAltDraft] = useState('');

  const filtered = useMemo(() => (licence === 'All' ? items : items.filter((m) => m.licence === licence)), [items, licence]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Media Library</h1>
          <p className="text-xs text-[var(--wg-muted)]">Copyright-safe visuals with licence filter and alt text editing</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {LICENCES.map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setLicence(l)}
              className={`h-9 rounded-[12px] px-3.5 text-xs font-semibold cursor-pointer ${
                licence === l ? 'bg-[#7C3AED] text-white' : 'border border-[var(--wg-border)] bg-[var(--wg-surface)]'
              }`}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
        {filtered.map((m) => (
          <div key={m.id} className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] overflow-hidden flex flex-col">
            <div className="relative aspect-video bg-[var(--wg-void)]">
              <img src={m.url} alt={m.alt} loading="lazy" className="w-full h-full object-cover" />
              <span className="absolute left-2.5 top-2.5 rounded-[10px] bg-[#7C3AED] px-2.5 py-0.5 text-[11px] font-bold text-white">
                {m.licence}
              </span>
            </div>
            <div className="p-3.5 flex-1 flex flex-col justify-between gap-2 text-xs">
              {editingId === m.id ? (
                <div className="flex gap-1.5">
                  <input value={altDraft} onChange={(e) => setAltDraft(e.target.value)} className="flex-1 rounded-lg border border-[#7C3AED] bg-[var(--wg-input-bg)] px-2 py-1" />
                  <button
                    type="button"
                    onClick={() => {
                      const next = items.map((x) => (x.id === m.id ? { ...x, alt: altDraft } : x));
                      setItems(next);
                      adminMockService.saveMediaItems(next);
                      setEditingId(null);
                    }}
                    className="rounded-lg bg-[#7C3AED] px-2.5 text-white font-semibold cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              ) : (
                <p className="line-clamp-2 font-medium">{m.alt}</p>
              )}
              <div className="flex items-center justify-between pt-2 border-t border-[var(--wg-border)] text-[11px] text-[var(--wg-muted)]">
                <span>Used {m.usageCount}x</span>
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(m.id);
                    setAltDraft(m.alt);
                  }}
                  className="inline-flex items-center gap-1 text-[#7C3AED] font-semibold cursor-pointer"
                >
                  <Edit3 className="w-3 h-3" /> Edit Alt
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
