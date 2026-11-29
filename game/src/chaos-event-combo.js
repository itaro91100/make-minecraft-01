// CHAOS COMBOS — two storms arrive together and fuse into one named disaster.
// combineChaosEvents() is not a label: its apply() runs both mechanics at once, changes the
// objective and pays a fusion bonus. The showcase and the director both call it.

import { CHAOS_COMBOS, BLOCK } from './config.js';
import { reverseGravity } from './chaos-gravity-flip.js';
import { spawnTsunami } from './chaos-tsunami.js';
import { spawnMeteor } from './chaos-meteor.js';

const FUSIONS = {
  meteor_gravity: {
    objective: 'Mine 4 star-metal while the world is upside down',
    goal: 4,
    tip: 'Meteors fall up. Watch the ground above you.',
    reward: { xp: 320, score: 260, item: [BLOCK.STARMETAL, 5] },
    apply(game) {
      reverseGravity(game, -1);
      for (let i = 0; i < 3; i += 1) {
        spawnMeteor(game, { spread: 24, radius: 3.1, fromHeight: 38, delay: 0.6 + i * 0.5 });
      }
      game.shake(1);
    },
  },
  tsunami_zombie: {
    objective: 'Banish 8 drowned riftlings before the wave reaches you',
    goal: 8,
    tip: 'The horde rides the crest. Take the high ground.',
    reward: { xp: 340, score: 280, item: [BLOCK.CRYSTAL, 8] },
    apply(game) {
      spawnTsunami(game, { height: 13, speed: 4.8, width: 64 });
      for (let i = 0; i < 4; i += 1) {
        const angle = (i / 4) * Math.PI * 2;
        game.entities.spawnMob('zombie', {
          x: game.player.pos.x + Math.cos(angle) * 8,
          y: game.player.pos.y + 1,
          z: game.player.pos.z + Math.sin(angle) * 8,
        });
      }
    },
  },
  darkness_bossraid: {
    objective: 'Survive the dark and break the thing it woke',
    goal: 1,
    tip: 'Only the boss eyes and your glowstone are visible.',
    reward: { xp: 420, score: 340, item: [BLOCK.GLOWSTONE, 8] },
    apply(game) {
      game.setDarkness(0.94);
      game.spawnBoss('void', {
        x: game.player.pos.x + 9,
        y: game.world.surfaceY(game.player.pos.x + 9 | 0, game.player.pos.z | 0) + 3,
        z: game.player.pos.z,
      });
    },
  },
  lavarain_collapse: {
    objective: 'Mine 6 voidglass while the verse falls away',
    goal: 6,
    tip: 'Every drop cools to voidglass. Do not stand still.',
    reward: { xp: 350, score: 290, item: [BLOCK.OBSIDIAN, 6] },
    apply(game) {
      for (let i = 0; i < 8; i += 1) game.spawnLavaDrop();
      game.collapseArea();
      game.shake(0.8);
    },
  },
  rift_alien: {
    objective: 'Banish 10 invaders pouring out of the gates',
    goal: 10,
    tip: 'Three doors, one sky. Nothing good is coming through.',
    reward: { xp: 360, score: 300, item: [BLOCK.PORTAL, 3] },
    apply(game) {
      for (let i = 0; i < 5; i += 1) {
        const angle = (i / 5) * Math.PI * 2;
        game.entities.spawnMob('alien', {
          x: game.player.pos.x + Math.cos(angle) * 10,
          y: game.player.pos.y + 4,
          z: game.player.pos.z + Math.sin(angle) * 10,
        });
      }
      for (let i = 0; i < 3; i += 1) {
        const angle = (i / 3) * Math.PI * 2;
        game.spawnPortal({
          x: game.player.pos.x + Math.cos(angle) * 12,
          y: game.world.surfaceY((game.player.pos.x + Math.cos(angle) * 12) | 0, (game.player.pos.z + Math.sin(angle) * 12) | 0) + 1,
          z: game.player.pos.z + Math.sin(angle) * 12,
        });
      }
    },
  },
};

/**
 * Fuse two event definitions. Returns null when they are not a known pair.
 * The result carries a combined objective, reward, tip and an apply(game) hook.
 */
export function combineChaosEvents(defA, defB) {
  if (!defA || !defB) return null;
  const base = CHAOS_COMBOS.find((combo) => combo.pair.includes(defA.id) && combo.pair.includes(defB.id));
  if (!base) return null;
  const fusion = FUSIONS[base.id] ?? {
    objective: 'Survive both storms at once',
    goal: 1,
    tip: 'Two disasters, one dimension.',
    reward: { xp: 300, score: 240, item: [BLOCK.GLOWSTONE, 4] },
    apply() {},
  };
  return {
    ...base,
    pair: [...base.pair],
    objective: fusion.objective,
    goal: fusion.goal,
    tip: fusion.tip,
    reward: fusion.reward,
    apply: fusion.apply,
    label: `${defA.name} + ${defB.name}`,
  };
}

/** All five fusions, for the codex and the title forecast. */
export function fusionList() {
  return CHAOS_COMBOS.map((combo) => ({
    ...combo,
    ...(FUSIONS[combo.id] ?? {}),
    pairNames: combo.pair,
  }));
}
