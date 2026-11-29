// Turns a 16×16 column of blocks into one BufferGeometry: only faces that touch air or
// a fluid survive, and each vertex gets a baked shade plus a cheap ambient-occlusion
// darkening, so the world reads with depth under a single material.

import { WORLD, BLOCKS, BLOCK } from './config.js';
import { tileUV } from './textures.js';

const { sx: SX, sy: SY, sz: SZ, chunk: CHUNK } = WORLD;
const idx = (x, y, z) => x + z * SX + y * SX * SZ;

// Six faces: normal, four corners (counter-clockwise from outside), shade and which
// tile of [top, side, bottom] the face uses.
const FACES = [
  { n: [1, 0, 0], corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], shade: 0.82, tile: 1 },
  { n: [-1, 0, 0], corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], shade: 0.72, tile: 1 },
  { n: [0, 1, 0], corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], shade: 1.0, tile: 0 },
  { n: [0, -1, 0], corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], shade: 0.5, tile: 2 },
  { n: [0, 0, 1], corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], shade: 0.9, tile: 1 },
  { n: [0, 0, -1], corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], shade: 0.76, tile: 1 },
];

const UV = [[0, 0], [1, 0], [1, 1], [0, 1]];

/** Whether a face between `here` and `there` should be drawn. */
function exposed(id, neighbour) {
  if (neighbour === BLOCK.AIR) return true;
  const n = BLOCKS[neighbour];
  if (n.fluid) return !BLOCKS[id].fluid;
  return false;
}

/** A corner's ambient occlusion from the three blocks around it, 0 (dark) to 3 (open). */
function occlusion(world, x, y, z, face, corner) {
  const axis = face.n[0] !== 0 ? 0 : face.n[1] !== 0 ? 1 : 2;
  const axes = [0, 1, 2].filter((a) => a !== axis);
  const s1 = corner[axes[0]] ? 1 : -1;
  const s2 = corner[axes[1]] ? 1 : -1;
  const sample = (d1, d2) => {
    const offset = [0, 0, 0];
    offset[axes[0]] = s1 * d1;
    offset[axes[1]] = s2 * d2;
    return world.solid(x + face.n[0] + offset[0], y + face.n[1] + offset[1], z + face.n[2] + offset[2]) ? 1 : 0;
  };
  const a = sample(1, 0);
  const b = sample(0, 1);
  const c = sample(1, 1);
  if (a && b) return 0;
  return 3 - (a + b + c);
}

/** Build one chunk's geometry (positions, uvs, colours, indices). */
export function meshChunk(world, cx, cz, THREE) {
  const positions = [];
  const uvs = [];
  const colours = [];
  const indices = [];
  let vertex = 0;
  const x0 = cx * CHUNK;
  const z0 = cz * CHUNK;
  const x1 = Math.min(SX, x0 + CHUNK);
  const z1 = Math.min(SZ, z0 + CHUNK);

  for (let z = z0; z < z1; z += 1) {
    for (let x = x0; x < x1; x += 1) {
      for (let y = 0; y < SY; y += 1) {
        const id = world.blocks[idx(x, y, z)];
        if (id === BLOCK.AIR) continue;
        const def = BLOCKS[id];
        for (const face of FACES) {
          const nb = world.get(x + face.n[0], y + face.n[1], z + face.n[2]);
          if (!exposed(id, nb)) continue;
          const tile = def.tiles[face.tile];
          const uv = tileUV(tile);
          const base = vertex;
          for (let k = 0; k < 4; k += 1) {
            const corner = face.corners[k];
            positions.push(x + corner[0], y + corner[1], z + corner[2]);
            uvs.push(uv.u0 + (uv.u1 - uv.u0) * UV[k][0], uv.v0 + (uv.v1 - uv.v0) * UV[k][1]);
            const ao = def.fluid ? 3 : occlusion(world, x, y, z, face, corner);
            const light = face.shade * (0.6 + (0.4 * ao) / 3);
            let r = light;
            let g = light;
            let b = light;
            if (def.glow) {
              r = Math.min(1, light + 0.35);
              g = Math.min(1, light + 0.3);
              b = Math.min(1, light + 0.2);
            }
            colours.push(r, g, b);
          }
          indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
          vertex += 4;
        }
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

/** How many chunks across the map. */
export const CHUNKS_X = Math.ceil(SX / CHUNK);
export const CHUNKS_Z = Math.ceil(SZ / CHUNK);
