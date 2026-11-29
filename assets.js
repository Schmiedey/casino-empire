// Loads the pre-rendered sprite atlases (built by tools/art) and draws or hit-tests frames from them.
import { camera } from './iso.js';

const HIT_SCALE = 4; // the props alpha map is stored at 1/4 size
export const atlas = { frames: null, img: {}, hit: null, hitW: 0 };

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => reject(new Error(`Could not load ${src}`));
    im.src = src;
  });
}

export async function loadAssets(onProgress = () => {}) {
  const res = await fetch('assets/atlas.json');
  atlas.frames = await res.json();
  const names = ['props', 'people', 'room'];
  let done = 0;
  await Promise.all(names.map(async n => {
    atlas.img[n] = await loadImage(`assets/${n}.webp`);
    onProgress(++done / names.length);
  }));
  buildHitMap();
}

// Each casino's baked building is its own sheet (room, room_oasis, ...). Only the one on screen is kept.
const ROOM_SHEETS = /^room/;
export function ensureSheet(name) {
  for (const k of Object.keys(atlas.img)) if (ROOM_SHEETS.test(k) && k !== name) delete atlas.img[k];
  if (atlas.img[name] || !atlas.frames[name]) return Promise.resolve();
  return loadImage(`assets/${name}.webp`).then(im => { atlas.img[name] = im; });
}

function buildHitMap() {
  const im = atlas.img.props, c = document.createElement('canvas');
  c.width = Math.ceil(im.width / HIT_SCALE); c.height = Math.ceil(im.height / HIT_SCALE);
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(im, 0, 0, c.width, c.height);
  const rgba = x.getImageData(0, 0, c.width, c.height).data;
  atlas.hit = new Uint8Array(c.width * c.height);
  for (let i = 0; i < atlas.hit.length; i++) atlas.hit[i] = rgba[i * 4 + 3];
  atlas.hitW = c.width;
}

export const hasFrame = (sheet, name) => !!atlas.frames[sheet][name];

// Draws a frame with its anchor at screen point (x, y), scaled by camera zoom or custom scale.
export function blit(ctx, sheet, name, x, y, flip = false, scale = null) {
  const f = atlas.frames[sheet][name];
  if (!f) return;
  const [sx, sy, w, h, ax, ay, s] = f, k = (scale ?? camera.zoom) / s;
  if (flip) {
    ctx.save();
    ctx.translate(x, y); ctx.scale(-1, 1);
    ctx.drawImage(atlas.img[sheet], sx, sy, w, h, -ax * k, -ay * k, w * k, h * k);
    ctx.restore();
  } else {
    ctx.drawImage(atlas.img[sheet], sx, sy, w, h, x - ax * k, y - ay * k, w * k, h * k);
  }
}

// True if screen point (px, py) lands on an opaque pixel of a props frame drawn at (x, y).
export function hitsFrame(name, x, y, px, py) {
  const f = atlas.frames.props[name];
  if (!f) return false;
  const [sx, sy, w, h, ax, ay, s] = f, k = camera.zoom / s;
  const u = (px - x) / k + ax, v = (py - y) / k + ay;
  if (u < 0 || v < 0 || u >= w || v >= h) return false;
  return atlas.hit[Math.floor((sy + v) / HIT_SCALE) * atlas.hitW + Math.floor((sx + u) / HIT_SCALE)] > 110;
}

// A small image of a frame, for catalog rows and the inspector.
const thumbs = {};
export function thumb(sheet, name, size = 96) {
  const key = sheet + name;
  if (thumbs[key]) return thumbs[key];
  const f = atlas.frames[sheet][name];
  if (!f) return '';
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const k = Math.min(size / f[2], size / f[3]), w = f[2] * k, h = f[3] * k;
  const x = c.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.drawImage(atlas.img[sheet], f[0], f[1], f[2], f[3], (size - w) / 2, (size - h) / 2, w, h);
  thumbs[key] = c.toDataURL('image/png');
  return thumbs[key];
}
