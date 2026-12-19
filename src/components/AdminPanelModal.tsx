import React, { useEffect, useMemo, useState } from 'react';
import {
  ADMIN_ABUSE_TREADMILL,
  ADMIN_EVENT_DEFINITIONS,
  ADMIN_OWNER_EMAIL,
  AURAS_CATALOG,
  AVATAR_SKINS,
  DEFAULT_MILLION_LUCK,
  formatCountdown,
  formatNumber,
  GEM_SHOP_PASSES,
  PETS,
  SCHEDULED_ADMIN_ABUSE_OPTIONS,
  SERVER_ROSTER_PLAYERS,
  SOUND_PACKS,
  STAGES_PER_WORLD,
  TRAILS_CATALOG,
  TREADMILL_SKINS,
  TREADMILL_TIERS,
  WORLD_LIST,
} from '../game/catalog';
import type {
  AdminAbuseCountdown,
  AdminAnnouncement,
  AdminEventId,
  AdminScope,
  AdminWorldState,
  PlayerSaveData,
  ScheduledAdminAbuseKind,
  WorldId,
} from '../game/types';

export type AdminUnlockCategory =
  | 'all'
  | 'worlds'
  | 'treadmills'
  | 'speedShop'
  | 'winsShop'
  | 'stages'
  | 'sounds'
  | 'cosmetics'
  | 'passes'
  | 'items';

export type AdminTab = 'events' | 'countdown' | 'broadcasts' | 'treadmill' | 'economy' | 'world';

interface AdminPanelModalProps {
  isOpen: boolean;
  initialTab?: AdminTab;
  isOwnerAdmin: boolean;
  authEmail: string | null;
  cloudSyncOk?: boolean;
  lastFeedback?: string | null;
  save: PlayerSaveData;
  adminState: AdminWorldState;
  announcementHistory: AdminAnnouncement[];
  nowMs: number;
  onClose: () => void;
  onGoogleSignIn: () => void;
  onGoogleSignOut: () => void;
  onBroadcastAnnouncement: (payload: {
    scope: 'global' | 'server';
    title: string;
    message: string;
    durationSec: number;
    targetLabel?: string;
  }) => void;
  onClearAnnouncement: () => void;
  onSpawnAdminTreadmill: (scope: AdminScope, targets: string[]) => void;
  onDespawnAdminTreadmill: () => void;
  onTeleportAdminTreadmill: () => void;
  onLaunchEvent: (
    eventId: AdminEventId,
    scope: AdminScope,
    targets: string[],
    durationSec: number,
  ) => void;
  onStopEvent: () => void;
  onTriggerFullAdminParty: (scope: AdminScope, targets: string[], durationSec: number) => void;
  onScheduleCountdown: (payload: {
    kind: ScheduledAdminAbuseKind;
    scope: AdminScope;
    title: string;
    description: string;
    durationSec: number;
    startsAt: number;
  }) => void;
  onCancelCountdown: () => void;
  onTriggerCountdownNow: (cd: AdminAbuseCountdown) => void;
  onStartWinBoost: (mult: number, scope: AdminScope, durationSec: number) => void;
  onStopWinBoost: () => void;
  onStartLuckBoost: (mult: number, scope: AdminScope, durationSec: number) => void;
  onStopLuckBoost: () => void;
  onStartWinAndLuckBoost: (
    winMult: number,
    luckMult: number,
    scope: AdminScope,
    durationSec: number,
  ) => void;
  onModifyCurrency: (
    currency: 'gems' | 'wins' | 'speed' | 'rebirths',
    mode: 'add' | 'set',
    amount: number,
    scope: AdminScope,
    targets: string[],
  ) => void;
  onGrantCarePackage: () => void;
  onClearCooldowns: () => void;
  onUnlockCategory: (category: AdminUnlockCategory) => void;
  onSpawnPet: (petId: string) => void;
  onToggleGodMode: () => void;
  onSetSuperJump: (mult: number) => void;
  onSetPlayerScale: (scale: number) => void;
  onSetWalkSpeedMult: (mult: number) => void;
  onToggleAutoCatch: () => void;
  onClearChaosEffects: () => void;
  onSpawnOrbWave: () => void;
  onWarpStage: (worldId: WorldId, stageNumber: number) => void;
  onForceStageWin: () => void;
  onResetSave: () => void;
}

const SCOPE_LABELS: Record<AdminScope, string> = {
  people: 'For People',
  server: 'This Server',
  global: 'Global (All)',
};

const NAV_TABS: Array<{ id: AdminTab; icon: string; shortLabel: string; label: string }> = [
  { id: 'events', icon: '🎉', shortLabel: 'Events', label: 'Events, Win X & Luck' },
  { id: 'countdown', icon: '⏳', shortLabel: 'Timer', label: 'Abuse Countdown' },
  { id: 'broadcasts', icon: '📣', shortLabel: 'Announce', label: 'Announcements' },
  { id: 'treadmill', icon: '🏃', shortLabel: '2M Mill', label: '2M Treadmill' },
  { id: 'economy', icon: '💎', shortLabel: 'Unlocks', label: 'Gems, Wins & Unlocks' },
  { id: 'world', icon: '⚙️', shortLabel: 'Players', label: 'Players & Stage' },
];

const ANNOUNCEMENT_PRESETS: Array<{ scope: 'global' | 'server'; title: string; message: string }> = [
  {
    scope: 'global',
    title: 'GLOBAL ADMIN ABUSE',
    message: '🌮 RAINING TACOS & 2M ADMIN ABUSE TREADMILL ACTIVE FOR EVERYONE!',
  },
  {
    scope: 'global',
    title: 'GLOBAL WIN X & 1M LUCK',
    message: '🍀 1,000,000x LUCK & MEGA WIN X BOOST LIVE ON GLOBAL!',
  },
  {
    scope: 'server',
    title: 'SERVER ANNOUNCEMENT',
    message: '🔥 Admin spawned the 2,000,000 Speed Admin Abuse Treadmill in the Hub!',
  },
  {
    scope: 'server',
    title: 'SERVER PARTY',
    message: '🏆 Double Win Fiesta + 10x Speed Surge starting on this server!',
  },
];

export const AdminPanelModal: React.FC<AdminPanelModalProps> = ({
  isOpen,
  initialTab = 'events',
  isOwnerAdmin,
  authEmail,
  cloudSyncOk = true,
  lastFeedback = null,
  save,
  adminState,
  announcementHistory,
  nowMs,
  onClose,
  onGoogleSignIn,
  onGoogleSignOut,
  onBroadcastAnnouncement,
  onClearAnnouncement,
  onSpawnAdminTreadmill,
  onDespawnAdminTreadmill,
  onTeleportAdminTreadmill,
  onLaunchEvent,
  onStopEvent,
  onTriggerFullAdminParty,
  onScheduleCountdown,
  onCancelCountdown,
  onTriggerCountdownNow,
  onStartWinBoost,
  onStopWinBoost,
  onStartLuckBoost,
  onStopLuckBoost,
  onStartWinAndLuckBoost,
  onModifyCurrency,
  onGrantCarePackage,
  onClearCooldowns,
  onUnlockCategory,
  onSpawnPet,
  onToggleGodMode,
  onSetSuperJump,
  onSetPlayerScale,
  onSetWalkSpeedMult,
  onToggleAutoCatch,
  onClearChaosEffects,
  onSpawnOrbWave,
  onWarpStage,
  onForceStageWin,
  onResetSave,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);
  const [scope, setScope] = useState<AdminScope>('server');
  const [selectedPeople, setSelectedPeople] = useState<string[]>([...SERVER_ROSTER_PLAYERS]);

  const [announceTitle, setAnnounceTitle] = useState('ADMIN ANNOUNCEMENT');
  const [announceMsg, setAnnounceMsg] = useState('');
  const [announceDuration, setAnnounceDuration] = useState(15);

  const [eventDuration, setEventDuration] = useState(60);
  const [winXInput, setWinXInput] = useState('10');
  const [luckXInput, setLuckXInput] = useState(String(DEFAULT_MILLION_LUCK));

  const [customGems, setCustomGems] = useState('10000');
  const [customWins, setCustomWins] = useState('1000');
  const [customSpeed, setCustomSpeed] = useState('2000000');
  const [customRebirths, setCustomRebirths] = useState('5');

  const [warpWorld, setWarpWorld] = useState<WorldId>(save.currentWorld);
  const [warpStageNum, setWarpStageNum] = useState<number>(save.currentStage);
  const [confirmReset, setConfirmReset] = useState(false);

  // Admin Abuse Countdown scheduler state
  const [cdKind, setCdKind] = useState<ScheduledAdminAbuseKind>('full_party');
  const [cdTitle, setCdTitle] = useState(SCHEDULED_ADMIN_ABUSE_OPTIONS[0].defaultTitle);
  const [cdDesc, setCdDesc] = useState(SCHEDULED_ADMIN_ABUSE_OPTIONS[0].defaultDescription);
  const [cdMode, setCdMode] = useState<'delay' | 'exact'>('delay');
  const [cdMinutes, setCdMinutes] = useState('5');
  const [cdSeconds, setCdSeconds] = useState('0');
  const [cdExactTime, setCdExactTime] = useState(() => {
    const d = new Date(Date.now() + 5 * 60_000);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  });
  const [cdEventDuration, setCdEventDuration] = useState(90);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setWarpWorld(save.currentWorld);
      setWarpStageNum(save.currentStage);
    }
  }, [isOpen, initialTab, save.currentWorld, save.currentStage]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const petList = useMemo(
    () => Object.values(PETS).sort((a, b) => b.speedMultiplier - a.speedMultiplier),
    [],
  );

  if (!isOpen) return null;

  if (!isOwnerAdmin) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
        onClick={onClose}
      >
        <div
          className="w-full max-w-md rounded-t-3xl border-2 border-rose-500/80 bg-slate-950 p-5 text-center shadow-2xl sm:rounded-3xl sm:p-6"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-400/60 bg-rose-500/20 text-3xl">
            🔒
          </div>
          <h2 className="mt-3 text-lg font-black text-white uppercase">Owner Admin Restricted</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
            Only verified Google account{' '}
            <span className="font-black break-all text-amber-300">{ADMIN_OWNER_EMAIL}</span> has
            Admin Panel access.
          </p>
          {authEmail && (
            <div className="mt-2 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-[11px] font-bold break-all text-slate-300">
              Currently signed in: <span className="text-white">{authEmail}</span>
            </div>
          )}
          <div className="mt-4 flex flex-col gap-2">
            {!authEmail ? (
              <button
                type="button"
                onClick={onGoogleSignIn}
                className="min-h-[44px] w-full cursor-pointer rounded-xl bg-white py-2.5 text-xs font-black text-slate-950 hover:bg-slate-100 active:scale-[0.99]"
              >
                Sign in with Google
              </button>
            ) : (
              <button
                type="button"
                onClick={onGoogleSignOut}
                className="min-h-[44px] w-full cursor-pointer rounded-xl border border-amber-400/60 bg-amber-500/20 py-2.5 text-xs font-black text-amber-200 hover:bg-amber-500/30 active:scale-[0.99]"
              >
                Sign Out &amp; Switch Account
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] w-full cursor-pointer rounded-xl border border-slate-700 bg-slate-900 py-2 text-xs font-black text-slate-300 hover:bg-slate-800"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  const rosterPeople = Array.from(
    new Set([save.playerName || 'You', ...SERVER_ROSTER_PLAYERS]),
  );

  const togglePerson = (person: string) => {
    setSelectedPeople((prev) => {
      if (prev.includes(person)) {
        return prev.length > 1 ? prev.filter((p) => p !== person) : prev;
      }
      return [...prev, person];
    });
  };

  const activeTargets = scope === 'people' ? selectedPeople : [];

  const activeEventRemainingMs =
    adminState.activeEvent && adminState.activeEvent.endsAt > nowMs
      ? adminState.activeEvent.endsAt - nowMs
      : 0;
  const activeEventDef = adminState.activeEvent
    ? ADMIN_EVENT_DEFINITIONS.find((e) => e.id === adminState.activeEvent?.id)
    : undefined;

  const winBoostRemainingMs =
    adminState.winBoostMult > 1 && adminState.winBoostEndsAt > nowMs
      ? adminState.winBoostEndsAt - nowMs
      : 0;
  const luckBoostRemainingMs =
    adminState.luckBoostMult > 1 && adminState.luckBoostEndsAt > nowMs
      ? adminState.luckBoostEndsAt - nowMs
      : 0;

  const parseAmount = (raw: string, fallback = 0) => {
    const cleaned = Number(raw.replace(/,/g, '').trim());
    return Number.isFinite(cleaned) && cleaned >= 0 ? Math.floor(cleaned) : fallback;
  };

  const parsedWinX = Math.max(1, parseAmount(winXInput, 10));
  const parsedLuckX = Math.max(1, parseAmount(luckXInput, DEFAULT_MILLION_LUCK));

  const totalTreadmills = TREADMILL_TIERS.length;
  const unlockedSoundCount = (save.unlockedSoundPacks ?? []).length;
  const unlockedTrailCount = (save.unlockedTrails ?? []).length;
  const unlockedAuraCount = (save.unlockedAuras ?? []).length;
  const unlockedSkinCount = (save.unlockedTreadmillSkins ?? []).length;
  const unlockedAvatarCount = (save.unlockedAvatars ?? []).length;
  const unlockedPassCount = (save.unlockedGemPasses ?? []).length;
  const activeChaosCount = (save.activeTikfinityEffects ?? []).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/78 p-0 backdrop-blur-sm sm:items-center sm:p-3 lg:p-5"
      onClick={onClose}
    >
      {/* Adaptive Shell: Phone bottom-sheet (96dvh) -> Tablet modal (90dvh) -> Laptop sidebar dashboard (max-w-5xl) */}
      <div
        className="flex h-[96dvh] w-full flex-col overflow-hidden rounded-t-3xl border-t-2 border-x-2 border-rose-400/85 bg-slate-950 shadow-[0_24px_70px_rgba(0,0,0,0.85)] sm:h-[90dvh] sm:max-w-3xl sm:rounded-3xl sm:border-2 lg:h-[85vh] lg:max-w-5xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag Handle Indicator on Phone */}
        <div className="flex justify-center bg-slate-900 pt-2 pb-0.5 sm:hidden">
          <span className="h-1 w-12 rounded-full bg-slate-700" />
        </div>

        {/* Header (Always Compact & Clean on Phone / Tablet / Laptop) */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/95 px-3.5 py-2.5 sm:px-5 sm:py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-rose-400/60 bg-rose-500/20 text-lg">
              🛡️
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h2 className="truncate text-sm font-black tracking-wide text-white uppercase sm:text-base lg:text-lg">
                  Owner Admin Panel
                </h2>
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[9px] font-black uppercase ${
                    cloudSyncOk
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                      : 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                  }`}
                >
                  {cloudSyncOk ? 'Cloud Live' : 'Local Sync'}
                </span>
              </div>
              <p className="truncate text-[10px] font-bold text-emerald-300 sm:text-[11px]">
                {authEmail ?? ADMIN_OWNER_EMAIL}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Admin Panel"
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-base font-black text-white transition-colors hover:bg-rose-500 active:scale-95"
          >
            ✕
          </button>
        </div>

        {/* Inline Action Feedback Banner (Always Visible Above/Inside Panel — Never Hidden Behind Modal) */}
        {lastFeedback && (
          <div className="border-b border-cyan-500/40 bg-cyan-950/65 px-3.5 py-1.5 text-center text-[11px] font-black text-cyan-200 sm:px-5 sm:text-xs">
            {lastFeedback}
          </div>
        )}

        {/* Main Adaptive Body: Phone/Tablet stacked | Laptop left-sidebar + right content */}
        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          {/* Desktop / Laptop Left Sidebar Navigation */}
          <aside className="hidden w-56 shrink-0 flex-col justify-between border-r border-slate-800 bg-slate-900/60 p-3 lg:flex">
            <div className="space-y-1.5">
              <div className="px-2 pb-1 text-[10px] font-black tracking-wider text-slate-400 uppercase">
                Command Center
              </div>
              {NAV_TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`flex w-full cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-xs font-black transition-colors ${
                    activeTab === t.id
                      ? 'border-rose-400 bg-rose-500 text-white shadow-md'
                      : 'border-transparent bg-slate-900/70 text-slate-300 hover:border-slate-700 hover:bg-slate-800'
                  }`}
                >
                  <span className="text-base leading-none">{t.icon}</span>
                  <span className="truncate">{t.label}</span>
                </button>
              ))}
            </div>

            {/* Live Balance & Active Boost Summary on Laptop Sidebar */}
            <div className="space-y-2 rounded-2xl border border-slate-800 bg-slate-950/80 p-3 text-xs">
              <div className="text-[10px] font-black tracking-wider text-slate-400 uppercase">
                Live Stats
              </div>
              <div className="font-num space-y-1 font-black">
                <div className="flex justify-between text-pink-300">
                  <span>💎 Gems</span>
                  <span>{formatNumber(save.gems)}</span>
                </div>
                <div className="flex justify-between text-amber-300">
                  <span>🏆 Wins</span>
                  <span>{formatNumber(save.wins)}</span>
                </div>
                <div className="flex justify-between text-cyan-300">
                  <span>⚡ Speed</span>
                  <span>{formatNumber(save.speed)}</span>
                </div>
                <div className="flex justify-between text-purple-300">
                  <span>🔄 Rebirths</span>
                  <span>{formatNumber(save.rebirths)}</span>
                </div>
              </div>
              {(activeEventRemainingMs > 0 || winBoostRemainingMs > 0 || luckBoostRemainingMs > 0) && (
                <div className="border-t border-slate-800 pt-2 text-[10px] font-black text-emerald-300">
                  {activeEventRemainingMs > 0 && (
                    <div>🎉 {activeEventDef?.name} ({formatCountdown(activeEventRemainingMs)})</div>
                  )}
                  {winBoostRemainingMs > 0 && (
                    <div>🏆 {formatNumber(adminState.winBoostMult)}x Win ({formatCountdown(winBoostRemainingMs)})</div>
                  )}
                  {luckBoostRemainingMs > 0 && (
                    <div>🍀 {formatNumber(adminState.luckBoostMult)}x Luck ({formatCountdown(luckBoostRemainingMs)})</div>
                  )}
                </div>
              )}
            </div>
          </aside>

          {/* Right Workspace (Full width on Phone & Tablet) */}
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            {/* Scope Bar + Compact Stats Row */}
            <div className="border-b border-slate-800 bg-slate-900/70 px-3 py-2 sm:px-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="grid w-full grid-cols-3 gap-1.5 sm:flex sm:w-auto sm:items-center">
                  {(['people', 'server', 'global'] as AdminScope[]).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setScope(s)}
                      className={`min-h-[38px] cursor-pointer rounded-xl border px-2 py-1.5 text-[11px] font-black transition-colors sm:min-h-[34px] sm:px-3 sm:text-xs ${
                        scope === s
                          ? s === 'global'
                            ? 'border-amber-300 bg-amber-400 text-slate-950'
                            : s === 'server'
                              ? 'border-cyan-300 bg-cyan-400 text-slate-950'
                              : 'border-emerald-300 bg-emerald-400 text-slate-950'
                          : 'border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {s === 'global' ? '🌐 Global' : s === 'server' ? '🖥️ Server' : '👥 People'}
                    </button>
                  ))}
                </div>

                {/* Live balances shown inline on Phone & Tablet (Laptop uses sidebar) */}
                <div className="font-num flex flex-wrap items-center gap-2.5 text-[11px] font-black lg:hidden">
                  <span className="text-pink-300">💎 {formatNumber(save.gems)}</span>
                  <span className="text-amber-300">🏆 {formatNumber(save.wins)}</span>
                  <span className="text-cyan-300">⚡ {formatNumber(save.speed)}</span>
                </div>
              </div>

              {scope === 'people' && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-black text-emerald-300 uppercase">
                    Target ({selectedPeople.length}):
                  </span>
                  {rosterPeople.map((player) => {
                    const active = selectedPeople.includes(player);
                    return (
                      <button
                        key={player}
                        type="button"
                        onClick={() => togglePerson(player)}
                        className={`min-h-[32px] cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                          active
                            ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                            : 'border-slate-700 bg-slate-950 text-slate-400'
                        }`}
                      >
                        {player}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setSelectedPeople([...rosterPeople])}
                    className="min-h-[32px] cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[10px] font-black text-slate-200"
                  >
                    All
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedPeople(
                        Array.from(new Set(['You', save.playerName || 'You'])),
                      )
                    }
                    className="min-h-[32px] cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[10px] font-black text-slate-200"
                  >
                    Only Me
                  </button>
                </div>
              )}
            </div>

            {/* Phone & Tablet Swipeable Single-Row Tab Strip (Never stacks into 3 tall rows!) */}
            <div className="flex flex-nowrap gap-1.5 overflow-x-auto border-b border-slate-800 bg-slate-950 px-3 py-2 sm:px-5 lg:hidden">
              {NAV_TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-black whitespace-nowrap transition-colors ${
                    activeTab === t.id
                      ? 'border-rose-400 bg-rose-500 text-white'
                      : 'border-slate-800 bg-slate-900 text-slate-300'
                  }`}
                >
                  <span>{t.icon}</span>
                  <span>{t.shortLabel}</span>
                </button>
              ))}
            </div>

            {/* Scrollable Tab Content */}
            <div className="game-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 pb-6 sm:p-5">
              {/* Quick 1-Tap Admin Strip (Phone, Tablet & Laptop) */}
              <div className="mb-3.5 flex flex-nowrap gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible">
                <button
                  type="button"
                  onClick={() => setActiveTab('countdown')}
                  className="min-h-[36px] shrink-0 cursor-pointer rounded-xl border border-violet-400/70 bg-violet-500/25 px-3 py-1.5 text-[11px] font-black whitespace-nowrap text-violet-100 hover:bg-violet-500/40 active:scale-95"
                >
                  ⏳ Countdown
                </button>
                <button
                  type="button"
                  onClick={() => onLaunchEvent('crab_rave', scope, activeTargets, eventDuration)}
                  className="min-h-[36px] shrink-0 cursor-pointer rounded-xl border border-orange-400/70 bg-gradient-to-r from-red-500/30 to-cyan-500/30 px-3 py-1.5 text-[11px] font-black whitespace-nowrap text-orange-100 hover:from-red-500/45 hover:to-cyan-500/45 active:scale-95"
                >
                  🦀 Crab Rave
                </button>
                <button
                  type="button"
                  onClick={() => onLaunchEvent('raining_tacos', scope, activeTargets, eventDuration)}
                  className="min-h-[36px] shrink-0 cursor-pointer rounded-xl border border-amber-400/50 bg-amber-500/20 px-3 py-1.5 text-[11px] font-black whitespace-nowrap text-amber-200 hover:bg-amber-500/35 active:scale-95"
                >
                  🌮 Raining Tacos
                </button>
                <button
                  type="button"
                  onClick={() => onStartLuckBoost(DEFAULT_MILLION_LUCK, scope, eventDuration)}
                  className="min-h-[36px] shrink-0 cursor-pointer rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-3 py-1.5 text-[11px] font-black whitespace-nowrap text-emerald-200 hover:bg-emerald-500/35 active:scale-95"
                >
                  🍀 1M Luck
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSpawnAdminTreadmill(scope, activeTargets);
                    onTeleportAdminTreadmill();
                    onClose();
                  }}
                  className="min-h-[36px] shrink-0 cursor-pointer rounded-xl border border-rose-400/60 bg-rose-500/25 px-3 py-1.5 text-[11px] font-black whitespace-nowrap text-rose-200 hover:bg-rose-500/40 active:scale-95"
                >
                  🏃 2M Treadmill
                </button>
                <button
                  type="button"
                  onClick={onGrantCarePackage}
                  className="min-h-[36px] shrink-0 cursor-pointer rounded-xl border border-pink-400/50 bg-pink-500/20 px-3 py-1.5 text-[11px] font-black whitespace-nowrap text-pink-200 hover:bg-pink-500/35 active:scale-95"
                >
                  🎁 Care Package
                </button>
                <button
                  type="button"
                  onClick={() => onUnlockCategory('all')}
                  className="min-h-[36px] shrink-0 cursor-pointer rounded-xl border border-cyan-400/50 bg-cyan-500/20 px-3 py-1.5 text-[11px] font-black whitespace-nowrap text-cyan-200 hover:bg-cyan-500/35 active:scale-95"
                >
                  🔓 Unlock All
                </button>
              </div>

              {/* TAB 1: EVENTS, HOW MUCH WIN X, & 1,000,000 LUCK */}
              {activeTab === 'events' && (
                <div className="space-y-4">
                  {/* Duration Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900/90 px-3.5 py-2.5 sm:px-4 sm:py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="mr-1 text-[11px] font-black text-slate-300 uppercase">
                        Duration:
                      </span>
                      {[30, 60, 120, 300].map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => setEventDuration(sec)}
                          className={`font-num min-h-[36px] cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-black ${
                            eventDuration === sec
                              ? 'border-amber-300 bg-amber-400 text-slate-950'
                              : 'border-slate-700 bg-slate-950 text-slate-300'
                          }`}
                        >
                          {sec >= 60 ? `${sec / 60}m` : `${sec}s`}
                        </button>
                      ))}
                    </div>

                    {activeEventDef && activeEventRemainingMs > 0 ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-num rounded-lg bg-amber-400/20 px-2.5 py-1 text-[11px] font-black text-amber-300">
                          LIVE: {activeEventDef.name} ({formatCountdown(activeEventRemainingMs)})
                        </span>
                        <button
                          type="button"
                          onClick={onStopEvent}
                          className="min-h-[36px] cursor-pointer rounded-lg bg-rose-500 px-3 py-1 text-xs font-black text-white hover:bg-rose-400"
                        >
                          Stop Event
                        </button>
                      </div>
                    ) : (
                      <span className="text-[11px] font-bold text-slate-400">
                        Scope: {SCOPE_LABELS[scope]}
                      </span>
                    )}
                  </div>

                  {/* HOW MUCH WIN X + 1,000,000 LUCK */}
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {/* How Much Win X */}
                    <div className="rounded-2xl border-2 border-amber-400/60 bg-gradient-to-br from-amber-950/50 via-slate-900 to-slate-950 p-3.5 sm:p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-[10px] font-black tracking-wider text-amber-300 uppercase">
                            Custom Multiplier
                          </div>
                          <h3 className="text-sm font-black text-white uppercase">
                            🏆 How Much Win X
                          </h3>
                        </div>
                        {winBoostRemainingMs > 0 && (
                          <div className="flex items-center gap-1.5">
                            <span className="font-num rounded-lg bg-amber-400 px-2 py-0.5 text-[10px] font-black text-slate-950">
                              {formatNumber(adminState.winBoostMult)}x · {formatCountdown(winBoostRemainingMs)}
                            </span>
                            <button
                              type="button"
                              onClick={onStopWinBoost}
                              className="cursor-pointer rounded-lg bg-rose-500 px-2 py-1 text-[10px] font-black text-white"
                            >
                              Stop
                            </button>
                          </div>
                        )}
                      </div>

                      <p className="mt-1 text-[11px] text-slate-300">
                        Enter any Win X amount to start multiplying Wins on Server or Global!
                      </p>

                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {[2, 5, 10, 100, 1000, 1_000_000].map((mult) => (
                          <button
                            key={mult}
                            type="button"
                            onClick={() => setWinXInput(String(mult))}
                            className={`font-num min-h-[34px] cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-black ${
                              parsedWinX === mult
                                ? 'border-amber-300 bg-amber-400 text-slate-950'
                                : 'border-amber-400/40 bg-slate-950 text-amber-200 hover:bg-slate-800'
                            }`}
                          >
                            {formatNumber(mult)}x
                          </button>
                        ))}
                      </div>

                      <div className="mt-2.5 flex items-center gap-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={winXInput}
                          onChange={(e) => setWinXInput(e.target.value)}
                          placeholder="Win X amount..."
                          className="font-num min-h-[42px] w-full min-w-0 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-black text-white outline-none focus:border-amber-400"
                        />
                        <span className="font-num shrink-0 text-xs font-black text-amber-300">
                          {formatNumber(parsedWinX)}x
                        </span>
                      </div>

                      <div className="mt-2.5 grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => onStartWinBoost(parsedWinX, 'server', eventDuration)}
                          className="min-h-[42px] cursor-pointer rounded-xl bg-cyan-400 px-2 py-2 text-[11px] font-black text-slate-950 hover:bg-cyan-300 sm:text-xs"
                        >
                          🖥️ Server
                        </button>
                        <button
                          type="button"
                          onClick={() => onStartWinBoost(parsedWinX, 'global', eventDuration)}
                          className="min-h-[42px] cursor-pointer rounded-xl bg-amber-400 px-2 py-2 text-[11px] font-black text-slate-950 hover:bg-amber-300 sm:text-xs"
                        >
                          🌐 Global
                        </button>
                      </div>
                    </div>

                    {/* 1,000,000 Luck */}
                    <div className="rounded-2xl border-2 border-emerald-400/60 bg-gradient-to-br from-emerald-950/50 via-slate-900 to-slate-950 p-3.5 sm:p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-[10px] font-black tracking-wider text-emerald-300 uppercase">
                            Pet Egg &amp; Drop Odds
                          </div>
                          <h3 className="text-sm font-black text-white uppercase">
                            🍀 1,000,000x Luck
                          </h3>
                        </div>
                        {luckBoostRemainingMs > 0 && (
                          <div className="flex items-center gap-1.5">
                            <span className="font-num rounded-lg bg-emerald-400 px-2 py-0.5 text-[10px] font-black text-slate-950">
                              {formatNumber(adminState.luckBoostMult)}x · {formatCountdown(luckBoostRemainingMs)}
                            </span>
                            <button
                              type="button"
                              onClick={onStopLuckBoost}
                              className="cursor-pointer rounded-lg bg-rose-500 px-2 py-1 text-[10px] font-black text-white"
                            >
                              Stop
                            </button>
                          </div>
                        )}
                      </div>

                      <p className="mt-1 text-[11px] text-slate-300">
                        Starts 1,000,000 Luck (or custom) on Server or Global for ultra-rare egg hatches!
                      </p>

                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {[100, 10_000, 100_000, 1_000_000].map((mult) => (
                          <button
                            key={mult}
                            type="button"
                            onClick={() => setLuckXInput(String(mult))}
                            className={`font-num min-h-[34px] cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-black ${
                              parsedLuckX === mult
                                ? 'border-emerald-300 bg-emerald-400 text-slate-950'
                                : 'border-emerald-400/40 bg-slate-950 text-emerald-200 hover:bg-slate-800'
                            }`}
                          >
                            {mult === 1_000_000 ? '1M LUCK' : `${formatNumber(mult)}x`}
                          </button>
                        ))}
                      </div>

                      <div className="mt-2.5 flex items-center gap-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={luckXInput}
                          onChange={(e) => setLuckXInput(e.target.value)}
                          placeholder="1000000"
                          className="font-num min-h-[42px] w-full min-w-0 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-black text-white outline-none focus:border-emerald-400"
                        />
                        <span className="font-num shrink-0 text-xs font-black text-emerald-300">
                          {formatNumber(parsedLuckX)}x
                        </span>
                      </div>

                      <div className="mt-2.5 grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => onStartLuckBoost(parsedLuckX, 'server', eventDuration)}
                          className="min-h-[42px] cursor-pointer rounded-xl bg-cyan-400 px-2 py-2 text-[11px] font-black text-slate-950 hover:bg-cyan-300 sm:text-xs"
                        >
                          🖥️ Server
                        </button>
                        <button
                          type="button"
                          onClick={() => onStartLuckBoost(parsedLuckX, 'global', eventDuration)}
                          className="min-h-[42px] cursor-pointer rounded-xl bg-emerald-400 px-2 py-2 text-[11px] font-black text-slate-950 hover:bg-emerald-300 sm:text-xs"
                        >
                          🌐 Global
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Atomic Combo Launch + 1-Click Full Admin Party */}
                  <div className="space-y-3 rounded-2xl border border-pink-400/60 bg-gradient-to-r from-rose-950/55 via-slate-900 to-amber-950/45 p-3.5 sm:p-4">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="text-xs font-bold text-slate-200">
                        Start{' '}
                        <span className="font-num font-black text-amber-300">
                          {formatNumber(parsedWinX)}x Win
                        </span>{' '}
                        +{' '}
                        <span className="font-num font-black text-emerald-300">
                          {formatNumber(parsedLuckX)}x Luck
                        </span>{' '}
                        together (single cloud broadcast):
                      </div>
                      <div className="grid grid-cols-2 gap-2 sm:flex">
                        <button
                          type="button"
                          onClick={() =>
                            onStartWinAndLuckBoost(parsedWinX, parsedLuckX, 'server', eventDuration)
                          }
                          className="min-h-[40px] cursor-pointer rounded-xl bg-cyan-400 px-3 py-2 text-xs font-black text-slate-950 hover:bg-cyan-300"
                        >
                          🖥️ Both (Server)
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onStartWinAndLuckBoost(parsedWinX, parsedLuckX, 'global', eventDuration)
                          }
                          className="min-h-[40px] cursor-pointer rounded-xl bg-pink-400 px-3 py-2 text-xs font-black text-slate-950 hover:bg-pink-300"
                        >
                          🌐 Both (Global)
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2 border-t border-white/10 pt-2.5 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <div className="text-xs font-black text-amber-300 uppercase">
                          🔥 Full Admin Abuse Party (1-Click)
                        </div>
                        <div className="text-[11px] text-slate-300">
                          Mega Gift Rain + 1,000x Win + 1M Luck + 2M Treadmill + Announcement!
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 sm:flex">
                        <button
                          type="button"
                          onClick={() =>
                            onTriggerFullAdminParty('server', activeTargets, eventDuration)
                          }
                          className="min-h-[42px] cursor-pointer rounded-xl bg-gradient-to-r from-cyan-400 to-sky-400 px-3 py-2 text-xs font-black text-slate-950 hover:opacity-95"
                        >
                          🔥 Party (Server)
                        </button>
                        <button
                          type="button"
                          onClick={() => onTriggerFullAdminParty('global', [], eventDuration)}
                          className="min-h-[42px] cursor-pointer rounded-xl bg-gradient-to-r from-amber-400 via-pink-400 to-rose-400 px-3 py-2 text-xs font-black text-slate-950 shadow-lg hover:opacity-95"
                        >
                          🔥 Party (Global)
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Map Events Grid */}
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {ADMIN_EVENT_DEFINITIONS.map((ev) => {
                      const isLive = activeEventDef?.id === ev.id && activeEventRemainingMs > 0;
                      const emoji =
                        ev.id === 'crab_rave'
                          ? '🦀'
                          : ev.id === 'raining_tacos'
                            ? '🌮'
                            : ev.id === 'gem_rain'
                              ? '💎'
                              : ev.id === 'speed_surge'
                                ? '⚡'
                                : ev.id === 'win_fiesta'
                                  ? '🏆'
                                  : ev.id === 'mega_jackpot'
                                    ? '🎁'
                                    : ev.id === 'rainbow_fever'
                                      ? '🌈'
                                      : '🌙';
                      return (
                        <div
                          key={ev.id}
                          className={`flex flex-col justify-between rounded-2xl border p-3.5 ${
                            isLive
                              ? 'border-amber-400 bg-amber-950/35'
                              : 'border-slate-800 bg-slate-900/90'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex min-w-0 items-center gap-2">
                                <span className="shrink-0 text-xl">{emoji}</span>
                                <h4 className="truncate text-sm font-black text-white">{ev.name}</h4>
                              </div>
                              {isLive && (
                                <span className="shrink-0 rounded bg-emerald-400 px-1.5 py-0.5 text-[10px] font-black text-slate-950 uppercase">
                                  Live
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-xs text-slate-300">{ev.subtitle}</p>
                          </div>

                          <div className="mt-3 grid grid-cols-3 gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                onLaunchEvent(ev.id, scope, activeTargets, eventDuration)
                              }
                              className="col-span-2 min-h-[40px] cursor-pointer rounded-xl bg-amber-400 px-2 py-2 text-[11px] font-black text-slate-950 hover:bg-amber-300"
                            >
                              {SCOPE_LABELS[scope]}
                            </button>
                            <button
                              type="button"
                              onClick={() => onLaunchEvent(ev.id, 'global', [], eventDuration)}
                              className="min-h-[40px] cursor-pointer rounded-xl border border-slate-700 bg-slate-800 px-2 py-2 text-[11px] font-black text-amber-300 hover:bg-slate-700"
                            >
                              Global
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB: ADMIN ABUSE COUNTDOWN SCHEDULER */}
              {activeTab === 'countdown' && (() => {
                const selectedOpt =
                  SCHEDULED_ADMIN_ABUSE_OPTIONS.find((o) => o.kind === cdKind) ??
                  SCHEDULED_ADMIN_ABUSE_OPTIONS[0];
                const liveCd =
                  adminState.scheduledCountdown && adminState.scheduledCountdown.startsAt > nowMs
                    ? adminState.scheduledCountdown
                    : null;
                const liveCdRemainingMs = liveCd ? liveCd.startsAt - nowMs : 0;
                const previewMs =
                  cdMode === 'delay'
                    ? Math.max(
                        5,
                        Math.max(0, Number(cdMinutes) || 0) * 60 +
                          Math.max(0, Number(cdSeconds) || 0),
                      ) * 1000
                    : Math.max(5_000, new Date(cdExactTime).getTime() - nowMs);
                const handleStartCountdown = () => {
                  const targetMs =
                    cdMode === 'delay'
                      ? Date.now() +
                        Math.max(
                          5,
                          Math.max(0, Number(cdMinutes) || 0) * 60 +
                            Math.max(0, Number(cdSeconds) || 0),
                        ) *
                          1000
                      : new Date(cdExactTime).getTime();
                  if (!Number.isFinite(targetMs) || targetMs <= Date.now() + 2_000) {
                    return;
                  }
                  onScheduleCountdown({
                    kind: cdKind,
                    scope: scope === 'global' ? 'global' : 'server',
                    title: cdTitle.trim() || selectedOpt.defaultTitle,
                    description: cdDesc.trim() || selectedOpt.defaultDescription,
                    durationSec: cdEventDuration,
                    startsAt: targetMs,
                  });
                };

                return (
                  <div className="space-y-4">
                    {liveCd && (
                      <div className="rounded-2xl border-2 border-amber-400 bg-gradient-to-br from-amber-950/60 via-slate-900 to-rose-950/50 p-4 shadow-lg">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="rounded-md bg-amber-400 px-2 py-0.5 text-[10px] font-black tracking-wider text-slate-950 uppercase">
                            LIVE COUNTDOWN · {liveCd.scope}
                          </span>
                          <span className="text-[11px] font-bold text-slate-300">
                            Auto-starts at {new Date(liveCd.startsAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                          </span>
                        </div>
                        <div className="mt-2.5 text-center">
                          <div className="text-sm font-black text-amber-200 sm:text-base">
                            {liveCd.title}
                          </div>
                          {liveCd.description && (
                            <p className="mt-0.5 text-xs font-semibold text-slate-200">
                              {liveCd.description}
                            </p>
                          )}
                          <div className="font-num mt-2 text-4xl font-black tracking-wider text-white">
                            {formatCountdown(liveCdRemainingMs)}
                          </div>
                        </div>
                        <div className="mt-3 grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => onTriggerCountdownNow(liveCd)}
                            className="min-h-[40px] cursor-pointer rounded-xl bg-emerald-400 px-3 py-2 text-xs font-black text-slate-950 hover:bg-emerald-300"
                          >
                            ⚡ Start Right Now
                          </button>
                          <button
                            type="button"
                            onClick={onCancelCountdown}
                            className="min-h-[40px] cursor-pointer rounded-xl border border-rose-400/70 bg-rose-950/80 px-3 py-2 text-xs font-black text-rose-200 hover:bg-rose-900"
                          >
                            ✕ Cancel Countdown
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="rounded-2xl border border-violet-500/40 bg-slate-900/90 p-4">
                      <div className="mb-3">
                        <h3 className="text-sm font-black text-white uppercase">
                          ⏳ Schedule Admin Abuse Countdown
                        </h3>
                        <p className="text-xs text-slate-400">
                          Players see WHICH &amp; WHAT kind of Admin Abuse is coming right ABOVE the ticking timer — then it auto-launches at 00:00!
                        </p>
                      </div>

                      <div className="mb-3">
                        <div className="mb-1.5 text-[11px] font-black tracking-wider text-cyan-300 uppercase">
                          1. Choose Admin Abuse Event
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-5">
                          {SCHEDULED_ADMIN_ABUSE_OPTIONS.map((opt) => {
                            const selected = cdKind === opt.kind;
                            return (
                              <button
                                key={opt.kind}
                                type="button"
                                onClick={() => {
                                  setCdKind(opt.kind);
                                  setCdTitle(opt.defaultTitle);
                                  setCdDesc(opt.defaultDescription);
                                }}
                                className={`flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-2 text-left text-[11px] font-black transition-colors ${
                                  selected
                                    ? 'border-amber-300 bg-amber-400/20 text-white'
                                    : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
                                }`}
                              >
                                <span className="shrink-0 text-base">{opt.emoji}</span>
                                <span className="leading-tight">{opt.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="mb-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-[11px] font-black tracking-wider text-amber-300 uppercase">
                            2. Headline (Shown Above Countdown)
                          </label>
                          <input
                            type="text"
                            maxLength={80}
                            value={cdTitle}
                            onChange={(e) => setCdTitle(e.target.value)}
                            placeholder="e.g. 🦀 MEGA CRAB RAVE ADMIN ABUSE"
                            className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs font-bold text-white outline-none focus:border-amber-400"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-black tracking-wider text-amber-300 uppercase">
                            3. Description (What Kind Is Coming)
                          </label>
                          <input
                            type="text"
                            maxLength={180}
                            value={cdDesc}
                            onChange={(e) => setCdDesc(e.target.value)}
                            placeholder="e.g. Dancing crabs + disco lights + 1M luck!"
                            className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs font-bold text-white outline-none focus:border-amber-400"
                          />
                        </div>
                      </div>

                      <div className="mb-3">
                        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-black tracking-wider text-emerald-300 uppercase">
                            4. When Should It Start?
                          </span>
                          <div className="flex rounded-xl border border-slate-700 bg-slate-950 p-0.5">
                            <button
                              type="button"
                              onClick={() => setCdMode('delay')}
                              className={`cursor-pointer rounded-lg px-2.5 py-1 text-[10px] font-black ${
                                cdMode === 'delay' ? 'bg-violet-500 text-white' : 'text-slate-400'
                              }`}
                            >
                              Timer (In X Min/Sec)
                            </button>
                            <button
                              type="button"
                              onClick={() => setCdMode('exact')}
                              className={`cursor-pointer rounded-lg px-2.5 py-1 text-[10px] font-black ${
                                cdMode === 'exact' ? 'bg-violet-500 text-white' : 'text-slate-400'
                              }`}
                            >
                              Exact Clock Time
                            </button>
                          </div>
                        </div>

                        {cdMode === 'delay' ? (
                          <div className="space-y-2">
                            <div className="flex flex-wrap gap-1.5">
                              {[
                                { label: '15s', m: '0', s: '15' },
                                { label: '30s', m: '0', s: '30' },
                                { label: '1m', m: '1', s: '0' },
                                { label: '2m', m: '2', s: '0' },
                                { label: '5m', m: '5', s: '0' },
                                { label: '10m', m: '10', s: '0' },
                                { label: '15m', m: '15', s: '0' },
                                { label: '30m', m: '30', s: '0' },
                                { label: '1h', m: '60', s: '0' },
                              ].map((preset) => (
                                <button
                                  key={preset.label}
                                  type="button"
                                  onClick={() => {
                                    setCdMinutes(preset.m);
                                    setCdSeconds(preset.s);
                                  }}
                                  className="min-h-[34px] cursor-pointer rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-black text-slate-200 hover:border-violet-400 hover:text-white"
                                >
                                  {preset.label}
                                </button>
                              ))}
                            </div>
                            <div className="grid grid-cols-3 gap-2">
                              <div>
                                <label className="mb-0.5 block text-[10px] font-bold text-slate-400 uppercase">
                                  Minutes
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  max={1440}
                                  value={cdMinutes}
                                  onChange={(e) => setCdMinutes(e.target.value)}
                                  className="min-h-[38px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs font-black text-white outline-none focus:border-violet-400"
                                />
                              </div>
                              <div>
                                <label className="mb-0.5 block text-[10px] font-bold text-slate-400 uppercase">
                                  Seconds
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  max={59}
                                  value={cdSeconds}
                                  onChange={(e) => setCdSeconds(e.target.value)}
                                  className="min-h-[38px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs font-black text-white outline-none focus:border-violet-400"
                                />
                              </div>
                              <div>
                                <label className="mb-0.5 block text-[10px] font-bold text-slate-400 uppercase">
                                  Lasts (Sec)
                                </label>
                                <input
                                  type="number"
                                  min={15}
                                  max={600}
                                  value={cdEventDuration}
                                  onChange={(e) =>
                                    setCdEventDuration(Math.max(15, Math.min(600, Number(e.target.value) || 60)))
                                  }
                                  className="min-h-[38px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs font-black text-white outline-none focus:border-violet-400"
                                />
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <div>
                              <label className="mb-0.5 block text-[10px] font-bold text-slate-400 uppercase">
                                Exact Date &amp; Time
                              </label>
                              <input
                                type="datetime-local"
                                value={cdExactTime}
                                onChange={(e) => setCdExactTime(e.target.value)}
                                className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs font-black text-white outline-none focus:border-violet-400"
                              />
                            </div>
                            <div>
                              <label className="mb-0.5 block text-[10px] font-bold text-slate-400 uppercase">
                                Event Duration (Seconds)
                              </label>
                              <input
                                type="number"
                                min={15}
                                max={600}
                                value={cdEventDuration}
                                onChange={(e) =>
                                  setCdEventDuration(Math.max(15, Math.min(600, Number(e.target.value) || 60)))
                                }
                                className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs font-black text-white outline-none focus:border-violet-400"
                              />
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="mb-3 rounded-2xl border border-dashed border-amber-400/70 bg-slate-950/90 p-3 text-center">
                        <div className="text-[9px] font-black tracking-widest text-slate-400 uppercase">
                          Preview — What Players Will See
                        </div>
                        <div className="mt-1 text-xs font-black text-amber-200 sm:text-sm">
                          {cdTitle.trim() || selectedOpt.defaultTitle}
                        </div>
                        <div className="mt-0.5 text-[11px] font-semibold text-slate-300">
                          {cdDesc.trim() || selectedOpt.defaultDescription}
                        </div>
                        <div className="mt-1.5 inline-flex items-center gap-2 rounded-xl border border-violet-400/70 bg-violet-950/60 px-3 py-1">
                          <span className="text-[10px] font-black text-violet-200 uppercase">
                            Starts In
                          </span>
                          <span className="font-num text-base font-black text-white">
                            {formatCountdown(previewMs)}
                          </span>
                          <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-slate-950 uppercase">
                            {scope === 'global' ? 'GLOBAL' : 'SERVER'}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleStartCountdown}
                        className="min-h-[44px] w-full cursor-pointer rounded-xl bg-gradient-to-r from-violet-500 via-pink-500 to-amber-400 px-4 py-2.5 text-sm font-black text-slate-950 shadow-lg hover:opacity-95 active:scale-[0.99]"
                      >
                        ⏳ Start Admin Abuse Countdown ({scope === 'global' ? 'GLOBAL' : 'SERVER'})
                      </button>
                    </div>
                  </div>
                );
              })()}

              {/* TAB 2: ANNOUNCEMENTS */}
              {activeTab === 'broadcasts' && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5 sm:p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-black text-white uppercase">
                          Global &amp; Server Announcement
                        </h3>
                        <p className="text-xs text-slate-400">
                          Sends a live top banner to all players in the server or globally.
                        </p>
                      </div>
                      {adminState.announcement && adminState.announcement.expiresAt > nowMs && (
                        <button
                          type="button"
                          onClick={onClearAnnouncement}
                          className="min-h-[38px] cursor-pointer rounded-xl border border-rose-500/60 bg-rose-500/20 px-3 py-1.5 text-xs font-black text-rose-200 hover:bg-rose-500/35"
                        >
                          Clear Live Banner
                        </button>
                      )}
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      <div className="sm:col-span-2">
                        <label className="block text-[10px] font-black text-slate-400 uppercase">
                          Header Label
                        </label>
                        <input
                          type="text"
                          maxLength={32}
                          value={announceTitle}
                          onChange={(e) => setAnnounceTitle(e.target.value)}
                          className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-bold text-white outline-none focus:border-cyan-400"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase">
                          Duration
                        </label>
                        <select
                          value={announceDuration}
                          onChange={(e) => setAnnounceDuration(Number(e.target.value))}
                          className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-bold text-white outline-none focus:border-cyan-400"
                        >
                          <option value={10}>10 Seconds</option>
                          <option value={15}>15 Seconds</option>
                          <option value={30}>30 Seconds</option>
                          <option value={60}>60 Seconds</option>
                        </select>
                      </div>
                    </div>

                    <div className="mt-2.5">
                      <label className="block text-[10px] font-black text-slate-400 uppercase">
                        Announcement Message
                      </label>
                      <textarea
                        rows={3}
                        maxLength={140}
                        value={announceMsg}
                        onChange={(e) => setAnnounceMsg(e.target.value)}
                        placeholder="Type what all players should see..."
                        className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-bold text-white outline-none focus:border-cyan-400"
                      />
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => {
                          const msg = announceMsg.trim();
                          if (!msg) return;
                          onBroadcastAnnouncement({
                            scope: 'global',
                            title: announceTitle.trim() || 'GLOBAL ANNOUNCEMENT',
                            message: msg,
                            durationSec: announceDuration,
                          });
                          setAnnounceMsg('');
                        }}
                        disabled={!announceMsg.trim()}
                        className={`min-h-[44px] cursor-pointer rounded-xl px-4 py-2.5 text-xs font-black transition-colors ${
                          announceMsg.trim()
                            ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                            : 'cursor-not-allowed bg-slate-800 text-slate-500'
                        }`}
                      >
                        🌐 SEND GLOBAL ANNOUNCEMENT
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const msg = announceMsg.trim();
                          if (!msg) return;
                          onBroadcastAnnouncement({
                            scope: 'server',
                            title: announceTitle.trim() || 'SERVER ANNOUNCEMENT',
                            message: msg,
                            durationSec: announceDuration,
                          });
                          setAnnounceMsg('');
                        }}
                        disabled={!announceMsg.trim()}
                        className={`min-h-[44px] cursor-pointer rounded-xl px-4 py-2.5 text-xs font-black transition-colors ${
                          announceMsg.trim()
                            ? 'bg-cyan-400 text-slate-950 hover:bg-cyan-300'
                            : 'cursor-not-allowed bg-slate-800 text-slate-500'
                        }`}
                      >
                        🖥️ SEND SERVER ANNOUNCEMENT
                      </button>
                    </div>
                  </div>

                  {/* Quick Presets */}
                  <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-3.5 sm:p-4">
                    <h4 className="text-xs font-black text-slate-300 uppercase">
                      Instant Admin Broadcast Presets
                    </h4>
                    <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {ANNOUNCEMENT_PRESETS.map((preset) => (
                        <button
                          key={preset.message}
                          type="button"
                          onClick={() =>
                            onBroadcastAnnouncement({
                              scope: preset.scope,
                              title: preset.title,
                              message: preset.message,
                              durationSec: announceDuration,
                            })
                          }
                          className="cursor-pointer rounded-xl border border-slate-700 bg-slate-950/90 p-3 text-left transition-colors hover:border-amber-400 active:scale-[0.99]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`rounded px-1.5 py-0.5 text-[9px] font-black uppercase ${
                                preset.scope === 'global'
                                  ? 'bg-amber-400 text-slate-950'
                                  : 'bg-cyan-400 text-slate-950'
                              }`}
                            >
                              {preset.scope}
                            </span>
                            <span className="text-[10px] font-black text-slate-400">
                              Tap to Send
                            </span>
                          </div>
                          <div className="mt-1 text-xs font-bold text-white">{preset.message}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Recent History */}
                  {announcementHistory.length > 0 && (
                    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-3.5">
                      <div className="text-[11px] font-black text-slate-400 uppercase">
                        Recent Broadcasts
                      </div>
                      <div className="mt-2 space-y-1.5">
                        {announcementHistory.slice(0, 5).map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-2 text-xs"
                          >
                            <div className="min-w-0 truncate text-slate-200">
                              <span
                                className={`mr-2 rounded px-1.5 py-0.5 text-[9px] font-black uppercase ${
                                  item.scope === 'global'
                                    ? 'bg-amber-400 text-slate-950'
                                    : 'bg-cyan-400 text-slate-950'
                                }`}
                              >
                                {item.scope}
                              </span>
                              {item.message}
                            </div>
                            <span className="font-num shrink-0 text-[10px] text-slate-500">
                              {new Date(item.createdAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: ADMIN ABUSE TREADMILL (2M SPEED) */}
              {activeTab === 'treadmill' && (
                <div className="space-y-4">
                  <div className="rounded-2xl border-2 border-rose-500/80 bg-gradient-to-br from-rose-950/75 via-slate-900 to-slate-950 p-4 sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <span className="rounded-lg bg-rose-500 px-2 py-0.5 text-[10px] font-black tracking-wider text-white uppercase">
                          Admin Exclusive
                        </span>
                        <h3 className="mt-2 text-lg font-black text-white sm:text-xl">
                          {ADMIN_ABUSE_TREADMILL.name}
                        </h3>
                        <p className="mt-1 text-xs text-slate-300">
                          Massive blazing crimson treadmill in the 3D Hub that awards{' '}
                          <span className="font-num font-black text-amber-300">
                            +{formatNumber(ADMIN_ABUSE_TREADMILL.speedPerTick)} (2,000,000) Speed
                          </span>{' '}
                          per tick! Spawn it for People, Server, or Global.
                        </p>
                      </div>

                      <div
                        className={`rounded-xl border px-3 py-1.5 text-xs font-black uppercase ${
                          adminState.adminAbuseTreadmillSpawned
                            ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                            : 'border-slate-700 bg-slate-900 text-slate-400'
                        }`}
                      >
                        {adminState.adminAbuseTreadmillSpawned
                          ? `LIVE · ${SCOPE_LABELS[adminState.adminAbuseTreadmillScope]}`
                          : 'NOT SPAWNED'}
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <button
                        type="button"
                        onClick={() => onSpawnAdminTreadmill('people', selectedPeople)}
                        className="min-h-[44px] cursor-pointer rounded-xl bg-emerald-400 px-3 py-2.5 text-xs font-black text-slate-950 hover:bg-emerald-300"
                      >
                        👥 People ({selectedPeople.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => onSpawnAdminTreadmill('server', [])}
                        className="min-h-[44px] cursor-pointer rounded-xl bg-cyan-400 px-3 py-2.5 text-xs font-black text-slate-950 hover:bg-cyan-300"
                      >
                        🖥️ This Server
                      </button>
                      <button
                        type="button"
                        onClick={() => onSpawnAdminTreadmill('global', [])}
                        className="min-h-[44px] cursor-pointer rounded-xl bg-amber-400 px-3 py-2.5 text-xs font-black text-slate-950 hover:bg-amber-300"
                      >
                        🌐 Global (All)
                      </button>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (!adminState.adminAbuseTreadmillSpawned) {
                            onSpawnAdminTreadmill(scope, activeTargets);
                          }
                          onTeleportAdminTreadmill();
                          onClose();
                        }}
                        className="min-h-[44px] cursor-pointer rounded-xl border border-amber-300/70 bg-rose-500 px-4 py-2.5 text-xs font-black text-white hover:bg-rose-400"
                      >
                        ⚡ Spawn &amp; Teleport onto 2M Treadmill
                      </button>
                      {adminState.adminAbuseTreadmillSpawned && (
                        <button
                          type="button"
                          onClick={onDespawnAdminTreadmill}
                          className="min-h-[44px] cursor-pointer rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-black text-slate-200 hover:bg-slate-800"
                        >
                          Despawn Treadmill
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: GEMS, WINS, SPEED & UNLOCKS */}
              {activeTab === 'economy' && (
                <div className="space-y-4">
                  {/* Currency Granting Grid */}
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {/* Gems */}
                    <div className="rounded-2xl border border-pink-500/40 bg-slate-900/90 p-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-pink-300 uppercase">
                          💎 Gems Control
                        </span>
                        <span className="font-num text-xs font-black text-white">
                          {formatNumber(save.gems)}
                        </span>
                      </div>
                      <div className="mt-2 grid grid-cols-4 gap-1.5">
                        {[100, 1000, 100_000, 1_000_000].map((amt) => (
                          <button
                            key={amt}
                            type="button"
                            onClick={() => onModifyCurrency('gems', 'add', amt, scope, activeTargets)}
                            className="font-num min-h-[36px] cursor-pointer rounded-lg border border-pink-400/50 bg-pink-500/20 px-1 py-1 text-[11px] font-black text-pink-200 hover:bg-pink-500/35"
                          >
                            +{formatNumber(amt)}
                          </button>
                        ))}
                      </div>
                      <div className="mt-2 flex gap-1.5">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={customGems}
                          onChange={(e) => setCustomGems(e.target.value)}
                          className="font-num min-h-[40px] w-full min-w-0 rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm font-bold text-white outline-none focus:border-pink-400"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            onModifyCurrency('gems', 'add', parseAmount(customGems), scope, activeTargets)
                          }
                          className="min-h-[40px] shrink-0 cursor-pointer rounded-xl bg-pink-400 px-3 text-xs font-black text-slate-950"
                        >
                          Give
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onModifyCurrency('gems', 'set', parseAmount(customGems), scope, activeTargets)
                          }
                          className="min-h-[40px] shrink-0 cursor-pointer rounded-xl border border-slate-700 bg-slate-800 px-3 text-xs font-black text-slate-200"
                        >
                          Set
                        </button>
                      </div>
                    </div>

                    {/* Wins */}
                    <div className="rounded-2xl border border-amber-400/40 bg-slate-900/90 p-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-amber-300 uppercase">
                          🏆 Wins Control
                        </span>
                        <span className="font-num text-xs font-black text-white">
                          {formatNumber(save.wins)}
                        </span>
                      </div>
                      <div className="mt-2 grid grid-cols-4 gap-1.5">
                        {[25, 250, 5000, 12_000_000].map((amt) => (
                          <button
                            key={amt}
                            type="button"
                            onClick={() => onModifyCurrency('wins', 'add', amt, scope, activeTargets)}
                            className="font-num min-h-[36px] cursor-pointer rounded-lg border border-amber-400/50 bg-amber-500/20 px-1 py-1 text-[11px] font-black text-amber-200 hover:bg-amber-500/35"
                          >
                            +{formatNumber(amt)}
                          </button>
                        ))}
                      </div>
                      <div className="mt-2 flex gap-1.5">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={customWins}
                          onChange={(e) => setCustomWins(e.target.value)}
                          className="font-num min-h-[40px] w-full min-w-0 rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm font-bold text-white outline-none focus:border-amber-400"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            onModifyCurrency('wins', 'add', parseAmount(customWins), scope, activeTargets)
                          }
                          className="min-h-[40px] shrink-0 cursor-pointer rounded-xl bg-amber-400 px-3 text-xs font-black text-slate-950"
                        >
                          Give
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onModifyCurrency('wins', 'set', parseAmount(customWins), scope, activeTargets)
                          }
                          className="min-h-[40px] shrink-0 cursor-pointer rounded-xl border border-slate-700 bg-slate-800 px-3 text-xs font-black text-slate-200"
                        >
                          Set
                        </button>
                      </div>
                    </div>

                    {/* Speed */}
                    <div className="rounded-2xl border border-cyan-400/40 bg-slate-900/90 p-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-cyan-300 uppercase">
                          ⚡ Speed Control
                        </span>
                        <span className="font-num text-xs font-black text-white">
                          {formatNumber(save.speed)}
                        </span>
                      </div>
                      <div className="mt-2 grid grid-cols-4 gap-1.5">
                        {[10_000, 2_000_000, 100_000_000, 1_000_000_000].map((amt) => (
                          <button
                            key={amt}
                            type="button"
                            onClick={() => onModifyCurrency('speed', 'add', amt, scope, activeTargets)}
                            className="font-num min-h-[36px] cursor-pointer rounded-lg border border-cyan-400/50 bg-cyan-500/20 px-1 py-1 text-[11px] font-black text-cyan-200 hover:bg-cyan-500/35"
                          >
                            +{formatNumber(amt)}
                          </button>
                        ))}
                      </div>
                      <div className="mt-2 flex gap-1.5">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={customSpeed}
                          onChange={(e) => setCustomSpeed(e.target.value)}
                          className="font-num min-h-[40px] w-full min-w-0 rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm font-bold text-white outline-none focus:border-cyan-400"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            onModifyCurrency('speed', 'add', parseAmount(customSpeed), scope, activeTargets)
                          }
                          className="min-h-[40px] shrink-0 cursor-pointer rounded-xl bg-cyan-400 px-3 text-xs font-black text-slate-950"
                        >
                          Give
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onModifyCurrency('speed', 'set', parseAmount(customSpeed), scope, activeTargets)
                          }
                          className="min-h-[40px] shrink-0 cursor-pointer rounded-xl border border-slate-700 bg-slate-800 px-3 text-xs font-black text-slate-200"
                        >
                          Set
                        </button>
                      </div>
                    </div>

                    {/* Rebirths */}
                    <div className="rounded-2xl border border-purple-400/40 bg-slate-900/90 p-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-purple-300 uppercase">
                          🔄 Rebirths Control
                        </span>
                        <span className="font-num text-xs font-black text-white">
                          {formatNumber(save.rebirths)}
                        </span>
                      </div>
                      <div className="mt-2 grid grid-cols-4 gap-1.5">
                        {[1, 5, 10, 50].map((amt) => (
                          <button
                            key={amt}
                            type="button"
                            onClick={() =>
                              onModifyCurrency('rebirths', 'add', amt, scope, activeTargets)
                            }
                            className="font-num min-h-[36px] cursor-pointer rounded-lg border border-purple-400/50 bg-purple-500/20 px-1 py-1 text-[11px] font-black text-purple-200 hover:bg-purple-500/35"
                          >
                            +{amt}
                          </button>
                        ))}
                      </div>
                      <div className="mt-2 flex gap-1.5">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={customRebirths}
                          onChange={(e) => setCustomRebirths(e.target.value)}
                          className="font-num min-h-[40px] w-full min-w-0 rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm font-bold text-white outline-none focus:border-purple-400"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            onModifyCurrency(
                              'rebirths',
                              'add',
                              parseAmount(customRebirths),
                              scope,
                              activeTargets,
                            )
                          }
                          className="min-h-[40px] shrink-0 cursor-pointer rounded-xl bg-purple-400 px-3 text-xs font-black text-slate-950"
                        >
                          Give
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onModifyCurrency(
                              'rebirths',
                              'set',
                              parseAmount(customRebirths),
                              scope,
                              activeTargets,
                            )
                          }
                          className="min-h-[40px] shrink-0 cursor-pointer rounded-xl border border-slate-700 bg-slate-800 px-3 text-xs font-black text-slate-200"
                        >
                          Set
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Care Package & Cooldowns */}
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={onGrantCarePackage}
                      className="min-h-[54px] cursor-pointer rounded-2xl border border-amber-300/60 bg-gradient-to-r from-amber-500/20 to-pink-500/20 px-4 py-3 text-left transition-colors hover:border-amber-300"
                    >
                      <div className="text-xs font-black text-amber-300 uppercase">
                        🎁 Admin Care Package
                      </div>
                      <div className="mt-0.5 text-[11px] font-bold text-slate-200">
                        +1B Speed · +100K Wins · +1M Gems · Omega 12M &amp; Quantum ESC
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={onClearCooldowns}
                      className="min-h-[54px] cursor-pointer rounded-2xl border border-emerald-300/60 bg-emerald-500/15 px-4 py-3 text-left transition-colors hover:border-emerald-300"
                    >
                      <div className="text-xs font-black text-emerald-300 uppercase">
                        ⏱️ Clear All Cooldowns
                      </div>
                      <div className="mt-0.5 text-[11px] font-bold text-slate-200">
                        Makes Hourly Free Wins &amp; Today&apos;s Daily Gift ready now
                      </div>
                    </button>
                  </div>

                  {/* What Things Unlock (Synced to All New Features!) */}
                  <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5 sm:p-4">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <h4 className="text-xs font-black text-white uppercase">
                          Unlock Anything Instantly
                        </h4>
                        <p className="text-[11px] text-slate-400">
                          Worlds {save.unlockedWorlds.length}/3 · Treadmills{' '}
                          {save.unlockedTreadmills.length}/{totalTreadmills} · Sounds{' '}
                          {unlockedSoundCount}/{SOUND_PACKS.length} · Passes {unlockedPassCount}/
                          {GEM_SHOP_PASSES.filter((p) => p.category === 'pass').length}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onUnlockCategory('all')}
                        className="min-h-[42px] cursor-pointer rounded-xl bg-emerald-400 px-4 py-2 text-xs font-black text-slate-950 hover:bg-emerald-300"
                      >
                        🔓 UNLOCK EVERYTHING
                      </button>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                      <button
                        type="button"
                        onClick={() => onUnlockCategory('worlds')}
                        className="min-h-[40px] cursor-pointer rounded-xl border border-slate-700 bg-slate-950 px-2 py-2 text-xs font-black text-sky-300 hover:border-sky-400"
                      >
                        All 3 Worlds
                      </button>
                      <button
                        type="button"
                        onClick={() => onUnlockCategory('treadmills')}
                        className="min-h-[40px] cursor-pointer rounded-xl border border-slate-700 bg-slate-950 px-2 py-2 text-xs font-black text-amber-300 hover:border-amber-400"
                      >
                        All {totalTreadmills} Treadmills
                      </button>
                      <button
                        type="button"
                        onClick={() => onUnlockCategory('stages')}
                        className="min-h-[40px] cursor-pointer rounded-xl border border-slate-700 bg-slate-950 px-2 py-2 text-xs font-black text-purple-300 hover:border-purple-400"
                      >
                        Clear All {STAGES_PER_WORLD} Stages
                      </button>
                      <button
                        type="button"
                        onClick={() => onUnlockCategory('speedShop')}
                        className="min-h-[40px] cursor-pointer rounded-xl border border-slate-700 bg-slate-950 px-2 py-2 text-xs font-black text-cyan-300 hover:border-cyan-400"
                      >
                        Max Speed Shop
                      </button>
                      <button
                        type="button"
                        onClick={() => onUnlockCategory('winsShop')}
                        className="min-h-[40px] cursor-pointer rounded-xl border border-slate-700 bg-slate-950 px-2 py-2 text-xs font-black text-emerald-300 hover:border-emerald-400"
                      >
                        Max Wins Shop
                      </button>
                      <button
                        type="button"
                        onClick={() => onUnlockCategory('sounds')}
                        className="min-h-[40px] cursor-pointer rounded-xl border border-slate-700 bg-slate-950 px-2 py-2 text-xs font-black text-violet-300 hover:border-violet-400"
                      >
                        13 Sound Packs
                      </button>
                      <button
                        type="button"
                        onClick={() => onUnlockCategory('cosmetics')}
                        className="min-h-[40px] cursor-pointer rounded-xl border border-slate-700 bg-slate-950 px-2 py-2 text-xs font-black text-pink-300 hover:border-pink-400"
                      >
                        Trails/Auras/Skins ({unlockedTrailCount}/{TRAILS_CATALOG.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => onUnlockCategory('passes')}
                        className="min-h-[40px] cursor-pointer rounded-xl border border-slate-700 bg-slate-950 px-2 py-2 text-xs font-black text-yellow-300 hover:border-yellow-400"
                      >
                        All Passes &amp; Hammer
                      </button>
                      <button
                        type="button"
                        onClick={() => onUnlockCategory('items')}
                        className="min-h-[40px] cursor-pointer rounded-xl border border-slate-700 bg-slate-950 px-2 py-2 text-xs font-black text-lime-300 hover:border-lime-400"
                      >
                        Drop Omega Gear Pack
                      </button>
                    </div>
                    <div className="mt-2 text-[10px] font-bold text-slate-500">
                      Auras: {unlockedAuraCount}/{AURAS_CATALOG.length} · Mill Skins:{' '}
                      {unlockedSkinCount}/{TREADMILL_SKINS.length} · Avatars: {unlockedAvatarCount}/
                      {AVATAR_SKINS.length}
                    </div>
                  </div>

                  {/* Spawn Any Pet */}
                  <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5 sm:p-4">
                    <h4 className="text-xs font-black text-white uppercase">
                      Spawn Any Pet Directly ({save.ownedPets.length} Owned)
                    </h4>
                    <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                      {petList.map((pet) => (
                        <button
                          key={pet.id}
                          type="button"
                          onClick={() => onSpawnPet(pet.id)}
                          className="min-h-[52px] cursor-pointer rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-left transition-colors hover:border-amber-400 active:scale-[0.98]"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate text-xs font-black text-white">
                              {pet.name}
                            </span>
                            <span className="font-num shrink-0 text-[10px] font-black text-cyan-300">
                              {pet.speedMultiplier}x
                            </span>
                          </div>
                          <div className="mt-0.5 text-[10px] font-bold text-slate-400">
                            {pet.rarity} · Tap to Spawn
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 5: PLAYERS, POWERS & STAGE WARP */}
              {activeTab === 'world' && (
                <div className="space-y-4">
                  {/* Admin Powers */}
                  <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5 sm:p-4">
                    <h3 className="text-xs font-black text-white uppercase">
                      Admin Player Modifiers
                    </h3>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                      <button
                        type="button"
                        onClick={onToggleGodMode}
                        className={`min-h-[44px] cursor-pointer rounded-xl border px-3 py-2 text-xs font-black ${
                          adminState.godMode
                            ? 'border-emerald-300 bg-emerald-400 text-slate-950'
                            : 'border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800'
                        }`}
                      >
                        🛡️ God Mode: {adminState.godMode ? 'ON' : 'OFF'}
                      </button>

                      <button
                        type="button"
                        onClick={onToggleAutoCatch}
                        className={`min-h-[44px] cursor-pointer rounded-xl border px-3 py-2 text-xs font-black ${
                          adminState.autoCatchEvents
                            ? 'border-pink-300 bg-pink-400 text-slate-950'
                            : 'border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800'
                        }`}
                      >
                        🧲 Auto-Catch: {adminState.autoCatchEvents ? 'ON' : 'OFF'}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onForceStageWin();
                          onClose();
                        }}
                        className="min-h-[44px] cursor-pointer rounded-xl bg-amber-400 px-3 py-2 text-xs font-black text-slate-950 hover:bg-amber-300"
                      >
                        🏆 Instant Win Stage
                      </button>

                      <button
                        type="button"
                        onClick={onClearChaosEffects}
                        className="min-h-[44px] cursor-pointer rounded-xl border border-fuchsia-400/60 bg-fuchsia-500/20 px-3 py-2 text-xs font-black text-fuchsia-200 hover:bg-fuchsia-500/35"
                      >
                        🎭 Clear Chaos ({activeChaosCount})
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2">
                        <span className="text-[11px] font-black text-slate-300">Jump:</span>
                        <div className="flex gap-1">
                          {[1, 1.5, 2, 3].map((mult) => (
                            <button
                              key={mult}
                              type="button"
                              onClick={() => onSetSuperJump(mult)}
                              className={`font-num min-h-[34px] cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-black ${
                                adminState.superJumpMult === mult
                                  ? 'bg-cyan-400 text-slate-950'
                                  : 'bg-slate-800 text-slate-300'
                              }`}
                            >
                              {mult}x
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2">
                        <span className="text-[11px] font-black text-slate-300">Walk Speed:</span>
                        <div className="flex gap-1">
                          {[1, 2, 4, 8].map((mult) => (
                            <button
                              key={mult}
                              type="button"
                              onClick={() => onSetWalkSpeedMult(mult)}
                              className={`font-num min-h-[34px] cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-black ${
                                adminState.walkSpeedMult === mult
                                  ? 'bg-emerald-400 text-slate-950'
                                  : 'bg-slate-800 text-slate-300'
                              }`}
                            >
                              {mult}x
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5">
                      <span className="text-[11px] font-black text-slate-300">Size:</span>
                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            [0.55, 'Tiny'],
                            [1, 'Normal'],
                            [1.8, 'Giant'],
                            [2.6, 'Titan'],
                          ] as const
                        ).map(([scale, label]) => (
                          <button
                            key={label}
                            type="button"
                            onClick={() => onSetPlayerScale(scale)}
                            className={`min-h-[34px] cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-black ${
                              Math.abs((adminState.playerScale || 1) - scale) < 0.05
                                ? 'bg-purple-400 text-slate-950'
                                : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onSpawnOrbWave();
                          onClose();
                        }}
                        className="min-h-[36px] cursor-pointer rounded-lg bg-cyan-400 px-3 py-1 text-[11px] font-black text-slate-950 hover:bg-cyan-300"
                      >
                        ⚡ Respawn Orbs
                      </button>
                    </div>
                  </div>

                  {/* World & Stage Warp */}
                  <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5 sm:p-4">
                    <h4 className="text-xs font-black text-white uppercase">
                      Teleport / Warp to Any World &amp; Stage
                    </h4>
                    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <select
                        value={warpWorld}
                        onChange={(e) => setWarpWorld(e.target.value as WorldId)}
                        className="min-h-[42px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-bold text-white outline-none focus:border-cyan-400"
                      >
                        {WORLD_LIST.map((w) => (
                          <option key={w.id} value={w.id}>
                            World {w.index}: {w.name}
                          </option>
                        ))}
                      </select>

                      <select
                        value={warpStageNum}
                        onChange={(e) => setWarpStageNum(Number(e.target.value))}
                        className="font-num min-h-[42px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-bold text-white outline-none focus:border-cyan-400"
                      >
                        {Array.from({ length: STAGES_PER_WORLD }, (_, i) => i + 1).map((num) => (
                          <option key={num} value={num}>
                            Stage {num}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => {
                          onWarpStage(warpWorld, warpStageNum);
                          onClose();
                        }}
                        className="min-h-[42px] cursor-pointer rounded-xl bg-cyan-400 px-4 py-2 text-xs font-black text-slate-950 hover:bg-cyan-300"
                      >
                        WARP NOW
                      </button>
                    </div>
                  </div>

                  {/* Drop Gifts to Target People */}
                  <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5 sm:p-4">
                    <h4 className="text-xs font-black text-white uppercase">
                      Quick Gift Drop ({SCOPE_LABELS[scope]})
                    </h4>
                    <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <button
                        type="button"
                        onClick={() => onModifyCurrency('gems', 'add', 5000, scope, activeTargets)}
                        className="min-h-[42px] cursor-pointer rounded-xl bg-pink-400 px-3 py-2 text-xs font-black text-slate-950 hover:bg-pink-300"
                      >
                        +5,000 💎 Gems
                      </button>
                      <button
                        type="button"
                        onClick={() => onModifyCurrency('wins', 'add', 500, scope, activeTargets)}
                        className="min-h-[42px] cursor-pointer rounded-xl bg-amber-400 px-3 py-2 text-xs font-black text-slate-950 hover:bg-amber-300"
                      >
                        +500 🏆 Wins
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onModifyCurrency('speed', 'add', 2_000_000, scope, activeTargets)
                        }
                        className="min-h-[42px] cursor-pointer rounded-xl bg-cyan-400 px-3 py-2 text-xs font-black text-slate-950 hover:bg-cyan-300"
                      >
                        +2M ⚡ Speed
                      </button>
                    </div>
                  </div>

                  {/* Danger Zone */}
                  <div className="rounded-2xl border border-rose-500/40 bg-rose-950/25 p-3.5 sm:p-4">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <div className="text-xs font-black text-rose-300 uppercase">
                          Reset Local Save Data
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Clears speed, wins, gems, pets, and stage progress back to defaults.
                        </div>
                      </div>
                      {!confirmReset ? (
                        <button
                          type="button"
                          onClick={() => setConfirmReset(true)}
                          className="min-h-[40px] cursor-pointer rounded-xl border border-rose-500/60 bg-rose-500/20 px-4 py-2 text-xs font-black text-rose-200 hover:bg-rose-500/40"
                        >
                          Reset Save
                        </button>
                      ) : (
                        <div className="grid grid-cols-2 gap-2 sm:flex">
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmReset(false);
                              onResetSave();
                            }}
                            className="min-h-[40px] cursor-pointer rounded-xl bg-rose-500 px-3.5 py-2 text-xs font-black text-white hover:bg-rose-400"
                          >
                            Confirm Wipe
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmReset(false)}
                            className="min-h-[40px] cursor-pointer rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-black text-slate-300"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
