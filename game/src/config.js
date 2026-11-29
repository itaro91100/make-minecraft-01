// BLOCKVERSE: Chaos Dimension — every table the dimension runs on.
// World dimensions, block kinds, ten biomes, twenty-two chaos events, six combos, six bosses,
// five trials, five classes, recipes, missions and achievements. Tune the game here.

export const WORLD = { sx: 128, sy: 64, sz: 128, chunk: 16, sea: 22 };
export const TILE_PX = 32;
export const ATLAS_COLS = 8;
export const DAY_LENGTH = 420;
export const SAVE_KEY = 'blockverse-chaos-dimension-v2';

/** Atlas tiles, in the order textures.js paints them. */
export const TILES = [
  'grass_top', 'grass_side', 'dirt', 'stone', 'sand', 'sandstone', 'snow', 'ice',
  'log_side', 'log_top', 'leaves', 'basalt', 'crystal', 'starmetal', 'gold', 'plank',
  'brick', 'lava', 'obsidian', 'moss', 'glowstone', 'ember', 'frost', 'cache',
  'bedrock', 'water', 'cloud', 'portal',
];
export const T = Object.fromEntries(TILES.map((name, i) => [name, i]));

export const BLOCK = {
  AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, SAND: 4, SANDSTONE: 5, SNOW: 6, ICE: 7,
  LOG: 8, LEAVES: 9, BASALT: 10, CRYSTAL: 11, STARMETAL: 12, GOLD: 13, PLANK: 14,
  BRICK: 15, LAVA: 16, OBSIDIAN: 17, MOSS: 18, GLOWSTONE: 19, EMBER: 20, FROST: 21,
  CACHE: 22, BEDROCK: 23, WATER: 24, CLOUD: 25, PORTAL: 26, SEED: 27,
};

// tiles: [top, side, bottom]. solid blocks the body; glow is painted unlit; fluid is walked
// through (and lava hurts); hard is seconds to mine by hand.
const block = (name, tiles, color, opts = {}) => ({
  name, tiles, color,
  solid: opts.solid ?? true,
  glow: opts.glow ?? false,
  fluid: opts.fluid ?? false,
  unbreakable: opts.unbreakable ?? false,
  hard: opts.hard ?? 0.9,
});

export const BLOCKS = [
  block('Air', [0, 0, 0], '#000000', { solid: false }),
  block('Verdant Turf', [T.grass_top, T.grass_side, T.dirt], '#5fa84a', { hard: 0.4 }),
  block('Loam', [T.dirt, T.dirt, T.dirt], '#82532f', { hard: 0.45 }),
  block('Greywall', [T.stone, T.stone, T.stone], '#7c8089', { hard: 1.0 }),
  block('Sunscar Sand', [T.sand, T.sand, T.sand], '#ddc274', { hard: 0.3 }),
  block('Dune Rock', [T.sandstone, T.sandstone, T.sandstone], '#bfa065', { hard: 0.8 }),
  block('Hoarfrost', [T.snow, T.snow, T.snow], '#ecf6ff', { hard: 0.25 }),
  block('Glass Ice', [T.ice, T.ice, T.ice], '#98d6ef', { hard: 0.55 }),
  block('Ancient Bark', [T.log_top, T.log_side, T.log_top], '#6a4629', { hard: 0.75 }),
  block('Canopy Weave', [T.leaves, T.leaves, T.leaves], '#3f9b58', { hard: 0.2 }),
  block('Emberrock', [T.basalt, T.basalt, T.basalt], '#494046', { hard: 1.2 }),
  block('Lumen Crystal', [T.crystal, T.crystal, T.crystal], '#55e6d8', { hard: 1.2, glow: true }),
  block('Starmetal', [T.starmetal, T.starmetal, T.starmetal], '#ffd166', { hard: 1.5, glow: true }),
  block('Sun Gold', [T.gold, T.gold, T.gold], '#f7b32b', { hard: 0.65, glow: true }),
  block('Cut Plank', [T.plank, T.plank, T.plank], '#b98a52', { hard: 0.45 }),
  block('Rune Brick', [T.brick, T.brick, T.brick], '#8d6a72', { hard: 1.0 }),
  block('Chaos Lava', [T.lava, T.lava, T.lava], '#ff6a1f', { solid: false, fluid: true, glow: true, hard: 99 }),
  block('Voidglass', [T.obsidian, T.obsidian, T.obsidian], '#2a2335', { hard: 1.7 }),
  block('Mossveil', [T.moss, T.moss, T.moss], '#6b8f4a', { hard: 0.55 }),
  block('Sparkstone', [T.glowstone, T.glowstone, T.glowstone], '#ffe08a', { hard: 0.8, glow: true }),
  block('Cinder Ember', [T.ember, T.ember, T.ember], '#ff8a3d', { hard: 0.25, glow: true }),
  block('Storm Frost', [T.frost, T.frost, T.frost], '#bfe8ff', { hard: 0.3, glow: true }),
  block('Chaos Cache', [T.cache, T.cache, T.cache], '#ffb347', { hard: 0.5, glow: true }),
  block('Bedrock', [T.bedrock, T.bedrock, T.bedrock], '#22222a', { hard: 99, unbreakable: true }),
  block('Riftwater', [T.water, T.water, T.water], '#3d7ec9', { solid: false, fluid: true, hard: 99 }),
  block('Cloudstone', [T.cloud, T.cloud, T.cloud], '#f4f6ff', { hard: 0.4 }),
  block('Rift Portal', [T.portal, T.portal, T.portal], '#b46bff', { hard: 2, glow: true }),
  // A Seedbloom seed: a living packet that roots where it lands and grows
  // into blocks. It paints with the leaves tile — no atlas change — and the
  // hotbar swatch reads it by its own bright green colour.
  block('Seedbloom Seed', [T.leaves, T.leaves, T.leaves], '#7dff9e', { hard: 0.2, glow: true }),
];

export const START_PACK = { [BLOCK.PLANK]: 32, [BLOCK.BRICK]: 16, [BLOCK.GLOWSTONE]: 8, [BLOCK.STONE]: 12, [BLOCK.SEED]: 6 };

export const PLAYER = {
  width: 0.6, height: 1.78, eye: 1.6,
  walk: 5.4, sprint: 8.6, jump: 8.6, gravity: 28, reach: 6.5,
  maxHealth: 100, maxStamina: 100, maxHunger: 100,
  staminaDrain: 15, staminaRegen: 14, hungerDrain: 0.5, hurtCooldown: 0.4,
};

/** Ten biomes, each with its own palette, terrain shape, trees and weather. */
export const BIOMES = [
  { id: 'hollow', name: 'VERDANT HOLLOW', tint: '#6fd68a', ground: BLOCK.GRASS, filler: BLOCK.DIRT,
    base: 27, amp: 7, trees: 0.030, tree: 'oak', sky: '#7cc4ff', fog: '#a6d4e8', weather: 'fireflies drift',
    props: [BLOCK.CRYSTAL, BLOCK.GLOWSTONE, BLOCK.MOSS] },
  { id: 'dunes', name: 'SUNSCAR DUNES', tint: '#ffd166', ground: BLOCK.SAND, filler: BLOCK.SANDSTONE,
    base: 24, amp: 5, trees: 0.004, tree: 'palm', sky: '#8fd0f5', fog: '#e8d3a0', weather: 'dust devils',
    props: [BLOCK.SANDSTONE, BLOCK.GOLD, BLOCK.CRYSTAL] },
  { id: 'frost', name: 'FROSTPEAK REACH', tint: '#bfe8ff', ground: BLOCK.SNOW, filler: BLOCK.STONE,
    base: 31, amp: 12, trees: 0.020, tree: 'pine', sky: '#a8d8ee', fog: '#d9ecfa', weather: 'snowfall',
    props: [BLOCK.ICE, BLOCK.FROST, BLOCK.CRYSTAL] },
  { id: 'ember', name: 'EMBERFALL WASTES', tint: '#ff8a3d', ground: BLOCK.BASALT, filler: BLOCK.BASALT,
    base: 25, amp: 9, trees: 0.006, tree: 'charred', sky: '#e0a080', fog: '#c98a6a', weather: 'ash fall',
    props: [BLOCK.EMBER, BLOCK.OBSIDIAN, BLOCK.LAVA] },
  { id: 'marsh', name: 'FUNGAL MARSH', tint: '#b58cff', ground: BLOCK.MOSS, filler: BLOCK.DIRT,
    base: 24, amp: 3, trees: 0.018, tree: 'mushroom', sky: '#8fb6c8', fog: '#9fbfae', weather: 'spore mist',
    props: [BLOCK.MOSS, BLOCK.CRYSTAL, BLOCK.WATER] },
  { id: 'crystal', name: 'CRYSTAL CAVERNS', tint: '#57e6d8', ground: BLOCK.STONE, filler: BLOCK.STONE,
    base: 30, amp: 10, trees: 0.005, tree: 'crystal', sky: '#1a2430', fog: '#244050', weather: 'crystal hum',
    props: [BLOCK.CRYSTAL, BLOCK.GLOWSTONE, BLOCK.STARMETAL] },
  { id: 'spires', name: 'OBSIDIAN SPIRES', tint: '#c39bff', ground: BLOCK.OBSIDIAN, filler: BLOCK.BASALT,
    base: 29, amp: 14, trees: 0.003, tree: 'spire', sky: '#4a3a6a', fog: '#4e4268', weather: 'void wind',
    props: [BLOCK.OBSIDIAN, BLOCK.CRYSTAL, BLOCK.PORTAL] },
  { id: 'tundra', name: 'AURORA TUNDRA', tint: '#9df0d0', ground: BLOCK.SNOW, filler: BLOCK.ICE,
    base: 26, amp: 4, trees: 0.008, tree: 'pine', sky: '#3a5f8a', fog: '#7fb6c8', weather: 'green aurora',
    props: [BLOCK.ICE, BLOCK.GLOWSTONE, BLOCK.CRYSTAL] },
  { id: 'scar', name: 'CHAOS SCAR', tint: '#ff7a3d', ground: BLOCK.BASALT, filler: BLOCK.STONE,
    base: 23, amp: 8, trees: 0.002, tree: 'charred', sky: '#6a3a5a', fog: '#7a4a5a', weather: 'meteor smoke',
    props: [BLOCK.STARMETAL, BLOCK.LAVA, BLOCK.OBSIDIAN] },
  { id: 'sky', name: 'SKYFALL ISLES', tint: '#d7b3ff', ground: BLOCK.GRASS, filler: BLOCK.CLOUD,
    base: 40, amp: 0, trees: 0.05, tree: 'oak', sky: '#8fc8ff', fog: '#cfe0ff', weather: 'high wind',
    props: [BLOCK.CLOUD, BLOCK.CRYSTAL, BLOCK.WATER] },
];

/** Twenty chaos events. Each one announces, counts down, changes the world, sets an objective
 *  and pays a reward. mechanic is dispatched in chaos.js by id. */
export const CHAOS_EVENTS = [
  { id: 'meteor', name: 'METEOR APOCALYPSE', color: '#ff7a3d', duration: 38,
    blurb: 'The sky is falling. Star-metal sleeps in every crater.', objective: 'Mine 3 star-metal', goal: 3,
    reward: { xp: 160, score: 120, item: [BLOCK.STARMETAL, 3] } },
  { id: 'gravity', name: 'GRAVITY FLIP', color: '#8fb3ff', duration: 34,
    blurb: 'Down is up. The Skyfall Isles are calling.', objective: 'Collect 4 sky crystals', goal: 4,
    reward: { xp: 150, score: 110, item: [BLOCK.CRYSTAL, 4] } },
  { id: 'tsunami', name: 'TSUNAMI DISASTER', color: '#57c7ff', duration: 36,
    blurb: 'A wall of water is walking inland.', objective: 'Reach high ground (y > 34)', goal: 1,
    reward: { xp: 150, score: 110, item: [BLOCK.ICE, 5] } },
  { id: 'zombie', name: 'ZOMBIE INVASION', color: '#8fe36b', duration: 40,
    blurb: 'Riftlings crawl out of the seams of the world.', objective: 'Banish 10 riftlings', goal: 10,
    reward: { xp: 170, score: 130, item: [BLOCK.CRYSTAL, 4] } },
  { id: 'dragon', name: 'CHAOS DRAGON', color: '#ff5a6a', duration: 45,
    blurb: 'A dragon is burning a line across the hollow.', objective: 'Gather 3 dragon scales', goal: 3,
    reward: { xp: 220, score: 180, item: [BLOCK.STARMETAL, 2] } },
  { id: 'collapse', name: 'WORLD COLLAPSE', color: '#c9a36b', duration: 38,
    blurb: 'The edge of the verse is falling away.', objective: 'Rebuild 12 blocks', goal: 12,
    reward: { xp: 160, score: 120, item: [BLOCK.BRICK, 8] } },
  { id: 'rift', name: 'DIMENSION RIFT', color: '#b46bff', duration: 40,
    blurb: 'Three doors to nowhere opened at once.', objective: 'Enter 2 rifts', goal: 2,
    reward: { xp: 190, score: 150, item: [BLOCK.PORTAL, 2] } },
  { id: 'lavarain', name: 'LAVA RAIN', color: '#ff5a1f', duration: 38,
    blurb: 'The clouds are molten. Every drop cools to voidglass.', objective: 'Mine 4 voidglass', goal: 4,
    reward: { xp: 170, score: 130, item: [BLOCK.OBSIDIAN, 4] } },
  { id: 'timefreeze', name: 'TIME FREEZE', color: '#bfe8ff', duration: 30,
    blurb: 'The clock stopped. Only you are still moving.', objective: 'Shatter 5 frozen crystals', goal: 5,
    reward: { xp: 160, score: 120, item: [BLOCK.ICE, 5] } },
  { id: 'mutation', name: 'BLOCK MUTATION', color: '#ffd166', duration: 36,
    blurb: 'The blocks are changing their minds.', objective: 'Mine 5 mutated blocks', goal: 5,
    reward: { xp: 150, score: 110, item: [BLOCK.GLOWSTONE, 4] } },
  { id: 'alien', name: 'ALIEN INVASION', color: '#7dff9e', duration: 40,
    blurb: 'Lights in the sky. They are not friendly.', objective: 'Banish 6 aliens', goal: 6,
    reward: { xp: 190, score: 150, item: [BLOCK.CRYSTAL, 5] } },
  { id: 'crystalrush', name: 'CRYSTAL RUSH', color: '#57e6d8', duration: 34,
    blurb: 'The ground is flowering with lumen crystal.', objective: 'Collect 12 crystals', goal: 12,
    reward: { xp: 140, score: 100, item: [BLOCK.CRYSTAL, 6] } },
  { id: 'pirate', name: 'PIRATE INVASION', color: '#e8b04a', duration: 42,
    blurb: 'A sky-ship dropped anchor and its crew wants your gold.', objective: 'Open 3 treasure chests', goal: 3,
    reward: { xp: 180, score: 140, item: [BLOCK.GOLD, 5] } },
  { id: 'quake', name: 'EARTHQUAKE', color: '#c9a36b', duration: 30,
    blurb: 'The stone is grinding its teeth.', objective: 'Survive 25 seconds', goal: 25,
    reward: { xp: 150, score: 110, item: [BLOCK.STONE, 10] } },
  { id: 'flood', name: 'FLOOD SURVIVAL', color: '#57a7ff', duration: 40,
    blurb: 'The sea is climbing and it is in no hurry.', objective: 'Stay dry for 20 seconds', goal: 20,
    reward: { xp: 170, score: 130, item: [BLOCK.PLANK, 12] } },
  { id: 'darkness', name: 'DARKNESS NIGHT', color: '#9b7bff', duration: 36,
    blurb: 'The sun went out. Something is breathing in the dark.', objective: 'Collect 5 light orbs', goal: 5,
    reward: { xp: 170, score: 130, item: [BLOCK.GLOWSTONE, 5] } },
  { id: 'skyrace', name: 'SKY ISLAND RACE', color: '#d7b3ff', duration: 45,
    blurb: 'Islands are surfacing. Beacons are lit on each one.', objective: 'Touch 3 sky beacons', goal: 3,
    reward: { xp: 200, score: 160, item: [BLOCK.CLOUD, 8] } },
  { id: 'treasurestorm', name: 'TREASURE STORM', color: '#ffd166', duration: 36,
    blurb: 'Caches are raining out of the storm.', objective: 'Open 4 chaos caches', goal: 4,
    reward: { xp: 160, score: 120, item: [BLOCK.GOLD, 6] } },
  { id: 'bossraid', name: 'GIANT BOSS RAID', color: '#ff4d6d', duration: 60,
    blurb: 'A giant stepped through the rift. It is not alone.', objective: 'Defeat the giant', goal: 1,
    reward: { xp: 320, score: 260, item: [BLOCK.STARMETAL, 4] } },
  { id: 'fusion', name: 'CHAOS FUSION', color: '#ff8ad4', duration: 50,
    blurb: 'Two disasters fused. The verse is improvising.', objective: 'Banish 12 fused horrors', goal: 12,
    reward: { xp: 280, score: 220, item: [BLOCK.STARMETAL, 3] } },
  // The brief's own twist examples, as live events: a seed that grows into
  // blocks, and an island that crumbles at its edge while you build outward.
  { id: 'seedbloom', name: 'SEEDBLOOM', color: '#7dff9e', duration: 40,
    blurb: 'Seeds in your pack are waking. Plant them — they grow into blocks.', objective: 'Grow 3 seedblooms', goal: 3,
    reward: { xp: 160, score: 120, item: [BLOCK.CRYSTAL, 4] } },
  { id: 'crumbling', name: 'CRUMBLING SKY ISLES', color: '#d7b3ff', duration: 45,
    blurb: 'The isle is falling away at its edges. Build outward or fall.', objective: 'Bridge 10 blocks outward', goal: 10,
    reward: { xp: 200, score: 160, item: [BLOCK.CLOUD, 8] } },
];

/** Six named combos: when both halves are in play the director announces the fusion. */
export const CHAOS_COMBOS = [
  { id: 'meteor_gravity', name: 'STARFALL COLLAPSE', pair: ['meteor', 'gravity'], color: '#ffa06a' },
  { id: 'tsunami_zombie', name: 'DROWNED HORDE', pair: ['tsunami', 'zombie'], color: '#6fd6a0' },
  { id: 'darkness_bossraid', name: 'NIGHT TERROR', pair: ['darkness', 'bossraid'], color: '#c084fc' },
  { id: 'lavarain_collapse', name: 'MOLTEN RUIN', pair: ['lavarain', 'collapse'], color: '#ff6a3d' },
  { id: 'rift_alien', name: 'INVASION GATE', pair: ['rift', 'alien'], color: '#9d7bff' },
  { id: 'seedbloom_crumbling', name: 'LIVING RUIN', pair: ['seedbloom', 'crumbling'], color: '#b8ff9e' },
];

/** Six bosses, including THE CHAOS KING, the final one. */
export const BOSSES = [
  { id: 'inferno', name: 'INFERNO DRAGON', title: 'Warden of the Emberfall', hp: 420, color: '#ff6a2a',
    style: 'dragon', scale: 1.5, bounty: 500, attack: 'fire', note: 'It burns the ground in lanes.' },
  { id: 'void', name: 'VOID TITAN', title: 'The Hungry Dark', hp: 520, color: '#a06bff',
    style: 'titan', scale: 2.0, bounty: 600, attack: 'void', note: 'It pulls you toward its maw.' },
  { id: 'golem', name: 'ANCIENT GOLEM', title: 'Keeper of the First Stone', hp: 600, color: '#c9b28a',
    style: 'golem', scale: 1.8, bounty: 650, attack: 'quake', note: 'Every step shakes the verse.' },
  { id: 'serpent', name: 'STORM SERPENT', title: 'The Living Tempest', hp: 480, color: '#7fd6ff',
    style: 'serpent', scale: 1.6, bounty: 600, attack: 'lightning', note: 'It rides the storm front.' },
  { id: 'shadow', name: 'SHADOW BEAST', title: 'What the Dark Dreams', hp: 560, color: '#7b5cff',
    style: 'beast', scale: 1.7, bounty: 650, attack: 'shadow', note: 'It spawns from your own shadow.' },
  { id: 'king', name: 'THE CHAOS KING', title: 'Final Boss of the Dimension', hp: 1200, color: '#ff4dd2',
    style: 'king', scale: 2.4, bounty: 1500, attack: 'chaos', note: 'Three phases. All twenty-two storms.' },
];

/** Five trials, each a self-contained run inside the verse. */
export const TRIALS = [
  { id: 'parkour', name: 'PARKOUR RACE', tag: 'MOVEMENT', color: '#8fb3ff',
    blurb: 'A floating course over the void. Touch three beacon rings before the clock dies. Falling costs a life.',
    rewardXp: 200, time: 90 },
  { id: 'zombie', name: 'ZOMBIE DEFENSE', tag: 'COMBAT', color: '#8fe36b',
    blurb: 'A walled arena and endless riftlings. Banish twelve of them before they banish you.',
    rewardXp: 240, time: 100 },
  { id: 'treasure', name: 'TREASURE HUNT', tag: 'SEARCH', color: '#ffd166',
    blurb: 'Five caches are buried in a glowing ruin. Dig them out before the timer runs dry.',
    rewardXp: 220, time: 80 },
  { id: 'skysurvival', name: 'SKY ISLAND SURVIVAL', tag: 'SURVIVAL', color: '#d7b3ff',
    blurb: 'One small island, a rising storm and sixty seconds. Do not touch the void.',
    rewardXp: 260, time: 60 },
  { id: 'blockbattle', name: 'BLOCK BATTLE', tag: 'DUEL', color: '#ff8ad4',
    blurb: 'Break eight marked blocks before BOT Pebble does. The bots are not people.',
    rewardXp: 220, time: 75 },
];

export const CLASSES = [
  { id: 'warrior', name: 'Warrior', color: '#ff8a6a', ability: 'Ground Slam', cooldown: 6, cost: 25,
    blurb: 'A shockwave hits every foe within 5 blocks.' },
  { id: 'mage', name: 'Mage', color: '#8fb3ff', ability: 'Ember Lance', cooldown: 5, cost: 30,
    blurb: 'A burning lance punches through blocks and foes.' },
  { id: 'archer', name: 'Archer', color: '#c9f36b', ability: 'Storm Volley', cooldown: 5, cost: 22,
    blurb: 'Five arrows fan out and stagger what they hit.' },
  { id: 'engineer', name: 'Engineer', color: '#ffd166', ability: 'Bulwark', cooldown: 7, cost: 28,
    blurb: 'Raise a rune-brick wall and drop a spark bomb.' },
  { id: 'explorer', name: 'Explorer', color: '#57e6d8', ability: 'Wind Step', cooldown: 4, cost: 18,
    blurb: 'Dash forward and glide on the wind.' },
];

export const CLASS_DAMAGE = { warrior: 30, mage: 15, archer: 19, engineer: 23, explorer: 21 };

export const RECIPES = [
  { id: 'planks', name: 'Cut Planks ×4', out: [BLOCK.PLANK, 4], need: [[BLOCK.LOG, 1]] },
  { id: 'brick', name: 'Rune Brick ×3', out: [BLOCK.BRICK, 3], need: [[BLOCK.STONE, 2]] },
  { id: 'sandstone', name: 'Dune Rock ×2', out: [BLOCK.SANDSTONE, 2], need: [[BLOCK.SAND, 2]] },
  { id: 'glow', name: 'Sparkstone ×1', out: [BLOCK.GLOWSTONE, 1], need: [[BLOCK.CRYSTAL, 1], [BLOCK.EMBER, 1]] },
  { id: 'ice', name: 'Glass Ice ×2', out: [BLOCK.ICE, 2], need: [[BLOCK.SNOW, 3]] },
  { id: 'alloy', name: 'Star Alloy ×1', out: [BLOCK.STARMETAL, 1], need: [[BLOCK.GOLD, 2], [BLOCK.CRYSTAL, 1]] },
];

export const MISSIONS = [
  { id: 'mine30', text: 'Mine 30 blocks', goal: 30, stat: 'mined', xp: 60 },
  { id: 'place20', text: 'Place 20 blocks', goal: 20, stat: 'placed', xp: 50 },
  { id: 'kill8', text: 'Banish 8 riftlings', goal: 8, stat: 'kills', xp: 80 },
  { id: 'chaos1', text: 'Survive a chaos event', goal: 1, stat: 'events', xp: 90 },
  { id: 'trial1', text: 'Finish any trial', goal: 1, stat: 'trials', xp: 70 },
  { id: 'crystal5', text: 'Collect 5 lumen crystals', goal: 5, stat: 'crystals', xp: 60 },
  { id: 'bloom3', text: 'Grow 3 seedblooms', goal: 3, stat: 'blooms', xp: 80 },
  { id: 'bridge10', text: 'Bridge 10 blocks on a crumbling isle', goal: 10, stat: 'bridged', xp: 80 },
];

export const ACHIEVEMENTS = [
  { id: 'first_cut', name: 'First Cut', desc: 'Mine your first block' },
  { id: 'architect', name: 'Architect', desc: 'Place 50 blocks' },
  { id: 'slayer', name: 'Rift Breaker', desc: 'Banish 25 riftlings' },
  { id: 'survivor', name: 'Chaos Walker', desc: 'Survive 5 chaos events' },
  { id: 'champion', name: 'Trial Champion', desc: 'Clear any trial' },
  { id: 'kingslayer', name: 'Kingslayer', desc: 'Defeat THE CHAOS KING' },
  { id: 'seasoned', name: 'Seasoned', desc: 'Reach level 5' },
  { id: 'cartographer', name: 'Cartographer', desc: 'Visit five biomes' },
  { id: 'goldfinger', name: 'Goldfinger', desc: 'Collect 10 gold blocks' },
  { id: 'boss3', name: 'Dimension Breaker', desc: 'Defeat three bosses' },
  { id: 'greenthumb', name: 'Green Thumb', desc: 'Grow 3 seedblooms' },
  { id: 'skybridge', name: 'Skybridge', desc: 'Bridge 10 blocks on a crumbling isle' },
];

export const BOT_NAMES = ['BOT Pebble', 'BOT Knot', 'BOT Sprig', 'BOT Cinder'];

/** XP needed to go from `level` to the next. */
export const xpForLevel = (level) => 80 + level * 45;

/** The three-shot toolbar the player starts with, by block id. */
export const CLASS_TIPS = CLASSES.map((c) => `${c.name}: ${c.ability} — ${c.blurb}`);
