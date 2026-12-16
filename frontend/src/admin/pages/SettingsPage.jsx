import { languages } from '../../languages';
import React, { useCallback, useEffect, useState } from 'react';
import { Bell, Globe, KeyRound, Layout, Megaphone, Save, Send, Shield, Sliders } from 'lucide-react';
import { apiUrl } from '../../config';

const TABS = [
  { id: 'general', label: 'General', icon: Sliders },
  { id: 'publishing', label: 'Publishing', icon: Shield },
  { id: 'hero', label: 'Hero', icon: Layout },
  { id: 'languages', label: 'Languages', icon: Globe },
  { id: 'integrations', label: 'Integrations', icon: KeyRound },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'ads', label: 'Ads', icon: Megaphone },
];

export default function SettingsPage({ token = '', onAuthExpired }) {
  const [tab, setTab] = useState('general');
  const [settings, setSettings] = useState(null);
  const [integrationsStatus, setIntegrationsStatus] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [testEmail, setTestEmail] = useState('');
  const [toast, setToast] = useState('');
  const [uploading, setUploading] = useState(0);
  const [saving, setSaving] = useState(false);

  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 10000);
    try {
      const res = await fetch(apiUrl('/api/v1/admin-ops/settings'), { headers, signal: ctrl.signal });
      if (res.ok) {
        const data = await res.json();
        setSettings(data.settings);
        setIntegrationsStatus(data.integrations_status || []);
      } else {
        if (res.status === 401 && onAuthExpired) {
          onAuthExpired();
          return;
        }
        const errData = await res.json().catch(() => ({}));
        setLoadError(errData.detail || `Failed to load settings (HTTP ${res.status}). Make sure backend is updated & restarted.`);
      }
    } catch (err) {
      setLoadError(err?.name === 'AbortError' ? 'Settings request timed out. Please retry.' : (err?.message || 'Network error loading settings.'));
    } finally {
      clearTimeout(timer);
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const update = (section, key, value) => {
    setSlotNotice(null);
    setToast('');
    setSettings((prev) => ({
      ...prev,
      [section]: { ...prev[section], [key]: value },
    }));
  };

  const changeAdImage = (key, value) => {
    setSlotNotice(null);
    setToast('');
    setSettings(prev => ({
      ...prev,
      ads: { ...prev.ads, [key + 'ImageUrl']: value, [key + 'Slot']: Boolean(value.trim()) },
    }));
  };

  const [slotNotice, setSlotNotice] = useState(null);

  const publishAd = async (key) => {
    const ads = {
      [key + 'Slot']: true,
      [key + 'ImageUrl']: settings.ads[key + 'ImageUrl'].trim(),
      [key + 'TargetUrl']: (settings.ads[key + 'TargetUrl'] || '').trim(),
    };
    setSaving(true);
    setToast('');
    setSlotNotice({ key, text: 'Publishing...' });
    try {
      const response = await fetch(apiUrl('/api/v1/admin-ops/settings'), {
        method: 'PUT', headers, body: JSON.stringify({ settings: { ads } }),
      });
      if (response.status === 401) return onAuthExpired?.();
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(typeof data.detail === 'string' ? data.detail : 'Could not save this slot.');
      }
      setSettings(prev => ({ ...prev, ads: { ...prev.ads, ...ads } }));
      const check = await fetch(apiUrl('/api/v1/admin-ops/public/site-config'), { cache: 'no-store' });
      const live = check.ok ? (await check.json()).ads : null;
      if (!Object.entries(ads).every(([name, value]) => live?.[name] === value)) {
        throw new Error('Saved, but the public settings do not match yet. Reload and check this slot.');
      }
      setSlotNotice({ key, text: 'Published. The public site reports this slot enabled.' });
    } catch (error) {
      setSlotNotice({ key, text: error.message || 'Could not verify publication.' });
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    if (!settings) return;
    setSlotNotice(null);
    setToast('');
    const missing = ['header', 'inArticle', 'sidebar', 'footer'].find(key =>
      settings.ads[key + 'Slot'] && !settings.ads[key + 'ImageUrl']?.trim());
    if (missing) {
      setTab('ads');
      setToast('Add a photo or disable the empty ad slot before saving.');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(apiUrl('/api/v1/admin-ops/settings'), {
        method: 'PUT',
        headers,
        body: JSON.stringify({ settings }),
      });
      if (res.ok) {
        const data = await res.json();
        setSettings(data.settings);
        setIntegrationsStatus(data.integrations_status || []);
        setToast('Settings saved to database.');
      } else {
        if (res.status === 401) return onAuthExpired?.();
        const data = await res.json().catch(() => ({}));
        setToast(typeof data.detail === 'string' ? data.detail : 'Failed to save settings.');
      }
    } catch {
      setToast('Network error. Could not confirm settings were saved.');
    } finally {
      setSaving(false);
    }
  };

  const handleSmtpTest = async () => {
    const res = await fetch(apiUrl('/api/v1/admin-ops/settings/smtp-test'), {
      method: 'POST',
      headers,
      body: JSON.stringify({ email: testEmail }),
    });
    const data = await res.json().catch(() => ({}));
    setToast(data.message || data.detail || 'SMTP test failed.');
  };

  const handleAdImageUpload = async (slotKey, file) => {
    if (!file) return;
    setSlotNotice(null);
    setUploading(count => count + 1);
    try {
      const res = await fetch(apiUrl('/api/v1/admin-ops/settings/ad-image'), {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': file.type || 'image/png' },
        body: file,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) throw new Error(data.detail || 'Upload failed.');
      setSettings((prev) => ({
        ...prev,
        ads: {
          ...prev.ads,
          [`${slotKey}Slot`]: true,
          [`${slotKey}ImageUrl`]: data.url,
        },
      }));
      setToast('Ad photo uploaded & slot enabled. Click Save Changes to publish it.');
    } catch (err) {
      setToast(err?.message || 'Could not upload ad photo.');
    } finally {
      setUploading(count => count - 1);
    }
  };

  const handleDeleteAdSlot = async (slotKey, slotLabel) => {
    if (!settings) return;
    const oldImg = settings.ads?.[`${slotKey}ImageUrl`] || '';
    const nextSettings = {
      ...settings,
      ads: {
        ...settings.ads,
        [`${slotKey}Slot`]: false,
        [`${slotKey}ImageUrl`]: '',
        [`${slotKey}TargetUrl`]: '',
      },
    };
    setSlotNotice(null);
    if (!window.confirm('Delete ' + slotLabel + ' and save settings?')) return;
    try {
      const res = await fetch(apiUrl('/api/v1/admin-ops/settings'), {
        method: 'PUT',
        headers,
        body: JSON.stringify({ settings: nextSettings }),
      });
      if (res.ok) {
        const data = await res.json();
        setSettings(data.settings);
        setToast(slotLabel + ' deleted.');
        if (oldImg?.startsWith('/api/v1/admin-ops/public/ad-image/') && !Object.values(data.settings.ads).includes(oldImg)) {
          const cleanup = await fetch(apiUrl('/api/v1/admin-ops/settings/ad-image?url=' + encodeURIComponent(oldImg)), {
            method: 'DELETE', headers: { Authorization: 'Bearer ' + token },
          }).catch(() => null);
          if (!cleanup?.ok) setToast('Ad removed. Image cleanup failed.');
        }
      } else {
        setToast('Failed to delete ad slot.');
      }
    } catch {
      setToast('Failed to delete ad slot.');
    }
  };

  const handleSendNewsletterDigest = async () => {
    if (!window.confirm('Send the latest headlines to all active subscribers now?')) return;
    try {
      const res = await fetch(apiUrl('/api/v1/auth/newsletter/send-digest'), {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || 'Could not send newsletter.');
      setToast(data.total_subscribers ? `Queued latest headlines to ${data.total_subscribers} subscriber(s).` : 'No active subscribers yet.');
    } catch (err) {
      setToast(err?.message || 'Failed to queue newsletter digest.');
    }
  };

  if (loading && !settings) return <p className="text-xs text-[var(--wg-muted)] p-4">Loading settings...</p>;
  if (!settings) {
    return (
      <div className="rounded-[12px] border border-rose-500/30 bg-rose-500/10 p-5 space-y-3 text-xs">
        <p className="font-semibold text-rose-300">{loadError || 'Unable to load settings.'}</p>
        <button type="button" onClick={loadSettings} className="px-4 h-9 rounded-[10px] bg-[#7C3AED] text-white font-bold cursor-pointer">
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Platform Settings</h1>
          <p className="text-xs text-[var(--wg-muted)]">General, Publishing, Hero, Languages, Integrations, Notifications & Ads</p>
        </div>
        <button type="button" disabled={saving || uploading > 0} onClick={handleSave} className="inline-flex items-center gap-2 h-10 px-4 rounded-[10px] bg-[#7C3AED] text-white text-xs font-bold cursor-pointer">
          <Save className="w-3.5 h-3.5" /> {uploading ? 'Uploading...' : saving ? 'Saving...' : 'Save Changes'}
        </button>
      </div>

      {toast && <div className="rounded-[10px] border border-[#7C3AED]/40 bg-[#7C3AED]/10 px-4 py-2.5 text-xs font-semibold">{toast}</div>}

      <div className="flex flex-wrap gap-2 border-b border-[var(--wg-border)] pb-3">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] text-xs font-semibold cursor-pointer ${
                active ? 'bg-[#7C3AED] text-white' : 'text-[var(--wg-muted)] hover:text-[var(--wg-text)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      <div className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-6 max-w-3xl space-y-4">
        <p className="text-xs text-[var(--wg-muted)]">{{
          general: 'Social links update the footer. Branding, domain and grievance details are saved for reference.',
          publishing: 'Daily target, interval, and quality pass threshold control live automation and evaluation. Cadence mode and category mix are notes only.',
          hero: 'These preferences are saved for reference. The homepage currently features the first article in the feed.',
          languages: 'The indexing preference is saved for reference. Manage crawler access in Integrations.',
          integrations: 'Provider badges show configuration. Use Dashboard for live checks. Clarity ID is saved for reference.',
          notifications: 'Alert preferences are saved for reference. Automatic alert emails are not connected. Sending a newsletter contacts active subscribers.',
          ads: 'Header and footer appear across the site. Article ads appear before comments. Sidebar ads appear beside articles or below them on mobile. Adding an image enables the slot. Publish a single ad immediately or use Save Changes for all edits. ads.txt is stored only.',
        }[tab]}</p>
        {tab === 'general' && (
          <>
            <Field label="Site Name" value={settings.general.siteName} onChange={(v) => update('general', 'siteName', v)} />
            <Field label="Canonical Domain" value={settings.general.domain} onChange={(v) => update('general', 'domain', v)} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Light Logo Path" value={settings.general.logoLightUrl} onChange={(v) => update('general', 'logoLightUrl', v)} />
              <Field label="Dark Logo Path" value={settings.general.logoDarkUrl} onChange={(v) => update('general', 'logoDarkUrl', v)} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="YouTube URL" value={settings.general.socialYoutube} onChange={(v) => update('general', 'socialYoutube', v)} />
              <Field label="Instagram URL" value={settings.general.socialInstagram} onChange={(v) => update('general', 'socialInstagram', v)} />
              <Field label="Facebook URL" value={settings.general.socialFacebook} onChange={(v) => update('general', 'socialFacebook', v)} />
              <Field label="X (Twitter) URL" value={settings.general.socialX} onChange={(v) => update('general', 'socialX', v)} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Grievance Officer Name" value={settings.general.grievanceOfficerName} onChange={(v) => update('general', 'grievanceOfficerName', v)} />
              <Field label="Grievance Officer Email" value={settings.general.grievanceOfficerEmail} onChange={(v) => update('general', 'grievanceOfficerEmail', v)} />
            </div>
          </>
        )}

        {tab === 'publishing' && (
          <>
            <Field label="Daily Target (min 200)" type="number" min={200} value={settings.publishing.dailyTarget} onChange={(v) => update('publishing', 'dailyTarget', v)} />
            <Field label="Cadence Interval (minutes)" type="number" min={1} value={settings.publishing.cadenceMinutes} onChange={(v) => update('publishing', 'cadenceMinutes', v)} />
            <Field label="Quality Pass Threshold (1.0 - 10.0)" type="number" min={1} max={10} step="0.1" value={settings.publishing.qualityThreshold ?? 8.0} onChange={(v) => update('publishing', 'qualityThreshold', v)} />
            <Field label="Cadence Mode" value={settings.publishing.cadenceMode} onChange={(v) => update('publishing', 'cadenceMode', v)} />
            <Field label="Category Mix" value={settings.publishing.categoryMix} onChange={(v) => update('publishing', 'categoryMix', v)} />
          </>
        )}

        {tab === 'hero' && (
          <>
            <Field label="Hero Half-Life (hours)" type="number" value={settings.hero.halfLifeHours} onChange={(v) => update('hero', 'halfLifeHours', v)} />
            <Field label="Max Hero Time (hours)" type="number" value={settings.hero.maxHeroHours} onChange={(v) => update('hero', 'maxHeroHours', v)} />
            <Field label="Layout Mode" value={settings.hero.layoutMode} onChange={(v) => update('hero', 'layoutMode', v)} />
            <Toggle label="Show Live Strip" checked={settings.hero.showLiveStrip} onChange={(v) => update('hero', 'showLiveStrip', v)} />
          </>
        )}

        {tab === 'languages' && (
          <>
            <Toggle label="Limit the public language menu to selected languages" checked={settings.languages.limitMenu} onChange={(v) => update('languages', 'limitMenu', v)} />
            <p className="text-xs text-[var(--wg-muted)]">When off, all languages appear. English is always available. Article translation requires a configured provider.</p>
            {settings.languages.limitMenu && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-5">
                {Object.entries(languages).map(([code, entry]) => {
                  const selected = settings.languages.enabledLanguages;
                  return <Toggle key={code} label={entry.name} disabled={code === 'en'}
                    checked={code === 'en' || selected.includes(code)}
                    onChange={(checked) => update('languages', 'enabledLanguages',
                      checked ? [...selected, code] : selected.filter(item => item !== code))} />;
                })}
              </div>
            )}
            <Toggle label="Allow Search Engine Indexing" checked={settings.languages.indexingEnabled} onChange={(v) => update('languages', 'indexingEnabled', v)} />
          </>
        )}

        {tab === 'integrations' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {integrationsStatus.map((item) => (
                <div key={item.name} className="p-3 rounded-[10px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] flex items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-semibold">{item.name}</p>
                    <p className="font-mono text-[11px] text-[var(--wg-muted)]">{item.masked || 'Not set'}</p>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${item.configured ? 'bg-emerald-500/15 text-emerald-400' : 'bg-amber-500/15 text-amber-400'}`}>
                    {item.configured ? 'Configured' : 'Missing'}
                  </span>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="GA4 Measurement ID" value={settings.integrations.ga4Id} onChange={(v) => update('integrations', 'ga4Id', v)} />
              <Field label="Microsoft Clarity ID" value={settings.integrations.clarityId} onChange={(v) => update('integrations', 'clarityId', v)} />
            </div>
            <p className="text-xs text-[var(--wg-muted)]">Use the G- ID from your GA4 web stream. Tracking starts after visitors accept analytics cookies. Leave blank to disable.</p>
            <Toggle label="Allow major search crawlers (Google, Bing, DuckDuckGo, Apple and Yandex)" checked={settings.integrations.allowSearchBots} onChange={(v) => update('integrations', 'allowSearchBots', v)} />
            <p className="text-xs text-[var(--wg-muted)]">Off blocks recognized crawlers and may reduce search visibility. Recognized AI crawlers remain blocked either way.</p>
            <div className="pt-2 border-t border-[var(--wg-border)] flex flex-col sm:flex-row gap-2">
              <input type="email" value={testEmail} onChange={(e) => setTestEmail(e.target.value)} placeholder="Test recipient email" className="flex-1 h-10 px-3 rounded-[10px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] text-xs text-[var(--wg-text)] outline-none" />
              <button type="button" onClick={() => handleSmtpTest().catch(() => setToast('SMTP request failed.'))} className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-[10px] bg-[#7C3AED] text-white text-xs font-bold cursor-pointer">
                <Send className="w-3.5 h-3.5" /> SMTP Test
              </button>
            </div>
          </div>
        )}

        {tab === 'notifications' && (
          <>
            <Field label="Recipient Emails (comma-separated)" value={settings.notifications.recipientEmails} onChange={(v) => update('notifications', 'recipientEmails', v)} />
            <Field label="Failure Alert Threshold" type="number" value={settings.notifications.failureThreshold} onChange={(v) => update('notifications', 'failureThreshold', v)} />
            <Toggle label="Email on pipeline failures" checked={settings.notifications.notifyOnFailure} onChange={(v) => update('notifications', 'notifyOnFailure', v)} />
            <Toggle label="Email when the daily target is reached" checked={settings.notifications.notifyOnQuota} onChange={(v) => update('notifications', 'notifyOnQuota', v)} />
            <div className="pt-3 border-t border-[var(--wg-border)] flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold">Subscriber Newsletter Digest</p>
                <p className="text-[11px] text-[var(--wg-muted)]">Manually send the latest published headlines to all active subscribers.</p>
              </div>
              <button type="button" onClick={handleSendNewsletterDigest} className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[10px] bg-[#7C3AED] text-white text-xs font-bold cursor-pointer">
                <Send className="w-3.5 h-3.5" /> Send Latest Headlines Now
              </button>
            </div>
          </>
        )}

        {tab === 'ads' && (
          <>
            <div className="space-y-4">
              {[
                { key: 'header', label: 'Header Ad Slot' },
                { key: 'inArticle', label: 'In-Article Ad Slot' },
                { key: 'sidebar', label: 'Sidebar Ad Slot' },
                { key: 'footer', label: 'Footer Ad Slot' },
              ].map((slot) => {
                const imgUrl = settings.ads[`${slot.key}ImageUrl`] || '';
                const enabled = settings.ads[slot.key + "Slot"];
                const targetUrl = settings.ads[`${slot.key}TargetUrl`] || '';
                return (
                  <div key={slot.key} className="rounded-[12px] border border-[var(--wg-border)] p-4 space-y-3 bg-[var(--wg-input-bg)]/40">
                    {slotNotice?.key === slot.key && <p role="status" className="text-sm">{slotNotice.text}</p>}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-[var(--wg-muted)]">
                        {!enabled ? (imgUrl.trim() ? 'Off - turn on to display' : 'Off') : imgUrl.trim() ? 'Enabled' : 'Image required'}
                      </span>
                      {imgUrl.trim() && (
                        <button type="button" disabled={saving || uploading > 0}
                          onClick={() => publishAd(slot.key)}
                          className="rounded-lg bg-[#7C3AED] px-3 py-2 text-xs font-bold text-white disabled:opacity-50">
                          Publish {slot.label.replace(' Slot', '')}
                        </button>
                      )}
                      <Toggle label={slot.label} checked={settings.ads[`${slot.key}Slot`]} onChange={(v) => update('ads', `${slot.key}Slot`, v)} />
                      <div className="flex items-center gap-2">
                        <label className="px-3 py-1.5 rounded-[10px] bg-[#7C3AED] text-white text-[11px] font-bold cursor-pointer">
                          Upload Photo
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) handleAdImageUpload(slot.key, f);
                              e.target.value = '';
                            }}
                          />
                        </label>
                        {(settings.ads[`${slot.key}Slot`] || imgUrl || targetUrl) && (
                          <button
                            type="button"
                            onClick={() => handleDeleteAdSlot(slot.key, slot.label)}
                            className="px-3 py-1.5 rounded-[10px] border border-rose-500/40 bg-rose-500/10 text-rose-400 text-[11px] font-bold cursor-pointer"
                          >
                            Delete Ad
                          </button>
                        )}
                      </div>
                    </div>
                    <div
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        const f = e.dataTransfer?.files?.[0];
                        if (f) handleAdImageUpload(slot.key, f);
                      }}
                      className="rounded-[10px] border-2 border-dashed border-[var(--wg-border)] p-3 flex flex-col sm:flex-row items-center justify-between gap-3 bg-[var(--wg-surface)]/40"
                    >
                      {imgUrl ? (
                        <div className="flex items-center gap-3 w-full justify-between">
                          <img src={imgUrl.startsWith('/api/') ? apiUrl(imgUrl) : imgUrl} alt={`${slot.label} preview`} className="max-h-20 rounded-[8px] border border-[var(--wg-border)] object-contain" />
                          <div className="flex items-center gap-2 shrink-0">
                            <label className="px-3 py-1.5 rounded-[8px] bg-[#7C3AED] text-white text-[11px] font-bold cursor-pointer">
                              Change Photo
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) handleAdImageUpload(slot.key, f);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                            <button
                              type="button"
                              onClick={() => changeAdImage(slot.key, '')}
                              className="px-3 py-1.5 rounded-[8px] border border-[var(--wg-border)] text-[11px] font-semibold text-rose-400 cursor-pointer"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      ) : (
                        <label className="w-full py-4 text-center text-xs text-[var(--wg-muted)] cursor-pointer hover:text-[var(--wg-text)]">
                          <span className="font-semibold text-[#7C3AED]">Click to add photo</span> or drag &amp; drop here (PNG, JPG, WEBP, GIF)
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) handleAdImageUpload(slot.key, f);
                              e.target.value = '';
                            }}
                          />
                        </label>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Field label="Ad Photo URL" value={imgUrl} onChange={(v) => changeAdImage(slot.key, v)} />
                      <Field label="Click Link URL (optional)" value={targetUrl} onChange={(v) => update('ads', `${slot.key}TargetUrl`, v)} />
                    </div>
                  </div>
                );
              })}
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--wg-muted)] mb-1.5">ads.txt Content</label>
              <textarea rows={5} value={settings.ads.adsTxt} onChange={(e) => update('ads', 'adsTxt', e.target.value)} className="w-full p-3 rounded-[10px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] text-xs font-mono text-[var(--wg-text)] outline-none" />
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function Field({ label, value, onChange, type = 'text', min }) {
  return (
    <div>
      <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--wg-muted)] mb-1.5">{label}</label>
      <input aria-label={label} type={type} min={min} value={value ?? ''} onChange={(e) => onChange(e.target.value)} className="w-full h-10 px-3 rounded-[10px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] text-xs text-[var(--wg-text)] outline-none" />
    </div>
  );
}

function Toggle({ label, checked, onChange, disabled }) {
  return (
    <label className="flex items-center justify-between gap-4 py-1.5 cursor-pointer">
      <span className="text-xs font-medium">{label}</span>
      <input type="checkbox" disabled={disabled} checked={Boolean(checked)} onChange={(e) => onChange(e.target.checked)} className="w-4 h-4 accent-[#7C3AED]" />
    </label>
  );
}
