import { useEffect, useState } from 'react';
import { Controls } from './components/Controls';
import { HUD } from './components/HUD';
import { JarTransitionOverlay } from './components/JarTransitionOverlay';
import { PhaserArena } from './components/PhaserArena';
import { FOUNDERS } from './data/characters';
import { getLevelConfig } from './data/levels';
import { gameManager, useGameSnapshot } from './game/GameManager';
import { soundEngine } from './game/SoundEngine';
import { EndingScreen } from './scenes/EndingScreen';
import { StartScreen } from './scenes/StartScreen';

export default function App() {
  const snapshot = useGameSnapshot();
  const [muted, setMuted] = useState(() => soundEngine.isMuted());

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const challengeId = params.get('challenge');
    const challengerName = params.get('challenger');
    const scoreRaw = params.get('score');
    const targetScore = scoreRaw ? Number(scoreRaw) : null;

    void gameManager.initializeSession({
      challengeId,
      challengerName,
      targetScore: targetScore && Number.isFinite(targetScore) ? targetScore : null,
    });
  }, []);

  const handleToggleMute = () => {
    setMuted(soundEngine.toggleMute());
  };

  const levelCfg = getLevelConfig(snapshot.currentLevel);
  const currentFounder = FOUNDERS[levelCfg.founderId];

  return (
    <main className="min-h-dvh w-full bg-[#24060A] flex items-center justify-center sm:p-4 overflow-hidden">
      {/* 9:16 Portrait Viewport matching uploaded mobile-first Jammie designs */}
      <div className="relative w-full h-dvh sm:h-[min(94dvh,880px)] sm:aspect-[9/16] sm:max-w-[495px] sm:rounded-[34px] sm:border-[4px] sm:border-[#7C101E] sm:shadow-[0_24px_70px_rgba(0,0,0,0.65)] overflow-hidden bg-[#E63549]">
        {snapshot.screen === 'START' && <StartScreen snapshot={snapshot} />}

        {(snapshot.screen === 'FIGHT' || snapshot.screen === 'JAR_TRANSITION') && (
          <div className="relative w-full h-full">
            <PhaserArena
              mode={snapshot.screen === 'FIGHT' ? 'fight' : 'jar'}
              level={snapshot.currentLevel}
            />

            {snapshot.screen === 'FIGHT' && (
              <>
                <HUD
                  snapshot={snapshot}
                  muted={muted}
                  onToggleMute={handleToggleMute}
                />
                <Controls
                  specialCharge={snapshot.specialCharge}
                  specialName={currentFounder.specialName}
                />
              </>
            )}

            {snapshot.screen === 'JAR_TRANSITION' && (
              <JarTransitionOverlay snapshot={snapshot} />
            )}
          </div>
        )}

        {snapshot.screen === 'ENDING_WIN' && (
          <EndingScreen snapshot={snapshot} isWin={true} />
        )}

        {snapshot.screen === 'ENDING_LOSS' && (
          <EndingScreen snapshot={snapshot} isWin={false} />
        )}
      </div>
    </main>
  );
}
