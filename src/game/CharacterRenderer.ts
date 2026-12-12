import Phaser from 'phaser';
import { FounderId, VillainId } from '../data/characters';

export type FighterPose =
  | 'idle'
  | 'walk'
  | 'jump'
  | 'crouch'
  | 'punch'
  | 'kick'
  | 'special'
  | 'hurt'
  | 'victory'
  | 'ko';

export type FighterCharacterId = FounderId | VillainId;

const OUTLINE = 0x3a0b12;
const SKIN_LIGHT = 0xf8c6a6;
const SKIN_WARM = 0xe8ad88;

function drawCurvedPolygon(
  g: Phaser.GameObjects.Graphics,
  startX: number,
  startY: number,
  buildPath: (path: Phaser.Curves.Path) => void
) {
  const path = new Phaser.Curves.Path(startX, startY);
  buildPath(path);
  const pts = path.getPoints(10);
  g.fillPoints(pts, true);
  g.strokePoints(pts, true);
}

export interface ArticulatedFighter {
  root: Phaser.GameObjects.Container;
  bodyGroup: Phaser.GameObjects.Container;
  head: Phaser.GameObjects.Container;
  torso: Phaser.GameObjects.Container;
  backArm: Phaser.GameObjects.Container;
  frontArm: Phaser.GameObjects.Container;
  backLeg: Phaser.GameObjects.Container;
  frontLeg: Phaser.GameObjects.Container;
  guardShield: Phaser.GameObjects.Graphics;
  shadow: Phaser.GameObjects.Ellipse;
  characterId: FighterCharacterId;
  isFounder: boolean;
}

function addShoe(scene: Phaser.Scene, container: Phaser.GameObjects.Container, x: number, y: number, color: number, whiteSneaker: boolean) {
  const g = scene.add.graphics();
  g.lineStyle(3, OUTLINE, 1);
  g.fillStyle(color, 1);
  g.fillRoundedRect(x - 8, y - 4, 22, 11, 5);
  g.strokeRoundedRect(x - 8, y - 4, 22, 11, 5);
  if (whiteSneaker) {
    g.fillStyle(0xd9dde6, 1);
    g.fillRect(x - 6, y + 3, 18, 3);
  }
  container.add(g);
}

function drawFounderHead(scene: Phaser.Scene, head: Phaser.GameObjects.Container, id: FounderId) {
  const g = scene.add.graphics();

  // Ears
  g.lineStyle(3, OUTLINE, 1);
  g.fillStyle(SKIN_LIGHT, 1);
  g.fillCircle(-24, -2, 7);
  g.strokeCircle(-24, -2, 7);
  g.fillCircle(22, -2, 7);
  g.strokeCircle(22, -2, 7);

  // Face base
  g.fillStyle(SKIN_LIGHT, 1);
  g.fillRoundedRect(-24, -28, 48, 46, 20);
  g.strokeRoundedRect(-24, -28, 48, 46, 20);

  // Cheek warmth
  g.fillStyle(0xf29f8d, 0.45);
  g.fillCircle(-12, 6, 5);
  g.fillCircle(14, 6, 5);

  // Eyes
  g.fillStyle(0xffffff, 1);
  g.fillEllipse(-6, -3, 10, 11);
  g.fillEllipse(12, -3, 10, 11);
  g.lineStyle(2, OUTLINE, 1);
  g.strokeEllipse(-6, -3, 10, 11);
  g.strokeEllipse(12, -3, 10, 11);

  g.fillStyle(0x230a0e, 1);
  g.fillCircle(-4, -3, 3.2);
  g.fillCircle(13, -3, 3.2);
  g.fillStyle(0xffffff, 1);
  g.fillCircle(-5, -5, 1.3);
  g.fillCircle(12, -5, 1.3);

  // Determined Eyebrows
  g.lineStyle(3.5, 0x2b1215, 1);
  g.beginPath();
  g.moveTo(-12, -13);
  g.lineTo(0, -10);
  g.moveTo(6, -10);
  g.lineTo(18, -13);
  g.strokePath();

  // Mouth (determined grin/battle shout)
  g.fillStyle(0x7c101e, 1);
  g.lineStyle(2.5, OUTLINE, 1);
  g.fillRoundedRect(-2, 8, 12, 7, 3);
  g.strokeRoundedRect(-2, 8, 12, 7, 3);
  g.fillStyle(0xffffff, 1);
  g.fillRect(0, 9, 8, 2.5);

  // Hair / Glasses per Founder
  g.lineStyle(3, OUTLINE, 1);
  if (id === 'mark') {
    // Curly brown hair
    g.fillStyle(0x7b4b2a, 1);
    const curls = [
      [-18, -24, 10],
      [-7, -29, 11],
      [6, -29, 11],
      [18, -23, 10],
      [-23, -15, 8],
    ];
    curls.forEach(([cx, cy, r]) => {
      g.fillCircle(cx, cy, r);
      g.strokeCircle(cx, cy, r);
    });
  } else if (id === 'jeff') {
    // Shiny bald head highlight
    g.lineStyle(0, 0, 0);
    g.fillStyle(0xffffff, 0.45);
    g.fillEllipse(-8, -19, 12, 6);
  } else if (id === 'mukesh') {
    // Dark swept hair
    g.fillStyle(0x27191b, 1);
    drawCurvedPolygon(g, -24, -12, (p) => {
      p.quadraticBezierTo(2, -33, -24, -34);
      p.quadraticBezierTo(22, -16, 24, -31);
      p.quadraticBezierTo(-14, -18, 6, -21);
    });
  } else if (id === 'jensen') {
    // Silver-grey parted hair
    g.fillStyle(0xc5c9d3, 1);
    drawCurvedPolygon(g, -25, -10, (p) => {
      p.quadraticBezierTo(4, -33, -26, -34);
      p.quadraticBezierTo(24, -14, 25, -31);
      p.quadraticBezierTo(-14, -17, 8, -22);
    });
    // Signature black glasses
    g.lineStyle(3, 0x1a1a1f, 1);
    g.strokeRoundedRect(-14, -10, 15, 13, 3);
    g.strokeRoundedRect(5, -10, 15, 13, 3);
    g.beginPath();
    g.moveTo(1, -4);
    g.lineTo(5, -4);
    g.moveTo(-22, -4);
    g.lineTo(-14, -4);
    g.strokePath();
  } else if (id === 'elon') {
    // Wavy dark-brown swoop hair
    g.fillStyle(0x4b2c20, 1);
    drawCurvedPolygon(g, -24, -10, (p) => {
      p.quadraticBezierTo(-3, -34, -27, -33);
      p.lineTo(10, -37);
      p.quadraticBezierTo(23, -15, 25, -30);
      p.quadraticBezierTo(-15, -17, 6, -22);
    });
  }

  head.add(g);
}

function drawVillainHead(scene: Phaser.Scene, head: Phaser.GameObjects.Container, id: VillainId) {
  const g = scene.add.graphics();
  g.lineStyle(3, OUTLINE, 1);

  if (id === 'doom') {
    // Green hood
    g.fillStyle(0x3f5b3a, 1);
    g.fillRoundedRect(-28, -34, 56, 56, 22);
    g.strokeRoundedRect(-28, -34, 56, 56, 22);

    // Metallic silver faceplate
    g.fillStyle(0xb0b8c1, 1);
    g.fillRoundedRect(-20, -22, 40, 38, 12);
    g.strokeRoundedRect(-20, -22, 40, 38, 12);

    // Mask brow & lines
    g.fillStyle(0x7c8590, 1);
    g.fillRect(-13, 6, 26, 6);
    g.fillStyle(0x1f242b, 1);
    g.fillEllipse(-8, -5, 9, 6);
    g.fillEllipse(8, -5, 9, 6);
    // Glowing eyes
    g.fillStyle(0xffffff, 1);
    g.fillCircle(-8, -5, 2.5);
    g.fillCircle(8, -5, 2.5);
    // Angry hood shadow lines
    g.lineStyle(3, 0x263823, 1);
    g.beginPath();
    g.moveTo(-14, -12);
    g.lineTo(-3, -9);
    g.moveTo(3, -9);
    g.lineTo(14, -12);
    g.strokePath();
    head.add(g);
    return;
  }

  // Standard villain face
  const skin = id === 'mallya' ? SKIN_WARM : SKIN_LIGHT;
  g.fillStyle(skin, 1);
  g.fillCircle(-23, -2, 7);
  g.strokeCircle(-23, -2, 7);
  g.fillCircle(23, -2, 7);
  g.strokeCircle(23, -2, 7);

  g.fillRoundedRect(-23, -28, 46, 46, 19);
  g.strokeRoundedRect(-23, -28, 46, 46, 19);

  if (id === 'mallya') {
    // Gold earring
    g.fillStyle(0xfbbf24, 1);
    g.fillCircle(23, 4, 3);
    // White swept hair + beard
    g.fillStyle(0xe5e7eb, 1);
    drawCurvedPolygon(g, -24, -12, (p) => {
      p.quadraticBezierTo(0, -35, -25, -36);
      p.quadraticBezierTo(24, -12, 25, -34);
      p.quadraticBezierTo(-24, -12, 5, -22);
    });
    // White beard & mustache
    g.fillRoundedRect(-17, 5, 34, 15, 7);
    g.strokeRoundedRect(-17, 5, 34, 15, 7);
    // Black sunglasses
    g.fillStyle(0x18181b, 1);
    g.fillRoundedRect(-20, -10, 17, 11, 3);
    g.fillRoundedRect(1, -10, 17, 11, 3);
    g.strokeRoundedRect(-20, -10, 17, 11, 3);
    g.strokeRoundedRect(1, -10, 17, 11, 3);
    g.beginPath();
    g.moveTo(-3, -6);
    g.lineTo(1, -6);
    g.strokePath();
  } else {
    // Eyes
    g.fillStyle(0xffffff, 1);
    g.fillEllipse(-9, -3, 10, 10);
    g.fillEllipse(8, -3, 10, 10);
    g.lineStyle(2, OUTLINE, 1);
    g.strokeEllipse(-9, -3, 10, 10);
    g.strokeEllipse(8, -3, 10, 10);
    g.fillStyle(0x230a0e, 1);
    g.fillCircle(-10, -3, 3);
    g.fillCircle(7, -3, 3);

    // Scowling eyebrows
    g.lineStyle(3.5, OUTLINE, 1);
    g.beginPath();
    g.moveTo(-16, -12);
    g.lineTo(-4, -9);
    g.moveTo(2, -9);
    g.lineTo(14, -12);
    g.strokePath();

    // Gritted mouth
    g.fillStyle(0x7c101e, 1);
    g.fillRoundedRect(-9, 8, 15, 6, 2);
    g.strokeRoundedRect(-9, 8, 15, 6, 2);

    if (id === 'hitler') {
      // Side-parted dark hair + small square mustache
      g.fillStyle(0x2a2426, 1);
      drawCurvedPolygon(g, -23, -12, (p) => {
        p.quadraticBezierTo(4, -33, -24, -34);
        p.quadraticBezierTo(23, -14, 23, -30);
        p.lineTo(2, -19);
        p.lineTo(-14, -15);
      });
      // Signature small square mustache
      g.fillStyle(0x231a1c, 1);
      g.fillRect(-6, 3, 10, 5);
    } else if (id === 'kim') {
      // High-fade boxy black hair
      g.fillStyle(0x1f1d22, 1);
      g.fillRoundedRect(-20, -35, 40, 16, 5);
      g.strokeRoundedRect(-20, -35, 40, 16, 5);
    } else if (id === 'trump') {
      // Iconic swept golden blonde hair
      g.fillStyle(0xf5c451, 1);
      drawCurvedPolygon(g, -25, -14, (p) => {
        p.quadraticBezierTo(4, -35, -27, -36);
        p.lineTo(22, -31);
        p.quadraticBezierTo(18, -17, 26, -20);
        p.quadraticBezierTo(-25, -14, -2, -23);
      });
    }
  }

  head.add(g);
}

export function createArticulatedFighter(
  scene: Phaser.Scene,
  characterId: FighterCharacterId,
  isFounder: boolean,
  x: number,
  y: number
): ArticulatedFighter {
  const root = scene.add.container(x, y);
  const shadow = scene.add.ellipse(0, 2, 74, 18, 0x8f1a29, 0.45);
  root.add(shadow);

  const bodyGroup = scene.add.container(0, 0);
  root.add(bodyGroup);

  const outfitColors = (() => {
    if (isFounder) {
      return { shirt: 0x1e1d22, pants: 0x2f2f37, shoe: 0xffffff, whiteSneaker: true, tie: null as number | null };
    }
    switch (characterId as VillainId) {
      case 'hitler':
        return { shirt: 0x6f6c68, pants: 0x5c5854, shoe: 0x2b2421, whiteSneaker: false, tie: null };
      case 'kim':
        return { shirt: 0x4c4a4e, pants: 0x403e42, shoe: 0x1e1c1f, whiteSneaker: false, tie: null };
      case 'mallya':
        return { shirt: 0x676b73, pants: 0x565a62, shoe: 0x262428, whiteSneaker: false, tie: null };
      case 'doom':
        return { shirt: 0x456340, pants: 0x7b838d, shoe: 0x2a2d32, whiteSneaker: false, tie: null };
      case 'trump':
        return { shirt: 0x24314c, pants: 0x1e263b, shoe: 0x231d1f, whiteSneaker: false, tie: 0xdc2626 };
    }
  })();

  // Back leg
  const backLeg = scene.add.container(-10, -28);
  const blG = scene.add.graphics();
  blG.lineStyle(3, OUTLINE, 1);
  blG.fillStyle(outfitColors.pants, 1);
  blG.fillRoundedRect(-8, 0, 16, 24, 6);
  blG.strokeRoundedRect(-8, 0, 16, 24, 6);
  backLeg.add(blG);
  addShoe(scene, backLeg, 0, 22, outfitColors.shoe, outfitColors.whiteSneaker);

  // Front leg
  const frontLeg = scene.add.container(10, -28);
  const flG = scene.add.graphics();
  flG.lineStyle(3, OUTLINE, 1);
  flG.fillStyle(outfitColors.pants, 1);
  flG.fillRoundedRect(-8, 0, 16, 24, 6);
  flG.strokeRoundedRect(-8, 0, 16, 24, 6);
  frontLeg.add(flG);
  addShoe(scene, frontLeg, 0, 22, outfitColors.shoe, outfitColors.whiteSneaker);

  // Back arm
  const backArm = scene.add.container(-16, -60);
  const baG = scene.add.graphics();
  baG.lineStyle(3, OUTLINE, 1);
  baG.fillStyle(outfitColors.shirt, 1);
  baG.fillRoundedRect(-8, -4, 15, 18, 6);
  baG.strokeRoundedRect(-8, -4, 15, 18, 6);
  baG.fillStyle(characterId === 'doom' ? 0x9aa3ad : SKIN_LIGHT, 1);
  baG.fillCircle(0, 17, 7);
  baG.strokeCircle(0, 17, 7);
  backArm.add(baG);

  // Torso
  const torso = scene.add.container(0, -48);
  const tG = scene.add.graphics();
  tG.lineStyle(3, OUTLINE, 1);
  tG.fillStyle(outfitColors.shirt, 1);
  tG.fillRoundedRect(-20, -18, 40, 38, 10);
  tG.strokeRoundedRect(-20, -18, 40, 38, 10);

  if (isFounder) {
    // White "Jammie" chest print
    const shirtText = scene.add.text(0, -1, 'Jammie', {
      fontFamily: 'Fredoka, sans-serif',
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#FFFDF9',
    });
    shirtText.setOrigin(0.5);
    torso.add(tG);
    torso.add(shirtText);
  } else {
    if (outfitColors.tie) {
      // White shirt V + red tie
      tG.fillStyle(0xffffff, 1);
      tG.fillTriangle(-6, -17, 6, -17, 0, -3);
      tG.fillStyle(outfitColors.tie, 1);
      tG.fillTriangle(-3, -15, 3, -15, 0, 10);
    } else if (characterId === 'hitler' || characterId === 'doom') {
      // Belt + buckle
      tG.fillStyle(0x2b2320, 1);
      tG.fillRect(-19, 8, 38, 6);
      tG.fillStyle(0xeab308, 1);
      tG.fillRect(-5, 7, 10, 8);
    } else if (characterId === 'mallya' || characterId === 'kim') {
      // Suit buttons
      tG.fillStyle(0xe5e7eb, 1);
      tG.fillCircle(0, -5, 2);
      tG.fillCircle(0, 4, 2);
    }
    torso.add(tG);
  }

  // Front arm
  const frontArm = scene.add.container(16, -60);
  const faG = scene.add.graphics();
  faG.lineStyle(3, OUTLINE, 1);
  faG.fillStyle(outfitColors.shirt, 1);
  faG.fillRoundedRect(-7, -4, 15, 18, 6);
  faG.strokeRoundedRect(-7, -4, 15, 18, 6);
  faG.fillStyle(characterId === 'doom' ? 0x9aa3ad : SKIN_LIGHT, 1);
  faG.fillCircle(0, 17, 7);
  faG.strokeCircle(0, 17, 7);
  frontArm.add(faG);

  // Head
  const head = scene.add.container(0, -88);
  if (isFounder) {
    drawFounderHead(scene, head, characterId as FounderId);
  } else {
    drawVillainHead(scene, head, characterId as VillainId);
  }

  // Guard Shield effect
  const guardShield = scene.add.graphics();
  guardShield.lineStyle(4, 0xffffff, 0.85);
  guardShield.fillStyle(0xffdce0, 0.25);
  guardShield.fillEllipse(20, -54, 26, 86);
  guardShield.strokeEllipse(20, -54, 26, 86);
  guardShield.setVisible(false);

  // Layer order
  bodyGroup.add([backLeg, backArm, torso, frontLeg, head, frontArm, guardShield]);

  return {
    root,
    bodyGroup,
    head,
    torso,
    backArm,
    frontArm,
    backLeg,
    frontLeg,
    guardShield,
    shadow,
    characterId,
    isFounder,
  };
}

export function applyFighterPose(
  fighter: ArticulatedFighter,
  pose: FighterPose,
  timeMs: number,
  facingRight: boolean
): void {
  fighter.bodyGroup.setScale(facingRight ? 1 : -1, 1);
  fighter.guardShield.setVisible(pose === 'crouch');

  // Reset defaults smoothly
  fighter.bodyGroup.y = 0;
  fighter.bodyGroup.angle = 0;
  fighter.head.y = -88;
  fighter.torso.y = -48;
  fighter.torso.angle = 0;
  fighter.frontArm.setPosition(16, -60);
  fighter.frontArm.angle = 0;
  fighter.backArm.setPosition(-16, -60);
  fighter.backArm.angle = 0;
  fighter.frontLeg.setPosition(10, -28);
  fighter.frontLeg.angle = 0;
  fighter.backLeg.setPosition(-10, -28);
  fighter.backLeg.angle = 0;

  if (pose === 'idle') {
    const bob = Math.sin(timeMs * 0.006) * 2.5;
    fighter.torso.y = -48 + bob;
    fighter.head.y = -88 + bob * 1.1;
    fighter.frontArm.angle = -22 + Math.sin(timeMs * 0.006) * 6;
    fighter.backArm.angle = 18 - Math.sin(timeMs * 0.006) * 6;
  } else if (pose === 'walk') {
    const stride = Math.sin(timeMs * 0.016);
    fighter.frontLeg.angle = stride * 26;
    fighter.backLeg.angle = -stride * 26;
    fighter.frontArm.angle = -stride * 28;
    fighter.backArm.angle = stride * 28;
    fighter.bodyGroup.y = Math.abs(stride) * -4;
  } else if (pose === 'jump') {
    fighter.frontLeg.angle = -28;
    fighter.backLeg.angle = 22;
    fighter.frontArm.angle = -55;
    fighter.backArm.angle = 45;
  } else if (pose === 'crouch') {
    fighter.bodyGroup.y = 14;
    fighter.torso.angle = 10;
    fighter.frontArm.setPosition(18, -56);
    fighter.frontArm.angle = -95;
    fighter.backArm.setPosition(8, -58);
    fighter.backArm.angle = -80;
  } else if (pose === 'punch') {
    fighter.torso.angle = 12;
    fighter.frontArm.setPosition(22, -62);
    fighter.frontArm.angle = -92;
    fighter.backArm.setPosition(-18, -58);
    fighter.backArm.angle = 35;
    fighter.frontLeg.angle = -14;
    fighter.backLeg.angle = 18;
  } else if (pose === 'kick') {
    fighter.torso.angle = -14;
    fighter.frontLeg.setPosition(16, -42);
    fighter.frontLeg.angle = -96;
    fighter.backLeg.angle = 10;
    fighter.frontArm.angle = 35;
    fighter.backArm.angle = -45;
  } else if (pose === 'special') {
    fighter.torso.angle = 14;
    fighter.frontArm.setPosition(24, -62);
    fighter.frontArm.angle = -90;
    fighter.backArm.setPosition(12, -56);
    fighter.backArm.angle = -84;
    fighter.frontLeg.angle = -18;
    fighter.backLeg.angle = 22;
  } else if (pose === 'hurt') {
    fighter.bodyGroup.angle = -16;
    fighter.frontArm.angle = 45;
    fighter.backArm.angle = 65;
  } else if (pose === 'victory') {
    const bounce = Math.abs(Math.sin(timeMs * 0.009)) * 7;
    fighter.bodyGroup.y = -bounce;
    fighter.frontArm.angle = -145;
    fighter.backArm.angle = 145;
  } else if (pose === 'ko') {
    fighter.bodyGroup.angle = -86;
    fighter.bodyGroup.y = -14;
  }
}
