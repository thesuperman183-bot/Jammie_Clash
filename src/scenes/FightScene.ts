import Phaser from 'phaser';
import { FOUNDERS, VILLAINS } from '../data/characters';
import { getLevelConfig, LevelConfig } from '../data/levels';
import { createAttackHitbox, createFighterHurtbox, rectsOverlap } from '../game/CollisionSystem';
import {
  ArticulatedFighter,
  FighterPose,
  applyFighterPose,
  createArticulatedFighter,
} from '../game/CharacterRenderer';
import { gameManager } from '../game/GameManager';
import { inputController } from '../game/InputController';
import { RoastDialogueSystem } from '../game/RoastDialogueSystem';
import { soundEngine } from '../game/SoundEngine';

interface ActiveProjectile {
  container: Phaser.GameObjects.Container;
  x: number;
  y: number;
  vx: number;
  isPlayer: boolean;
  damage: number;
  color: number;
  secondary: number;
  lifeMs: number;
}

interface FighterCombatState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  facingRight: boolean;
  grounded: boolean;
  crouching: boolean;
  pose: FighterPose;
  poseTimerMs: number;
  attackCooldownMs: number;
  invulnTimerMs: number;
  activeAttack: {
    type: 'punch' | 'kick' | 'special';
    hasHit: boolean;
    remainingMs: number;
    damage: number;
    range: number;
  } | null;
}

export const ARENA_WIDTH = 540;
export const ARENA_HEIGHT = 960;
const FLOOR_Y = 672;
const LEFT_BOUND = 58;
const RIGHT_BOUND = ARENA_WIDTH - 58;
const GRAVITY = 1580;

export class FightScene extends Phaser.Scene {
  private levelConfig!: LevelConfig;
  private playerSprite!: ArticulatedFighter;
  private enemySprite!: ArticulatedFighter;
  private player!: FighterCombatState;
  private enemy!: FighterCombatState;

  private projectiles: ActiveProjectile[] = [];
  private timeRemaining = 60;
  private specialCharge = 100;
  private matchEnded = false;
  private aiDecisionTimerMs = 280;
  private aiDesiredAction: 'approach' | 'retreat' | 'idle' | 'guard' = 'approach';
  private aiGuardTimerMs = 0;

  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys?: {
    a: Phaser.Input.Keyboard.Key;
    d: Phaser.Input.Keyboard.Key;
    w: Phaser.Input.Keyboard.Key;
    s: Phaser.Input.Keyboard.Key;
    j: Phaser.Input.Keyboard.Key;
    k: Phaser.Input.Keyboard.Key;
    l: Phaser.Input.Keyboard.Key;
    z: Phaser.Input.Keyboard.Key;
    x: Phaser.Input.Keyboard.Key;
    c: Phaser.Input.Keyboard.Key;
    space: Phaser.Input.Keyboard.Key;
  };

  private hudSyncAccumulatorMs = 0;
  private roastSystem!: RoastDialogueSystem;

  constructor() {
    super({ key: 'FightScene' });
  }

  public create(data?: { level?: number }): void {
    const snap = gameManager.getSnapshot();
    const levelNum = data?.level ?? snap.currentLevel ?? 1;
    this.levelConfig = getLevelConfig(levelNum);
    this.matchEnded = false;
    this.projectiles = [];
    this.timeRemaining = this.levelConfig.timerSeconds;
    this.specialCharge = 100;
    this.hudSyncAccumulatorMs = 0;
    inputController.reset();

    this.roastSystem?.destroy();
    this.roastSystem = new RoastDialogueSystem(this, {
      arenaWidth: ARENA_WIDTH,
      floorY: FLOOR_Y,
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.roastSystem?.destroy();
    });

    this.drawColosseumArena();

    this.player = {
      x: 150,
      y: FLOOR_Y,
      vx: 0,
      vy: 0,
      hp: this.levelConfig.playerMaxHp,
      maxHp: this.levelConfig.playerMaxHp,
      facingRight: true,
      grounded: true,
      crouching: false,
      pose: 'idle',
      poseTimerMs: 0,
      attackCooldownMs: 0,
      invulnTimerMs: 0,
      activeAttack: null,
    };

    this.enemy = {
      x: ARENA_WIDTH - 150,
      y: FLOOR_Y,
      vx: 0,
      vy: 0,
      hp: this.levelConfig.enemyMaxHp,
      maxHp: this.levelConfig.enemyMaxHp,
      facingRight: false,
      grounded: true,
      crouching: false,
      pose: 'idle',
      poseTimerMs: 0,
      attackCooldownMs: 650,
      invulnTimerMs: 0,
      activeAttack: null,
    };

    this.playerSprite = createArticulatedFighter(
      this,
      this.levelConfig.founderId,
      true,
      this.player.x,
      this.player.y
    );
    this.enemySprite = createArticulatedFighter(
      this,
      this.levelConfig.villainId,
      false,
      this.enemy.x,
      this.enemy.y
    );

    // Subtle Fight Intro Banner ("LEVEL X · FIGHT!")
    this.showBannerText(`LEVEL ${this.levelConfig.level}`, `${FOUNDERS[this.levelConfig.founderId].shortName} vs ${VILLAINS[this.levelConfig.villainId].name}`);

    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.keys = {
        a: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        d: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
        w: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        s: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
        j: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.J),
        k: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.K),
        l: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.L),
        z: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.Z),
        x: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.X),
        c: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.C),
        space: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),
      };
    }

    gameManager.updateCombatHud({
      playerHp: this.player.hp,
      enemyHp: this.enemy.hp,
      timeRemaining: this.timeRemaining,
      specialCharge: this.specialCharge,
    });
  }

  private drawColosseumArena(): void {
    const g = this.add.graphics();

    // Warm Coral Sky Gradient
    g.fillGradientStyle(0xff5264, 0xff5264, 0xff9e97, 0xff9e97, 1);
    g.fillRect(0, 0, ARENA_WIDTH, FLOOR_Y);

    // Sunburst rays behind logo
    g.fillStyle(0xffffff, 0.08);
    for (let i = 0; i < 12; i++) {
      const a1 = (i * Math.PI) / 6;
      const a2 = a1 + Math.PI / 14;
      g.fillTriangle(
        ARENA_WIDTH / 2,
        245,
        ARENA_WIDTH / 2 + Math.cos(a1) * 520,
        245 + Math.sin(a1) * 520,
        ARENA_WIDTH / 2 + Math.cos(a2) * 520,
        245 + Math.sin(a2) * 520
      );
    }

    // Soft clouds behind stadium
    g.fillStyle(0xffb5ae, 0.72);
    [
      [75, 390, 95],
      [175, 370, 75],
      [355, 375, 80],
      [460, 395, 95],
      [265, 395, 70],
    ].forEach(([cx, cy, r]) => {
      g.fillCircle(cx, cy, r);
    });

    // Distant city & stadium arches
    g.fillStyle(0xcd2840, 0.9);
    g.fillRect(0, 415, ARENA_WIDTH, 130);
    g.fillStyle(0xe54458, 0.75);
    g.fillRect(28, 368, 72, 60);
    g.fillRect(435, 362, 76, 65);

    // Left & Right "J" Flags
    const drawFlag = (fx: number) => {
      g.fillStyle(0x7c101e, 1);
      g.fillRect(fx - 2, 345, 4, 80);
      g.fillStyle(0xe12b43, 1);
      g.lineStyle(3, 0x7c101e, 1);
      g.fillRoundedRect(fx - 26, 345, 52, 42, 6);
      g.strokeRoundedRect(fx - 26, 345, 52, 42, 6);
      const jTxt = this.add.text(fx, 366, 'J', {
        fontFamily: 'Fredoka, sans-serif',
        fontSize: '24px',
        fontStyle: 'bold',
        color: '#FFF6EC',
      });
      jTxt.setOrigin(0.5);
    };
    drawFlag(58);
    drawFlag(ARENA_WIDTH - 58);

    // Crowd silhouette arches
    g.fillStyle(0xb01b32, 1);
    for (let cx = 12; cx < ARENA_WIDTH; cx += 24) {
      g.fillCircle(cx, 482 + (cx % 48 === 0 ? 3 : 0), 14);
      g.fillRoundedRect(cx - 10, 484, 20, 26, 5);
    }

    // Colosseum inner wall
    g.fillStyle(0xc8243c, 1);
    g.fillRect(0, 505, ARENA_WIDTH, 55);
    g.lineStyle(4, 0x8d1626, 1);
    g.lineBetween(0, 505, ARENA_WIDTH, 505);
    g.lineBetween(0, 560, ARENA_WIDTH, 560);

    // Arena Floor
    g.fillGradientStyle(0xf9978b, 0xf9978b, 0xe86d64, 0xe86d64, 1);
    g.fillRect(0, 560, ARENA_WIDTH, ARENA_HEIGHT - 560);

    // Perspective floor tile lines
    g.lineStyle(2, 0xd85a52, 0.45);
    for (let y = 595; y <= 760; y += 44) {
      g.lineBetween(0, y, ARENA_WIDTH, y);
    }
    for (let x = 45; x < ARENA_WIDTH; x += 90) {
      g.lineBetween(x, 560, x + (x - ARENA_WIDTH / 2) * 0.45, 760);
    }

    // Center Arena "J" Ring
    g.lineStyle(6, 0xdf5852, 0.65);
    g.fillStyle(0xef7b71, 0.65);
    g.fillEllipse(ARENA_WIDTH / 2, 675, 220, 56);
    g.strokeEllipse(ARENA_WIDTH / 2, 675, 220, 56);
    const centerJ = this.add.text(ARENA_WIDTH / 2, 675, 'J', {
      fontFamily: 'Fredoka, sans-serif',
      fontSize: '42px',
      fontStyle: 'bold',
      color: '#D54842',
    });
    centerJ.setOrigin(0.5);
    centerJ.setScale(1.4, 0.48);
    centerJ.setAlpha(0.7);

    // Bottom dark control tray backdrop
    g.fillGradientStyle(0xc4253a, 0xc4253a, 0x8e1223, 0x8e1223, 1);
    g.fillRect(0, 735, ARENA_WIDTH, ARENA_HEIGHT - 735);
    g.lineStyle(4, 0x7c101e, 1);
    g.lineBetween(0, 735, ARENA_WIDTH, 735);

    // Giant Floating "Jammie" Logo in the Sky
    const logo = this.add.text(ARENA_WIDTH / 2, 228, 'Jammie', {
      fontFamily: 'Fredoka, sans-serif',
      fontSize: '86px',
      fontStyle: 'bold',
      color: '#FFF6EC',
      stroke: '#7C101E',
      strokeThickness: 14,
    });
    logo.setOrigin(0.5);
    logo.setShadow(0, 6, '#7C101E', 0, false, true);

    // Burst lines top-right of logo
    const rays = this.add.graphics();
    rays.fillStyle(0xfff6ec, 1);
    rays.fillRoundedRect(415, 160, 26, 8, 4);
    rays.fillRoundedRect(425, 185, 28, 8, 4);
  }

  private showBannerText(title: string, subtitle: string): void {
    const container = this.add.container(ARENA_WIDTH / 2, 340);
    const bg = this.add.graphics();
    bg.fillStyle(0x7c101e, 0.92);
    bg.lineStyle(4, 0xfff6ec, 1);
    bg.fillRoundedRect(-175, -36, 350, 72, 18);
    bg.strokeRoundedRect(-175, -36, 350, 72, 18);

    const t1 = this.add.text(0, -10, title, {
      fontFamily: 'Fredoka, sans-serif',
      fontSize: '26px',
      fontStyle: 'bold',
      color: '#FFE066',
    });
    t1.setOrigin(0.5);

    const t2 = this.add.text(0, 17, subtitle, {
      fontFamily: 'Plus Jakarta Sans, sans-serif',
      fontSize: '15px',
      fontStyle: 'bold',
      color: '#FFF6EC',
    });
    t2.setOrigin(0.5);

    container.add([bg, t1, t2]);
    container.setScale(0.75);
    container.setAlpha(0);

    this.tweens.add({
      targets: container,
      scale: 1,
      alpha: 1,
      duration: 220,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.time.delayedCall(950, () => {
          this.tweens.add({
            targets: container,
            alpha: 0,
            y: 315,
            duration: 260,
            onComplete: () => container.destroy(),
          });
        });
      },
    });
  }

  public update(time: number, deltaMs: number): void {
    const dt = Math.min(0.05, deltaMs / 1000);

    if (this.matchEnded) {
      applyFighterPose(this.playerSprite, this.player.pose, time, this.player.facingRight);
      applyFighterPose(this.enemySprite, this.enemy.pose, time, this.enemy.facingRight);
      this.roastSystem.update(dt);
      return;
    }

    // Countdown 60s timer
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);

    // Recharge special gauge steadily
    this.specialCharge = Math.min(100, this.specialCharge + dt * 15);

    // Update facing directions when grounded and idle/moving
    if (!this.player.activeAttack && this.player.pose !== 'hurt') {
      this.player.facingRight = this.enemy.x >= this.player.x;
    }
    if (!this.enemy.activeAttack && this.enemy.pose !== 'hurt') {
      this.enemy.facingRight = this.player.x >= this.enemy.x;
    }

    this.handlePlayerInput(deltaMs);
    this.handleEnemyAI(deltaMs);

    this.stepFighterPhysics(this.player, dt);
    this.stepFighterPhysics(this.enemy, dt);

    // Prevent characters from overlapping completely on the floor
    const dx = this.enemy.x - this.player.x;
    if (Math.abs(dx) < 42 && Math.abs(this.enemy.y - this.player.y) < 50) {
      const push = (42 - Math.abs(dx)) * 0.5;
      if (dx >= 0) {
        this.player.x = Math.max(LEFT_BOUND, this.player.x - push);
        this.enemy.x = Math.min(RIGHT_BOUND, this.enemy.x + push);
      } else {
        this.player.x = Math.min(RIGHT_BOUND, this.player.x + push);
        this.enemy.x = Math.max(LEFT_BOUND, this.enemy.x - push);
      }
    }

    this.resolveMeleeCombat(this.player, this.enemy, true, deltaMs);
    this.resolveMeleeCombat(this.enemy, this.player, false, deltaMs);
    this.updateProjectiles(dt, deltaMs);

    // Sync sprite transforms & poses
    this.playerSprite.root.setPosition(this.player.x, this.player.y);
    this.playerSprite.shadow.setPosition(0, FLOOR_Y - this.player.y + 2);
    this.playerSprite.shadow.setScale(Math.max(0.45, 1 - (FLOOR_Y - this.player.y) / 220));
    this.playerSprite.root.setAlpha(this.player.invulnTimerMs > 0 && Math.floor(time / 60) % 2 === 0 ? 0.55 : 1);
    applyFighterPose(this.playerSprite, this.player.pose, time, this.player.facingRight);

    this.enemySprite.root.setPosition(this.enemy.x, this.enemy.y);
    this.enemySprite.shadow.setPosition(0, FLOOR_Y - this.enemy.y + 2);
    this.enemySprite.shadow.setScale(Math.max(0.45, 1 - (FLOOR_Y - this.enemy.y) / 220));
    this.enemySprite.root.setAlpha(this.enemy.invulnTimerMs > 0 && Math.floor(time / 60) % 2 === 0 ? 0.55 : 1);
    applyFighterPose(this.enemySprite, this.enemy.pose, time, this.enemy.facingRight);
    this.roastSystem.update(dt);

    // Sync React HUD at ~20fps to keep UI super crisp without unnecessary React churn
    this.hudSyncAccumulatorMs += deltaMs;
    if (this.hudSyncAccumulatorMs >= 50) {
      this.hudSyncAccumulatorMs = 0;
      gameManager.updateCombatHud({
        playerHp: this.player.hp,
        enemyHp: this.enemy.hp,
        timeRemaining: this.timeRemaining,
        specialCharge: this.specialCharge,
      });
    }

    this.checkMatchOutcome();
  }

  private handlePlayerInput(deltaMs: number): void {
    this.player.attackCooldownMs = Math.max(0, this.player.attackCooldownMs - deltaMs);
    this.player.invulnTimerMs = Math.max(0, this.player.invulnTimerMs - deltaMs);

    if (this.player.poseTimerMs > 0) {
      this.player.poseTimerMs -= deltaMs;
      if (this.player.poseTimerMs <= 0) {
        this.player.pose = this.player.grounded ? 'idle' : 'jump';
      }
    }

    const leftDown =
      inputController.state.left ||
      Boolean(this.cursors?.left.isDown) ||
      Boolean(this.keys?.a.isDown);
    const rightDown =
      inputController.state.right ||
      Boolean(this.cursors?.right.isDown) ||
      Boolean(this.keys?.d.isDown);
    const upDown =
      inputController.state.up ||
      Boolean(this.cursors?.up.isDown) ||
      Boolean(this.keys?.w.isDown) ||
      Boolean(this.keys?.space.isDown);
    const downDown =
      inputController.state.down ||
      Boolean(this.cursors?.down.isDown) ||
      Boolean(this.keys?.s.isDown);

    const actions = inputController.consumeActions();
    const punchPressed =
      actions.punch ||
      Boolean(this.keys && Phaser.Input.Keyboard.JustDown(this.keys.j)) ||
      Boolean(this.keys && Phaser.Input.Keyboard.JustDown(this.keys.z));
    const kickPressed =
      actions.kick ||
      Boolean(this.keys && Phaser.Input.Keyboard.JustDown(this.keys.k)) ||
      Boolean(this.keys && Phaser.Input.Keyboard.JustDown(this.keys.x));
    const specialPressed =
      actions.special ||
      Boolean(this.keys && Phaser.Input.Keyboard.JustDown(this.keys.l)) ||
      Boolean(this.keys && Phaser.Input.Keyboard.JustDown(this.keys.c));

    if (this.player.pose === 'hurt') {
      return;
    }

    this.player.crouching = downDown && this.player.grounded && !this.player.activeAttack;

    // Movement
    if (this.player.crouching) {
      this.player.vx = 0;
      this.player.pose = 'crouch';
    } else if (!this.player.activeAttack) {
      const moveSpeed = 235;
      if (leftDown && !rightDown) {
        this.player.vx = -moveSpeed;
        if (this.player.grounded) this.player.pose = 'walk';
      } else if (rightDown && !leftDown) {
        this.player.vx = moveSpeed;
        if (this.player.grounded) this.player.pose = 'walk';
      } else {
        this.player.vx = 0;
        if (this.player.grounded && this.player.poseTimerMs <= 0) {
          this.player.pose = 'idle';
        }
      }
    }

    // Jump
    if (upDown && this.player.grounded && !this.player.activeAttack) {
      this.player.vy = -660;
      this.player.grounded = false;
      this.player.pose = 'jump';
      soundEngine.playJump();
    }

    // Attacks
    if (this.player.attackCooldownMs <= 0 && !this.player.activeAttack) {
      if (specialPressed && this.specialCharge >= 100) {
        this.launchPlayerSpecial();
      } else if (kickPressed) {
        this.player.pose = 'kick';
        this.player.poseTimerMs = 260;
        this.player.attackCooldownMs = 380;
        this.player.vx = (this.player.facingRight ? 1 : -1) * 90;
        this.player.activeAttack = {
          type: 'kick',
          hasHit: false,
          remainingMs: 170,
          damage: 14,
          range: 74,
        };
        soundEngine.playSwing();
      } else if (punchPressed) {
        this.player.pose = 'punch';
        this.player.poseTimerMs = 200;
        this.player.attackCooldownMs = 270;
        this.player.vx = (this.player.facingRight ? 1 : -1) * 55;
        this.player.activeAttack = {
          type: 'punch',
          hasHit: false,
          remainingMs: 135,
          damage: 10,
          range: 64,
        };
        soundEngine.playSwing();
      }
    }
  }

  private launchPlayerSpecial(): void {
    const founder = FOUNDERS[this.levelConfig.founderId];
    this.specialCharge = 0;
    this.player.pose = 'special';
    this.player.poseTimerMs = 380;
    this.player.attackCooldownMs = 460;
    this.player.vx = 0;
    soundEngine.playSpecial();

    const dir = this.player.facingRight ? 1 : -1;
    const color = Phaser.Display.Color.HexStringToColor(founder.specialColor).color;
    const secondary = Phaser.Display.Color.HexStringToColor(founder.specialSecondaryColor).color;

    const proj = this.createJammieEnergyBlast(
      this.player.x + dir * 40,
      this.player.y - 58,
      dir,
      color,
      secondary,
      true
    );

    this.projectiles.push({
      container: proj,
      x: this.player.x + dir * 40,
      y: this.player.y - 58,
      vx: dir * 470,
      isPlayer: true,
      damage: 24,
      color,
      secondary,
      lifeMs: 1500,
    });

    this.showFloatingCallout(this.player.x, this.player.y - 125, founder.specialName.toUpperCase(), '#FFE066');
  }

  private createJammieEnergyBlast(
    x: number,
    y: number,
    dir: number,
    primaryColor: number,
    secondaryColor: number,
    isPlayer: boolean
  ): Phaser.GameObjects.Container {
    const c = this.add.container(x, y);
    const g = this.add.graphics();
    // Outer flame trail
    g.fillStyle(primaryColor, 0.92);
    g.fillEllipse(0, 0, 86, 46);
    g.fillTriangle(dir * -54, -22, dir * -54, 22, dir * -10, 0);
    // Inner glowing core
    g.fillStyle(secondaryColor, 0.95);
    g.fillEllipse(dir * 6, 0, 56, 30);
    g.lineStyle(3, 0xfffdf9, 0.9);
    g.strokeEllipse(dir * 6, 0, 56, 30);
    c.add(g);

    if (isPlayer) {
      const txt = this.add.text(dir * 6, 0, 'Jammie', {
        fontFamily: 'Fredoka, sans-serif',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#8D1626',
        stroke: '#FFFDF9',
        strokeThickness: 3,
      });
      txt.setOrigin(0.5);
      c.add(txt);
    }

    return c;
  }

  private handleEnemyAI(deltaMs: number): void {
    this.enemy.attackCooldownMs = Math.max(0, this.enemy.attackCooldownMs - deltaMs);
    this.enemy.invulnTimerMs = Math.max(0, this.enemy.invulnTimerMs - deltaMs);
    this.aiGuardTimerMs = Math.max(0, this.aiGuardTimerMs - deltaMs);

    if (this.enemy.poseTimerMs > 0) {
      this.enemy.poseTimerMs -= deltaMs;
      if (this.enemy.poseTimerMs <= 0) {
        this.enemy.pose = this.enemy.grounded ? 'idle' : 'jump';
      }
    }

    if (this.enemy.pose === 'hurt') return;

    const dist = Math.abs(this.player.x - this.enemy.x);
    const incomingThreat = this.projectiles.some((p) => p.isPlayer && Math.abs(p.x - this.enemy.x) < 150);

    // Jump or guard against incoming special blasts based on level aggression
    if (incomingThreat && this.enemy.grounded && this.aiGuardTimerMs <= 0) {
      if (Math.random() < this.levelConfig.aiAggression * 0.65) {
        this.enemy.vy = -610;
        this.enemy.grounded = false;
        this.enemy.pose = 'jump';
      } else {
        this.aiGuardTimerMs = 450;
      }
    }

    this.aiDecisionTimerMs -= deltaMs;
    if (this.aiDecisionTimerMs <= 0) {
      this.aiDecisionTimerMs = 240 + Math.random() * 240;
      const r = Math.random();
      if (dist > 95) {
        this.aiDesiredAction = r < 0.78 ? 'approach' : 'idle';
      } else {
        if (r < 0.25) this.aiDesiredAction = 'guard';
        else if (r < 0.42) this.aiDesiredAction = 'retreat';
        else this.aiDesiredAction = 'approach';
      }
    }

    this.enemy.crouching =
      (this.aiGuardTimerMs > 0 || this.aiDesiredAction === 'guard') &&
      this.enemy.grounded &&
      !this.enemy.activeAttack;

    if (this.enemy.crouching) {
      this.enemy.vx = 0;
      this.enemy.pose = 'crouch';
    } else if (!this.enemy.activeAttack) {
      const dirToPlayer = this.player.x >= this.enemy.x ? 1 : -1;
      if (this.aiDesiredAction === 'approach' && dist > 62) {
        this.enemy.vx = dirToPlayer * this.levelConfig.enemySpeed;
        if (this.enemy.grounded) this.enemy.pose = 'walk';
      } else if (this.aiDesiredAction === 'retreat' && dist < 130) {
        this.enemy.vx = -dirToPlayer * (this.levelConfig.enemySpeed * 0.75);
        if (this.enemy.grounded) this.enemy.pose = 'walk';
      } else {
        this.enemy.vx = 0;
        if (this.enemy.grounded && this.enemy.poseTimerMs <= 0) {
          this.enemy.pose = 'idle';
        }
      }
    }

    // Enemy attacks
    if (this.enemy.attackCooldownMs <= 0 && !this.enemy.activeAttack && !this.enemy.crouching) {
      const attackChance = 0.25 + this.levelConfig.aiAggression * 0.55;
      if (dist <= 78 && Math.random() < attackChance) {
        const useKick = Math.random() < 0.42;
        this.enemy.pose = useKick ? 'kick' : 'punch';
        this.enemy.poseTimerMs = useKick ? 280 : 220;
        this.enemy.attackCooldownMs = Math.max(480, 1080 - this.levelConfig.level * 110);
        this.enemy.vx = (this.enemy.facingRight ? 1 : -1) * 60;
        this.enemy.activeAttack = {
          type: useKick ? 'kick' : 'punch',
          hasHit: false,
          remainingMs: 165,
          damage: Math.round((useKick ? 11 : 8) * this.levelConfig.enemyDamageMultiplier),
          range: useKick ? 70 : 60,
        };
        soundEngine.playSwing();
      } else if (dist > 140 && this.levelConfig.level >= 2 && Math.random() < this.levelConfig.aiAggression * 0.16) {
        // Villain ranged special attack (Lv 2+)
        const villain = VILLAINS[this.levelConfig.villainId];
        const dir = this.enemy.facingRight ? 1 : -1;
        const color = Phaser.Display.Color.HexStringToColor(villain.specialColor).color;
        const proj = this.createJammieEnergyBlast(
          this.enemy.x + dir * 36,
          this.enemy.y - 56,
          dir,
          color,
          0xfff6ec,
          false
        );
        this.projectiles.push({
          container: proj,
          x: this.enemy.x + dir * 36,
          y: this.enemy.y - 56,
          vx: dir * (290 + this.levelConfig.level * 22),
          isPlayer: false,
          damage: Math.round(12 * this.levelConfig.enemyDamageMultiplier),
          color,
          secondary: 0xfff6ec,
          lifeMs: 1600,
        });
        this.enemy.pose = 'special';
        this.enemy.poseTimerMs = 340;
        this.enemy.attackCooldownMs = 1350;
        soundEngine.playSwing();
      }
    }
  }

  private stepFighterPhysics(fighter: FighterCombatState, dt: number): void {
    fighter.x = Phaser.Math.Clamp(fighter.x + fighter.vx * dt, LEFT_BOUND, RIGHT_BOUND);

    if (!fighter.grounded) {
      fighter.vy += GRAVITY * dt;
      fighter.y += fighter.vy * dt;
      if (fighter.y >= FLOOR_Y) {
        fighter.y = FLOOR_Y;
        fighter.vy = 0;
        fighter.grounded = true;
        if (fighter.pose === 'jump') {
          fighter.pose = 'idle';
        }
      }
    }
  }

  private resolveMeleeCombat(
    attacker: FighterCombatState,
    defender: FighterCombatState,
    attackerIsPlayer: boolean,
    deltaMs: number
  ): void {
    if (!attacker.activeAttack) return;
    attacker.activeAttack.remainingMs -= deltaMs;

    if (!attacker.activeAttack.hasHit && defender.invulnTimerMs <= 0) {
      const atkBox = createAttackHitbox(
        attacker.x,
        attacker.y,
        attacker.facingRight,
        attacker.activeAttack.range,
        46,
        36
      );
      const defBox = createFighterHurtbox(defender.x, defender.y, defender.crouching);

      if (rectsOverlap(atkBox, defBox)) {
        attacker.activeAttack.hasHit = true;
        this.applyDamage(
          defender,
          attacker.activeAttack.damage,
          attacker.facingRight,
          !attackerIsPlayer,
          attacker.activeAttack.type === 'kick',
          false
        );
      }
    }

    if (attacker.activeAttack.remainingMs <= 0) {
      attacker.activeAttack = null;
    }
  }

  private updateProjectiles(dt: number, deltaMs: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx * dt;
      p.lifeMs -= deltaMs;
      p.container.setPosition(p.x, p.y);

      const target = p.isPlayer ? this.enemy : this.player;
      const targetBox = createFighterHurtbox(target.x, target.y, target.crouching);
      const projBox = { x: p.x - 24, y: p.y - 18, width: 48, height: 36 };

      if (target.invulnTimerMs <= 0 && rectsOverlap(projBox, targetBox)) {
        this.applyDamage(target, p.damage, p.vx > 0, !p.isPlayer, true, true);
        this.spawnImpactRing(p.x, p.y, p.color);
        p.container.destroy();
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.lifeMs <= 0 || p.x < -60 || p.x > ARENA_WIDTH + 60) {
        p.container.destroy();
        this.projectiles.splice(i, 1);
      }
    }
  }

  private applyDamage(
    defender: FighterCombatState,
    rawDamage: number,
    hitFromLeft: boolean,
    defenderIsPlayer: boolean,
    heavy: boolean,
    isSpecial: boolean
  ): void {
    const blocked = defender.crouching;
    const finalDamage = blocked ? Math.max(2, Math.round(rawDamage * 0.3)) : rawDamage;

    defender.hp = Math.max(0, defender.hp - finalDamage);
    defender.invulnTimerMs = blocked ? 200 : 380;

    if (!blocked) {
      defender.pose = 'hurt';
      defender.poseTimerMs = 240;
      defender.activeAttack = null;
      defender.vx = (hitFromLeft ? 1 : -1) * (heavy ? 185 : 120);
      soundEngine.playHit(heavy || isSpecial);
      this.cameras.main.shake(isSpecial ? 160 : 90, isSpecial ? 0.012 : 0.006);
      this.spawnImpactRing(defender.x, defender.y - 54, isSpecial ? 0xff4b64 : 0xffe066);
      this.showFloatingCallout(defender.x, defender.y - 108, `-${finalDamage}`, '#FFF6EC');

      const attackerId = defenderIsPlayer
        ? this.levelConfig.villainId
        : this.levelConfig.founderId;
      const attackerState = defenderIsPlayer ? this.enemy : this.player;
      this.roastSystem.triggerRoast(attackerId, attackerState, this.time.now);
    } else {
      defender.vx = (hitFromLeft ? 1 : -1) * 55;
      soundEngine.playBlock();
      this.showFloatingCallout(defender.x, defender.y - 98, 'BLOCKED!', '#D1FAE5');
    }

    if (!defenderIsPlayer) {
      this.specialCharge = Math.min(100, this.specialCharge + (blocked ? 8 : 16));
      gameManager.recordPlayerHit(finalDamage, isSpecial);
    }
  }

  private spawnImpactRing(x: number, y: number, color: number): void {
    const ring = this.add.ellipse(x, y, 22, 62, 0xffffff, 0.3);
    ring.setStrokeStyle(5, 0xfff6ec, 1);
    this.tweens.add({
      targets: ring,
      scaleX: 1.8,
      scaleY: 1.5,
      alpha: 0,
      duration: 210,
      onComplete: () => ring.destroy(),
    });

    for (let i = 0; i < 6; i++) {
      const spark = this.add.circle(x, y, 5, i % 2 === 0 ? color : 0xffe066);
      const angle = (Math.PI * 2 * i) / 6 + Math.random() * 0.5;
      this.tweens.add({
        targets: spark,
        x: x + Math.cos(angle) * 46,
        y: y + Math.sin(angle) * 46,
        alpha: 0,
        scale: 0.2,
        duration: 240,
        onComplete: () => spark.destroy(),
      });
    }
  }

  private showFloatingCallout(x: number, y: number, label: string, color: string): void {
    const txt = this.add.text(x, y, label, {
      fontFamily: 'Fredoka, sans-serif',
      fontSize: '18px',
      fontStyle: 'bold',
      color,
      stroke: '#7C101E',
      strokeThickness: 5,
    });
    txt.setOrigin(0.5);
    this.tweens.add({
      targets: txt,
      y: y - 34,
      alpha: 0,
      duration: 520,
      ease: 'Quad.easeOut',
      onComplete: () => txt.destroy(),
    });
  }

  private checkMatchOutcome(): void {
    if (this.matchEnded) return;

    if (this.enemy.hp <= 0) {
      this.matchEnded = true;
      this.enemy.pose = 'ko';
      this.player.pose = 'victory';
      this.player.vx = 0;
      this.enemy.vx = 0;
      soundEngine.playVictory();

      this.showBannerText('K.O.!', `${VILLAINS[this.levelConfig.villainId].name} Defeated!`);
      this.time.delayedCall(950, () => {
        gameManager.handleLevelVictory(this.player.hp, this.timeRemaining);
      });
      return;
    }

    if (this.player.hp <= 0) {
      this.matchEnded = true;
      this.player.pose = 'ko';
      this.enemy.pose = 'victory';
      this.player.vx = 0;
      this.enemy.vx = 0;
      this.showBannerText('KNOCKOUT!', 'Defeated in the Arena');
      this.time.delayedCall(950, () => {
        gameManager.handleLevelDefeat('KO', 0, this.enemy.hp);
      });
      return;
    }

    if (this.timeRemaining <= 0) {
      this.matchEnded = true;
      this.player.vx = 0;
      this.enemy.vx = 0;
      // Per Part 5: if opponent has not been defeated when timer reaches zero, apply defeat condition
      this.player.pose = 'hurt';
      this.enemy.pose = 'victory';
      this.showBannerText("TIME'S UP!", 'Opponent Survived the Round');
      this.time.delayedCall(950, () => {
        gameManager.handleLevelDefeat('TIMEOUT', this.player.hp, this.enemy.hp);
      });
    }
  }
}
