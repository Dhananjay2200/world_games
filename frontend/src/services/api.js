/**
 * World Games - Dedicated API Client
 * Uses VITE_BASE_URL / VITE_API_URL / VITE_API_BASE_URL when explicitly set,
 * otherwise defaults to '' (same-origin `/api/...`, supporting local Vite proxy and VPS Nginx/FastAPI).
 */

const rawBase =
  import.meta.env.VITE_BASE_URL ??
  import.meta.env.VITE_API_URL ??
  import.meta.env.VITE_API_BASE_URL ??
  '';

export const API_BASE = rawBase.replace(/\/+$/, '');

export function apiUrl(path) {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE}${cleanPath}`;
}

async function requestJson(path, options = {}) {
  const response = await fetch(apiUrl(path), {
    headers: {
      Accept: 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  if (!response.ok) {
    let detail = `Request failed (${response.status})`;
    try {
      const errData = await response.json();
      if (errData?.detail) detail = errData.detail;
    } catch {
      // Ignore JSON parse failure on error body
    }
    throw new Error(detail);
  }

  return response.json();
}

/**
 * Fetches published articles/playbooks/news with optional combinatorial filters.
 */
export async function fetchFeed({
  category,
  region,
  articleType,
  search,
  date,
  limit = 30,
  offset = 0,
} = {}) {
  const params = new URLSearchParams();
  if (category && category !== 'All') params.set('category', category);
  if (region && region !== 'All') params.set('region', region);
  if (articleType && articleType !== 'All') params.set('article_type', articleType);
  if (search && search.trim()) params.set('search', search.trim());
  if (date) params.set('date', date);
  params.set('limit', String(limit));
  params.set('offset', String(offset));

  return requestJson(`/api/v1/publish/feed?${params.toString()}`);
}

/**
 * Fetches a single full article by slug.
 */
export async function fetchArticleBySlug(slug) {
  return requestJson(`/api/v1/articles/slug/${encodeURIComponent(slug)}`);
}

/**
 * Fetches a single full article by ID.
 */
export async function fetchArticleById(id) {
  return requestJson(`/api/v1/articles/id/${encodeURIComponent(id)}`);
}

/**
 * Fetches global taxonomy (categories & regions) from backend.
 */
export async function fetchTaxonomy() {
  return requestJson('/api/v1/topics/taxonomy');
}

/**
 * Fetches real-time platform stats without browser cache conditional 304s.
 */
export async function fetchSystemStats() {
  return requestJson('/api/v1/publish/stats', { cache: 'no-store' });
}

/**
 * Auth lockout status & login with 429 retryAfter propagation.
 */
export async function getAuthLockoutStatus() {
  return requestJson('/api/v1/auth/lockout-status', { cache: 'no-store' });
}

export async function loginAdmin(username, password) {
  const response = await fetch(apiUrl('/api/v1/auth/login'), {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ username, password }),
  });

  if (response.ok) {
    return response.json();
  }

  let detail = `Login rejected by server (Status ${response.status}).`;
  let retryAfter = Number(response.headers.get('Retry-After') || 0);
  try {
    const data = await response.json();
    if (data?.detail) detail = data.detail;
  } catch {
    // ignore
  }
  const err = new Error(detail);
  err.status = response.status;
  err.retryAfter = Number.isFinite(retryAfter) ? retryAfter : 0;
  throw err;
}

/**
 * Article Engagement: Likes, Shares, Comments
 */
export async function likeArticle(articleId) {
  return requestJson(`/api/v1/engagement/articles/${encodeURIComponent(articleId)}/like`, {
    method: 'POST',
  });
}

export async function unlikeArticle(articleId) {
  return requestJson(`/api/v1/engagement/articles/${encodeURIComponent(articleId)}/unlike`, {
    method: 'POST',
  });
}

export async function shareArticle(articleId) {
  return requestJson(`/api/v1/engagement/articles/${encodeURIComponent(articleId)}/share`, {
    method: 'POST',
  });
}

export async function getArticleComments(articleId) {
  return requestJson(`/api/v1/engagement/articles/${encodeURIComponent(articleId)}/comments`, {
    cache: 'no-store',
  });
}

export async function postArticleComment(articleId, payload) {
  return requestJson(`/api/v1/engagement/articles/${encodeURIComponent(articleId)}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

/**
 * Admin Comment Moderation
 */
export async function getAdminComments(token, visibleOnly) {
  const params = new URLSearchParams({ limit: '100' });
  if (typeof visibleOnly === 'boolean') params.set('visible_only', String(visibleOnly));
  return requestJson(`/api/v1/engagement/admin/comments?${params.toString()}`, {
    cache: 'no-store',
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function setCommentVisibility(token, commentId, isVisible) {
  return requestJson(
    `/api/v1/engagement/admin/comments/${encodeURIComponent(commentId)}/visibility?hidden=${Boolean(!isVisible)}`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    }
  );
}

export async function deleteAdminComment(token, commentId) {
  return requestJson(`/api/v1/engagement/admin/comments/${encodeURIComponent(commentId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
}

/**
 * Traffic & AI Analytics
 */
export async function trackVisit(payload) {
  try {
    return await requestJson('/api/v1/analytics/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    return null;
  }
}

export async function getTrafficAnalytics(token, days = 30, limit = 80, startDate = '', endDate = '') {
  const params = new URLSearchParams({ days: String(days), limit: String(limit) });
  if (startDate) params.set('start_date', startDate);
  if (endDate) params.set('end_date', endDate);
  return requestJson(`/api/v1/analytics/traffic?${params.toString()}`, {
    cache: 'no-store',
    headers: { Authorization: `Bearer ${token}` },
  });
}

/**
 * Public Reader Google Sign-In
 */
export async function getGoogleAuthConfig() {
  return requestJson('/api/v1/auth/google/config', { cache: 'no-store' });
}

export async function loginReaderWithGoogle(credential) {
  return requestJson('/api/v1/auth/google', {
    method: 'POST',
    credentials: 'include',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ credential }),
  });
}

export async function getReaderSession() {
  return requestJson('/api/v1/auth/reader/me', {
    credentials: 'include',
    cache: 'no-store',
  });
}

export async function logoutReader() {
  try {
    await requestJson('/api/v1/auth/reader/logout', {
      method: 'POST',
      credentials: 'include',
      cache: 'no-store',
    });
  } catch {
    // ignore
  }
}

export async function sendFooterContactMail(email, message = '') {
  return requestJson('/api/v1/auth/contact', {
    method: 'POST',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, message }),
  });
}
