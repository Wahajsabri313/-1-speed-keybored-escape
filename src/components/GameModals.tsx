import React, { useEffect, useState } from 'react';
import {
  DAILY_STREAK_REWARDS,
  formatCountdown,
  formatNumber,
  GAMEPLAY_QUEST_DEFINITIONS,
  getDailyStreakRewardPayout,
  getEffectiveDailyStreak,
  getGameplayQuestPayout,
  getGameplayQuestProgress,
  getHourlyFreeWinPayout,
  getItemCost,
  getQuestProgress,
  getRebirthRequirement,
  getStageKey,
  HOURLY_WIN_COOLDOWN_MS,
  QUEST_DEFINITIONS,
  RIVAL_LEADERBOARD,
  SPEED_SHOP_ITEMS,
  STAGES_PER_WORLD,
  TREADMILL_TIERS,
  WINS_SHOP_ITEMS,
  WORLD_LIST,
  WORLDS,
} from '../game/catalog';
import type {
  AvatarSkinId,
  EggDefinition,
  LeaderboardEntry,
  ModalTab,
  PetDefinition,
  PlayerSaveData,
  SoundPackId,
  TikfinityEffectId,
  TreadmillSkinId,
  WorldId,
} from '../game/types';
import {
  AvatarModal,
  GemShopModal,
  ItemsShopModal,
  SoundsModal,
  TeleportModal,
  TikfinityModal,
  TradingModal,
  VersusModal,
} from './FeatureModals';
import { InventoryModal } from './InventoryModal';
import { PetShopModal } from './PetShopModal';

interface GameModalsProps {
  activeModal: ModalTab;
  save: PlayerSaveData;
  isOwnerAdmin: boolean;
  authEmail: string | null;
  luckMult?: number;
  nowMs: number;
  hourlyRemainingMs: number;
  onClose: () => void;
  onBuySpeedItem: (itemId: string) => void;
  onBuyWinsItem: (itemId: string) => void;
  onEquipTrail: (trailId: string | null) => void;
  onEquipEffect: (effectId: string | null) => void;
  onHatchEgg: (egg: EggDefinition, currency?: 'wins' | 'gems') => PetDefinition | null;
  onToggleEquipPet: (uid: string) => void;
  onEquipBestPets: () => void;
  onSellPet: (uid: string) => void;
  onRebirth: () => void;
  onClaimDailyStreak: () => void;
  onClaimHourlyWins: () => void;
  onClaimGameplayQuest: (questId: string) => void;
  onClaimQuest: (questId: string) => void;
  onUnlockTreadmill: (treadmillId: string) => void;
  onSelectWorldStage: (worldId: WorldId, stageNumber: number) => void;
  onUpdateName: (name: string) => void;
  onToggleMute: () => void;
  onSetTouchMode: (mode: 'auto' | 'on' | 'off') => void;
  onSelectDeviceMode: (mode: 'laptop' | 'mobile') => void;
  onRespawnCheckpoint: () => void;
  onRestartStage: () => void;
  onGoogleSignIn: () => void;
  onGoogleSignOut: () => void;
  onOpenAdmin: () => void;
  onResetFullGame: () => void;
  onReturnTitle: () => void;
  onBuyTrailCatalog: (trailId: string, currency: 'wins' | 'gems') => void;
  onBuyAura: (auraId: string, currency: 'wins' | 'gems') => void;
  onEquipAura: (auraId: string | null) => void;
  onBuyItem: (itemId: string, currency: 'wins' | 'gems') => void;
  onToggleEquipItem: (uid: string) => void;
  onEquipBestItems: () => void;
  onUnequipAllItems: () => void;
  onMergeItems: (uids: string[]) => void;
  onBuyTreadmillSkin: (skinId: TreadmillSkinId) => void;
  onEquipTreadmillSkin: (skinId: TreadmillSkinId) => void;
  onBuySoundPack: (packId: SoundPackId) => void;
  onEquipSoundPack: (packId: SoundPackId) => void;
  onTeleportStage: (worldId: WorldId, stageNumber: number, gemUnlockCost?: number) => void;
  onBuyGemPass: (passId: string) => void;
  onTradeComplete: (opts: {
    partner: string;
    giveGems: number;
    givePetUids: string[];
    giveItemUids: string[];
    receiveGems: number;
    receivePetId: string | null;
    receiveItemId: string | null;
  }) => void;
  onStartVersus: (opponentName: string, opponentSpeed: number, winPrize: number, gemPrize: number) => void;
  onToggleTikfinity: (effectId: TikfinityEffectId) => void;
  onClearTikfinity: () => void;
  onSelectAvatar: (avatarId: AvatarSkinId) => void;
  onToggleToyHammer: () => void;
}

export const GameModals: React.FC<GameModalsProps> = ({
  activeModal,
  save,
  isOwnerAdmin,
  authEmail,
  luckMult = 1,
  nowMs,
  hourlyRemainingMs,
  onClose,
  onBuySpeedItem,
  onBuyWinsItem,
  onEquipTrail,
  onEquipEffect,
  onHatchEgg,
  onToggleEquipPet,
  onEquipBestPets,
  onSellPet,
  onRebirth,
  onClaimDailyStreak,
  onClaimHourlyWins,
  onClaimGameplayQuest,
  onClaimQuest,
  onUnlockTreadmill,
  onSelectWorldStage,
  onUpdateName,
  onToggleMute,
  onSetTouchMode,
  onSelectDeviceMode,
  onRespawnCheckpoint,
  onRestartStage,
  onGoogleSignIn,
  onGoogleSignOut,
  onOpenAdmin,
  onResetFullGame,
  onReturnTitle,
  onBuyTrailCatalog,
  onBuyAura,
  onEquipAura,
  onBuyItem,
  onToggleEquipItem,
  onEquipBestItems,
  onUnequipAllItems,
  onMergeItems,
  onBuyTreadmillSkin,
  onEquipTreadmillSkin,
  onBuySoundPack,
  onEquipSoundPack,
  onTeleportStage,
  onBuyGemPass,
  onTradeComplete,
  onStartVersus,
  onToggleTikfinity,
  onClearTikfinity,
  onSelectAvatar,
  onToggleToyHammer,
}) => {
  const [winsFilter, setWinsFilter] = useState<'all' | 'boosts' | 'abilities' | 'cosmetics'>('all');
  const [rewardsHubTab, setRewardsHubTab] = useState<'daily' | 'quests' | 'gems'>('daily');
  const [nameDraft, setNameDraft] = useState(save.playerName);

  useEffect(() => {
    if (activeModal === 'rewards') {
      setRewardsHubTab('daily');
    } else if (activeModal === 'quests') {
      setRewardsHubTab('quests');
    }
  }, [activeModal]);

  if (!activeModal || activeModal === 'admin') return null;

  const rebirthReq = getRebirthRequirement(save.rebirths);
  const canRebirth = save.speed >= rebirthReq.speed && save.wins >= rebirthReq.wins;

  const mergedLeaderboard: LeaderboardEntry[] = [
    ...RIVAL_LEADERBOARD,
    {
      id: 'player',
      name: save.playerName || 'You',
      isPlayer: true,
      topSpeed: save.topSpeed,
      wins: save.totalWinsEarned,
      rebirths: save.rebirths,
      bestTimeWorld1: save.bestTimes[getStageKey('world1', 1)] ?? null,
      bestTimeWorld2: save.bestTimes[getStageKey('world2', 1)] ?? null,
      bestTimeWorld3: save.bestTimes[getStageKey('world3', 1)] ?? null,
    },
  ].sort((a, b) => b.topSpeed - a.topSpeed);

  const modalTitle: Record<Exclude<ModalTab, null>, string> = {
    speedShop: 'SPEED SHOP',
    winsShop: 'WINS SHOP',
    trails: 'TRAILS & CHARACTER EFFECTS',
    pets: 'PET SHOP & EGG HATCHERY',
    rebirth: 'REBIRTH CORE',
    quests: 'DAILY REWARDS & QUESTS',
    worlds: 'WORLDS & STAGES',
    leaderboard: 'FASTEST ESCAPERS',
    people: 'SERVER PLAYERS & LEADERBOARD',
    rewards: 'DAILY REWARDS & QUESTS',
    inventory: 'INVENTORY · ITEMS · MERGE · SKINS',
    itemsShop: 'ITEMS SHOP & 12M EGG',
    sounds: 'KEYBOARD SOUND PACKS',
    teleport: 'STAGE TELEPORT (1–16)',
    gemShop: 'GEM PASSES & BOOSTS SHOP',
    trading: 'PLAYER TRADING HUB',
    versus: '1V1 VERSUS TRACK CHALLENGE',
    tikfinity: 'TIKFINITY CHAOS EFFECTS',
    avatar: 'AVATAR & TOY HAMMER',
    admin: 'ADMIN PANEL',
    pause: 'SETTINGS & STAGE',
  };

  const filteredWinsItems = WINS_SHOP_ITEMS.filter((item) => {
    if (activeModal === 'trails') {
      return item.category === 'trail' || item.category === 'effect';
    }
    if (winsFilter === 'all') return true;
    if (winsFilter === 'boosts') return item.category === 'speedMult' || item.category === 'winMult';
    if (winsFilter === 'abilities') return item.category === 'ability' || item.category === 'autoStep';
    return item.category === 'trail' || item.category === 'effect';
  });

  const streakInfo = getEffectiveDailyStreak(save);
  const nextDailyPayout = getDailyStreakRewardPayout(streakInfo.activeCycleDay, save);
  const hourlyPayout = getHourlyFreeWinPayout(save);
  const hourlyReady = hourlyRemainingMs <= 0;
  const hourlyProgressPct = Math.min(
    100,
    Math.max(0, Math.round(((HOURLY_WIN_COOLDOWN_MS - hourlyRemainingMs) / HOURLY_WIN_COOLDOWN_MS) * 100)),
  );
  const dailyOrHourlyReadyCount = (streakInfo.claimedToday ? 0 : 1) + (hourlyReady ? 1 : 0);
  const claimableGameplayCount = GAMEPLAY_QUEST_DEFINITIONS.filter(
    (q) => !save.claimedDailyQuests.includes(q.id) && getGameplayQuestProgress(q, save) >= q.target,
  ).length;
  const claimableGemCount = QUEST_DEFINITIONS.filter(
    (q) => !save.claimedQuests.includes(q.id) && getQuestProgress(q, save) >= q.target,
  ).length;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/70 p-2 backdrop-blur-sm sm:p-3"
      onClick={onClose}
    >
      <div
        className="flex max-h-[84vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border-2 border-cyan-400/50 bg-slate-950/95 shadow-2xl backdrop-blur-md sm:max-w-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/90 px-3.5 py-2.5 sm:px-5 sm:py-3">
          <div>
            <h2 className="text-base font-black tracking-wide text-white sm:text-lg">
              {modalTitle[activeModal]}
            </h2>
            <p className="font-num text-[10px] font-semibold text-slate-400 sm:text-[11px]">
              Speed: <span className="text-cyan-300">{formatNumber(save.speed)}</span> · Wins:{' '}
              <span className="text-amber-300">{formatNumber(save.wins)}</span> · Gems:{' '}
              <span className="text-pink-300">{formatNumber(save.gems)} 💎</span> · Rebirths:{' '}
              <span className="text-fuchsia-300">{save.rebirths}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-sm font-black text-slate-200 hover:bg-slate-700"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="game-scroll flex-1 overflow-y-auto p-3.5 sm:p-4">
          {/* SPEED SHOP */}
          {activeModal === 'speedShop' && (
            <div className="space-y-3">
              {SPEED_SHOP_ITEMS.map((item) => {
                const lvl = save.speedShopLevels[item.id] ?? 0;
                const maxed = lvl >= item.maxLevel;
                const cost = getItemCost(item.baseCost, item.costMultiplier, lvl);
                const canBuy = !maxed && save.speed >= cost;
                return (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5 sm:flex-row sm:items-center"
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-black text-white sm:text-base">{item.name}</span>
                        <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-extrabold text-cyan-300 tabular-nums">
                          Lv {lvl}/{item.maxLevel}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">{item.description}</p>
                    </div>
                    <button
                      type="button"
                      disabled={!canBuy}
                      onClick={() => onBuySpeedItem(item.id)}
                      className={`shrink-0 rounded-xl px-4 py-2 text-xs font-black tabular-nums transition-transform active:scale-95 ${
                        maxed
                          ? 'bg-emerald-950 text-emerald-400 border border-emerald-700/50'
                          : canBuy
                            ? 'cursor-pointer bg-cyan-400 text-slate-950 hover:bg-cyan-300'
                            : 'cursor-not-allowed bg-slate-800 text-slate-500'
                      }`}
                    >
                      {maxed ? 'MAXED' : `BUY · ${formatNumber(cost)} SPD`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* WINS SHOP & TRAILS/EFFECTS */}
          {(activeModal === 'winsShop' || activeModal === 'trails') && (
            <div className="space-y-3">
              {activeModal === 'winsShop' && (
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['all', 'All'],
                      ['boosts', 'Multipliers'],
                      ['abilities', 'Abilities'],
                      ['cosmetics', 'Trails & Effects'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setWinsFilter(id)}
                      className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-black ${
                        winsFilter === id
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}

              {filteredWinsItems.map((item) => {
                const lvl = save.winsShopLevels[item.id] ?? 0;
                const maxed = lvl >= item.maxLevel;
                const cost = getItemCost(item.baseCost, item.costMultiplier, lvl);
                const canBuy = !maxed && save.wins >= cost;
                const isTrail = item.category === 'trail';
                const isEffect = item.category === 'effect';
                const isEquipped =
                  (isTrail && save.equippedTrailId === item.id) ||
                  (isEffect && save.equippedEffectId === item.id);

                return (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5 sm:flex-row sm:items-center"
                  >
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {item.trailColor && (
                          <span
                            className="inline-block h-3.5 w-3.5 rounded-full border border-white/50"
                            style={{ backgroundColor: item.trailColor }}
                          />
                        )}
                        <span className="text-sm font-black text-white sm:text-base">{item.name}</span>
                        <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-extrabold text-amber-300 tabular-nums">
                          {item.maxLevel > 1 ? `Lv ${lvl}/${item.maxLevel}` : lvl > 0 ? 'OWNED' : 'LOCKED'}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">{item.description}</p>
                    </div>

                    {(isTrail || isEffect) && maxed ? (
                      <button
                        type="button"
                        onClick={() =>
                          isTrail
                            ? onEquipTrail(isEquipped ? null : item.id)
                            : onEquipEffect(isEquipped ? null : item.id)
                        }
                        className={`shrink-0 cursor-pointer rounded-xl px-4 py-2 text-xs font-black transition-transform active:scale-95 ${
                          isEquipped
                            ? 'bg-emerald-400 text-slate-950'
                            : 'bg-slate-700 text-white hover:bg-slate-600'
                        }`}
                      >
                        {isEquipped ? 'EQUIPPED' : 'EQUIP'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canBuy}
                        onClick={() => onBuyWinsItem(item.id)}
                        className={`shrink-0 rounded-xl px-4 py-2 text-xs font-black tabular-nums transition-transform active:scale-95 ${
                          maxed
                            ? 'border border-emerald-700/50 bg-emerald-950 text-emerald-400'
                            : canBuy
                              ? 'cursor-pointer bg-amber-400 text-slate-950 hover:bg-amber-300'
                              : 'cursor-not-allowed bg-slate-800 text-slate-500'
                        }`}
                      >
                        {maxed ? 'UNLOCKED' : `BUY · ${formatNumber(cost)} WINS`}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* PET SHOP & EGG HATCHERY */}
          {activeModal === 'pets' && (
            <PetShopModal
              save={save}
              luckMult={luckMult}
              onHatchEgg={onHatchEgg}
              onToggleEquipPet={onToggleEquipPet}
              onEquipBestPets={onEquipBestPets}
              onSellPet={onSellPet}
            />
          )}

          {/* REBIRTH */}
          {activeModal === 'rebirth' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-fuchsia-500/40 bg-fuchsia-950/30 p-4 text-center">
                <div className="text-xs font-black tracking-widest text-fuchsia-300 uppercase">
                  CURRENT REBIRTH TIER
                </div>
                <div className="font-num mt-1 text-3xl font-black text-white">
                  {save.rebirths} REBIRTHS
                </div>
                <p className="mt-2 text-xs text-slate-300">
                  Rebirthing resets your current Speed & Speed Shop upgrades, while permanently keeping
                  Wins, Pets, Trails, Effects, and granting:
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs font-black">
                  <div className="rounded-xl bg-slate-900/90 p-2 text-cyan-300">+1.5x Speed Multiplier</div>
                  <div className="rounded-xl bg-slate-900/90 p-2 text-amber-300">+1.0x Win Multiplier</div>
                </div>
              </div>

              <div className="space-y-2 rounded-2xl border border-slate-800 bg-slate-900 p-4 text-xs">
                <div className="flex justify-between font-bold">
                  <span className="text-slate-400">Required Speed</span>
                  <span className={save.speed >= rebirthReq.speed ? 'text-emerald-400' : 'text-rose-300'}>
                    {formatNumber(save.speed)} / {formatNumber(rebirthReq.speed)}
                  </span>
                </div>
                <div className="flex justify-between font-bold">
                  <span className="text-slate-400">Required Wins</span>
                  <span className={save.wins >= rebirthReq.wins ? 'text-emerald-400' : 'text-rose-300'}>
                    {formatNumber(save.wins)} / {formatNumber(rebirthReq.wins)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={!canRebirth}
                onClick={onRebirth}
                className={`w-full rounded-2xl py-3 text-sm font-black tracking-wider transition-transform active:scale-95 ${
                  canRebirth
                    ? 'cursor-pointer bg-gradient-to-r from-fuchsia-500 to-purple-500 text-white shadow-lg'
                    : 'cursor-not-allowed bg-slate-800 text-slate-500'
                }`}
              >
                {canRebirth ? 'REBIRTH NOW!' : 'REQUIREMENTS NOT MET'}
              </button>
            </div>
          )}

          {/* DAILY REWARDS, HOURLY WINS & QUESTS HUB */}
          {(activeModal === 'rewards' || activeModal === 'quests') && (
            <div className="space-y-4">
              {/* Segmented Section Tabs */}
              <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-slate-800 bg-slate-900 p-1">
                {(
                  [
                    ['daily', 'Daily & Hourly', dailyOrHourlyReadyCount],
                    ['quests', 'Bonus Quests', claimableGameplayCount],
                    ['gems', 'Gem Quests', claimableGemCount],
                  ] as const
                ).map(([tabId, label, badgeCount]) => {
                  const isActive = rewardsHubTab === tabId;
                  return (
                    <button
                      key={tabId}
                      type="button"
                      onClick={() => setRewardsHubTab(tabId)}
                      className={`flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-xs font-black whitespace-nowrap transition-colors ${
                        isActive
                          ? 'bg-cyan-400 text-slate-950 shadow'
                          : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      <span>{label}</span>
                      {badgeCount > 0 && (
                        <span
                          className={`inline-flex h-4 min-w-4 items-center justify-center rounded-md px-1 text-[10px] font-black tabular-nums ${
                            isActive
                              ? 'bg-slate-950 text-cyan-300'
                              : 'bg-emerald-400 text-slate-950'
                          }`}
                        >
                          {badgeCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* TAB 1: DAILY LOGIN STREAK + HOURLY FREE WIN CLAIM */}
              {rewardsHubTab === 'daily' && (
                <div className="space-y-4">
                  {/* Hourly Free Win Claim */}
                  <div className="rounded-2xl border border-amber-400/50 bg-slate-900 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-black text-white sm:text-base">
                          Hourly Free Win Claim
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-400 tabular-nums">
                          {hourlyReady
                            ? 'Ready to collect · Resets every 60 minutes'
                            : `Next free claim in ${formatCountdown(hourlyRemainingMs)}`}
                          {save.hourlyClaimsCount > 0 ? ` · ${save.hourlyClaimsCount} claimed` : ''}
                        </p>
                      </div>
                      <div className="font-num text-right">
                        <div className="text-xs font-black text-amber-300">
                          +{formatNumber(hourlyPayout.wins)} Free Wins
                        </div>
                        <div className="text-[11px] font-bold text-cyan-300">
                          +{formatNumber(hourlyPayout.speed)} Speed
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          hourlyReady ? 'bg-emerald-400' : 'bg-amber-400'
                        }`}
                        style={{ width: `${hourlyProgressPct}%` }}
                      />
                    </div>

                    <button
                      type="button"
                      disabled={!hourlyReady}
                      onClick={onClaimHourlyWins}
                      className={`mt-3 min-h-[42px] w-full rounded-xl px-4 py-2 text-xs font-black tracking-wide whitespace-nowrap tabular-nums transition-transform active:scale-95 sm:text-sm ${
                        hourlyReady
                          ? 'cursor-pointer bg-amber-400 text-slate-950 hover:bg-amber-300'
                          : 'cursor-not-allowed bg-slate-800 text-slate-400'
                      }`}
                    >
                      {hourlyReady
                        ? `Claim +${formatNumber(hourlyPayout.wins)} Wins & +${formatNumber(hourlyPayout.speed)} Speed`
                        : `Wait ${formatCountdown(hourlyRemainingMs)}`}
                    </button>
                  </div>

                  {/* 7-Day Daily Gifts + Day 8 Mystery Surprise */}
                  <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-black text-white sm:text-base">
                          Daily Gifts &amp; Day 8 Surprise
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-400 tabular-nums">
                          {streakInfo.effectiveStreak > 0
                            ? `${streakInfo.effectiveStreak}-day streak active`
                            : 'Collect 7 daily gifts in a row to unlock Day 8’s Mystery Surprise!'}
                          {' · '}
                          {streakInfo.claimedToday ? 'Claimed today' : `Day ${streakInfo.activeCycleDay} ready`}
                        </p>
                      </div>
                      <div className="text-xs font-black text-cyan-300 tabular-nums">
                        Day {streakInfo.activeCycleDay} / 8
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {DAILY_STREAK_REWARDS.map((tier) => {
                        const payout = getDailyStreakRewardPayout(tier.day, save);
                        const isClaimedInCycle = streakInfo.claimedToday
                          ? tier.day <= streakInfo.activeCycleDay
                          : tier.day < streakInfo.activeCycleDay;
                        const isToday = tier.day === streakInfo.activeCycleDay;
                        const canClaimThis = isToday && !streakInfo.claimedToday;
                        const hideSurpriseDetails = Boolean(tier.isSurprise) && !isClaimedInCycle;

                        return (
                          <div
                            key={tier.day}
                            className={`flex flex-col justify-between rounded-xl border p-2.5 tabular-nums ${
                              tier.isSurprise
                                ? canClaimThis
                                  ? 'border-pink-400 bg-gradient-to-br from-pink-950/75 via-fuchsia-950/60 to-amber-950/50'
                                  : isClaimedInCycle
                                    ? 'border-pink-400/50 bg-pink-950/35'
                                    : 'border-pink-500/40 bg-slate-950/80'
                                : canClaimThis
                                  ? 'border-emerald-400 bg-emerald-950/45'
                                  : isClaimedInCycle
                                    ? 'border-cyan-500/40 bg-slate-950/80'
                                    : 'border-slate-800 bg-slate-950/60 opacity-85'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1 text-[11px] font-black">
                              <span
                                className={
                                  tier.isSurprise
                                    ? 'text-pink-300'
                                    : canClaimThis
                                      ? 'text-emerald-300'
                                      : 'text-white'
                                }
                              >
                                {tier.isSurprise ? '🎁 Day 8' : tier.label}
                              </span>
                              <span
                                className={
                                  isClaimedInCycle
                                    ? 'text-cyan-300'
                                    : canClaimThis
                                      ? 'text-emerald-300'
                                      : 'text-slate-500'
                                }
                              >
                                {isClaimedInCycle ? 'Claimed' : canClaimThis ? 'Ready' : 'Locked'}
                              </span>
                            </div>

                            {hideSurpriseDetails ? (
                              <div className="mt-1.5 space-y-0.5 text-[11px] font-bold">
                                <div className="text-pink-300">Mystery Surprise!</div>
                                <div className="text-amber-300">Jackpot + Free Pet</div>
                                <div className="text-cyan-300">??? 💎 + Speed</div>
                              </div>
                            ) : (
                              <div className="mt-1.5 space-y-0.5 text-[11px] font-bold">
                                <div className="text-cyan-300">+{formatNumber(payout.speed)} Speed</div>
                                <div className="text-amber-300">+{formatNumber(payout.wins)} Wins</div>
                                <div className="text-pink-300">
                                  +{formatNumber(payout.gems)} 💎{tier.isSurprise ? ' + Pet' : ''}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      disabled={streakInfo.claimedToday}
                      onClick={onClaimDailyStreak}
                      className={`mt-3 min-h-[42px] w-full rounded-xl px-4 py-2 text-xs font-black tracking-wide whitespace-nowrap tabular-nums transition-transform active:scale-95 sm:text-sm ${
                        !streakInfo.claimedToday
                          ? streakInfo.activeCycleDay === 8
                            ? 'cursor-pointer bg-gradient-to-r from-pink-400 to-amber-300 text-slate-950 hover:opacity-95'
                            : 'cursor-pointer bg-emerald-400 text-slate-950 hover:bg-emerald-300'
                          : 'cursor-not-allowed bg-slate-800 text-slate-400'
                      }`}
                    >
                      {!streakInfo.claimedToday
                        ? streakInfo.activeCycleDay === 8
                          ? '🎁 Open Day 8 Mystery Surprise Gift!'
                          : `Claim Day ${streakInfo.activeCycleDay} (+${formatNumber(nextDailyPayout.speed)} Speed · +${formatNumber(nextDailyPayout.wins)} Wins)`
                        : 'Today’s Gift Claimed · Return Tomorrow'}
                    </button>
                  </div>
                </div>
              )}

              {/* TAB 2: SIMPLE GAMEPLAY QUESTS (SPEED & WINS REWARDS) */}
              {rewardsHubTab === 'quests' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                    <span>Complete simple daily objectives for Bonus Speed &amp; Wins</span>
                    <span className="font-bold text-cyan-300 tabular-nums">
                      {save.claimedDailyQuests.length} / {GAMEPLAY_QUEST_DEFINITIONS.length} Completed
                    </span>
                  </div>

                  {GAMEPLAY_QUEST_DEFINITIONS.map((q) => {
                    const claimed = save.claimedDailyQuests.includes(q.id);
                    const prog = Math.min(q.target, getGameplayQuestProgress(q, save));
                    const done = prog >= q.target;
                    const pct = Math.min(100, Math.round((prog / q.target) * 100));
                    const payout = getGameplayQuestPayout(q, save);

                    return (
                      <div
                        key={q.id}
                        className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5 sm:flex-row sm:items-center"
                      >
                        <div className="flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-black text-white">{q.title}</span>
                            <span className="text-xs font-black text-cyan-300 tabular-nums">
                              {formatNumber(prog)} / {formatNumber(q.target)}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-slate-400">{q.description}</p>
                          <div className="mt-1.5 text-[11px] font-bold text-slate-300 tabular-nums">
                            Reward: <span className="text-cyan-300">+{formatNumber(payout.speed)} Speed</span>
                            {' · '}
                            <span className="text-amber-300">+{formatNumber(payout.wins)} Wins</span>
                          </div>
                          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                            <div
                              className={`h-full rounded-full ${done ? 'bg-emerald-400' : 'bg-cyan-400'}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={claimed || !done}
                          onClick={() => onClaimGameplayQuest(q.id)}
                          className={`min-h-[40px] shrink-0 rounded-xl px-4 py-2 text-xs font-black whitespace-nowrap tabular-nums transition-transform active:scale-95 ${
                            claimed
                              ? 'border border-emerald-700/50 bg-emerald-950 text-emerald-400'
                              : done
                                ? 'cursor-pointer bg-emerald-400 text-slate-950 hover:bg-emerald-300'
                                : 'cursor-not-allowed bg-slate-800 text-slate-500'
                          }`}
                        >
                          {claimed ? 'Claimed' : done ? 'Claim Rewards' : 'In Progress'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* TAB 3: GEM QUESTS & SPECIAL GEM TREADMILLS */}
              {rewardsHubTab === 'gems' && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-pink-400/50 bg-slate-900 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-black tracking-wider text-pink-300 uppercase">
                          Special Gem Treadmills
                        </div>
                        <p className="text-[11px] text-slate-400">
                          Earn Gems from quests below to unlock Gold (25), Candy (600) &amp; Admin (1M).
                        </p>
                      </div>
                      <div className="rounded-xl border border-pink-400/60 bg-pink-950/60 px-3 py-1.5 text-sm font-black text-pink-200 whitespace-nowrap tabular-nums">
                        💎 {formatNumber(save.gems)}
                      </div>
                    </div>

                    <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {TREADMILL_TIERS.filter((t) => t.gemCost > 0).map((t) => {
                        const unlocked = save.unlockedTreadmills.includes(t.id);
                        const canBuy = !unlocked && save.gems >= t.gemCost;
                        return (
                          <div
                            key={t.id}
                            className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-950/90 p-2.5"
                          >
                            <div>
                              <div className="text-xs font-black" style={{ color: t.color }}>
                                {t.name}
                              </div>
                              <div className="text-[11px] font-extrabold text-white">{t.multiplierLabel}</div>
                            </div>
                            <button
                              type="button"
                              disabled={unlocked || !canBuy}
                              onClick={() => onUnlockTreadmill(t.id)}
                              className={`mt-2 w-full rounded-lg py-1.5 text-[11px] font-black whitespace-nowrap tabular-nums transition-transform active:scale-95 ${
                                unlocked
                                  ? 'border border-emerald-500/50 bg-emerald-950 text-emerald-300'
                                  : canBuy
                                    ? 'cursor-pointer bg-pink-400 text-slate-950 hover:bg-pink-300'
                                    : 'cursor-not-allowed bg-slate-800 text-slate-500'
                              }`}
                            >
                              {unlocked ? 'Unlocked' : `Unlock · ${formatNumber(t.gemCost)} 💎`}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-xs font-black tracking-wider text-slate-400 uppercase">
                      Milestone Gem Quests
                    </h3>
                    {QUEST_DEFINITIONS.map((q) => {
                      const claimed = save.claimedQuests.includes(q.id);
                      const prog = Math.min(q.target, getQuestProgress(q, save));
                      const done = prog >= q.target;
                      const pct = Math.min(100, Math.round((prog / q.target) * 100));
                      return (
                        <div
                          key={q.id}
                          className="flex flex-col justify-between gap-2.5 rounded-2xl border border-slate-800 bg-slate-900/90 p-3 sm:flex-row sm:items-center"
                        >
                          <div className="flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-black text-white sm:text-sm">{q.title}</span>
                              <span className="text-[11px] font-black text-cyan-300 tabular-nums">
                                {formatNumber(prog)} / {formatNumber(q.target)}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-slate-400">{q.description}</p>
                            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                              <div
                                className={`h-full rounded-full ${done ? 'bg-emerald-400' : 'bg-cyan-400'}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={claimed || !done}
                            onClick={() => onClaimQuest(q.id)}
                            className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-black whitespace-nowrap tabular-nums transition-transform active:scale-95 ${
                              claimed
                                ? 'border border-emerald-700/50 bg-emerald-950 text-emerald-400'
                                : done
                                  ? 'cursor-pointer bg-pink-400 text-slate-950 hover:bg-pink-300'
                                  : 'cursor-not-allowed bg-slate-800 text-slate-500'
                            }`}
                          >
                            {claimed ? 'Claimed' : `Claim +${formatNumber(q.rewardGems)} 💎`}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* WORLDS & STAGES */}
          {activeModal === 'worlds' && (
            <div className="space-y-3">
              {WORLD_LIST.map((w) => {
                const unlocked =
                  save.unlockedWorlds.includes(w.id) ||
                  (save.wins >= w.unlockWins && save.rebirths >= w.unlockRebirths);
                const isCurrentWorld = save.currentWorld === w.id;
                const clearedStages = save.completedStages[w.id] ?? [];

                return (
                  <div
                    key={w.id}
                    className={`rounded-2xl border p-4 ${
                      isCurrentWorld
                        ? 'border-cyan-400 bg-slate-900'
                        : 'border-slate-800 bg-slate-900/75'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-base font-black text-white">
                            World {w.index}: {w.name}
                          </span>
                          <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-extrabold text-cyan-300">
                            {w.difficulty}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-400">{w.subtitle}</p>
                        <div className="mt-1 text-[11px] font-bold text-amber-300 tabular-nums">
                          Base Reward: +{w.winReward} Wins/Stage · {w.speedBonusMult}x World Speed
                        </div>
                      </div>

                      {!unlocked && (
                        <div className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-black text-slate-400">
                          Unlock: {w.unlockWins} Wins
                          {w.unlockRebirths > 0 ? ` · ${w.unlockRebirths} Rebirth` : ''}
                        </div>
                      )}
                    </div>

                    {unlocked && (
                      <div className="mt-3 space-y-2">
                        <div className="text-[10px] font-black tracking-wider text-emerald-300 uppercase">
                          Easy Stages (1–8) · +1 to +8 Base Wins
                        </div>
                        <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8">
                          {Array.from({ length: 8 }, (_, idx) => idx + 1).map((st) => {
                            const isCleared = clearedStages.includes(st);
                            const isActive = isCurrentWorld && save.currentStage === st;
                            return (
                              <button
                                key={st}
                                type="button"
                                onClick={() => {
                                  onSelectWorldStage(w.id, st);
                                  onClose();
                                }}
                                className={`cursor-pointer rounded-xl border px-2 py-1.5 text-[11px] font-black tabular-nums transition-transform active:scale-95 ${
                                  isActive
                                    ? 'border-cyan-200 bg-cyan-400 text-slate-950'
                                    : isCleared
                                      ? 'border-emerald-500/60 bg-emerald-950/70 text-emerald-300 hover:bg-emerald-900'
                                      : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                                }`}
                              >
                                S{st} {isCleared ? '✓' : ''}
                                <div className="text-[9px] font-bold opacity-80">+{st * w.winReward}W</div>
                              </button>
                            );
                          })}
                        </div>

                        <div className="pt-1 text-[10px] font-black tracking-wider text-rose-300 uppercase">
                          Hard to Extreme Stages (9–{STAGES_PER_WORLD}) · +9 to +{STAGES_PER_WORLD} Base Wins
                        </div>
                        <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8">
                          {Array.from({ length: STAGES_PER_WORLD - 8 }, (_, idx) => idx + 9).map((st) => {
                            const isCleared = clearedStages.includes(st);
                            const isActive = isCurrentWorld && save.currentStage === st;
                            return (
                              <button
                                key={st}
                                type="button"
                                onClick={() => {
                                  onSelectWorldStage(w.id, st);
                                  onClose();
                                }}
                                className={`cursor-pointer rounded-xl border px-2 py-1.5 text-[11px] font-black tabular-nums transition-transform active:scale-95 ${
                                  isActive
                                    ? 'border-rose-200 bg-rose-400 text-slate-950'
                                    : isCleared
                                      ? 'border-emerald-500/60 bg-emerald-950/70 text-emerald-300 hover:bg-emerald-900'
                                      : 'border-rose-500/40 bg-rose-950/40 text-rose-200 hover:bg-rose-900/60'
                                }`}
                              >
                                S{st} {isCleared ? '✓' : ''}
                                <div className="text-[9px] font-bold opacity-80">+{st * w.winReward}W</div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* LEADERBOARD / PEOPLE */}
          {(activeModal === 'leaderboard' || activeModal === 'people') && (
            <div className="space-y-2">
              {mergedLeaderboard.map((entry, idx) => (
                <div
                  key={entry.id}
                  className={`flex items-center justify-between rounded-2xl border px-3.5 py-2.5 text-xs ${
                    entry.isPlayer
                      ? 'border-cyan-400 bg-cyan-950/40 font-black text-white'
                      : 'border-slate-800 bg-slate-900/80 text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="w-6 text-center text-sm font-black text-amber-300 tabular-nums">
                      #{idx + 1}
                    </span>
                    <div>
                      <div className="font-black">{entry.name}</div>
                      <div className="text-[10px] text-slate-400 tabular-nums">
                        {entry.wins} Wins · {entry.rebirths} Rebirths
                      </div>
                    </div>
                  </div>
                  <div className="font-num text-right">
                    <div className="font-black text-cyan-300">{formatNumber(entry.topSpeed)} SPD</div>
                    <div className="text-[10px] text-slate-400">
                      W1 Best: {entry.bestTimeWorld1 ? `${entry.bestTimeWorld1.toFixed(1)}s` : '—'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* INVENTORY (Items, Merge 5->1, Auras, Trails, Treadmill Skins) */}
          {activeModal === 'inventory' && (
            <InventoryModal
              save={save}
              onEquipTrail={onEquipTrail}
              onBuyTrailCatalog={onBuyTrailCatalog}
              onBuyAura={onBuyAura}
              onEquipAura={onEquipAura}
              onToggleEquipItem={onToggleEquipItem}
              onEquipBestItems={onEquipBestItems}
              onUnequipAllItems={onUnequipAllItems}
              onMergeItems={onMergeItems}
              onBuyTreadmillSkin={onBuyTreadmillSkin}
              onEquipTreadmillSkin={onEquipTreadmillSkin}
            />
          )}

          {/* ITEMS SHOP */}
          {activeModal === 'itemsShop' && (
            <ItemsShopModal
              save={save}
              nowMs={nowMs}
              onBuyItem={onBuyItem}
              onHatchEgg={onHatchEgg}
            />
          )}

          {/* SOUNDS PACKS */}
          {activeModal === 'sounds' && (
            <SoundsModal
              save={save}
              onBuySoundPack={onBuySoundPack}
              onEquipSoundPack={onEquipSoundPack}
            />
          )}

          {/* STAGE TELEPORT */}
          {activeModal === 'teleport' && (
            <TeleportModal save={save} onTeleportStage={onTeleportStage} />
          )}

          {/* GEM SHOP (Zero Robux) */}
          {activeModal === 'gemShop' && (
            <GemShopModal save={save} nowMs={nowMs} onBuyGemPass={onBuyGemPass} />
          )}

          {/* TRADING */}
          {activeModal === 'trading' && (
            <TradingModal save={save} onTradeComplete={onTradeComplete} />
          )}

          {/* VERSUS 1v1 */}
          {activeModal === 'versus' && (
            <VersusModal onStartVersus={onStartVersus} />
          )}

          {/* TIKFINITY EFFECTS */}
          {activeModal === 'tikfinity' && (
            <TikfinityModal
              save={save}
              onToggleEffect={onToggleTikfinity}
              onClearAll={onClearTikfinity}
            />
          )}

          {/* AVATAR & TOY HAMMER */}
          {activeModal === 'avatar' && (
            <AvatarModal
              save={save}
              onSelectAvatar={onSelectAvatar}
              onToggleToyHammer={onToggleToyHammer}
            />
          )}



          {/* PAUSE / SETTINGS */}
          {activeModal === 'pause' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-3.5">
                <label className="block text-xs font-black tracking-wider text-slate-400 uppercase">
                  Player Name (Leaderboard)
                </label>
                <div className="mt-2 flex gap-2">
                  <input
                    type="text"
                    maxLength={16}
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-bold text-white outline-none focus:border-cyan-400"
                  />
                  <button
                    type="button"
                    onClick={() => onUpdateName(nameDraft.trim() || 'You')}
                    className="cursor-pointer rounded-xl bg-cyan-400 px-4 py-2 text-xs font-black text-slate-950"
                  >
                    SAVE
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-3.5">
                <div className="text-xs font-black tracking-wider text-slate-400 uppercase">
                  Device Controls (Laptop vs Mobile &amp; Tablet)
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectDeviceMode('laptop')}
                    className={`cursor-pointer rounded-xl border py-2.5 text-xs font-black ${
                      save.deviceMode === 'laptop' || save.touchControlsMode === 'off'
                        ? 'border-cyan-300 bg-cyan-400 text-slate-950'
                        : 'border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    💻 Laptop Mode
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectDeviceMode('mobile')}
                    className={`cursor-pointer rounded-xl border py-2.5 text-xs font-black ${
                      save.deviceMode === 'mobile' || save.touchControlsMode === 'on'
                        ? 'border-emerald-300 bg-emerald-400 text-slate-950'
                        : 'border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    📱 Mobile &amp; Tablet
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={onToggleMute}
                  className="cursor-pointer rounded-2xl border border-slate-700 bg-slate-900 py-3 text-xs font-black text-white hover:bg-slate-800"
                >
                  Sound SFX: {save.muted ? 'OFF' : 'ON'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSetTouchMode(
                      save.touchControlsMode === 'auto'
                        ? 'on'
                        : save.touchControlsMode === 'on'
                          ? 'off'
                          : 'auto',
                    )
                  }
                  className="cursor-pointer rounded-2xl border border-slate-700 bg-slate-900 py-3 text-xs font-black text-white hover:bg-slate-800"
                >
                  Touch Pad: {save.touchControlsMode.toUpperCase()}
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    onRespawnCheckpoint();
                    onClose();
                  }}
                  className="cursor-pointer rounded-2xl bg-sky-500 py-3 text-xs font-black text-slate-950 hover:bg-sky-400"
                >
                  Respawn at Start
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onRestartStage();
                    onClose();
                  }}
                  className="cursor-pointer rounded-2xl bg-amber-400 py-3 text-xs font-black text-slate-950 hover:bg-amber-300"
                >
                  Restart {WORLDS[save.currentWorld].name} Stage {save.currentStage}
                </button>
              </div>

              {/* Google Account & Owner Admin Access */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-slate-300">
                    {authEmail ? (
                      <>
                        {isOwnerAdmin ? '🛡️ Owner Admin:' : '👤 Google Account:'}{' '}
                        <span className="font-black text-white">{authEmail}</span>
                      </>
                    ) : (
                      'Google Account (Not Signed In)'
                    )}
                  </div>
                  {authEmail ? (
                    <button
                      type="button"
                      onClick={onGoogleSignOut}
                      className="cursor-pointer rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-black text-slate-200 hover:bg-slate-800"
                    >
                      Sign Out
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onGoogleSignIn}
                      className="cursor-pointer rounded-xl bg-white px-3 py-1.5 text-xs font-black text-slate-950 hover:bg-slate-100"
                    >
                      Sign in with Google
                    </button>
                  )}
                </div>

                {isOwnerAdmin && (
                  <button
                    type="button"
                    onClick={onOpenAdmin}
                    className="mt-2.5 w-full cursor-pointer rounded-xl border border-rose-400/60 bg-rose-950/60 py-2.5 text-xs font-black text-rose-200 hover:bg-rose-900/70"
                  >
                    🛡️ Open Owner Admin Panel
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={onReturnTitle}
                  className="cursor-pointer rounded-2xl border border-slate-700 bg-slate-900 py-3 text-xs font-black text-slate-200 hover:bg-slate-800"
                >
                  Return to Title Screen
                </button>
                <button
                  type="button"
                  onClick={onResetFullGame}
                  className="cursor-pointer rounded-2xl border border-rose-500/60 bg-rose-950/70 py-3 text-xs font-black text-rose-200 hover:bg-rose-900/80"
                >
                  🔄 Reset Game
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
