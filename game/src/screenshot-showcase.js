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
      break;
    }
    case 'dragon': {
      // Two Chaos Dragons in the free camera's view. The play scene's own
      // dragon sits 16 blocks up — above the frame — so stage these lower
      // and bigger, where the lens actually looks.
      game.entities.spawn('dragon', { x: p.x - 6, y: p.y + 8, z: p.z - 6 }, {
        hp: 320, color: '#ff5a6a', scale: 2.2, flying: true, hostile: false, label: 'CHAOS DRAGON',
      });
      game.entities.spawn('dragon', { x: p.x + 2, y: p.y + 10, z: p.z - 10 }, {
        hp: 320, color: '#ff8a3d', scale: 1.8, flying: true, hostile: false, label: 'CHAOS DRAGON',
      });
      game.entities.spawnMob('riftling', { x: p.x - 6, y: p.y, z: p.z + 4 });
      game.entities.spawnMob('riftling', { x: p.x + 5, y: p.y, z: p.z - 6 });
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
