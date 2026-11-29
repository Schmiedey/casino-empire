// Room themes: restyle a whole room as Tiki, Space Age or Art Deco. The carpet takes the theme's colours
// (blends over the baked floor, so its pattern and lighting stay), each theme draws its own
// crowd, and each unlocks a Blender decor piece. Saved as GameState.themes { roomId: themeId }.
import { GameState, ROOMS, PROPERTY, roomAt, roomOpen, earn, fmtMoney } from './state.js';
import { gridToScreen, camera } from './iso.js';
import { atlas } from './assets.js';

export const THEMES = {
  tiki: { name: 'Tiki Lounge', paint: [['color', 'rgb(222,120,40)', 0.85], ['soft-light', 'rgb(60,140,70)', 0.35]], loves: g => g.persona === 'tourist' || g.persona === 'lush', crowd: 'Tourists and night owls', decor: 'tiki_statue' },
  space: { name: 'Space Age', paint: [['color', 'rgb(30,200,210)', 0.85], ['screen', 'rgb(40,60,70)', 0.5]], loves: g => g.persona === 'local', crowd: 'Locals', decor: 'atomic_lamp' },
  deco: { name: 'Art Deco', paint: [['multiply', 'rgb(120,110,100)', 1], ['color', 'rgb(235,185,70)', 0.75]], loves: g => g.persona === 'sharp' || g.whale || !!g.leader, crowd: 'High rollers and whales', decor: 'deco_fountain' },
};
const LOVE = 1.3; // how much more a theme's crowd likes the games in its room
const themes = () => (GameState.themes ||= {});
export const themeOf = room => (room ? themes()[room.id] || null : null);
export const themeCost = room => Math.round(room.w * room.h * 100 / 1000) * 1000;

// Appeal multiplier for a game, for one guest (rooms.roomAppeal).
export function themeLikes(obj, g) {
  const t = THEMES[themeOf(roomAt(obj.x, obj.y))];
  return t && g && t.loves(g) ? LOVE : 1;
}
// Decor unlocked by a theme in use anywhere in this casino.
export const decorUnlocked = id => Object.values(themes()).some(t => THEMES[t]?.decor === id);

export function restyle(roomId, themeId) {
  const room = ROOMS.find(r => r.id === roomId);
  if (!room || !roomOpen(room)) return { ok: false, reason: 'Open that room first' };
  if (themes()[roomId] === themeId) return { ok: false, reason: 'It already is' };
  const cost = themeCost(room);
  if (GameState.cash < cost) return { ok: false, reason: `${fmtMoney(cost)} needed` };
  earn(-cost, 'capex');
  if (themeId) themes()[roomId] = themeId; else delete themes()[roomId];
  return { ok: true };
}

// Over the baked floor: each themed room's carpet takes the theme's colours. The Blender floor mask
// (room_*_mask.webp: each room's carpet in its own flat colour, anything standing in front cut out) says
// exactly which pixels are carpet, so walls, palms and the canopy keep their own colours. The tinted floor
// is built once per change of theme and drawn like the room bake.
const masks = {};
let overlay = null, overlayKey = '';
function maskData(sheet) {
  if (masks[sheet]) return masks[sheet].data;
  const im = new Image();
  masks[sheet] = { data: null };
  im.onload = () => {
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
    const px = x.getImageData(0, 0, im.width, im.height).data, idx = new Int8Array(im.width * im.height).fill(-1);
    for (let p = 0, k = 0; k < idx.length; k++, p += 4) { // pure red, green, blue, yellow: rooms 0 to 3
      if (px[p + 3] < 128) continue;
      const r = px[p] > 127, g = px[p + 1] > 127, b = px[p + 2] > 127;
      idx[k] = r && g ? 3 : r ? 0 : g ? 1 : b ? 2 : -1;
    }
    masks[sheet].data = { idx, w: im.width, h: im.height };
    overlayKey = '';
  };
  im.src = `assets/${sheet}_mask.webp`;
  return null;
}

function buildOverlay(base, m) {
  const out = document.createElement('canvas'); out.width = m.w; out.height = m.h;
  const ox = out.getContext('2d');
  const t = themes();
  for (const [id, th] of Object.entries(THEMES)) {
    const rooms = ROOMS.map((r, i) => (t[r.id] === id && roomOpen(r) ? i : -1)).filter(i => i >= 0);
    if (!rooms.length) continue;
    const tmp = document.createElement('canvas'); tmp.width = m.w; tmp.height = m.h;
    const x = tmp.getContext('2d');
    x.drawImage(base, 0, 0);
    for (const [op, color, alpha] of th.paint) { x.globalCompositeOperation = op; x.globalAlpha = alpha; x.fillStyle = color; x.fillRect(0, 0, m.w, m.h); }
    const keep = x.createImageData(m.w, m.h); // this theme's rooms, as an alpha mask
    for (let k = 0; k < m.idx.length; k++) if (rooms.includes(m.idx[k])) keep.data[k * 4 + 3] = 255;
    const mk = document.createElement('canvas'); mk.width = m.w; mk.height = m.h;
    mk.getContext('2d').putImageData(keep, 0, 0);
    x.globalCompositeOperation = 'destination-in'; x.globalAlpha = 1; x.drawImage(mk, 0, 0);
    ox.drawImage(tmp, 0, 0);
  }
  return out;
}

export function drawThemes(ctx) {
  const t = themes(), sheet = PROPERTY.sheet, meta = atlas.frames[sheet], base = atlas.img[sheet];
  if (!meta || !base || !ROOMS.some(r => t[r.id] && roomOpen(r))) return;
  const m = meta.mask ? maskData(sheet) : null;
  if (!m) return;
  const key = `${sheet}|${JSON.stringify(t)}|${GameState.floorLevel}`;
  if (key !== overlayKey) { overlayKey = key; overlay = buildOverlay(base, m); }
  const k = camera.zoom / meta.scale, o = gridToScreen(0, 0);
  ctx.drawImage(overlay, o.x - meta.ax * k, o.y - meta.ay * k, meta.w * k, meta.h * k);
}

// The restyle rows under each open room in the Rooms menu (hud.js).
export function themeRowsHTML(room) {
  const cur = themeOf(room);
  return `<div class="theme-row"><span>Restyle, ${fmtMoney(themeCost(room))}</span>${Object.entries(THEMES).map(([id, th]) =>
    `<button data-theme="${id}" data-room="${room.id}" class="${cur === id ? 'active' : ''}" title="${th.crowd} like its games more">${th.name}</button>`).join('')}</div>`;
}
