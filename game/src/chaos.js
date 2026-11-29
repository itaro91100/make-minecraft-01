// The CHAOS DIMENSION engine: twenty-two live events, each with an announcement, countdown,
// a real world mechanic, an objective, a reward and a cleanup. Six pairings fuse into
// named combos, and the fusion event runs two mechanics at once.

import { CHAOS_EVENTS, CHAOS_COMBOS, BLOCK, WORLD } from './config.js';
import { pick, clamp } from './rng.js';

const byId = (id) => CHAOS_EVENTS.find((e) => e.id === id);
const MOTE = { x: 0, y: 0, z: 0 };

export class Chaos {
  constructor(game) {
    this.game = game;
    this.active = [];
    this.gap = 16;
    this.comboName = '';
    this.comboColor = '';
    this.announced = new Set();
    this.finished = 0;
    this.failed = 0;
    this.pendingCombo = null;
    this.helpers = null;
  }

  reset() {
    this.active = [];
    this.gap = 16;
    this.comboName = '';
    this.comboColor = '';
    this.announced.clear();
    this.pendingCombo = null;
    if (this.helpers?.cleanupAll) this.helpers.cleanupAll();
  }

  current() {
    return this.active[0] ?? null;
  }

  isActive(id) {
    return this.active.some((e) => e.def.id === id);
  }

  label() {
    if (this.comboName) return this.comboName;
    return this.current()?.def.name ?? 'CHAOS DIMENSION';
  }

  timeLeft() {
    const now = this.current();
    return now ? Math.max(0, now.timer) : 0;
  }

  progress() {
    const now = this.current();
    if (!now) return { text: 'Next chaos event inbound', have: 0, goal: 1 };
    return { text: now.def.objective, have: Math.floor(now.progress), goal: now.def.goal };
  }

  /** Begin an event by id (or a random one), if the director is idle. */
  start(id, quiet = false) {
    const def = id ? byId(id) : pick(CHAOS_EVENTS);
    if (!def || this.isActive(def.id)) return false;
    const state = { def, timer: def.duration, progress: 0, data: {}, startedAt: this.game.elapsed };
    this.active.push(state);
    const partner = this.active.find((other) => other !== state && CHAOS_COMBOS.some((c) =>
      c.pair.includes(other.def.id) && c.pair.includes(def.id)));
    const combo = partner ? CHAOS_COMBOS.find((c) => c.pair.includes(partner.def.id) && c.pair.includes(def.id)) : null;
    if (combo) {
      this.comboName = combo.name;
      this.comboColor = combo.color;
    }
    if (!quiet) {
      this.game.audio.sfx('chaos');
      this.game.announceEvent(def, combo);
      this.game.hud.toast(`${def.name} — ${def.objective}`, 'chaos');
    }
    this.mechanicStart(state);
    return true;
  }

  /** Event hooks from the game: mine / place / kill / collect. */
  notify(kind, payload = {}) {
    for (const state of this.active) {
      const { def, data } = state;
      switch (def.id) {
        case 'meteor':
          if (kind === 'mine' && payload.id === BLOCK.STARMETAL && payload.fromCrater) this.advance(state, 1);
          break;
        case 'gravity':
          if (kind === 'collect' && payload.kind === 'skycrystal') this.advance(state, 1);
          break;
        case 'tsunami':
          if (kind === 'tick' && this.game.player.pos.y > 34) this.advance(state, 1);
          break;
        case 'zombie':
          if (kind === 'kill' && (payload.kind === 'riftling' || payload.kind === 'zombie')) this.advance(state, 1);
          break;
        case 'dragon':
          if (kind === 'collect' && payload.kind === 'scale') this.advance(state, 1);
          break;
        case 'collapse':
          if (kind === 'place') this.advance(state, 1);
          break;
        case 'rift':
          if (kind === 'enter' && payload.portal) {
            data.entered = (data.entered ?? 0) + 1;
            this.advance(state, 1);
          }
          break;
        case 'lavarain':
          if (kind === 'mine' && payload.id === BLOCK.OBSIDIAN) this.advance(state, 1);
          break;
        case 'timefreeze':
          if (kind === 'mine' && (payload.id === BLOCK.CRYSTAL || payload.id === BLOCK.FROST || payload.id === BLOCK.ICE)) this.advance(state, 1);
          break;
        case 'mutation':
          if (kind === 'mine' && data.mutated?.has(`${payload.x},${payload.y},${payload.z}`)) this.advance(state, 1);
          break;
        case 'alien':
          if (kind === 'kill' && payload.kind === 'alien') this.advance(state, 1);
          break;
        case 'crystalrush':
          if (kind === 'mine' && payload.id === BLOCK.CRYSTAL) this.advance(state, 1);
          if (kind === 'collect' && payload.kind === 'crystal') this.advance(state, 1);
          break;
        case 'pirate':
          if (kind === 'mine' && payload.id === BLOCK.CACHE) this.advance(state, 1);
          break;
        case 'quake':
          if (kind === 'tick') {
            data.alive = (data.alive ?? 0) + payload.dt;
            state.progress = Math.min(def.goal, data.alive);
          }
          break;
        case 'flood':
          if (kind === 'tick') {
            if (this.game.player.pos.y > (data.tide ?? 24) + 1.2) data.dry = (data.dry ?? 0) + payload.dt;
            state.progress = Math.min(def.goal, Math.floor(data.dry ?? 0));
          }
          break;
        case 'darkness':
          if (kind === 'collect' && payload.kind === 'light') this.advance(state, 1);
          break;
        case 'skyrace':
          if (kind === 'enter' && payload.beacon) this.advance(state, 1);
          break;
        case 'treasurestorm':
          if (kind === 'mine' && payload.id === BLOCK.CACHE) this.advance(state, 1);
          break;
        case 'bossraid':
          if (kind === 'kill' && payload.boss === 'giant') this.advance(state, 1);
          break;
        case 'fusion':
          if (kind === 'kill' && payload.kind === 'fusion') this.advance(state, 1);
          break;
        case 'seedbloom':
          if (kind === 'bloom') this.advance(state, 1);
          break;
        case 'crumbling':
          if (kind === 'place' && payload.isle) this.advance(state, 1);
          break;
        default:
          break;
      }
    }
  }

  advance(state, amount) {
    if (!this.active.includes(state)) return;
    state.progress = Math.min(state.def.goal, state.progress + amount);
    if (state.progress >= state.def.goal) this.finish(state, true);
  }

  /** End an event: pay or console the player, run cleanup, clear combo if it was the last half. */
  finish(state, success) {
    const i = this.active.indexOf(state);
    if (i < 0) return;
    this.mechanicStop(state);
    this.active.splice(i, 1);
    if (success) {
      this.finished += 1;
      const reward = state.def.reward;
      this.game.rewardChaos(state.def, reward);
      this.game.hud.toast(`OBJECTIVE COMPLETE — ${state.def.name}`, 'good');
    } else {
      this.failed += 1;
      this.game.hud.toast(`${state.def.name} faded. The verse moves on.`, 'warn');
    }
    if (this.active.length === 0) {
      this.comboName = '';
      this.comboColor = '';
      this.gap = 22 + Math.random() * 12;
    }
  }

  /** Director clock: schedule events, count down, tick mechanics. */
  update(dt) {
    if (this.game.mode !== 'play' && this.game.mode !== 'paused') return;
    if (this.game.mode === 'paused') return;
    if (this.active.length === 0) {
      this.gap -= dt;
      if (this.gap <= 0) {
        this.gap = 0;
        this.start(null);
      }
    }
    for (const state of [...this.active]) {
      state.timer -= dt;
      this.mechanicTick(state, dt);
      this.notify('tick', { dt });
      if (state.timer <= 0) this.finish(state, state.progress >= state.def.goal);
    }
  }

  /** --- mechanics, one entry per event --- */

  mechanicStart(state) {
    const id = state.def.id;
    const game = this.game;
    const data = state.data;
    switch (id) {
      case 'meteor':
        data.meteors = 0;
        data.drop = 0;
        break;
      case 'gravity':
        // The full flip, not just the direction flag: reverseGravity lifts
        // terrain, opens the sky rift, rolls the camera and shakes the view.
        // setGravity alone left the event's whole spectacle missing.
        game.gravityFlip.reverseGravity(-1);
        data.drops = 0;
        break;
      case 'tsunami':
        game.setTide(game.world.sea);
        data.target = 35;
        break;
      case 'zombie':
        data.wave = 0;
        data.next = 0;
        break;
      case 'dragon':
        data.dragon = game.spawnDragon();
        break;
      case 'collapse':
        data.next = 0;
        break;
      case 'rift':
        data.portals = [];
        for (let i = 0; i < 3; i += 1) {
          const angle = (i / 3) * Math.PI * 2 + Math.random();
          const pos = { x: game.player.pos.x + Math.cos(angle) * 9, y: game.player.pos.y + 1, z: game.player.pos.z + Math.sin(angle) * 9 };
          pos.y = game.world.surfaceY(pos.x | 0, pos.z | 0) + 1;
          data.portals.push(game.spawnPortal(pos));
        }
        break;
      case 'lavarain':
        data.drop = 0;
        break;
      case 'timefreeze':
        game.setFrozen(true);
        data.crystals = [];
        for (let i = 0; i < 5; i += 1) {
          const pos = { x: Math.round(game.player.pos.x + (Math.random() - 0.5) * 14), z: Math.round(game.player.pos.z + (Math.random() - 0.5) * 14) };
          pos.y = game.world.surfaceY(pos.x, pos.z) + 1;
          game.world.set(pos.x, pos.y, pos.z, BLOCK.FROST);
          game.rebuildAround(pos.x, pos.z);
          data.crystals.push(pos);
        }
        break;
      case 'mutation':
        data.mutated = new Set();
        data.next = 0;
        game.mutateArea(36, data.mutated);
        break;
      case 'alien':
        data.wave = 0;
        data.next = 0;
        break;
      case 'crystalrush':
        data.next = 0;
        break;
      case 'pirate':
        data.next = 0;
        data.chests = [];
        for (let i = 0; i < 4; i += 1) {
          const pos = { x: Math.round(game.player.pos.x + (Math.random() - 0.5) * 16), z: Math.round(game.player.pos.z + (Math.random() - 0.5) * 16) };
          pos.y = game.world.surfaceY(pos.x, pos.z) + 1;
          game.world.set(pos.x, pos.y, pos.z, BLOCK.CACHE);
          game.rebuildAround(pos.x, pos.z);
          data.chests.push(pos);
        }
        break;
      case 'quake':
        game.shake(0.8);
        data.alive = 0;
        data.next = 0;
        break;
      case 'flood':
        data.tide = 24;
        data.dry = 0;
        game.setTide(data.tide);
        break;
      case 'darkness':
        game.setDarkness(0.86);
        data.orbs = [];
        for (let i = 0; i < 5; i += 1) {
          const pos = { x: game.player.pos.x + (Math.random() - 0.5) * 18, y: game.player.pos.y + 1.5, z: game.player.pos.z + (Math.random() - 0.5) * 18 };
          data.orbs.push(game.spawnPickup('light', pos));
        }
        for (let i = 0; i < 3; i += 1) {
          const pos = { x: game.player.pos.x + (Math.random() - 0.5) * 12, z: game.player.pos.z + (Math.random() - 0.5) * 12 };
          game.entities.spawnMob('shade', { x: pos.x, y: game.player.pos.y + 3, z: pos.z });
        }
        break;
      case 'skyrace':
        data.beacons = [];
        for (let i = 0; i < 3; i += 1) {
          const pos = { x: game.player.pos.x + (Math.random() - 0.5) * 26, y: 40 + i * 3, z: game.player.pos.z + (Math.random() - 0.5) * 26 };
          data.beacons.push(game.spawnBeacon(pos));
        }
        break;
      case 'treasurestorm':
        data.next = 0;
        break;
      case 'bossraid':
        data.giant = game.spawnBoss('giant', {
          x: game.player.pos.x + 10, y: game.player.pos.y + 2, z: game.player.pos.z + 10,
        });
        break;
      case 'fusion':
        data.pair = pick(CHAOS_COMBOS).pair;
        data.meteors = 0;
        for (let i = 0; i < 6; i += 1) {
          const pos = { x: game.player.pos.x + (Math.random() - 0.5) * 14, z: game.player.pos.z + (Math.random() - 0.5) * 14 };
          game.entities.spawnMob('fusion', { x: pos.x, y: game.player.pos.y + 1, z: pos.z });
        }
        break;
      case 'seedbloom': {
        // Seeds for every hand: the event hands the player three fresh seeds
        // and plants one demo sprout nearby, so the mechanic is in the world
        // the moment the warning drops.
        game.progress.addBlock(BLOCK.SEED, 3);
        game.hud.toast('Three Seedbloom seeds land in your pack. Plant them (right-click).', 'good');
        const pos = { x: Math.round(game.player.pos.x + 3), z: Math.round(game.player.pos.z + 2) };
        pos.y = game.world.surfaceY(pos.x, pos.z) + 1;
        game.seedbloom.growAt(pos.x, pos.y, pos.z, 1);
        break;
      }
      case 'crumbling': {
        // A fresh isle hangs in the sky ahead of the player, already
        // crumbling at its rim — the bridge outward starts from its edge.
        const p = game.player.pos;
        const cx = Math.round(clamp(p.x + 10, 10, WORLD.sx - 10));
        const cz = Math.round(clamp(p.z - 4, 10, WORLD.sz - 10));
        const cy = Math.round(clamp(p.y + 12, 38, 48));
        data.isle = game.isles.buildIsle(cx, cy, cz, 6);
        game.isles.crumbleEdge(data.isle, 4);
        game.hud.toast('A sky isle surfaces — and it is already falling apart.', 'warn');
        break;
      }
      default:
        break;
    }
  }

  mechanicTick(state, dt) {
    const id = state.def.id;
    const game = this.game;
    const data = state.data;
    switch (id) {
      case 'meteor':
        data.drop -= dt;
        if (data.drop <= 0) {
          data.drop = 1.4;
          data.meteors += 1;
          game.spawnMeteor();
        }
        break;
      case 'gravity':
        data.drops -= dt;
        if (data.drops <= 0 && (data.crystals ?? 0) < 4) {
          data.drops = 2.2;
          data.crystals = (data.crystals ?? 0) + 1;
          const pos = { x: game.player.pos.x + (Math.random() - 0.5) * 16, y: game.player.pos.y + 9, z: game.player.pos.z + (Math.random() - 0.5) * 16 };
          game.spawnPickup('skycrystal', pos);
          game.world.set(Math.round(pos.x), Math.round(pos.y) - 2, Math.round(pos.z), BLOCK.CLOUD);
          game.rebuildAround(pos.x, pos.z);
        }
        break;
      case 'tsunami':
        data.target = Math.min(36, data.target + dt * 0.5);
        game.setTide(data.target);
        if (game.player.pos.y < data.target) game.hurtPlayer(dt * 7, 'the tsunami');
        break;
      case 'zombie':
        data.next -= dt;
        if (data.next <= 0 && game.entities.count('riftling') < 6) {
          data.next = 3.2;
          for (let i = 0; i < 2; i += 1) {
            const angle = Math.random() * Math.PI * 2;
            const pos = { x: game.player.pos.x + Math.cos(angle) * 8, z: game.player.pos.z + Math.sin(angle) * 8 };
            pos.y = game.world.surfaceY(pos.x | 0, pos.z | 0) + 1.1;
            game.entities.spawnMob('riftling', pos);
          }
        }
        break;
      case 'dragon': {
        const dragon = data.dragon;
        if (!dragon || dragon.dead) {
          if (!data.dropped) {
            data.dropped = true;
            game.dropScales(3);
          }
        } else {
          data.breath = (data.breath ?? 0) + dt;
          if (data.breath > 2.4) {
            data.breath = 0;
            game.dragonBreath(dragon);
          }
        }
        break;
      }
      case 'collapse':
        data.next -= dt;
        if (data.next <= 0) {
          data.next = 2.5;
          game.collapseArea();
        }
        break;
      case 'rift':
        for (const portal of data.portals ?? []) {
          if (portal.used) continue;
          const dist = Math.hypot(portal.pos.x - game.player.pos.x, portal.pos.y - game.player.pos.y, portal.pos.z - game.player.pos.z);
          if (dist < 1.9) {
            portal.used = true;
            game.removePortal(portal);
            game.audio.sfx('portal');
            game.flash('You step through the rift. Somewhere else, something notices.', 'rift');
            this.notify('enter', { portal: true });
            const angle = Math.random() * Math.PI * 2;
            game.player.pos.x += Math.cos(angle) * 14;
            game.player.pos.z += Math.sin(angle) * 14;
            game.player.pos.y = game.world.surfaceY(game.player.pos.x | 0, game.player.pos.z | 0) + 2;
          }
        }
        break;
      case 'lavarain':
        data.drop -= dt;
        if (data.drop <= 0) {
          data.drop = 0.8;
          game.spawnLavaDrop();
        }
        break;
      case 'timefreeze':
        break;
      case 'mutation':
        data.next -= dt;
        if (data.next <= 0) {
          data.next = 3.5;
          game.mutateArea(18, data.mutated);
        }
        break;
      case 'alien':
        data.next -= dt;
        if (data.next <= 0 && game.entities.count('alien') < 6) {
          data.next = 2.8;
          const angle = Math.random() * Math.PI * 2;
          game.entities.spawnMob('alien', {
            x: game.player.pos.x + Math.cos(angle) * 10,
            y: game.player.pos.y + 5,
            z: game.player.pos.z + Math.sin(angle) * 10,
          });
        }
        break;
      case 'crystalrush':
        data.next -= dt;
        if (data.next <= 0) {
          data.next = 1.5;
          const pos = { x: game.player.pos.x + (Math.random() - 0.5) * 12, z: game.player.pos.z + (Math.random() - 0.5) * 12 };
          pos.y = game.world.surfaceY(pos.x | 0, pos.z | 0) + 1;
          game.world.set(Math.round(pos.x), Math.round(pos.y), Math.round(pos.z), BLOCK.CRYSTAL);
          game.rebuildAround(pos.x, pos.z);
        }
        break;
      case 'pirate':
        data.next -= dt;
        if (data.next <= 0 && game.entities.count('pirate') < 4) {
          data.next = 4;
          for (let i = 0; i < 2; i += 1) {
            const angle = Math.random() * Math.PI * 2;
            const pos = { x: game.player.pos.x + Math.cos(angle) * 7, z: game.player.pos.z + Math.sin(angle) * 7 };
            pos.y = game.world.surfaceY(pos.x | 0, pos.z | 0) + 1.1;
            game.entities.spawnMob('pirate', pos);
          }
        }
        break;
      case 'quake':
        game.shake(0.45);
        data.next -= dt;
        if (data.next <= 0) {
          data.next = 3.2;
          game.crackGround();
        }
        break;
      case 'flood':
        data.tide = Math.min(40, data.tide + dt * 0.35);
        game.setTide(data.tide);
        if (game.player.pos.y < data.tide) game.hurtPlayer(dt * 5, 'the climbing flood');
        break;
      case 'skyrace':
        for (const beacon of data.beacons ?? []) {
          if (beacon.used) continue;
          const d = Math.hypot(beacon.pos.x - game.player.pos.x, beacon.pos.y - game.player.pos.y, beacon.pos.z - game.player.pos.z);
          if (d < 2) {
            beacon.used = true;
            game.removeBeacon(beacon);
            this.notify('enter', { beacon: true });
          }
        }
        break;
      case 'treasurestorm':
        data.next -= dt;
        if (data.next <= 0) {
          data.next = 2.2;
          game.rainCache();
        }
        break;
      case 'bossraid':
        if (data.giant && data.giant.dead) this.advance(state, state.def.goal);
        break;
      case 'fusion':
        data.meteors -= dt;
        if (data.meteors <= 0) {
          data.meteors = 2.2;
          game.spawnMeteor();
        }
        break;
      default:
        break;
    }
  }

  mechanicStop(state) {
    const game = this.game;
    const id = state.def.id;
    const data = state.data;
    switch (id) {
      case 'gravity':
        // Settle the flip: put the lifted blocks back, close the rift and
        // roll the camera home (reverseGravity(1) also restores gravity).
        game.gravityFlip.reverseGravity(1);
        break;
      case 'tsunami':
      case 'flood':
        game.setTide(-Infinity);
        break;
      case 'timefreeze':
        game.setFrozen(false);
        break;
      case 'darkness':
        game.setDarkness(0);
        break;
      case 'rift':
        for (const portal of data.portals ?? []) game.removePortal(portal);
        break;
      case 'skyrace':
        for (const beacon of data.beacons ?? []) game.removeBeacon(beacon);
        break;
      case 'dragon':
        if (data.dragon && !data.dragon.dead) game.entities.hurt(data.dragon, 99999);
        break;
      case 'quake':
      case 'collapse':
        game.shake(0);
        break;
      case 'crumbling':
        // The isle stops crumbling when the event ends — it stays as terrain,
        // bridge and all, for the player to keep or abandon.
        if (data.isle) game.isles.halt(data.isle);
        break;
      default:
        break;
    }
  }

  /** Everything the HUD needs, in one object. */
  snapshot() {
    const now = this.current();
    return {
      name: this.label(),
      combo: Boolean(this.comboName),
      color: this.comboColor || now?.def.color || '#57e6d8',
      event: now ? now.def : null,
      timer: now ? Math.max(0, now.timer) : 0,
      progress: now ? Math.min(now.def.goal, Math.floor(now.progress)) : 0,
      goal: now?.def.goal ?? 0,
      objective: now?.def.objective ?? 'The dimension is briefly calm',
      upcoming: this.gap > 0 && !now ? Math.max(0, Math.ceil(this.gap)) : 0,
    };
  }
}
