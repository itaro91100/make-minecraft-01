// Every pixel in BLOCKVERSE is painted here, at load, on one 256×256 canvas atlas.
// No image files and no network: a tile is a few noise passes and a palette.
// Tile order matches config.TILES; mesher.js turns a tile index into atlas UVs.

import { ATLAS_COLS, TILE_PX, T } from './config.js';

/** A seeded little hash so a texture paints the same on every load. */
function dot(x, y, salt) {
  let h = Math.imul(x + salt * 131, 374761393) ^ Math.imul(y + salt * 17, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Fill a tile with a base colour then speckle it with the given palette. */
function speckle(ctx, tx, ty, base, flecks, density = 0.28) {
  const x0 = tx * TILE_PX;
  const y0 = ty * TILE_PX;
  ctx.fillStyle = base;
  ctx.fillRect(x0, y0, TILE_PX, TILE_PX);
  for (let y = 0; y < TILE_PX; y += 1) {
    for (let x = 0; x < TILE_PX; x += 1) {
      const r = dot(x, y, tx * 31 + ty * 97);
      if (r > 1 - density) {
        ctx.fillStyle = flecks[Math.floor(dot(y, x, tx + ty + 5) * flecks.length)];
        ctx.fillRect(x0 + x, y0 + y, 1, 1);
      }
    }
  }
}

/** A tile of stacked horizontal bands, for stone, basalt and bark. */
function bands(ctx, tx, ty, base, flecks, step = 5) {
  speckle(ctx, tx, ty, base, flecks, 0.16);
  const x0 = tx * TILE_PX;
  const y0 = ty * TILE_PX;
  for (let y = 0; y < TILE_PX; y += step) {
    ctx.fillStyle = flecks[(y / step) % flecks.length];
    ctx.globalAlpha = 0.35;
    ctx.fillRect(x0, y0 + y, TILE_PX, 1);
  }
  ctx.globalAlpha = 1;
}

/** A few diagonal cracks, for ice and obsidian. */
function cracks(ctx, tx, ty, colour) {
  const x0 = tx * TILE_PX;
  const y0 = ty * TILE_PX;
  ctx.strokeStyle = colour;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i += 1) {
    let x = x0 + 4 + Math.floor(dot(i, tx, 9) * 24);
    let y = y0 + 3 + Math.floor(dot(tx, i, 13) * 26);
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 5; s += 1) {
      x += Math.floor(dot(i + s, ty, 3) * 5) - 2;
      y += 3 + Math.floor(dot(ty, s, 7) * 2);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** Small glowing gem clusters inside a tile. */
function gems(ctx, tx, ty, colour, glow) {
  const x0 = tx * TILE_PX;
  const y0 = ty * TILE_PX;
  for (let i = 0; i < 7; i += 1) {
    const x = x0 + 3 + Math.floor(dot(i, tx * 3, 21) * 25);
    const y = y0 + 3 + Math.floor(dot(ty * 5, i, 29) * 25);
    const s = 2 + Math.floor(dot(i, i, 31) * 3);
    ctx.fillStyle = glow;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(x - 2, y - 2, s + 4, s + 4);
    ctx.globalAlpha = 1;
    ctx.fillStyle = colour;
    ctx.fillRect(x, y, s, s);
  }
}

/** Paint one grass top: grass with tiny flowers. */
function paintGrassTop(ctx, tx, ty) {
  speckle(ctx, tx, ty, '#5f9e45', ['#4c8a39', '#74b455', '#8ac768'], 0.42);
  const x0 = tx * TILE_PX;
  const y0 = ty * TILE_PX;
  for (let i = 0; i < 5; i += 1) {
    ctx.fillStyle = i % 2 ? '#ffe066' : '#ff8ab5';
    ctx.fillRect(x0 + 4 + i * 5, y0 + 6 + ((i * 7) % 20), 2, 2);
  }
}

/** Paint a grass side: turf over loam with dangling roots. */
function paintGrassSide(ctx, tx, ty) {
  speckle(ctx, tx, ty, '#82532f', ['#6e4527', '#956238'], 0.3);
  const x0 = tx * TILE_PX;
  const y0 = ty * TILE_PX;
  ctx.fillStyle = '#5f9e45';
  ctx.fillRect(x0, y0, TILE_PX, 8);
  for (let x = 0; x < TILE_PX; x += 2) {
    const h = 2 + Math.floor(dot(x, ty, 3) * 5);
    ctx.fillStyle = dot(x, 1, 5) > 0.5 ? '#4c8a39' : '#6cae4d';
    ctx.fillRect(x0 + x, y0 + 8, 2, h);
  }
}

/** Paint a leaf tile: a dappled canopy with holes of sky. */
function paintLeaves(ctx, tx, ty) {
  speckle(ctx, tx, ty, '#3f8a4e', ['#2f733d', '#56a863', '#6fc47c'], 0.55);
  const x0 = tx * TILE_PX;
  const y0 = ty * TILE_PX;
  for (let i = 0; i < 7; i += 1) {
    ctx.fillStyle = 'rgba(16,42,26,0.7)';
    ctx.fillRect(x0 + 2 + Math.floor(dot(i, tx, 2) * 26), y0 + 2 + Math.floor(dot(ty, i, 4) * 26), 3, 3);
  }
}

/** Paint a wood side: vertical bark ridges. */
function paintBark(ctx, tx, ty) {
  bands(ctx, tx, ty, '#6a4629', ['#553722', '#7d5634', '#8d6640'], 4);
  const x0 = tx * TILE_PX;
  const y0 = ty * TILE_PX;
  for (let x = 3; x < 32; x += 7) {
    ctx.fillStyle = 'rgba(52,33,19,0.55)';
    ctx.fillRect(x0 + x, y0, 2, TILE_PX);
  }
}

/** Paint a wood top: rings. */
function paintRings(ctx, tx, ty) {
  speckle(ctx, tx, ty, '#8d6640', ['#7d5634', '#a37a4c'], 0.2);
  const x0 = tx * TILE_PX + 16;
  const y0 = ty * TILE_PX + 16;
  ctx.strokeStyle = '#5d3d25';
  for (let r = 3; r < 15; r += 3) {
    ctx.beginPath();
    ctx.arc(x0, y0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** Paint a lava tile: bright molten rivers. */
function paintLava(ctx, tx, ty) {
  speckle(ctx, tx, ty, '#ff6a1f', ['#ff9a3d', '#ffd166', '#d94810'], 0.5);
  const x0 = tx * TILE_PX;
  const y0 = ty * TILE_PX;
  ctx.strokeStyle = '#ffe08a';
  ctx.globalAlpha = 0.75;
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x0, y0 + 4 + i * 8);
    for (let x = 0; x <= 32; x += 4) ctx.lineTo(x0 + x, y0 + 4 + i * 8 + Math.sin(x * 0.3 + i) * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** Paint water: layered blue ripples. */
function paintWater(ctx, tx, ty) {
  speckle(ctx, tx, ty, '#3d7ec9', ['#356fb4', '#4f96df', '#63a8e8'], 0.22);
  const x0 = tx * TILE_PX;
  const y0 = ty * TILE_PX;
  ctx.strokeStyle = 'rgba(190,230,255,0.5)';
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x0, y0 + 5 + i * 8);
    for (let x = 0; x <= 32; x += 2) ctx.lineTo(x0 + x, y0 + 5 + i * 8 + Math.sin(x * 0.4 + i * 2) * 2);
    ctx.stroke();
  }
}

/** Paint a portal tile: concentric violet energy. */
function paintPortal(ctx, tx, ty) {
  speckle(ctx, tx, ty, '#3b1d6e', ['#5c2a9e', '#8040d0'], 0.3);
  const x0 = tx * TILE_PX + 16;
  const y0 = ty * TILE_PX + 16;
  for (let r = 14; r > 1; r -= 3) {
    ctx.strokeStyle = r % 2 ? '#b46bff' : '#e0b6ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x0, y0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** Build the atlas: a CanvasTexture of 8×8 painted tiles. */
export function buildAtlas(THREE) {
  const size = ATLAS_COLS * TILE_PX;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const tile = (index) => ({ tx: index % ATLAS_COLS, ty: Math.floor(index / ATLAS_COLS) });
  const at = (index) => tile(index);

  speckle(ctx, ...Object.values(at(T.dirt)), '#82532f', ['#6e4527', '#956238', '#6a4022'], 0.35);
  speckle(ctx, ...Object.values(at(T.stone)), '#7c8089', ['#696d76', '#8e929b', '#5c6068'], 0.3);
  bands(ctx, ...Object.values(at(T.stone)), '#7c8089', ['#696d76', '#8e929b', '#5f636b'], 7);
  speckle(ctx, ...Object.values(at(T.sand)), '#ddc274', ['#cbb165', '#efd689', '#c4a85d'], 0.3);
  bands(ctx, ...Object.values(at(T.sandstone)), '#bfa065', ['#ae905a', '#d0b276'], 8);
  speckle(ctx, ...Object.values(at(T.snow)), '#ecf6ff', ['#dceaf7', '#ffffff', '#cfe2f4'], 0.3);
  speckle(ctx, ...Object.values(at(T.ice)), '#98d6ef', ['#7fc4e2', '#b4e6f8', '#6fb8da'], 0.2);
  cracks(ctx, ...Object.values(at(T.ice)), '#d9f4ff');
  speckle(ctx, ...Object.values(at(T.basalt)), '#494046', ['#3c343a', '#574d54', '#312a30'], 0.3);
  bands(ctx, ...Object.values(at(T.basalt)), '#494046', ['#3c343a', '#574d54'], 6);
  speckle(ctx, ...Object.values(at(T.obsidian)), '#2a2335', ['#201a2a', '#3a3050', '#4a3a62'], 0.25);
  cracks(ctx, ...Object.values(at(T.obsidian)), '#9d7bff');
  speckle(ctx, ...Object.values(at(T.moss)), '#6b8f4a', ['#5a7d3d', '#7fa35a', '#8fb56a'], 0.45);
  speckle(ctx, ...Object.values(at(T.ember)), '#ff8a3d', ['#ffb066', '#e86a20', '#ffd166'], 0.5);
  speckle(ctx, ...Object.values(at(T.frost)), '#bfe8ff', ['#a8daf7', '#e0f4ff', '#8fc8ef'], 0.35);
  gems(ctx, ...Object.values(at(T.crystal)), '#57e6d8', '#d8fff9');
  gems(ctx, ...Object.values(at(T.starmetal)), '#ffd166', '#fff3c4');
  gems(ctx, ...Object.values(at(T.gold)), '#f7b32b', '#ffe08a');
  speckle(ctx, ...Object.values(at(T.plank)), '#b98a52', ['#a57744', '#cb9c60', '#8f6538'], 0.2);
  const px = T.plank % ATLAS_COLS;
  const py = Math.floor(T.plank / ATLAS_COLS);
  ctx.strokeStyle = '#7f5a32';
  for (let i = 0; i < 4; i += 1) ctx.strokeRect(px * 32 + 0.5, py * 32 + i * 8 + 0.5, 32, 8);
  speckle(ctx, ...Object.values(at(T.brick)), '#8d6a72', ['#7a5a62', '#9f7c84', '#6b4c54'], 0.25);
  const bx = T.brick % ATLAS_COLS;
  const by = Math.floor(T.brick / ATLAS_COLS);
  ctx.strokeStyle = '#5f444c';
  for (let row = 0; row < 4; row += 1) {
    ctx.strokeRect(bx * 32, by * 32 + row * 8, 32, 8);
    const off = row % 2 ? 0 : 8;
    ctx.beginPath();
    ctx.moveTo(bx * 32 + off, by * 32 + row * 8);
    ctx.lineTo(bx * 32 + off, by * 32 + row * 8 + 8);
    ctx.stroke();
  }
  speckle(ctx, ...Object.values(at(T.glowstone)), '#ffe08a', ['#ffd166', '#fff3c4', '#e8b04a'], 0.5);
  speckle(ctx, ...Object.values(at(T.cache)), '#8a5a2b', ['#6f4520', '#a5743c', '#ffb347'], 0.3);
  const cx = T.cache % ATLAS_COLS;
  const cy = Math.floor(T.cache / ATLAS_COLS);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(cx * 32 + 6, cy * 32 + 12, 20, 8);
  ctx.fillStyle = '#2a2230';
  ctx.fillRect(cx * 32 + 14, cy * 32 + 13, 4, 6);
  speckle(ctx, ...Object.values(at(T.bedrock)), '#22222a', ['#17171d', '#2f2f39', '#3a3a46'], 0.4);
  speckle(ctx, ...Object.values(at(T.cloud)), '#f4f6ff', ['#e6ecfa', '#ffffff', '#dbe4f7'], 0.35);
  paintGrassTop(ctx, T.grass_top % ATLAS_COLS, Math.floor(T.grass_top / ATLAS_COLS));
  paintGrassSide(ctx, T.grass_side % ATLAS_COLS, Math.floor(T.grass_side / ATLAS_COLS));
  paintLeaves(ctx, T.leaves % ATLAS_COLS, Math.floor(T.leaves / ATLAS_COLS));
  paintBark(ctx, T.log_side % ATLAS_COLS, Math.floor(T.log_side / ATLAS_COLS));
  paintBark(ctx, T.log_top % ATLAS_COLS, Math.floor(T.log_top / ATLAS_COLS));
  paintRings(ctx, T.log_top % ATLAS_COLS, Math.floor(T.log_top / ATLAS_COLS));
  paintLava(ctx, T.lava % ATLAS_COLS, Math.floor(T.lava / ATLAS_COLS));
  paintWater(ctx, T.water % ATLAS_COLS, Math.floor(T.water / ATLAS_COLS));
  paintPortal(ctx, T.portal % ATLAS_COLS, Math.floor(T.portal / ATLAS_COLS));

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** The UV rectangle of one atlas tile, inset a hair to stop bleeding. */
export function tileUV(index) {
  const col = index % ATLAS_COLS;
  const row = Math.floor(index / ATLAS_COLS);
  const step = 1 / ATLAS_COLS;
  const pad = step * 0.001;
  return {
    u0: col * step + pad,
    v0: 1 - (row + 1) * step + pad,
    u1: (col + 1) * step - pad,
    v1: 1 - row * step - pad,
  };
}
