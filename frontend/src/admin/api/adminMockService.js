/**
 * Typed mock & adapter service for World Game Admin Panel endpoints
 * that do not yet exist in the FastAPI backend (documented in ADMIN_API_TODO.md).
 */

const PREFIX = 'wg_admin_mock_';

function readStore(key, fallback) {
  try {
    const raw = localStorage.getItem(`${PREFIX}${key}`);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeStore(key, val) {
  try {
    localStorage.setItem(`${PREFIX}${key}`, JSON.stringify(val));
  } catch {
    // ignore
  }
}

export const adminMockService = {
  getDashboardExtra(articles = []) {
    const publishedCount = articles.filter((a) => a.status === 'PUBLISHED').length;
    const readyCount = articles.filter((a) => a.status === 'READY').length;

    const hourlyPublish = Array.from({ length: 24 }, (_, hour) => ({
      hour: `${String(hour).padStart(2, '0')}:00`,
      published: Math.max(4, Math.round(8 + Math.sin(hour / 3) * 3 + (hour % 4))),
      target: 9,
    }));

    const apiKeys = [
      { id: 'groq-1', provider: 'Groq', masked: 'gsk_••••89a2', rpm: '14 / 30', tpdLeft: '81%', status: 'healthy' },
      { id: 'groq-2', provider: 'Groq', masked: 'gsk_••••44c1', rpm: '10 / 30', tpdLeft: '86%', status: 'healthy' },
      { id: 'nv-1', provider: 'NVIDIA NIM', masked: 'nvapi-••••19f0', rpm: '3 / 40', tpdLeft: '95%', status: 'healthy' },
      { id: 'nv-2', provider: 'NVIDIA NIM', masked: 'nvapi-••••7b3d', rpm: '2 / 40', tpdLeft: '97%', status: 'healthy' },
    ];

    const passFailReasons = [
      { reason: 'Passed Gate (>= 75)', count: Math.max(publishedCount + readyCount, 185), type: 'pass' },
      { reason: 'Word count < 900', count: 7, type: 'fail' },
      { reason: 'MinHash similarity >= 0.30', count: 4, type: 'fail' },
      { reason: 'Source outlet mention', count: 2, type: 'fail' },
    ];

    const alerts = [
      { id: 'al-1', level: 'info', title: 'Steam & Esports feed synced', detail: 'Latest gaming updates queued for writing.', time: '5m ago', ack: false },
      { id: 'al-2', level: 'warning', title: 'Groq Key #1 TPD at 81%', detail: 'Router balancing overflow to NVIDIA NIM.', time: '32m ago', ack: false },
      { id: 'al-3', level: 'info', title: 'Ready buffer healthy', detail: `${Math.max(readyCount, 24)} articles ready for scheduled slots.`, time: '1h ago', ack: true },
    ];

    const serverHealth = {
      cpuPct: 31,
      ramUsedGb: 10.8,
      ramTotalGb: 31,
      diskPct: 44,
    };

    return { hourlyPublish, apiKeys, passFailReasons, alerts, serverHealth };
  },

  getCategories(initialNames = []) {
    const saved = readStore('categories', null);
    if (Array.isArray(saved) && saved.length > 0) return saved;
    const seeded = initialNames.map((name, idx) => ({
      id: `wg-cat-${idx + 1}`,
      name,
      slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
      isDefault: idx === 0,
      showInMenu: true,
      dailySharePct: Math.max(5, Math.round(100 / Math.max(1, initialNames.length))),
      seoIntro: `Playbooks, updates, and guides for ${name}.`,
      order: idx,
    }));
    writeStore('categories', seeded);
    return seeded;
  },

  saveCategories(list) {
    writeStore('categories', list);
    return list;
  },

  getMediaItems(articles = []) {
    const saved = readStore('media', null);
    if (Array.isArray(saved) && saved.length > 0) return saved;
    const licences = ['Pixabay', 'Pexels', 'AI', 'Own'];
    const seeded = articles.slice(0, 24).map((a, idx) => ({
      id: `wg-media-${a.id || idx}`,
      url: a.primary_image_url || '/brand/png/og-default-1200x630.png',
      alt: a.title || 'World Game visual',
      licence: licences[idx % licences.length],
      usageCount: (idx % 3) + 1,
    }));
    writeStore('media', seeded);
    return seeded;
  },

  saveMediaItems(items) {
    writeStore('media', items);
    return items;
  },

  getPipelineData() {
    return {
      live: [
        { attemptId: 'wg-901', topic: 'BGMI 2026 Pro Series Tactical Guide', stage: 'S4 Write', provider: 'NVIDIA NIM', elapsedSec: 16 },
        { attemptId: 'wg-902', topic: 'Chess Olympiad Opening Trends', stage: 'S7 Quality Gate', provider: 'Groq', elapsedSec: 5 },
      ],
      runs: [
        { id: 'run-501', stage: 'S9 Publish', model: 'llama-3.3-70b', tokensIn: 1380, tokensOut: 2040, latencyMs: 2890, result: 'pass' },
        { id: 'run-500', stage: 'S7 Gate', model: 'gpt-oss-20b', tokensIn: 2410, tokensOut: 280, latencyMs: 790, result: 'pass' },
      ],
      sources: [
        { id: 'src-1', name: 'Steam Web API (Top Apps & News)', type: 'API', enabled: true, lastStatus: '200 OK (72 items)' },
        { id: 'src-2', name: 'Official Publisher Blogs & RSS', type: 'RSS', enabled: true, lastStatus: '200 OK (28 items)' },
        { id: 'src-3', name: 'GDELT + Google News Gaming RSS', type: 'API', enabled: true, lastStatus: '200 OK (54 items)' },
        { id: 'src-4', name: 'Wikidata / Wikipedia Game Facts', type: 'API', enabled: true, lastStatus: '200 OK (39 items)' },
      ],
      topicMatrix: [
        { angle: 'What is it & rules', open: 1240, used: 290 },
        { angle: 'How to play (beginner)', open: 1120, used: 215 },
        { angle: 'Tips & tricks', open: 980, used: 184 },
        { angle: 'System requirements & settings', open: 840, used: 132 },
        { angle: 'Popular in India', open: 690, used: 95 },
      ],
      dedupReport: {
        l1Dropped: 41,
        l2Dropped: 17,
        l3Rewritten: 3,
        l4SlugFixed: 1,
        publishedPairsAboveThreshold: 0,
      },
    };
  },

  getSourceRequests() {
    const saved = readStore('source_requests', null);
    if (Array.isArray(saved)) return saved;
    const seeded = [
      {
        id: 'wg-req-1',
        articleCode: 'WG-261210-0019',
        articleTitle: 'Pro Kabaddi League 2026: Tactical Raid Zones & Scoring Rules',
        requesterName: 'Rohan Desai',
        email: 'rohan.desai@example.com',
        reason: 'Verifying mat dimension specs for college sports handbook.',
        status: 'new',
        sources: [
          { publisher: 'International Kabaddi Federation', title: 'Official Rulebook', url: 'https://www.kabaddiikf.com' },
        ],
      },
    ];
    writeStore('source_requests', seeded);
    return seeded;
  },

  saveSourceRequests(items) {
    writeStore('source_requests', items);
    return items;
  },

  getSettings() {
    return readStore('settings', {
      general: {
        siteName: 'World Game',
        tagline: 'Games from every corner of the world',
        grievanceOfficer: 'Compliance Desk (grievance@worldgame.in)',
      },
      publishing: {
        dailyTarget: 200,
        cadenceMode: 'even_24h',
        bufferTarget: 24,
      },
      hero: {
        halfLifeHours: 8,
        maxHeroHours: 8,
      },
      integrations: {
        groqKey1: 'gsk_••••••••••••89a2',
        nvidiaKey1: 'nvapi-••••••••••19f0',
        steamApiKey: 'stm_••••••••••31f4',
        pixabayKey: 'pxb_••••••••••42b1',
        ga4Id: 'G-WG••••••88',
        smtpHost: 'smtp.kalpitevolution.in',
      },
      notifications: {
        alertEmail: 'yash@kalpitevolution.com',
        bufferWarningThreshold: 12,
      },
      ads: {
        headerLeaderboard: false,
        inArticleSlot: false,
        sidebarSticky: false,
        endOfArticle: false,
        adsTxt: 'google.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0',
      },
    });
  },

  saveSettings(s) {
    writeStore('settings', s);
    return s;
  },

  getUsers() {
    const saved = readStore('users', null);
    if (Array.isArray(saved)) return saved;
    const seeded = [
      { id: 'u-1', name: 'Yash Talaviya', email: 'yash@kalpitevolution.com', role: 'Owner', totpEnabled: true, lastLogin: 'Today, 09:20 IST' },
      { id: 'u-2', name: 'Dhananjay', email: 'dhananjay@kalpitevolution.com', role: 'Editor', totpEnabled: true, lastLogin: 'Today, 10:12 IST' },
      { id: 'u-3', name: 'Esports Analyst', email: 'viewer@worldgame.in', role: 'Viewer', totpEnabled: false, lastLogin: 'Yesterday, 19:05 IST' },
    ];
    writeStore('users', seeded);
    return seeded;
  },

  saveUsers(u) {
    writeStore('users', u);
    return u;
  },
};
