import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Image as ImageIcon,
  LoaderCircle,
  Pin,
  RefreshCw,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import { formatPublishedDate } from '../../utils/formatters';

const TABS = [
  { id: 'PUBLISHED', label: 'Published' },
  { id: 'DRAFT', label: 'Drafts' },
  { id: 'READY', label: 'Ready' },
  { id: 'IN_REVIEW', label: 'Held' },
  { id: 'REJECTED', label: 'Rejected' },
  { id: 'ARCHIVED', label: 'Archived' },
  { id: 'COMMENTS', label: 'Comments' },
];

const PAGE_SIZE = 100;

export default function ArticlesPage({
  articles = [],
  categories = [],
  comments = [],
  onPreviewArticle,
  onPublishArticle,
  onBatchPublish,
  onAction,
  onDeleteArticle,
  onToggleCommentVisibility,
  onDeleteComment,
  onRefresh,
}) {
  const [tab, setTab] = useState('PUBLISHED');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [minQuality, setMinQuality] = useState(0);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(new Set());
  const [notice, setNotice] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [pendingImages, setPendingImages] = useState(new Set());

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return articles.filter((a) => {
      if (a.status !== tab) return false;
      if (catFilter && a.category !== catFilter) return false;
      if (dateFilter) {
        const raw = a.published_at || a.created_at;
        if (!raw) return false;
        const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(raw));
        if (ymd !== dateFilter) return false;
      }
      if (minQuality > 0 && Number(a.score || 0) < minQuality) return false;
      if (!q) return true;
      return `${a.title} ${a.slug} ${a.article_code || ''}`.toLowerCase().includes(q);
    });
  }, [articles, tab, search, catFilter, dateFilter, minQuality]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const notify = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3000);
  };

  useEffect(() => { setSelected(new Set()); setPage(1); }, [tab, search, catFilter, dateFilter, minQuality]);
  const perform = async (task, message) => {
    if (publishing) return;
    setPublishing(true);
    try {
      await task();
      setSelected(new Set());
      notify(message);
    } catch (err) {
      notify(err.message || 'Action failed.');
    } finally { setPublishing(false); }
  };

  const replaceImages = (ids) => perform(async () => {
    setPendingImages(new Set(ids));
    try {
      await onAction('image', ids);
    } finally {
      setPendingImages(new Set());
    }
  }, ids.length === 1 ? 'Image updated.' : 'Images updated.');

  const totalWholeBlogLikes = useMemo(
    () => articles.reduce((sum, a) => sum + Number(a.likes_count || 0), 0),
    [articles]
  );
  const totalWholeBlogShares = useMemo(
    () => articles.reduce((sum, a) => sum + Number(a.shares_count || 0), 0),
    [articles]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Articles &amp; Moderation</h1>
          <p className="text-xs text-[var(--wg-muted)]">Manage statuses, bulk actions, held review queue, and reader comments (100/page)</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="h-10 rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] px-3.5 flex items-center gap-3 text-xs font-semibold tabular-nums">
            <span>Total Likes: <strong className="text-rose-400">{totalWholeBlogLikes}</strong></span>
            <span className="opacity-40">|</span>
            <span>Total Shares: <strong className="text-[#A3E635]">{totalWholeBlogShares}</strong></span>
            <span className="opacity-40">|</span>
            <span>Comments: <strong className="text-[#7C3AED]">{comments.length}</strong></span>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex h-10 items-center gap-2 rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] px-4 text-xs font-semibold cursor-pointer hover:border-[#7C3AED]"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#7C3AED]" /> Refresh
          </button>
        </div>
      </div>

      {notice && (
        <div role="status" className="rounded-[12px] border border-[#7C3AED]/40 bg-[#7C3AED]/15 px-4 py-2.5 text-xs font-semibold">
          {notice}
        </div>
      )}

      {/* Status + Comments Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--wg-border)] pb-3">
        {TABS.map((t) => {
          const count = t.id === 'COMMENTS' ? comments.length : articles.filter((a) => a.status === t.id).length;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setPage(1);
                setSelected(new Set());
              }}
              className={`h-10 cursor-pointer rounded-[12px] px-4 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-[#7C3AED] text-white'
                  : 'bg-[var(--wg-surface)] border border-[var(--wg-border)] hover:border-[#7C3AED]'
              }`}
            >
              {t.label} ({count})
            </button>
          );
        })}
      </div>

      {tab === 'COMMENTS' ? (
        <div className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] divide-y divide-[var(--wg-border)]">
          {comments.length === 0 ? (
            <p className="p-8 text-center text-xs text-[var(--wg-muted)]">No reader comments yet.</p>
          ) : (
            comments.map((cm) => (
              <div key={cm.id} className="p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
                <div className="space-y-1 max-w-2xl">
                  <div className="flex items-center gap-2">
                    <span className="font-bold">{cm.author_name}</span>
                    <span className="text-[var(--wg-muted)]">Article #{cm.article_id}</span>
                    {cm.is_hidden && <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-amber-400 font-semibold">Hidden</span>}
                  </div>
                  <p className="text-[var(--wg-muted)]">{cm.content}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => perform(() => onToggleCommentVisibility(cm.id, Boolean(cm.is_hidden)), 'Comment updated.')}
                    className="h-9 rounded-[12px] border border-[var(--wg-border)] px-3 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {cm.is_hidden ? <Eye className="w-3.5 h-3.5 text-[#A3E635]" /> : <EyeOff className="w-3.5 h-3.5" />}
                    {cm.is_hidden ? 'Show' : 'Hide'}
                  </button>
                  <button
                    type="button"
                    onClick={() => window.confirm('Delete this comment?') && perform(() => onDeleteComment(cm.id), 'Comment deleted.')}
                    className="h-9 rounded-[12px] bg-red-600/20 text-red-400 px-3 font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3 rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-4">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-[var(--wg-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Filter by title, slug, or code…"
                className="h-10 w-full rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] pl-9 pr-3 text-xs outline-none"
              />
            </div>

            <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="h-10 rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] px-3 text-xs">
              <option value="">All Categories</option>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>

            <select value={minQuality} onChange={(e) => setMinQuality(Number(e.target.value))} className="h-10 rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] px-3 text-xs">
              <option value={0}>Any Quality</option>
              <option value={7.5}>Quality ≥ 7.5</option>
              <option value={8.5}>Quality ≥ 8.5</option>
            </select>

            <div className="flex items-center gap-1.5">
              <input
                type="date"
                aria-label="Filter articles by date"
                value={dateFilter}
                onChange={(e) => {
                  setDateFilter(e.target.value);
                  setPage(1);
                }}
                className="h-10 rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] px-3 text-xs"
              />
              {dateFilter && (
                <button
                  type="button"
                  onClick={() => {
                    setDateFilter('');
                    setPage(1);
                  }}
                  className="h-10 px-2.5 rounded-[12px] border border-[var(--wg-border)] text-xs font-semibold hover:border-[#7C3AED] cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {(tab === 'IN_REVIEW' || tab === 'ARCHIVED') && filtered.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[#7C3AED]/60 bg-[#7C3AED]/10 px-4 py-2.5 text-xs">
              <span className="font-semibold">
                {filtered.length} {tab === 'ARCHIVED' ? 'archived' : 'held'} article(s) {tab === 'ARCHIVED' ? 'ready to publish' : 'awaiting review'}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {selected.size > 0 && (
                  <button
                    type="button"
                    disabled={publishing}
                    onClick={async () => {
                      setPublishing(true);
                      try {
                        await onBatchPublish?.(Array.from(selected));
                        notify(`Published ${selected.size} selected article(s).`);
                        setSelected(new Set());
                      } catch (err) {
                        notify(err?.message || 'Failed to publish selected articles.');
                      } finally {
                        setPublishing(false);
                      }
                    }}
                    className="rounded-[10px] bg-[#7C3AED] text-white px-3.5 py-1.5 font-bold cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-60"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> {publishing ? 'Publishing...' : `Publish Selected (${selected.size})`}
                  </button>
                )}
                <button
                  type="button"
                  disabled={publishing}
                  onClick={async () => {
                    const ids = filtered.map((a) => a.id);
                    setPublishing(true);
                    try {
                      await onBatchPublish?.(ids);
                      notify(`Published all ${ids.length} ${tab === 'ARCHIVED' ? 'archived' : 'held'} article(s).`);
                      setSelected(new Set());
                    } catch (err) {
                      notify(err?.message || 'Failed to publish articles.');
                    } finally {
                      setPublishing(false);
                    }
                  }}
                  className="rounded-[10px] bg-[#A3E635] text-[#0B0E17] px-3.5 py-1.5 font-bold cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> {publishing ? 'Publishing...' : tab === 'ARCHIVED' ? `Publish All Archived (${filtered.length})` : `Publish All Held (${filtered.length})`}
                </button>
              </div>
            </div>
          )}

          {selected.size > 0 && (
            <div className="flex flex-wrap items-center gap-3 rounded-[12px] border border-[#7C3AED] bg-[#7C3AED]/15 px-4 py-2.5 text-xs">
              <span className="font-bold">{selected.size} selected</span>
              {(tab === 'DRAFT' || tab === 'IN_REVIEW' || tab === 'READY' || tab === 'ARCHIVED') && (
                <button
                  type="button"
                  onClick={() => perform(() => onBatchPublish([...selected]), 'Selection published.')}
                  className="rounded-[10px] bg-[#A3E635] text-[#0B0E17] px-3 py-1.5 font-bold cursor-pointer inline-flex items-center gap-1"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Publish selected
                </button>
              )}
              <button type="button" onClick={() => window.confirm('Archive selected articles?') && perform(() => onAction('archive', [...selected]), 'Selection archived.')} className="rounded-[10px] bg-[var(--wg-surface)] border border-[var(--wg-border)] px-3 py-1.5 font-semibold cursor-pointer">
                Archive selected
              </button>
              <button type="button" disabled={publishing} onClick={() => replaceImages([...selected])} className="rounded-[10px] bg-[var(--wg-surface)] border border-[var(--wg-border)] px-3 py-1.5 font-semibold cursor-pointer">
                Re-run image
              </button>
            </div>
          )}

          <div className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[var(--wg-border)] text-left text-[var(--wg-muted)] bg-[var(--wg-input-bg)]">
                  <th className="p-3 w-8">
                    <input
                      type="checkbox"
                      aria-label="Select all"
                      checked={visible.length > 0 && visible.every((a) => selected.has(a.id))}
                      onChange={(e) => setSelected(e.target.checked ? new Set(visible.map((a) => a.id)) : new Set())}
                    />
                  </th>
                  <th className="p-3">Title & Code</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Quality</th>
                  <th className="p-3 text-right">Likes / Shares</th>
                  <th className="p-3">Published (IST)</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--wg-border)]">
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-[var(--wg-muted)]">No articles in this tab.</td>
                  </tr>
                ) : (
                  visible.map((a) => (
                    <tr key={a.id} className="hover:bg-[var(--wg-input-bg)]/60">
                      <td className="p-3">
                        <input
                          type="checkbox"
                          checked={selected.has(a.id)}
                          onChange={() => {
                            const next = new Set(selected);
                            if (next.has(a.id)) next.delete(a.id);
                            else next.add(a.id);
                            setSelected(next);
                          }}
                        />
                      </td>
                      <td className="p-3 max-w-[280px]">
                        <p className="font-semibold truncate">{a.title}</p>
                        <p className="text-[11px] font-mono text-[var(--wg-muted)]">{a.article_code || `WG-${a.id}`} · {a.slug}</p>
                      </td>
                      <td className="p-3 truncate max-w-[160px]">{a.category}</td>
                      <td className="p-3">
                        <span className="rounded-full bg-[#7C3AED]/20 px-2.5 py-0.5 text-[11px] font-semibold text-[#7C3AED]">
                          {a.status}
                        </span>
                      </td>
                      <td className="p-3 text-right font-semibold">{a.score ?? '—'}</td>
                      <td className="p-3 text-right">{a.likes_count ?? 0} / {a.shares_count ?? 0}</td>
                      <td className="p-3 text-[var(--wg-muted)]">{formatPublishedDate(a.published_at || a.created_at, false)}</td>
                      <td className="p-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button type="button" title="Preview" onClick={() => onPreviewArticle?.(a)} className="p-1.5 rounded-lg hover:bg-[var(--wg-input-bg)] cursor-pointer">
                            <Eye className="w-4 h-4 text-[#7C3AED]" />
                          </button>
                          {(tab === 'DRAFT' || tab === 'IN_REVIEW' || tab === 'READY' || tab === 'ARCHIVED') && (
                            <button
                              type="button"
                              disabled={publishing}
                              onClick={async () => {
                                setPublishing(true);
                                try {
                                  await onPublishArticle?.(a.id);
                                  notify(`Published "${a.title}".`);
                                } catch (err) {
                                  notify(err?.message || 'Failed to publish article.');
                                } finally {
                                  setPublishing(false);
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#A3E635] text-[#0B0E17] px-2.5 py-1 text-[11px] font-bold cursor-pointer disabled:opacity-60"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" /> Publish
                            </button>
                          )}
                          {tab === 'IN_REVIEW' && (
                            <button type="button" onClick={() => perform(() => onAction('reject', [a.id]), 'Article rejected.')} className="inline-flex items-center gap-1 rounded-lg bg-red-600 text-white px-2.5 py-1 text-[11px] font-semibold cursor-pointer">
                              <XCircle className="w-3.5 h-3.5" /> Reject
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={a.status !== 'PUBLISHED'}
                            title={a.hero_pinned ? 'Pinned to hero (click to unpin)' : 'Pin to hero'}
                            onClick={() => perform(() => onAction(a.hero_pinned ? 'unpin' : 'pin', [a.id]), 'Hero updated.')}
                            className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                              a.hero_pinned
                                ? 'bg-[#A3E635]/20 text-[#A3E635] ring-1 ring-[#A3E635]/50'
                                : 'hover:bg-[var(--wg-input-bg)] text-[#A3E635]'
                            }`}
                          >
                            <Pin className={`w-4 h-4 ${a.hero_pinned ? 'fill-current' : ''}`} />
                          </button>
                          <button
                            type="button"
                            title={pendingImages.has(a.id) ? 'Replacing image…' : 'Replace image'}
                            aria-busy={pendingImages.has(a.id)}
                            disabled={publishing}
                            onClick={() => replaceImages([a.id])}
                            className="p-1.5 rounded-lg hover:bg-[var(--wg-input-bg)] cursor-pointer disabled:cursor-wait"
                          >
                            {pendingImages.has(a.id)
                              ? <LoaderCircle className="w-4 h-4 animate-spin text-violet-500" />
                              : <ImageIcon className="w-4 h-4" />}
                          </button>
                          <button
                            type="button"
                            title="Delete permanently"
                            onClick={() => window.confirm('Permanently delete ' + a.title + '?') && perform(() => onDeleteArticle(a.id), 'Article deleted.')}
                            className="p-1.5 rounded-lg hover:bg-red-500/15 text-red-400 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--wg-muted)] tabular-nums">
                Showing {filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length} · Page {safePage} of {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <button type="button" disabled={safePage <= 1} onClick={() => setPage((p) => p - 1)} className="h-9 px-3 rounded-[12px] border border-[var(--wg-border)] inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer">
                  <ChevronLeft className="w-4 h-4" /> Prev
                </button>
                <button type="button" disabled={safePage >= totalPages} onClick={() => setPage((p) => p + 1)} className="h-9 px-3 rounded-[12px] border border-[var(--wg-border)] inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer">
                  Next <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
