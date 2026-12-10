import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  ChevronDown,
  FileText,
  FolderTree,
  Image as ImageIcon,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Sparkles,
  Sun,
  Users,
  Workflow,
  X,
} from 'lucide-react';

export const ADMIN_NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'articles', label: 'Articles', icon: FileText },
  { id: 'generate', label: 'Generate', icon: Sparkles },
  { id: 'categories', label: 'Categories & Tags', icon: FolderTree },
  { id: 'media', label: 'Media', icon: ImageIcon },
  { id: 'pipeline', label: 'Pipeline', icon: Workflow },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'source_requests', label: 'Source requests', icon: Inbox },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'users', label: 'Users', icon: Users },
];

export default function AdminShell({
  activeTab,
  onSelectTab,
  adminTheme = 'dark',
  onToggleTheme,
  onExitToPublic,
  onLogout,
  publishedToday = 0,
  dailyTarget = 200,
  alerts = [],
  activities = [],
  articles = [],
  categories = [],
  onSelectArticle,
  children,
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [bellOpen, setBellOpen] = useState(false);
  const [bellTab, setBellTab] = useState('alerts');
  const [profileOpen, setProfileOpen] = useState(false);

  const bellRef = useRef(null);
  const profileRef = useRef(null);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setCmdOpen(false);
        setBellOpen(false);
        setProfileOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const onDown = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) setBellOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, []);

  const statusInfo = useMemo(() => {
    const now = new Date();
    const istMinutes = (now.getUTCHours() * 60 + now.getUTCMinutes() + 330) % 1440;
    const expected = Math.round((dailyTarget * istMinutes) / 1440);
    if (publishedToday >= expected - 8) return { label: 'On track', dot: 'bg-[#A3E635]' };
    if (publishedToday >= expected - 25) return { label: 'Catch-up', dot: 'bg-amber-400' };
    return { label: 'Behind', dot: 'bg-red-500' };
  }, [publishedToday, dailyTarget]);

  const cmdResults = useMemo(() => {
    const q = cmdQuery.trim().toLowerCase();
    return {
      pages: ADMIN_NAV_ITEMS.filter((n) => !q || n.label.toLowerCase().includes(q)),
      articles: articles.filter((a) => !q || `${a.title} ${a.slug} ${a.article_code || ''}`.toLowerCase().includes(q)).slice(0, 6),
      categories: categories.filter((c) => !q || c.toLowerCase().includes(q)).slice(0, 4),
    };
  }, [cmdQuery, articles, categories]);

  const unreadAlerts = alerts.filter((a) => !a.ack).length;
  const isLight = adminTheme === 'light';

  return (
    <div
      data-theme={adminTheme}
      className="min-h-screen flex bg-[var(--wg-void)] text-[var(--wg-text)] transition-colors"
    >
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-[var(--wg-border)] bg-[var(--wg-surface)] transition-all duration-200 lg:static ${
          collapsed ? 'lg:w-[72px]' : 'lg:w-64'
        } ${mobileOpen ? 'translate-x-0 w-64' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div className="flex h-16 items-center justify-between border-b border-[var(--wg-border)] px-4">
          <button
            type="button"
            onClick={() => onSelectTab('dashboard')}
            className="flex items-center gap-2 cursor-pointer"
            aria-label="World Game Admin Dashboard"
          >
            {collapsed ? (
              <img src="/brand/icon.svg" alt="World Game" className="h-9 w-9 shrink-0" />
            ) : (
              <img
                src={isLight ? '/brand/logo-light.svg' : '/brand/logo-dark-transparent.svg'}
                alt="World Game"
                className="h-7 w-auto"
              />
            )}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
            className="lg:hidden p-2 rounded-lg hover:bg-[var(--wg-input-bg)] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav aria-label="Admin navigation" className="flex-1 overflow-y-auto p-3 space-y-1">
          {ADMIN_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  setMobileOpen(false);
                }}
                title={collapsed ? item.label : undefined}
                className={`w-full min-h-[42px] flex items-center gap-3 rounded-[12px] px-3 py-2 text-sm font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#7C3AED] text-white'
                    : 'text-[var(--wg-text)] hover:bg-[var(--wg-input-bg)]'
                } ${collapsed ? 'lg:justify-center lg:px-0' : ''}`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className={collapsed ? 'lg:hidden' : ''}>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[var(--wg-border)] p-3">
          <button
            type="button"
            onClick={onExitToPublic}
            title={collapsed ? 'Return to World Game' : undefined}
            className={`w-full min-h-[42px] flex items-center gap-2.5 rounded-[12px] px-3 py-2 text-xs font-semibold text-[#7C3AED] hover:bg-[var(--wg-input-bg)] transition-colors cursor-pointer ${
              collapsed ? 'lg:justify-center lg:px-0' : ''
            }`}
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span className={collapsed ? 'lg:hidden' : ''}>Return to World Game</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 border-b border-[var(--wg-border)] bg-[var(--wg-surface)]/95 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="lg:hidden h-10 w-10 grid place-items-center rounded-[12px] hover:bg-[var(--wg-input-bg)] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden lg:grid h-10 w-10 place-items-center rounded-[12px] hover:bg-[var(--wg-input-bg)] cursor-pointer"
            >
              {collapsed ? <PanelLeftOpen className="w-5 h-5" /> : <PanelLeftClose className="w-5 h-5" />}
            </button>

            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="flex items-center gap-2.5 h-10 rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] px-3.5 text-xs sm:text-sm text-[var(--wg-muted)] hover:border-[#7C3AED] transition-colors cursor-pointer w-44 sm:w-72"
            >
              <Search className="w-4 h-4 shrink-0" />
              <span className="truncate">Search everything…</span>
              <kbd className="ml-auto hidden sm:inline rounded bg-[var(--wg-surface)] px-1.5 py-0.5 text-[11px] font-mono border border-[var(--wg-border)]">
                Ctrl+K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden md:flex items-center gap-2 rounded-full border border-[var(--wg-border)] bg-[var(--wg-input-bg)] px-3.5 py-1.5 text-xs font-semibold">
              <span className={`h-2 w-2 rounded-full ${statusInfo.dot}`} />
              <span>
                Today {publishedToday} / {dailyTarget} · {statusInfo.label}
              </span>
            </div>

            <div ref={bellRef} className="relative">
              <button
                type="button"
                onClick={() => setBellOpen((v) => !v)}
                aria-label="Notifications"
                className="relative grid h-10 w-10 place-items-center rounded-full hover:bg-[var(--wg-input-bg)] cursor-pointer"
              >
                <Bell className="w-5 h-5" />
                {unreadAlerts > 0 && (
                  <span className="absolute right-1 top-1 h-4 min-w-4 rounded-full bg-[#A3E635] px-1 text-[10px] font-bold text-[#0B0E17] grid place-items-center">
                    {unreadAlerts}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] shadow-2xl z-50 overflow-hidden">
                  <div className="flex border-b border-[var(--wg-border)]">
                    <button
                      type="button"
                      onClick={() => setBellTab('alerts')}
                      className={`flex-1 py-2.5 text-xs font-bold cursor-pointer ${
                        bellTab === 'alerts' ? 'text-[#7C3AED] border-b-2 border-[#7C3AED]' : 'text-[var(--wg-muted)]'
                      }`}
                    >
                      Alerts ({alerts.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setBellTab('activity')}
                      className={`flex-1 py-2.5 text-xs font-bold cursor-pointer ${
                        bellTab === 'activity' ? 'text-[#7C3AED] border-b-2 border-[#7C3AED]' : 'text-[var(--wg-muted)]'
                      }`}
                    >
                      Activity ({activities.length})
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-[var(--wg-border)]">
                    {bellTab === 'alerts'
                      ? alerts.map((al) => (
                          <div key={al.id} className="p-3 text-xs space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold">{al.title}</span>
                              <span className="text-[11px] text-[var(--wg-muted)]">{al.time}</span>
                            </div>
                            <p className="text-[var(--wg-muted)]">{al.detail}</p>
                          </div>
                        ))
                      : activities.map((act, idx) => (
                          <div key={idx} className="p-3 text-xs flex items-center justify-between gap-2">
                            <span className="truncate font-medium">{act.label}</span>
                            <span className="text-[11px] text-[var(--wg-muted)] shrink-0">{act.time}</span>
                          </div>
                        ))}
                  </div>
                </div>
              )}
            </div>

            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((v) => !v)}
                className="flex h-10 items-center gap-1.5 rounded-full border border-[var(--wg-border)] bg-[var(--wg-input-bg)] pl-2.5 pr-3 text-xs font-bold cursor-pointer"
              >
                <span className="grid h-6 w-6 place-items-center rounded-full bg-[#7C3AED] text-white text-[11px]">
                  WG
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[var(--wg-muted)]" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-52 rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-1.5 shadow-2xl z-50 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      onToggleTheme();
                      setProfileOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 rounded-[10px] px-3 py-2.5 hover:bg-[var(--wg-input-bg)] cursor-pointer font-semibold"
                  >
                    {isLight ? <Moon className="w-4 h-4 text-[#7C3AED]" /> : <Sun className="w-4 h-4 text-[#A3E635]" />}
                    <span>{isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onExitToPublic}
                    className="w-full flex items-center gap-2.5 rounded-[10px] px-3 py-2.5 hover:bg-[var(--wg-input-bg)] cursor-pointer font-semibold"
                  >
                    <ArrowLeft className="w-4 h-4 text-[#7C3AED]" />
                    <span>Public Site</span>
                  </button>
                  <button
                    type="button"
                    onClick={onLogout}
                    className="w-full flex items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-red-400 hover:bg-red-500/10 cursor-pointer font-semibold"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Log out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>

      {cmdOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-start justify-center pt-20 px-4"
          onClick={() => setCmdOpen(false)}
        >
          <div
            className="w-full max-w-xl rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-[var(--wg-border)] px-4 py-3">
              <Search className="w-4 h-4 text-[#7C3AED]" />
              <input
                autoFocus
                type="text"
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Search articles by title/code, categories, or admin pages…"
                className="flex-1 bg-transparent text-sm outline-none"
              />
              <button
                type="button"
                onClick={() => setCmdOpen(false)}
                className="text-xs text-[var(--wg-muted)] cursor-pointer"
              >
                ESC
              </button>
            </div>
            <div className="max-h-96 overflow-y-auto p-3 space-y-4 text-xs">
              <div>
                <p className="px-2 mb-1 font-bold uppercase tracking-wider text-[var(--wg-muted)]">Pages</p>
                <div className="grid grid-cols-2 gap-1">
                  {cmdResults.pages.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        onSelectTab(p.id);
                        setCmdOpen(false);
                      }}
                      className="rounded-lg px-2.5 py-2 text-left hover:bg-[var(--wg-input-bg)] cursor-pointer font-semibold"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              {cmdResults.articles.length > 0 && (
                <div>
                  <p className="px-2 mb-1 font-bold uppercase tracking-wider text-[var(--wg-muted)]">Articles</p>
                  <div className="space-y-1">
                    {cmdResults.articles.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => {
                          onSelectArticle?.(a);
                          setCmdOpen(false);
                        }}
                        className="w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left hover:bg-[var(--wg-input-bg)] cursor-pointer"
                      >
                        <span className="truncate font-semibold">{a.title}</span>
                        <span className="text-[11px] text-[var(--wg-muted)] shrink-0">{a.status}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
