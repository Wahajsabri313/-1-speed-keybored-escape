import React from 'react';
import { ADMIN_ABUSE_TREADMILL, formatNumber } from '../game/catalog';
import type { HudTelemetry, PlayerSaveData } from '../game/types';

interface BottomSpeedBarProps {
  save: PlayerSaveData;
  hud: HudTelemetry;
  rawMoveSpeed: number;
  nextSpeedGoal: number;
  speedBarPct: number;
  showTouchControls: boolean;
  onToggleCustomSpeed: () => void;
  onChangeCustomSpeedCap: (cap: number) => void;
  onReturnToHub: () => void;
}

export const BottomSpeedBar: React.FC<BottomSpeedBarProps> = ({
  save,
  hud,
  rawMoveSpeed,
  nextSpeedGoal,
  speedBarPct,
  showTouchControls,
  onToggleCustomSpeed,
  onChangeCustomSpeedCap,
  onReturnToHub,
}) => {
  const level = save.playerLevel ?? 1;
  const xpNeed = level * 120;
  const xpPct = Math.min(100, Math.round(((save.playerXp ?? 0) / xpNeed) * 100));
  const maxAllowed = Math.max(24, Math.round(rawMoveSpeed));

  return (
    <div
      className={`pointer-events-none fixed bottom-2 z-20 ${
        showTouchControls
          ? 'right-[84px] left-[98px] sm:right-auto sm:left-1/2 sm:w-[370px] sm:-translate-x-1/2 md:w-[420px]'
          : 'left-1/2 w-[min(90vw,420px)] -translate-x-1/2'
      } sm:bottom-2.5`}
    >
      <div
        className={`pointer-events-auto rounded-2xl border-2 bg-slate-950/85 px-2.5 py-1.5 shadow-xl backdrop-blur-md sm:px-3.5 ${
          hud.onTreadmillMult > 0
            ? 'border-emerald-400'
            : hud.speedRatePerSec > 0
              ? 'border-cyan-400/85'
              : 'border-cyan-400/60'
        }`}
      >
        {/* Top row: Level + Speed rate + Hub shortcut */}
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[9px] font-black sm:text-[11px]">
          <div className="flex items-center gap-1.5">
            <span
              title={`Level ${level} (${xpPct}% XP)`}
              className="font-num rounded-md bg-indigo-500 px-1.5 py-0.5 text-[9px] font-black text-white"
            >
              Lv.{level}
            </span>
            <span
              className={`font-num ${
                hud.onTreadmillMult > 0 ? 'text-emerald-300' : 'text-cyan-200'
              }`}
            >
              {hud.speedRatePerSec > 0 ? `⚡ +${formatNumber(hud.speedRatePerSec)}/s` : `⚡ +${formatNumber(hud.stepGain)}/step`}
            </span>
            {hud.onTreadmillMult > 0 && (
              <span
                className={`font-num rounded px-1.5 py-0.2 text-[8px] font-black uppercase sm:text-[9px] ${
                  hud.onTreadmillMult === ADMIN_ABUSE_TREADMILL.speedPerTick
                    ? 'bg-rose-500 text-white'
                    : 'bg-emerald-400 text-slate-950'
                }`}
              >
                {hud.onTreadmillMult === ADMIN_ABUSE_TREADMILL.speedPerTick
                  ? '2M ABUSE'
                  : hud.onTreadmillMult >= 1_000_000_000
                    ? '1000Mx'
                    : `${hud.onTreadmillMult}x`}{' '}
                MILL
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <span className="font-num text-white">
              {formatNumber(hud.speed)} / {formatNumber(nextSpeedGoal)}
            </span>
            <button
              type="button"
              onClick={onReturnToHub}
              title="Warp to Hub & Treadmills"
              className="cursor-pointer rounded-md bg-slate-800 px-1.5 py-0.5 text-[9px] font-black text-emerald-300 hover:bg-slate-700"
            >
              🏠 Hub
            </button>
          </div>
        </div>

        {/* Speed Milestone Progress Bar */}
        <div className="mt-1 h-2 w-full overflow-hidden rounded-full border border-white/15 bg-slate-900">
          <div
            className={`h-full rounded-full transition-all duration-150 ${
              hud.onTreadmillMult > 0
                ? 'bg-gradient-to-r from-emerald-400 via-cyan-300 to-lime-300'
                : 'bg-gradient-to-r from-cyan-500 via-sky-400 to-emerald-400'
            }`}
            style={{ width: `${speedBarPct}%` }}
          />
        </div>

        {/* Custom Speed Cap Controls */}
        <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px]">
          <label className="flex cursor-pointer items-center gap-1.5 font-black text-slate-200 select-none">
            <input
              type="checkbox"
              checked={Boolean(save.customSpeedEnabled)}
              onChange={onToggleCustomSpeed}
              className="h-3.5 w-3.5 accent-cyan-400"
            />
            <span>Custom Speed</span>
          </label>
          <div className="flex flex-1 items-center gap-1.5">
            <input
              type="range"
              min={8}
              max={maxAllowed}
              value={Math.min(maxAllowed, Math.max(8, save.customSpeedCap || maxAllowed))}
              onChange={(e) => onChangeCustomSpeedCap(Number(e.target.value))}
              className="h-1.5 flex-1 cursor-pointer accent-cyan-400"
            />
            <span className="font-num w-9 text-right font-black text-cyan-300">
              {save.customSpeedEnabled ? Math.min(maxAllowed, save.customSpeedCap || maxAllowed) : maxAllowed}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
