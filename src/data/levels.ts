import { FounderId, VillainId } from './characters';

export interface LevelConfig {
  level: number;
  founderId: FounderId;
  villainId: VillainId;
  maxPoints: number;
  playerMaxHp: number;
  enemyMaxHp: number;
  timerSeconds: number;
  aiAggression: number; // 0.0 to 1.0
  enemySpeed: number;
  enemyDamageMultiplier: number;
  jarMessage: string;
  arenaSubtitle: string;
}

export const LEVELS: LevelConfig[] = [
  {
    level: 1,
    founderId: 'mark',
    villainId: 'hitler',
    maxPoints: 1000,
    playerMaxHp: 120,
    enemyMaxHp: 100,
    timerSeconds: 60,
    aiAggression: 0.42,
    enemySpeed: 145,
    enemyDamageMultiplier: 0.85,
    jarMessage: "IT'S A JAM!",
    arenaSubtitle: 'Level 1 · Opening Clash',
  },
  {
    level: 2,
    founderId: 'jeff',
    villainId: 'kim',
    maxPoints: 1500,
    playerMaxHp: 120,
    enemyMaxHp: 125,
    timerSeconds: 60,
    aiAggression: 0.54,
    enemySpeed: 165,
    enemyDamageMultiplier: 0.95,
    jarMessage: 'ANOTHER ONE JAMMED!',
    arenaSubtitle: 'Level 2 · Orbital Showdown',
  },
  {
    level: 3,
    founderId: 'mukesh',
    villainId: 'mallya',
    maxPoints: 2000,
    playerMaxHp: 125,
    enemyMaxHp: 145,
    timerSeconds: 60,
    aiAggression: 0.65,
    enemySpeed: 185,
    enemyDamageMultiplier: 1.05,
    jarMessage: 'KEEP JAMMING!',
    arenaSubtitle: 'Level 3 · Tycoon Takedown',
  },
  {
    level: 4,
    founderId: 'jensen',
    villainId: 'doom',
    maxPoints: 2500,
    playerMaxHp: 130,
    enemyMaxHp: 170,
    timerSeconds: 60,
    aiAggression: 0.74,
    enemySpeed: 195,
    enemyDamageMultiplier: 1.15,
    jarMessage: 'PURE JAM POWER!',
    arenaSubtitle: 'Level 4 · Silicon Clash',
  },
  {
    level: 5,
    founderId: 'elon',
    villainId: 'trump',
    maxPoints: 3000,
    playerMaxHp: 135,
    enemyMaxHp: 205,
    timerSeconds: 60,
    aiAggression: 0.85,
    enemySpeed: 215,
    enemyDamageMultiplier: 1.25,
    jarMessage: 'TOTAL JAM VICTORY!',
    arenaSubtitle: 'Level 5 · Championship Finale',
  },
];

export function getLevelConfig(levelNumber: number): LevelConfig {
  const index = Math.max(0, Math.min(LEVELS.length - 1, levelNumber - 1));
  return LEVELS[index];
}
