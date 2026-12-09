import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Globe2, Layers, Search, X } from 'lucide-react';
import { shortenCategory } from '../../utils/formatters';

const TYPE_TABS = [
  { id: 'All', label: 'All Games' },
  { id: 'PLAYBOOK', label: 'Playbooks' },
  { id: 'NEWS', label: 'News' },
];

export default function Navbar({
  selectedType,
  onSelectType,
  categories = [],
  regions = [],
  selectedCategory = 'All',
  onSelectCategory,
  selectedRegion = 'All',
  onSelectRegion,
  searchQuery,
  setSearchQuery,
  onSearchSubmit,
  onGoHome,
  reader = null,
  onOpenLogin,
  onLogoutReader,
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
      <header className="sticky top-0 left-0 right-0 z-40 w-full bg-[#090d1f]/95 backdrop-blur-xl border-b border-[var(--glass-border)] shadow-lg">
        <div
          className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 transition-[padding] duration-200 flex flex-wrap items-center justify-between gap-2.5 ${
            scrolled ? 'py-2.5' : 'py-3'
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
                  className={`relative min-h-[40px] px-3.5 rounded-lg text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6A2B] ${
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

          {/* Category Dropdown, Region Dropdown & Search */}
          <div className="flex items-center gap-2">
            {/* Category Dropdown (Desktop) */}
            <div className="hidden lg:flex items-center gap-1.5 px-2.5 rounded-xl border border-[var(--glass-border)] focus-within:border-[#FF6A2B] bg-[var(--input-bg)] transition-colors">
              <Layers className="w-3.5 h-3.5 text-[#FF6A2B] shrink-0" aria-hidden="true" />
              <label htmlFor="nav-category-select" className="sr-only">
                Filter by category
              </label>
              <select
                id="nav-category-select"
                value={selectedCategory}
                onChange={(e) => onSelectCategory?.(e.target.value)}
                className="min-h-[42px] max-w-[165px] bg-transparent text-xs sm:text-sm font-medium text-[var(--text-primary)] outline-none focus:outline-none focus-visible:outline-none cursor-pointer"
              >
                <option value="All" className="bg-[#090d1f] text-white">
                  All Categories
                </option>
                {categories.map((cat) => (
                  <option key={cat} value={cat} className="bg-[#090d1f] text-white">
                    {shortenCategory(cat)}
                  </option>
                ))}
              </select>
            </div>

            {/* Region Dropdown (Desktop) */}
            {regions.length > 0 && (
              <div className="hidden xl:flex items-center gap-1.5 px-2.5 rounded-xl border border-[var(--glass-border)] focus-within:border-[#FF6A2B] bg-[var(--input-bg)] transition-colors">
                <Globe2 className="w-3.5 h-3.5 text-[#10B981] shrink-0" aria-hidden="true" />
                <label htmlFor="nav-region-select" className="sr-only">
                  Filter by region
                </label>
                <select
                  id="nav-region-select"
                  value={selectedRegion}
                  onChange={(e) => onSelectRegion?.(e.target.value)}
                  className="min-h-[42px] max-w-[140px] bg-transparent text-xs sm:text-sm font-medium text-[var(--text-primary)] outline-none focus:outline-none focus-visible:outline-none cursor-pointer"
                >
                  <option value="All" className="bg-[#090d1f] text-white">
                    All Regions
                  </option>
                  {regions.map((reg) => (
                    <option key={reg} value={reg} className="bg-[#090d1f] text-white">
                      {reg}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Search */}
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
                  className="min-h-[44px] w-40 sm:w-48 px-3 rounded-xl border border-[var(--glass-border)] bg-[var(--input-bg)] text-base text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[#FF6A2B]"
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

            {reader ? (
              <button
                type="button"
                onClick={onLogoutReader}
                title={`Signed in as ${reader.email} (click to sign out)`}
                className="min-h-[40px] px-3.5 rounded-xl border border-[#FF6A2B]/60 bg-[#FF6A2B]/15 text-xs font-semibold text-white hover:bg-[#FF6A2B]/25 transition-colors truncate max-w-[140px]"
              >
                {reader.name || reader.email.split('@')[0]}
              </button>
            ) : onOpenLogin && (
              <button
                type="button"
                onClick={onOpenLogin}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#FF6A2B] hover:bg-[#ff7d47] text-xs font-semibold text-white transition-colors whitespace-nowrap"
              >
                Sign in
              </button>
            )}
          </div>

          {/* Mobile / Tablet Compact Dropdowns Row */}
          <div className="w-full flex lg:hidden items-center gap-2 pb-1">
            <select
              aria-label="Filter by category"
              value={selectedCategory}
              onChange={(e) => onSelectCategory?.(e.target.value)}
              className="flex-1 min-h-[40px] px-3 rounded-xl border border-[var(--glass-border)] focus:border-[#FF6A2B] bg-[var(--input-bg)] text-xs font-medium text-[var(--text-primary)] outline-none focus:outline-none focus-visible:outline-none"
            >
              <option value="All" className="bg-[#090d1f] text-white">
                All Categories
              </option>
              {categories.map((cat) => (
                <option key={cat} value={cat} className="bg-[#090d1f] text-white">
                  {shortenCategory(cat)}
                </option>
              ))}
            </select>

            {regions.length > 0 && (
              <select
                aria-label="Filter by region"
                value={selectedRegion}
                onChange={(e) => onSelectRegion?.(e.target.value)}
                className="flex-1 min-h-[40px] px-3 rounded-xl border border-[var(--glass-border)] focus:border-[#FF6A2B] bg-[var(--input-bg)] text-xs font-medium text-[var(--text-primary)] outline-none focus:outline-none focus-visible:outline-none"
              >
                <option value="All" className="bg-[#090d1f] text-white">
                  All Regions
                </option>
                {regions.map((reg) => (
                  <option key={reg} value={reg} className="bg-[#090d1f] text-white">
                    {reg}
                  </option>
                ))}
              </select>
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
