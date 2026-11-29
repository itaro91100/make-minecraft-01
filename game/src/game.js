// BLOCKVERSE: Chaos Dimension — the conductor. It owns the world, the player, creatures,
// the chaos director, trials, the HUD and the save, and runs the one game loop's update.

import { THREE } from './three.js';
import { WORLD, BLOCK, BLOCKS, BOSSES, BIOMES, CLASS_DAMAGE, CLASSES, DAY_LENGTH, PLAYER } from './config.js';
import { World } from './world.js';
import { Renderer } from './render.js';
import { Player } from './player.js';
import { Progress } from './progress.js';
import { Entities } from './entities.js';
import { Chaos } from './chaos.js';
import { Trials } from './minigames.js';
import { Hud } from './hud.js';
import { Input } from './input.js';
import { Audio } from './audio.js';
import { pick, clamp } from './rng.js';

const { sx: SX, sy: SY, sz: SZ, chunk: CHUNK } = WORLD;

export class Game {
  constructor(canvas, seed, opts = {}) {
    this.seed = seed >>> 0;
    this.ignoreSave = opts.ignoreSave ?? false;
    this.canvas = canvas;
    this.mode = 'title';
    this.elapsed = 0;
    this.day = 1;
    this.timeOfDay = 0.28;
    this.player = new Player();
    this.progress = new Progress();
    this.audio = new Audio();
    this.input = new Input(canvas);
    this.hud = new Hud();
    this.world = new World(this.seed);
    this.renderer = new Renderer(canvas, this.world);
    this.renderer.buildWorld();
    this.entities = new Entities(THREE, this.world, this.renderer.scene);
    this.chaos = new Chaos(this);
    this.trials = new Trials(this);
    this.craters = new Set();
    this.pickups = [];
    this.portals = [];
    this.tide = -Infinity;
    this.darkness = 0;
    this.frozen = false;
    this.gravity = 1;
    this.boss = null;
    this.mineTarget = null;
    this.mineProgress = 0;
    this.placeCooldown = 0;
    this.attackCooldown = 0;
    this.abilityCooldown = 0;
    this.autoSave = 0;
    this.weather = 'clear';
    this.campCenter = { x: SX >> 1, y: 28, z: SZ >> 1 };
    this.state = {};
    this.ui = null;
    this.wasDead = false;

    const save = this.ignoreSave ? null : Progress.load();
    if (save && this.progress.applySave(save)) {
      if (save.edits) this.world.applyEdits(save.edits);
      this.day = save.day ?? 1;
      this.timeOfDay = save.timeOfDay ?? 0.28;
      this.renderer.buildWorld();
    }
    this.spawn = { x: this.campCenter.x + 2.5, y: 30, z: this.campCenter.z + 8.5 };
    this.player.spawnAt(this.spawn.x, this.spawn.y, this.spawn.z, Math.PI);
    this.buildCamp();
    this.spawnCompanions();
    this.renderer.cinematic = { center: { x: this.campCenter.x, y: this.campCenter.y + 2, z: this.campCenter.z }, radius: 18, height: 9 };
    this.renderer.setSky(BIOMES[0], 0.9);
  }

  setUi(ui) {
    this.ui = ui;
  }

  /** Start playing from the title screen. */
  start() {
    this.audio.init();
    this.mode = 'play';
    this.renderer.cinematic = null;
    this.player.spawnAt(this.spawn.x, this.spawn.y, this.spawn.z, Math.PI);
    this.player.health = PLAYER.maxHealth;
    this.audio.setMood('calm');
    this.hud.toast('The dimension is listening. Build, mine, survive.', 'good');
    this.hud.announce('BLOCKVERSE: CHAOS DIMENSION', 'The world mutates while you play. Press TAB for the codex.', '#57e6d8');
    this.input.requestLock();
    this.ui?.sync();
  }

  /** Fresh progress and a freshly grown world. */
  newGame() {
    Progress.clearSave();
    this.progress = new Progress();
    this.seed = Math.floor(Math.random() * 4294967296);
    this.world = new World(this.seed);
    this.renderer.world = this.world;
    this.renderer.clearObjects();
    this.renderer.buildWorld();
    this.entities.clear();
    this.entities.world = this.world;
    this.pickups = [];
    this.portals = [];
    this.chaos.reset();
    this.trials.abort();
    this.day = 1;
    this.timeOfDay = 0.28;
    this.player.spawnAt(this.spawn.x, this.spawn.y, this.spawn.z, Math.PI);
    this.buildCamp();
    this.spawnCompanions();
    this.mode = 'play';
    this.renderer.cinematic = null;
    this.hud.clear();
    this.hud.toast('A new dimension grows around you.', 'good');
    this.ui?.sync();
  }

  pause() {
    if (this.mode !== 'play' && this.mode !== 'trial') return;
    this.savedMode = this.mode;
    this.mode = 'paused';
    this.input.releaseLock();
    this.ui?.sync();
  }

  resume() {
    if (this.mode !== 'paused') return;
    this.mode = this.savedMode ?? 'play';
    this.input.requestLock();
    this.ui?.sync();
  }

  showCodex() {
    if (this.mode !== 'play') return;
    this.savedMode = this.mode;
    this.mode = 'codex';
    this.input.releaseLock();
    this.ui?.sync();
  }

  hideCodex() {
    if (this.mode !== 'codex') return;
    this.mode = this.savedMode ?? 'play';
    this.input.requestLock();
    this.ui?.sync();
  }

  showTrials() {
    if (this.mode === 'trial') return;
    this.savedMode = this.mode === 'title' ? 'play' : this.mode;
    if (this.mode === 'title') this.start();
    this.mode = 'trials';
    this.input.releaseLock();
    this.ui?.sync();
  }

  hideTrials() {
    if (this.mode !== 'trials') return;
    this.mode = this.savedMode ?? 'play';
    this.input.requestLock();
    this.ui?.sync();
  }

  closePanels() {
    if (this.mode === 'codex') this.hideCodex();
    else if (this.mode === 'trials') this.hideTrials();
    else if (this.mode === 'paused') this.resume();
  }

  goTitle() {
    this.save();
    this.mode = 'title';
    this.input.releaseLock();
    this.renderer.cinematic = { center: { x: this.campCenter.x, y: this.campCenter.y + 2, z: this.campCenter.z }, radius: 18, height: 9 };
    this.ui?.sync();
  }

  /** Save now, reporting success through a toast when asked. */
  save(announce = false) {
    const ok = this.progress.save(this.world.serializeEdits());
    if (announce) this.hud.toast(ok ? 'World saved.' : 'Could not save (storage is off).', ok ? 'good' : 'warn');
    return ok;
  }

  saveSummary() {
    const data = Progress.load();
    if (!data) return null;
    return { level: data.level ?? 1, score: data.score ?? 0, bosses: (data.bosses ?? []).length };
  }

  activeMission() {
    return this.progress.missions.find((m) => !m.done) ?? this.progress.missions[0];
  }

  activeMissionText() {
    const mission = this.activeMission();
    const def = this.progress.missions.length ? mission : null;
    return def ? `${def.progress}/${def.goal}` : 'explore';
  }

  clockText() {
    const hour = (6 + this.timeOfDay * 24) % 24;
    const h = Math.floor(hour);
    const m = Math.floor((hour - h) * 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  daylight() {
    const hour = (6 + this.timeOfDay * 24) % 24;
    return clamp(Math.sin(((hour - 5) / 24) * Math.PI * 2) * 0.6 + 0.45, 0.05, 1);
  }

  weatherLine() {
    const biome = this.world.biome(this.player.pos.x, this.player.pos.z);
    return `${biome.weather} · ${this.weather === 'clear' ? 'clear' : this.weather}`;
  }

  bossEntity() {
    return this.entities.list.find((e) => e.boss && !e.dead) ?? null;
  }

  /** One frame of the game. */
  frame(dt) {
    this.elapsed += dt;
    if (this.mode === 'play') {
      this.updateWorld(dt);
      this.updatePlay(dt);
    } else if (this.mode === 'trial') {
      this.player.update(dt, this.input, this.world, { gravityDir: 1, tide: -Infinity });
      this.entities.update(dt, this.player, this);
      this.trials.update(dt);
      this.updatePickups(dt);
    }
    const light = this.daylight();
    const biome = this.world.biome(this.player.pos.x, this.player.pos.z);
    this.renderer.setSky(biome, light, this.darkness);
    this.renderer.setWeather(this.weather);
    this.hud.update(this);
    this.renderer.update(dt, this.player, {
      tide: this.tide,
      darkness: this.darkness,
    });
    if (this.mode === 'title' && this.renderer.cinematic) this.renderer.cinematic.center = { x: this.campCenter.x, y: this.campCenter.y + 2, z: this.campCenter.z };
  }

  updateWorld(dt) {
    this.timeOfDay += dt / DAY_LENGTH;
    if (this.timeOfDay >= 1) {
      this.timeOfDay -= 1;
      this.day += 1;
    }
    const biome = this.world.biome(this.player.pos.x, this.player.pos.z);
    this.weather = biome.weather;
    this.progress.visitBiome(this.world.biomeIndex(this.player.pos.x, this.player.pos.z));
  }

  updatePlay(dt) {
    this.updateWorld(dt);
    this.progress.playSeconds += dt;
    this.player.update(dt, this.input, this.world, {
      gravityDir: this.gravity,
      frozen: false,
      tide: this.tide,
    });
    if (!this.frozen) this.entities.update(dt, this.player, this);
    this.handleInput(dt);
    this.updatePickups(dt);
    this.updateBoss();
    this.chaos.update(dt);
    this.abilityCooldown = Math.max(0, this.abilityCooldown - dt);
    this.placeCooldown = Math.max(0, this.placeCooldown - dt);
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.autoSave += dt;
    if (this.autoSave > 25) {
      this.autoSave = 0;
      this.save();
    }
    if (this.player.health <= 0 && this.mode === 'play') this.die();
  }

  /** Mining, placing, attacking and the ability key. */
  handleInput(dt) {
    const input = this.input;
    const wheel = input.consumeWheel();
    if (wheel) {
      const count = this.progress.hotbar.length;
      if (count) this.progress.selectSlot(Math.min(count - 1, this.progress.selected + wheel));
      this.hud.lastHotbar = '';
    }
    for (let i = 1; i <= 9; i += 1) {
      if (input.wasPressed(`Digit${i}`)) {
        this.progress.selectSlot(i - 1);
        this.hud.lastHotbar = '';
      }
    }

    if (input.mouseDown(0)) {
      const hit = this.player.raycast(this.world);
      if (hit && !this.player.collidesAtBlock?.(hit)) {
        if (!this.mineTarget || hit.x !== this.mineTarget.x || hit.y !== this.mineTarget.y || hit.z !== this.mineTarget.z) {
          this.mineTarget = hit;
          this.mineProgress = 0;
        }
        const def = BLOCKS[hit.id];
        this.mineProgress += dt / Math.max(0.15, def.hard);
        if (Math.random() < dt * 8) this.renderer.burst(hit.x + 0.5, hit.y + 0.6, hit.z + 0.5, def.color, 1, 1.2, 0.4);
        if (this.mineProgress >= 1) {
          this.breakBlock(hit);
          this.mineTarget = null;
          this.mineProgress = 0;
        }
      } else {
        this.mineTarget = null;
        this.mineProgress = 0;
      }
    } else {
      this.mineTarget = null;
      this.mineProgress = 0;
    }

    if (input.mousePressed(2) && this.placeCooldown <= 0) {
      this.placeBlock();
      this.placeCooldown = 0.18;
    }

    if (input.mousePressed(0)) this.melee();
    if (input.wasPressed('KeyE') && this.abilityCooldown <= 0) this.useAbility();
    if (input.wasPressed('KeyB')) this.trySummonBoss();
    if (input.wasPressed('KeyM')) {
      const muted = this.audio.toggleMute();
      this.hud.toast(muted ? 'Sound muted.' : 'Sound on.');
    }
    if (input.wasPressed('KeyR') && this.mode === 'play') this.save(true);
  }

  /** Break a block, grant it and tell the chaos director. */
  breakBlock(hit) {
    const def = BLOCKS[hit.id];
    if (def.unbreakable) {
      this.hud.toast('Bedrock laughs at your pickaxe.', 'warn');
      return;
    }
    this.world.set(hit.x, hit.y, hit.z, BLOCK.AIR);
    this.renderer.rebuildAt(hit.x, hit.z);
    const fromCrater = this.craters.has(`${hit.x},${hit.y},${hit.z}`);
    this.craters.delete(`${hit.x},${hit.y},${hit.z}`);
    this.progress.addBlock(hit.id, 1);
    this.progress.tick('mined', 1);
    this.progress.addScore(2 + Math.floor(def.hard));
    if (hit.id === BLOCK.CRYSTAL) this.progress.tick('crystals', 1);
    if (hit.id === BLOCK.GOLD) this.progress.tick('gold', 1);
    if (hit.id === BLOCK.CACHE) this.openCache(hit);
    this.audio.sfx('break');
    this.renderer.burst(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, def.color, 6, 2.2, 0.6);
    this.chaos.notify('mine', { id: hit.id, x: hit.x, y: hit.y, z: hit.z, fromCrater });
    this.trials.noteMine(hit.id, hit.x, hit.y, hit.z);
    this.checkAchievements();
  }

  /** Open a treasure cache: gold, score and a little XP. */
  openCache(hit) {
    const blocks = [BLOCK.GOLD, BLOCK.CRYSTAL, BLOCK.STARMETAL, BLOCK.PLANK];
    for (let i = 0; i < 3; i += 1) this.progress.addBlock(blocks[Math.floor(Math.random() * blocks.length)], 1 + Math.floor(Math.random() * 2));
    this.progress.addScore(40);
    this.progress.addXp(20);
    this.audio.sfx('reward');
    this.hud.toast('Chaos cache opened: gold, crystal and star-metal.', 'good');
    this.renderer.burst(hit.x + 0.5, hit.y + 0.7, hit.z + 0.5, '#ffd166', 18, 3.2, 1);
  }

  placeBlock() {
    const id = this.progress.selectedBlock();
    if (!id) return;
    if (this.progress.count(id) <= 0) {
      this.hud.toast('Out of that block. Mine more.', 'warn');
      return;
    }
    const hit = this.player.raycast(this.world);
    const spot = this.player.placeSpot(this.world, hit);
    if (!spot) return;
    const near = Math.hypot(spot.x + 0.5 - this.player.pos.x, spot.z + 0.5 - this.player.pos.z);
    if (near < 0.55 && spot.y < this.player.pos.y + PLAYER.height + 0.2) return;
    this.world.set(spot.x, spot.y, spot.z, id);
    this.renderer.rebuildAt(spot.x, spot.z);
    this.progress.takeBlock(id, 1);
    this.progress.tick('placed', 1);
    this.progress.addScore(3);
    this.audio.sfx('place');
    this.chaos.notify('place', { id });
  }

  /** Swing at a nearby hostile. */
  melee() {
    if (this.attackCooldown > 0) return;
    this.attackCooldown = 0.3;
    const target = this.entities.nearestHostile(this.player.pos, PLAYER.reach);
    if (!target) return;
    const dir = this.player.forward();
    const to = { x: target.pos.x - this.player.pos.x, y: target.pos.y + 0.8 - this.player.eyeY, z: target.pos.z - this.player.pos.z };
    const len = Math.hypot(to.x, to.y, to.z) || 1;
    const dot = (to.x / len) * dir.x + (to.y / len) * dir.y + (to.z / len) * dir.z;
    if (dot < 0.55) return;
    const dmg = CLASS_DAMAGE[this.progress.classId] ?? 20;
    this.audio.sfx('mine');
    this.renderer.burst(target.pos.x, target.pos.y + 0.9, target.pos.z, '#ffd166', 7, 2.4, 0.5);
    if (this.entities.hurt(target, dmg)) this.onKill(target);
  }

  /** Class ability, paid for with stamina. */
  useAbility() {
    const klass = CLASSES.find((c) => c.id === this.progress.classId) ?? CLASSES[0];
    if (this.player.stamina < klass.cost) {
      this.hud.toast('Not enough stamina for that ability.', 'warn');
      return;
    }
    this.player.stamina -= klass.cost;
    this.abilityCooldown = klass.cooldown;
    const dir = this.player.forward();
    this.audio.sfx('kill');
    if (klass.id === 'warrior') {
      this.renderer.burst(this.player.pos.x, this.player.pos.y + 0.3, this.player.pos.z, '#ff8a6a', 26, 6, 0.9);
      for (const e of this.entities.hostiles()) {
        if (Math.hypot(e.pos.x - this.player.pos.x, e.pos.z - this.player.pos.z) < 5.5) {
          if (this.entities.hurt(e, 45)) this.onKill(e);
        }
      }
      this.shake(0.5);
    } else if (klass.id === 'mage') {
      const target = this.entities.nearestHostile(this.player.pos, 20);
      if (target) {
        this.renderer.burst(target.pos.x, target.pos.y + 1, target.pos.z, '#8fb3ff', 20, 5, 1);
        if (this.entities.hurt(target, 60)) this.onKill(target);
      }
    } else if (klass.id === 'archer') {
      const target = this.entities.nearestHostile(this.player.pos, 24);
      if (target) {
        for (let i = 0; i < 5; i += 1) this.entities.shoot(
          { x: this.player.pos.x, y: this.player.eyeY, z: this.player.pos.z },
          { x: target.pos.x + (Math.random() - 0.5) * 2, y: target.pos.y + 1, z: target.pos.z + (Math.random() - 0.5) * 2 },
          '#c9f36b', 10, 26,
        );
      }
    } else if (klass.id === 'engineer') {
      for (let i = 0; i < 4; i += 1) {
        const x = Math.round(this.player.pos.x + dir.x * 3);
        const y = Math.round(this.player.pos.y + i);
        const z = Math.round(this.player.pos.z + dir.z * 3);
        this.world.set(x, y, z, BLOCK.BRICK);
        this.renderer.rebuildAt(x, z);
      }
      this.renderer.burst(this.player.pos.x + dir.x * 2, this.player.pos.y + 1, this.player.pos.z + dir.z * 2, '#ffd166', 16, 4, 0.8);
    } else if (klass.id === 'explorer') {
      this.player.pos.x += dir.x * 3.5;
      this.player.pos.z += dir.z * 3.5;
      this.player.pos.y += 1.2;
      this.player.gliding = 3;
      this.renderer.burst(this.player.pos.x, this.player.pos.y + 1, this.player.pos.z, '#57e6d8', 18, 3, 0.7);
    }
    this.hud.toast(`${klass.ability}!`, 'good');
  }

  /** A creature died: drops, score, XP, director and trials all hear about it. */
  onKill(entity) {
    this.progress.stats.kills += 1;
    this.progress.tick('kills', 1);
    this.progress.addScore(entity.boss ? entity.boss.bounty ?? 400 : 25);
    this.audio.sfx('kill');
    this.renderer.burst(entity.pos.x, entity.pos.y + 0.8, entity.pos.z, entity.color, 16, 4, 0.9);
    if (entity.boss) {
      this.progress.addXp(260);
      this.chaos.notify('kill', { kind: entity.kind, boss: entity.boss.id });
      this.hud.toast(`${entity.boss.name} falls! +260 XP`, 'good');
      if (entity.boss.id === 'king') {
        this.progress.bossesBeaten.push('king');
        this.winGame();
      } else if (entity.boss.id !== 'giant') {
        this.progress.bossesBeaten.push(entity.boss.id);
        this.hud.announce(`${entity.boss.name} DEFEATED`, 'The dimension remembers. The next throne is empty.', entity.boss.color);
      }
    } else {
      this.progress.addXp(12);
      this.progress.addScore(10);
      if (Math.random() < 0.6) this.progress.addBlock(BLOCK.CRYSTAL, 1);
      this.chaos.notify('kill', { kind: entity.kind });
    }
    this.trials.noteKill(entity.kind);
    this.checkAchievements();
  }

  /** Spawn a boss from the entity table (used by the boss-raid event too). */
  spawnBoss(id, pos) {
    return this.entities.spawnBoss(id, pos);
  }

  /** Watch for a new boss and swap the music and the bar. */
  updateBoss() {
    const boss = this.bossEntity();
    if (boss && this.boss !== boss) {
      this.boss = boss;
      this.audio.setMood('boss');
      this.audio.sfx('boss');
      this.hud.announce(boss.boss?.name ?? boss.name.toUpperCase(), boss.boss?.title ?? 'A giant of the rift', boss.boss?.color ?? '#ff4d6d');
    }
    if (!boss && this.boss) {
      this.boss = null;
      this.audio.setMood('calm');
    }
  }

  /** The boss's special, dispatched by the entity update. */
  bossSpecial(boss) {
    const attack = boss.boss?.attack;
    const p = this.player;
    const level = boss.phase;
    if (attack === 'fire') {
      this.entities.shoot({ x: boss.pos.x, y: boss.pos.y + 1.2, z: boss.pos.z }, { x: p.pos.x, y: p.pos.y + 1, z: p.pos.z }, '#ff6a2a', 12, 12);
      this.renderer.burst(boss.pos.x, boss.pos.y + 1, boss.pos.z, '#ff8a3d', 18, 3, 1);
      for (let i = 0; i < 3; i += 1) {
        const x = Math.round(p.pos.x + (Math.random() - 0.5) * 6);
        const z = Math.round(p.pos.z + (Math.random() - 0.5) * 6);
        this.world.set(x, this.world.surfaceY(x, z) + 1, z, BLOCK.EMBER);
        this.renderer.rebuildAt(x, z);
      }
    } else if (attack === 'void') {
      const dx = boss.pos.x - p.pos.x;
      const dz = boss.pos.z - p.pos.z;
      const len = Math.hypot(dx, dz) || 1;
      p.pos.x += (dx / len) * 2.2;
      p.pos.z += (dz / len) * 2.2;
      this.entities.shoot({ x: boss.pos.x, y: boss.pos.y + 2, z: boss.pos.z }, { x: p.pos.x, y: p.pos.y + 1, z: p.pos.z }, '#a06bff', 14, 14);
      this.renderer.burst(p.pos.x, p.pos.y + 1, p.pos.z, '#a06bff', 14, 3, 0.8);
    } else if (attack === 'quake') {
      this.shake(1);
      this.renderer.burst(boss.pos.x, boss.pos.y, boss.pos.z, '#c9b28a', 30, 7, 1.1);
      if (Math.hypot(boss.pos.x - p.pos.x, boss.pos.z - p.pos.z) < 7) this.hurtPlayer(16, boss.boss.name);
      for (let i = 0; i < 5; i += 1) {
        const angle = Math.random() * Math.PI * 2;
        this.entities.shoot({ x: boss.pos.x, y: boss.pos.y + 1, z: boss.pos.z }, {
          x: p.pos.x + Math.cos(angle) * 4, y: p.pos.y + 1, z: p.pos.z + Math.sin(angle) * 4,
        }, '#c9b28a', 10, 9);
      }
    } else if (attack === 'lightning') {
      const x = p.pos.x + (Math.random() - 0.5) * 4;
      const z = p.pos.z + (Math.random() - 0.5) * 4;
      this.renderer.burst(x, p.pos.y + 3, z, '#7fd6ff', 24, 5, 1);
      this.shake(0.7);
      if (Math.hypot(x - p.pos.x, z - p.pos.z) < 3) this.hurtPlayer(18, 'storm lightning');
    } else if (attack === 'shadow') {
      for (let i = 0; i < 2; i += 1) {
        const angle = Math.random() * Math.PI * 2;
        this.entities.spawnMob('shade', { x: p.pos.x + Math.cos(angle) * 5, y: p.pos.y + 2, z: p.pos.z + Math.sin(angle) * 5 });
      }
      this.entities.shoot({ x: boss.pos.x, y: boss.pos.y + 1.5, z: boss.pos.z }, { x: p.pos.x, y: p.pos.y + 1, z: p.pos.z }, '#7b5cff', 12, 12);
    } else {
      // THE CHAOS KING improvises: meteors, adds, beams and a gravity jolt.
      const roll = Math.floor(Math.random() * 4);
      if (roll === 0) this.spawnMeteor();
      else if (roll === 1) {
        for (let i = 0; i < 2; i += 1) this.entities.spawnMob(pick(['riftling', 'alien', 'shade']), {
          x: p.pos.x + (Math.random() - 0.5) * 8, y: p.pos.y + 2, z: p.pos.z + (Math.random() - 0.5) * 8,
        });
      } else if (roll === 2) {
        for (let i = 0; i < 6; i += 1) this.entities.shoot({ x: boss.pos.x, y: boss.pos.y + 2, z: boss.pos.z }, {
          x: p.pos.x + (Math.random() - 0.5) * 8, y: p.pos.y + 1, z: p.pos.z + (Math.random() - 0.5) * 8,
        }, '#ff4dd2', 10, 11);
      } else {
        this.setGravity(this.gravity === 1 ? -1 : 1);
        setTimeout(() => this.setGravity(1), 4000);
      }
      if (level > 1) this.entities.shoot({ x: boss.pos.x, y: boss.pos.y + 3, z: boss.pos.z }, { x: p.pos.x, y: p.pos.y + 1, z: p.pos.z }, '#ff4dd2', 16, 16);
    }
  }

  /** Summon the next boss at the camp altar (B), or the King once five fall. */
  trySummonBoss() {
    const dist = Math.hypot(this.player.pos.x - this.campCenter.x, this.player.pos.z - this.campCenter.z);
    if (dist > 14) {
      this.hud.toast('Bosses answer only at the Chaos Altar (the camp centre).', 'warn');
      return;
    }
    if (this.bossEntity()) {
      this.hud.toast('One boss at a time. Finish this one.', 'warn');
      return;
    }
    const beaten = this.progress.bossesBeaten;
    const next = BOSSES.find((b) => b.id !== 'king' && !beaten.includes(b.id));
    const bossDef = beaten.filter((id) => id !== 'king').length >= 5 || beaten.includes('king') ? BOSSES[5] : next ?? BOSSES[5];
    const pos = {
      x: this.campCenter.x + 6,
      y: this.world.surfaceY(this.campCenter.x + 6, this.campCenter.z - 4) + 2,
      z: this.campCenter.z - 4,
    };
    const boss = this.entities.spawnBoss(bossDef.id, pos);
    this.boss = boss;
    this.audio.sfx('boss');
    this.audio.setMood('boss');
    this.hud.announce(bossDef.name, `${bossDef.title} — ${bossDef.note}`, bossDef.color);
    this.hud.toast('The altar cracks. A boss answers.', 'chaos');
    this.shake(0.8);
    this.renderer.burst(pos.x, pos.y + 1, pos.z, bossDef.color, 40, 8, 1.4);
  }

  hurtPlayer(amount, source) {
    if (this.mode !== 'play' && this.mode !== 'trial') return;
    const hurt = this.player.damage(amount, source);
    if (!hurt) return;
    this.audio.sfx('hurt');
    this.shake(0.35);
    this.renderer.burst(this.player.pos.x, this.player.pos.y + 1, this.player.pos.z, '#ff4d6d', 8, 2.4, 0.5);
    if (this.player.health <= 0 && this.mode === 'play') this.die(source);
  }

  die(source = 'chaos') {
    if (this.mode === 'dead') return;
    this.mode = 'dead';
    this.progress.stats.deaths += 1;
    this.input.releaseLock();
    this.audio.sfx('hurt');
    this.save();
    this.ui?.deathSummary({
      line: `Killed by ${source}. The dimension rebuilds its scoreboard.`,
      events: this.chaos.finished,
      mined: this.progress.stats.mined,
      bosses: this.progress.stats.bosses,
      score: this.progress.score,
    });
    this.ui?.sync();
  }

  respawn() {
    this.player.spawnAt(this.spawn.x, this.spawn.y, this.spawn.z, Math.PI);
    this.player.health = PLAYER.maxHealth;
    this.mode = 'play';
    this.input.requestLock();
    this.hud.toast('You rise again at the Chaos Altar.', 'good');
    this.save();
    this.ui?.sync();
  }

  winGame() {
    this.mode = 'victory';
    this.input.releaseLock();
    this.audio.sfx('win');
    this.save();
    this.ui?.victorySummary({
      score: this.progress.score,
      line: 'THE CHAOS KING falls. The dimension settles — until the next storm.',
    });
    this.ui?.sync();
  }

  /** Reward an event objective. */
  rewardChaos(def, reward) {
    this.progress.addXp(reward.xp ?? 0);
    this.progress.addScore(reward.score ?? 0);
    this.progress.tick('events', 1);
    if (reward.item) this.progress.addBlock(reward.item[0], reward.item[1]);
    this.audio.sfx('reward');
    this.checkAchievements();
  }

  announceEvent(def, combo) {
    if (combo) {
      this.hud.announce(combo.name, `${def.name} fused with the storm — a CHAOS COMBO is live.`, combo.color);
    } else {
      this.hud.announce(def.name, def.blurb, def.color);
    }
    this.audio.setMood('chaos');
  }

  checkAchievements() {
    const unlocked = this.progress.checkAchievements();
    for (const ach of unlocked) {
      this.hud.toast(`ACHIEVEMENT — ${ach.name}: ${ach.desc}`, 'good');
      this.progress.addXp(50);
    }
  }

  craft(id) {
    const recipe = this.progress.recipes().find((r) => r.id === id);
    if (!recipe) return;
    if (this.progress.craft(recipe)) {
      this.audio.sfx('pickup');
      this.hud.toast(`Crafted ${recipe.name}.`, 'good');
    } else {
      this.hud.toast('Missing ingredients.', 'warn');
    }
  }

  setClass(id) {
    if (!CLASSES.some((c) => c.id === id)) return;
    this.progress.classId = id;
    this.hud.toast(`Class changed to ${CLASSES.find((c) => c.id === id).name}.`, 'good');
  }

  /** --- helpers the chaos director and trials call --- */

  rebuildAround(x, z) {
    this.renderer.rebuildAt(Math.floor(x), Math.floor(z));
    this.renderer.flushDirty();
  }

  rebuildArea(x0, x1, z0, z1) {
    this.renderer.rebuildArea(x0, x1, z0, z1);
  }

  shake(amount) {
    this.renderer.shakeAmount = Math.max(this.renderer.shakeAmount, amount);
  }

  flash(text, kind = '') {
    this.hud.toast(text, kind);
  }

  setTide(y) {
    this.tide = y;
  }

  setDarkness(v) {
    this.darkness = v;
  }

  setGravity(dir) {
    this.gravity = dir;
    this.player.gravityDir = dir;
  }

  setFrozen(value) {
    this.frozen = value;
    this.hud.toast(value ? 'Time freezes around you.' : 'Time resumes.', value ? 'warn' : 'good');
  }

  /** A meteor falls near the player, leaves a crater and star-metal. */
  spawnMeteor() {
    const p = this.player.pos;
    const target = {
      x: Math.round(clamp(p.x + (Math.random() - 0.5) * 22, 4, SX - 4)),
      z: Math.round(clamp(p.z + (Math.random() - 0.5) * 22, 4, SZ - 4)),
    };
    target.y = this.world.surfaceY(target.x, target.z);
    const from = { x: target.x + 6, y: target.y + 38, z: target.z + 5 };
    this.renderer.meteor(from, { x: target.x + 0.5, y: target.y + 0.5, z: target.z + 0.5 }, '#ff7a3d', 0.7);
    this.audio.sfx('meteor');
    for (let dx = -2; dx <= 2; dx += 1) {
      for (let dz = -2; dz <= 2; dz += 1) {
        for (let dy = -1; dy <= 1; dy += 1) {
          if (dx * dx + dz * dz + dy * dy > 6) continue;
          const x = target.x + dx;
          const y = target.y + dy;
          const z = target.z + dz;
          this.world.setRaw(x, y, z, BLOCK.AIR);
        }
      }
    }
    for (let i = 0; i < 3; i += 1) {
      const x = target.x + Math.round((Math.random() - 0.5) * 4);
      const z = target.z + Math.round((Math.random() - 0.5) * 4);
      const y = this.world.surfaceY(x, z);
      this.world.setRaw(x, y + 1, z, BLOCK.STARMETAL);
      this.craters.add(`${x},${y + 1},${z}`);
    }
    this.world.setRaw(target.x, target.y, target.z, BLOCK.OBSIDIAN);
    this.rebuildAround(target.x, target.z);
    this.renderer.burst(target.x, target.y + 1, target.z, '#ff7a3d', 26, 6, 1.1);
    this.shake(0.5);
    if (Math.hypot(target.x - p.x, target.z - p.z) < 4) this.hurtPlayer(18, 'a meteor');
  }

  spawnLavaDrop() {
    const p = this.player.pos;
    const x = Math.round(clamp(p.x + (Math.random() - 0.5) * 16, 4, SX - 4));
    const z = Math.round(clamp(p.z + (Math.random() - 0.5) * 16, 4, SZ - 4));
    const y = this.world.surfaceY(x, z);
    this.renderer.meteor({ x: x + 3, y: y + 30, z: z + 2 }, { x: x + 0.5, y: y + 0.5, z: z + 0.5 }, '#ff5a1f', 0.55);
    this.world.setRaw(x, y + 1, z, BLOCK.OBSIDIAN);
    this.rebuildAround(x, z);
    this.renderer.burst(x, y + 1, z, '#ff5a1f', 14, 4, 0.8);
    if (Math.hypot(x - p.x, z - p.z) < 3) this.hurtPlayer(12, 'lava rain');
  }

  spawnPickup(kind, pos) {
    const colors = { crystal: '#57e6d8', scale: '#ff5a6a', light: '#ffe066', skycrystal: '#8fb3ff', gold: '#ffd166' };
    const entry = this.renderer.pickup(pos, colors[kind] ?? '#57e6d8');
    entry.kind = kind;
    entry.amount = 1;
    this.pickups.push(entry);
    return entry;
  }

  updatePickups(dt) {
    for (const pickup of [...this.pickups]) {
      const d = Math.hypot(pickup.pos.x - this.player.pos.x, pickup.pos.y - (this.player.pos.y + 0.9), pickup.pos.z - this.player.pos.z);
      if (d < 1.8) {
        this.collectPickup(pickup);
        this.pickups.splice(this.pickups.indexOf(pickup), 1);
      }
    }
  }

  collectPickup(pickup) {
    const kind = pickup.kind;
    this.audio.sfx('pickup');
    this.renderer.burst(pickup.pos.x, pickup.pos.y, pickup.pos.z, '#ffe066', 12, 2.5, 0.6);
    this.renderer.removeObject(pickup.group);
    if (kind === 'crystal' || kind === 'skycrystal') {
      this.progress.addBlock(BLOCK.CRYSTAL, 1);
      this.progress.tick('crystals', 1);
      this.progress.addScore(15);
    } else if (kind === 'scale') {
      this.progress.addBlock(BLOCK.STARMETAL, 1);
      this.progress.addScore(30);
      this.hud.toast('Dragon scale collected.', 'good');
    } else if (kind === 'light') {
      this.progress.addBlock(BLOCK.GLOWSTONE, 1);
      this.progress.addScore(20);
      this.hud.toast('A light orb steadies the dark.', 'good');
    } else if (kind === 'gold') {
      this.progress.addBlock(BLOCK.GOLD, 2);
      this.progress.tick('gold', 2);
      this.progress.addScore(25);
    }
    this.chaos.notify('collect', { kind });
  }

  spawnPortal(pos) {
    const portal = this.renderer.portal(pos, '#b46bff');
    this.portals.push(portal);
    return portal;
  }

  removePortal(portal) {
    this.renderer.removeObject(portal.group ?? portal);
    this.portals = this.portals.filter((p) => p !== portal);
  }

  spawnBeacon(pos, color) {
    return this.renderer.beacon(pos, color);
  }

  removeBeacon(beacon) {
    this.renderer.removeObject(beacon.group ?? beacon);
  }

  /** A wave of falling star-metal from a dragon's death. */
  dropScales(count) {
    for (let i = 0; i < count; i += 1) {
      this.spawnPickup('scale', {
        x: this.player.pos.x + (Math.random() - 0.5) * 8,
        y: this.player.pos.y + 1.5 + Math.random() * 2,
        z: this.player.pos.z + (Math.random() - 0.5) * 8,
      });
    }
    this.hud.toast('The dragon sheds three scales. Collect them.', 'good');
  }

  spawnDragon() {
    const p = this.player.pos;
    const dragon = this.entities.spawn('dragon', { x: p.x + 8, y: p.y + 12, z: p.z + 8 }, {
      hp: 320, color: '#ff5a6a', scale: 1.5, speed: 4, damage: 14, flying: true, label: 'CHAOS DRAGON',
    });
    return dragon;
  }

  dragonBreath(dragon) {
    const p = this.player;
    const dir = { x: p.pos.x - dragon.pos.x, y: p.pos.y + 0.8 - dragon.pos.y, z: p.pos.z - dragon.pos.z };
    const len = Math.hypot(dir.x, dir.y, dir.z) || 1;
    const from = { x: dragon.pos.x, y: dragon.pos.y + 0.6, z: dragon.pos.z };
    for (let i = 0; i < 5; i += 1) {
      const spread = 0.6 + i * 0.12;
      this.renderer.burst(
        from.x + (dir.x / len) * i * 2.4 + (Math.random() - 0.5) * spread,
        from.y + (dir.y / len) * i * 2.4,
        from.z + (dir.z / len) * i * 2.4 + (Math.random() - 0.5) * spread,
        '#ff7a3d', 4, 2, 0.7,
      );
    }
    if (len < 13) this.hurtPlayer(10, 'dragon fire');
  }

  /** Remove the top of a small area: the world is collapsing. */
  collapseArea() {
    const p = this.player.pos;
    for (let i = 0; i < 3; i += 1) {
      const x = Math.round(clamp(p.x + (Math.random() - 0.5) * 26, 3, SX - 3));
      const z = Math.round(clamp(p.z + (Math.random() - 0.5) * 26, 3, SZ - 3));
      const y = this.world.surfaceY(x, z);
      for (let dy = 0; dy < 3; dy += 1) this.world.setRaw(x, y - dy, z, BLOCK.AIR);
      this.world.setRaw(x, Math.max(1, y - 4), z, BLOCK.LAVA);
      this.rebuildAround(x, z);
    }
    this.renderer.burst(p.x, p.y + 1, p.z, '#c9a36b', 12, 3, 0.8);
    this.shake(0.4);
  }

  crackGround() {
    const p = this.player.pos;
    for (let i = 0; i < 2; i += 1) {
      const x = Math.round(p.x + (Math.random() - 0.5) * 8);
      const z = Math.round(p.z + (Math.random() - 0.5) * 8);
      const y = this.world.surfaceY(x, z);
      this.world.setRaw(x, y, z, BLOCK.AIR);
      this.rebuildAround(x, z);
      this.renderer.burst(x, y, z, '#c9a36b', 6, 2, 0.6);
    }
    this.shake(0.3);
  }

  /** Mutate glowing blocks near the player; positions are remembered for the objective. */
  mutateArea(count, positions) {
    const p = this.player.pos;
    const options = [BLOCK.CRYSTAL, BLOCK.GLOWSTONE, BLOCK.STARMETAL, BLOCK.PORTAL, BLOCK.EMBER, BLOCK.FROST];
    for (let i = 0; i < count; i += 1) {
      const x = Math.round(clamp(p.x + (Math.random() - 0.5) * 22, 2, SX - 2));
      const z = Math.round(clamp(p.z + (Math.random() - 0.5) * 22, 2, SZ - 2));
      const y = this.world.surfaceY(x, z) + 1;
      this.world.set(x, y, z, options[Math.floor(Math.random() * options.length)]);
      const key = `${x},${y},${z}`;
      if (positions) positions.add(key);
      this.renderer.rebuildAt(x, z);
    }
    this.renderer.flushDirty();
  }

  rainCache() {
    const p = this.player.pos;
    const x = Math.round(clamp(p.x + (Math.random() - 0.5) * 18, 3, SX - 3));
    const z = Math.round(clamp(p.z + (Math.random() - 0.5) * 18, 3, SZ - 3));
    const y = this.world.surfaceY(x, z) + 1;
    this.world.setRaw(x, y, z, BLOCK.CACHE);
    this.rebuildAround(x, z);
    this.renderer.burst(x, y + 2, z, '#ffd166', 10, 2, 0.8);
  }

  /** Decorate the spawn camp: huts, tower, farm, lanterns, altar ring. */
  buildCamp() {
    const cx = this.campCenter.x;
    const cz = this.campCenter.z;
    const y = 28;
    const put = (x, yy, z, id) => this.world.setRaw(x, yy, z, id);
    const clampX = (x) => clamp(x, 2, SX - 3);
    const clampZ = (z) => clamp(z, 2, SZ - 3);
    // Two huts.
    for (const [ox, oz] of [[-7, 7], [7, 7]]) {
      for (let dx = -2; dx <= 2; dx += 1) {
        for (let dz = -2; dz <= 2; dz += 1) {
          const x = clampX(cx + ox + dx);
          const z = clampZ(cz + oz + dz);
          if (Math.abs(dx) === 2 || Math.abs(dz) === 2) {
            for (let h = 1; h <= 3; h += 1) put(x, y + h, z, h === 3 ? BLOCK.LOG : BLOCK.PLANK);
          }
          put(x, y + 4, z, BLOCK.LEAVES);
        }
      }
      put(clampX(cx + ox), y + 1, clampZ(cz + oz + 2), BLOCK.GLOWSTONE);
    }
    // A watchtower beside the altar.
    for (let h = 1; h <= 9; h += 1) {
      put(cx - 11, y + h, cz - 2, h % 3 === 0 ? BLOCK.GLOWSTONE : BLOCK.LOG);
      put(cx - 10, y + h, cz - 3, BLOCK.LOG);
    }
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dz = -1; dz <= 1; dz += 1) put(cx - 11 + dx, y + 10, cz - 2 + dz, BLOCK.PLANK);
    }
    put(cx - 11, y + 12, cz - 2, BLOCK.PORTAL);
    // Garden plots and lantern posts around the ring.
    for (let i = 0; i < 6; i += 1) {
      const angle = (i / 6) * Math.PI * 2;
      const x = clampX(Math.round(cx + Math.cos(angle) * 10));
      const z = clampZ(Math.round(cz + Math.sin(angle) * 10));
      put(x, y + 1, z, BLOCK.MOSS);
      put(x, y + 2, z, i % 2 ? BLOCK.CRYSTAL : BLOCK.EMBER);
      put(x, y + 3, z, BLOCK.GLOWSTONE);
    }
    // Bridges and banners.
    for (let x = cx - 6; x <= cx + 6; x += 1) {
      put(x, y + 1, cz - 8, BLOCK.PLANK);
      put(x, y + 1, cz + 9, BLOCK.BRICK);
      if (x % 4 === 0) {
        put(x, y + 2, cz + 9, BLOCK.PLANK);
        put(x, y + 3, cz + 9, BLOCK.LEAVES);
      }
    }
    this.rebuildArea(cx - 16, cx + 16, cz - 14, cz + 14);
  }

  spawnCompanions() {
    const names = ['BOT Pebble', 'BOT Knot', 'BOT Sprig'];
    const colors = ['#8fb3ff', '#c9f36b', '#ff8ad4'];
    names.forEach((name, i) => {
      const angle = (i / names.length) * Math.PI * 2 + 0.4;
      this.entities.spawn('companion', {
        x: this.campCenter.x + Math.cos(angle) * 6,
        y: 29.5,
        z: this.campCenter.z + Math.sin(angle) * 6,
      }, { label: name, color: colors[i], hostile: false });
    });
  }

  /** Render exactly one frame — used by the screenshot stager. */
  renderOnce() {
    const biome = this.world.biome(this.player.pos.x, this.player.pos.z);
    this.renderer.setSky(biome, this.daylight(), this.darkness);
    this.hud.update(this);
    this.renderer.update(0.016, this.player, { tide: this.tide, darkness: this.darkness });
  }
}
