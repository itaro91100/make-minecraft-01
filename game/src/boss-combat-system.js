// Boss combat: phases, telegraphed attacks and arena hazards.
// executeBossPhase() is called every frame for a boss. It raises a visible warning before an
// attack (ground ring, arm wind-up, HUD callout), executes a different move set per phase,
// changes the arena between phases and escalates THE CHAOS KING into all twenty storms.

import { THREE } from './three.js';
import { BLOCK } from './config.js';
import { spawnMeteor } from './chaos-meteor.js';
import { reverseGravity } from './chaos-gravity-flip.js';

const ATTACKS = [
  { id: 'slam', name: 'KING SLAM', color: '#ff4dd2', warn: 1.15, minPhase: 1 },
  { id: 'beam', name: 'CHAOS BEAM', color: '#ff8ad4', warn: 0.95, minPhase: 1 },
  { id: 'summon', name: 'RIFT CALL', color: '#b46bff', warn: 1.1, minPhase: 1 },
  { id: 'meteors', name: 'METEOR CROWN', color: '#ff7a3d', warn: 1.35, minPhase: 2 },
  { id: 'gravity', name: 'INVERTED THRONE', color: '#8fb3ff', warn: 1.2, minPhase: 2 },
  { id: 'beamSweep', name: 'CROWN SWEEP', color: '#ff4dd2', warn: 1.0, minPhase: 3 },
];

function ringAt(game, pos, radius, color, opacity = 0.75) {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(radius * 0.82, radius, 44),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false }),
  );
  ring.rotation.x = -Math.PI / 2;
  const y = game.world.surfaceY(Math.floor(pos.x), Math.floor(pos.z)) + 1.06;
  ring.position.set(pos.x, y, pos.z);
  game.renderer.scene.add(ring);
  return ring;
}

/** Telegraph a move: a warning ring where it will land and a HUD line. */
export function telegraphAttack(game, boss, type, targetPos, delayOverride) {
  const def = ATTACKS.find((attack) => attack.id === type) ?? ATTACKS[0];
  if (boss.telegraph) game.renderer.scene.remove(boss.telegraph.ring);
  const target = targetPos ?? { x: game.player.pos.x, z: game.player.pos.z };
  const ring = ringAt(game, target, type === 'summon' ? 3.2 : 4.6, def.color, 0.9);
  boss.telegraph = { type: def.id, name: def.name, color: def.color, timer: delayOverride ?? def.warn, total: delayOverride ?? def.warn, ring, target };
  game.audio.sfx('warning');
  game.hud.toast(`${boss.boss?.name ?? 'BOSS'} WINDING UP — ${def.name}`, 'warn');
  if (boss.body?.userData?.arms) {
    boss.body.userData.arms[0].rotation.x = -0.9;
    boss.body.userData.arms[1].rotation.x = -0.9;
  }
  return boss.telegraph;
}

function pulseTelegraph(game, boss, dt) {
  const tell = boss.telegraph;
  if (!tell) return;
  tell.timer -= dt;
  const k = 1 - tell.timer / tell.total;
  tell.ring.scale.setScalar(0.85 + k * 0.45);
  tell.ring.material.opacity = 0.55 + Math.sin(tell.timer * 22) * 0.3;
  if (Math.random() < dt * 12) {
    game.renderer.burst(tell.ring.position.x, tell.ring.position.y + 0.4, tell.ring.position.z, tell.color, 1, 1.2, 0.5);
  }
  if (tell.timer > 0) return;
  game.renderer.scene.remove(tell.ring);
  const attack = tell;
  boss.telegraph = null;
  executeAttack(game, boss, attack);
}

/** Run the actual attack once the telegraph expires. */
export function executeAttack(game, boss, tell) {
  const p = game.player;
  const bossPos = boss.pos;
  const y = bossPos.y;
  if (tell.type === 'slam') {
    game.shake(1.1);
    game.renderer.burst(tell.target.x, y + 0.6, tell.target.z, '#ff4dd2', 42, 8, 1.2);
    game.renderer.burst(bossPos.x, y + 1, bossPos.z, '#ffd166', 26, 6, 0.9);
    for (let i = 0; i < 6; i += 1) {
      const angle = (i / 6) * Math.PI * 2;
      game.world.setRaw(Math.round(tell.target.x + Math.cos(angle) * 2), Math.round(y), Math.round(tell.target.z + Math.sin(angle) * 2), BLOCK.EMBER);
    }
    game.rebuildArea(tell.target.x - 3, tell.target.x + 3, tell.target.z - 3, tell.target.z + 3);
    if (Math.hypot(p.pos.x - tell.target.x, p.pos.z - tell.target.z) < 5) game.hurtPlayer(30, 'the king\'s slam');
  } else if (tell.type === 'beam') {
    const from = { x: bossPos.x, y: y + 4.2, z: bossPos.z };
    const to = { x: p.pos.x, y: p.pos.y + 1, z: p.pos.z };
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.9, 1, 8),
      new THREE.MeshBasicMaterial({ color: '#ff4dd2', transparent: true, opacity: 0.8 }),
    );
    const len = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
    beam.scale.y = len;
    beam.position.set((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
    beam.lookAt(to.x, to.y, to.z);
    beam.rotateX(Math.PI / 2);
    game.renderer.scene.add(beam);
    game.renderer.burst(to.x, to.y, to.z, '#ff8ad4', 30, 5, 1);
    if (Math.random() < 0.8) game.hurtPlayer(16, 'the chaos beam');
    setTimeout(() => game.renderer.scene.remove(beam), 350);
  } else if (tell.type === 'summon') {
    for (let i = 0; i < (boss.phase >= 3 ? 4 : 2); i += 1) {
      const angle = Math.random() * Math.PI * 2;
      game.entities.spawnMob(i % 2 ? 'riftling' : 'shade', {
        x: tell.target.x + Math.cos(angle) * 3.5,
        y: y + 2,
        z: tell.target.z + Math.sin(angle) * 3.5,
      });
    }
    game.spawnPortal({ x: tell.target.x, y: Math.round(y), z: tell.target.z });
    game.renderer.burst(tell.target.x, y + 1, tell.target.z, '#b46bff', 24, 4, 1);
  } else if (tell.type === 'meteors') {
    for (let i = 0; i < (boss.phase >= 3 ? 4 : 2); i += 1) {
      spawnMeteor(game, { near: p.pos, spread: 18, radius: 2.8, duration: 1.7, delay: 0.3 * i });
    }
    game.shake(0.7);
  } else if (tell.type === 'gravity') {
    reverseGravity(game, -1);
    game.gravityRestoreAt = game.elapsed + 4.5;
    game.shake(0.8);
    game.renderer.burst(bossPos.x, y + 3, bossPos.z, '#8fb3ff', 40, 7, 1.4);
  } else if (tell.type === 'beamSweep') {
    for (let i = 0; i < 3; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const spot = { x: p.pos.x + Math.cos(angle) * 5, z: p.pos.z + Math.sin(angle) * 5 };
      const ring = ringAt(game, spot, 2.6, '#ff4dd2', 0.8);
      setTimeout(() => {
        game.renderer.scene.remove(ring);
        game.renderer.burst(spot.x, p.pos.y + 1, spot.z, '#ff4dd2', 20, 5, 1);
        if (Math.hypot(p.pos.x - spot.x, p.pos.z - spot.z) < 3.4) game.hurtPlayer(18, 'the crown sweep');
      }, 500 + i * 240);
    }
  }
  game.audio.sfx('boss');
}

/** Phase transition: heal a sliver, change the arena, announce, clear the telegraph. */
export function enterBossPhase(game, boss, phase) {
  boss.phase = phase;
  if (boss.telegraph) {
    game.renderer.scene.remove(boss.telegraph.ring);
    boss.telegraph = null;
  }
  boss.hp = Math.min(boss.maxHp, boss.hp + boss.maxHp * 0.08);
  game.hud.announce(
    `${boss.boss?.name ?? 'THE CHAOS KING'} — PHASE ${phase}`,
    phase === 2 ? 'The throne inverts. The crown opens.' : 'All twenty storms answer the crown.',
    phase === 3 ? '#ff8ad4' : '#ff4dd2',
  );
  game.shake(1);
  game.renderer.burst(boss.pos.x, boss.pos.y + 3, boss.pos.z, '#ff4dd2', 60, 9, 1.8);
  // Arena hazards: pillars of fire, then a field of rifts.
  const count = phase === 2 ? 6 : 9;
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2;
    const x = Math.round(boss.pos.x + Math.cos(angle) * 9);
    const z = Math.round(boss.pos.z + Math.sin(angle) * 9);
    const gy = game.world.surfaceY(x, z);
    game.world.setRaw(x, gy + 1, z, phase === 2 ? BLOCK.EMBER : BLOCK.PORTAL);
    game.renderer.burst(x, gy + 1, z, phase === 2 ? '#ff7a3d' : '#b46bff', 14, 3, 1);
  }
  game.rebuildArea(boss.pos.x - 11, boss.pos.x + 11, boss.pos.z - 11, boss.pos.z + 11);
  return phase;
}

/**
 * One frame of boss logic. Returns the current phase.
 * Only the king has the full storm kit; other bosses keep their own light patterns.
 */
export function executeBossPhase(game, boss, dt) {
  if (!boss || boss.dead) return boss?.phase ?? 1;
  const ratio = boss.hp / boss.maxHp;
  const truePhase = ratio <= 0.22 ? 3 : ratio <= 0.55 ? 2 : 1;
  if (truePhase > boss.phase) enterBossPhase(game, boss, truePhase);

  if (boss.boss?.id !== 'king') {
    boss.attackTimer -= dt;
    if (boss.attackTimer <= 0) {
      boss.attackTimer = boss.attackEvery;
      game.bossSpecial(boss);
    }
    return boss.phase;
  }

  pulseTelegraph(game, boss, dt);
  boss.attackTimer -= dt;
  if (!boss.telegraph && boss.attackTimer <= 0) {
    const pool = ATTACKS.filter((attack) => attack.minPhase <= boss.phase);
    const pick = pool[Math.floor(Math.random() * pool.length)];
    boss.attackTimer = Math.max(1.5, 4.2 - boss.phase * 0.7);
    telegraphAttack(game, boss, pick.id, null);
  }
  return boss.phase;
}
