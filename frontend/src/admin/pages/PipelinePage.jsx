import MediaPage from './MediaPage';
import React, { useState } from 'react';
import { Pause, Play, RefreshCw } from 'lucide-react';
import { apiUrl } from '../../config';

const TABS = [
  { id: 'live', label: 'Live' },
  { id: 'runs', label: 'Runs' },
  { id: 'sources', label: 'Sources' },
  { id: 'matrix', label: 'Topic matrix' },
  { id: 'schedule', label: 'Schedule' },
  { id: 'dedup', label: 'De-dup report' },
];

export default function PipelinePage({ articles, automationStatus, onToggleAutopilot, onTriggerSingle, toggling }) {
  const [tab, setTab] = useState('live');
  const [busy, setBusy] = useState(false);
  const [providers, setProviders] = useState([]);
  const run = async task => {
    setBusy(true);
    setNotice('');
    try { setNotice(await task()); }
    catch (err) { setNotice('Failed: ' + err.message); }
    finally { setBusy(false); }
  };
  const check = async () => {
    setProviders([]);
    const token = localStorage.getItem('worldgames_admin_token');
    const res = await fetch(apiUrl('/api/v1/admin-ops/provider-health'), { headers: { Authorization: 'Bearer ' + token }, cache: 'no-store' });
    if (!res.ok) throw new Error('Provider check unavailable.');
    setProviders((await res.json()).providers);
    return 'Checked ' + new Date().toLocaleTimeString();
  };
  const matrix = new Map();
  for (const article of articles) matrix.set(article.category, (matrix.get(article.category) || 0) + 1);
  const [notice, setNotice] = useState('');
  const isRunning = Boolean(automationStatus?.is_running);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Pipeline</h1>
          <p className="text-xs text-[var(--wg-muted)]">Scheduler status, saved articles, provider checks and image reuse</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" disabled={busy || toggling} onClick={() => run(onTriggerSingle)} className="h-10 rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] px-4 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            <RefreshCw className="w-3.5 h-3.5 text-[#7C3AED]" /> Trigger 1 Run
          </button>
          <button
            type="button"
            disabled={toggling || busy || !automationStatus}
            onClick={() => run(onToggleAutopilot)}
            className={`h-10 rounded-[12px] px-4 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              isRunning ? 'bg-amber-500 text-[#0B0E17]' : 'bg-[#7C3AED] text-white'
            }`}
          >
            {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isRunning ? 'Pause Engine' : 'Resume Engine'}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-[var(--wg-border)] pb-3">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`h-9 rounded-[12px] px-4 text-xs font-semibold cursor-pointer ${
              tab === t.id ? 'bg-[#7C3AED] text-white' : 'bg-[var(--wg-surface)] border border-[var(--wg-border)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <p role="status" className="text-sm">{busy ? 'Waiting for server...' : notice}</p>
      <section className="text-sm space-y-3">
        {(tab === 'live' || tab === 'schedule') && <div className="wg-surface p-5 space-y-2">
          <h2 className="font-bold">Scheduler: {automationStatus ? isRunning ? 'Running' : 'Paused' : 'Unavailable'}</h2>
          <p>Today: {automationStatus?.articles_generated_today ?? '-'} / {automationStatus?.daily_limit ?? '-'}</p>
          <p>Interval: {automationStatus?.interval_seconds ? automationStatus.interval_seconds / 60 + ' min' : 'Unavailable'}</p>
          <p>Next run: {automationStatus?.next_run_at ? new Date(automationStatus.next_run_at).toLocaleString() : 'No scheduled time'}</p>
          <p>Ready: {articles.filter(a => a.status === 'READY').length} | Held: {articles.filter(a => a.status === 'IN_REVIEW').length}</p>
        </div>}
        {tab === 'runs' && <>
          <h2>Latest saved articles</h2>
          {!articles.length && <p>No saved articles.</p>}
          {articles.slice(0, 30).map(a => <div key={a.id} className="wg-surface p-3 flex gap-4 justify-between">
            <span>{a.title}</span><strong>{a.status}</strong><time>{new Date(a.created_at).toLocaleString()}</time>
          </div>)}
        </>}
        {tab === 'sources' && <>
          <button disabled={busy} className="bg-[#7C3AED] p-3 rounded-lg text-white" onClick={() => run(check)}>Check live providers</button>
          {providers.map(p => <div key={p.name} className="wg-surface p-3 flex justify-between gap-3"><span>{p.name}</span><strong>{p.status}</strong></div>)}
        </>}
        {tab === 'matrix' && <>
          <h2>Articles by category</h2>
          {[...matrix].map(([name, n]) => <div className="wg-surface p-3 flex justify-between" key={name}><span>{name}</span><strong>{n}</strong></div>)}
        </>}
      </section>
      {tab === 'dedup' && <MediaPage duplicatesOnly />}
    </div>
  );
}
