import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Globe2, Layers, Moon, Search, Sun, User, X } from 'lucide-react';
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
  selectedDate = '',
  onSelectDate,
  searchQuery,
  setSearchQuery,
  onSearchSubmit,
  onGoHome,
  reader = null,
  onOpenLogin,
  onLogoutReader,
  theme = 'dark',
  onToggleTheme,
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

  const isLight = theme === 'light';

  return (
    <>
      {/* Sticky Dark Glass Top Navbar */}
      <header className="sticky top-0 left-0 right-0 z-40 w-full bg-[var(--wg-void)]/90 backdrop-blur-xl border-b border-[var(--wg-border)] shadow-lg">
        <div
          className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 transition-[padding] duration-200 flex flex-wrap items-center justify-between gap-2.5 ${
            scrolled ? 'py-2.5' : 'py-3'
          }`}
        >
          {/* Brand Logo */}
          <button
            type="button"
            onClick={onGoHome}
            className="min-h-[44px] px-1.5 -ml-1 flex items-center rounded-xl text-left cursor-pointer"
            aria-label="World Game Home"
          >
            <img
              src={isLight ? '/brand/logo-light.svg' : '/brand/logo-dark-transparent.svg'}
              alt="World Game"
              className="h-[30px] sm:h-[36px] w-auto"
            />
          </button>

          {/* Desktop Type Switcher: All Games / Playbooks / News */}
          <nav
            aria-label="Content type switcher"
            className="hidden md:flex items-center gap-1 p-1 rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)]"
          >
            {TYPE_TABS.map((tab) => {
              const active = selectedType === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectType(tab.id)}
                  className={`relative min-h-[40px] px-3.5 rounded-[10px] text-sm font-semibold transition-colors duration-150 cursor-pointer ${
                    active ? 'text-white' : 'text-[var(--wg-muted)] hover:text-[var(--wg-text)]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId={reduceMotion ? undefined : 'desktop-type-pill'}
                      transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 34 }}
                      className="absolute inset-0 rounded-[10px] bg-[#7C3AED] shadow-sm"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Category Dropdown, Region Dropdown, Search, Theme Toggle & Sign-In */}
          <div className="flex items-center gap-2">
            {/* Category Dropdown (Desktop) */}
            <div className="hidden lg:flex items-center gap-1.5 px-2.5 rounded-[12px] border border-[var(--wg-border)] focus-within:border-[#7C3AED] bg-[var(--wg-surface)] transition-colors">
              <Layers className="w-3.5 h-3.5 text-[#7C3AED] shrink-0" aria-hidden="true" />
              <label htmlFor="nav-category-select" className="sr-only">
                Filter by category
              </label>
              <select
                id="nav-category-select"
                value={selectedCategory}
                onChange={(e) => onSelectCategory?.(e.target.value)}
                className="min-h-[42px] max-w-[165px] bg-transparent text-xs sm:text-sm font-medium text-[var(--wg-text)] outline-none cursor-pointer"
              >
                <option value="All" className="bg-[var(--wg-surface)] text-[var(--wg-text)]">
                  All Categories
                </option>
                {categories.map((cat) => (
                  <option key={cat} value={cat} className="bg-[var(--wg-surface)] text-[var(--wg-text)]">
                    {shortenCategory(cat)}
                  </option>
                ))}
              </select>
            </div>

            {/* Region Dropdown (Desktop) */}
            {regions.length > 0 && (
              <div className="hidden xl:flex items-center gap-1.5 px-2.5 rounded-[12px] border border-[var(--wg-border)] focus-within:border-[#7C3AED] bg-[var(--wg-surface)] transition-colors">
                <Globe2 className="w-3.5 h-3.5 text-[#A3E635] shrink-0" aria-hidden="true" />
                <label htmlFor="nav-region-select" className="sr-only">
                  Filter by region
                </label>
                <select
                  id="nav-region-select"
                  value={selectedRegion}
                  onChange={(e) => onSelectRegion?.(e.target.value)}
                  className="min-h-[42px] max-w-[140px] bg-transparent text-xs sm:text-sm font-medium text-[var(--wg-text)] outline-none cursor-pointer"
                >
                  <option value="All" className="bg-[var(--wg-surface)] text-[var(--wg-text)]">
                    All Regions
                  </option>
                  {regions.map((reg) => (
                    <option key={reg} value={reg} className="bg-[var(--wg-surface)] text-[var(--wg-text)]">
                      {reg}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Date Picker (Desktop) */}
            {onSelectDate && (
              <div className="relative hidden lg:flex items-center gap-1 px-2.5 rounded-[12px] border border-[var(--wg-border)] focus-within:border-[#7C3AED] bg-[var(--wg-surface)] transition-colors">
                <input
                  type="date"
                  placeholder="dd/mm/yyyy"
                  aria-label="Filter stories by date"
                  value={selectedDate}
                  onChange={(e) => onSelectDate(e.target.value)}
                  className={`min-h-[40px] bg-transparent text-xs font-medium outline-none cursor-pointer ${
                    selectedDate
                      ? 'text-[var(--wg-text)]'
                      : 'text-transparent [&::-webkit-datetime-edit]:text-transparent'
                  }`}
                />
                {!selectedDate && (
                  <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-medium text-[var(--wg-muted)]">
                    dd/mm/yyyy
                  </span>
                )}
                {selectedDate && (
                  <button
                    type="button"
                    onClick={() => onSelectDate('')}
                    aria-label="Clear date filter"
                    className="p-1 text-[var(--wg-muted)] hover:text-[var(--wg-text)] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            {/* Search (Desktop inline, Mobile opens under header) */}
            {searchOpen ? (
              <form onSubmit={handleSubmit} className="hidden md:flex items-center gap-1.5">
                <label htmlFor="wg-search" className="sr-only">
                  Search games, playbooks, or news
                </label>
                <input
                  id="wg-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search games & news..."
                  autoFocus
                  className="min-h-[44px] w-40 sm:w-48 px-3 rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] text-sm text-[var(--wg-text)] placeholder:text-[var(--wg-muted)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    setSearchOpen(false);
                    setSearchQuery('');
                  }}
                  aria-label="Close search"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] text-[var(--wg-muted)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </form>
            ) : null}
            <button
              type="button"
              onClick={() => setSearchOpen((prev) => !prev)}
              aria-label={searchOpen ? 'Close search' : 'Open search'}
              className={`${searchOpen ? 'md:hidden' : ''} min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full md:rounded-[12px] md:border md:border-[var(--wg-border)] md:bg-[var(--wg-surface)] text-[var(--wg-muted)] hover:text-[var(--wg-text)] transition-colors cursor-pointer`}
            >
              {searchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
            </button>

            {/* Light / Dark Toggle */}
            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={isLight ? 'Switch to dark mode' : 'Switch to light mode'}
                title={isLight ? 'Switch to dark mode' : 'Switch to light mode'}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full md:rounded-[12px] md:border md:border-[var(--wg-border)] md:bg-[var(--wg-surface)] text-[var(--wg-text)] md:hover:border-[#7C3AED] transition-colors cursor-pointer"
              >
                {isLight ? <Moon className="w-4 h-4 text-[#7C3AED]" /> : <Sun className="w-4 h-4 text-[#A3E635]" />}
              </button>
            )}

            {reader && (reader.name || reader.email) ? (
              <button
                type="button"
                onClick={onLogoutReader}
                aria-label="Sign out"
                title={`Signed in as ${reader.email || reader.name} (click to sign out)`}
                className="min-w-[44px] min-h-[44px] px-2.5 rounded-full md:rounded-[12px] md:border md:border-[#7C3AED]/60 md:bg-[#7C3AED]/20 text-xs font-bold text-[var(--wg-text)] md:hover:bg-[#7C3AED]/30 transition-colors cursor-pointer flex items-center justify-center"
              >
                {(reader.name || reader.email || 'U').slice(0, 2).toUpperCase()}
              </button>
            ) : (
              onOpenLogin && (
                <button
                  type="button"
                  onClick={onOpenLogin}
                  aria-label="Sign in"
                  title="Sign in"
                  className="min-w-[44px] min-h-[44px] rounded-full md:rounded-[12px] md:bg-[#7C3AED] md:hover:brightness-110 text-[var(--wg-text)] md:text-white transition-all flex items-center justify-center cursor-pointer"
                >
                  <User className="w-4 h-4" />
                </button>
              )
            )}
          </div>

          {/* Mobile Search Bar directly under header */}
          {searchOpen && (
            <form onSubmit={handleSubmit} className="w-full flex md:hidden items-center gap-2 pb-1">
              <label htmlFor="wg-search-mobile" className="sr-only">
                Search games, playbooks, or news
              </label>
              <input
                id="wg-search-mobile"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onBlur={() => {
                  if (!searchQuery.trim()) setSearchOpen(false);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setSearchOpen(false);
                }}
                placeholder="Search games, playbooks, or news..."
                autoFocus
                className="flex-1 min-w-0 min-h-[42px] px-3 rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] text-sm text-[var(--wg-text)] placeholder:text-[var(--wg-muted)] focus:outline-none focus:border-[#7C3AED]"
              />
              <button
                type="button"
                onClick={() => {
                  setSearchOpen(false);
                  setSearchQuery('');
                }}
                aria-label="Close mobile search"
                className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] text-[var(--wg-muted)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* Mobile / Tablet Compact Dropdowns Row */}
          <div className="w-full flex lg:hidden items-center gap-2 pb-1">
            <select
              aria-label="Filter by category"
              value={selectedCategory}
              onChange={(e) => onSelectCategory?.(e.target.value)}
              className="flex-1 min-w-0 min-h-[40px] px-2.5 rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] text-xs font-medium text-[var(--wg-text)] outline-none truncate"
            >
              <option value="All">All Categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {shortenCategory(cat)}
                </option>
              ))}
            </select>

            {regions.length > 0 && (
              <select
                aria-label="Filter by region"
                value={selectedRegion}
                onChange={(e) => onSelectRegion?.(e.target.value)}
                className="flex-1 min-w-0 min-h-[40px] px-2.5 rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] text-xs font-medium text-[var(--wg-text)] outline-none truncate"
              >
                <option value="All">All Regions</option>
                {regions.map((reg) => (
                  <option key={reg} value={reg}>
                    {reg}
                  </option>
                ))}
              </select>
            )}

            {onSelectDate && (
              <div className="relative flex-1 min-w-0 flex items-center min-h-[40px] px-2.5 rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)]">
                <input
                  type="date"
                  placeholder="dd/mm/yyyy"
                  aria-label="Filter stories by date"
                  value={selectedDate}
                  onChange={(e) => onSelectDate(e.target.value)}
                  className={`w-full min-w-0 min-h-[38px] bg-transparent text-xs font-medium outline-none cursor-pointer ${
                    selectedDate
                      ? 'text-[var(--wg-text)]'
                      : 'text-transparent [&::-webkit-datetime-edit]:text-transparent'
                  }`}
                />
                {!selectedDate && (
                  <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-medium text-[var(--wg-muted)]">
                    dd/mm/yyyy
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Bottom Glass Dock */}
      <nav
        aria-label="Mobile content switcher"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pointer-events-none"
      >
        <div className="pointer-events-auto wg-surface p-1.5 grid grid-cols-3 gap-1">
          {TYPE_TABS.map((tab) => {
            const active = selectedType === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectType(tab.id)}
                className={`min-h-[44px] px-3 rounded-[10px] text-sm font-semibold whitespace-nowrap transition-colors duration-150 cursor-pointer ${
                  active ? 'bg-[#7C3AED] text-white shadow-sm' : 'text-[var(--wg-muted)]'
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
