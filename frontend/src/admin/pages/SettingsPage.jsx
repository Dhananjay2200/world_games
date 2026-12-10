import React, { useState } from 'react';
import { Save } from 'lucide-react';
import { adminMockService } from '../api/adminMockService';

const TABS = ['General', 'Publishing', 'Hero', 'Integrations', 'Notifications', 'Ads'];

export default function SettingsPage() {
  const [tab, setTab] = useState('General');
  const [s, setS] = useState(() => adminMockService.getSettings());
  const [saved, setSaved] = useState(false);

  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-bold">Settings</h1>
        <p className="text-xs text-[var(--wg-muted)]">Site config, publishing target, hero half-life, masked keys, alerts, and ads</p>
      </div>
      <div className="flex flex-wrap gap-2 border-b border-[var(--wg-border)] pb-3">
        {TABS.map((t) => (
          <button key={t} type="button" onClick={() => setTab(t)} className={`h-9 rounded-[12px] px-4 text-xs font-semibold cursor-pointer ${tab === t ? 'bg-[#7C3AED] text-white' : 'bg-[var(--wg-surface)] border border-[var(--wg-border)]'}`}>
            {t}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          adminMockService.saveSettings(s);
          setSaved(true);
          setTimeout(() => setSaved(false), 2000);
        }}
        className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-6 space-y-4 text-xs"
      >
        {tab === 'General' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1"><span className="font-semibold">Site Name</span><input value={s.general.siteName} onChange={(e) => setS({ ...s, general: { ...s.general, siteName: e.target.value } })} className="h-10 w-full rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] px-3" /></label>
            <label className="space-y-1"><span className="font-semibold">Tagline</span><input value={s.general.tagline} onChange={(e) => setS({ ...s, general: { ...s.general, tagline: e.target.value } })} className="h-10 w-full rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] px-3" /></label>
          </div>
        )}
        {tab === 'Publishing' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1"><span className="font-semibold">Daily Target</span><input type="number" min={200} value={s.publishing.dailyTarget} onChange={(e) => setS({ ...s, publishing: { ...s.publishing, dailyTarget: Number(e.target.value) } })} className="h-10 w-full rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] px-3" /></label>
            <label className="space-y-1"><span className="font-semibold">Buffer Target</span><input type="number" value={s.publishing.bufferTarget} onChange={(e) => setS({ ...s, publishing: { ...s.publishing, bufferTarget: Number(e.target.value) } })} className="h-10 w-full rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] px-3" /></label>
          </div>
        )}
        {tab === 'Hero' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1"><span className="font-semibold">Half-Life (Hours)</span><input type="number" value={s.hero.halfLifeHours} onChange={(e) => setS({ ...s, hero: { ...s.hero, halfLifeHours: Number(e.target.value) } })} className="h-10 w-full rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] px-3" /></label>
            <label className="space-y-1"><span className="font-semibold">Max Hero Hours</span><input type="number" value={s.hero.maxHeroHours} onChange={(e) => setS({ ...s, hero: { ...s.hero, maxHeroHours: Number(e.target.value) } })} className="h-10 w-full rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] px-3" /></label>
          </div>
        )}
        {tab === 'Integrations' && (
          <div className="space-y-2">
            {Object.entries(s.integrations).map(([k, v]) => (
              <div key={k} className="flex justify-between rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] px-3.5 py-2.5">
                <span className="font-semibold">{k}</span><span className="font-mono text-[var(--wg-muted)]">{v}</span>
              </div>
            ))}
          </div>
        )}
        {tab === 'Notifications' && (
          <label className="block space-y-1"><span className="font-semibold">Alert Email</span><input type="email" value={s.notifications.alertEmail} onChange={(e) => setS({ ...s, notifications: { ...s.notifications, alertEmail: e.target.value } })} className="h-10 w-full rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] px-3" /></label>
        )}
        {tab === 'Ads' && (
          <div className="space-y-2">
            {['headerLeaderboard', 'inArticleSlot', 'sidebarSticky', 'endOfArticle'].map((slot) => (
              <label key={slot} className="flex items-center justify-between rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] px-3 py-2">
                <span>{slot}</span>
                <input type="checkbox" checked={s.ads[slot]} onChange={(e) => setS({ ...s, ads: { ...s.ads, [slot]: e.target.checked } })} />
              </label>
            ))}
          </div>
        )}
        <div className="flex items-center gap-3 pt-2">
          <button type="submit" className="h-10 rounded-[12px] bg-[#7C3AED] px-5 font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer">
            <Save className="w-4 h-4" /> Save
          </button>
          {saved && <span className="font-semibold text-[#A3E635]">Saved!</span>}
        </div>
      </form>
    </div>
  );
}
