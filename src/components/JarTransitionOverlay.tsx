import React, { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { FOUNDERS, VILLAINS } from '../data/characters';
import { getLevelConfig } from '../data/levels';
import { MAX_TOTAL_SCORE } from '../data/scoring';
import { gameManager } from '../game/GameManager';
import { GameSnapshot } from '../game/GameState';

interface JarTransitionOverlayProps {
  snapshot: GameSnapshot;
}

export const JarTransitionOverlay: React.FC<JarTransitionOverlayProps> = ({ snapshot }) => {
  const [countdown, setCountdown] = useState(4);
  const currentLvl = getLevelConfig(snapshot.currentLevel);
  const lastBreakdown = snapshot.levelBreakdowns[snapshot.levelBreakdowns.length - 1];
  const isFinalLevel = snapshot.currentLevel >= 5;
  const nextLvl = !isFinalLevel ? getLevelConfig(snapshot.currentLevel + 1) : null;

  useEffect(() => {
    setCountdown(4);
    const interval = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    const timer = window.setTimeout(() => {
      gameManager.advanceAfterJarTransition();
    }, 4400);

    return () => {
      window.clearInterval(interval);
      window.clearTimeout(timer);
    };
  }, [snapshot.currentLevel]);

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 p-4 pb-5 flex flex-col items-center">
      <div className="pointer-events-auto w-full rounded-3xl bg-[#7C101E]/95 border-[3px] border-[#FFE066] p-4 shadow-[0_14px_34px_rgba(40,4,10,0.65)] text-[#FFF6EC]">
        {/* Score Summary */}
        <div className="flex items-center justify-between text-xs font-bold text-[#FFE8DC]">
          <span>Level {currentLvl.level} Cleared</span>
          <span className="font-mono-num text-[#FFE066]">
            +{lastBreakdown?.total.toLocaleString() ?? 0} pts · Total {snapshot.totalScore.toLocaleString()} / {MAX_TOTAL_SCORE.toLocaleString()}
          </span>
        </div>

        {/* Next Level Preview */}
        <div className="mt-2.5 pt-2.5 border-t border-[#FFF6EC]/20 flex items-center justify-between gap-3">
          <div className="min-w-0">
            {nextLvl ? (
              <>
                <div className="text-[11px] font-bold text-[#FFD6DA]">
                  Next Up · Level {nextLvl.level} of 5
                </div>
                <div className="font-display font-bold text-base text-[#FFF6EC] truncate">
                  {FOUNDERS[nextLvl.founderId].name} vs {VILLAINS[nextLvl.villainId].name}
                </div>
              </>
            ) : (
              <>
                <div className="text-[11px] font-bold text-[#FFE066]">
                  All 5 Villains Jammed!
                </div>
                <div className="font-display font-bold text-base text-[#FFF6EC]">
                  Unlocking Legendary Power Card
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => gameManager.advanceAfterJarTransition()}
            className="jammie-btn-cream shrink-0 rounded-2xl px-4 py-2.5 font-display font-bold text-sm flex items-center gap-1.5 whitespace-nowrap"
          >
            <span>{isFinalLevel ? 'Claim Card' : `Next (${countdown}s)`}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
