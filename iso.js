// Isometric projection, camera, and shared drawing primitives.
import { TILE_W, TILE_H } from './state.js';

export const camera = { x: 0, y: 0, zoom: 1 };
export const MIN_ZOOM = 0.25; // low enough to see the whole of the biggest casino
export const MAX_ZOOM = 2.5;
export const clampZoom = z => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z));

export function gridToScreen(gx, gy, lift = 0) {
  const z = camera.zoom;
  return {
    x: (gx - gy) * (TILE_W / 2) * z + camera.x,
    y: (gx + gy) * (TILE_H / 2) * z + camera.y - lift * z,
  };
}

export function screenToGrid(sx, sy) {
  const z = camera.zoom;
  const a = (sx - camera.x) / (z * TILE_W / 2); // gx - gy
  const b = (sy - camera.y) / (z * TILE_H / 2); // gx + gy
  return { x: (a + b) / 2, y: (b - a) / 2 };
}

export function tileAt(sx, sy) {
  const g = screenToGrid(sx, sy);
  return { x: Math.floor(g.x), y: Math.floor(g.y) };
}

export function zoomAt(sx, sy, factor) {
  const before = screenToGrid(sx, sy);
  camera.zoom = clampZoom(camera.zoom * factor);
  const after = gridToScreen(before.x, before.y);
  camera.x += sx - after.x;
  camera.y += sy - after.y;
}

export function centerOn(gx, gy, vw, vh) {
  camera.x = 0; camera.y = 0;
  const p = gridToScreen(gx, gy);
  camera.x = vw / 2 - p.x;
  camera.y = vh / 2 - p.y;
}

export function poly(ctx, pts, fill, stroke, lw = 1) {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

// Runs fn with the canvas mapped so (0,0) is grid point (gx,gy) at `lift`, and units are tiles.
export function gridSpace(ctx, gx, gy, lift, fn) {
  const z = camera.zoom, o = gridToScreen(gx, gy, lift);
  ctx.save();
  ctx.transform(TILE_W / 2 * z, TILE_H / 2 * z, -TILE_W / 2 * z, TILE_H / 2 * z, o.x, o.y);
  fn();
  ctx.restore();
}
