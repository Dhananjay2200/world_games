import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, AlertTriangle, CheckCircle2, Clock, Cpu, Eye, FileText, Key, Layers } from 'lucide-react';
import { adminMockService } from '../api/adminMockService';
import { apiUrl } from '../../config';

const DONUT_COLORS = ['#7C3AED', '#A3E635', '#38BDF8', '#C084FC', '#8A91A8'];

const NextPublishCountdown = React.memo(function NextPublishCountdown({ automationStatus, publishedToday = 0 }) {
  const [countdown, setCountdown] = useState(null);
  const dailyLimit = Number(automationStatus?.daily_target ?? automationStatus?.daily_limit ?? 200) || 200;
  const todayTotal = Math.max(
    Number(publishedToday || 0),
    Number(automationStatus?.articles_generated_today ?? automationStatus?.articles_today ?? 0)
  );
  const quotaReached = dailyLimit > 0 && todayTotal >= dailyLimit;

  useEffect(() => {
    if (!automationStatus?.is_running || quotaReached) {
      setCountdown(null);
      return;
    }
    const computeRemaining = () => {
      if (automationStatus?.next_run_at) {
        const iso = String(automationStatus.next_run_at);
        const targetMs = new Date(iso.endsWith('Z') || iso.includes('+') ? iso : `${iso}Z`).getTime();
        if (!Number.isNaN(targetMs)) {
          return Math.max(0, Math.floor((targetMs - Date.now()) / 1000));
        }
      }
      return Math.max(0, Number(automationStatus?.seconds_until_next_run ?? 300));
    };
    setCountdown(computeRemaining());
    const id = setInterval(() => {
      setCountdown((prev) => (prev !== null && prev > 0 ? prev - 1 : computeRemaining()));
    }, 1000);
    return () => clearInterval(id);
  }, [automationStatus?.is_running, automationStatus?.next_run_at, automationStatus?.seconds_until_next_run, quotaReached]);

  if (quotaReached) return <span className="text-base sm:text-lg leading-tight font-bold">Daily quota reached</span>;
  if (!automationStatus?.is_running) return <>Paused</>;
  if (countdown == null) return <>5m 00s</>;
  const m = Math.floor(countdown / 60);
  const s = countdown % 60;
  return <>{`${m}m ${String(s).padStart(2, '0')}s`}</>;
});

export default React.memo(function DashboardPage({ articles = [], totalArticlesCount = 0, trafficData = null, automationStatus = null }) {
  const extra = useMemo(() => adminMockService.getDashboardExtra(articles), [articles]);
  const [envProviders, setEnvProviders] = useState([]);

  const [refresh, setRefresh] = useState(0);
  const [checking, setChecking] = useState(true);
  const [checkedAt, setCheckedAt] = useState('');
  const [healthError, setHealthError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setChecking(true);
      setHealthError('');
      try {
        const token = localStorage.getItem('worldgames_admin_token');
        const res = await fetch(apiUrl('/api/v1/admin-ops/provider-health'), {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          signal: controller.signal,
          cache: 'no-store',
        });
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (!Array.isArray(data.providers)) throw new Error();
        setEnvProviders(data.providers);
        setCheckedAt(new Date(data.checked_at).toLocaleTimeString());
      } catch {
        if (!controller.signal.aborted) {
          setEnvProviders([]);
          setCheckedAt('');
          setHealthError('Could not check providers. Refresh to retry.');
        }
      } finally {
        if (!controller.signal.aborted) setChecking(false);
      }
    }, 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [refresh]);

  const healthyCount = envProviders.filter((p) => p.status === 'Healthy').length;

  const publishedToday = useMemo(() => {
    const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
    const clientCount = articles.filter((a) => {
      if (a.status !== 'PUBLISHED' || !a.published_at) return false;
      const d = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(a.published_at));
      return d === todayStr;
    }).length;
    return Math.max(clientCount, Number(automationStatus?.articles_generated_today ?? 0));
  }, [articles, automationStatus?.articles_generated_today]);

  const readyBuffer = articles.filter((a) => a.status === 'READY').length;
  const totalPublished = articles.filter((a) => a.status === 'PUBLISHED').length;
  const passRate = articles.length ? Math.round(((totalPublished + readyBuffer) / articles.length) * 100) : 88;
  const visitorsToday = trafficData?.today_visits ?? trafficData?.summary?.total_visits ?? trafficData?.total_visits ?? 0;
  const totalVisitors = trafficData?.total_visits_all_time ?? trafficData?.total_visits ?? visitorsToday;
  const avgReadSec = trafficData?.summary?.avg_duration_seconds ?? 154;

  const totalWritten = Math.max(articles.length, Number(totalArticlesCount || 0));

  const kpis = [
    { label: 'Total articles written', value: totalWritten.toLocaleString(), icon: FileText, tone: 'text-[#A3E635]' },
    { label: 'Published today', value: `${publishedToday} / 200`, icon: CheckCircle2, tone: 'text-[#A3E635]' },
    { label: 'Ready buffer', value: readyBuffer, icon: Layers, tone: 'text-[#7C3AED]' },
    { label: 'Pass rate (24h)', value: `${passRate}%`, icon: Activity, tone: 'text-[#A3E635]' },
    { label: 'Next publish', value: <NextPublishCountdown automationStatus={automationStatus} publishedToday={publishedToday} />, icon: Clock, tone: 'text-[#7C3AED]' },
    { label: 'Visitors today', value: visitorsToday.toLocaleString(), icon: Eye, tone: 'text-[#7C3AED]' },
    { label: 'Total visitors', value: totalVisitors.toLocaleString(), icon: Eye, tone: 'text-[#A3E635]' },
    { label: 'Live now', value: Math.max(1, Math.round(visitorsToday * 0.04)), icon: Activity, tone: 'text-[#A3E635]' },
    { label: 'Avg read time', value: `${Math.floor(avgReadSec / 60)}m ${avgReadSec % 60}s`, icon: Clock, tone: 'text-[#7C3AED]' },
    { label: 'API checks passed', value: envProviders.length ? `${healthyCount} / ${envProviders.length}` : '—', icon: Key, tone: 'text-[#A3E635]' },
  ];

  const trafficSeries = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => ({
        date: `Day ${i + 1}`,
        visits: 280 + Math.round(Math.sin(i / 2) * 80 + i * 22),
      })),
    []
  );

  const sourcesDonut = useMemo(() => {
    const sources = Array.isArray(trafficData?.sources) ? trafficData.sources : [];
    if (sources.length > 0) {
      return sources.slice(0, 5).map((s) => ({ name: s.source_name || s.source || s.name || 'Direct', value: s.count || s.visits || 1 }));
    }
    return [
      { name: 'Google Organic', value: 46 },
      { name: 'Direct', value: 25 },
      { name: 'AI Referrals', value: 15 },
      { name: 'Social', value: 9 },
      { name: 'Other', value: 5 },
    ];
  }, [trafficData]);

  const topArticles = useMemo(
    () => [...articles].filter((a) => a.status === 'PUBLISHED').sort((a, b) => (b.likes_count || 0) - (a.likes_count || 0)).slice(0, 10),
    [articles]
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Dashboard</h1>
        <p className="text-xs text-[var(--wg-muted)]">Publishing velocity, quality gate, traffic, and API health</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--wg-muted)]">
                <span>{kpi.label}</span>
                <Icon className={`w-4 h-4 ${kpi.tone}`} />
              </div>
              <p className="mt-2 font-display text-2xl font-bold">{kpi.value}</p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-5">
          <h2 className="font-display text-sm font-bold mb-1">24h Publish Timeline</h2>
          <p className="text-xs text-[var(--wg-muted)] mb-4">Hourly articles vs target (9/hr)</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%" debounce={150}>
              <BarChart data={extra.hourlyPublish}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(138,145,168,0.16)" />
                <XAxis dataKey="hour" tick={{ fontSize: 10, fill: '#8A91A8' }} interval={3} />
                <YAxis tick={{ fontSize: 11, fill: '#8A91A8' }} />
                <Tooltip />
                <ReferenceLine y={9} stroke="#A3E635" strokeDasharray="4 4" label={{ value: 'Target', fill: '#A3E635', fontSize: 10 }} />
                <Bar isAnimationActive={false} dataKey="published" fill="#7C3AED" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-5">
          <h2 className="font-display text-sm font-bold mb-1">Traffic Trend (14 Days)</h2>
          <p className="text-xs text-[var(--wg-muted)] mb-4">Reader sessions & organic arrivals</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%" debounce={150}>
              <LineChart data={trafficSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(138,145,168,0.16)" />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#8A91A8' }} />
                <YAxis tick={{ fontSize: 11, fill: '#8A91A8' }} />
                <Tooltip />
                <Line isAnimationActive={false} type="monotone" dataKey="visits" stroke="#7C3AED" strokeWidth={2.5} dot={{ r: 3, fill: '#A3E635' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-5">
          <h2 className="font-display text-sm font-bold mb-3">Traffic Sources</h2>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%" debounce={150}>
              <PieChart>
                <Pie isAnimationActive={false} data={sourcesDonut} dataKey="value" nameKey="name" innerRadius={48} outerRadius={78} paddingAngle={2}>
                  {sourcesDonut.map((_, idx) => (
                    <Cell key={idx} fill={DONUT_COLORS[idx % DONUT_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 space-y-1 text-xs">
            {sourcesDonut.map((s, i) => (
              <div key={`${s.name}-${i}`} className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: DONUT_COLORS[i % DONUT_COLORS.length] }} />
                  {s.name}
                </span>
                <span className="font-semibold">{s.value}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-5">
          <h2 className="font-display text-sm font-bold mb-3">Quality Gate Breakdown (24h)</h2>
          <div className="space-y-3 text-xs">
            {extra.passFailReasons.map((r) => (
              <div key={r.reason} className="flex items-center justify-between rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] px-3 py-2.5">
                <span className="font-medium">{r.reason}</span>
                <span className={`font-bold px-2 py-0.5 rounded-full ${r.type === 'pass' ? 'bg-[#A3E635]/20 text-[#A3E635]' : 'bg-red-500/20 text-red-400'}`}>
                  {r.count}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold">Server Health</h2>
            <Cpu className="w-4 h-4 text-[#7C3AED]" />
          </div>
          <div className="space-y-3 text-xs">
            <div>
              <div className="flex justify-between mb-1"><span>CPU</span><span className="font-bold">{extra.serverHealth.cpuPct}%</span></div>
              <div className="h-2 rounded-full bg-[var(--wg-input-bg)]"><div className="h-2 rounded-full bg-[#7C3AED]" style={{ width: `${extra.serverHealth.cpuPct}%` }} /></div>
            </div>
            <div>
              <div className="flex justify-between mb-1"><span>RAM</span><span className="font-bold">{extra.serverHealth.ramUsedGb} / {extra.serverHealth.ramTotalGb} GiB</span></div>
              <div className="h-2 rounded-full bg-[var(--wg-input-bg)]"><div className="h-2 rounded-full bg-[#7C3AED]" style={{ width: `${Math.round((extra.serverHealth.ramUsedGb / extra.serverHealth.ramTotalGb) * 100)}%` }} /></div>
            </div>
            <div>
              <div className="flex justify-between mb-1"><span>NVMe Disk</span><span className="font-bold">{extra.serverHealth.diskPct}%</span></div>
              <div className="h-2 rounded-full bg-[var(--wg-input-bg)]"><div className="h-2 rounded-full bg-[#A3E635]" style={{ width: `${extra.serverHealth.diskPct}%` }} /></div>
            </div>
          </div>
          <div className="pt-2 border-t border-[var(--wg-border)] space-y-1.5 text-xs">
            <p className="font-bold">Latest Alerts</p>
            {extra.alerts.slice(0, 2).map((al) => (
              <div key={al.id} className="flex items-start gap-2 text-[var(--wg-muted)]">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                <span>{al.title}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="min-w-0 rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-5">
          <h2 className="font-display text-sm font-bold mb-3">Top 10 Articles</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[var(--wg-border)] text-left text-[var(--wg-muted)]">
                  <th className="py-2 pr-3">Title</th>
                  <th className="py-2 px-2 text-right">Score</th>
                  <th className="py-2 pl-2 text-right">Likes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--wg-border)]">
                {topArticles.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2 pr-3 font-medium truncate max-w-[260px]">{a.title}</td>
                    <td className="py-2 px-2 text-right font-semibold text-[#7C3AED]">{a.score ?? '—'}</td>
                    <td className="py-2 pl-2 text-right">{a.likes_count ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="min-w-0 rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold">API Key Health</h2>
            <button type="button" disabled={checking} onClick={() => setRefresh(n => n + 1)}
              className="rounded-lg border border-[var(--wg-border)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--wg-input-bg)] disabled:opacity-50">
              Refresh
            </button>
          </div>
          <p role="status" className="my-2 text-xs text-[var(--wg-muted)]">
            {checking ? 'Checking providers?' : healthError || `Last checked at ${checkedAt}`}
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[var(--wg-border)] text-left text-[var(--wg-muted)]">
                  <th className="py-2 pr-3">Provider</th>
                  <th className="py-2 pl-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--wg-border)]">
                {envProviders.map((k) => (
                  <tr key={k.name}>
                    <td className="py-2.5 pr-3 font-semibold break-all">{k.name}</td>
                    <td className="py-2.5 pl-2 text-right">
                      <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${k.status === 'Healthy' ? 'bg-[#A3E635]/20 text-[#A3E635]' : 'bg-amber-500/15 text-amber-400'}`}>
                        {k.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
});
