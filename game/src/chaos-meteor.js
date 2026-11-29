// METEOR APOCALYPSE — the falling-star system.
// A meteor is a real object: a ground warning ring counts down, a burning head with a
// trail falls on an accelerating arc, and impactTerrain() carves the world, throws ejecta,
// leaves star-metal in the crater and shakes the camera. Used by chaos.js and the showcase.

import { THREE } from './three.js';
import { WORLD, BLOCK } from './config.js';
import { clamp } from './rng.js';

const { sx: SX, sz: SZ } = WORLD;

function glowSprite(color, size) {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, color);
  grad.addColorStop(1, 'rgba(255,90,20,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  sprite.scale.set(size, size, 1);
  return sprite;
}

/** A ground warning ring that shrinks and brightens until the rock lands. */
function warningMarker(game, target, radius) {
  const group = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(radius * 0.72, radius * 1.04, 40),
    new THREE.MeshBasicMaterial({ color: '#ff7a3d', transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  group.add(ring);
  const inner = new THREE.Mesh(
    new THREE.RingGeometry(radius * 0.12, radius * 0.9, 40),
    new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0.18, side: THREE.DoubleSide }),
  );
  inner.rotation.x = -Math.PI / 2;
  group.add(inner);
  group.position.set(target.x + 0.5, target.y + 1.02, target.z + 0.5);
  game.renderer.scene.add(group);
  return { group, ring, inner, radius };
}

export class MeteorSystem {
  constructor(game) {
    this.game = game;
    this.meteors = [];
    this.shockwaves = [];
    this.impacts = [];
    this.nextId = 1;
  }

  clear() {
    for (const meteor of this.meteors) {
      this.game.renderer.scene.remove(meteor.group);
      this.game.renderer.scene.remove(meteor.marker.group);
    }
    for (const wave of this.shockwaves) this.game.renderer.scene.remove(wave.mesh);
    this.meteors = [];
    this.shockwaves = [];
    this.impacts = [];
  }

  /** Pick a target near the player. `meteor` may carry an explicit target. */
  chooseTarget(near, spread = 20, offsetZ = 0) {
    const p = near ?? this.game.player.pos;
    const x = Math.round(clamp(p.x + (Math.random() - 0.5) * spread, 4, SX - 4));
    const z = Math.round(clamp(p.z + (Math.random() - 0.5) * spread + offsetZ, 4, SZ - 4));
    return { x, z, y: this.game.world.surfaceY(x, z) };
  }

  /**
   * Spawn a meteor. opts: target, radius, fromHeight, duration, damage, quiet.
   * The warning marker exists from the first frame, so the event always telegraphs.
   * The rock is a DARK basalt boulder with a molten leading edge and a long
   * flame streak — it must read as a falling ROCK, not a glowing orb. The old
   * build (bright-orange core + 7-unit glow sprite + 11 small spheres) read
   * as a sun; the glow is now a tight halo and the trail is a real streak.
   */
  spawnMeteor(opts = {}) {
    const game = this.game;
    const target = opts.target ? { ...opts.target, y: opts.target.y ?? game.world.surfaceY(opts.target.x, opts.target.z) }
      : this.chooseTarget(opts.near, opts.spread ?? 22, opts.offsetZ ?? 0);
    const radius = opts.radius ?? 3.3;
    const from = {
      x: target.x + (opts.fromOffsetX ?? 7),
      y: target.y + (opts.fromHeight ?? 46),
      z: target.z + (opts.fromOffsetZ ?? 6),
    };
    // The flight path, so the fire trail streams behind the rock along its
    // real direction (mostly downward), not straight up.
    const flight = { x: target.x + 0.5 - from.x, y: target.y + 0.6 - from.y, z: target.z + 0.5 - from.z };
    const flightLen = Math.hypot(flight.x, flight.y, flight.z) || 1;
    const behind = { x: -flight.x / flightLen, y: -flight.y / flightLen, z: -flight.z / flightLen };
    const group = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.3, 1),
      // Dark basalt that reads as a ROCK: the old emissive 0.55 made the
      // whole boulder glow orange, so it read as a ball of fire. A low
      // emissive keeps the rock dark; the molten look comes from the hot
      // leading edge and the flame trail, not the whole body.
      new THREE.MeshLambertMaterial({ color: '#4a2c1e', emissive: '#ff5a1f', emissiveIntensity: 0.25 }),
    );
    group.add(core);
    // Molten leading edge: the hot face that leads the fall.
    const hotSpot = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.55, 0),
      new THREE.MeshBasicMaterial({ color: '#ffe9a8' }),
    );
    hotSpot.position.set(-behind.x * 0.95, -behind.y * 0.95, -behind.z * 0.95);
    group.add(hotSpot);
    const shell = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.45, 0),
      new THREE.MeshBasicMaterial({ color: '#ff7a3d', transparent: true, opacity: 0.22, wireframe: true }),
    );
    group.add(shell);
    group.add(glowSprite('#ff8a3d', 1.4));
    // A long flame streak: 9 cones that shrink and cool along the flight
    // path (wide and white-hot at the rock, tapering to a dark tip), then
    // 5 dark smoke puffs at the tail. Cones point along `behind`. The cones
    // are spaced wide enough to read as a streak of separate flames, not
    // one merged blob.
    const up = new THREE.Vector3(0, 1, 0);
    const behindVec = new THREE.Vector3(behind.x, behind.y, behind.z);
    const flameColors = ['#fff3c4', '#ffe9a8', '#ffd166', '#ff9a3d', '#ff7a3d', '#ff5a1f', '#ff4d2e', '#c23a1e', '#8a2a14'];
    const trail = [];
    for (let i = 0; i < 9; i += 1) {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.62 - i * 0.05, 2.4, 7),
        new THREE.MeshBasicMaterial({ color: flameColors[i], transparent: true, opacity: 0.95 - i * 0.07 }),
      );
      cone.quaternion.setFromUnitVectors(up, behindVec);
      const d = 1.8 + i * 1.4;
      cone.position.set(behind.x * d, behind.y * d, behind.z * d);
      group.add(cone);
      trail.push(cone);
    }
    const smoke = [];
    for (let i = 0; i < 5; i += 1) {
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(0.8 + i * 0.14, 7, 6),
        new THREE.MeshBasicMaterial({ color: '#4a4048', transparent: true, opacity: 0.6 - i * 0.07 }),
      );
      const d = 14 + i * 1.6;
      puff.position.set(behind.x * d, behind.y * d, behind.z * d);
      group.add(puff);
      smoke.push(puff);
    }
    for (let i = 0; i < 5; i += 1) {
      const ember = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.2, 0.2),
        new THREE.MeshBasicMaterial({ color: '#ffd166' }),
      );
      ember.userData.orbit = Math.random() * Math.PI * 2;
      ember.userData.spin = 1.4 + Math.random();
      group.add(ember);
    }
    group.position.set(from.x, from.y, from.z);
    game.renderer.scene.add(group);
    const marker = warningMarker(game, target, radius);
    const meteor = {
      id: this.nextId++,
      group, core, shell, trail, smoke, hotSpot, behind, marker, from, target, radius,
      t: opts.delay ? -opts.delay : 0,
      duration: opts.duration ?? 1.9,
      damage: opts.damage ?? 26,
      color: opts.color ?? '#ff7a3d',
      impact: opts.impact ?? 'crater',
      done: false,
    };
    this.meteors.push(meteor);
    if (!opts.quiet) game.audio.sfx('meteor');
    return meteor;
  }

  /** Place a meteor at a given flight progress, for staged screenshots. */
  seek(meteor, progress) {
    meteor.t = progress * meteor.duration;
    this.step(meteor, 0);
    return meteor;
  }

  step(meteor, dt) {
    const k = clamp(meteor.t / meteor.duration, 0, 1);
    const ease = k * k;
    const g = meteor.group;
    g.position.set(
      meteor.from.x + (meteor.target.x + 0.5 - meteor.from.x) * ease,
      meteor.from.y + (meteor.target.y + 0.6 - meteor.from.y) * ease,
      meteor.from.z + (meteor.target.z + 0.5 - meteor.from.z) * ease,
    );
    const spin = meteor.t * 3;
    meteor.core.rotation.set(spin, spin * 0.7, spin * 0.4);
    meteor.shell.rotation.set(-spin * 0.6, spin, 0);
    meteor.shell.scale.setScalar(1 + Math.sin(meteor.t * 18) * 0.08);
    // The flame streak streams behind the rock along the flight path, with
    // a slight flicker; the smoke puffs drift wider as they cool.
    meteor.trail.forEach((cone, i) => {
      const d = 1.8 + i * 1.4;
      cone.position.set(
        meteor.behind.x * d + Math.sin(spin + i * 0.6) * 0.14,
        meteor.behind.y * d,
        meteor.behind.z * d + Math.cos(spin * 0.8 + i * 0.5) * 0.14,
      );
      cone.scale.setScalar(1 + Math.sin(meteor.t * 12 - i) * 0.1);
    });
    meteor.smoke.forEach((puff, i) => {
      const d = 14 + i * 1.6;
      puff.position.set(
        meteor.behind.x * d + Math.sin(spin * 0.5 + i) * 0.35,
        meteor.behind.y * d,
        meteor.behind.z * d + Math.cos(spin * 0.5 + i) * 0.35,
      );
      puff.scale.setScalar(1 + Math.sin(meteor.t * 3 + i) * 0.12);
    });
    for (const ember of g.children) {
      if (!ember.userData.spin) continue;
      ember.userData.orbit += dt * ember.userData.spin;
      const r = 1.7 + Math.sin(meteor.t * 5 + ember.userData.orbit) * 0.3;
      ember.position.set(Math.cos(ember.userData.orbit) * r, Math.sin(ember.userData.orbit * 1.3) * 1.1, Math.sin(ember.userData.orbit) * r);
    }
    // Warning ring pulses and contracts as the rock nears.
    const pulse = 0.65 + Math.sin(meteor.t * 14) * 0.2;
    meteor.marker.ring.material.opacity = k < 0.02 ? 0.35 : pulse;
    meteor.marker.inner.material.opacity = 0.12 + k * 0.3;
    meteor.marker.ring.scale.setScalar(1 - k * 0.18);
    meteor.marker.inner.rotation.z += dt * 1.6;
    if (Math.random() < 0.55) {
      this.game.renderer.burst(g.position.x, g.position.y, g.position.z, meteor.color, 2, 2.2, 0.55);
    }
  }

  /**
   * The impact: carve a real crater, leave glowing star-metal, throw ejecta and spawn a
   * expanding shockwave. Also marks crater blocks so the event objective can track them.
   */
  impactTerrain(meteor) {
    const game = this.game;
    const world = game.world;
    const { x: cx, y: cy, z: cz } = meteor.target;
    const r = meteor.radius;
    const ejected = [];
    for (let dx = -Math.ceil(r); dx <= Math.ceil(r); dx += 1) {
      for (let dz = -Math.ceil(r); dz <= Math.ceil(r); dz += 1) {
        const d = Math.hypot(dx, dz);
        if (d > r) continue;
        const depth = Math.round((1 - d / r) * (r + 1.6));
        const x = cx + dx;
        const z = cz + dz;
        if (x < 2 || x >= SX - 2 || z < 2 || z >= SZ - 2) continue;
        const surface = world.surfaceY(x, z);
        for (let k = 0; k <= depth; k += 1) {
          const y = surface - k;
          if (y < 2) continue;
          if (world.get(x, y, z) !== BLOCK.BEDROCK) world.setRaw(x, y, z, BLOCK.AIR);
        }
        // Obsidian rim, with a glowing wound in the centre and smoke-scorched walls.
        if (d > r * 0.62) {
          world.setRaw(x, surface + 1, z, d > r * 0.84 ? BLOCK.OBSIDIAN : BLOCK.EMBER);
          if (d > r * 0.9 && Math.random() < 0.5) ejected.push({ x, y: surface + 2, z });
        } else if (d < r * 0.34) {
          world.setRaw(x, surface - depth, z, Math.random() < 0.4 ? BLOCK.LAVA : BLOCK.OBSIDIAN);
        } else {
          world.setRaw(x, surface - depth + 1, z, BLOCK.STARMETAL);
          game.craters.add(`${x},${surface - depth + 1},${z}`);
        }
      }
    }
    // A vein of star-metal at the floor, always minable.
    for (let i = 0; i < 4; i += 1) {
      const x = Math.round(cx + (Math.random() - 0.5) * r);
      const z = Math.round(cz + (Math.random() - 0.5) * r);
      const y = Math.max(2, world.surfaceY(x, z) + 1);
      world.setRaw(x, y, z, BLOCK.STARMETAL);
      game.craters.add(`${x},${y},${z}`);
    }
    game.rebuildAround(cx, cz);
    game.rebuildArea(cx - Math.ceil(r) - 1, cx + Math.ceil(r) + 1, cz - Math.ceil(r) - 1, cz + Math.ceil(r) + 1);

    // Shockwave ring on the ground and a column of fire/smoke.
    const wave = new THREE.Mesh(
      new THREE.RingGeometry(0.7, 1.3, 40),
      new THREE.MeshBasicMaterial({
        color: meteor.color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false,
      }),
    );
    wave.rotation.x = -Math.PI / 2;
    wave.position.set(cx + 0.5, cy + 1.1, cz + 0.5);
    game.renderer.scene.add(wave);
    this.shockwaves.push({ mesh: wave, age: 0, life: 1.1, radius: r * 3.2 });
    game.renderer.burst(cx, cy + 1, cz, '#ffd166', 60, 9, 1.6);
    game.renderer.burst(cx, cy + 2, cz, '#ff5a1f', 44, 6, 1.9);
    game.renderer.burst(cx, cy + 3, cz, '#3a3340', 32, 4, 2.4);
    for (const block of ejected.slice(0, 24)) {
      game.renderer.burst(block.x, block.y, block.z, '#c9a36b', 2, 4, 0.9);
    }
    game.shake(0.9);
    const dist = Math.hypot(cx + 0.5 - game.player.pos.x, cz + 0.5 - game.player.pos.z);
    if (dist < r + 2.5) game.hurtPlayer(Math.round(meteor.damage * (1 - dist / (r + 3))), 'a meteor');
    game.audio.sfx('explode');
    this.impacts.push({ x: cx, y: cy, z: cz, at: game.elapsed });
    if (this.impacts.length > 12) this.impacts.shift();
    if (meteor.marker) game.renderer.scene.remove(meteor.marker.group);
    game.renderer.scene.remove(meteor.group);
    meteor.done = true;
    return { crater: { x: cx, y: cy, z: cz, radius: r } };
  }

  update(dt) {
    for (const meteor of [...this.meteors]) {
      if (meteor.done) continue;
      meteor.t += dt;
      if (meteor.t < 0) {
        meteor.trail.forEach((cone) => { cone.visible = false; });
        meteor.smoke.forEach((puff) => { puff.visible = false; });
        meteor.core.visible = false;
        meteor.hotSpot.visible = false;
        meteor.marker.inner.rotation.z += dt * 2;
        continue;
      }
      meteor.core.visible = true;
      meteor.hotSpot.visible = true;
      meteor.trail.forEach((cone) => { cone.visible = true; });
      meteor.smoke.forEach((puff) => { puff.visible = true; });
      this.step(meteor, dt);
      if (meteor.t >= meteor.duration) this.impactTerrain(meteor);
    }
    this.meteors = this.meteors.filter((m) => !m.done);
    for (const wave of [...this.shockwaves]) {
      wave.age += dt;
      const k = wave.age / wave.life;
      wave.mesh.scale.setScalar(1 + k * wave.radius);
      wave.mesh.material.opacity = Math.max(0, 0.9 * (1 - k));
      if (k >= 1) {
        this.game.renderer.scene.remove(wave.mesh);
        this.shockwaves.splice(this.shockwaves.indexOf(wave), 1);
      }
    }
  }

  count() {
    return this.meteors.length;
  }
}

/** Convenience API used by the chaos director and the showcase. */
export function spawnMeteor(game, opts = {}) {
  if (!game.meteors) game.meteors = new MeteorSystem(game);
  return game.meteors.spawnMeteor(opts);
}

export function impactTerrain(game, meteor) {
  if (!game.meteors) game.meteors = new MeteorSystem(game);
  return game.meteors.impactTerrain(meteor);
}
