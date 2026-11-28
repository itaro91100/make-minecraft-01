// The voxel world: one seeded 128×72×128 block volume holding four surface regions arranged around
// a centre, cave systems and crystal hollows underneath, and floating isles overhead. Player and
// chaos edits are kept in a change log so a save only stores what differs from the seed.
import { BLOCK, BLOCKS, WORLD_SIZE } from './config.js';
import { fbm2, hash2, hashInt, noise2, noise3 } from './rng.js';

const { x: SX, y: SY, z: SZ, chunk: CS } = WORLD_SIZE;
export const WORLD_X = SX;
export const WORLD_Y = SY;
export const WORLD_Z = SZ;
export const CHUNK = CS;

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export class World {
  constructor(seed) {
    this.seed = seed >>> 0;
    this.data = new Uint8Array(SX * SY * SZ);
    this.heights = new Uint8Array(SX * SZ);
    this.lavaLevel = 0;
    this.changes = new Map();
    this.dirty = new Set();
    this.spawn = { x: SX / 2, y: 0, z: SZ / 2 };
    this.generate();
  }

  index(x, y, z) {
    return x + z * SX + y * SX * SZ;
  }

  get(x, y, z) {
    if (x < 0 || x >= SX || z < 0 || z >= SZ) return BLOCK.BEDROCK;
    if (y < 0) return BLOCK.BEDROCK;
    if (y >= SY) return BLOCK.AIR;
    return this.data[this.index(x, y, z)];
  }

  set(x, y, z, id, record = true) {
    if (x < 0 || x >= SX || y < 0 || y >= SY || z < 0 || z >= SZ) return;
    const i = this.index(x, y, z);
    if (this.data[i] === id) return;
    this.data[i] = id;
    if (record) this.changes.set(`${x},${y},${z}`, id);
    this.markDirty(x, z);
  }

  markDirty(x, z) {
    const cx = clamp(Math.floor(x / CS), 0, Math.ceil(SX / CS) - 1);
    const cz = clamp(Math.floor(z / CS), 0, Math.ceil(SZ / CS) - 1);
    this.dirty.add(`${cx},${cz}`);
    // Edges can show a face on the neighbour chunk too.
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = clamp(Math.floor((x + dx) / CS), 0, Math.ceil(SX / CS) - 1);
      const nz = clamp(Math.floor((z + dz) / CS), 0, Math.ceil(SZ / CS) - 1);
      if (nx !== cx || nz !== cz) this.dirty.add(`${nx},${nz}`);
    }
  }

  isSolid(x, y, z) {
    const b = BLOCKS[this.get(x, y, z)];
    return b.solid;
  }

  isFluid(x, y, z) {
    return BLOCKS[this.get(x, y, z)].fluid;
  }

  heightAt(x, z) {
    if (x < 0 || x >= SX || z < 0 || z >= SZ) return 0;
    return this.heights[x + z * SX];
  }

  /** The topmost non-air block in a column (for spawns and sky effects). */
  columnTop(x, z) {
    for (let y = SY - 1; y >= 0; y -= 1) if (this.get(x, y, z) !== BLOCK.AIR) return y;
    return 0;
  }

  /** Which region a point belongs to, for the HUD and the sky. */
  regionAt(x, y, z) {
    if (y < 20 && this.hasCrystalHollowNear(x, y, z)) return 'hollow';
    if (y > 42 && this.get(x, y, z) !== BLOCK.AIR) return 'sky';
    const dx = x - SX / 2;
    const dz = z - SZ / 2;
    const dist = Math.hypot(dx, dz);
    if (dist < 34) return 'forest';
    const angle = Math.atan2(dz, dx);
    const wobble = (noise2(x * 0.02, z * 0.02, this.seed + 77) - 0.5) * 0.5;
    const a = angle + wobble;
    if (a > -Math.PI / 4 && a <= Math.PI / 4) return 'desert';
    if (a > Math.PI / 4 && a <= (3 * Math.PI) / 4) return 'ember';
    if (a > (-3 * Math.PI) / 4 && a <= -Math.PI / 4) return 'frost';
    return 'forest';
  }

  hasCrystalHollowNear(x, y, z) {
    return noise3(x * 0.07, y * 0.09, z * 0.07, this.seed + 303) > 0.66;
  }

  biomeAt(x, z) {
    return this.regionAt(x, 40, z);
  }

  generate() {
    const seed = this.seed;
    const heights = this.heights;
    const data = this.data;

    // ---- terrain columns -------------------------------------------------
    for (let z = 0; z < SZ; z += 1) {
      for (let x = 0; x < SX; x += 1) {
        const region = this.biomeAt(x, z);
        const rise = fbm2(x * 0.026, z * 0.026, seed + 1);
        const detail = fbm2(x * 0.08, z * 0.08, seed + 2);
        let h;
        if (region === 'desert') h = 22 + rise * 5 + detail * 2;
        else if (region === 'frost') h = 24 + Math.pow(rise, 1.4) * 18 + detail * 3;
        else if (region === 'ember') h = 21 + rise * 8 + detail * 2;
        else h = 23 + rise * 7 + detail * 2.5;
        h = Math.round(clamp(h, 8, 48));
        heights[x + z * SX] = h;

        for (let y = 0; y <= h; y += 1) {
          let id = BLOCK.STONE;
          const depth = h - y;
          if (region === 'forest') {
            if (depth === 0) id = BLOCK.GRASS;
            else if (depth < 4) id = BLOCK.DIRT;
            else if (depth === 4 && hash2(x, z, 5) > 0.82) id = BLOCK.MOSS;
          } else if (region === 'desert') {
            if (depth < 4) id = BLOCK.SAND;
            else if (depth < 8) id = BLOCK.SANDSTONE;
          } else if (region === 'frost') {
            if (depth === 0) id = BLOCK.SNOW;
            else if (depth < 3) id = BLOCK.ICE;
            else if (depth < 6) id = BLOCK.SNOW;
          } else if (region === 'ember') {
            if (depth === 0) id = BLOCK.BASALT;
            else if (depth < 3) id = BLOCK.BASALT;
            else if (depth === 3 && hash2(x, z, 8) > 0.7) id = BLOCK.OBSIDIAN;
          }
          if (y === 0) id = BLOCK.BEDROCK;
          data[this.index(x, y, z)] = id;
        }
      }
    }

    // ---- caves, lava and crystal veins ----------------------------------
    for (let z = 0; z < SZ; z += 1) {
      for (let x = 0; x < SX; x += 1) {
        const h = heights[x + z * SX];
        const region = this.biomeAt(x, z);
        const floor = h - 2;
        for (let y = 2; y < floor; y += 1) {
          const tunnel = noise3(x * 0.072, y * 0.13, z * 0.072, seed + 11);
          const chamber = noise3(x * 0.036, y * 0.08, z * 0.036, seed + 12);
          const deepHollow = y < Math.min(18, h - 6) && noise3(x * 0.05, y * 0.1, z * 0.05, seed + 13) > 0.55;
          if (tunnel > 0.63 || (chamber > 0.72 && y < h - 5) || deepHollow) {
            let fill = BLOCK.AIR;
            if (y <= 11 || (region === 'ember' && y <= 17)) fill = BLOCK.LAVA;
            data[this.index(x, y, z)] = fill;
          } else if (y < 20 && noise3(x * 0.14, y * 0.18, z * 0.14, seed + 14) > 0.8) {
            data[this.index(x, y, z)] = BLOCK.CRYSTAL;
          } else if (y < 24 && noise3(x * 0.1, y * 0.15, z * 0.1, seed + 15) > 0.86) {
            data[this.index(x, y, z)] = BLOCK.GLOWSTONE;
          }
        }
        // Lava pools in the ember wastes and scattered across the deep.
        if (region === 'ember' && h < 27) {
          for (let y = h; y > h - 2; y -= 1) data[this.index(x, y, z)] = BLOCK.LAVA;
        }
      }
    }

    // ---- trees, spikes, crystals on the surface --------------------------
    for (let z = 2; z < SZ - 2; z += 5) {
      for (let x = 2; x < SX - 2; x += 5) {
        const region = this.biomeAt(x, z);
        const h = heights[x + z * SX];
        if (this.get(x, h, z) === BLOCK.AIR) continue;
        const roll = hash2(x, z, seed + 31);
        if (Math.hypot(x - SX / 2, z - SZ / 2) < 14) continue;
        if (region === 'forest' && roll > 0.52) {
          this.growTree(x, h + 1, z, 5 + Math.floor(hash2(x, z, 32) * 3));
        } else if (region === 'frost' && roll > 0.86) {
          const tall = 3 + Math.floor(hash2(x, z, 33) * 4);
          for (let i = 1; i <= tall; i += 1) this.setRaw(x, h + i, z, BLOCK.ICE);
        } else if (region === 'desert' && roll > 0.93) {
          for (let dx = -1; dx <= 1; dx += 1) for (let dz = -1; dz <= 1; dz += 1) {
            if (this.get(x + dx, h + 1, z + dz) === BLOCK.AIR) this.setRaw(x + dx, h + 3, z + dz, BLOCK.DUNE_MARK ?? BLOCK.SANDSTONE);
          }
          this.setRaw(x, h + 1, z, BLOCK.SANDSTONE);
          this.setRaw(x, h + 2, z, BLOCK.SANDSTONE);
        } else if (region === 'ember' && roll > 0.9) {
          this.setRaw(x, h + 1, z, BLOCK.OBSIDIAN);
          this.setRaw(x, h + 2, z, BLOCK.EMBER);
        }
      }
    }

    // ---- floating islands ----------------------------------------------
    for (let z = 8; z < SZ - 8; z += 7) {
      for (let x = 8; x < SX - 8; x += 7) {
        if (hash2(x, z, seed + 41) < 0.62) continue;
        const shape = fbm2(x * 0.05, z * 0.05, seed + 42);
        if (shape < 0.54) continue;
        const distFromSpawn = Math.hypot(x - SX / 2, z - SZ / 2);
        if (distFromSpawn < 32) continue;
        const baseY = 58 + Math.floor(fbm2(x * 0.04, z * 0.04, seed + 43) * 7);
        const radius = 4 + Math.floor(hash2(x, z, seed + 44) * 3);
        this.buildIsland(x, baseY, z, radius, hash2(x, z, seed + 45));
      }
    }

    // ---- spawn ----------------------------------------------------------
    const sx = SX >> 1;
    const sz = SZ >> 1;
    let sy = this.columnTop(sx, sz) + 1;
    for (let i = 0; i < 40 && this.get(sx, sy, sz) !== BLOCK.AIR; i += 1) sy += 1;
    this.spawn = { x: sx + 0.5, y: sy + 1, z: sz + 0.5 };

    // Clear a sheltered clearing at spawn so the first view is readable.
    for (let dx = -6; dx <= 6; dx += 1) {
      for (let dz = -6; dz <= 6; dz += 1) {
        const dist = Math.hypot(dx, dz);
        for (let dy = 0; dy < 5; dy += 1) {
          if (dy > 0 || dist > 1.5) this.setRaw(sx + dx, sy - 1 + dy, sz + dz, BLOCK.AIR);
          if (dy > 0 && dist < 3.5) this.setRaw(sx + dx, sy - 1 + dy, sz + dz, BLOCK.AIR);
        }
      }
    }
    this.setRaw(sx + 3, sy - 1, sz, BLOCK.GLOWSTONE);
    this.setRaw(sx - 3, sy - 1, sz, BLOCK.GLOWSTONE);
    this.setRaw(sx, sy - 1, sz + 3, BLOCK.GLOWSTONE);
    this.setRaw(sx, sy - 1, sz - 3, BLOCK.GLOWSTONE);
  }

  setRaw(x, y, z, id) {
    if (x < 0 || x >= SX || y < 0 || y >= SY || z < 0 || z >= SZ) return;
    this.data[this.index(x, y, z)] = id;
  }

  growTree(x, y, z, height) {
    for (let i = 0; i < height; i += 1) {
      const id = i === height - 1 ? BLOCK.LOG : BLOCK.LOG;
      this.setRaw(x, y + i, z, id);
    }
    const crownY = y + height - 2;
    for (let dy = 0; dy < 3; dy += 1) {
      const r = dy === 2 ? 1 : 2;
      for (let dx = -r; dx <= r; dx += 1) {
        for (let dz = -r; dz <= r; dz += 1) {
          if (Math.abs(dx) === r && Math.abs(dz) === r && r > 1) continue;
          if (dx === 0 && dz === 0 && dy < 2) continue;
          if (this.get(x + dx, crownY + dy, z + dz) === BLOCK.AIR) {
            this.setRaw(x + dx, crownY + dy, z + dz, BLOCK.LEAVES);
          }
        }
      }
    }
    this.setRaw(x, y + height, z, BLOCK.LEAVES);
  }

  buildIsland(cx, cy, cz, radius, roll) {
    const thickness = 3 + Math.floor(roll * 4);
    for (let dx = -radius; dx <= radius; dx += 1) {
      for (let dz = -radius; dz <= radius; dz += 1) {
        const d = Math.hypot(dx, dz) / radius;
        if (d > 1) continue;
        const top = cy + Math.round((1 - d) * 2);
        const bot = cy - thickness - Math.round((1 - d) * (2 + roll * 3));
        for (let y = bot; y <= top; y += 1) {
          if (y < cy - thickness) continue;
          let id = BLOCK.STONE;
          if (y === top) id = d < 0.7 ? BLOCK.GRASS : BLOCK.MOSS;
          else if (y > top - 2) id = BLOCK.DIRT;
          else if (y === bot) id = BLOCK.CRYSTAL;
          this.setRaw(cx + dx, y, cz + dz, id);
        }
        if (hash2(cx + dx, cz + dz, 61) > 0.93) this.setRaw(cx + dx, top + 1, cz + dz, BLOCK.GLOWSTONE);
      }
    }
    if (roll > 0.55) {
      this.growTree(cx, cy + 3, cz, 3);
      this.setRaw(cx, cy + 2, cz, BLOCK.LOG);
    }
  }

  /** Sphere blast: removes blocks around a point, leaving a crater floor. */
  blast(cx, cy, cz, radius, floorId = BLOCK.OBSIDIAN, treasureId = null) {
    const r = Math.ceil(radius);
    for (let dx = -r; dx <= r; dx += 1) {
      for (let dy = -r; dy <= r; dy += 1) {
        for (let dz = -r; dz <= r; dz += 1) {
          const d = Math.hypot(dx, dy, dz);
          const x = Math.floor(cx + dx);
          const y = Math.floor(cy + dy);
          const z = Math.floor(cz + dz);
          if (d <= radius && this.get(x, y, z) !== BLOCK.BEDROCK) {
            this.set(x, y, z, BLOCK.AIR);
          } else if (d <= radius + 1.2 && d > radius && this.get(x, y, z) !== BLOCK.AIR && this.get(x, y, z) !== BLOCK.BEDROCK) {
            this.set(x, y, z, floorId);
          }
        }
      }
    }
    if (treasureId !== null) {
      for (let i = 0; i < 3; i += 1) {
        const x = Math.floor(cx) + (i - 1) * 2;
        const z = Math.floor(cz) + (i % 2 ? 1 : -1);
        const y = this.columnTop(x, z) + 1;
        this.set(x, y, z, treasureId);
      }
    }
  }

  /** A fast DDA voxel ray. Returns the first block hit, its face normal and distance. */
  raycast(origin, direction, maxDist = 6) {
    return raycastVoxels(this, origin, direction, maxDist);
  }

  serialize() {
    return {
      seed: this.seed,
      lavaLevel: this.lavaLevel,
      changes: Array.from(this.changes.entries()),
    };
  }

  applySave(save) {
    this.lavaLevel = save.lavaLevel ?? 0;
    for (const [key, id] of save.changes ?? []) {
      const [x, y, z] = key.split(',').map(Number);
      this.set(x, y, z, id, false);
      this.changes.set(key, id);
    }
  }
}

/** The DDA voxel ray shared by the world and the trial arenas. */
export function raycastVoxels(world, origin, direction, maxDist = 6) {
    let x = Math.floor(origin.x);
    let y = Math.floor(origin.y);
    let z = Math.floor(origin.z);
    const stepX = Math.sign(direction.x) || 0;
    const stepY = Math.sign(direction.y) || 0;
    const stepZ = Math.sign(direction.z) || 0;
    const tDeltaX = stepX !== 0 ? Math.abs(1 / direction.x) : Infinity;
    const tDeltaY = stepY !== 0 ? Math.abs(1 / direction.y) : Infinity;
    const tDeltaZ = stepZ !== 0 ? Math.abs(1 / direction.z) : Infinity;
    let tMaxX = stepX !== 0 ? ((stepX > 0 ? x + 1 - origin.x : origin.x - x) / Math.abs(direction.x)) : Infinity;
    let tMaxY = stepY !== 0 ? ((stepY > 0 ? y + 1 - origin.y : origin.y - y) / Math.abs(direction.y)) : Infinity;
    let tMaxZ = stepZ !== 0 ? ((stepZ > 0 ? z + 1 - origin.z : origin.z - z) / Math.abs(direction.z)) : Infinity;
    let normal = [0, 0, 0];
    for (let i = 0; i < 256; i += 1) {
      const id = world.get(x, y, z);
      if (id !== BLOCK.AIR && !BLOCKS[id].fluid) {
        return { x, y, z, id, nx: normal[0], ny: normal[1], nz: normal[2], dist: Math.min(tMaxX, tMaxY, tMaxZ) };
      }
      if (tMaxX < tMaxY && tMaxX < tMaxZ) {
        if (tMaxX > maxDist) break;
        x += stepX;
        normal = [-stepX, 0, 0];
        tMaxX += tDeltaX;
      } else if (tMaxY < tMaxZ) {
        if (tMaxY > maxDist) break;
        y += stepY;
        normal = [0, -stepY, 0];
        tMaxY += tDeltaY;
      } else {
        if (tMaxZ > maxDist) break;
        z += stepZ;
        normal = [0, 0, -stepZ];
        tMaxZ += tDeltaZ;
      }
    }
    return null;
}
