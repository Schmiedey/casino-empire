// Floor views: tint the floor to show how it is working. V or the rail button cycles Profit, Guest mood,
// Foot traffic, Guard cover and Mess; the legend (#views) names what the colours mean and jumps between them.
// Screen only. main.js calls overlayTick() once a sim tick to keep the heat maps; nothing here rolls dice or
// changes the game, so the headless balance runs are untouched. Nothing is saved: the maps refill in a few hours.
import { GameState, CATALOG, GRID, ROOMS, PROPERTY_ID, TILE_W, TILE_H, roomOpen, isGame, postRole, diff } from './state.js';
import { wageOf } from './economy.js';
import { camera, gridToScreen, poly } from './iso.js';

const RED = [242, 112, 122], GREEN = [94, 224, 143], AMBER = [242, 184, 75];
// ramp: colour stops from low to high. lo/hi: the legend's end labels.
export const MODES = [null,
  { id: 'profit', name: 'Profit', note: 'What each object made in the last 24 hours, after upkeep and wages.', lo: 'Losing', hi: 'Earning', ramp: [RED, [78, 80, 98], GREEN] },
  { id: 'mood', name: 'Mood', note: 'How guests have felt where they stood this past hour.', lo: 'Fed up', hi: 'Delighted', ramp: [[214, 62, 86], AMBER, [70, 200, 172]] },
  { id: 'traffic', name: 'Traffic', note: 'Where guests have walked over the last few hours.', lo: 'Quiet', hi: 'Busy', ramp: [[58, 62, 150], [196, 70, 186], [255, 214, 96]] },
  { id: 'guards', name: 'Guards', note: 'Floor a guard has watched this past hour, and each guard\'s reach now. Games outlined in red go unwatched.', lo: 'Seldom', hi: 'Often', ramp: [[34, 64, 110], [60, 150, 220], [176, 236, 255]] },
  { id: 'mess', name: 'Mess', note: 'Where litter and spills have been lying about. Outlined tiles have some right now.', lo: 'A little', hi: 'Filthy', ramp: [[120, 104, 70], [226, 156, 52], [232, 84, 54]] },
];
const STEPS = 10, VEIL = 'rgba(15,16,28,.66)', GUARD_REACH = 3.5; // the reach matches tickGuard in staff.js
// What a constant presence adds up to under each decay, so a map reads as a share of recent time.
const DECAY = { traffic: 0.9981, mood: 0.97, cover: 0.985, mess: 0.995 };

let mode = 0, size = 0, prop = '', dirty = true, scale = 500;
let traffic, moodW, moodH, cover, mess, view, open;
const books = new WeakMap(); // object -> { last, hours } for the rolling 24-hour profit

export const overlayOn = () => mode > 0;
export const overlayMode = () => MODES[mode]?.id || null;

function ensure() {
  if (size === GRID && prop === PROPERTY_ID) return;
  size = GRID; prop = PROPERTY_ID;
  [traffic, moodW, moodH, cover, mess, view] = Array.from({ length: 6 }, () => new Float32Array(size * size));
  open = new Uint8Array(size * size);
  dirty = true;
}
const at = (x, y) => { const tx = Math.floor(x), ty = Math.floor(y); return tx < 0 || ty < 0 || tx >= size || ty >= size ? -1 : ty * size + tx; };

// ---- bookkeeping, once a sim tick ----------------------------------------------------
const book = o => books.get(o) || books.set(o, { last: o.profit || 0, hours: [] }).get(o);
const hourCost = o => (CATALOG[o.type].upkeep || 0) * diff().costs + (o.dealer ? wageOf(postRole(o)) : 0);
export const profit24 = o => { const b = book(o); return b.hours.reduce((a, c) => a + c, 0) + (o.profit || 0) - b.last; };
const earns = o => isGame(o) || CATALOG[o.type].upkeep > 0 || (o.profit || 0) !== 0;

export function overlayTick() {
  ensure();
  const g = GameState, n = size * size;
  for (let i = 0; i < n; i++) { traffic[i] *= DECAY.traffic; moodW[i] *= DECAY.mood; moodH[i] *= DECAY.mood; cover[i] *= DECAY.cover; mess[i] *= DECAY.mess; }
  for (const p of g.guests) {
    const i = at(p.x, p.y);
    if (i < 0) continue; // still out on the sidewalk
    moodW[i] += 1; moodH[i] += p.happiness;
    if (p.path && p.path.length) traffic[i] += 1;
  }
  for (const s of g.staff) {
    if (s.role !== 'guard' && s.role !== 'manager') continue;
    const r = Math.ceil(GUARD_REACH);
    for (let y = Math.floor(s.y) - r; y <= Math.floor(s.y) + r; y++) for (let x = Math.floor(s.x) - r; x <= Math.floor(s.x) + r; x++) {
      const i = at(x, y);
      if (i >= 0 && Math.hypot(x + 0.5 - s.x, y + 0.5 - s.y) <= GUARD_REACH) cover[i] += 1;
    }
  }
  for (const t of g.trash) { const i = at(t.x, t.y); if (i >= 0) mess[i] += 1; }
  if (g.timeOfDay % 60 === 0) {
    for (const o of g.objects) {
      const b = book(o);
      b.hours.push((o.profit || 0) - b.last - hourCost(o));
      if (b.hours.length > 24) b.hours.shift();
      b.last = o.profit || 0;
    }
  }
  dirty = true;
}

// ---- the map for the mode on screen: 0..1 a tile, or -1 for nothing to show ------------------
const share = (v, decay) => v * (1 - decay);
function blur(src, i, x, y) { // a tile and its eight neighbours, so single guests read as a patch
  let sum = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const xx = x + dx, yy = y + dy;
    if (xx >= 0 && yy >= 0 && xx < size && yy < size) sum += src[yy * size + xx] * (dx || dy ? 0.5 : 1);
  }
  return sum;
}

function rebuild() {
  ensure();
  dirty = false;
  const id = overlayMode();
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) open[y * size + x] = ROOMS.some(r => roomOpen(r) && x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h) ? 1 : 0;
  // Traffic is scaled to the busiest tiles (the doorway alone would flatten everything else); mess to the worst
  // spot, but never below a quarter of the time, so a clean floor reads as clean.
  const busy = Array.from(traffic).filter(v => v > 0.01).sort((a, b) => a - b);
  const top = id === 'traffic' ? Math.max(4, busy[Math.floor((busy.length - 1) * 0.97)] || 0) : Math.max(0.25, share(Math.max(...mess), DECAY.mess) * 1.5);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x;
    let t = -1;
    if (!open[i]) { view[i] = -1; continue; }
    if (id === 'mood') {
      const w = blur(moodW, i, x, y);
      if (w > 0.4) t = (blur(moodH, i, x, y) / w - 25) / 65; // 25 or less reads as fed up, 90 as delighted
    } else if (id === 'traffic') {
      if (traffic[i] / top > 0.02) t = Math.sqrt(Math.min(1, traffic[i] / top));
    } else if (id === 'guards') {
      const c = share(cover[i], DECAY.cover);
      if (c > 0.02) t = Math.pow(Math.min(1, c * 2), 0.7); // under watch half the time is as good as it gets
    } else if (id === 'mess') {
      const c = share(blur(mess, i, x, y), DECAY.mess) / top;
      if (c > 0.08) t = c;
    }
    view[i] = t < 0 ? -1 : Math.max(0, Math.min(0.999, t));
  }
}

// A game is watched if a guard's reach has swept its tiles for a tenth of the past hour.
function watched(o) {
  let sum = 0, n = 0;
  for (let y = o.y; y < o.y + o.h; y++) for (let x = o.x; x < o.x + o.w; x++) { const i = at(x, y); if (i >= 0) { sum += share(cover[i], DECAY.cover); n++; } }
  return n > 0 && sum / n >= 0.1;
}

// ---- drawing -----------------------------------------------------------------
const mix = (stops, t) => {
  const f = Math.max(0, Math.min(1, t)) * (stops.length - 1), k = Math.min(stops.length - 2, Math.floor(f)), u = f - k;
  return stops[k].map((c, j) => Math.round(c + (stops[k + 1][j] - c) * u));
};
const css = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const rect = (o, pad = 0) => [gridToScreen(o.x - pad, o.y - pad), gridToScreen(o.x + o.w + pad, o.y - pad), gridToScreen(o.x + o.w + pad, o.y + o.h + pad), gridToScreen(o.x - pad, o.y + o.h + pad)];
const short = n => { const a = Math.abs(n); return (n < 0 ? '-$' : '+$') + (a >= 1e6 ? (a / 1e6).toFixed(1) + 'M' : a >= 1000 ? (a / 1000).toFixed(a >= 1e4 ? 0 : 1) + 'k' : Math.round(a)); };
const profitT = p => 0.5 + 0.5 * Math.sign(p) * Math.sqrt(Math.min(1, Math.abs(p) / scale));

// Under the furniture: a dark veil over the carpet so the colours read, then the tinted tiles.
export function drawOverlayFloor(ctx) {
  const m = MODES[mode];
  if (!m) return;
  if (dirty) rebuild();
  for (const r of ROOMS) if (roomOpen(r)) poly(ctx, rect(r), VEIL);
  const z = camera.zoom, hw = TILE_W / 2 * z, hh = TILE_H / 2 * z;
  if (m.id === 'profit') {
    const list = GameState.objects.filter(earns);
    scale = Math.max(500, ...list.map(o => Math.abs(profit24(o))));
    for (const o of list) { const c = mix(m.ramp, profitT(profit24(o))); poly(ctx, rect(o, 0.3), css(c, 0.86), css(c), 1.5); } // a little wider than the object, so the colour shows round it
    return;
  }
  const lists = Array.from({ length: STEPS }, () => []);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const t = view[y * size + x]; if (t >= 0) lists[Math.floor(t * STEPS)].push(x, y); }
  lists.forEach((list, k) => {
    if (!list.length) return;
    ctx.beginPath();
    for (let j = 0; j < list.length; j += 2) {
      const sx = (list[j] - list[j + 1]) * hw + camera.x, sy = (list[j] + list[j + 1]) * hh + camera.y;
      ctx.moveTo(sx, sy); ctx.lineTo(sx + hw, sy + hh); ctx.lineTo(sx, sy + 2 * hh); ctx.lineTo(sx - hw, sy + hh); ctx.closePath();
    }
    ctx.fillStyle = css(mix(m.ramp, (k + 0.5) / STEPS), 0.84);
    ctx.fill();
  });
  if (m.id === 'mess') for (const t of GameState.trash) poly(ctx, rect({ x: t.x, y: t.y, w: 1, h: 1 }), null, css(m.ramp[2]), 2); // lying there right now
  if (m.id !== 'guards') return;
  ctx.save();
  ctx.lineWidth = 1.5; ctx.strokeStyle = css(m.ramp[2], 0.9);
  for (const s of GameState.staff) { // a circle on the grid is a 2:1 ellipse on screen
    if (s.role !== 'guard' && s.role !== 'manager') continue;
    const p = gridToScreen(s.x, s.y);
    ctx.beginPath(); ctx.ellipse(p.x, p.y, GUARD_REACH * hw * Math.SQRT2, GUARD_REACH * hh * Math.SQRT2, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.setLineDash([6 * z, 4 * z]);
  for (const o of GameState.objects) if (isGame(o) && !watched(o)) poly(ctx, rect(o), css(RED, 0.4), css(RED), 2);
  ctx.restore();
}

// Over everything: the figure for each object in the Profit view.
export function drawOverlayLabels(ctx) {
  if (overlayMode() !== 'profit') return;
  const s = Math.max(0.8, Math.min(1.3, camera.zoom));
  ctx.save();
  ctx.font = `700 ${Math.round(12 * s)}px "Inter", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const o of GameState.objects) {
    if (!earns(o)) continue;
    const p = profit24(o), text = short(p), c = gridToScreen(o.x + o.w / 2, o.y + o.h / 2, 34);
    const w = ctx.measureText(text).width + 12 * s, h = 18 * s;
    ctx.fillStyle = 'rgba(13,14,19,.88)';
    ctx.beginPath(); ctx.roundRect(c.x - w / 2, c.y - h / 2, w, h, h / 2); ctx.fill();
    ctx.fillStyle = css(Math.abs(p) < 1 ? [200, 200, 212] : p > 0 ? GREEN : RED);
    ctx.fillText(text, c.x, c.y + 0.5);
  }
  ctx.restore();
}

// ---- legend and controls -----------------------------------------------------------------
const el = id => document.getElementById(id);
let shownScale = 0;

function syncLegend() {
  const m = MODES[mode], box = el('views');
  el('btn-view').classList.toggle('active', !!m);
  document.body.classList.toggle('views-on', !!m);
  box.classList.toggle('off', !m); // not .hidden: on phones the closed legend stays as a chip (theme.css)
  for (const b of box.querySelectorAll('[data-view]')) b.classList.toggle('active', Number(b.dataset.view) === mode);
  if (!m) return;
  el('views-note').textContent = m.note;
  el('views-bar').style.background = `linear-gradient(90deg, ${m.ramp.map(c => css(c)).join(', ')})`;
  el('views-lo').textContent = m.lo; el('views-hi').textContent = m.hi;
  shownScale = 0;
}

// The Profit view's scale follows the best earner, so the legend's ends carry the figure.
export function overlayFrame() {
  if (overlayMode() !== 'profit' || scale === shownScale) return;
  shownScale = scale;
  el('views-lo').textContent = short(-scale); el('views-hi').textContent = short(scale);
}

export function setOverlay(i) {
  mode = ((i % MODES.length) + MODES.length) % MODES.length;
  dirty = true;
  syncLegend();
}
export const cycleOverlay = () => setOverlay(mode + 1);

export function initOverlays() {
  const tabs = el('views-tabs');
  tabs.innerHTML = MODES.map((m, i) => (m ? `<button data-view="${i}">${m.name}</button>` : '')).join('') + '<button data-view="0" class="views-off" title="Back to the normal floor (V cycles)">Off</button>';
  tabs.addEventListener('click', e => { const b = e.target.closest('[data-view]'); if (b) setOverlay(Number(b.dataset.view)); });
  el('btn-view').addEventListener('click', cycleOverlay);
  el('views-open').addEventListener('click', cycleOverlay); // phones have no rail buttons: see theme.css
  syncLegend();
}
