import { FounderConfig } from '../data/characters';
import { CardRarity, MAX_TOTAL_SCORE, RARITY_STYLES } from '../data/scoring';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export async function generatePowerCardPng(params: {
  founder: FounderConfig;
  rarity: CardRarity;
  levelReached: number;
  villainsDefeated: number;
  totalScore: number;
  playerName: string;
  playerPhotoDataUrl: string | null;
}): Promise<Blob> {
  const { founder, rarity, levelReached, villainsDefeated, totalScore, playerName, playerPhotoDataUrl } = params;
  const W = 900;
  const H = 1280;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  const rarityInfo = RARITY_STYLES[rarity];

  // Outer card background (gold metallic frame)
  const goldGrad = ctx.createLinearGradient(0, 0, W, H);
  goldGrad.addColorStop(0, '#FDE68A');
  goldGrad.addColorStop(0.5, '#F59E0B');
  goldGrad.addColorStop(1, '#B45309');

  roundRectPath(ctx, 18, 18, W - 36, H - 36, 48);
  ctx.fillStyle = goldGrad;
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#7C101E';
  ctx.stroke();

  // Inner red sunburst canvas
  ctx.save();
  roundRectPath(ctx, 42, 42, W - 84, H - 84, 34);
  ctx.clip();

  const redGrad = ctx.createLinearGradient(0, 42, 0, H - 42);
  redGrad.addColorStop(0, '#FF4B64');
  redGrad.addColorStop(0.55, '#E1283F');
  redGrad.addColorStop(1, '#9E1326');
  ctx.fillStyle = redGrad;
  ctx.fillRect(42, 42, W - 84, H - 84);

  // Sunburst rays
  ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
  for (let i = 0; i < 16; i++) {
    const a1 = (i * Math.PI) / 8;
    const a2 = a1 + Math.PI / 18;
    ctx.beginPath();
    ctx.moveTo(W / 2, 430);
    ctx.lineTo(W / 2 + Math.cos(a1) * 900, 430 + Math.sin(a1) * 900);
    ctx.lineTo(W / 2 + Math.cos(a2) * 900, 430 + Math.sin(a2) * 900);
    ctx.closePath();
    ctx.fill();
  }

  // Founder portrait from official card reference image
  try {
    const founderImg = await loadImage(founder.cardRefImage);
    const { sx, sy, sw, sh } = founder.cardPortraitCrop;
    ctx.drawImage(founderImg, sx, sy, sw, sh, 165, 115, 570, 595);
  } catch {
    ctx.fillStyle = '#FFE8DC';
    ctx.font = 'bold 52px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(founder.name, W / 2, 420);
  }

  // Player Uploaded Photo Medallion (bottom-right of portrait)
  if (playerPhotoDataUrl) {
    try {
      const userImg = await loadImage(playerPhotoDataUrl);
      const cx = 710;
      const cy = 535;
      const r = 82;

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
      ctx.fillStyle = '#FDE68A';
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#7C101E';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();
      // Cover crop
      const scale = Math.max((r * 2) / userImg.width, (r * 2) / userImg.height);
      const dw = userImg.width * scale;
      const dh = userImg.height * scale;
      ctx.drawImage(userImg, cx - dw / 2, cy - dh / 2, dw, dh);
      ctx.restore();

      // Player label tag under medallion
      roundRectPath(ctx, cx - 72, cy + r - 12, 144, 34, 12);
      ctx.fillStyle = '#7C101E';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#FDE68A';
      ctx.stroke();
      ctx.fillStyle = '#FFF6EC';
      ctx.font = 'bold 18px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(playerName.slice(0, 12), cx, cy + r + 11);
    } catch {
      // Ignore invalid photo
    }
  }

  // Top-left "Jammie Power Card" Tab
  roundRectPath(ctx, 56, 56, 260, 82, 18);
  ctx.fillStyle = '#FFF4E2';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#7C101E';
  ctx.stroke();

  ctx.fillStyle = '#7C101E';
  ctx.font = 'bold 26px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Jammie', 186, 92);
  ctx.font = 'bold 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Power Card', 186, 122);

  // Top-right Earned Rarity Badge
  roundRectPath(ctx, W - 310, 58, 248, 66, 18);
  ctx.fillStyle = rarityInfo.badgeBg;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#FFF6EC';
  ctx.stroke();
  ctx.fillStyle = rarityInfo.badgeText;
  ctx.font = 'bold 28px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(rarityInfo.label, W - 186, 101);

  // Lower stats container
  roundRectPath(ctx, 64, 735, W - 128, 480, 26);
  ctx.fillStyle = '#7C101E';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#FCD34D';
  ctx.stroke();

  // Cream Ribbon Banner for Founder Name + Affiliation
  roundRectPath(ctx, 84, 678, W - 168, 120, 22);
  ctx.fillStyle = '#FFF5E6';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#7C101E';
  ctx.stroke();

  ctx.fillStyle = '#7C101E';
  ctx.font = 'bold 46px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(founder.name.toUpperCase(), W / 2, 735);
  ctx.font = 'bold 23px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`— ${founder.affiliation} —`, W / 2, 775);

  // 2-Column Stats Grid
  const statRowsLeft = [
    ['Power (ATK)', String(founder.stats.power)],
    ['Defense (DEF)', String(founder.stats.defense)],
    ['Speed (SPD)', String(founder.stats.speed)],
  ];
  const statRowsRight = [
    ['Intelligence', String(founder.stats.intelligence)],
    ['Cleared', `Lv ${levelReached}/5`],
    ['Score', `${totalScore.toLocaleString()}/${MAX_TOTAL_SCORE.toLocaleString()}`],
  ];

  ctx.textAlign = 'left';
  statRowsLeft.forEach(([label, val], idx) => {
    const y = 852 + idx * 54;
    ctx.fillStyle = '#FFE8DC';
    ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(label, 104, y);
    ctx.fillStyle = '#FFE066';
    ctx.textAlign = 'right';
    ctx.fillText(val, 425, y);
    ctx.textAlign = 'left';
  });

  // Vertical divider
  ctx.strokeStyle = 'rgba(255, 246, 236, 0.25)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(450, 822);
  ctx.lineTo(450, 986);
  ctx.stroke();

  statRowsRight.forEach(([label, val], idx) => {
    const y = 852 + idx * 54;
    ctx.fillStyle = '#FFE8DC';
    ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(label, 476, y);
    ctx.fillStyle = '#FFE066';
    ctx.textAlign = 'right';
    ctx.fillText(val, 796, y);
    ctx.textAlign = 'left';
  });

  // Signature Skills row
  ctx.fillStyle = '#FFC8CE';
  ctx.font = 'bold 20px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    `Skills: ${founder.skills.join(' · ')} · ${villainsDefeated}/5 Villains Jammed`,
    W / 2,
    1042
  );

  // Cream Motto Box
  roundRectPath(ctx, 96, 1072, W - 192, 114, 18);
  ctx.fillStyle = '#FFF5E6';
  ctx.fill();
  ctx.fillStyle = '#7C101E';
  ctx.font = 'bold 26px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(founder.motto, W / 2, 1122);
  ctx.font = '600 19px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#9E2434';
  ctx.fillText('Jammie.ai · Official Arcade Power Card', W / 2, 1160);

  ctx.restore();

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to encode Power Card PNG'));
      },
      'image/png',
      1.0
    );
  });
}
