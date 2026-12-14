import React, { useState } from 'react';
import GoogleAnalyticsReport from './GoogleAnalyticsReport';

export default function AnalyticsPage() {
  const [days, setDays] = useState(30);
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const field = 'text-xs rounded-lg border border-[var(--wg-border)] bg-[var(--wg-surface)] p-2';
  return (
    <div className="space-y-5 min-w-0">
      <div className="flex flex-wrap gap-3 justify-between items-center">
        <h1 className="font-display text-2xl font-bold">Analytics</h1>
        <div className="flex gap-2 items-center flex-wrap">
          <select aria-label="Reporting period" className={field} value={days}
            onChange={e => setDays(Number(e.target.value))}>
            {[1,7,30,90,365].map(n => <option key={n} value={n}>{n === 1 ? 'Today' : 'Last ' + n + ' days'}</option>)}
            <option value={0}>Custom dates</option>
          </select>
          {!days && <>
            <input aria-label="From date" className={field} type="date" value={start} max={end} onChange={e => setStart(e.target.value)} />
            <input aria-label="To date" className={field} type="date" value={end} min={start} onChange={e => setEnd(e.target.value)} />
          </>}
        </div>
      </div>
      {days || (start && end)
        ? <GoogleAnalyticsReport days={days || 30} fromDate={days ? '' : start} toDate={days ? '' : end} />
        : <p className="text-sm">Choose a start and end date to load Google Analytics.</p>}
    </div>
  );
}
