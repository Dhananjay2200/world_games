export const WORST_CASE_HERO = {
  competition: 'Continental Inter-Association Championship · Knockout Replay Matchday 18',
  home: { code: 'A', name: 'Aleksandra Wiśniewska-Kowalczyk Athletic Union XI', score: 10840 },
  away: { code: 'BARTHOLOMEW-FC', name: 'Northwind-Industries-Holdings Sporting Club', score: 9999 },
  minute: 'EXTRA 120+9\'',
  headline: 'Extraordinary nine-minute stoppage-time comeback decides floodlit quarterfinal',
  cta: 'Open Full Match Telemetry & Split Sheet',
};

export const WORST_CASE_SCORES = [
  { id: 'wc1', sport: 'Football', league: 'Continental Premier', home: 'Borussia Mönchengladbach Reserves', away: 'Q', homeScore: 1084, awayScore: 987, status: 'LIVE 90+12\'', live: true },
  { id: 'wc2', sport: 'Cricket', league: 'Test', home: 'Sri Lanka Development Board Invitational XI', away: 'I', homeScore: 742, awayScore: 689, status: 'DAY 5 118.5 OV', live: true },
  { id: 'wc3', sport: 'Basketball', league: 'Euro', home: 'Olympiacos Piraeus BC', away: 'Z', homeScore: 148, awayScore: 146, status: '3OT 00:02', live: true },
];

export const WORST_CASE_STANDINGS = [
  { pos: 1, team: 'Aleksandra Wiśniewska-Kowalczyk Athletic Association FC', played: 38, won: 34, diff: '+104', pts: 10840 },
  { pos: 2, team: 'J', played: 38, won: 1, diff: '-198', pts: 1 },
  { pos: 3, team: 'Saint-Étienne-du-Rouvray Sporting Union & Academy', played: 38, won: 22, diff: '+19', pts: 74 },
  { pos: 4, team: 'Real Sociedad Fútbol Club San Sebastián', played: 38, won: 19, diff: '+12', pts: 63 },
];

export const WORST_CASE_STORIES = [
  {
    id: 'wc-s1',
    slug: 'worst-case-missing-image',
    sport: 'Football',
    category: 'Tactical Analysis · Multi-League Comparison',
    title: 'How Aleksandra Wiśniewska-Kowalczyk Engineered a High-Press Breakthrough Against Northwind-Industries-Holdings Athletic',
    summary: 'Testing very long player & club names, zero broken-image fallbacks (no src provided), huge engagement counts, and tight line-clamp truncation across mobile and desktop viewports.',
    author: 'Jo',
    publishedAt: 'Just now',
    readTime: '14 min read',
    image: '',
    likes_count: 98420,
    shares_count: 14290,
  },
  {
    id: 'wc-s2',
    slug: 'worst-case-single-letter',
    sport: 'Cricket',
    category: 'B',
    title: 'X',
    summary: 'Single-character headline and team code verification.',
    author: 'J',
    publishedAt: '1m',
    readTime: '1 min read',
    image: 'https://invalid-broken-domain.example.com/404.jpg',
    likes_count: 1,
    shares_count: 0,
  },
];
