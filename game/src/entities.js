// Mobs, bosses, their projectiles and the friendly BOT companions.
// Every creature is a little group of boxes, animated in code — no models to load.

import { BOSSES, BLOCK } from './config.js';
import { clamp } from './rng.js';

let nextId = 1;

/** One box on a creature: size, colour, offset and an optional name for animation. */
function part(THREE, group, w, h, d, color, x, y, z, name = '') {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.12 }),
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = false;
  if (name) mesh.name = name;
  group.add(mesh);
  return mesh;
}

/** The silhouette of each kind of creature. Returns a THREE.Group. */
function buildBody(THREE, kind, color, scale = 1) {
  const g = new THREE.Group();
  const dark = '#1d2030';
  const glow = new THREE.MeshBasicMaterial({ color: '#ffe9a8' });
  if (kind === 'riftling' || kind === 'zombie') {
    part(THREE, g, 0.5, 0.72, 0.34, color, 0, 0.36, 0);
    part(THREE, g, 0.44, 0.42, 0.4, color, 0, 0.98, 0);
    part(THREE, g, 0.16, 0.16, 0.08, '#0f1420', -0.1, 1.02, 0.21);
    part(THREE, g, 0.16, 0.16, 0.08, '#0f1420', 0.1, 1.02, 0.21);
    part(THREE, g, 0.14, 0.62, 0.14, color, -0.32, 0.4, 0, 'armL');
    part(THREE, g, 0.14, 0.62, 0.14, color, 0.32, 0.4, 0, 'armR');
    part(THREE, g, 0.16, 0.58, 0.16, color, -0.14, -0.18, 0);
    part(THREE, g, 0.16, 0.58, 0.16, color, 0.14, -0.18, 0);
  } else if (kind === 'alien') {
    part(THREE, g, 0.56, 0.5, 0.36, color, 0, 0.38, 0);
    part(THREE, g, 0.66, 0.46, 0.5, color, 0, 0.86, 0);
    part(THREE, g, 0.18, 0.24, 0.1, dark, -0.16, 0.9, 0.26);
    part(THREE, g, 0.18, 0.24, 0.1, dark, 0.16, 0.9, 0.26);
    part(THREE, g, 0.08, 0.08, 0.04, '#eaffb0', -0.16, 0.9, 0.32);
    part(THREE, g, 0.08, 0.08, 0.04, '#eaffb0', 0.16, 0.9, 0.32);
    part(THREE, g, 0.1, 0.56, 0.1, color, -0.4, 0.3, 0);
    part(THREE, g, 0.1, 0.56, 0.1, color, 0.4, 0.3, 0);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.05, 6, 18), new THREE.MeshBasicMaterial({ color: '#baffd0' }));
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 1.22;
    g.add(halo);
    g.userData.halo = halo;
  } else if (kind === 'shade' || kind === 'wraith') {
    const body = part(THREE, g, 0.52, 0.9, 0.4, '#2a1d4a', 0, 0.5, 0);
    body.material.transparent = true;
    body.material.opacity = 0.82;
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.06), glow);
    eyeL.position.set(-0.13, 0.66, 0.22);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.13;
    g.add(eyeL, eyeR);
    part(THREE, g, 0.7, 0.14, 0.7, '#3a2a66', 0, 1.02, 0);
  } else if (kind === 'pirate') {
    part(THREE, g, 0.5, 0.7, 0.34, '#d8cbb2', 0, 0.42, 0);
    part(THREE, g, 0.46, 0.4, 0.4, '#d8cbb2', 0, 1.02, 0);
    part(THREE, g, 0.68, 0.12, 0.68, '#7a2f3a', 0, 1.24, 0);
    part(THREE, g, 0.1, 0.1, 0.06, '#0f1420', -0.11, 1.04, 0.22);
    part(THREE, g, 0.1, 0.1, 0.06, '#0f1420', 0.11, 1.04, 0.22);
    part(THREE, g, 0.46, 0.1, 0.1, '#e8b04a', -0.46, 0.66, 0);
  } else if (kind === 'dragon') {
    const body = part(THREE, g, 0.9, 0.7, 1.5, color, 0, 0.5, 0);
    body.name = 'body';
    part(THREE, g, 0.6, 0.55, 0.7, color, 0, 0.62, -1.0, 'head');
    part(THREE, g, 0.5, 0.18, 0.5, '#3a1218', 0, 0.4, -1.35, 'jaw');
    part(THREE, g, 0.14, 0.14, 0.14, '#ffe066', -0.2, 0.78, -1.28);
    part(THREE, g, 0.14, 0.14, 0.14, '#ffe066', 0.2, 0.78, -1.28);
    const wingL = part(THREE, g, 1.7, 0.08, 0.9, color, -0.95, 0.78, 0.2, 'wingL');
    const wingR = part(THREE, g, 1.7, 0.08, 0.9, color, 0.95, 0.78, 0.2, 'wingR');
    wingL.rotation.z = 0.25;
    wingR.rotation.z = -0.25;
    part(THREE, g, 0.3, 0.3, 1.2, color, 0, 0.5, 1.3, 'tail');
    part(THREE, g, 0.16, 0.3, 0.16, color, -0.32, 0.05, -0.5);
    part(THREE, g, 0.16, 0.3, 0.16, color, 0.32, 0.05, -0.5);
    g.userData.wings = [wingL, wingR];
    g.userData.tail = g.children.find((c) => c.name === 'tail');
  } else if (kind === 'giant') {
    part(THREE, g, 1.6, 2.2, 1.1, color, 0, 1.2, 0);
    part(THREE, g, 1.1, 1.0, 1.0, color, 0, 2.75, 0);
    part(THREE, g, 0.18, 0.18, 0.1, '#ffdd66', -0.25, 2.85, 0.5);
    part(THREE, g, 0.18, 0.18, 0.1, '#ffdd66', 0.25, 2.85, 0.5);
    part(THREE, g, 0.4, 1.8, 0.4, color, -1.05, 1.3, 0, 'armL');
    part(THREE, g, 0.4, 1.8, 0.4, color, 1.05, 1.3, 0, 'armR');
    part(THREE, g, 0.45, 1.4, 0.5, color, -0.45, 0.2, 0);
    part(THREE, g, 0.45, 1.4, 0.5, color, 0.45, 0.2, 0);
  } else if (kind === 'titan') {
    part(THREE, g, 2.2, 2.6, 1.4, '#2a1d4a', 0, 1.5, 0);
    part(THREE, g, 1.5, 1.3, 1.2, '#3c2a68', 0, 3.2, 0);
    part(THREE, g, 0.3, 0.2, 0.1, '#c084fc', -0.35, 3.3, 0.62);
    part(THREE, g, 0.3, 0.2, 0.1, '#c084fc', 0.35, 3.3, 0.62);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.16, 8, 30), new THREE.MeshBasicMaterial({ color: '#9d7bff' }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.7;
    g.add(ring);
    g.userData.halo = ring;
  } else if (kind === 'golem') {
    part(THREE, g, 1.8, 2.0, 1.3, color, 0, 1.2, 0);
    part(THREE, g, 1.2, 0.9, 1.0, '#8a7a5a', 0, 2.5, 0);
    part(THREE, g, 0.55, 1.6, 0.55, color, -1.2, 1.2, 0);
    part(THREE, g, 0.55, 1.6, 0.55, color, 1.2, 1.2, 0);
    part(THREE, g, 0.2, 0.2, 0.1, '#57e6d8', -0.25, 2.6, 0.5);
    part(THREE, g, 0.2, 0.2, 0.1, '#57e6d8', 0.25, 2.6, 0.5);
    part(THREE, g, 0.8, 0.4, 0.8, '#57e6d8', 0, 2.9, 0);
  } else if (kind === 'serpent') {
    const body = part(THREE, g, 0.9, 0.9, 0.9, color, 0, 1, 0);
    body.name = 'body';
    for (let i = 1; i <= 6; i += 1) {
      part(THREE, g, 0.75 - i * 0.07, 0.75 - i * 0.07, 0.75, i % 2 ? '#5fb6e8' : color, 0, 1, i * 0.9, 'seg');
    }
    part(THREE, g, 0.8, 0.7, 0.8, color, 0, 1.15, -0.8, 'head');
    part(THREE, g, 0.14, 0.14, 0.1, '#eaffb0', -0.2, 1.25, -1.18);
    part(THREE, g, 0.14, 0.14, 0.1, '#eaffb0', 0.2, 1.25, -1.18);
  } else if (kind === 'beast') {
    part(THREE, g, 1.2, 0.9, 1.9, color, 0, 0.7, 0);
    part(THREE, g, 0.8, 0.7, 0.8, color, 0, 0.9, -1.1);
    part(THREE, g, 0.18, 0.12, 0.08, '#c084fc', -0.2, 1.0, -1.46);
    part(THREE, g, 0.18, 0.12, 0.08, '#c084fc', 0.2, 1.0, -1.46);
    part(THREE, g, 0.25, 0.8, 0.25, color, -0.45, 0.1, -0.6);
    part(THREE, g, 0.25, 0.8, 0.25, color, 0.45, 0.1, -0.6);
    part(THREE, g, 0.25, 0.8, 0.25, color, -0.45, 0.1, 0.6);
    part(THREE, g, 0.25, 0.8, 0.25, color, 0.45, 0.1, 0.6);
    part(THREE, g, 0.25, 0.9, 0.25, color, -0.5, 1.0, -1.1, 'earL');
    part(THREE, g, 0.25, 0.9, 0.25, color, 0.5, 1.0, -1.1, 'earR');
  } else if (kind === 'king') {
    part(THREE, g, 1.5, 2.1, 1.0, '#2a1030', 0, 1.2, 0);
    part(THREE, g, 1.0, 1.0, 0.9, color, 0, 2.7, 0);
    part(THREE, g, 0.2, 0.16, 0.1, '#ffe066', -0.22, 2.8, 0.47);
    part(THREE, g, 0.2, 0.16, 0.1, '#ffe066', 0.22, 2.8, 0.47);
    part(THREE, g, 1.5, 0.22, 1.0, '#ffd166', 0, 3.35, 0);
    for (let i = -2; i <= 2; i += 1) part(THREE, g, 0.14, 0.4 + Math.abs(i) * -0.08, 0.14, '#ffd166', i * 0.28, 3.6, 0);
    const wingL = part(THREE, g, 2.4, 0.1, 1.4, '#7a2f8a', -1.4, 2.2, 0.3, 'wingL');
    const wingR = part(THREE, g, 2.4, 0.1, 1.4, '#7a2f8a', 1.4, 2.2, 0.3, 'wingR');
    wingL.rotation.z = 0.4;
    wingR.rotation.z = -0.4;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.12, 8, 32), new THREE.MeshBasicMaterial({ color: '#ff4dd2' }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.9;
    g.add(ring);
    g.userData.halo = ring;
    g.userData.wings = [wingL, wingR];
  } else if (kind === 'companion') {
    part(THREE, g, 0.5, 0.7, 0.3, color, 0, 0.45, 0);
    part(THREE, g, 0.44, 0.4, 0.4, '#e8c9a0', 0, 1.02, 0);
    part(THREE, g, 0.12, 0.5, 0.12, color, -0.32, 0.45, 0);
    part(THREE, g, 0.12, 0.5, 0.12, color, 0.32, 0.45, 0);
    part(THREE, g, 0.14, 0.5, 0.14, '#33405a', -0.13, -0.06, 0);
    part(THREE, g, 0.14, 0.5, 0.14, '#33405a', 0.13, -0.06, 0);
    part(THREE, g, 0.46, 0.1, 0.46, '#ffd166', 0, 1.3, 0);
  } else {
    part(THREE, g, 0.5, 0.9, 0.4, color, 0, 0.45, 0);
  }
  g.scale.setScalar(scale);
  return g;
}

/** One living thing. */
export class Entity {
  constructor(kind, pos, opts = {}) {
    this.id = nextId++;
    this.kind = kind;
    this.pos = { x: pos.x, y: pos.y, z: pos.z };
    this.vel = { x: 0, y: 0, z: 0 };
    this.maxHp = opts.hp ?? 60;
    this.hp = this.maxHp;
    this.speed = opts.speed ?? 2.2;
    this.damage = opts.damage ?? 8;
    this.radius = opts.radius ?? 0.7;
    this.flying = opts.flying ?? false;
    this.hostile = opts.hostile ?? true;
    this.color = opts.color ?? '#8fe36b';
    this.scale = opts.scale ?? 1;
    this.attackEvery = opts.attackEvery ?? 1.2;
    this.attackTimer = 0.6 + Math.random();
    this.drop = opts.drop ?? null;
    this.boss = opts.boss ?? null;
    this.name = opts.name ?? kind;
    this.age = 0;
    this.mesh = null;
    this.dead = false;
    this.phase = 1;
    this.hoverPhase = Math.random() * Math.PI * 2;
  }
}

/** All creatures in the dimension, with their render meshes. */
export class Entities {
  constructor(THREE, world, scene) {
    this.THREE = THREE;
    this.world = world;
    this.scene = scene;
    this.list = [];
    this.projectiles = [];
    this.companions = [];
    this.game = null;
  }

  clear() {
    for (const e of this.list) this.scene.remove(e.mesh);
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    this.list = [];
    this.projectiles = [];
    this.companions = [];
  }

  alive() {
    return this.list.filter((e) => !e.dead);
  }

  count(kind) {
    return this.list.filter((e) => !e.dead && e.kind === kind).length;
  }

  hostiles() {
    return this.list.filter((e) => !e.dead && e.hostile);
  }

  spawn(kind, pos, opts = {}) {
    const entity = new Entity(kind, pos, opts);
    const body = buildBody(this.THREE, kind, entity.color, entity.scale);
    const group = new this.THREE.Group();
    group.add(body);
    if (opts.label) {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 48;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = 'rgba(10,10,20,0.65)';
      ctx.fillRect(0, 6, 256, 34);
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 22px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(opts.label, 128, 32);
      const texture = new this.THREE.CanvasTexture(canvas);
      const sprite = new this.THREE.Sprite(new this.THREE.SpriteMaterial({ map: texture, depthTest: false }));
      sprite.scale.set(2.6, 0.5, 1);
      sprite.position.y = 2.4 * entity.scale;
      group.add(sprite);
    }
    group.position.set(pos.x, pos.y, pos.z);
    this.scene.add(group);
    entity.mesh = group;
    entity.body = body;
    this.list.push(entity);
    if (kind === 'companion') this.companions.push(entity);
    return entity;
  }

  /** A boss from config.BOSSES, or the raid giant. */
  spawnBoss(id, pos) {
    const def = BOSSES.find((b) => b.id === id);
    const isKing = id === 'king';
    const boss = this.spawn(isKing ? 'king' : def?.style ?? 'giant', pos, {
      hp: def?.hp ?? 380,
      color: def?.color ?? '#ff4d6d',
      scale: def?.scale ?? 1.6,
      speed: id === 'king' ? 1.6 : 1.2,
      damage: isKing ? 22 : 14,
      flying: id === 'serpent' || id === 'dragon' || id === 'void' || id === 'king',
      radius: 1.9,
      boss: def ? { ...def } : { id: 'giant', name: 'RIFT GIANT', hp: 380, color: '#ff4d6d', bounty: 400 },
      label: def?.name ?? 'RIFT GIANT',
      attackEvery: 3,
    });
    boss.maxHp = def?.hp ?? 380;
    boss.hp = boss.maxHp;
    return boss;
  }

  /** A hostile humanoid or flyer with the defaults for its kind. */
  spawnMob(kind, pos) {
    const defaults = {
      riftling: { hp: 45, speed: 2.4, damage: 7, color: '#6fd35a', scale: 1 },
      zombie: { hp: 60, speed: 1.9, damage: 9, color: '#7fbf5a', scale: 1.1 },
      alien: { hp: 50, speed: 3.1, damage: 8, color: '#7dff9e', flying: true, scale: 1.05 },
      shade: { hp: 55, speed: 3.4, damage: 10, color: '#7b5cff', flying: true, scale: 1.1 },
      pirate: { hp: 65, speed: 2.5, damage: 9, color: '#d8cbb2', scale: 1.05 },
      fusion: { hp: 90, speed: 2.8, damage: 12, color: '#ff8ad4', scale: 1.2 },
    }[kind] ?? {};
    return this.spawn(kind, pos, { ...defaults, hostile: true, drop: BLOCK.CRYSTAL });
  }

  /** Damage an entity; true when this blow kills it. */
  hurt(entity, amount) {
    if (!entity || entity.dead) return false;
    entity.hp -= amount;
    if (entity.hp <= 0) {
      entity.dead = true;
      this.scene.remove(entity.mesh);
      return true;
    }
    return false;
  }

  /** The nearest living hostile to a point, or null. */
  nearestHostile(pos, maxDistance = 30) {
    let best = null;
    let bestD = maxDistance;
    for (const e of this.hostiles()) {
      const d = Math.hypot(e.pos.x - pos.x, e.pos.y - pos.y, e.pos.z - pos.z);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  /** A projectile that homes on the player's current position. */
  shoot(from, to, color = '#ff8a3d', damage = 9, speed = 11) {
    const mesh = new this.THREE.Mesh(
      new this.THREE.SphereGeometry(0.22, 8, 6),
      new this.THREE.MeshBasicMaterial({ color }),
    );
    mesh.position.set(from.x, from.y, from.z);
    this.scene.add(mesh);
    const dir = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
    const len = Math.hypot(dir.x, dir.y, dir.z) || 1;
    this.projectiles.push({
      mesh,
      pos: { ...from },
      vel: { x: (dir.x / len) * speed, y: (dir.y / len) * speed, z: (dir.z / len) * speed },
      damage,
      life: 2.6,
    });
  }

  /** Follow the player and swing, or hover and shoot. */
  chase(entity, player, dt, game) {
    const dx = player.pos.x - entity.pos.x;
    const dz = player.pos.z - entity.pos.z;
    const dy = player.pos.y + 1 - entity.pos.y;
    const dist = Math.hypot(dx, dz);
    if (!entity.flying) {
      if (dist > 1.35) {
        const nx = entity.pos.x + (dx / dist) * entity.speed * dt;
        const nz = entity.pos.z + (dz / dist) * entity.speed * dt;
        const surface = this.world.surfaceY(Math.floor(nx), Math.floor(nz)) + 1.02;
        if (Math.abs(surface - entity.pos.y) < 2.4) {
          entity.pos.x = nx;
          entity.pos.z = nz;
          entity.pos.y = surface;
        }
      }
      entity.attackTimer -= dt;
      if (dist < 1.9 && Math.abs(dy) < 2 && entity.attackTimer <= 0) {
        entity.attackTimer = entity.attackEvery;
        game.hurtPlayer(entity.damage, entity.name);
      }
    } else {
      entity.hoverPhase += dt * 2;
      const targetY = player.pos.y + 2.4 + Math.sin(entity.hoverPhase) * 0.6;
      const ax = dx / (dist || 1);
      const az = dz / (dist || 1);
      entity.pos.x += ax * entity.speed * dt;
      entity.pos.z += az * entity.speed * dt;
      entity.pos.y += clamp(targetY - entity.pos.y, -3, 3) * dt;
      entity.attackTimer -= dt;
      if (dist < 17 && entity.attackTimer <= 0) {
        entity.attackTimer = entity.attackEvery;
        const from = { x: entity.pos.x, y: entity.pos.y + 0.9, z: entity.pos.z };
        this.shoot(from, { x: player.pos.x, y: player.pos.y + 1, z: player.pos.z }, entity.color, entity.damage);
      }
    }
    if (!entity.flying && entity.pos.y < -4) entity.pos.y = this.world.surfaceY(entity.pos.x | 0, entity.pos.z | 0) + 1;
  }

  /** The boss pattern: move, then hand its special to the game. */
  bossTurn(entity, player, dt, game) {
    const dx = player.pos.x - entity.pos.x;
    const dz = player.pos.z - entity.pos.z;
    const dist = Math.hypot(dx, dz) || 1;
    entity.attackTimer -= dt;
    const keep = entity.boss.attack === 'quake' ? 2.5 : 6;
    let drive = dist > keep ? 1 : -0.4;
    if (entity.kind === 'serpent') drive = 1;
    const nx = entity.pos.x + (dx / dist) * entity.speed * drive * dt;
    const nz = entity.pos.z + (dz / dist) * entity.speed * drive * dt;
    if (entity.flying) {
      entity.hoverPhase += dt * 1.6;
      const targetY = player.pos.y + 4.5 + Math.sin(entity.hoverPhase) * 1.4;
      entity.pos.x = nx;
      entity.pos.z = nz;
      entity.pos.y += clamp(targetY - entity.pos.y, -4, 4) * dt;
    } else {
      const surface = this.world.surfaceY(Math.floor(nx), Math.floor(nz)) + 1.4;
      if (Math.abs(surface - entity.pos.y) < 3) {
        entity.pos.x = nx;
        entity.pos.z = nz;
        entity.pos.y += (surface - entity.pos.y) * Math.min(1, dt * 4);
      }
    }
    if (entity.attackTimer <= 0) {
      entity.attackTimer = entity.attackEvery;
      game.bossSpecial(entity);
    }
    if (entity.maxHp && entity.hp < entity.maxHp * 0.5) entity.phase = 2;
    if (entity.maxHp && entity.hp < entity.maxHp * 0.22) entity.phase = 3;
  }

  /** Advance all creatures, projectiles and idle animations. */
  update(dt, player, game) {
    for (const entity of this.list) {
      if (entity.dead) continue;
      entity.age += dt;
      if (entity.boss) this.bossTurn(entity, player, dt, game);
      else if (entity.hostile) this.chase(entity, player, dt, game);
      else {
        // A friendly BOT wanders a little around its camp spot.
        entity.hoverPhase += dt * 0.7;
        entity.pos.x += Math.sin(entity.age * 0.5 + entity.id) * dt * 0.4;
        entity.pos.z += Math.cos(entity.age * 0.4 + entity.id) * dt * 0.4;
      }
      if (!entity.flying) {
        const ground = this.world.surfaceY(Math.floor(entity.pos.x), Math.floor(entity.pos.z)) + 1.02;
        if (entity.pos.y < ground) entity.pos.y += Math.min(ground - entity.pos.y, dt * 8);
      }
      entity.mesh.position.set(entity.pos.x, entity.pos.y, entity.pos.z);
      const face = Math.atan2(player.pos.x - entity.pos.x, player.pos.z - entity.pos.z);
      entity.mesh.rotation.y = entity.hostile ? face : entity.mesh.rotation.y;
      const bob = Math.sin(entity.age * (entity.flying ? 4 : 7)) * 0.07;
      entity.mesh.position.y += bob;
      const wings = entity.body?.userData.wings;
      if (wings) {
        const flap = Math.sin(entity.age * 9) * 0.55;
        wings[0].rotation.z = 0.25 + flap;
        wings[1].rotation.z = -0.25 - flap;
      }
      const halo = entity.body?.userData.halo;
      if (halo) halo.rotation.z += dt * 1.4;
      const armL = entity.body?.children.find((c) => c.name === 'armL');
      if (armL) armL.rotation.x = Math.sin(entity.age * 8) * 0.5;
    }
    this.list = this.list.filter((e) => !e.dead);

    for (const p of this.projectiles) {
      p.life -= dt;
      p.pos.x += p.vel.x * dt;
      p.pos.y += p.vel.y * dt;
      p.pos.z += p.vel.z * dt;
      p.mesh.position.set(p.pos.x, p.pos.y, p.pos.z);
      const dx = p.pos.x - player.pos.x;
      const dy = p.pos.y - (player.pos.y + 0.9);
      const dz = p.pos.z - player.pos.z;
      if (Math.hypot(dx, dy, dz) < 0.9) {
        game.hurtPlayer(p.damage, 'a chaos bolt');
        p.life = 0;
      }
    }
    for (const p of this.projectiles) {
      if (p.life <= 0) this.scene.remove(p.mesh);
    }
    this.projectiles = this.projectiles.filter((p) => p.life > 0);
  }
}
