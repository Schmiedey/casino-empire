// The world around the casino, drawn before the building: the sky, the mountains, the neighbourhood baked in day and
// night light (tools/art/district.py), and what moves out there: drifting clouds and their shadows, the fountain
// show, searchlights, tower beacons, aircraft and stars. Display only, with its own dice, like street.js: nothing
// here touches the simulation, and the hour comes from the game clock.
import { GameState, PROPERTY_ID } from './state.js';
import { camera, gridToScreen } from './iso.js';
import { atlas } from './assets.js';

let seed = 9157;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const LIFT = 39.19; // screen pixels per Blender unit of height at zoom 1 (renderer.js)

// [hour, sky top, horizon, distant desert, night 0..1]
const SKY = [
  [0, [8, 9, 30], [50, 36, 104], [24, 20, 48], 1],
  [4.6, [10, 11, 36], [58, 42, 110], [26, 22, 52], 1],
  [6, [70, 78, 150], [246, 168, 146], [118, 98, 108], .5],
  [7.5, [78, 138, 214], [206, 222, 238], [172, 152, 130], 0],
  [12, [58, 128, 220], [188, 214, 240], [178, 158, 132], 0],
  [17, [68, 118, 206], [236, 202, 172], [172, 142, 120], .05],
  [18.6, [76, 66, 148], [255, 148, 108], [122, 82, 92], .5],
  [20, [28, 22, 70], [118, 58, 128], [50, 32, 70], .88],
  [21.5, [12, 11, 38], [58, 40, 108], [28, 22, 54], 1],
  [24, [8, 9, 30], [50, 36, 104], [24, 20, 48], 1],
];
const mix = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f);
// Soft round sprites, drawn once and stamped with drawImage: a gradient per cloud puff per frame cost ~8 ms.
const sprites = {};
function soft(name, color) {
  if (!sprites[name] && typeof document !== 'undefined') {
    const c = document.createElement('canvas'), x = c.getContext('2d');
    c.width = c.height = 128;
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, `rgba(${color},1)`); g.addColorStop(.55, `rgba(${color},.45)`); g.addColorStop(1, `rgba(${color},0)`);
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    sprites[name] = c;
  }
  return sprites[name];
}
const rgb = (c, a = 1) => `rgba(${c.map(Math.round).join(',')},${a})`;
function skyAt(minutes) {
  const h = (minutes / 60) % 24;
  let i = 1;
  while (i < SKY.length - 1 && SKY[i][0] <= h) i++;
  const [h0, t0, z0, d0, n0] = SKY[i - 1], [h1, t1, z1, d1, n1] = SKY[i];
  const f = (h - h0) / (h1 - h0), s = f * f * (3 - 2 * f);
  return { top: mix(t0, t1, s), horizon: mix(z0, z1, s), desert: mix(d0, d1, s), night: n0 + (n1 - n0) * s };
}

// ---- the two bakes of the casino on screen, loaded once the game is running -------------------------------
const plates = {};
function plate(kind) {
  const key = PROPERTY_ID === 'empire' ? 'district' : `district_${PROPERTY_ID}`, name = `${key}_${kind}`;
  if (!atlas.frames?.[key]) return null;
  if (!(name in plates)) {
    for (const k of Object.keys(plates)) if (!k.startsWith(key + '_')) delete plates[k]; // only one casino's at a time
    plates[name] = null;
    const im = new Image();
    im.onload = () => { if (name in plates) plates[name] = im; };
    im.src = `assets/${name}.webp`;
  }
  return plates[name] && { im: plates[name], r: atlas.frames[key] };
}
const points = () => atlas.frames?.[PROPERTY_ID === 'empire' ? 'district' : `district_${PROPERTY_ID}`]?.points;
function drawPlate(ctx, p, alpha) {
  if (!p || alpha <= 0) return;
  const k = camera.zoom / p.r.scale, o = gridToScreen(0, 0);
  ctx.globalAlpha = alpha;
  ctx.drawImage(p.im, o.x - p.r.ax * k, o.y - p.r.ay * k, p.r.w * k, p.r.h * k);
  ctx.globalAlpha = 1;
}

// ---- the sky: stars, two ranges of mountains, clouds -------------------------------------------------------
const STARS = Array.from({ length: 140 }, () => [rnd(), rnd() * .85, .4 + rnd() * 1.1, rnd() * 6.3]);
function ridge(n, rough) { // a mountain line as heights 0..1, the same every game
  const pts = [], k = [rnd() * 6, rnd() * 6, rnd() * 6];
  for (let i = 0; i <= n; i++) {
    const x = i / n;
    pts.push(.45 + .25 * Math.sin(x * 7 + k[0]) + .17 * Math.sin(x * 17 + k[1]) * rough + .08 * Math.sin(x * 41 + k[2]) * rough);
  }
  return pts;
}
const RANGES = [{ pts: ridge(90, 1), par: .18, h: 150, tint: .45 }, { pts: ridge(70, .7), par: .32, h: 95, tint: .2 }];
const CLOUDS = Array.from({ length: 7 }, (_, i) => ({ x: rnd(), y: .1 + rnd() * .55, s: .6 + rnd() * .8, puffs: Array.from({ length: 5 }, () => [rnd() - .5, rnd() * .4 - .2, .5 + rnd() * .6]) }));

function drawSky(ctx, vw, vh, t, sky, hy) {
  const top = Math.min(0, hy - vh);
  const g = ctx.createLinearGradient(0, top, 0, hy);
  g.addColorStop(0, rgb(sky.top)); g.addColorStop(.7, rgb(mix(sky.top, sky.horizon, .55))); g.addColorStop(1, rgb(sky.horizon));
  ctx.fillStyle = g; ctx.fillRect(0, 0, vw, Math.max(0, hy));
  // below the horizon: the desert running out to it, hazy near the line
  const d = ctx.createLinearGradient(0, hy, 0, hy + 260 * camera.zoom + 120);
  d.addColorStop(0, rgb(mix(sky.horizon, sky.desert, .35))); d.addColorStop(1, rgb(sky.desert));
  ctx.fillStyle = d; ctx.fillRect(0, Math.max(0, hy), vw, vh);
  if (hy <= 0) return;
  if (sky.night > .05) { // stars, above the haze
    ctx.fillStyle = '#fff';
    for (const [x, y, r, ph] of STARS) {
      const sy = y * hy * .92;
      ctx.globalAlpha = sky.night * (.35 + .65 * Math.abs(Math.sin(t * .7 + ph))) * Math.min(1, (hy - sy) / 80);
      ctx.fillRect((x * vw + camera.x * .03) % vw, sy, r, r);
    }
    ctx.globalAlpha = 1;
  }
  if (sky.night < .95) { // clouds drift with the wind, slower the further they are
    const puff = soft('cloud', '255,255,255');
    ctx.globalAlpha = .42 * (1 - sky.night);
    for (const c of CLOUDS) {
      const w = 220 * c.s * Math.max(.6, camera.zoom), span = vw + w * 2;
      const x = ((c.x * span + t * 6 * c.s + camera.x * .1 * c.s) % span + span) % span - w, y = c.y * hy * .9;
      for (const [px, py, r] of c.puffs) {
        const R = w * .42 * r;
        ctx.drawImage(puff, x + px * w - R, y + py * w * .4 - R * .6, R * 2, R * 1.2);
      }
    }
    ctx.globalAlpha = 1;
  }
  for (const m of RANGES) { // the far range first, lighter in the haze
    const h = m.h * Math.sqrt(camera.zoom) + 30, step = vw * 1.6 / (m.pts.length - 1), x0 = ((camera.x * m.par) % (vw * .6)) - vw * .3;
    ctx.beginPath(); ctx.moveTo(x0, hy + 2);
    m.pts.forEach((v, i) => ctx.lineTo(x0 + i * step, hy - v * h));
    ctx.lineTo(x0 + vw * 1.6, hy + 2); ctx.closePath();
    const f = ctx.createLinearGradient(0, hy - h, 0, hy);
    f.addColorStop(0, rgb(mix(sky.top, sky.horizon, m.tint + .25))); f.addColorStop(1, rgb(mix(sky.horizon, sky.desert, .3)));
    ctx.fillStyle = f; ctx.fill();
  }
}

// ---- what moves over the neighbourhood -------------------------------------------------------------------
const SHADOWS = Array.from({ length: 4 }, () => ({ x: rnd() * 120 - 40, y: rnd() * 90 - 40, r: 7 + rnd() * 7, v: .25 + rnd() * .2 }));
function drawCloudShadows(ctx, t, day) {
  if (day <= 0) return;
  const z = camera.zoom, shade = soft('shade', '20,24,60');
  ctx.globalAlpha = .2 * day;
  for (const s of SHADOWS) { // they drift down-right across the grid and come round again
    const gx = ((s.x + t * s.v) % 140 + 140) % 140 - 50, gy = ((s.y + t * s.v * .35) % 110 + 110) % 110 - 45;
    const p = gridToScreen(gx, gy), R = s.r * 32 * z;
    ctx.drawImage(shade, p.x - R, p.y - R / 2, R * 2, R); // squashed 2:1, lying on the ground
  }
  ctx.globalAlpha = 1;
}

// The fountain show: the jets rise and fall in waves that run along the pool, lit from below after dark.
function drawFountains(ctx, t, night) {
  const P = points();
  if (!P?.jets?.length) return;
  const z = camera.zoom, cols = Math.max(...P.jets.map(j => j[0])) - Math.min(...P.jets.map(j => j[0])) || 1, x0 = Math.min(...P.jets.map(j => j[0]));
  const show = Math.floor(t / 20) % 3; // three routines, twenty seconds each
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (const [gx, gy] of P.jets) {
    const along = (gx - x0) / cols;
    const wave = show === 0 ? Math.sin(t * 2.2 - along * 6) : show === 1 ? Math.sin(t * 3 + (gy % 2) * Math.PI) : Math.sin(t * 1.4) * (1 - Math.abs(along - .5) * 1.6);
    const h = Math.max(0, wave) * (2.6 + (show === 2 ? 2 : 0)) + .3;
    const b = gridToScreen(gx, gy, .15 * LIFT), top = b.y - h * LIFT * z;
    const col = night > .3 ? [150, 225, 255] : [235, 245, 255];
    const g = ctx.createLinearGradient(0, b.y, 0, top);
    g.addColorStop(0, rgb(col, .75)); g.addColorStop(.8, rgb(col, .45)); g.addColorStop(1, rgb(col, .1));
    ctx.strokeStyle = g; ctx.lineWidth = Math.max(1.2, 3.4 * z);
    ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x, top); ctx.stroke();
    const m = 10 * z * (.6 + h / 4); // mist where the water comes down
    ctx.globalAlpha = .35;
    ctx.drawImage(soft(night > .3 ? 'mist_night' : 'mist', col.join(',')), b.x - m, b.y - m * .6, m * 2, m * 1.2);
    ctx.globalAlpha = 1;
    ctx.fillStyle = rgb(col, .35);
    for (let k = 0; k < 6; k++) { // spray falling back from the crown of the jet
      const a = k / 6 * 6.28 + t, f = (t * 1.7 + k / 6) % 1, r = (6 + h * 4) * z * f;
      ctx.fillRect(b.x + Math.cos(a) * r, top + f * f * h * LIFT * z * .6, 1.6 * z + .6, 1.6 * z + .6);
    }
  }
  ctx.restore();
}

function drawNightLights(ctx, t, vh, night) {
  const P = points();
  if (!P || night < .15) return;
  const z = camera.zoom;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  P.searchlights.forEach(([gx, gy, h], i) => { // beams sweeping the sky from the rooftops
    const s = gridToScreen(gx, gy, h * LIFT), a = Math.sin(t * .35 + i * 1.9) * .55 + (i % 2 ? .12 : -.12);
    const len = vh * 1.5, w = 34 * Math.max(.5, z), dx = Math.sin(a), dy = -Math.cos(a);
    const g = ctx.createLinearGradient(s.x, s.y, s.x + dx * len, s.y + dy * len);
    g.addColorStop(0, `rgba(205,220,255,${.3 * night})`); g.addColorStop(1, 'rgba(205,220,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(s.x - dy * 2, s.y + dx * 2);
    ctx.lineTo(s.x + dx * len - dy * w, s.y + dy * len + dx * w); ctx.lineTo(s.x + dx * len + dy * w, s.y + dy * len - dx * w);
    ctx.closePath(); ctx.fill();
  });
  P.beacons.forEach(([gx, gy, h], i) => { // red aircraft lights, slow and out of step
    const on = Math.sin(t * 2.4 + i * 1.3) > .55;
    if (!on) return;
    const s = gridToScreen(gx, gy, h * LIFT), r = 7 * Math.max(.5, z);
    ctx.globalAlpha = .9 * night;
    ctx.drawImage(soft('beacon', '255,60,50'), s.x - r, s.y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  });
  ctx.restore();
}

// Now and then a plane crosses high over the Strip: a speck with a contrail by day, blinking lights at night.
let plane = null, nextPlane = 8;
function drawPlane(ctx, vw, vh, t, night) {
  if (!plane && t > nextPlane) {
    const ltr = rnd() < .5;
    plane = { t0: t, ltr, y: vh * (.06 + rnd() * .22), dy: (rnd() - .5) * vh * .12, dur: 26 + rnd() * 14 };
    nextPlane = t + plane.dur + 30 + rnd() * 60;
  }
  if (!plane) return;
  const f = (t - plane.t0) / plane.dur;
  if (f > 1) { plane = null; return; }
  const x = plane.ltr ? -40 + f * (vw + 80) : vw + 40 - f * (vw + 80), y = plane.y + plane.dy * f;
  ctx.save();
  if (night < .5) {
    const back = plane.ltr ? -1 : 1, g = ctx.createLinearGradient(x, y, x + back * 180, y - plane.dy / plane.dur * 4);
    g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = g; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + back * 180, y - plane.dy / plane.dur * 4); ctx.stroke();
    ctx.fillStyle = 'rgba(40,44,60,.8)'; ctx.fillRect(x - 3, y - 1, 6, 2); ctx.fillRect(x - .5, y - 3, 1.5, 6);
  } else {
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = (t * 1.3) % 1 < .12 ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.25)';
    ctx.fillRect(x - 1, y - 1, 2.5, 2.5);
    ctx.fillStyle = 'rgba(255,60,60,.8)'; ctx.fillRect(x + (plane.ltr ? -5 : 4), y, 2, 2);
  }
  ctx.restore();
}

// Called by renderer.js first thing every frame.
export function drawBackdrop(ctx, vw, vh, t) {
  const sky = skyAt(GameState.timeOfDay), day = 1 - sky.night;
  const hy = gridToScreen(-30, -28).y; // where the neighbourhood has faded into the distance
  drawSky(ctx, vw, vh, t, sky, hy);
  const d = plate('day'), n = plate('night');
  drawPlate(ctx, d, 1);
  drawPlate(ctx, n, d ? sky.night : 1); // until the day bake is in, the night one stands in for it
  drawCloudShadows(ctx, t, day);
  drawFountains(ctx, t, sky.night);
  drawNightLights(ctx, t, vh, sky.night);
  drawPlane(ctx, vw, vh, t, sky.night);
}
