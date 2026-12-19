import React from 'react';
import { ADMIN_OWNER_EMAIL, formatNumber, STAGES_PER_WORLD, WORLDS } from '../game/catalog';
import type { PlayerSaveData } from '../game/types';

interface TitleOverlayProps {
  save: PlayerSaveData;
  authEmail: string | null;
  isOwnerAdmin: boolean;
  onStart: () => void;
  onSelectDeviceAndPlay: (mode: 'laptop' | 'mobile') => void;
  onGoogleSignIn: () => void;
  onGoogleSignOut: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  save,
  authEmail,
  isOwnerAdmin,
  onStart,
  onSelectDeviceAndPlay,
  onGoogleSignIn,
  onGoogleSignOut,
}) => {
  const hasProgress = save.totalSteps > 0 || save.wins > 0 || save.rebirths > 0;
  const world = WORLDS[save.currentWorld];

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col items-center justify-between overflow-y-auto px-4 py-5 sm:py-8">
      {/* Bespoke Inline SVG Title Lockup */}
      <div className="mt-1 flex flex-col items-center text-center sm:mt-3">
        <svg
          viewBox="0 0 640 165"
          className="h-auto w-[min(88vw,500px)] drop-shadow-[0_12px_32px_rgba(15,23,42,0.85)]"
          aria-label="+1 Keyboard Escape"
        >
          <defs>
            <linearGradient id="titleKeyGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#22d3ee" />
              <stop offset="100%" stopColor="#3b82f6" />
            </linearGradient>
            <linearGradient id="titleGoldGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
          </defs>

          <rect x="18" y="20" width="102" height="96" rx="18" fill="#0f172a" stroke="#22d3ee" strokeWidth="5" />
          <rect x="26" y="26" width="86" height="76" rx="12" fill="url(#titleKeyGrad)" />
          <text
            x="69"
            y="77"
            textAnchor="middle"
            fill="#090d16"
            fontSize="44"
            fontWeight="900"
            fontFamily="'Chakra Petch', Outfit, system-ui, sans-serif"
          >
            +1
          </text>

          <text
            x="138"
            y="72"
            fill="#ffffff"
            stroke="#0f172a"
            strokeWidth="6"
            paintOrder="stroke"
            fontSize="54"
            fontWeight="900"
            letterSpacing="2"
            fontFamily="Outfit, system-ui, sans-serif"
          >
            KEYBOARD
          </text>
          <text
            x="140"
            y="128"
            fill="url(#titleGoldGrad)"
            stroke="#0f172a"
            strokeWidth="6"
            paintOrder="stroke"
            fontSize="50"
            fontWeight="900"
            letterSpacing="4"
            fontFamily="Outfit, system-ui, sans-serif"
          >
            ESCAPE
          </text>
          <rect x="140" y="142" width="445" height="6" rx="3" fill="url(#titleGoldGrad)" />
        </svg>

        <p className="mt-1.5 max-w-md rounded-xl border border-cyan-300/50 bg-slate-950/75 px-4 py-1.5 text-xs font-bold text-cyan-100 shadow-lg backdrop-blur-md sm:text-sm">
          Step on keys for +1 Speed, train on treadmills, and cross 15 obby stages to the Finish Trophy!
        </p>
      </div>

      {/* Center / Bottom Device Chooser & Start */}
      <div className="pointer-events-auto my-2 flex w-full max-w-xl flex-col items-center gap-3">
        {hasProgress && (
          <div className="font-num flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-white/15 bg-slate-950/85 px-4 py-2 text-xs font-black shadow-xl backdrop-blur-md">
            <span className="text-cyan-300">Speed: {formatNumber(save.speed)}</span>
            <span className="text-slate-600">·</span>
            <span className="text-amber-300">Wins: {formatNumber(save.wins)}</span>
            <span className="text-slate-600">·</span>
            <span className="text-pink-300">Gems: {formatNumber(save.gems)} 💎</span>
            <span className="text-slate-600">·</span>
            <span className="text-purple-300">
              {world.name} (S{save.currentStage}/{STAGES_PER_WORLD})
            </span>
          </div>
        )}

        {/* Startup Device Prompt: Laptop vs Mobile & Tablet */}
        <div className="w-full rounded-3xl border-2 border-cyan-300/70 bg-slate-950/88 p-4 shadow-[0_18px_50px_rgba(2,6,23,0.75)] backdrop-blur-md sm:p-5">
          <div className="text-center">
            <div className="text-[10px] font-black tracking-widest text-cyan-300 uppercase">
              Choose Your Controls
            </div>
            <h2 className="mt-0.5 text-base font-black text-white sm:text-xl">
              Are you playing on Laptop or Mobile &amp; Tablet?
            </h2>
          </div>

          <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => onSelectDeviceAndPlay('laptop')}
              className={`group flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 p-4 text-center transition-transform hover:scale-[1.02] active:scale-95 ${
                save.deviceMode === 'laptop'
                  ? 'border-cyan-300 bg-gradient-to-b from-cyan-400/25 to-sky-950/80 shadow-[0_0_24px_rgba(34,211,238,0.3)]'
                  : 'border-slate-700 bg-slate-900/90 hover:border-cyan-400'
              }`}
            >
              <span className="text-3xl sm:text-4xl">💻</span>
              <span className="mt-1.5 text-base font-black tracking-wide text-white uppercase">
                Laptop / PC
              </span>
              <span className="mt-1 text-[11px] font-bold text-cyan-200">
                WASD / Arrows + Space Jump + Mouse Camera
              </span>
              <span className="mt-2 rounded-lg bg-cyan-400 px-3 py-1 text-[11px] font-black text-slate-950">
                PLAY ON LAPTOP
              </span>
            </button>

            <button
              type="button"
              onClick={() => onSelectDeviceAndPlay('mobile')}
              className={`group flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 p-4 text-center transition-transform hover:scale-[1.02] active:scale-95 ${
                save.deviceMode === 'mobile'
                  ? 'border-emerald-300 bg-gradient-to-b from-emerald-400/25 to-emerald-950/80 shadow-[0_0_24px_rgba(52,211,153,0.3)]'
                  : 'border-slate-700 bg-slate-900/90 hover:border-emerald-400'
              }`}
            >
              <span className="text-3xl sm:text-4xl">📱</span>
              <span className="mt-1.5 text-base font-black tracking-wide text-white uppercase">
                Mobile &amp; Tablet
              </span>
              <span className="mt-1 text-[11px] font-bold text-emerald-200">
                On-Screen Joystick Move + Jump Button + Touch Camera
              </span>
              <span className="mt-2 rounded-lg bg-emerald-400 px-3 py-1 text-[11px] font-black text-slate-950">
                PLAY ON MOBILE / TABLET
              </span>
            </button>
          </div>

          {hasProgress && save.deviceMode !== null && (
            <button
              type="button"
              onClick={onStart}
              className="mt-3 w-full cursor-pointer rounded-2xl border-2 border-amber-200 bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 py-3 text-sm font-black tracking-wider text-slate-950 shadow-lg transition-transform hover:scale-[1.01] active:scale-95"
            >
              CONTINUE RUN ({save.deviceMode === 'mobile' ? '📱 MOBILE & TABLET' : '💻 LAPTOP'})
            </button>
          )}
        </div>

        {/* Google Sign-In / Owner Admin Status Bar */}
        <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-white/15 bg-slate-950/80 px-4 py-2 text-xs backdrop-blur-md">
          {authEmail ? (
            <>
              <span className={`font-black ${isOwnerAdmin ? 'text-rose-300' : 'text-cyan-200'}`}>
                {isOwnerAdmin ? '🛡️ Owner Admin:' : '👤 Signed in:'} {authEmail}
              </span>
              <button
                type="button"
                onClick={onGoogleSignOut}
                className="cursor-pointer rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-black text-slate-200 hover:bg-slate-800"
              >
                Sign Out
              </button>
            </>
          ) : (
            <>
              <span className="text-[11px] font-bold text-slate-300">
                Admin access ({ADMIN_OWNER_EMAIL}):
              </span>
              <button
                type="button"
                onClick={onGoogleSignIn}
                className="cursor-pointer rounded-lg bg-white px-3 py-1 text-[11px] font-black text-slate-950 shadow hover:bg-slate-100"
              >
                Sign in with Google
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

