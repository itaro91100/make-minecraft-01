// The staged screenshot scenes behind ?shot=title|play|build|boss. Each one puts the real game into a
// deliberate state (time of day, built structures, live chaos, the Chaos King) and paints one frame
// synchronously, so the capture needs no timers and a shot always shows the game's own code.
const SCENES = {
  title: 'title screen over the camp at morning',
  play: 'mining in a meteor apocalypse with the HUD',
  build: 'a built bridge high over the frost line',
  boss: 'the Chaos King in a cratered dusk',
};

export function stageShot(game, name) {
  const scene = SCENES[name] ? name : 'play';
  if (scene === 'title') {
    document.title = 'BLOCKVERSE: Friends & Chaos';
  } else {
    document.title = `BLOCKVERSE — ${scene}`;
  }
  game.stageShot(scene);
  window.__shotReady = true;
  window.__shotScene = scene;
}
