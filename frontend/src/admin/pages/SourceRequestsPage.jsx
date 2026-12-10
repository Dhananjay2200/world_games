import React, { useState } from 'react';
import { Mail, XCircle } from 'lucide-react';
import { adminMockService } from '../api/adminMockService';

export default function SourceRequestsPage() {
  const [requests, setRequests] = useState(() => adminMockService.getSourceRequests());
  const [activeId, setActiveId] = useState(requests[0]?.id || null);
  const [notice, setNotice] = useState('');
  const active = requests.find((r) => r.id === activeId) || requests[0];

  const update = (id, status, msg) => {
    const next = requests.map((r) => (r.id === id ? { ...r, status } : r));
    setRequests(next);
    adminMockService.saveSourceRequests(next);
    setNotice(msg);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold">Source Requests</h1>
        <p className="text-xs text-[var(--wg-muted)]">Compliance inbox for article source verification</p>
      </div>
      {notice && <div className="rounded-[12px] border border-[#A3E635]/40 bg-[#A3E635]/15 px-4 py-2 text-xs font-semibold">{notice}</div>}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] divide-y divide-[var(--wg-border)]">
          {requests.map((r) => (
            <button key={r.id} type="button" onClick={() => setActiveId(r.id)} className={`w-full p-4 text-left text-xs space-y-1 cursor-pointer ${active?.id === r.id ? 'bg-[#7C3AED]/15' : ''}`}>
              <div className="flex justify-between"><span className="font-mono font-bold text-[#7C3AED]">{r.articleCode}</span><span className="uppercase text-[10px] font-bold">{r.status}</span></div>
              <p className="font-semibold truncate">{r.articleTitle}</p>
              <p className="text-[var(--wg-muted)]">{r.requesterName}</p>
            </button>
          ))}
        </div>
        {active && (
          <div className="lg:col-span-2 rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-6 space-y-4 text-xs">
            <h2 className="font-display text-lg font-bold">{active.articleTitle}</h2>
            <p className="text-[var(--wg-muted)]">From {active.requesterName} ({active.email})</p>
            <p className="rounded-[12px] bg-[var(--wg-input-bg)] p-3">{active.reason}</p>
            <div className="flex gap-3">
              <button type="button" onClick={() => update(active.id, 'sent', `Sources sent to ${active.email}.`)} className="h-10 rounded-[12px] bg-[#7C3AED] px-4 font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer">
                <Mail className="w-4 h-4" /> Send sources by email
              </button>
              <button type="button" onClick={() => update(active.id, 'rejected', 'Request rejected.')} className="h-10 rounded-[12px] bg-red-600 px-4 font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer">
                <XCircle className="w-4 h-4" /> Reject
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
