// BLOCKVERSE: Friends & Chaos — hands the entry in.
//
// The game is this repository's game/ folder: static files only (index.html, ES modules, a vendored
// three.js build and a painted texture atlas built at runtime), no build step and no network request.
// This program copies game/ and screenshots/ beside itself to /output (or $MAKEFUN_OUTPUT_DIR) and
// writes /output/dossier.json with the kit's buildDossier, then prints what it wrote so a maker can
// see at a glance that the caps the scorer enforces are respected before pushing.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** Recursive size and file count of a directory (symlinks are not followed here). */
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

if (!existsSync(join(here, 'game', 'index.html'))) {
  console.error('BLOCKVERSE: game/index.html is missing; nothing to hand in.');
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });

const shotsFrom = join(here, 'screenshots');
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(shotsFrom)) cpSync(shotsFrom, join(outDir, 'screenshots'), { recursive: true });

// The scorer's caps (reference/gate.json): they only shape the bytes, so respecting them here makes
// a failed hand-in impossible to discover after the fact.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));

const game = measure(join(outDir, 'game'));
const shots = existsSync(join(outDir, 'screenshots'))
  ? readdirSync(join(outDir, 'screenshots')).filter((name) => !name.startsWith('.')).length
  : 0;
const dossierBytes = statSync(join(outDir, 'dossier.json')).size;

console.log(`BLOCKVERSE handed in to ${outDir}`);
console.log(`  game/          ${game.files} files, ${(game.bytes / 1048576).toFixed(1)} MiB (cap: 993 files, 48 MiB)`);
console.log(`  screenshots/   ${shots} images (cap: 4)`);
console.log(`  dossier.json   ${(dossierBytes / 1024).toFixed(0)} KiB (cap: 1.5 MiB)`);

const problems: string[] = [];
if (game.files > caps.game_max_files) problems.push(`game/ holds ${game.files} entries, over 993`);
if (game.bytes > caps.game_max_bytes) problems.push(`game/ is ${game.bytes} bytes, over 48 MiB`);
if (shots < 3 || shots > 4) problems.push(`screenshots/ holds ${shots} images, needs 3 or 4`);
if (dossierBytes > 1.5 * 1024 * 1024) problems.push('dossier.json is over 1.5 MiB');
for (const name of readdirSync(join(outDir, 'game'), { recursive: true }) as string[]) {
  if (name.split(sep).join('/').length > caps.game_path_max_bytes) problems.push(`game path too long: ${name}`);
}
if (problems.length) {
  for (const problem of problems) console.error(`BLOCKVERSE PROBLEM: ${problem}`);
  process.exit(1);
}
console.log('  all caps respected');
