// The game itself: holds the world, the player, the chaos director, the trials, the HUD and the save.
// One frame walks the controls, steps the simulation in fixed slices and paints the view; the modes
// title / play / paused / dead / victory / trial decide what runs and what the screens show.
import { THREE } from './three.js';
import { AudioKit } from './audio.js';
import { CLASS_DAMAGE, DAY_LENGTH, BLOCK, BLOCKS, PLAYER, RECIPES, REGIONS, SAVE_KEY, TRIALS } from './config.js';
import { ChaosDirector } from './chaos.js';
import { Entities } from './entities.js';
import { Hud } from './hud.js';
import { Input } from './input.js';
import { Trials } from './minigames.js';
import { Player } from './player.js';
import { Progress } from './progress.js';
import { View } from './render.js';
import { World } from './world.js';

const WEATHER_FX = {
  'fireflies drift': 'fireflies', 'soft rain': 'rain', 'dust devils': 'clear',
  'blistering heat': 'clear', 'snowfall': 'snow', 'bitter wind': 'snow',
  'ash fall': 'ash', 'heat shimmer': 'ash', 'high wind': 'clear', 'cloud drift': 'clear',
  'dripping stone': 'clear', 'crystal hum': 'fireflies', 'still air': 'clear', 'clear skies': 'clear',
};

const today = () => new Date().toISOString().slice(0, 10);

export class Game {
  constructor(canvas, seed, { ignoreSave = false } = {}) {
    this.ignoreSave = ignoreSave;
    this.canvas = canvas;
    this.view = new View(canvas);
    this.hud = new Hud();
    this.audio = new AudioKit();
    this.progress = new Progress();
    this.input = new Input(canvas);
    this.seed = seed;
    this.world = new World(seed);
    this.player = new Player(this.world);
    this.entities = new Entities(this.view);
    this.entities.setWorld(this.world);
    this.chaos = new ChaosDirector(this.view, this.entities, this.hud, this.audio);
    this.chaos.attach(this.world, this.player, this);
    this.trials = new Trials(this);
    this.timeOfDay = 0.32;
    this.day = 1;
    this.mode = 'title';
    this.tick = 0;
    this.mining = { x: 0, y: 0, z: 0, progress: 0, active: false, lastSound: 0 };
    this.region = 'forest';
    this.weather = 'clear';
    this.shake = 0;
    this.saveTimer = 0;
    this.session = null;
    this.screens = null;
    this.showcaseBuilt = false;
    this.bossWarned = false;
    this.player.yaw = Math.PI * 0.25;
    this.loadOrBuild();
  }

  setScreens(screens) {
    this.screens = screens;
  }

  // ------------------------------------------------------------- world ----

  loadOrBuild() {
    const saved = this.ignoreSave ? null : this.readSave();
    if (saved && saved.seed === this.seed) {
      this.applySave(saved);
      this.hud.toast(`Welcome back — day ${this.day}, level ${this.progress.level}.`, 'gold');
    } else {
      this.player.spawn(this.world);
      this.ensureShowcase();
    }
    this.view.setWorld(this.world);
    this.progress.rollDaily(today());
    this.region = this.world.regionAt(this.player.pos.x, this.player.pos.y, this.player.pos.z);
    this.warmMobs();
  }

  ensureShowcase() {
    if (this.showcaseBuilt) return;
    this.showcaseBuilt = true;
    const cx = Math.floor(this.world.spawn.x);
    const cz = Math.floor(this.world.spawn.z);
    const gy = this.world.columnTop(cx, cz) + 1;
    const put = (x, y, z, id) => this.world.set(x, y, z, id);
    // A small camp so the first view already has something built: plank deck, brick arch, lamps.
    for (let dx = -3; dx <= 3; dx += 1) {
      for (let dz = -3; dz <= 3; dz += 1) put(cx + dx, gy - 1, cz + dz, BLOCK.PLANK);
    }
    for (const [dx, dz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) {
      for (let y = 0; y < 4; y += 1) put(cx + dx, gy + y, cz + dz, BLOCK.BRICK);
      put(cx + dx, gy + 4, cz + dz, BLOCK.GOLD);
      put(cx + dx, gy + 5, cz + dz, BLOCK.GLOWSTONE);
    }
    for (let dx = -3; dx <= 3; dx += 1) {
      put(cx + dx, gy + 4, cz - 3, BLOCK.BRICK);
      put(cx + dx, gy + 4, cz + 3, BLOCK.BRICK);
    }
    for (let dz = -3; dz <= 3; dz += 1) {
      put(cx - 3, gy + 4, cz + dz, BLOCK.BRICK);
      put(cx + 3, gy + 4, cz + dz, BLOCK.BRICK);
    }
    // A lookout stair and a short bridge east, to show placed blocks from the start.
    for (let i = 0; i < 6; i += 1) put(cx + 5 + i, gy + i, cz + 1, BLOCK.PLANK);
    for (let i = 0; i < 8; i += 1) put(cx + 11 + i, gy + 5, cz + 1, i % 3 === 0 ? BLOCK.GLOWSTONE : BLOCK.PLANK);
  }

  warmMobs() {
    const spawn = this.world.spawn;
    const y = this.world.columnTop(Math.floor(spawn.x) + 3, Math.floor(spawn.z) + 2) + 1;
    this.entities.spawn('bot', spawn.x + 3.5, y, spawn.z + 2.5, { name: 'BOT Sprig' });
  }

  newWorld(seed = Math.floor(Math.random() * 4294967296)) {
    this.seed = seed;
    this.world = new World(seed);
    this.player = new Player(this.world);
    this.entities.setWorld(this.world);
    this.chaos.reset();
    this.chaos.attach(this.world, this.player, this);
    this.trials.stop();
    this.view.setWorld(this.world);
    this.ensureShowcase();
    this.timeOfDay = 0.32;
    this.day = 1;
    this.warmMobs();
    this.region = 'forest';
    this.save();
  }

  // -------------------------------------------------------------- modes ---

  setMode(mode) {
    this.mode = mode;
    document.body.dataset.mode = mode;
    document.getElementById('hud').style.display = mode === 'play' || mode === 'trial' || mode === 'paused' ? '' : 'none';
    if (this.screens) this.screens.sync();
  }

  startPlay() {
    this.audio.ensure();
    this.audio.startMusic(this.region);
    const bonus = this.progress.claimLogin(today());
    this.progress.rollDaily(today());
    if (bonus) this.hud.toast(`Daily login reward: +${bonus} XP`, 'gold');
    this.setMode('play');
    this.input.requestLock();
    this.hud.toast('Mine with LMB, build with RMB. Chaos is coming.', '');
    this.updateHud();
  }

  pause() {
    if (this.mode !== 'play' && this.mode !== 'trial') return;
    this.setMode('paused');
    this.input.releaseLock();
    this.save();
  }

  resume() {
    if (this.mode !== 'paused') return;
    this.setMode(this.session ? 'trial' : 'play');
    this.input.requestLock();
  }

  showCodex() {
    if (!['play', 'paused'].includes(this.mode)) return;
    this.previousMode = this.mode;
    this.setMode('codex');
    this.input.releaseLock();
    if (this.screens) this.screens.showCodex();
  }

  hideCodex() {
    if (this.mode !== 'codex') return;
    this.setMode(this.previousMode === 'paused' ? 'paused' : 'play');
    if (this.screens) this.screens.hidePanels();
    if (this.mode === 'play') this.input.requestLock();
  }

  showTrials() {
    this.previousMode = this.mode;
    this.setMode('trials');
    this.input.releaseLock();
    if (this.screens) this.screens.showTrials();
  }

  hideTrials() {
    if (this.mode !== 'trials') return;
    this.setMode(this.previousMode === 'paused' ? 'paused' : 'play');
    if (this.screens) this.screens.hidePanels();
    if (this.mode === 'play') this.input.requestLock();
  }

  die() {
    if (this.mode === 'dead') return;
    this.progress.stats.deaths += 1;
    this.setMode('dead');
    this.input.releaseLock();
    this.audio.play('die');
    if (this.screens) this.screens.showDead(this.progress);
  }

  respawn() {
    this.player.spawn(this.world);
    this.player.dead = false;
    this.entities.clear();
    this.warmMobs();
    this.chaos.stop();
    this.setMode('play');
    this.input.requestLock();
    this.updateHud();
    this.hud.toast('You rise again at the camp.', '');
  }

  // --------------------------------------------------------------- saves --

  readSave() {
    try {
      const raw = window.localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  applySave(saved) {
    if (!saved) return;
    this.timeOfDay = saved.timeOfDay ?? 0.32;
    this.day = saved.day ?? 1;
    this.progress.load(saved.progress);
    this.world.applySave(saved.world ?? {});
    this.player.pos.set(saved.player?.x ?? this.world.spawn.x, saved.player?.y ?? this.world.spawn.y, saved.player?.z ?? this.world.spawn.z);
    this.player.yaw = saved.player?.yaw ?? 0;
    this.player.pitch = saved.player?.pitch ?? 0;
    this.player.health = saved.player?.health ?? PLAYER.maxHealth;
    this.player.hunger = saved.player?.hunger ?? PLAYER.maxHunger;
    this.player.spawnPoint.set(this.world.spawn.x, this.world.spawn.y, this.world.spawn.z);
    this.showcaseBuilt = true;
  }

  save() {
    try {
      const payload = {
        seed: this.seed,
        timeOfDay: this.timeOfDay,
        day: this.day,
        player: {
          x: this.player.pos.x, y: this.player.pos.y, z: this.player.pos.z,
          yaw: this.player.yaw, pitch: this.player.pitch,
          health: this.player.health, hunger: this.player.hunger,
        },
        world: this.world.serialize(),
        progress: this.progress.serialize(),
      };
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
      this.savedAt = performance.now();
    } catch {
      // Storage can be off; the world then lasts this visit only.
    }
  }

  // ---------------------------------------------------------------- frame --

  frame(dt, input) {
    this.tick += dt;
    if (this.mode === 'title') {
      this.updateTitleCamera(dt);
      this.view.updateSky(0.30, 'forest');
      this.view.stepParticles(dt);
      this.view.updateClouds(dt);
      this.view.flushDirty();
      this.view.render();
      return;
    }

    if (this.mode === 'play' || this.mode === 'trial') {
      this.stepPlay(dt, input);
    }

    this.view.updateSky(this.timeOfDay, this.region);
    this.view.flushDirty();
    this.view.stepParticles(dt);
    this.view.stepWeather(dt, this.player.pos);
    this.view.updateClouds(dt);
    this.updateCamera(dt);
    this.view.render();
  }

  updateTitleCamera(dt) {
    const t = this.tick * 0.05;
    const spawn = this.world.spawn;
    // A slow three-quarter orbit above the camp, high enough to clear the canopy but below the isles.
    const angle = 0.9 + Math.sin(t) * 0.18;
    const r = 27;
    this.view.camera.position.set(
      spawn.x + Math.cos(angle) * r,
      spawn.y + 21 + Math.sin(t * 0.7) * 0.8,
      spawn.z + Math.sin(angle) * r,
    );
    this.view.camera.lookAt(spawn.x, spawn.y + 3, spawn.z);
    this.view.setWeather('fireflies');
    this.view.stepWeather(dt, this.view.camera.position);
  }

  updateCamera(dt) {
    const cam = this.view.camera;
    cam.rotation.order = 'YXZ';
    cam.rotation.set(this.player.pitch, this.player.yaw, 0);
    cam.position.copy(this.player.eye);
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 3);
      cam.position.x += (Math.random() - 0.5) * this.shake * 0.4;
      cam.position.y += (Math.random() - 0.5) * this.shake * 0.4;
      cam.rotation.z = (Math.random() - 0.5) * this.shake * 0.05;
    } else {
      cam.rotation.z = 0;
    }
  }

  stepPlay(dt, input) {
    const look = input.takeLook();
    if (look.x || look.y) this.player.applyLook(look.x, look.y);

    const intent = input.intent();
    this.player.update(dt, intent, this.world);

    this.timeOfDay += dt / DAY_LENGTH;
    this.progress.cooldown = Math.max(0, this.progress.cooldown - dt);
    if (this.timeOfDay >= 1) {
      this.timeOfDay -= 1;
      this.day += 1;
      this.hud.toast(`Day ${this.day} dawns.`, 'gold');
    }

    if (this.mode === 'play') {
      this.entities.update(dt, this.player, this);
      this.chaos.update(dt, this.player);
    } else {
      this.entities.update(dt, this.player, this);
      this.trials.update(dt);
    }

    this.handleInteraction(dt, input);
    this.checkRegion();
    this.updateWeather();
    this.updateHud();
    this.checkDeath();

    this.saveTimer += dt;
    if (this.saveTimer > 20) {
      this.saveTimer = 0;
      this.save();
    }
  }

  handleInteraction(dt, input) {
    if (this.mode !== 'play' && this.mode !== 'trial') return;
    if (this.mode === 'trial' && !this.trials.active) return;
    const hit = this.world.raycast(this.player.eye, this.player.look(), PLAYER.reach);
    this.view.setFocus(hit, Boolean(hit));
    this.aimed = hit;

    const wheel = input.takeWheel();
    if (wheel) this.cycleSlot(wheel);
    for (let i = 0; i < 9; i += 1) {
      if (input.wasPressed(`Digit${i + 1}`)) {
        this.progress.slot = i;
        const id = this.progress.hotbar[i];
        this.hud.showSlotName(id ? BLOCKS[id].name : 'Empty slot');
      }
    }
    if (input.wasPressed('KeyE')) this.useAbility();

    const enemy = this.entities.targetInFront(this.player, 3.9);
    if (input.takeLeftPress()) {
      if (enemy) this.meleeAttack(enemy);
      else if (hit) {
        this.mining.active = true;
        this.mining.progress = 0;
      }
    }

    if (input.left && hit && !enemy) {
      this.mineTick(dt, hit);
    } else if (this.mining.active) {
      this.mining.active = false;
      this.mining.progress = 0;
    }
    if (input.takeRightPress() && hit) this.placeBlock(hit);
  }

  cycleSlot(direction) {
    if (!direction) return;
    this.progress.slot = (this.progress.slot + (direction > 0 ? 1 : -1) + 9) % 9;
    const id = this.progress.hotbar[this.progress.slot];
    this.hud.showSlotName(id ? BLOCKS[id].name : 'Empty slot');
  }

  mineTick(dt, hit) {
    const block = BLOCKS[hit.id];
    if (!block || block.unbreakable) {
      if (block?.unbreakable) this.hud.toast(`${block.name} cannot be broken.`, 'bad');
      return;
    }
    if (!this.mining.active || hit.x !== this.mining.x || hit.y !== this.mining.y || hit.z !== this.mining.z) {
      this.mining.active = true;
      this.mining.progress = 0;
      this.mining.x = hit.x;
      this.mining.y = hit.y;
      this.mining.z = hit.z;
    }
    this.mining.progress += dt / Math.max(0.12, block.hard * 1.35);
    if (this.tick - this.mining.lastSound > 0.2) {
      this.mining.lastSound = this.tick;
      this.audio.play('dig');
      this.view.spawnBurst(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, block.color, 2, 1.6);
    }
    if (this.mining.progress >= 1) {
      this.breakBlock(hit);
      this.mining.progress = 0;
      this.mining.active = false;
    }
  }

  breakBlock(hit) {
    const block = BLOCKS[hit.id];
    this.world.set(hit.x, hit.y, hit.z, BLOCK.AIR);
    this.view.spawnBurst(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, block.color, 12, 4);
    this.audio.play('break');
    this.shake = Math.min(1.2, this.shake + 0.12);
    let drop = hit.id;
    if (hit.id === BLOCK.GRASS) drop = BLOCK.DIRT;
    if (hit.id === BLOCK.LEAVES && Math.random() < 0.5) drop = null;
    if (drop) this.progress.addItem(drop, 1);
    if (hit.id === BLOCK.CRYSTAL) this.progress.bump('crystals');
    if (hit.id === BLOCK.GOLD) this.progress.bump('gold');
    if (hit.id === BLOCK.CACHE) {
      this.progress.addItem(BLOCK.GOLD, 2);
      this.progress.addItem(BLOCK.STARMETAL, 1);
      this.audio.play('cache');
    }
    this.progress.bump('mined');
    this.progress.addXp(2);
    this.chaos.onBlockMined(hit.id, hit.x, hit.y, hit.z);
    this.afterProgress();
  }

  placeBlock(hit) {
    const id = this.progress.selectedBlock();
    if (!id) {
      this.hud.toast('Nothing selected. Mine blocks to fill the hotbar.', 'bad');
      return;
    }
    if (this.progress.count(id) <= 0) {
      this.hud.toast(`Out of ${BLOCKS[id].name}.`, 'bad');
      return;
    }
    const x = hit.x + hit.nx;
    const y = hit.y + hit.ny;
    const z = hit.z + hit.nz;
    const current = this.world.get(x, y, z);
    if (current !== BLOCK.AIR && !BLOCKS[current].fluid) return;
    if (this.player.overlapsBlock(x, y, z)) return;
    this.world.set(x, y, z, id);
    this.progress.addItem(id, -1);
    this.progress.bump('placed');
    this.progress.addXp(1);
    this.audio.play('place');
    this.view.spawnBurst(x + 0.5, y + 0.5, z + 0.5, BLOCKS[id].color, 4, 1.6);
    this.afterProgress();
  }

  meleeAttack(entity) {
    const def = this.progress.classDef();
    const damage = CLASS_DAMAGE[def.id] ?? 18;
    this.audio.play('hit');
    entity.hurtFlash = 0.18;
    if (this.entities.hurt(entity, damage)) this.onMobKilled(entity);
    else this.view.spawnBurst(entity.pos.x, entity.pos.y + 1.2, entity.pos.z, '#ffd166', 6, 3);
    this.progress.addXp(1);
  }

  useAbility() {
    const def = this.progress.classDef();
    if (this.progress.cooldown > 0) {
      this.hud.toast(`${def.ability} recharging (${this.progress.cooldown.toFixed(1)}s).`, 'bad');
      return;
    }
    if (this.player.stamina < def.cost) {
      this.hud.toast('Not enough stamina.', 'bad');
      return;
    }
    this.player.stamina -= def.cost;
    this.progress.cooldown = def.cooldown;
    this.audio.play('ability');
    const eye = this.player.eye;
    const look = this.player.look();
    if (def.id === 'warrior') {
      this.view.spawnBurst(this.player.pos.x, this.player.pos.y + 0.3, this.player.pos.z, '#ff8a6a', 26, 8);
      this.shake = 1.4;
      for (const entity of this.entities.list) {
        if (!entity.alive || !entity.hostile) continue;
        if (entity.pos.distanceTo(this.player.pos) < 5.5) {
          if (this.entities.hurt(entity, 46)) this.onMobKilled(entity);
          entity.pos.y += 0.8;
        }
      }
    } else if (def.id === 'mage') {
      this.entities.spawnProjectile(eye, look, { speed: 34, dmg: 55, color: 0xff8a3d, life: 3 });
    } else if (def.id === 'archer') {
      for (let i = -2; i <= 2; i += 1) {
        const dir = look.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), i * 0.075);
        this.entities.spawnProjectile(eye, dir, { speed: 42, dmg: 20, color: 0xc9f36b, life: 2.4 });
      }
    } else if (def.id === 'engineer') {
      const forward = new THREE.Vector3(-Math.sin(this.player.yaw), 0, -Math.cos(this.player.yaw));
      const base = this.player.pos.clone().addScaledVector(forward, 2.6);
      for (let dx = -1; dx <= 1; dx += 1) {
        for (let dy = 0; dy <= 1; dy += 1) {
          const x = Math.floor(base.x + Math.cos(this.player.yaw) * dx);
          const y = Math.floor(this.player.pos.y + dy);
          const z = Math.floor(base.z - Math.sin(this.player.yaw) * dx);
          if (this.world.get(x, y, z) === BLOCK.AIR) this.world.set(x, y, z, BLOCK.BRICK);
        }
      }
    } else {
      this.player.vel.x += look.x * 16;
      this.player.vel.z += look.z * 16;
      this.player.vel.y = Math.max(this.player.vel.y, 4.5);
      this.player.glideTimer = 3;
    }
    this.hud.toast(`${def.ability}!`, 'gold');
  }

  onMobKilled(entity) {
    this.audio.play(entity.isBoss ? 'boss' : 'coin');
    this.view.spawnBurst(entity.pos.x, entity.pos.y + 1, entity.pos.z, `#${entity.def.color.toString(16).padStart(6, '0')}`, 20, 6);
    this.progress.bump('kills');
    this.progress.addXp(entity.def.xp);
    if (this.trials.active && entity.trial) this.trials.active.score += 1;
    for (const [id, n] of entity.def.drops ?? []) {
      this.entities.spawnPickup(id, entity.pos.x, entity.pos.y + 1.4, entity.pos.z, n);
    }
    this.chaos.onKill();
    if (entity.isBoss) {
      this.progress.stats.bosses += 1;
      this.progress.addXp(500);
      this.entities.boss = null;
      this.hud.setBoss(null);
      this.audio.play('win');
      this.setMode('victory');
      this.input.releaseLock();
      if (this.screens) this.screens.showVictory();
      this.save();
    }
    this.afterProgress();
  }

  craft(recipeId) {
    const recipe = RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return false;
    const can = Object.entries(recipe.need).every(([id, n]) => this.progress.count(Number(id)) >= n);
    if (!can) {
      this.hud.toast('Not enough blocks for that recipe.', 'bad');
      return false;
    }
    for (const [id, n] of Object.entries(recipe.need)) this.progress.takeItem(Number(id), n);
    this.progress.addItem(recipe.out.id, recipe.out.n);
    this.progress.addXp(6);
    this.audio.play('craft');
    this.hud.toast(`Crafted ${recipe.name}`, 'gold');
    this.afterProgress();
    return true;
  }

  collectPickup(id, count) {
    this.progress.addItem(id, count);
    this.progress.addXp(4);
    this.audio.play('coin');
    this.chaos.onPickup(id);
    this.hud.toast(`+${count} ${BLOCKS[id].name}`, 'gold');
    this.afterProgress();
  }

  onPlayerHurt(amount) {
    this.hud.flash();
    this.audio.play('hurt');
    this.shake = Math.min(1.6, this.shake + 0.5);
    void amount;
  }

  onChaosComplete(event) {
    this.progress.addXp(event.rewardXp);
    this.progress.addItem(event.rewardItem.id, event.rewardItem.n);
    this.progress.bump('events');
    this.progress.stats.events = Math.max(this.progress.stats.events, 0);
    this.hud.toast(`+${event.rewardXp} XP · ${BLOCKS[event.rewardItem.id].name} ×${event.rewardItem.n}`, 'gold');
    this.afterProgress();
  }

  onChaosFinished(event, success) {
    if (!success) return;
    const boss = this.chaos.maybeSummonKing(this.player);
    if (boss) {
      this.hud.setBoss({ name: boss.name, hp: boss.hp, maxHp: boss.maxHp, note: boss.note });
      this.bossWarned = true;
    }
  }

  afterProgress() {
    for (const achievement of this.progress.checkAchievements()) {
      this.hud.toast(`ACHIEVEMENT — ${achievement.name}: ${achievement.desc}`, 'gold');
      this.progress.addXp(25);
      this.audio.play('level');
    }
    if (this.bossWarned === false && this.chaos.completed >= 3) this.bossWarned = true;
    this.updateHud();
  }

  checkDeath() {
    if (this.player.health <= 0 && this.mode === 'play') this.die();
    if (this.player.health <= 0 && this.mode === 'trial') this.trials.finish(false, 'You fell in the trial.');
  }

  checkRegion() {
    const region = this.world.regionAt(this.player.pos.x, this.player.pos.y, this.player.pos.z);
    if (region !== this.region) {
      this.region = region;
      const info = REGIONS[region] ?? REGIONS.forest;
      this.hud.toast(`Entering ${info.name}`, '');
      this.audio.setRegion(region);
      this.progress.visitRegion(region);
      this.afterProgress();
    }
  }

  updateWeather() {
    if (this.chaos.phase === 'live') return;
    const info = REGIONS[this.region] ?? REGIONS.forest;
    const index = Math.floor(this.timeOfDay * 3) % info.weather.length;
    const label = info.weather[index] ?? 'clear skies';
    if (label !== this.weather) {
      this.weather = label;
      this.view.setWeather(WEATHER_FX[label] ?? 'clear');
    }
  }

  updateHud() {
    this.hud.setVitals(this.player);
    this.hud.setWorld(this.region, this.timeOfDay, this.day, this.weather);
    this.hud.setLevel(this.progress);
    this.hud.setHotbar(this.progress);
    this.hud.setCompass(this.player.yaw);
    const mission = this.progress.missionLine();
    if (mission) this.hud.setMission(mission);
    if (this.entities.boss) {
      this.hud.setBoss({
        name: this.entities.boss.name,
        hp: this.entities.boss.hp,
        maxHp: this.entities.boss.maxHp,
        note: this.entities.boss.note,
      });
    }
  }

  // --------------------------------------------------------------- trials --

  beginTrialSession(trial) {
    this.session = {
      world: this.world,
      pos: this.player.pos.clone(),
      yaw: this.player.yaw,
      pitch: this.player.pitch,
      health: this.player.health,
      region: this.region,
      mode: this.mode,
    };
    this.world = trial.world;
    this.player = new Player(trial.world);
    this.player.spawn(trial.world, trial.spawn);
    this.player.yaw = 0;
    this.player.pitch = 0;
    this.entities.setWorld(trial.world);
    this.chaos.stop();
    this.view.setWorld(trial.world);
    this.setMode('trial');
    this.input.requestLock();
    this.hud.setTrial({ name: trial.def.name, info: trial.info, timer: trial.timer.toFixed(1) });
    this.hud.toast(`TRIAL — ${trial.def.name}`, 'gold');
    this.audio.startMusic('sky');
  }

  endTrialSession(trial, success, message, xp) {
    const saved = this.session;
    this.hud.setTrial(null);
    this.progress.stats.trials += success ? 1 : 0;
    if (success) {
      this.progress.addXp(xp);
      this.progress.addItem(BLOCK.STARMETAL, 1);
      this.audio.play('win');
    } else {
      this.audio.play('die');
    }
    this.entities.setWorld(saved.world);
    this.world = saved.world;
    this.player = new Player(saved.world);
    this.player.pos.copy(saved.pos);
    this.player.yaw = saved.yaw;
    this.player.pitch = saved.pitch;
    this.player.health = Math.max(30, saved.health);
    this.view.setWorld(saved.world);
    this.chaos.attach(saved.world, this.player, this);
    this.chaos.scheduleNext();
    this.session = null;
    this.setMode('play');
    this.input.requestLock();
    this.hud.toast(`${message}${success ? ` +${xp} XP` : ''}`, success ? 'gold' : 'bad');
    this.afterProgress();
    this.save();
  }

  // --------------------------------------------------------- screenshot ---

  stageShot(name) {
    this.screens?.hidePanels();
    this.audio.ensure();
    if (name === 'title') {
      this.setMode('title');
      this.screens?.sync();
      this.view.setWorld(this.world);
      this.updateTitleCamera(0.016);
      this.view.updateSky(0.30, 'forest');
      this.view.render();
      return;
    }
    if (name === 'boss') {
      this.stageBoss();
      return;
    }
    if (name === 'build') {
      this.stageBuild();
      return;
    }
    this.stagePlay();
  }

  stagePlay() {
    this.setMode('play');
    this.timeOfDay = 0.73;
    const spawn = this.world.spawn;
    const x = Math.floor(spawn.x);
    const z = Math.floor(spawn.z);
    const y = this.world.columnTop(x, z) + 1;

    // Open a corridor north of camp so the craters and the meteors read clearly.
    for (let dx = -9; dx <= 9; dx += 1) {
      for (let dz = -34; dz <= -3; dz += 1) {
        for (let dy = 0; dy < 14; dy += 1) {
          const id = this.world.get(x + dx, y + 2 + dy, z + dz);
          if (id === BLOCK.LOG || id === BLOCK.LEAVES || id === BLOCK.MOSS) this.world.set(x + dx, y + 2 + dy, z + dz, BLOCK.AIR);
        }
      }
    }

    // Fresh craters with exposed star-metal, and the lava pool the last meteor opened.
    for (const [cx, cz, radius] of [[x - 4, z - 19, 4.4], [x + 8, z - 27, 3.6]]) {
      this.world.blast(cx, this.world.columnTop(cx, cz), cz, radius, BLOCK.OBSIDIAN, BLOCK.STARMETAL);
      const floor = this.world.columnTop(cx, cz);
      for (const [ox, oz] of [[radius + 1, 0], [-radius - 1, 1], [1, radius + 1]]) {
        const rx = Math.round(cx + ox);
        const rz = Math.round(cz + oz);
        this.world.set(rx, this.world.columnTop(rx, rz) + 1, rz, BLOCK.GLOWSTONE);
      }
      this.world.set(cx + 2, floor + 2, cz - 1, BLOCK.STARMETAL);
      this.world.set(cx - 2, floor + 1, cz + 1, BLOCK.CRYSTAL);
    }
    for (let dx = -5; dx <= 5; dx += 1) {
      for (let dz = -3; dz <= 3; dz += 1) {
        if (Math.hypot(dx, dz) < 4.2) this.world.set(x + 1 + dx, y, z - 14 + dz, BLOCK.LAVA);
        if (Math.hypot(dx, dz) > 4.4 && Math.hypot(dx, dz) < 6) this.world.set(x + 1 + dx, y, z - 14 + dz, BLOCK.OBSIDIAN);
      }
    }
    this.world.set(x - 3, y + 1, z - 14, BLOCK.STARMETAL);
    this.world.set(x + 5, y + 1, z - 14, BLOCK.STARMETAL);
    this.world.set(x + 1, y + 1, z - 20, BLOCK.CRYSTAL);

    // A raised obsidian ledge north of camp, looking down over the fresh craters.
    for (let dx = -5; dx <= 5; dx += 1) {
      for (let dz = -12; dz <= -6; dz += 1) {
        this.world.set(x + dx, y + 3, z + dz, dz === -6 ? BLOCK.PLANK : BLOCK.OBSIDIAN);
        if (Math.abs(dx) === 5 || dz === -12) {
          for (let dy = 0; dy < 3; dy += 1) this.world.set(x + dx, y + dy, z + dz, BLOCK.BRICK);
        }
      }
    }
    this.world.set(x - 5, y + 4, z - 6, BLOCK.GLOWSTONE);
    this.world.set(x + 5, y + 4, z - 6, BLOCK.GLOWSTONE);
    this.player.pos.set(x + 0.5, y + 4, z - 9.5);
    this.player.yaw = 0;
    this.player.pitch = -0.24;
    this.player.health = 78;
    this.player.stamina = 62;
    this.player.hunger = 74;
    this.progress.level = 3;
    this.progress.addXp(120);
    this.progress.addItem(BLOCK.STARMETAL, 3);
    this.progress.addItem(BLOCK.CRYSTAL, 5);
    this.hud.elements.toasts.innerHTML = '';

    this.chaos.forceEvent('meteor', this.player);
    this.chaos.begin(this.player);
    this.chaos.meteorTimer = 60;
    this.chaos.spawnMeteor(this.player, -Math.PI / 2 + 0.12, 9, 7);
    this.chaos.spawnMeteor(this.player, -Math.PI / 2 - 0.2, 15, 12);
    this.chaos.spawnMeteor(this.player, -Math.PI / 2 + 0.03, 22, 18);
    for (const m of this.chaos.meteors) {
      m.mesh.scale.setScalar(1.7);
      this.view.spawnBurst(m.mesh.position.x, m.mesh.position.y, m.mesh.position.z, '#ffb347', 12, 5);
    }

    for (let i = 0; i < 2; i += 1) {
      this.entities.spawn('riftling', x - 6 + i * 12, this.world.columnTop(x - 6 + i * 12, z - 16) + 1, z - 16);
    }
    this.entities.spawn('bot', x + 2.5, y + 4, z - 8.5, { name: 'BOT Knot' });
    this.entities.spawnPickup(BLOCK.GOLD, x + 2, y + 3, z - 5, 1);
    this.view.setFocus({ x: x - 2, y: this.world.columnTop(x - 2, z - 6), z: z - 6 }, true);

    for (let i = 0; i < 4; i += 1) this.stepSim(1 / 60);
    this.updateHud();
    this.updateCamera(1 / 60);
    this.view.updateSky(this.timeOfDay, this.region);
    this.view.flushDirty();
    this.view.render();
  }

  stageBuild() {
    this.setMode('play');
    this.timeOfDay = 0.71;
    const spawn = this.world.spawn;
    const cx = Math.floor(spawn.x) + 8;
    const cz = Math.floor(spawn.z) - 2;
    const gy = this.world.columnTop(cx, cz) + 1;
    // A watchtower, then a lit skybridge running east above the canopy: the player's own build.
    for (let y = 0; y < 13; y += 1) {
      for (let dx = -2; dx <= 2; dx += 1) {
        for (let dz = -2; dz <= 2; dz += 1) {
          const edge = Math.abs(dx) === 2 || Math.abs(dz) === 2;
          if (!edge) continue;
          const id = y % 6 === 0 ? BLOCK.GOLD : y % 5 === 0 ? BLOCK.GLOWSTONE : BLOCK.BRICK;
          this.world.set(cx + dx, gy + y, cz + dz, id);
        }
      }
      this.world.set(cx, gy + y, cz, BLOCK.BRICK);
    }
    for (let dx = -3; dx <= 3; dx += 1) {
      for (let dz = -3; dz <= 3; dz += 1) this.world.set(cx + dx, gy + 13, cz + dz, BLOCK.PLANK);
    }
    for (let i = 1; i <= 20; i += 1) {
      this.world.set(cx + i + 3, gy + 13, cz, i % 3 === 0 ? BLOCK.GOLD : BLOCK.PLANK);
      this.world.set(cx + i + 3, gy + 13, cz + 1, BLOCK.PLANK);
      if (i % 4 === 0) {
        this.world.set(cx + i + 3, gy + 14, cz - 1, BLOCK.GLOWSTONE);
        this.world.set(cx + i + 3, gy + 14, cz + 2, BLOCK.GLOWSTONE);
      }
      if (i % 6 === 0) {
        this.world.set(cx + i + 3, gy + 14, cz, BLOCK.BRICK);
        this.world.set(cx + i + 3, gy + 15, cz, BLOCK.GOLD);
      }
    }
    for (let i = 0; i < 5; i += 1) {
      this.world.set(cx + 23, gy + 13 + i, cz, i === 4 ? BLOCK.GLOWSTONE : BLOCK.BRICK);
    }
    this.world.set(cx + 23, gy + 18, cz, BLOCK.GOLD);
    this.player.pos.set(cx + 0.5, gy + 14, cz + 0.5);
    this.player.yaw = -Math.PI / 2;
    this.player.pitch = -0.12;
    this.player.health = 88;
    this.player.stamina = 74;
    this.entities.spawn('bot', cx + 21.5, gy + 14, cz + 0.5, { name: 'BOT Pebble' });
    this.entities.spawnPickup(BLOCK.GOLD, cx + 6.5, gy + 15, cz + 0.5, 1);
    this.progress.addXp(340);
    this.progress.level = 4;
    this.progress.bump('placed', 12);
    for (let i = 0; i < 3; i += 1) this.stepSim(1 / 60);
    this.updateHud();
    this.updateCamera(1 / 60);
    this.view.updateSky(this.timeOfDay, this.region);
    this.view.flushDirty();
    this.view.render();
  }

  stageBoss() {
    this.setMode('play');
    this.timeOfDay = 0.72;
    const spawn = this.world.spawn;
    const x = Math.floor(spawn.x) + 6;
    const z = Math.floor(spawn.z) - 12;
    const y = this.world.columnTop(x, z);
    for (let dx = -8; dx <= 8; dx += 1) {
      for (let dz = -8; dz <= 8; dz += 1) {
        if (Math.hypot(dx, dz) < 8 && this.world.columnTop(x + dx, z + dz) < y) {
          this.world.set(x + dx, y, z + dz, BLOCK.OBSIDIAN);
        }
      }
    }
    this.player.pos.set(x + 0.5, y + 2, z + 9.5);
    this.player.yaw = 0;
    this.player.pitch = 0.04;
    this.player.health = 54;
    const boss = this.entities.spawn('king', x + 0.5, y + 2, z - 2.5);
    boss.hp = Math.floor(boss.maxHp * 0.62);
    this.hud.setBoss({ name: boss.name, hp: boss.hp, maxHp: boss.maxHp, note: 'He is awake. Every crater is his.' });
    this.progress.addXp(540);
    this.chaos.forceEvent('meteor', this.player);
    this.chaos.begin(this.player);
    for (let i = 0; i < 5; i += 1) this.chaos.spawnMeteor(this.player);
    for (let i = 0; i < 3; i += 1) this.chaos.stepMeteors(0.25, this.player);
    for (let i = 0; i < 3; i += 1) {
      const a = i * 1.2;
      this.entities.spawn('riftling', x + Math.cos(a) * 6, y + 1, z + Math.sin(a) * 6);
    }
    for (let i = 0; i < 3; i += 1) this.stepSim(1 / 60);
    this.updateHud();
    this.updateCamera(1 / 60);
    this.view.updateSky(this.timeOfDay, 'ember');
    this.view.flushDirty();
    this.view.render();
  }

  /** Advance the simulation one slice without reading real input (used by screenshot scenes). */
  stepSim(dt) {
    this.player.update(dt, { forward: 0, strafe: 0, jump: false, sprint: false }, this.world);
    this.entities.update(dt, this.player, this);
    if (this.chaos.phase === 'live') this.chaos.update(dt, this.player);
    this.timeOfDay += dt / DAY_LENGTH;
  }
}

export { TRIALS };
