export function dashboardMetrics(articles, inventory) {
  const hour = 3600000;
  const current = Math.floor((Date.now() + 19800000) / hour) * hour - 19800000;
  const format = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' });
  const hourlyPublish = Array.from({ length: 24 }, (_, i) => ({
    hour: format.format(current - (23 - i) * hour), published: 0,
  }));
  for (const article of articles) {
    if (article.status !== 'PUBLISHED' || !article.published_at) continue;
    const i = 23 + Math.floor((Date.parse(article.published_at) - current) / hour);
    if (hourlyPublish[i]) hourlyPublish[i].published++;
  }
  const passed = inventory.passed || 0;
  const failed = inventory.failed || 0;
  const alerts = [];
  const held = articles.filter(a => a.status === 'IN_REVIEW').length;
  if (held) alerts.push({ id: 'held', title: held + ' articles awaiting review', detail: 'Open Articles > Held.' });
  if (inventory.diskPct >= 90) alerts.push({ id: 'disk', title: 'Disk usage is high', detail: inventory.diskPct + '% used' });
  return {
    alerts, hourlyPublish, diskPct: inventory.diskPct,
    activities: articles.slice(0, 8).map(a => ({ label: a.status + ' · ' + a.title, time: format.format(new Date(a.created_at)) })),
    passRate: passed + failed ? Math.round(100 * passed / (passed + failed)) + '%' : '—',
    passFailReasons: [{ reason: 'Passed evaluation', count: passed, type: 'pass' }, { reason: 'Failed evaluation', count: failed, type: 'fail' }],
  };
}
