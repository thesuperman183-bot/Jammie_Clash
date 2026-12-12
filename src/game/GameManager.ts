import { useEffect, useState } from 'react';
import { FounderId } from '../data/characters';
import { getLevelConfig } from '../data/levels';
import { resolvePowerCardOutcome } from '../data/scoring';
import { gameApi } from '../services/api';
import {
  ChallengeInfo,
  GameSnapshot,
  LossReason,
  createInitialSnapshot,
} from './GameState';
import { ScoreManager } from './ScoreManager';
import { soundEngine } from './SoundEngine';

type Listener = (snapshot: GameSnapshot) => void;

class GameManager {
  private snapshot: GameSnapshot = createInitialSnapshot();
  private listeners: Set<Listener> = new Set();
  private scoreManager = new ScoreManager();
  private levelOutcomeLocked = false;

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.snapshot);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const next = { ...this.snapshot };
    this.listeners.forEach((fn) => fn(next));
  }

  public getSnapshot(): GameSnapshot {
    return this.snapshot;
  }

  public async initializeSession(challengeParam?: {
    challengeId?: string | null;
    challengerName?: string | null;
    targetScore?: number | null;
  }): Promise<void> {
    const guest = await gameApi.ensureGuestPlayer();
    let challenge: ChallengeInfo | null = null;

    if (challengeParam?.challengeId) {
      const remote = await gameApi.getChallenge(challengeParam.challengeId);
      if (remote) {
        challenge = {
          challengeId: remote.id,
          challengerName: remote.challengerName,
          targetScore: remote.targetScore,
        };
      }
    }
    if (!challenge && challengeParam?.challengerName && challengeParam?.targetScore) {
      challenge = {
        challengeId: challengeParam.challengeId || 'direct',
        challengerName: challengeParam.challengerName,
        targetScore: challengeParam.targetScore,
      };
    }

    this.snapshot = {
      ...this.snapshot,
      guestPlayer: guest,
      challenge,
    };
    this.emit();
  }

  public startNewGame(): void {
    soundEngine.playClick();
    this.scoreManager.reset();
    this.scoreManager.startLevel();
    this.levelOutcomeLocked = false;

    const lvl1 = getLevelConfig(1);
    this.snapshot = {
      ...createInitialSnapshot(
        this.snapshot.challenge,
        this.snapshot.guestPlayer,
        this.snapshot.playerPhotoDataUrl
      ),
      screen: 'FIGHT',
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
      selectedCardFounder: lvl1.founderId,
      playerHp: lvl1.playerMaxHp,
      playerMaxHp: lvl1.playerMaxHp,
      enemyHp: lvl1.enemyMaxHp,
      enemyMaxHp: lvl1.enemyMaxHp,
      timeRemaining: lvl1.timerSeconds,
      specialCharge: 100,
      lastResultId: null,
    };
    this.emit();
  }

  public updateCombatHud(params: {
    playerHp: number;
    enemyHp: number;
    timeRemaining: number;
    specialCharge: number;
  }): void {
    if (this.snapshot.screen !== 'FIGHT') return;
    this.snapshot = {
      ...this.snapshot,
      playerHp: Math.max(0, Math.round(params.playerHp)),
      enemyHp: Math.max(0, Math.round(params.enemyHp)),
      timeRemaining: Math.max(0, Math.ceil(params.timeRemaining)),
      specialCharge: Math.max(0, Math.min(100, Math.round(params.specialCharge))),
    };
    this.emit();
  }

  public recordPlayerHit(damageDealt: number, isSpecial: boolean): void {
    if (this.snapshot.screen !== 'FIGHT' || this.levelOutcomeLocked) return;
    this.scoreManager.recordAttackHit(this.snapshot.currentLevel, damageDealt, isSpecial);
    this.snapshot = {
      ...this.snapshot,
      totalScore: this.scoreManager.getTotalScore(),
      currentLevelAttackScore: this.scoreManager.getCurrentLevelAttackPoints(),
    };
    this.emit();
  }

  /**
   * Guarded by levelOutcomeLocked so defeating an opponent can never fire multiple transitions.
   * highestCompletedLevel is updated ONLY here upon actual villain defeat.
   */
  public handleLevelVictory(playerHpRemaining: number, timeRemainingSeconds: number): boolean {
    if (this.snapshot.screen !== 'FIGHT' || this.levelOutcomeLocked) {
      return false;
    }
    this.levelOutcomeLocked = true;

    const lvlConfig = getLevelConfig(this.snapshot.currentLevel);
    this.scoreManager.finalizeLevelVictory({
      level: lvlConfig.level,
      playerHpRemaining,
      playerMaxHp: lvlConfig.playerMaxHp,
      timeRemainingSeconds,
      timerMaxSeconds: lvlConfig.timerSeconds,
    });

    const newCompletedLevel = Math.max(this.snapshot.highestCompletedLevel, lvlConfig.level);
    const newVillainsDefeated = Math.max(this.snapshot.villainsDefeated, lvlConfig.level);
    const wonAll = newCompletedLevel >= 5;
    const cardOutcome = resolvePowerCardOutcome(newCompletedLevel);

    this.snapshot = {
      ...this.snapshot,
      screen: 'JAR_TRANSITION',
      enemyHp: 0,
      playerHp: Math.max(1, Math.round(playerHpRemaining)),
      timeRemaining: Math.max(0, Math.ceil(timeRemainingSeconds)),
      highestCompletedLevel: newCompletedLevel,
      villainsDefeated: newVillainsDefeated,
      totalScore: this.scoreManager.getTotalScore(),
      currentLevelAttackScore: 0,
      levelBreakdowns: this.scoreManager.getBreakdowns(),
      wonAll,
      earnedRarity: cardOutcome.rarity,
      selectedCardFounder: cardOutcome.founderId,
    };
    this.emit();
    return true;
  }

  public advanceAfterJarTransition(): void {
    if (this.snapshot.screen !== 'JAR_TRANSITION') return;

    if (this.snapshot.highestCompletedLevel >= 5 || this.snapshot.wonAll) {
      const cardOutcome = resolvePowerCardOutcome(5);
      this.snapshot = {
        ...this.snapshot,
        screen: 'ENDING_WIN',
        wonAll: true,
        highestLevelReached: 5,
        highestCompletedLevel: 5,
        villainsDefeated: 5,
        earnedRarity: cardOutcome.rarity,
        selectedCardFounder: cardOutcome.founderId,
      };
      this.emit();
      void this.persistResult();
      return;
    }

    const nextLevelNum = this.snapshot.currentLevel + 1;
    const nextConfig = getLevelConfig(nextLevelNum);
    this.scoreManager.startLevel();
    this.levelOutcomeLocked = false;

    // Note: Do NOT update highestCompletedLevel or Power Card founder/rarity when starting nextLevelNum.
    this.snapshot = {
      ...this.snapshot,
      screen: 'FIGHT',
      currentLevel: nextLevelNum,
      highestLevelReached: Math.max(this.snapshot.highestLevelReached, nextLevelNum),
      currentLevelAttackScore: 0,
      playerHp: nextConfig.playerMaxHp,
      playerMaxHp: nextConfig.playerMaxHp,
      enemyHp: nextConfig.enemyMaxHp,
      enemyMaxHp: nextConfig.enemyMaxHp,
      timeRemaining: nextConfig.timerSeconds,
      specialCharge: 100,
    };
    this.emit();
  }

  /**
   * When the player loses, the Power Card MUST represent highestCompletedLevel
   * (last successfully completed level), NOT currentLevel where they lost.
   */
  public handleLevelDefeat(reason: Exclude<LossReason, null>, playerHp: number, enemyHp: number): boolean {
    if (this.snapshot.screen !== 'FIGHT' || this.levelOutcomeLocked) {
      return false;
    }
    this.levelOutcomeLocked = true;
    soundEngine.playDefeat();

    const cardOutcome = resolvePowerCardOutcome(this.snapshot.highestCompletedLevel);

    this.snapshot = {
      ...this.snapshot,
      screen: 'ENDING_LOSS',
      playerHp: Math.max(0, Math.round(playerHp)),
      enemyHp: Math.max(0, Math.round(enemyHp)),
      lossReason: reason,
      wonAll: false,
      earnedRarity: cardOutcome.rarity,
      selectedCardFounder: cardOutcome.founderId,
    };
    this.emit();
    void this.persistResult();
    return true;
  }

  private async persistResult(): Promise<void> {
    const guest = this.snapshot.guestPlayer || (await gameApi.ensureGuestPlayer());
    const cardOutcome = resolvePowerCardOutcome(this.snapshot.highestCompletedLevel);
    const saved = await gameApi.saveResult({
      playerId: guest.id,
      playerName: guest.nickname,
      totalScore: this.snapshot.totalScore,
      levelReached: this.snapshot.highestLevelReached,
      highestCompletedLevel: this.snapshot.highestCompletedLevel,
      villainsDefeated: this.snapshot.villainsDefeated,
      wonAll: this.snapshot.wonAll,
      rarity: cardOutcome.rarity,
      founderId: this.snapshot.highestCompletedLevel > 0 ? this.snapshot.selectedCardFounder : cardOutcome.founderId,
      challengeId: this.snapshot.challenge?.challengeId || null,
    });
    this.snapshot = {
      ...this.snapshot,
      guestPlayer: guest,
      lastResultId: saved.id,
    };
    this.emit();
  }

  public setPlayerPhoto(dataUrl: string | null): void {
    this.snapshot = {
      ...this.snapshot,
      playerPhotoDataUrl: dataUrl,
    };
    this.emit();
  }

  public setSelectedCardFounder(founderId: FounderId): void {
    this.snapshot = {
      ...this.snapshot,
      selectedCardFounder: founderId,
    };
    this.emit();
  }

  public setPlayerNickname(nickname: string): void {
    const trimmed = nickname.trim() || 'Jammer';
    const currentGuest = this.snapshot.guestPlayer;
    if (currentGuest) {
      const updated = { ...currentGuest, nickname: trimmed };
      try {
        localStorage.setItem('jammie_guest_player_v1', JSON.stringify(updated));
      } catch {
        // Ignore
      }
      this.snapshot = { ...this.snapshot, guestPlayer: updated };
      this.emit();
    }
  }

  public goHome(): void {
    soundEngine.playClick();
    this.levelOutcomeLocked = false;
    this.snapshot = {
      ...createInitialSnapshot(
        this.snapshot.challenge,
        this.snapshot.guestPlayer,
        this.snapshot.playerPhotoDataUrl
      ),
      screen: 'START',
    };
    this.emit();
  }
}

export const gameManager = new GameManager();

export function useGameSnapshot(): GameSnapshot {
  const [snap, setSnap] = useState<GameSnapshot>(() => gameManager.getSnapshot());
  useEffect(() => {
    return gameManager.subscribe(setSnap);
  }, []);
  return snap;
}
