// Boot BLOCKVERSE and run the one loop. ?seed=N replays a dimension; ?shot=<showcase>
// stages a screenshot scene (canonical or chaos-event variant) and renders it
// once, synchronously, for a headless capture.

import { Game } from './game.js';
import { captureShowcaseScene } from './screenshot-showcase.js';
import { Ui } from './ui.js';

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 7;
const shot = params.get('shot');

function fail(message) {
  const banner = document.createElement('div');
  banner.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:99;background:#8b1230;color:#fff;font:12px monospace;padding:6px 10px;white-space:pre-wrap';
  banner.textContent = `BLOCKVERSE ERROR: ${message}`;
  document.body.appendChild(banner);
  document.title = 'BLOCKVERSE ERROR';
  console.error('BLOCKVERSE ERROR:', message);
}
window.addEventListener('error', (event) => fail(event.message));
window.addEventListener('unhandledrejection', (event) => fail(String(event.reason)));

const canvas = document.getElementById('scene');
const game = new Game(canvas, seed, { ignoreSave: Boolean(shot) });
const ui = new Ui(game);
game.setUi(ui);
ui.sync();

window.BLOCKVERSE = game;
window.game = game;

canvas.addEventListener('click', () => {
  game.audio.init();
  if (game.mode === 'play' || game.mode === 'trial') game.input.requestLock();
});

/** Keys that belong to the shell rather than to the player's hands. */
function shellKeys() {
  const input = game.input;
  if (input.wasPressed('Escape')) {
    if (game.mode === 'play') game.pause();
    else if (game.mode === 'paused') game.resume();
    else if (game.mode === 'codex') game.hideCodex();
    else if (game.mode === 'trials') game.hideTrials();
    else if (game.mode === 'trial') {
      game.trials.abort();
      game.hud.toast('Trial abandoned.', 'warn');
      ui.sync();
    }
  }
  if (input.wasPressed('Tab')) {
    if (game.mode === 'play') game.showCodex();
    else if (game.mode === 'codex') game.hideCodex();
  }
  if (game.mode === 'title') {
    if (input.wasPressed('Enter') || input.wasPressed('Space')) ui.act('play');
    if (input.wasPressed('KeyT')) ui.act('trials');
  }
  if (game.mode === 'dead' && (input.wasPressed('Enter') || input.wasPressed('Space'))) ui.act('respawn');
  if (input.wasPressed('KeyP') && game.mode === 'play') game.save(true);
}

function loop(now) {
  const raw = (now - loop.last) / 1000;
  loop.last = now;
  const dt = Math.min(0.05, raw > 0 ? raw : 0.016);
  game.frame(dt);
  shellKeys();
  game.input.endFrame();
  requestAnimationFrame(loop);
}
loop.last = performance.now();

if (shot) {
  window.__shotManifest = captureShowcaseScene(game, shot);
  document.body.classList.add('shot');
} else {
  requestAnimationFrame(loop);
}
