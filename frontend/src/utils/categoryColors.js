import { shortenCategory } from './formatters';

const CATEGORY_PALETTE = {
  team: {
    pillBg: 'rgba(16, 185, 129, 0.92)',
    pillText: '#052e16',
    accent: '#34d399',
    cardBg: 'linear-gradient(160deg, rgba(16, 185, 129, 0.14) 0%, rgba(18, 24, 58, 0.78) 60%)',
    border: 'rgba(52, 211, 153, 0.34)',
  },
  combat: {
    pillBg: 'rgba(239, 68, 68, 0.92)',
    pillText: '#ffffff',
    accent: '#f87171',
    cardBg: 'linear-gradient(160deg, rgba(239, 68, 68, 0.14) 0%, rgba(18, 24, 58, 0.78) 60%)',
    border: 'rgba(248, 113, 113, 0.34)',
  },
  racquet: {
    pillBg: 'rgba(245, 158, 11, 0.94)',
    pillText: '#271400',
    accent: '#fbbf24',
    cardBg: 'linear-gradient(160deg, rgba(245, 158, 11, 0.14) 0%, rgba(18, 24, 58, 0.78) 60%)',
    border: 'rgba(251, 191, 36, 0.34)',
  },
  athletics: {
    pillBg: 'rgba(255, 106, 43, 0.94)',
    pillText: '#ffffff',
    accent: '#ff8a57',
    cardBg: 'linear-gradient(160deg, rgba(255, 106, 43, 0.15) 0%, rgba(18, 24, 58, 0.78) 60%)',
    border: 'rgba(255, 106, 43, 0.36)',
  },
  winter: {
    pillBg: 'rgba(56, 189, 248, 0.94)',
    pillText: '#082f49',
    accent: '#7dd3fc',
    cardBg: 'linear-gradient(160deg, rgba(56, 189, 248, 0.16) 0%, rgba(18, 24, 58, 0.78) 60%)',
    border: 'rgba(125, 211, 252, 0.36)',
  },
  aquatic: {
    pillBg: 'rgba(6, 182, 212, 0.94)',
    pillText: '#083344',
    accent: '#22d3ee',
    cardBg: 'linear-gradient(160deg, rgba(6, 182, 212, 0.15) 0%, rgba(18, 24, 58, 0.78) 60%)',
    border: 'rgba(34, 211, 238, 0.35)',
  },
  board: {
    pillBg: 'rgba(168, 85, 247, 0.92)',
    pillText: '#ffffff',
    accent: '#c084fc',
    cardBg: 'linear-gradient(160deg, rgba(168, 85, 247, 0.15) 0%, rgba(18, 24, 58, 0.78) 60%)',
    border: 'rgba(192, 132, 252, 0.35)',
  },
  traditional: {
    pillBg: 'rgba(234, 179, 8, 0.94)',
    pillText: '#261800',
    accent: '#facc15',
    cardBg: 'linear-gradient(160deg, rgba(234, 179, 8, 0.14) 0%, rgba(18, 24, 58, 0.78) 60%)',
    border: 'rgba(250, 204, 21, 0.34)',
  },
  precision: {
    pillBg: 'rgba(236, 72, 153, 0.92)',
    pillText: '#ffffff',
    accent: '#f472b6',
    cardBg: 'linear-gradient(160deg, rgba(236, 72, 153, 0.14) 0%, rgba(18, 24, 58, 0.78) 60%)',
    border: 'rgba(244, 114, 182, 0.34)',
  },
  extreme: {
    pillBg: 'rgba(132, 204, 22, 0.94)',
    pillText: '#1a2e05',
    accent: '#a3e635',
    cardBg: 'linear-gradient(160deg, rgba(132, 204, 22, 0.14) 0%, rgba(18, 24, 58, 0.78) 60%)',
    border: 'rgba(163, 230, 53, 0.34)',
  },
  equestrian: {
    pillBg: 'rgba(249, 115, 22, 0.94)',
    pillText: '#ffffff',
    accent: '#fb923c',
    cardBg: 'linear-gradient(160deg, rgba(249, 115, 22, 0.14) 0%, rgba(18, 24, 58, 0.78) 60%)',
    border: 'rgba(251, 146, 60, 0.34)',
  },
};

const PALETTE_KEYS = Object.keys(CATEGORY_PALETTE);

export function getCategoryTheme(category) {
  const label = shortenCategory(category) || category || 'World Game';
  const lower = label.toLowerCase();

  if (lower.includes('team') || lower.includes('ball') || lower.includes('invasion')) {
    return { label, ...CATEGORY_PALETTE.team };
  }
  if (lower.includes('combat') || lower.includes('martial')) {
    return { label, ...CATEGORY_PALETTE.combat };
  }
  if (lower.includes('racquet') || lower.includes('paddle')) {
    return { label, ...CATEGORY_PALETTE.racquet };
  }
  if (lower.includes('track') || lower.includes('athletic') || lower.includes('gymnastic')) {
    return { label, ...CATEGORY_PALETTE.athletics };
  }
  if (lower.includes('winter') || lower.includes('ice') || lower.includes('snow')) {
    return { label, ...CATEGORY_PALETTE.winter };
  }
  if (lower.includes('water') || lower.includes('aquatic')) {
    return { label, ...CATEGORY_PALETTE.aquatic };
  }
  if (lower.includes('board') || lower.includes('mind') || lower.includes('tabletop') || lower.includes('strategy')) {
    return { label, ...CATEGORY_PALETTE.board };
  }
  if (lower.includes('traditional') || lower.includes('indigenous') || lower.includes('folk')) {
    return { label, ...CATEGORY_PALETTE.traditional };
  }
  if (lower.includes('precision') || lower.includes('target')) {
    return { label, ...CATEGORY_PALETTE.precision };
  }
  if (lower.includes('extreme') || lower.includes('adventure')) {
    return { label, ...CATEGORY_PALETTE.extreme };
  }
  if (lower.includes('equestrian') || lower.includes('animal')) {
    return { label, ...CATEGORY_PALETTE.equestrian };
  }

  let hash = 0;
  for (let i = 0; i < lower.length; i++) hash = (hash * 31 + lower.charCodeAt(i)) >>> 0;
  const fallbackKey = PALETTE_KEYS[hash % PALETTE_KEYS.length];
  return { label, ...CATEGORY_PALETTE[fallbackKey] };
}
