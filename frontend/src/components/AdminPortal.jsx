import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Clock, Lock } from 'lucide-react';
import { CATEGORY_CONFIG } from '../utils/sportsIcons';
import PlaybookModal from './PlaybookModal';
import BrandLoader from './BrandLoader';
import AdminShell from '../admin/AdminShell';
import DashboardPage from '../admin/pages/DashboardPage';
const ArticlesPage = lazy(() => import('../admin/pages/ArticlesPage'));
const GeneratePage = lazy(() => import('../admin/pages/GeneratePage'));
const CategoriesPage = lazy(() => import('../admin/pages/CategoriesPage'));
const MediaPage = lazy(() => import('../admin/pages/MediaPage'));
const PipelinePage = lazy(() => import('../admin/pages/PipelinePage'));
const AnalyticsPage = lazy(() => import('../admin/pages/AnalyticsPage'));
const SourceRequestsPage = lazy(() => import('../admin/pages/SourceRequestsPage'));
const SettingsPage = lazy(() => import('../admin/pages/SettingsPage'));
const UsersPage = lazy(() => import('../admin/pages/UsersPage'));
import { dashboardMetrics } from '../admin/api/dashboardMetrics';
import { apiUrl } from '../config';
import {
  getAuthLockoutStatus,
  loginAdmin,
  getAdminComments,
  setCommentVisibility,
  deleteAdminComment,
} from '../services/api';

const ADMIN_SESSION_TTL_MS = 15 * 24 * 60 * 60 * 1000;
const ADMIN_THEME_KEY = 'wg_admin_theme';

export default function AdminPortal({ stats, onRefreshStats, onBackToSite }) {
  const [token, setToken] = useState(() => {
    try {
      const savedToken = localStorage.getItem('worldgames_admin_token');
      const loginAt = Number(localStorage.getItem('worldgames_admin_login_at') || 0);
      if (savedToken && loginAt > 0 && Date.now() - loginAt < ADMIN_SESSION_TTL_MS) {
        return savedToken;
      }
      localStorage.removeItem('worldgames_admin_token');
      localStorage.removeItem('worldgames_admin_login_at');
    } catch {
      // ignore
    }
    return '';
  });
  const [username, setUsername] = useState('');
  const [verifyStep, setVerifyStep] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  useEffect(() => {
    if (!resendIn) return;
    const timer = setTimeout(() => setResendIn(n => Math.max(0,n-1)), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);
  const [maskedEmail, setMaskedEmail] = useState('');
  const [otpNotice, setOtpNotice] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [code, setCode] = useState('');
  const [accessRole, setAccessRole] = useState(() => localStorage.getItem('worldgames_admin_role') || 'Owner');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [lockSeconds, setLockSeconds] = useState(0);

  const [adminTheme, setAdminTheme] = useState(() => {
    try {
      return localStorage.getItem(ADMIN_THEME_KEY) === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const [activeTab, setActiveTab] = useState('dashboard');

  const [articles, setArticles] = useState([]);
  const [totalArticlesCount, setTotalArticlesCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [comments, setComments] = useState([]);
  const [automationStatus, setAutomationStatus] = useState(null);
  const [toggling, setToggling] = useState(false);
  const [previewArticle, setPreviewArticle] = useState(null);

  const [inventory, setInventory] = useState({});
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const generation = useRef(0);
  const categories = useMemo(() => inventory.categories?.map(c => c.name) || Object.keys(CATEGORY_CONFIG || {}), [inventory]);
  const handleLogout = useCallback(() => {
    generation.current++;
    localStorage.removeItem('worldgames_admin_token');
    localStorage.removeItem('worldgames_admin_login_at');
    localStorage.removeItem('worldgames_admin_role');
    setToken('');
    setLoading(false);
    setArticles([]);
    setTotalArticlesCount(0);
    setInventory({});
    setComments([]);
    setPreviewArticle(null);
    setAutomationStatus(null);
    setPassword('');
    setActiveTab('dashboard');
    setActionError('');
    setLoadError('');
  }, []);

  const request = useCallback(async (path, body, method = body === undefined ? 'GET' : 'POST') => {
    const response = await fetch(apiUrl('/api/v1/' + path), {
      method, cache: 'no-store',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (response.status === 401) {
      if (localStorage.getItem('worldgames_admin_token') === token) handleLogout();
      throw new Error('Session expired. Sign in again.');
    }
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) {
      throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed (HTTP ' + response.status + ')');
    }
    return data;
  }, [token, handleLogout]);

  useEffect(() => {
    if (token) return undefined;
    getAuthLockoutStatus()
      .then((res) => {
        if (res?.locked && res?.retry_after > 0) setLockSeconds(res.retry_after);
      })
      .catch(() => {});
  }, [token]);

  useEffect(() => {
    if (lockSeconds <= 0) return undefined;
    const t = setInterval(() => setLockSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [lockSeconds > 0]);

  const loadAll = useCallback(async ({ silent = false } = {}) => {
    if (!token) return;
    const cycle = ++generation.current;
    if (!silent) setLoading(true);
    const [list, automation, moderation] = await Promise.allSettled([
      request('admin-ops/inventory'), request('automation/status'), getAdminComments(token),
    ]);
    if (generation.current !== cycle) return;
    const errors = [];
    if (Array.isArray(list.value?.articles)) {
      setInventory(list.value);
      setArticles(list.value.articles);
      setTotalArticlesCount(list.value.articles.length);
    } else errors.push('article inventory');
    if (typeof automation.value?.is_running === 'boolean') setAutomationStatus(automation.value);
    else { setAutomationStatus(null); errors.push('automation status'); }
    if (moderation.status === 'fulfilled') setComments(moderation.value?.comments || moderation.value || []);
    else errors.push('comments');
    setLoadError(errors.length ? 'Could not refresh ' + errors.join(', ') + '. Displayed data may be stale.' : '');
    setLoading(false);
  }, [token, request]);

  const preview = async article => {
    try { setActionError(''); setPreviewArticle(await request('admin-ops/inventory/' + article.id)); }
    catch (err) { setActionError(err.message); }
  };

  const generate = async ({ brief, category, subcategory, mode = 'publish' } = {}) => {
    const news = inventory.categories?.find(c => c.name === category)?.cycleType === 'NEWS';
    const { job_id } = await request('workflow/jobs', {
      name: news ? category : brief, category, subcategory: subcategory || undefined, mode,
      article_type: news ? 'NEWS' : 'PLAYBOOK', news_angle: news ? brief : undefined,
    });
    if (!job_id) throw new Error('Could not confirm generation. Check Articles before retrying.');
    let data;
    let failures = 0;
    const deadline = Date.now() + 32 * 60 * 1000;
    while (Date.now() < deadline) {
      await new Promise(resolve => setTimeout(resolve, 3000));
      try {
        data = await request('workflow/jobs/' + job_id);
        failures = 0;
      } catch (error) {
        if (error.message.includes('Session expired')) throw error;
        if (++failures < 5) continue;
        throw new Error('Lost connection to job ' + job_id + '. Check Articles before retrying.');
      }
      if (data.status !== 'running') break;
    }
    if (!data || data.status === 'running') throw new Error('Status timed out. Check Articles before retrying.');
    if (data.status === 'failed') throw new Error(data.message);
    const run = data.workflow_result;
    if (run?.status === 'DUPLICATE_REJECTED') {
      throw new Error('This story already exists. Check Articles or use a different brief.');
    }
    if (!run?.published_article_id) throw new Error(run?.status || 'Workflow did not save an article.');
    await loadAll({ silent: true });
    return run.article_title + ' (' + run.status + ')';
  };

  const publish = async ids => {
    const data = await request('publish/batch', { article_ids: ids });
    await loadAll({ silent: true });
    onRefreshStats?.();
    if (data.published_count !== ids.length) throw new Error('Published ' + data.published_count + ' of ' + ids.length + '. Review the refreshed list.');
  };

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!token) return undefined;
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadAll({ silent: true });
      }
    }, 60000);
    return () => clearInterval(id);
  }, [token, loadAll]);

  useEffect(() => {
    if (token && ['dashboard', 'pipeline'].includes(activeTab)) {
      const timer = setInterval(async () => {
        try { setAutomationStatus(await request('automation/status')); }
        catch { setAutomationStatus(null); }
      }, 15000);
      return () => clearInterval(timer);
    }
  }, [activeTab, token, request]);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (lockSeconds > 0 || signingIn) return;
    setSigningIn(true);
    setAuthError('');
    try {
      const res = await loginAdmin(username.trim(), password, code.trim());
      if (res?.status === 'otp_required') {
        setVerifyStep(true);
        setResendIn(60);
        setMaskedEmail(res.masked_email || '');
        setOtpNotice('');
        setCode('');
        return;
      }
      if (res?.token) {
        setVerifyStep(false);
        localStorage.setItem('worldgames_admin_token', res.token);
        localStorage.setItem('worldgames_admin_login_at', String(Date.now()));
        localStorage.setItem('worldgames_admin_role', res.access_role);
        setAccessRole(res.access_role);
        setPassword('');
        setCode('');
        setToken(res.token);
      }
    } catch (err) {
      if (err?.retryAfter > 0) setLockSeconds(err.retryAfter);
      setCode('');
      setAuthError(err?.message || 'Invalid credentials');
    } finally {
      setSigningIn(false);
    }
  };

  const toggleTheme = () => {
    setAdminTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem(ADMIN_THEME_KEY, next);
      } catch {
        // ignore
      }
      return next;
    });
  };

  const publishedToday = useMemo(() => {
    const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
    return articles.filter((a) => {
      if (a.status !== 'PUBLISHED' || !a.published_at) return false;
      const d = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(a.published_at));
      return d === todayStr;
    }).length;
  }, [articles]);

  const extra = useMemo(() => dashboardMetrics(articles, inventory), [articles, inventory]);

  if (!token) {
    return (
      <div className="min-h-screen bg-[#0B0E17] text-[#E6E8F0] flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-[12px] border border-[#E6E8F0]/15 bg-[#151A28] p-6 sm:p-8 shadow-2xl space-y-6">
          <div className="text-center space-y-3">
            <div className="flex justify-center">
              <img src="/brand/logo-dark-transparent.svg" alt="World Game" className="h-9 w-auto" />
            </div>
            <h1 className="font-display text-xl font-bold">World Game Admin</h1>
            <p className="text-xs text-[#8A91A8]">Editorial, Pipeline &amp; Analytics Desk</p>
          </div>

          {lockSeconds > 0 && (
            <div className="p-3 rounded-[12px] bg-amber-500/15 border border-amber-400/40 text-amber-200 text-xs flex items-center justify-between">
              <span className="inline-flex items-center gap-2"><Clock className="w-4 h-4" /> Locked</span>
              <span className="font-mono font-bold">{lockSeconds}s</span>
            </div>
          )}

          {authError && lockSeconds <= 0 && (
            <div className="p-3 rounded-[12px] bg-red-500/15 border border-red-400/40 text-red-200 text-xs">{authError}</div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            {!verifyStep ? <fieldset disabled={signingIn} className="space-y-4">
            <input
              type="text"
              value={username}
              disabled={signingIn || lockSeconds > 0}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Assigned username" autoComplete="username"
              className="h-11 w-full rounded-[12px] border border-[#E6E8F0]/15 bg-[#0B0E17] px-3.5 text-sm outline-none"
              required
            />
            <input
              type="password"
              value={password}
              disabled={signingIn || lockSeconds > 0}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password" autoComplete="current-password"
              className="h-11 w-full rounded-[12px] border border-[#E6E8F0]/15 bg-[#0B0E17] px-3.5 text-sm outline-none"
              required
            />
            </fieldset> : <>
            <label htmlFor="login-code" className="block text-sm">
              Enter the 6-digit code within 10 minutes. We sent it to <span className="font-semibold text-[#A3E635]">{maskedEmail || 'your email'}</span>.
            </label>
            {otpNotice && (
              <p className="text-xs text-[#A3E635]">{otpNotice}</p>
            )}
            <input id="login-code" autoFocus required pattern="[0-9]{6}" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
              placeholder="6-digit OTP" value={code}
              onChange={e => setCode(e.target.value)}
              className="h-11 w-full rounded-[12px] border border-[#E6E8F0]/15 bg-[#0B0E17] px-3.5 text-sm outline-none" />
            <div className="flex items-center justify-between">
              <button type="button" disabled={signingIn} className="text-xs underline cursor-pointer"
                onClick={() => { setVerifyStep(false); setMaskedEmail(''); setOtpNotice(''); setPassword(''); setCode(''); setAuthError(''); }}>Back to sign in</button>
              <button
                type="button"
                disabled={signingIn || lockSeconds > 0 || resendIn > 0}
                className="text-xs text-[#A3E635] underline cursor-pointer disabled:opacity-50"
                onClick={async () => {
                  setSigningIn(true);
                  setAuthError('');
                  setOtpNotice('');
                  try {
                    const r = await loginAdmin(username.trim(), password, '');
                    setResendIn(60);
                    setCode('');
                    if (r?.masked_email) setMaskedEmail(r.masked_email);
                    setOtpNotice(`New OTP sent to ${r?.masked_email || maskedEmail || 'your email'}.`);
                  } catch (err) {
                    if (err?.retryAfter > 0) setLockSeconds(err.retryAfter);
                    setAuthError(err?.message || 'Could not resend OTP');
                  } finally {
                    setSigningIn(false);
                  }
                }}
              >
                {resendIn ? "Resend in " + resendIn + "s" : "Resend OTP"}
              </button>
            </div>
            </>}
            <button
              type="submit"
              disabled={signingIn || lockSeconds > 0}
              className="w-full h-11 rounded-[12px] bg-[#7C3AED] hover:brightness-110 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Lock className="w-4 h-4" /> {signingIn ? 'Checking...' : verifyStep ? 'Verify code' : 'Sign In'}
            </button>
          </form>

          {onBackToSite && (
            <div className="text-center">
              <button type="button" onClick={onBackToSite} className="text-xs font-semibold text-[#A3E635] hover:underline inline-flex items-center gap-1.5 cursor-pointer">
                <ArrowLeft className="w-3.5 h-3.5" /> Return to World Game
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      <AdminShell
        accessRole={accessRole}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        adminTheme={adminTheme}
        onToggleTheme={toggleTheme}
        onExitToPublic={onBackToSite}
        onLogout={handleLogout}
        publishedToday={publishedToday}
        dailyTarget={automationStatus?.daily_target || 200}
        alerts={extra.alerts}
        activities={extra.activities}
        articles={articles}
        categories={categories}
        onSelectArticle={preview}
      >
        {(loadError || actionError) && <div role="alert" className="p-3 text-sm text-rose-500">
          {actionError || loadError} <button onClick={() => { setActionError(''); loadAll(); }}>Retry refresh</button>
        </div>}
        {loading && articles.length === 0 ? (
          <BrandLoader label="Loading World Game Admin…" className="py-24" />
        ) : (
          <Suspense fallback={<BrandLoader label="Loading section…" className="py-16" />}>
            {activeTab === 'dashboard' ? (
              <DashboardPage showServerUsage={accessRole === 'Owner'} extra={extra} articles={articles} totalArticlesCount={totalArticlesCount} automationStatus={automationStatus} />
            ) : activeTab === 'articles' ? (
              <ArticlesPage
                articles={articles}
                categories={[...new Set([...categories, ...articles.map(a => a.category)])]}
                comments={comments}
                onPreviewArticle={preview}
                onPublishArticle={id => publish([id])}
                onBatchPublish={publish}
                onAction={async (action, ids) => {
                  try {
                    if (action === 'image') {
                      for (const id of ids) await request('admin-ops/inventory/' + id + '/image', {});
                    } else await request('admin-ops/inventory', { action, ids });
                  } finally { await loadAll({ silent: true }); }
                }}
                onDeleteArticle={async id => {
                  await request('publish/' + id, undefined, 'DELETE');
                  await loadAll({ silent: true });
                  onRefreshStats?.();
                }}
                onToggleCommentVisibility={async (id, curHidden) => {
                  await setCommentVisibility(token, id, curHidden);
                  loadAll({ silent: true });
                }}
                onDeleteComment={async (id) => {
                  await deleteAdminComment(token, id);
                  loadAll({ silent: true });
                }}
                onRefresh={() => loadAll({ silent: true })}
              />
            ) : activeTab === 'generate' ? (
              <GeneratePage
                categoryRows={inventory.categories || []}
                categories={[...(inventory.categories || [])].sort((a, b) => Number(b.isDefault) - Number(a.isDefault)).map(c => c.name)}
                onTriggerGenerate={generate}
              />
            ) : activeTab === 'categories' ? (
              <CategoriesPage key={inventory.categories?.length ? "loaded" : "loading"} articleCategories={[...new Set(articles.map(a => a.category).filter(Boolean))]} initialCategories={inventory.categories || []} onSave={async items => {
                const saved = await request('admin-ops/categories', items, 'PUT');
                await loadAll({ silent: true });
                return saved;
              }} />
            ) : activeTab === 'media' ? (
              <MediaPage onReplace={async id => {
                await request('admin-ops/inventory/' + id + '/image', {});
                await loadAll({ silent: true });
              }} />
            ) : activeTab === 'pipeline' ? (
              <PipelinePage
                automationStatus={automationStatus}
                toggling={toggling}
                onToggleAutopilot={async () => {
                  setToggling(true);
                  try {
                    const isRunning = Boolean(automationStatus?.is_running);
                    const result = await request(isRunning ? 'automation/stop' : 'automation/start', {});
                    setAutomationStatus(result);
                    if (result.is_running === isRunning) throw new Error('Scheduler state did not change. Refresh to verify.');
                    return result.is_running ? 'Engine running.' : 'Engine paused.';
                  } finally {
                    setToggling(false);
                  }
                }}
                articles={articles}
                onTriggerSingle={() => generate()}
              />
            ) : activeTab === 'analytics' ? (
              <AnalyticsPage />
            ) : activeTab === 'sources' ? (
              <SourceRequestsPage token={token} articles={articles} />
            ) : activeTab === 'settings' ? (
              <SettingsPage token={token} onAuthExpired={handleLogout} />
            ) : (
              <UsersPage token={token} />
            )}
          </Suspense>
        )}
      </AdminShell>

      {previewArticle && (
        <PlaybookModal article={previewArticle} onClose={() => setPreviewArticle(null)} />
      )}
    </>
  );
}
