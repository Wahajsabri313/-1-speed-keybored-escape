import React, { useRef, useState } from 'react';

interface MobileControlsProps {
  onJoystick: (x: number, y: number) => void;
  onJump: () => void;
}

export const MobileControls: React.FC<MobileControlsProps> = ({ onJoystick, onJump }) => {
  const baseRef = useRef<HTMLDivElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const maxRadius = 28;

  const updateStick = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnob({ x: dx, y: dy });
    onJoystick(dx / maxRadius, dy / maxRadius);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerIdRef.current = e.pointerId;
    updateStick(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateStick(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0 });
    onJoystick(0, 0);
  };

  return (
    <>
      {/* Bottom-Left Corner: Compact Virtual Touch Joystick */}
      <div className="pointer-events-auto fixed bottom-2.5 left-2.5 z-20 flex flex-col items-center sm:bottom-3 sm:left-3">
        <div
          ref={baseRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="relative flex h-19 w-19 touch-none items-center justify-center rounded-full border-2 border-cyan-300/60 bg-slate-950/75 shadow-xl backdrop-blur-md sm:h-20 sm:w-20"
        >
          <div className="h-9 w-9 rounded-full border border-cyan-200/20" />
          <div
            style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
            className="absolute h-8.5 w-8.5 rounded-full border-2 border-cyan-100 bg-gradient-to-b from-cyan-300 to-sky-400 shadow-[0_0_12px_rgba(34,211,238,0.5)]"
          />
        </div>
        <span className="pointer-events-none mt-0.5 text-[8px] font-black tracking-widest text-cyan-200 uppercase drop-shadow sm:text-[9px]">
          MOVE
        </span>
      </div>

      {/* Bottom-Right Corner: Compact JUMP Button (RUN button removed) */}
      <div className="pointer-events-auto fixed right-2.5 bottom-2.5 z-20 sm:right-3 sm:bottom-3">
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            onJump();
          }}
          className="flex h-15 w-15 touch-none flex-col items-center justify-center rounded-full border-2 border-emerald-200 bg-gradient-to-b from-emerald-400 to-emerald-500 text-[11px] font-black tracking-wide text-slate-950 shadow-[0_6px_20px_rgba(16,185,129,0.45)] transition-transform active:scale-90 sm:h-16 sm:w-16"
        >
          <svg className="h-4 w-4 sm:h-5 sm:w-5" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 4l-7 7h4v9h6v-9h4l-7-7z" />
          </svg>
          <span>JUMP</span>
        </button>
      </div>
    </>
  );
};
