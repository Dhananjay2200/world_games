import React, { useState } from 'react';
import { CheckCircle2, Sparkles } from 'lucide-react';

export default function GeneratePage({ categories = [], onTriggerGenerate }) {
  const [brief, setBrief] = useState('');
  const [category, setCategory] = useState(categories[0] || 'Indigenous, Folk & Traditional Games');
  const [mode, setMode] = useState('publish');
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [bulkMsg, setBulkMsg] = useState('');

  const handleRun = async (e) => {
    e.preventDefault();
    if (!brief.trim()) return;
    setRunning(true);
    setProgress(0);
    setResult('');
    try {
      const saved = await onTriggerGenerate({ brief: brief.trim(), category, mode });
      setProgress(100);
      setResult(saved);
    } catch (err) {
      setResult('Failed: ' + err.message);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-bold">Generate Article</h1>
        <p className="text-xs text-[var(--wg-muted)]">Single or sequential bulk generation (up to 50 lines)</p>
      </div>

      <form onSubmit={handleRun} className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-6 space-y-4">
        <h2 className="font-display text-sm font-bold flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#A3E635]" /> Write an article from one line
        </h2>
        <input
          type="text"
          required
          value={brief}
          onChange={(e) => setBrief(e.target.value)}
          placeholder="e.g. Pro Kabaddi League 2026 tactical raid zones and scoring rules"
          className="h-11 w-full rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] px-4 text-sm outline-none"
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="h-11 rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] px-3 text-sm">
            {(categories.length ? categories : ['Indigenous, Folk & Traditional Games']).map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select value={mode} onChange={(e) => setMode(e.target.value)} className="h-11 rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] px-3 text-sm">
            <option value="publish">Publish if quality passes</option>
            <option value="buffer">Add to buffer (Ready)</option>
            <option value="draft">Save as draft</option>
          </select>
        </div>

        <button type="submit" disabled={running} className="h-11 rounded-[12px] bg-[#7C3AED] px-6 text-sm font-semibold text-white cursor-pointer disabled:opacity-50">
          {running ? 'Generating…' : 'Run Engine'}
        </button>

        {running && (
          <div className="pt-4 flex flex-col items-center gap-3 rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] p-6">
            <img src="/brand/loader.svg" alt="" className="w-16 h-16" />
            <div className="w-full max-w-md h-2 rounded-full bg-[var(--wg-surface)] overflow-hidden">
              <div className="h-full bg-[#A3E635] transition-all duration-300" style={{ width: `${progress}%` }} />
            </div>
            <p className="text-xs text-[var(--wg-muted)]">Running research → write → gate → image…</p>
          </div>
        )}

        {result && (
          <p className="text-xs font-semibold text-[#A3E635] flex items-center gap-1.5">
            {!result.startsWith('Failed') && <CheckCircle2 className="w-4 h-4" />} {result}
          </p>
        )}
      </form>

      <form
        onSubmit={async e => {
          e.preventDefault();
          const lines = bulkText.split('\n').map(l => l.trim()).filter(Boolean);
          if (!lines.length || running) return;
          if (lines.length > 50) return setBulkMsg('Enter at most 50 briefs.');
          setRunning(true);
          setResult('');
          try {
            for (let i = 0; i < lines.length; i++) {
              setBulkMsg('Processing ' + (i + 1) + ' of ' + lines.length);
              setProgress(Math.round(i * 100 / lines.length));
              await onTriggerGenerate({ brief: lines[i], category, mode });
              setBulkText(lines.slice(i + 1).join('\n'));
            }
            setBulkMsg('Saved ' + lines.length + ' articles.');
          } catch (err) { setBulkMsg('Stopped: ' + err.message); }
          finally { setRunning(false); }
        }}
        className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-6 space-y-4"
      >
        <h2 className="font-display text-sm font-bold">Bulk briefs (uses the category and mode above, keep this page open)</h2>
        <textarea
          rows={5}
          disabled={running} value={bulkText}
          onChange={(e) => setBulkText(e.target.value)}
          placeholder="Paste one game/brief per line (max 50 lines)…"
          className="w-full rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] p-3.5 text-sm outline-none"
        />
        <div className="flex items-center justify-between">
          <button type="submit" disabled={running} className="h-10 rounded-[12px] bg-[#7C3AED] px-5 text-xs font-semibold text-white cursor-pointer">
            Run bulk briefs
          </button>
          {bulkMsg && <span className="text-xs font-semibold text-[#A3E635]">{bulkMsg}</span>}
        </div>
      </form>
    </div>
  );
}
