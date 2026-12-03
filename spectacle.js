// Things to watch on the floor: confetti and a camera nudge for the big moments, a spotlight on
// high-roller showdowns with the room turning to look, and chips flying from tables to the cage.
// Screen only, on its own dice (spectacleHooks.on is set by main.js), so the balance sweep never sees it.
import { GameState, CATALOG, betOf } from './state.js';
import { gridToScreen, camera } from './iso.js';

export const spectacleHooks = { on: false };
let seed = 4321;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const confetti = [], chips = [];
let shake = 0;
const COLORS = ['#f2b84b', '#ff5c7a', '#5ee0d0', '#f3e7cf', '#b48cff', '#7fd36b'];

// ---- big moments --------------------------------------------------------------------
export function celebrate(gx, gy, amount = 60) {
  if (!spectacleHooks.on) return;
  for (let i = 0; i < amount; i++) {
    confetti.push({ gx, gy, z: 40 + rnd() * 30, vx: (rnd() - 0.5) * 5, vy: (rnd() - 0.5) * 5, vz: 160 + rnd() * 220,
      spin: rnd() * 6, rate: 4 + rnd() * 8, color: COLORS[i % COLORS.length], age: 0, life: 2.6 + rnd() * 1.4 });
  }
  if (confetti.length > 500) confetti.splice(0, confetti.length - 500); // a burst of wins while the clock runs fast
  shake = Math.max(shake, Math.min(1, amount / 80));
}
// A short shake that fades: main.js adds this to the camera for the frame it draws.
export const shakeOffset = t => (shake > 0.01 ? { x: Math.sin(t * 61) * 5 * shake, y: Math.cos(t * 47) * 3 * shake } : { x: 0, y: 0 });

// A table where a whale is playing for $500 or more a hand: a showdown. One at a time, at the highest stakes
// on the floor, so that it stays an event on a busy night instead of a label over every table.
export function showdowns() {
  if (!spectacleHooks.on) return [];
  let best = null;
  for (const g of GameState.guests) if (g.whale && g.state === 'GAMBLING' && g.target && CATALOG[g.target.type].requiresDealer && betOf(g.target) >= 500 && (!best || betOf(g.target) > betOf(best))) best = g.target;
  return best ? [best] : [];
}

// Every few sim ticks: onlookers near a showdown turn to watch.
export function spectacleTick() {
  if (!spectacleHooks.on || GameState.tick % 3) return;
  for (const t of showdowns()) {
    const cx = t.x + t.w / 2, cy = t.y + t.h / 2;
    for (const g of GameState.guests) {
      if (g.target === t || g.state === 'GAMBLING' || Math.hypot(g.x - cx, g.y - cy) > 5) continue;
      g.faceToward(cx, cy);
      if (!g.thoughtBubble && rnd() < 0.04) g.say(['Look at those stakes!', 'Who is that guy?', 'He just bet a fortune'][Math.floor(rnd() * 3)], 'neutral', 2.2);
    }
  }
}

// ---- money flow -------------------------------------------------------------------
// A losing hand at a table sends a chip arcing to the nearest cashier cage (one per table every couple of seconds).
const lastChip = new Map();
export function chipFlow(obj, bet) {
  if (!spectacleHooks.on || !CATALOG[obj.type].requiresDealer) return;
  const now = performance.now();
  if (now - (lastChip.get(obj) || 0) < 1800) return;
  const cages = GameState.objects.filter(o => o.type === 'cashier_cage');
  if (!cages.length) return;
  const sx = obj.x + obj.w / 2, sy = obj.y + obj.h / 2;
  const cage = cages.reduce((a, b) => (Math.hypot(a.x - sx, a.y - sy) < Math.hypot(b.x - sx, b.y - sy) ? a : b));
  lastChip.set(obj, now);
  chips.push({ x0: sx, y0: sy, x1: cage.x + cage.w / 2, y1: cage.y + cage.h / 2, age: 0, dur: 1.1, big: bet >= 500 });
}

export function updateSpectacle(dt) {
  shake *= Math.pow(0.02, dt);
  for (const c of confetti) {
    c.age += dt; c.spin += c.rate * dt;
    c.gx += c.vx * dt; c.gy += c.vy * dt; c.vx *= 0.98; c.vy *= 0.98;
    c.z += c.vz * dt; c.vz = Math.max(-40, c.vz - 320 * dt); // flutters down slowly
    if (c.z < 0) { c.z = 0; c.vx = c.vy = 0; c.vz = 0; }
  }
  for (let i = confetti.length - 1; i >= 0; i--) if (confetti[i].age > confetti[i].life) confetti.splice(i, 1);
  for (const c of chips) c.age += dt;
  for (let i = chips.length - 1; i >= 0; i--) if (chips[i].age > chips[i].dur) chips.splice(i, 1);
}

// Under the objects: a spotlight pooled on each showdown table.
export function drawSpotlights(ctx, t) {
  for (const o of showdowns()) {
    const p = gridToScreen(o.x + o.w / 2, o.y + o.h / 2), r = 70 * camera.zoom * (1 + 0.04 * Math.sin(t * 2));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(p.x, p.y); ctx.scale(1, 0.5);
    const g = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r);
    g.addColorStop(0, 'rgba(255,236,190,.42)'); g.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
    ctx.restore();
  }
}

// Over everything: confetti, flying chips, and a label over each showdown.
export function drawSpectacle(ctx, t) {
  const z = camera.zoom;
  for (const c of confetti) {
    const p = gridToScreen(c.gx, c.gy, c.z);
    ctx.save();
    ctx.globalAlpha = Math.min(1, (c.life - c.age) / 0.6);
    ctx.translate(p.x, p.y); ctx.rotate(c.spin);
    ctx.fillStyle = c.color;
    ctx.fillRect(-3 * z, -1.5 * z * Math.abs(Math.cos(c.spin * 1.7)), 6 * z, 3 * z * Math.abs(Math.cos(c.spin * 1.7)) + 0.5);
    ctx.restore();
  }
  for (const c of chips) {
    const f = c.age / c.dur, e = f * f * (3 - 2 * f);
    const p = gridToScreen(c.x0 + (c.x1 - c.x0) * e, c.y0 + (c.y1 - c.y0) * e, 30 + Math.sin(f * Math.PI) * 70);
    ctx.fillStyle = c.big ? '#1b1b22' : '#c8363f';
    ctx.strokeStyle = '#f2e6c8'; ctx.lineWidth = 1.2 * z;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 4.5 * z, 2.6 * z, 0, 0, 7); ctx.fill(); ctx.stroke();
  }
  for (const o of GameState.objects) { // a fire (calls.js): flickering flames over the object
    if (!(o.fire > 0)) continue;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 9; i++) {
      const f = (t * 1.7 + i * 0.37) % 1, p = gridToScreen(o.x + 0.3 + (i % 3) * 0.6, o.y + 0.5, 20 + f * 60);
      ctx.globalAlpha = (1 - f) * 0.8;
      ctx.fillStyle = f < 0.4 ? '#ffd36a' : '#ff6a2a';
      ctx.beginPath(); ctx.ellipse(p.x, p.y, (7 - f * 4) * z, (12 - f * 6) * z, 0, 0, 7); ctx.fill();
    }
    ctx.restore();
  }
  ctx.save();
  ctx.font = `600 ${Math.round(11 * Math.max(0.8, z))}px "Inter", sans-serif`; ctx.textAlign = 'center';
  for (const o of showdowns()) {
    const p = gridToScreen(o.x + o.w / 2, o.y + o.h / 2, 120);
    ctx.globalAlpha = 0.75 + 0.25 * Math.sin(t * 3);
    ctx.fillStyle = 'rgba(18,19,26,.85)';
    const w = ctx.measureText('HIGH-ROLLER SHOWDOWN').width + 16;
    ctx.beginPath(); ctx.roundRect(p.x - w / 2, p.y - 11, w, 20, 10); ctx.fill();
    ctx.fillStyle = '#f2b84b'; ctx.fillText('HIGH-ROLLER SHOWDOWN', p.x, p.y + 3.5);
  }
  ctx.restore();
}
