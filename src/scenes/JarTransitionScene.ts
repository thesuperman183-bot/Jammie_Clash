import Phaser from 'phaser';
import { FOUNDERS, VILLAINS } from '../data/characters';
import { getLevelConfig } from '../data/levels';
import {
  ArticulatedFighter,
  applyFighterPose,
  createArticulatedFighter,
} from '../game/CharacterRenderer';
import { gameManager } from '../game/GameManager';
import { soundEngine } from '../game/SoundEngine';
import { ARENA_HEIGHT, ARENA_WIDTH } from './FightScene';

export class JarTransitionScene extends Phaser.Scene {
  private founderSprite!: ArticulatedFighter;
  private villainSprite!: ArticulatedFighter;
  private jarGroup!: Phaser.GameObjects.Container;
  private lidGroup!: Phaser.GameObjects.Container;
  private trappedSil!: Phaser.GameObjects.Container;
  private jamLiquid!: Phaser.GameObjects.Graphics;

  constructor() {
    super({ key: 'JarTransitionScene' });
  }

  public create(): void {
    const snap = gameManager.getSnapshot();
    const levelCfg = getLevelConfig(snap.currentLevel);
    const founder = FOUNDERS[levelCfg.founderId];
    const villain = VILLAINS[levelCfg.villainId];

    // Background sunburst matching Jammie arena
    const bg = this.add.graphics();
    bg.fillGradientStyle(0xe63549, 0xe63549, 0x9d1628, 0x9d1628, 1);
    bg.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    bg.fillStyle(0xffffff, 0.08);
    for (let i = 0; i < 14; i++) {
      const a1 = (i * Math.PI) / 7;
      const a2 = a1 + Math.PI / 16;
      bg.fillTriangle(
        ARENA_WIDTH / 2,
        450,
        ARENA_WIDTH / 2 + Math.cos(a1) * 650,
        450 + Math.sin(a1) * 650,
        ARENA_WIDTH / 2 + Math.cos(a2) * 650,
        450 + Math.sin(a2) * 650
      );
    }

    // Ground platform
    bg.fillStyle(0xf58479, 0.9);
    bg.fillEllipse(ARENA_WIDTH / 2, 665, 420, 75);
    bg.lineStyle(4, 0x7c101e, 1);
    bg.strokeEllipse(ARENA_WIDTH / 2, 665, 420, 75);

    // Founder on left celebrating victory
    this.founderSprite = createArticulatedFighter(this, founder.id, true, 120, 645);
    this.founderSprite.root.setScale(0.95);

    // Defeated Villain on right waiting to be launched into jar
    this.villainSprite = createArticulatedFighter(this, villain.id, false, 425, 645);
    this.villainSprite.root.setScale(0.92);

    // Build Jammie Mascot Jam Jar in center
    this.jarGroup = this.add.container(ARENA_WIDTH / 2, 540);
    this.jarGroup.setScale(0.2);
    this.jarGroup.setAlpha(0);

    const jarBody = this.add.graphics();
    // Glass outer shell
    jarBody.lineStyle(6, 0x7c101e, 1);
    jarBody.fillStyle(0xffe6e9, 0.92);
    jarBody.fillRoundedRect(-88, -110, 176, 220, 34);
    jarBody.strokeRoundedRect(-88, -110, 176, 220, 34);

    // Strawberry Jam fill inside jar
    this.jamLiquid = this.add.graphics();
    this.jamLiquid.fillStyle(0xe62943, 1);
    this.jamLiquid.fillRoundedRect(-78, -68, 156, 168, 26);
    this.jamLiquid.fillStyle(0xff5468, 0.75);
    this.jamLiquid.fillEllipse(0, -68, 150, 24);

    // Glass shine streaks
    const jarShine = this.add.graphics();
    jarShine.fillStyle(0xffffff, 0.48);
    jarShine.fillRoundedRect(-68, -90, 18, 170, 9);
    jarShine.fillRoundedRect(-44, -90, 8, 85, 4);

    // Trapped Villain Face Silhouette inside jam (hidden until splash!)
    this.trappedSil = this.add.container(0, 5);
    this.trappedSil.setAlpha(0);
    const silG = this.add.graphics();
    silG.fillStyle(0x7c101e, 0.75);
    silG.fillCircle(0, 0, 34);
    silG.fillStyle(0xffe6e9, 0.85);
    silG.fillCircle(-11, -5, 5);
    silG.fillCircle(11, -5, 5);
    silG.lineStyle(3, 0xffe6e9, 0.9);
    silG.strokeEllipse(0, 12, 18, 10);
    const trappedLabel = this.add.text(0, 44, `${villain.name} Jammed!`, {
      fontFamily: 'Plus Jakarta Sans, sans-serif',
      fontSize: '12px',
      fontStyle: 'bold',
      color: '#FFF6EC',
    });
    trappedLabel.setOrigin(0.5);
    this.trappedSil.add([silG, trappedLabel]);

    // Mascot Jam Jar Label + Eyes
    const labelBg = this.add.graphics();
    labelBg.lineStyle(4, 0x7c101e, 1);
    labelBg.fillStyle(0xfff6ec, 1);
    labelBg.fillRoundedRect(-72, -16, 144, 62, 16);
    labelBg.strokeRoundedRect(-72, -16, 144, 62, 16);

    const jarBrand = this.add.text(0, 12, 'Jammie', {
      fontFamily: 'Fredoka, sans-serif',
      fontSize: '32px',
      fontStyle: 'bold',
      color: '#D92338',
    });
    jarBrand.setOrigin(0.5);

    // Cute mascot eyes above label
    const mascotEyes = this.add.graphics();
    mascotEyes.fillStyle(0x3a0b12, 1);
    mascotEyes.fillCircle(-24, -44, 7);
    mascotEyes.fillCircle(24, -44, 7);
    mascotEyes.fillStyle(0xffffff, 1);
    mascotEyes.fillCircle(-26, -47, 2.5);
    mascotEyes.fillCircle(22, -47, 2.5);
    mascotEyes.lineStyle(3.5, 0x3a0b12, 1);
    mascotEyes.beginPath();
    mascotEyes.arc(0, -40, 12, 0.15 * Math.PI, 0.85 * Math.PI);
    mascotEyes.strokePath();

    // Jar Neck & Hinged Lid
    const jarNeck = this.add.graphics();
    jarNeck.lineStyle(5, 0x7c101e, 1);
    jarNeck.fillStyle(0xffe0d6, 1);
    jarNeck.fillRoundedRect(-68, -124, 136, 20, 8);
    jarNeck.strokeRoundedRect(-68, -124, 136, 20, 8);

    this.lidGroup = this.add.container(-74, -124);
    const lidG = this.add.graphics();
    lidG.lineStyle(5, 0x7c101e, 1);
    lidG.fillStyle(0xfbbf24, 1);
    lidG.fillRoundedRect(-4, -26, 156, 28, 10);
    lidG.strokeRoundedRect(-4, -26, 156, 28, 10);
    lidG.fillStyle(0xfde68a, 0.7);
    lidG.fillRoundedRect(12, -21, 90, 6, 3);
    this.lidGroup.add(lidG);

    this.jarGroup.add([
      jarBody,
      this.jamLiquid,
      this.trappedSil,
      jarShine,
      mascotEyes,
      labelBg,
      jarBrand,
      jarNeck,
      this.lidGroup,
    ]);

    // Animate Sequence (Steps 1-8 of Part 7)
    // 1. Jar pops into center
    this.tweens.add({
      targets: this.jarGroup,
      scale: 1,
      alpha: 1,
      y: 495,
      duration: 420,
      ease: 'Back.easeOut',
      onComplete: () => {
        soundEngine.playJarPop();
        // 2. Lid opens wide
        this.tweens.add({
          targets: this.lidGroup,
          angle: -105,
          y: -140,
          duration: 320,
          ease: 'Back.easeOut',
          onComplete: () => {
            // 3. Defeated villain is launched into the open jar!
            this.launchVillainIntoJar(levelCfg.jarMessage);
          },
        });
      },
    });
  }

  private launchVillainIntoJar(jarMessage: string): void {
    // Parabolic flight of villain from right side into jar mouth (270, 365)
    const startX = this.villainSprite.root.x;
    const startY = this.villainSprite.root.y;
    const targetX = ARENA_WIDTH / 2;
    const targetY = 395;

    this.tweens.add({
      targets: this.villainSprite.root,
      x: targetX,
      y: { value: targetY, ease: 'Quad.easeIn' },
      scale: 0.42,
      angle: -540,
      duration: 620,
      onUpdate: (tween) => {
        const p = tween.progress;
        const arcLift = Math.sin(p * Math.PI) * 185;
        this.villainSprite.root.y = Phaser.Math.Linear(startY, targetY, p) - arcLift;
        this.villainSprite.root.x = Phaser.Math.Linear(startX, targetX, p);
      },
      onComplete: () => {
        // Villain disappears inside jar + splash particles!
        this.villainSprite.root.setVisible(false);
        soundEngine.playJarSplash();
        this.spawnJamSplash(ARENA_WIDTH / 2, 390);
        this.cameras.main.shake(150, 0.01);

        // Lid slams shut!
        this.tweens.add({
          targets: this.lidGroup,
          angle: 0,
          y: -124,
          duration: 210,
          ease: 'Bounce.easeOut',
        });

        // Jar shakes & absorbs villain silhouette
        this.tweens.add({
          targets: this.jarGroup,
          angle: { from: -6, to: 6 },
          duration: 85,
          yoyo: true,
          repeat: 4,
          onComplete: () => {
            this.jarGroup.setAngle(0);
          },
        });

        this.tweens.add({
          targets: this.trappedSil,
          alpha: 1,
          duration: 280,
          onComplete: () => {
            // Villain dissolves into jam swirl
            this.tweens.add({
              targets: this.trappedSil,
              alpha: 0.25,
              scale: 0.85,
              duration: 900,
              delay: 450,
            });
          },
        });

        // Celebratory branded headline
        const banner = this.add.text(ARENA_WIDTH / 2, 165, jarMessage, {
          fontFamily: 'Fredoka, sans-serif',
          fontSize: '46px',
          fontStyle: 'bold',
          color: '#FFE066',
          stroke: '#7C101E',
          strokeThickness: 12,
          align: 'center',
          wordWrap: { width: 460 },
        });
        banner.setOrigin(0.5);
        banner.setScale(0.3);
        this.tweens.add({
          targets: banner,
          scale: 1,
          duration: 340,
          ease: 'Back.easeOut',
        });
      },
    });
  }

  private spawnJamSplash(x: number, y: number): void {
    for (let i = 0; i < 14; i++) {
      const drop = this.add.circle(x, y, 5 + (i % 3) * 3, i % 2 === 0 ? 0xff4b64 : 0xffe066);
      const angle = -Math.PI + (Math.PI * i) / 13;
      const dist = 65 + Math.random() * 65;
      this.tweens.add({
        targets: drop,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist + 35,
        alpha: 0,
        scale: 0.3,
        duration: 480,
        ease: 'Quad.easeOut',
        onComplete: () => drop.destroy(),
      });
    }
  }

  public update(time: number): void {
    applyFighterPose(this.founderSprite, 'victory', time, true);
    if (this.villainSprite.root.visible) {
      applyFighterPose(this.villainSprite, 'ko', time, false);
    }
  }
}
