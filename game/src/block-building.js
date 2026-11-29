// BLOCK BUILDING — placement with real validation, support, feedback and an undo stack.
// placeVoxelBlock() checks the target cell, the player's own body, stock and reach, writes the
// block, keeps a short undo history and tells the chaos director so build objectives count.

import { BLOCK, BLOCKS, PLAYER } from './config.js';

const MAX_UNDO = 24;

export class BuildingSystem {
  constructor(game) {
    this.game = game;
    this.history = [];
    this.placed = 0;
  }

  /** May this cell receive a block right now? */
  canPlaceAt(spot, id) {
    const game = this.game;
    if (!spot) return { ok: false, reason: 'No target face.' };
    const { x, y, z } = spot;
    if (x < 1 || x >= game.world.blocks.length || y < 1 || z < 1) return { ok: false, reason: 'Outside the dimension.' };
    if (y >= 63) return { ok: false, reason: 'Too high for the verse.' };
    const existing = game.world.get(x, y, z);
    if (existing !== BLOCK.AIR && !BLOCKS[existing]?.fluid) return { ok: false, reason: 'That cell is occupied.' };
    const p = game.player;
    const w = PLAYER.width / 2 + 0.08;
    const overlapping = x + 1 > p.pos.x - w && x < p.pos.x + w
      && z + 1 > p.pos.z - w && z < p.pos.z + w
      && y + 1 > p.pos.y && y < p.pos.y + PLAYER.height;
    if (overlapping) return { ok: false, reason: 'You are standing there.' };
    const reach = Math.hypot(x + 0.5 - p.pos.x, y + 0.5 - p.eyeY, z + 0.5 - p.pos.z);
    if (reach > PLAYER.reach + 0.8) return { ok: false, reason: 'Out of reach.' };
    if (!id || id === BLOCK.AIR) return { ok: false, reason: 'No block selected.' };
    return { ok: true };
  }

  /** Place one block from the pack. Returns a result the HUD can message. */
  placeVoxelBlock(spot, id) {
    const game = this.game;
    const check = this.canPlaceAt(spot, id);
    if (!check.ok) return { ok: false, reason: check.reason };
    if (game.progress.count(id) <= 0) return { ok: false, reason: 'Out of that block. Mine more.' };

    const previous = game.world.get(spot.x, spot.y, spot.z);
    game.world.set(spot.x, spot.y, spot.z, id);
    game.renderer.rebuildAt(spot.x, spot.z);
    game.progress.takeBlock(id, 1);
    game.progress.tick('placed', 1);
    game.progress.addScore(3);
    game.placed += 1;
    this.history.push({ x: spot.x, y: spot.y, z: spot.z, id, previous, at: game.elapsed });
    if (this.history.length > MAX_UNDO) this.history.shift();

    game.audio.sfx('place');
    game.renderer.burst(spot.x + 0.5, spot.y + 0.5, spot.z + 0.5, BLOCKS[id].color, 7, 2, 0.5);
    game.chaos.notify('place', { id, x: spot.x, y: spot.y, z: spot.z });
    return { ok: true, block: BLOCKS[id].name, spot };
  }

  /** Take back the last placed block if the cell still holds it. */
  undoLast() {
    const game = this.game;
    const last = this.history.pop();
    if (!last) return { ok: false, reason: 'Nothing to undo.' };
    if (game.world.get(last.x, last.y, last.z) !== last.id) return { ok: false, reason: 'That block has already changed.' };
    game.world.set(last.x, last.y, last.z, last.previous);
    game.renderer.rebuildAt(last.x, last.z);
    game.progress.addBlock(last.id, 1);
    return { ok: true, spot: last };
  }

  /** A short support check used by the bridge/tower helpers. */
  supported(spot) {
    const { x, y, z } = spot;
    const world = this.game.world;
    return world.solid(x, y - 1, z) || world.solid(x + 1, y, z) || world.solid(x - 1, y, z)
      || world.solid(x, y, z + 1) || world.solid(x, y, z - 1);
  }
}

/** Entry point used by game.placeBlock(). */
export function placeVoxelBlock(game, spot, id) {
  if (!game.building) game.building = new BuildingSystem(game);
  return game.building.placeVoxelBlock(spot, id);
}
