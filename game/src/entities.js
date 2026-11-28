// Every living thing and every loose pickup: region riftlings, the Chaos King, friendly BOT
// companions (always labelled BOT — there are no real players), projectiles, gold shards and
// objective beacons. Enemies walk the voxel surface, chase, strike and drop loot.
import { THREE } from './three.js';
import { BLOCK, BLOCKS } from './config.js';

export const MOBS = {
  riftling: { name: 'Riftling', hp: 32, speed: 2.6, dmg: 8, color: 0x8fe36b, dark: 0x3b6b2a, size: 0.72, fly: false, aggro: 26, xp: 14, drops: [[BLOCK.CRYSTAL, 1]] },
  emberling: { name: 'Emberling', hp: 40, speed: 3.0, dmg: 10, color: 0xff8a3d, dark: 0x7a2a10, size: 0.76, fly: false, aggro: 28, xp: 18, drops: [[BLOCK.EMBER, 1]] },
  sandstalker: { name: 'Sand Stalker', hp: 36, speed: 3.4, dmg: 9, color: 0xdcc578, dark: 0x8a6a30, size: 0.7, fly: false, aggro: 26, xp: 16, drops: [[BLOCK.SAND, 2]] },
  frostwisp: { name: 'Frost Wisp', hp: 26, speed: 3.6, dmg: 7, color: 0xbfe8ff, dark: 0x3a6a8a, size: 0.6, fly: true, aggro: 30, xp: 15, drops: [[BLOCK.SNOW, 2]] },
  crystalwraith: { name: 'Crystal Wraith', hp: 46, speed: 2.4, dmg: 12, color: 0x57e6d8, dark: 0x1a5a58, size: 0.8, fly: true, aggro: 24, xp: 22, drops: [[BLOCK.CRYSTAL, 2]] },
  brute: { name: 'Rift Brute', hp: 95, speed: 2.0, dmg: 17, color: 0xb06a8a, dark: 0x4a2438, size: 1.18, fly: false, aggro: 30, xp: 40, drops: [[BLOCK.STARMETAL, 1]] },
  bot: { name: 'BOT', hp: 120, speed: 4.2, dmg: 7, color: 0x74e6ff, dark: 0x1a4a5a, size: 0.78, fly: false, aggro: 16, xp: 0, drops: [] },
  king: { name: 'THE CHAOS KING', hp: 1100, speed: 2.6, dmg: 22, color: 0xff4f8b, dark: 0x3a1020, size: 2.6, fly: false, aggro: 80, xp: 500, drops: [[BLOCK.STARMETAL, 4], [BLOCK.GOLD, 6]] },
};

function box(w, h, d, color, x, y, z, emissive = 0x000000) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshLambertMaterial({ color, emissive, emissiveIntensity: 1 }),
  );
  mesh.position.set(x, y, z);
  return mesh;
}

function buildBody(def) {
  const group = new THREE.Group();
  const s = def.size;
  // A stumpy voxel body: legs, torso, head, and two glowing eyes.
  const legColor = def.dark;
  group.add(box(0.24 * s, 0.55 * s, 0.24 * s, legColor, -0.16 * s, 0.28 * s, 0));
  group.add(box(0.24 * s, 0.55 * s, 0.24 * s, legColor, 0.16 * s, 0.28 * s, 0));
  group.add(box(0.72 * s, 0.7 * s, 0.42 * s, def.color, 0, 0.85 * s, 0));
  group.add(box(0.5 * s, 0.46 * s, 0.46 * s, def.color, 0, 1.42 * s, 0));
  group.add(box(0.09 * s, 0.1 * s, 0.06 * s, 0xfff6c0, -0.12 * s, 1.48 * s, 0.24 * s, 0xffaa00));
  group.add(box(0.09 * s, 0.1 * s, 0.06 * s, 0xfff6c0, 0.12 * s, 1.48 * s, 0.24 * s, 0xffaa00));
  return group;
}

function buildKingBody() {
  const group = new THREE.Group();
  // Legs, a layered torso with a burning core, shoulders and arms, a horned head and a crown.
  group.add(box(0.8, 2.2, 0.8, 0x2a1020, -0.6, 1.1, 0));
  group.add(box(0.8, 2.2, 0.8, 0x2a1020, 0.6, 1.1, 0));
  group.add(box(2.2, 0.7, 1.5, 0xb01840, 0, 2.4, 0, 0x5a0020));
  group.add(box(2.6, 1.5, 1.6, 0xff4f8b, 0, 3.5, 0, 0x5a0020));
  group.add(box(1.9, 0.5, 1.3, 0xffd166, 0, 4.35, 0, 0x8a5a00));
  group.add(box(1.1, 1.1, 0.35, 0x57e6d8, 0, 3.5, 0.85, 0x1a8a80));
  group.add(box(0.7, 2.0, 0.7, 0x2a1020, -1.6, 3.2, 0));
  group.add(box(0.7, 2.0, 0.7, 0x2a1020, 1.6, 3.2, 0));
  group.add(box(0.9, 0.9, 0.9, 0xff4f8b, -1.6, 2.0, 0.2, 0x5a0020));
  group.add(box(0.9, 0.9, 0.9, 0xff4f8b, 1.6, 2.0, 0.2, 0x5a0020));
  group.add(box(1.4, 1.2, 1.3, 0x2a1020, 0, 5.2, 0));
  group.add(box(0.30, 0.26, 0.12, 0xffe066, -0.34, 5.3, 0.66, 0xff9900));
  group.add(box(0.30, 0.26, 0.12, 0xffe066, 0.34, 5.3, 0.66, 0xff9900));
  // A crown of three gold shards, and two horns.
  group.add(box(0.22, 1.0, 0.22, 0xffd166, -0.62, 6.3, 0, 0x8a5a00));
  group.add(box(0.22, 1.0, 0.22, 0xffd166, 0.62, 6.3, 0, 0x8a5a00));
  group.add(box(0.5, 0.55, 0.5, 0xffd166, 0, 6.5, 0, 0x8a5a00));
  group.add(box(0.45, 0.45, 0.45, 0x57e6d8, 0, 7.15, 0, 0x1a8a80));
  for (let i = 0; i < 4; i += 1) {
    const shard = box(0.34, 0.34, 0.34, i % 2 ? 0xffd166 : 0x57e6d8, (i - 1.5) * 1.1, 4.9 + (i % 2) * 0.35, -0.95, 0x6a4a00);
    group.add(shard);
  }
  return group;
}

export class Entities {
  constructor(view) {
    this.view = view;
    this.world = null;
    this.list = [];
    this.projectiles = [];
    this.pickups = [];
    this.group = new THREE.Group();
    view.scene.add(this.group);
    this.boss = null;
  }

  setWorld(world) {
    this.clear();
    this.world = world;
  }

  clear() {
    for (const entity of this.list) this.group.remove(entity.mesh);
    for (const p of this.projectiles) this.group.remove(p.mesh);
    for (const p of this.pickups) this.group.remove(p.mesh);
    this.list = [];
    this.projectiles = [];
    this.pickups = [];
    this.boss = null;
    this.group.clear();
  }

  spawn(kind, x, y, z, opts = {}) {
    const def = MOBS[kind];
    const isKing = kind === 'king';
    const mesh = isKing ? buildKingBody() : buildBody(def);
    if (kind === 'bot') {
      const label = this.view.makeLabel(opts.name ?? 'BOT', '#74e6ff', 0.95);
      label.position.set(0, 1.5, 0);
      mesh.add(label);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.06, 6, 16), new THREE.MeshBasicMaterial({ color: 0x74e6ff }));
      halo.rotation.x = Math.PI / 2;
      halo.position.y = 1.9;
      mesh.add(halo);
    }
    mesh.position.set(x, y, z);
    this.group.add(mesh);
    const entity = {
      kind, def, mesh,
      pos: new THREE.Vector3(x, y, z),
      vel: new THREE.Vector3(),
      hp: opts.hp ?? def.hp,
      maxHp: opts.hp ?? def.hp,
      hostile: kind !== 'bot',
      alive: true,
      attackTimer: 0,
      hurtFlash: 0,
      name: opts.name ?? def.name,
      phase: 0,
      wanderAngle: Math.random() * Math.PI * 2,
      isBoss: isKing,
      label: opts.name ?? def.name,
    };
    if (isKing) {
      this.boss = entity;
      entity.note = 'He is awake. Every crater is his.';
    }
    this.list.push(entity);
    return entity;
  }

  spawnProjectile(origin, direction, { speed = 26, dmg = 20, color = 0xffb347, life = 2.6, fromPlayer = true, radius = 0.18 } = {}) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 8, 6), new THREE.MeshBasicMaterial({ color, toneMapped: false }));
    mesh.position.copy(origin);
    this.group.add(mesh);
    this.projectiles.push({ mesh, pos: origin.clone(), vel: direction.clone().multiplyScalar(speed), life, dmg, fromPlayer });
  }

  spawnPickup(id, x, y, z, count = 1) {
    const color = BLOCKS[id]?.color ?? '#ffd166';
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.32), new THREE.MeshBasicMaterial({ color, toneMapped: false }));
    mesh.position.set(x, y, z);
    mesh.userData.baseY = y;
    this.group.add(mesh);
    this.pickups.push({ mesh, id, count, life: 40, bob: Math.random() * 6 });
  }

  remove(entity) {
    entity.alive = false;
    this.group.remove(entity.mesh);
    if (this.boss === entity) this.boss = null;
  }

  hurt(entity, amount, fromPlayer = true) {
    if (!entity.alive) return false;
    entity.hp -= amount;
    entity.hurtFlash = 0.16;
    if (entity.hp <= 0) {
      entity.alive = false;
      this.group.remove(entity.mesh);
      if (this.boss === entity) this.boss = null;
      return true;
    }
    if (fromPlayer && entity.hostile) entity.attackTimer = Math.max(entity.attackTimer, 0.2);
    return false;
  }

  /** The nearest hostile the player is facing within range, or null. */
  targetInFront(player, range = 3.8) {
    const eye = player.eye;
    const look = player.look();
    let best = null;
    let bestDist = range;
    for (const entity of this.list) {
      if (!entity.alive || !entity.hostile) continue;
      const centre = new THREE.Vector3(entity.pos.x, entity.pos.y + entity.def.size * 0.9, entity.pos.z);
      const to = centre.clone().sub(eye);
      const dist = to.length();
      if (dist > range + entity.def.size) continue;
      const dot = to.normalize().dot(look);
      if (dot < 0.55) continue;
      if (dist < bestDist) {
        bestDist = dist;
        best = entity;
      }
    }
    return best;
  }

  update(dt, player, game) {
    if (!this.world) return;
    for (const entity of this.list) {
      if (!entity.alive) continue;
      entity.attackTimer = Math.max(0, entity.attackTimer - dt);
      entity.hurtFlash = Math.max(0, entity.hurtFlash - dt);
      const target = entity.hostile ? player.pos : this.nearestEnemy(entity);
      const distTarget = target ? entity.pos.distanceTo(target) : 999;
      const def = entity.def;
      if (entity.hostile && distTarget < def.aggro) {
        this.chase(entity, player.pos, dt, game);
        if (distTarget < 2.0 + def.size && entity.attackTimer <= 0) {
          entity.attackTimer = entity.isBoss ? 1.15 : 1.3;
          player.damage(def.dmg, entity.kind);
          if (entity.isBoss) {
            this.projectileFan(entity, player, game, 5);
            game.audio.play('boss');
          } else {
            game.audio.play('hit');
          }
          game.onPlayerHurt(def.dmg);
        }
      } else if (entity.kind === 'bot' && !entity.trialBot && target && distTarget < 16) {
        this.chase(entity, target.pos, dt, game);
        if (distTarget < 2.4 && entity.attackTimer <= 0) {
          entity.attackTimer = 0.9;
          this.hurt(target, def.dmg);
          game.audio.play('hit');
          game.view.spawnBurst(target.pos.x, target.pos.y + 1, target.pos.z, '#9fffc0', 6, 3);
        }
      } else if (entity.kind === 'bot' && !entity.trialBot) {
        entity.wanderAngle += (Math.random() - 0.5) * dt * 2;
        const home = player.pos;
        if (entity.pos.distanceTo(home) > 7) {
          this.chase(entity, home, dt, game);
        } else {
          const wx = Math.cos(entity.wanderAngle) * 0.6;
          const wz = Math.sin(entity.wanderAngle) * 0.6;
          this.move(entity, wx, wz, dt, entity.def.speed * 0.35);
        }
      }
      if (entity.isBoss) this.bossPhase(entity, player, game, dt);
      this.physics(entity, dt);
      if (entity.hp > 0 && entity.hurtFlash > 0) {
        entity.mesh.scale.setScalar(1 + entity.hurtFlash * 0.6);
      } else {
        entity.mesh.scale.setScalar(1);
      }
      entity.mesh.position.copy(entity.pos);
      if (entity.hostile) {
        entity.mesh.rotation.y = Math.atan2(player.pos.x - entity.pos.x, player.pos.z - entity.pos.z);
      } else if (!entity.trialBot) {
        entity.mesh.rotation.y = Math.atan2(player.pos.x - entity.pos.x, player.pos.z - entity.pos.z);
      }
    }

    // Projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i -= 1) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);
      let dead = p.life <= 0;
      if (this.world.isSolid(Math.floor(p.pos.x), Math.floor(p.pos.y), Math.floor(p.pos.z))) {
        dead = true;
        this.view.spawnBurst(p.pos.x, p.pos.y, p.pos.z, '#ffb347', 7, 3);
      }
      if (!dead) {
        if (p.fromPlayer) {
          for (const entity of this.list) {
            if (!entity.alive || !entity.hostile) continue;
            if (p.pos.distanceTo(new THREE.Vector3(entity.pos.x, entity.pos.y + 1, entity.pos.z)) < 1 + entity.def.size) {
              this.hurt(entity, p.dmg);
              this.view.spawnBurst(p.pos.x, p.pos.y, p.pos.z, '#ffd166', 9, 4);
              dead = true;
              break;
            }
          }
        } else if (p.pos.distanceTo(player.eye) < 1.1) {
          player.damage(p.dmg, 'chaos');
          game.onPlayerHurt(p.dmg);
          dead = true;
        }
      }
      if (dead) {
        this.group.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }

    // Pickups drift to the player.
    for (let i = this.pickups.length - 1; i >= 0; i -= 1) {
      const item = this.pickups[i];
      item.life -= dt;
      item.bob += dt * 3;
      item.mesh.position.y = (item.mesh.userData.baseY ?? 0) + Math.sin(item.bob) * 0.18;
      item.mesh.rotation.y += dt * 2;
      const toPlayer = player.eye.clone().sub(item.mesh.position);
      if (toPlayer.length() < 2.6) {
        item.mesh.position.addScaledVector(toPlayer.normalize(), dt * 7);
      }
      if (toPlayer.length() < 1.2) {
        game.collectPickup(item.id, item.count);
        this.group.remove(item.mesh);
        this.pickups.splice(i, 1);
        continue;
      }
      if (item.life <= 0) {
        this.group.remove(item.mesh);
        this.pickups.splice(i, 1);
      }
    }
  }

  nearestEnemy(bot) {
    let best = null;
    let bestD = 18;
    for (const other of this.list) {
      if (!other.alive || !other.hostile) continue;
      const d = other.pos.distanceTo(bot.pos);
      if (d < bestD) {
        bestD = d;
        best = other;
      }
    }
    return best;
  }

  move(entity, dx, dz, dt, speed) {
    const len = Math.hypot(dx, dz) || 1;
    const vx = (dx / len) * speed * dt;
    const vz = (dz / len) * speed * dt;
    const feetY = Math.floor(entity.pos.y);
    const tryMove = (nx, nz) => {
      const testY = Math.floor(entity.pos.y);
      if (!this.world.isSolid(Math.floor(nx), testY, Math.floor(nz)) &&
          !this.world.isSolid(Math.floor(nx), testY + 1, Math.floor(nz))) {
        entity.pos.x = nx;
        entity.pos.z = nz;
        return true;
      }
      if (!this.world.isSolid(Math.floor(nx), testY + 1, Math.floor(nz)) &&
          !this.world.isSolid(Math.floor(nx), testY + 2, Math.floor(nz))) {
        entity.pos.x = nx;
        entity.pos.z = nz;
        entity.pos.y += 1;
        return true;
      }
      return false;
    };
    if (!tryMove(entity.pos.x + vx, entity.pos.z + vz)) {
      // Slide along the blocked axis.
      if (!tryMove(entity.pos.x + vx, entity.pos.z)) tryMove(entity.pos.x, entity.pos.z + vz);
    }
    void feetY;
  }

  chase(entity, target, dt, game) {
    const dx = target.x - entity.pos.x;
    const dz = target.z - entity.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 1.1) return;
    if (entity.def.fly) {
      entity.pos.y += (target.y + 1 - entity.pos.y) * Math.min(1, dt * 2);
    }
    this.move(entity, dx, dz, dt, entity.def.speed);
    if (Math.random() < dt * 0.8 && !entity.def.fly) {
      game.audio.play('step');
    }
  }

  physics(entity, dt) {
    if (entity.def.fly && !entity.isBoss) return;
    const below = this.world.get(Math.floor(entity.pos.x), Math.floor(entity.pos.y - 0.1), Math.floor(entity.pos.z));
    if (!BLOCKS[below].solid) {
      entity.pos.y -= 9 * dt;
    } else {
      entity.pos.y = Math.floor(entity.pos.y) + 1;
    }
  }

  bossPhase(entity, player, game, dt) {
    const frac = entity.hp / entity.maxHp;
    if (frac < 0.66 && entity.phase === 0) {
      entity.phase = 1;
      entity.note = 'He calls the riftlings.';
      for (let i = 0; i < 3; i += 1) {
        const a = (i / 3) * Math.PI * 2;
        this.spawn('riftling', entity.pos.x + Math.cos(a) * 3, entity.pos.y + 1, entity.pos.z + Math.sin(a) * 3);
      }
      game.audio.play('chaos');
      game.hud.toast('The Chaos King splits the ground — riftlings pour out.', 'chaos');
    }
    if (frac < 0.33 && entity.phase === 1) {
      entity.phase = 2;
      entity.note = 'Enraged. The sky answers him.';
      game.chaos.summonMeteors(player.pos, 6, true);
      game.audio.play('chaos');
      game.hud.toast('The Chaos King is enraged!', 'chaos');
    }
    if (entity.phase >= 1) {
      entity.mesh.position.y = entity.pos.y + Math.sin(performance.now() * 0.002) * 0.05;
      void dt;
      void player;
    }
  }

  projectileFan(entity, player, game, count) {
    const origin = new THREE.Vector3(entity.pos.x, entity.pos.y + 4, entity.pos.z);
    const base = player.eye.clone().sub(origin).normalize();
    for (let i = 0; i < count; i += 1) {
      const angle = (i - (count - 1) / 2) * 0.16;
      const dir = base.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
      this.spawnProjectile(origin, dir, { speed: 14, dmg: 12, color: 0xff4f8b, fromPlayer: false, life: 4 });
    }
    void game;
  }

  countHostile() {
    return this.list.filter((e) => e.alive && e.hostile).length;
  }
}
