import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { AdminPanelModal, type AdminTab, type AdminUnlockCategory } from './components/AdminPanelModal';
import { BottomSpeedBar } from './components/BottomSpeedBar';
import { ChatAndMenu } from './components/ChatAndMenu';
import { GameModals } from './components/GameModals';
import { MobileControls } from './components/MobileControls';
import { TitleOverlay } from './components/TitleOverlay';
import {
  auth,
  isVerifiedOwnerAdmin,
  publishAdminWorldStateToFirestore,
  signInWithGoogle,
  signOutGoogle,
  subscribeToAdminWorldState,
} from './firebase';
import {
  ADMIN_ABUSE_TREADMILL,
  ADMIN_EVENT_DEFINITIONS,
  ADMIN_OWNER_EMAIL,
  AURAS_CATALOG,
  AVATAR_SKINS,
  BASE_SPEED,
  computeDerivedStats,
  DEFAULT_MILLION_LUCK,
  formatCountdown,
  formatNumber,
  GAMEPLAY_QUEST_DEFINITIONS,
  GEM_SHOP_PASSES,
  getDailyStreakRewardPayout,
  getEffectiveDailyStreak,
  getGameplayQuestPayout,
  getGameplayQuestProgress,
  getHourlyFreeWinPayout,
  getItemCost,
  getItemEffectiveBoostPct,
  getLocalDateKey,
  getMaxEquippedPets,
  getPetSellReward,
  getQuestProgress,
  getRebirthRequirement,
  getStageKey,
  HOURLY_WIN_COOLDOWN_MS,
  ITEMS_CATALOG,
  MAX_EQUIPPED_ITEMS,
  PETS,
  QUEST_DEFINITIONS,
  rollDay8SurprisePet,
  rollEgg,
  SCHEDULED_ADMIN_ABUSE_OPTIONS,
  SOUND_PACKS,
  SPEED_SHOP_ITEMS,
  STAGES_PER_WORLD,
  TOY_HAMMER_GEM_COST,
  TRAILS_CATALOG,
  TREADMILL_SKINS,
  TREADMILL_TIERS,
  WINS_SHOP_ITEMS,
  WORLDS,
} from './game/catalog';
import { soundEngine } from './game/audio';
import { GameEngine } from './game/GameEngine';
import { createDefaultSave, loadSaveData, normalizeDailySave, saveGameData } from './game/storage';
import type { TreadmillZone } from './game/worldBuilder';
import type {
  AdminAbuseCountdown,
  AdminAnnouncement,
  AdminEventId,
  AdminScope,
  AdminWorldState,
  AvatarSkinId,
  EggDefinition,
  GameScreen,
  HudTelemetry,
  ModalTab,
  PetDefinition,
  PlayerSaveData,
  ScheduledAdminAbuseKind,
  SoundPackId,
  StepPopup,
  TikfinityEffectId,
  TreadmillSkinId,
  VictorySummary,
  WorldId,
} from './game/types';

const ADMIN_WORLD_STORAGE_KEY = 'keyboard_escape_admin_state_v2';
const ADMIN_BUS_NAME = 'keyboard_escape_admin_bus';

function createDefaultAdminWorldState(): AdminWorldState {
  return {
    adminAbuseTreadmillSpawned: false,
    adminAbuseTreadmillScope: 'server',
    adminAbuseTreadmillTargets: [],
    adminAbuseTreadmillBy: 'Admin',
    activeEvent: null,
    scheduledCountdown: null,
    winBoostMult: 1,
    winBoostScope: 'server',
    winBoostEndsAt: 0,
    luckBoostMult: 1,
    luckBoostScope: 'server',
    luckBoostEndsAt: 0,
    announcement: null,
    godMode: false,
    superJumpMult: 1,
    playerScale: 1,
    walkSpeedMult: 1,
    autoCatchEvents: false,
  };
}

function loadAdminWorldState(): AdminWorldState {
  try {
    const raw = localStorage.getItem(ADMIN_WORLD_STORAGE_KEY);
    if (!raw) return createDefaultAdminWorldState();
    const parsed = JSON.parse(raw) as Partial<AdminWorldState>;
    const now = Date.now();
    const def = createDefaultAdminWorldState();
    const winActive = Boolean(
      typeof parsed.winBoostMult === 'number' &&
        parsed.winBoostMult > 1 &&
        typeof parsed.winBoostEndsAt === 'number' &&
        parsed.winBoostEndsAt > now,
    );
    const luckActive = Boolean(
      typeof parsed.luckBoostMult === 'number' &&
        parsed.luckBoostMult > 1 &&
        typeof parsed.luckBoostEndsAt === 'number' &&
        parsed.luckBoostEndsAt > now,
    );
    return {
      ...def,
      ...parsed,
      activeEvent: parsed.activeEvent && parsed.activeEvent.endsAt > now ? parsed.activeEvent : null,
      scheduledCountdown:
        parsed.scheduledCountdown && parsed.scheduledCountdown.startsAt > now
          ? parsed.scheduledCountdown
          : null,
      winBoostMult: winActive ? (parsed.winBoostMult ?? 1) : 1,
      winBoostEndsAt: winActive ? (parsed.winBoostEndsAt ?? 0) : 0,
      luckBoostMult: luckActive ? (parsed.luckBoostMult ?? 1) : 1,
      luckBoostEndsAt: luckActive ? (parsed.luckBoostEndsAt ?? 0) : 0,
      announcement:
        parsed.announcement && parsed.announcement.expiresAt > now ? parsed.announcement : null,
    };
  } catch {
    return createDefaultAdminWorldState();
  }
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const popupIdRef = useRef(0);

  const [save, setSave] = useState<PlayerSaveData>(() => loadSaveData());
  const saveRef = useRef(save);
  saveRef.current = save;

  const [authUser, setAuthUser] = useState<User | null>(null);
  const isOwnerAdmin = isVerifiedOwnerAdmin(authUser);
  const isOwnerAdminRef = useRef(isOwnerAdmin);
  isOwnerAdminRef.current = isOwnerAdmin;
  const authEmail = authUser?.email ?? null;

  const [adminState, setAdminState] = useState<AdminWorldState>(() => loadAdminWorldState());
  const adminStateRef = useRef(adminState);
  adminStateRef.current = adminState;
  const adminChannelRef = useRef<BroadcastChannel | null>(null);
  const [announcementHistory, setAnnouncementHistory] = useState<AdminAnnouncement[]>([]);
  const [dismissedAnnouncementId, setDismissedAnnouncementId] = useState<string | null>(null);
  const [cloudSyncOk, setCloudSyncOk] = useState(true);
  const seenAnnouncementKeysRef = useRef<Set<string>>(new Set());
  const firedCountdownIdsRef = useRef<Set<string>>(new Set());

  const [screen, setScreen] = useState<GameScreen>('title');
  const [activeModal, setActiveModal] = useState<ModalTab>(null);
  const [adminInitialTab, setAdminInitialTab] = useState<AdminTab>('events');
  const [lockedTreadmillPrompt, setLockedTreadmillPrompt] = useState<TreadmillZone | null>(null);
  const [popups, setPopups] = useState<StepPopup[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [victorySummary, setVictorySummary] = useState<VictorySummary | null>(null);
  const [continueChainMult, setContinueChainMult] = useState(1);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const versusPrizeRef = useRef<{ winPrize: number; gemPrize: number }>({ winPrize: 5, gemPrize: 12 });

  const initialStats = useMemo(() => computeDerivedStats(save), [save]);
  const [hud, setHud] = useState<HudTelemetry>({
    speed: save.speed,
    wins: save.wins,
    gems: save.gems,
    rebirths: save.rebirths,
    stepGain: initialStats.stepGain,
    stageNumber: save.currentStage,
    stageTotal: STAGES_PER_WORLD,
    stageName: 'QWERTY Warmup',
    stageTier: save.currentStage >= 9 ? 'Very Hard' : 'Easy',
    stageWinReward: initialStats.winsPerStageClear,
    stageProgress: 0,
    runTime: 0,
    isSprinting: false,
    lastKey: null,
    shieldReady: initialStats.hasLaserShield,
    speedRatePerSec: 0,
    onTreadmillMult: 0,
    continueMult: 1,
  });

  const isTouchDevice = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  }, []);

  const showTouchControls =
    save.touchControlsMode === 'on' || (save.touchControlsMode === 'auto' && isTouchDevice);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2400);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Push to 3D engine immediately & debounce localStorage writes so steps never stutter gameplay
  useEffect(() => {
    engineRef.current?.updateSave(save);
    const timer = window.setTimeout(() => {
      saveGameData(saveRef.current);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [save]);

  useEffect(() => {
    const flushSave = () => saveGameData(saveRef.current);
    window.addEventListener('beforeunload', flushSave);
    document.addEventListener('visibilitychange', flushSave);
    return () => {
      window.removeEventListener('beforeunload', flushSave);
      document.removeEventListener('visibilitychange', flushSave);
      flushSave();
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setContinueMult(continueChainMult);
  }, [continueChainMult]);

  useEffect(() => {
    engineRef.current?.setOwnerAdmin(isOwnerAdmin);
  }, [isOwnerAdmin]);

  // Firebase Auth listener for verified owner admin check
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
    });
    return unsub;
  }, []);

  // Persist admin world state & push to 3D engine + Firestore when owner broadcasts
  const updateAdminWorldState = useCallback(
    (updater: (prev: AdminWorldState) => AdminWorldState, broadcast = true) => {
      const next = updater(adminStateRef.current);
      if (next.announcement) {
        seenAnnouncementKeysRef.current.add(next.announcement.id);
        seenAnnouncementKeysRef.current.add(`${next.announcement.expiresAt}|${next.announcement.message}`);
      }
      adminStateRef.current = next;
      setAdminState(next);
      try {
        localStorage.setItem(ADMIN_WORLD_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      engineRef.current?.setAdminWorldState(next);
      if (broadcast && adminChannelRef.current) {
        adminChannelRef.current.postMessage({ type: 'ADMIN_STATE', payload: next });
      }
      if (broadcast && isOwnerAdminRef.current) {
        void publishAdminWorldStateToFirestore(next).then((res) => {
          setCloudSyncOk(res.ok);
        });
      }
    },
    [],
  );

  useEffect(() => {
    engineRef.current?.setAdminWorldState(adminState);
  }, [adminState]);

  // Firestore real-time subscription so all players receive Global Admin Events, Boosts & Announcements
  useEffect(() => {
    const unsub = subscribeToAdminWorldState(
      (patch) => {
        setCloudSyncOk(true);
        const next: AdminWorldState = { ...adminStateRef.current, ...patch };
        adminStateRef.current = next;
        setAdminState(next);
        engineRef.current?.setAdminWorldState(next);
        if (patch.announcement) {
          const incomingAnn = patch.announcement;
          const dedupeKey = `${incomingAnn.expiresAt}|${incomingAnn.message}`;
          const isNew =
            !seenAnnouncementKeysRef.current.has(incomingAnn.id) &&
            !seenAnnouncementKeysRef.current.has(dedupeKey);
          if (isNew) {
            seenAnnouncementKeysRef.current.add(incomingAnn.id);
            seenAnnouncementKeysRef.current.add(dedupeKey);
            soundEngine.playAdminBroadcast(incomingAnn.scope === 'global');
            setAnnouncementHistory((prev) => {
              if (
                prev.some(
                  (a) =>
                    a.id === incomingAnn.id ||
                    (a.expiresAt === incomingAnn.expiresAt && a.message === incomingAnn.message),
                )
              ) {
                return prev;
              }
              return [incomingAnn, ...prev].slice(0, 12);
            });
          }
        }
      },
      () => {
        setCloudSyncOk(false);
      },
    );
    return unsub;
  }, []);

  // Cross-tab BroadcastChannel sync for Global/Server Announcements, Events & Drops
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel(ADMIN_BUS_NAME);
    adminChannelRef.current = channel;
    channel.onmessage = (event: MessageEvent) => {
      const msg = event.data;
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'ADMIN_STATE' && msg.payload) {
        const incoming = msg.payload as AdminWorldState;
        setAdminState(incoming);
        engineRef.current?.setAdminWorldState(incoming);
        if (incoming.announcement) {
          soundEngine.playAdminBroadcast(incoming.announcement.scope === 'global');
          setAnnouncementHistory((prev) => {
            if (prev.some((a) => a.id === incoming.announcement?.id)) return prev;
            return incoming.announcement ? [incoming.announcement, ...prev].slice(0, 12) : prev;
          });
        }
      } else if (msg.type === 'CURRENCY_DROP') {
        const { currency, mode, amount, scope, targets } = msg as {
          currency: 'gems' | 'wins' | 'speed' | 'rebirths';
          mode: 'add' | 'set';
          amount: number;
          scope: AdminScope;
          targets: string[];
        };
        const appliesToMe =
          scope === 'global' ||
          scope === 'server' ||
          targets.includes('You') ||
          targets.includes(saveRef.current.playerName);
        if (!appliesToMe) return;
        setSave((prev) => {
          const val = Math.max(0, Math.floor(amount));
          if (currency === 'gems') {
            return { ...prev, gems: mode === 'set' ? val : prev.gems + val };
          }
          if (currency === 'wins') {
            const nextWins = mode === 'set' ? val : prev.wins + val;
            return {
              ...prev,
              wins: nextWins,
              totalWinsEarned: mode === 'add' ? prev.totalWinsEarned + val : Math.max(prev.totalWinsEarned, nextWins),
            };
          }
          if (currency === 'speed') {
            const nextSpeed = Math.max(BASE_SPEED, mode === 'set' ? val : prev.speed + val);
            return { ...prev, speed: nextSpeed, topSpeed: Math.max(prev.topSpeed, nextSpeed) };
          }
          return { ...prev, rebirths: mode === 'set' ? val : prev.rebirths + val };
        });
        soundEngine.playRewardClaim();
        showToast(`Admin Drop (${scope.toUpperCase()}): +${formatNumber(amount)} ${currency.toUpperCase()}!`);
      }
    };
    return () => {
      channel.close();
      adminChannelRef.current = null;
    };
  }, [showToast]);

  // Reward timer ticker, midnight daily reset & expiring admin events/announcements
  useEffect(() => {
    const id = window.setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      const today = getLocalDateKey();
      if (saveRef.current.dailyQuestDate !== today) {
        setSave((prev) => normalizeDailySave(prev));
      }
      const curAdmin = adminStateRef.current;
      const eventExpired = Boolean(curAdmin.activeEvent && now >= curAdmin.activeEvent.endsAt);
      const announceExpired = Boolean(curAdmin.announcement && now >= curAdmin.announcement.expiresAt);
      const winExpired = Boolean(curAdmin.winBoostMult > 1 && now >= curAdmin.winBoostEndsAt);
      const luckExpired = Boolean(curAdmin.luckBoostMult > 1 && now >= curAdmin.luckBoostEndsAt);
      const cdReady =
        curAdmin.scheduledCountdown && now >= curAdmin.scheduledCountdown.startsAt
          ? curAdmin.scheduledCountdown
          : null;

      if (cdReady && !firedCountdownIdsRef.current.has(cdReady.id)) {
        firedCountdownIdsRef.current.add(cdReady.id);
        const endsAt = now + cdReady.durationSec * 1000;
        const launchPatch: Partial<AdminWorldState> = { scheduledCountdown: null };
        if (cdReady.kind === 'full_party') {
          launchPatch.adminAbuseTreadmillSpawned = true;
          launchPatch.adminAbuseTreadmillScope = cdReady.scope;
          launchPatch.adminAbuseTreadmillBy = cdReady.createdBy || 'Owner';
          launchPatch.activeEvent = {
            id: 'mega_jackpot',
            scope: cdReady.scope,
            targetNames: [],
            startedAt: now,
            endsAt,
            launchedBy: cdReady.createdBy || 'Owner',
          };
          launchPatch.winBoostMult = 1000;
          launchPatch.winBoostScope = cdReady.scope;
          launchPatch.winBoostEndsAt = endsAt;
          launchPatch.luckBoostMult = DEFAULT_MILLION_LUCK;
          launchPatch.luckBoostScope = cdReady.scope;
          launchPatch.luckBoostEndsAt = endsAt;
        } else if (cdReady.kind === 'treadmill_2m') {
          launchPatch.adminAbuseTreadmillSpawned = true;
          launchPatch.adminAbuseTreadmillScope = cdReady.scope;
          launchPatch.adminAbuseTreadmillBy = cdReady.createdBy || 'Owner';
        } else {
          launchPatch.activeEvent = {
            id: cdReady.kind as AdminEventId,
            scope: cdReady.scope,
            targetNames: [],
            startedAt: now,
            endsAt,
            launchedBy: cdReady.createdBy || 'Owner',
          };
        }
        launchPatch.announcement = {
          id: `ann_cd_${now}`,
          scope: cdReady.scope === 'global' ? 'global' : 'server',
          title: `${cdReady.title} · LIVE NOW!`,
          message: cdReady.description || 'Admin Abuse has started!',
          author: cdReady.createdBy || 'Owner',
          createdAt: now,
          expiresAt: now + 14_000,
        };
        setDismissedAnnouncementId(null);
        soundEngine.playAdminBroadcast(cdReady.scope === 'global');
        showToast(`${cdReady.title} IS LIVE NOW!`);
        updateAdminWorldState((prev) => ({ ...prev, ...launchPatch }), isOwnerAdminRef.current);
      } else if (eventExpired || announceExpired || winExpired || luckExpired) {
        updateAdminWorldState(
          (prev) => ({
            ...prev,
            activeEvent: eventExpired ? null : prev.activeEvent,
            announcement: announceExpired ? null : prev.announcement,
            winBoostMult: winExpired ? 1 : prev.winBoostMult,
            winBoostEndsAt: winExpired ? 0 : prev.winBoostEndsAt,
            luckBoostMult: luckExpired ? 1 : prev.luckBoostMult,
            luckBoostEndsAt: luckExpired ? 0 : prev.luckBoostEndsAt,
          }),
          false,
        );
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [updateAdminWorldState]);

  // Initialize 3D Engine once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new GameEngine(mount, saveRef.current, {
      onHudUpdate: (nextHud) => setHud(nextHud),
      onStepProgress: (gain, stepCount, worldPos) => {
        setSave((prev) => {
          const base = normalizeDailySave(prev);
          const nextSpeed = base.speed + gain;
          let level = base.playerLevel ?? 1;
          let xp = (base.playerXp ?? 0) + stepCount * 10;
          while (xp >= level * 120) {
            xp -= level * 120;
            level += 1;
          }
          return {
            ...base,
            speed: nextSpeed,
            topSpeed: Math.max(base.topSpeed, nextSpeed),
            totalSteps: base.totalSteps + stepCount,
            dailySteps: base.dailySteps + stepCount,
            dailySpeedEarned: base.dailySpeedEarned + gain,
            playerLevel: level,
            playerXp: xp,
          };
        });

        if (worldPos) {
          const id = ++popupIdRef.current;
          setPopups((prev) => [
            ...prev.slice(-5),
            {
              id,
              amount: gain,
              x: Math.max(60, Math.min(window.innerWidth - 60, worldPos.x)),
              y: Math.max(90, Math.min(window.innerHeight - 130, worldPos.y)),
            },
          ]);
          window.setTimeout(() => {
            setPopups((prev) => prev.filter((p) => p.id !== id));
          }, 680);
        }
      },
      onCheckpoint: (label) => showToast(label),
      onNotification: (msg) => showToast(msg),
      onOpenModal: (tab) => setActiveModal(tab),
      onEventPickup: (kind) => {
        const curStats = computeDerivedStats(saveRef.current);
        const now = Date.now();
        const isFiesta =
          adminStateRef.current.activeEvent?.id === 'win_fiesta' &&
          adminStateRef.current.activeEvent.endsAt > now;
        const customWinMult =
          adminStateRef.current.winBoostMult > 1 && adminStateRef.current.winBoostEndsAt > now
            ? adminStateRef.current.winBoostMult
            : 1;
        const totalEventWinMult = (isFiesta ? 2 : 1) * customWinMult;

        if (kind === 'taco') {
          const speedGain = Math.max(250, Math.round(curStats.stepGain * 25));
          const gemGain = 2;
          const winGain = isFiesta || customWinMult > 1 ? Math.round(totalEventWinMult) : 0;
          setSave((prev) => {
            const nextSpeed = prev.speed + speedGain;
            return {
              ...prev,
              speed: nextSpeed,
              topSpeed: Math.max(prev.topSpeed, nextSpeed),
              gems: prev.gems + gemGain,
              wins: prev.wins + winGain,
              totalWinsEarned: prev.totalWinsEarned + winGain,
              dailySpeedEarned: prev.dailySpeedEarned + speedGain,
            };
          });
          showToast(
            winGain > 0
              ? `🌮 Taco Caught! +${formatNumber(speedGain)} SPD, +${gemGain} 💎 & +${formatNumber(winGain)} 🏆!`
              : `🌮 Taco Caught! +${formatNumber(speedGain)} SPD & +${gemGain} 💎!`,
          );
        } else if (kind === 'gem') {
          soundEngine.playRewardClaim();
          const speedGain = Math.max(150, Math.round(curStats.stepGain * 12));
          const gemGain = 5;
          setSave((prev) => {
            const nextSpeed = prev.speed + speedGain;
            return {
              ...prev,
              speed: nextSpeed,
              topSpeed: Math.max(prev.topSpeed, nextSpeed),
              gems: prev.gems + gemGain,
              dailySpeedEarned: prev.dailySpeedEarned + speedGain,
            };
          });
          showToast(`💎 Gem Caught! +${gemGain} Gems & +${formatNumber(speedGain)} SPD!`);
        } else {
          soundEngine.playRewardClaim();
          const speedGain = Math.max(200, Math.round(curStats.stepGain * 15));
          const winGain = 2 * totalEventWinMult;
          setSave((prev) => {
            const nextSpeed = prev.speed + speedGain;
            return {
              ...prev,
              speed: nextSpeed,
              topSpeed: Math.max(prev.topSpeed, nextSpeed),
              wins: prev.wins + winGain,
              totalWinsEarned: prev.totalWinsEarned + winGain,
              dailySpeedEarned: prev.dailySpeedEarned + speedGain,
            };
          });
          showToast(`🏆 Trophy Caught! +${formatNumber(winGain)} Wins & +${formatNumber(speedGain)} SPD!`);
        }
      },
      onLockedTreadmillStep: (treadmill) => {
        if (saveRef.current.gems >= treadmill.gemCost) {
          setLockedTreadmillPrompt(treadmill);
        } else {
          showToast(`Need ${formatNumber(treadmill.gemCost)} 💎 Gems for ${treadmill.name}! Do Quests to earn Gems.`);
        }
      },
      onStageVictory: (summary) => {
        setSave((prev) => {
          const base = normalizeDailySave(prev);
          const prevCleared = base.completedStages[summary.worldId] ?? [];
          const nextCleared = prevCleared.includes(summary.stageNumber)
            ? prevCleared
            : [...prevCleared, summary.stageNumber];

          const newWins = base.wins + summary.winsEarned;
          const stageKey = getStageKey(summary.worldId, summary.stageNumber);
          const prevBest = base.bestTimes[stageKey];
          const nextBest =
            prevBest === undefined ? summary.runTime : Math.min(prevBest, summary.runTime);

          const unlocked = new Set<WorldId>(base.unlockedWorlds);
          (['world1', 'world2', 'world3'] as WorldId[]).forEach((wid) => {
            if (newWins >= WORLDS[wid].unlockWins && base.rebirths >= WORLDS[wid].unlockRebirths) {
              unlocked.add(wid);
            }
          });

          if (summary.finishChoice === 'continue') {
            let nextWorld = summary.worldId;
            let nextStage = summary.nextStageNumber;
            if (summary.worldCompleted) {
              if (summary.worldId === 'world1' && unlocked.has('world2')) {
                nextWorld = 'world2';
                nextStage = 1;
              } else if (summary.worldId === 'world2' && unlocked.has('world3')) {
                nextWorld = 'world3';
                nextStage = 1;
              } else {
                nextStage = 1;
              }
            }
            return {
              ...base,
              wins: newWins,
              totalWinsEarned: base.totalWinsEarned + summary.winsEarned,
              dailyStagesCleared: base.dailyStagesCleared + 1,
              currentWorld: nextWorld,
              currentStage: nextStage,
              completedStages: {
                ...base.completedStages,
                [summary.worldId]: nextCleared,
              },
              unlockedWorlds: Array.from(unlocked),
              bestTimes: {
                ...base.bestTimes,
                [stageKey]: nextBest,
              },
            };
          }

          return {
            ...base,
            wins: newWins,
            totalWinsEarned: base.totalWinsEarned + summary.winsEarned,
            dailyStagesCleared: base.dailyStagesCleared + 1,
            completedStages: {
              ...base.completedStages,
              [summary.worldId]: nextCleared,
            },
            unlockedWorlds: Array.from(unlocked),
            bestTimes: {
              ...base.bestTimes,
              [stageKey]: nextBest,
            },
          };
        });

        if (summary.finishChoice === 'continue') {
          setContinueChainMult(summary.nextContinueMult);
          showToast(
            `Stage ${summary.stageNumber} Clear! +${formatNumber(summary.winsEarned)} Wins · ${summary.nextContinueMult}x DOUBLE WINS ACTIVE!`,
          );
          if (summary.worldCompleted && summary.worldId === saveRef.current.currentWorld && summary.nextStageNumber === saveRef.current.currentStage) {
            engineRef.current?.restartCurrentStage();
          }
        } else {
          setVictorySummary(summary);
          setScreen('victory');
        }
      },
      onVersusFinish: (won, opponentName) => {
        if (won) {
          soundEngine.playVictory();
          const { winPrize, gemPrize } = versusPrizeRef.current;
          setSave((prev) => ({
            ...prev,
            wins: prev.wins + winPrize,
            totalWinsEarned: prev.totalWinsEarned + winPrize,
            gems: prev.gems + gemPrize,
          }));
          showToast(`🏆 1v1 VICTORY vs ${opponentName}! +${winPrize} Wins & +${gemPrize} 💎!`);
        } else {
          soundEngine.playHazardHit();
          showToast(`⚔️ ${opponentName} crossed first! Upgrade speed & challenge again!`);
        }
      },
    });

    engineRef.current = engine;
    engine.setAdminWorldState(adminStateRef.current);
    engine.setOwnerAdmin(isOwnerAdminRef.current);
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [showToast]);

  useEffect(() => {
    engineRef.current?.setScreen(screen);
  }, [screen]);

  useEffect(() => {
    engineRef.current?.setModalOpen(activeModal !== null || lockedTreadmillPrompt !== null);
  }, [activeModal, lockedTreadmillPrompt]);

  // Laptop keyboard shortcuts (Enter to play, ESC to pause/close modal)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (screen === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        setScreen('playing');
      } else if (screen === 'playing' && e.code === 'Escape') {
        setActiveModal((prev) => (prev ? null : 'pause'));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen]);

  // Shop / Simulator Actions
  const handleBuySpeedItem = (itemId: string) => {
    const item = SPEED_SHOP_ITEMS.find((i) => i.id === itemId);
    if (!item) return;
    setSave((prev) => {
      const lvl = prev.speedShopLevels[itemId] ?? 0;
      if (lvl >= item.maxLevel) return prev;
      const cost = getItemCost(item.baseCost, item.costMultiplier, lvl);
      if (prev.speed < cost) return prev;
      soundEngine.playPurchase();
      return {
        ...prev,
        speed: prev.speed - cost,
        speedShopLevels: { ...prev.speedShopLevels, [itemId]: lvl + 1 },
      };
    });
  };

  const handleBuyWinsItem = (itemId: string) => {
    const item = WINS_SHOP_ITEMS.find((i) => i.id === itemId);
    if (!item) return;
    setSave((prev) => {
      const lvl = prev.winsShopLevels[itemId] ?? 0;
      if (lvl >= item.maxLevel) return prev;
      const cost = getItemCost(item.baseCost, item.costMultiplier, lvl);
      if (prev.wins < cost) return prev;
      soundEngine.playPurchase();
      return {
        ...prev,
        wins: prev.wins - cost,
        winsShopLevels: { ...prev.winsShopLevels, [itemId]: lvl + 1 },
        equippedTrailId: item.category === 'trail' ? item.id : prev.equippedTrailId,
        equippedEffectId: item.category === 'effect' ? item.id : prev.equippedEffectId,
      };
    });
  };

  const handleHatchEgg = (
    egg: EggDefinition,
    currency: 'wins' | 'gems' = 'wins',
  ): PetDefinition | null => {
    if (currency === 'gems') {
      if (!egg.costGems || saveRef.current.gems < egg.costGems) return null;
    } else if (saveRef.current.wins < egg.costWins) {
      return null;
    }
    const currentLuck =
      adminStateRef.current.luckBoostMult > 1 && adminStateRef.current.luckBoostEndsAt > Date.now()
        ? adminStateRef.current.luckBoostMult
        : 1;
    const hatched = rollEgg(egg, currentLuck);
    engineRef.current?.triggerPetHatchBurst(hatched.glowColor);
    setSave((prev) => {
      if (currency === 'gems') {
        if (!egg.costGems || prev.gems < egg.costGems) return prev;
      } else if (prev.wins < egg.costWins) {
        return prev;
      }
      const maxPets = getMaxEquippedPets(prev.rebirths);
      const currentlyEquipped = prev.ownedPets.filter((p) => p.equipped).length;
      const newPet = {
        uid: `pet_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        petId: hatched.id,
        equipped: currentlyEquipped < maxPets,
      };
      return {
        ...prev,
        wins: currency === 'wins' ? prev.wins - egg.costWins : prev.wins,
        gems: currency === 'gems' && egg.costGems ? prev.gems - egg.costGems : prev.gems,
        ownedPets: [newPet, ...prev.ownedPets],
      };
    });
    return hatched;
  };

  const handleToggleEquipPet = (uid: string) => {
    setSave((prev) => {
      const maxPets = getMaxEquippedPets(prev.rebirths);
      const target = prev.ownedPets.find((p) => p.uid === uid);
      if (!target) return prev;
      if (!target.equipped && prev.ownedPets.filter((p) => p.equipped).length >= maxPets) {
        showToast(`Max ${maxPets} pets equipped!`);
        return prev;
      }
      soundEngine.playPurchase();
      return {
        ...prev,
        ownedPets: prev.ownedPets.map((p) => (p.uid === uid ? { ...p, equipped: !p.equipped } : p)),
      };
    });
  };

  const handleEquipBestPets = () => {
    soundEngine.playPurchase();
    setSave((prev) => {
      const maxPets = getMaxEquippedPets(prev.rebirths);
      const sorted = [...prev.ownedPets].sort((a, b) => {
        const multA = PETS[a.petId]?.speedMultiplier ?? 0;
        const multB = PETS[b.petId]?.speedMultiplier ?? 0;
        return multB - multA;
      });
      const bestUids = new Set(sorted.slice(0, maxPets).map((p) => p.uid));
      return {
        ...prev,
        ownedPets: prev.ownedPets.map((p) => ({ ...p, equipped: bestUids.has(p.uid) })),
      };
    });
    showToast('Equipped your strongest Speed Pets!');
  };

  const handleSellPet = (uid: string) => {
    const owned = saveRef.current.ownedPets.find((p) => p.uid === uid);
    const def = owned ? PETS[owned.petId] : undefined;
    const reward = def ? getPetSellReward(def) : { wins: 0, speed: 50 };
    soundEngine.playPurchase();
    setSave((prev) => {
      const nextSpeed = prev.speed + reward.speed;
      return {
        ...prev,
        wins: prev.wins + reward.wins,
        totalWinsEarned: prev.totalWinsEarned + reward.wins,
        speed: nextSpeed,
        topSpeed: Math.max(prev.topSpeed, nextSpeed),
        ownedPets: prev.ownedPets.filter((p) => p.uid !== uid),
      };
    });
    showToast(
      reward.wins > 0
        ? `Sold ${def?.name ?? 'Pet'} for +${reward.wins} Wins & +${formatNumber(reward.speed)} Speed!`
        : `Released ${def?.name ?? 'Pet'} for +${formatNumber(reward.speed)} Speed!`,
    );
  };

  const handleRebirth = () => {
    const req = getRebirthRequirement(save.rebirths);
    if (save.speed < req.speed || save.wins < req.wins) return;
    soundEngine.playRebirth();
    setSave((prev) => ({
      ...prev,
      speed: BASE_SPEED,
      wins: prev.wins - req.wins,
      rebirths: prev.rebirths + 1,
      speedShopLevels: {},
      currentWorld: 'world1',
      currentStage: 1,
    }));
    setActiveModal(null);
    showToast('REBIRTH COMPLETE! Permanent Multipliers Boosted!');
  };

  const handleClaimQuest = (questId: string) => {
    const q = QUEST_DEFINITIONS.find((item) => item.id === questId);
    if (!q) return;
    setSave((prev) => {
      if (prev.claimedQuests.includes(questId)) return prev;
      if (getQuestProgress(q, prev) < q.target) return prev;
      soundEngine.playRewardClaim();
      return {
        ...prev,
        gems: prev.gems + q.rewardGems,
        claimedQuests: [...prev.claimedQuests, questId],
      };
    });
    showToast(`Quest Complete! Earned +${formatNumber(q.rewardGems)} 💎 Gems!`);
  };

  const handleUnlockTreadmill = (treadmillId: string) => {
    const tier = TREADMILL_TIERS.find((t) => t.id === treadmillId);
    if (!tier) return;
    setSave((prev) => {
      if (prev.unlockedTreadmills.includes(treadmillId)) return prev;
      if (prev.gems < tier.gemCost) return prev;
      soundEngine.playPurchase();
      return {
        ...prev,
        gems: prev.gems - tier.gemCost,
        unlockedTreadmills: [...prev.unlockedTreadmills, treadmillId],
      };
    });
    setLockedTreadmillPrompt(null);
    showToast(`Unlocked ${tier.name} (${tier.multiplierLabel})!`);
  };

  const handleClaimDailyStreak = () => {
    const today = getLocalDateKey();
    const { effectiveStreak, claimedToday, activeCycleDay } = getEffectiveDailyStreak(saveRef.current);
    if (claimedToday) return;
    const payout = getDailyStreakRewardPayout(activeCycleDay, saveRef.current);
    const currentLuck =
      adminStateRef.current.luckBoostMult > 1 && adminStateRef.current.luckBoostEndsAt > Date.now()
        ? adminStateRef.current.luckBoostMult
        : 1;
    const surprisePet = payout.isSurprise ? rollDay8SurprisePet(currentLuck) : null;
    if (surprisePet) {
      engineRef.current?.triggerPetHatchBurst(surprisePet.glowColor);
    }
    soundEngine.playRewardClaim();
    setSave((prev) => {
      const currentInfo = getEffectiveDailyStreak(prev);
      if (currentInfo.claimedToday) return prev;
      const p = getDailyStreakRewardPayout(currentInfo.activeCycleDay, prev);
      const nextSpeed = prev.speed + p.speed;
      let nextPets = prev.ownedPets;
      if (surprisePet) {
        const maxPets = getMaxEquippedPets(prev.rebirths);
        const equippedCount = prev.ownedPets.filter((item) => item.equipped).length;
        nextPets = [
          {
            uid: `pet_day8_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            petId: surprisePet.id,
            equipped: equippedCount < maxPets,
          },
          ...prev.ownedPets,
        ];
      }
      return {
        ...prev,
        speed: nextSpeed,
        topSpeed: Math.max(prev.topSpeed, nextSpeed),
        wins: prev.wins + p.wins,
        totalWinsEarned: prev.totalWinsEarned + p.wins,
        gems: prev.gems + p.gems,
        ownedPets: nextPets,
        dailyStreak: currentInfo.effectiveStreak + 1,
        lastDailyClaimDate: today,
      };
    });
    if (surprisePet) {
      showToast(
        `🎁 DAY 8 SURPRISE! +${formatNumber(payout.speed)} Speed, +${formatNumber(payout.wins)} Wins, +${formatNumber(payout.gems)} 💎 & FREE ${surprisePet.name}!`,
      );
    } else {
      showToast(
        `Day ${effectiveStreak + 1} Gift Claimed! +${formatNumber(payout.speed)} Speed, +${formatNumber(payout.wins)} Wins & +${formatNumber(payout.gems)} 💎!`,
      );
    }
  };

  const handleClaimHourlyWins = () => {
    const remaining = HOURLY_WIN_COOLDOWN_MS - (Date.now() - saveRef.current.lastHourlyClaimAt);
    if (remaining > 0) return;
    const payout = getHourlyFreeWinPayout(saveRef.current);
    soundEngine.playRewardClaim();
    setSave((prev) => {
      if (HOURLY_WIN_COOLDOWN_MS - (Date.now() - prev.lastHourlyClaimAt) > 0) return prev;
      const p = getHourlyFreeWinPayout(prev);
      const nextSpeed = prev.speed + p.speed;
      return {
        ...prev,
        speed: nextSpeed,
        topSpeed: Math.max(prev.topSpeed, nextSpeed),
        wins: prev.wins + p.wins,
        totalWinsEarned: prev.totalWinsEarned + p.wins,
        lastHourlyClaimAt: Date.now(),
        hourlyClaimsCount: prev.hourlyClaimsCount + 1,
      };
    });
    showToast(`Hourly Free Wins Claimed! +${formatNumber(payout.wins)} Wins & +${formatNumber(payout.speed)} Speed!`);
  };

  const handleClaimGameplayQuest = (questId: string) => {
    const q = GAMEPLAY_QUEST_DEFINITIONS.find((item) => item.id === questId);
    if (!q) return;
    const payout = getGameplayQuestPayout(q, saveRef.current);
    let claimedNow = false;
    setSave((prev) => {
      const base = normalizeDailySave(prev);
      if (base.claimedDailyQuests.includes(questId)) return base;
      if (getGameplayQuestProgress(q, base) < q.target) return base;
      claimedNow = true;
      const p = getGameplayQuestPayout(q, base);
      const nextSpeed = base.speed + p.speed;
      soundEngine.playRewardClaim();
      return {
        ...base,
        speed: nextSpeed,
        topSpeed: Math.max(base.topSpeed, nextSpeed),
        wins: base.wins + p.wins,
        totalWinsEarned: base.totalWinsEarned + p.wins,
        claimedDailyQuests: [...base.claimedDailyQuests, questId],
      };
    });
    if (claimedNow) {
      showToast(`Quest Complete! +${formatNumber(payout.speed)} Speed & +${formatNumber(payout.wins)} Wins!`);
    }
  };

  const handleClaimAndReturnHub = () => {
    setContinueChainMult(1);
    setVictorySummary(null);
    setScreen('playing');
    setSave((prev) => ({ ...prev, currentStage: 1 }));
    engineRef.current?.returnToHub();
    showToast('Wins banked! Streak multiplier reset to 1x.');
  };

  const handleContinueAfterVictory = () => {
    if (!victorySummary) return;
    let nextWorld = victorySummary.worldId;
    let nextStage = victorySummary.nextStageNumber;

    if (victorySummary.worldCompleted) {
      if (victorySummary.worldId === 'world1' && save.unlockedWorlds.includes('world2')) {
        nextWorld = 'world2';
        nextStage = 1;
      } else if (victorySummary.worldId === 'world2' && save.unlockedWorlds.includes('world3')) {
        nextWorld = 'world3';
        nextStage = 1;
      } else {
        nextStage = 1;
      }
    }

    setContinueChainMult(victorySummary.nextContinueMult);
    setVictorySummary(null);
    setScreen('playing');
    if (nextWorld === save.currentWorld && nextStage === save.currentStage) {
      engineRef.current?.restartCurrentStage();
    } else {
      setSave((prev) => ({ ...prev, currentWorld: nextWorld, currentStage: nextStage }));
    }
    showToast(`${victorySummary.nextContinueMult}x DOUBLE WINS ACTIVE for Stage ${nextStage}!`);
  };

  // Google Sign-In & Device Choice / Reset Handlers
  const handleGoogleSignIn = async () => {
    try {
      const user = await signInWithGoogle();
      if (user && isVerifiedOwnerAdmin(user)) {
        showToast(`🛡️ Welcome Owner Admin (${user.email})!`);
      } else if (user?.email) {
        showToast(`Signed in as ${user.email}. Admin requires ${ADMIN_OWNER_EMAIL}.`);
      }
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : '';
      if (code === 'auth/popup-blocked') {
        showToast('Popup blocked on this device! Allow popups for this site and tap Sign In again.');
      } else if (code === 'auth/popup-closed-by-user') {
        showToast('Google Sign-In popup was closed before finishing.');
      } else {
        showToast('Google Sign-In was cancelled or failed. Please try again.');
      }
    }
  };

  const handleGoogleSignOut = async () => {
    try {
      await signOutGoogle();
      if (activeModal === 'admin') {
        setActiveModal(null);
      }
      showToast('Signed out of Google.');
    } catch {
      showToast('Unable to sign out right now.');
    }
  };

  const handleSelectDeviceAndPlay = (mode: 'laptop' | 'mobile') => {
    setSave((prev) => ({
      ...prev,
      deviceMode: mode,
      touchControlsMode: mode === 'mobile' ? 'on' : 'off',
    }));
    setScreen('playing');
    showToast(
      mode === 'mobile'
        ? '📱 Mobile & Tablet Controls Active (Joystick + Jump)'
        : '💻 Laptop Controls Active (WASD / Arrows + Space)',
    );
  };

  const handleSelectDeviceMode = (mode: 'laptop' | 'mobile') => {
    setSave((prev) => ({
      ...prev,
      deviceMode: mode,
      touchControlsMode: mode === 'mobile' ? 'on' : 'off',
    }));
    showToast(
      mode === 'mobile'
        ? 'Switched to Mobile & Tablet Controls!'
        : 'Switched to Laptop Controls!',
    );
  };

  const handleFullResetGame = () => {
    const fresh = createDefaultSave();
    setSave(fresh);
    setContinueChainMult(1);
    setVictorySummary(null);
    setActiveModal(null);
    setScreen('title');
    engineRef.current?.restartCurrentStage();
    showToast('Game reset to fresh start!');
  };

  // New Feature Handlers (Inventory, Merge, Items Shop, Sounds, Teleport, Gem Shop, Trading, Versus, Tikfinity, Avatar)
  const handleBuyTrailCatalog = (trailId: string, currency: 'wins' | 'gems') => {
    const trail = TRAILS_CATALOG.find((t) => t.id === trailId);
    if (!trail) return;
    setSave((prev) => {
      if ((prev.unlockedTrails ?? []).includes(trailId)) return prev;
      if (currency === 'wins') {
        if (trail.winCost <= 0 || prev.wins < trail.winCost) return prev;
        soundEngine.playPurchase();
        return {
          ...prev,
          wins: prev.wins - trail.winCost,
          unlockedTrails: [...(prev.unlockedTrails ?? []), trailId],
          equippedTrailId: trailId,
        };
      }
      if (trail.gemCost <= 0 || prev.gems < trail.gemCost) return prev;
      soundEngine.playPurchase();
      return {
        ...prev,
        gems: prev.gems - trail.gemCost,
        unlockedTrails: [...(prev.unlockedTrails ?? []), trailId],
        equippedTrailId: trailId,
      };
    });
    showToast(`🌈 Unlocked & Equipped ${trail.name}!`);
  };

  const handleBuyAura = (auraId: string, currency: 'wins' | 'gems') => {
    const aura = AURAS_CATALOG.find((a) => a.id === auraId);
    if (!aura) return;
    setSave((prev) => {
      if ((prev.unlockedAuras ?? []).includes(auraId)) return prev;
      if (currency === 'wins' && prev.wins < aura.winCost) return prev;
      if (currency === 'gems' && prev.gems < aura.gemCost) return prev;
      soundEngine.playPurchase();
      return {
        ...prev,
        wins: currency === 'wins' ? prev.wins - aura.winCost : prev.wins,
        gems: currency === 'gems' ? prev.gems - aura.gemCost : prev.gems,
        unlockedAuras: [...(prev.unlockedAuras ?? []), auraId],
        equippedAuraId: auraId,
      };
    });
    showToast(`🌀 Unlocked & Equipped ${aura.name}!`);
  };

  const handleBuyItem = (itemId: string, currency: 'wins' | 'gems') => {
    const def = ITEMS_CATALOG.find((i) => i.id === itemId);
    if (!def) return;
    let bought = false;
    setSave((prev) => {
      if (currency === 'wins' && prev.wins < def.winCost) return prev;
      if (currency === 'gems' && prev.gems < def.gemCost) return prev;
      bought = true;
      const owned = prev.ownedItems ?? [];
      const eqCount = owned.filter((i) => i.equipped).length;
      soundEngine.playPurchase();
      return {
        ...prev,
        wins: currency === 'wins' ? prev.wins - def.winCost : prev.wins,
        gems: currency === 'gems' ? prev.gems - def.gemCost : prev.gems,
        ownedItems: [
          {
            uid: `item_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            itemId,
            tier: 1,
            equipped: eqCount < MAX_EQUIPPED_ITEMS,
          },
          ...owned,
        ],
      };
    });
    if (bought) {
      showToast(`🎒 Bought ${def.name} (+${def.baseBoostPct}% Speed)!`);
    }
  };

  const handleToggleEquipItem = (uid: string) => {
    setSave((prev) => {
      const owned = prev.ownedItems ?? [];
      const target = owned.find((i) => i.uid === uid);
      if (!target) return prev;
      const eqCount = owned.filter((i) => i.equipped).length;
      if (!target.equipped && eqCount >= MAX_EQUIPPED_ITEMS) {
        showToast(`Max ${MAX_EQUIPPED_ITEMS} items equipped!`);
        return prev;
      }
      soundEngine.playPurchase();
      return {
        ...prev,
        ownedItems: owned.map((i) => (i.uid === uid ? { ...i, equipped: !i.equipped } : i)),
      };
    });
  };

  const handleEquipBestItems = () => {
    soundEngine.playPurchase();
    setSave((prev) => {
      const sorted = [...(prev.ownedItems ?? [])].sort(
        (a, b) => getItemEffectiveBoostPct(b.itemId, b.tier) - getItemEffectiveBoostPct(a.itemId, a.tier),
      );
      const bestUids = new Set(sorted.slice(0, MAX_EQUIPPED_ITEMS).map((i) => i.uid));
      return {
        ...prev,
        ownedItems: (prev.ownedItems ?? []).map((i) => ({ ...i, equipped: bestUids.has(i.uid) })),
      };
    });
    showToast('Equipped top Speed Items!');
  };

  const handleUnequipAllItems = () => {
    soundEngine.playPurchase();
    setSave((prev) => ({
      ...prev,
      ownedItems: (prev.ownedItems ?? []).map((i) => ({ ...i, equipped: false })),
    }));
    showToast('Unequipped all items.');
  };

  const handleMergeItems = (uids: string[]) => {
    if (uids.length !== 5) return;
    let mergedLabel = '';
    setSave((prev) => {
      const owned = prev.ownedItems ?? [];
      const selected = owned.filter((i) => uids.includes(i.uid));
      if (selected.length !== 5) return prev;
      const { itemId, tier } = selected[0];
      if (tier >= 5 || !selected.every((s) => s.itemId === itemId && s.tier === tier)) return prev;
      const nextTier = tier + 1;
      const def = ITEMS_CATALOG.find((d) => d.id === itemId);
      mergedLabel = `${def?.name ?? itemId} Tier ${nextTier}`;
      const remaining = owned.filter((i) => !uids.includes(i.uid));
      const eqCount = remaining.filter((i) => i.equipped).length;
      soundEngine.playRebirth();
      return {
        ...prev,
        ownedItems: [
          {
            uid: `item_m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            itemId,
            tier: nextTier,
            equipped: eqCount < MAX_EQUIPPED_ITEMS,
          },
          ...remaining,
        ],
      };
    });
    if (mergedLabel) {
      showToast(`✨ Merged 5 items into ${mergedLabel}!`);
    }
  };

  const handleBuyTreadmillSkin = (skinId: TreadmillSkinId) => {
    const skin = TREADMILL_SKINS.find((s) => s.id === skinId);
    if (!skin) return;
    setSave((prev) => {
      if ((prev.unlockedTreadmillSkins ?? ['default']).includes(skinId)) return prev;
      if (prev.gems < skin.gemCost) return prev;
      soundEngine.playPurchase();
      return {
        ...prev,
        gems: prev.gems - skin.gemCost,
        unlockedTreadmillSkins: [...(prev.unlockedTreadmillSkins ?? ['default']), skinId],
        equippedTreadmillSkin: skinId,
      };
    });
    showToast(`🏃 Unlocked & Equipped ${skin.name} Treadmill Skin!`);
  };

  const handleBuySoundPack = (packId: SoundPackId) => {
    const pack = SOUND_PACKS.find((p) => p.id === packId);
    if (!pack) return;
    setSave((prev) => {
      if ((prev.unlockedSoundPacks ?? []).includes(packId)) return prev;
      if (prev.gems < pack.gemCost) return prev;
      soundEngine.playSoundPackPreview(packId);
      return {
        ...prev,
        gems: prev.gems - pack.gemCost,
        unlockedSoundPacks: [...(prev.unlockedSoundPacks ?? ['creamy', 'chocolate', 'candy', 'clicky']), packId],
        equippedSoundPack: packId,
      };
    });
    showToast(`🔊 Unlocked & Equipped ${pack.name} Sound Pack!`);
  };

  const handleTeleportStage = (worldId: WorldId, stageNumber: number, gemUnlockCost?: number) => {
    setSave((prev) => {
      if (gemUnlockCost && prev.gems < gemUnlockCost) return prev;
      const cleared = prev.completedStages[worldId] ?? [];
      const nextCleared =
        gemUnlockCost && stageNumber > 1 && !cleared.includes(stageNumber - 1)
          ? [...cleared, stageNumber - 1]
          : cleared;
      soundEngine.playPurchase();
      return {
        ...prev,
        gems: gemUnlockCost ? prev.gems - gemUnlockCost : prev.gems,
        currentWorld: worldId,
        currentStage: stageNumber,
        completedStages: { ...prev.completedStages, [worldId]: nextCleared },
      };
    });
    setActiveModal(null);
    setScreen('playing');
    showToast(`⚡ Warped to Stage ${stageNumber}!`);
  };

  const handleBuyGemPass = (passId: string) => {
    const pass = GEM_SHOP_PASSES.find((p) => p.id === passId);
    if (!pass) return;
    setSave((prev) => {
      if (prev.gems < pass.gemCost) return prev;
      if (pass.category === 'pass' && (prev.unlockedGemPasses ?? []).includes(passId)) return prev;
      soundEngine.playRewardClaim();
      let next = { ...prev, gems: prev.gems - pass.gemCost };
      if (pass.category === 'pass') {
        next.unlockedGemPasses = [...(prev.unlockedGemPasses ?? []), passId];
        if (passId === 'pass_custom_speed') next.customSpeedEnabled = true;
      } else if (passId === 'boost_speed_5m') {
        next.speedBoostEndsAt = Math.max(Date.now(), prev.speedBoostEndsAt || 0) + 5 * 60 * 1000;
      } else if (passId === 'pack_wins_bundle') {
        next.wins = prev.wins + 150;
        next.totalWinsEarned = prev.totalWinsEarned + 150;
      } else if (passId === 'pack_speed_bundle') {
        next.speed = prev.speed + 250_000;
        next.topSpeed = Math.max(prev.topSpeed, next.speed);
      }
      return next;
    });
    showToast(`💎 Activated ${pass.name}!`);
  };

  const handleTradeComplete = (opts: {
    partner: string;
    giveGems: number;
    givePetUids: string[];
    giveItemUids: string[];
    receiveGems: number;
    receivePetId: string | null;
    receiveItemId: string | null;
  }) => {
    soundEngine.playRewardClaim();
    setSave((prev) => {
      if (prev.gems < opts.giveGems) return prev;
      let nextPets = prev.ownedPets.filter((p) => !opts.givePetUids.includes(p.uid));
      let nextItems = (prev.ownedItems ?? []).filter((i) => !opts.giveItemUids.includes(i.uid));
      if (opts.receivePetId && PETS[opts.receivePetId]) {
        const maxPets = getMaxEquippedPets(prev.rebirths);
        const eqPets = nextPets.filter((p) => p.equipped).length;
        nextPets = [
          {
            uid: `pet_tr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            petId: opts.receivePetId,
            equipped: eqPets < maxPets,
          },
          ...nextPets,
        ];
      }
      if (opts.receiveItemId) {
        const eqItems = nextItems.filter((i) => i.equipped).length;
        nextItems = [
          {
            uid: `item_tr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            itemId: opts.receiveItemId,
            tier: 1,
            equipped: eqItems < MAX_EQUIPPED_ITEMS,
          },
          ...nextItems,
        ];
      }
      return {
        ...prev,
        gems: prev.gems - opts.giveGems + opts.receiveGems,
        ownedPets: nextPets,
        ownedItems: nextItems,
      };
    });
    showToast(`🤝 Trade completed with ${opts.partner}!`);
  };

  const handleStartVersus = (
    opponentName: string,
    opponentSpeed: number,
    winPrize: number,
    gemPrize: number,
  ) => {
    versusPrizeRef.current = { winPrize, gemPrize };
    setActiveModal(null);
    setScreen('playing');
    engineRef.current?.startVersusMatch(opponentName, opponentSpeed);
    showToast(`⚔️ 1v1 Race vs ${opponentName} STARTED! GO!`);
  };

  const handleToggleTikfinity = (effectId: TikfinityEffectId) => {
    soundEngine.playPurchase();
    setSave((prev) => {
      const cur = prev.activeTikfinityEffects ?? [];
      const next = cur.includes(effectId)
        ? cur.filter((id) => id !== effectId)
        : [...cur, effectId];
      return { ...prev, activeTikfinityEffects: next };
    });
  };

  const handleSelectAvatar = (avatarId: AvatarSkinId) => {
    const skin = AVATAR_SKINS.find((s) => s.id === avatarId);
    if (!skin) return;
    setSave((prev) => {
      const unlocked = prev.unlockedAvatars ?? ['streetwear'];
      if (unlocked.includes(avatarId)) {
        soundEngine.playPurchase();
        return { ...prev, equippedAvatarId: avatarId };
      }
      if (prev.gems < skin.gemCost) return prev;
      soundEngine.playPurchase();
      return {
        ...prev,
        gems: prev.gems - skin.gemCost,
        unlockedAvatars: [...unlocked, avatarId],
        equippedAvatarId: avatarId,
      };
    });
    showToast(`🧑 Equipped ${skin.name}!`);
  };

  const handleToggleToyHammer = () => {
    setSave((prev) => {
      if (prev.hasToyHammer) {
        soundEngine.playPurchase();
        return { ...prev, equipToyHammer: !prev.equipToyHammer };
      }
      if (prev.gems < TOY_HAMMER_GEM_COST) return prev;
      soundEngine.playPurchase();
      return {
        ...prev,
        gems: prev.gems - TOY_HAMMER_GEM_COST,
        hasToyHammer: true,
        equipToyHammer: true,
      };
    });
  };

  // Owner-Only Admin Panel Handlers (Restricted to biguncwahajsabri@gmail.com)
  const openAdminModalTab = (tab: AdminTab) => {
    if (!isOwnerAdminRef.current) {
      showToast(`🔒 Admin access is restricted to ${ADMIN_OWNER_EMAIL}.`);
      return;
    }
    setAdminInitialTab(tab);
    setActiveModal('admin');
  };

  const handleBroadcastAnnouncement = ({
    scope,
    title,
    message,
    durationSec,
    targetLabel,
  }: {
    scope: 'global' | 'server';
    title: string;
    message: string;
    durationSec: number;
    targetLabel?: string;
  }) => {
    if (!isOwnerAdminRef.current) {
      showToast('Only Owner Admin can broadcast announcements!');
      return;
    }
    const now = Date.now();
    const item: AdminAnnouncement = {
      id: `ann_${now}_${Math.random().toString(36).slice(2, 6)}`,
      scope,
      title,
      message,
      author: authUser?.email || saveRef.current.playerName || 'Owner',
      targetLabel,
      createdAt: now,
      expiresAt: now + durationSec * 1000,
    };
    setDismissedAnnouncementId(null);
    setAnnouncementHistory((prev) => [item, ...prev].slice(0, 12));
    soundEngine.playAdminBroadcast(scope === 'global');
    updateAdminWorldState((prev) => ({ ...prev, announcement: item }), true);
    showToast(`${scope.toUpperCase()} Announcement sent!`);
  };

  const handleClearAnnouncement = () => {
    if (!isOwnerAdminRef.current) return;
    updateAdminWorldState((prev) => ({ ...prev, announcement: null }), true);
    showToast('Announcement cleared.');
  };

  const handleSpawnAdminTreadmill = (scope: AdminScope, targets: string[]) => {
    if (!isOwnerAdminRef.current) {
      showToast('Only Owner Admin can spawn the Admin Abuse Treadmill!');
      return;
    }
    const now = Date.now();
    const author = saveRef.current.playerName || 'Owner';
    const scopeLabel =
      scope === 'global'
        ? 'GLOBAL (ALL SERVERS)'
        : scope === 'server'
          ? 'THIS SERVER'
          : `PEOPLE (${targets.join(', ') || 'Selected'})`;
    const ann: AdminAnnouncement = {
      id: `ann_${now}_${Math.random().toString(36).slice(2, 6)}`,
      scope: scope === 'global' ? 'global' : 'server',
      title: `${ADMIN_ABUSE_TREADMILL.name.toUpperCase()} SPAWNED`,
      message: `🔥 ${author} spawned the 2,000,000 Speed ${ADMIN_ABUSE_TREADMILL.name} for ${scopeLabel}!`,
      author,
      createdAt: now,
      expiresAt: now + 14_000,
    };
    setDismissedAnnouncementId(null);
    setAnnouncementHistory((prev) => [ann, ...prev].slice(0, 12));
    soundEngine.playAdminBroadcast(scope === 'global');
    updateAdminWorldState(
      (prev) => ({
        ...prev,
        adminAbuseTreadmillSpawned: true,
        adminAbuseTreadmillScope: scope,
        adminAbuseTreadmillTargets: targets,
        adminAbuseTreadmillBy: author,
        announcement: ann,
      }),
      true,
    );
    showToast(`🔥 Spawned 2M ${ADMIN_ABUSE_TREADMILL.name} for ${scopeLabel}!`);
  };

  const handleDespawnAdminTreadmill = () => {
    if (!isOwnerAdminRef.current) return;
    updateAdminWorldState((prev) => ({ ...prev, adminAbuseTreadmillSpawned: false }), true);
    showToast(`${ADMIN_ABUSE_TREADMILL.name} despawned.`);
  };

  const handleLaunchAdminEvent = (
    eventId: AdminEventId,
    scope: AdminScope,
    targets: string[],
    durationSec: number,
  ) => {
    if (!isOwnerAdminRef.current) {
      showToast('Only Owner Admin can launch events!');
      return;
    }
    const def = ADMIN_EVENT_DEFINITIONS.find((e) => e.id === eventId);
    const now = Date.now();
    const author = saveRef.current.playerName || 'Owner';
    const scopeLabel =
      scope === 'global'
        ? 'GLOBAL'
        : scope === 'server'
          ? 'SERVER'
          : `${targets.length} PLAYER(S)`;
    const ann: AdminAnnouncement = {
      id: `ann_${now}_${Math.random().toString(36).slice(2, 6)}`,
      scope: scope === 'global' ? 'global' : 'server',
      title: `ADMIN EVENT · ${scopeLabel}`,
      message: `${eventId === 'crab_rave' ? '🦀 ' : eventId === 'raining_tacos' ? '🌮 ' : eventId === 'mega_jackpot' ? '🎁 ' : '⚡ '}${def?.name ?? eventId} started by ${author} for ${durationSec}s!`,
      author,
      createdAt: now,
      expiresAt: now + 12_000,
    };
    setDismissedAnnouncementId(null);
    setAnnouncementHistory((prev) => [ann, ...prev].slice(0, 12));
    soundEngine.playAdminBroadcast(scope === 'global');
    updateAdminWorldState(
      (prev) => ({
        ...prev,
        activeEvent: {
          id: eventId,
          scope,
          targetNames: targets,
          startedAt: now,
          endsAt: now + durationSec * 1000,
          launchedBy: author,
        },
        announcement: ann,
      }),
      true,
    );
    showToast(`Started ${def?.name ?? eventId} (${scopeLabel})!`);
  };

  const handleStopAdminEvent = () => {
    if (!isOwnerAdminRef.current) return;
    updateAdminWorldState((prev) => ({ ...prev, activeEvent: null }), true);
    showToast('Admin Event stopped.');
  };

  const handleTriggerFullAdminParty = (
    scope: AdminScope,
    targets: string[],
    durationSec: number,
  ) => {
    if (!isOwnerAdminRef.current) return;
    const now = Date.now();
    const author = saveRef.current.playerName || 'Owner';
    const scopeLabel = scope === 'global' ? 'GLOBAL' : scope === 'server' ? 'SERVER' : 'PEOPLE';
    const ann: AdminAnnouncement = {
      id: `ann_party_${now}`,
      scope: scope === 'global' ? 'global' : 'server',
      title: `🔥 FULL ADMIN ABUSE PARTY · ${scopeLabel}`,
      message: `🎁 Mega Gift Rain + 1,000x Win + 1,000,000x Luck + 2M Treadmill LIVE NOW!`,
      author,
      createdAt: now,
      expiresAt: now + 16_000,
    };
    setDismissedAnnouncementId(null);
    setAnnouncementHistory((prev) => [ann, ...prev].slice(0, 12));
    soundEngine.playAdminBroadcast(scope === 'global');
    updateAdminWorldState(
      (prev) => ({
        ...prev,
        adminAbuseTreadmillSpawned: true,
        adminAbuseTreadmillScope: scope,
        adminAbuseTreadmillTargets: targets,
        adminAbuseTreadmillBy: author,
        activeEvent: {
          id: 'mega_jackpot',
          scope,
          targetNames: targets,
          startedAt: now,
          endsAt: now + durationSec * 1000,
          launchedBy: author,
        },
        winBoostMult: 1000,
        winBoostScope: scope,
        winBoostEndsAt: now + durationSec * 1000,
        luckBoostMult: DEFAULT_MILLION_LUCK,
        luckBoostScope: scope,
        luckBoostEndsAt: now + durationSec * 1000,
        announcement: ann,
      }),
      true,
    );
    showToast(`🔥 FULL ADMIN ABUSE PARTY LAUNCHED (${scopeLabel})!`);
  };

  const handleScheduleCountdown = (payload: {
    kind: ScheduledAdminAbuseKind;
    scope: AdminScope;
    title: string;
    description: string;
    durationSec: number;
    startsAt: number;
  }) => {
    if (!isOwnerAdminRef.current) {
      showToast('Only Owner Admin can schedule countdowns!');
      return;
    }
    const now = Date.now();
    const author = saveRef.current.playerName || 'Owner';
    const cd: AdminAbuseCountdown = {
      id: `cd_${now}_${Math.random().toString(36).slice(2, 6)}`,
      kind: payload.kind,
      scope: payload.scope,
      title: payload.title,
      description: payload.description,
      durationSec: payload.durationSec,
      startsAt: payload.startsAt,
      createdBy: author,
    };
    const ann: AdminAnnouncement = {
      id: `ann_sched_${now}`,
      scope: payload.scope === 'global' ? 'global' : 'server',
      title: `⏳ ${payload.title}`,
      message: `${payload.description} — Starts in ${formatCountdown(payload.startsAt - now)}!`,
      author,
      createdAt: now,
      expiresAt: now + 10_000,
    };
    setDismissedAnnouncementId(null);
    setAnnouncementHistory((prev) => [ann, ...prev].slice(0, 12));
    soundEngine.playAdminBroadcast(payload.scope === 'global');
    updateAdminWorldState(
      (prev) => ({
        ...prev,
        scheduledCountdown: cd,
        announcement: ann,
      }),
      true,
    );
    showToast(`⏳ Countdown scheduled: ${payload.title}!`);
  };

  const handleCancelCountdown = () => {
    if (!isOwnerAdminRef.current) return;
    updateAdminWorldState((prev) => ({ ...prev, scheduledCountdown: null }), true);
    showToast('Admin Abuse countdown cancelled.');
  };

  const handleTriggerCountdownNow = (cd: AdminAbuseCountdown) => {
    if (!isOwnerAdminRef.current) return;
    firedCountdownIdsRef.current.add(cd.id);
    updateAdminWorldState((prev) => ({ ...prev, scheduledCountdown: null }), true);
    if (cd.kind === 'full_party') {
      handleTriggerFullAdminParty(cd.scope, [], cd.durationSec);
    } else if (cd.kind === 'treadmill_2m') {
      handleSpawnAdminTreadmill(cd.scope, []);
    } else {
      handleLaunchAdminEvent(cd.kind as AdminEventId, cd.scope, [], cd.durationSec);
    }
  };

  const handleStartWinBoost = (mult: number, scope: AdminScope, durationSec: number) => {
    if (!isOwnerAdminRef.current) return;
    const safeMult = Math.max(2, Math.floor(mult));
    const now = Date.now();
    const author = saveRef.current.playerName || 'Owner';
    const scopeLabel = scope === 'global' ? 'GLOBAL' : scope === 'server' ? 'SERVER' : 'PEOPLE';
    const ann: AdminAnnouncement = {
      id: `ann_${now}_${Math.random().toString(36).slice(2, 6)}`,
      scope: scope === 'global' ? 'global' : 'server',
      title: `WIN X BOOST · ${scopeLabel}`,
      message: `🏆 ${formatNumber(safeMult)}x WIN MULTIPLIER started by ${author} for ${durationSec}s!`,
      author,
      createdAt: now,
      expiresAt: now + 12_000,
    };
    setDismissedAnnouncementId(null);
    setAnnouncementHistory((prev) => [ann, ...prev].slice(0, 12));
    soundEngine.playAdminBroadcast(scope === 'global');
    updateAdminWorldState(
      (prev) => ({
        ...prev,
        winBoostMult: safeMult,
        winBoostScope: scope,
        winBoostEndsAt: now + durationSec * 1000,
        announcement: ann,
      }),
      true,
    );
    showToast(`🏆 Started ${formatNumber(safeMult)}x Win Boost (${scopeLabel})!`);
  };

  const handleStopWinBoost = () => {
    if (!isOwnerAdminRef.current) return;
    updateAdminWorldState((prev) => ({ ...prev, winBoostMult: 1, winBoostEndsAt: 0 }), true);
    showToast('Win X Boost stopped.');
  };

  const handleStartLuckBoost = (mult: number, scope: AdminScope, durationSec: number) => {
    if (!isOwnerAdminRef.current) return;
    const safeMult = Math.max(2, Math.floor(mult));
    const now = Date.now();
    const author = saveRef.current.playerName || 'Owner';
    const scopeLabel = scope === 'global' ? 'GLOBAL' : scope === 'server' ? 'SERVER' : 'PEOPLE';
    const ann: AdminAnnouncement = {
      id: `ann_${now}_${Math.random().toString(36).slice(2, 6)}`,
      scope: scope === 'global' ? 'global' : 'server',
      title: `LUCK BOOST · ${scopeLabel}`,
      message: `🍀 ${formatNumber(safeMult)}x LUCK ACTIVE on ${scopeLabel} for ${durationSec}s! Hatch Pet Eggs now!`,
      author,
      createdAt: now,
      expiresAt: now + 12_000,
    };
    setDismissedAnnouncementId(null);
    setAnnouncementHistory((prev) => [ann, ...prev].slice(0, 12));
    soundEngine.playAdminBroadcast(scope === 'global');
    updateAdminWorldState(
      (prev) => ({
        ...prev,
        luckBoostMult: safeMult,
        luckBoostScope: scope,
        luckBoostEndsAt: now + durationSec * 1000,
        announcement: ann,
      }),
      true,
    );
    showToast(`🍀 Started ${formatNumber(safeMult)}x Luck (${scopeLabel})!`);
  };

  const handleStopLuckBoost = () => {
    if (!isOwnerAdminRef.current) return;
    updateAdminWorldState((prev) => ({ ...prev, luckBoostMult: 1, luckBoostEndsAt: 0 }), true);
    showToast('Luck Boost stopped.');
  };

  const handleStartWinAndLuckBoost = (
    winMult: number,
    luckMult: number,
    scope: AdminScope,
    durationSec: number,
  ) => {
    if (!isOwnerAdminRef.current) return;
    const safeWin = Math.max(2, Math.floor(winMult));
    const safeLuck = Math.max(2, Math.floor(luckMult));
    const now = Date.now();
    const endsAt = now + durationSec * 1000;
    const author = saveRef.current.playerName || 'Owner';
    const scopeLabel = scope === 'global' ? 'GLOBAL' : scope === 'server' ? 'SERVER' : 'PEOPLE';
    const ann: AdminAnnouncement = {
      id: `ann_${now}_${Math.random().toString(36).slice(2, 6)}`,
      scope: scope === 'global' ? 'global' : 'server',
      title: `WIN X + LUCK BOOST · ${scopeLabel}`,
      message: `🔥 ${formatNumber(safeWin)}x WINS + ${formatNumber(safeLuck)}x LUCK active on ${scopeLabel} for ${durationSec}s!`,
      author,
      createdAt: now,
      expiresAt: now + 14_000,
    };
    seenAnnouncementKeysRef.current.add(ann.id);
    seenAnnouncementKeysRef.current.add(`${ann.expiresAt}|${ann.message}`);
    setDismissedAnnouncementId(null);
    setAnnouncementHistory((prev) => [ann, ...prev].slice(0, 12));
    soundEngine.playAdminBroadcast(scope === 'global');
    updateAdminWorldState(
      (prev) => ({
        ...prev,
        winBoostMult: safeWin,
        winBoostScope: scope,
        winBoostEndsAt: endsAt,
        luckBoostMult: safeLuck,
        luckBoostScope: scope,
        luckBoostEndsAt: endsAt,
        announcement: ann,
      }),
      true,
    );
    showToast(`🔥 ${formatNumber(safeWin)}x Wins + ${formatNumber(safeLuck)}x Luck (${scopeLabel})!`);
  };

  const handleClearChaosEffects = () => {
    if (!isOwnerAdminRef.current) return;
    setSave((prev) => ({ ...prev, activeTikfinityEffects: [] }));
    soundEngine.playRewardClaim();
    showToast('🧹 Cleared all Tikfinity chaos effects!');
  };

  const handleAdminModifyCurrency = (
    currency: 'gems' | 'wins' | 'speed' | 'rebirths',
    mode: 'add' | 'set',
    amount: number,
    scope: AdminScope,
    targets: string[],
  ) => {
    if (!isOwnerAdminRef.current) {
      showToast('Only Owner Admin can grant or edit currencies!');
      return;
    }
    const val = Math.max(0, Math.floor(amount));
    const affectsSelf =
      scope !== 'people' ||
      targets.includes('You') ||
      targets.includes(saveRef.current.playerName);

    if (affectsSelf) {
      setSave((prev) => {
        if (currency === 'gems') {
          return { ...prev, gems: mode === 'set' ? val : prev.gems + val };
        }
        if (currency === 'wins') {
          const nextWins = mode === 'set' ? val : prev.wins + val;
          return {
            ...prev,
            wins: nextWins,
            totalWinsEarned:
              mode === 'add' ? prev.totalWinsEarned + val : Math.max(prev.totalWinsEarned, nextWins),
          };
        }
        if (currency === 'speed') {
          const nextSpeed = Math.max(BASE_SPEED, mode === 'set' ? val : prev.speed + val);
          return { ...prev, speed: nextSpeed, topSpeed: Math.max(prev.topSpeed, nextSpeed) };
        }
        return { ...prev, rebirths: mode === 'set' ? val : prev.rebirths + val };
      });
    }

    if (adminChannelRef.current && (scope === 'global' || scope === 'server' || targets.length > 0)) {
      adminChannelRef.current.postMessage({
        type: 'CURRENCY_DROP',
        currency,
        mode,
        amount: val,
        scope,
        targets,
      });
    }

    soundEngine.playRewardClaim();
    showToast(
      `${mode === 'set' ? 'Set' : 'Granted'} ${formatNumber(val)} ${currency.toUpperCase()} (${scope.toUpperCase()})!`,
    );
  };

  const handleGrantCarePackage = () => {
    if (!isOwnerAdminRef.current) return;
    soundEngine.playRebirth();
    engineRef.current?.triggerPetHatchBurst('#22d3ee');
    setSave((prev) => {
      const nextSpeed = prev.speed + 1_000_000_000;
      const maxPets = getMaxEquippedPets(prev.rebirths);
      const equippedCount = prev.ownedPets.filter((p) => p.equipped).length;
      const now = Date.now();
      return {
        ...prev,
        speed: nextSpeed,
        topSpeed: Math.max(prev.topSpeed, nextSpeed),
        wins: prev.wins + 100_000,
        totalWinsEarned: prev.totalWinsEarned + 100_000,
        gems: prev.gems + 1_000_000,
        ownedPets: [
          {
            uid: `pet_care_omega_${now}_${Math.random().toString(36).slice(2, 6)}`,
            petId: 'omega_crown_core',
            equipped: equippedCount < maxPets,
          },
          {
            uid: `pet_care_${now}_${Math.random().toString(36).slice(2, 6)}`,
            petId: 'quantum_esc',
            equipped: equippedCount + 1 < maxPets,
          },
          ...prev.ownedPets,
        ],
      };
    });
    showToast('🎁 Care Package Granted (+1B Speed, +100K Wins, +1M Gems, Omega 12M & Quantum ESC)!');
  };

  const handleClearCooldowns = () => {
    if (!isOwnerAdminRef.current) return;
    soundEngine.playRewardClaim();
    setSave((prev) => ({
      ...prev,
      lastHourlyClaimAt: 0,
      lastDailyClaimDate: null,
    }));
    showToast('⏱️ Hourly Free Wins & Today’s Daily Gift are Ready!');
  };

  const handleAdminUnlockCategory = (category: AdminUnlockCategory) => {
    if (!isOwnerAdminRef.current) return;
    soundEngine.playRebirth();
    setSave((prev) => {
      const next = { ...prev };
      if (category === 'all' || category === 'worlds') {
        next.unlockedWorlds = ['world1', 'world2', 'world3'];
      }
      if (category === 'all' || category === 'treadmills') {
        next.unlockedTreadmills = TREADMILL_TIERS.map((t) => t.id);
      }
      if (category === 'all' || category === 'speedShop') {
        const maxedSpeed: Record<string, number> = { ...prev.speedShopLevels };
        SPEED_SHOP_ITEMS.forEach((item) => {
          maxedSpeed[item.id] = item.maxLevel;
        });
        next.speedShopLevels = maxedSpeed;
      }
      if (category === 'all' || category === 'winsShop') {
        const maxedWins: Record<string, number> = { ...prev.winsShopLevels };
        WINS_SHOP_ITEMS.forEach((item) => {
          maxedWins[item.id] = item.maxLevel;
        });
        next.winsShopLevels = maxedWins;
        next.equippedTrailId = 'trail_prism';
        next.equippedEffectId = 'effect_crown';
      }
      if (category === 'all' || category === 'stages') {
        const allStages = Array.from({ length: STAGES_PER_WORLD }, (_, i) => i + 1);
        next.completedStages = {
          world1: allStages,
          world2: allStages,
          world3: allStages,
        };
      }
      if (category === 'all' || category === 'sounds') {
        next.unlockedSoundPacks = SOUND_PACKS.map((p) => p.id);
      }
      if (category === 'all' || category === 'cosmetics') {
        next.unlockedTrails = Array.from(
          new Set([...(prev.unlockedTrails ?? []), ...TRAILS_CATALOG.map((t) => t.id)]),
        );
        next.unlockedAuras = Array.from(
          new Set([...(prev.unlockedAuras ?? []), ...AURAS_CATALOG.map((a) => a.id)]),
        );
        next.unlockedTreadmillSkins = Array.from(
          new Set([...(prev.unlockedTreadmillSkins ?? ['default']), ...TREADMILL_SKINS.map((s) => s.id)]),
        );
        next.unlockedAvatars = Array.from(
          new Set([...(prev.unlockedAvatars ?? ['streetwear']), ...AVATAR_SKINS.map((a) => a.id)]),
        );
      }
      if (category === 'all' || category === 'passes') {
        next.unlockedGemPasses = Array.from(
          new Set([
            ...(prev.unlockedGemPasses ?? []),
            ...GEM_SHOP_PASSES.filter((p) => p.category === 'pass').map((p) => p.id),
          ]),
        );
        next.hasToyHammer = true;
        next.equipToyHammer = true;
        next.customSpeedEnabled = true;
      }
      if (category === 'all' || category === 'items') {
        const topDefs = [...ITEMS_CATALOG]
          .sort((a, b) => b.baseBoostPct - a.baseBoostPct)
          .slice(0, 5);
        const existing = prev.ownedItems ?? [];
        const newItems = topDefs
          .filter((def) => !existing.some((it) => it.itemId === def.id && it.tier >= 5))
          .map((def, idx) => ({
            uid: `item_admin_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
            itemId: def.id,
            tier: 5,
            equipped: false,
          }));
        const combined = [...newItems, ...existing];
        const sorted = [...combined].sort(
          (a, b) => getItemEffectiveBoostPct(b.itemId, b.tier) - getItemEffectiveBoostPct(a.itemId, a.tier),
        );
        const bestUids = new Set(sorted.slice(0, MAX_EQUIPPED_ITEMS).map((it) => it.uid));
        next.ownedItems = combined.map((it) => ({ ...it, equipped: bestUids.has(it.uid) }));
      }
      return next;
    });
    const labels: Record<AdminUnlockCategory, string> = {
      all: '🔓 EVERYTHING UNLOCKED (Worlds, Treadmills, Shops, Stages, Sounds, Cosmetics, Passes & T5 Items)!',
      worlds: '🔓 Unlocked all 3 Worlds!',
      treadmills: `🔓 Unlocked all ${TREADMILL_TIERS.length} Treadmills!`,
      speedShop: '🔓 Maxed Speed Shop!',
      winsShop: '🔓 Maxed Wins Shop!',
      stages: `🔓 Completed all ${STAGES_PER_WORLD} Stages in every World!`,
      sounds: `🔓 Unlocked all ${SOUND_PACKS.length} Sound Packs!`,
      cosmetics: '🔓 Unlocked all Trails, Auras, Treadmill Skins & Avatars!',
      passes: '🔓 Unlocked all Gem Passes & Toy Hammer!',
      items: '🔓 Granted & Equipped Top 5 Tier-5 Items!',
    };
    showToast(labels[category]);
  };

  const handleAdminSpawnPet = (petId: string) => {
    if (!isOwnerAdminRef.current) return;
    const petDef = PETS[petId];
    if (!petDef) return;
    soundEngine.playPurchase();
    engineRef.current?.triggerPetHatchBurst(petDef.glowColor);
    setSave((prev) => {
      const maxPets = getMaxEquippedPets(prev.rebirths);
      const equippedCount = prev.ownedPets.filter((p) => p.equipped).length;
      return {
        ...prev,
        ownedPets: [
          {
            uid: `pet_admin_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            petId,
            equipped: equippedCount < maxPets,
          },
          ...prev.ownedPets,
        ],
      };
    });
    showToast(`🐾 Spawned ${petDef.name} (${petDef.speedMultiplier}x)!`);
  };

  const handleToggleGodMode = () => {
    if (!isOwnerAdminRef.current) return;
    const nextVal = !adminStateRef.current.godMode;
    updateAdminWorldState((prev) => ({ ...prev, godMode: nextVal }), false);
    showToast(`🛡️ God Mode ${nextVal ? 'ENABLED' : 'DISABLED'}!`);
  };

  const handleSetSuperJump = (mult: number) => {
    if (!isOwnerAdminRef.current) return;
    updateAdminWorldState((prev) => ({ ...prev, superJumpMult: mult }), false);
    showToast(`Jump Multiplier set to ${mult}x!`);
  };

  const handleSetPlayerScale = (scale: number) => {
    if (!isOwnerAdminRef.current) return;
    updateAdminWorldState((prev) => ({ ...prev, playerScale: scale }), false);
    showToast(`Character Size set to ${scale}x!`);
  };

  const handleSetWalkSpeedMult = (mult: number) => {
    if (!isOwnerAdminRef.current) return;
    updateAdminWorldState((prev) => ({ ...prev, walkSpeedMult: mult }), false);
    showToast(`Walk Speed Multiplier set to ${mult}x!`);
  };

  const handleToggleAutoCatch = () => {
    if (!isOwnerAdminRef.current) return;
    const nextVal = !adminStateRef.current.autoCatchEvents;
    updateAdminWorldState((prev) => ({ ...prev, autoCatchEvents: nextVal }), false);
    showToast(`🧲 Auto-Catch Event Drops ${nextVal ? 'ENABLED' : 'DISABLED'}!`);
  };

  const handleSpawnOrbWave = () => {
    if (!isOwnerAdminRef.current) return;
    soundEngine.playCollectOrb();
    engineRef.current?.spawnOrbWaveBurst();
    showToast('⚡ All Speed Orbs Respawned!');
  };

  const handleAdminResetSave = () => {
    if (!isOwnerAdminRef.current) return;
    handleFullResetGame();
  };

  const stats = computeDerivedStats(save);
  const hourlyRemainingMs = Math.max(0, HOURLY_WIN_COOLDOWN_MS - (nowMs - save.lastHourlyClaimAt));
  const hourlyReady = hourlyRemainingMs <= 0;
  const dailyStreakInfo = getEffectiveDailyStreak(save);
  const rewardReady = hourlyReady || !dailyStreakInfo.claimedToday;
  const readyRewardsCount = (hourlyReady ? 1 : 0) + (dailyStreakInfo.claimedToday ? 0 : 1);
  const worldCfg = WORLDS[save.currentWorld];
  const clearedInWorld = save.completedStages[save.currentWorld] ?? [];

  const speedMilestones = [100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000, 250000, 500000, 1000000];
  let nextSpeedGoal = speedMilestones.find((m) => m > hud.speed) ?? 0;
  if (nextSpeedGoal === 0) {
    nextSpeedGoal = Math.pow(10, Math.ceil(Math.log10(Math.max(1000001, hud.speed + 1))));
  }
  const prevSpeedGoal = speedMilestones.filter((m) => m <= hud.speed).pop() ?? 0;
  const speedBarSpan = Math.max(1, nextSpeedGoal - prevSpeedGoal);
  const speedBarPct = Math.min(100, Math.max(2, Math.round(((hud.speed - prevSpeedGoal) / speedBarSpan) * 100)));

  const claimableGameplayQuestsCount = GAMEPLAY_QUEST_DEFINITIONS.filter(
    (q) => !save.claimedDailyQuests.includes(q.id) && getGameplayQuestProgress(q, save) >= q.target,
  ).length;
  const claimableGemQuestsCount = QUEST_DEFINITIONS.filter(
    (q) => !save.claimedQuests.includes(q.id) && getQuestProgress(q, save) >= q.target,
  ).length;
  const claimableQuestsCount = claimableGameplayQuestsCount + claimableGemQuestsCount;

  const activeWinBoostMult =
    adminState.winBoostMult > 1 && adminState.winBoostEndsAt > nowMs ? adminState.winBoostMult : 1;
  const activeLuckBoostMult =
    adminState.luckBoostMult > 1 && adminState.luckBoostEndsAt > nowMs
      ? adminState.luckBoostMult
      : 1;
  const hasAnyLiveAdminEvent =
    Boolean(adminState.activeEvent && adminState.activeEvent.endsAt > nowMs) ||
    activeWinBoostMult > 1 ||
    activeLuckBoostMult > 1;

  return (
    <div className="relative h-full w-full overflow-hidden bg-sky-500">
      {/* 3D WebGL Canvas */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      {/* Tikfinity Speed Blur Lens Effect */}
      {screen === 'playing' && (save.activeTikfinityEffects ?? []).includes('blur') && (
        <div className="pointer-events-none fixed inset-0 z-10 backdrop-blur-[2px]" />
      )}

      {/* Title Screen (Device Choice: Laptop vs Mobile & Tablet) */}
      {screen === 'title' && (
        <TitleOverlay
          save={save}
          authEmail={authEmail}
          isOwnerAdmin={isOwnerAdmin}
          onStart={() => setScreen('playing')}
          onSelectDeviceAndPlay={handleSelectDeviceAndPlay}
          onGoogleSignIn={() => void handleGoogleSignIn()}
          onGoogleSignOut={() => void handleGoogleSignOut()}
        />
      )}

      {/* Active Gameplay HUD (Compact iPad/Mobile Layout & Zero Overlap) */}
      {(screen === 'playing' || screen === 'victory') && (
        <>
          {/* TOP BAR */}
          <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-wrap items-start justify-between gap-1.5 p-2 sm:gap-2 sm:p-2.5">
            {/* Left/Center Cluster: System Menu + Chat + Metric Pills */}
            <div className="pointer-events-auto flex flex-wrap items-center gap-1 sm:gap-2">
              <ChatAndMenu
                playerName={save.playerName}
                isOwnerAdmin={isOwnerAdmin}
                musicEnabled={Boolean(save.musicEnabled)}
                onToggleMusic={() =>
                  setSave((p) => {
                    const next = !p.musicEnabled;
                    showToast(`🎵 Background Music ${next ? 'ON' : 'OFF'}`);
                    return { ...p, musicEnabled: next };
                  })
                }
                onRespawn={() => engineRef.current?.respawnAtCheckpoint()}
                onOpenModal={(tab) => setActiveModal(tab)}
                onOpenAdmin={() => openAdminModalTab('events')}
              />
              {/* SPEED (+X/STEP) */}
              <div className="flex items-center gap-1.5 rounded-2xl border-2 border-cyan-400/75 bg-slate-950/80 px-2 py-1 shadow-lg sm:px-3 sm:py-1">
                <span className="text-sm text-cyan-300 sm:text-base">⚡</span>
                <div className="leading-tight">
                  <div className="text-[8px] font-black tracking-wide text-cyan-300 uppercase sm:text-[9px]">
                    SPEED (+{formatNumber(hud.stepGain)}/STEP)
                  </div>
                  <div className="font-num text-xs font-black text-white sm:text-base">
                    {formatNumber(hud.speed)}
                  </div>
                </div>
              </div>

              {/* WINS + Green '+' Button */}
              <div className="flex items-center gap-1.5 rounded-2xl border-2 border-amber-400/75 bg-slate-950/80 py-1 pr-1 pl-2 shadow-lg sm:gap-1.5 sm:py-1 sm:pr-1 sm:pl-2.5">
                <span className="text-sm sm:text-base">🏆</span>
                <div className="leading-tight">
                  <div className="text-[8px] font-black tracking-wide text-amber-300 uppercase sm:text-[9px]">
                    WINS
                  </div>
                  <div className="font-num text-xs font-black text-white sm:text-base">
                    {formatNumber(hud.wins)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveModal('winsShop')}
                  aria-label="Open Wins Shop"
                  className="ml-0.5 flex h-6 w-6 cursor-pointer items-center justify-center rounded-xl border border-emerald-200 bg-emerald-500 text-sm font-black text-slate-950 shadow transition-transform active:scale-90 sm:h-7 sm:w-7"
                >
                  +
                </button>
              </div>

              {/* GEMS Pill (Opens Quests) */}
              <button
                type="button"
                onClick={() => setActiveModal('quests')}
                className="flex cursor-pointer items-center gap-1.5 rounded-2xl border-2 border-pink-400/75 bg-slate-950/80 px-2 py-1 shadow-lg transition-transform active:scale-95 sm:px-2.5 sm:py-1"
              >
                <span className="text-sm sm:text-base">💎</span>
                <div className="text-left leading-tight">
                  <div className="text-[8px] font-black tracking-wide text-pink-300 uppercase sm:text-[9px]">
                    GEMS
                  </div>
                  <div className="font-num text-xs font-black text-white sm:text-base">
                    {formatNumber(hud.gems)}
                  </div>
                </div>
              </button>

              {/* Daily Rewards & Hourly Free Wins Button */}
              <button
                type="button"
                onClick={() => setActiveModal('rewards')}
                className={`relative flex cursor-pointer items-center gap-1.5 rounded-2xl border-2 px-2 py-1 shadow-lg transition-transform active:scale-95 sm:px-2.5 sm:py-1 ${
                  rewardReady
                    ? 'border-amber-300 bg-slate-950/85 text-amber-300'
                    : 'border-slate-700 bg-slate-950/75 text-slate-300'
                }`}
              >
                {readyRewardsCount > 0 && (
                  <span className="font-num absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full border border-white bg-emerald-400 px-1 text-[9px] font-black text-slate-950">
                    {readyRewardsCount}
                  </span>
                )}
                <span className="text-sm sm:text-base">🎁</span>
                <div className="text-left leading-tight">
                  <div className="font-num text-[9px] font-black whitespace-nowrap sm:text-[11px]">
                    {rewardReady ? 'Daily Gift' : formatCountdown(hourlyRemainingMs)}
                  </div>
                  <div className="font-num text-[8px] font-extrabold text-slate-300 whitespace-nowrap sm:text-[9px]">
                    {!dailyStreakInfo.claimedToday
                      ? `Day ${dailyStreakInfo.activeCycleDay} Ready`
                      : hourlyReady
                        ? 'Hourly Ready'
                        : `${dailyStreakInfo.effectiveStreak}d Streak`}
                  </div>
                </div>
              </button>
            </div>

            {/* Top-Right Cluster: Utility Buttons + Stage Progress Card */}
            <div className="pointer-events-auto flex flex-col items-end gap-1">
              <div className="flex items-center gap-1">
                {hud.lastKey && (
                  <div className="font-num hidden rounded-xl border border-cyan-400/50 bg-slate-950/80 px-2 py-1 text-[10px] font-black text-cyan-200 md:block">
                    {hud.lastKey}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setSave((p) => ({ ...p, muted: !p.muted }))}
                  className="cursor-pointer rounded-xl border border-slate-700 bg-slate-950/80 px-2 py-1 text-[10px] font-black text-slate-200 hover:bg-slate-800"
                >
                  {save.muted ? 'MUTE' : 'SFX'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSave((p) => ({
                      ...p,
                      touchControlsMode: showTouchControls ? 'off' : 'on',
                    }))
                  }
                  className={`cursor-pointer rounded-xl border px-2 py-1 text-[10px] font-black ${
                    showTouchControls
                      ? 'border-cyan-400 bg-cyan-950/80 text-cyan-200'
                      : 'border-slate-700 bg-slate-950/80 text-slate-300'
                  }`}
                >
                  PAD
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModal('leaderboard')}
                  title="Leaderboard"
                  className="cursor-pointer rounded-xl border border-slate-700 bg-slate-950/80 px-2 py-1 text-[10px] font-black text-amber-300 hover:bg-slate-800"
                >
                  TOP
                </button>
                {isOwnerAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => openAdminModalTab('events')}
                      title="Events, Win X & 1M Luck"
                      className={`min-h-[32px] cursor-pointer rounded-xl border px-2.5 py-1 text-[10px] font-black whitespace-nowrap transition-colors sm:text-[11px] ${
                        hasAnyLiveAdminEvent
                          ? 'border-amber-300 bg-amber-400 text-slate-950 hover:bg-amber-300'
                          : 'border-amber-400/70 bg-slate-950/85 text-amber-300 hover:bg-slate-800'
                      }`}
                    >
                      🎉 EVENT
                    </button>
                    <button
                      type="button"
                      onClick={() => openAdminModalTab('broadcasts')}
                      title="Owner Admin Panel"
                      className="min-h-[32px] cursor-pointer rounded-xl border border-rose-400 bg-rose-950/90 px-2.5 py-1 text-[10px] font-black whitespace-nowrap text-rose-200 transition-colors hover:bg-rose-900 sm:text-[11px]"
                    >
                      🛡️ ADMIN
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setActiveModal('pause')}
                  aria-label="Settings"
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-xl border border-slate-600 bg-slate-950/85 text-xs font-black text-white hover:bg-slate-800"
                >
                  ⚙
                </button>
              </div>

              {/* Stage Course Progress Card (Compact for iPad) */}
              <button
                type="button"
                onClick={() => setActiveModal('worlds')}
                className={`cursor-pointer rounded-2xl border-2 px-2.5 py-1 text-center shadow-lg transition-transform active:scale-95 ${
                  hud.stageTier === 'Very Hard'
                    ? 'border-rose-400/85 bg-rose-950/80'
                    : 'border-indigo-400/80 bg-indigo-950/80'
                }`}
              >
                <div className="font-num flex items-center justify-center gap-1.5 text-[11px] font-black text-white sm:text-xs">
                  <span>
                    Stage {hud.stageNumber}/{STAGES_PER_WORLD}
                  </span>
                  <span
                    className={`rounded px-1 py-0.5 text-[8px] font-black uppercase ${
                      hud.stageTier === 'Very Hard'
                        ? 'bg-rose-500 text-white'
                        : 'bg-emerald-500 text-slate-950'
                    }`}
                  >
                    {hud.stageTier === 'Very Hard' ? 'HARD' : 'EASY'}
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-24 overflow-hidden rounded-full border border-white/15 bg-slate-900 sm:w-28">
                  <div
                    className={`h-full rounded-full transition-all duration-150 ${
                      hud.stageTier === 'Very Hard'
                        ? 'bg-gradient-to-r from-rose-500 to-amber-400'
                        : 'bg-gradient-to-r from-cyan-400 to-emerald-400'
                    }`}
                    style={{ width: `${Math.max(4, Math.round(hud.stageProgress * 100))}%` }}
                  />
                </div>
                <div className="font-num mt-0.5 flex items-center justify-center gap-1 text-[8px] font-bold text-amber-300 sm:text-[9px]">
                  <span>
                    {worldCfg.index > 1 ? `W${worldCfg.index} · ` : ''}
                    {Math.round(hud.stageProgress * 100)}% · +{formatNumber(hud.stageWinReward)}W
                  </span>
                  {hud.continueMult > 1 && (
                    <span className="rounded bg-emerald-400 px-1 py-0.2 text-[8px] font-black text-slate-950">
                      {hud.continueMult}X
                    </span>
                  )}
                </div>
              </button>
            </div>
          </div>

          {/* LEFT VERTICAL SIDEBAR */}
          <div className="pointer-events-auto fixed top-[58px] left-2 z-20 flex max-h-[calc(100vh-175px)] flex-col gap-1.5 overflow-y-auto pr-1 sm:top-[64px] sm:left-2.5 sm:gap-1.5">
            {(
              [
                ['speedShop', '🏪', 'Shop', 'from-orange-500 to-rose-500 border-orange-200'],
                ['winsShop', '🏆', 'Wins', 'from-amber-400 to-yellow-500 border-amber-200'],
                ['inventory', '🎒', 'Bag', 'from-teal-400 to-emerald-500 border-teal-200'],
                ['itemsShop', '🛒', 'Items', 'from-lime-400 to-emerald-600 border-lime-200'],
                ['pets', '🐾', 'Pets', 'from-sky-400 to-blue-500 border-sky-200'],
                ['quests', '📜', 'Quests', 'from-pink-500 to-rose-500 border-pink-200'],
                ['teleport', '🌀', 'Warp', 'from-indigo-400 to-blue-600 border-indigo-200'],
                ['sounds', '🔊', 'Sounds', 'from-violet-400 to-purple-600 border-violet-200'],
                ['rebirth', '🔄', 'Rebirth', 'from-purple-500 to-fuchsia-500 border-purple-200'],
              ] as const
            ).map(([tab, icon, label, style]) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveModal(tab)}
                className={`relative flex w-11.5 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 bg-gradient-to-b py-1 shadow-md transition-transform active:scale-90 sm:w-12.5 sm:py-1 ${style}`}
              >
                {tab === 'quests' && claimableQuestsCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full border border-white bg-emerald-400 text-[9px] font-black text-slate-950">
                    {claimableQuestsCount}
                  </span>
                )}
                <span className="text-sm leading-none sm:text-base">{icon}</span>
                <span className="mt-0.5 text-[8px] font-black text-white drop-shadow sm:text-[9px]">
                  {label}
                </span>
              </button>
            ))}
          </div>

          {/* RIGHT VERTICAL SIDEBAR (Gem Shop, Trading, 1v1 Versus, Tikfinity, Avatar) */}
          <div className="pointer-events-auto fixed top-[112px] right-2 z-20 flex max-h-[calc(100vh-235px)] flex-col gap-1.5 overflow-y-auto pl-1 sm:top-[120px] sm:right-2.5">
            {(
              [
                ['gemShop', '💎', 'Gems', 'from-pink-500 to-fuchsia-600 border-pink-200'],
                ['trading', '🤝', 'Trade', 'from-cyan-400 to-sky-600 border-cyan-200'],
                ['versus', '⚔️', '1v1', 'from-rose-500 to-red-600 border-rose-200'],
                ['tikfinity', '🎭', 'Chaos', 'from-purple-500 to-indigo-600 border-purple-200'],
                ['avatar', '🧑', 'Avatar', 'from-amber-400 to-orange-500 border-amber-200'],
              ] as const
            ).map(([tab, icon, label, style]) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveModal(tab)}
                className={`relative flex w-11.5 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 bg-gradient-to-b py-1 shadow-md transition-transform active:scale-90 sm:w-12.5 ${style}`}
              >
                {tab === 'tikfinity' && (save.activeTikfinityEffects?.length ?? 0) > 0 && (
                  <span className="absolute -top-1 -left-1 flex h-4 w-4 items-center justify-center rounded-full border border-white bg-fuchsia-400 text-[9px] font-black text-slate-950">
                    {save.activeTikfinityEffects.length}
                  </span>
                )}
                <span className="text-sm leading-none sm:text-base">{icon}</span>
                <span className="mt-0.5 text-[8px] font-black text-white drop-shadow sm:text-[9px]">
                  {label}
                </span>
              </button>
            ))}
          </div>

          {/* Live Global / Server Announcement Banner & Active Event Pill */}
          <div className="pointer-events-none fixed top-14 left-1/2 z-30 flex w-[min(92vw,540px)] -translate-x-1/2 flex-col items-center gap-1.5 sm:top-16">
            {adminState.announcement &&
              adminState.announcement.expiresAt > nowMs &&
              adminState.announcement.id !== dismissedAnnouncementId && (
                <div
                  className={`pointer-events-auto flex w-full items-center justify-between gap-3 rounded-2xl border-2 px-3.5 py-2 shadow-2xl ${
                    adminState.announcement.scope === 'global'
                      ? 'border-amber-300 bg-slate-950/92 text-amber-100'
                      : 'border-cyan-400 bg-slate-950/92 text-cyan-100'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[9px] font-black uppercase ${
                          adminState.announcement.scope === 'global'
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-cyan-400 text-slate-950'
                        }`}
                      >
                        {adminState.announcement.scope === 'global'
                          ? '🌐 GLOBAL ANNOUNCEMENT'
                          : '🖥️ SERVER ANNOUNCEMENT'}
                      </span>
                      <span className="text-[10px] font-extrabold text-slate-400">
                        {adminState.announcement.title} · By {adminState.announcement.author}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs font-black text-white sm:text-sm">
                      {adminState.announcement.message}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDismissedAnnouncementId(adminState.announcement?.id ?? null)}
                    aria-label="Dismiss announcement"
                    className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-xs font-black text-slate-300 hover:text-white"
                  >
                    ✕
                  </button>
                </div>
              )}

            {adminState.scheduledCountdown && adminState.scheduledCountdown.startsAt > nowMs && (() => {
              const cd = adminState.scheduledCountdown;
              const remMs = cd.startsAt - nowMs;
              const isFinal10 = remMs <= 10_500;
              const optMeta = SCHEDULED_ADMIN_ABUSE_OPTIONS.find((o) => o.kind === cd.kind);
              return (
                <div
                  className={`pointer-events-auto w-full max-w-md rounded-2xl border-2 px-3.5 py-2 text-center shadow-2xl ${
                    isFinal10
                      ? 'animate-pulse border-rose-400 bg-rose-950/95'
                      : 'border-amber-400 bg-slate-950/95'
                  }`}
                >
                  <div className="flex items-center justify-center gap-1.5 text-[11px] font-black tracking-wide text-amber-200 uppercase sm:text-xs">
                    {optMeta && <span>{optMeta.emoji}</span>}
                    <span className="truncate">{cd.title}</span>
                  </div>
                  {cd.description && (
                    <div className="mt-0.5 truncate text-[10px] font-bold text-slate-200 sm:text-[11px]">
                      {cd.description}
                    </div>
                  )}
                  <div className="mt-1 inline-flex items-center gap-2 rounded-xl border border-violet-400/70 bg-violet-950/85 px-3 py-0.5">
                    <span className="text-[9px] font-black tracking-wider text-violet-200 uppercase">
                      {isFinal10 ? 'LAUNCHING!' : 'STARTS IN'}
                    </span>
                    <span className="font-num text-base font-black tracking-wider text-white sm:text-lg">
                      {formatCountdown(remMs)}
                    </span>
                    <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-slate-950 uppercase">
                      {cd.scope}
                    </span>
                  </div>
                </div>
              );
            })()}

            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {adminState.activeEvent && adminState.activeEvent.endsAt > nowMs && (
                <div
                  className={`font-num flex items-center gap-2 rounded-2xl border-2 px-3 py-1 text-xs font-black shadow-lg ${
                    adminState.activeEvent.id === 'crab_rave'
                      ? 'crab-rave-banner bg-slate-950/92 text-orange-100'
                      : 'border-amber-400/90 bg-slate-950/90 text-amber-200'
                  }`}
                >
                  {adminState.activeEvent.id === 'crab_rave' && (
                    <span className="inline-flex items-end gap-[2px]" aria-hidden="true">
                      <span className="crab-eq-bar bg-orange-400" style={{ animationDelay: '0ms' }} />
                      <span className="crab-eq-bar bg-cyan-400" style={{ animationDelay: '120ms' }} />
                      <span className="crab-eq-bar bg-pink-400" style={{ animationDelay: '240ms' }} />
                      <span className="crab-eq-bar bg-amber-300" style={{ animationDelay: '360ms' }} />
                    </span>
                  )}
                  <span>
                    {adminState.activeEvent.id === 'crab_rave'
                      ? '🦀 CRAB RAVE'
                      : adminState.activeEvent.id === 'raining_tacos'
                        ? '🌮 RAINING TACOS'
                        : adminState.activeEvent.id === 'gem_rain'
                          ? '💎 GEM RAIN STORM'
                          : adminState.activeEvent.id === 'speed_surge'
                            ? '⚡ 10X SPEED SURGE'
                            : adminState.activeEvent.id === 'win_fiesta'
                              ? '🏆 DOUBLE WIN FIESTA'
                              : adminState.activeEvent.id === 'mega_jackpot'
                                ? '🎁 MEGA GIFT RAIN'
                                : adminState.activeEvent.id === 'rainbow_fever'
                                  ? '🌈 25X RAINBOW FEVER'
                                  : '🌙 MOON GRAVITY'}
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-black text-slate-950 ${
                      adminState.activeEvent.id === 'crab_rave' ? 'bg-orange-400' : 'bg-amber-400'
                    }`}
                  >
                    {formatCountdown(adminState.activeEvent.endsAt - nowMs)}
                  </span>
                  <span className="text-[10px] font-extrabold text-slate-300 uppercase">
                    {adminState.activeEvent.scope}
                  </span>
                  {adminState.activeEvent.id === 'crab_rave' && (
                    <button
                      type="button"
                      onClick={() => setSave((p) => ({ ...p, muted: !p.muted }))}
                      className="cursor-pointer rounded-md border border-white/20 bg-white/10 px-1.5 py-0.5 text-[10px] font-black text-white hover:bg-white/20"
                      title={save.muted ? 'Unmute Crab Rave Music' : 'Mute Crab Rave Music'}
                    >
                      {save.muted ? '🔇' : '🔊'}
                    </button>
                  )}
                </div>
              )}

              {activeWinBoostMult > 1 && (
                <div className="font-num flex items-center gap-1.5 rounded-2xl border-2 border-amber-300 bg-slate-950/90 px-3 py-1 text-xs font-black text-amber-200 shadow-lg">
                  <span>🏆 {formatNumber(activeWinBoostMult)}x WIN</span>
                  <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                    {formatCountdown(adminState.winBoostEndsAt - nowMs)}
                  </span>
                  <span className="text-[10px] font-extrabold text-slate-300 uppercase">
                    {adminState.winBoostScope}
                  </span>
                </div>
              )}

              {activeLuckBoostMult > 1 && (
                <div className="font-num flex items-center gap-1.5 rounded-2xl border-2 border-emerald-400 bg-slate-950/90 px-3 py-1 text-xs font-black text-emerald-200 shadow-lg">
                  <span>🍀 {formatNumber(activeLuckBoostMult)}x LUCK</span>
                  <span className="rounded bg-emerald-400 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                    {formatCountdown(adminState.luckBoostEndsAt - nowMs)}
                  </span>
                  <span className="text-[10px] font-extrabold text-slate-300 uppercase">
                    {adminState.luckBoostScope}
                  </span>
                </div>
              )}

              {/* Live Timed Disappearing Bridge Countdown */}
              {hud.bridgeCountdown && (
                <div
                  className={`font-num flex items-center gap-2 rounded-2xl border-2 px-3 py-1 text-xs font-black shadow-lg ${
                    hud.bridgeCountdown.vanished
                      ? 'border-rose-400 bg-rose-950/90 text-rose-200'
                      : 'border-amber-300 bg-slate-950/90 text-amber-200'
                  }`}
                >
                  <span>🍫 {hud.bridgeCountdown.label}:</span>
                  <span>
                    {hud.bridgeCountdown.vanished
                      ? 'VANISHED! WAIT...'
                      : `SAFE ${hud.bridgeCountdown.remainingSec.toFixed(1)}s`}
                  </span>
                </div>
              )}

              {/* Live 1v1 Versus Race HUD */}
              {hud.versusState && hud.versusState.active && (
                <div className="pointer-events-auto flex items-center gap-2.5 rounded-2xl border-2 border-amber-400 bg-slate-950/90 px-3 py-1 text-xs font-black text-white shadow-lg">
                  <span className="text-amber-300">⚔️ vs {hud.versusState.opponentName}</span>
                  <span className="font-num text-cyan-300">You {hud.versusState.playerPct}%</span>
                  <span className="font-num text-rose-300">Rival {hud.versusState.rivalPct}%</span>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.stopVersusMatch()}
                    className="cursor-pointer rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300 hover:bg-slate-700"
                  >
                    Exit
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Toast Notification */}
          {toast && (
            <div className="pointer-events-none fixed top-24 left-1/2 z-[60] max-w-[92vw] -translate-x-1/2 rounded-2xl border border-cyan-300 bg-slate-950/92 px-3.5 py-1.5 text-center text-[11px] font-black text-cyan-200 shadow-lg sm:text-xs">
              {toast}
            </div>
          )}

          {/* Floating +Speed Popups */}
          {popups.map((p) => (
            <div
              key={p.id}
              style={{ left: p.x, top: p.y }}
              className="step-popup font-num pointer-events-none fixed z-10 text-sm font-black text-cyan-300 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] sm:text-lg"
            >
              +{formatNumber(p.amount)}
            </div>
          ))}

          {/* BOTTOM-CENTER SPEED & CUSTOM SPEED BAR */}
          <BottomSpeedBar
            save={save}
            hud={hud}
            rawMoveSpeed={stats.rawMoveSpeed}
            nextSpeedGoal={nextSpeedGoal}
            speedBarPct={speedBarPct}
            showTouchControls={showTouchControls}
            onToggleCustomSpeed={() =>
              setSave((p) => ({ ...p, customSpeedEnabled: !p.customSpeedEnabled }))
            }
            onChangeCustomSpeedCap={(cap) =>
              setSave((p) => ({ ...p, customSpeedCap: cap, customSpeedEnabled: true }))
            }
            onReturnToHub={() => engineRef.current?.returnToHub()}
          />

          {/* Mobile/iPad Touch Controls (Bottom-Left Joystick & Bottom-Right JUMP) */}
          {showTouchControls && screen === 'playing' && (
            <MobileControls
              onJoystick={(x, y) => engineRef.current?.setJoystickInput(x, y)}
              onJump={() => engineRef.current?.triggerJump()}
            />
          )}

          {/* Unlock Special Treadmill Prompt (when stepping on Gold/Candy/Admin with >= 1 Gem) */}
          {lockedTreadmillPrompt && (
            <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/55 p-4">
              <div className="w-full max-w-xs rounded-3xl border-2 border-pink-400 bg-slate-950/95 p-4 text-center shadow-2xl">
                <div className="text-xs font-black tracking-wider text-pink-300 uppercase">
                  UNLOCK SPECIAL TREADMILL
                </div>
                <div className="mt-1 text-lg font-black text-white">{lockedTreadmillPrompt.name}</div>
                <div className="text-xs font-extrabold text-cyan-300">
                  {lockedTreadmillPrompt.multiplier >= 1_000_000
                    ? '1000M x Speed'
                    : `${lockedTreadmillPrompt.multiplier}x Speed`}
                </div>
                <p className="mt-2 text-xs text-slate-300">
                  Spend{' '}
                  <span className="font-black text-pink-300">
                    {formatNumber(lockedTreadmillPrompt.gemCost)} 💎 Gems
                  </span>{' '}
                  to unlock permanently?
                </p>
                <div className="mt-3 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => handleUnlockTreadmill(lockedTreadmillPrompt.id)}
                    className="w-full cursor-pointer rounded-xl bg-pink-400 py-2 text-xs font-black text-slate-950 hover:bg-pink-300"
                  >
                    UNLOCK FOR {formatNumber(lockedTreadmillPrompt.gemCost)} 💎 GEMS
                  </button>
                  <button
                    type="button"
                    onClick={() => setLockedTreadmillPrompt(null)}
                    className="w-full cursor-pointer rounded-xl border border-slate-700 bg-slate-900 py-2 text-xs font-black text-slate-300 hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* VICTORY / STAGE COMPLETE REWARD OVERLAY */}
      {screen === 'victory' && victorySummary && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
          <div className="flex w-full max-w-md flex-col items-center rounded-3xl border-2 border-amber-300 bg-slate-950/92 p-6 text-center shadow-2xl backdrop-blur-md">
            <div className="font-num text-4xl font-black tracking-tight text-amber-300 drop-shadow-[0_3px_10px_rgba(250,204,21,0.5)] sm:text-5xl">
              🏆 +{formatNumber(victorySummary.winsEarned)} WIN
              {victorySummary.winsEarned > 1 ? 'S' : ''}!
            </div>

            <div className="mt-2 rounded-xl bg-amber-400 px-5 py-1 text-base font-black text-slate-950 sm:text-lg">
              Stage {victorySummary.stageNumber} Complete!
            </div>

            <div className="font-num mt-4 grid w-full grid-cols-3 gap-2 rounded-2xl border border-slate-800 bg-slate-900 p-3 text-xs">
              <div>
                <div className="text-[10px] font-bold text-slate-400 uppercase">Time</div>
                <div className="mt-0.5 font-black text-cyan-300">{victorySummary.runTime.toFixed(1)}s</div>
              </div>
              <div>
                <div className="text-[10px] font-bold text-slate-400 uppercase">Speed</div>
                <div className="mt-0.5 font-black text-white">
                  {formatNumber(victorySummary.speedAtFinish)}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold text-slate-400 uppercase">Step Power</div>
                <div className="mt-0.5 font-black text-emerald-300">+{formatNumber(stats.stepGain)}</div>
              </div>
            </div>

            {victorySummary.isNewBest && (
              <div className="mt-2 text-xs font-black text-emerald-400 uppercase">
                ★ New Personal Best Stage Time!
              </div>
            )}

            <div className="mt-5 grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={handleClaimAndReturnHub}
                className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-amber-300 bg-gradient-to-b from-amber-400 to-amber-500 px-3 py-3 text-slate-950 shadow-[0_6px_20px_rgba(245,158,11,0.35)] transition-transform hover:scale-[1.02] active:scale-95"
              >
                <span className="text-xs font-black tracking-wide uppercase">← Side Choice</span>
                <span className="mt-0.5 text-sm font-black sm:text-base">🏆 Claim &amp; Hub</span>
                <span className="mt-0.5 text-[10px] font-bold opacity-85">Bank Wins (Reset 1x)</span>
              </button>

              <button
                type="button"
                onClick={handleContinueAfterVictory}
                className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-emerald-200 bg-gradient-to-b from-emerald-400 to-green-500 px-3 py-3 text-slate-950 shadow-[0_6px_24px_rgba(16,185,129,0.45)] transition-transform hover:scale-[1.02] active:scale-95"
              >
                <span className="text-xs font-black tracking-wide uppercase">Straight Ahead →</span>
                <span className="font-num mt-0.5 text-sm font-black sm:text-base">
                  ⚡ {victorySummary.worldCompleted ? 'Next World' : `Stage ${victorySummary.nextStageNumber}`} ({victorySummary.nextContinueMult}x!)
                </span>
                <span className="font-num mt-0.5 text-[10px] font-bold opacity-90">
                  +{formatNumber(stats.getStageWinReward(victorySummary.nextStageNumber) * victorySummary.nextContinueMult)} Double Wins!
                </span>
              </button>
            </div>

            <div className="mt-3 flex w-full gap-2">
              <button
                type="button"
                onClick={() => {
                  setVictorySummary(null);
                  setScreen('playing');
                  engineRef.current?.restartCurrentStage();
                }}
                className="flex-1 cursor-pointer rounded-xl border border-slate-700 bg-slate-900 py-2 text-xs font-black text-slate-200 hover:bg-slate-800"
              >
                Replay Stage
              </button>
              <button
                type="button"
                onClick={() => {
                  setContinueChainMult(1);
                  setVictorySummary(null);
                  setScreen('playing');
                  setActiveModal('winsShop');
                }}
                className="flex-1 cursor-pointer rounded-xl border border-amber-400/60 bg-amber-950/60 py-2 text-xs font-black text-amber-200 hover:bg-amber-900/70"
              >
                Wins Shop
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SIMULATOR MODALS */}
      <GameModals
        activeModal={activeModal}
        save={save}
        isOwnerAdmin={isOwnerAdmin}
        authEmail={authEmail}
        luckMult={activeLuckBoostMult}
        nowMs={nowMs}
        hourlyRemainingMs={hourlyRemainingMs}
        onClose={() => setActiveModal(null)}
        onBuySpeedItem={handleBuySpeedItem}
        onBuyWinsItem={handleBuyWinsItem}
        onEquipTrail={(trailId) => setSave((p) => ({ ...p, equippedTrailId: trailId }))}
        onEquipEffect={(effectId) => setSave((p) => ({ ...p, equippedEffectId: effectId }))}
        onHatchEgg={handleHatchEgg}
        onToggleEquipPet={handleToggleEquipPet}
        onEquipBestPets={handleEquipBestPets}
        onSellPet={handleSellPet}
        onRebirth={handleRebirth}
        onClaimDailyStreak={handleClaimDailyStreak}
        onClaimHourlyWins={handleClaimHourlyWins}
        onClaimGameplayQuest={handleClaimGameplayQuest}
        onClaimQuest={handleClaimQuest}
        onUnlockTreadmill={handleUnlockTreadmill}
        onSelectWorldStage={(worldId, stageNumber) => {
          setVictorySummary(null);
          setScreen('playing');
          setSave((p) => ({ ...p, currentWorld: worldId, currentStage: stageNumber }));
        }}
        onUpdateName={(playerName) => {
          setSave((p) => ({ ...p, playerName }));
          showToast('Player name saved!');
        }}
        onToggleMute={() => setSave((p) => ({ ...p, muted: !p.muted }))}
        onSetTouchMode={(touchControlsMode) => setSave((p) => ({ ...p, touchControlsMode }))}
        onSelectDeviceMode={handleSelectDeviceMode}
        onRespawnCheckpoint={() => engineRef.current?.respawnAtCheckpoint()}
        onRestartStage={() => engineRef.current?.restartCurrentStage()}
        onGoogleSignIn={() => void handleGoogleSignIn()}
        onGoogleSignOut={() => void handleGoogleSignOut()}
        onOpenAdmin={() => openAdminModalTab('events')}
        onResetFullGame={handleFullResetGame}
        onReturnTitle={() => {
          setActiveModal(null);
          setVictorySummary(null);
          setScreen('title');
        }}
        onBuyTrailCatalog={handleBuyTrailCatalog}
        onBuyAura={handleBuyAura}
        onEquipAura={(auraId) => setSave((p) => ({ ...p, equippedAuraId: auraId }))}
        onBuyItem={handleBuyItem}
        onToggleEquipItem={handleToggleEquipItem}
        onEquipBestItems={handleEquipBestItems}
        onUnequipAllItems={handleUnequipAllItems}
        onMergeItems={handleMergeItems}
        onBuyTreadmillSkin={handleBuyTreadmillSkin}
        onEquipTreadmillSkin={(skinId) => {
          soundEngine.playPurchase();
          setSave((p) => ({ ...p, equippedTreadmillSkin: skinId }));
        }}
        onBuySoundPack={handleBuySoundPack}
        onEquipSoundPack={(packId) => {
          soundEngine.playSoundPackPreview(packId);
          setSave((p) => ({ ...p, equippedSoundPack: packId }));
        }}
        onTeleportStage={handleTeleportStage}
        onBuyGemPass={handleBuyGemPass}
        onTradeComplete={handleTradeComplete}
        onStartVersus={handleStartVersus}
        onToggleTikfinity={handleToggleTikfinity}
        onClearTikfinity={() => setSave((p) => ({ ...p, activeTikfinityEffects: [] }))}
        onSelectAvatar={handleSelectAvatar}
        onToggleToyHammer={handleToggleToyHammer}
      />

      {/* OWNER ADMIN COMMAND PANEL (biguncwahajsabri@gmail.com ONLY) */}
      <AdminPanelModal
        isOpen={activeModal === 'admin'}
        initialTab={adminInitialTab}
        isOwnerAdmin={isOwnerAdmin}
        authEmail={authEmail}
        cloudSyncOk={cloudSyncOk}
        lastFeedback={toast}
        save={save}
        adminState={adminState}
        announcementHistory={announcementHistory}
        nowMs={nowMs}
        onClose={() => setActiveModal(null)}
        onGoogleSignIn={() => void handleGoogleSignIn()}
        onGoogleSignOut={() => void handleGoogleSignOut()}
        onBroadcastAnnouncement={handleBroadcastAnnouncement}
        onClearAnnouncement={handleClearAnnouncement}
        onSpawnAdminTreadmill={handleSpawnAdminTreadmill}
        onDespawnAdminTreadmill={handleDespawnAdminTreadmill}
        onTeleportAdminTreadmill={() => {
          setScreen('playing');
          engineRef.current?.teleportToAdminAbuseTreadmill(true);
        }}
        onLaunchEvent={handleLaunchAdminEvent}
        onStopEvent={handleStopAdminEvent}
        onTriggerFullAdminParty={handleTriggerFullAdminParty}
        onScheduleCountdown={handleScheduleCountdown}
        onCancelCountdown={handleCancelCountdown}
        onTriggerCountdownNow={handleTriggerCountdownNow}
        onStartWinBoost={handleStartWinBoost}
        onStopWinBoost={handleStopWinBoost}
        onStartLuckBoost={handleStartLuckBoost}
        onStopLuckBoost={handleStopLuckBoost}
        onStartWinAndLuckBoost={handleStartWinAndLuckBoost}
        onModifyCurrency={handleAdminModifyCurrency}
        onGrantCarePackage={handleGrantCarePackage}
        onClearCooldowns={handleClearCooldowns}
        onUnlockCategory={handleAdminUnlockCategory}
        onSpawnPet={handleAdminSpawnPet}
        onToggleGodMode={handleToggleGodMode}
        onSetSuperJump={handleSetSuperJump}
        onSetPlayerScale={handleSetPlayerScale}
        onSetWalkSpeedMult={handleSetWalkSpeedMult}
        onToggleAutoCatch={handleToggleAutoCatch}
        onClearChaosEffects={handleClearChaosEffects}
        onSpawnOrbWave={handleSpawnOrbWave}
        onWarpStage={(worldId, stageNumber) => {
          setVictorySummary(null);
          setScreen('playing');
          setSave((p) => ({
            ...p,
            unlockedWorlds: Array.from(new Set([...p.unlockedWorlds, worldId])),
            currentWorld: worldId,
            currentStage: stageNumber,
          }));
          showToast(`Warped to ${WORLDS[worldId].name} Stage ${stageNumber}!`);
        }}
        onForceStageWin={() => {
          setScreen('playing');
          engineRef.current?.forceStageWin();
        }}
        onResetSave={handleAdminResetSave}
      />
    </div>
  );
}
