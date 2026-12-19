import { BASE_SPEED, getLocalDateKey } from './catalog';
import type { PlayerSaveData } from './types';

const STORAGE_KEY = 'speed_keyboard_escape_save_v4';

export function createDefaultSave(): PlayerSaveData {
  return {
    playerName: 'KeyRunner',
    speed: BASE_SPEED,
    topSpeed: BASE_SPEED,
    wins: 0,
    totalWinsEarned: 0,
    gems: 0,
    rebirths: 0,
    totalSteps: 0,
    currentWorld: 'world1',
    currentStage: 1,
    unlockedWorlds: ['world1'],
    completedStages: {
      world1: [],
      world2: [],
      world3: [],
    },
    bestTimes: {},
    speedShopLevels: {},
    winsShopLevels: {},
    equippedTrailId: null,
    equippedEffectId: null,
    ownedPets: [],
    ownedItems: [
      {
        uid: 'starter_pretzel',
        itemId: 'item_choco_pretzel',
        tier: 1,
        equipped: true,
      },
    ],
    unlockedAuras: [],
    equippedAuraId: null,
    unlockedTrails: [],
    unlockedTreadmillSkins: ['default'],
    equippedTreadmillSkin: 'default',
    unlockedSoundPacks: ['creamy', 'chocolate', 'candy', 'clicky'],
    equippedSoundPack: 'creamy',
    unlockedGemPasses: [],
    speedBoostEndsAt: 0,
    customSpeedEnabled: false,
    customSpeedCap: 60,
    unlockedAvatars: ['streetwear'],
    equippedAvatarId: 'streetwear',
    hasToyHammer: false,
    equipToyHammer: false,
    activeTikfinityEffects: [],
    musicEnabled: false,
    playerLevel: 1,
    playerXp: 0,
    unlockedTreadmills: ['treadmill_1x', 'pad_mill_1'],
    claimedQuests: [],
    dailyStreak: 0,
    lastDailyClaimDate: null,
    lastHourlyClaimAt: 0,
    hourlyClaimsCount: 0,
    dailyQuestDate: getLocalDateKey(),
    dailySteps: 0,
    dailySpeedEarned: 0,
    dailyStagesCleared: 0,
    claimedDailyQuests: [],
    deviceMode: null,
    muted: false,
    touchControlsMode: 'auto',
  };
}

export function normalizeDailySave(save: PlayerSaveData): PlayerSaveData {
  const today = getLocalDateKey();
  if (save.dailyQuestDate === today) return save;
  return {
    ...save,
    dailyQuestDate: today,
    dailySteps: 0,
    dailySpeedEarned: 0,
    dailyStagesCleared: 0,
    claimedDailyQuests: [],
  };
}

export function loadSaveData(): PlayerSaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as Partial<PlayerSaveData>;
    const defaults = createDefaultSave();
    const currentStage = Math.min(16, Math.max(1, Number(parsed.currentStage ?? 1)));
    return normalizeDailySave({
      ...defaults,
      ...parsed,
      currentStage,
      unlockedWorlds: Array.isArray(parsed.unlockedWorlds) && parsed.unlockedWorlds.length > 0
        ? parsed.unlockedWorlds
        : defaults.unlockedWorlds,
      completedStages: {
        ...defaults.completedStages,
        ...(parsed.completedStages ?? {}),
      },
      bestTimes: parsed.bestTimes ?? {},
      speedShopLevels: parsed.speedShopLevels ?? {},
      winsShopLevels: parsed.winsShopLevels ?? {},
      ownedPets: Array.isArray(parsed.ownedPets) ? parsed.ownedPets : [],
      ownedItems: Array.isArray(parsed.ownedItems) ? parsed.ownedItems : defaults.ownedItems,
      unlockedAuras: Array.isArray(parsed.unlockedAuras) ? parsed.unlockedAuras : [],
      unlockedTrails: Array.isArray(parsed.unlockedTrails) ? parsed.unlockedTrails : [],
      unlockedTreadmillSkins: Array.isArray(parsed.unlockedTreadmillSkins) && parsed.unlockedTreadmillSkins.length > 0
        ? parsed.unlockedTreadmillSkins
        : defaults.unlockedTreadmillSkins,
      equippedTreadmillSkin: parsed.equippedTreadmillSkin ?? defaults.equippedTreadmillSkin,
      unlockedSoundPacks: Array.isArray(parsed.unlockedSoundPacks) && parsed.unlockedSoundPacks.length > 0
        ? parsed.unlockedSoundPacks
        : defaults.unlockedSoundPacks,
      equippedSoundPack: parsed.equippedSoundPack ?? defaults.equippedSoundPack,
      unlockedGemPasses: Array.isArray(parsed.unlockedGemPasses) ? parsed.unlockedGemPasses : [],
      unlockedAvatars: Array.isArray(parsed.unlockedAvatars) && parsed.unlockedAvatars.length > 0
        ? parsed.unlockedAvatars
        : defaults.unlockedAvatars,
      equippedAvatarId: parsed.equippedAvatarId ?? defaults.equippedAvatarId,
      activeTikfinityEffects: Array.isArray(parsed.activeTikfinityEffects) ? parsed.activeTikfinityEffects : [],
      unlockedTreadmills: Array.isArray(parsed.unlockedTreadmills) && parsed.unlockedTreadmills.length > 0
        ? Array.from(new Set([...parsed.unlockedTreadmills, 'treadmill_1x', 'pad_mill_1']))
        : defaults.unlockedTreadmills,
      claimedQuests: Array.isArray(parsed.claimedQuests) ? parsed.claimedQuests : [],
      dailyStreak: typeof parsed.dailyStreak === 'number' ? parsed.dailyStreak : 0,
      lastDailyClaimDate: parsed.lastDailyClaimDate ?? null,
      lastHourlyClaimAt: typeof parsed.lastHourlyClaimAt === 'number' ? parsed.lastHourlyClaimAt : 0,
      hourlyClaimsCount: typeof parsed.hourlyClaimsCount === 'number' ? parsed.hourlyClaimsCount : 0,
      dailyQuestDate: parsed.dailyQuestDate ?? defaults.dailyQuestDate,
      dailySteps: typeof parsed.dailySteps === 'number' ? parsed.dailySteps : 0,
      dailySpeedEarned: typeof parsed.dailySpeedEarned === 'number' ? parsed.dailySpeedEarned : 0,
      dailyStagesCleared: typeof parsed.dailyStagesCleared === 'number' ? parsed.dailyStagesCleared : 0,
      claimedDailyQuests: Array.isArray(parsed.claimedDailyQuests) ? parsed.claimedDailyQuests : [],
      deviceMode: parsed.deviceMode === 'laptop' || parsed.deviceMode === 'mobile' ? parsed.deviceMode : null,
    });
  } catch {
    return createDefaultSave();
  }
}

export function saveGameData(save: PlayerSaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota errors
  }
}
