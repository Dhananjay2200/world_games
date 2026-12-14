import React, { useEffect, useState } from 'react';
import { apiUrl } from '../../config';

const metrics = [
  ['liveUsers', 'Active in last 30 min'],
  ['activeUsers', 'Active users'],
  ['sessions', 'Sessions'],
  ['screenPageViews', 'Views'],
];

export default function GoogleAnalyticsReport({ days, fromDate, toDate }) {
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
        const query = new URLSearchParams({ days, start: fromDate, end: toDate });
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
  }, [days, fromDate, toDate, partial, refresh]);

  return (
    <section className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-4 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold">Google Analytics 4</h2>
          <p className="text-xs text-[var(--wg-muted)]">Realtime activity and selected period in the GA4 property time zone</p>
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
