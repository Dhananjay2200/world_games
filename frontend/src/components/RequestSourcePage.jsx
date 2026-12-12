import React, { useState } from 'react';
import { ArrowLeft, BookOpen, Send } from 'lucide-react';
import { apiUrl } from '../services/api';

export default function RequestSourcePage({ onBack }) {
  const [articleCodeOrUrl, setArticleCodeOrUrl] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState({ type: '', message: '' });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setStatus({ type: '', message: '' });
    try {
      const res = await fetch(apiUrl('/api/v1/admin-ops/public/source-request'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          article_code_or_url: articleCodeOrUrl,
          requester_name: name,
          requester_email: email,
          reason,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || 'Could not submit request.');
      setStatus({ type: 'success', message: data.message || 'Source request received. We will email the recorded sources.' });
      setArticleCodeOrUrl('');
      setName('');
      setEmail('');
      setReason('');
    } catch (err) {
      setStatus({ type: 'error', message: err?.message || 'Submission failed. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-20">
      <div className="mb-6">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] inline-flex items-center gap-2 px-4 rounded-[12px] wg-surface text-sm font-semibold hover:border-[#7C3AED] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-[#7C3AED]" />
          <span>Back to Home</span>
        </button>
      </div>

      <section className="wg-surface p-6 sm:p-10 space-y-6 shadow-xl">
        <header className="flex items-start gap-4 border-b border-[var(--wg-border)] pb-5">
          <span className="w-11 h-11 rounded-[12px] bg-[#7C3AED]/15 text-[#7C3AED] border border-[#7C3AED]/30 flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#7C3AED]">worldgame.in</p>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--wg-text)] mt-1">Request a Source</h1>
            <p className="text-xs text-[var(--wg-muted)] mt-1">
              We keep the sources for every article on record. Enter the article code or URL and we will email them to you.
            </p>
          </div>
        </header>

        <form onSubmit={handleSubmit} className="space-y-4 text-sm">
          <div>
            <label className="block text-xs font-semibold text-[var(--wg-muted)] mb-1">Article Code or URL *</label>
            <input
              type="text"
              required
              placeholder="e.g. WG-261210-0042 or https://worldgame.in/article/..."
              value={articleCodeOrUrl}
              onChange={(e) => setArticleCodeOrUrl(e.target.value)}
              className="w-full h-11 px-3.5 rounded-[10px] bg-[var(--wg-input-bg)] border border-[var(--wg-border)] text-[var(--wg-text)]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--wg-muted)] mb-1">Your Name *</label>
              <input
                type="text"
                required
                placeholder="Full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-[10px] bg-[var(--wg-input-bg)] border border-[var(--wg-border)] text-[var(--wg-text)]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--wg-muted)] mb-1">Email Address *</label>
              <input
                type="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-11 px-3.5 rounded-[10px] bg-[var(--wg-input-bg)] border border-[var(--wg-border)] text-[var(--wg-text)]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--wg-muted)] mb-1">Reason (Optional)</label>
            <textarea
              rows={3}
              placeholder="Tell us what detail you would like verified..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full p-3.5 rounded-[10px] bg-[var(--wg-input-bg)] border border-[var(--wg-border)] text-[var(--wg-text)]"
            />
          </div>

          {status.message && (
            <p className={`text-xs font-semibold px-3.5 py-2.5 rounded-[10px] ${status.type === 'success' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30' : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'}`}>
              {status.message}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 h-11 px-5 rounded-[10px] bg-[#7C3AED] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{submitting ? 'Submitting...' : 'Submit Source Request'}</span>
          </button>
        </form>
      </section>
    </main>
  );
}
