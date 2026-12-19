import React, { useState } from 'react';
import { soundEngine } from '../game/audio';
import {
  AVATAR_SKINS,
  EGGS,
  formatCountdown,
  formatNumber,
  GEM_SHOP_PASSES,
  getItemsShopStock,
  ITEMS_CATALOG,
  PETS,
  SERVER_ROSTER_PLAYERS,
  SOUND_PACKS,
  STAGE_TELEPORT_WINS_REQ,
  STAGES_PER_WORLD,
  TIKFINITY_EFFECTS,
  TOY_HAMMER_GEM_COST,
} from '../game/catalog';
import type {
  AvatarSkinId,
  EggDefinition,
  PetDefinition,
  PlayerSaveData,
  SoundPackId,
  TikfinityEffectId,
  WorldId,
} from '../game/types';

/* 1. ITEMS SHOP MODAL */
export const ItemsShopModal: React.FC<{
  save: PlayerSaveData;
  nowMs: number;
  onBuyItem: (itemId: string, currency: 'wins' | 'gems') => void;
  onHatchEgg: (egg: EggDefinition, currency?: 'wins' | 'gems') => PetDefinition | null;
}> = ({ save, nowMs, onBuyItem, onHatchEgg }) => {
  const { items, nextResetInMs } = getItemsShopStock(nowMs);
  const omegaEgg = EGGS.find((e) => e.id === 'egg_omega_12m');
  const [lastOmegaPet, setLastOmegaPet] = useState<PetDefinition | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-400/50 bg-slate-900/90 px-4 py-3">
        <div>
          <div className="text-xs font-black text-emerald-300 uppercase">🛒 Rotating Gear Stock</div>
          <div className="text-[11px] text-slate-300">
            Buy duplicate items to equip up to 10 or merge 5 into higher tiers!
          </div>
        </div>
        <div className="font-num rounded-xl border border-cyan-400/40 bg-slate-950 px-3 py-1.5 text-xs font-black text-cyan-300">
          Restock in {formatCountdown(nextResetInMs)}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-950 text-2xl">
                {item.icon}
              </div>
              <div>
                <div className="text-sm font-black text-white">{item.name}</div>
                <div className="font-num text-xs font-extrabold text-emerald-300">
                  +{item.baseBoostPct}% Speed · {item.rarity}
                </div>
              </div>
            </div>
            <div className="mt-3 flex gap-1.5">
              <button
                type="button"
                disabled={save.wins < item.winCost}
                onClick={() => onBuyItem(item.id, 'wins')}
                className={`font-num flex-1 rounded-xl py-2 text-xs font-black ${
                  save.wins >= item.winCost
                    ? 'cursor-pointer bg-amber-400 text-slate-950 hover:bg-amber-300'
                    : 'cursor-not-allowed bg-slate-800 text-slate-500'
                }`}
              >
                Buy · {formatNumber(item.winCost)} 🏆
              </button>
              <button
                type="button"
                disabled={save.gems < item.gemCost}
                onClick={() => onBuyItem(item.id, 'gems')}
                className={`font-num flex-1 rounded-xl py-2 text-xs font-black ${
                  save.gems >= item.gemCost
                    ? 'cursor-pointer bg-pink-400 text-slate-950 hover:bg-pink-300'
                    : 'cursor-not-allowed bg-slate-800 text-slate-500'
                }`}
              >
                Buy · {formatNumber(item.gemCost)} 💎
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Featured 12M Egg */}
      {omegaEgg && (
        <div className="rounded-2xl border-2 border-amber-400/80 bg-gradient-to-br from-slate-900 to-amber-950/35 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-black tracking-wider text-amber-300 uppercase">
                🥚 FEATURED 12M MYTHIC EGG
              </div>
              <div className="mt-0.5 text-base font-black text-white">{omegaEgg.name}</div>
              <div className="text-xs text-slate-300">
                Hatches Quantum ESC (15x), Candy Crown Dragon (45x), or Omega 12M Infinity (120x)!
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={save.wins < omegaEgg.costWins}
                onClick={() => setLastOmegaPet(onHatchEgg(omegaEgg, 'wins'))}
                className={`font-num rounded-xl px-3.5 py-2 text-xs font-black ${
                  save.wins >= omegaEgg.costWins
                    ? 'cursor-pointer bg-amber-400 text-slate-950 hover:bg-amber-300'
                    : 'cursor-not-allowed bg-slate-800 text-slate-500'
                }`}
              >
                Hatch · 12M 🏆
              </button>
              {omegaEgg.costGems && (
                <button
                  type="button"
                  disabled={save.gems < omegaEgg.costGems}
                  onClick={() => setLastOmegaPet(onHatchEgg(omegaEgg, 'gems'))}
                  className={`font-num rounded-xl px-3.5 py-2 text-xs font-black ${
                    save.gems >= omegaEgg.costGems
                      ? 'cursor-pointer bg-pink-400 text-slate-950 hover:bg-pink-300'
                      : 'cursor-not-allowed bg-slate-800 text-slate-500'
                  }`}
                >
                  Hatch · {formatNumber(omegaEgg.costGems)} 💎
                </button>
              )}
            </div>
          </div>
          {lastOmegaPet && (
            <div className="mt-2 rounded-xl border border-amber-300/40 bg-slate-950/75 px-3 py-1.5 text-xs font-black text-amber-200">
              🎉 Hatched {lastOmegaPet.name} ({lastOmegaPet.speedMultiplier}x Speed)!
            </div>
          )}
        </div>
      )}
    </div>
  );
};

/* 2. SOUNDS MODAL (13 Sound Packs) */
export const SoundsModal: React.FC<{
  save: PlayerSaveData;
  onBuySoundPack: (packId: SoundPackId) => void;
  onEquipSoundPack: (packId: SoundPackId) => void;
}> = ({ save, onBuySoundPack, onEquipSoundPack }) => {
  const freePacks = SOUND_PACKS.filter((p) => !p.isPremium);
  const premiumPacks = SOUND_PACKS.filter((p) => p.isPremium);

  const renderPack = (pack: (typeof SOUND_PACKS)[number]) => {
    const unlocked = (save.unlockedSoundPacks ?? ['creamy', 'chocolate', 'candy', 'clicky']).includes(pack.id);
    const equipped = (save.equippedSoundPack ?? 'creamy') === pack.id;
    return (
      <div
        key={pack.id}
        className={`flex items-center justify-between gap-2 rounded-2xl border p-3 ${
          equipped ? 'border-cyan-400 bg-cyan-950/35' : 'border-slate-800 bg-slate-900/90'
        }`}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-full" style={{ backgroundColor: pack.accent }} />
            <span className="text-sm font-black text-white">{pack.name}</span>
            {pack.isPremium && (
              <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[9px] font-black text-amber-300">
                PREMIUM
              </span>
            )}
          </div>
          <p className="mt-0.5 truncate text-[11px] text-slate-400">{pack.subtitle}</p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => soundEngine.playSoundPackPreview(pack.id)}
            className="cursor-pointer rounded-xl border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] font-black text-slate-200 hover:bg-slate-700"
          >
            🔊 Test
          </button>
          {unlocked ? (
            <button
              type="button"
              onClick={() => onEquipSoundPack(pack.id)}
              className={`cursor-pointer rounded-xl px-3 py-1.5 text-[11px] font-black ${
                equipped ? 'bg-cyan-400 text-slate-950' : 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
              }`}
            >
              {equipped ? 'Active' : 'Equip'}
            </button>
          ) : (
            <button
              type="button"
              disabled={save.gems < pack.gemCost}
              onClick={() => onBuySoundPack(pack.id)}
              className={`font-num rounded-xl px-3 py-1.5 text-[11px] font-black ${
                save.gems >= pack.gemCost
                  ? 'cursor-pointer bg-pink-400 text-slate-950 hover:bg-pink-300'
                  : 'cursor-not-allowed bg-slate-800 text-slate-500'
              }`}
            >
              {pack.gemCost} 💎
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div>
        <div className="mb-2 text-xs font-black tracking-wider text-emerald-300 uppercase">
          Free Switch Sound Packs
        </div>
        <div className="space-y-2">{freePacks.map(renderPack)}</div>
      </div>
      <div>
        <div className="mb-2 text-xs font-black tracking-wider text-pink-300 uppercase">
          Premium Sound Packs (Unlock with Gems 💎)
        </div>
        <div className="space-y-2">{premiumPacks.map(renderPack)}</div>
      </div>
    </div>
  );
};

/* 3. TELEPORT MODAL (Stages 1..16) */
export const TeleportModal: React.FC<{
  save: PlayerSaveData;
  onTeleportStage: (worldId: WorldId, stageNumber: number, gemUnlockCost?: number) => void;
}> = ({ save, onTeleportStage }) => {
  const cleared = save.completedStages[save.currentWorld] ?? [];
  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-cyan-400/40 bg-slate-900/90 px-3.5 py-2.5 text-xs text-slate-300">
        Teleport directly to any stage! Stages unlock automatically when you reach their Win requirement or clear the prior stage — or unlock instantly with <b>Gems 💎</b>.
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {Array.from({ length: STAGES_PER_WORLD }, (_, idx) => {
          const stageNum = idx + 1;
          const reqWins = STAGE_TELEPORT_WINS_REQ[idx] ?? idx * 25;
          const isUnlocked =
            stageNum === 1 ||
            cleared.includes(stageNum - 1) ||
            cleared.includes(stageNum) ||
            save.wins >= reqWins ||
            save.totalWinsEarned >= reqWins;
          const isCurrent = save.currentStage === stageNum;
          const gemBypass = Math.max(10, stageNum * 15);
          const isHard = stageNum >= 9;

          return (
            <div
              key={stageNum}
              className={`flex flex-col justify-between rounded-2xl border p-2.5 ${
                isCurrent
                  ? 'border-cyan-300 bg-cyan-950/40'
                  : isHard
                    ? 'border-rose-500/40 bg-slate-900/90'
                    : 'border-slate-800 bg-slate-900/90'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-black text-white">Stage {stageNum}</span>
                  <span
                    className={`rounded px-1.5 py-0.2 text-[9px] font-black uppercase ${
                      isHard ? 'bg-rose-500 text-white' : 'bg-emerald-400 text-slate-950'
                    }`}
                  >
                    {isHard ? 'Hard' : 'Easy'}
                  </span>
                </div>
                <div className="font-num mt-0.5 text-[10px] font-bold text-slate-400">
                  Req: {formatNumber(reqWins)} 🏆
                </div>
              </div>
              {isUnlocked ? (
                <button
                  type="button"
                  onClick={() => onTeleportStage(save.currentWorld, stageNum)}
                  className="mt-2 w-full cursor-pointer rounded-xl bg-cyan-400 py-1.5 text-[11px] font-black text-slate-950 hover:bg-cyan-300"
                >
                  {isCurrent ? 'Warp Again' : 'Teleport'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={save.gems < gemBypass}
                  onClick={() => onTeleportStage(save.currentWorld, stageNum, gemBypass)}
                  className={`font-num mt-2 w-full rounded-xl py-1.5 text-[11px] font-black ${
                    save.gems >= gemBypass
                      ? 'cursor-pointer bg-pink-400 text-slate-950 hover:bg-pink-300'
                      : 'cursor-not-allowed bg-slate-800 text-slate-500'
                  }`}
                >
                  Unlock {gemBypass} 💎
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* 4. GEM SHOP MODAL (Zero Robux!) */
export const GemShopModal: React.FC<{
  save: PlayerSaveData;
  nowMs: number;
  onBuyGemPass: (passId: string) => void;
}> = ({ save, nowMs, onBuyGemPass }) => {
  const boostActiveMs = Math.max(0, (save.speedBoostEndsAt ?? 0) - nowMs);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-pink-400/50 bg-slate-900/90 px-4 py-3">
        <div>
          <div className="text-xs font-black text-pink-300 uppercase">💎 Gem Passes &amp; Boosts</div>
          <div className="text-[11px] text-slate-300">
            Every pass &amp; boost in the game is 100% unlockable with Gems — zero Robux!
          </div>
        </div>
        {boostActiveMs > 0 && (
          <div className="font-num rounded-xl bg-cyan-400 px-3 py-1 text-xs font-black text-slate-950">
            2x Boost: {formatCountdown(boostActiveMs)}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {GEM_SHOP_PASSES.map((pass) => {
          const owned = pass.category === 'pass' && (save.unlockedGemPasses ?? []).includes(pass.id);
          const canBuy = !owned && save.gems >= pass.gemCost;
          return (
            <div
              key={pass.id}
              className={`flex flex-col justify-between rounded-2xl border p-3.5 ${
                owned ? 'border-emerald-400 bg-emerald-950/25' : 'border-slate-800 bg-slate-900/90'
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xl">{pass.icon}</span>
                  <span className="text-sm font-black text-white">{pass.name}</span>
                </div>
                <p className="mt-1 text-xs text-slate-400">{pass.description}</p>
              </div>
              <button
                type="button"
                disabled={!canBuy}
                onClick={() => onBuyGemPass(pass.id)}
                className={`font-num mt-3 w-full rounded-xl py-2 text-xs font-black ${
                  owned
                    ? 'border border-emerald-500/50 bg-emerald-950 text-emerald-300'
                    : canBuy
                      ? 'cursor-pointer bg-pink-400 text-slate-950 hover:bg-pink-300'
                      : 'cursor-not-allowed bg-slate-800 text-slate-500'
                }`}
              >
                {owned ? 'OWNED & ACTIVE ✓' : `BUY · ${formatNumber(pass.gemCost)} 💎`}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* 5. TRADING MODAL */
export const TradingModal: React.FC<{
  save: PlayerSaveData;
  onTradeComplete: (opts: {
    partner: string;
    giveGems: number;
    givePetUids: string[];
    giveItemUids: string[];
    receiveGems: number;
    receivePetId: string | null;
    receiveItemId: string | null;
  }) => void;
}> = ({ save, onTradeComplete }) => {
  const partners = SERVER_ROSTER_PLAYERS.filter((p) => p !== 'You' && p !== save.playerName);
  const [partner, setPartner] = useState(partners[0] ?? 'QuantumEscaper');
  const [giveGems, setGiveGems] = useState(0);
  const [selectedPetUid, setSelectedPetUid] = useState<string>('');
  const [selectedItemUid, setSelectedItemUid] = useState<string>('');

  const selectedPet = save.ownedPets.find((p) => p.uid === selectedPetUid);
  const selectedItem = (save.ownedItems ?? []).find((i) => i.uid === selectedItemUid);

  const offerScore =
    giveGems +
    (selectedPet ? Math.round((PETS[selectedPet.petId]?.speedMultiplier ?? 1) * 15) : 0) +
    (selectedItem ? 25 * selectedItem.tier : 0);

  const counterPetId =
    offerScore >= 140 ? 'quantum_esc' : offerScore >= 60 ? 'usb_dragon' : offerScore >= 20 ? 'tactile_slime' : null;
  const counterItemId = offerScore >= 40 ? ITEMS_CATALOG[Math.min(ITEMS_CATALOG.length - 1, Math.floor(offerScore / 35))].id : null;
  const counterGems = offerScore > 0 ? Math.max(5, Math.round(offerScore * 1.15)) : 0;

  const canSend =
    offerScore > 0 && giveGems <= save.gems && (!selectedPetUid || Boolean(selectedPet)) && (!selectedItemUid || Boolean(selectedItem));

  return (
    <div className="space-y-3.5">
      <div className="rounded-2xl border border-cyan-400/40 bg-slate-900/90 p-3">
        <div className="text-xs font-black text-cyan-300 uppercase">Select Server Player to Trade With</div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {partners.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPartner(p)}
              className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-black ${
                partner === p ? 'bg-cyan-400 text-slate-950' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-900 p-3">
          <div className="text-xs font-black text-white uppercase">Your Offer</div>
          <div>
            <label className="text-[11px] font-bold text-slate-400">
              Offer Gems (Balance: {formatNumber(save.gems)} 💎)
            </label>
            <input
              type="number"
              min={0}
              max={save.gems}
              value={giveGems}
              onChange={(e) => setGiveGems(Math.max(0, Math.min(save.gems, Number(e.target.value) || 0)))}
              className="font-num mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-black text-white"
            />
          </div>
          <div>
            <label className="text-[11px] font-bold text-slate-400">Offer Pet</label>
            <select
              value={selectedPetUid}
              onChange={(e) => setSelectedPetUid(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-bold text-white"
            >
              <option value="">None</option>
              {save.ownedPets.map((p) => (
                <option key={p.uid} value={p.uid}>
                  {PETS[p.petId]?.name ?? p.petId} ({PETS[p.petId]?.speedMultiplier ?? 1}x)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[11px] font-bold text-slate-400">Offer Item</label>
            <select
              value={selectedItemUid}
              onChange={(e) => setSelectedItemUid(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-bold text-white"
            >
              <option value="">None</option>
              {(save.ownedItems ?? []).map((item) => {
                const def = ITEMS_CATALOG.find((d) => d.id === item.itemId);
                return (
                  <option key={item.uid} value={item.uid}>
                    {def?.name ?? item.itemId} (T{item.tier})
                  </option>
                );
              })}
            </select>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-emerald-400/50 bg-slate-900 p-3">
          <div>
            <div className="text-xs font-black text-emerald-300 uppercase">{partner}&apos;s Counteroffer</div>
            {offerScore === 0 ? (
              <p className="mt-3 text-xs text-slate-400">
                Add Gems, a Pet, or an Item to your offer to see {partner}&apos;s counteroffer!
              </p>
            ) : (
              <div className="mt-2.5 space-y-1.5 text-xs font-bold text-white">
                <div className="rounded-xl bg-slate-950 px-3 py-2 text-pink-300">
                  💎 +{formatNumber(counterGems)} Gems
                </div>
                {counterPetId && PETS[counterPetId] && (
                  <div className="rounded-xl bg-slate-950 px-3 py-2 text-cyan-300">
                    🐾 {PETS[counterPetId].name} ({PETS[counterPetId].speedMultiplier}x)
                  </div>
                )}
                {counterItemId && (
                  <div className="rounded-xl bg-slate-950 px-3 py-2 text-amber-300">
                    🎒 {ITEMS_CATALOG.find((d) => d.id === counterItemId)?.name}
                  </div>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            disabled={!canSend}
            onClick={() => {
              onTradeComplete({
                partner,
                giveGems,
                givePetUids: selectedPetUid ? [selectedPetUid] : [],
                giveItemUids: selectedItemUid ? [selectedItemUid] : [],
                receiveGems: counterGems,
                receivePetId: counterPetId,
                receiveItemId: counterItemId,
              });
              setGiveGems(0);
              setSelectedPetUid('');
              setSelectedItemUid('');
            }}
            className={`mt-3 w-full rounded-xl py-2.5 text-xs font-black ${
              canSend
                ? 'cursor-pointer bg-emerald-400 text-slate-950 hover:bg-emerald-300'
                : 'cursor-not-allowed bg-slate-800 text-slate-500'
            }`}
          >
            ACCEPT TRADE 🤝
          </button>
        </div>
      </div>
    </div>
  );
};

/* 6. VERSUS 1v1 MODAL */
const VERSUS_RIVALS = [
  { name: 'Bronze Runner', speed: 18, winPrize: 5, gemPrize: 12, badge: 'Easy', color: 'border-emerald-400/60' },
  { name: 'Candy Dasher', speed: 26, winPrize: 18, gemPrize: 35, badge: 'Medium', color: 'border-cyan-400/70' },
  { name: 'Quantum Pro', speed: 36, winPrize: 60, gemPrize: 90, badge: 'Hard', color: 'border-purple-400/80' },
  { name: 'Omega Boss', speed: 48, winPrize: 200, gemPrize: 250, badge: 'Extreme', color: 'border-rose-400' },
] as const;

export const VersusModal: React.FC<{
  onStartVersus: (opponentName: string, opponentSpeed: number, winPrize: number, gemPrize: number) => void;
}> = ({ onStartVersus }) => (
  <div className="space-y-3">
    <div className="rounded-2xl border border-amber-400/50 bg-slate-900/90 px-4 py-3 text-xs text-slate-200">
      ⚔️ Challenge a 3D rival on the Stage 1 keycap track! Beat them to the finish banner for huge bonus Wins &amp; Gems.
    </div>
    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
      {VERSUS_RIVALS.map((r) => (
        <div key={r.name} className={`flex flex-col justify-between rounded-2xl border-2 bg-slate-900 p-3.5 ${r.color}`}>
          <div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-black text-white">{r.name}</span>
              <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-black text-amber-300">
                {r.badge}
              </span>
            </div>
            <div className="font-num mt-1 text-xs font-bold text-slate-400">
              Rival Pace: {r.speed} u/s
            </div>
            <div className="font-num mt-1.5 text-xs font-black text-emerald-300">
              Prize: +{r.winPrize} 🏆 &amp; +{r.gemPrize} 💎
            </div>
          </div>
          <button
            type="button"
            onClick={() => onStartVersus(r.name, r.speed, r.winPrize, r.gemPrize)}
            className="mt-3 w-full cursor-pointer rounded-xl bg-amber-400 py-2 text-xs font-black text-slate-950 hover:bg-amber-300"
          >
            ⚔️ START 1V1 RACE
          </button>
        </div>
      ))}
    </div>
  </div>
);

/* 7. TIKFINITY CHAOS EFFECTS MODAL */
export const TikfinityModal: React.FC<{
  save: PlayerSaveData;
  onToggleEffect: (effectId: TikfinityEffectId) => void;
  onClearAll: () => void;
}> = ({ save, onToggleEffect, onClearAll }) => {
  const active = save.activeTikfinityEffects ?? [];
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between rounded-2xl border border-fuchsia-400/50 bg-slate-900/90 px-4 py-2.5">
        <div className="text-xs text-slate-200">
          Toggle stream-style chaos effects on your runner &amp; camera live!
        </div>
        {active.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="cursor-pointer rounded-xl bg-rose-500 px-3 py-1.5 text-xs font-black text-white hover:bg-rose-400"
          >
            Clear All ({active.length})
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {TIKFINITY_EFFECTS.map((eff) => {
          const isOn = active.includes(eff.id);
          return (
            <button
              key={eff.id}
              type="button"
              onClick={() => onToggleEffect(eff.id)}
              className={`flex cursor-pointer flex-col justify-between rounded-2xl border-2 p-3 text-left transition-transform active:scale-95 ${
                isOn ? 'border-fuchsia-400 bg-fuchsia-950/45' : 'border-slate-800 bg-slate-900/90 hover:border-slate-600'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xl">{eff.icon}</span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[9px] font-black uppercase ${
                      isOn ? 'bg-emerald-400 text-slate-950' : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {isOn ? 'ON' : 'OFF'}
                  </span>
                </div>
                <div className="mt-1.5 text-xs font-black text-white">{eff.name}</div>
                <div className="mt-0.5 text-[10px] text-slate-400">{eff.description}</div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

/* 8. AVATAR CUSTOMIZATION MODAL */
export const AvatarModal: React.FC<{
  save: PlayerSaveData;
  onSelectAvatar: (avatarId: AvatarSkinId) => void;
  onToggleToyHammer: () => void;
}> = ({ save, onSelectAvatar, onToggleToyHammer }) => (
  <div className="space-y-4">
    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
      {AVATAR_SKINS.map((skin) => {
        const unlocked = (save.unlockedAvatars ?? ['streetwear']).includes(skin.id);
        const equipped = (save.equippedAvatarId ?? 'streetwear') === skin.id;
        return (
          <div
            key={skin.id}
            className={`flex flex-col justify-between rounded-2xl border p-3 ${
              equipped ? 'border-cyan-400 bg-cyan-950/30' : 'border-slate-800 bg-slate-900/90'
            }`}
          >
            <div>
              <div className="flex items-center gap-2">
                <span
                  className="h-4 w-4 rounded-md border border-white/60"
                  style={{ backgroundColor: skin.torsoColor }}
                />
                <span className="text-sm font-black text-white">{skin.name}</span>
              </div>
              <p className="mt-1 text-xs text-slate-400">{skin.subtitle}</p>
            </div>
            <button
              type="button"
              disabled={!unlocked && save.gems < skin.gemCost}
              onClick={() => onSelectAvatar(skin.id)}
              className={`font-num mt-3 w-full rounded-xl py-2 text-xs font-black ${
                equipped
                  ? 'bg-cyan-400 text-slate-950'
                  : unlocked
                    ? 'cursor-pointer bg-slate-800 text-white hover:bg-slate-700'
                    : save.gems >= skin.gemCost
                      ? 'cursor-pointer bg-pink-400 text-slate-950 hover:bg-pink-300'
                      : 'cursor-not-allowed bg-slate-800 text-slate-500'
              }`}
            >
              {equipped ? 'EQUIPPED ✓' : unlocked ? 'EQUIP OUTFIT' : `UNLOCK · ${skin.gemCost} 💎`}
            </button>
          </div>
        );
      })}
    </div>

    {/* Giant Toy Hammer Back Accessory */}
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-amber-400/70 bg-slate-900 p-3.5">
      <div>
        <div className="text-sm font-black text-amber-300">🔨 Giant Toy Hammer (Back Gear)</div>
        <div className="text-xs text-slate-300">
          Mounts an oversized colorful squeaky hammer onto your character&apos;s back!
        </div>
      </div>
      <button
        type="button"
        disabled={!save.hasToyHammer && save.gems < TOY_HAMMER_GEM_COST}
        onClick={onToggleToyHammer}
        className={`font-num rounded-xl px-4 py-2 text-xs font-black ${
          save.hasToyHammer
            ? save.equipToyHammer
              ? 'cursor-pointer bg-amber-400 text-slate-950'
              : 'cursor-pointer bg-slate-800 text-white hover:bg-slate-700'
            : save.gems >= TOY_HAMMER_GEM_COST
              ? 'cursor-pointer bg-pink-400 text-slate-950 hover:bg-pink-300'
              : 'cursor-not-allowed bg-slate-800 text-slate-500'
        }`}
      >
        {save.hasToyHammer
          ? save.equipToyHammer
            ? 'EQUIPPED (HIDE)'
            : 'EQUIP HAMMER'
          : `BUY · ${TOY_HAMMER_GEM_COST} 💎`}
      </button>
    </div>
  </div>
);
