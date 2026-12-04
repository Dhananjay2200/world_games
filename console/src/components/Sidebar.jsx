import React from 'react';
import {
  LayoutDashboard,
  FileText,
  FileEdit,
  Image as ImageIcon,
  Activity,
  Settings,
} from 'lucide-react';
import { NAV_ITEMS } from '../data/sampleData';

const ICONS = {
  dashboard: LayoutDashboard,
  posts: FileText,
  drafts: FileEdit,
  media: ImageIcon,
  analytics: Activity,
  settings: Settings,
};

export default function Sidebar({ activeSection = 'dashboard', onSelectSection, site = 'verdict' }) {
  return (
    <>
      {/* Desktop (1280px+: full rail) & Tablet (768px-1279px: icons-only rail) */}
      <aside
        aria-label="Console Navigation"
        className="hidden md:flex flex-col justify-between w-20 xl:w-60 shrink-0 rounded-2xl p-3 material-fade relative overflow-hidden"
        style={{
          backgroundImage: 'var(--rail-grain), var(--rail-bg)',
          borderTop: '1px solid var(--bevel-light)',
          borderLeft: '1px solid var(--bevel-light)',
          borderRight: '1px solid var(--bevel-dark)',
          borderBottom: '1px solid var(--bevel-dark)',
          boxShadow: 'var(--panel-shadow)',
        }}
      >
        <div className="space-y-4">
          {/* Site Plate Header */}
          <div className="hidden xl:flex items-center justify-between px-2 pb-3 border-b border-white/10">
            <div>
              <div className="engraved-label text-xs font-bold uppercase">
                {site === 'tourist' ? 'Flight Deck' : 'Bench Console'}
              </div>
              <div className="text-xs text-[var(--text-sub)] mt-0.5">
                {site === 'tourist' ? 'worldtourism.in' : 'verdicts.in'}
              </div>
            </div>
            {/* Red Wax Seal (Verdict) or Orange Beacon (Tourist) */}
            <span
              aria-hidden="true"
              className="w-5 h-5 rounded-full shadow-md"
              style={{
                background:
                  site === 'verdict'
                    ? 'radial-gradient(circle at 35% 30%, #ef6666 0%, #b52424 65%, #691010 100%)'
                    : 'radial-gradient(circle at 35% 30%, #ffba6b 0%, #ea7815 65%, #8a3f04 100%)',
                boxShadow: '0 2px 6px rgba(0,0,0,0.65), inset 0 1px 2px rgba(255,255,255,0.45)',
              }}
            />
          </div>

          {/* Embossed Metal Nav Buttons */}
          <nav className="space-y-2">
            {NAV_ITEMS.map((item) => {
              const Icon = ICONS[item.id] || LayoutDashboard;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectSection?.(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  aria-label={item.label}
                  className={`w-full min-h-[44px] px-3 py-2.5 rounded-xl flex items-center justify-center xl:justify-between gap-3 cursor-pointer transition-all select-none ${
                    isActive ? 'translate-y-[1px]' : 'hover:brightness-110'
                  }`}
                  style={
                    isActive
                      ? {
                          background: 'rgba(8, 11, 16, 0.72)',
                          boxShadow:
                            'inset 0 3px 7px rgba(0,0,0,0.85), 0 1px 0 rgba(255,255,255,0.12)',
                          border: '1px solid rgba(0,0,0,0.75)',
                        }
                      : {
                          background:
                            'linear-gradient(180deg, rgba(255,255,255,0.1) 0%, rgba(0,0,0,0.18) 100%)',
                          borderTop: '1px solid rgba(255,255,255,0.18)',
                          borderLeft: '1px solid rgba(255,255,255,0.12)',
                          borderRight: '1px solid rgba(0,0,0,0.45)',
                          borderBottom: '2px solid rgba(0,0,0,0.6)',
                          boxShadow: '0 3px 6px rgba(0,0,0,0.35)',
                        }
                  }
                >
                  <span className="flex items-center gap-3">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-[var(--accent)]' : 'text-[var(--text-main)]'
                      }`}
                      aria-hidden="true"
                    />
                    <span
                      className={`hidden xl:inline font-slab text-sm font-semibold ${
                        isActive ? 'text-[var(--accent)]' : 'text-[var(--text-main)]'
                      }`}
                    >
                      {item.label}
                    </span>
                  </span>

                  {/* Glowing LED beside Active Item */}
                  <span
                    aria-hidden="true"
                    className={`hidden xl:block w-2.5 h-2.5 rounded-full transition-all ${
                      isActive ? 'bg-emerald-400' : 'bg-black/40'
                    }`}
                    style={
                      isActive
                        ? { boxShadow: '0 0 8px rgba(52, 211, 153, 0.9)' }
                        : { boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.8)' }
                    }
                  />
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Trim Strip */}
        <div className="hidden xl:block pt-4">
          <div className="h-3 rounded-full shadow-inner" style={{ background: 'var(--trim-strap)' }} />
          <div className="mt-2 flex items-center justify-between text-[11px] text-[var(--text-sub)] px-1">
            <span>UNIT MK-IV</span>
            <span>REV 2.6</span>
          </div>
        </div>
      </aside>

      {/* Mobile (<768px): Bottom Dock of Embossed Buttons */}
      <nav
        aria-label="Mobile Console Dock"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 px-2 py-2 flex items-center justify-around gap-1 border-t border-white/15"
        style={{
          backgroundImage: 'var(--rail-grain), var(--rail-bg)',
          boxShadow: '0 -8px 20px rgba(0,0,0,0.65)',
        }}
      >
        {NAV_ITEMS.map((item) => {
          const Icon = ICONS[item.id] || LayoutDashboard;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection?.(item.id)}
              aria-label={item.label}
              aria-current={isActive ? 'page' : undefined}
              className="min-w-[44px] min-h-[44px] px-2 rounded-xl flex flex-col items-center justify-center gap-0.5 cursor-pointer"
              style={
                isActive
                  ? {
                      background: 'rgba(8, 11, 16, 0.78)',
                      boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.85)',
                    }
                  : undefined
              }
            >
              <Icon
                className={`w-4 h-4 ${isActive ? 'text-[var(--accent)]' : 'text-[var(--text-main)]'}`}
                aria-hidden="true"
              />
              <span className="text-[10px] font-medium text-[var(--text-sub)] leading-none">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
