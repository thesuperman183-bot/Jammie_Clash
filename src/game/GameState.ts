import {
  CardRarity,
  LevelScoreBreakdown,
  MAX_TOTAL_SCORE,
  calculateCardRarity,
} from '../data/scoring';
import { FounderId } from '../data/characters';

export type GameScreen = 'START' | 'FIGHT' | 'JAR_TRANSITION' | 'ENDING_WIN' | 'ENDING_LOSS';

export type LossReason = 'KO' | 'TIMEOUT' | null;

export interface ChallengeInfo {
  challengeId: string;
  challengerName: string;
  targetScore: number;
}

export interface GuestPlayer {
  id: string;
  nickname: string;
}

export interface GameSnapshot {
  screen: GameScreen;
  currentLevel: number;
  highestLevelReached: number;
  highestCompletedLevel: number;
  villainsDefeated: number;
  totalScore: number;
  currentLevelAttackScore: number;
  levelBreakdowns: LevelScoreBreakdown[];
  wonAll: boolean;
  lossReason: LossReason;
  earnedRarity: CardRarity;
  selectedCardFounder: FounderId;
  playerHp: number;
  playerMaxHp: number;
  enemyHp: number;
  enemyMaxHp: number;
  timeRemaining: number;
  specialCharge: number; // 0..100
  playerPhotoDataUrl: string | null;
  challenge: ChallengeInfo | null;
  guestPlayer: GuestPlayer | null;
  lastResultId: string | null;
}

export function createInitialSnapshot(
  challenge: ChallengeInfo | null = null,
  guestPlayer: GuestPlayer | null = null,
  playerPhotoDataUrl: string | null = null
): GameSnapshot {
  return {
    screen: 'START',
    currentLevel: 1,
    highestLevelReached: 1,
    highestCompletedLevel: 0,
    villainsDefeated: 0,
    totalScore: 0,
    currentLevelAttackScore: 0,
    levelBreakdowns: [],
    wonAll: false,
    lossReason: null,
    earnedRarity: 'None',
    selectedCardFounder: 'mark',
    playerHp: 120,
    playerMaxHp: 120,
    enemyHp: 100,
    enemyMaxHp: 100,
    timeRemaining: 60,
    specialCharge: 100,
    playerPhotoDataUrl,
    challenge,
    guestPlayer,
    lastResultId: null,
  };
}

export function deriveRarityFromSnapshot(snap: GameSnapshot): CardRarity {
  return calculateCardRarity(snap.highestCompletedLevel, snap.villainsDefeated, snap.wonAll);
}

export function clampTotalScore(score: number): number {
  return Math.max(0, Math.min(MAX_TOTAL_SCORE, Math.round(score)));
}
