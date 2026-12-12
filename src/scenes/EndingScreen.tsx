import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronRight,
  Download,
  Home,
  Lock,
  RotateCcw,
  Share2,
  Trophy,
  UserPlus,
  X,
} from 'lucide-react';
import { FOUNDER_LIST, FOUNDERS } from '../data/characters';
import { MAX_TOTAL_SCORE, RARITY_STYLES, resolvePowerCardOutcome } from '../data/scoring';
import { gameManager } from '../game/GameManager';
import { GameSnapshot } from '../game/GameState';
import { soundEngine } from '../game/SoundEngine';
import { gameApi } from '../services/api';
import { PowerCard } from '../components/PowerCard';
import { generatePowerCardPng } from '../utils/powerCardCanvas';

interface EndingScreenProps {
  snapshot: GameSnapshot;
  isWin: boolean;
}

export const EndingScreen: React.FC<EndingScreenProps> = ({ snapshot, isWin }) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [busyAction, setBusyAction] = useState<'download' | 'shareCard' | 'challenge' | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [showWaitlist, setShowWaitlist] = useState(false);
  const [waitlistName, setWaitlistName] = useState(snapshot.guestPlayer?.nickname || '');
  const [waitlistEmail, setWaitlistEmail] = useState('');
  const [waitlistCount, setWaitlistCount] = useState<number | null>(null);
  const [waitlistCountError, setWaitlistCountError] = useState(false);
  const [waitlistStatus, setWaitlistStatus] = useState<{
    submitting: boolean;
    message: string | null;
    error: string | null;
  }>({ submitting: false, message: null, error: null });

  const refreshWaitlistCount = useCallback(async () => {
    try {
      const res = await gameApi.getWaitlistCount();
      if (res.success && typeof res.count === 'number') {
        setWaitlistCount(res.count);
        setWaitlistCountError(false);
      }
    } catch {
      setWaitlistCountError(true);
    }
  }, []);

  useEffect(() => {
    void refreshWaitlistCount();
  }, [refreshWaitlistCount]);

  const playerName = snapshot.guestPlayer?.nickname || 'Jammer';
  // Strictly resolve card eligibility, rarity, and default founder from highestCompletedLevel
  const completedLevel = isWin ? 5 : snapshot.highestCompletedLevel;
  const resolvedOutcome = resolvePowerCardOutcome(completedLevel);
  const hasPowerCard = resolvedOutcome.hasCard;
  const earnedRarity = resolvedOutcome.rarity;
  const rarityInfo = RARITY_STYLES[earnedRarity];

  const unlockedFounders = FOUNDER_LIST.slice(0, completedLevel);
  const isFounderUnlocked = unlockedFounders.some((f) => f.id === snapshot.selectedCardFounder);
  const selectedFounder = isFounderUnlocked
    ? FOUNDERS[snapshot.selectedCardFounder]
    : FOUNDERS[resolvedOutcome.founderId];

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFeedback({ type: 'err', text: 'Please select a valid image file.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        gameManager.setPlayerPhoto(reader.result);
        setFeedback({ type: 'ok', text: 'Photo added to your Power Card!' });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDownloadCard = async () => {
    if (!hasPowerCard) return;
    soundEngine.playClick();
    setBusyAction('download');
    setFeedback(null);
    try {
      const blob = await generatePowerCardPng({
        founder: selectedFounder,
        rarity: earnedRarity,
        levelReached: completedLevel,
        villainsDefeated: snapshot.villainsDefeated,
        totalScore: snapshot.totalScore,
        playerName,
        playerPhotoDataUrl: snapshot.playerPhotoDataUrl,
      });

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `jammie-${selectedFounder.id}-${earnedRarity.toLowerCase()}-card.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setFeedback({ type: 'ok', text: 'Power Card PNG downloaded!' });
    } catch {
      setFeedback({ type: 'err', text: 'Could not generate Power Card PNG.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSharePowerCard = async () => {
    if (!hasPowerCard) return;
    soundEngine.playClick();
    setBusyAction('shareCard');
    setFeedback(null);
    try {
      const blob = await generatePowerCardPng({
        founder: selectedFounder,
        rarity: earnedRarity,
        levelReached: completedLevel,
        villainsDefeated: snapshot.villainsDefeated,
        totalScore: snapshot.totalScore,
        playerName,
        playerPhotoDataUrl: snapshot.playerPhotoDataUrl,
      });
      const file = new File(
        [blob],
        `jammie-${selectedFounder.id}-${earnedRarity.toLowerCase()}.png`,
        { type: 'image/png' }
      );

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `My ${earnedRarity} Jammie Power Card!`,
          text: `I scored ${snapshot.totalScore.toLocaleString()} pts in Let's Jam! Can you beat me?`,
          files: [file],
        });
        setFeedback({ type: 'ok', text: 'Power Card shared!' });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = file.name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        setFeedback({ type: 'ok', text: 'Native file share unavailable — PNG downloaded instead!' });
      }
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        setFeedback({ type: 'err', text: 'Sharing failed. Try downloading the PNG.' });
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleChallengeFriend = async () => {
    soundEngine.playClick();
    setBusyAction('challenge');
    setFeedback(null);
    try {
      const challenge = await gameApi.createChallenge({
        challengerName: playerName,
        targetScore: snapshot.totalScore,
        founderId: selectedFounder.id,
        rarity: earnedRarity,
      });
      const shareUrl = `${window.location.origin}/?challenge=${encodeURIComponent(
        challenge.id
      )}&challenger=${encodeURIComponent(playerName)}&score=${snapshot.totalScore}`;
      const shareText = `I scored ${snapshot.totalScore.toLocaleString()} pts (${snapshot.villainsDefeated}/5 villains jammed) in Let's Jam! Try to beat my score:`;

      if (navigator.share) {
        await navigator.share({
          title: "Let's Jam — Beat My Score!",
          text: shareText,
          url: shareUrl,
        });
        setFeedback({ type: 'ok', text: 'Challenge link shared!' });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
        setFeedback({ type: 'ok', text: 'Challenge link copied to clipboard!' });
      } else {
        setFeedback({ type: 'ok', text: `Challenge URL ready: ${shareUrl}` });
      }
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        setFeedback({ type: 'err', text: 'Could not share challenge link.' });
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleWaitlistSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = waitlistName.trim();
    const trimmedEmail = waitlistEmail.trim().toLowerCase();
    if (trimmedName.length < 2) {
      setWaitlistStatus({
        submitting: false,
        message: null,
        error: 'Please enter your name (at least 2 characters).',
      });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setWaitlistStatus({
        submitting: false,
        message: null,
        error: 'Please enter a valid email address.',
      });
      return;
    }

    setWaitlistStatus({ submitting: true, message: null, error: null });
    try {
      const res = await gameApi.submitWaitlist({
        name: trimmedName,
        email: trimmedEmail,
        score: snapshot.totalScore,
        rarity: earnedRarity,
      });
      if (!res.ok) {
        throw new Error(res.message || 'Waitlist submission failed.');
      }
      if (typeof res.count === 'number') {
        setWaitlistCount(res.count);
      }
      // Refresh authoritative count from backend database
      await refreshWaitlistCount();
      setWaitlistStatus({
        submitting: false,
        message: res.message || "You're on the Jammie waitlist!",
        error: null,
      });
    } catch (err) {
      setWaitlistStatus({
        submitting: false,
        message: null,
        error: (err as Error)?.message || 'Unable to reach waitlist server. Please try again.',
      });
    }
  };

  return (
    <div
      className={`relative w-full h-full overflow-y-auto overflow-x-hidden flex flex-col justify-between select-none ${
        isWin
          ? 'bg-gradient-to-b from-[#FF465E] via-[#EA2C45] to-[#B0162B] jammie-sunburst'
          : 'bg-gradient-to-b from-[#9E1B2D] via-[#6F101E] to-[#3E0810]'
      }`}
    >
      {/* Top Bar matching uploaded Victory screen */}
      <div className="relative z-10 flex items-center justify-between px-4 pt-3.5">
        <button
          type="button"
          onClick={() => gameManager.goHome()}
          aria-label="Back to Start Screen"
          className="w-10 h-10 rounded-full bg-[#FFF5E6] border-[3px] border-[#7C101E] shadow-[0_3px_0_#7C101E] flex items-center justify-center text-[#7C101E] hover:scale-105 transition-transform"
        >
          <Home className="w-5 h-5" />
        </button>

        <span className="font-display font-bold text-3xl text-[#FFF6EC] jammie-wordmark-outline">
          Jammie
        </span>

        <button
          type="button"
          onClick={() => gameManager.startNewGame()}
          aria-label="Replay From Level 1"
          title="Play Again"
          className="w-10 h-10 rounded-full bg-[#FFF5E6] border-[3px] border-[#7C101E] shadow-[0_3px_0_#7C101E] flex items-center justify-center text-[#7C101E] hover:scale-105 transition-transform"
        >
          <RotateCcw className="w-5 h-5" />
        </button>
      </div>

      {/* Distinct Win vs Loss Headline */}
      <div className="relative z-10 text-center px-4 mt-1">
        {isWin ? (
          <>
            <h1 className="font-display font-bold text-4xl sm:text-5xl text-[#FFF6EC] jammie-wordmark-outline tracking-tight">
              YOU WON!
            </h1>
            <p className="text-sm font-bold text-[#FFF6EC] mt-0.5">
              Legendary Move. Legendary Victory!
            </p>
            <p className="text-xs font-bold text-[#FFE066] mt-0.5 font-mono-num">
              All 5 Villains Jammed · Score {snapshot.totalScore.toLocaleString()} / {MAX_TOTAL_SCORE.toLocaleString()}
            </p>
          </>
        ) : (
          <>
            <h1 className="font-display font-bold text-3xl sm:text-4xl text-[#FFE066] jammie-wordmark-outline tracking-tight">
              {snapshot.lossReason === 'TIMEOUT' ? "TIME'S UP!" : 'KNOCKED OUT!'}
            </h1>
            <p className="text-xs sm:text-sm font-bold text-[#FFE8DC] mt-0.5">
              Defeated on Level {snapshot.currentLevel} · Completed {completedLevel} of 5 Levels
            </p>
            <p className="text-xs font-bold text-[#FFE066] mt-0.5 font-mono-num">
              Final Score: {snapshot.totalScore.toLocaleString()} / {MAX_TOTAL_SCORE.toLocaleString()} · {rarityInfo.label}
            </p>
          </>
        )}

        {/* Incoming Friend Challenge Comparison */}
        {snapshot.challenge && (
          <div className="mt-2 inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-[#4A0912]/80 border border-[#FFE066]/60 text-xs font-bold text-[#FFF6EC]">
            <Trophy className="w-3.5 h-3.5 text-[#FFE066]" />
            <span>
              {snapshot.totalScore >= snapshot.challenge.targetScore
                ? `You beat ${snapshot.challenge.challengerName}'s ${snapshot.challenge.targetScore.toLocaleString()} pts!`
                : `${snapshot.challenge.challengerName} leads with ${snapshot.challenge.targetScore.toLocaleString()} pts`}
            </span>
          </div>
        )}
      </div>

      {/* Centerpiece: Earned Power Card OR Level-1 No Card State */}
      <div className="relative z-10 px-4 my-2">
        {hasPowerCard ? (
          <div className="space-y-2">
            <PowerCard
              founder={selectedFounder}
              rarity={earnedRarity}
              levelReached={completedLevel}
              villainsDefeated={snapshot.villainsDefeated}
              totalScore={snapshot.totalScore}
              playerName={playerName}
              playerPhotoDataUrl={snapshot.playerPhotoDataUrl}
            />

            {/* Photo Upload + Unlocked Founder Selector */}
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1.5 rounded-xl bg-[#7C101E]/90 border border-[#FFE066]/70 text-[11px] font-bold text-[#FFF6EC] flex items-center gap-1.5 hover:bg-[#9C1426] transition-colors"
              >
                <Camera className="w-3.5 h-3.5 text-[#FFE066]" />
                <span>{snapshot.playerPhotoDataUrl ? 'Change Photo' : 'Add Your Photo'}</span>
              </button>

              {unlockedFounders.length > 1 && (
                <div className="flex items-center gap-1 bg-[#4A0912]/70 rounded-xl p-1 border border-[#FFF6EC]/20">
                  {unlockedFounders.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => gameManager.setSelectedCardFounder(f.id)}
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-colors ${
                        selectedFounder.id === f.id
                          ? 'bg-[#FFE066] text-[#4A0912]'
                          : 'text-[#FFE8DC]/80 hover:text-white'
                      }`}
                    >
                      {f.shortName}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Level 1 Loss: Explicitly NO Power Card generated */
          <div className="max-w-[320px] mx-auto rounded-3xl border-[3px] border-[#FF8A94]/40 bg-[#4A0912]/80 p-6 text-center shadow-xl">
            <div className="w-16 h-16 mx-auto rounded-full bg-[#7C101E] border-2 border-[#FF8A94]/50 flex items-center justify-center text-[#FFE066]">
              <Lock className="w-8 h-8" />
            </div>
            <h2 className="mt-3 font-display font-bold text-xl text-[#FFF6EC]">
              No Power Card Earned
            </h2>
            <p className="mt-1.5 text-xs text-[#FFD6DA] leading-relaxed">
              Defeating Hitler in Level 1 unlocks your <strong className="text-[#FFF6EC]">Mark Zuckerberg · Common</strong> Power Card. Jump back in and jam Level 1!
            </p>
          </div>
        )}
      </div>

      {/* Action Buttons matching Victory Card Design + Live Waitlist Count + Replay */}
      <div className="relative z-10 px-4 pb-4 space-y-2.5">
        {feedback && (
          <div
            className={`text-center text-xs font-bold px-3 py-1.5 rounded-xl ${
              feedback.type === 'ok'
                ? 'bg-[#065F46]/90 text-[#ECFDF5] border border-[#34D399]/50'
                : 'bg-[#7F1D1D]/95 text-[#FEE2E2] border border-[#FCA5A5]/50'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {hasPowerCard ? (
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleDownloadCard}
              className="jammie-btn-cream rounded-full py-2.5 px-3 flex items-center justify-center gap-2 text-xs font-bold"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span className="leading-tight text-left">
                {busyAction === 'download' ? 'Saving...' : 'Download Power Card'}
              </span>
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleSharePowerCard}
              className="jammie-btn-cream rounded-full py-2.5 px-3 flex items-center justify-center gap-2 text-xs font-bold"
            >
              <Share2 className="w-4 h-4 shrink-0" />
              <span className="leading-tight text-left">
                {busyAction === 'shareCard' ? 'Sharing...' : 'Share Power Card'}
              </span>
            </button>
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={handleChallengeFriend}
            className="jammie-btn-cream rounded-full py-2.5 px-3 flex items-center justify-center gap-1.5 text-xs font-bold"
          >
            <Share2 className="w-4 h-4 shrink-0" />
            <span>{busyAction === 'challenge' ? 'Creating...' : 'Challenge Friend'}</span>
          </button>

          <button
            type="button"
            onClick={() => gameManager.startNewGame()}
            className="jammie-btn-cream rounded-full py-2.5 px-3 flex items-center justify-center gap-1.5 text-xs font-bold"
          >
            <RotateCcw className="w-4 h-4 shrink-0" />
            <span>Play Again</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setWaitlistStatus({ submitting: false, message: null, error: null });
            setShowWaitlist(true);
          }}
          className="jammie-btn-red w-full rounded-full py-3 px-5 flex items-center justify-center gap-2.5 font-display font-bold text-base"
        >
          <UserPlus className="w-5 h-5" />
          <span>Join the Jammie Waitlist</span>
          <ChevronRight className="w-5 h-5" />
        </button>

        {/* Live Database Waitlist Count */}
        <p className="text-center text-xs font-bold text-[#FFE8DC]/95">
          {waitlistCount !== null
            ? waitlistCount === 0
              ? '— Be the first to join the waitlist! —'
              : `— Join ${waitlistCount.toLocaleString()}+ people waiting for Jammie —`
            : waitlistCountError
              ? '— Live waitlist count unavailable —'
              : '— Loading waitlist count... —'}
        </p>
      </div>

      {/* Waitlist Modal */}
      {showWaitlist && (
        <div className="absolute inset-0 z-40 bg-black/70 backdrop-blur-xs flex items-center justify-center p-5">
          <div className="w-full max-w-sm rounded-3xl bg-[#FFF6EC] border-[3px] border-[#7C101E] p-5 text-[#7C101E] shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-2xl">Join Jammie Waitlist</h2>
              <button
                type="button"
                onClick={() => setShowWaitlist(false)}
                aria-label="Close Waitlist"
                className="w-9 h-9 rounded-full bg-[#FFE4DC] flex items-center justify-center hover:bg-[#FFD1C4]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="mt-1 text-xs font-semibold text-[#9E2434]">
              Get early access to new Jammie.ai arenas, founders, and seasonal Power Cards.
              {waitlistCount !== null && (
                <span className="block mt-1 font-bold text-[#7C101E] font-mono-num">
                  {waitlistCount.toLocaleString()} registered on waitlist
                </span>
              )}
            </p>

            <form onSubmit={handleWaitlistSubmit} noValidate className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-bold mb-1" htmlFor="wl-name">
                  Full Name
                </label>
                <input
                  id="wl-name"
                  type="text"
                  required
                  value={waitlistName}
                  onChange={(e) => setWaitlistName(e.target.value)}
                  className="w-full rounded-xl border-2 border-[#7C101E]/35 bg-white px-3 py-2 text-sm font-semibold text-[#3A0B12] focus:border-[#D92338] focus:outline-none"
                  placeholder="Your name"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1" htmlFor="wl-email">
                  Email Address
                </label>
                <input
                  id="wl-email"
                  type="email"
                  required
                  value={waitlistEmail}
                  onChange={(e) => setWaitlistEmail(e.target.value)}
                  className="w-full rounded-xl border-2 border-[#7C101E]/35 bg-white px-3 py-2 text-sm font-semibold text-[#3A0B12] focus:border-[#D92338] focus:outline-none"
                  placeholder="you@example.com"
                />
              </div>

              {waitlistStatus.error && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#FEE2E2] border border-[#EF4444]/40 px-3 py-2 text-xs font-bold text-[#991B1B]"
                >
                  {waitlistStatus.error}
                </div>
              )}
              {waitlistStatus.message && (
                <div
                  role="status"
                  className="rounded-xl bg-[#D1FAE5] border border-[#10B981]/40 px-3 py-2 text-xs font-bold text-[#065F46]"
                >
                  {waitlistStatus.message}
                </div>
              )}

              <button
                type="submit"
                disabled={waitlistStatus.submitting}
                className="jammie-btn-red w-full rounded-2xl py-2.5 font-display font-bold text-base disabled:opacity-60"
              >
                {waitlistStatus.submitting ? 'Submitting...' : 'Reserve My Spot'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
