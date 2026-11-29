// Showcase capture orchestration for BLOCKVERSE.
//
// captureShowcaseScene(game, name) is the single entry point the screenshot
// pipeline uses. It stages one of the four canonical ?shot= scenes — or a
// chaos-event variant of one — renders it once, and marks the frame ready for
// a headless capture. Everything it shows is the real game in a real, dense
// state: the base scene comes from shots.js, and each variant applies a real
// chaos mechanic synchronously (the same functions the live game calls), so a
// screenshot never needs a mock, a stock image, or a separate test build.
//
// Why synchronous: ?shot= pages render exactly one frame (main.js does not
// start the animation loop for a shot), so an event that only develops over
// ticks would be invisible. Every overlay here therefore places its visuals
// in the same call — reverseGravity lifts terrain and rolls the camera at
// once, spawnTsunami builds the wave wall and seek() walks it inland,
// spawnDragon / spawnPortal put the creatures in the scene, and setDarkness
// drops the night in one step.

import { stageShot } from './shots.js';
import { reverseGravity } from './chaos-gravity-flip.js';
import { spawnTsunami } from './chaos-tsunami.js';
import { CHAOS_EVENTS, BLOCK } from './config.js';

/**
 * Point the HUD event panel + the big announce at the variant's own event.
 * Swaps the active event state's def (no mechanic re-dispatch — the overlay
 * already staged the real mechanic) so the panel and the banner match the
 * shot instead of keeping the base scene's event.
 */
function setVariantEvent(game, id) {
  const def = CHAOS_EVENTS.find((e) => e.id === id);
  if (!def) return;
  const state = game.chaos.current();
  if (state) {
    state.def = def;
    state.timer = Math.max(12, def.duration - 6);
    state.progress = Math.min(2, def.goal ?? 2);
  }
  game.hud.announce(def.name, def.blurb, def.color);
}

/** The ten scenes the capture pipeline shoots: four canonical + six event variants. */
export const SHOWCASE_SCENES = [
  {
    name: 'title', base: 'title', event: null,
    title: 'Title — the Chaos Dimension waits',
    blurb: 'Cinematic orbit over the camp: the Chaos Dragon overhead, portals, BOT cast ring, floating sky plates, crystal sprinkles and the full title card with the chaos forecast.',
  },
  {
    name: 'play', base: 'play', event: null,
    title: 'Play — Meteor Apocalypse',
    blurb: 'Mid-event free camera over two fresh star-metal craters: falling meteors, rifts, riftlings, an alien, the dragon and a full live HUD.',
  },
  {
    name: 'build', base: 'build', event: null,
    title: 'Build — Skyfall Bridge',
    blurb: 'A player-built plank span with brick rails, lantern posts, two waterfalls, three portals, two floating islands and companions at dawn.',
  },
  {
    name: 'boss', base: 'boss', event: null,
    title: 'Boss — The Chaos King',
    blurb: 'The three-phase final boss at 62% health, an Inferno Dragon beside him, a ring of shades and riftlings, portals, meteors and the boss bar.',
  },
  {
    name: 'play-gravity', base: 'play', event: 'gravity',
    title: 'Play — Meteor + Gravity Flip',
    blurb: 'The Meteor Apocalypse fused with a Gravity Flip: the camera rolls upside down, terrain hangs in the sky, a rift tears open above the craters.',
  },
  {
    name: 'play-tsunami', base: 'play', event: 'tsunami',
    title: 'Play — Tsunami Disaster',
    blurb: 'A wall of water walks inland over the meteor craters: the wave crest, foam and spray, the tide already flooding the camp.',
  },
  {
    name: 'play-dragon', base: 'play', event: 'dragon',
    title: 'Play — Chaos Dragon',
    blurb: 'Two Chaos Dragons circle the meteor field while riftlings swarm the craters and the HUD counts the storm down.',
  },
  {
    name: 'play-rift', base: 'play', event: 'rift',
    title: 'Play — Dimension Rift',
    blurb: 'Three rifts tear open across the meteor field, portals glowing violet, teal and green, riftlings pouring through.',
  },
  {
    name: 'play-seedbloom', base: 'play', event: 'seedbloom',
    title: 'Play — Seedbloom',
    blurb: 'A seed mid-growth beside a finished crystal tree: the brief\u2019s own twist — seeds you plant that grow into blocks — sprouting in the meteor field while the HUD counts the storm down.',
  },
  {
    name: 'play-crumbling', base: 'play', event: 'crumbling',
    title: 'Play — Crumbling Sky Isles',
    blurb: 'A floating isle crumbling at its rim above the meteor field, debris falling, a plank bridge reaching out from its edge — the brief\u2019s own twist: build outward or fall.',
  },
  {
    name: 'boss-lavarain', base: 'boss', event: 'lavarain',
    title: 'Boss — Lava Rain over the King',
    blurb: 'Lava streaks the sky above the Chaos King arena while the Inferno Dragon circles and the boss bar burns.',
  },
  {
    name: 'title-night', base: 'title', event: 'darkness',
    title: 'Title — Darkness Night',
    blurb: 'The camp at night: the title card glows, light orbs drift, portals and crystals are the only colour in the dark.',
  },
];

export const SHOWCASE_NAMES = SHOWCASE_SCENES.map((scene) => scene.name);

export function showcaseScene(name) {
  return SHOWCASE_SCENES.find((scene) => scene.name === name)
    ?? SHOWCASE_SCENES.find((scene) => scene.name === 'play');
}

/**
 * Apply one chaos-event overlay synchronously, on top of an already-staged
 * base scene. Uses the game's own mechanic entry points, so the overlay is
 * the real event — not a painted backdrop.
 */
function applyEventOverlay(game, event) {
  const p = game.player.pos;
  switch (event) {
    case 'gravity': {
      // Inverts gravity, rolls the camera 180 degrees, lifts terrain into
      // the sky and opens a rift — all in one call. The meteor already
      // active in the play scene fuses with it (Meteor + Gravity Flip).
      // A ?shot= page renders exactly one frame, so snap the roll to full
      // and run the flip forward ~3s: the camera roll lerps and the debris
      // lifts over time, and neither would show in a single fresh frame.
      reverseGravity(game, -1);
      game.renderer.gravityRoll = Math.PI;
      for (let i = 0; i < 3; i += 1) game.gravityFlip.update(1.0);
      setVariantEvent(game, 'gravity');
      break;
    }
    case 'tsunami': {
      // Builds the wave wall, then walks it 28 blocks inland so the capture
      // catches it mid-approach, crest and foam over the craters. The wave
      // travels toward +direction and ends up 6 blocks on the -direction
      // side of the player — so aim it north-west, into the free camera's
      // view (the default +z would put it behind the camera, invisible).
      spawnTsunami(game, { height: 12, width: 56, direction: { x: 0.7, z: 0.7 } });
      game.tsunami.seek(28);
      // The wave wall is built at y=0 but the camp sits near y30, so without
      // this the wall is buried underground. Raise it to the terrain surface
      // so the wall towers over the camp.
      const wave = game.tsunami.wave;
      if (wave) {
        const wx = wave.origin.x + wave.direction.x * wave.travel;
        const wz = wave.origin.z + wave.direction.z * wave.travel;
        const sy = game.world.surfaceY(Math.round(wx), Math.round(wz));
        wave.group.position.y = sy - 1;
      }
      setVariantEvent(game, 'tsunami');
      break;
    }
    case 'dragon': {
      // Two Chaos Dragons in the free camera's view, centred in the lens.
      // The play scene's own dragon sits 16 blocks up — above the frame —
      // so stage these lower, bigger and on the camera's look line, where
      // the lens actually looks, instead of at the frame's top edge.
      // (Fix 2: the first re-stage still parked them on the meteor orb and
      // under the banner, so the pink one hid behind the orb. Now they sit
      // left and right of the look target — computed from the camera's
      // right vector (0.66, 0, -0.75) — at the look target's height, clear
      // of the meteor and the banner.)
      game.entities.spawn('dragon', { x: p.x - 5, y: p.y + 3.5, z: p.z + 2 }, {
        hp: 320, color: '#ff5a6a', scale: 1.9, flying: true, hostile: false, label: 'CHAOS DRAGON',
      });
      game.entities.spawn('dragon', { x: p.x + 1, y: p.y + 4.5, z: p.z - 4 }, {
        hp: 320, color: '#ff8a3d', scale: 1.7, flying: true, hostile: false, label: 'CHAOS DRAGON',
      });
      game.entities.spawnMob('riftling', { x: p.x - 6, y: p.y, z: p.z + 4 });
      game.entities.spawnMob('riftling', { x: p.x + 5, y: p.y, z: p.z - 6 });
      setVariantEvent(game, 'dragon');
      break;
    }
    case 'rift': {
      // Three rifts tear open around the player, each a glowing portal.
      for (let i = 0; i < 3; i += 1) {
        const angle = (i / 3) * Math.PI * 2 + 0.6;
        const x = Math.round(p.x + Math.cos(angle) * 9);
        const z = Math.round(p.z + Math.sin(angle) * 9);
        const y = game.world.surfaceY(x, z) + 1;
        game.spawnPortal({ x, y, z });
        game.renderer.portal({ x, y, z }, ['#b46bff', '#57e6d8', '#7dff9e'][i]);
      }
      game.entities.spawnMob('riftling', { x: p.x - 4, y: p.y, z: p.z + 5 });
      game.entities.spawnMob('riftling', { x: p.x + 6, y: p.y, z: p.z + 3 });
      setVariantEvent(game, 'rift');
      break;
    }
    case 'seedbloom': {
      // The brief's own twist, staged in the meteor field: a sprout
      // mid-growth and a finished crystal tree, both real plots grown by the
      // SeedbloomSystem in the same call. They sit in the FOREGROUND band
      // on the OPEN WEST ground (verified live: surfaceY == heights there,
      // 27–30) — the east side is a 30–60-high spire forest, and a seed
      // planted on a spire grows into the world ceiling and clips away.
      // The bloom is the hero, centre-left and five blocks tall; the sprout
      // and the sapling flank it to the left. The hotbar already carries
      // seeds (START_PACK), and the panel + banner name the event.
      game.progress.addBlock(BLOCK.SEED, 3);
      const bloom = game.seedbloom.growAt(Math.round(p.x - 2), Math.round(p.y), Math.round(p.z + 4), 3);
      const sprout = game.seedbloom.growAt(Math.round(p.x - 6), Math.round(p.y), Math.round(p.z + 4), 1);
      const sapling = game.seedbloom.growAt(Math.round(p.x - 8), Math.round(p.y), Math.round(p.z + 6), 2);
      if (bloom) game.renderer.burst(bloom.x, bloom.y + 3, bloom.z, '#57e6d8', 18, 3, 1.4);
      if (sprout) game.renderer.burst(sprout.x, sprout.y + 1, sprout.z, '#7dff9e', 12, 2.4, 1.2);
      setVariantEvent(game, 'seedbloom');
      break;
    }
    case 'crumbling': {
      // The brief's own twist, staged above the meteor field: a floating
      // isle hung in the sky ahead of the camera, its rim already crumbled
      // ragged, debris falling, a plank bridge reaching out from its edge
      // toward the camera — and a BOT standing on it, so the scale reads.
      // The isle sits at py+4 (upper-middle of the frame, under the banner),
      // not py+6: py+6 hung its crown above the lens. It is right of the
      // dragon (left of frame) and clear of the meteors (centre), so all
      // three read at once.
      const isle = game.isles.buildIsle(Math.round(p.x - 1), Math.round(p.y + 4), Math.round(p.z - 4), 6);
      game.isles.crumbleEdge(isle, 10);
      // A bridge outward from the isle's near edge, toward the camera.
      const by = isle.cy;
      for (let i = 0; i < 8; i += 1) {
        game.world.setRaw(isle.cx + 4 + i, by, isle.cz + 4 + i, BLOCK.PLANK);
        if (i % 2 === 0) game.world.setRaw(isle.cx + 4 + i, by + 1, isle.cz + 3 + i, BLOCK.LOG);
      }
      game.rebuildArea(isle.cx - 8, isle.cx + 12, isle.cz - 8, isle.cz + 12);
      game.entities.spawn('companion', { x: isle.cx, y: by + 1.2, z: isle.cz }, {
        label: 'BOT Pebble', color: '#8fb3ff', hostile: false,
      });
      game.renderer.burst(isle.cx, by + 1, isle.cz, '#d7b3ff', 16, 3, 1.6);
      game.renderer.burst(isle.cx + 5, by - 1, isle.cz + 2, '#c9a36b', 12, 2.6, 1.4);
      setVariantEvent(game, 'crumbling');
      break;
    }
    case 'lavarain': {
      // Lava streaks frozen mid-fall over the boss arena, plus impact
      // bursts. Aim at the Chaos King (the frame's centre), not the player
      // — the player stands at the arena's edge, out of the lens. Keep the
      // streaks low (boss height +2..+9): the boss camera looks slightly
      // down, so a streak starting 16 blocks up is above the frame.
      const c = game.boss?.pos ?? p;
      for (let i = 0; i < 5; i += 1) {
        const x = c.x + (i - 2) * 5;
        const z = c.z - 6 + (i % 2) * 10;
        game.renderer.meteor(
          { x: x + 3, y: c.y + 9, z: z - 2 },
          { x, y: c.y + 2, z },
          i % 2 ? '#ff5a1f' : '#ffd166',
          900,
        );
      }
      game.renderer.burst(c.x, c.y + 2, c.z, '#ff5a1f', 26, 5, 2);
      game.chaos.start('lavarain', true);
      setVariantEvent(game, 'lavarain');
      break;
    }
    case 'darkness': {
      // Night falls in one step; light orbs and glowstone keep the camp lit.
      game.setDarkness(0.86);
      for (let i = 0; i < 5; i += 1) {
        const angle = (i / 5) * Math.PI * 2;
        game.spawnPickup('light', {
          x: p.x + Math.cos(angle) * 7,
          y: p.y + 2 + (i % 2),
          z: p.z + Math.sin(angle) * 7,
        });
      }
      setVariantEvent(game, 'darkness');
      break;
    }
    default:
      break;
  }
}

/**
 * Stage a showcase scene and render it once for capture.
 *
 * @param {object} game the live Game instance
 * @param {string} name a SHOWCASE_NAMES entry ('title' | 'play' | 'build' |
 *   'boss' | 'play-gravity' | 'play-tsunami' | 'play-dragon' | 'play-rift' |
 *   'boss-lavarain' | 'title-night'); anything else falls back to 'play'
 * @returns the capture manifest entry for this shot: name, base scene,
 *   event, title, blurb, viewport size and ready flag
 */
export function captureShowcaseScene(game, name) {
  const scene = showcaseScene(name);
  // Hold the ready flag until the overlay is in and the frame is rendered,
  // so a capture never catches the base scene before its variant lands.
  window.__shotReady = false;
  stageShot(game, scene.base);
  if (scene.event) applyEventOverlay(game, scene.event);
  game.rebuildArea(game.player.pos.x - 2, game.player.pos.x + 2, game.player.pos.z - 2, game.player.pos.z + 2);
  game.renderOnce();
  window.__shotReady = true;
  window.__shotScene = scene.name;
  return {
    name: scene.name,
    scene: scene.base,
    event: scene.event,
    title: scene.title,
    blurb: scene.blurb,
    width: window.innerWidth,
    height: window.innerHeight,
    ready: window.__shotReady === true,
  };
}
