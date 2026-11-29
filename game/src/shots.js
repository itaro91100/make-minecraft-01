// The staged scenes behind ?shot=title|play|build|boss.
// Each one puts the real game into a dense, deliberate state and paints one frame with the
// game's own renderer — no image editing, no separate test build.

import { BLOCK, BOSSES } from './config.js';
import { Progress } from './progress.js';
import { spawnMeteor } from './chaos-meteor.js';

const SCENES = ['title', 'play', 'build', 'boss'];

/** A row of BOT companions so a scene always has several characters in it. */
function castRing(game, cx, cz, y, radius = 4) {
  const names = ['BOT Pebble', 'BOT Knot', 'BOT Sprig', 'BOT Cinder'];
  const colors = ['#8fb3ff', '#c9f36b', '#ff8ad4', '#ffd166'];
  for (let i = 0; i < 4; i += 1) {
    const angle = (i / 4) * Math.PI * 2 + 0.5;
    game.entities.spawn('companion', {
      x: cx + Math.cos(angle) * radius,
      y: y + 0.2,
      z: cz + Math.sin(angle) * radius,
    }, { label: names[i], color: colors[i], hostile: false });
  }
}

/** A quick cluster of glowing pickups. */
function scatterCrystals(game, cx, cz, y, count = 6) {
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2;
    game.spawnPickup(i % 3 === 0 ? 'scale' : i % 3 === 1 ? 'crystal' : 'skycrystal', {
      x: cx + Math.cos(angle) * (2.4 + (i % 2)),
      y: y + 1.2 + (i % 3) * 0.5,
      z: cz + Math.sin(angle) * (2.4 + (i % 2)),
    });
  }
}

/** A little waterfall pouring out of a stone arch. */
function waterfall(game, x, y, z, height = 6) {
  for (let k = 0; k < height; k += 1) game.world.setRaw(x, y - k, z, BLOCK.WATER);
  game.world.setRaw(x, y + 1, z, BLOCK.GLOWSTONE);
  for (let dx = -1; dx <= 1; dx += 1) {
    for (let dz = -1; dz <= 1; dz += 1) {
      if (dx === 0 && dz === 0) continue;
      game.world.setRaw(x + dx, y + 1, z + dz, BLOCK.OBSIDIAN);
    }
  }
}

/** Raise a floating platform of block id with a crystal crown. */
function skyPlate(game, cx, cy, cz, radius, id = BLOCK.PLANK) {
  for (let dx = -radius; dx <= radius; dx += 1) {
    for (let dz = -radius; dz <= radius; dz += 1) {
      if (Math.hypot(dx, dz) > radius) continue;
      game.world.setRaw(cx + dx, cy, cz + dz, id);
      if (Math.hypot(dx, dz) > radius - 1.2) game.world.setRaw(cx + dx, cy - 1, cz + dz, BLOCK.CLOUD);
    }
  }
}

/** A crater with obsidian rim and star-metal in the middle. */
function crater(game, cx, cz) {
  const y = game.world.surfaceY(cx, cz);
  for (let dx = -3; dx <= 3; dx += 1) {
    for (let dz = -3; dz <= 3; dz += 1) {
      const d = Math.hypot(dx, dz);
      if (d > 3.4) continue;
      for (let dy = 0; dy <= 2; dy += 1) game.world.setRaw(cx + dx, y - dy, cz + dz, d < 1.6 ? BLOCK.LAVA : BLOCK.AIR);
      if (d > 2.2 && d < 3.4) game.world.setRaw(cx + dx, y + 1, cz + dz, BLOCK.OBSIDIAN);
    }
  }
  game.world.setRaw(cx + 1, y - 1, cz, BLOCK.STARMETAL);
  game.world.setRaw(cx - 1, y - 1, cz + 1, BLOCK.CRYSTAL);
  game.rebuildArea(cx - 4, cx + 4, cz - 4, cz + 4);
}

/** Start an event without letting it tick, for the panel and the world. */
function stageEvent(game, id, progress = 0) {
  game.chaos.start(id, true);
  const state = game.chaos.current();
  if (state) {
    state.progress = progress;
    state.timer = Math.max(12, state.def.duration - 6);
    if (id === 'meteor') {
      state.data.drop = 999;
      for (let i = 0; i < 3; i += 1) {
        const x = Math.floor(game.player.pos.x + (i - 1) * 7);
        const z = Math.floor(game.player.pos.z + 5 + i * 2);
        crater(game, x, z);
      }
    }
  }
}

/** Some falling sights frozen mid-air for the camera. */
function skyShow(game, cx, cz, y) {
  game.renderer.meteor({ x: cx + 8, y: y + 26, z: cz - 6 }, { x: cx + 4, y: y + 2, z: cz + 2 }, '#ff7a3d', 900);
  game.renderer.meteor({ x: cx - 9, y: y + 22, z: cz + 3 }, { x: cx - 5, y: y + 1, z: cz + 6 }, '#ffd166', 900);
  game.renderer.portal({ x: cx - 6, y: y, z: cz - 4 }, '#b46bff');
  game.renderer.portal({ x: cx + 7, y: y, z: cz - 2 }, '#57e6d8');
  game.renderer.portal({ x: cx + 2, y: y, z: cz - 8 }, '#7dff9e');
  game.spawnBeacon({ x: cx - 2, y: y + 3, z: cz + 5 }, '#8fb3ff');
}

export function stageShot(game, name) {
  const scene = SCENES.includes(name) ? name : 'play';
  document.body.dataset.mode = scene === 'title' ? 'title' : 'play';
  game.entities.clear();
  game.renderer.clearObjects();
  game.pickups = [];
  game.portals = [];
  game.darkness = 0;
  game.frozen = false;
  game.tide = -Infinity;
  game.gravity = 1;
  game.player.gravityDir = 1;
  game.renderer.freeCamera = null;
  game.chaos.reset();
  game.boss = null;

  if (scene === 'title') {
    document.title = 'BLOCKVERSE: Chaos Dimension';
    game.mode = 'title';
    game.timeOfDay = 0.24;
    const { x: cx, z: cz } = game.campCenter;
    game.renderer.cinematic = { center: { x: cx, y: 31, z: cz }, radius: 19, height: 8 };
    game.player.spawnAt(cx + 3, 30, cz + 10, Math.PI);
    castRing(game, cx + 1, cz + 3, 28, 4.5);
    game.entities.spawnMob('riftling', { x: cx - 5, y: 29, z: cz + 6 });
    game.entities.spawnMob('riftling', { x: cx + 4, y: 29, z: cz + 7 });
    game.entities.spawn('dragon', { x: cx + 14, y: 43, z: cz - 10 }, {
      hp: 300, color: '#ff5a6a', scale: 1.4, flying: true, hostile: false, label: 'CHAOS DRAGON',
    });
    game.spawnPickup('gold', { x: cx - 3, y: 31, z: cz + 2 });
    scatterCrystals(game, cx + 5, cz - 3, 29, 5);
    game.renderer.beacon({ x: cx - 8, y: 30, z: cz + 4 }, '#ffd166');
    game.renderer.portal({ x: cx + 8, y: 29, z: cz + 4 }, '#b46bff');
    game.renderer.portal({ x: cx - 5, y: 29, z: cz - 7 }, '#7dff9e');
    for (let i = 0; i < 10; i += 1) {
      game.renderer.burst(cx + (Math.random() - 0.5) * 16, 30 + Math.random() * 5, cz + (Math.random() - 0.5) * 16, i % 2 ? '#ffd166' : '#57e6d8', 3, 1, 2);
    }
    for (let i = 0; i < 2; i += 1) skyPlate(game, cx - 12 + i * 18, 36 + i * 3, cz + 14, 3, BLOCK.GRASS);
    game.rebuildArea(cx - 20, cx + 20, cz - 18, cz + 18);
    game.progress = new Progress();
    game.progress.level = 4;
    game.progress.score = 2480;
    game.progress.xp = 120;
    game.ui?.sync();
    window.__shotReady = true;
    window.__shotScene = scene;
    game.renderOnce();
    return;
  }

  game.mode = 'play';
  game.renderer.cinematic = null;
  game.ui?.sync();

  if (scene === 'play') {
    document.title = 'BLOCKVERSE — Meteor Apocalypse';
    game.timeOfDay = 0.55;
    const px = game.campCenter.x + 12;
    const pz = game.campCenter.z + 6;
    const py = game.world.surfaceY(px, pz) + 1;
    game.player.spawnAt(px, py, pz, -Math.PI * 0.55);
    game.player.pitch = -0.05;
    game.progress.level = 7;
    game.progress.score = 8420;
    game.progress.xp = 210;
    game.progress.stats.mined = 148;
    game.progress.stats.events = 6;
    game.progress.bossesBeaten = ['inferno', 'golem'];
    stageEvent(game, 'meteor', 2);
    // Real falling meteors frozen mid-flight, fire trails in frame — the
    // MeteorSystem's own seek(), so the rocks are the real event, not a
    // backdrop. Two rocks at different heights so both read in the lens.
    const mA = spawnMeteor(game, { target: { x: px - 2, z: pz - 1 }, fromHeight: 24, duration: 2.0 });
    const mB = spawnMeteor(game, { target: { x: px + 6, z: pz + 4 }, fromHeight: 26, duration: 2.2, color: '#ffd166' });
    if (game.meteors) {
      game.meteors.seek(mA, 0.82);
      game.meteors.seek(mB, 0.9);
    }
    game.renderer.freeCamera = {
      pos: { x: px + 7, y: py + 5.4, z: pz + 7 },
      look: { x: px - 2, y: py + 2.4, z: pz - 1 },
    };
    crater(game, px - 2, pz - 1);
    crater(game, px + 8, pz + 6);
    castRing(game, px - 1, pz - 3, py, 3.0);
    for (let i = 0; i < 5; i += 1) {
      game.entities.spawnMob('riftling', {
        x: px + (Math.random() - 0.5) * 14, y: py, z: pz + (Math.random() - 0.5) * 14,
      });
    }
    game.entities.spawnMob('alien', { x: px - 8, y: py + 4, z: pz - 4 });
    game.entities.spawn('dragon', { x: px - 10, y: py + 16, z: pz - 8 }, {
      hp: 300, color: '#ff5a6a', scale: 1.2, flying: true, hostile: false, label: 'CHAOS DRAGON',
    });
    scatterCrystals(game, px - 4, pz + 3, py, 7);
    skyShow(game, px, pz, py);
    game.renderer.burst(px - 2, py + 1, pz - 1, '#ff7a3d', 30, 5, 2);
    game.hud.toast('Meteor Apocalypse — mine the star-metal in the craters', 'chaos');
    game.hud.announce('METEOR APOCALYPSE', 'The sky is falling. Star-metal sleeps in every crater.', '#ff7a3d');
  } else if (scene === 'build') {
    document.title = 'BLOCKVERSE — Skyfall Bridge';
    game.timeOfDay = 0.18;
    const cx = game.campCenter.x - 24;
    const cz = game.campCenter.z + 4;
    game.player.spawnAt(cx, 40, cz, -Math.PI * 0.5);
    game.progress.level = 9;
    game.progress.score = 16440;
    game.progress.xp = 330;
    game.progress.hotbar = [BLOCK.PLANK, BLOCK.GLASS ?? BLOCK.ICE, BLOCK.GLOWSTONE, BLOCK.BRICK, BLOCK.STARMETAL, BLOCK.CRYSTAL, BLOCK.CLOUD, BLOCK.MOSS, BLOCK.PORTAL];
    // A bridge of planks over the frost line, with arches, lanterns and two waterfalls.
    for (let d = -16; d <= 16; d += 1) {
      for (let w = -2; w <= 2; w += 1) {
        game.world.setRaw(cx + d, 39, cz + w * 2, Math.abs(w) === 2 ? BLOCK.BRICK : BLOCK.PLANK);
      }
      if (Math.abs(d) % 5 === 0) {
        game.world.setRaw(cx + d, 40, cz - 4, BLOCK.LOG);
        game.world.setRaw(cx + d, 41, cz - 4, BLOCK.LOG);
        game.world.setRaw(cx + d, 42, cz - 4, BLOCK.GLOWSTONE);
      }
    }
    waterfall(game, cx + 9, 38, cz - 3, 9);
    waterfall(game, cx - 12, 38, cz + 4, 8);
    skyPlate(game, cx + 14, 45, cz + 10, 4, BLOCK.GRASS);
    skyPlate(game, cx - 15, 47, cz - 12, 3, BLOCK.SNOW);
    for (let i = 0; i < 3; i += 1) {
      game.renderer.portal({ x: cx - 6 + i * 6, y: 41 + i, z: cz + 7 }, ['#57e6d8', '#b46bff', '#7dff9e'][i]);
      game.renderer.beacon({ x: cx + 4 - i * 8, y: 43, z: cz - 6 }, '#ffd166');
    }
    castRing(game, cx + 1, cz + 2, 40, 2.6);
    game.entities.spawnMob('riftling', { x: cx - 4, y: 40, z: cz - 3 });
    game.entities.spawnMob('shade', { x: cx + 6, y: 42, z: cz - 5 });
    scatterCrystals(game, cx + 7, cz + 4, 40, 6);
    game.renderer.freeCamera = {
      pos: { x: cx - 10, y: 45, z: cz + 12 },
      look: { x: cx + 3, y: 40, z: cz - 1 },
    };
    game.renderer.burst(cx + 2, 41, cz, '#57e6d8', 24, 4, 2);
    game.rebuildArea(cx - 20, cx + 20, cz - 16, cz + 16);
    game.chaos.start('crystalrush', true);
    const state = game.chaos.current();
    if (state) {
      state.timer = 22;
      state.progress = 7;
    }
    game.hud.toast('Skyfall Bridge — the build site at dawn', 'good');
    game.hud.announce('SKYFALL BRIDGE', 'A player-built span over the frost line, portals lit.', '#57e6d8');
  } else {
    document.title = 'BLOCKVERSE — The Chaos King';
    game.timeOfDay = 0.8;
    const cx = game.campCenter.x + 2;
    const cz = game.campCenter.z + 2;
    game.player.spawnAt(cx - 8, 30, cz + 9, -Math.PI * 0.35);
    game.progress.level = 12;
    game.progress.score = 38200;
    game.progress.xp = 410;
    game.progress.bossesBeaten = ['inferno', 'void', 'golem', 'serpent', 'shadow'];
    crater(game, cx, cz);
    // Obsidian pillars flank the king (left/right) so they frame him instead
    // of sitting behind him and blending into his dark body.
    for (const side of [-1, 1]) {
      for (let j = 0; j < 2; j += 1) game.world.setRaw(cx + side * 11, 29 + j * 5, cz - 2, BLOCK.OBSIDIAN);
    }
    // A magenta beacon behind the king rims his horns and wings in light so
    // the dark body reads against the night instead of vanishing into it.
    game.renderer.beacon({ x: cx, y: 34, z: cz - 6 }, '#ff4dd2');
    game.world.setRaw(cx, 30, cz - 8, BLOCK.PORTAL);
    game.world.setRaw(cx + 2, 31, cz - 8, BLOCK.PORTAL);
    game.rebuildArea(cx - 10, cx + 10, cz - 10, cz + 10);
    const king = game.entities.spawnBoss('king', { x: cx, y: 31, z: cz - 2 });
    king.hp = king.maxHp * 0.62;
    game.boss = king;
    // Inferno Dragon beside the king, in the lens: it was at cx+9, which is
    // ~10 blocks right of the look line — off-frame, only its label showed.
    // Now it sits ~5 blocks right of the king, at his height, in frame.
    game.entities.spawnBoss('inferno', { x: cx + 6, y: 34, z: cz + 1 });
    for (let i = 0; i < 6; i += 1) {
      const angle = (i / 6) * Math.PI * 2;
      game.entities.spawnMob(i % 2 ? 'riftling' : 'shade', {
        x: cx + Math.cos(angle) * 7, y: 30 + (i % 3), z: cz + Math.sin(angle) * 7,
      });
    }
    game.entities.spawnMob('alien', { x: cx - 7, y: 35, z: cz - 3 });
    castRing(game, cx - 6, cz + 6, 29, 2.8);
    scatterCrystals(game, cx + 4, cz + 3, 29, 5);
    game.renderer.portal({ x: cx + 7, y: 29, z: cz - 4 }, '#b46bff');
    game.renderer.portal({ x: cx - 8, y: 29, z: cz + 2 }, '#7dff9e');
    game.renderer.portal({ x: cx + 3, y: 29, z: cz + 8 }, '#57e6d8');
    skyShow(game, cx, cz, 30);
    stageEvent(game, 'fusion', 7);
    const state = game.chaos.current();
    if (state) {
      state.timer = 48;
      state.progress = 7;
    }
    game.renderer.burst(cx, 32, cz, '#ff4dd2', 46, 8, 2.2);
    for (let i = 0; i < 3; i += 1) {
      crater(game, cx - 13 + i * 13, cz + 10);
    }
    // Camera close and level with the king's chest/head (his head is near
    // y42, his chest near y38) so the monster — horns, crown, glowing eyes,
    // wings — fills the frame instead of being a dark speck at his feet.
    game.renderer.freeCamera = {
      pos: { x: cx - 5, y: 35, z: cz + 9 },
      look: { x: cx, y: 36.5, z: cz - 2 },
    };
    game.hud.announce('THE CHAOS KING', 'Final boss of the dimension — all twenty storms in one crown.', '#ff4dd2');
    game.hud.toast('Boss raid: THE CHAOS KING and an Inferno Dragon', 'chaos');
  }

  game.rebuildArea(game.player.pos.x - 2, game.player.pos.x + 2, game.player.pos.z - 2, game.player.pos.z + 2);
  game.hud.lastHotbar = '';
  window.__shotReady = true;
  window.__shotScene = scene;
  game.renderOnce();
}
