import { languages, useLabels } from '../../languages';
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronDown, Globe2, Layers, LogOut, Moon, Search, Sun, User, X } from 'lucide-react';

function ThemedDropdown({
  label,
  value,
  options,
  onChange,
  icon: Icon,
  iconClass = '',
  align = 'left',
  className = '',
  triggerClass = '',
}) {
  const [open, setOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );
  const containerRef = useRef(null);
  const menuRef = useRef(null);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
    const onDown = (e) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target) &&
        (!menuRef.current || !menuRef.current.contains(e.target))
      ) {
        setOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const current = options.find((o) => o.value === value) || options[0];

  const listboxPanel = (
    <motion.div
      ref={menuRef}
      role="listbox"
      aria-label={label}
      onClick={(e) => e.stopPropagation()}
      initial={{ opacity: 0, y: -6, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -4, scale: 0.98 }}
      transition={{ duration: 0.15 }}
      className={
        isMobile
          ? 'w-full max-w-[340px] max-h-[65vh] overflow-y-auto overscroll-contain rounded-[14px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-2 shadow-2xl'
          : `w-[min(calc(100vw-2rem),280px)] absolute ${
              align === 'right' ? 'right-0' : 'left-0'
            } top-[calc(100%+6px)] z-50 max-h-[55vh] overflow-y-auto overscroll-contain rounded-[14px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-1.5 shadow-2xl`
      }
    >
      <div className="flex flex-col gap-0.5">
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <button
              key={opt.value}
              type="button"
              role="option"
              lang={opt.lang}
              aria-selected={active}
              onClick={() => {
                onChange?.(opt.value);
                setOpen(false);
              }}
              className={`w-full text-start px-3 py-2.5 sm:py-2 rounded-[10px] text-sm sm:text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-[#7C3AED] text-white font-semibold'
                  : 'text-[var(--wg-text)] hover:bg-[#7C3AED]/15'
              }`}
            >
              {opt.child ? (
                <span className="ms-3 flex items-center gap-2 border-s border-current/25 ps-3">
                  <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-60" />
                  <span className="sr-only">{opt.parentLabel} / </span>{opt.label}
                </span>
              ) : opt.parent ? <strong>{opt.label}</strong> : opt.label}
            </button>
          );
        })}
      </div>
    </motion.div>
  );

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center justify-between gap-1.5 rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] text-xs font-medium text-[var(--wg-text)] cursor-pointer transition-colors ${triggerClass}`}
      >
        <span className="flex items-center gap-1.5 min-w-0">
          {Icon && <Icon className={`w-3.5 h-3.5 shrink-0 ${iconClass}`} aria-hidden="true" />}
          {current?.lang ? (
            <>
              <span lang={current.lang} className="hidden xl:inline">{current.label}</span>
              <span className="uppercase xl:hidden">{current.lang}</span>
            </>
          ) : <span className="truncate">{current?.label}</span>}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[var(--wg-muted)] shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {isMobile
        ? typeof document !== 'undefined' &&
          createPortal(
            <AnimatePresence>
              {open && (
                <div
                  onClick={() => setOpen(false)}
                  className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/55"
                >
                  {listboxPanel}
                </div>
              )}
            </AnimatePresence>,
            document.body
          )
        : <AnimatePresence>{open && listboxPanel}</AnimatePresence>}
    </div>
  );
}

const TYPE_TABS = [
  { id: 'All', label: 'All Games' },
  { id: 'PLAYBOOK', label: 'Playbooks' },
  { id: 'NEWS', label: 'News' },
];

export default function Navbar({
  language, onLanguage, menuCodes,
  selectedType,
  onSelectType,
  categories = [],
  subcategories = {},
  selectedChild = "",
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
  theme = 'dark',
  onToggleTheme,
}) {
  const labels = useLabels();
  const categoryOptions = [
    { value: 'All', label: labels.categories, parent: 'All' },
    ...categories.flatMap(parent => {
      const children = subcategories[parent];
      const label = labels.category(parent, parent);
      return [
        { value: JSON.stringify([parent]), label, parent },
        ...(Array.isArray(children) ? children : []).map(child => ({
          value: JSON.stringify([parent, child]), parent, child,
          label: labels.category(child, child), parentLabel: label,
        })),
      ];
    }),
  ];
  const categoryFilter = {
    options: categoryOptions,
    value: categoryOptions.find(opt => opt.parent === selectedCategory && (opt.child || '') === selectedChild)?.value || 'All',
    onChange: value => {
      const option = categoryOptions.find(opt => opt.value === value);
      if (option) onSelectCategory?.(option.parent, option.child || '');
    },
  };
  const [scrolled, setScrolled] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!reader) setProfileMenuOpen(false);
  }, [reader]);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const onDown = (e) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target)) {
        setProfileMenuOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setProfileMenuOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [profileMenuOpen]);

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
                  <span className="relative z-10">{labels[tab.id]}</span>
                </button>
              );
            })}
          </nav>

          {/* Category Dropdown, Region Dropdown, Search, Theme Toggle & Sign-In */}
          <div className="flex items-center gap-2">
            <ThemedDropdown
              label="Language"
              value={language}
              onChange={onLanguage}
              icon={Globe2}
              iconClass="text-[#7C3AED]"
              align="right"
              triggerClass="h-11 px-2 sm:px-2.5"
              options={Object.entries(languages).filter(([code]) => !menuCodes || menuCodes.includes(code)).map(([code, entry]) => ({
                value: code, label: entry.name, lang: code,
              }))}
            />
            {/* Category Dropdown (Desktop) */}
            <ThemedDropdown
              label="Filter by category"
              {...categoryFilter}
              icon={Layers}
              iconClass="text-[#7C3AED]"
              className="hidden lg:block"
              triggerClass="min-h-[42px] px-2.5 max-w-[185px] sm:text-sm"
            />

            {/* Region Dropdown (Desktop) */}
            {regions.length > 0 && (
              <ThemedDropdown
                label="Filter by region"
                value={selectedRegion}
                onChange={(val) => onSelectRegion?.(val)}
                icon={Globe2}
                iconClass="text-[#A3E635]"
                className="hidden xl:block"
                triggerClass="min-h-[42px] px-2.5 max-w-[160px] sm:text-sm"
                options={[
                  { value: 'All', label: labels.regions },
                  ...regions.map((reg) => ({ value: reg, label: reg })),
                ]}
              />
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
                  placeholder={labels.search}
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
              <div ref={profileMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((v) => !v)}
                  aria-haspopup="menu"
                  aria-expanded={profileMenuOpen}
                  aria-label="Account menu"
                  title={reader.email || reader.name || 'Account'}
                  className="min-w-[44px] min-h-[44px] px-2.5 rounded-full md:rounded-[12px] md:border md:border-[#7C3AED]/60 md:bg-[#7C3AED]/20 text-xs font-bold text-[var(--wg-text)] md:hover:bg-[#7C3AED]/30 transition-colors cursor-pointer flex items-center justify-center"
                >
                  {(reader.name || reader.email || 'U').slice(0, 2).toUpperCase()}
                </button>

                <AnimatePresence>
                  {profileMenuOpen && (
                    <motion.div
                      role="menu"
                      aria-label="Account options"
                      initial={reduceMotion ? false : { opacity: 0, y: -6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={reduceMotion ? undefined : { opacity: 0, y: -4, scale: 0.98 }}
                      transition={{ duration: 0.15 }}
                      className="absolute right-0 top-[calc(100%+8px)] z-50 w-56 rounded-[14px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-1.5 shadow-2xl"
                    >
                      <div className="px-3 py-2 mb-1 border-b border-[var(--wg-border)]">
                        {reader.name && (
                          <p className="text-xs font-semibold text-[var(--wg-text)] truncate">
                            {reader.name}
                          </p>
                        )}
                        {reader.email && (
                          <p className="text-[11px] text-[var(--wg-muted)] truncate">
                            {reader.email}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          onLogoutReader?.();
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-[10px] text-xs font-semibold text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>{labels.logout}</span>
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              onOpenLogin && (
                <button
                  type="button"
                  onClick={onOpenLogin}
                  aria-label={labels.login}
                  title={labels.login}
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
                placeholder={labels.search}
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
            <ThemedDropdown
              label="Filter by category"
              {...categoryFilter}
              align="left"
              className="flex-1 min-w-0"
              triggerClass="w-full min-h-[40px] px-2.5"
            />

            {regions.length > 0 && (
              <ThemedDropdown
                label="Filter by region"
                value={selectedRegion}
                onChange={(val) => onSelectRegion?.(val)}
                align="right"
                className="flex-1 min-w-0"
                triggerClass="w-full min-h-[40px] px-2.5"
                options={[
                  { value: 'All', label: labels.regions },
                  ...regions.map((reg) => ({ value: reg, label: reg })),
                ]}
              />
            )}
          </div>
        </div>
      </header>

      {/* Mobile Bottom Glass Dock */}
      <nav
        aria-label="Mobile content switcher"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pointer-events-none"
      >
        <div className="pointer-events-auto wg-surface max-w-full p-1.5 grid grid-cols-3 gap-1">
          {TYPE_TABS.map((tab) => {
            const active = selectedType === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectType(tab.id)}
                className={`min-h-[44px] px-3 rounded-[10px] text-xs font-semibold break-words transition-colors duration-150 cursor-pointer ${
                  active ? 'bg-[#7C3AED] text-white shadow-sm' : 'text-[var(--wg-muted)]'
                }`}
              >
                {labels[tab.id]}
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
