import React, { useEffect, useState } from 'react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { apiUrl } from '../../config';

const metrics = [
  ['liveUsers', 'Active in last 30 min'],
  ['activeUsers', 'Active users'],
  ['sessions', 'Sessions'],
  ['screenPageViews', 'Views'],
];

export default function GoogleAnalyticsReport({ days, fromDate = '', toDate = '', compact = false }) {
  const [refresh, setRefresh] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const partial = Boolean(fromDate) !== Boolean(toDate);

  useEffect(() => {
    setResult(null);
    setError('');
    if (partial) return;
    const controller = new AbortController();
    async function load() {
      try {
        const token = localStorage.getItem('worldgames_admin_token');
        const query = new URLSearchParams({ days, detailed: !compact, start: fromDate, end: toDate });
        const response = await fetch(apiUrl('/api/v1/admin-ops/ga4?' + query), {
          headers: { Authorization: 'Bearer ' + token },
          signal: controller.signal,
          cache: 'no-store',
        });
        const data = await response.json();
        if (!response.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'Report unavailable');
        if (!controller.signal.aborted) setResult(data);
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message || 'Could not load GA4.');
      }
    }
    load();
    return () => controller.abort();
  }, [days, fromDate, toDate, partial, refresh, compact]);

  return (
    <section className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-4 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold">Google Analytics 4</h2>
          <p className="text-xs text-[var(--wg-muted)]">{compact ? 'Last 30 days' : 'Selected dates'} in the GA4 property time zone</p>
        </div>
        <button type="button" disabled={partial || (!result && !error)} onClick={() => setRefresh(n => n + 1)}
          className="border border-[var(--wg-border)] rounded-lg px-3 py-2 text-xs font-semibold disabled:opacity-50">Refresh</button>
      </div>
      {result ? (
        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {metrics.map(([key, label]) => (
            <div key={key}>
              <dt className="text-xs text-[var(--wg-muted)]">{label}</dt>
              <dd className="mt-1 font-display text-2xl font-bold">{result[key].toLocaleString()}</dd>
            </div>
          ))}
        </dl>
      ) : <p role="status" className="text-sm">{partial ? 'Select both dates.' : error || 'Loading GA4 report...'}</p>}
      {result && !compact && <Breakdown data={result} />}
      <details className="text-xs text-[var(--wg-muted)]">
        <summary className="cursor-pointer font-semibold">Connect Google Analytics</summary>
        <ol className="list-decimal pl-5 mt-2 space-y-1">
          <li>Save your web stream Measurement ID in Settings &gt; Integrations.</li>
          <li>Turn off automatic browser history page views in GA4 to prevent duplicates.</li>
          <li>Enable Google Analytics Data API and grant the service account Viewer access to the property.</li>
          <li>Set GA4_PROPERTY_ID and GOOGLE_APPLICATION_CREDENTIALS on the server, then restart it.</li>
        </ol>
      </details>
    </section>
  );
}
const groups = [
  ['sessionSourceMedium', 'Source / medium', 'Sessions'],
  ['pagePath', 'Top pages', 'Views'],
  ['country', 'Countries', 'Active users'],
  ['deviceCategory', 'Devices', 'Active users'],
];

function activityFields(row) {
  const join = (...values) => [...new Set(values.filter(v => v && v !== '(not set)'))].join(', ') || 'Unknown';
  const time = row.dateHourMinute.replace(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)$/, '$1-$2-$3 $4:$5');
  return [time, join(row.city, row.region, row.country),
    join(row.deviceCategory, row.mobileDeviceBranding, row.mobileDeviceModel),
    join(row.operatingSystem, row.browser), row.views];
}

const headings = ['Time', 'Location', 'Device', 'OS and browser', 'Views'];

function Activity({ data }) {
  const seconds = Math.round(data.averageSessionDuration || 0);
  return (
    <section className="min-w-0 space-y-3 border-t border-[var(--wg-border)] pt-4">
      <div className="flex flex-wrap justify-between gap-2 text-sm">
        <h3 className="font-bold">Recent page views</h3>
        {data.averageSessionDuration != null && <span>Avg. session duration <strong>{Math.floor(seconds / 60)}m {seconds % 60}s</strong></span>}
      </div>
      <p className="text-xs text-[var(--wg-muted)]">Latest 100 groups by minute in {data.timeZone || 'the GA4 property time zone'} for the selected dates. Locations are approximate. Device models appear when reported by GA4.</p>
      {data.activityError || !data.activity?.length ? (
        <p className="text-sm" role="status">{data.activityError || 'No page views for this period.'}</p>
      ) : (
        <div className="max-h-96 overflow-auto rounded-xl border border-[var(--wg-border)]">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="sticky top-0 bg-[var(--wg-input-bg)]">
              <tr>{headings.map(label => <th key={label} className="p-3">{label}</th>)}</tr>
            </thead>
            <tbody>{data.activity.map((row, index) => (
              <tr key={index} className="border-t border-[var(--wg-border)]">
                {activityFields(row).map((value, i) => (
                  <td key={i} className={'p-3 ' + (i === 0 ? 'whitespace-nowrap tabular-nums' : '')}>{value}</td>
                ))}
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function Breakdown({ data }) {
  const days = data.date.map(row => ({
    ...row, name: row.name.replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3'),
  }));
  function download() {
    const rows = [['Report', 'Name', 'Metric', 'Value']];
    for (const [key, label] of metrics) rows.push(['Summary', label, label, data[key]]);
    for (const [key, label, metric] of [...groups, ['date', 'Daily views', 'Views']]) {
      for (const row of data[key]) rows.push([label, row.name, metric, row.value]);
    }
    if (data.averageSessionDuration != null) rows.push(['Summary', 'Avg. session duration', 'Seconds', data.averageSessionDuration]);
    if (data.activity?.length) {
      rows.push([], ['Time (' + (data.timeZone || 'GA4 property time') + ')', ...headings.slice(1)]);
      rows.push(...data.activity.map(activityFields));
    }
    const quote = value => '"' + String(value).replace(/^([=+@\-\t\r])/, "'$1").replaceAll('"', '""') + '"';
    const csv = rows.map(row => row.map(quote).join(',')).join('\r\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    link.download = 'world-game-ga4.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  return (
    <>
      <Activity data={data} />
      <div className="flex items-center justify-between pt-3 border-t border-[var(--wg-border)]">
        <h3 className="text-sm font-bold">Daily views</h3>
        <button className="text-xs font-semibold rounded-lg border border-[var(--wg-border)] px-3 py-2" onClick={download}>Download CSV</button>
      </div>
      {days.length ? (
        <div className="h-48">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={days}>
              <XAxis dataKey="name" minTickGap={24} tick={{ fontSize: 11, fill: '#929bb0' }} />
              <YAxis allowDecimals={false} width={44} tick={{ fontSize: 11, fill: '#929bb0' }} />
              <Tooltip contentStyle={{ background: 'var(--wg-surface)', borderRadius: 10 }} />
              <Bar dataKey="value" name="Views" fill="#8B5CF6" maxBarSize={48} radius={[4,4,0,0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : <p className="text-xs">GA4 returned no views for these dates.</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        {groups.map(([key, title, unit]) => (
          <section key={key} className="min-w-0 rounded-xl bg-[var(--wg-input-bg)] p-4">
            <div className="flex justify-between items-baseline mb-2">
              <h3 className="text-sm font-bold">{title}</h3>
              <span className="text-xs text-[var(--wg-muted)]">{unit}</span>
            </div>
            {data[key].length === 0 && <p className="text-xs">No data for this period</p>}
            {data[key].map(row => (
              <div key={row.name} className="flex justify-between gap-4 py-2 text-xs border-t border-[var(--wg-border)]">
                <span className="truncate" title={row.name}>{row.name}</span>
                <strong className="tabular-nums">{row.value.toLocaleString()}</strong>
              </div>
            ))}
          </section>
        ))}
      </div>
    </>
  );
}
