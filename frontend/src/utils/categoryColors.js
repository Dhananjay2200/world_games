import { shortenCategory } from './formatters';

/* Violet & Volt-based family + harmonised secondary hues */
const CATEGORY_PALETTE = {
  violet: {
    pillBg: 'rgba(124, 58, 237, 0.92)',
    pillText: '#ffffff',
    accent: '#A78BFA',
    cardBg: 'linear-gradient(160deg, rgba(124, 58, 237, 0.14) 0%, var(--wg-surface) 65%)',
    border: 'rgba(124, 58, 237, 0.36)',
  },
  volt: {
    pillBg: 'rgba(163, 230, 53, 0.95)',
    pillText: '#0B0E17',
    accent: '#A3E635',
    cardBg: 'linear-gradient(160deg, rgba(163, 230, 53, 0.12) 0%, var(--wg-surface) 65%)',
    border: 'rgba(163, 230, 53, 0.34)',
  },
  cyan: {
    pillBg: 'rgba(56, 189, 248, 0.92)',
    pillText: '#0B0E17',
    accent: '#38BDF8',
    cardBg: 'linear-gradient(160deg, rgba(56, 189, 248, 0.12) 0%, var(--wg-surface) 65%)',
    border: 'rgba(56, 189, 248, 0.32)',
  },
  indigo: {
    pillBg: 'rgba(99, 102, 241, 0.92)',
    pillText: '#ffffff',
    accent: '#818CF8',
    cardBg: 'linear-gradient(160deg, rgba(99, 102, 241, 0.14) 0%, var(--wg-surface) 65%)',
    border: 'rgba(99, 102, 241, 0.34)',
  },
  teal: {
    pillBg: 'rgba(45, 212, 191, 0.92)',
    pillText: '#0B0E17',
    accent: '#2DD4BF',
    cardBg: 'linear-gradient(160deg, rgba(45, 212, 191, 0.12) 0%, var(--wg-surface) 65%)',
    border: 'rgba(45, 212, 191, 0.32)',
  },
  magenta: {
    pillBg: 'rgba(217, 70, 239, 0.92)',
    pillText: '#ffffff',
    accent: '#E879F9',
    cardBg: 'linear-gradient(160deg, rgba(217, 70, 239, 0.12) 0%, var(--wg-surface) 65%)',
    border: 'rgba(217, 70, 239, 0.32)',
  },
  slateBlue: {
    pillBg: 'rgba(139, 92, 246, 0.92)',
    pillText: '#ffffff',
    accent: '#C4B5FD',
    cardBg: 'linear-gradient(160deg, rgba(139, 92, 246, 0.14) 0%, var(--wg-surface) 65%)',
    border: 'rgba(139, 92, 246, 0.34)',
  },
};

const PALETTE_KEYS = Object.keys(CATEGORY_PALETTE);

export function getCategoryTheme(category) {
  const label = shortenCategory(category) || category || 'World Game';
  const lower = label.toLowerCase();

  if (lower.includes('team') || lower.includes('ball') || lower.includes('invasion')) {
    return { label, ...CATEGORY_PALETTE.volt };
  }
  if (lower.includes('combat') || lower.includes('martial')) {
    return { label, ...CATEGORY_PALETTE.magenta };
  }
  if (lower.includes('racquet') || lower.includes('paddle')) {
    return { label, ...CATEGORY_PALETTE.cyan };
  }
  if (lower.includes('track') || lower.includes('athletic') || lower.includes('gymnastic')) {
    return { label, ...CATEGORY_PALETTE.violet };
  }
  if (lower.includes('winter') || lower.includes('ice')) {
    return { label, ...CATEGORY_PALETTE.indigo };
  }
  if (lower.includes('aquatic') || lower.includes('water')) {
    return { label, ...CATEGORY_PALETTE.teal };
  }
  if (lower.includes('board') || lower.includes('mind') || lower.includes('strategy')) {
    return { label, ...CATEGORY_PALETTE.slateBlue };
  }

  let hash = 0;
  for (let i = 0; i < label.length; i += 1) {
    hash = (hash * 31 + label.charCodeAt(i)) % 997;
  }
  const key = PALETTE_KEYS[hash % PALETTE_KEYS.length];
  return { label, ...CATEGORY_PALETTE[key] };
}
