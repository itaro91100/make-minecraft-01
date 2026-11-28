// Every number BLOCKVERSE runs on: world size, block kinds and their art tiles, the six regions,
// player body, classes, crafting, missions, achievements and the chaos events. One place to tune.

export const WORLD_SIZE = { x: 128, y: 72, z: 128, chunk: 16 };
export const TILE_PX = 32;
export const ATLAS_COLS = 8;

/** The atlas tiles, in the order textures.js paints them. */
export const TILES = [
  'grass_top', 'grass_side', 'dirt', 'stone', 'sand', 'sandstone', 'snow', 'ice',
  'log_side', 'log_top', 'leaves', 'basalt', 'crystal', 'starmetal', 'gold', 'planks',
  'brick', 'lava', 'obsidian', 'moss', 'glowstone', 'ember', 'frost', 'cache', 'bedrock', 'cloud',
];
export const T = Object.fromEntries(TILES.map((name, i) => [name, i]));

export const BLOCK = {
  AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, SAND: 4, SANDSTONE: 5, SNOW: 6, ICE: 7,
  LOG: 8, LEAVES: 9, BASALT: 10, CRYSTAL: 11, STARMETAL: 12, GOLD: 13, PLANK: 14,
  BRICK: 15, LAVA: 16, OBSIDIAN: 17, MOSS: 18, GLOWSTONE: 19, EMBER: 20, FROST: 21,
  CACHE: 22, BEDROCK: 23,
};

// tiles: [top, side, bottom] into the atlas. solid = blocks the body. glow = painted unlit so it
// reads as light in the dark. fluid = lava: walk-through, hurts. hard = seconds to mine by hand.
const def = (name, tiles, color, opts = {}) => ({
  name, tiles, color,
  solid: opts.solid ?? true,
  glow: opts.glow ?? false,
  fluid: opts.fluid ?? false,
  unbreakable: opts.unbreakable ?? false,
  hard: opts.hard ?? 0.9,
});

export const BLOCKS = [
  def('Air', [0, 0, 0], '#000000', { solid: false }),
  def('Verdant Turf', [T.grass_top, T.grass_side, T.dirt], '#5fa84a', { hard: 0.45 }),
  def('Loam', [T.dirt, T.dirt, T.dirt], '#8a5a36', { hard: 0.5 }),
  def('Greywall Stone', [T.stone, T.stone, T.stone], '#7b7f87', { hard: 1.0 }),
  def('Sunscar Sand', [T.sand, T.sand, T.sand], '#dcc578', { hard: 0.35 }),
  def('Dune Rock', [T.sandstone, T.sandstone, T.sandstone], '#c2a468', { hard: 0.8 }),
  def('Hoarfrost', [T.snow, T.snow, T.snow], '#eaf4ff', { hard: 0.3 }),
  def('Glass Ice', [T.ice, T.ice, T.ice], '#9ed8f0', { hard: 0.6 }),
  def('Ancient Bark', [T.log_top, T.log_side, T.log_top], '#6b4a2b', { hard: 0.8 }),
  def('Canopy Weave', [T.leaves, T.leaves, T.leaves], '#3f9b58', { hard: 0.25 }),
  def('Emberrock', [T.basalt, T.basalt, T.basalt], '#4b4148', { hard: 1.2 }),
  def('Lumen Crystal', [T.crystal, T.crystal, T.crystal], '#57e6d8', { hard: 1.3, glow: true }),
  def('Starmetal', [T.starmetal, T.starmetal, T.starmetal], '#ffd166', { hard: 1.6, glow: true }),
  def('Sun Gold', [T.gold, T.gold, T.gold], '#f7b32b', { hard: 0.7, glow: true }),
  def('Cut Plank', [T.planks, T.planks, T.planks], '#b98a52', { hard: 0.5 }),
  def('Rune Brick', [T.brick, T.brick, T.brick], '#8d6a72', { hard: 1.1 }),
  def('Chaos Lava', [T.lava, T.lava, T.lava], '#ff6a1f', { solid: false, fluid: true, glow: true, hard: 99 }),
  def('Voidglass', [T.obsidian, T.obsidian, T.obsidian], '#2b2436', { hard: 1.8 }),
  def('Mossveil', [T.moss, T.moss, T.moss], '#6b8f4a', { hard: 0.6 }),
  def('Sparkstone', [T.glowstone, T.glowstone, T.glowstone], '#ffe08a', { hard: 0.85, glow: true }),
  def('Cinder Ember', [T.ember, T.ember, T.ember], '#ff8a3d', { hard: 0.3, glow: true }),
  def('Storm Frost', [T.frost, T.frost, T.frost], '#bfe8ff', { hard: 0.3, glow: true }),
  def('Chaos Cache', [T.cache, T.cache, T.cache], '#ffb347', { hard: 0.6, glow: true }),
  def('Bedrock', [T.bedrock, T.bedrock, T.bedrock], '#23232b', { hard: 99, unbreakable: true }),
];

/** Blocks the player starts with in the hotbar (id, count). */
export const START_PACK = { [BLOCK.PLANK]: 24, [BLOCK.BRICK]: 12, [BLOCK.GLOWSTONE]: 6, [BLOCK.STONE]: 8 };

export const PLAYER = {
  width: 0.62,
  height: 1.78,
  eye: 1.62,
  walk: 5.2,
  sprint: 8.2,
  jump: 8.4,
  gravity: 27,
  reach: 6.2,
  maxHealth: 100,
  maxStamina: 100,
  maxHunger: 100,
  staminaDrain: 16,
  staminaRegen: 13,
  hungerDrain: 0.6,
  hurtCooldown: 0.45,
};

export const DAY_LENGTH = 480; // seconds for a full day/night cycle
export const SAVE_KEY = 'blockverse-save-v1';

export const REGIONS = {
  forest: {
    id: 'forest', name: 'ENCHANTED FOREST', tint: '#6fd68a',
    skyDay: '#7fc6ff', skyDusk: '#ffb27a', fog: '#9fd0e8', ground: '#5fa84a',
    weather: ['fireflies drift', 'soft rain', 'clear skies'],
  },
  desert: {
    id: 'desert', name: 'SUNSCAR DESERT', tint: '#ffd166',
    skyDay: '#8fd0f5', skyDusk: '#ff9f5a', fog: '#e6cf9a', ground: '#dcc578',
    weather: ['dust devils', 'blistering heat', 'clear skies'],
  },
  frost: {
    id: 'frost', name: 'FROSTPEAK REACH', tint: '#bfe8ff',
    skyDay: '#a8d8ee', skyDusk: '#c7b0e8', fog: '#d9ecfa', ground: '#eaf4ff',
    weather: ['snowfall', 'bitter wind', 'clear skies'],
  },
  ember: {
    id: 'ember', name: 'EMBERFALL WASTES', tint: '#ff8a3d',
    skyDay: '#e0a080', skyDusk: '#ff6a3d', fog: '#c98a6a', ground: '#4b4148',
    weather: ['ash fall', 'heat shimmer', 'clear skies'],
  },
  sky: {
    id: 'sky', name: 'SKYFALL ISLES', tint: '#d7b3ff',
    skyDay: '#8fc8ff', skyDusk: '#c9a3ff', fog: '#cfe0ff', ground: '#5fa84a',
    weather: ['high wind', 'cloud drift', 'clear skies'],
  },
  hollow: {
    id: 'hollow', name: 'CRYSTAL HOLLOWS', tint: '#57e6d8',
    skyDay: '#1a2430', skyDusk: '#201a2a', fog: '#243040', ground: '#3a4652',
    weather: ['dripping stone', 'crystal hum', 'still air'],
  },
};

export const CLASSES = [
  {
    id: 'warrior', name: 'Warrior', color: '#ff8a6a', ability: 'Ground Slam',
    blurb: 'Slam the dirt: shockwave damages every foe within 5 blocks and stuns them.',
    cooldown: 6, cost: 25, icon: '⚔',
  },
  {
    id: 'mage', name: 'Mage', color: '#8fb3ff', ability: 'Ember Lance',
    blurb: 'Hurl a burning lance that punches through blocks and foes alike.',
    cooldown: 5, cost: 30, icon: '✦',
  },
  {
    id: 'archer', name: 'Archer', color: '#c9f36b', ability: 'Storm Volley',
    blurb: 'Five arrows fan out; each one hits hard and marks the target.',
    cooldown: 5, cost: 22, icon: '➶',
  },
  {
    id: 'engineer', name: 'Engineer', color: '#ffd166', ability: 'Bulwark',
    blurb: 'Raise a rune-brick wall in front of you and lay a sparkstone trap.',
    cooldown: 7, cost: 28, icon: '⚒',
  },
  {
    id: 'explorer', name: 'Explorer', color: '#57e6d8', ability: 'Wind Step',
    blurb: 'Dash forward on a gust, then glide on the wind for three seconds.',
    cooldown: 4, cost: 18, icon: '➤',
  },
];

/** Melee damage for a swing of each class's own weapon. */
export const CLASS_DAMAGE = { warrior: 28, mage: 14, archer: 18, engineer: 22, explorer: 20 };

/** How much a class's ability eats of the stamina bar, shown in the codex. */
export const CLASS_COST = Object.fromEntries(CLASSES.map((c) => [c.id, c.cost]));

export const RECIPES = [
  { id: 'planks', name: 'Cut Planks ×4', out: { id: BLOCK.PLANK, n: 4 }, need: { [BLOCK.LOG]: 1 } },
  { id: 'brick', name: 'Rune Brick ×3', out: { id: BLOCK.BRICK, n: 3 }, need: { [BLOCK.STONE]: 2 } },
  { id: 'sandstone', name: 'Dune Rock ×2', out: { id: BLOCK.SANDSTONE, n: 2 }, need: { [BLOCK.SAND]: 2 } },
  { id: 'glow', name: 'Sparkstone ×1', out: { id: BLOCK.GLOWSTONE, n: 1 }, need: { [BLOCK.CRYSTAL]: 1, [BLOCK.EMBER]: 1 } },
  { id: 'ice', name: 'Glass Ice ×2', out: { id: BLOCK.ICE, n: 2 }, need: { [BLOCK.SNOW]: 3 } },
  { id: 'alloy', name: 'Star Alloy ×1', out: { id: BLOCK.STARMETAL, n: 1 }, need: { [BLOCK.GOLD]: 2, [BLOCK.CRYSTAL]: 1 } },
];

/** The classes' ability blurbs, kept beside the class table for the title screen and codex. */
export const CLASS_TIPS = CLASSES.map((c) => `${c.name}: ${c.ability} — ${c.blurb}`);

export const DAILY_POOL = [
  { id: 'mine30', text: 'Mine 30 blocks', goal: 30, stat: 'mined', xp: 60 },
  { id: 'place20', text: 'Place 20 blocks', goal: 20, stat: 'placed', xp: 50 },
  { id: 'kill8', text: 'Banish 8 riftlings', goal: 8, stat: 'kills', xp: 80 },
  { id: 'chaos1', text: 'Survive a chaos event', goal: 1, stat: 'events', xp: 90 },
  { id: 'trial1', text: 'Finish any trial', goal: 1, stat: 'trials', xp: 70 },
  { id: 'gems5', text: 'Collect 5 lumen crystals', goal: 5, stat: 'crystals', xp: 60 },
];

export const ACHIEVEMENTS = [
  { id: 'first_blood', name: 'First Cut', desc: 'Mine your first block' },
  { id: 'architect', name: 'Architect', desc: 'Place 50 blocks' },
  { id: 'slayer', name: 'Rift Breaker', desc: 'Banish 25 riftlings' },
  { id: 'survivor', name: 'Chaos Walker', desc: 'Survive 5 chaos events' },
  { id: 'champion', name: 'Trial Champion', desc: 'Clear any trial' },
  { id: 'king', name: 'Kingslayer', desc: 'Defeat the Chaos King' },
  { id: 'level5', name: 'Seasoned', desc: 'Reach level 5' },
  { id: 'explorer', name: 'Cartographer', desc: 'Visit all four surface regions' },
  { id: 'treasure', name: 'Goldfinger', desc: 'Collect 10 gold blocks' },
];

export const CHAOS = {
  minGap: 38,
  maxGap: 62,
  warn: 6,
  events: [
    {
      id: 'meteor', name: 'METEOR APOCALYPSE', blurb: 'The sky is falling. Star-metal hides in the craters.',
      objective: 'Mine 2 star-metal from the craters', goal: 2, duration: 34, color: '#ff7a3d',
      rewardXp: 140, rewardItem: { id: BLOCK.STARMETAL, n: 2 },
    },
    {
      id: 'zombie', name: 'RIFT INVASION', blurb: 'Riftlings crawl out of the seams of the world.',
      objective: 'Banish 8 riftlings', goal: 8, duration: 40, color: '#8fe36b',
      rewardXp: 160, rewardItem: { id: BLOCK.CRYSTAL, n: 3 },
    },
    {
      id: 'lava', name: 'LAVA FLOOD', blurb: 'The deep is rising. Get above it.',
      objective: 'Stay above the lava for 20s', goal: 20, duration: 34, color: '#ff5a1f',
      rewardXp: 150, rewardItem: { id: BLOCK.OBSIDIAN, n: 2 },
    },
    {
      id: 'treasure', name: 'TREASURE HUNT', blurb: 'Chaos caches surfaced nearby. Find them.',
      objective: 'Open 3 chaos caches', goal: 3, duration: 45, color: '#ffd166',
      rewardXp: 130, rewardItem: { id: BLOCK.GOLD, n: 4 },
    },
    {
      id: 'gold', name: 'GOLDEN RAIN', blurb: 'Gold is falling out of a torn sky.',
      objective: 'Collect 6 falling gold', goal: 6, duration: 32, color: '#ffe066',
      rewardXp: 120, rewardItem: { id: BLOCK.PLANK, n: 12 },
    },
    {
      id: 'freeze', name: 'FREEZING STORM', blurb: 'A storm that turns the world to glass.',
      objective: 'Mine 4 storm-frost', goal: 4, duration: 36, color: '#8fd6ff',
      rewardXp: 140, rewardItem: { id: BLOCK.ICE, n: 4 },
    },
  ],
};

export const TRIALS = [
  {
    id: 'parkour', name: 'PARKOUR WORLD', tag: 'MOVEMENT',
    blurb: 'A floating course of islands and ledges. Reach the beacon before the clock runs out. Falling costs a life.',
    rewardXp: 180,
  },
  {
    id: 'arena', name: 'BLOCK BATTLE ARENA', tag: 'COMBAT',
    blurb: 'A sealed arena, three waves of riftlings and one brute. Banish them all without falling.',
    rewardXp: 220,
  },
  {
    id: 'race', name: 'TREASURE RACE', tag: 'RACE',
    blurb: 'A shard field with two BOT rivals. Be first to touch eight shards. The bots are not people.',
    rewardXp: 200,
  },
];

export const BOT_NAMES = ['BOT Pebble', 'BOT Knot', 'BOT Sprig'];

/** XP needed for the next level, given the current one. */
export const xpForLevel = (level) => 80 + level * 45;
