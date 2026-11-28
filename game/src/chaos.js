// The twist: chaos events that rewrite the world while you play. Every event has a warning, a live
// phase with an objective and countdown, a reward, and a clean-up. Meteors carve craters of star-metal,
// riftlings pour out of seams, lava rises, storms freeze the surface, caches surface and gold rains.
import { THREE } from './three.js';
import { BLOCK, BLOCKS, CHAOS } from './config.js';

const TIMER = (seconds) => `${Math.floor(Math.max(0, seconds) / 60)}:${String(Math.floor(Math.max(0, seconds) % 60)).padStart(2, '0')}`;

export class ChaosDirector {
  constructor(view, entities, hud, audio) {
    this.view = view;
    this.entities = entities;
    this.hud = hud;
    this.audio = audio;
    this.world = null;
    this.player = null;
    this.game = null;
    this.reset();
  }

  reset() {
    this.phase = 'idle';
    this.timer = CHAOS.minGap * 0.55;
    this.event = null;
    this.liveTime = 0;
    this.progress = 0;
    this.goal = 0;
    this.completed = 0;
    this.bossesSummoned = 0;
    this.meteors = [];
    this.caches = [];
    this.markers = [];
    this.meteorTimer = 0;
    this.goldTimer = 0;
    this.lavaBase = 0;
    this.lavaTarget = 0;
    this.lavaTick = 0;
    this.spawnTimers = 0;
    this.safeTimer = 0;
    this.weatherOverride = null;
    this.clearedWeather = null;
  }

  attach(world, player, game) {
    this.world = world;
    this.player = player;
    this.game = game;
  }

  scheduleNext() {
    const gap = CHAOS.minGap + Math.random() * (CHAOS.maxGap - CHAOS.minGap);
    this.phase = 'idle';
    this.timer = gap;
    this.event = null;
    this.liveTime = 0;
    this.progress = 0;
    this.goal = 0;
    this.weatherOverride = null;
  }

  pickEvent() {
    const options = CHAOS.events.filter((e) => e.id !== this.lastEvent);
    const event = options[Math.floor(Math.random() * options.length)];
    this.lastEvent = event.id;
    return event;
  }

  /** Called by the game when it wants chaos to start right now (also used by screenshots). */
  forceEvent(id, player) {
    const event = CHAOS.events.find((e) => e.id === id);
    if (!event) return;
    this.player = player;
    this.event = event;
    this.goal = event.goal;
    this.progress = 0;
    this.phase = 'warn';
    this.timer = CHAOS.warn;
    this.liveTime = 0;
    this.hud.toast(`${event.name} — incoming.`, 'chaos');
    this.audio.play('chaos');
  }

  update(dt, player) {
    this.player = player;
    if (!this.world || !this.event) {
      if (this.phase === 'idle') {
        this.timer -= dt;
        if (this.timer <= 0) {
          const event = this.pickEvent();
          this.event = event;
          this.goal = event.goal;
          this.progress = 0;
          this.phase = 'warn';
          this.timer = CHAOS.warn;
          this.liveTime = 0;
          this.hud.toast(`⚠ ${event.name} — ${event.blurb}`, 'chaos');
          this.audio.play('chaos');
          document.body.classList.add('chaos');
        }
      }
      return;
    }

    if (this.phase === 'warn') {
      this.timer -= dt;
      this.hud.setChaos(this.hudState());
      if (this.timer <= 0) this.begin(player);
      return;
    }

    if (this.phase === 'live') {
      this.liveTime += dt;
      const remaining = this.event.duration - this.liveTime;
      this.tickEvent(dt, player);
      this.hud.setChaos(this.hudState());
      if (this.progress >= this.goal) this.finish(true, player);
      else if (remaining <= 0) this.finish(false, player);
      else this.updateVisuals(dt);
      return;
    }
  }

  begin(player) {
    this.phase = 'live';
    this.liveTime = 0;
    this.timer = this.event.duration;
    this.progress = 0;
    const e = this.event;
    switch (e.id) {
      case 'meteor':
        this.meteorTimer = 0;
        this.weatherOverride = 'ash';
        break;
      case 'zombie':
        this.spawnTimers = 0;
        this.weatherOverride = 'ash';
        for (let i = 0; i < 3; i += 1) this.spawnRiftling(player, 8 + i * 3);
        break;
      case 'lava':
        this.lavaBase = Math.max(this.world.lavaLevel, Math.round(player.pos.y) - 6);
        this.lavaTarget = Math.round(player.pos.y) + 2;
        this.world.lavaLevel = this.lavaBase;
        this.lavaTick = 0;
        this.weatherOverride = 'ash';
        break;
      case 'treasure':
        this.spawnCaches(player, 4);
        break;
      case 'gold':
        this.goldTimer = 0;
        this.weatherOverride = 'gold';
        break;
      case 'freeze':
        this.weatherOverride = 'snow';
        player.frozen = true;
        this.spawnFrost(player);
        break;
      default:
        break;
    }
    this.hud.toast(`${e.name} — ${e.objective}`, 'chaos');
  }

  tickEvent(dt, player) {
    const e = this.event;
    if (e.id === 'meteor') {
      this.meteorTimer -= dt;
      const left = this.event.duration - this.liveTime;
      if (this.meteorTimer <= 0 && left > 6) {
        this.meteorTimer = 0.75 + Math.random() * 0.8;
        this.spawnMeteor(player);
      }
      this.stepMeteors(dt, player);
    } else if (e.id === 'zombie') {
      this.spawnTimers -= dt;
      const alive = this.entities.list.filter((x) => x.alive && x.hostile).length;
      if (this.spawnTimers <= 0 && alive < 7 && this.event.duration - this.liveTime > 8) {
        this.spawnTimers = 4.2;
        this.spawnRiftling(player, 12);
      }
    } else if (e.id === 'lava') {
      this.lavaTick += dt;
      if (this.lavaTick > 1.6) {
        this.lavaTick = 0;
        this.raiseLava(player);
      }
      if (player.pos.y > this.world.lavaLevel + 1.5) {
        this.safeTimer += dt;
        this.progress = Math.min(this.goal, Math.floor(this.safeTimer));
      }
      this.hud.setLavaNear(player.pos.y < this.world.lavaLevel + 6);
    } else if (e.id === 'gold') {
      this.goldTimer -= dt;
      if (this.goldTimer <= 0 && this.event.duration - this.liveTime > 5) {
        this.goldTimer = 0.55;
        this.dropGold(player);
      }
    } else if (e.id === 'treasure') {
      this.stepMarkers();
    } else if (e.id === 'freeze') {
      this.safeTimer += dt;
      if (this.safeTimer > 1.4) {
        this.safeTimer = 0;
        this.spawnFrost(player);
      }
      this.hud.setFrozen(true);
    }
  }

  updateVisuals(dt) {
    this.view.setWeather(this.weatherOverride ?? 'clear');
    if (this.event.id === 'treasure') this.stepMarkers();
    void dt;
  }

  hudState() {
    const e = this.event;
    if (!e) return null;
    const live = this.phase === 'live';
    const remaining = live ? Math.max(0, e.duration - this.liveTime) : Math.max(0, this.timer);
    const fill = live ? Math.min(1, this.progress / this.goal) : 0;
    return {
      name: e.name,
      objective: e.objective,
      reward: `Reward ${e.rewardXp} XP + ${BLOCKS[e.rewardItem.id].name} ×${e.rewardItem.n}`,
      timerText: TIMER(remaining),
      fill,
      done: this.progress,
      goal: this.goal,
      live,
      color: e.color,
    };
  }

  spawnMeteor(player, angle = null, dist = null, height = 44) {
    const a = angle ?? Math.random() * Math.PI * 2;
    const d = dist ?? 5 + Math.random() * 15;
    const tx = player.pos.x + Math.cos(a) * d;
    const tz = player.pos.z + Math.sin(a) * d;
    const groundY = this.world.columnTop(Math.floor(tx), Math.floor(tz)) + 0.4;
    const mesh = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.8 + Math.random() * 0.5, 0),
      new THREE.MeshBasicMaterial({ color: 0xff7a3d, toneMapped: false }),
    );
    mesh.add(core);
    // A short burning trail of shrinking cubes, so a falling meteor reads as falling.
    for (let i = 1; i <= 5; i += 1) {
      const shard = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 0.5, 0.5),
        new THREE.MeshBasicMaterial({ color: i < 3 ? 0xffb347 : 0xff5a1f, transparent: true, opacity: 0.85 - i * 0.13, toneMapped: false }),
      );
      shard.position.set(i * 0.55, i * 0.4, i * 0.15);
      shard.scale.setScalar(1 - i * 0.13);
      mesh.add(shard);
    }
    mesh.position.set(tx - height * 0.18, groundY + height, tz - height * 0.18);
    this.view.scene.add(mesh);
    this.meteors.push({ mesh, tx, tz, groundY, vy: 34, trail: Math.random() });
    this.audio.play('meteor');
  }

  stepMeteors(dt, player) {
    for (let i = this.meteors.length - 1; i >= 0; i -= 1) {
      const m = this.meteors[i];
      m.mesh.position.y -= m.vy * dt;
      m.mesh.rotation.x += dt * 2;
      m.mesh.rotation.z += dt * 1.4;
      if (Math.random() < 0.6) this.view.spawnBurst(m.mesh.position.x, m.mesh.position.y, m.mesh.position.z, '#ff8a3d', 2, 2);
      if (m.mesh.position.y <= m.groundY) {
        const x = Math.floor(m.tx);
        const z = Math.floor(m.tz);
        const y = this.world.columnTop(x, z);
        this.world.blast(x, y, z, 3.6, BLOCK.OBSIDIAN, BLOCK.STARMETAL);
        this.view.spawnBurst(x, y + 1, z, '#ffb347', 26, 9);
        this.audio.play('meteor');
        const dist = Math.hypot(player.pos.x - x, player.pos.z - z);
        if (dist < 6) {
          player.damage(18, 'meteor');
          this.game.onPlayerHurt(18);
        }
        this.view.scene.remove(m.mesh);
        this.meteors.splice(i, 1);
      }
    }
  }

  spawnRiftling(player, dist) {
    const angle = Math.random() * Math.PI * 2;
    const x = player.pos.x + Math.cos(angle) * dist;
    const z = player.pos.z + Math.sin(angle) * dist;
    const y = this.world.columnTop(Math.floor(x), Math.floor(z)) + 1;
    this.entities.spawn('riftling', x + 0.5, y, z + 0.5);
    this.view.spawnBurst(x, y + 1, z, '#8fe36b', 8, 4);
  }

  raiseLava(player) {
    if (this.world.lavaLevel >= this.lavaTarget) return;
    this.world.lavaLevel += 1;
    const level = this.world.lavaLevel;
    const cx = Math.floor(player.pos.x);
    const cz = Math.floor(player.pos.z);
    const radius = 40;
    for (let z = Math.max(0, cz - radius); z < Math.min(128, cz + radius); z += 1) {
      for (let x = Math.max(0, cx - radius); x < Math.min(128, cx + radius); x += 1) {
        if (level < 60 && this.world.get(x, level, z) === BLOCK.AIR) this.world.set(x, level, z, BLOCK.LAVA);
      }
    }
    this.view.setLavaNear(true);
    this.audio.play('meteor');
    void player;
  }

  spawnCaches(player, count) {
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const dist = 12 + Math.random() * 16;
      const x = Math.floor(player.pos.x + Math.cos(angle) * dist);
      const z = Math.floor(player.pos.z + Math.sin(angle) * dist);
      const y = this.world.columnTop(x, z) + 1;
      this.world.set(x, y, z, BLOCK.CACHE);
      this.world.set(x, y + 1, z, BLOCK.AIR);
      const label = this.view.makeLabel('CACHE', '#ffd166', 0.9);
      label.position.set(x + 0.5, y + 2.4, z + 0.5);
      this.view.scene.add(label);
      this.caches.push({ x, y, z, label });
      this.markers.push(label);
    }
  }

  stepMarkers() {
    const t = performance.now() * 0.002;
    for (const marker of this.markers) marker.position.y += Math.sin(t) * 0.002;
  }

  dropGold(player) {
    const angle = Math.random() * Math.PI * 2;
    const dist = 2 + Math.random() * 10;
    const x = player.pos.x + Math.cos(angle) * dist;
    const z = player.pos.z + Math.sin(angle) * dist;
    const y = this.world.columnTop(Math.floor(x), Math.floor(z)) + 1.5;
    this.entities.spawnPickup(BLOCK.GOLD, x, y + 4, z, 1);
    this.view.spawnBurst(x, y + 4, z, '#ffe066', 4, 2);
  }

  spawnFrost(player) {
    for (let i = 0; i < 26; i += 1) {
      const x = Math.floor(player.pos.x + (Math.random() - 0.5) * 26);
      const z = Math.floor(player.pos.z + (Math.random() - 0.5) * 26);
      const y = this.world.columnTop(x, z);
      if (y > 0 && this.world.get(x, y + 1, z) === BLOCK.AIR && this.world.get(x, y, z) !== BLOCK.LAVA) {
        this.world.set(x, y + 1, z, BLOCK.FROST);
      }
    }
  }

  /** Hooks from the game. */
  onBlockMined(id, x, y, z) {
    const e = this.event;
    if (!e) return;
    if (e.id === 'meteor' && id === BLOCK.STARMETAL) this.progress += 1;
    if (e.id === 'freeze' && id === BLOCK.FROST) this.progress += 1;
    if (e.id === 'treasure' && id === BLOCK.CACHE) {
      this.progress += 1;
      const cache = this.caches.find((c) => c.x === x && c.y === y && c.z === z);
      if (cache) {
        this.view.scene.remove(cache.label);
        this.markers = this.markers.filter((m) => m !== cache.label);
        this.caches = this.caches.filter((c) => c !== cache);
      }
      this.hud.toast('Chaos cache opened.', 'gold');
    }
  }

  onKill() {
    if (this.event?.id === 'zombie' && this.phase === 'live') this.progress += 1;
  }

  onPickup(id) {
    if (this.event?.id === 'gold' && this.phase === 'live' && id === BLOCK.GOLD) this.progress += 1;
  }

  finish(success, player) {
    const e = this.event;
    if (!e) return;
    if (this.event.id === 'freeze') {
      player.frozen = false;
      this.hud.setFrozen(false);
    }
    if (this.event.id === 'lava') this.hud.setLavaNear(false);
    this.view.setWeather('clear');
    if (success) {
      this.completed += 1;
      this.game.onChaosComplete(e);
      this.hud.toast(`CHAOS SURVIVED — ${e.name}. +${e.rewardXp} XP`, 'gold');
      this.audio.play('chaosEnd');
    } else {
      this.hud.toast(`${e.name} faded before you finished it.`, 'bad');
      this.audio.play('chaosEnd');
    }
    // Clean up event objects.
    for (const m of this.meteors) this.view.scene.remove(m.mesh);
    for (const marker of this.markers) this.view.scene.remove(marker);
    this.meteors = [];
    this.markers = [];
    this.caches = [];
    document.body.classList.remove('chaos');
    this.game.onChaosFinished(e, success);
    this.scheduleNext();
    this.hud.setChaos(null);
  }

  stop() {
    for (const m of this.meteors) this.view.scene.remove(m.mesh);
    for (const marker of this.markers) this.view.scene.remove(marker);
    this.meteors = [];
    this.markers = [];
    this.caches = [];
    this.event = null;
    this.phase = 'idle';
    this.hud.setChaos(null);
    this.hud.setFrozen(false);
    this.hud.setLavaNear(false);
  }

  /** The Chaos King arrives after enough events have been survived. */
  maybeSummonKing(player) {
    if (this.completed >= 3 && this.bossesSummoned === 0) {
      this.bossesSummoned += 1;
      return this.summonKing(player);
    }
    return null;
  }

  summonKing(player) {
    const angle = Math.random() * Math.PI * 2;
    const x = player.pos.x + Math.cos(angle) * 14;
    const z = player.pos.z + Math.sin(angle) * 14;
    const y = this.world.columnTop(Math.floor(x), Math.floor(z)) + 1;
    const boss = this.entities.spawn('king', x, y, z);
    this.hud.toast('THE CHAOS KING rises. Every crater was his.', 'chaos');
    this.hud.setBoss({ name: boss.name, hp: boss.hp, maxHp: boss.maxHp, note: 'He is awake.' });
    this.audio.play('boss');
    this.view.spawnBurst(x, y + 3, z, '#ff4f8b', 30, 10);
    return boss;
  }

  summonMeteors(pos, count, immediate = false) {
    for (let i = 0; i < count; i += 1) {
      if (!this.world) return;
      void immediate;
      const angle = Math.random() * Math.PI * 2;
      const dist = 4 + Math.random() * 10;
      const tx = pos.x + Math.cos(angle) * dist;
      const tz = pos.z + Math.sin(angle) * dist;
      const groundY = this.world.columnTop(Math.floor(tx), Math.floor(tz)) + 0.4;
      const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 0), new THREE.MeshBasicMaterial({ color: 0xff7a3d, toneMapped: false }));
      mesh.position.set(tx - 5, groundY + 40 + i * 4, tz - 5);
      this.view.scene.add(mesh);
      this.meteors.push({ mesh, tx, tz, groundY, vy: 30, trail: 0 });
    }
  }
}
