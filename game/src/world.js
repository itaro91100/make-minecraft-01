// The voxel dimension itself: seeded terrain for ten biomes, caves, ore veins, trees,
// floating Skyfall Isles, and a mutable block array the player can mine and build on.

import { WORLD, BLOCK, BLOCKS, BIOMES } from './config.js';
import { seeded, hills, value2, value3, lattice, clamp } from './rng.js';

const { sx: SX, sy: SY, sz: SZ, chunk: CHUNK, sea: SEA } = WORLD;

/** Flat array index. */
export const idx = (x, y, z) => x + z * SX + y * SX * SZ;

/** Minimum distance from the map centre that counts as "the wild". */
const SPAWN_RADIUS = 13;

/** Pick a biome from temperature, moisture and a little chaos. */
function biomeAtPoint(x, z, seed) {
  const temp = value2(x * 0.014, z * 0.014, seed + 3);
  const wet = value2(x * 0.011 + 40, z * 0.011 - 20, seed + 9);
  const wild = value2(x * 0.02 - 80, z * 0.02 + 60, seed + 17);
  if (wild > 0.86) return 6; // obsidian spires
  if (wild > 0.79 && wet < 0.4) return 8; // chaos scar
  if (temp < 0.22) return wet > 0.5 ? 7 : 2; // aurora tundra / frostpeak
  if (temp < 0.42) return wet > 0.55 ? 4 : 2;
  if (temp > 0.76) return wet > 0.45 ? 3 : 1; // emberfall / dunes
  if (wet > 0.68) return 4; // marsh
  if (temp > 0.58) return 1;
  if (wild < 0.18) return 5; // crystal caverns country
  return 0; // verdant hollow
}

/** Height of the land at a column, before caves and decoration. */
function heightAt(x, z, seed, biomeIndex) {
  const biome = BIOMES[biomeIndex];
  const n = hills(x * 0.033, z * 0.033, seed);
  let h = biome.base + (n - 0.5) * 2 * biome.amp;
  if (biomeIndex === 2 || biomeIndex === 7) {
    h += Math.pow(value2(x * 0.018, z * 0.018, seed + 41), 4) * 22;
  }
  if (biomeIndex === 1) h += Math.sin(x * 0.13 + z * 0.04) * 2.2 + Math.sin(z * 0.11) * 1.8;
  if (biomeIndex === 6) h += Math.pow(value2(x * 0.09, z * 0.09, seed + 61), 3) * 16;
  const dx = x - SX / 2;
  const dz = z - SZ / 2;
  const dist = Math.hypot(dx, dz);
  if (dist < SPAWN_RADIUS + 4) {
    const t = clamp((dist - 4) / SPAWN_RADIUS, 0, 1);
    h = 28 * (1 - t) + h * t;
  }
  return clamp(Math.round(h), 4, SY - 14);
}

/** One tree, written straight into the block array. */
function plantTree(world, x, z, ground, kind, rand) {
  const put = (bx, by, bz, id, replace = false) => {
    if (bx < 1 || bx >= SX - 1 || bz < 1 || bz >= SZ - 1 || by < 0 || by >= SY) return;
    const i = idx(bx, by, bz);
    if (replace || world.blocks[i] === BLOCK.AIR) world.blocks[i] = id;
  };
  if (kind === 'mushroom') {
    const h = 4 + Math.floor(rand() * 3);
    for (let y = 1; y <= h; y += 1) put(x, ground + y, z, BLOCK.MOSS);
    for (let dx = -2; dx <= 2; dx += 1) {
      for (let dz = -2; dz <= 2; dz += 1) {
        if (Math.abs(dx) + Math.abs(dz) > 3) continue;
        put(x + dx, ground + h, z + dz, BLOCK.CRYSTAL);
        if (Math.abs(dx) + Math.abs(dz) < 2) put(x + dx, ground + h + 1, z + dz, BLOCK.CRYSTAL);
      }
    }
    return;
  }
  if (kind === 'crystal') {
    for (let i = 0; i < 4; i += 1) {
      const ox = Math.round((rand() - 0.5) * 4);
      const oz = Math.round((rand() - 0.5) * 4);
      const h = 2 + Math.floor(rand() * 4);
      for (let y = 1; y <= h; y += 1) put(x + ox, ground + y, z + oz, BLOCK.CRYSTAL);
    }
    return;
  }
  if (kind === 'spire') {
    const h = 7 + Math.floor(rand() * 8);
    for (let y = 1; y <= h; y += 1) {
      put(x, ground + y, z, BLOCK.OBSIDIAN);
      if (y > h - 4) put(x, ground + y, z + (y % 2 ? 1 : -1), BLOCK.PORTAL);
    }
    return;
  }
  const trunk = kind === 'pine' ? 5 + Math.floor(rand() * 4) : 3 + Math.floor(rand() * 3);
  for (let y = 1; y <= trunk; y += 1) put(x, ground + y, z, BLOCK.LOG);
  if (kind === 'palm') {
    for (let dx = -2; dx <= 2; dx += 1) {
      for (let dz = -2; dz <= 2; dz += 1) {
        if (Math.abs(dx) + Math.abs(dz) <= 2) put(x + dx, ground + trunk, z + dz, BLOCK.LEAVES);
      }
    }
    return;
  }
  if (kind === 'charred') {
    put(x, ground + trunk, z, BLOCK.EMBER);
    for (let dx = -1; dx <= 1; dx += 1) put(x + dx, ground + trunk + 1, z, BLOCK.LEAVES);
    return;
  }
  const crown = kind === 'pine' ? 3 : 2;
  for (let dy = -1; dy <= crown; dy += 1) {
    const r = dy >= crown - 1 ? 1 : 2;
    for (let dx = -r; dx <= r; dx += 1) {
      for (let dz = -r; dz <= r; dz += 1) {
        if (Math.abs(dx) === r && Math.abs(dz) === r && rand() > 0.35) continue;
        put(x + dx, ground + trunk + dy, z + dz, BLOCK.LEAVES);
      }
    }
  }
}

/** A floating island with a grass crown, stone underside and a waterfall. */
function buildSkyIsland(world, cx, cz, top, radius, rand) {
  const set = (x, y, z, id, onlyAir = false) => {
    if (x < 0 || x >= SX || z < 0 || z >= SZ || y < 1 || y >= SY) return;
    const i = idx(x, y, z);
    if (onlyAir && world.blocks[i] !== BLOCK.AIR) return;
    world.blocks[i] = id;
  };
  const depth = 3 + Math.floor(rand() * 3);
  for (let dx = -radius; dx <= radius; dx += 1) {
    for (let dz = -radius; dz <= radius; dz += 1) {
      const d = Math.hypot(dx, dz) / radius;
      if (d > 1) continue;
      const thickness = Math.ceil((1 - d * d) * depth) + 2;
      for (let k = 0; k < thickness; k += 1) {
        const y = top - k;
        if (y < 6) continue;
        const id = k === 0 ? BLOCK.GRASS : k < 2 ? BLOCK.DIRT : k === thickness - 1 ? BLOCK.CLOUD : BLOCK.STONE;
        set(cx + dx, y, cz + dz, id, true);
      }
    }
  }
  // Trees and a glowstone crown.
  const trees = 1 + Math.floor(rand() * 3);
  for (let i = 0; i < trees; i += 1) {
    const tx = cx + Math.round((rand() - 0.5) * radius * 1.2);
    const tz = cz + Math.round((rand() - 0.5) * radius * 1.2);
    if (Math.hypot(tx - cx, tz - cz) < radius * 0.8) plantTree(world, tx, tz, top, 'oak', rand);
  }
  // A waterfall pouring off one edge into the open air.
  const edge = Math.floor(rand() * 4);
  const wx = cx + (edge === 0 ? radius : edge === 1 ? -radius : Math.round((rand() - 0.5) * radius));
  const wz = cz + (edge === 2 ? radius : edge === 3 ? -radius : Math.round((rand() - 0.5) * radius));
  for (let y = top; y > top - (8 + Math.floor(rand() * 10)); y -= 1) set(wx, y, wz, BLOCK.WATER, true);
  set(wx, top, wz, BLOCK.GLOWSTONE, true);
  return { x: cx, y: top, z: cz, r: radius };
}

/** The world: a flat Uint8Array of block ids plus its seed, heights and biome map. */
export class World {
  constructor(seed) {
    this.seed = seed >>> 0;
    this.sea = SEA;
    this.blocks = new Uint8Array(SX * SY * SZ);
    this.heights = new Int16Array(SX * SZ);
    this.biomes = new Uint8Array(SX * SZ);
    this.edits = new Map();
    this.isles = [];
    this.generate();
  }

  /** Grow the whole dimension once. */
  generate() {
    const rand = seeded(this.seed);
    const seed = this.seed;
    for (let z = 0; z < SZ; z += 1) {
      for (let x = 0; x < SX; x += 1) {
        const bi = biomeAtPoint(x, z, seed);
        const biome = BIOMES[bi];
        const h = heightAt(x, z, seed, bi);
        this.biomes[x + z * SX] = bi;
        this.heights[x + z * SX] = h;
        for (let y = 0; y <= h; y += 1) {
          let id;
          if (y === 0) id = BLOCK.BEDROCK;
          else if (y < h - 3) id = BLOCK.STONE;
          else if (y < h) id = biome.filler;
          else id = biome.ground;
          if (bi === 2 && y === h) id = BLOCK.SNOW;
          if (bi === 6 && y === h) id = BLOCK.OBSIDIAN;
          this.blocks[idx(x, y, z)] = id;
        }
        if (h < SEA) {
          for (let y = h + 1; y <= SEA; y += 1) this.blocks[idx(x, y, z)] = BLOCK.WATER;
        }
        // Caves: two noise fields cut winding pockets through the stone.
        for (let y = 4; y < Math.min(h - 2, SY - 10); y += 1) {
          const cave = value3(x * 0.09, y * 0.12, z * 0.09, seed + 71);
          const tunnel = value3(x * 0.05 + 9, y * 0.16, z * 0.05 - 4, seed + 73);
          if (cave > 0.63 || tunnel > 0.7) this.blocks[idx(x, y, z)] = BLOCK.AIR;
        }
        // Ore veins and crystal pockets.
        for (let y = 3; y < h; y += 1) {
          const i = idx(x, y, z);
          if (this.blocks[i] !== BLOCK.STONE) continue;
          const r = lattice(x * 7 + y, z * 5 - y, seed + 101);
          if (r > 0.988) this.blocks[i] = BLOCK.CRYSTAL;
          else if (r > 0.975 && (bi === 8 || y < 12)) this.blocks[i] = BLOCK.STARMETAL;
          else if (r > 0.962 && (bi === 1 || bi === 5)) this.blocks[i] = BLOCK.GOLD;
          else if (r > 0.95 && y < 9) this.blocks[i] = BLOCK.LAVA;
        }
        // Surface props: glowing shards, embers and caches.
        const prop = lattice(x, z, seed + 211);
        if (prop > 0.985) this.blocks[idx(x, h + 1, z)] = biome.props[0] ?? BLOCK.GLOWSTONE;
        else if (prop > 0.97) this.blocks[idx(x, h + 1, z)] = biome.props[1] ?? BLOCK.CRYSTAL;
        else if (prop > 0.962 && bi === 8) this.blocks[idx(x, h + 1, z)] = BLOCK.EMBER;
      }
    }
    // Trees, kept off the spawn clearing.
    for (let z = 3; z < SZ - 3; z += 1) {
      for (let x = 3; x < SX - 3; x += 1) {
        const bi = this.biomes[x + z * SX];
        const biome = BIOMES[bi];
        const h = this.heights[x + z * SX];
        const dist = Math.hypot(x - SX / 2, z - SZ / 2);
        if (dist < SPAWN_RADIUS + 2) continue;
        if (this.blocks[idx(x, h, z)] === BLOCK.WATER) continue;
        if (lattice(x * 3, z * 3, seed + 307) < biome.trees) plantTree(this, x, z, h, biome.tree, rand);
      }
    }
    // Skyfall Isles, floating above the surface.
    const isles = 12 + Math.floor(rand() * 5);
    for (let i = 0; i < isles; i += 1) {
      const cx = 14 + Math.floor(rand() * (SX - 28));
      const cz = 14 + Math.floor(rand() * (SZ - 28));
      const top = 38 + Math.floor(rand() * (SY - 48));
      const radius = 3 + Math.floor(rand() * 5);
      this.isles.push(buildSkyIsland(this, cx, cz, top, radius, rand));
    }
    // A ring of tall portal stones at the spawn camp, part of every world.
    this.carveCamp();
  }

  /** Clear and flatten a small camp around the centre, with an altar. */
  carveCamp() {
    const cx = SX >> 1;
    const cz = SZ >> 1;
    const y = 28;
    for (let dx = -SPAWN_RADIUS - 2; dx <= SPAWN_RADIUS + 2; dx += 1) {
      for (let dz = -SPAWN_RADIUS - 2; dz <= SPAWN_RADIUS + 2; dz += 1) {
        const d = Math.hypot(dx, dz);
        if (d > SPAWN_RADIUS + 2) continue;
        const x = cx + dx;
        const z = cz + dz;
        const top = d < 6 ? y : Math.round(y + (d - 6) * 0.25);
        for (let yy = top + 1; yy < SY; yy += 1) this.blocks[idx(x, yy, z)] = BLOCK.AIR;
        for (let yy = 1; yy <= top; yy += 1) {
          this.blocks[idx(x, yy, z)] = yy === top ? (d < 11 ? BLOCK.PLANK : BLOCK.GRASS) : yy > top - 3 ? BLOCK.DIRT : BLOCK.STONE;
        }
        this.heights[x + z * SX] = top;
        this.biomes[x + z * SX] = 0;
      }
    }
    // Altar dais and four portal stones.
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dz = -1; dz <= 1; dz += 1) this.setRaw(cx + dx, y + 1, cz + dz, BLOCK.BRICK);
    }
    this.setRaw(cx, y + 2, cz, BLOCK.STARMETAL);
    this.setRaw(cx, y + 3, cz, BLOCK.CRYSTAL);
    for (const [ox, oz] of [[-7, -5], [7, -5], [-7, 6], [7, 6]]) {
      for (let k = 1; k <= 3; k += 1) this.setRaw(cx + ox, y + k, cz + oz, k === 3 ? BLOCK.PORTAL : BLOCK.OBSIDIAN);
    }
  }

  /** Write a block without recording an edit (generation and staging). */
  setRaw(x, y, z, id) {
    if (x < 0 || x >= SX || y < 0 || y >= SY || z < 0 || z >= SZ) return;
    this.blocks[idx(x, y, z)] = id;
  }

  /** Block id at a point; outside the map reads as air, below it as bedrock. */
  get(x, y, z) {
    if (x < 0 || x >= SX || z < 0 || z >= SZ || y >= SY) return BLOCK.AIR;
    if (y < 0) return BLOCK.BEDROCK;
    return this.blocks[idx(x, y, z)];
  }

  /** Whether a block stops the player. */
  solid(x, y, z) {
    return BLOCKS[this.get(x, y, z)].solid;
  }

  /** Whether a block is any fluid. */
  fluid(x, y, z) {
    const b = BLOCKS[this.get(x, y, z)];
    return b.fluid && b.name !== 'Air';
  }

  /** Whether a block is lava specifically (it hurts). */
  lava(x, y, z) {
    return this.get(x, y, z) === BLOCK.LAVA;
  }

  /** Place or remove a block and remember it for the save file. */
  set(x, y, z, id) {
    if (x < 0 || x >= SX || y < 0 || y >= SY || z < 0 || z >= SZ) return false;
    const i = idx(x, y, z);
    if (this.blocks[i] === BLOCK.BEDROCK && id !== BLOCK.BEDROCK) return false;
    this.blocks[i] = id;
    this.edits.set(`${x},${y},${z}`, id);
    return true;
  }

  /** Highest non-air block in a column (the ground you land on). */
  surfaceY(x, z) {
    const cx = clamp(x | 0, 0, SX - 1);
    const cz = clamp(z | 0, 0, SZ - 1);
    for (let y = SY - 1; y >= 0; y -= 1) {
      const id = this.blocks[idx(cx, y, cz)];
      if (id !== BLOCK.AIR && BLOCKS[id].solid) return y;
    }
    return 0;
  }

  biomeIndex(x, z) {
    const cx = clamp(Math.floor(x), 0, SX - 1);
    const cz = clamp(Math.floor(z), 0, SZ - 1);
    return this.biomes[cx + cz * SX];
  }

  biome(x, z) {
    return BIOMES[this.biomeIndex(x, z)];
  }

  /** The biome name with the nearest interesting modifier, for the HUD. */
  regionName(x, z) {
    const b = this.biome(x, z);
    if (Math.hypot(x - SX / 2, z - SZ / 2) < 10) return 'CHAOS CAMP';
    return b.name;
  }

  /** Re-apply saved edits after generation. */
  applyEdits(edits) {
    if (!edits) return;
    for (const [key, id] of Object.entries(edits)) {
      const [x, y, z] = key.split(',').map(Number);
      this.setRaw(x, y, z, id);
      this.edits.set(key, id);
    }
  }

  /** The edits as a plain object for localStorage. */
  serializeEdits() {
    return Object.fromEntries(this.edits);
  }
}
