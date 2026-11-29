// GRAVITY FLIP — the twist made physical.
// reverseGravity() actually inverts the player's gravity, rolls the camera, tears loose
// blocks out of the ground and lifts them into a slow orbit, and opens a rift sky above.
// When the storm ends restoreGravity() settles the debris back into the terrain.

import { THREE } from './three.js';
import { WORLD, BLOCK, BLOCKS } from './config.js';

const { sx: SX, sz: SZ } = WORLD;

/** A block mesh with the atlas colour of its block id. */
function debrisMesh(id) {
  const def = BLOCKS[id] ?? BLOCKS[BLOCK.DIRT];
  const material = new THREE.MeshLambertMaterial({ color: def.color, emissive: def.color, emissiveIntensity: 0.18 });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.94, 0.94), material);
  return mesh;
}

export class GravityFlip {
  constructor(game) {
    this.game = game;
    this.active = false;
    this.dir = 1;
    this.debris = [];
    this.rift = null;
    this.age = 0;
  }

  /** Tear free real terrain around the player and float it upward. */
  liftTerrain(count = 34, radius = 16) {
    const game = this.game;
    const world = game.world;
    const px = Math.floor(game.player.pos.x);
    const pz = Math.floor(game.player.pos.z);
    const candidates = [];
    for (let i = 0; i < count * 5 && candidates.length < count; i += 1) {
      const x = px + Math.round((Math.random() - 0.5) * radius * 2);
      const z = pz + Math.round((Math.random() - 0.5) * radius * 2);
      if (x < 3 || x >= SX - 3 || z < 3 || z >= SZ - 3) continue;
      const y = world.surfaceY(x, z);
      const id = world.get(x, y, z);
      if (id === BLOCK.AIR || id === BLOCK.BEDROCK || id === BLOCK.WATER || id === BLOCK.LAVA) continue;
      if (Math.hypot(x - game.campCenter.x, z - game.campCenter.z) < 4) continue;
      candidates.push({ x, y, z, id });
    }
    for (const spot of candidates) {
      world.setRaw(spot.x, spot.y, spot.z, BLOCK.AIR);
      const mesh = debrisMesh(spot.id);
      mesh.position.set(spot.x + 0.5, spot.y + 0.5, spot.z + 0.5);
      game.renderer.scene.add(mesh);
      const delay = Math.random() * 2.4;
      this.debris.push({
        mesh, spawn: { x: spot.x, y: spot.y, z: spot.z }, id: spot.id,
        rise: 3 + Math.random() * 13, delay,
        orbit: Math.random() * Math.PI * 2,
        spin: 0.4 + Math.random() * 1.4,
      });
    }
    if (candidates.length) {
      game.rebuildArea(px - radius, px + radius, pz - radius, pz + radius);
      game.renderer.burst(px, game.player.pos.y + 1, pz, '#8fb3ff', 30, 7, 1.4);
    }
    return candidates.length;
  }

  /** The sky tore open: a huge inverted rift ring above the player. */
  openSkyRift() {
    const game = this.game;
    const group = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(13, 0.7, 10, 70),
      new THREE.MeshBasicMaterial({ color: '#8fb3ff', transparent: true, opacity: 0.55 }),
    );
    ring.rotation.x = Math.PI / 2;
    group.add(ring);
    const inner = new THREE.Mesh(
      new THREE.CircleGeometry(12.4, 48),
      new THREE.MeshBasicMaterial({ color: '#1b2450', transparent: true, opacity: 0.4, side: THREE.DoubleSide }),
    );
    inner.rotation.x = Math.PI / 2;
    group.add(inner);
    for (let i = 0; i < 8; i += 1) {
      const shard = new THREE.Mesh(
        new THREE.BoxGeometry(0.4, 3.6, 0.4),
        new THREE.MeshBasicMaterial({ color: i % 2 ? '#bfe8ff' : '#8fb3ff' }),
      );
      const a = (i / 8) * Math.PI * 2;
      shard.position.set(Math.cos(a) * 13, 0, Math.sin(a) * 13);
      shard.rotation.z = Math.cos(a) * 0.4;
      shard.rotation.x = Math.sin(a) * 0.4;
      group.add(shard);
    }
    group.position.set(game.player.pos.x, game.player.pos.y + 26, game.player.pos.z);
    game.renderer.scene.add(group);
    this.rift = { group, ring, inner, baseY: group.position.y };
  }

  /**
   * Flip gravity. dir=-1 sends the player and loose terrain upward; dir=1 settles it.
   * Also sets renderer.gravityRoll so the camera visibly turns over.
   */
  reverseGravity(dir = -1) {
    const game = this.game;
    this.dir = dir;
    this.active = dir < 0;
    game.setGravity(dir);
    game.player.gravityDir = dir;
    game.renderer.gravityRollTarget = dir < 0 ? Math.PI : 0;
    game.renderer.gravityFlip = dir < 0;
    if (dir < 0) {
      this.age = 0;
      if (!this.debris.length) this.liftTerrain(38, 17);
      if (!this.rift) this.openSkyRift();
      game.audio.sfx('chaos');
      game.hud.toast('GRAVITY INVERTED — down is up. Hold on to the sky.', 'chaos');
      game.shake(0.7);
      for (let i = 0; i < 5; i += 1) {
        const a = Math.random() * Math.PI * 2;
        game.renderer.burst(
          game.player.pos.x + Math.cos(a) * 8,
          game.player.pos.y + 1 + Math.random() * 4,
          game.player.pos.z + Math.sin(a) * 8,
          '#8fb3ff', 14, -2.2, 1.6,
        );
      }
    } else {
      game.renderer.gravityRollTarget = 0;
      game.renderer.gravityFlip = false;
      this.settle();
      game.hud.toast('Gravity returns. The floating blocks come home.', 'good');
    }
    return this;
  }

  /** Put the lifted blocks back where they came from and close the rift. */
  settle() {
    const game = this.game;
    for (const piece of this.debris) {
      game.renderer.scene.remove(piece.mesh);
      if (game.world.get(piece.spawn.x, piece.spawn.y, piece.spawn.z) === BLOCK.AIR) {
        game.world.setRaw(piece.spawn.x, piece.spawn.y, piece.spawn.z, piece.id);
      }
    }
    if (this.debris.length) {
      const px = Math.floor(game.player.pos.x);
      const pz = Math.floor(game.player.pos.z);
      game.rebuildArea(px - 20, px + 20, pz - 20, pz + 20);
    }
    this.debris = [];
    this.active = false;
    if (this.rift) {
      game.renderer.scene.remove(this.rift.group);
      this.rift = null;
    }
    game.setGravity(1);
    game.player.gravityDir = 1;
  }

  update(dt) {
    if (!this.active) return;
    this.age += dt;
    for (const piece of this.debris) {
      piece.delay = Math.max(0, piece.delay - dt);
      piece.orbit += dt * piece.spin;
      const lift = Math.min(1, this.age / 3.2) * piece.rise;
      const settleDelay = piece.delay > 0 ? 0 : 1;
      piece.mesh.position.x = piece.spawn.x + 0.5 + Math.cos(piece.orbit) * 0.5;
      piece.mesh.position.z = piece.spawn.z + 0.5 + Math.sin(piece.orbit) * 0.5;
      piece.mesh.position.y = piece.spawn.y + 0.5 + lift * settleDelay + Math.sin(this.age * 1.3 + piece.orbit) * 0.25;
      piece.mesh.rotation.x += dt * piece.spin;
      piece.mesh.rotation.y += dt * piece.spin * 0.7;
    }
    if (this.rift) {
      this.rift.ring.rotation.z += dt * 0.35;
      this.rift.inner.material.opacity = 0.28 + Math.sin(this.age * 1.5) * 0.08;
      this.rift.group.position.y = this.rift.baseY + Math.sin(this.age * 0.6) * 0.6;
    }
    if (Math.random() < dt * 6) {
      const game = this.game;
      game.renderer.burst(
        game.player.pos.x + (Math.random() - 0.5) * 16,
        game.player.pos.y + Math.random() * 8,
        game.player.pos.z + (Math.random() - 0.5) * 16,
        '#bfe8ff', 1, -1.4, 1.6,
      );
    }
  }
}

/** Flip gravity for the running game (dir=-1) or restore it (dir=1). */
export function reverseGravity(game, dir = -1) {
  if (!game.gravityFlip) game.gravityFlip = new GravityFlip(game);
  return game.gravityFlip.reverseGravity(dir);
}
