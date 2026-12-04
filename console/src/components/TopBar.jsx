import React from 'react';
import { Bell, Search, Sun, Moon } from 'lucide-react';
import SiteKnob from './SiteKnob';

export default function TopBar({
  site,
  onChangeSite,
  mode,
  onToggleMode,
  searchQuery,
  onSearchChange,
  hasUnread,
  onBellClick,
}) {
  return (
    <header className="console-panel rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-4 material-fade">
      {/* Left: Rotary Site Selector Knob */}
      <SiteKnob site={site} onToggleSite={onChangeSite} />

      {/* Center: Recessed Search Slot */}
      <div className="flex-1 min-w-[200px] max-w-md relative">
        <Search
          className="w-4 h-4 text-[var(--text-sub)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="search"
          aria-label="Search console queue"
          value={searchQuery}
          onChange={(e) => onSearchChange?.(e.target.value)}
          placeholder="Search docket, dispatches, authors..."
          className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl recessed-well text-base text-[var(--text-main)] placeholder:text-[var(--text-sub)]/60 focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
        />
      </div>

      {/* Right: Daylight Switch, Brass Bell Lamp, Machined Avatar Bezel */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onToggleMode}
          aria-label={mode === 'dark' ? 'Switch to daylight mode' : 'Switch to night studio mode'}
          className="min-w-[44px] min-h-[44px] px-3 rounded-xl recessed-well flex items-center justify-center gap-2 text-xs font-slab font-semibold text-[var(--text-main)] cursor-pointer hover:brightness-110"
        >
          {mode === 'dark' ? (
            <>
              <Sun className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
              <span className="hidden sm:inline">Daylight</span>
            </>
          ) : (
            <>
              <Moon className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
              <span className="hidden sm:inline">Night</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onBellClick}
          aria-label="Notifications"
          className="relative min-w-[44px] min-h-[44px] rounded-xl recessed-well flex items-center justify-center cursor-pointer hover:brightness-110"
        >
          <Bell className="w-4 h-4 text-[var(--text-main)]" aria-hidden="true" />
          {/* Small Brass Lamp */}
          <span
            aria-hidden="true"
            className={`absolute top-2 right-2 w-2.5 h-2.5 rounded-full ${
              hasUnread ? 'bg-amber-400' : 'bg-stone-600'
            }`}
            style={
              hasUnread
                ? { boxShadow: '0 0 8px rgba(251, 191, 36, 0.9)' }
                : undefined
            }
          />
        </button>

        {/* Avatar in Round Machined Bezel */}
        <div
          className="p-[3px] rounded-full shadow-md shrink-0"
          style={{ background: 'var(--bezel-metal)' }}
          title="Chief Editor"
        >
          <div className="w-9 h-9 rounded-full bg-[#151a24] flex items-center justify-center font-slab text-sm font-bold text-[var(--accent)] shadow-inner">
            CE
          </div>
        </div>
      </div>
    </header>
  );
}
