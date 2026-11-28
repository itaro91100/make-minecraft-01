// The view: everything you see. Chunk meshes are rebuilt from the voxel data when it changes, the
// sky is a gradient dome with a sun, moon and voxel clouds, weather is a particle field and every
// hit spark or meteor trail is drawn from one reusable instanced pool.
import { THREE } from './three.js';
import { REGIONS, WORLD_SIZE } from './config.js';
import { buildChunk } from './mesher.js';
import { buildAtlas } from './textures.js';

const { chunk: CS } = WORLD_SIZE;
const CHUNKS_X = Math.ceil(WORLD_SIZE.x / CS);
const CHUNKS_Z = Math.ceil(WORLD_SIZE.z / CS);

// The sky shader writes straight to the default framebuffer (three encodes its own materials), so
// these colours are built from raw sRGB components instead of colour-managed ones.
function rawColor(hex) {
  return new THREE.Color(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);
}

const SKY_VERT = `
varying vec3 vWorld;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

const SKY_FRAG = `
uniform vec3 topColor;
uniform vec3 bottomColor;
uniform vec3 sunColor;
uniform vec3 sunDir;
uniform float night;
varying vec3 vWorld;
void main() {
  vec3 dir = normalize(vWorld);
  float h = clamp(dir.y * 1.15 + 0.08, 0.0, 1.0);
  vec3 col = mix(bottomColor, topColor, pow(h, 0.62));
  float sun = max(dot(dir, normalize(sunDir)), 0.0);
  col += sunColor * pow(sun, 22.0) * 0.85;
  col += sunColor * pow(sun, 4.0) * 0.12 * (1.0 - night);
  gl_FragColor = vec4(col, 1.0);
}`;

export class View {
  constructor(canvas) {
    this.canvas = canvas;
    // preserveDrawingBuffer keeps the last frame readable for screenshots and for the shot scenes.
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(74, 1, 0.08, 800);
    this.atlas = buildAtlas();

    this.material = new THREE.MeshLambertMaterial({ map: this.atlas.texture, vertexColors: true });
    this.glowMaterial = new THREE.MeshBasicMaterial({ map: this.atlas.texture, toneMapped: false });

    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);
    this.chunks = new Map();
    this.world = null;

    this.focus = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.006, 1.006, 1.006)),
      new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }),
    );
    this.focus.visible = false;
    this.scene.add(this.focus);

    this.buildSky();
    this.buildLights();
    this.buildParticles();
    this.buildWeather();
    this.clouds = this.buildClouds();
    this.scene.add(this.clouds);

    this.skyTime = 0.3;
    this.region = 'forest';
    this.dustMotes = null;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  buildSky() {
    this.skyUniforms = {
      topColor: { value: rawColor(0x2d7fd6) },
      bottomColor: { value: rawColor(0xbfe6ff) },
      sunColor: { value: rawColor(0xfff1c9) },
      sunDir: { value: new THREE.Vector3(0.4, 0.8, 0.2) },
      night: { value: 0 },
    };
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(520, 32, 18),
      new THREE.ShaderMaterial({ uniforms: this.skyUniforms, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false }),
    );
    dome.renderOrder = -10;
    this.scene.add(dome);

    const starGeo = new THREE.BufferGeometry();
    const starPos = [];
    for (let i = 0; i < 900; i += 1) {
      const u = Math.random() * Math.PI * 2;
      const v = Math.random() * 0.85 + 0.03;
      const r = 470;
      starPos.push(Math.cos(u) * Math.cos(v) * r, Math.sin(v) * r, Math.sin(u) * Math.cos(v) * r);
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
    this.stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false }));
    this.scene.add(this.stars);

    this.sun = new THREE.Mesh(new THREE.SphereGeometry(13, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff2c3, fog: false }));
    this.moon = new THREE.Mesh(new THREE.SphereGeometry(8, 14, 10), new THREE.MeshBasicMaterial({ color: 0xd7e4ff, fog: false }));
    this.scene.add(this.sun, this.moon);
  }

  buildLights() {
    this.hemi = new THREE.HemisphereLight(0xcfe8ff, 0x39424a, 0.95);
    this.scene.add(this.hemi);
    this.sunLight = new THREE.DirectionalLight(0xfff0d2, 1.7);
    this.sunLight.position.set(40, 90, 20);
    this.scene.add(this.sunLight);
    this.fillLight = new THREE.DirectionalLight(0x7fa8d8, 0.35);
    this.fillLight.position.set(-40, 40, -30);
    this.scene.add(this.fillLight);
  }

  buildClouds() {
    const group = new THREE.Group();
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, emissive: 0x8fa4bc });
    const geo = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < 44; i += 1) {
      const w = 6 + ((i * 7) % 11);
      const d = 5 + ((i * 5) % 9);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.scale.set(w, 2 + (i % 3), d);
      mesh.position.set((i * 37) % 300 - 150, 62 + ((i * 13) % 26), (i * 71) % 300 - 150);
      group.add(mesh);
    }
    return group;
  }

  buildParticles() {
    const geo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    this.burst = new THREE.InstancedMesh(geo, mat, 320);
    this.burst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.burst.frustumCulled = false;
    this.burstParticles = [];
    this.burstColors = ['#ffffff', '#ffd166', '#8fd6ff', '#ff7a4d', '#b9ffb0'];
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < 320; i += 1) {
      this.burst.setMatrixAt(i, zero);
      this.burst.setColorAt(i, new THREE.Color('#ffffff'));
      this.burstParticles.push({ life: 0, vx: 0, vy: 0, vz: 0, x: 0, y: 0, z: 0 });
    }
    this.burst.instanceMatrix.needsUpdate = true;
    this.scene.add(this.burst);
    this.burstCursor = 0;
  }

  buildWeather() {
    const count = 1400;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      pos[i * 3] = (Math.random() - 0.5) * 60;
      pos[i * 3 + 1] = Math.random() * 34;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 60;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.weatherMat = new THREE.PointsMaterial({ color: 0xbfe8ff, size: 0.22, transparent: true, opacity: 0, depthWrite: false });
    this.weather = new THREE.Points(geo, this.weatherMat);
    this.weather.frustumCulled = false;
    this.scene.add(this.weather);
    this.weatherKind = 'clear';
    this.weatherOffset = 0;
  }

  setWorld(world) {
    this.world = world;
    for (const entry of this.chunks.values()) {
      if (entry.opaque) { this.worldGroup.remove(entry.opaque); entry.opaque.geometry.dispose(); }
      if (entry.glow) { this.worldGroup.remove(entry.glow); entry.glow.geometry.dispose(); }
    }
    this.chunks.clear();
    for (let cz = 0; cz < CHUNKS_Z; cz += 1) {
      for (let cx = 0; cx < CHUNKS_X; cx += 1) this.rebuildChunk(cx, cz);
    }
    world.dirty.clear();
  }

  rebuildChunk(cx, cz) {
    const geo = buildChunk(this.world, cx, cz, this.atlas);
    let entry = this.chunks.get(`${cx},${cz}`);
    if (!entry) {
      entry = { opaque: null, glow: null };
      this.chunks.set(`${cx},${cz}`, entry);
    }
    if (entry.opaque) { this.worldGroup.remove(entry.opaque); entry.opaque.geometry.dispose(); entry.opaque = null; }
    if (entry.glow) { this.worldGroup.remove(entry.glow); entry.glow.geometry.dispose(); entry.glow = null; }
    if (geo.opaque) {
      entry.opaque = new THREE.Mesh(geo.opaque, this.material);
      entry.opaque.matrixAutoUpdate = false;
      this.worldGroup.add(entry.opaque);
    }
    if (geo.glow) {
      entry.glow = new THREE.Mesh(geo.glow, this.glowMaterial);
      entry.glow.matrixAutoUpdate = false;
      this.worldGroup.add(entry.glow);
    }
  }

  flushDirty() {
    if (!this.world) return;
    for (const key of this.world.dirty) {
      const [cx, cz] = key.split(',').map(Number);
      if (cx >= 0 && cx < CHUNKS_X && cz >= 0 && cz < CHUNKS_Z) this.rebuildChunk(cx, cz);
    }
    this.world.dirty.clear();
  }

  setFocus(target, visible) {
    this.focus.visible = Boolean(visible && target);
    if (target && visible) this.focus.position.set(target.x + 0.5, target.y + 0.5, target.z + 0.5);
  }

  /** Update sun, fog, sky and clouds for a time of day in [0,1) and a region id. */
  updateSky(time, region) {
    this.skyTime = time;
    const info = REGIONS[region] ?? REGIONS.forest;
    const angle = (time - 0.25) * Math.PI * 2;
    const sunY = Math.sin(angle);
    const sunX = Math.cos(angle) * 0.75;
    const day = Math.max(0, Math.min(1, sunY * 2.6 + 0.55));
    const dusk = Math.max(0, 1 - Math.abs(sunY) * 3.2);
    const night = 1 - day;

    const dayTop = rawColor(parseInt(info.skyDay.slice(1), 16));
    const duskTop = rawColor(parseInt(info.skyDusk.slice(1), 16));
    const nightTop = rawColor(0x0a1024);
    const top = nightTop.clone().lerp(dayTop, day).lerp(duskTop, dusk * 0.55);
    const bottom = rawColor(parseInt(info.fog.slice(1), 16)).lerp(rawColor(0x1a2438), night * 0.85);
    this.skyUniforms.topColor.value.copy(top);
    this.skyUniforms.bottomColor.value.copy(bottom);
    this.skyUniforms.night.value = night;
    this.skyUniforms.sunDir.value.set(sunX, Math.max(sunY, -0.4), 0.25);

    this.sun.position.set(sunX * 380, sunY * 380, 120);
    this.moon.position.set(-sunX * 380, -sunY * 380, -120);
    this.sunVisible(sunY > -0.15);
    this.stars.material.opacity = Math.max(0, night - 0.35) * 0.9;

    this.sunLight.position.set(sunX * 90, Math.max(sunY, 0.05) * 110 + 8, 30);
    this.sunLight.intensity = 2.0 * Math.max(0.16, day);
    this.sunLight.color.set(dusk > 0.4 ? '#ffb27a' : '#fff0d2');
    this.hemi.intensity = 0.55 + day * 0.75;
    this.hemi.color.set(dusk > 0.4 ? '#ffd6b0' : '#cfe8ff');
    this.fillLight.intensity = 0.14 + night * 0.22;

    if (!this.fog) {
      this.fog = new THREE.Fog(info.fog, 42, 175);
      this.scene.fog = this.fog;
    }
    this.fog.color.set(info.fog).lerp(new THREE.Color('#1a2438'), night * 0.85);
    this.scene.background = null;
    this.renderer.setClearColor(this.fog.color, 1);
    this.cloudMatTint(top, day);
  }

  sunVisible(on) {
    this.sun.visible = on;
    this.moon.visible = true;
  }

  cloudMatTint(top, day) {
    if (!this.cloudMat) {
      this.cloudMat = this.clouds.children[0]?.material;
    }
    if (this.cloudMat) {
      this.cloudMat.color.copy(new THREE.Color('#ffffff').lerp(top, 0.25)).multiplyScalar(0.55 + day * 0.55);
    }
  }

  /** Rain, snow or ash over the player, switched by the chaos director and region. */
  setWeather(kind) {
    if (this.weatherKind === kind) return;
    this.weatherKind = kind;
    const cfg = {
      clear: { opacity: 0, color: 0xffffff, size: 0.2, speed: 0 },
      rain: { opacity: 0.55, color: 0x9fd4ff, size: 0.18, speed: 26 },
      snow: { opacity: 0.85, color: 0xffffff, size: 0.3, speed: 5 },
      ash: { opacity: 0.7, color: 0xff9a66, size: 0.24, speed: 3 },
      fireflies: { opacity: 0.75, color: 0xc9ff8a, size: 0.24, speed: -1 },
      gold: { opacity: 0.9, color: 0xffd166, size: 0.26, speed: 9 },
    }[kind] ?? { opacity: 0, color: 0xffffff, size: 0.2, speed: 0 };
    this.weatherMat.color.setHex(cfg.color);
    this.weatherMat.size = cfg.size;
    this.weatherMat.opacity = cfg.opacity;
    this.weatherSpeed = cfg.speed;
  }

  stepWeather(dt, center) {
    if (!this.weatherMat.opacity) return;
    const pos = this.weather.geometry.attributes.position;
    const arr = pos.array;
    const speed = this.weatherSpeed;
    this.weatherOffset = (this.weatherOffset ?? 0) + dt * 0.35;
    for (let i = 0; i < arr.length; i += 3) {
      arr[i + 1] -= speed * dt;
      if (speed < 0) arr[i + 1] += 8 * dt;
      if (arr[i + 1] < 0) arr[i + 1] = 34;
      if (arr[i + 1] > 34) arr[i + 1] = 0;
      arr[i] += Math.sin(this.weatherOffset + i) * dt * 0.6;
    }
    pos.needsUpdate = true;
    this.weather.position.set(Math.round(center.x), Math.round(center.y) - 6, Math.round(center.z));
  }

  /** A puff of block-coloured shards. */
  spawnBurst(x, y, z, color = '#ffffff', count = 14, power = 4) {
    const col = new THREE.Color(color);
    for (let i = 0; i < count; i += 1) {
      const index = this.burstCursor;
      const p = this.burstParticles[index];
      this.burstCursor = (this.burstCursor + 1) % this.burstParticles.length;
      p.life = 0.5 + Math.random() * 0.5;
      p.maxLife = p.life;
      p.x = x + (Math.random() - 0.5) * 0.7;
      p.y = y + Math.random() * 0.7;
      p.z = z + (Math.random() - 0.5) * 0.7;
      p.vx = (Math.random() - 0.5) * power;
      p.vy = Math.random() * power + 1.5;
      p.vz = (Math.random() - 0.5) * power;
      this.burst.setColorAt(index, col);
    }
    if (this.burst.instanceColor) this.burst.instanceColor.needsUpdate = true;
  }

  stepParticles(dt) {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const t = new THREE.Vector3();
    let changed = false;
    for (let i = 0; i < this.burstParticles.length; i += 1) {
      const p = this.burstParticles[i];
      if (p.life <= 0) continue;
      changed = true;
      p.life -= dt;
      p.vy -= 16 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (this.world && this.world.isSolid(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z))) {
        p.y = Math.floor(p.y) + 1.05;
        p.vy = Math.abs(p.vy) * 0.3;
      }
      const k = Math.max(0.001, p.life / (p.maxLife || 1));
      s.set(k, k, k);
      t.set(p.x, p.y, p.z);
      m.compose(t, q, s);
      this.burst.setMatrixAt(i, m);
      if (p.life <= 0) {
        m.makeScale(0, 0, 0);
        this.burst.setMatrixAt(i, m);
      }
    }
    if (changed) this.burst.instanceMatrix.needsUpdate = true;
  }

  /** A floating text plate, used for BOT names and chaos beacons. */
  makeLabel(text, color = '#ffffff', scale = 1) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'rgba(8,12,18,0.72)';
    ctx.fillRect(0, 0, 256, 64);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, 253, 61);
    ctx.font = 'bold 30px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(text, 128, 34);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthWrite: false, transparent: true }));
    sprite.scale.set(3.2 * scale, 0.8 * scale, 1);
    return sprite;
  }

  updateClouds(dt) {
    this.clouds.position.x = (this.clouds.position.x + dt * 1.1) % 300;
    this.clouds.visible = true;
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}
