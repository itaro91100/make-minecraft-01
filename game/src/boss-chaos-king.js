// THE CHAOS KING — the final boss, built as a real monster.
// A horned, crowned, winged colossus with glowing eyes, a chest rift, clawed arms, a bladed
// tail and an orbiting crown of shards. spawnChaosKing() creates the entity and its arena
// sigil; animateChaosKing() drives the body every frame.

import { THREE } from './three.js';
import { BLOCK, BOSSES } from './config.js';

function box(w, h, d, color, x, y, z, emissive = 0.16) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: emissive }),
  );
  mesh.position.set(x, y, z);
  return mesh;
}

function glowBox(w, h, d, color, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color }));
  mesh.position.set(x, y, z);
  return mesh;
}

/** The full king body. The group is centred on the entity origin (feet at y=0). */
export function buildChaosKing(THREE_, color = '#ff4dd2', scale = 1) {
  const g = new THREE_.Group();
  const obsidian = '#241028';
  const magenta = color;
  const trim = '#ffd166';

  // Legs, hooves and a tattered skirt.
  for (const side of [-1, 1]) {
    g.add(box(0.62, 1.5, 0.7, obsidian, side * 0.55, 0.78, 0));
    g.add(box(0.8, 0.35, 1.0, '#3a1840', side * 0.55, 0.18, 0.1));
    g.add(box(0.34, 2.0, 0.16, magenta, side * 0.55, 1.1, 0.5, 0.4));
    g.add(box(0.3, 0.3, 0.9, trim, side * 0.55, 1.55, 0.15));
  }
  g.add(box(1.5, 0.7, 1.0, obsidian, 0, 1.85, 0));

  // Torso with a cracked chest rift.
  g.add(box(2.2, 1.8, 1.15, obsidian, 0, 3.0, 0));
  g.add(box(1.6, 1.2, 1.25, '#3a1840', 0, 3.15, 0.02));
  const rift = glowBox(0.42, 1.05, 0.16, '#ff4dd2', 0, 3.15, 0.62);
  g.add(rift);
  g.add(box(0.16, 0.7, 0.14, '#ffe066', 0.26, 3.2, 0.64));
  g.add(box(0.14, 0.4, 0.14, '#ffe066', -0.3, 3.42, 0.64));
  for (const side of [-1, 1]) {
    g.add(box(0.8, 0.5, 1.0, '#4a1f52', side * 0.85, 3.85, 0));
    g.add(box(0.22, 0.45, 0.22, trim, side * 1.25, 4.15, 0.1, 0.5));
  }
  g.add(box(2.5, 0.28, 1.1, '#3a1840', 0, 2.2, 0));

  // Arms: shoulder, forearm, three claws each.
  const arms = [];
  for (const side of [-1, 1]) {
    const shoulder = new THREE_.Group();
    shoulder.position.set(side * 1.35, 3.65, 0);
    shoulder.add(box(0.62, 1.35, 0.62, obsidian, 0, -0.5, 0));
    shoulder.add(box(0.5, 1.1, 0.5, '#3a1840', side * 0.18, -1.55, 0.05));
    for (let i = -1; i <= 1; i += 1) {
      shoulder.add(box(0.13, 0.6, 0.13, trim, side * 0.18 + i * 0.18, -2.25, 0.18, 0.5));
    }
    shoulder.add(box(0.7, 0.3, 0.7, magenta, 0, -1.1, 0, 0.5));
    g.add(shoulder);
    arms.push(shoulder);
  }

  // Head, jaw, horns and the five-point crown.
  const headGroup = new THREE_.Group();
  headGroup.position.set(0, 4.65, 0);
  headGroup.add(box(1.0, 0.95, 0.95, '#3a1840', 0, 0, 0));
  headGroup.add(box(0.55, 0.18, 0.9, '#120816', 0, -0.48, 0.02));
  for (let i = -3; i <= 3; i += 1) {
    headGroup.add(box(0.09, 0.2, 0.06, '#e8f6ff', i * 0.13, -0.48, 0.48));
  }
  const eyeL = glowBox(0.26, 0.14, 0.1, '#ffe066', -0.24, 0.1, 0.49);
  const eyeR = glowBox(0.26, 0.14, 0.1, '#ffe066', 0.24, 0.1, 0.49);
  headGroup.add(eyeL, eyeR);
  for (const side of [-1, 1]) {
    const horn = box(0.16, 0.9, 0.16, '#d8c7a0', side * 0.5, 0.66, -0.1);
    horn.rotation.z = side * -0.45;
    headGroup.add(horn);
    const horn2 = box(0.12, 0.52, 0.12, '#d8c7a0', side * 0.68, 1.02, -0.1);
    horn2.rotation.z = side * -0.8;
    headGroup.add(horn2);
  }
  headGroup.add(box(1.25, 0.22, 1.1, trim, 0, 0.52, 0));
  for (let i = -2; i <= 2; i += 1) {
    headGroup.add(box(0.15, 0.55 - Math.abs(i) * 0.08, 0.15, i === 0 ? '#ff4dd2' : trim, i * 0.27, 0.78, 0.42, 0.5));
  }
  g.add(headGroup);

  // Two layers of wings.
  const wingL = new THREE_.Group();
  const wingR = new THREE_.Group();
  for (const [group, side] of [[wingL, -1], [wingR, 1]]) {
    group.position.set(side * 0.95, 3.7, -0.35);
    group.add(box(2.0, 0.16, 1.15, '#5a1f63', side * 1.0, 0, 0));
    group.add(box(1.4, 0.14, 0.75, '#7a2f8a', side * 1.0, -0.55, 0.15));
    group.add(box(0.12, 1.1, 0.12, '#c084fc', side * 1.85, 0.3, 0, 0.5));
    group.add(box(0.1, 0.8, 0.1, '#c084fc', side * 1.45, 0.05, 0.35, 0.5));
    group.rotation.z = side * -0.18;
    g.add(group);
  }

  // Bladed tail.
  const tail = new THREE_.Group();
  tail.position.set(0, 2.2, -0.55);
  let prev = tail;
  for (let i = 0; i < 4; i += 1) {
    const seg = new THREE_.Group();
    seg.position.set(0, 0, -0.7);
    seg.add(box(0.4 - i * 0.05, 0.4 - i * 0.05, 0.78, i % 2 ? '#3a1840' : obsidian, 0, 0, 0));
    prev.add(seg);
    prev = seg;
  }
  prev.add(box(0.18, 0.9, 0.18, trim, 0, 0.35, -0.2, 0.5));
  g.add(tail);

  // Orbiting crown shards.
  const shards = new THREE_.Group();
  for (let i = 0; i < 7; i += 1) {
    const angle = (i / 7) * Math.PI * 2;
    const shard = box(0.18, 0.65, 0.18, i % 2 ? trim : magenta, Math.cos(angle) * 2.3, 2.1 + (i % 3) * 0.5, Math.sin(angle) * 2.3, 0.6);
    shard.userData.angle = angle;
    shards.add(shard);
  }
  g.add(shards);

  // Aura ring at the feet and a magenta halo over the crown.
  const aura = new THREE_.Mesh(
    new THREE_.TorusGeometry(2.15, 0.09, 8, 44),
    new THREE_.MeshBasicMaterial({ color: '#ff4dd2', transparent: true, opacity: 0.85 }),
  );
  aura.rotation.x = Math.PI / 2;
  aura.position.y = 0.12;
  g.add(aura);
  const halo = new THREE_.Mesh(
    new THREE_.TorusGeometry(1.55, 0.1, 8, 40),
    new THREE_.MeshBasicMaterial({ color: '#ff4dd2' }),
  );
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 5.5;
  g.add(halo);

  g.userData = { wings: [wingL, wingR], halo, arms, head: headGroup, eyes: [eyeL, eyeR], shards, rift, tail, aura };
  g.scale.setScalar(scale);
  return g;
}

/** Pose the king for animation and screenshots. */
export function animateChaosKing(entity, age, dt, phase = 1) {
  const body = entity.body;
  if (!body?.userData) return;
  const data = body.userData;
  const flap = Math.sin(age * (3.5 + phase)) * (0.35 + phase * 0.08);
  if (data.wings) {
    data.wings[0].rotation.z = -0.18 - flap;
    data.wings[1].rotation.z = 0.18 + flap;
  }
  if (data.arms) {
    data.arms[0].rotation.x = Math.sin(age * 2.1) * 0.28 - 0.1;
    data.arms[1].rotation.x = -Math.sin(age * 2.1) * 0.28 - 0.1;
  }
  if (data.head) data.head.rotation.y = Math.sin(age * 0.8) * 0.18;
  if (data.halo) data.halo.rotation.z += dt * 1.1;
  if (data.aura) {
    data.aura.rotation.z += dt * 0.8;
    data.aura.material.opacity = 0.55 + Math.sin(age * 4) * 0.25;
  }
  if (data.eyes) {
    const glow = 0.7 + Math.sin(age * 6) * 0.3;
    data.eyes[0].material.color.setRGB(1, glow, 0.15);
    data.eyes[1].material.color.setRGB(1, glow, 0.15);
  }
  if (data.rift) data.rift.scale.y = 1 + Math.sin(age * 5) * 0.08;
  if (data.shards) {
    for (const shard of data.shards.children) {
      shard.userData.angle += dt * 0.5;
      shard.position.x = Math.cos(shard.userData.angle) * 2.3;
      shard.position.z = Math.sin(shard.userData.angle) * 2.3;
      shard.rotation.y += dt * 2;
    }
  }
}

/** Spawn THE CHAOS KING with his arena sigil. */
export function spawnChaosKing(game, pos) {
  const def = BOSSES.find((boss) => boss.id === 'king');
  const boss = game.entities.spawn('king', pos, {
    hp: def.hp,
    color: def.color,
    scale: 2.35,
    speed: 2.1,
    damage: 24,
    radius: 2.6,
    flying: false,
    boss: { ...def },
    label: def.name,
    attackEvery: 2.2,
  });
  boss.maxHp = def.hp;
  boss.hp = def.hp;
  boss.phase = 1;
  boss.arena = { x: pos.x, z: pos.z, radius: 14 };
  game.boss = boss;

  // A burning sigil and pillars mark the arena.
  const sigil = new THREE.Mesh(
    new THREE.RingGeometry(5.4, 6.2, 64),
    new THREE.MeshBasicMaterial({ color: '#ff4dd2', transparent: true, opacity: 0.75, side: THREE.DoubleSide }),
  );
  sigil.rotation.x = -Math.PI / 2;
  const y = game.world.surfaceY(pos.x | 0, pos.z | 0) + 1.05;
  sigil.position.set(pos.x, y, pos.z);
  game.renderer.scene.add(sigil);
  boss.sigil = sigil;
  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * Math.PI * 2;
    const x = Math.round(pos.x + Math.cos(angle) * 7);
    const z = Math.round(pos.z + Math.sin(angle) * 7);
    const py = game.world.surfaceY(x, z) + 1;
    game.world.setRaw(x, py, z, BLOCK.OBSIDIAN);
    game.world.setRaw(x, py + 1, z, BLOCK.CRYSTAL);
    game.world.setRaw(x, py + 2, z, BLOCK.PORTAL);
    game.renderer.burst(x, py + 2, z, '#ff4dd2', 8, 2, 1);
  }
  game.rebuildArea(pos.x - 9, pos.x + 9, pos.z - 9, pos.z + 9);
  game.audio.sfx('boss');
  game.shake(1.2);
  return boss;
}
