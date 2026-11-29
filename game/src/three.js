// three.js arrives as a vendored classic script (vendor/three.min.js) that sets window.THREE,
// so the modules take it from here rather than importing a library package.

export const THREE = globalThis.THREE;
if (!THREE) throw new Error('BLOCKVERSE: vendor/three.min.js did not load');

export const THREE_REVISION = THREE.REVISION;

/** Whether this browser hands out a WebGL2 context (BLOCKVERSE needs one). */
export function webgl2Available() {
  try {
    return Boolean(document.createElement('canvas').getContext('webgl2'));
  } catch {
    return false;
  }
}
