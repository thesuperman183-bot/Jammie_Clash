import Phaser from 'phaser';
import { RoastCharacterId, getRoastDialogue } from '../data/roasts';

export interface SpeakerAnchor {
  x: number;
  y: number;
}

export interface RoastSystemConfig {
  arenaWidth: number;
  floorY: number;
  hudSafeTopY?: number;
  cooldownMs?: number;
  syncDelayMs?: number;
  displayDurationMs?: number;
}

interface ActiveBubble {
  container: Phaser.GameObjects.Container;
  tail: Phaser.GameObjects.Graphics;
  speaker: SpeakerAnchor;
  bubbleW: number;
  bubbleH: number;
  baseY: number;
  popTween?: Phaser.Tweens.Tween;
  fadeTween?: Phaser.Tweens.Tween;
  hideTimer?: Phaser.Time.TimerEvent;
}

const OUTLINE_COLOR = 0x3a0b12;
const BUBBLE_FILL = 0xfffdf8;

export class RoastDialogueSystem {
  private readonly scene: Phaser.Scene;
  private readonly arenaWidth: number;
  private readonly floorY: number;
  private readonly hudSafeTopY: number;
  private readonly cooldownMs: number;
  private readonly syncDelayMs: number;
  private readonly displayDurationMs: number;

  private readonly lastTriggeredByChar = new Map<RoastCharacterId, number>();
  private pendingTimer: Phaser.Time.TimerEvent | null = null;
  private activeBubble: ActiveBubble | null = null;
  private destroyed = false;

  constructor(scene: Phaser.Scene, config: RoastSystemConfig) {
    this.scene = scene;
    this.arenaWidth = config.arenaWidth;
    this.floorY = config.floorY;
    this.hudSafeTopY = config.hudSafeTopY ?? 132;
    this.cooldownMs = config.cooldownMs ?? 2600;
    this.syncDelayMs = config.syncDelayMs ?? 60;
    this.displayDurationMs = config.displayDurationMs ?? 1900;
  }

  public triggerRoast(
    characterId: RoastCharacterId,
    speaker: SpeakerAnchor,
    nowMs: number
  ): boolean {
    if (this.destroyed) return false;

    const lastTime = this.lastTriggeredByChar.get(characterId);
    if (lastTime !== undefined && nowMs - lastTime < this.cooldownMs) {
      return false;
    }

    this.lastTriggeredByChar.set(characterId, nowMs);

    // Cancel any unshown pending roast so rapid counters prioritize the latest valid hit
    if (this.pendingTimer) {
      this.pendingTimer.remove(false);
      this.pendingTimer = null;
    }

    this.pendingTimer = this.scene.time.delayedCall(this.syncDelayMs, () => {
      this.pendingTimer = null;
      if (this.destroyed) return;
      this.showBubble(characterId, speaker);
    });

    return true;
  }

  public update(dtSeconds: number): void {
    if (this.destroyed || !this.activeBubble) return;

    const b = this.activeBubble;
    const { x: targetX, y: targetY } = this.computeBubblePosition(
      b.speaker,
      b.bubbleW,
      b.bubbleH
    );

    const followAlpha = Math.min(1, dtSeconds * 12);
    b.container.x = Phaser.Math.Linear(b.container.x, targetX, followAlpha);
    // Only adjust Y gently if not actively running the pop/fade vertical tween
    if (!b.popTween?.isPlaying() && !b.fadeTween?.isPlaying()) {
      b.container.y = Phaser.Math.Linear(b.container.y, targetY, followAlpha);
    }

    const maxTailOffset = Math.max(0, b.bubbleW / 2 - 22);
    const desiredTailX = b.speaker.x - b.container.x;
    b.tail.x = Phaser.Math.Clamp(desiredTailX, -maxTailOffset, maxTailOffset);
  }

  public clearActiveBubble(): void {
    if (!this.activeBubble) return;
    const prev = this.activeBubble;
    this.activeBubble = null;

    prev.hideTimer?.remove(false);
    prev.popTween?.stop();
    prev.fadeTween?.stop();
    prev.container.destroy();
  }

  public reset(): void {
    if (this.pendingTimer) {
      this.pendingTimer.remove(false);
      this.pendingTimer = null;
    }
    this.clearActiveBubble();
    this.lastTriggeredByChar.clear();
  }

  public destroy(): void {
    this.destroyed = true;
    this.reset();
  }

  private computeBubblePosition(
    speaker: SpeakerAnchor,
    bubbleW: number,
    bubbleH: number
  ): { x: number; y: number } {
    const marginX = 12;
    const minX = bubbleW / 2 + marginX;
    const maxX = this.arenaWidth - bubbleW / 2 - marginX;
    const x = Phaser.Math.Clamp(speaker.x, minX, maxX);

    // Position clearly above the fighter's head (~122px tall) and strictly below HUD health bars
    const minY = this.hudSafeTopY + bubbleH / 2;
    const maxY = Math.max(minY, this.floorY - 134 - bubbleH / 2);
    const idealY = speaker.y - 138 - bubbleH / 2;
    const y = Phaser.Math.Clamp(idealY, minY, maxY);

    return { x, y };
  }

  private showBubble(characterId: RoastCharacterId, speaker: SpeakerAnchor): void {
    // Ensure zero overlapping speech bubbles by replacing any previous bubble cleanly
    this.clearActiveBubble();

    const roast = getRoastDialogue(characterId);

    const text = this.scene.add.text(0, 0, roast.line, {
      fontFamily:
        '"Plus Jakarta Sans", Fredoka, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif',
      fontSize: '13.5px',
      fontStyle: 'bold',
      color: '#24060A',
      align: 'center',
      wordWrap: { width: 186, useAdvancedWrap: true },
      lineSpacing: 2,
    });
    text.setOrigin(0.5);

    const bubbleW = Math.max(114, Math.min(224, Math.ceil(text.width) + 28));
    const bubbleH = Math.max(40, Math.ceil(text.height) + 18);
    const radius = 14;

    const { x, y } = this.computeBubblePosition(speaker, bubbleW, bubbleH);

    const container = this.scene.add.container(x, y + 10);
    container.setDepth(50);
    container.setScale(0.35);
    container.setAlpha(0);

    // Comic drop shadow + rounded body + character accent rim
    const bodyG = this.scene.add.graphics();
    bodyG.fillStyle(0x5e0b16, 0.34);
    bodyG.fillRoundedRect(-bubbleW / 2 + 2, -bubbleH / 2 + 4, bubbleW, bubbleH, radius);

    bodyG.fillStyle(BUBBLE_FILL, 1);
    bodyG.lineStyle(3, OUTLINE_COLOR, 1);
    bodyG.fillRoundedRect(-bubbleW / 2, -bubbleH / 2, bubbleW, bubbleH, radius);
    bodyG.strokeRoundedRect(-bubbleW / 2, -bubbleH / 2, bubbleW, bubbleH, radius);

    // Character-specific inner comic accent border
    bodyG.lineStyle(2, roast.accentColor, 0.9);
    bodyG.strokeRoundedRect(
      -bubbleW / 2 + 3.5,
      -bubbleH / 2 + 3.5,
      bubbleW - 7,
      bubbleH - 7,
      Math.max(8, radius - 3.5)
    );

    // Comic pointer tail directed at the speaker's head
    const tail = this.scene.add.graphics();
    const maxTailOffset = Math.max(0, bubbleW / 2 - 22);
    tail.x = Phaser.Math.Clamp(speaker.x - x, -maxTailOffset, maxTailOffset);
    tail.y = bubbleH / 2 - 1;

    // Shadow behind tail
    tail.fillStyle(0x5e0b16, 0.34);
    tail.fillTriangle(-6, 3, 10, 3, 2, 16);

    // Cream fill bridging bottom border + crisp outer ink edges
    tail.fillStyle(BUBBLE_FILL, 1);
    tail.fillTriangle(-8, -2, 8, -2, 0, 12.5);
    tail.lineStyle(3, OUTLINE_COLOR, 1);
    tail.beginPath();
    tail.moveTo(-8, 0);
    tail.lineTo(0, 12.5);
    tail.lineTo(8, 0);
    tail.strokePath();

    container.add([bodyG, tail, text]);

    const active: ActiveBubble = {
      container,
      tail,
      speaker,
      bubbleW,
      bubbleH,
      baseY: y,
    };
    this.activeBubble = active;

    // Pop-in with subtle comic bounce
    active.popTween = this.scene.tweens.add({
      targets: container,
      scale: 1.06,
      alpha: 1,
      y,
      duration: 145,
      ease: 'Back.easeOut',
      onComplete: () => {
        if (this.destroyed || this.activeBubble !== active) return;
        active.popTween = this.scene.tweens.add({
          targets: container,
          scale: 1,
          duration: 85,
          ease: 'Quad.easeOut',
        });
      },
    });

    // Remain visible ~1.9s then fade out smoothly
    active.hideTimer = this.scene.time.delayedCall(this.displayDurationMs, () => {
      if (this.destroyed || this.activeBubble !== active) return;
      active.fadeTween = this.scene.tweens.add({
        targets: container,
        alpha: 0,
        scale: 0.88,
        y: container.y - 10,
        duration: 240,
        ease: 'Quad.easeIn',
        onComplete: () => {
          if (this.activeBubble === active) {
            this.activeBubble = null;
          }
          container.destroy();
        },
      });
    });
  }
}
