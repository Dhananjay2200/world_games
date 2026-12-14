import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, Layers, RefreshCw, Repeat } from 'lucide-react';
import { apiUrl } from '../../config';

export default function TopicCyclesPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadCycles = useCallback(async () => {
    setError('');
    try {
      const res = await fetch(apiUrl('/api/v1/automation/topic-cycles'), { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      setData(json);
    } catch (err) {
      setError(err?.message || 'Failed to load topic cycles.');
    } finally {
      setLoading(false);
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
          <h1 className="font-display text-2xl font-bold">Topic Cycles</h1>
          <p className="text-xs text-[var(--wg-muted)]">
            Round-robin rotation across all {data?.total_topics ?? 7} World Game topics · {data?.daily_limit ?? 200} daily target split equally
          </p>
        </div>
        <button
          type="button"
          onClick={loadCycles}
          className="h-10 rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] px-4 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:border-[#7C3AED]"
        >
          <RefreshCw className="w-3.5 h-3.5 text-[#7C3AED]" /> Refresh
        </button>
      </div>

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
            {data ? `${data.current_cycle} / ${data.total_cycles}` : '—'}
          </p>
          <p className="text-[11px] text-[var(--wg-muted)]">
            Completed today: {data?.completed_cycles ?? 0}
          </p>
        </div>

        <div className="wg-surface p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[var(--wg-muted)]">
            <span>Actual Written / Target</span>
            <CheckCircle2 className="w-4 h-4 text-[#A3E635]" />
          </div>
          <p className="font-display text-2xl font-bold">
            {data ? `${data.published_today} / ${data.daily_limit}` : '—'}
          </p>
          <p className="text-[11px] text-[var(--wg-muted)]">Today (IST)</p>
        </div>

        <div className="wg-surface p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[var(--wg-muted)]">
            <span>Next Topic in Cycle</span>
            <Clock className="w-4 h-4 text-[#7C3AED]" />
          </div>
          <p className="font-display text-xl font-bold truncate">
            {data?.next_topic || (data ? 'Quota Reached' : '—')}
          </p>
          <p className="text-[11px] text-[var(--wg-muted)]">Round-robin order</p>
        </div>

        <div className="wg-surface p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[var(--wg-muted)]">
            <span>All-Time Written</span>
            <Layers className="w-4 h-4 text-[#A3E635]" />
          </div>
          <p className="font-display text-2xl font-bold">
            {data ? data.total_published_all_time.toLocaleString() : '—'}
          </p>
          <p className="text-[11px] text-[var(--wg-muted)]">Total published articles</p>
        </div>
      </div>

      <div className="wg-surface overflow-x-auto">
        {loading && !data ? (
          <p className="p-6 text-xs text-[var(--wg-muted)]">Loading topic cycles...</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--wg-border)] text-[var(--wg-muted)] uppercase text-[11px]">
              <tr>
                <th className="p-3.5">#</th>
                <th className="p-3.5">Topic</th>
                <th className="p-3.5">Type</th>
                <th className="p-3.5">Actual Written / Total (Today)</th>
                <th className="p-3.5">Progress</th>
                <th className="p-3.5 text-right">All-Time Written</th>
                <th className="p-3.5 text-right">Cycle #{data?.current_cycle ?? 1} Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--wg-border)]">
              {topics.map((t) => {
                const pct = t.target_today > 0 ? Math.min(100, Math.round((t.written_today / t.target_today) * 100)) : 0;
                return (
                  <tr key={t.key} className="hover:bg-[var(--wg-input-bg)]/40">
                    <td className="p-3.5 font-mono text-[var(--wg-muted)]">{t.order}</td>
                    <td className="p-3.5 font-semibold text-[var(--wg-text)]">{t.name}</td>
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
