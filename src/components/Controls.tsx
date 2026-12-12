import React, { useRef } from 'react';
import { Star } from 'lucide-react';
import { inputController } from '../game/InputController';

interface ControlsProps {
  specialCharge: number;
  specialName: string;
}

export const Controls: React.FC<ControlsProps> = ({ specialCharge, specialName }) => {
  const dpadRef = useRef<HTMLDivElement | null>(null);
  const specialReady = specialCharge >= 100;

  const updateDpadFromPointer = (clientX: number, clientY: number) => {
    const el = dpadRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const deadzone = rect.width * 0.14;

    inputController.setDirection('left', dx < -deadzone);
    inputController.setDirection('right', dx > deadzone);
    inputController.setDirection('up', dy < -deadzone && Math.abs(dy) >= Math.abs(dx) * 0.65);
    inputController.setDirection('down', dy > deadzone && Math.abs(dy) >= Math.abs(dx) * 0.65);
  };

  const clearDpad = () => {
    inputController.setDirection('left', false);
    inputController.setDirection('right', false);
    inputController.setDirection('up', false);
    inputController.setDirection('down', false);
  };

  return (
    <div className="touch-game-zone absolute inset-x-0 bottom-0 z-20 px-4 pb-4 pt-2 flex items-end justify-between select-none">
      {/* Left: Circular D-Pad matching uploaded arena design */}
      <div
        ref={dpadRef}
        role="group"
        aria-label="Movement controls"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          updateDpadFromPointer(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (e.buttons > 0 || e.pointerType === 'touch') {
            updateDpadFromPointer(e.clientX, e.clientY);
          }
        }}
        onPointerUp={clearDpad}
        onPointerCancel={clearDpad}
        className="relative w-32 h-32 sm:w-36 sm:h-36 rounded-full border-[3px] border-[#7C101E] bg-[#BA4B57]/75 shadow-[0_6px_0_#6B0D19] flex items-center justify-center cursor-pointer"
      >
        {/* Directional arrows */}
        <span className="absolute top-2.5 text-[#FFF6EC]/85 text-xs font-bold pointer-events-none">▲</span>
        <span className="absolute bottom-2.5 text-[#FFF6EC]/85 text-xs font-bold pointer-events-none">▼</span>
        <span className="absolute left-3 text-[#FFF6EC]/85 text-xs font-bold pointer-events-none">◀</span>
        <span className="absolute right-3 text-[#FFF6EC]/85 text-xs font-bold pointer-events-none">▶</span>

        {/* Center thumb */}
        <div className="w-12 h-12 rounded-full border-[3px] border-[#7C101E] bg-gradient-to-b from-[#FF5468] to-[#D92338] shadow-inner pointer-events-none" />
      </div>

      {/* Right: Kick, Attack, Special Cluster matching uploaded arena design */}
      <div className="relative flex flex-col items-center gap-2">
        <div className="flex items-center gap-3">
          {/* KICK */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              inputController.triggerKick();
            }}
            aria-label="Kick attack (Key K)"
            className="w-[74px] h-[74px] sm:w-20 sm:h-20 rounded-full border-[3px] border-[#7C101E] bg-gradient-to-b from-[#FF6B7B] to-[#D92338] shadow-[0_5px_0_#6B0D19] active:translate-y-1 active:shadow-[0_2px_0_#6B0D19] flex flex-col items-center justify-center text-[#FFF6EC] transition-transform"
          >
            {/* Custom crisp sneaker SVG matching reference */}
            <svg className="w-7 h-7 mb-0.5" viewBox="0 0 32 32" fill="none">
              <path
                d="M5 19L11 10L16 14L26 16C28 16.5 29 18.5 28 21H5V19Z"
                fill="#FFF6EC"
                stroke="#7C101E"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <rect x="4" y="21" width="24" height="3.5" rx="1.5" fill="#FFE8DC" stroke="#7C101E" strokeWidth="1.5" />
            </svg>
            <span className="font-display font-bold text-[11px] tracking-wide leading-none">
              KICK
            </span>
          </button>

          {/* ATTACK (Punch) */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              inputController.triggerPunch();
            }}
            aria-label="Punch attack (Key J)"
            className="w-[74px] h-[74px] sm:w-20 sm:h-20 rounded-full border-[3px] border-[#7C101E] bg-gradient-to-b from-[#FF6B7B] to-[#D92338] shadow-[0_5px_0_#6B0D19] active:translate-y-1 active:shadow-[0_2px_0_#6B0D19] flex flex-col items-center justify-center text-[#FFF6EC] transition-transform"
          >
            {/* Fist SVG matching reference */}
            <svg className="w-7 h-7 mb-0.5" viewBox="0 0 32 32" fill="none">
              <rect x="7" y="10" width="18" height="14" rx="5" fill="#FFF6EC" stroke="#7C101E" strokeWidth="2" />
              <path d="M11 10V15M15.5 10V15M20 10V15" stroke="#7C101E" strokeWidth="2" strokeLinecap="round" />
              <path d="M11 19H19" stroke="#7C101E" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <span className="font-display font-bold text-[11px] tracking-wide leading-none">
              ATTACK
            </span>
          </button>
        </div>

        {/* SPECIAL */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            if (specialReady) inputController.triggerSpecial();
          }}
          disabled={!specialReady}
          title={`${specialName} (Key L)`}
          aria-label={`Special move ${specialName} (Key L)`}
          className={`relative w-[78px] h-[78px] sm:w-[84px] sm:h-[84px] rounded-full border-[3px] flex flex-col items-center justify-center transition-all ${
            specialReady
              ? 'border-[#FFE066] bg-gradient-to-b from-[#FF5468] to-[#C81D32] text-[#FFF6EC] shadow-[0_5px_0_#6B0D19,0_0_18px_rgba(255,224,102,0.55)] active:translate-y-1 active:shadow-[0_2px_0_#6B0D19]'
              : 'border-[#7C101E] bg-[#9E2434]/80 text-[#FFF6EC]/60 shadow-[0_4px_0_#6B0D19] cursor-not-allowed'
          }`}
        >
          <Star
            className={`w-7 h-7 mb-0.5 ${
              specialReady ? 'fill-[#FFE066] text-[#FFE066]' : 'fill-[#FFF6EC]/40 text-[#FFF6EC]/40'
            }`}
          />
          <span className="font-display font-bold text-[11px] tracking-wide leading-none">
            {specialReady ? 'SPECIAL' : `${specialCharge}%`}
          </span>
        </button>

        <span className="hidden sm:block text-[10px] text-[#FFE8DC]/75 font-medium whitespace-nowrap">
          Keys: A/D Move · W Jump · S Guard · J/K/L Attack
        </span>
      </div>
    </div>
  );
};
