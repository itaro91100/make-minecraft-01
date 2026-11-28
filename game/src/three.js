// The three.js build is vendored as its own minified *.min.js (an IIFE that sets window.THREE),
// so every module gets it from here instead of importing the library as a module.
export const THREE = globalThis.THREE;
if (!THREE) throw new Error('BLOCKVERSE: vendor/three.min.js did not load');

/** The vendored build's revision, shown in the pause screen and useful when reading bug reports. */
export const THREE_REVISION = THREE.REVISION;

/** True when the browser can give the game a WebGL2 context. */
export function hasWebGL2() {
  try {
    const probe = document.createElement('canvas');
    return Boolean(probe.getContext('webgl2'));
  } catch {
    return false;
  }
}
