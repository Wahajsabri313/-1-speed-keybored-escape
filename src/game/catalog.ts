import type {
  AdminEventDefinition,
  AuraDefinition,
  AvatarSkinDefinition,
  DailyStreakReward,
  EggDefinition,
  GameplayQuestDefinition,
  GemShopPassDefinition,
  ItemDefinition,
  LeaderboardEntry,
  PetDefinition,
  PlayerSaveData,
  QuestDefinition,
  SoundPackDefinition,
  SpeedShopItem,
  StageDefinition,
  TikfinityEffectDefinition,
  TrailCatalogItem,
  TreadmillSkinDefinition,
  WinsShopItem,
  WorldConfig,
  WorldId,
} from './types';

export const BASE_SPEED = 16;
export const STAGES_PER_WORLD = 16;
export const REWARD_COOLDOWN_MS = 45_000;
export const HOURLY_WIN_COOLDOWN_MS = 60 * 60 * 1000;
export const MAX_EQUIPPED_ITEMS = 10;
export const TOY_HAMMER_GEM_COST = 120;

export const DAILY_STREAK_REWARDS: DailyStreakReward[] = [
  { day: 1, label: 'Day 1', speedBonus: 150, stepMult: 25, winsBonus: 2, gemsBonus: 3 },
  { day: 2, label: 'Day 2', speedBonus: 350, stepMult: 40, winsBonus: 4, gemsBonus: 6 },
  { day: 3, label: 'Day 3', speedBonus: 750, stepMult: 60, winsBonus: 7, gemsBonus: 12 },
  { day: 4, label: 'Day 4', speedBonus: 1500, stepMult: 85, winsBonus: 12, gemsBonus: 22 },
  { day: 5, label: 'Day 5', speedBonus: 3200, stepMult: 120, winsBonus: 18, gemsBonus: 40 },
  { day: 6, label: 'Day 6', speedBonus: 6500, stepMult: 175, winsBonus: 28, gemsBonus: 75 },
  { day: 7, label: 'Day 7', speedBonus: 14000, stepMult: 240, winsBonus: 45, gemsBonus: 140 },
  {
    day: 8,
    label: 'Day 8 · Surprise!',
    speedBonus: 50000,
    stepMult: 600,
    winsBonus: 150,
    gemsBonus: 350,
    isSurprise: true,
  },
];

export const GAMEPLAY_QUEST_DEFINITIONS: GameplayQuestDefinition[] = [
  {
    id: 'daily_steps_25',
    title: 'Keyboard Warmup',
    description: 'Take 25 steps on 3D keys or a treadmill today.',
    metric: 'dailySteps',
    target: 25,
    rewardSpeed: 150,
    rewardWins: 1,
  },
  {
    id: 'daily_speed_500',
    title: 'Velocity Builder',
    description: 'Grind 500 bonus Speed today.',
    metric: 'dailySpeedEarned',
    target: 500,
    rewardSpeed: 400,
    rewardWins: 2,
  },
  {
    id: 'daily_stage_1',
    title: 'Daily Stage Escape',
    description: 'Reach the Finish Line on 1 obby stage today.',
    metric: 'dailyStagesCleared',
    target: 1,
    rewardSpeed: 800,
    rewardWins: 3,
  },
  {
    id: 'daily_steps_120',
    title: 'Mechanical Marathon',
    description: 'Take 120 steps across keys or treadmills today.',
    metric: 'dailySteps',
    target: 120,
    rewardSpeed: 1500,
    rewardWins: 5,
  },
  {
    id: 'daily_stage_3',
    title: 'Triple Finish Sweep',
    description: 'Clear 3 obby stages today.',
    metric: 'dailyStagesCleared',
    target: 3,
    rewardSpeed: 3500,
    rewardWins: 10,
  },
];

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getPreviousLocalDateKey(date = new Date()): string {
  const prev = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1);
  return getLocalDateKey(prev);
}

export function getEffectiveDailyStreak(save: PlayerSaveData, now = new Date()): {
  effectiveStreak: number;
  claimedToday: boolean;
  activeCycleDay: number;
} {
  const today = getLocalDateKey(now);
  const yesterday = getPreviousLocalDateKey(now);
  const claimedToday = save.lastDailyClaimDate === today;
  const isConsecutive = claimedToday || save.lastDailyClaimDate === yesterday;
  const effectiveStreak = isConsecutive ? Math.max(0, save.dailyStreak) : 0;
  const activeCycleDay = claimedToday
    ? ((Math.max(1, effectiveStreak) - 1) % 8) + 1
    : (effectiveStreak % 8) + 1;
  return { effectiveStreak, claimedToday, activeCycleDay };
}

export function getGameplayQuestProgress(quest: GameplayQuestDefinition, save: PlayerSaveData): number {
  const today = getLocalDateKey();
  if (save.dailyQuestDate !== today) return 0;
  switch (quest.metric) {
    case 'dailySteps':
      return save.dailySteps;
    case 'dailySpeedEarned':
      return save.dailySpeedEarned;
    case 'dailyStagesCleared':
      return save.dailyStagesCleared;
  }
}

export interface TreadmillTierConfig {
  id: string;
  name: string;
  multiplier: number;
  multiplierLabel: string;
  gemCost: number;
  winReq?: number;
  color: string;
  padNumber?: number;
}

export const TREADMILL_TIERS: TreadmillTierConfig[] = [
  {
    id: 'treadmill_1x',
    name: '1x Treadmill',
    multiplier: 1,
    multiplierLabel: '1x Speed',
    gemCost: 0,
    color: '#22d3ee',
  },
  {
    id: 'treadmill_3x',
    name: 'Gold Treadmill',
    multiplier: 3,
    multiplierLabel: '3x Speed',
    gemCost: 45,
    color: '#facc15',
  },
  {
    id: 'treadmill_25x',
    name: 'Candy Treadmill',
    multiplier: 25,
    multiplierLabel: '25x Speed',
    gemCost: 850,
    color: '#f472b6',
  },
  {
    id: 'treadmill_1000m',
    name: 'Admin Treadmill',
    multiplier: 1_000_000_000,
    multiplierLabel: '1000M x Speed',
    gemCost: 1_000_000,
    color: '#a855f7',
  },
  { id: 'pad_mill_1', name: 'Pad #1 Treadmill', multiplier: 1, multiplierLabel: '+1/step', gemCost: 0, winReq: 0, color: '#22c55e', padNumber: 1 },
  { id: 'pad_mill_2', name: 'Pad #2 Treadmill', multiplier: 3, multiplierLabel: '+3/step', gemCost: 10, winReq: 3, color: '#4ade80', padNumber: 2 },
  { id: 'pad_mill_3', name: 'Pad #3 Treadmill', multiplier: 8, multiplierLabel: '+8/step', gemCost: 30, winReq: 15, color: '#10b981', padNumber: 3 },
  { id: 'pad_mill_4', name: 'Pad #4 Treadmill', multiplier: 20, multiplierLabel: '+20/step', gemCost: 90, winReq: 100, color: '#06b6d4', padNumber: 4 },
  { id: 'pad_mill_5', name: 'Pad #5 Treadmill', multiplier: 50, multiplierLabel: '+50/step', gemCost: 250, winReq: 500, color: '#3b82f6', padNumber: 5 },
  { id: 'pad_mill_6', name: 'Pad #6 Treadmill', multiplier: 120, multiplierLabel: '+120/step', gemCost: 750, winReq: 2500, color: '#a855f7', padNumber: 6 },
  { id: 'pad_mill_7', name: 'Pad #7 Treadmill', multiplier: 260, multiplierLabel: '+260/step', gemCost: 2200, winReq: 15000, color: '#ec4899', padNumber: 7 },
  { id: 'pad_mill_8', name: 'Pad #8 Treadmill', multiplier: 500, multiplierLabel: '+500/step', gemCost: 6500, winReq: 50000, color: '#f59e0b', padNumber: 8 },
];

export const ADMIN_OWNER_EMAIL = 'biguncwahajsabri@gmail.com';
export const DEFAULT_MILLION_LUCK = 1_000_000;

export const ADMIN_ABUSE_TREADMILL = {
  id: 'treadmill_admin_abuse',
  name: 'Admin Abuse Treadmill',
  speedPerTick: 2_000_000,
  color: '#ef4444',
};

export const SERVER_ROSTER_PLAYERS = [
  'You',
  'TurboSpacebar',
  'QuantumEscaper',
  'CandyObbyPro',
  'TacoMaster99',
];

export const ADMIN_EVENT_DEFINITIONS: AdminEventDefinition[] = [
  {
    id: 'crab_rave',
    name: 'Crab Rave',
    subtitle: '3D dancing crabs, disco lights & live Crab Rave music across the entire map!',
    accent: '#ff4d2e',
    defaultDurationSec: 60,
  },
  {
    id: 'raining_tacos',
    name: 'Raining Tacos',
    subtitle: '3D Tacos fall across the sky — catch them for +Speed, +Gems & party music!',
    accent: '#f59e0b',
    defaultDurationSec: 45,
  },
  {
    id: 'gem_rain',
    name: 'Gem Rain Storm',
    subtitle: 'Glowing Gems rain from above across the entire map!',
    accent: '#f472b6',
    defaultDurationSec: 45,
  },
  {
    id: 'speed_surge',
    name: '10x Speed Surge',
    subtitle: 'Multiplies all step, orb, and treadmill Speed gains by 10x!',
    accent: '#22d3ee',
    defaultDurationSec: 45,
  },
  {
    id: 'win_fiesta',
    name: 'Double Win Fiesta',
    subtitle: '2x Bonus Wins on stage clears and falling taco/trophy pickups!',
    accent: '#10b981',
    defaultDurationSec: 60,
  },
  {
    id: 'moon_gravity',
    name: 'Moon Jump Gravity',
    subtitle: 'Boosts jump height across the map by 1.65x for wild sky shortcuts!',
    accent: '#a855f7',
    defaultDurationSec: 45,
  },
  {
    id: 'mega_jackpot',
    name: 'Mega Gift Rain',
    subtitle: 'Gold Trophies, Glowing Gems & Tacos rain rapidly from the sky together!',
    accent: '#fbbf24',
    defaultDurationSec: 45,
  },
  {
    id: 'rainbow_fever',
    name: '25x Rainbow Fever',
    subtitle: 'Hyper 25x Speed multiplier on every keystroke, orb & treadmill tick!',
    accent: '#ec4899',
    defaultDurationSec: 45,
  },
];

export interface ScheduledAdminAbuseOption {
  kind: import('./types').ScheduledAdminAbuseKind;
  emoji: string;
  label: string;
  defaultTitle: string;
  defaultDescription: string;
  accent: string;
}

export const SCHEDULED_ADMIN_ABUSE_OPTIONS: ScheduledAdminAbuseOption[] = [
  {
    kind: 'full_party',
    emoji: '🔥',
    label: 'Full Admin Abuse Party',
    defaultTitle: '🔥 MEGA ADMIN ABUSE PARTY',
    defaultDescription: '2M Treadmill + Mega Gift Rain + 1,000x Win + 1M Luck for everyone!',
    accent: '#f43f5e',
  },
  {
    kind: 'crab_rave',
    emoji: '🦀',
    label: 'Crab Rave',
    defaultTitle: '🦀 CRAB RAVE ADMIN ABUSE',
    defaultDescription: '13 Dancing 3D Crabs, DJ Boss Crab, Disco Lights & Live Crab Rave Music!',
    accent: '#ff4d2e',
  },
  {
    kind: 'raining_tacos',
    emoji: '🌮',
    label: 'Raining Tacos',
    defaultTitle: '🌮 RAINING TACOS PARTY',
    defaultDescription: 'Giant 3D Crunchy Tacos rain from above — catch for +Speed, +Gems & party music!',
    accent: '#f59e0b',
  },
  {
    kind: 'mega_jackpot',
    emoji: '🎁',
    label: 'Mega Gift Rain',
    defaultTitle: '🎁 MEGA GIFT RAIN INCOMING',
    defaultDescription: 'Tacos, Glowing Gems & Gold Trophies raining non-stop across the map!',
    accent: '#fbbf24',
  },
  {
    kind: 'treadmill_2m',
    emoji: '🏃',
    label: '2M Speed Treadmill Drop',
    defaultTitle: '🏃 2M ADMIN TREADMILL DROP',
    defaultDescription: 'The 2,000,000 Speed Admin Abuse Treadmill unlocks in the Hub!',
    accent: '#ef4444',
  },
  {
    kind: 'gem_rain',
    emoji: '💎',
    label: 'Gem Rain Storm',
    defaultTitle: '💎 GEM RAIN STORM',
    defaultDescription: 'Huge glowing Gem storm falling across the entire map!',
    accent: '#f472b6',
  },
  {
    kind: 'speed_surge',
    emoji: '⚡',
    label: '10x Speed Surge',
    defaultTitle: '⚡ 10X SPEED SURGE',
    defaultDescription: '10x Speed multiplier on every keystroke, orb & treadmill tick!',
    accent: '#22d3ee',
  },
  {
    kind: 'rainbow_fever',
    emoji: '🌈',
    label: '25x Rainbow Fever',
    defaultTitle: '🌈 25X RAINBOW FEVER',
    defaultDescription: 'INSANE 25x Speed multiplier everywhere on the map!',
    accent: '#ec4899',
  },
  {
    kind: 'win_fiesta',
    emoji: '🏆',
    label: 'Double Win Fiesta',
    defaultTitle: '🏆 DOUBLE WIN FIESTA',
    defaultDescription: '2x Bonus Wins on stage clears and falling trophies!',
    accent: '#10b981',
  },
  {
    kind: 'moon_gravity',
    emoji: '🌙',
    label: 'Moon Jump Gravity',
    defaultTitle: '🌙 MOON GRAVITY PARTY',
    defaultDescription: 'Low gravity super jumps across all 16 stages!',
    accent: '#a855f7',
  },
];

export const QUEST_DEFINITIONS: QuestDefinition[] = [
  {
    id: 'quest_steps_150',
    title: 'Heavy Key Grinder',
    description: 'Take 150 steps across the 3D keyboard or 1x Treadmill.',
    rewardGems: 5,
    metric: 'steps',
    target: 150,
  },
  {
    id: 'quest_speed_600',
    title: 'Gold Treadmill Trial',
    description: 'Grind all the way to 600 Top Speed to earn tough Gold Gems.',
    rewardGems: 10,
    metric: 'topSpeed',
    target: 600,
  },
  {
    id: 'quest_stages_3',
    title: 'Obby Survivor',
    description: 'Clear 3 different Obby Stages without falling.',
    rewardGems: 35,
    metric: 'stagesCleared',
    target: 3,
  },
  {
    id: 'quest_speed_3500',
    title: 'Turbo Keystroke',
    description: 'Reach 3,500 Top Speed on the treadmills or keys.',
    rewardGems: 75,
    metric: 'topSpeed',
    target: 3_500,
  },
  {
    id: 'quest_wins_25',
    title: 'Win Streak Hunter',
    description: 'Earn 25 Total Wins (use 2x Continue chains for faster Wins!).',
    rewardGems: 110,
    metric: 'winsEarned',
    target: 25,
  },
  {
    id: 'quest_stages_6',
    title: 'Candy Barrier Breaker',
    description: 'Clear 6 different Obby Stages to grind toward Candy upgrades.',
    rewardGems: 160,
    metric: 'stagesCleared',
    target: 6,
  },
  {
    id: 'quest_speed_150k',
    title: 'Candy Hyperdrive',
    description: 'Push your Top Speed past 150,000.',
    rewardGems: 12_000,
    metric: 'topSpeed',
    target: 150_000,
  },
  {
    id: 'quest_stages_10',
    title: 'Very Hard Conqueror',
    description: 'Complete 10 different Obby Stages (including Very Hard!).',
    rewardGems: 35_000,
    metric: 'stagesCleared',
    target: 10,
  },
  {
    id: 'quest_rebirth_2',
    title: 'Double Rebirth Mastery',
    description: 'Complete 2 Rebirths to earn a massive Admin Gem cache.',
    rewardGems: 65_000,
    metric: 'rebirths',
    target: 2,
  },
  {
    id: 'quest_speed_2m',
    title: 'Admin Legend Trial',
    description: 'Reach 2,000,000 Top Speed to unlock the final 150K Gem stash!',
    rewardGems: 150_000,
    metric: 'topSpeed',
    target: 2_000_000,
  },
];

export function getQuestProgress(quest: QuestDefinition, save: PlayerSaveData): number {
  switch (quest.metric) {
    case 'steps':
      return save.totalSteps;
    case 'topSpeed':
      return save.topSpeed;
    case 'stagesCleared':
      return Object.values(save.completedStages).reduce((sum, arr) => sum + (arr?.length ?? 0), 0);
    case 'winsEarned':
      return save.totalWinsEarned;
    case 'rebirths':
      return save.rebirths;
  }
}

export const STAGE_DEFINITIONS: StageDefinition[] = [
  { stageNumber: 1, name: 'QWERTY Warmup', subtitle: 'Easy Starter Keycaps & Wide Lanes', tier: 'Easy' },
  { stageNumber: 2, name: 'Spacebar Hop', subtitle: 'Gentle Bounces & Chocolate Bridges', tier: 'Easy' },
  { stageNumber: 3, name: 'Shift Lane', subtitle: 'Color Keycaps & First Moving Key', tier: 'Easy' },
  { stageNumber: 4, name: 'Turbo Dash', subtitle: 'Ascending Key Steps & Candy Slalom', tier: 'Easy' },
  { stageNumber: 5, name: 'Bounce Key Trio', subtitle: 'Spring Keycaps & Dual Wall Corridor', tier: 'Easy' },
  { stageNumber: 6, name: 'Dual Key Bridge', subtitle: 'Twin Safe Lanes & First Slow Laser', tier: 'Easy' },
  { stageNumber: 7, name: 'Floating F-Row', subtitle: 'Gliding Keys & Candy Wall Hurdles', tier: 'Easy' },
  { stageNumber: 8, name: 'Keyboard Cruise', subtitle: 'Moving CTRL & Sweeping Laser Gate', tier: 'Easy' },
  { stageNumber: 9, name: 'Laser Matrix', subtitle: 'Narrow Keys & Triple Sweeping Lasers', tier: 'Very Hard' },
  { stageNumber: 10, name: 'Moving Wave Gauntlet', subtitle: 'Oscillating Mechanical Keys & Maze', tier: 'Very Hard' },
  { stageNumber: 11, name: 'Ghost Blink Abyss', subtitle: 'Vanishing Keycaps Over the Void', tier: 'Very Hard' },
  { stageNumber: 12, name: 'Firewall Laser Grid', subtitle: '5-Beam Sweeping Corridor & Jump Pads', tier: 'Very Hard' },
  { stageNumber: 13, name: 'Sky Key Stairway', subtitle: 'Vertical Keycap Climb & Cross Lasers', tier: 'Very Hard' },
  { stageNumber: 14, name: 'Hyper Shift Storm', subtitle: 'Moving Ghost Keys & Wall Slalom', tier: 'Very Hard' },
  { stageNumber: 15, name: 'Quantum Overdrive', subtitle: 'High-Speed Alternating Lasers & Void Hops', tier: 'Very Hard' },
  { stageNumber: 16, name: 'Omega Keycap Citadel', subtitle: 'Ultimate 16-Stage Mechanical Finale', tier: 'Very Hard' },
];

export const WORLDS: Record<WorldId, WorldConfig> = {
  world1: {
    id: 'world1',
    index: 1,
    name: 'Sky Keyboard Oasis',
    subtitle: 'Sunny Roblox Floating Islands & Giant Keyboard',
    difficulty: 'Normal',
    unlockWins: 0,
    unlockRebirths: 0,
    winReward: 1,
    speedBonusMult: 1,
    skyColor: '#38bdf8',
    fogColor: '#7dd3fc',
    accentColor: '#22d3ee',
    secondaryColor: '#a855f7',
    deckColor: '#1e293b',
    stageCount: STAGES_PER_WORLD,
  },
  world2: {
    id: 'world2',
    index: 2,
    name: 'Sunset Cyber Circuit',
    subtitle: 'Faster Waves, Sweeping Lasers & Ghost Keys',
    difficulty: 'Hard',
    unlockWins: 10,
    unlockRebirths: 0,
    winReward: 2,
    speedBonusMult: 2.2,
    skyColor: '#6d28d9',
    fogColor: '#a855f7',
    accentColor: '#f472b6',
    secondaryColor: '#38bdf8',
    deckColor: '#261342',
    stageCount: STAGES_PER_WORLD,
  },
  world3: {
    id: 'world3',
    index: 3,
    name: 'Emerald Quantum Core',
    subtitle: 'Extreme Switch Pistons & Firewall Gauntlet',
    difficulty: 'Extreme',
    unlockWins: 40,
    unlockRebirths: 1,
    winReward: 4,
    speedBonusMult: 5.0,
    skyColor: '#047857',
    fogColor: '#34d399',
    accentColor: '#fde047',
    secondaryColor: '#22d3ee',
    deckColor: '#0d2e29',
    stageCount: STAGES_PER_WORLD,
  },
};

export const WORLD_LIST: WorldConfig[] = [WORLDS.world1, WORLDS.world2, WORLDS.world3];

export const SPEED_SHOP_ITEMS: SpeedShopItem[] = [
  {
    id: 'switch_power',
    name: 'Tactile Switch Core',
    description: 'Increases base Speed gained per step (+1 per level).',
    category: 'stepPower',
    maxLevel: 15,
    baseCost: 35,
    costMultiplier: 1.7,
    effectPerLevel: 1,
    accent: '#22d3ee',
  },
  {
    id: 'keycap_springs',
    name: 'Spring Keycap Boots',
    description: 'Boosts jump height to clear wider key gaps and lasers.',
    category: 'jumpPower',
    maxLevel: 8,
    baseCost: 65,
    costMultiplier: 1.85,
    effectPerLevel: 1.2,
    accent: '#a855f7',
  },
  {
    id: 'turbo_coil',
    name: 'Aviator Turbo Coil',
    description: 'Enhances sprint speed bonus & air control responsiveness.',
    category: 'sprintBoost',
    maxLevel: 10,
    baseCost: 80,
    costMultiplier: 1.8,
    effectPerLevel: 0.08,
    accent: '#f59e0b',
  },
];

export const WINS_SHOP_ITEMS: WinsShopItem[] = [
  {
    id: 'speed_chip',
    name: 'RGB Speed Amplifier',
    description: 'Multiplies all Speed gained from every step (+0.5x per level).',
    category: 'speedMult',
    maxLevel: 12,
    baseCost: 1,
    costMultiplier: 1.9,
    effectValue: 0.5,
    accent: '#38bdf8',
  },
  {
    id: 'win_chip',
    name: 'Overclock Win Chip',
    description: 'Multiplies all Wins earned at Finish Lines (+0.5x per level).',
    category: 'winMult',
    maxLevel: 10,
    baseCost: 2,
    costMultiplier: 2.05,
    effectValue: 0.5,
    accent: '#facc15',
  },
  {
    id: 'ability_double_jump',
    name: 'Double Jump Switch',
    description: 'Special Ability: Press Jump again in mid-air for a second boost!',
    category: 'ability',
    maxLevel: 1,
    baseCost: 2,
    costMultiplier: 1,
    effectValue: 1,
    accent: '#34d399',
  },
  {
    id: 'ability_laser_shield',
    name: 'Firewall Laser Shield',
    description: 'Special Ability: Absorbs 1 laser hit per stage.',
    category: 'ability',
    maxLevel: 1,
    baseCost: 4,
    costMultiplier: 1,
    effectValue: 1,
    accent: '#22d3ee',
  },
  {
    id: 'auto_macro',
    name: 'Macro Auto-Tapper',
    description: 'Special Ability: Passively generates bonus steps every second!',
    category: 'autoStep',
    maxLevel: 8,
    baseCost: 3,
    costMultiplier: 2.1,
    effectValue: 1,
    accent: '#34d399',
  },
  {
    id: 'effect_halo',
    name: 'Neon Orbit Aura',
    description: 'Character Effect: Rotating neon energy ring & +20% Speed gain.',
    category: 'effect',
    maxLevel: 1,
    baseCost: 3,
    costMultiplier: 1,
    effectValue: 1.2,
    trailColor: '#22d3ee',
    accent: '#22d3ee',
  },
  {
    id: 'effect_crown',
    name: 'Golden Escape Crown',
    description: 'Character Effect: Floating 3D gold crown & +35% Speed gain.',
    category: 'effect',
    maxLevel: 1,
    baseCost: 10,
    costMultiplier: 1,
    effectValue: 1.35,
    trailColor: '#facc15',
    accent: '#facc15',
  },
  {
    id: 'trail_cyan',
    name: 'Cyan Pulse Trail',
    description: 'Trail: Neon cyan photon trail (+15% Speed gain when equipped).',
    category: 'trail',
    maxLevel: 1,
    baseCost: 1,
    costMultiplier: 1,
    effectValue: 1.15,
    trailColor: '#22d3ee',
    accent: '#22d3ee',
  },
  {
    id: 'trail_gold',
    name: 'Solar Gold Trail',
    description: 'Trail: Blazing gold trail (+25% Speed gain when equipped).',
    category: 'trail',
    maxLevel: 1,
    baseCost: 5,
    costMultiplier: 1,
    effectValue: 1.25,
    trailColor: '#facc15',
    accent: '#facc15',
  },
  {
    id: 'trail_prism',
    name: 'Prismatic Rainbow Trail',
    description: 'Trail: Mythic rainbow trail (+50% Speed gain when equipped).',
    category: 'trail',
    maxLevel: 1,
    baseCost: 16,
    costMultiplier: 1,
    effectValue: 1.5,
    trailColor: '#ec4899',
    accent: '#ec4899',
  },
];

export const PETS: Record<string, PetDefinition> = {
  blue_switch: {
    id: 'blue_switch',
    name: 'Blue Switchling',
    rarity: 'Common',
    speedMultiplier: 1.4,
    bodyColor: '#38bdf8',
    accentColor: '#e0f2fe',
    glowColor: '#0284c7',
    shape: 'keycap',
  },
  red_pup: {
    id: 'red_pup',
    name: 'Cherry Red Cube',
    rarity: 'Common',
    speedMultiplier: 1.6,
    bodyColor: '#f43f5e',
    accentColor: '#ffe4e6',
    glowColor: '#e11d48',
    shape: 'keycap',
  },
  tactile_slime: {
    id: 'tactile_slime',
    name: 'Violet Tactile',
    rarity: 'Rare',
    speedMultiplier: 2.1,
    bodyColor: '#a855f7',
    accentColor: '#f3e8ff',
    glowColor: '#7e22ce',
    shape: 'keycap',
  },
  golden_key: {
    id: 'golden_key',
    name: 'Golden Artisan',
    rarity: 'Epic',
    speedMultiplier: 3.0,
    bodyColor: '#facc15',
    accentColor: '#fef9c3',
    glowColor: '#ca8a04',
    shape: 'keycap',
  },
  neon_mouse: {
    id: 'neon_mouse',
    name: 'Neon Mousey',
    rarity: 'Rare',
    speedMultiplier: 3.4,
    bodyColor: '#06b6d4',
    accentColor: '#ecfeff',
    glowColor: '#22d3ee',
    shape: 'mouse',
  },
  rgb_duck: {
    id: 'rgb_duck',
    name: 'Cyber Duck',
    rarity: 'Epic',
    speedMultiplier: 4.8,
    bodyColor: '#fbbf24',
    accentColor: '#f97316',
    glowColor: '#fde047',
    shape: 'duck',
  },
  usb_dragon: {
    id: 'usb_dragon',
    name: 'USB Dragonfly',
    rarity: 'Legendary',
    speedMultiplier: 6.5,
    bodyColor: '#ec4899',
    accentColor: '#38bdf8',
    glowColor: '#db2777',
    shape: 'dragon',
  },
  prism_golem: {
    id: 'prism_golem',
    name: 'Prism Keycap',
    rarity: 'Legendary',
    speedMultiplier: 9.0,
    bodyColor: '#34d399',
    accentColor: '#d1fae5',
    glowColor: '#10b981',
    shape: 'core',
  },
  quantum_esc: {
    id: 'quantum_esc',
    name: 'Quantum ESC Core',
    rarity: 'Mythic',
    speedMultiplier: 15.0,
    bodyColor: '#f472b6',
    accentColor: '#fef08a',
    glowColor: '#22d3ee',
    shape: 'core',
  },
  candy_dragon: {
    id: 'candy_dragon',
    name: 'Candy Crown Dragon',
    rarity: 'Mythic',
    speedMultiplier: 45.0,
    bodyColor: '#f43f5e',
    accentColor: '#fde047',
    glowColor: '#ec4899',
    shape: 'dragon',
  },
  omega_crown_core: {
    id: 'omega_crown_core',
    name: 'Omega 12M Infinity',
    rarity: 'Mythic',
    speedMultiplier: 120.0,
    bodyColor: '#fbbf24',
    accentColor: '#22d3ee',
    glowColor: '#f59e0b',
    shape: 'core',
  },
};

export const EGGS: EggDefinition[] = [
  {
    id: 'egg_basic',
    name: 'Mechanical Key Egg',
    subtitle: 'Common · Rare · Epic',
    costWins: 1,
    accent: '#22d3ee',
    pool: [
      { petId: 'blue_switch', weight: 42 },
      { petId: 'red_pup', weight: 32 },
      { petId: 'tactile_slime', weight: 18 },
      { petId: 'golden_key', weight: 8 },
    ],
  },
  {
    id: 'egg_cyber',
    name: 'Cyber Circuit Egg',
    subtitle: 'Rare · Epic · Legendary',
    costWins: 6,
    accent: '#f472b6',
    pool: [
      { petId: 'neon_mouse', weight: 48 },
      { petId: 'rgb_duck', weight: 34 },
      { petId: 'usb_dragon', weight: 18 },
    ],
  },
  {
    id: 'egg_quantum',
    name: 'Quantum Core Egg',
    subtitle: 'Legendary · Mythic',
    costWins: 22,
    accent: '#34d399',
    pool: [
      { petId: 'usb_dragon', weight: 45 },
      { petId: 'prism_golem', weight: 38 },
      { petId: 'quantum_esc', weight: 17 },
    ],
  },
  {
    id: 'egg_omega_12m',
    name: 'Omega 12M Diamond Egg',
    subtitle: 'Mythic · 12 Million Ultra Egg!',
    costWins: 12_000_000,
    costGems: 25_000,
    accent: '#fbbf24',
    pool: [
      { petId: 'quantum_esc', weight: 46 },
      { petId: 'candy_dragon', weight: 38 },
      { petId: 'omega_crown_core', weight: 16 },
    ],
  },
];

export const ITEMS_CATALOG: ItemDefinition[] = [
  { id: 'item_choco_pretzel', name: 'Chocolate Pretzel', rarity: 'Common', baseBoostPct: 3, winCost: 1, gemCost: 5, accent: '#a16207', icon: '🥨' },
  { id: 'item_cupcake_mic', name: 'Cupcake Mic', rarity: 'Common', baseBoostPct: 5, winCost: 2, gemCost: 10, accent: '#f472b6', icon: '🧁' },
  { id: 'item_marshmallow_helm', name: 'Marshmallow Helmet', rarity: 'Rare', baseBoostPct: 10, winCost: 5, gemCost: 22, accent: '#e2e8f0', icon: '🪖' },
  { id: 'item_caramel_scooter', name: 'Caramel Scooter', rarity: 'Rare', baseBoostPct: 15, winCost: 10, gemCost: 40, accent: '#f59e0b', icon: '🛴' },
  { id: 'item_candy_staff', name: 'Candy Cane Staff', rarity: 'Epic', baseBoostPct: 24, winCost: 22, gemCost: 75, accent: '#ef4444', icon: '🍭' },
  { id: 'item_cocoa_crown', name: 'Cocoa Butter Crown', rarity: 'Epic', baseBoostPct: 35, winCost: 45, gemCost: 140, accent: '#d97706', icon: '👑' },
  { id: 'item_keycap_shield', name: 'Keycap Guard Shield', rarity: 'Legendary', baseBoostPct: 50, winCost: 90, gemCost: 280, accent: '#22d3ee', icon: '🛡️' },
  { id: 'item_neon_jet', name: 'Neon Keyboard Jet', rarity: 'Legendary', baseBoostPct: 75, winCost: 200, gemCost: 600, accent: '#a855f7', icon: '🚀' },
  { id: 'item_quantum_wing', name: 'Quantum Wingpack', rarity: 'Mythic', baseBoostPct: 110, winCost: 450, gemCost: 1400, accent: '#34d399', icon: '🪽' },
  { id: 'item_infinity_blade', name: 'Omega Candy Blade', rarity: 'Mythic', baseBoostPct: 180, winCost: 1200, gemCost: 3500, accent: '#fbbf24', icon: '⚔️' },
];

export function getItemEffectiveBoostPct(itemId: string, tier: number): number {
  const def = ITEMS_CATALOG.find((i) => i.id === itemId);
  if (!def) return 0;
  return Math.round(def.baseBoostPct * Math.pow(2.2, Math.max(0, tier - 1)));
}

export function getItemsShopStock(nowMs: number): { items: ItemDefinition[]; nextResetInMs: number } {
  const slotMs = 3 * 60 * 1000;
  const epoch = Math.floor(nowMs / slotMs);
  const nextResetInMs = slotMs - (nowMs % slotMs);
  const picked: ItemDefinition[] = [];
  for (let i = 0; i < 4; i++) {
    const idx = (epoch * 3 + i * 2) % ITEMS_CATALOG.length;
    picked.push(ITEMS_CATALOG[idx]);
  }
  return { items: picked, nextResetInMs };
}

export const AURAS_CATALOG: AuraDefinition[] = [
  { id: 'aura_glow', name: 'Glow Aura', description: 'Soft electric cyan glow (+12% Speed)', boostPct: 12, winCost: 2, gemCost: 15, color: '#22d3ee' },
  { id: 'aura_wind', name: 'Wind Aura', description: 'Swirling sky breeze (+25% Speed)', boostPct: 25, winCost: 6, gemCost: 40, color: '#34d399' },
  { id: 'aura_candy', name: 'Candy Pop Aura', description: 'Cotton candy sparkles (+45% Speed)', boostPct: 45, winCost: 14, gemCost: 90, color: '#f472b6' },
  { id: 'aura_flame', name: 'Flame Aura', description: 'Blazing magma rings (+75% Speed)', boostPct: 75, winCost: 35, gemCost: 180, color: '#f97316' },
  { id: 'aura_vip', name: 'VIP Aura', description: 'Golden VIP champion halo (+120% Speed)', boostPct: 120, winCost: 85, gemCost: 400, color: '#facc15' },
  { id: 'aura_quantum', name: 'Quantum Aura', description: 'Transcendent void core (+220% Speed)', boostPct: 220, winCost: 240, gemCost: 950, color: '#a855f7' },
];

export const TRAILS_CATALOG: TrailCatalogItem[] = [
  { id: 'GreenTrail', name: 'Green Trail', description: 'Fresh emerald ribbon (+10% Speed)', effectMult: 1.1, winCost: 1, gemCost: 0, color: '#22c55e' },
  { id: 'BlueTrail', name: 'Blue Trail', description: 'Cobalt neon streak (+18% Speed)', effectMult: 1.18, winCost: 3, gemCost: 0, color: '#3b82f6' },
  { id: 'RedTrail', name: 'Red Trail', description: 'Cherry crimson beam (+28% Speed)', effectMult: 1.28, winCost: 6, gemCost: 0, color: '#ef4444' },
  { id: 'VIPTrail', name: 'VIP Trail', description: 'Golden VIP ribbon (+40% Speed)', effectMult: 1.4, winCost: 0, gemCost: 45, color: '#facc15' },
  { id: 'RainbowTrail', name: 'Rainbow Trail', description: 'Prismatic chroma arc (+55% Speed)', effectMult: 1.55, winCost: 15, gemCost: 80, color: '#ec4899', rainbow: true },
  { id: 'GalaxyTrail', name: 'Galaxy Trail', description: 'Deep nebula starstream (+75% Speed)', effectMult: 1.75, winCost: 30, gemCost: 150, color: '#8b5cf6' },
  { id: 'CosmicTrail', name: 'Cosmic Trail', description: 'Solar flare shockwave (+100% Speed)', effectMult: 2.0, winCost: 65, gemCost: 280, color: '#06b6d4' },
  { id: 'VoidTrail', name: 'Void Trail', description: 'Dark matter distortion (+130% Speed)', effectMult: 2.3, winCost: 120, gemCost: 480, color: '#6366f1' },
  { id: 'SupernovaTrail', name: 'Supernova Trail', description: 'Exploding star core (+170% Speed)', effectMult: 2.7, winCost: 220, gemCost: 850, color: '#f97316' },
  { id: 'GodlikeTrail', name: 'Godlike Trail', description: 'Radiant golden aura (+220% Speed)', effectMult: 3.2, winCost: 400, gemCost: 1500, color: '#fbbf24' },
  { id: 'DivineTrail', name: 'Divine Trail', description: 'Celestial pearl wings (+280% Speed)', effectMult: 3.8, winCost: 750, gemCost: 2600, color: '#f472b6' },
  { id: 'TranscendentTrail', name: 'Transcendent Trail', description: 'Pure prism warp (+360% Speed)', effectMult: 4.6, winCost: 1400, gemCost: 4500, color: '#2dd4bf', rainbow: true },
  { id: 'InfinityTrail', name: 'Infinity Trail', description: 'Infinite overdrive wave (+480% Speed)', effectMult: 5.8, winCost: 3000, gemCost: 9000, color: '#38bdf8', rainbow: true },
  { id: 'WildTrail', name: 'Wild Trail', description: 'Unstoppable rainbow vortex (+650% Speed)', effectMult: 7.5, winCost: 6500, gemCost: 18000, color: '#f43f5e', rainbow: true },
];

export const TREADMILL_SKINS: TreadmillSkinDefinition[] = [
  { id: 'default', name: 'Classic Mechanical', description: 'Standard dark steel chassis & neon trim.', gemCost: 0, primaryColor: '#0f172a', accentColor: '#22d3ee' },
  { id: 'arcade', name: 'Retro Arcade', description: 'Electric purple synthwave stripes.', gemCost: 60, primaryColor: '#311042', accentColor: '#f472b6' },
  { id: 'candy', name: 'Cotton Candy Swirl', description: 'Frosted pink & mint sugar chassis.', gemCost: 140, primaryColor: '#831843', accentColor: '#fbcfe8' },
  { id: 'chocolate', name: 'Chocolate Wafer', description: 'Rich cocoa blocks with gold belts.', gemCost: 260, primaryColor: '#451a03', accentColor: '#fbbf24' },
  { id: 'neon', name: 'Cyber Emerald Neon', description: 'Overclocked matrix laser rails.', gemCost: 500, primaryColor: '#022c22', accentColor: '#34d399' },
];

export const SOUND_PACKS: SoundPackDefinition[] = [
  { id: 'creamy', name: 'Creamy', subtitle: 'Deep thocky lubricated mechanical switches', gemCost: 0, isPremium: false, accent: '#38bdf8' },
  { id: 'chocolate', name: 'Chocolate', subtitle: 'Warm cocoa damped linear taps', gemCost: 0, isPremium: false, accent: '#b45309' },
  { id: 'candy', name: 'Candy', subtitle: 'Sweet bright pop-key clicks', gemCost: 0, isPremium: false, accent: '#f472b6' },
  { id: 'clicky', name: 'Clicky', subtitle: 'Crisp tactile blue-switch snap', gemCost: 0, isPremium: false, accent: '#22c55e' },
  { id: 'premium', name: 'Premium Gold', subtitle: 'Studio artisan brass-plate acoustic chime', gemCost: 45, isPremium: true, accent: '#facc15' },
  { id: 'water', name: 'Water', subtitle: 'Fluid droplet splash keystrokes', gemCost: 65, isPremium: true, accent: '#06b6d4' },
  { id: 'bubble', name: 'Bubble', subtitle: 'Bouncy soap-bubble pops on every step', gemCost: 85, isPremium: true, accent: '#ec4899' },
  { id: 'typewriter', name: 'Typewriter', subtitle: 'Classic vintage iron clack & bell snap', gemCost: 110, isPremium: true, accent: '#94a3b8' },
  { id: 'model_m', name: 'Model M', subtitle: 'Buckling-spring retro mechanical thunder', gemCost: 140, isPremium: true, accent: '#f97316' },
  { id: 'lava', name: 'Lava', subtitle: 'Molten bass rumble switch resonance', gemCost: 180, isPremium: true, accent: '#ef4444' },
  { id: 'honey', name: 'Honey', subtitle: 'Smooth amber golden cushion taps', gemCost: 220, isPremium: true, accent: '#eab308' },
  { id: 'snow', name: 'Snow', subtitle: 'Crystalline frost crunch on keycaps', gemCost: 260, isPremium: true, accent: '#bae6fd' },
  { id: 'slime', name: 'Slime', subtitle: 'Squishy gelatin bounce clicks', gemCost: 320, isPremium: true, accent: '#4ade80' },
];

export const GEM_SHOP_PASSES: GemShopPassDefinition[] = [
  { id: 'pass_2x_speed', name: '2x Speed Pass', description: 'Permanently doubles ALL Speed gained from steps & treadmills!', gemCost: 180, category: 'pass', accent: '#22d3ee', icon: '⚡' },
  { id: 'pass_2x_wins', name: '2x Wins Pass', description: 'Permanently doubles ALL Wins earned from obby clears!', gemCost: 260, category: 'pass', accent: '#facc15', icon: '🏆' },
  { id: 'pass_vip', name: 'VIP Crown Pass', description: '+50% Speed & Wins + VIP Halo badge!', gemCost: 420, category: 'pass', accent: '#a855f7', icon: '👑' },
  { id: 'pass_custom_speed', name: 'Custom Speed Pro', description: 'Unlocks ultra-smooth Custom Speed slider & cap tuner!', gemCost: 50, category: 'pass', accent: '#34d399', icon: '🎛️' },
  { id: 'boost_speed_5m', name: '2x Speed Boost (5 Min)', description: 'Instant 5-minute 2x Speed surge stacked with everything!', gemCost: 25, category: 'boost', accent: '#38bdf8', icon: '🚀' },
  { id: 'pack_wins_bundle', name: 'Mega Wins Pack (+150 Wins)', description: 'Convert hard-earned Gems straight into +150 Wins!', gemCost: 120, category: 'bundle', accent: '#f59e0b', icon: '💰' },
  { id: 'pack_speed_bundle', name: 'Hyper Speed Pack (+250K Speed)', description: 'Instant +250,000 Speed surge using Gems!', gemCost: 160, category: 'bundle', accent: '#ec4899', icon: '⚡' },
];

export const TIKFINITY_EFFECTS: TikfinityEffectDefinition[] = [
  { id: 'banana_slip', name: 'Banana Slip', description: 'Sudden spinout slip impulse every few seconds!', icon: '🍌', accent: '#facc15' },
  { id: 'jail', name: 'Jail Cage', description: 'Locks a mini prison cage around your character!', icon: '⛓️', accent: '#94a3b8' },
  { id: 'explode', name: 'Explode Pop', description: 'Periodic firework blast & upward bounce!', icon: '💥', accent: '#ef4444' },
  { id: 'tiny', name: 'Tiny Mode', description: 'Shrinks your runner down to mini ant size!', icon: '🐜', accent: '#34d399' },
  { id: 'invisible', name: 'Invisible Ghost', description: 'Makes your character sneaky translucent ghost!', icon: '👻', accent: '#a855f7' },
  { id: 'disco', name: 'Disco Party', description: 'Cycling RGB neon disco club lights!', icon: '🪩', accent: '#ec4899' },
  { id: 'blur', name: 'Speed Blur', description: 'Cinematic motion blur lens overlay!', icon: '😵‍💫', accent: '#38bdf8' },
  { id: 'earthquake', name: 'Earthquake', description: 'Continuous dramatic camera rumble shake!', icon: '🌋', accent: '#f97316' },
  { id: 'first_person', name: 'First Person', description: 'Locks camera into intense close-up view!', icon: '👁️', accent: '#22d3ee' },
];

export const AVATAR_SKINS: AvatarSkinDefinition[] = [
  { id: 'streetwear', name: 'Sky Streetwear', subtitle: 'Default cool hoodie & cyan visor', gemCost: 0, torsoColor: '#2563eb', pantsColor: '#1e293b', accentColor: '#22d3ee', skinTone: '#fde68a' },
  { id: 'candy_pop', name: 'Candy Pop Star', subtitle: 'Cotton candy pink & bubblegum drip', gemCost: 45, torsoColor: '#ec4899', pantsColor: '#701a75', accentColor: '#fbcfe8', skinTone: '#fed7aa' },
  { id: 'choco_king', name: 'Chocolate Monarch', subtitle: 'Rich cocoa coat with caramel trim', gemCost: 95, torsoColor: '#78350f', pantsColor: '#451a03', accentColor: '#fbbf24', skinTone: '#fde68a' },
  { id: 'gold_champ', name: 'Golden Champion', subtitle: 'Solid 24k escape champion suit', gemCost: 220, torsoColor: '#eab308', pantsColor: '#713f12', accentColor: '#ffffff', skinTone: '#fef08a' },
  { id: 'quantum_void', name: 'Quantum Void Walker', subtitle: 'Cosmic neon violet stealth gear', gemCost: 450, torsoColor: '#4c1d95', pantsColor: '#0f172a', accentColor: '#34d399', skinTone: '#cbd5e1' },
];

export const STAGE_TELEPORT_WINS_REQ: number[] = [
  0, 2, 5, 10, 18, 28, 42, 60, 85, 120, 165, 220, 290, 380, 500, 750,
];

export const RIVAL_LEADERBOARD: LeaderboardEntry[] = [
  {
    id: 'npc_1',
    name: 'QuantumEscaper',
    isPlayer: false,
    topSpeed: 125000,
    wins: 148,
    rebirths: 8,
    bestTimeWorld1: 7.4,
    bestTimeWorld2: 9.8,
    bestTimeWorld3: 12.2,
  },
  {
    id: 'npc_2',
    name: 'CherryMX_Blaze',
    isPlayer: false,
    topSpeed: 64200,
    wins: 92,
    rebirths: 6,
    bestTimeWorld1: 8.6,
    bestTimeWorld2: 11.2,
    bestTimeWorld3: 14.5,
  },
  {
    id: 'npc_3',
    name: 'TurboSpacebar',
    isPlayer: false,
    topSpeed: 28900,
    wins: 54,
    rebirths: 4,
    bestTimeWorld1: 10.2,
    bestTimeWorld2: 13.1,
    bestTimeWorld3: 17.8,
  },
  {
    id: 'npc_4',
    name: 'NeonObbyPro',
    isPlayer: false,
    topSpeed: 12400,
    wins: 31,
    rebirths: 3,
    bestTimeWorld1: 12.1,
    bestTimeWorld2: 15.6,
    bestTimeWorld3: 22.4,
  },
  {
    id: 'npc_5',
    name: 'KeycapKing99',
    isPlayer: false,
    topSpeed: 5100,
    wins: 18,
    rebirths: 2,
    bestTimeWorld1: 14.5,
    bestTimeWorld2: 18.9,
    bestTimeWorld3: null,
  },
  {
    id: 'npc_6',
    name: 'ShiftRunner_YT',
    isPlayer: false,
    topSpeed: 2150,
    wins: 9,
    rebirths: 1,
    bestTimeWorld1: 17.8,
    bestTimeWorld2: 24.1,
    bestTimeWorld3: null,
  },
  {
    id: 'npc_7',
    name: 'CyberSwitchX',
    isPlayer: false,
    topSpeed: 840,
    wins: 4,
    rebirths: 0,
    bestTimeWorld1: 21.4,
    bestTimeWorld2: null,
    bestTimeWorld3: null,
  },
];

export function getItemCost(baseCost: number, costMultiplier: number, currentLevel: number): number {
  return Math.round(baseCost * Math.pow(costMultiplier, currentLevel));
}

export function getRebirthRequirement(rebirths: number): { speed: number; wins: number } {
  return {
    speed: Math.round(250 * Math.pow(2.6, rebirths)),
    wins: Math.round(1 + rebirths * 2),
  };
}

export function getMaxEquippedPets(rebirths: number): number {
  return rebirths >= 2 ? 4 : 3;
}

export function getStageKey(worldId: WorldId, stageNumber: number): string {
  return `${worldId}_s${stageNumber}`;
}

export function getEquippedPetMultiplier(save: PlayerSaveData): number {
  let petMult = 1;
  for (const owned of save.ownedPets) {
    if (owned.equipped && PETS[owned.petId]) {
      petMult += PETS[owned.petId].speedMultiplier - 1;
    }
  }
  return petMult;
}

export function getPetSellReward(pet: PetDefinition): { wins: number; speed: number } {
  switch (pet.rarity) {
    case 'Common':
      return { wins: 0, speed: 60 };
    case 'Rare':
      return { wins: 1, speed: 120 };
    case 'Epic':
      return { wins: 3, speed: 300 };
    case 'Legendary':
      return { wins: 8, speed: 800 };
    case 'Mythic':
      return { wins: 20, speed: 2500 };
  }
}

export function computeDerivedStats(save: PlayerSaveData) {
  const world = WORLDS[save.currentWorld];
  const switchLvl = save.speedShopLevels['switch_power'] ?? 0;
  const jumpLvl = save.speedShopLevels['keycap_springs'] ?? 0;
  const turboLvl = save.speedShopLevels['turbo_coil'] ?? 0;

  const winChipLvl = save.winsShopLevels['win_chip'] ?? 0;
  const speedChipLvl = save.winsShopLevels['speed_chip'] ?? 0;
  const autoLvl = save.winsShopLevels['auto_macro'] ?? 0;
  const hasDoubleJump = (save.winsShopLevels['ability_double_jump'] ?? 0) > 0;
  const hasLaserShield = (save.winsShopLevels['ability_laser_shield'] ?? 0) > 0;

  const baseStep = 1 + switchLvl;
  const rebirthSpeedMult = 1 + save.rebirths * 1.5;
  const winsSpeedMult = 1 + speedChipLvl * 0.5;
  const petMult = getEquippedPetMultiplier(save);

  let trailMult = 1;
  if (save.equippedTrailId) {
    const trailItem = WINS_SHOP_ITEMS.find((i) => i.id === save.equippedTrailId);
    if (trailItem) trailMult = trailItem.effectValue;
    const catTrail = TRAILS_CATALOG.find((t) => t.id === save.equippedTrailId);
    if (catTrail) trailMult = catTrail.effectMult;
  }

  let effectMult = 1;
  if (save.equippedEffectId) {
    const effectItem = WINS_SHOP_ITEMS.find((i) => i.id === save.equippedEffectId);
    if (effectItem) effectMult = effectItem.effectValue;
  }

  let auraMult = 1;
  if (save.equippedAuraId) {
    const aura = AURAS_CATALOG.find((a) => a.id === save.equippedAuraId);
    if (aura) auraMult = 1 + aura.boostPct / 100;
  }

  let itemsBoostPct = 0;
  for (const owned of save.ownedItems ?? []) {
    if (owned.equipped) {
      itemsBoostPct += getItemEffectiveBoostPct(owned.itemId, owned.tier);
    }
  }
  const itemsMult = 1 + itemsBoostPct / 100;

  const has2xSpeedPass = (save.unlockedGemPasses ?? []).includes('pass_2x_speed') ? 2 : 1;
  const hasVipPass = (save.unlockedGemPasses ?? []).includes('pass_vip') ? 1.5 : 1;
  const activeBoostMult = save.speedBoostEndsAt > Date.now() ? 2 : 1;

  const totalSpeedMultiplier =
    rebirthSpeedMult *
    winsSpeedMult *
    petMult *
    trailMult *
    effectMult *
    auraMult *
    itemsMult *
    has2xSpeedPass *
    hasVipPass *
    activeBoostMult *
    world.speedBonusMult;
  const stepGain = Math.max(1, Math.round(baseStep * totalSpeedMultiplier));

  const rebirthWinMult = 1 + save.rebirths * 1.0;
  const chipWinMult = 1 + winChipLvl * 0.5;
  const has2xWinsPass = (save.unlockedGemPasses ?? []).includes('pass_2x_wins') ? 2 : 1;
  const totalWinMultiplier = rebirthWinMult * chipWinMult * has2xWinsPass * hasVipPass;
  const getStageWinReward = (stageNumber: number) =>
    Math.max(1, Math.round(stageNumber * world.winReward * totalWinMultiplier));
  const winsPerStageClear = getStageWinReward(save.currentStage);

  const jumpVelocity = 17.0 + jumpLvl * 1.25;
  const sprintFactor = 1.35 + turboLvl * 0.06;

  const rawDelta = Math.max(0, save.speed - BASE_SPEED);
  const baseMoveCurve = 12.0 + Math.min(22.0, Math.pow(rawDelta, 0.42) * 1.2);
  const megaSpeedBonus = rawDelta > 1000 ? Math.log10(1 + (rawDelta - 1000) / 500) * 3.8 : 0;
  const rawMoveSpeed = Math.min(62.0, baseMoveCurve + megaSpeedBonus);
  const moveSpeed = save.customSpeedEnabled
    ? Math.max(8, Math.min(rawMoveSpeed, Math.max(8, save.customSpeedCap || 60)))
    : rawMoveSpeed;

  return {
    stepGain,
    totalSpeedMultiplier,
    totalWinMultiplier,
    winsPerStageClear,
    getStageWinReward,
    jumpVelocity,
    sprintFactor,
    moveSpeed,
    rawMoveSpeed,
    itemsBoostPct,
    autoStepsPerSec: autoLvl * 1.5,
    hasDoubleJump,
    hasLaserShield,
  };
}

export function getEggPoolOddsWithLuck(
  egg: EggDefinition,
  luckMult = 1,
): Array<{ petId: string; weight: number; chancePct: number }> {
  const safeLuck = Math.max(1, luckMult);
  const maxBaseWeight = Math.max(...egg.pool.map((p) => p.weight));
  const logBoost = Math.log10(safeLuck);

  const weighted = egg.pool.map((entry) => {
    if (safeLuck <= 1) {
      return { petId: entry.petId, weight: entry.weight };
    }
    const pet = PETS[entry.petId];
    const rarityPower =
      pet?.rarity === 'Mythic'
        ? 1.55
        : pet?.rarity === 'Legendary'
          ? 1.35
          : pet?.rarity === 'Epic'
            ? 1.1
            : pet?.rarity === 'Rare'
              ? 0.75
              : 0.2;
    const rarityRatio = maxBaseWeight / Math.max(1, entry.weight);
    const mult =
      rarityRatio <= 1.01 && pet?.rarity === 'Common'
        ? 1
        : Math.pow(Math.max(1.25, rarityRatio), Math.min(4.8, logBoost * 0.76 * rarityPower));
    return {
      petId: entry.petId,
      weight: entry.weight * mult,
    };
  });

  const total = weighted.reduce((acc, p) => acc + p.weight, 0);
  return weighted.map((p) => ({
    petId: p.petId,
    weight: p.weight,
    chancePct: total > 0 ? (p.weight / total) * 100 : 0,
  }));
}

export function rollEgg(egg: EggDefinition, luckMult = 1): PetDefinition {
  const odds = getEggPoolOddsWithLuck(egg, luckMult);
  const total = odds.reduce((acc, p) => acc + p.weight, 0);
  let r = Math.random() * total;
  for (const entry of odds) {
    r -= entry.weight;
    if (r <= 0) {
      return PETS[entry.petId];
    }
  }
  return PETS[odds[0].petId];
}

export function getDailyStreakRewardPayout(dayNumber: number, save: PlayerSaveData) {
  const tier = DAILY_STREAK_REWARDS[((dayNumber - 1) % 8 + 8) % 8];
  const stats = computeDerivedStats(save);
  const speed = Math.max(tier.speedBonus, Math.round(stats.stepGain * tier.stepMult));
  const wins = Math.max(tier.winsBonus, Math.round(tier.winsBonus * (1 + save.rebirths * 0.5)));
  const gems = tier.gemsBonus;
  return { day: tier.day, speed, wins, gems, isSurprise: Boolean(tier.isSurprise) };
}

export function rollDay8SurprisePet(luckMult = 1): PetDefinition {
  if (luckMult >= 100) {
    return PETS.quantum_esc;
  }
  const r = Math.random() * 100;
  if (r < 20) return PETS.usb_dragon;
  if (r < 55) return PETS.rgb_duck;
  return PETS.tactile_slime;
}

export function getHourlyFreeWinPayout(save: PlayerSaveData) {
  const stats = computeDerivedStats(save);
  const wins = 2 + Math.floor(save.rebirths * 1);
  const speed = Math.max(200, stats.stepGain * 45);
  return { wins, speed };
}

export function getGameplayQuestPayout(quest: GameplayQuestDefinition, save: PlayerSaveData) {
  const stats = computeDerivedStats(save);
  const speed = Math.max(quest.rewardSpeed, Math.round(stats.stepGain * Math.max(20, quest.rewardWins * 15)));
  const wins = Math.max(quest.rewardWins, Math.round(quest.rewardWins * stats.totalWinMultiplier));
  return { speed, wins };
}

export function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatNumber(n: number): string {
  const fmt = (val: number, suffix: string) => `${val.toFixed(2).replace(/\.00$/, '')}${suffix}`;
  if (n >= 1e18) return fmt(n / 1e18, 'Qi');
  if (n >= 1e15) return fmt(n / 1e15, 'Qa');
  if (n >= 1e12) return fmt(n / 1e12, 'T');
  if (n >= 1_000_000_000) return fmt(n / 1_000_000_000, 'B');
  if (n >= 1_000_000) return fmt(n / 1_000_000, 'M');
  if (n >= 10_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return Math.floor(n).toLocaleString();
}
