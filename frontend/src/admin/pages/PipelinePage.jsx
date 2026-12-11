import React, { useState } from 'react';
import { Pause, Play, RefreshCw } from 'lucide-react';
import { adminMockService } from '../api/adminMockService';

const TABS = [
  { id: 'live', label: 'Live' },
  { id: 'runs', label: 'Runs' },
  { id: 'sources', label: 'Sources' },
  { id: 'matrix', label: 'Topic matrix' },
  { id: 'schedule', label: 'Schedule' },
  { id: 'dedup', label: 'De-dup report' },
];

export default function PipelinePage({ automationStatus, onToggleAutopilot, onTriggerSingle, toggling }) {
  const [tab, setTab] = useState('live');
  const [data] = useState(() => adminMockService.getPipelineData());
  const [sources, setSources] = useState(data.sources);
  const [notice, setNotice] = useState('');
  const isRunning = Boolean(automationStatus?.is_running);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Pipeline</h1>
          <p className="text-xs text-[var(--wg-muted)]">10-stage engine telemetry, Steam/RSS connectors, topic matrix, and de-duplication</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={onTriggerSingle} className="h-10 rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] px-4 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            <RefreshCw className="w-3.5 h-3.5 text-[#7C3AED]" /> Trigger 1 Run
          </button>
          <button
            type="button"
            disabled={toggling}
            onClick={onToggleAutopilot}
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

      {notice && <div className="rounded-[12px] border border-[#A3E635]/40 bg-[#A3E635]/15 px-4 py-2 text-xs font-semibold">{notice}</div>}

      {tab === 'live' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data.live.map((item) => (
            <div key={item.attemptId} className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <img src="/brand/loader.svg" alt="" className="w-8 h-8" />
                <div>
                  <p className="text-sm font-bold">{item.topic}</p>
                  <p className="text-xs text-[var(--wg-muted)]">{item.stage} · {item.provider}</p>
                </div>
              </div>
              <span className="text-xs font-mono font-bold text-[#A3E635]">{item.elapsedSec}s</span>
            </div>
          ))}
        </div>
      )}

      {tab === 'runs' && (
        <div className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[var(--wg-border)] text-left text-[var(--wg-muted)]">
                <th className="p-3">Run</th><th className="p-3">Stage</th><th className="p-3">Model</th><th className="p-3">Tokens</th><th className="p-3">Latency</th><th className="p-3">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--wg-border)]">
              {data.runs.map((r) => (
                <tr key={r.id}>
                  <td className="p-3 font-mono">{r.id}</td><td className="p-3 font-semibold">{r.stage}</td><td className="p-3">{r.model}</td>
                  <td className="p-3">{r.tokensIn}/{r.tokensOut}</td><td className="p-3">{r.latencyMs}ms</td>
                  <td className="p-3"><span className="rounded-full bg-[#A3E635]/20 px-2 py-0.5 text-[#A3E635] font-semibold">{r.result}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'sources' && (
        <div className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] divide-y divide-[var(--wg-border)]">
          {sources.map((s) => (
            <div key={s.id} className="p-4 flex items-center justify-between text-xs">
              <div><p className="font-bold text-sm">{s.name}</p><p className="text-[var(--wg-muted)]">{s.type} · {s.lastStatus}</p></div>
              <div className="flex items-center gap-3">
                <button type="button" onClick={() => setNotice(`Tested "${s.name}": ${s.lastStatus}`)} className="rounded-[10px] border border-[var(--wg-border)] px-3 py-1.5 font-semibold cursor-pointer">Test now</button>
                <input type="checkbox" checked={s.enabled} onChange={() => setSources(sources.map((x) => (x.id === s.id ? { ...x, enabled: !x.enabled } : x)))} />
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'matrix' && (
        <div className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] overflow-x-auto">
          <table className="w-full text-xs">
            <thead><tr className="border-b border-[var(--wg-border)] text-left text-[var(--wg-muted)]"><th className="p-3">Angle</th><th className="p-3 text-right">Open</th><th className="p-3 text-right">Used</th></tr></thead>
            <tbody className="divide-y divide-[var(--wg-border)]">
              {data.topicMatrix.map((m) => (
                <tr key={m.angle}><td className="p-3 font-semibold">{m.angle}</td><td className="p-3 text-right font-bold text-[#A3E635]">{m.open}</td><td className="p-3 text-right">{m.used}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'schedule' && (
        <div className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-5 text-xs space-y-2">
          <p className="font-bold text-sm">Cadence: Every 5 min (300s interval)</p>
          <p className="text-[var(--wg-muted)]">
            Next publish slot:{' '}
            {automationStatus?.quota_reached ||
            (automationStatus?.articles_generated_today ?? 0) >= (automationStatus?.daily_limit ?? 200)
              ? 'Daily quota reached'
              : automationStatus?.seconds_until_next_run
              ? `${automationStatus.seconds_until_next_run}s`
              : 'Active'}
          </p>
        </div>
      )}

      {tab === 'dedup' && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
          {[
            { label: 'L1 Source Dropped', value: data.dedupReport.l1Dropped },
            { label: 'L2 Story Dropped', value: data.dedupReport.l2Dropped },
            { label: 'L3 Rewritten', value: data.dedupReport.l3Rewritten },
            { label: 'L4 Slug Fixed', value: data.dedupReport.l4SlugFixed },
            { label: 'Near-Dupes Live', value: data.dedupReport.publishedPairsAboveThreshold },
          ].map((st) => (
            <div key={st.label} className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-4">
              <p className="text-xs text-[var(--wg-muted)]">{st.label}</p>
              <p className="mt-1 font-display text-2xl font-bold">{st.value}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
