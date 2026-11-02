// Scene rendering: baked room, floor light, shadows, depth-sorted sprites, bloom, color grade, overlays.
import { GRID, ENTRANCE, CATALOG, floorWidth, FACING, GameState, anchorFor, checkPlacement, objectAt, fmtMoney } from './state.js';
import { camera, gridToScreen, poly, gridSpace } from './iso.js';
import { atlas } from './assets.js';
import { drawObject, drawGlow, drawBloom, drawShadow, drawLightPool } from './art.js';
import { drawPerson, drawBubble, drawTrash } from './sprites.js';
import { gradeFor, backdropFor, darkness } from './daylight.js';
import { drawFx, drawVipFx } from './fx.js';

const LIFT_PER_UNIT = 39.19; // screen pixels per Blender unit of height at zoom 1
const MONEY_FONT = '"Barlow Semi Condensed", sans-serif';

function drawRoom(ctx) {
  const r = atlas.frames.room, k = camera.zoom / r.scale, o = gridToScreen(0, 0);
  ctx.drawImage(atlas.img.room, o.x - r.ax * k, o.y - r.ay * k, r.w * k, r.h * k);
}

// The part of the baked room the player has not bought yet: dimmed, behind a brass rope.
function drawLockedWing(ctx) {
  const w = floorWidth();
  if (w >= GRID) return;
  const P = gridToScreen;
  poly(ctx, [P(w, 0), P(GRID, 0), P(GRID, GRID), P(w, GRID)], 'rgba(12,6,3,.62)');
  ctx.save();
  ctx.setLineDash([10 * camera.zoom, 7 * camera.zoom]);
  const a = P(w, 0, 10), b = P(w, GRID, 10);
  ctx.strokeStyle = '#c9a24a'; ctx.lineWidth = 3 * camera.zoom;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.restore();
}

// ---- entrance marquee: the one thing in the room that always moves -------------
const bulb = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, 'rgba(255,240,200,1)'); g.addColorStop(0.25, 'rgba(255,190,90,.7)'); g.addColorStop(1, 'rgba(255,150,40,0)');
  x.fillStyle = g; x.fillRect(0, 0, 32, 32);
  return c;
})();

function drawMarquee(ctx, t) {
  const cy = ENTRANCE.y + 0.5, n = 16, step = Math.floor(t * 7), s = 8 * camera.zoom;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const lift of [1.7, 1.96]) {
    for (let i = 0; i < n; i++) {
      if ((i + step) % 4 !== 0) continue;
      const p = gridToScreen(0.42, cy + 0.72 - 1.44 * i / (n - 1), lift * LIFT_PER_UNIT);
      ctx.drawImage(bulb, p.x - s, p.y - s, s * 2, s * 2);
    }
  }
  ctx.restore();
}

// ---- placement ---------------------------------------------------------------
function drawGrid(ctx) {
  const P = gridToScreen;
  ctx.strokeStyle = 'rgba(243,231,207,.13)'; ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= GRID; i++) {
    let a = P(i, 0), b = P(i, GRID);
    ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    a = P(0, i); b = P(GRID, i);
    ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
  }
  ctx.stroke();
}

function tileRect(o) {
  const P = gridToScreen;
  return [P(o.x, o.y), P(o.x + o.w, o.y), P(o.x + o.w, o.y + o.h), P(o.x, o.y + o.h)];
}

function drawGhost(ctx, view) {
  const { tool, hover, picked } = view;
  if (!hover) return;
  if (tool === 'demolish') {
    const o = picked || objectAt(hover.x, hover.y);
    if (o) poly(ctx, tileRect(o), 'rgba(217,70,50,.38)', '#ef6a55', 2);
    return;
  }
  const def = CATALOG[tool];
  const { x: ax, y: ay, fp } = anchorFor(tool, hover.x, hover.y, GameState.rotation);
  const res = checkPlacement(tool, ax, ay, GameState.rotation);
  const ok = res.valid && res.affordable, P = gridToScreen, z = camera.zoom;
  const col = ok ? '128,226,160' : '239,106,85';
  poly(ctx, tileRect({ x: ax, y: ay, w: fp.w, h: fp.h }), `rgba(${col},.28)`, `rgb(${col})`, 2);
  drawObject(ctx, { type: tool, x: ax, y: ay, w: fp.w, h: fp.h, rot: GameState.rotation }, 0.78);
  const f = FACING[GameState.rotation], cx = ax + fp.w / 2, cy = ay + fp.h / 2, len = 0.35 + 0.5 * (f.x ? fp.w : fp.h);
  gridSpace(ctx, cx, cy, 1, () => {
    ctx.rotate(Math.atan2(f.y, f.x));
    ctx.fillStyle = '#f3e7cf'; ctx.strokeStyle = `rgb(${col})`; ctx.lineWidth = 0.05;
    ctx.beginPath();
    ctx.moveTo(len + 0.25, 0); ctx.lineTo(len - 0.05, -0.2); ctx.lineTo(len - 0.05, 0.2);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  });
  const p = P(ax + fp.w, ay + fp.h, 0), s = Math.max(0.85, z), text = fmtMoney(def.cost);
  ctx.save();
  ctx.font = `700 ${14 * s}px ${MONEY_FONT}`;
  const w = ctx.measureText(text).width + 16, h = 22 * s, x = p.x - w / 2, y = p.y + 8;
  ctx.fillStyle = '#20120c'; ctx.strokeStyle = `rgb(${col})`; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 3); ctx.fill(); ctx.stroke();
  ctx.fillStyle = ok ? '#a6ecbd' : '#ff9d8c'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, p.x, y + h / 2 + 0.5);
  if (res.reason) {
    ctx.font = `500 ${12.5 * s}px ${MONEY_FONT}`;
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(20,8,4,.85)';
    ctx.strokeText(res.reason, p.x, y + h + 12); ctx.fillStyle = '#ffc6ba'; ctx.fillText(res.reason, p.x, y + h + 12);
  }
  ctx.restore();
}

function drawPopups(ctx) {
  const z = Math.max(0.8, camera.zoom);
  ctx.save();
  ctx.font = `700 ${14 * z}px ${MONEY_FONT}`; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
  for (const pop of GameState.popups) {
    const p = gridToScreen(pop.gx, pop.gy, 44 + pop.age * 26);
    ctx.globalAlpha = Math.max(0, Math.min(1, (1.4 - pop.age) / 0.5));
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(24,10,4,.8)'; ctx.strokeText(pop.text, p.x, p.y);
    ctx.fillStyle = pop.color; ctx.fillText(pop.text, p.x, p.y);
  }
  ctx.restore();
}

export function render(ctx, vw, vh, t, view) {
  const bg = ctx.createRadialGradient(vw / 2, vh * 0.45, 0, vw / 2, vh * 0.45, Math.max(vw, vh) * 0.75);
  bg.addColorStop(0, backdropFor()); bg.addColorStop(1, '#0a0504');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, vw, vh);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';

  drawRoom(ctx);
  drawLockedWing(ctx);
  if (view.tool) drawGrid(ctx);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const o of GameState.objects) drawLightPool(ctx, o, t, camera.zoom);
  ctx.restore();
  for (const tr of GameState.trash) drawTrash(ctx, tr);
  for (const o of GameState.objects) drawShadow(ctx, o);

  const sel = view.selected;
  if (sel) poly(ctx, tileRect(sel), 'rgba(240,215,140,.16)', '#f0d78c', 2);

  // Painter's algorithm: ascending (gridX + gridY); people win ties so they draw in front of furniture.
  const items = GameState.objects.map(o => ({ key: o.x + o.y + o.w + o.h - 1, pri: 0, o }));
  const people = [...GameState.guests, ...GameState.staff];
  if (GameState.boss) people.push(GameState.boss);
  for (const m of people) items.push({ key: m.x + m.y, pri: 1, m });
  items.sort((a, b) => a.key - b.key || a.pri - b.pri);
  for (const it of items) {
    if (it.m) { drawPerson(ctx, it.m, t); continue; }
    drawObject(ctx, it.o);
    drawGlow(ctx, it.o, t);
    if (it.o === view.picked && !view.tool) { // hover: a soft lift rather than an outline
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawObject(ctx, it.o, 0.2);
      ctx.restore();
    }
  }

  drawVipFx(ctx, t);
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = gradeFor(GameState.timeOfDay);
  ctx.fillRect(0, 0, vw, vh);
  ctx.globalCompositeOperation = 'lighter';
  for (const o of GameState.objects) drawBloom(ctx, o, t);
  ctx.restore();
  const dk = darkness();
  if (dk > 0.05) { // night vignette pulls the eye toward the lit machines
    const v = ctx.createRadialGradient(vw / 2, vh * 0.48, Math.min(vw, vh) * 0.3, vw / 2, vh * 0.48, Math.max(vw, vh) * 0.75);
    v.addColorStop(0, 'rgba(6,3,18,0)'); v.addColorStop(1, `rgba(6,3,18,${0.6 * dk})`);
    ctx.fillStyle = v; ctx.fillRect(0, 0, vw, vh);
  }
  drawMarquee(ctx, t);

  for (const m of people) if (m.thoughtBubble) drawBubble(ctx, m);
  if (view.tool && view.hover) drawGhost(ctx, view);
  drawPopups(ctx);
  drawFx(ctx, vw, vh, t);
}
