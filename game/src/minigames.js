// Five TRIALS: self-contained runs staged on a sky platform so they never disturb
// the world you were building. Each has its own win and lose condition.

import { TRIALS, BLOCK } from './config.js';

const ARENA = { x0: 92, x1: 120, z0: 14, z1: 42, y: 44 };

export class Trials {
  constructor(game) {
    this.game = game;
    this.def = null;
    this.timer = 0;
    this.progress = 0;
    this.goal = 1;
    this.done = false;
    this.state = {};
    this.returnPos = null;
  }

  get active() {
    return Boolean(this.def);
  }

  /** Build the chosen trial and teleport the player into it. */
  start(id) {
    const def = TRIALS.find((t) => t.id === id);
    if (!def) return false;
    const game = this.game;
    if (this.def) this.cleanup();
    this.def = def;
    this.timer = def.time;
    this.progress = 0;
    this.goal = 1;
    this.done = false;
    this.state = { lives: 3, bot: 0, marks: [], beacons: [], kills: 0, built: [] };
    this.returnPos = { ...game.player.pos };
    game.mode = 'trial';
    game.entities.clear();
    game.setTide(-Infinity);
    game.setDarkness(0);
    game.setGravity(1);
    const spawn = this.buildArena(def);
    game.player.spawnAt(spawn.x, spawn.y, spawn.z, Math.PI * 0.5);
    game.player.health = 100;
    game.player.gravityDir = 1;
    game.announceTrial(def);
    game.hud.toast(`${def.name} — ${def.blurb}`, 'trial');
    game.audio.sfx('portal');
    return true;
  }

  /** A clean box of sky; each trial decorates it and returns its spawn point. */
  buildArena(def) {
    const game = this.game;
    const w = game.world;
    const { x0, x1, z0, z1, y } = ARENA;
    const floor = (ax0, ax1, az0, az1, id = BLOCK.PLANK) => {
      for (let x = ax0; x <= ax1; x += 1) {
        for (let z = az0; z <= az1; z += 1) w.setRaw(x, y, z, (x + z) % 4 === 0 ? BLOCK.BRICK : id);
      }
    };
    for (let x = x0 - 2; x <= x1 + 2; x += 1) {
      for (let z = z0 - 2; z <= z1 + 2; z += 1) {
        for (let yy = y - 8; yy <= y + 18; yy += 1) w.setRaw(x, yy, z, BLOCK.AIR);
      }
    }
    let spawn = { x: x0 + 4.5, y: y + 1.2, z: z0 + 14.5 };

    if (def.id === 'parkour') {
      floor(x0 + 3, x0 + 6, z0 + 13, z0 + 16);
      const platforms = [
        [x0 + 4, y + 1, z0 + 12], [x0 + 8, y + 3, z0 + 8], [x0 + 12, y + 5, z0 + 12],
        [x0 + 16, y + 7, z0 + 6], [x0 + 20, y + 9, z0 + 10], [x0 + 23, y + 11, z0 + 16],
      ];
      for (const [px, py, pz] of platforms) {
        for (let dx = -1; dx <= 1; dx += 1) {
          for (let dz = -1; dz <= 1; dz += 1) {
            w.setRaw(px + dx, py, pz + dz, BLOCK.PLANK);
            game.state.buildStack.push([px + dx, py, pz + dz]);
          }
        }
      }
      this.state.beacons = [platforms[1], platforms[3], platforms[5]].map(([px, py, pz], i) =>
        game.spawnBeacon({ x: px + 0.5, y: py + 1.2, z: pz + 0.5 }, i === 2 ? '#ffd166' : '#8fb3ff'));
      this.goal = 3;
    } else if (def.id === 'zombie') {
      floor(x0, x1, z0, z1);
      for (let x = x0; x <= x1; x += 1) {
        w.setRaw(x, y, z0, BLOCK.BRICK);
        w.setRaw(x, y, z1, BLOCK.BRICK);
      }
      for (let z = z0; z <= z1; z += 1) {
        w.setRaw(x0, y, z, BLOCK.BRICK);
        w.setRaw(x1, y, z, BLOCK.BRICK);
      }
      for (let i = 0; i < 3; i += 1) {
        const pos = { x: x0 + 6 + i * 6, z: z0 + 4, y };
        game.entities.spawnMob('riftling', { x: pos.x, y: y + 1, z: pos.z });
      }
      this.goal = 12;
    } else if (def.id === 'treasure') {
      floor(x0, x1, z0, z1, BLOCK.MOSS);
      for (let i = 0; i < 4; i += 1) {
        const px = x0 + 4 + i * 6;
        for (let dy = 1; dy <= 3; dy += 1) {
          for (let dz = -1; dz <= 1; dz += 1) w.setRaw(px, y + dy, z0 + 8 + dz, BLOCK.BRICK);
        }
      }
      for (let i = 0; i < 5; i += 1) {
        const px = x0 + 4 + i * 5;
        const pz = z0 + 6 + (i % 3) * 8;
        w.set(px, y + 1, pz, BLOCK.CACHE);
        this.state.marks.push({ x: px, y: y + 1, z: pz });
      }
      this.goal = 5;
    } else if (def.id === 'skysurvival') {
      spawn = { x: x0 + 12.5, y: y + 1.2, z: z0 + 14.5 };
      for (let x = x0 + 8; x <= x0 + 16; x += 1) {
        for (let z = z0 + 10; z <= z0 + 18; z += 1) {
          const d = Math.hypot(x - (x0 + 12), z - (z0 + 14));
          if (d > 5) continue;
          w.setRaw(x, y, z, BLOCK.GRASS);
          game.state.buildStack.push([x, y, z]);
        }
      }
      this.state.survive = 60;
      this.goal = 60;
    } else if (def.id === 'blockbattle') {
      floor(x0, x1, z0, z1);
      for (let i = 0; i < 8; i += 1) {
        const px = x0 + 4 + (i % 4) * 5;
        const pz = z0 + 8 + Math.floor(i / 4) * 8;
        w.set(px, y + 1, pz, BLOCK.GLOWSTONE);
        this.state.marks.push({ x: px, y: y + 1, z: pz });
        this.state.built.push([px, y + 1, pz]);
      }
      game.entities.spawn('companion', { x: x0 + 6, y: y + 1, z: z0 + 20 }, {
        label: 'BOT Pebble', color: '#8fb3ff', hostile: false,
      });
      this.goal = 8;
    }
    game.rebuildArea(x0 - 2, x1 + 2, z0 - 2, z1 + 2);
    return spawn;
  }

  /** Called by game.onMine for trial objectives. */
  noteMine(id, x, y, z) {
    if (!this.def) return;
    if (this.def.id === 'treasure' && id === BLOCK.CACHE) {
      this.progress += 1;
    }
    if (this.def.id === 'blockbattle' && id === BLOCK.GLOWSTONE) {
      const i = this.state.marks.findIndex((m) => m.x === x && m.y === y && m.z === z);
      if (i >= 0) {
        this.state.marks.splice(i, 1);
        this.progress += 1;
      }
    }
  }

  /** Called by game.onKill. */
  noteKill(kind) {
    if (!this.def) return;
    if (this.def.id === 'zombie' && (kind === 'riftling' || kind === 'zombie')) {
      this.state.kills += 1;
      this.progress = this.state.kills;
    }
  }

  /** Trial clock and win/lose checks. */
  update(dt) {
    if (!this.def || this.done) return;
    const game = this.game;
    this.timer -= dt;
    const p = game.player;
    if (this.def.id === 'parkour') {
      for (const beacon of this.state.beacons) {
        if (beacon.used) continue;
        if (Math.hypot(beacon.pos.x - p.pos.x, beacon.pos.y - p.pos.y, beacon.pos.z - p.pos.z) < 2.2) {
          beacon.used = true;
          game.removeBeacon(beacon);
          this.progress += 1;
          game.audio.sfx('pickup');
          game.hud.toast(`Beacon ${this.progress}/3 — keep moving!`, 'good');
        }
      }
      if (p.pos.y < ARENA.y - 7) {
        this.state.lives -= 1;
        game.hud.toast(`You fell. ${this.state.lives} lives left.`, 'warn');
        game.audio.sfx('hurt');
        p.spawnAt(ARENA.x0 + 4.5, ARENA.y + 1.2, ARENA.z0 + 14.5, Math.PI * 0.5);
        p.health = 100;
        if (this.state.lives <= 0) return this.finish(false, 'The course ate all three lives.');
      }
    } else if (this.def.id === 'zombie') {
      if (this.progress >= this.goal) return this.finish(true);
      if (game.entities.count('riftling') < 4) {
        const angle = Math.random() * Math.PI * 2;
        game.entities.spawnMob('riftling', {
          x: p.pos.x + Math.cos(angle) * 7, y: ARENA.y + 1, z: p.pos.z + Math.sin(angle) * 7,
        });
      }
    } else if (this.def.id === 'treasure') {
      if (this.progress >= this.goal) return this.finish(true);
    } else if (this.def.id === 'skysurvival') {
      this.progress = Math.max(0, 60 - this.timer);
      if (p.pos.y < ARENA.y - 7) return this.finish(false, 'You slipped into the void.');
      this.state.spawn = (this.state.spawn ?? 0) - dt;
      if (this.state.spawn <= 0) {
        this.state.spawn = 3.5;
        const angle = Math.random() * Math.PI * 2;
        game.entities.spawnMob(Math.random() > 0.5 ? 'shade' : 'alien', {
          x: p.pos.x + Math.cos(angle) * 8, y: p.pos.y + 4, z: p.pos.z + Math.sin(angle) * 8,
        });
      }
      if (this.timer <= 0) return this.finish(true);
    } else if (this.def.id === 'blockbattle') {
      if (this.progress >= this.goal) return this.finish(true);
      this.state.botTimer = (this.state.botTimer ?? 5) - dt;
      if (this.state.botTimer <= 0) {
        this.state.botTimer = 4.5;
        this.state.bot += 1;
        game.hud.toast(`BOT Pebble broke a marked block (${this.state.bot}/8).`, 'warn');
        if (this.state.bot >= this.goal) return this.finish(false, 'BOT Pebble was faster. The bots are not people.');
      }
    }
    if (this.timer <= 0) {
      this.finish(false, 'The clock ran dry.');
    }
  }

  /** End the run, pay XP on a win, clear the arena and return to the world. */
  finish(win, line = '') {
    if (this.done) return;
    this.done = true;
    const game = this.game;
    const def = this.def;
    if (win) {
      game.progress.addXp(def.rewardXp);
      game.progress.addScore(200);
      game.progress.tick('trials', 1);
      game.audio.sfx('win');
      game.hud.toast(`${def.name} cleared! +${def.rewardXp} XP`, 'good');
    } else {
      game.hud.toast(`${def.name} failed — ${line}`, 'warn');
      game.audio.sfx('hurt');
    }
    this.cleanup();
    this.def = null;
    game.mode = 'play';
    if (this.returnPos) {
      game.player.spawnAt(this.returnPos.x, this.returnPos.y + 1.5, this.returnPos.z);
      game.player.health = Math.max(40, game.player.health);
    }
  }

  /** Abort without a reward (Esc / pause). */
  abort() {
    if (!this.def) return;
    this.done = true;
    this.cleanup();
    this.def = null;
    this.game.mode = 'play';
    if (this.returnPos) this.game.player.spawnAt(this.returnPos.x, this.returnPos.y + 1.5, this.returnPos.z);
  }

  /** Put the arena back to empty sky and drop trial creatures. */
  cleanup() {
    const game = this.game;
    const w = game.world;
    const { x0, x1, z0, z1, y } = ARENA;
    for (let x = x0 - 3; x <= x1 + 3; x += 1) {
      for (let z = z0 - 3; z <= z1 + 3; z += 1) {
        for (let yy = y - 9; yy <= y + 20; yy += 1) w.setRaw(x, yy, z, BLOCK.AIR);
      }
    }
    for (const beacon of this.state.beacons ?? []) game.removeBeacon(beacon);
    this.state.beacons = [];
    game.rebuildArea(x0 - 3, x1 + 3, z0 - 3, z1 + 3);
    game.entities.clear();
  }

  /** The HUD's trial strip. */
  info() {
    if (!this.def) return null;
    return {
      name: this.def.name,
      objective: this.def.blurb,
      timer: Math.max(0, this.timer),
      progress: Math.floor(this.progress),
      goal: this.goal,
      lives: this.state.lives,
      bot: this.state.bot,
    };
  }
}
