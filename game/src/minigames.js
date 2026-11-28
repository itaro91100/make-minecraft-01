// The three trials: Parkour World (a floating course against the clock), Block Battle Arena (three
// waves in a sealed pit) and Treasure Race (eight shards against two BOT rivals). Each builds its own
// small voxel world, plays by its own rules, scores the run and pays XP through the game.
import { THREE } from './three.js';
import { BLOCK, BOT_NAMES, TRIALS, WORLD_SIZE } from './config.js';
import { raycastVoxels } from './world.js';

const { x: SX, y: SY, z: SZ } = WORLD_SIZE;

/** A trial's own block volume: the same interface the player and renderer need. */
class TrialWorld {
  constructor(kind) {
    this.kind = kind;
    this.seed = 1;
    this.data = new Uint8Array(SX * SY * SZ);
    this.heights = new Uint8Array(SX * SZ);
    this.dirty = new Set();
    this.changes = new Map();
    this.lavaLevel = 0;
    this.spawn = { x: 64, y: 24, z: 64 };
    this.marks = [];
    this.build();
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

  set(x, y, z, id) {
    if (x < 0 || x >= SX || y < 0 || y >= SY || z < 0 || z >= SZ) return;
    this.data[this.index(x, y, z)] = id;
    this.dirty.add(`${Math.floor(x / 16)},${Math.floor(z / 16)}`);
  }

  block(x, y, z, id) {
    this.set(x, y, z, id);
  }

  isSolid(x, y, z) {
    const id = this.get(x, y, z);
    return id !== BLOCK.AIR && id !== BLOCK.LAVA;
  }

  isFluid() {
    return false;
  }

  columnTop(x, z) {
    for (let y = SY - 1; y >= 0; y -= 1) if (this.get(x, y, z) !== BLOCK.AIR) return y;
    return 0;
  }

  heightAt(x, z) {
    return this.columnTop(x, z);
  }

  regionAt() {
    return this.kind === 'parkour' ? 'sky' : this.kind === 'arena' ? 'hollow' : 'forest';
  }

  raycast(origin, direction, maxDist = 6) {
    return raycastVoxels(this, origin, direction, maxDist);
  }

  build() {
    if (this.kind === 'parkour') this.buildParkour();
    else if (this.kind === 'arena') this.buildArena();
    else this.buildRace();
  }

  buildParkour() {
    let last = { x: 22, y: 22, z: 64 };
    for (let i = 0; i <= 14; i += 1) {
      const x = 22 + i * 6;
      const z = 64 + Math.round(Math.sin(i * 0.8) * 10);
      const y = 22 + Math.round(i * 1.7);
      const kind = i % 3 === 2 ? BLOCK.PLANK : BLOCK.BRICK;
      for (let dx = -2; dx <= 2; dx += 1) {
        for (let dz = -2; dz <= 2; dz += 1) {
          this.block(x + dx, y, z + dz, kind);
          if (Math.abs(dx) === 2 && Math.abs(dz) === 2) this.block(x + dx, y - 1, z + dz, BLOCK.CRYSTAL);
        }
      }
      if (i % 4 === 1) this.block(x, y + 1, z, BLOCK.GLOWSTONE);
      last = { x, y, z };
    }
    const gx = 110;
    const gy = 46;
    for (let dx = -4; dx <= 4; dx += 1) {
      for (let dz = -4; dz <= 4; dz += 1) this.block(gx + dx, gy, 64 + dz, BLOCK.GOLD);
    }
    this.block(gx, gy + 1, 64, BLOCK.STARMETAL);
    this.block(gx, gy + 2, 64, BLOCK.GLOWSTONE);
    this.block(gx, gy + 3, 64, BLOCK.GLOWSTONE);
    void last;
  }

  buildArena() {
    for (let x = 44; x <= 84; x += 1) {
      for (let z = 44; z <= 84; z += 1) {
        this.block(x, 20, z, (x + z) % 7 === 0 ? BLOCK.MOSS : BLOCK.BRICK);
        this.block(x, 19, z, BLOCK.STONE);
        this.block(x, 18, z, BLOCK.STONE);
        if (x === 44 || x === 84 || z === 44 || z === 84) {
          for (let y = 21; y <= 27; y += 1) this.block(x, y, z, y === 27 ? BLOCK.GOLD : BLOCK.OBSIDIAN);
        }
      }
    }
    for (const [px, pz] of [[54, 54], [74, 54], [54, 74], [74, 74]]) {
      for (let y = 21; y <= 25; y += 1) this.block(px, y, pz, y === 25 ? BLOCK.CRYSTAL : BLOCK.OBSIDIAN);
    }
    this.block(64, 21, 44 + 4, BLOCK.GLOWSTONE);
  }

  buildRace() {
    for (let x = 42; x <= 86; x += 1) {
      for (let z = 42; z <= 86; z += 1) {
        this.block(x, 20, z, (x * 7 + z * 3) % 11 === 0 ? BLOCK.MOSS : BLOCK.GRASS);
        this.block(x, 19, z, BLOCK.DIRT);
        this.block(x, 18, z, BLOCK.STONE);
        if (x === 42 || x === 86 || z === 42 || z === 86) {
          this.block(x, 21, z, BLOCK.STONE);
          this.block(x, 22, z, BLOCK.STONE);
        }
      }
    }
  }

  serialize() {
    return { seed: this.seed, lavaLevel: 0, changes: [] };
  }

  applySave() {}
}

export class Trials {
  constructor(game) {
    this.game = game;
    this.active = null;
  }

  available() {
    return TRIALS;
  }

  start(id) {
    const def = TRIALS.find((t) => t.id === id);
    if (!def) return;
    const world = new TrialWorld(id);
    const trial = {
      id, def, world, time: 0, score: 0, lives: 3,
      state: 'run', wave: 0, waveTimer: 0,
      shards: [], bots: [], markers: [], shardScore: 0,
      checkpoint: world.spawn, info: '', done: false,
    };
    if (id === 'parkour') {
      trial.timer = 115;
      trial.spawn = { x: 20.5, y: 26, z: 64.5 };
      trial.checkpoint = trial.spawn;
      trial.info = 'Reach the gold beacon — fall and you restart at the last island.';
    } else if (id === 'arena') {
      trial.timer = 170;
      trial.spawn = { x: 64.5, y: 21, z: 52.5 };
      trial.info = 'Three waves. Banish them all.';
      trial.waves = [
        ['riftling', 'riftling', 'riftling', 'riftling', 'riftling'],
        ['riftling', 'riftling', 'sandstalker', 'sandstalker', 'riftling'],
        ['brute', 'riftling', 'riftling', 'riftling', 'riftling'],
      ];
    } else {
      trial.timer = 120;
      trial.spawn = { x: 64.5, y: 21, z: 64.5 };
      trial.info = 'Collect 8 chaos shards before the BOTs do.';
    }
    trial.world.spawn = trial.spawn;
    this.active = trial;
    // The trial world swap clears every entity, so the scene is filled only after the session begins.
    this.game.beginTrialSession(trial);
    if (id === 'parkour') trial.mark = this.markGoal(trial, 110, 46, 64);
    else if (id === 'arena') this.spawnWave(trial, 0);
    else {
      this.placeShards(trial, 10);
      this.spawnRacers(trial);
    }
  }

  markGoal(trial, x, y, z) {
    const label = this.game.view.makeLabel('FINISH', '#ffd166', 1.1);
    label.position.set(x + 0.5, y + 7, z + 0.5);
    this.game.view.scene.add(label);
    trial.markers.push(label);
    const light = new THREE.PointLight(0xffd166, 2.2, 30);
    light.position.set(x + 0.5, y + 4, z + 0.5);
    this.game.view.scene.add(light);
    trial.markers.push(light);
    return { x, y, z };
  }

  spawnWave(trial, index) {
    trial.wave = index;
    const kinds = trial.waves[index];
    kinds.forEach((kind, i) => {
      const angle = (i / kinds.length) * Math.PI * 2;
      const x = 64 + Math.cos(angle) * (8 + (i % 3));
      const z = 64 + Math.sin(angle) * (8 + (i % 3));
      const entity = this.game.entities.spawn(kind, x, 22, z);
      entity.trial = trial;
    });
    this.game.hud.toast(`WAVE ${index + 1} — ${kinds.length} hostiles`, 'chaos');
    this.game.audio.play('chaos');
  }

  placeShards(trial, count) {
    for (let i = 0; i < count; i += 1) {
      const x = 44 + ((i * 13) % 40);
      const z = 44 + ((i * 29) % 40);
      const mesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.44, 0),
        new THREE.MeshBasicMaterial({ color: 0x57e6d8, toneMapped: false }),
      );
      mesh.position.set(x + 0.5, 22.2, z + 0.5);
      this.game.view.scene.add(mesh);
      trial.shards.push({ mesh, x: x + 0.5, z: z + 0.5, takenBy: null });
    }
  }

  spawnRacers(trial) {
    const spots = [
      { x: 48.5, z: 48.5 },
      { x: 80.5, z: 80.5 },
    ];
    spots.forEach((spot, i) => {
      const bot = this.game.entities.spawn('bot', spot.x, 21, spot.z, { name: BOT_NAMES[i] });
      bot.trialBot = true;
      bot.raceScore = 0;
      bot.raceTarget = null;
      trial.bots.push(bot);
    });
  }

  update(dt) {
    const trial = this.active;
    if (!trial) return;
    trial.time += dt;
    trial.timer -= dt;
    if (trial.timer <= 0) {
      this.finish(false, 'The clock ran out.');
      return;
    }
    if (trial.id === 'parkour') this.updateParkour(trial, dt);
    else if (trial.id === 'arena') this.updateArena(trial, dt);
    else this.updateRace(trial, dt);
    this.game.hud.setTrial({
      name: trial.def.name,
      info: `${trial.info}  ·  ${trial.id === 'arena' ? `SCORE ${trial.score}` : trial.id === 'race' ? `SHARDS ${trial.score}/8` : `LIVES ${trial.lives}`}`,
      timer: trial.timer.toFixed(1),
    });
  }

  updateParkour(trial, dt) {
    const player = this.game.player;
    // Checkpoints: standing on a course island records it.
    if (player.onGround && player.pos.y > 15) {
      trial.checkpoint = { x: player.pos.x, y: player.pos.y + 1, z: player.pos.z };
    }
    if (player.pos.y < 4) {
      trial.lives -= 1;
      this.game.audio.play('hurt');
      if (trial.lives <= 0) {
        this.finish(false, 'Out of lives on the course.');
        return;
      }
      player.pos.set(trial.checkpoint.x, trial.checkpoint.y + 1, trial.checkpoint.z);
      player.vel.set(0, 0, 0);
      this.game.hud.toast(`Fell — ${trial.lives} lives left.`, 'bad');
      return;
    }
    const goal = trial.mark;
    if (Math.hypot(player.pos.x - goal.x, player.pos.z - goal.z) < 3 && Math.abs(player.pos.y - goal.y) < 4) {
      this.finish(true, `Course cleared in ${trial.time.toFixed(1)}s!`);
    }
    void dt;
  }

  updateArena(trial, dt) {
    const alive = this.game.entities.list.filter((e) => e.alive && e.hostile).length;
    const remaining = trial.waves[trial.wave].length - alive;
    trial.score = Math.max(trial.score, 0);
    if (alive === 0) {
      trial.waveTimer += dt;
      if (trial.waveTimer > 2.2) {
        trial.waveTimer = 0;
        if (trial.wave + 1 < trial.waves.length) {
          this.game.player.heal(18);
          this.game.hud.toast('Wave cleared — +18 health. Next wave incoming.', 'gold');
          this.spawnWave(trial, trial.wave + 1);
        } else {
          this.finish(true, `Arena cleared with a score of ${trial.score}!`);
        }
      }
    }
    void remaining;
    if (this.game.player.pos.y < 8) this.finish(false, 'Fell out of the arena.');
  }

  updateRace(trial, dt) {
    const player = this.game.player;
    for (const shard of trial.shards) {
      if (shard.takenBy) continue;
      shard.mesh.rotation.y += dt * 2.4;
      shard.mesh.position.y = 22.2 + Math.sin(performance.now() * 0.003 + shard.x) * 0.18;
      const pd = Math.hypot(player.pos.x - shard.x, player.pos.z - shard.z);
      if (pd < 1.3) {
        shard.takenBy = 'player';
        trial.shards = trial.shards.filter((s) => s !== shard);
        this.game.view.scene.remove(shard.mesh);
        this.game.audio.play('coin');
        trial.score += 1;
        if (trial.score >= 8) {
          this.finish(true, `Race won with ${trial.score} shards!`);
          return;
        }
        continue;
      }
    }
    // BOT rivals head for the closest shard, always labelled BOT.
    for (const bot of trial.bots) {
      if (!bot.alive) continue;
      if (!bot.raceTarget || !trial.shards.includes(bot.raceTarget)) {
        let best = null;
        let bestD = Infinity;
        for (const shard of trial.shards) {
          const d = Math.hypot(bot.pos.x - shard.x, bot.pos.z - shard.z);
          if (d < bestD) { bestD = d; best = shard; }
        }
        bot.raceTarget = best;
      }
      const target = bot.raceTarget;
      if (target) {
        const dx = target.x - bot.pos.x;
        const dz = target.z - bot.pos.z;
        const d = Math.hypot(dx, dz) || 1;
        bot.pos.x += (dx / d) * bot.def.speed * 0.62 * dt;
        bot.pos.z += (dz / d) * bot.def.speed * 0.62 * dt;
        bot.pos.y = 21;
        bot.mesh.position.set(bot.pos.x, 21, bot.pos.z);
        if (d < 1.1) {
          trial.shards = trial.shards.filter((s) => s !== target);
          this.game.view.scene.remove(target.mesh);
          bot.raceTarget = null;
          bot.raceScore += 1;
          if (bot.raceScore >= 8) {
            this.finish(false, `${bot.label} reached eight shards first.`);
            return;
          }
        }
      }
    }
  }

  finish(success, message) {
    const trial = this.active;
    if (!trial || trial.done) return;
    trial.done = true;
    for (const shard of trial.shards) this.game.view.scene.remove(shard.mesh);
    for (const marker of trial.markers) this.game.view.scene.remove(marker);
    trial.shards = [];
    trial.markers = [];
    this.active = null;
    this.game.endTrialSession(trial, success, message, trial.def.rewardXp);
  }

  stop() {
    const trial = this.active;
    if (!trial) return;
    for (const shard of trial.shards) this.game.view.scene.remove(shard.mesh);
    for (const marker of trial.markers) this.game.view.scene.remove(marker);
    this.active = null;
  }
}
