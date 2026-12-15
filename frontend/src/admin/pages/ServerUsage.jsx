import React, { useEffect, useState } from 'react';
import { Cpu, HardDrive, MemoryStick } from 'lucide-react';
import { apiUrl } from '../../config';

const resources = [['cpu', 'CPU', Cpu], ['ram', 'RAM', MemoryStick], ['disk', 'Disk', HardDrive]];
const gib = bytes => (bytes / 1024 ** 3).toFixed(2);

export default function ServerUsage() {
  const [sample, setSample] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let timer;
    let current;
    async function poll() {
      clearTimeout(timer);
      current?.abort();
      if (document.hidden) return;
      const controller = new AbortController();
      current = controller;
      const timeout = setTimeout(() => controller.abort(), 8000);
      try {
        const response = await fetch(apiUrl('/api/v1/admin-ops/server-usage'), {
          headers: { Authorization: 'Bearer ' + localStorage.getItem('worldgames_admin_token') },
          signal: controller.signal, cache: 'no-store',
        });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (current === controller) {
          setSample(data);
          setFailed(false);
        }
      } catch {
        if (current === controller) setFailed(true);
      } finally {
        clearTimeout(timeout);
        if (current === controller && !document.hidden) timer = setTimeout(poll, 5000);
      }
    }
    poll();
    document.addEventListener('visibilitychange', poll);
    return () => {
      document.removeEventListener('visibilitychange', poll);
      clearTimeout(timer);
      current?.abort();
      current = null;
    };
  }, []);

  return (
    <section className="wg-surface p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-sm font-bold">VPS resource usage</h2>
        <span className={failed ? 'text-xs text-amber-500' : 'text-xs text-[var(--wg-muted)]'}>
          {failed ? 'Unavailable. Retrying...' : sample ? 'Refresh every 5s' : 'Measuring...'}
          {sample && ' / Last reading ' + new Date(sample.sampledAt).toLocaleTimeString()}
        </span>
      </div>
      <div className="grid gap-5 md:grid-cols-3">
        {resources.map(([key, label, Icon]) => {
          const item = sample?.[key];
          const pct = item?.percent;
          const color = pct >= 90 ? 'bg-rose-500' : pct >= 75 ? 'bg-amber-500' : 'bg-[#8652ee]';
          return (
            <div key={key} className="space-y-2">
              <div className="flex items-center gap-2 text-sm">
                <Icon size={16} /><span>{label}</span>
                <strong className="ml-auto tabular-nums">{item ? pct.toFixed(1) + '%' : '?'}</strong>
              </div>
              <div className="h-2 rounded-full bg-[var(--wg-border)] overflow-hidden">
                {item && <div className={'h-full rounded-full ' + color} style={{ width: pct + '%' }} />}
              </div>
              <p className="text-xs text-[var(--wg-muted)] tabular-nums">
                {!item ? '?' : key === 'cpu' ? (item.cores ? item.cores + ' logical CPUs' : 'All CPUs')
                  : gib(item.used) + ' / ' + gib(item.total) + ' GiB used'}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
