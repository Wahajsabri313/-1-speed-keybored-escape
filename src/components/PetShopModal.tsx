import React, { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../game/audio';
import {
  computeDerivedStats,
  EGGS,
  formatNumber,
  getEggPoolOddsWithLuck,
  getEquippedPetMultiplier,
  getMaxEquippedPets,
  getPetSellReward,
  PETS,
} from '../game/catalog';
import type { EggDefinition, PetDefinition, PlayerSaveData } from '../game/types';

interface PetShopModalProps {
  save: PlayerSaveData;
  luckMult?: number;
  onHatchEgg: (egg: EggDefinition, currency?: 'wins' | 'gems') => PetDefinition | null;
  onToggleEquipPet: (uid: string) => void;
  onEquipBestPets: () => void;
  onSellPet: (uid: string) => void;
}

const RARITY_TEXT: Record<PetDefinition['rarity'], string> = {
  Common: 'text-slate-300',
  Rare: 'text-sky-300',
  Epic: 'text-purple-300',
  Legendary: 'text-amber-300',
  Mythic: 'text-pink-300',
};

const RARITY_BORDER: Record<PetDefinition['rarity'], string> = {
  Common: 'border-slate-700',
  Rare: 'border-sky-400/70',
  Epic: 'border-purple-400/80',
  Legendary: 'border-amber-400',
  Mythic: 'border-pink-400',
};

const EggSvg: React.FC<{ accent: string; idSuffix: string; className?: string }> = ({
  accent,
  idSuffix,
  className = 'h-16 w-14',
}) => (
  <svg viewBox="0 0 80 96" className={className} aria-hidden="true">
    <defs>
      <radialGradient id={`eggGrad_${idSuffix}`} cx="36%" cy="30%" r="68%">
        <stop offset="0%" stopColor="#ffffff" stopOpacity="0.92" />
        <stop offset="32%" stopColor={accent} stopOpacity="0.96" />
        <stop offset="100%" stopColor="#0f172a" stopOpacity="0.92" />
      </radialGradient>
    </defs>
    <path
      d="M40 6 C57 6 70 36 70 59 C70 79 57 90 40 90 C23 90 10 79 10 59 C10 36 23 6 40 6 Z"
      fill={`url(#eggGrad_${idSuffix})`}
      stroke={accent}
      strokeWidth="2.5"
    />
    <path
      d="M17 50 L28 42 L39 51 L51 41 L63 49"
      fill="none"
      stroke="#0f172a"
      strokeOpacity="0.35"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <ellipse cx="29" cy="27" rx="6" ry="11" transform="rotate(-18 29 27)" fill="#ffffff" fillOpacity="0.45" />
  </svg>
);

const PetAvatarSvg: React.FC<{ pet: PetDefinition; className?: string }> = ({
  pet,
  className = 'h-11 w-11',
}) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <rect x="6" y="6" width="52" height="52" rx="14" fill="#0f172a" stroke={pet.glowColor} strokeWidth="2.5" />
    {pet.shape === 'mouse' ? (
      <>
        <circle cx="20" cy="21" r="7" fill={pet.accentColor} />
        <circle cx="44" cy="21" r="7" fill={pet.accentColor} />
        <rect x="16" y="21" width="32" height="26" rx="11" fill={pet.bodyColor} />
      </>
    ) : pet.shape === 'duck' ? (
      <>
        <rect x="16" y="17" width="32" height="30" rx="10" fill={pet.bodyColor} />
        <rect x="23" y="34" width="18" height="8" rx="4" fill={pet.accentColor} />
      </>
    ) : pet.shape === 'dragon' ? (
      <>
        <polygon points="10,24 22,28 18,40" fill={pet.glowColor} />
        <polygon points="54,24 42,28 46,40" fill={pet.glowColor} />
        <polygon points="22,12 27,22 19,22" fill={pet.accentColor} />
        <polygon points="42,12 37,22 45,22" fill={pet.accentColor} />
        <rect x="18" y="19" width="28" height="28" rx="8" fill={pet.bodyColor} />
      </>
    ) : pet.shape === 'core' ? (
      <>
        <circle cx="32" cy="32" r="21" fill="none" stroke={pet.accentColor} strokeWidth="2.5" />
        <polygon points="32,14 48,32 32,50 16,32" fill={pet.bodyColor} stroke={pet.glowColor} strokeWidth="2" />
      </>
    ) : (
      <>
        <rect x="15" y="16" width="34" height="32" rx="7" fill={pet.bodyColor} />
        <rect x="19" y="19" width="26" height="10" rx="4" fill={pet.accentColor} fillOpacity="0.8" />
      </>
    )}
    <rect x="22" y="28" width="5" height="7" rx="2" fill="#090d16" />
    <rect x="37" y="28" width="5" height="7" rx="2" fill="#090d16" />
    <rect x="23" y="29" width="2" height="2" fill="#ffffff" />
    <rect x="38" y="29" width="2" height="2" fill="#ffffff" />
  </svg>
);

export const PetShopModal: React.FC<PetShopModalProps> = ({
  save,
  luckMult = 1,
  onHatchEgg,
  onToggleEquipPet,
  onEquipBestPets,
  onSellPet,
}) => {
  const [hatchState, setHatchState] = useState<
    | { phase: 'idle' }
    | { phase: 'hatching'; egg: EggDefinition; currency: 'wins' | 'gems'; result: PetDefinition }
    | { phase: 'revealed'; egg: EggDefinition; currency: 'wins' | 'gems'; result: PetDefinition }
  >({ phase: 'idle' });
  const hatchTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (hatchTimerRef.current !== null) {
        window.clearTimeout(hatchTimerRef.current);
      }
    };
  }, []);

  const stats = computeDerivedStats(save);
  const petMult = getEquippedPetMultiplier(save);
  const maxPets = getMaxEquippedPets(save.rebirths);
  const equippedCount = save.ownedPets.filter((p) => p.equipped).length;

  const startHatch = (egg: EggDefinition, currency: 'wins' | 'gems' = 'wins') => {
    if (hatchState.phase === 'hatching') return;
    const hatched = onHatchEgg(egg, currency);
    if (!hatched) return;

    soundEngine.playEggCrack();
    setHatchState({ phase: 'hatching', egg, currency, result: hatched });

    if (hatchTimerRef.current !== null) {
      window.clearTimeout(hatchTimerRef.current);
    }
    hatchTimerRef.current = window.setTimeout(() => {
      const highRarity =
        hatched.rarity === 'Epic' || hatched.rarity === 'Legendary' || hatched.rarity === 'Mythic';
      soundEngine.playEggHatch(highRarity);
      setHatchState({ phase: 'revealed', egg, currency, result: hatched });
    }, 680);
  };

  const revealImmediately = () => {
    if (hatchState.phase !== 'hatching') return;
    if (hatchTimerRef.current !== null) {
      window.clearTimeout(hatchTimerRef.current);
      hatchTimerRef.current = null;
    }
    const highRarity =
      hatchState.result.rarity === 'Epic' ||
      hatchState.result.rarity === 'Legendary' ||
      hatchState.result.rarity === 'Mythic';
    soundEngine.playEggHatch(highRarity);
    setHatchState({
      phase: 'revealed',
      egg: hatchState.egg,
      currency: hatchState.currency,
      result: hatchState.result,
    });
  };

  const sortedPets = [...save.ownedPets].sort((a, b) => {
    if (a.equipped !== b.equipped) return a.equipped ? -1 : 1;
    const multA = PETS[a.petId]?.speedMultiplier ?? 0;
    const multB = PETS[b.petId]?.speedMultiplier ?? 0;
    return multB - multA;
  });

  return (
    <div className="space-y-4">
      {/* Live Pet Passive Multiplier Summary */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cyan-400/40 bg-slate-900/90 px-4 py-3">
        <div>
          <div className="text-[11px] font-bold tracking-wide text-slate-400 uppercase">
            Active Companion Bonus
          </div>
          <div className="font-num mt-0.5 flex flex-wrap items-center gap-2 text-sm font-black text-white">
            <span className="text-cyan-300">{petMult.toFixed(2)}x Pet Multiplier</span>
            <span className="text-slate-600">·</span>
            <span className="text-emerald-300">+{formatNumber(stats.stepGain)} Speed / Step</span>
            <span className="text-slate-600">·</span>
            <span className="text-slate-300">
              Slots {equippedCount}/{maxPets}
            </span>
          </div>
        </div>
        {save.ownedPets.length > 0 && (
          <button
            type="button"
            onClick={onEquipBestPets}
            className="min-h-[38px] cursor-pointer rounded-xl bg-cyan-400 px-3.5 py-1.5 text-xs font-black text-slate-950 whitespace-nowrap transition-transform hover:bg-cyan-300 active:scale-95"
          >
            Equip Best
          </button>
        )}
      </div>

      {/* Interactive Egg Hatching Ceremony Stage */}
      {hatchState.phase !== 'idle' && (
        <div
          onClick={hatchState.phase === 'hatching' ? revealImmediately : undefined}
          className={`rounded-2xl border-2 p-4 text-center ${
            hatchState.phase === 'hatching'
              ? 'cursor-pointer border-cyan-400/70 bg-slate-900'
              : `${RARITY_BORDER[hatchState.result.rarity]} bg-slate-900`
          }`}
        >
          {hatchState.phase === 'hatching' ? (
            <div className="flex flex-col items-center py-2">
              <div className="egg-hatch-wobble">
                <EggSvg accent={hatchState.egg.accent} idSuffix={`anim_${hatchState.egg.id}`} className="h-20 w-16" />
              </div>
              <div className="mt-2 text-sm font-black text-cyan-200">
                Hatching {hatchState.egg.name}...
              </div>
              <div className="mt-0.5 text-[11px] font-semibold text-slate-400">
                Click anywhere to reveal now
              </div>
            </div>
          ) : (
            <div className="egg-reveal-pop flex flex-col items-center">
              <div className="flex items-center gap-3">
                <PetAvatarSvg pet={hatchState.result} className="h-14 w-14" />
                <div className="text-left">
                  <div className={`text-xs font-black uppercase ${RARITY_TEXT[hatchState.result.rarity]}`}>
                    {hatchState.result.rarity} Pet Hatched!
                  </div>
                  <div className="text-lg font-black text-white">{hatchState.result.name}</div>
                  <div className="font-num text-xs font-extrabold text-cyan-300">
                    {hatchState.result.speedMultiplier}x Passive Speed Multiplier
                  </div>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  disabled={
                    hatchState.currency === 'gems'
                      ? !hatchState.egg.costGems || save.gems < hatchState.egg.costGems
                      : save.wins < hatchState.egg.costWins
                  }
                  onClick={() => startHatch(hatchState.egg, hatchState.currency)}
                  className={`min-h-[36px] rounded-xl px-4 py-1.5 text-xs font-black whitespace-nowrap tabular-nums transition-transform active:scale-95 ${
                    (
                      hatchState.currency === 'gems'
                        ? Boolean(hatchState.egg.costGems && save.gems >= hatchState.egg.costGems)
                        : save.wins >= hatchState.egg.costWins
                    )
                      ? hatchState.currency === 'gems'
                        ? 'cursor-pointer bg-pink-400 text-slate-950 hover:bg-pink-300'
                        : 'cursor-pointer bg-emerald-400 text-slate-950 hover:bg-emerald-300'
                      : 'cursor-not-allowed bg-slate-800 text-slate-500'
                  }`}
                >
                  {hatchState.currency === 'gems' && hatchState.egg.costGems
                    ? `Hatch Another (${formatNumber(hatchState.egg.costGems)} 💎)`
                    : `Hatch Another (${formatNumber(hatchState.egg.costWins)} Wins)`}
                </button>
                <button
                  type="button"
                  onClick={() => setHatchState({ phase: 'idle' })}
                  className="min-h-[36px] cursor-pointer rounded-xl border border-slate-700 bg-slate-800 px-4 py-1.5 text-xs font-black text-slate-200 hover:bg-slate-700"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Egg Hatchery Catalog */}
      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-xs font-black tracking-wider text-slate-400 uppercase">
              Spend Wins to Hatch Eggs
            </h3>
            {luckMult > 1 && (
              <span className="font-num rounded-lg border border-emerald-300 bg-emerald-400 px-2 py-0.5 text-[10px] font-black text-slate-950 uppercase">
                🍀 {formatNumber(luckMult)}x LUCK ACTIVE
              </span>
            )}
          </div>
          <span className="font-num text-xs font-black text-amber-300">
            Balance: {formatNumber(save.wins)} Wins
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {EGGS.map((egg) => {
            const odds = getEggPoolOddsWithLuck(egg, luckMult);
            const canAffordWins = save.wins >= egg.costWins && hatchState.phase !== 'hatching';
            const canAffordGems =
              Boolean(egg.costGems && save.gems >= egg.costGems) && hatchState.phase !== 'hatching';

            return (
              <div
                key={egg.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/95 p-3.5"
              >
                <div>
                  <div className="flex flex-col items-center text-center">
                    <EggSvg accent={egg.accent} idSuffix={egg.id} className="h-14 w-12" />
                    <div className="mt-2 text-sm font-black text-white">{egg.name}</div>
                    <div className="text-[11px] font-bold text-slate-400">{egg.subtitle}</div>
                  </div>

                  {/* Drop Chances Breakdown */}
                  <div className="mt-3 space-y-1 border-t border-slate-800 pt-2.5 text-[11px]">
                    {odds.map((entry) => {
                      const pet = PETS[entry.petId];
                      if (!pet) return null;
                      const pctLabel =
                        entry.chancePct >= 1
                          ? `${Math.round(entry.chancePct)}%`
                          : `${entry.chancePct.toFixed(1)}%`;
                      return (
                        <div key={entry.petId} className="flex items-center justify-between gap-1.5">
                          <span className={`truncate font-bold ${RARITY_TEXT[pet.rarity]}`}>
                            {pet.name}
                          </span>
                          <span className="font-num shrink-0 font-black text-slate-300">
                            {pet.speedMultiplier}x · {pctLabel}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-3 flex flex-col gap-1.5">
                  <button
                    type="button"
                    disabled={!canAffordWins}
                    onClick={() => startHatch(egg, 'wins')}
                    className={`font-num min-h-[38px] w-full rounded-xl px-3 py-2 text-xs font-black whitespace-nowrap transition-transform active:scale-95 ${
                      canAffordWins
                        ? 'cursor-pointer bg-emerald-400 text-slate-950 hover:bg-emerald-300'
                        : 'cursor-not-allowed bg-slate-800 text-slate-500'
                    }`}
                  >
                    Hatch · {formatNumber(egg.costWins)} {egg.costWins === 1 ? 'Win' : 'Wins'}
                  </button>
                  {egg.costGems && (
                    <button
                      type="button"
                      disabled={!canAffordGems}
                      onClick={() => startHatch(egg, 'gems')}
                      className={`font-num min-h-[36px] w-full rounded-xl px-3 py-1.5 text-xs font-black whitespace-nowrap transition-transform active:scale-95 ${
                        canAffordGems
                          ? 'cursor-pointer bg-pink-400 text-slate-950 hover:bg-pink-300'
                          : 'cursor-not-allowed bg-slate-800 text-slate-500'
                      }`}
                    >
                      Or Hatch · {formatNumber(egg.costGems)} 💎
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Pet Inventory */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-xs font-black tracking-wider text-slate-400 uppercase">
            Your Hatched Pets ({save.ownedPets.length})
          </h3>
          <span className="font-num text-xs font-bold text-cyan-300">
            Equipped: {equippedCount} / {maxPets}
          </span>
        </div>

        {sortedPets.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 text-center text-xs text-slate-400">
            No pets yet! Clear obby stages to earn Wins, then hatch an egg above to boost your +1 Speed.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {sortedPets.map((owned) => {
              const def = PETS[owned.petId];
              if (!def) return null;
              const sellReward = getPetSellReward(def);

              return (
                <div
                  key={owned.uid}
                  className={`flex items-center justify-between gap-2 rounded-2xl border p-2.5 ${
                    owned.equipped
                      ? 'border-cyan-400 bg-cyan-950/30'
                      : `${RARITY_BORDER[def.rarity]} bg-slate-900/85`
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <PetAvatarSvg pet={def} className="h-10 w-10 shrink-0" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-black text-white">{def.name}</div>
                      <div className="font-num flex items-center gap-1.5 text-[11px] font-bold">
                        <span className={RARITY_TEXT[def.rarity]}>{def.rarity}</span>
                        <span className="text-slate-600">·</span>
                        <span className="text-cyan-300">{def.speedMultiplier}x Speed</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onToggleEquipPet(owned.uid)}
                      className={`min-h-[34px] cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-black whitespace-nowrap transition-transform active:scale-95 ${
                        owned.equipped
                          ? 'bg-cyan-400 text-slate-950 hover:bg-cyan-300'
                          : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                      }`}
                    >
                      {owned.equipped ? 'Unequip' : 'Equip'}
                    </button>
                    <button
                      type="button"
                      title={
                        sellReward.wins > 0
                          ? `Sell for +${sellReward.wins} Wins & +${sellReward.speed} Speed`
                          : `Release for +${sellReward.speed} Speed`
                      }
                      onClick={() => onSellPet(owned.uid)}
                      className="font-num min-h-[34px] cursor-pointer rounded-lg bg-rose-950/80 px-2 py-1 text-[10px] font-black text-rose-300 whitespace-nowrap hover:bg-rose-900"
                    >
                      {sellReward.wins > 0 ? `+${sellReward.wins}W` : `+${sellReward.speed}`}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
