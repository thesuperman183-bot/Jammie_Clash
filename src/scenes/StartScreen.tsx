import React, { useEffect, useState } from 'react';
import { Crown, Play, Settings, Star, Trophy, Volume2, VolumeX, X, Zap } from 'lucide-react';
import { GameSnapshot } from '../game/GameState';
import { gameManager } from '../game/GameManager';
import { soundEngine } from '../game/SoundEngine';
import { gameApi, LeaderboardEntryDTO } from '../services/api';

interface StartScreenProps {
  snapshot: GameSnapshot;
}

export const StartScreen: React.FC<StartScreenProps> = ({ snapshot }) => {
  const [showSettings, setShowSettings] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [muted, setMuted] = useState(() => soundEngine.isMuted());
  const [nickname, setNickname] = useState(snapshot.guestPlayer?.nickname || 'Jammer');
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntryDTO[]>([]);
  const [loadingBoard, setLoadingBoard] = useState(false);
  const [waitlistCount, setWaitlistCount] = useState<number | null>(null);
  const [waitlistCountLoading, setWaitlistCountLoading] = useState(true);
  const [waitlistCountError, setWaitlistCountError] = useState(false);

  useEffect(() => {
    if (snapshot.guestPlayer?.nickname) {
      setNickname(snapshot.guestPlayer.nickname);
    }
  }, [snapshot.guestPlayer?.nickname]);

  useEffect(() => {
    let active = true;
    setWaitlistCountLoading(true);
    setWaitlistCountError(false);
    gameApi
      .getWaitlistCount()
      .then((res) => {
        if (!active) return;
        if (res.success && typeof res.count === 'number') {
          setWaitlistCount(res.count);
          setWaitlistCountError(false);
        } else {
          setWaitlistCountError(true);
        }
      })
      .catch(() => {
        if (active) {
          setWaitlistCountError(true);
        }
      })
      .finally(() => {
        if (active) {
          setWaitlistCountLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const openLeaderboard = async () => {
    soundEngine.playClick();
    setShowLeaderboard(true);
    setLoadingBoard(true);
    const entries = await gameApi.getLeaderboard();
    setLeaderboard(entries);
    setLoadingBoard(false);
  };

  const handleToggleMute = () => {
    const next = soundEngine.toggleMute();
    setMuted(next);
  };

  const handleSaveNickname = (e: React.FormEvent) => {
    e.preventDefault();
    gameManager.setPlayerNickname(nickname);
    setShowSettings(false);
    soundEngine.playClick();
  };

  return (
    <div className="relative w-full h-full flex flex-col justify-between overflow-hidden bg-gradient-to-b from-[#FF3D54] via-[#FF5468] to-[#D92338] jammie-sunburst select-none">
      {/* Subtle Colosseum Backdrop Artwork from Uploaded Splash Screen */}
      <img
        src="/assets/aistudio/Jammie__Legendary_Victory_Splash_Screen_33af1fca.png"
        alt="Jammie Founders Arena"
        className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
      />

      {/* Top Interactive Controls matching exact positions in uploaded splash design */}
      <div className="relative z-20 flex items-center justify-between px-4 pt-4">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setShowSettings(true);
          }}
          aria-label="Game Settings"
          className="w-11 h-11 rounded-full bg-[#FFF5E6] border-[3px] border-[#7C101E] shadow-[0_4px_0_#7C101E] flex items-center justify-center text-[#7C101E] hover:scale-105 active:translate-y-0.5 transition-transform"
        >
          <Settings className="w-5 h-5" />
        </button>

        {snapshot.challenge && (
          <div className="mx-2 px-3 py-1.5 rounded-2xl bg-[#7C101E]/95 border-2 border-[#FFE066] shadow-lg text-center max-w-[215px]">
            <div className="text-[10px] font-bold text-[#FFE066] truncate">
              Challenge from {snapshot.challenge.challengerName}
            </div>
            <div className="text-xs font-display font-bold text-[#FFF6EC] font-mono-num">
              Beat {snapshot.challenge.targetScore.toLocaleString()} pts
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={openLeaderboard}
          aria-label="Top Scores Leaderboard"
          className="w-11 h-11 rounded-full bg-[#FFF5E6] border-[3px] border-[#7C101E] shadow-[0_4px_0_#7C101E] flex items-center justify-center text-[#7C101E] hover:scale-105 active:translate-y-0.5 transition-transform"
        >
          <Trophy className="w-5 h-5" />
        </button>
      </div>

      {/* Bottom Interactive CTA + Live Waitlist Count + Footer */}
      <div className="relative z-20 mt-auto px-5 pb-6 flex flex-col items-center">
        <p className="mb-2.5 text-xs font-extrabold text-[#FFF6EC] drop-shadow-[0_2px_4px_rgba(60,5,12,0.75)] tracking-wide">
          {waitlistCount !== null
            ? waitlistCount === 0
              ? 'Be the first to join the Jammie waitlist'
              : `Join ${waitlistCount.toLocaleString()}+ people waiting for Jammie`
            : waitlistCountLoading
              ? 'Loading waitlist count...'
              : waitlistCountError
                ? 'Waitlist count unavailable right now'
                : null}
        </p>

        <button
          type="button"
          onClick={() => gameManager.startNewGame()}
          className="jammie-btn-cream w-full max-w-[330px] rounded-full py-3.5 px-6 flex items-center justify-center gap-4 group cursor-pointer"
        >
          <span className="font-display font-bold text-3xl sm:text-4xl tracking-tight text-[#8D1626]">
            Let&apos;s Jam
          </span>
          <span className="w-11 h-11 rounded-full bg-[#8D1626] flex items-center justify-center text-[#FFF6EC] group-hover:scale-105 transition-transform">
            <Play className="w-5 h-5 fill-current ml-0.5" />
          </span>
        </button>

        {/* 3-Item Feature Strip matching splash design */}
        <div className="mt-5 w-full max-w-[360px] grid grid-cols-3 items-center text-[#FFF6EC] text-xs font-bold drop-shadow">
          <div className="flex items-center justify-center gap-1.5 px-1">
            <Zap className="w-4 h-4 text-[#FFE066] fill-[#FFE066] shrink-0" />
            <span className="leading-tight">Epic Battles</span>
          </div>
          <div className="flex items-center justify-center gap-1.5 px-1 border-x border-[#FFF6EC]/45">
            <Crown className="w-4 h-4 text-[#FFE066] fill-[#FFE066] shrink-0" />
            <span className="leading-tight">Iconic Heroes</span>
          </div>
          <div className="flex items-center justify-center gap-1.5 px-1">
            <Star className="w-4 h-4 text-[#FFE066] fill-[#FFE066] shrink-0" />
            <span className="leading-tight">Share the Fun</span>
          </div>
        </div>
      </div>

      {/* Settings Modal */}
      {showSettings && (
        <div className="absolute inset-0 z-40 bg-black/65 backdrop-blur-xs flex items-center justify-center p-5">
          <div className="w-full max-w-sm rounded-3xl bg-[#FFF6EC] border-[3px] border-[#7C101E] p-5 text-[#7C101E] shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-2xl">Game Settings</h2>
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                aria-label="Close Settings"
                className="w-9 h-9 rounded-full bg-[#FFE4DC] flex items-center justify-center hover:bg-[#FFD1C4]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveNickname} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-bold mb-1" htmlFor="player-nickname">
                  Player Name (for Power Card &amp; Challenges)
                </label>
                <input
                  id="player-nickname"
                  type="text"
                  maxLength={18}
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  className="w-full rounded-xl border-2 border-[#7C101E]/40 bg-white px-3 py-2 text-sm font-bold text-[#3A0B12] focus:border-[#D92338] focus:outline-none"
                  placeholder="Enter your name"
                />
              </div>

              <div className="flex items-center justify-between rounded-2xl bg-[#FFE9E2] px-3.5 py-2.5">
                <span className="text-sm font-bold">Arcade Sound Effects</span>
                <button
                  type="button"
                  onClick={handleToggleMute}
                  className="px-3 py-1.5 rounded-xl bg-[#7C101E] text-[#FFF6EC] text-xs font-bold flex items-center gap-1.5"
                >
                  {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  <span>{muted ? 'Muted' : 'On'}</span>
                </button>
              </div>

              <div className="rounded-2xl bg-[#FFE9E2] p-3 text-xs space-y-1">
                <div className="font-bold">How to Play</div>
                <p className="text-[#5C1721]">
                  Fight through 5 iconic levels in 60s rounds. Use the D-Pad (or WASD / Arrows) to move, jump, and block. Tap Attack, Kick, and Special (J / K / L) to jam every villain!
                </p>
              </div>

              <button
                type="submit"
                className="jammie-btn-red w-full rounded-2xl py-2.5 font-display font-bold text-base"
              >
                Save &amp; Ready
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Leaderboard Modal */}
      {showLeaderboard && (
        <div className="absolute inset-0 z-40 bg-black/65 backdrop-blur-xs flex items-center justify-center p-5">
          <div className="w-full max-w-sm rounded-3xl bg-[#FFF6EC] border-[3px] border-[#7C101E] p-5 text-[#7C101E] shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-2xl flex items-center gap-2">
                <Trophy className="w-6 h-6 text-[#F59E0B]" />
                Arena Leaders
              </h2>
              <button
                type="button"
                onClick={() => setShowLeaderboard(false)}
                aria-label="Close Leaderboard"
                className="w-9 h-9 rounded-full bg-[#FFE4DC] flex items-center justify-center hover:bg-[#FFD1C4]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 max-h-72 overflow-y-auto space-y-2">
              {loadingBoard ? (
                <p className="text-center py-6 text-sm font-semibold text-[#9E2434]">
                  Loading top scores...
                </p>
              ) : leaderboard.length === 0 ? (
                <p className="text-center py-6 text-sm font-semibold text-[#9E2434]">
                  No battles recorded yet. Be the first to Jam!
                </p>
              ) : (
                leaderboard.map((entry, idx) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between rounded-2xl bg-[#FFE9E2] px-3.5 py-2 text-xs font-bold"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-6 h-6 rounded-full bg-[#7C101E] text-[#FFE066] flex items-center justify-center font-mono-num shrink-0">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-[#3A0B12]">{entry.playerName}</div>
                        <div className="text-[10px] text-[#9E2434]">
                          {entry.rarity} · {entry.villainsDefeated}/5 Jammed
                        </div>
                      </div>
                    </div>
                    <span className="font-mono-num text-sm text-[#7C101E] shrink-0">
                      {entry.totalScore.toLocaleString()}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
