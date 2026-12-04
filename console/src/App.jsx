import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Play, CheckCheck } from 'lucide-react';
import { SITE_CONFIGS, SCHEDULE_SLOTS } from './data/sampleData';
import Sidebar from './components/Sidebar';
import TopBar from './components/TopBar';
import Gauge from './components/Gauge';
import Odometer from './components/Odometer';
import Keycap from './components/Keycap';
import LedgerRow from './components/LedgerRow';
import ScopeChart from './components/ScopeChart';
import LedLamp from './components/LedLamp';

export default function App() {
  const [site, setSite] = useState('verdict');
  const [mode, setMode] = useState('dark');
  const [activeSection, setActiveSection] = useState('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [hasUnread, setHasUnread] = useState(true);
  const [statusNotice, setStatusNotice] = useState(null);

  const [queues, setQueues] = useState({
    verdict: SITE_CONFIGS.verdict.queue,
    tourist: SITE_CONFIGS.tourist.queue,
  });

  const [frequencies, setFrequencies] = useState({
    verdict: SITE_CONFIGS.verdict.frequency,
    tourist: SITE_CONFIGS.tourist.frequency,
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-site', site);
    document.documentElement.setAttribute('data-mode', mode);
  }, [site, mode]);

  const config = SITE_CONFIGS[site];
  const currentQueue = queues[site];

  const filteredQueue = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return currentQueue.filter((row) => {
      if (activeSection === 'drafts' && row.status !== 'DRAFT') return false;
      if (activeSection === 'posts' && row.status === 'DRAFT') return false;
      if (!q) return true;
      return (
        row.title.toLowerCase().includes(q) ||
        row.section.toLowerCase().includes(q) ||
        row.author.toLowerCase().includes(q) ||
        row.id.toLowerCase().includes(q)
      );
    });
  }, [currentQueue, activeSection, searchQuery]);

  const handleToggleApprove = (id) => {
    setQueues((prev) => ({
      ...prev,
      [site]: prev[site].map((row) => {
        if (row.id !== id) return row;
        const nextApproved = !row.approved;
        return {
          ...row,
          approved: nextApproved,
          status: nextApproved ? (row.status === 'LIVE' ? 'LIVE' : 'READY') : 'DRAFT',
        };
      }),
    }));
  };

  const handleStepSchedule = (id) => {
    setQueues((prev) => ({
      ...prev,
      [site]: prev[site].map((row) =>
        row.id === id
          ? { ...row, scheduleIdx: (row.scheduleIdx + 1) % SCHEDULE_SLOTS.length }
          : row
      ),
    }));
  };

  const handleNewPost = () => {
    const prefix = site === 'verdict' ? 'VD' : 'WT';
    const nextNum = 410 + currentQueue.length;
    const newRow = {
      id: `${prefix}-${nextNum}`,
      title:
        site === 'verdict'
          ? 'New Bench Memorandum: Constitutional Review Pending Clerk Entry'
          : 'New Field Dispatch: Coastal Heritage Corridor Draft',
      section: site === 'verdict' ? 'Constitutional' : 'Coastal',
      author: 'C. Editor',
      scheduleIdx: 1,
      approved: false,
      status: 'DRAFT',
    };
    setQueues((prev) => ({ ...prev, [site]: [newRow, ...prev[site]] }));
    setStatusNotice(`Created ${newRow.id} in ${config.name} ledger.`);
  };

  const handleRunPipeline = () => {
    setStatusNotice(`Pipeline cycle triggered for ${config.name} (${frequencies[site]} posts/day cadence).`);
  };

  const handlePublishAll = () => {
    setQueues((prev) => ({
      ...prev,
      [site]: prev[site].map((row) =>
        row.approved || row.status === 'READY'
          ? { ...row, approved: true, status: 'LIVE' }
          : row
      ),
    }));
    setStatusNotice(`All approved ${config.name} items stamped LIVE.`);
  };

  const showOverview = activeSection === 'dashboard' || activeSection === 'analytics';
  const showLedger = activeSection === 'dashboard' || activeSection === 'posts' || activeSection === 'drafts';
  const showMedia = activeSection === 'dashboard' || activeSection === 'media';
  const showSystem = activeSection === 'dashboard' || activeSection === 'settings';

  return (
    <div className="min-h-screen chassis-texture material-fade p-3 sm:p-5 pb-24 md:pb-6">
      <div className="max-w-[1440px] mx-auto flex gap-4 lg:gap-5 items-stretch">
        {/* 1. Left Rail */}
        <Sidebar
          activeSection={activeSection}
          onSelectSection={setActiveSection}
          site={site}
        />

        {/* Main Console Chassis */}
        <div className="flex-1 min-w-0 space-y-5">
          {/* 2. Top Bar */}
          <TopBar
            site={site}
            onChangeSite={(next) => {
              setSite(next);
              setStatusNotice(null);
            }}
            mode={mode}
            onToggleMode={() => setMode((m) => (m === 'dark' ? 'light' : 'dark'))}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            hasUnread={hasUnread}
            onBellClick={() => {
              setHasUnread(false);
              setStatusNotice('All console alerts acknowledged.');
            }}
          />

          {/* Console Status Strip & 9. Quick Actions Keycaps */}
          <section
            aria-label="Quick Actions"
            className="console-panel rounded-2xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-4"
          >
            <div className="flex items-center gap-3">
              <span
                className="px-2.5 py-1 rounded text-[11px] font-slab font-bold uppercase tracking-widest"
                style={{
                  background: 'var(--signal)',
                  color: '#fff9ef',
                  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.3), 0 2px 5px rgba(0,0,0,0.45)',
                }}
              >
                {config.badge}
              </span>
              <div>
                <h1 className="font-slab text-lg sm:text-xl font-bold text-[var(--text-main)] leading-tight">
                  {config.name} Control Desk
                </h1>
                <p className="text-xs text-[var(--text-sub)]">
                  {statusNotice || config.subtitle}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Keycap icon={Plus} onClick={handleNewPost}>
                New post
              </Keycap>
              <Keycap icon={Play} onClick={handleRunPipeline}>
                Run pipeline
              </Keycap>
              <Keycap icon={CheckCheck} variant="accent" onClick={handlePublishAll}>
                Publish all
              </Keycap>
            </div>
          </section>

          {/* 3. Overview Analog Gauges + 4. Digital Odometer Counters */}
          {showOverview && (
            <section aria-label="Telemetry Overview" className="grid grid-cols-1 xl:grid-cols-12 gap-5">
              <div className="xl:col-span-7 flex md:grid md:grid-cols-3 gap-4 overflow-x-auto pb-2 md:pb-0 snap-x snap-mandatory">
                <Gauge {...config.gauges.visitors} />
                <Gauge {...config.gauges.published} />
                <Gauge {...config.gauges.scheduled} />
              </div>

              <div className="xl:col-span-5 grid grid-cols-1 sm:grid-cols-3 xl:grid-cols-1 gap-3.5">
                {config.odometers.map((odo) => (
                  <Odometer key={`${site}-${odo.id}`} {...odo} />
                ))}
              </div>
            </section>
          )}

          {/* 5. Leather-Bound Publishing Queue Ledger */}
          {showLedger && (
            <section
              aria-label="Publishing Queue Ledger"
              className="console-panel stitched-panel rounded-2xl p-4 sm:p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <div>
                  <h2 className="engraved-label text-sm font-bold uppercase">
                    Publishing Queue Ledger
                  </h2>
                  <p className="text-xs text-[var(--text-sub)] mt-0.5">
                    Flip Approve switches and turn schedule dials for {config.name}
                  </p>
                </div>
                <span className="font-nixie text-xs px-2.5 py-1 rounded recessed-well text-amber-300">
                  {filteredQueue.length} ENTRIES
                </span>
              </div>

              {/* Desktop / Tablet Ruled Ledger Paper Table */}
              <div
                className="hidden md:block rounded-xl overflow-hidden border border-black/40 shadow-inner"
                style={{ background: 'var(--ledger-paper)' }}
              >
                <div className="overflow-x-auto max-h-[380px]">
                  <table className="w-full text-left border-collapse">
                    <thead className="sticky top-0 z-10 bg-[#e2d7be] border-b-2 border-stone-400/60 shadow-sm">
                      <tr className="font-slab text-xs uppercase tracking-wider text-stone-800">
                        <th className="py-2.5 px-4">Ref</th>
                        <th className="py-2.5 px-4">Headline &amp; Desk</th>
                        <th className="py-2.5 px-4">Slot Dial</th>
                        <th className="py-2.5 px-4">Approve</th>
                        <th className="py-2.5 px-4">Stamp</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredQueue.map((row, idx) => (
                        <LedgerRow
                          key={row.id}
                          row={row}
                          index={idx}
                          onToggleApprove={handleToggleApprove}
                          onStepSchedule={handleStepSchedule}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Mobile Stacked Index Cards */}
              <div className="md:hidden space-y-3">
                {filteredQueue.map((row, idx) => (
                  <LedgerRow
                    key={row.id}
                    row={row}
                    index={idx}
                    onToggleApprove={handleToggleApprove}
                    onStepSchedule={handleStepSchedule}
                  />
                ))}
              </div>
            </section>
          )}

          {/* 6. Traffic Oscilloscope + 10. System Status & Frequency Faders */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {(activeSection === 'dashboard' || activeSection === 'analytics') && (
              <div className={showSystem ? 'lg:col-span-7' : 'lg:col-span-12'}>
                <ScopeChart series={config.scopeSeries} site={site} />
              </div>
            )}

            {showSystem && (
              <section
                aria-label="System Status and Posting Frequency"
                className={`${
                  activeSection === 'settings' ? 'lg:col-span-12' : 'lg:col-span-5'
                } console-panel rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-5`}
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="engraved-label text-xs font-bold uppercase">
                      System Status Bank
                    </span>
                    <span className="corner-screw" aria-hidden="true" />
                  </div>
                  <div className="grid grid-cols-2 gap-3.5 recessed-well rounded-xl p-3.5">
                    {config.lamps.map((lamp, idx) => (
                      <LedLamp
                        key={`${site}-${lamp.label}`}
                        label={lamp.label}
                        state={lamp.state}
                        delayIndex={idx}
                      />
                    ))}
                  </div>
                </div>

                {/* Tactile Slider Faders for Each Site's Posting Frequency */}
                <div className="space-y-4 pt-2 border-t border-white/10">
                  <span className="engraved-label text-xs font-bold uppercase block">
                    Posting Frequency Faders
                  </span>

                  {(['verdict', 'tourist']).map((sKey) => (
                    <div key={sKey} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <label
                          htmlFor={`fader-${sKey}`}
                          className="font-slab font-semibold text-[var(--text-main)]"
                        >
                          {SITE_CONFIGS[sKey].name}
                        </label>
                        <span className="font-nixie text-amber-300 font-bold">
                          {frequencies[sKey]} / DAY
                        </span>
                      </div>
                      <div className="recessed-well rounded-lg px-3 py-2 flex items-center">
                        <input
                          id={`fader-${sKey}`}
                          type="range"
                          min={2}
                          max={30}
                          value={frequencies[sKey]}
                          onChange={(e) =>
                            setFrequencies((prev) => ({
                              ...prev,
                              [sKey]: Number(e.target.value),
                            }))
                          }
                          aria-label={`${SITE_CONFIGS[sKey].name} posting frequency per day`}
                          className="w-full accent-[var(--accent)] cursor-pointer h-2"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* 8. Media Shelf (Corkboard / Felt Photo Prints with Metal Clips) */}
          {showMedia && (
            <section
              aria-label="Media Shelf"
              className="console-panel rounded-2xl p-4 sm:p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="engraved-label text-xs font-bold uppercase">
                  Media Contact Sheet
                </span>
                <span className="text-xs text-[var(--text-sub)]">
                  Felt-pinned editorial plates
                </span>
              </div>

              <div className="felt-surface rounded-xl p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 border border-black/60 shadow-inner">
                {config.media.map((item, idx) => (
                  <div
                    key={item.id}
                    className={`relative bg-[#f4eee0] p-2.5 pb-4 rounded shadow-[0_8px_16px_rgba(0,0,0,0.65)] transition-transform hover:-translate-y-1 ${
                      idx % 2 === 0 ? '-rotate-1' : 'rotate-1'
                    }`}
                  >
                    {/* Metal Binder Clip */}
                    <span
                      aria-hidden="true"
                      className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-7 h-3.5 rounded-t bg-gradient-to-b from-slate-200 to-slate-500 border border-slate-700 shadow"
                    />
                    <div
                      className={`aspect-[4/3] rounded-sm bg-gradient-to-br ${item.palette} flex flex-col items-center justify-center p-3 border border-black/20`}
                    >
                      <span
                        className="font-nixie text-[10px] tracking-widest px-2 py-0.5 rounded bg-black/40"
                        style={{ color: item.accent }}
                      >
                        {item.tag}
                      </span>
                    </div>
                    <div className="mt-2 font-slab text-sm font-semibold text-stone-800 truncate">
                      {item.title}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 7. Activity Feed (Paper-Tape Ticker Strip in Recessed Slot) */}
          <section aria-label="Activity Feed Ticker" className="console-panel rounded-2xl p-3.5">
            <div className="recessed-well rounded-xl px-3 py-2.5 overflow-hidden flex items-center gap-3">
              <span className="font-slab text-[11px] font-bold uppercase tracking-widest px-2 py-0.5 rounded bg-[var(--accent)] text-[#14110d] shrink-0">
                WIRE TAPE
              </span>
              <div className="flex-1 overflow-hidden">
                <div className="animate-ticker gap-8 font-mono text-xs text-amber-200/90 whitespace-nowrap">
                  {[...config.ticker, ...config.ticker].map((line, i) => (
                    <span key={i} className="inline-flex items-center gap-3">
                      <span>{line}</span>
                      <span className="text-[var(--accent)]" aria-hidden="true">◆</span>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
