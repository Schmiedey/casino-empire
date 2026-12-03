// Big moments: jackpot coin showers, flash rings, the marquee banner, and the VIP spotlight.
import { celebrate } from './spectacle.js';
import { GameState } from './state.js';
import { camera, gridToScreen } from './iso.js';
import { sfx } from './sound.js';

const coins = [], flashes = [], sparks = [], rockets = [];
const FW_COLORS = ['#ffd86a', '#ff6b5a', '#7fe7ff', '#f3e7cf', '#c77dff'];
let banner = null;
const DISPLAY = '"Outfit", sans-serif', BODY = '"Inter", sans-serif';

export function announce(text, sub, dur = 4.2) { banner = { text, sub, age: 0, dur }; }

export function jackpotBurst(obj, amount, money) {
  const cx = obj.x + obj.w / 2, cy = obj.y + obj.h / 2;
  for (let i = 0; i < 70; i++) {
    const a = Math.random() * Math.PI * 2, v = 1 + Math.random() * 3.2;
    coins.push({ gx: cx, gy: cy, z: 30, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 260 + Math.random() * 360, spin: Math.random() * 6, age: 0 });
  }
  if (coins.length > 280) coins.splice(0, coins.length - 280); // the dice above are rolled either way
  flashes.push({ gx: cx, gy: cy, age: 0 });
  celebrate(cx, cy, 90);
  if (amount >= 1000) announce('JACKPOT', `${money(amount)} paid out`); // small ones keep the coins and the chatter line, not the banner
  sfx('jackpot');
}

// Fireworks over a spot on the floor: rockets climb, then burst into falling sparks.
// Its own dice, so a firework never shifts the simulation's random sequence.
let fwSeed = 12345;
const fwRand = () => ((fwSeed = (fwSeed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
export function fireworks(gx, gy, count = 5) {
  if (rockets.length > 16) return;
  for (let i = 0; i < count; i++) rockets.push({ gx: gx + (fwRand() - 0.5) * 6, gy: gy + (fwRand() - 0.5) * 6, z: 0, vz: 420 + fwRand() * 160, delay: i * 0.35, color: FW_COLORS[i % FW_COLORS.length] });
}

export function updateFx(dt) {
  for (const r of rockets) {
    if ((r.delay -= dt) > 0) continue;
    r.z += r.vz * dt; r.vz -= 260 * dt;
    if (r.vz <= 60 && !r.done) {
      r.done = true; sfx('pop');
      for (let k = 0; k < 36; k++) {
        const a = (k / 36) * Math.PI * 2, v = 120 + fwRand() * 60;
        sparks.push({ gx: r.gx, gy: r.gy, z: r.z, dx: Math.cos(a) * v, dy: Math.sin(a) * v * 0.7, age: 0, color: r.color });
      }
    }
  }
  for (let i = rockets.length - 1; i >= 0; i--) if (rockets[i].done) rockets.splice(i, 1);
  for (const s of sparks) { s.age += dt; s.dx *= 0.96; s.dy = s.dy * 0.96 + 90 * dt; }
  for (let i = sparks.length - 1; i >= 0; i--) if (sparks[i].age > 1.6) sparks.splice(i, 1);
  for (const c of coins) {
    c.age += dt; c.spin += dt * 14;
    c.gx += c.vx * dt; c.gy += c.vy * dt; c.z += c.vz * dt; c.vz -= 900 * dt;
    if (c.z < 0) { c.z = 0; c.vz = Math.abs(c.vz) > 90 ? -c.vz * 0.45 : 0; c.vx *= 0.6; c.vy *= 0.6; }
  }
  for (let i = coins.length - 1; i >= 0; i--) if (coins[i].age > 2.4) coins.splice(i, 1);
  for (const f of flashes) f.age += dt;
  for (let i = flashes.length - 1; i >= 0; i--) if (flashes[i].age > 1) flashes.splice(i, 1);
  if (banner && (banner.age += dt) > banner.dur) banner = null;
}

function star(ctx, x, y, r) {
  ctx.beginPath();
  ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y); ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
}

// Gold pool of light and orbiting sparkles around every whale on the floor.
export function drawVipFx(ctx, t) {
  const z = camera.zoom;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const m of GameState.guests) {
    if (!m.whale) continue;
    const p = gridToScreen(m.x, m.y, 0), pulse = 0.75 + 0.25 * Math.sin(t * 3 + m.id);
    ctx.save();
    ctx.translate(p.x, p.y); ctx.scale(1, 0.5);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 46 * z);
    g.addColorStop(0, `rgba(255,214,120,${0.55 * pulse})`); g.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 46 * z, 0, 7); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffe9a8';
    for (let i = 0; i < 4; i++) {
      const a = t * 1.2 + i * 1.57, tw = Math.max(0, Math.sin(t * 5 + i * 2.1 + m.id));
      star(ctx, p.x + Math.cos(a) * 22 * z, p.y - (30 + 14 * Math.sin(a * 1.3)) * z, (2 + 3 * tw) * z);
    }
  }
  ctx.restore();
}

export function drawFx(ctx, vw, vh, t) {
  const z = camera.zoom;
  ctx.save();
  for (const f of flashes) {
    const p = gridToScreen(f.gx, f.gy, 24), r = (30 + f.age * 190) * z;
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(p.x, p.y, r * 0.55, p.x, p.y, r);
    g.addColorStop(0, 'rgba(255,220,130,0)'); g.addColorStop(0.8, `rgba(255,214,110,${0.5 * (1 - f.age)})`); g.addColorStop(1, 'rgba(255,190,60,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
  }
  for (const c of coins) {
    const p = gridToScreen(c.gx, c.gy, c.z);
    ctx.globalAlpha = Math.min(1, (2.4 - c.age) / 0.5);
    ctx.fillStyle = '#f6d56a'; ctx.strokeStyle = '#8a5a12'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, Math.max(0.8, 4.5 * Math.abs(Math.cos(c.spin))) * z, 4.5 * z, 0, 0, 7);
    ctx.fill(); ctx.stroke();
  }
  ctx.globalCompositeOperation = 'lighter';
  for (const r of rockets) {
    if (r.delay > 0) continue;
    const p = gridToScreen(r.gx, r.gy, r.z);
    ctx.globalAlpha = 1; ctx.fillStyle = r.color; ctx.beginPath(); ctx.arc(p.x, p.y, 2.4 * z, 0, 7); ctx.fill();
  }
  for (const s of sparks) {
    const p = gridToScreen(s.gx, s.gy, s.z), k = s.age;
    ctx.globalAlpha = Math.max(0, 1 - k / 1.6); ctx.fillStyle = s.color;
    ctx.beginPath(); ctx.arc(p.x + s.dx * k * z, p.y + s.dy * k * z, 2 * z, 0, 7); ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  if (banner) {
    const { age, dur } = banner, pop = Math.min(1, age / 0.35), s = 0.6 + 0.4 * (1 - (1 - pop) ** 3);
    ctx.globalAlpha = Math.min(1, pop, (dur - age) / 0.6);
    ctx.translate(vw / 2, 176); ctx.scale(s, s);
    const w = 330, h = 92;
    ctx.fillStyle = 'rgba(18,19,26,.9)'; ctx.strokeStyle = 'rgba(242,184,75,.75)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 18); ctx.fill(); ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.font = `700 42px ${DISPLAY}`; ctx.lineWidth = 0; ctx.strokeStyle = 'transparent';
    ctx.strokeText(banner.text, 0, -10); ctx.fillStyle = '#f2b84b'; ctx.fillText(banner.text, 0, -10);
    ctx.font = `500 16px ${BODY}`; ctx.fillStyle = '#ececf2'; ctx.fillText(banner.sub, 0, 28);
  }
  ctx.restore();
}
