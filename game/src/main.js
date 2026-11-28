// Boot and the one loop. ?seed=N rebuilds a world; ?shot=title|play|build|boss stages a screenshot
// scene and renders it once, synchronously, so a headless browser captures a real frame of the game.
import { Game } from './game.js';
import { stageShot } from './shots.js';
import { Ui } from './ui.js';

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const shot = params.get('shot');

// A visible red banner for any runtime error: the game must run clean, and this makes a failure
// unmistakable in a screenshot as well as in the console.
function report(message) {
  const banner = document.createElement('div');
  banner.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:99;background:#8b1230;color:#fff;font:12px monospace;padding:6px 10px;white-space:pre-wrap';
  banner.textContent = `BLOCKVERSE ERROR: ${message}`;
  document.body.appendChild(banner);
  document.title = `ERROR ${message}`;
}
window.addEventListener('error', (event) => report(event.message));
window.addEventListener('unhandledrejection', (event) => report(String(event.reason)));

const canvas = document.getElementById('scene');
const game = new Game(canvas, seed, { ignoreSave: Boolean(shot) });
const ui = new Ui(game);
game.setScreens(ui);
ui.sync();

window.BLOCKVERSE = game;
window.game = game;

canvas.addEventListener('click', () => {
  if (game.mode === 'play' || game.mode === 'trial') game.input.requestLock();
});

/** Keys that act on the shell rather than the world. */
function shellKeys() {
  const input = game.input;
  if (input.wasPressed('Escape')) {
    if (game.mode === 'play' || game.mode === 'trial') game.pause();
    else if (game.mode === 'paused') game.resume();
    else if (game.mode === 'codex') game.hideCodex();
    else if (game.mode === 'trials') game.hideTrials();
    else if (game.mode === 'victory') game.setMode('play');
  }
  if (input.wasPressed('Tab')) {
    if (game.mode === 'play') game.showCodex();
    else if (game.mode === 'codex') game.hideCodex();
  }
  if (input.wasPressed('KeyM')) {
    const muted = game.audio.toggleMute();
    game.hud.toast(muted ? 'Sound muted.' : 'Sound on.', '');
  }
  if (game.mode === 'title') {
    if (input.wasPressed('Enter') || input.wasPressed('Space')) ui.act('play');
    if (input.wasPressed('KeyT')) ui.act('trials');
  }
}

function loop(now) {
  const dt = Math.min(0.05, (now - loop.last) / 1000 || 0.016);
  loop.last = now;
  game.frame(dt, game.input);
  shellKeys();
  game.input.endFrame();
  requestAnimationFrame(loop);
}
loop.last = performance.now();

if (shot) {
  stageShot(game, shot);
} else {
  requestAnimationFrame(loop);
}
