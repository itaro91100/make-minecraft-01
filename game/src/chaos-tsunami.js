// TSUNAMI DISASTER — a wave with a body, not a rising plane.
// spawnTsunami() builds a moving wall of water with a deforming crest, foam and spray,
// floods the columns it passes, shoves and hurts anyone caught low, and drains when it ends.

import { THREE } from './three.js';
import { WORLD, BLOCK } from './config.js';
import { clamp } from './rng.js';

const { sx: SX, sz: SZ, sea: SEA } = WORLD;

/** A vertical water wall with a vertex-animated crest. */
function buildWaveWall(width, height) {
  const geometry = new THREE.PlaneGeometry(width, height, 52, 12);
  const material = new THREE.MeshBasicMaterial({
    color: '#3fa9e8', transparent: true, opacity: 0.82, side: THREE.DoubleSide, depthWrite: false,
  });
  const wall = new THREE.Mesh(geometry, material);
  wall.position.y = height / 2;
  const foamGeometry = new THREE.PlaneGeometry(width, Math.max(0.7, height * 0.12), 52, 2);
  const foamMaterial = new THREE.MeshBasicMaterial({
    color: '#e8fbff', transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false,
  });
  const foam = new THREE.Mesh(foamGeometry, foamMaterial);
  foam.position.y = height - 0.5;
  const group = new THREE.Group();
  group.add(wall, foam);
  return { group, wall, foam, geometry, foamGeometry, width, height };
}

/** A few white crest blobs riding the top of the wave. */
function buildCrest(width, height, color = '#dff8ff') {
  const group = new THREE.Group();
  for (let i = 0; i < 14; i += 1) {
    const size = 0.5 + Math.random() * 1.3;
    const blob = new THREE.Mesh(
      new THREE.IcosahedronGeometry(size, 0),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8 }),
    );
    blob.position.set((Math.random() - 0.5) * width, height - 0.4 + (Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 1.4);
    blob.userData.phase = Math.random() * Math.PI * 2;
    group.add(blob);
  }
  return group;
}

export class TsunamiSystem {
  constructor(game) {
    this.game = game;
    this.wave = null;
    this.flooded = new Map();
    this.spray = 0;
    this.age = 0;
  }

  /**
   * Raise a wave. opts: origin {x,z}, direction {x,z}, height, width, speed, crest.
   * Defaults aim a wall at the player from the nearest map edge.
   */
  spawnTsunami(opts = {}) {
    this.clear();
    const game = this.game;
    const player = game.player.pos;
    const dir = opts.direction ?? { x: 0, z: 1 };
    const len = Math.hypot(dir.x, dir.z) || 1;
    const direction = { x: dir.x / len, z: dir.z / len };
    const origin = opts.origin ?? {
      x: clamp(player.x - direction.x * 34, 6, SX - 6),
      z: clamp(player.z - direction.z * 34, 6, SZ - 6),
    };
    const height = opts.height ?? 11;
    const width = opts.width ?? 56;
    const built = buildWaveWall(width, height);
    const crest = buildCrest(width, height);
    built.group.add(crest);
    built.group.position.set(origin.x, 0, origin.z);
    built.group.rotation.y = Math.atan2(direction.x, direction.z);
    game.renderer.scene.add(built.group);
    this.wave = {
      ...built, crest, origin, direction, height, width,
      speed: opts.speed ?? 4.4,
      travel: opts.travel ?? 0,
      total: opts.total ?? 70,
      flooding: true,
      drain: 0,
    };
    game.setTide(opts.crest ?? SEA + 1.5);
    game.audio.sfx('chaos');
    game.hud.toast('TSUNAMI — a wall of water is walking inland. Get high.', 'chaos');
    game.shake(0.5);
    return this.wave;
  }

  /** Move the wave without ticking, for a staged capture. */
  seek(distance) {
    if (!this.wave) return null;
    this.wave.travel = distance;
    this.flood(0, true);
    this.place();
    return this.wave;
  }

  place() {
    const wave = this.wave;
    if (!wave) return;
    wave.group.position.set(
      wave.origin.x + wave.direction.x * wave.travel,
      0,
      wave.origin.z + wave.direction.z * wave.travel,
    );
    const wall = Math.min(wave.height + 2.5, 5 + wave.travel * 0.18);
    wave.wall.scale.y = wall / wave.height;
    wave.wall.position.y = (wave.height * wave.wall.scale.y) / 2;
    wave.foam.position.y = wave.height * wave.wall.scale.y - 0.5;
    wave.foam.scale.y = 1 + Math.sin(this.age * 3) * 0.15;
  }

  /** Deform the crest and manufacture foam; called every frame. */
  animateCrest(dt) {
    const wave = this.wave;
    if (!wave) return;
    this.age += dt;
    const pos = wave.geometry.attributes.position;
    const baseY = wave.height * wave.wall.scale.y;
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const y = pos.getY(i) + baseY / 2;
      const edge = Math.cos((x / wave.width) * Math.PI * 1.6);
      const waveY = Math.sin(x * 0.22 + this.age * 2.4) * 0.35 + Math.sin(x * 0.07 - this.age * 1.3) * 0.7;
      if (y > baseY - 1.4) pos.setY(i, y - baseY / 2 + waveY * Math.max(0, edge));
      if (y > baseY - 2) pos.setZ(i, Math.sin(x * 0.3 + this.age * 3) * 0.32);
    }
    pos.needsUpdate = true;
    for (const blob of wave.crest.children) {
      blob.position.y = baseY - 0.4 + Math.sin(this.age * 4 + blob.userData.phase) * 0.45;
      blob.position.z = Math.cos(this.age * 2 + blob.userData.phase) * 0.6;
    }
    this.place();
    if (Math.random() < dt * 22) {
      const game = this.game;
      const front = {
        x: wave.origin.x + wave.direction.x * wave.travel,
        z: wave.origin.z + wave.direction.z * wave.travel,
      };
      const side = { x: -wave.direction.z, z: wave.direction.x };
      const t = (Math.random() - 0.5) * wave.width * 0.8;
      game.renderer.burst(
        front.x + side.x * t, baseY + 0.5, front.z + side.z * t,
        '#dff8ff', 2, 2.4, 0.7,
      );
    }
  }

  /** Flood columns near the front up to the crest, remembering them for the drain. */
  flood(dt, silent = false) {
    const wave = this.wave;
    if (!wave || !wave.flooding) return 0;
    const game = this.game;
    const crest = Math.round(SEA + 2 + wave.height * 0.55);
    let placed = 0;
    const attempts = silent ? 90 : Math.ceil(dt * 70);
    for (let i = 0; i < attempts; i += 1) {
      const side = { x: -wave.direction.z, z: wave.direction.x };
      const along = (Math.random() - 0.5) * wave.width * 0.75;
      const front = { x: wave.origin.x + wave.direction.x * wave.travel, z: wave.origin.z + wave.direction.z * wave.travel };
      const bx = Math.round(front.x + side.x * along);
      const bz = Math.round(front.z + side.z * along);
      if (bx < 1 || bx >= SX - 1 || bz < 1 || bz >= SZ - 1) continue;
      const surface = game.world.surfaceY(bx, bz);
      for (let y = Math.max(surface + 1, crest - 3); y <= crest; y += 1) {
        const id = game.world.get(bx, y, bz);
        if (id === BLOCK.AIR || id === BLOCK.PLANK || id === BLOCK.LEAVES || id === BLOCK.GLOWSTONE) {
          game.world.setRaw(bx, y, bz, BLOCK.WATER);
          this.flooded.set(`${bx},${y},${bz}`, true);
          placed += 1;
        }
      }
    }
    if (placed) {
      const fx = wave.origin.x + wave.direction.x * wave.travel;
      const fz = wave.origin.z + wave.direction.z * wave.travel;
      game.rebuildArea(fx - 8, fx + 8, fz - 8, fz + 8);
    }
    return placed;
  }

  /** Push and hurt the player if the wave front reaches them. */
  hitPlayer(dt) {
    const wave = this.wave;
    if (!wave) return;
    const game = this.game;
    const p = game.player.pos;
    const dx = p.x - wave.origin.x;
    const dz = p.z - wave.origin.z;
    const along = dx * wave.direction.x + dz * wave.direction.z;
    const lateral = Math.abs(-dx * wave.direction.z + dz * wave.direction.x);
    const crest = SEA + wave.height * 0.55;
    if (Math.abs(along - wave.travel) < 3.4 && lateral < wave.width * 0.5 && p.y < crest) {
      p.x += wave.direction.x * 1.8 * dt * 8;
      p.z += wave.direction.z * 1.8 * dt * 8;
      game.hurtPlayer(dt * 16, 'the tsunami');
    }
  }

  update(dt) {
    const wave = this.wave;
    if (!wave) return;
    this.animateCrest(dt);
    if (!wave.flooding) {
      wave.drain += dt;
      if (wave.drain > 7) this.clear();
      return;
    }
    wave.travel += wave.speed * dt;
    this.flood(dt);
    this.hitPlayer(dt);
    if (wave.travel > wave.total) {
      wave.flooding = false;
      wave.drain = 0;
      wave.crest.children.forEach((blob) => { blob.visible = false; });
      this.game.hud.toast('The wave breaks and begins to drain.', 'good');
    }
  }

  /** Remove the wall and drain the flood it left behind. */
  clear() {
    const game = this.game;
    if (this.wave) {
      game.renderer.scene.remove(this.wave.group);
      this.wave = null;
    }
    for (const key of this.flooded.keys()) {
      const [x, y, z] = key.split(',').map(Number);
      if (game.world.get(x, y, z) === BLOCK.WATER) game.world.setRaw(x, y, z, BLOCK.AIR);
    }
    if (this.flooded.size) {
      const first = this.flooded.keys().next().value.split(',').map(Number);
      game.rebuildArea(first[0] - 24, first[0] + 24, first[2] - 24, first[2] + 24);
    }
    this.flooded.clear();
    game.setTide(-Infinity);
  }
}

/** Raise the tsunami for the running game. */
export function spawnTsunami(game, opts = {}) {
  if (!game.tsunami) game.tsunami = new TsunamiSystem(game);
  return game.tsunami.spawnTsunami(opts);
}
