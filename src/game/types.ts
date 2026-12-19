export type WorldId = 'world1' | 'world2' | 'world3';

export type GameScreen = 'title' | 'playing' | 'victory';

export type DeviceMode = 'laptop' | 'mobile';

export type SoundPackId =
  | 'creamy'
  | 'chocolate'
  | 'candy'
  | 'clicky'
  | 'premium'
  | 'water'
  | 'bubble'
  | 'typewriter'
  | 'model_m'
  | 'lava'
  | 'honey'
  | 'snow'
  | 'slime';

export type TreadmillSkinId = 'default' | 'arcade' | 'candy' | 'chocolate' | 'neon';

export type TikfinityEffectId =
  | 'banana_slip'
  | 'jail'
  | 'explode'
  | 'tiny'
  | 'invisible'
  | 'disco'
  | 'blur'
  | 'earthquake'
  | 'first_person';

export type AvatarSkinId = 'streetwear' | 'candy_pop' | 'choco_king' | 'gold_champ' | 'quantum_void';

export type ModalTab =
  | 'speedShop'
  | 'winsShop'
  | 'trails'
  | 'pets'
  | 'rebirth'
  | 'quests'
  | 'worlds'
  | 'leaderboard'
  | 'rewards'
  | 'admin'
  | 'pause'
  | 'inventory'
  | 'itemsShop'
  | 'sounds'
  | 'teleport'
  | 'gemShop'
  | 'trading'
  | 'versus'
  | 'tikfinity'
  | 'avatar'
  | 'people'
  | null;

export type AdminScope = 'global' | 'server' | 'people';

export type AdminEventId =
  | 'crab_rave'
  | 'raining_tacos'
  | 'gem_rain'
  | 'speed_surge'
  | 'win_fiesta'
  | 'moon_gravity'
  | 'mega_jackpot'
  | 'rainbow_fever';

export interface AdminEventDefinition {
  id: AdminEventId;
  name: string;
  subtitle: string;
  accent: string;
  defaultDurationSec: number;
}

export interface AdminAnnouncement {
  id: string;
  scope: 'global' | 'server';
  title: string;
  message: string;
  author: string;
  targetLabel?: string;
  createdAt: number;
  expiresAt: number;
}

export interface ActiveAdminEvent {
  id: AdminEventId;
  scope: AdminScope;
  targetNames: string[];
  startedAt: number;
  endsAt: number;
  launchedBy: string;
}

export type ScheduledAdminAbuseKind =
  | 'full_party'
  | 'crab_rave'
  | 'raining_tacos'
  | 'gem_rain'
  | 'speed_surge'
  | 'win_fiesta'
  | 'moon_gravity'
  | 'mega_jackpot'
  | 'rainbow_fever'
  | 'treadmill_2m';

export interface AdminAbuseCountdown {
  id: string;
  kind: ScheduledAdminAbuseKind;
  scope: AdminScope;
  title: string;
  description: string;
  durationSec: number;
  startsAt: number;
  createdBy: string;
}

export interface AdminWorldState {
  adminAbuseTreadmillSpawned: boolean;
  adminAbuseTreadmillScope: AdminScope;
  adminAbuseTreadmillTargets: string[];
  adminAbuseTreadmillBy: string;
  activeEvent: ActiveAdminEvent | null;
  scheduledCountdown?: AdminAbuseCountdown | null;
  winBoostMult: number;
  winBoostScope: AdminScope;
  winBoostEndsAt: number;
  luckBoostMult: number;
  luckBoostScope: AdminScope;
  luckBoostEndsAt: number;
  announcement: AdminAnnouncement | null;
  godMode: boolean;
  superJumpMult: number;
  playerScale: number;
  walkSpeedMult: number;
  autoCatchEvents: boolean;
}

export type SpeedShopCategory = 'stepPower' | 'jumpPower' | 'sprintBoost';
export type WinsShopCategory = 'speedMult' | 'winMult' | 'ability' | 'autoStep' | 'trail' | 'effect';

export interface SpeedShopItem {
  id: string;
  name: string;
  description: string;
  category: SpeedShopCategory;
  maxLevel: number;
  baseCost: number;
  costMultiplier: number;
  effectPerLevel: number;
  accent: string;
}

export interface WinsShopItem {
  id: string;
  name: string;
  description: string;
  category: WinsShopCategory;
  maxLevel: number;
  baseCost: number;
  costMultiplier: number;
  effectValue: number;
  trailColor?: string;
  accent: string;
}

export type PetRarity = 'Common' | 'Rare' | 'Epic' | 'Legendary' | 'Mythic';

export interface PetDefinition {
  id: string;
  name: string;
  rarity: PetRarity;
  speedMultiplier: number;
  bodyColor: string;
  accentColor: string;
  glowColor: string;
  shape: 'keycap' | 'mouse' | 'duck' | 'dragon' | 'core';
}

export interface OwnedPet {
  uid: string;
  petId: string;
  equipped: boolean;
}

export interface EggDefinition {
  id: string;
  name: string;
  subtitle: string;
  costWins: number;
  costGems?: number;
  accent: string;
  pool: { petId: string; weight: number }[];
}

export interface ItemDefinition {
  id: string;
  name: string;
  rarity: PetRarity;
  baseBoostPct: number;
  winCost: number;
  gemCost: number;
  accent: string;
  icon: string;
}

export interface OwnedItem {
  uid: string;
  itemId: string;
  tier: number; // 1 = Base, 2 = Silver, 3 = Gold, 4 = Diamond, 5 = Omega
  equipped: boolean;
}

export interface AuraDefinition {
  id: string;
  name: string;
  description: string;
  boostPct: number;
  gemCost: number;
  winCost: number;
  color: string;
}

export interface TrailCatalogItem {
  id: string;
  name: string;
  description: string;
  effectMult: number;
  winCost: number;
  gemCost: number;
  color: string;
  rainbow?: boolean;
}

export interface TreadmillSkinDefinition {
  id: TreadmillSkinId;
  name: string;
  description: string;
  gemCost: number;
  primaryColor: string;
  accentColor: string;
}

export interface SoundPackDefinition {
  id: SoundPackId;
  name: string;
  subtitle: string;
  gemCost: number;
  isPremium: boolean;
  accent: string;
}

export interface GemShopPassDefinition {
  id: string;
  name: string;
  description: string;
  gemCost: number;
  winCost?: number;
  category: 'pass' | 'boost' | 'bundle';
  accent: string;
  icon: string;
}

export interface TikfinityEffectDefinition {
  id: TikfinityEffectId;
  name: string;
  description: string;
  icon: string;
  accent: string;
}

export interface AvatarSkinDefinition {
  id: AvatarSkinId;
  name: string;
  subtitle: string;
  gemCost: number;
  torsoColor: string;
  pantsColor: string;
  accentColor: string;
  skinTone: string;
}

export interface ChatMessage {
  id: string;
  channel: 'here' | 'global';
  author: string;
  text: string;
  isOwner?: boolean;
  timestamp: number;
}

export interface WorldConfig {
  id: WorldId;
  index: number;
  name: string;
  subtitle: string;
  difficulty: 'Normal' | 'Hard' | 'Extreme';
  unlockWins: number;
  unlockRebirths: number;
  winReward: number;
  speedBonusMult: number;
  skyColor: string;
  fogColor: string;
  accentColor: string;
  secondaryColor: string;
  deckColor: string;
  stageCount: number;
}

export interface StageDefinition {
  stageNumber: number;
  name: string;
  subtitle: string;
  tier: 'Easy' | 'Very Hard';
}

export interface QuestDefinition {
  id: string;
  title: string;
  description: string;
  rewardGems: number;
  metric: 'steps' | 'topSpeed' | 'stagesCleared' | 'winsEarned' | 'rebirths';
  target: number;
}

export interface DailyStreakReward {
  day: number;
  label: string;
  speedBonus: number;
  stepMult: number;
  winsBonus: number;
  gemsBonus: number;
  isSurprise?: boolean;
}

export interface GameplayQuestDefinition {
  id: string;
  title: string;
  description: string;
  metric: 'dailySteps' | 'dailySpeedEarned' | 'dailyStagesCleared';
  target: number;
  rewardSpeed: number;
  rewardWins: number;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  isPlayer: boolean;
  topSpeed: number;
  wins: number;
  rebirths: number;
  bestTimeWorld1: number | null;
  bestTimeWorld2: number | null;
  bestTimeWorld3: number | null;
}

export interface PlayerSaveData {
  playerName: string;
  speed: number;
  topSpeed: number;
  wins: number;
  totalWinsEarned: number;
  gems: number;
  rebirths: number;
  totalSteps: number;
  currentWorld: WorldId;
  currentStage: number;
  unlockedWorlds: WorldId[];
  completedStages: Record<WorldId, number[]>;
  bestTimes: Record<string, number>;
  speedShopLevels: Record<string, number>;
  winsShopLevels: Record<string, number>;
  equippedTrailId: string | null;
  equippedEffectId: string | null;
  ownedPets: OwnedPet[];
  ownedItems: OwnedItem[];
  unlockedAuras: string[];
  equippedAuraId: string | null;
  unlockedTrails: string[];
  unlockedTreadmillSkins: TreadmillSkinId[];
  equippedTreadmillSkin: TreadmillSkinId;
  unlockedSoundPacks: SoundPackId[];
  equippedSoundPack: SoundPackId;
  unlockedGemPasses: string[];
  speedBoostEndsAt: number;
  customSpeedEnabled: boolean;
  customSpeedCap: number;
  unlockedAvatars: AvatarSkinId[];
  equippedAvatarId: AvatarSkinId;
  hasToyHammer: boolean;
  equipToyHammer: boolean;
  activeTikfinityEffects: TikfinityEffectId[];
  musicEnabled: boolean;
  playerLevel: number;
  playerXp: number;
  unlockedTreadmills: string[];
  claimedQuests: string[];
  dailyStreak: number;
  lastDailyClaimDate: string | null;
  lastHourlyClaimAt: number;
  hourlyClaimsCount: number;
  dailyQuestDate: string | null;
  dailySteps: number;
  dailySpeedEarned: number;
  dailyStagesCleared: number;
  claimedDailyQuests: string[];
  deviceMode: DeviceMode | null;
  muted: boolean;
  touchControlsMode: 'auto' | 'on' | 'off';
}

export interface HudTelemetry {
  speed: number;
  wins: number;
  gems: number;
  rebirths: number;
  stepGain: number;
  stageNumber: number;
  stageTotal: number;
  stageName: string;
  stageTier: 'Easy' | 'Very Hard';
  stageWinReward: number;
  stageProgress: number;
  runTime: number;
  isSprinting: boolean;
  lastKey: string | null;
  shieldReady: boolean;
  speedRatePerSec: number;
  onTreadmillMult: number;
  continueMult: number;
  bridgeCountdown?: { label: string; remainingSec: number; vanished: boolean } | null;
  versusState?: {
    active: boolean;
    opponentName: string;
    playerPct: number;
    rivalPct: number;
    finished: boolean;
    won: boolean;
  } | null;
}

export interface StepPopup {
  id: number;
  amount: number;
  x: number;
  y: number;
}

export interface VictorySummary {
  worldId: WorldId;
  worldName: string;
  stageNumber: number;
  stageTotal: number;
  stageName: string;
  runTime: number;
  isNewBest: boolean;
  winsEarned: number;
  continueMult: number;
  nextContinueMult: number;
  finishChoice: 'claim' | 'continue';
  speedAtFinish: number;
  nextStageNumber: number;
  worldCompleted: boolean;
}
