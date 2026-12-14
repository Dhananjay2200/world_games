import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, ExternalLink, Mail, Plus, RefreshCw, XCircle } from 'lucide-react';
import { apiUrl } from '../../config';

const STATUS_STYLE = {
  sent: 'bg-emerald-500/15 text-emerald-400',
  pending: 'bg-amber-500/15 text-amber-400',
  rejected: 'bg-rose-500/15 text-rose-400',
};

export default function SourceRequestsPage({ token = '', articles = [] }) {
  const [requests, setRequests] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [emailTo, setEmailTo] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [toast, setToast] = useState('');
  const [busy, setBusy] = useState(false);

  const [articleId, setArticleId] = useState('');
  const [requesterName, setRequesterName] = useState('');
  const [requesterEmail, setRequesterEmail] = useState('');
  const [url, setUrl] = useState('');
  const [notes, setNotes] = useState('');

  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await fetch(apiUrl('/api/v1/admin-ops/source-requests'), { headers, cache: 'no-store' });
      if (!res.ok) throw new Error();
      const data = await res.json();
      if (!Array.isArray(data.requests)) throw new Error();
      setRequests(data.requests);
      setSelected(current => current ? data.requests.find(r => r.id === current.id) || null : null);
    } catch {
      setSelected(null);
      setLoadError('Could not load the inbox. Check your login and refresh.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const openRequest = (req) => {
    setSelected(req);
    setEmailTo(req.requester_email || '');
    setEmailSubject(`Research sources: ${req.article_title || 'World Game Article'}`);
    const srcLines = (req.stored_sources || []).map((s) => `- ${s.label}: ${s.value}`).join('\n');
    setEmailBody(
      srcLines ? `Hello ${req.requester_name || 'Reader'},\n\nThank you for contacting World Game. Below are the research links for "${req.article_title || req.url || 'the requested article'}":\n\n${srcLines}\n\nRegards,\nWorld Game Editorial Team` : ''
    );
    setRejectReason(req.rejection_reason || '');
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setToast('');
    setBusy(true);
    try {
      const res = await fetch(apiUrl('/api/v1/admin-ops/source-requests'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          requester_name: requesterName,
          requester_email: requesterEmail,
          article_id: articleId ? Number(articleId) : null,
          url,
          notes,
        }),
      });
      if (res.ok) {
        setRequesterName('');
        setRequesterEmail('');
        setArticleId('');
        setUrl('');
        setNotes('');
        setToast('Source request added to inbox.');
        await loadRequests();
      } else {
        const data = await res.json().catch(() => ({}));
        setToast(typeof data.detail === 'string' ? data.detail : 'Could not update the request.');
      }
    } catch {
      setToast('Connection lost. Refresh the inbox before retrying.');
    } finally {
      setBusy(false);
    }
  };

  const handleSendEmail = async () => {
    if (!selected) return;
    setToast('');
    setBusy(true);
    try {
      const res = await fetch(apiUrl(`/api/v1/admin-ops/source-requests/${selected.id}/send-email`), {
        method: 'POST',
        headers,
        body: JSON.stringify({ recipient_email: emailTo, subject: emailSubject, body: emailBody }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setToast(data.note || 'Sources sent by email.');
        setSelected(null);
        await loadRequests();
      } else {
        setToast(typeof data.detail === 'string' ? data.detail : 'Could not send email.');
      }
    } catch {
      setToast('Connection lost. Refresh the inbox before retrying.');
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async () => {
    if (!selected || !rejectReason.trim()) {
      setToast('Please enter a rejection reason.');
      return;
    }
    setToast('');
    setBusy(true);
    try {
      const res = await fetch(apiUrl(`/api/v1/admin-ops/source-requests/${selected.id}/reject`), {
        method: 'POST',
        headers,
        body: JSON.stringify({ reason: rejectReason.trim(), notify_existing: selected.status === 'rejected' }),
      });
      if (res.ok) {
        const data = await res.json();
        setToast(data.note || 'Request rejected.');
        setSelected(null);
        await loadRequests();
      } else {
        const data = await res.json().catch(() => ({}));
        setToast(typeof data.detail === 'string' ? data.detail : 'Could not update the request.');
      }
    } catch {
      setToast('Connection lost. Refresh the inbox before retrying.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Source Requests Inbox</h1>
          <p className="text-xs text-[var(--wg-muted)]">Review research links, email a response, or reject a request with a reason.</p>
        </div>
        <button type="button" disabled={loading || busy} onClick={loadRequests} className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[10px] border border-[var(--wg-border)] bg-[var(--wg-surface)] text-xs font-semibold cursor-pointer">
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {toast && <div className="rounded-[10px] border border-[#7C3AED]/40 bg-[#7C3AED]/10 px-4 py-2.5 text-xs font-semibold">{toast}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={handleCreate} className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-5 space-y-3.5 h-fit">
          <h2 className="text-sm font-bold flex items-center gap-2"><Plus className="w-4 h-4 text-[#7C3AED]" /> Log Source Request</h2>
          <select value={articleId} onChange={(e) => setArticleId(e.target.value)} className="w-full h-10 px-3 rounded-[10px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] text-xs text-[var(--wg-text)] outline-none">
            <option value="">Select article (optional)</option>
            {articles.slice(0, 60).map((a) => (
              <option key={a.id} value={a.id}>{a.title?.slice(0, 70)}</option>
            ))}
          </select>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input type="text" value={requesterName} onChange={(e) => setRequesterName(e.target.value)} placeholder="Requester name" className="w-full h-10 px-3 rounded-[10px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] text-xs text-[var(--wg-text)] outline-none" />
            <input type="email" value={requesterEmail} onChange={(e) => setRequesterEmail(e.target.value)} placeholder="Requester email" className="w-full h-10 px-3 rounded-[10px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] text-xs text-[var(--wg-text)] outline-none" />
          </div>
          <input type="text" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Article or source URL" className="w-full h-10 px-3 rounded-[10px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] text-xs text-[var(--wg-text)] outline-none" />
          <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Request details..." className="w-full p-3 rounded-[10px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] text-xs text-[var(--wg-text)] outline-none resize-none" />
          <button type="submit" disabled={busy} className="w-full h-10 rounded-[10px] bg-[#7C3AED] text-white text-xs font-bold cursor-pointer">Add to Inbox</button>
        </form>

        <div className="lg:col-span-2 space-y-4">
          <div className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] overflow-hidden">
            {loading ? (
              <p className="p-6 text-xs text-[var(--wg-muted)]">Loading source requests...</p>
            ) : loadError ? (
              <p role="alert" className="p-6 text-sm text-rose-400">{loadError}</p>
            ) : requests.length === 0 ? (
              <p className="p-6 text-xs text-[var(--wg-muted)]">No source requests in the inbox yet.</p>
            ) : (
              <div className="divide-y divide-[var(--wg-border)]">
                {requests.map((r) => (
                  <button key={r.id} type="button" onClick={() => openRequest(r)} className="w-full text-left p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-white/5 transition-colors cursor-pointer">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold truncate">{r.article_title || r.url || `Request #${r.id}`}</p>
                      <p className="text-xs text-[var(--wg-muted)] mt-0.5 truncate">{r.requester_name || 'Reader'} {r.requester_email ? `(${r.requester_email})` : ''} · {r.notes || 'Source inquiry'}</p>
                    </div>
                    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold capitalize ${STATUS_STYLE[r.status] || STATUS_STYLE.pending}`}>
                      {r.status === 'sent' ? <CheckCircle2 className="w-3 h-3" /> : r.status === 'rejected' ? <XCircle className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                      {r.status}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {selected && (
            <div className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-5 space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-[var(--wg-border)] pb-3">
                <div>
                  <h3 className="text-sm font-bold">{selected.article_title || selected.url || `Request #${selected.id}`}</h3>
                  <p className="text-xs text-[var(--wg-muted)] mt-0.5">From: {selected.requester_name || 'Reader'} ({selected.requester_email || 'No email'})</p>
                </div>
                <button type="button" onClick={() => setSelected(null)} className="text-xs text-[var(--wg-muted)] cursor-pointer">Close</button>
              </div>

              <div className="text-xs break-words whitespace-pre-wrap">
                <p>{selected.url}</p>
                <p>{selected.notes}</p>
              </div>
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#A3E635]">Stored Article Sources</p>
                {(selected.stored_sources || []).length > 0 ? (
                  selected.stored_sources.map((s, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-2 text-xs px-3 py-2 rounded-[8px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)]">
                      <span className="font-semibold">{s.label}:</span>
                      <span className="truncate flex-1 text-[var(--wg-muted)]">{s.value}</span>
                      {String(s.value).startsWith('http') && (
                        <a href={s.value} target="_blank" rel="noopener noreferrer" className="text-[#7C3AED]"><ExternalLink className="w-3.5 h-3.5" /></a>
                      )}
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-[var(--wg-muted)]">No research links were saved. Review the article and add sources manually before sending.</p>
                )}
              </div>

              {selected.status !== 'pending' ? (
                <div className="whitespace-pre-wrap break-words text-sm">
                  {selected.sent_email_body || selected.rejection_reason}
                  {selected.status === 'rejected' && !selected.sent_email_body && (
                    selected.requester_email ? (
                      <div className="mt-3 space-y-2">
                        <label className="block">Review the reason before emailing {selected.requester_email}
                          <textarea className="mt-2 w-full p-3 rounded-lg bg-[var(--wg-input-bg)]" value={rejectReason} onChange={e => setRejectReason(e.target.value)} />
                        </label>
                        <button type="button" disabled={busy || !rejectReason.trim()} onClick={handleReject} className="px-4 h-10 rounded-lg bg-rose-600 text-white text-xs font-bold">Send rejection email</button>
                      </div>
                    ) : <p>No requester email on file.</p>
                  )}
                </div>
              ) : <>
              <div className="space-y-2.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--wg-muted)]">Send Sources by Email (Owner / Editor)</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input type="email" value={emailTo} onChange={(e) => setEmailTo(e.target.value)} placeholder="Recipient email" className="h-10 px-3 rounded-[10px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] text-xs text-[var(--wg-text)] outline-none" />
                  <input type="text" value={emailSubject} onChange={(e) => setEmailSubject(e.target.value)} placeholder="Subject" className="h-10 px-3 rounded-[10px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] text-xs text-[var(--wg-text)] outline-none" />
                </div>
                <textarea rows={4} value={emailBody} onChange={(e) => setEmailBody(e.target.value)} className="w-full p-3 rounded-[10px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] text-xs text-[var(--wg-text)] outline-none" />
                <button type="button" disabled={busy || !emailBody.trim() || !emailTo.trim()} onClick={handleSendEmail} className="inline-flex items-center gap-2 px-4 h-10 rounded-[10px] bg-[#7C3AED] text-white text-xs font-bold cursor-pointer">
                  <Mail className="w-3.5 h-3.5" /> Send Sources by Email
                </button>
              </div>

              <div className="border-t border-[var(--wg-border)] pt-3 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-rose-400">Reject with Reason</p>
                <p className="text-xs text-[var(--wg-muted)]">{selected.requester_email ? 'This reason will be emailed to ' + selected.requester_email : 'No requester email on file. Only the rejection will be saved.'}</p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input type="text" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="Reason for rejecting request..." className="flex-1 h-10 px-3 rounded-[10px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] text-xs text-[var(--wg-text)] outline-none" />
                  <button type="button" disabled={busy} onClick={handleReject} className="px-4 h-10 rounded-[10px] bg-rose-600 text-white text-xs font-bold cursor-pointer">{selected.requester_email ? 'Reject and email' : 'Reject without email'}</button>
                </div>
              </div>
              </>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
