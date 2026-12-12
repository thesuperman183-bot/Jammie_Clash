import React from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { FOUNDERS, VILLAINS } from '../data/characters';
import { getLevelConfig } from '../data/levels';
import { MAX_TOTAL_SCORE } from '../data/scoring';
import { GameSnapshot } from '../game/GameState';
import { CroppedPortrait } from './CroppedPortrait';

interface HUDProps {
  snapshot: GameSnapshot;
  muted: boolean;
  onToggleMute: () => void;
}

export const HUD: React.FC<HUDProps> = ({ snapshot, muted, onToggleMute }) => {
  const levelCfg = getLevelConfig(snapshot.currentLevel);
  const founder = FOUNDERS[levelCfg.founderId];
  const villain = VILLAINS[levelCfg.villainId];

  const playerPct = Math.max(0, Math.min(100, (snapshot.playerHp / snapshot.playerMaxHp) * 100));
  const enemyPct = Math.max(0, Math.min(100, (snapshot.enemyHp / snapshot.enemyMaxHp) * 100));

  const timerUrgent = snapshot.timeRemaining <= 10;

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-20 px-2.5 pt-2.5 select-none">
      {/* Main Health & Timer Row matching uploaded arena screenshots */}
      <div className="flex items-start justify-between gap-1.5">
        {/* Player Left Side */}
        <div className="flex-1 min-w-0 flex items-center">
          <div className="relative z-10 w-12 h-12 sm:w-14 sm:h-14 shrink-0 rounded-2xl border-[3px] border-[#7C101E] bg-[#FF8A94] shadow-md overflow-hidden">
            <CroppedPortrait
              src={founder.arenaRefImage}
              crop={founder.hudPortraitCrop}
              alt={founder.name}
              className="w-full h-full"
            />
          </div>
          <div className="-ml-2.5 flex-1 min-w-0">
            <div className="bg-[#8D1626] border-2 border-[#FFF6EC]/85 rounded-r-xl pl-3.5 pr-2 py-1 shadow-md">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] sm:text-xs font-bold text-[#FFF6EC] truncate">
                  {founder.name}
                </span>
                <span className="text-[10px] font-mono-num text-[#FFE8DC]/85 shrink-0">
                  {snapshot.playerHp}
                </span>
              </div>
              <div className="mt-1 h-2.5 w-full rounded-full bg-[#4A0912] border border-[#FFF6EC]/60 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-150"
                  style={{
                    width: `${playerPct}%`,
                    background:
                      playerPct > 35
                        ? 'linear-gradient(180deg, #B9F658 0%, #65C41E 100%)'
                        : 'linear-gradient(180deg, #FBBF24 0%, #EF4444 100%)',
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Center Timer Badge */}
        <div className="relative shrink-0 flex flex-col items-center -mt-0.5">
          {/* 3 burst ticks above timer matching reference */}
          <div className="flex items-end gap-1.5 mb-0.5">
            <span className="w-1 h-2 bg-[#FFF6EC] rounded-full -rotate-20" />
            <span className="w-1 h-2.5 bg-[#FFF6EC] rounded-full" />
            <span className="w-1 h-2 bg-[#FFF6EC] rounded-full rotate-20" />
          </div>
          <div
            className={`min-w-[50px] h-11 px-2.5 rounded-2xl border-[3px] flex items-center justify-center shadow-lg ${
              timerUrgent
                ? 'bg-[#B91C1C] border-[#FFE066] text-[#FFE066]'
                : 'bg-[#7C101E] border-[#FFF6EC]/90 text-[#FFF6EC]'
            }`}
          >
            <span className="font-display font-bold text-2xl leading-none font-mono-num">
              {snapshot.timeRemaining}
            </span>
          </div>
        </div>

        {/* Villain Right Side */}
        <div className="flex-1 min-w-0 flex items-center justify-end">
          <div className="-mr-2.5 flex-1 min-w-0">
            <div className="bg-[#8D1626] border-2 border-[#FFF6EC]/85 rounded-l-xl pr-3.5 pl-2 py-1 shadow-md">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-mono-num text-[#FFE8DC]/85 shrink-0">
                  {snapshot.enemyHp}
                </span>
                <span className="text-[11px] sm:text-xs font-bold text-[#FFF6EC] truncate text-right">
                  {villain.name}
                </span>
              </div>
              <div className="mt-1 h-2.5 w-full rounded-full bg-[#4A0912] border border-[#FFF6EC]/60 overflow-hidden flex justify-end">
                <div
                  className="h-full rounded-full transition-all duration-150"
                  style={{
                    width: `${enemyPct}%`,
                    background: 'linear-gradient(180deg, #B9F658 0%, #65C41E 100%)',
                  }}
                />
              </div>
            </div>
          </div>
          <div className="relative z-10 w-12 h-12 sm:w-14 sm:h-14 shrink-0 rounded-2xl border-[3px] border-[#7C101E] bg-[#FF8A94] shadow-md overflow-hidden">
            <CroppedPortrait
              src={villain.arenaRefImage}
              crop={villain.hudPortraitCrop}
              alt={villain.name}
              className="w-full h-full"
            />
          </div>
        </div>
      </div>

      {/* Compact Level + Accumulating Score + Sound Toggle Bar */}
      <div className="mt-1.5 flex items-center justify-between px-1">
        <div className="flex items-center gap-2 text-[11px] font-bold text-[#FFF6EC] drop-shadow-sm">
          <span>Level {snapshot.currentLevel}/5</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-num">
            Score {snapshot.totalScore.toLocaleString()} / {MAX_TOTAL_SCORE.toLocaleString()}
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute game audio' : 'Mute game audio'}
          className="pointer-events-auto w-7 h-7 rounded-full bg-[#7C101E]/85 border border-[#FFF6EC]/60 flex items-center justify-center text-[#FFF6EC] hover:bg-[#9C1426] transition-colors"
        >
          {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
        </button>
      </div>
    </div>
  );
};
