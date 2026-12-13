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
const STROKE_MAIN = 2.6;
const STROKE_DETAIL = 1.7;

// Shared articulated rig anchor coordinates (bodyGroup space, y = 0 is floor)
const HEAD_Y = -98;
const TORSO_Y = -62;
const FRONT_ARM_X = 19;
const FRONT_ARM_Y = -77;
const BACK_ARM_X = -17;
const BACK_ARM_Y = -77;
const FRONT_LEG_X = 9.5;
const FRONT_LEG_Y = -40;
const BACK_LEG_X = -8.5;
const BACK_LEG_Y = -40;

interface SkinPalette {
  base: number;
  shadow: number;
  highlight: number;
  cheek: number;
  eyeIris: number;
}

const SKIN_PALETTES: Record<FighterCharacterId, SkinPalette> = {
  mark: { base: 0xf7cbb0, shadow: 0xdfa280, highlight: 0xffe2ce, cheek: 0xec8e7e, eyeIris: 0x4b3832 },
  jeff: { base: 0xf0bc99, shadow: 0xd5946d, highlight: 0xffd7bc, cheek: 0xe38570, eyeIris: 0x485665 },
  mukesh: { base: 0xd9966b, shadow: 0xb66e46, highlight: 0xecb28b, cheek: 0xc96b55, eyeIris: 0x311d17 },
  jensen: { base: 0xf4c5a3, shadow: 0xd89c75, highlight: 0xffddc4, cheek: 0xe68875, eyeIris: 0x2d1e1a },
  elon: { base: 0xf6c9ad, shadow: 0xdc9f7c, highlight: 0xffe1cc, cheek: 0xe98c7a, eyeIris: 0x465a6e },
  hitler: { base: 0xf1c2a5, shadow: 0xd49674, highlight: 0xffdbc4, cheek: 0xdf8272, eyeIris: 0x415364 },
  kim: { base: 0xf0be9c, shadow: 0xd2946e, highlight: 0xffd8bc, cheek: 0xe18372, eyeIris: 0x2a1a17 },
  mallya: { base: 0xd69064, shadow: 0xb0683f, highlight: 0xeaad84, cheek: 0xc46750, eyeIris: 0x2e1c16 },
  doom: { base: 0xb0b8c1, shadow: 0x7c8590, highlight: 0xdbe2ea, cheek: 0x9aa3ad, eyeIris: 0xfff3b0 },
  trump: { base: 0xf2b587, shadow: 0xd28b5b, highlight: 0xffcfab, cheek: 0xe27e66, eyeIris: 0x4d6b88 },
};

function mixColor(color: number, target: number, amount: number): number {
  const r1 = (color >> 16) & 0xff;
  const g1 = (color >> 8) & 0xff;
  const b1 = color & 0xff;
  const r2 = (target >> 16) & 0xff;
  const g2 = (target >> 8) & 0xff;
  const b2 = target & 0xff;
  const r = Math.round(r1 + (r2 - r1) * amount);
  const g = Math.round(g1 + (g2 - g1) * amount);
  const b = Math.round(b1 + (b2 - b1) * amount);
  return (r << 16) | (g << 8) | b;
}

function darken(color: number, amount: number): number {
  return mixColor(color, 0x16070b, amount);
}

function lighten(color: number, amount: number): number {
  return mixColor(color, 0xfff8f2, amount);
}

// Explicit helper so control point comes before endpoint (matching Canvas intuition while calling Phaser's (endX, endY, cpX, cpY))
function qCurve(
  p: Phaser.Curves.Path,
  cpX: number,
  cpY: number,
  endX: number,
  endY: number
) {
  p.quadraticBezierTo(endX, endY, cpX, cpY);
}

function drawCurvedPolygon(
  g: Phaser.GameObjects.Graphics,
  startX: number,
  startY: number,
  buildPath: (path: Phaser.Curves.Path) => void,
  stroke = true
) {
  const path = new Phaser.Curves.Path(startX, startY);
  buildPath(path);
  const pts = path.getPoints(12);
  g.fillPoints(pts, true, true);
  if (stroke) {
    g.strokePoints(pts, true, true);
  }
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

interface OutfitColors {
  shirt: number;
  pants: number;
  shoe: number;
  whiteSneaker: boolean;
  tie: number | null;
  longSleeve: boolean;
  cuffColor: number | null;
  armoredLimbs: boolean;
}

function getOutfitColors(characterId: FighterCharacterId, isFounder: boolean): OutfitColors {
  if (isFounder) {
    return {
      shirt: 0x222028,
      pants: 0x2d2e38,
      shoe: 0xf7f7fa,
      whiteSneaker: true,
      tie: null,
      longSleeve: false,
      cuffColor: null,
      armoredLimbs: false,
    };
  }
  switch (characterId as VillainId) {
    case 'hitler':
      return {
        shirt: 0x6f6b64,
        pants: 0x58544e,
        shoe: 0x2a211d,
        whiteSneaker: false,
        tie: null,
        longSleeve: true,
        cuffColor: null,
        armoredLimbs: false,
      };
    case 'kim':
      return {
        shirt: 0x49474d,
        pants: 0x3b393f,
        shoe: 0x1e1c20,
        whiteSneaker: false,
        tie: null,
        longSleeve: true,
        cuffColor: null,
        armoredLimbs: false,
      };
    case 'mallya':
      return {
        shirt: 0x616773,
        pants: 0x4f545f,
        shoe: 0x262226,
        whiteSneaker: false,
        tie: null,
        longSleeve: true,
        cuffColor: 0xf8fafc,
        armoredLimbs: false,
      };
    case 'doom':
      return {
        shirt: 0x43623e,
        pants: 0x767f8a,
        shoe: 0x8c96a3,
        whiteSneaker: false,
        tie: null,
        longSleeve: true,
        cuffColor: 0x9aa4b0,
        armoredLimbs: true,
      };
    case 'trump':
      return {
        shirt: 0x243352,
        pants: 0x1e2942,
        shoe: 0x241d1e,
        whiteSneaker: false,
        tie: 0xdc2626,
        longSleeve: true,
        cuffColor: 0xf8fafc,
        armoredLimbs: false,
      };
  }
}

function drawShoe(
  scene: Phaser.Scene,
  container: Phaser.GameObjects.Container,
  shoeColor: number,
  whiteSneaker: boolean,
  armored: boolean,
  isBack: boolean
) {
  const g = scene.add.graphics();
  const base = isBack ? darken(shoeColor, 0.16) : shoeColor;
  const hi = lighten(base, 0.22);
  const sh = darken(base, 0.25);

  g.lineStyle(STROKE_MAIN, OUTLINE, 1);

  if (whiteSneaker) {
    // Sculpted athletic sneaker (spans y = 31..40, x = -7..17)
    g.fillStyle(base, 1);
    drawCurvedPolygon(g, -7, 32, (p) => {
      p.lineTo(4, 31);
      qCurve(p, 16, 33, 17, 37);
      p.lineTo(17, 40);
      p.lineTo(-7, 40);
    });

    // Upper panel highlight & crimson heel accent
    g.fillStyle(hi, 0.85);
    g.fillRoundedRect(-4, 32.5, 13, 3.5, 2);
    g.fillStyle(isBack ? 0x9e1b2e : 0xd9263e, 1);
    g.fillRoundedRect(-6.5, 32.5, 4, 4.5, 1.5);

    // Midsole & lace dashes
    g.fillStyle(isBack ? 0xbec4d0 : 0xdde1eb, 1);
    g.fillRect(-6, 37.5, 22, 2.5);
    g.lineStyle(1.4, OUTLINE, 0.85);
    g.beginPath();
    g.moveTo(3, 33.5);
    g.lineTo(6.5, 34);
    g.moveTo(5.5, 34.8);
    g.lineTo(9, 35.3);
    g.strokePath();
  } else if (armored) {
    // Dr. Doom metallic sabaton boot
    g.fillStyle(base, 1);
    drawCurvedPolygon(g, -7, 30, (p) => {
      p.lineTo(5, 30);
      qCurve(p, 16, 32, 17, 37);
      p.lineTo(17, 40);
      p.lineTo(-7, 40);
    });
    g.fillStyle(hi, 0.7);
    g.fillRoundedRect(-3, 31.5, 12, 3.5, 1.5);
    g.fillStyle(sh, 1);
    g.fillRect(-6.5, 37.5, 23, 2.5);
    g.lineStyle(1.4, OUTLINE, 0.85);
    g.lineBetween(4, 31, 4, 37);
  } else {
    // Sleek dress shoe / boot
    g.fillStyle(base, 1);
    drawCurvedPolygon(g, -7, 32, (p) => {
      p.lineTo(4, 32);
      qCurve(p, 16, 34, 17, 37.5);
      p.lineTo(17, 40);
      p.lineTo(-7, 40);
    });
    g.fillStyle(hi, 0.45);
    g.fillEllipse(4, 35, 12, 3.5);
    g.fillStyle(sh, 1);
    g.fillRect(-6.5, 38, 23, 2);
  }

  container.add(g);
}

function drawLeg(
  scene: Phaser.Scene,
  container: Phaser.GameObjects.Container,
  outfit: OutfitColors,
  isBack: boolean
) {
  const g = scene.add.graphics();
  const base = isBack ? darken(outfit.pants, 0.18) : outfit.pants;
  const hi = lighten(base, 0.16);
  const sh = darken(base, 0.24);

  // Rounded hip cap + tapered thigh, subtle knee break, sculpted calf (y = -4..32)
  g.lineStyle(STROKE_MAIN, OUTLINE, 1);
  g.fillStyle(base, 1);
  drawCurvedPolygon(g, -8.5, 0, (p) => {
    qCurve(p, 0, -6, 8.5, 0);
    p.lineTo(7.5, 17);
    p.lineTo(6, 32);
    p.lineTo(-5.5, 32);
    p.lineTo(-7, 19);
    qCurve(p, -8.5, 10, -8.5, 0);
  });

  // Front highlight & rear depth shadow
  g.fillStyle(hi, 0.48);
  g.fillRoundedRect(1.5, 3, 4.5, 26, 2);
  g.fillStyle(sh, 0.55);
  g.fillRoundedRect(-6.5, 3, 3.5, 26, 2);

  // Subtle knee crease & pant cuff
  if (outfit.armoredLimbs) {
    g.fillStyle(lighten(base, 0.25), 1);
    g.lineStyle(STROKE_DETAIL, OUTLINE, 1);
    g.fillRoundedRect(-6, 13, 13, 8, 3);
    g.strokeRoundedRect(-6, 13, 13, 8, 3);
  } else {
    g.lineStyle(1.6, sh, 0.9);
    g.beginPath();
    g.moveTo(-4, 16.5);
    g.lineTo(5, 17.5);
    g.strokePath();
    g.lineStyle(1.6, OUTLINE, 0.75);
    g.lineBetween(-5.5, 30, 6, 30);
  }

  container.add(g);
  drawShoe(scene, container, outfit.shoe, outfit.whiteSneaker, outfit.armoredLimbs, isBack);
}

function drawArm(
  scene: Phaser.Scene,
  container: Phaser.GameObjects.Container,
  outfit: OutfitColors,
  skin: SkinPalette,
  isBack: boolean
) {
  const g = scene.add.graphics();
  const sleeveBase = isBack ? darken(outfit.shirt, 0.18) : outfit.shirt;
  const sleeveHi = lighten(sleeveBase, 0.18);
  const sleeveSh = darken(sleeveBase, 0.24);
  const handSkin = isBack ? darken(skin.base, 0.15) : skin.base;
  const handSh = darken(handSkin, 0.22);
  const handHi = lighten(handSkin, 0.2);

  g.lineStyle(STROKE_MAIN, OUTLINE, 1);

  if (outfit.longSleeve) {
    // Full sleeve from shoulder socket (0,0) down to wrist (y = 29)
    g.fillStyle(sleeveBase, 1);
    drawCurvedPolygon(g, -7.5, 0, (p) => {
      qCurve(p, 0, -7, 8, 0);
      p.lineTo(7, 16);
      p.lineTo(5.8, 29);
      p.lineTo(-5.5, 29);
      p.lineTo(-6.8, 16);
    });
    g.fillStyle(sleeveHi, 0.45);
    g.fillRoundedRect(1.5, 2, 4, 24, 2);
    g.fillStyle(sleeveSh, 0.5);
    g.fillRoundedRect(-5.8, 2, 3, 24, 2);

    if (outfit.armoredLimbs) {
      // Dr. Doom metallic gauntlet vambrace on forearm
      const metal = isBack ? 0x7b8490 : 0x9fa8b4;
      g.fillStyle(metal, 1);
      g.lineStyle(STROKE_DETAIL, OUTLINE, 1);
      g.fillRoundedRect(-6.5, 14, 13, 16, 4);
      g.strokeRoundedRect(-6.5, 14, 13, 16, 4);
      g.fillStyle(lighten(metal, 0.35), 0.7);
      g.fillRoundedRect(0, 15.5, 4, 13, 2);
    } else {
      // Elbow fold crease
      g.lineStyle(1.5, sleeveSh, 0.9);
      g.lineBetween(-4.5, 15.5, 4.5, 16.5);
      // Shirt cuff peek for suited villains
      if (outfit.cuffColor) {
        g.fillStyle(isBack ? darken(outfit.cuffColor, 0.14) : outfit.cuffColor, 1);
        g.fillRect(-5, 27, 10.5, 3);
      }
    }
  } else {
    // Founder short-sleeve athletic t-shirt + contoured bare forearm
    g.fillStyle(handSkin, 1);
    drawCurvedPolygon(g, -6, 11, (p) => {
      p.lineTo(6.5, 11);
      qCurve(p, 7, 18, 5, 30);
      p.lineTo(-4.8, 30);
      qCurve(p, -6.5, 19, -6, 11);
    });
    g.fillStyle(handHi, 0.55);
    g.fillRoundedRect(1, 14, 3.5, 13, 1.5);
    g.fillStyle(handSh, 0.45);
    g.fillRoundedRect(-5, 14, 2.5, 13, 1.5);

    // Subtle elbow definition
    g.lineStyle(1.4, handSh, 0.85);
    g.lineBetween(-4, 16.5, 1.5, 17);

    // Short sleeve cap
    g.lineStyle(STROKE_MAIN, OUTLINE, 1);
    g.fillStyle(sleeveBase, 1);
    drawCurvedPolygon(g, -8, 0, (p) => {
      qCurve(p, 0, -7, 8.5, 0);
      p.lineTo(7.5, 14);
      p.lineTo(-7.2, 14);
    });
    g.fillStyle(sleeveHi, 0.45);
    g.fillRoundedRect(1.5, 1, 4.5, 11, 2);
    g.lineStyle(1.5, sleeveSh, 0.85);
    g.lineBetween(-6.5, 12, 6.8, 12);
  }

  // Sculpted cartoon fist / hand (y = 28.5..40)
  const fistBase = outfit.armoredLimbs ? (isBack ? 0x7c8591 : 0xa5aeb9) : handSkin;
  const fistSh = darken(fistBase, 0.24);
  const fistHi = lighten(fistBase, 0.25);

  g.lineStyle(STROKE_MAIN, OUTLINE, 1);
  g.fillStyle(fistBase, 1);
  g.fillRoundedRect(-6.5, 28.5, 13.5, 11.5, 5);
  g.strokeRoundedRect(-6.5, 28.5, 13.5, 11.5, 5);

  g.fillStyle(fistHi, 0.6);
  g.fillRoundedRect(-3.5, 30, 8, 3.5, 1.5);
  g.fillStyle(fistSh, 0.45);
  g.fillRoundedRect(-5.5, 35.5, 11, 3.5, 1.5);

  // Curled finger grooves
  g.lineStyle(1.5, OUTLINE, 0.85);
  g.beginPath();
  g.moveTo(-2, 34);
  g.lineTo(-2, 38.5);
  g.moveTo(2.2, 34);
  g.lineTo(2.2, 38.5);
  g.strokePath();

  // Tucked thumb silhouette on front side
  g.fillStyle(fistBase, 1);
  g.lineStyle(1.8, OUTLINE, 1);
  g.fillRoundedRect(2.5, 29, 5, 6, 2.2);
  g.strokeRoundedRect(2.5, 29, 5, 6, 2.2);

  container.add(g);
}

function drawTorso(
  scene: Phaser.Scene,
  torso: Phaser.GameObjects.Container,
  characterId: FighterCharacterId,
  isFounder: boolean,
  outfit: OutfitColors,
  skin: SkinPalette
) {
  const g = scene.add.graphics();
  const base = outfit.shirt;
  const hi = lighten(base, 0.16);
  const sh = darken(base, 0.26);

  // Neck column anchored at top of torso so head bobs naturally without floating
  if (characterId !== 'doom') {
    g.lineStyle(STROKE_MAIN, OUTLINE, 1);
    g.fillStyle(skin.base, 1);
    g.fillRoundedRect(-6.5, -28, 14, 13, 4);
    g.strokeRoundedRect(-6.5, -28, 14, 13, 4);
    // Chin shadow on upper neck
    g.fillStyle(skin.shadow, 0.75);
    g.fillEllipse(0.5, -22, 11, 6);
  }

  // Natural athletic V-tapered torso silhouette (shoulders +/-22, waist +/-17, y = -20..+23)
  g.lineStyle(STROKE_MAIN, OUTLINE, 1);
  g.fillStyle(base, 1);
  drawCurvedPolygon(g, -22, -14, (p) => {
    qCurve(p, -10, -21, 0, -20);
    qCurve(p, 10, -21, 22, -14);
    qCurve(p, 21, -2, 17, 16);
    p.lineTo(18, 22);
    qCurve(p, 0, 24, -18, 22);
    p.lineTo(-17, 16);
    qCurve(p, -21, -2, -22, -14);
  });

  // Subtle torso shading (depth on back/left, soft chest highlight on front/right)
  g.fillStyle(sh, 0.52);
  g.fillRoundedRect(-18.5, -14, 6, 33, 3);
  g.fillStyle(hi, 0.32);
  g.fillEllipse(7, -8, 18, 14);

  if (isFounder) {
    // Ribbed crew collar
    g.lineStyle(2, OUTLINE, 1);
    g.fillStyle(lighten(base, 0.08), 1);
    g.fillEllipse(0.5, -18, 16, 6);
    g.strokeEllipse(0.5, -18, 16, 6);

    // Subtle chest fold & bottom tee hem
    g.lineStyle(1.4, sh, 0.75);
    const foldPath = new Phaser.Curves.Path(-13, 6);
    qCurve(foldPath, 0, 8.5, 13, 6);
    g.strokePoints(foldPath.getPoints(8), false);
    g.lineStyle(1.5, hi, 0.35);
    g.lineBetween(-16, 19, 16, 19);

    const shirtText = scene.add.text(0.5, -2, 'Jammie', {
      fontFamily: 'Fredoka, sans-serif',
      fontSize: '10.5px',
      fontStyle: 'bold',
      color: '#FFFDF9',
    });
    shirtText.setOrigin(0.5);
    torso.add([g, shirtText]);
    return;
  }

  // Villain outfit tailoring & iconic chest details
  if (outfit.tie) {
    // Trump: White dress shirt V + crimson power tie + tailored suit lapels
    g.fillStyle(0xf8fafc, 1);
    g.fillTriangle(-7, -19, 8, -19, 0.5, -1);
    g.fillStyle(outfit.tie, 1);
    g.lineStyle(1.5, OUTLINE, 0.8);
    g.fillTriangle(-3, -17, 4, -17, 0.5, 11);
    g.strokeTriangle(-3, -17, 4, -17, 0.5, 11);
    g.fillRoundedRect(-2.5, -18.5, 6, 4.5, 1.5);
    g.fillStyle(lighten(outfit.tie, 0.3), 0.7);
    g.fillRect(-0.5, -12, 1.5, 14);

    g.lineStyle(2, OUTLINE, 0.9);
    g.fillStyle(lighten(base, 0.12), 1);
    g.fillTriangle(-11, -18, -5, -18, -1, -2);
    g.fillTriangle(12, -18, 6, -18, 2, -2);
    g.strokeTriangle(-11, -18, -5, -18, -1, -2);
    g.strokeTriangle(12, -18, 6, -18, 2, -2);
  } else if (characterId === 'mallya') {
    // Tailored blazer lapels, crisp shirt peek, crimson pocket square & suit buttons
    g.fillStyle(0xf8fafc, 1);
    g.fillTriangle(-5.5, -19, 6.5, -19, 0.5, -5);
    g.lineStyle(1.8, OUTLINE, 0.9);
    g.fillStyle(lighten(base, 0.12), 1);
    g.fillTriangle(-10, -18, -4.5, -18, 0, -4);
    g.fillTriangle(11, -18, 5.5, -18, 1, -4);
    g.fillStyle(0xdc2626, 1);
    g.fillTriangle(8, -8, 14, -8, 11, -12);
    g.fillStyle(0xe5e7eb, 1);
    g.fillCircle(0.5, 2, 1.8);
    g.fillCircle(0.5, 10, 1.8);
  } else if (characterId === 'kim') {
    // Structured Mao collar & center button placket
    g.fillStyle(darken(base, 0.15), 1);
    g.lineStyle(1.8, OUTLINE, 0.9);
    g.fillRoundedRect(-7, -21, 15, 5, 2);
    g.strokeRoundedRect(-7, -21, 15, 5, 2);
    g.lineStyle(1.5, OUTLINE, 0.65);
    g.lineBetween(0.5, -16, 0.5, 21);
    g.fillStyle(0x9ca3af, 1);
    g.fillCircle(0.5, -7, 1.8);
    g.fillCircle(0.5, 2, 1.8);
    g.fillCircle(0.5, 11, 1.8);
  } else if (characterId === 'hitler') {
    // Military tunic chest pockets, diagonal Sam Browne strap & waist belt
    g.lineStyle(1.8, OUTLINE, 0.85);
    g.fillStyle(lighten(base, 0.1), 1);
    g.fillRoundedRect(-14, -9, 9, 8, 2);
    g.strokeRoundedRect(-14, -9, 9, 8, 2);
    g.fillRoundedRect(6, -9, 9, 8, 2);
    g.strokeRoundedRect(6, -9, 9, 8, 2);
    g.fillStyle(0x2d231e, 1);
    g.fillPoints(
      [
        new Phaser.Math.Vector2(-16, -17),
        new Phaser.Math.Vector2(-11, -18),
        new Phaser.Math.Vector2(14, 11),
        new Phaser.Math.Vector2(9, 13),
      ],
      true,
      true
    );
    g.fillStyle(0x2b221e, 1);
    g.fillRect(-17.5, 11, 35, 5.5);
    g.strokeRect(-17.5, 11, 35, 5.5);
    g.fillStyle(0xeab308, 1);
    g.fillRoundedRect(-4, 10.5, 9, 6.5, 1.5);
    g.strokeRoundedRect(-4, 10.5, 9, 6.5, 1.5);
  } else if (characterId === 'doom') {
    // Latverian green tunic + silver armor shoulder pauldrons/clasps + belt
    g.lineStyle(2, OUTLINE, 1);
    g.fillStyle(0xb0b8c1, 1);
    g.fillRoundedRect(-22, -19, 13, 9, 4);
    g.strokeRoundedRect(-22, -19, 13, 9, 4);
    g.fillRoundedRect(9, -19, 13, 9, 4);
    g.strokeRoundedRect(9, -19, 13, 9, 4);
    g.fillStyle(0xfbbf24, 1);
    g.fillCircle(-11, -13, 3.2);
    g.strokeCircle(-11, -13, 3.2);
    g.fillCircle(12, -13, 3.2);
    g.strokeCircle(12, -13, 3.2);
    g.fillStyle(0x2b2320, 1);
    g.fillRect(-17.5, 10.5, 35, 5.5);
    g.strokeRect(-17.5, 10.5, 35, 5.5);
    g.fillStyle(0xeab308, 1);
    g.fillRoundedRect(-4.5, 10, 9.5, 6.5, 1.5);
    g.strokeRoundedRect(-4.5, 10, 9.5, 6.5, 1.5);
  }

  torso.add(g);
}

function drawBaseHeadShape(
  g: Phaser.GameObjects.Graphics,
  skin: SkinPalette,
  opts: { jawWidth?: number; cheekFullness?: number; browHeight?: number } = {}
) {
  const jawW = opts.jawWidth ?? 13;
  const cheek = opts.cheekFullness ?? 17;
  const topY = -20 + (opts.browHeight ?? 0);

  // Back ear (3/4 view: ear sits cleanly on the rear/left side of head)
  g.lineStyle(STROKE_MAIN, OUTLINE, 1);
  g.fillStyle(skin.shadow, 1);
  g.fillEllipse(-17, -1, 8, 11);
  g.strokeEllipse(-17, -1, 8, 11);
  g.lineStyle(1.4, OUTLINE, 0.75);
  g.beginPath();
  g.arc(-17, -1, 2.8, 0.7, 3.8);
  g.strokePath();

  // Sculpted 3/4 cranium & jawline (~35x36px, proportional to body)
  g.lineStyle(STROKE_MAIN, OUTLINE, 1);
  g.fillStyle(skin.base, 1);
  drawCurvedPolygon(g, -16.5, -4, (p) => {
    qCurve(p, -16.5, topY, 0.5, topY - 1);
    qCurve(p, 17.5, topY, 17, -4);
    qCurve(p, cheek, 7, jawW, 11.5);
    qCurve(p, 4, 16.5, -2, 16);
    qCurve(p, -13, 13.5, -16, 4);
  });

  // Subtle forehead highlight & jawline/cheek shading
  g.fillStyle(skin.highlight, 0.45);
  g.fillEllipse(4, -12, 14, 7);
  g.fillStyle(skin.shadow, 0.35);
  g.fillEllipse(-9, 8, 9, 10);

  // Cheek warmth
  g.fillStyle(skin.cheek, 0.38);
  g.fillEllipse(-6, 4.5, 7, 4.5);
  g.fillEllipse(12, 4.5, 6, 4);
}

function drawEyesAndNose(
  g: Phaser.GameObjects.Graphics,
  skin: SkinPalette,
  opts: {
    browTilt?: number;
    angry?: boolean;
    eyeSquint?: number;
    eyeColor?: number;
  } = {}
) {
  const browTilt = opts.browTilt ?? 2.2;
  const eyeH = 8.8 - (opts.eyeSquint ?? 0);

  // Left (far-side) & Right (near-side) eyes in 3/4 perspective
  g.fillStyle(0xffffff, 1);
  g.fillEllipse(-2.5, -3, 8.2, eyeH);
  g.fillEllipse(9.8, -3, 7.6, eyeH);
  g.lineStyle(1.7, OUTLINE, 1);
  g.strokeEllipse(-2.5, -3, 8.2, eyeH);
  g.strokeEllipse(9.8, -3, 7.6, eyeH);

  // Iris & pupil
  const iris = opts.eyeColor ?? skin.eyeIris;
  g.fillStyle(iris, 1);
  g.fillCircle(-1.2, -2.8, 2.7);
  g.fillCircle(10.8, -2.8, 2.6);
  g.fillStyle(0x16070b, 1);
  g.fillCircle(-1.1, -2.8, 1.5);
  g.fillCircle(10.9, -2.8, 1.5);

  // Specular glint
  g.fillStyle(0xffffff, 1);
  g.fillCircle(-2, -4, 1);
  g.fillCircle(10, -4, 1);

  // Sculpted 3/4 nose bridge & tip shadow
  g.lineStyle(1.8, skin.shadow, 0.95);
  g.beginPath();
  g.moveTo(4.8, -3.5);
  g.lineTo(6.5, 2.2);
  g.lineTo(3.8, 3.2);
  g.strokePath();

  // Expressive eyebrows
  g.lineStyle(2.8, opts.angry ? OUTLINE : 0x2b1215, 1);
  g.beginPath();
  g.moveTo(-7.5, -9.5 - browTilt * 0.4);
  g.lineTo(1.5, -9.5 + browTilt);
  g.moveTo(6.2, -9.5 + browTilt);
  g.lineTo(14.5, -9.5 - browTilt * 0.4);
  g.strokePath();
}

function drawFounderHead(scene: Phaser.Scene, head: Phaser.GameObjects.Container, id: FounderId) {
  const g = scene.add.graphics();
  const skin = SKIN_PALETTES[id];

  const faceOpts =
    id === 'mukesh'
      ? { jawWidth: 14, cheekFullness: 17.5 }
      : id === 'elon'
        ? { jawWidth: 14, cheekFullness: 17 }
        : { jawWidth: 12.5, cheekFullness: 16.5 };

  drawBaseHeadShape(g, skin, faceOpts);
  drawEyesAndNose(g, skin, { browTilt: id === 'jensen' ? 2.5 : 2.0 });

  // Confident battle grin / mouth
  g.fillStyle(0x7c101e, 1);
  g.lineStyle(1.8, OUTLINE, 1);
  g.fillRoundedRect(0, 7, 10, 5.2, 2.4);
  g.strokeRoundedRect(0, 7, 10, 5.2, 2.4);
  g.fillStyle(0xffffff, 1);
  g.fillRect(1.5, 7.8, 7, 1.8);

  // Subtle chin crease
  g.lineStyle(1.4, skin.shadow, 0.85);
  g.lineBetween(1.5, 13.8, 6.5, 13.8);

  // Founder-specific hair & signature details
  g.lineStyle(STROKE_MAIN, OUTLINE, 1);

  if (id === 'mark') {
    // Curly textured brown hair silhouette with highlight curls
    g.fillStyle(0x744427, 1);
    const curls = [
      [-14, -15, 6.5],
      [-7, -20, 7.5],
      [2, -21, 7.5],
      [11, -18, 6.8],
      [-16.5, -8, 5.5],
    ];
    curls.forEach(([cx, cy, r]) => {
      g.fillCircle(cx, cy, r);
      g.strokeCircle(cx, cy, r);
    });
    g.fillEllipse(-1, -17, 22, 10);
    g.fillStyle(0x9a603b, 0.65);
    g.fillCircle(-5, -20, 3.2);
    g.fillCircle(4, -20, 3.2);
  } else if (id === 'jeff') {
    // Clean sculpted bald dome with dual-tone shine
    g.lineStyle(0, 0, 0);
    g.fillStyle(0xffffff, 0.55);
    g.fillEllipse(-3, -15, 11, 4.5);
    g.fillStyle(0xffffff, 0.3);
    g.fillCircle(6, -15, 2.2);
  } else if (id === 'mukesh') {
    // Neatly combed dark hair with slight silver temple accent
    g.fillStyle(0x27191b, 1);
    drawCurvedPolygon(g, -17, -6, (p) => {
      qCurve(p, -17, -23, 1, -23.5);
      qCurve(p, 17.5, -22.5, 17, -11);
      qCurve(p, 4, -15, -12, -11);
      p.lineTo(-14, -3);
    });
    g.fillStyle(0x9ca3af, 0.65);
    g.fillRoundedRect(-16, -9, 3.5, 6, 1.5);
    g.fillStyle(0x4b3438, 0.5);
    g.fillEllipse(2, -19, 14, 3.5);
  } else if (id === 'jensen') {
    // Swept silver-grey hair + signature black rectangular glasses
    g.fillStyle(0xbec4cf, 1);
    drawCurvedPolygon(g, -17.5, -5, (p) => {
      qCurve(p, -18, -23, 1, -24);
      qCurve(p, 18, -23, 17.5, -11);
      qCurve(p, 4, -16, -12, -11);
      p.lineTo(-14.5, -3);
    });
    g.fillStyle(0xe5e7eb, 0.7);
    g.fillEllipse(2, -19.5, 15, 3.5);

    g.lineStyle(2.4, 0x18181c, 1);
    g.fillStyle(0xffffff, 0.14);
    g.fillRoundedRect(-7.5, -8, 10.5, 9.5, 2.2);
    g.strokeRoundedRect(-7.5, -8, 10.5, 9.5, 2.2);
    g.fillRoundedRect(5, -8, 10, 9.5, 2.2);
    g.strokeRoundedRect(5, -8, 10, 9.5, 2.2);
    g.beginPath();
    g.moveTo(3, -3.5);
    g.lineTo(5, -3.5);
    g.moveTo(-16, -4);
    g.lineTo(-7.5, -4);
    g.strokePath();
  } else if (id === 'elon') {
    // Textured swept dark-brown hair with forward volume
    g.fillStyle(0x492a1e, 1);
    drawCurvedPolygon(g, -17.5, -5, (p) => {
      qCurve(p, -19, -23, 3, -25.5);
      qCurve(p, 18, -23.5, 18, -11);
      qCurve(p, 3, -15.5, -12.5, -10.5);
      p.lineTo(-14.5, -3);
    });
    g.fillStyle(0x6e4332, 0.55);
    g.fillEllipse(3, -20, 14, 4);
  }

  head.add(g);
}

function drawVillainHead(scene: Phaser.Scene, head: Phaser.GameObjects.Container, id: VillainId) {
  const g = scene.add.graphics();
  const skin = SKIN_PALETTES[id];

  if (id === 'doom') {
    // Deep sculpted olive-green hood
    g.lineStyle(STROKE_MAIN, OUTLINE, 1);
    g.fillStyle(0x3a5635, 1);
    drawCurvedPolygon(g, -20, 6, (p) => {
      qCurve(p, -22, -23, 0.5, -24.5);
      qCurve(p, 21, -23, 20, 6);
      qCurve(p, 14, 17, 0.5, 17);
      qCurve(p, -14, 17, -20, 6);
    });
    g.fillStyle(0x52754b, 0.55);
    g.fillEllipse(0, -18, 22, 6);

    // Metallic silver faceplate
    g.fillStyle(0xb3bcc6, 1);
    drawCurvedPolygon(g, -13, -11, (p) => {
      qCurve(p, 1, -15, 14, -11);
      p.lineTo(14, 5);
      qCurve(p, 11, 14.5, 1, 15);
      qCurve(p, -10, 14.5, -13, 5);
    });
    g.fillStyle(0xdce2e8, 0.55);
    g.fillRoundedRect(3, -10, 7, 19, 3);
    g.fillStyle(0x7c8590, 0.55);
    g.fillRoundedRect(-11, -10, 5, 19, 2);

    // Brow slits & glowing eyes
    g.fillStyle(0x1b2028, 1);
    g.fillEllipse(-3, -3.5, 8, 4.8);
    g.fillEllipse(8.5, -3.5, 7.8, 4.8);
    g.fillStyle(0xfff3b0, 1);
    g.fillCircle(-2.5, -3.5, 2);
    g.fillCircle(8.8, -3.5, 2);

    // Vertical faceplate mouth grille
    g.fillStyle(0x6e7782, 1);
    g.fillRoundedRect(-6.5, 5.5, 14.5, 5.5, 2);
    g.lineStyle(1.4, OUTLINE, 0.85);
    g.strokeRoundedRect(-6.5, 5.5, 14.5, 5.5, 2);
    for (let vx = -3.5; vx <= 5.5; vx += 3) {
      g.lineBetween(vx, 6, vx, 10.5);
    }

    // Angry hood brow lines
    g.lineStyle(2.4, 0x22321f, 1);
    g.beginPath();
    g.moveTo(-9.5, -9.5);
    g.lineTo(-0.5, -7);
    g.moveTo(4.5, -7);
    g.lineTo(12.5, -9.5);
    g.strokePath();

    head.add(g);
    return;
  }

  const faceOpts =
    id === 'kim'
      ? { jawWidth: 15.5, cheekFullness: 18.5 }
      : id === 'trump'
        ? { jawWidth: 14.5, cheekFullness: 18 }
        : { jawWidth: 13, cheekFullness: 17 };

  drawBaseHeadShape(g, skin, faceOpts);

  if (id === 'mallya') {
    // Gold earring on ear
    g.fillStyle(0xfbbf24, 1);
    g.lineStyle(1.4, OUTLINE, 1);
    g.fillCircle(-17, 5, 2.4);
    g.strokeCircle(-17, 5, 2.4);

    // Subtle nose beneath sunglasses
    g.lineStyle(1.8, skin.shadow, 0.95);
    g.beginPath();
    g.moveTo(4.5, -2);
    g.lineTo(6.2, 2.5);
    g.lineTo(3.8, 3.2);
    g.strokePath();

    // Sculpted white beard & mustache
    g.lineStyle(STROKE_MAIN, OUTLINE, 1);
    g.fillStyle(0xe5e7eb, 1);
    drawCurvedPolygon(g, -13, 3.5, (p) => {
      qCurve(p, 2, 2, 15, 3.5);
      qCurve(p, 15, 15, 2.5, 16.8);
      qCurve(p, -10, 15.5, -13, 3.5);
    });
    g.fillStyle(0x7c101e, 1);
    g.fillRoundedRect(-1, 7.5, 9, 3.5, 1.5);

    // Voluminous swept silver-white hair
    g.fillStyle(0xe5e7eb, 1);
    drawCurvedPolygon(g, -17.5, -4, (p) => {
      qCurve(p, -18, -24, 1.5, -25);
      qCurve(p, 18.5, -23, 17.5, -11);
      qCurve(p, 4, -15.5, -12, -10.5);
      p.lineTo(-14.5, -2);
    });
    g.fillStyle(0xffffff, 0.65);
    g.fillEllipse(2, -20, 14, 3.5);

    // Sleek dark aviator/rectangular sunglasses with diagonal lens glint
    g.fillStyle(0x18181c, 1);
    g.lineStyle(2.2, OUTLINE, 1);
    g.fillRoundedRect(-8.5, -7.8, 11.5, 8.2, 2.5);
    g.strokeRoundedRect(-8.5, -7.8, 11.5, 8.2, 2.5);
    g.fillRoundedRect(4.5, -7.8, 11.5, 8.2, 2.5);
    g.strokeRoundedRect(4.5, -7.8, 11.5, 8.2, 2.5);
    g.lineBetween(3, -4.5, 4.5, -4.5);
    g.lineBetween(-16, -4.5, -8.5, -4.5);
    g.fillStyle(0xffffff, 0.28);
    g.fillRect(-6, -6.2, 3, 5);
    g.fillRect(7, -6.2, 3, 5);
  } else {
    drawEyesAndNose(g, skin, { angry: true, browTilt: 2.8, eyeSquint: 0.6 });

    // Gritted scowling mouth
    g.fillStyle(0x7c101e, 1);
    g.lineStyle(1.8, OUTLINE, 1);
    g.fillRoundedRect(-2.5, 7.5, 12, 4.8, 2);
    g.strokeRoundedRect(-2.5, 7.5, 12, 4.8, 2);
    g.fillStyle(0xfef2f2, 1);
    g.fillRect(-0.8, 8.3, 8.5, 1.6);

    g.lineStyle(STROKE_MAIN, OUTLINE, 1);

    if (id === 'hitler') {
      // Side-parted dark hair with angled brow lock
      g.fillStyle(0x2a2325, 1);
      drawCurvedPolygon(g, -17, -5, (p) => {
        qCurve(p, -17.5, -23, 1, -23.5);
        qCurve(p, 17, -22, 16.5, -11);
        p.lineTo(3, -14.5);
        p.lineTo(-9, -10);
        p.lineTo(-14, -3);
      });
      // Signature small square mustache
      g.fillStyle(0x231a1c, 1);
      g.fillRoundedRect(0, 3.2, 7.5, 3.6, 1);
    } else if (id === 'kim') {
      // Trapezoidal high-fade black hair (shaved sides, flat volume top)
      g.fillStyle(0x1f1d22, 1);
      drawCurvedPolygon(g, -14, -12, (p) => {
        p.lineTo(-16.5, -24.5);
        qCurve(p, 0, -26.5, 17, -24.5);
        p.lineTo(14.5, -12);
        qCurve(p, 0, -14, -14, -12);
      });
      g.fillStyle(0x3f3c45, 0.55);
      g.fillEllipse(1, -21.5, 18, 3);
    } else if (id === 'trump') {
      // Iconic layered golden-blonde swoop hair
      g.fillStyle(0xf4c24d, 1);
      drawCurvedPolygon(g, -17.5, -6, (p) => {
        qCurve(p, -19, -24.5, 3, -26);
        qCurve(p, 18.5, -24, 20, -14.5);
        qCurve(p, 10, -11.5, -8, -14);
        p.lineTo(-14.5, -4);
      });
      g.fillStyle(0xfde68a, 0.72);
      g.fillEllipse(4, -20.5, 16, 4);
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
  const shadow = scene.add.ellipse(0, 2, 72, 17, 0x8f1a29, 0.44);
  root.add(shadow);

  const bodyGroup = scene.add.container(0, 0);
  root.add(bodyGroup);

  const outfit = getOutfitColors(characterId, isFounder);
  const skin = SKIN_PALETTES[characterId];

  // Back leg
  const backLeg = scene.add.container(BACK_LEG_X, BACK_LEG_Y);
  drawLeg(scene, backLeg, outfit, true);

  // Front leg
  const frontLeg = scene.add.container(FRONT_LEG_X, FRONT_LEG_Y);
  drawLeg(scene, frontLeg, outfit, false);

  // Back arm
  const backArm = scene.add.container(BACK_ARM_X, BACK_ARM_Y);
  drawArm(scene, backArm, outfit, skin, true);

  // Torso
  const torso = scene.add.container(0, TORSO_Y);
  drawTorso(scene, torso, characterId, isFounder, outfit, skin);

  // Front arm
  const frontArm = scene.add.container(FRONT_ARM_X, FRONT_ARM_Y);
  drawArm(scene, frontArm, outfit, skin, false);

  // Head
  const head = scene.add.container(0, HEAD_Y);
  if (isFounder) {
    drawFounderHead(scene, head, characterId as FounderId);
  } else {
    drawVillainHead(scene, head, characterId as VillainId);
  }

  // Guard Shield effect
  const guardShield = scene.add.graphics();
  guardShield.lineStyle(4, 0xffffff, 0.85);
  guardShield.fillStyle(0xffdce0, 0.25);
  guardShield.fillEllipse(24, -58, 28, 92);
  guardShield.strokeEllipse(24, -58, 28, 92);
  guardShield.setVisible(false);

  // Layer order: back limbs -> torso -> front leg -> head -> front arm -> shield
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

  // Reset defaults smoothly to articulated anchor coordinates
  fighter.bodyGroup.y = 0;
  fighter.bodyGroup.angle = 0;
  fighter.head.y = HEAD_Y;
  fighter.torso.y = TORSO_Y;
  fighter.torso.angle = 0;
  fighter.frontArm.setPosition(FRONT_ARM_X, FRONT_ARM_Y);
  fighter.frontArm.angle = 0;
  fighter.backArm.setPosition(BACK_ARM_X, BACK_ARM_Y);
  fighter.backArm.angle = 0;
  fighter.frontLeg.setPosition(FRONT_LEG_X, FRONT_LEG_Y);
  fighter.frontLeg.angle = 0;
  fighter.backLeg.setPosition(BACK_LEG_X, BACK_LEG_Y);
  fighter.backLeg.angle = 0;

  if (pose === 'idle') {
    const bob = Math.sin(timeMs * 0.006) * 2.2;
    fighter.torso.y = TORSO_Y + bob;
    fighter.head.y = HEAD_Y + bob * 1.1;
    fighter.frontArm.y = FRONT_ARM_Y + bob * 0.85;
    fighter.backArm.y = BACK_ARM_Y + bob * 0.85;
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
    fighter.bodyGroup.y = 12;
    fighter.torso.angle = 10;
    fighter.frontLeg.setPosition(12, -49);
    fighter.frontLeg.angle = -22;
    fighter.backLeg.setPosition(-10, -49);
    fighter.backLeg.angle = 20;
    fighter.frontArm.setPosition(FRONT_ARM_X + 2, FRONT_ARM_Y + 4);
    fighter.frontArm.angle = -95;
    fighter.backArm.setPosition(10, BACK_ARM_Y + 2);
    fighter.backArm.angle = -80;
  } else if (pose === 'punch') {
    fighter.torso.angle = 12;
    fighter.frontArm.setPosition(FRONT_ARM_X + 6, FRONT_ARM_Y - 2);
    fighter.frontArm.angle = -92;
    fighter.backArm.setPosition(BACK_ARM_X - 2, BACK_ARM_Y + 2);
    fighter.backArm.angle = 35;
    fighter.frontLeg.angle = -14;
    fighter.backLeg.angle = 18;
  } else if (pose === 'kick') {
    fighter.torso.angle = -14;
    fighter.frontLeg.setPosition(16, -54);
    fighter.frontLeg.angle = -94;
    fighter.backLeg.angle = 10;
    fighter.frontArm.angle = 35;
    fighter.backArm.angle = -45;
  } else if (pose === 'special') {
    fighter.torso.angle = 14;
    fighter.frontArm.setPosition(FRONT_ARM_X + 7, FRONT_ARM_Y - 2);
    fighter.frontArm.angle = -90;
    fighter.backArm.setPosition(10, BACK_ARM_Y + 4);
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
