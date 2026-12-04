import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import ToggleSwitch from './ToggleSwitch';
import { SCHEDULE_SLOTS } from '../data/sampleData';

const STAMP_STYLES = {
  LIVE: 'border-emerald-800 text-emerald-900 bg-emerald-200/50',
  READY: 'border-amber-800 text-amber-900 bg-amber-200/50',
  DRAFT: 'border-rose-800 text-rose-900 bg-rose-200/50',
};

function MiniScheduleDial({ scheduleIdx = 0, onStep, title }) {
  const shouldReduceMotion = useReducedMotion();
  const angle = -45 + scheduleIdx * 30;
  const slot = SCHEDULE_SLOTS[scheduleIdx % SCHEDULE_SLOTS.length];

  return (
    <button
      type="button"
      onClick={onStep}
      aria-label={`Schedule time dial for ${title}, currently ${slot}. Click to advance slot.`}
      className="min-h-[44px] inline-flex items-center gap-2 cursor-pointer group"
    >
      <motion.span
        animate={{ rotate: angle }}
        transition={shouldReduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 24 }}
        className="w-8 h-8 rounded-full flex items-start justify-center pt-1 shrink-0"
        style={{
          background: 'linear-gradient(145deg, #d7dce2 0%, #7d8590 55%, #373c44 100%)',
          boxShadow: '0 2px 5px rgba(0,0,0,0.45), inset 0 1px 1px rgba(255,255,255,0.75)',
          border: '1px solid rgba(0,0,0,0.55)',
        }}
      >
        <span className="w-1 h-2.5 rounded-full bg-[#15181d]" />
      </motion.span>
      <span className="font-mono text-xs font-bold text-stone-800">{slot}</span>
    </button>
  );
}

export default function LedgerRow({ row, index, onToggleApprove, onStepSchedule }) {
  const stampCls = STAMP_STYLES[row.status] || STAMP_STYLES.DRAFT;

  return (
    <>
      {/* Desktop / Tablet: Ruled Ledger Table Row */}
      <tr
        className={`hidden md:table-row border-b border-[var(--ledger-line)] transition-colors ${
          index % 2 === 0 ? 'bg-black/[0.02]' : 'bg-amber-900/[0.04]'
        }`}
      >
        <td className="py-3 px-4 font-mono text-xs font-bold text-stone-600 whitespace-nowrap">
          {row.id}
        </td>
        <td className="py-3 px-4">
          <div className="font-slab font-semibold text-base text-[var(--ledger-text)] leading-snug">
            {row.title}
          </div>
          <div className="text-xs text-stone-600 mt-0.5">
            {row.section} · {row.author}
          </div>
        </td>
        <td className="py-3 px-4 whitespace-nowrap">
          <MiniScheduleDial
            scheduleIdx={row.scheduleIdx}
            onStep={() => onStepSchedule?.(row.id)}
            title={row.title}
          />
        </td>
        <td className="py-3 px-4 whitespace-nowrap">
          <ToggleSwitch
            checked={row.approved}
            onChange={() => onToggleApprove?.(row.id)}
            label={`Approve ${row.title}`}
          />
        </td>
        <td className="py-3 px-4 whitespace-nowrap">
          <span
            className={`inline-block px-2.5 py-0.5 rounded border-2 font-slab text-xs font-bold tracking-widest uppercase -rotate-2 ${stampCls}`}
          >
            {row.status}
          </span>
        </td>
      </tr>

      {/* Mobile (<768px): Stacked Paper Index Card */}
      <div className="md:hidden rounded-xl p-4 border border-[var(--ledger-line)] shadow-sm space-y-3" style={{ background: 'var(--ledger-paper)' }}>
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-xs font-bold text-stone-600">{row.id}</span>
          <span
            className={`inline-block px-2.5 py-0.5 rounded border-2 font-slab text-xs font-bold tracking-widest uppercase -rotate-2 ${stampCls}`}
          >
            {row.status}
          </span>
        </div>
        <div>
          <div className="font-slab font-semibold text-base text-[var(--ledger-text)] leading-snug">
            {row.title}
          </div>
          <div className="text-xs text-stone-600 mt-1">
            {row.section} · {row.author}
          </div>
        </div>
        <div className="pt-2 border-t border-[var(--ledger-line)] flex items-center justify-between">
          <MiniScheduleDial
            scheduleIdx={row.scheduleIdx}
            onStep={() => onStepSchedule?.(row.id)}
            title={row.title}
          />
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-stone-700">Approve</span>
            <ToggleSwitch
              checked={row.approved}
              onChange={() => onToggleApprove?.(row.id)}
              label={`Approve ${row.title}`}
            />
          </div>
        </div>
      </div>
    </>
  );
}
