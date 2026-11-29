// CRUMBLING SKY ISLES — a floating island that crumbles at its edge while
// you build outward.
//
// The brief's own twist, as a live system: a floating isle of grass over
// cloud, hung high above the verse. Its rim blocks crumble and fall away on
// a timer — the edge is visibly ragged, debris bursts as each block goes —
// and the only way to stay on it is to keep building outward with planks
// and bricks. The player standing on the isle gets a HUD warning; every
// block they place on or beside the isle ticks the 'bridged' mission stat
// and advances the CRUMBLING SKY ISLES event objective ("Bridge 10 blocks
// outward"). The isle is real terrain — its blocks are minable, its bridge
// is real placement — never a painted backdrop.

import { BLOCK } from './config.js';
import { clamp } from './rng.js';

export class CrumblingIsles {
  constructor(game) {
    this.game = game;
    this.isles = [];
    this.nextId = 1;
    this.warned = 0;
  }

  clear() {
    this.isles = [];
    this.warned = 0;
  }

  count() {
    return this.isles.length;
  }

  /**
   * Raise a floating isle: a grass disc over a cloud underside, hung in the
   * sky at (cx, cy, cz). The rim is its edge set — those are the cells that
   * crumble. Returns the isle.
   */
  buildIsle(cx, cy, cz, radius = 6) {
    const game = this.game;
    const cells = new Set();
    const edge = new Set();
    for (let dx = -radius; dx <= radius; dx += 1) {
      for (let dz = -radius; dz <= radius; dz += 1) {
        const d = Math.hypot(dx, dz);
        if (d > radius) continue;
        const x = cx + dx;
        const z = cz + dz;
        game.world.setRaw(x, cy, z, BLOCK.GRASS);
        if (d > radius - 1.2) game.world.setRaw(x, cy - 1, z, BLOCK.CLOUD);
        else game.world.setRaw(x, cy - 1, z, BLOCK.DIRT);
        cells.add(`${x},${cy},${z}`);
        if (d > radius - 1.6) edge.add(`${x},${cy},${z}`);
      }
    }
    // A crystal crown at the centre so the isle reads as a destination, and
    // a glowstone beacon so it reads from the ground.
    game.world.setRaw(cx, cy + 1, cz, BLOCK.CRYSTAL);
    game.world.setRaw(cx, cy + 2, cz, BLOCK.GLOWSTONE);
    game.rebuildArea(cx - radius - 1, cx + radius + 1, cz - radius - 1, cz + radius + 1);
    const isle = {
      id: this.nextId++, cx, cy, cz, radius,
      cells, edge, crumbled: 0, timer: 1.4, active: true, warned: false,
    };
    this.isles.push(isle);
    return isle;
  }

  /** Is a world point on (or just above) one of the isles? */
  isleAt(x, y, z) {
    for (const isle of this.isles) {
      if (Math.abs(y - isle.cy) > 2) continue;
      if (Math.hypot(x - isle.cx, z - isle.cz) <= isle.radius + 1.5) return isle;
    }
    return null;
  }

  /** Is a placed block on or beside an isle — i.e. bridging outward? */
  nearIsle(x, y, z) {
    return this.isleAt(x, y, z) !== null;
  }

  /**
   * Crumble `count` edge cells right now (staged screenshots): each one
   * turns to air with a debris burst, leaving a ragged rim behind.
   */
  crumbleEdge(isle, count = 1) {
    const game = this.game;
    const rim = [...isle.edge];
    for (let i = 0; i < count && rim.length > 0; i += 1) {
      const key = rim.splice(Math.floor(Math.random() * rim.length), 1)[0];
      const [x, y, z] = key.split(',').map(Number);
      if (game.world.get(x, y, z) === BLOCK.AIR) {
        isle.edge.delete(key);
        continue;
      }
      game.world.setRaw(x, y, z, BLOCK.AIR);
      game.world.setRaw(x, y - 1, z, BLOCK.AIR);
      game.renderer.burst(x + 0.5, y + 0.3, z + 0.5, '#c9a36b', 10, 3, 1.1);
      game.renderer.burst(x + 0.5, y - 0.5, z + 0.5, '#8a7a5a', 6, 2, 1.4);
      isle.edge.delete(key);
      isle.cells.delete(key);
      isle.crumbled += 1;
    }
    if (isle.crumbled > 0) {
      game.rebuildArea(isle.cx - isle.radius - 1, isle.cx + isle.radius + 1, isle.cz - isle.radius - 1, isle.cz + isle.radius + 1);
    }
    return isle.crumbled;
  }

  /** Stop an isle crumbling (the event ended — the isle stays as terrain). */
  halt(isle) {
    if (isle) isle.active = false;
  }

  haltAll() {
    for (const isle of this.isles) isle.active = false;
  }

  /** One frame: the rim crumbles on its timer; the player on it is warned. */
  update(dt) {
    if (this.isles.length === 0) return;
    const game = this.game;
    const p = game.player.pos;
    for (const isle of this.isles) {
      if (!isle.active) continue;
      isle.timer -= dt;
      if (isle.timer <= 0) {
        isle.timer = 1.4;
        // The rim thins toward the centre; stop before the crown goes.
        if (isle.edge.size > 6) this.crumbleEdge(isle, 1 + (Math.random() < 0.3 ? 1 : 0));
      }
      const onIsle = Math.abs(p.y - isle.cy) <= 2.5 && Math.hypot(p.x - isle.cx, p.z - isle.cz) <= isle.radius + 1;
      if (onIsle && !isle.warned) {
        isle.warned = true;
        game.hud.toast('THE ISLE IS CRUMBLING — build outward or fall!', 'warn');
        game.audio.sfx('chaos');
      } else if (!onIsle) {
        isle.warned = false;
      }
    }
    // A slow debris shimmer off the rim, so the crumble reads even between
    // crumble ticks.
    this.warned -= dt;
    if (this.warned <= 0) {
      this.warned = 1.1;
      for (const isle of this.isles) {
        if (!isle.active || isle.edge.size === 0) continue;
        const key = [...isle.edge][Math.floor(Math.random() * isle.edge.size)];
        const [x, y, z] = key.split(',').map(Number);
        game.renderer.burst(x + 0.5, y - 0.4, z + 0.5, '#c9a36b', 2, 1.4, 0.9);
      }
    }
  }
}

/** Convenience API used by the chaos director and the showcase. */
export function buildIsle(game, cx, cy, cz, radius = 6) {
  if (!game.isles) game.isles = new CrumblingIsles(game);
  return game.isles.buildIsle(cx, cy, cz, radius);
}

export function crumbleIsleEdge(game, isle, count = 1) {
  if (!game.isles) game.isles = new CrumblingIsles(game);
  return game.isles.crumbleEdge(isle, count);
}
