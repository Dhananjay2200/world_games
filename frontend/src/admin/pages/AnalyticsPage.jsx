import React, { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Download } from 'lucide-react';

const VIEWS = ['Overview', 'Per Article', 'Per Page Type', 'Per Category', 'Sources', 'Devices', 'Countries', 'Search Keywords', 'Real-time'];

export default function AnalyticsPage({ trafficData = null, articles = [] }) {
  const [view, setView] = useState('Overview');
  const [days, setDays] = useState(30);
  const summary = trafficData?.summary || {};
  const recent = Array.isArray(trafficData?.recent_visits) ? trafficData.recent_visits : [];

  const catData = useMemo(() => {
    const map = {};
    articles.forEach((a) => {
      const k = (a.category || 'Esports').slice(0, 16);
      map[k] = (map[k] || 0) + 1;
    });
    return Object.entries(map).map(([name, count]) => ({ name, count })).slice(0, 8);
  }, [articles]);

  const exportCsv = () => {
    const csv = `Metric,Value\nTotal Visits,${summary.total_visits ?? 0}\nAI Referrals,${summary.ai_referrals ?? 0}\nAvg Duration,${summary.avg_duration_seconds ?? 0}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `world-game-analytics-${days}d.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Analytics</h1>
          <p className="text-xs text-[var(--wg-muted)]">Traffic, reading time, AI referrals, devices, countries, and CSV export</p>
        </div>
        <div className="flex items-center gap-2">
          <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="h-10 rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] px-3 text-xs font-semibold">
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
          </select>
          <button type="button" onClick={exportCsv} className="h-10 rounded-[12px] bg-[#7C3AED] px-4 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer">
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {VIEWS.map((v) => (
          <button key={v} type="button" onClick={() => setView(v)} className={`h-9 rounded-[12px] px-3.5 text-xs font-semibold cursor-pointer ${view === v ? 'bg-[#7C3AED] text-white' : 'bg-[var(--wg-surface)] border border-[var(--wg-border)]'}`}>
            {v}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-4"><p className="text-xs text-[var(--wg-muted)]">Total Visits</p><p className="mt-1 font-display text-2xl font-bold">{summary.total_visits ?? 0}</p></div>
        <div className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-4"><p className="text-xs text-[var(--wg-muted)]">AI Referrals</p><p className="mt-1 font-display text-2xl font-bold text-[#A3E635]">{summary.ai_referrals ?? 0}</p></div>
        <div className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-4"><p className="text-xs text-[var(--wg-muted)]">Crawlers</p><p className="mt-1 font-display text-2xl font-bold">{(summary.ai_crawlers ?? 0) + (summary.search_crawlers ?? 0)}</p></div>
        <div className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-4"><p className="text-xs text-[var(--wg-muted)]">Avg Duration</p><p className="mt-1 font-display text-2xl font-bold">{summary.avg_duration_seconds ?? 0}s</p></div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-5">
          <h2 className="font-display text-sm font-bold mb-3">{view}</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={catData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(138,145,168,0.16)" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#8A91A8' }} />
                <YAxis tick={{ fontSize: 11, fill: '#8A91A8' }} />
                <Tooltip />
                <Bar dataKey="count" fill="#7C3AED" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-5">
          <h2 className="font-display text-sm font-bold mb-3">Recent Traffic</h2>
          <div className="max-h-64 overflow-y-auto divide-y divide-[var(--wg-border)] text-xs">
            {recent.slice(0, 12).map((r, i) => (
              <div key={i} className="py-2 flex justify-between gap-2"><span className="truncate">{r.path}</span><span className="text-[var(--wg-muted)]">{r.source_type}</span></div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
