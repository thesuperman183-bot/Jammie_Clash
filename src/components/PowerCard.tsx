import React from 'react';
import { Crown, Shield, Sparkles, Star, Swords, Zap } from 'lucide-react';
import { FounderConfig } from '../data/characters';
import { CardRarity, MAX_TOTAL_SCORE, RARITY_STYLES } from '../data/scoring';
import { CroppedPortrait } from './CroppedPortrait';

interface PowerCardProps {
  founder: FounderConfig;
  rarity: CardRarity;
  levelReached: number;
  villainsDefeated: number;
  totalScore: number;
  playerName: string;
  playerPhotoDataUrl: string | null;
}

export const PowerCard: React.FC<PowerCardProps> = ({
  founder,
  rarity,
  levelReached,
  villainsDefeated,
  totalScore,
  playerName,
  playerPhotoDataUrl,
}) => {
  const rarityStyle = RARITY_STYLES[rarity];

  return (
    <div
      className="relative w-full max-w-[330px] mx-auto rounded-[28px] p-[6px] shadow-[0_18px_40px_rgba(65,5,14,0.6)] animate-card-float"
      style={{
        background: 'linear-gradient(145deg, #FDE68A 0%, #F59E0B 50%, #B45309 100%)',
        boxShadow: `0 18px 42px rgba(65,5,14,0.6), 0 0 28px ${rarityStyle.borderGlow}`,
      }}
    >
      <div className="relative rounded-[22px] overflow-hidden border-[3px] border-[#7C101E] bg-gradient-to-b from-[#FF4B64] via-[#E1283F] to-[#9E1326] jammie-sunburst">
        {/* Top Row: Jammie Power Card Tab + Earned Rarity */}
        <div className="relative z-10 flex items-start justify-between px-3 pt-3">
          <div className="relative bg-[#FFF4E2] border-2 border-[#7C101E] rounded-xl px-2.5 py-1 shadow-md">
            <Crown className="w-4 h-4 text-[#F59E0B] fill-[#F59E0B] absolute -top-2.5 left-2" />
            <div className="font-display font-bold text-[11px] leading-tight text-[#7C101E]">
              Jammie
            </div>
            <div className="font-bold text-[10px] leading-tight text-[#7C101E]">
              Power Card
            </div>
          </div>

          <div
            className="px-3 py-1 rounded-xl border-2 border-[#FFF6EC] font-display font-bold text-xs tracking-wide shadow-md"
            style={{
              backgroundColor: rarityStyle.badgeBg,
              color: rarityStyle.badgeText,
            }}
          >
            {rarityStyle.label}
          </div>
        </div>

        {/* Portrait Stage */}
        <div className="relative h-48 sm:h-52 flex items-end justify-center pt-1">
          <Sparkles className="w-5 h-5 text-[#FDE68A] absolute top-6 left-7 opacity-90" />
          <Sparkles className="w-4 h-4 text-[#FFF6EC] absolute top-14 right-8 opacity-80" />

          <CroppedPortrait
            src={founder.cardRefImage}
            crop={founder.cardPortraitCrop}
            alt={founder.name}
            className="w-44 h-48 sm:w-48 sm:h-52 bg-transparent!"
          />

          {/* Player Uploaded Photo Cameo */}
          {playerPhotoDataUrl && (
            <div className="absolute bottom-3 right-3 flex flex-col items-center">
              <div className="w-16 h-16 rounded-full border-[3px] border-[#FDE68A] ring-2 ring-[#7C101E] overflow-hidden shadow-lg bg-[#7C101E]">
                <img
                  src={playerPhotoDataUrl}
                  alt={playerName}
                  className="w-full h-full object-cover"
                />
              </div>
              <span className="-mt-2 px-2 py-0.5 rounded-md bg-[#7C101E] border border-[#FDE68A] text-[9px] font-bold text-[#FFF6EC] max-w-[78px] truncate">
                {playerName}
              </span>
            </div>
          )}
        </div>

        {/* Name & Affiliation Ribbon */}
        <div className="relative z-10 mx-2.5 -mt-3 bg-[#FFF5E6] border-[2.5px] border-[#7C101E] rounded-xl px-3 py-1.5 text-center shadow-md">
          <h3 className="font-display font-bold text-lg sm:text-xl leading-none text-[#7C101E] tracking-tight">
            {founder.name.toUpperCase()}
          </h3>
          <p className="mt-0.5 text-[10px] font-extrabold tracking-widest text-[#9E2434]">
            — {founder.affiliation} —
          </p>
        </div>

        {/* Fictional Game Stats Panel */}
        <div className="mx-3 mt-2 mb-3 bg-[#7C101E] border-2 border-[#FCD34D]/80 rounded-2xl p-2.5 text-[#FFF6EC]">
          <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1 text-[#FFE8DC]">
                <Swords className="w-3.5 h-3.5 text-[#FF8A94]" /> ATK
              </span>
              <span className="font-mono-num font-bold text-[#FFE066]">{founder.stats.power}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1 text-[#FFE8DC]">
                <Shield className="w-3.5 h-3.5 text-[#FCD34D]" /> DEF
              </span>
              <span className="font-mono-num font-bold text-[#FFE066]">{founder.stats.defense}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1 text-[#FFE8DC]">
                <Zap className="w-3.5 h-3.5 text-[#FBBF24]" /> SPD
              </span>
              <span className="font-mono-num font-bold text-[#FFE066]">{founder.stats.speed}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1 text-[#FFE8DC]">
                <Star className="w-3.5 h-3.5 text-[#FDE68A]" /> INT
              </span>
              <span className="font-mono-num font-bold text-[#FFE066]">{founder.stats.intelligence}</span>
            </div>
          </div>

          {/* Score & Completed Level Row */}
          <div className="mt-2 pt-1.5 border-t border-[#FFF6EC]/20 flex items-center justify-between text-[11px]">
            <span className="text-[#FFD6DA] font-semibold">
              Completed Lv {levelReached}/5 · {villainsDefeated} Jammed
            </span>
            <span className="font-mono-num font-bold text-[#FFE066]">
              {totalScore.toLocaleString()}/{MAX_TOTAL_SCORE.toLocaleString()}
            </span>
          </div>

          {/* Signature Skills */}
          <p className="mt-1 text-[10px] text-[#FFE8DC]/85 text-center truncate">
            {founder.skills.join(' · ')}
          </p>

          {/* Motto Strip */}
          <div className="mt-2 bg-[#FFF5E6] rounded-xl px-2.5 py-1.5 text-center">
            <p className="text-[11px] font-bold text-[#7C101E] leading-snug">
              {founder.motto}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
