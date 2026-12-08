import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Search, X } from 'lucide-react';

const TYPE_TABS = [
  { id: 'All', label: 'All Games' },
  { id: 'PLAYBOOK', label: 'Playbooks' },
  { id: 'NEWS', label: 'News' },
];

export default function Navbar({
  selectedType,
  onSelectType,
  searchQuery,
  setSearchQuery,
  onSearchSubmit,
  onGoHome,
}) {
  const [scrolled, setScrolled] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSearchSubmit?.();
  };

  return (
    <>
      {/* Sticky Solid-Glass Top Navbar */}
      <header className="sticky top-0 left-0 right-0 z-40 w-full bg-[#0d122c]/95 backdrop-blur-xl border-b border-[var(--glass-border)] shadow-lg">
        <div
          className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 transition-[padding] duration-200 flex items-center justify-between gap-3 ${
            scrolled ? 'py-2.5' : 'py-3.5'
          }`}
        >
          {/* Brand */}
          <button
            type="button"
            onClick={onGoHome}
            className="min-h-[44px] px-2 -ml-1 flex items-center gap-2.5 rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6A2B]"
            aria-label="World Games Home"
          >
            <span className="w-2.5 h-2.5 rounded-full bg-[#FF6A2B] shrink-0" />
            <span className="font-display font-bold uppercase tracking-tight text-2xl leading-none">
              World Games
            </span>
          </button>

          {/* Desktop Type Switcher: All Games / Playbooks / News */}
          <nav
            aria-label="Content type switcher"
            className="hidden md:flex items-center gap-1 p-1 rounded-xl border border-[var(--glass-border)] bg-[var(--input-bg)]"
          >
            {TYPE_TABS.map((tab) => {
              const active = selectedType === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectType(tab.id)}
                  className={`relative min-h-[44px] px-4 rounded-lg text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6A2B] ${
                    active ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId={reduceMotion ? undefined : 'desktop-type-pill'}
                      transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 34 }}
                      className="absolute inset-0 rounded-lg bg-[var(--glass-bg-elevated)] border border-[var(--glass-top-edge)] shadow-sm"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Search Control */}
          <div className="flex items-center gap-2">
            {searchOpen ? (
              <form onSubmit={handleSubmit} className="flex items-center gap-1.5">
                <label htmlFor="pitchside-search" className="sr-only">
                  Search games, playbooks, or news
                </label>
                <input
                  id="pitchside-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search games & news..."
                  autoFocus
                  className="min-h-[44px] w-40 sm:w-56 px-3 rounded-xl border border-[var(--glass-border)] bg-[var(--input-bg)] text-base text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[#FF6A2B]"
                />
                <button
                  type="button"
                  onClick={() => {
                    setSearchOpen(false);
                    setSearchQuery('');
                  }}
                  aria-label="Close search"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-[var(--glass-border)] bg-[var(--input-bg)] text-[var(--text-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6A2B]"
                >
                  <X className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="Open search"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-[var(--glass-border)] bg-[var(--input-bg)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6A2B]"
              >
                <Search className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Bottom Glass Dock */}
      <nav
        aria-label="Mobile content switcher"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pointer-events-none"
      >
        <div className="pointer-events-auto pitch-glass rounded-2xl p-1.5 grid grid-cols-3 gap-1">
          {TYPE_TABS.map((tab) => {
            const active = selectedType === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectType(tab.id)}
                className={`min-h-[44px] px-3 rounded-xl text-sm font-semibold whitespace-nowrap transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6A2B] ${
                  active
                    ? 'bg-[#FF6A2B] text-white shadow-sm'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
