// VOXEL MINING — holding the pickaxe on a block now has a body and a build-up.
// mineVoxelBlock() tracks progress per block, paints a crack overlay that grows with the
// damage, throws chips every frame and finishes through game.breakBlock() so drops, missions,
// chaos objectives and trials all stay in sync.

import { THREE } from './three.js';
import { BLOCK, BLOCKS, PLAYER } from './config.js';

function crackOverlay(color) {
  const group = new THREE.Group();
  const shell = new THREE.Mesh(
    new THREE.BoxGeometry(1.02, 1.02, 1.02),
    new THREE.MeshBasicMaterial({ color: '#120c10', wireframe: true, transparent: true, opacity: 0 }),
  );
  group.add(shell);
  for (let i = 0; i < 4; i += 1) {
    const crack = new THREE.Mesh(
      new THREE.PlaneGeometry(0.16 + i * 0.05, 0.9),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }),
    );
    crack.position.set((i % 2 ? 0.5 : -0.5), 0, i < 2 ? 0.5 : -0.5);
    group.add(crack);
  }
  return group;
}

export class MiningSystem {
  constructor(game) {
    this.game = game;
    this.target = null;
    this.progress = 0;
    this.overlay = null;
  }

  /** Start or continue mining the block under the crosshair. */
  mineVoxelBlock(hit, dt) {
    if (!hit) {
      this.cancel();
      return { mining: false, progress: 0, broken: false };
    }
    const game = this.game;
    const key = `${hit.x},${hit.y},${hit.z}`;
    if (!this.target || this.target.key !== key) {
      this.cancel();
      const def = BLOCKS[hit.id];
      this.target = { ...hit, key, def };
      this.progress = 0;
      this.overlay = crackOverlay(def.color);
      this.overlay.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
      game.renderer.scene.add(this.overlay);
    }
    const def = this.target.def;
    if (def.unbreakable) {
      game.hud.toast('Bedrock laughs at your pickaxe.', 'warn');
      this.cancel();
      return { mining: false, progress: 0, broken: false };
    }
    this.progress += dt / Math.max(0.15, def.hard);
    if (this.overlay) {
      this.overlay.children[0].material.opacity = 0.12 + this.progress * 0.65;
      this.overlay.children.forEach((child, i) => {
        if (i === 0) return;
        child.material.opacity = Math.min(0.9, this.progress * 1.1);
        child.scale.y = 0.4 + this.progress * 0.9;
      });
    }
    if (Math.random() < dt * 10) {
      game.renderer.burst(hit.x + 0.5, hit.y + 0.6, hit.z + 0.5, def.color, 2, 1.4, 0.5);
    }
    if (this.progress >= 1) {
      const mined = { ...this.target };
      this.cancel();
      game.breakBlock({ x: mined.x, y: mined.y, z: mined.z, id: mined.id });
      return { mining: false, progress: 0, broken: true, block: mined };
    }
    return { mining: true, progress: this.progress, broken: false };
  }

  /** Stop without mining, removing the overlay. */
  cancel() {
    if (this.overlay) {
      this.game.renderer.scene.remove(this.overlay);
      this.overlay.traverse((child) => {
        child.geometry?.dispose?.();
        child.material?.dispose?.();
      });
    }
    this.overlay = null;
    this.target = null;
    this.progress = 0;
  }

  /** A close-range burst when the block gives way. */
  breakEffect(hit) {
    const def = BLOCKS[hit.id];
    const game = this.game;
    game.renderer.burst(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, def.color, 12, 3.2, 0.8);
    if (def.glow) game.renderer.burst(hit.x + 0.5, hit.y + 0.7, hit.z + 0.5, '#ffffff', 8, 2, 0.6);
  }
}

/** Entry point used by the game loop. */
export function mineVoxelBlock(game, hit, dt) {
  if (!game.mining) game.mining = new MiningSystem(game);
  return game.mining.mineVoxelBlock(hit, dt ?? 0.016);
}

/** The reach check shared by mining and building. */
export function blockInReach(game, hit) {
  if (!hit) return false;
  const p = game.player;
  const d = Math.hypot(hit.x + 0.5 - p.pos.x, hit.y + 0.5 - p.eyeY, hit.z + 0.5 - p.pos.z);
  return d <= PLAYER.reach + 0.6;
}

export { BLOCK };
