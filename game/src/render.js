// The Three.js layer: chunk meshes, a painted sky, clouds, stars, weather particles,
// meteors, portals, beacons, pickups and the first-person camera.

import { THREE } from './three.js';
import { WORLD, BIOMES, TILE_PX } from './config.js';
import { meshChunk, CHUNKS_X, CHUNKS_Z } from './mesher.js';
import { buildAtlas } from './textures.js';
import { clamp } from './rng.js';

const { sx: SX, sz: SZ, sy: SY } = WORLD;

/** A soft round sprite texture for the sun, moon and glows. */
function glowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,244,190,0.85)');
  grad.addColorStop(1, 'rgba(255,220,140,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

export class Renderer {
  constructor(canvas, world) {
    this.world = world;
    this.canvas = canvas;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(76, window.innerWidth / window.innerHeight, 0.08, 420);
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.gl.setSize(window.innerWidth, window.innerHeight, false);
    this.gl.outputColorSpace = THREE.SRGBColorSpace;

    this.atlas = buildAtlas(THREE);
    this.chunkMaterial = new THREE.MeshBasicMaterial({ map: this.atlas, vertexColors: true });
    this.chunks = new Map();
    this.dirty = new Set();
    this.chunkGroup = new THREE.Group();
    this.scene.add(this.chunkGroup);

    this.ambient = new THREE.AmbientLight(0xffffff, 1.1);
    this.sunLight = new THREE.DirectionalLight(0xfff1cf, 1.6);
    this.sunLight.position.set(40, 80, 20);
    this.scene.add(this.ambient, this.sunLight);

    this.scene.fog = new THREE.Fog(0xa8d4e8, 44, 190);
    this.skyUniforms = {
      top: { value: new THREE.Color('#5fa8e8') },
      bottom: { value: new THREE.Color('#cfeaf8') },
    };
    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying float h; void main(){ gl_FragColor = vec4(mix(bottom, top, smoothstep(-0.15, 0.65, h)), 1.0); }',
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 16), skyMat);
    this.scene.add(this.sky);

    const glow = glowTexture();
    this.sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xfff2c4, depthWrite: false, transparent: true }));
    this.sun.scale.set(34, 34, 1);
    this.moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xcfe0ff, depthWrite: false, transparent: true }));
    this.moon.scale.set(22, 22, 1);
    this.scene.add(this.sun, this.moon);

    this.stars = this.makeStars();
    this.scene.add(this.stars);
    this.clouds = this.makeClouds();
    this.scene.add(this.clouds);

    this.particles = this.makeParticles();
    this.scene.add(this.particles.points);
    this.meteors = [];
    this.portals = [];
    this.beacons = [];
    this.pickups = [];
    this.water = this.makeWater();
    this.scene.add(this.water);

    this.freeCamera = null;
    this.cinematic = null;
    this.shakeAmount = 0;
    this.time = 0;
    this.weather = 'clear';
    this.snow = 0;
    this.tide = -Infinity;
    this.tideTarget = -1;
    this.darkness = 0;
    this.sunAngle = 0.6;
    this.cameraBob = 0;
    this.flash = 0;
    // Gravity Flip roll: reverseGravity() sets gravityRollTarget (PI when
    // inverted); the camera lerps toward it so the world visibly turns over.
    // These fields must exist here — the roll is applied in updateCamera —
    // otherwise the flip's signature visual never reaches the screen.
    this.gravityRoll = 0;
    this.gravityRollTarget = 0;

    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.gl.setSize(w, h, false);
  }

  makeStars() {
    const positions = [];
    for (let i = 0; i < 420; i += 1) {
      const phi = Math.random() * Math.PI * 2;
      const theta = Math.acos(Math.random() * 0.9);
      const r = 240;
      positions.push(r * Math.sin(theta) * Math.cos(phi), r * Math.cos(theta) + 20, r * Math.sin(theta) * Math.sin(phi));
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    const points = new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0xffffff, size: 1.1, sizeAttenuation: false, transparent: true, opacity: 0.85 }));
    points.visible = false;
    return points;
  }

  makeClouds() {
    const group = new THREE.Group();
    const material = new THREE.MeshLambertMaterial({ color: 0xf4f8ff, transparent: true, opacity: 0.92 });
    for (let i = 0; i < 34; i += 1) {
      const cloud = new THREE.Group();
      const parts = 2 + Math.floor(Math.random() * 4);
      for (let p = 0; p < parts; p += 1) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(4 + Math.random() * 8, 1.2 + Math.random() * 1.6, 3 + Math.random() * 6), material);
        mesh.position.set((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 7);
        cloud.add(mesh);
      }
      cloud.position.set(Math.random() * SX, 47 + Math.random() * 13, Math.random() * SZ);
      cloud.userData.drift = 0.4 + Math.random() * 0.7;
      group.add(cloud);
    }
    return group;
  }

  makeParticles() {
    const count = 700;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) positions[i * 3 + 1] = -999;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const material = new THREE.PointsMaterial({
      size: 0.42, vertexColors: true, transparent: true, opacity: 0.95,
      depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    return { points, positions, colors, pool: [], count, cursor: 0 };
  }

  makeWater() {
    const material = new THREE.MeshBasicMaterial({ color: 0x3d7ec9, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(SX + 40, SZ + 40), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(SX / 2, -40, SZ / 2);
    mesh.visible = false;
    return mesh;
  }

  /** Build every chunk's mesh. */
  buildWorld() {
    for (const mesh of this.chunks.values()) this.chunkGroup.remove(mesh);
    this.chunks.clear();
    for (let cz = 0; cz < CHUNKS_Z; cz += 1) {
      for (let cx = 0; cx < CHUNKS_X; cx += 1) this.buildChunk(cx, cz);
    }
  }

  buildChunk(cx, cz) {
    const key = `${cx},${cz}`;
    const old = this.chunks.get(key);
    if (old) {
      this.chunkGroup.remove(old);
      old.geometry.dispose();
    }
    const geometry = meshChunk(this.world, cx, cz, THREE);
    const mesh = new THREE.Mesh(geometry, this.chunkMaterial);
    mesh.frustumCulled = true;
    this.chunkGroup.add(mesh);
    this.chunks.set(key, mesh);
  }

  rebuildAt(x, z) {
    const cx = clamp(Math.floor(x / WORLD.chunk), 0, CHUNKS_X - 1);
    const cz = clamp(Math.floor(z / WORLD.chunk), 0, CHUNKS_Z - 1);
    this.dirty.add(`${cx},${cz}`);
    // A face on a chunk edge was culled against its neighbour's block: rebuild that one too.
    if (x % WORLD.chunk === 0 && cx > 0) this.dirty.add(`${cx - 1},${cz}`);
    if (x % WORLD.chunk === WORLD.chunk - 1 && cx < CHUNKS_X - 1) this.dirty.add(`${cx + 1},${cz}`);
    if (z % WORLD.chunk === 0 && cz > 0) this.dirty.add(`${cx},${cz - 1}`);
    if (z % WORLD.chunk === WORLD.chunk - 1 && cz < CHUNKS_Z - 1) this.dirty.add(`${cx},${cz + 1}`);
  }

  rebuildArea(x0, x1, z0, z1) {
    for (let x = x0; x <= x1; x += WORLD.chunk) {
      for (let z = z0; z <= z1; z += WORLD.chunk) this.rebuildAt(x, z);
    }
    this.flushDirty();
  }

  flushDirty() {
    for (const key of this.dirty) {
      const [cx, cz] = key.split(',').map(Number);
      this.buildChunk(cx, cz);
    }
    this.dirty.clear();
  }

  /** Tint the sky, fog and lights for a biome and time of day. */
  setSky(biome, daylight, darkness = 0) {
    const day = new THREE.Color(biome.sky);
    const night = new THREE.Color('#0c1226');
    const top = day.clone().lerp(night, 1 - clamp(daylight, 0, 1) * 0.85);
    const bottom = new THREE.Color(biome.fog).lerp(night, 1 - clamp(daylight, 0, 1) * 0.7);
    top.lerp(new THREE.Color('#05070f'), darkness * 0.8);
    bottom.lerp(new THREE.Color('#05070f'), darkness * 0.7);
    this.skyUniforms.top.value.copy(top);
    this.skyUniforms.bottom.value.copy(bottom);
    this.scene.fog.color.copy(bottom);
    this.ambient.intensity = 0.55 + daylight * 0.75 - darkness * 0.4;
    this.sunLight.intensity = 0.4 + daylight * 1.4;
    this.stars.visible = daylight < 0.45 || darkness > 0.2;
    this.stars.material.opacity = darkness > 0.2 ? 0.9 : 1 - daylight;
    const angle = this.sunAngle * Math.PI * 2;
    this.sun.position.set(Math.cos(angle) * 160 + SX / 2, Math.sin(angle) * 150, Math.sin(angle * 0.6) * 160 + SZ / 2);
    this.moon.position.set(-Math.cos(angle) * 150 + SX / 2, -Math.sin(angle) * 140, -Math.sin(angle) * 150 + SZ / 2);
    this.sun.visible = daylight > 0.15;
    this.moon.visible = daylight < 0.6;
  }

  setWeather(weather) {
    this.weather = weather;
  }

  /** A burst of additive particles at a world point. */
  burst(x, y, z, color = '#ff8a3d', count = 14, speed = 4, life = 0.9) {
    const c = new THREE.Color(color);
    for (let i = 0; i < count; i += 1) {
      const p = {
        x, y, z,
        vx: (Math.random() - 0.5) * speed,
        vy: Math.random() * speed * 0.9 + 0.6,
        vz: (Math.random() - 0.5) * speed,
        life: life * (0.6 + Math.random() * 0.8),
        max: life,
        r: c.r, g: c.g, b: c.b,
      };
      this.particles.pool.push(p);
    }
    while (this.particles.pool.length > this.particles.count) this.particles.pool.shift();
  }

  /** A falling meteor: a dark rock with a molten leading edge and a flame trail, removed on impact. */
  meteor(from, to, color = '#ff7a3d', duration = 0.85) {
    const group = new THREE.Group();
    // The same treatment as the MeteorSystem: a dark basalt head with a hot
    // leading face and a cone flame trail, so the sky-show streaks read as
    // falling rocks instead of glowing balls.
    const head = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.7, 0),
      new THREE.MeshLambertMaterial({ color: '#4a2c1e', emissive: '#ff5a1f', emissiveIntensity: 0.25 }),
    );
    group.add(head);
    const hot = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffe9a8' }));
    hot.position.set(0, -0.55, 0);
    group.add(hot);
    const dir = new THREE.Vector3(to.x - from.x, to.y - from.y, to.z - from.z).normalize();
    const behind = dir.clone().multiplyScalar(-1);
    for (let i = 0; i < 6; i += 1) {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.42 - i * 0.05, 1.4, 7),
        new THREE.MeshBasicMaterial({ color: i < 2 ? '#ffd166' : i < 4 ? '#ff7a3d' : '#ff4d2e', transparent: true, opacity: 0.9 - i * 0.1 }),
      );
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), behind);
      cone.position.copy(behind).multiplyScalar(1.1 + i * 0.85);
      group.add(cone);
    }
    group.position.set(from.x, from.y, from.z);
    this.scene.add(group);
    this.meteors.push({ group, from, to, t: 0, duration, color });
  }

  portal(pos, color = '#b46bff') {
    const group = new THREE.Group();
    // A shaded ring inside a stone frame, so the portal reads as a physical
    // gateway standing on the ground — not a flat decal pasted on the scene.
    // The old MeshBasicMaterial torus had no shading and no depth at all.
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.5, 0.24, 10, 28),
      new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.6 }),
    );
    group.add(ring);
    const innerRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.07, 8, 24),
      new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: color, emissiveIntensity: 0.5 }),
    );
    group.add(innerRing);
    const inner = new THREE.Mesh(new THREE.CircleGeometry(1.4, 24), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.22, side: THREE.DoubleSide }));
    group.add(inner);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 14, 6), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45 }));
    beam.position.y = 7;
    group.add(beam);
    const frameMat = new THREE.MeshLambertMaterial({ color: '#2a1d4a', emissive: '#2a1d4a', emissiveIntensity: 0.25 });
    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 3.8, 0.5), frameMat);
      pillar.position.set(side * 1.85, 0, 0);
      group.add(pillar);
    }
    const lintel = new THREE.Mesh(
      new THREE.BoxGeometry(4.3, 0.45, 0.5),
      new THREE.MeshLambertMaterial({ color: '#ffd166', emissive: '#ffd166', emissiveIntensity: 0.5 }),
    );
    lintel.position.set(0, 1.95, 0);
    group.add(lintel);
    group.position.set(pos.x, pos.y + 1.6, pos.z);
    this.scene.add(group);
    this.portals.push({ group, ring, inner });
    return { group, pos };
  }

  removeObject(obj) {
    if (!obj) return;
    const group = obj.group ?? obj;
    this.scene.remove(group);
    this.portals = this.portals.filter((p) => p.group !== group);
    this.beacons = this.beacons.filter((b) => b.group !== group);
    this.pickups = this.pickups.filter((p) => p.group !== group);
  }

  /** Drop every staged effect, used when a fresh world replaces the old one. */
  clearObjects() {
    for (const portal of this.portals) this.scene.remove(portal.group);
    for (const beacon of this.beacons) this.scene.remove(beacon.group);
    for (const pickup of this.pickups) this.scene.remove(pickup.group);
    for (const meteor of this.meteors) this.scene.remove(meteor.group);
    this.portals = [];
    this.beacons = [];
    this.pickups = [];
    this.meteors = [];
  }

  beacon(pos, color = '#8fb3ff') {
    const group = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.1, 0.16, 8, 24),
      new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.55 }),
    );
    ring.rotation.x = Math.PI / 2;
    group.add(ring);
    // A tapered light column, wide at the base so it reads as a beam rising
    // from a source — not a thin stick — standing on a stone base.
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.46, 12, 8), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5 }));
    beam.position.y = 6;
    group.add(beam);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    group.add(core);
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.75, 0.35, 8),
      new THREE.MeshLambertMaterial({ color: '#3a3340', emissive: '#3a3340', emissiveIntensity: 0.2 }),
    );
    base.position.y = 0.17;
    group.add(base);
    group.position.set(pos.x, pos.y + 0.8, pos.z);
    this.scene.add(group);
    this.beacons.push({ group, ring, pos });
    return { group, pos };
  }

  /** A real light in the scene (a rim/back light for a boss, a warm key light). Three r186 runs physical lighting, so a point light needs candela-scale intensity to read at 8–12 blocks. */
  addPointLight(pos, color = '#ffffff', intensity = 120, distance = 45) {
    const light = new THREE.PointLight(color, intensity, distance, 1.8);
    light.position.set(pos.x, pos.y, pos.z);
    this.scene.add(light);
    return light;
  }

  pickup(pos, color = '#57e6d8', scale = 1) {
    const group = new THREE.Group();
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.55), new THREE.MeshBasicMaterial({ color }));
    group.add(core);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.06, 6, 18), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.6 }));
    halo.rotation.x = Math.PI / 2;
    group.add(halo);
    group.scale.setScalar(scale);
    group.position.set(pos.x, pos.y, pos.z);
    this.scene.add(group);
    const entry = { group, core, halo, pos: { ...pos }, baseY: pos.y, age: 0 };
    this.pickups.push(entry);
    return entry;
  }

  /** The camera: first person, a title orbit, or a staged free camera. */
  updateCamera(player, dt, opts = {}) {
    if (this.freeCamera) {
      this.camera.position.set(this.freeCamera.pos.x, this.freeCamera.pos.y, this.freeCamera.pos.z);
      this.camera.lookAt(this.freeCamera.look.x, this.freeCamera.look.y, this.freeCamera.look.z);
    } else if (this.cinematic) {
      const t = this.time * 0.12;
      const radius = this.cinematic.radius ?? 16;
      this.camera.position.set(
        this.cinematic.center.x + Math.cos(t) * radius,
        this.cinematic.center.y + (this.cinematic.height ?? 8) + Math.sin(t * 1.7) * 1.2,
        this.cinematic.center.z + Math.sin(t) * radius,
      );
      this.camera.lookAt(this.cinematic.center.x, this.cinematic.center.y + 2, this.cinematic.center.z);
    } else {
      const bob = Math.sin(player.bob) * 0.055;
      this.cameraBob += (bob - this.cameraBob) * Math.min(1, dt * 12);
      this.shakeAmount = Math.max(0, this.shakeAmount - dt * 1.6);
      const shakeX = (Math.random() - 0.5) * this.shakeAmount * 0.5;
      const shakeY = (Math.random() - 0.5) * this.shakeAmount * 0.5;
      this.camera.position.set(
        player.pos.x + shakeX,
        player.pos.y + 1.6 + this.cameraBob + shakeY,
        player.pos.z,
      );
      this.camera.rotation.set(0, 0, 0);
      this.camera.rotateY(player.yaw);
      this.camera.rotateX(player.pitch);
    }
    // Roll the view when gravity is flipped — applied last so it survives
    // lookAt / the yaw-pitch reset above, in every camera mode.
    if (this.gravityRoll) this.camera.rotateZ(this.gravityRoll);
  }

  /** Advance every animated effect and paint a frame. */
  update(dt, player, opts = {}) {
    this.time += dt;
    // Ease the camera toward the gravity-roll target (PI while inverted).
    this.gravityRoll += ((this.gravityRollTarget ?? 0) - this.gravityRoll) * Math.min(1, dt * 3);
    this.tideTarget = opts.tide ?? -Infinity;
    if (this.tide === -Infinity && this.tideTarget === -Infinity) {
      this.water.visible = false;
    } else {
      const target = this.tideTarget === -Infinity ? -40 : this.tideTarget;
      this.tide = this.tide === -Infinity ? target : this.tide + (target - this.tide) * Math.min(1, dt * 2);
      this.water.visible = true;
      this.water.position.y = this.tide;
    }
    this.darkness += ((opts.darkness ?? 0) - this.darkness) * Math.min(1, dt * 2);
    this.sky.position.copy(this.camera.position);
    this.stars.position.copy(this.camera.position);
    this.stars.rotation.y += dt * 0.004;

    for (const cloud of this.clouds.children) {
      cloud.position.x += cloud.userData.drift * dt;
      if (cloud.position.x > SX + 16) cloud.position.x = -16;
    }

    for (const portal of this.portals) {
      portal.ring.rotation.z += dt * 0.9;
      portal.inner.rotation.z -= dt * 0.5;
      const s = 1 + Math.sin(this.time * 2 + portal.group.position.x) * 0.06;
      portal.inner.scale.setScalar(s);
    }
    for (const beacon of this.beacons) {
      beacon.ring.rotation.z += dt * 1.3;
      beacon.group.position.y += Math.sin(this.time * 2.2 + beacon.pos.x) * dt * 0.3;
    }
    for (const p of this.pickups) {
      p.age += dt;
      p.core.rotation.y += dt * 2;
      p.core.rotation.x += dt * 1.3;
      p.halo.rotation.z += dt * 1.5;
      p.group.position.y = p.baseY + Math.sin(p.age * 2.4) * 0.22;
    }

    for (const m of [...this.meteors]) {
      m.t += dt;
      const k = clamp(m.t / m.duration, 0, 1);
      const ease = k * k;
      m.group.position.set(
        m.from.x + (m.to.x - m.from.x) * ease,
        m.from.y + (m.to.y - m.from.y) * ease,
        m.from.z + (m.to.z - m.from.z) * ease,
      );
      if (Math.random() > 0.3) this.burst(m.group.position.x, m.group.position.y, m.group.position.z, m.color, 2, 1.2, 0.5);
      if (k >= 1) {
        this.scene.remove(m.group);
        this.meteors.splice(this.meteors.indexOf(m), 1);
      }
    }

    // Weather around the player.
    if (this.weather && this.weather !== 'clear') {
      const heavy = this.weather.includes('snow') || this.weather.includes('storm');
      if (Math.random() < (heavy ? 0.9 : 0.25)) {
        this.burst(
          player.pos.x + (Math.random() - 0.5) * 22,
          player.pos.y + 9 + Math.random() * 4,
          player.pos.z + (Math.random() - 0.5) * 22,
          this.weather.includes('snow') ? '#dff2ff' : this.weather.includes('ash') ? '#b0a0a0' : '#8fd6ff',
          heavy ? 2 : 1, 0.6, 1.6,
        );
      }
    }

    // Particle pool integration.
    const { pool, positions, colors } = this.particles;
    for (let i = 0; i < this.particles.count; i += 1) {
      const p = pool[i];
      if (!p) {
        positions[i * 3 + 1] = -999;
        continue;
      }
      p.life -= dt;
      if (p.life <= 0) {
        pool.splice(i, 1);
        positions[i * 3 + 1] = -999;
        continue;
      }
      p.vy -= 7 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      positions[i * 3] = p.x;
      positions[i * 3 + 1] = p.y;
      positions[i * 3 + 2] = p.z;
      colors[i * 3] = p.r;
      colors[i * 3 + 1] = p.g;
      colors[i * 3 + 2] = p.b;
    }
    this.particles.points.geometry.attributes.position.needsUpdate = true;
    this.particles.points.geometry.attributes.color.needsUpdate = true;

    this.updateCamera(player, dt, opts);
    this.gl.render(this.scene, this.camera);
  }
}
