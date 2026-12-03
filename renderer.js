// Scene rendering: baked room, floor light, shadows, depth-sorted sprites, bloom, color grade, overlays.
import { drawThemes } from './themes.js';
import { drawPaparazzi } from './visitors.js';
import { blackout } from './calls.js';
import { drawSpotlights, drawSpectacle } from './spectacle.js';
import { stageItems } from './roomitems.js';
import { streetItems } from './street.js';
import { GRID, PROPERTY, ENTRANCE, CATALOG, ROOMS, roomOpen, FACING, GameState, anchorFor, checkPlacement, objectAt, fmtMoney } from './state.js';
import { camera, gridToScreen, poly, gridSpace } from './iso.js';
import { atlas } from './assets.js';
import { drawObject, drawGlow, drawBloom, drawShadow, drawLightPool } from './art.js';
import { drawPerson, drawBubble, bubbleRect, drawTrash } from './sprites.js';
import { gradeFor } from './daylight.js';
import { drawBackdrop } from './district.js';
import { drawFx, drawVipFx } from './fx.js';
import { overlayOn, drawOverlayFloor, drawOverlayLabels } from './overlays.js';

const LIFT_PER_UNIT = 39.19; // screen pixels per Blender unit of height at zoom 1
const MONEY_FONT = '"Inter", sans-serif';

function drawRoom(ctx) {
  const sheet = PROPERTY.sheet, r = atlas.frames[sheet], im = atlas.img[sheet];
  if (!r || !im) return; // still loading
  const k = camera.zoom / r.scale, o = gridToScreen(0, 0);
  ctx.drawImage(im, o.x - r.ax * k, o.y - r.ay * k, r.w * k, r.h * k);
}

// Rooms the player has not opened yet: dimmed, roped off, with the room's name on the floor.
function drawLockedWing(ctx) {
  const P = gridToScreen;
  for (const r of ROOMS) {
    if (roomOpen(r)) continue;
    const c = [P(r.x, r.y), P(r.x + r.w, r.y), P(r.x + r.w, r.y + r.h), P(r.x, r.y + r.h)];
    poly(ctx, c, 'rgba(236,236,248,.55)'); // a frosted veil over rooms not open yet
    ctx.save();
    ctx.setLineDash([10 * camera.zoom, 7 * camera.zoom]);
    ctx.strokeStyle = '#c9a24a'; ctx.lineWidth = 2.5 * camera.zoom;
    ctx.beginPath(); c.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); ctx.stroke();
    const m = P(r.x + r.w / 2, r.y + r.h / 2);
    ctx.setLineDash([]);
    ctx.font = `600 ${Math.round(17 * camera.zoom)}px "Outfit", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(46,34,86,.9)'; ctx.fillText(r.name, m.x, m.y);
    ctx.font = `500 ${Math.round(12 * camera.zoom)}px "Inter", sans-serif`;
    ctx.fillStyle = 'rgba(46,34,86,.7)'; ctx.fillText(`Opens for $${r.cost.toLocaleString('en-US')}`, m.x, m.y + 18 * camera.zoom);
    ctx.restore();
  }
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

// Chasing bulbs on the canopy over the front doors (room.py front_entrance: 18 bulbs, two rows).
function drawMarquee(ctx, t) {
  const cx = ENTRANCE.x + 0.5, n = 18, step = Math.floor(t * 7), s = 8 * camera.zoom;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const lift of [1.44, 1.8]) {
    for (let i = 0; i < n; i++) {
      if ((i + step) % 4 !== 0) continue;
      const p = gridToScreen(cx - 1.65 + 3.3 * i / (n - 1), GRID + 2, lift * LIFT_PER_UNIT);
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
  const ok = res.valid && (res.affordable || !!GameState.moving), P = gridToScreen, z = camera.zoom;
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

// Speech bubbles, most telling first: the guest open in the card, then bad news, good news and small talk,
// newest first. A bubble that would overlap one already drawn waits its turn, and zoomed out fewer show.
const TONE_RANK = { bad: 3, good: 2 };
function drawBubbles(ctx, people) {
  const sel = GameState.selectedGuest, list = [];
  for (const m of people) if (m.thoughtBubble) list.push({ m, rank: (m === sel ? 10 : 0) + (TONE_RANK[m.thoughtBubble.tone] || 1) + Math.min(0.9, m.thoughtBubble.timer / 10) });
  list.sort((a, b) => b.rank - a.rank);
  const placed = [], max = camera.zoom < 0.7 ? 8 : camera.zoom < 1.1 ? 16 : 28;
  for (const { m } of list) {
    if (placed.length >= max) break;
    const r = bubbleRect(ctx, m);
    if (placed.some(q => r.x < q.x + q.w + 4 && q.x < r.x + r.w + 4 && r.y < q.y + q.h + 3 && q.y < r.y + r.h + 3)) continue;
    placed.push(r);
    drawBubble(ctx, m, r);
  }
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
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  drawBackdrop(ctx, vw, vh, t); // sky, the neighbourhood and what moves in it (district.js)

  drawRoom(ctx);
  drawThemes(ctx);
  drawLockedWing(ctx);
  drawOverlayFloor(ctx); // a floor view, when one is on (overlays.js)
  if (view.tool) drawGrid(ctx);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (!overlayOn()) for (const o of GameState.objects) drawLightPool(ctx, o, t, camera.zoom); // light pools would wash out the view's colours
  drawSpotlights(ctx, t);
  ctx.restore();
  for (const tr of GameState.trash) drawTrash(ctx, tr);
  const street = streetItems(), streetProps = street.filter(it => it.o && (it.fade ?? 1) >= 1).map(it => it.o); // shadows and bloom only where the road is fully drawn
  for (const o of GameState.objects) drawShadow(ctx, o);
  for (const o of streetProps) drawShadow(ctx, o);
  const stage = stageItems();
  for (const it of stage) drawShadow(ctx, it.o);

  const sel = view.selected;
  if (sel) poly(ctx, tileRect(sel), 'rgba(240,215,140,.16)', '#f0d78c', 2);

  // Painter's algorithm: ascending (gridX + gridY); people win ties so they draw in front of furniture.
  const items = GameState.objects.map(o => ({ key: o.x + o.y + o.w + o.h - 1, pri: 0, o }));
  const people = [...GameState.guests, ...GameState.staff];
  if (GameState.boss) people.push(GameState.boss);
  for (const m of people) items.push({ key: m.x + m.y, pri: 1, m });
  items.push(...street, ...stage);
  items.sort((a, b) => a.key - b.key || a.pri - b.pri);
  for (const it of items) {
    if (it.fade !== undefined && it.fade < 1) { // street traffic near the faded ends of the road
      if (it.fade <= 0) continue;
      ctx.save(); ctx.globalAlpha = it.fade;
      if (it.m) drawPerson(ctx, it.m, t); else drawObject(ctx, it.o);
      ctx.restore();
      continue;
    }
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
  if (blackout()) { ctx.fillStyle = 'rgb(70,72,120)'; ctx.fillRect(0, 0, vw, vh); } // the power is out
  ctx.globalCompositeOperation = 'lighter';
  for (const o of GameState.objects) drawBloom(ctx, o, t);
  for (const o of streetProps) drawBloom(ctx, o, t);
  for (const it of stage) drawBloom(ctx, it.o, t);
  ctx.restore();
  drawMarquee(ctx, t);

  drawOverlayLabels(ctx);
  drawBubbles(ctx, people);
  if (view.tool && view.hover) drawGhost(ctx, view);
  drawPopups(ctx);
  drawSpectacle(ctx, t);
  drawPaparazzi(ctx);
  drawFx(ctx, vw, vh, t);
}
