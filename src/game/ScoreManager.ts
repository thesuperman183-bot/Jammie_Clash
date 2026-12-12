import {
  LEVEL_MAX_POINTS,
  LevelScoreBreakdown,
  MAX_TOTAL_SCORE,
  computeLevelVictoryScore,
} from '../data/scoring';

export class ScoreManager {
  private totalScore = 0;
  private currentLevelAttackPoints = 0;
  private breakdowns: LevelScoreBreakdown[] = [];

  public reset(): void {
    this.totalScore = 0;
    this.currentLevelAttackPoints = 0;
    this.breakdowns = [];
  }

  public startLevel(): void {
    this.currentLevelAttackPoints = 0;
  }

  /**
   * Awards points strictly on confirmed combat hits, capped at 40% of the level max
   * so spamming buttons or stalling cannot exceed the level's allocation.
   */
  public recordAttackHit(level: number, damageDealt: number, isSpecial: boolean): number {
    const levelMax = LEVEL_MAX_POINTS[level] ?? 1000;
    const attackCap = Math.round(levelMax * 0.4);
    const rawGain = Math.round(damageDealt * (isSpecial ? 4.5 : 3.2));
    const nextAttackScore = Math.min(attackCap, this.currentLevelAttackPoints + rawGain);
    const delta = nextAttackScore - this.currentLevelAttackPoints;
    this.currentLevelAttackPoints = nextAttackScore;
    this.totalScore = Math.min(MAX_TOTAL_SCORE, this.totalScore + delta);
    return delta;
  }

  public finalizeLevelVictory(params: {
    level: number;
    playerHpRemaining: number;
    playerMaxHp: number;
    timeRemainingSeconds: number;
    timerMaxSeconds: number;
  }): LevelScoreBreakdown {
    const breakdown = computeLevelVictoryScore({
      level: params.level,
      attackPointsEarned: this.currentLevelAttackPoints,
      playerHpRemaining: params.playerHpRemaining,
      playerMaxHp: params.playerMaxHp,
      timeRemainingSeconds: params.timeRemainingSeconds,
      timerMaxSeconds: params.timerMaxSeconds,
    });

    // Add remaining completion + performance bonus (attack points were already added live)
    const bonusDelta = Math.max(0, breakdown.total - this.currentLevelAttackPoints);
    this.totalScore = Math.min(MAX_TOTAL_SCORE, this.totalScore + bonusDelta);
    this.breakdowns = [...this.breakdowns, breakdown];
    this.currentLevelAttackPoints = 0;
    return breakdown;
  }

  public getTotalScore(): number {
    return Math.min(MAX_TOTAL_SCORE, Math.max(0, Math.round(this.totalScore)));
  }

  public getCurrentLevelAttackPoints(): number {
    return this.currentLevelAttackPoints;
  }

  public getBreakdowns(): LevelScoreBreakdown[] {
    return [...this.breakdowns];
  }
}
