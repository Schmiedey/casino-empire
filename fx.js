// Big moments: jackpot coin showers, flash rings, the marquee banner, and the VIP spotlight.
import { GameState } from './state.js';
import { camera, gridToScreen } from './iso.js';
import { sfx } from './sound.js';

const coins = [], flashes = [];
let banner = null;
const DISPLAY = '"Limelight", serif', BODY = '"Barlow Semi Condensed", sans-serif';

export function announce(text, sub, dur = 4.2) { banner = { text, sub, age: 0, dur }; }

export function jackpotBurst(obj, amount, money) {
  const cx = obj.x + obj.w / 2, cy = obj.y + obj.h / 2;
  for (let i = 0; i < 70; i++) {
    const a = Math.random() * Math.PI * 2, v = 1 + Math.random() * 3.2;
    coins.push({ gx: cx, gy: cy, z: 30, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 260 + Math.random() * 360, spin: Math.random() * 6, age: 0 });
  }
  flashes.push({ gx: cx, gy: cy, age: 0 });
  announce('JACKPOT', `${money(amount)} paid out`);
  sfx('jackpot');
}

export function updateFx(dt) {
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
  ctx.globalAlpha = 1;

  if (banner) {
    const { age, dur } = banner, pop = Math.min(1, age / 0.35), s = 0.6 + 0.4 * (1 - (1 - pop) ** 3);
    ctx.globalAlpha = Math.min(1, pop, (dur - age) / 0.6);
    ctx.translate(vw / 2, 176); ctx.scale(s, s);
    const w = 330, h = 92;
    ctx.fillStyle = 'rgba(22,8,6,.88)'; ctx.strokeStyle = '#c9983a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 10); ctx.fill(); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    const step = Math.floor(t * 8), n = 22;
    for (let i = 0; i < n; i++) { // chasing bulbs around the frame
      if ((i + step) % 3) continue;
      const f = i / n, perim = 2 * (w + h) * f;
      const x = perim < w ? -w / 2 + perim : perim < w + h ? w / 2 : perim < 2 * w + h ? w / 2 - (perim - w - h) : -w / 2;
      const y = perim < w ? -h / 2 : perim < w + h ? -h / 2 + (perim - w) : perim < 2 * w + h ? h / 2 : h / 2 - (perim - 2 * w - h);
      ctx.fillStyle = 'rgba(255,226,150,.95)'; ctx.beginPath(); ctx.arc(x, y, 3.2, 0, 7); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.font = `44px ${DISPLAY}`; ctx.lineWidth = 5; ctx.strokeStyle = '#3a1a06';
    ctx.strokeText(banner.text, 0, -10); ctx.fillStyle = '#ffd86a'; ctx.fillText(banner.text, 0, -10);
    ctx.font = `600 18px ${BODY}`; ctx.fillStyle = '#f3e7cf'; ctx.fillText(banner.sub, 0, 28);
  }
  ctx.restore();
}
