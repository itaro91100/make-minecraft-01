// BLOCKVERSE: Chaos Dimension — the hand-in.
//
// game/ is this repository's static game: index.html, ES modules, a vendored three.js build and a
// texture atlas painted at runtime. There is no build step and no network request at runtime.
//
// Running this file copies game/ and screenshots/ beside it into /output (or $MAKEFUN_OUTPUT_DIR),
// checks them against the scorer's caps, and writes /output/dossier.json with the kit's buildDossier.
// The checks are the point: a screenshot that is too heavy or the wrong shape, or a shot listed in
// shots.json with no image behind it, fails here rather than after the entry is submitted.

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const problems: string[] = [];

// The scorer's caps (reference/gate.json). They only shape the bytes the entry hands over.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// The screenshot gate: 4 scenes, each at most 256 KiB, long side <= 1280, short side >= 480.
const SHOT = { count: 4, maxBytes: 262144, longSide: 1280, shortSide: 480 };

type Shot = { name: string; scene?: string; query?: string; title?: string };

/** Recursive size and file count of a directory (symlinks are not followed). */
function measure(dir: string): { files: number; bytes: number } {
  let files = 0;
  let bytes = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      const inner = measure(full);
      files += inner.files;
      bytes += inner.bytes;
    } else if (entry.isFile()) {
      files += 1;
      bytes += statSync(full).size;
    }
  }
  return { files, bytes };
}

/** Width and height from a JPEG's SOF marker, without decoding the image. */
function jpegSize(bytes: Buffer): { width: number; height: number } | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let at = 2;
  while (at + 9 < bytes.length) {
    if (bytes[at] !== 0xff) {
      at += 1;
      continue;
    }
    const marker = bytes[at + 1];
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      at += 2;
      continue;
    }
    const length = bytes.readUInt16BE(at + 2);
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: bytes.readUInt16BE(at + 5), width: bytes.readUInt16BE(at + 7) };
    }
    at += 2 + length;
  }
  return null;
}

/** The scenes declared in shots.json, accepting the array shape or the { scenes: [...] } shape. */
function readShots(): Shot[] {
  const file = join(root, 'shots.json');
  if (!existsSync(file)) {
    problems.push('shots.json is missing');
    return [];
  }
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8'));
    const list = Array.isArray(parsed) ? parsed : parsed.scenes;
    if (!Array.isArray(list)) throw new Error('no scene list');
    return list.filter((shot): shot is Shot => typeof shot?.name === 'string');
  } catch (error) {
    problems.push(`shots.json does not parse: ${(error as Error).message}`);
    return [];
  }
}

/** Check one screenshot against the shape and weight gates. */
function checkShot(name: string): void {
  const file = join(root, 'screenshots', name);
  if (!existsSync(file)) {
    problems.push(`screenshots/${name} is missing`);
    return;
  }
  const size = statSync(file).size;
  if (size > SHOT.maxBytes) problems.push(`screenshots/${name} is ${(size / 1024).toFixed(0)} KiB, over 256 KiB`);
  const dims = jpegSize(readFileSync(file));
  if (!dims) {
    problems.push(`screenshots/${name} is not a readable JPEG`);
    return;
  }
  const long = Math.max(dims.width, dims.height);
  const short = Math.min(dims.width, dims.height);
  if (long > SHOT.longSide) problems.push(`screenshots/${name} long side ${long}px, over 1280`);
  if (short < SHOT.shortSide) problems.push(`screenshots/${name} short side ${short}px, under 480`);
}

function main(): void {
  if (!existsSync(join(root, 'game', 'index.html'))) {
    console.error('BLOCKVERSE: game/index.html is missing; nothing to hand in.');
    process.exit(1);
  }
  const shots = readShots();
  if (shots.length !== SHOT.count) problems.push(`shots.json lists ${shots.length} scenes, needs ${SHOT.count}`);

  mkdirSync(outDir, { recursive: true });
  cpSync(join(root, 'game'), join(outDir, 'game'), { recursive: true });
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  const shotsDir = join(root, 'screenshots');
  if (existsSync(shotsDir)) cpSync(shotsDir, join(outDir, 'screenshots'), { recursive: true });

  const images = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((name) => /\.(jpe?g|png|webp)$/i.test(name))
    : [];
  if (images.length < 3 || images.length > CAPS.screenshots.max) {
    problems.push(`screenshots/ holds ${images.length} images, needs 3 or 4`);
  }
  for (const shot of shots) checkShot(shot.name);
  for (const name of images) {
    if (!shots.some((shot) => shot.name === name)) problems.push(`screenshots/${name} is not declared in shots.json`);
  }

  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, CAPS));
  const dossierBytes = statSync(join(outDir, 'dossier.json')).size;
  const game = measure(join(outDir, 'game'));

  if (game.files > CAPS.game_max_files) problems.push(`game/ holds ${game.files} entries, over 993`);
  if (game.bytes > CAPS.game_max_bytes) problems.push(`game/ is ${game.bytes} bytes, over 48 MiB`);
  if (dossierBytes > 1.5 * 1024 * 1024) problems.push('dossier.json is over 1.5 MiB');
  for (const path of readdirSync(join(outDir, 'game'), { recursive: true }) as string[]) {
    const length = relative(join(outDir, 'game'), join(outDir, 'game', path)).split(sep).join('/').length;
    if (length > CAPS.game_path_max_bytes) problems.push(`game path too long: ${path}`);
  }

  console.log(`BLOCKVERSE: Chaos Dimension handed in to ${outDir}`);
  console.log(`  game/          ${game.files} files, ${(game.bytes / 1048576).toFixed(1)} MiB (cap 993 files / 48 MiB)`);
  console.log(`  screenshots/   ${images.length} images declared by shots.json (cap 4, 256 KiB each)`);
  for (const shot of shots) {
    const file = join(shotsDir, shot.name);
    if (!existsSync(file)) continue;
    const dims = jpegSize(readFileSync(file));
    const shape = dims ? `${dims.width}x${dims.height}` : 'unreadable';
    console.log(`    ${shot.name.padEnd(12)} ${shape.padEnd(10)} ${(statSync(file).size / 1024).toFixed(0)} KiB  ${shot.query ?? ''}`);
  }
  console.log(`  dossier.json   ${(dossierBytes / 1024).toFixed(0)} KiB (cap 1.5 MiB)`);

  if (problems.length) {
    for (const problem of problems) console.error(`BLOCKVERSE PROBLEM: ${problem}`);
    process.exit(1);
  }
  console.log('  all caps respected');
}

main();
