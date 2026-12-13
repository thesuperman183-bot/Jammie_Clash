export type CardRarity = 'None' | 'Common' | 'Normal' | 'Unique' | 'Rare' | 'Legendary';

export interface LevelScoreBreakdown {
  level: number;
  maxPoints: number;
  attackPoints: number;
  defeatBonus: number;
  performanceBonus: number;
  total: number;
}

export const MAX_TOTAL_SCORE = 10000;

export const LEVEL_MAX_POINTS: Record<number, number> = {
  1: 1000,
  2: 1500,
  3: 2000,
  4: 2500,
  5: 3000,
};

/**
 * Rarity & Power Card Rules based strictly on highestCompletedLevel (0..5):
 * - 0 (Lose Level 1)             -> No Power Card ('None')
 * - 1 (Complete Lv 1, lose Lv 2) -> Mark Zuckerberg — 'Common'
 * - 2 (Complete Lv 2, lose Lv 3) -> Jeff Bezos — 'Normal'
 * - 3 (Complete Lv 3, lose Lv 4) -> Mukesh Ambani — 'Unique'
 * - 4 (Complete Lv 4, lose Lv 5) -> Jensen Huang — 'Rare'
 * - 5 (Complete all 5 levels)    -> Elon Musk — 'Legendary'
 */
export function calculateCardRarity(
  highestCompletedLevel: number,
  villainsDefeated?: number,
  wonAll?: boolean
): CardRarity {
  const completed = Math.max(
    0,
    Math.min(5, Math.floor(typeof villainsDefeated === 'number' ? Math.max(highestCompletedLevel, 0) : highestCompletedLevel))
  );

  if (completed >= 5 && (wonAll === undefined || wonAll)) {
    return 'Legendary';
  }
  if (completed <= 0) {
    return 'None';
  }
  if (completed === 1) {
    return 'Common';
  }
  if (completed === 2) {
    return 'Normal';
  }
  if (completed === 3) {
    return 'Unique';
  }
  return 'Rare';
}

export interface PowerCardResolution {
  hasCard: boolean;
  completedLevel: number;
  rarity: CardRarity;
  founderId: 'mark' | 'jeff' | 'mukesh' | 'jensen' | 'elon';
}

export function resolvePowerCardOutcome(highestCompletedLevel: number): PowerCardResolution {
  const completed = Math.max(0, Math.min(5, Math.floor(highestCompletedLevel)));
  switch (completed) {
    case 0:
      return { hasCard: false, completedLevel: 0, rarity: 'None', founderId: 'mark' };
    case 1:
      return { hasCard: true, completedLevel: 1, rarity: 'Common', founderId: 'mark' };
    case 2:
      return { hasCard: true, completedLevel: 2, rarity: 'Normal', founderId: 'jeff' };
    case 3:
      return { hasCard: true, completedLevel: 3, rarity: 'Unique', founderId: 'mukesh' };
    case 4:
      return { hasCard: true, completedLevel: 4, rarity: 'Rare', founderId: 'jensen' };
    default:
      return { hasCard: true, completedLevel: 5, rarity: 'Legendary', founderId: 'elon' };
  }
}

export interface RarityStyle {
  label: string;
  badgeBg: string;
  badgeText: string;
  borderGlow: string;
  accentHex: string;
  description: string;
}

export const RARITY_STYLES: Record<CardRarity, RarityStyle> = {
  None: {
    label: 'No Card',
    badgeBg: '#3D151B',
    badgeText: '#F8B4BD',
    borderGlow: 'rgba(124, 16, 30, 0.35)',
    accentHex: '#9E3A47',
    description: 'Defeat Level 1 to unlock your first Power Card!',
  },
  Common: {
    label: 'COMMON',
    badgeBg: '#64748B',
    badgeText: '#F8FAFC',
    borderGlow: 'rgba(148, 163, 184, 0.5)',
    accentHex: '#94A3B8',
    description: 'Completed Level 1 · 1 Villain Jammed',
  },
  Normal: {
    label: 'NORMAL',
    badgeBg: '#10B981',
    badgeText: '#ECFDF5',
    borderGlow: 'rgba(16, 185, 129, 0.5)',
    accentHex: '#10B981',
    description: 'Completed Level 2 · 2 Villains Jammed',
  },
  Unique: {
    label: 'UNIQUE',
    badgeBg: '#3B82F6',
    badgeText: '#EFF6FF',
    borderGlow: 'rgba(59, 130, 246, 0.55)',
    accentHex: '#3B82F6',
    description: 'Completed Level 3 · 3 Villains Jammed',
  },
  Rare: {
    label: 'RARE',
    badgeBg: '#A855F7',
    badgeText: '#FAF5FF',
    borderGlow: 'rgba(168, 85, 247, 0.6)',
    accentHex: '#A855F7',
    description: 'Completed Level 4 · 4 Villains Jammed',
  },
  Legendary: {
    label: 'LEGENDARY',
    badgeBg: '#F59E0B',
    badgeText: '#451A03',
    borderGlow: 'rgba(251, 191, 36, 0.85)',
    accentHex: '#FBBF24',
    description: 'Undefeated Champion · All 5 Villains Jammed!',
  },
};

export function computeLevelVictoryScore(params: {
  level: number;
  attackPointsEarned: number;
  playerHpRemaining: number;
  playerMaxHp: number;
  timeRemainingSeconds: number;
  timerMaxSeconds: number;
}): LevelScoreBreakdown {
  const maxPoints = LEVEL_MAX_POINTS[params.level] ?? 1000;
  // Cap attack points to 40% of the level's max points so spamming attacks cannot exceed the cap
  const maxAttackCap = Math.round(maxPoints * 0.4);
  const attackPoints = Math.min(maxAttackCap, Math.max(0, Math.round(params.attackPointsEarned)));

  // Defeating opponent grants 35% base completion bonus
  const defeatBonus = Math.round(maxPoints * 0.35);

  // Remaining 25% is combat performance (HP efficiency + speed)
  const hpRatio = Math.max(0, Math.min(1, params.playerHpRemaining / Math.max(1, params.playerMaxHp)));
  const timeRatio = Math.max(0, Math.min(1, params.timeRemainingSeconds / Math.max(1, params.timerMaxSeconds)));
  const maxPerfCap = maxPoints - maxAttackCap - defeatBonus;
  const performanceBonus = Math.round(maxPerfCap * (hpRatio * 0.65 + timeRatio * 0.35));

  const total = Math.min(maxPoints, attackPoints + defeatBonus + performanceBonus);

  return {
    level: params.level,
    maxPoints,
    attackPoints,
    defeatBonus,
    performanceBonus,
    total,
  };
}
