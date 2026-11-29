// Draws placed objects from the props atlas in layers: floor light, shadow, body, lit parts, bloom.
import { GameState, CATALOG } from './state.js';
import { gridToScreen } from './iso.js';
import { blit, hitsFrame, hasFrame } from './assets.js';
import { neon, neonFlicker } from './daylight.js';

// Color each lit object throws on the carpet: [r, g, b, radius in tiles].
const POOL = {
  slot_machine: [255, 70, 120, 1.5], diamond_slot: [90, 180, 255, 1.6], drink_bar: [255, 170, 80, 2.2],
  cashier_cage: [255, 190, 90, 2.2], atm: [80, 200, 255, 1.2], restroom: [90, 255, 200, 1.5],
};

const spriteOf = o => `${o.type}_${o.rot}`;
const anchor = o => gridToScreen(o.x + o.w / 2, o.y + o.h / 2);
const isSlot = o => o.type === 'slot_machine' || o.type === 'diamond_slot';

// Machines in play flicker quickly; idle ones breathe slowly.
function pulse(o, t) {
  if (isSlot(o)) return o.users?.length ? 0.55 + 0.45 * Math.sin(t * 11 + o.id) : 0.3 + 0.2 * Math.sin(t * 1.4 + o.id);
  return 0.4 + 0.12 * Math.sin(t * 0.9 + o.id);
}

export function drawShadow(ctx, o) {
  const a = anchor(o);
  blit(ctx, 'props', `${spriteOf(o)}#shadow`, a.x, a.y);
}

export function drawObject(ctx, o, alpha = 1) {
  const a = anchor(o);
  ctx.save();
  ctx.globalAlpha = alpha;
  blit(ctx, 'props', spriteOf(o), a.x, a.y);
  ctx.restore();
}

// Adds the object's own lights on top of its body; call right after drawObject so nearer things can cover it.
export function drawGlow(ctx, o, t) {
  const name = `${spriteOf(o)}#glow`;
  if (!hasFrame('props', name)) return;
  const a = anchor(o);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = pulse(o, t) * 0.4 * neonFlicker(t);
  blit(ctx, 'props', name, a.x, a.y);
  ctx.restore();
}

export function drawBloom(ctx, o, t) {
  const name = `${spriteOf(o)}#bloom`;
  if (!hasFrame('props', name)) return;
  const a = anchor(o);
  ctx.globalAlpha = Math.min(1, (0.14 + pulse(o, t) * 0.4) * neon() * neonFlicker(t));
  blit(ctx, 'props', name, a.x, a.y);
}

// Soft colored light on the floor around anything with a glowing face.
const pools = {};
function poolSprite([r, g, b]) {
  const key = `${r},${g},${b}`;
  if (pools[key]) return pools[key];
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d'), rg = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  rg.addColorStop(0, `rgba(${r},${g},${b},.55)`);
  rg.addColorStop(0.5, `rgba(${r},${g},${b},.16)`);
  rg.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = rg; x.fillRect(0, 0, 128, 128);
  return (pools[key] = c);
}

export function drawLightPool(ctx, o, t, zoom) {
  const p = POOL[o.type];
  if (!p) return;
  const a = anchor(o), rx = p[3] * 45 * zoom, ry = rx / 2;
  ctx.globalAlpha = 0.5 + pulse(o, t) * 0.45; // brighter, more colourful pools for the resort look
  ctx.drawImage(poolSprite(p), a.x - rx, a.y - ry, rx * 2, ry * 2);
}

// Topmost object whose painted pixels sit under the screen point; tall objects can be clicked anywhere.
export function pickObject(sx, sy) {
  const sorted = [...GameState.objects].sort((a, b) => b.x + b.y + b.w + b.h - (a.x + a.y + a.w + a.h));
  for (const o of sorted) {
    const a = anchor(o);
    if (hitsFrame(spriteOf(o), a.x, a.y, sx, sy)) return o;
  }
  return null;
}

export const catalogSprite = type => (CATALOG[type] ? `${type}_0` : '');
