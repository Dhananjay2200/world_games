import React from 'react';
import { Globe2 } from 'lucide-react';
import { getCategoryTheme } from '../../utils/categoryColors';

export default function CategoryFilterBar({
  categories = [],
  regions = [],
  selectedCategory,
  onSelectCategory,
  selectedRegion,
  onSelectRegion,
}) {
  return (
    <section
      aria-label="Game categories and regions"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-2"
    >
      <div className="pitch-glass rounded-2xl p-3 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {/* Scrollable Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 lg:pb-0">
          {['All', ...categories].map((cat) => {
            const active = selectedCategory === cat;
            const catTheme = cat === 'All' ? null : getCategoryTheme(cat);
            const label = cat === 'All' ? 'All Categories' : catTheme.label;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => onSelectCategory(cat)}
                style={
                  active && catTheme
                    ? { backgroundColor: catTheme.pillBg, color: catTheme.pillText, borderColor: catTheme.border }
                    : catTheme
                    ? { borderColor: catTheme.border }
                    : undefined
                }
                className={`min-h-[44px] px-3.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6A2B] ${
                  active && !catTheme
                    ? 'bg-[#FF6A2B] text-white shadow-sm'
                    : active && catTheme
                    ? 'shadow-sm border'
                    : 'bg-[var(--input-bg)] border border-[var(--glass-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Region Filter Select */}
        {regions.length > 0 && (
          <div className="flex items-center gap-2 shrink-0">
            <Globe2 className="w-4 h-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
            <label htmlFor="region-select" className="sr-only">
              Filter by global region
            </label>
            <select
              id="region-select"
              value={selectedRegion}
              onChange={(e) => onSelectRegion(e.target.value)}
              className="min-h-[44px] px-3 rounded-xl border border-[var(--glass-border)] bg-[var(--input-bg)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[#FF6A2B]"
            >
              <option value="All">All Regions</option>
              {regions.map((reg) => (
                <option key={reg} value={reg}>
                  {reg}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
    </section>
  );
}
