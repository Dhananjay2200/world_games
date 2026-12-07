export const SPORTS = ['Football', 'Cricket', 'Basketball', 'Tennis', 'Athletics'];

export const STADIUM_LAYERS = {
  sky: 'https://images.unsplash.com/photo-1522778119026-d647f0596c20?auto=format&fit=crop&w=1600&q=80',
  crowd: 'https://images.unsplash.com/photo-1489944440615-453fc2b6a9a9?auto=format&fit=crop&w=1600&q=80',
};

export const HERO_MATCHES = {
  Football: {
    competition: 'Champions Night · Matchday 6',
    home: { code: 'LIV', name: 'Liverpool', score: 2 },
    away: { code: 'INT', name: 'Inter Milan', score: 1 },
    minute: "78'",
    headline: 'Floodlights over Anfield as high press decides the knockout',
    cta: 'Open Match Center',
  },
  Cricket: {
    competition: 'World Test Series · Day 4',
    home: { code: 'IND', name: 'India', score: 342 },
    away: { code: 'AUS', name: 'Australia', score: 318 },
    minute: 'OV 84.3',
    headline: 'Reverse swing under evening lights turns the fourth innings',
    cta: 'Follow Ball-by-Ball',
  },
  Basketball: {
    competition: 'Pro Hardwood · Q4',
    home: { code: 'BOS', name: 'Boston', score: 108 },
    away: { code: 'DEN', name: 'Denver', score: 104 },
    minute: '02:14',
    headline: 'Corner spacing and switch defense seal a fourth-quarter run',
    cta: 'View Shot Chart',
  },
  Tennis: {
    competition: 'Grand Slam Night Session · Set 4',
    home: { code: 'ALC', name: 'C. Alcaraz', score: 6 },
    away: { code: 'SIN', name: 'J. Sinner', score: 5 },
    minute: 'SET 4',
    headline: 'Drop-shot discipline breaks serve under the center court roof',
    cta: 'Inspect Rally Stats',
  },
  Athletics: {
    competition: 'Diamond Track · Final',
    home: { code: '100M', name: 'Men Final', score: 9 },
    away: { code: 'WR', name: 'Meet Pace', score: 8 },
    minute: 'LIVE',
    headline: 'Reaction time out of blocks sets a new meeting record',
    cta: 'View Split Times',
  },
};

export const LIVE_SCORES = [
  { id: 'm1', sport: 'Football', league: 'UCL', home: 'ARS', away: 'BAY', homeScore: 3, awayScore: 2, status: "84'", live: true },
  { id: 'm2', sport: 'Cricket', league: 'T20I', home: 'ENG', away: 'SA', homeScore: 189, awayScore: 174, status: '18.2 OV', live: true },
  { id: 'm3', sport: 'Basketball', league: 'NBA', home: 'LAL', away: 'GSW', homeScore: 112, awayScore: 109, status: 'Q4 01:40', live: true },
  { id: 'm4', sport: 'Tennis', league: 'ATP', home: 'MED', away: 'ZVE', homeScore: 2, awayScore: 1, status: 'FINAL', live: false },
  { id: 'm5', sport: 'Football', league: 'EPL', home: 'MCI', away: 'CHE', homeScore: 1, awayScore: 1, status: "61'", live: true },
  { id: 'm6', sport: 'Cricket', league: 'ODI', home: 'NZ', away: 'PAK', homeScore: 284, awayScore: 281, status: 'FINAL', live: false },
];

export const SAMPLE_STORIES = [
  {
    id: 1,
    slug: 'high-press-triggers-night-football',
    sport: 'Football',
    category: 'Tactical Analysis',
    title: 'How Asymmetric Wingback Traps Broke a Five-Back Block in Transition',
    summary: 'Tracking line-breaking passes in the half-spaces shows why two-pass counter-presses outperformed patient circulation under wet turf.',
    author: 'R. Menon',
    publishedAt: '14 min ago',
    readTime: '6 min read',
    image: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1400&q=80',
    likes_count: 184,
    shares_count: 42,
  },
  {
    id: 2,
    slug: 'seam-presentation-fourth-innings-test',
    sport: 'Cricket',
    category: 'Bowling Biomechanics',
    title: 'Wobble-Seam Release Angles Under Floodlights: Why Batters Misread Late Movement',
    summary: 'Hawk-Eye release clusters reveal a 4-degree seam tilt shift after the 60th over that doubled outside-edge false shots.',
    author: 'A. Deshmukh',
    publishedAt: '1 hr ago',
    readTime: '5 min read',
    image: 'https://images.unsplash.com/photo-1531415074968-036ba1b575da?auto=format&fit=crop&w=1000&q=80',
    likes_count: 129,
    shares_count: 31,
  },
  {
    id: 3,
    slug: 'corner-three-gravity-playoffs',
    sport: 'Basketball',
    category: 'Court Spacing',
    title: 'Empty-Corner Spain Pick-and-Rolls Are Forcing Help Defenders Into Impossible Rotations',
    summary: 'Weak-side taggers are surrendering either rim finishes or 41% corner looks when ball-handlers snake the screen.',
    author: 'T. Brooks',
    publishedAt: '2 hrs ago',
    readTime: '4 min read',
    image: 'https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=1000&q=80',
    likes_count: 96,
    shares_count: 19,
  },
  {
    id: 4,
    slug: 'hardcourt-first-strike-returns',
    sport: 'Tennis',
    category: 'Serve & Return',
    title: 'Standing Two Meters Inside the Baseline on Second Serves Cuts Rally Length in Half',
    summary: 'Top-eight returners have shifted contact points forward by 65cm on hard courts to neutralize kick serves.',
    author: 'C. Laurent',
    publishedAt: '3 hrs ago',
    readTime: '5 min read',
    image: 'https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0?auto=format&fit=crop&w=1000&q=80',
    likes_count: 74,
    shares_count: 15,
  },
];

export const STANDINGS_BY_SPORT = {
  Football: [
    { pos: 1, team: 'Liverpool', played: 18, won: 14, diff: '+26', pts: 44 },
    { pos: 2, team: 'Arsenal', played: 18, won: 13, diff: '+22', pts: 41 },
    { pos: 3, team: 'Inter Milan', played: 18, won: 12, diff: '+19', pts: 39 },
    { pos: 4, team: 'Manchester City', played: 18, won: 11, diff: '+16', pts: 37 },
  ],
  Cricket: [
    { pos: 1, team: 'India', played: 12, won: 9, diff: '+1.18', pts: 18 },
    { pos: 2, team: 'Australia', played: 12, won: 8, diff: '+0.84', pts: 16 },
    { pos: 3, team: 'South Africa', played: 12, won: 7, diff: '+0.49', pts: 14 },
    { pos: 4, team: 'England', played: 12, won: 6, diff: '+0.12', pts: 12 },
  ],
  Basketball: [
    { pos: 1, team: 'Boston Celtics', played: 24, won: 20, diff: '+9.4', pts: 40 },
    { pos: 2, team: 'Oklahoma City', played: 24, won: 18, diff: '+8.1', pts: 36 },
    { pos: 3, team: 'Denver Nuggets', played: 24, won: 17, diff: '+5.6', pts: 34 },
    { pos: 4, team: 'Golden State', played: 24, won: 15, diff: '+3.9', pts: 30 },
  ],
  Tennis: [
    { pos: 1, team: 'J. Sinner', played: 16, won: 14, diff: '+28 sets', pts: 10840 },
    { pos: 2, team: 'C. Alcaraz', played: 16, won: 13, diff: '+24 sets', pts: 9420 },
    { pos: 3, team: 'A. Zverev', played: 16, won: 11, diff: '+15 sets', pts: 7815 },
    { pos: 4, team: 'D. Medvedev', played: 16, won: 10, diff: '+12 sets', pts: 6940 },
  ],
  Athletics: [
    { pos: 1, team: 'K. Thompson', played: 8, won: 6, diff: '9.77s', pts: 48 },
    { pos: 2, team: 'N. Lyles', played: 8, won: 5, diff: '9.79s', pts: 44 },
    { pos: 3, team: 'F. Kerley', played: 8, won: 4, diff: '9.81s', pts: 38 },
    { pos: 4, team: 'L. Tebogo', played: 8, won: 4, diff: '9.86s', pts: 36 },
  ],
};

export const FIXTURES_BY_SPORT = {
  Football: [
    { id: 'f1', match: 'Real Madrid vs Barcelona', time: '20:30 IST', venue: 'Santiago Bernabeu' },
    { id: 'f2', match: 'AC Milan vs Juventus', time: '22:45 IST', venue: 'San Siro' },
    { id: 'f3', match: 'PSG vs Marseille', time: '01:15 IST', venue: 'Parc des Princes' },
  ],
  Cricket: [
    { id: 'c1', match: 'India vs England · 2nd Test', time: '09:30 IST', venue: 'Wankhede, Mumbai' },
    { id: 'c2', match: 'Australia vs New Zealand', time: '14:00 IST', venue: 'MCG, Melbourne' },
    { id: 'c3', match: 'South Africa vs Sri Lanka', time: '17:30 IST', venue: 'Newlands, Cape Town' },
  ],
  Basketball: [
    { id: 'b1', match: 'Knicks vs Heat', time: '06:00 IST', venue: 'Madison Square Garden' },
    { id: 'b2', match: 'Suns vs Mavericks', time: '08:30 IST', venue: 'Footprint Center' },
    { id: 'b3', match: 'Bucks vs 76ers', time: '07:00 IST', venue: 'Fiserv Forum' },
  ],
  Tennis: [
    { id: 't1', match: 'Swiatek vs Sabalenka', time: '19:00 IST', venue: 'Rod Laver Arena' },
    { id: 't2', match: 'Gauff vs Rybakina', time: '21:30 IST', venue: 'Margaret Court' },
  ],
  Athletics: [
    { id: 'a1', match: '4x100m Relay Finals', time: '23:10 IST', venue: 'Zurich Letzigrund' },
    { id: 'a2', match: 'Men Javelin Throw', time: '23:45 IST', venue: 'Zurich Letzigrund' },
  ],
};

export const PLAYER_SPOTLIGHT = {
  name: 'Kylian Moreau',
  role: 'Forward · Matchday MVP',
  jersey: '09',
  club: 'Paris / National XI',
  quote: '3.4 expected threat created per 90 across his last five floodlit knockouts.',
  stats: [
    { label: 'Goals', value: '14' },
    { label: 'xG / 90', value: '0.86' },
    { label: 'Top Sprint', value: '36.2 km/h' },
  ],
  image: 'https://images.unsplash.com/photo-1517466787929-bc90951d0974?auto=format&fit=crop&w=900&q=80',
};

export const HIGHLIGHTS = [
  {
    id: 'h1',
    title: 'Every Angle: 89th-Minute Top-Corner Free Kick',
    duration: '03:18',
    sport: 'Football',
    image: 'https://images.unsplash.com/photo-1431324155629-1a6deb1dec8d?auto=format&fit=crop&w=900&q=80',
  },
  {
    id: 'h2',
    title: 'Unplayable Yorking Spell in the Death Overs',
    duration: '04:05',
    sport: 'Cricket',
    image: 'https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?auto=format&fit=crop&w=900&q=80',
  },
  {
    id: 'h3',
    title: 'Buzzer-Beating Step-Back From Deep',
    duration: '02:42',
    sport: 'Basketball',
    image: 'https://images.unsplash.com/photo-1519861531473-9200262188bf?auto=format&fit=crop&w=900&q=80',
  },
  {
    id: 'h4',
    title: '38-Shot Tiebreak Rally on Center Court',
    duration: '03:51',
    sport: 'Tennis',
    image: 'https://images.unsplash.com/photo-1622279457486-62dcc4a431d6?auto=format&fit=crop&w=900&q=80',
  },
];

export const PHOTO_CREDITS =
  'Photography licensed via Unsplash (stadiums, pitches, courts, and match action).';
