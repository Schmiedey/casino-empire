// Casino Empire - game loop, camera input and placement.
import { GameState, GRID, TILE_W, TILE_H, WALL_H, CATALOG, anchorFor, checkPlacement, placeObject, removeObject, objectAt, addPopup, advanceTick, fmtMoney, DIFFICULTY, setDifficulty } from './state.js';
import { camera, centerOn, zoomAt, tileAt, gridToScreen, clampZoom } from './iso.js';
import { render } from './renderer.js';
import { updateFx } from './fx.js';
import { vipHooks } from './vip.js';
import { Guest, tickGuests, updateGuests } from './entities.js';
import { tickEconomy, hourly, hooks } from './economy.js';
import { initHUD, updateHUD, toast, closeFlyout, syncAudioButtons } from './hud.js';
import { initUI, openModal, closeModal, isModalOpen, refreshModal, refreshInspector, showBankrupt, showWin } from './ui.js';
import { saveGame, loadGame, clearSave, hasSave } from './save.js';
import { loadAssets } from './assets.js';
import { pickObject } from './art.js';
import { sfx, unlockAudio, setCrowd, toggleSound } from './sound.js';
import { Boss } from './boss.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let vw = 0, vh = 0, dpr = 1;

function resize() {
  dpr = window.devicePixelRatio || 1;
  vw = canvas.clientWidth; vh = canvas.clientHeight;
  canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
}

function fitCamera() {
  camera.zoom = clampZoom(Math.min(vw / (GRID * TILE_W + 120), vh / (GRID * TILE_H + WALL_H + 260), 1.3));
  centerOn(GRID / 2, GRID / 2, vw, vh);
  camera.y += 20;
}

function syncUI() { updateHUD(); refreshInspector(); refreshModal(); }

// ---- tools -----------------------------------------------------------------
function setTool(tool) {
  GameState.selectedTool = GameState.selectedTool === tool ? null : tool;
  if (GameState.selectedTool) GameState.selectedObject = null;
  syncUI();
}
function cancelTool() { GameState.selectedTool = null; syncUI(); }
function setSpeed(s) { if (!GameState.bankrupt) GameState.tickSpeed = s; updateHUD(); }

const ptr = { down: false, button: 0, sx: 0, sy: 0, lx: 0, ly: 0, moved: false, x: 0, y: 0, inside: false };

function hoverTile() { return ptr.inside ? tileAt(ptr.x, ptr.y) : null; }

function click(button) {
  const tool = GameState.selectedTool, h = hoverTile();
  if (button === 2) {
    if (GameState.selectedTool) return cancelTool();
    if (h && GameState.boss) { GameState.boss.walkTo(h.x, h.y); return; }
    GameState.selectedObject = null;
    return;
  }
  if (button !== 0 || !h) return;
  const under = pickObject(ptr.x, ptr.y) || objectAt(h.x, h.y);
  if (!tool) {
    if (GameState.boss && Math.hypot(GameState.boss.x - (h.x + 0.5), GameState.boss.y - (h.y + 0.5)) < 1.1) {
      openModal('wardrobe');
      return;
    }
    GameState.selectedObject = under;
    if (under) sfx('click');
    return syncUI();
  }
  if (tool === 'demolish') {
    if (!under) return;
    const refund = removeObject(under);
    addPopup(under.x + under.w / 2, under.y + under.h / 2, `+${fmtMoney(refund)}`, '#a6ecbd');
    sfx('sell');
  } else {
    const { x, y } = anchorFor(tool, h.x, h.y, GameState.rotation);
    const res = checkPlacement(tool, x, y, GameState.rotation);
    if (!res.valid || !res.affordable) { sfx('error'); return toast(res.reason, 'bad'); }
    const o = placeObject(tool, x, y, GameState.rotation);
    addPopup(o.x + o.w / 2, o.y + o.h / 2, `-${fmtMoney(CATALOG[tool].cost)}`, '#ff9d8c');
    sfx('place');
  }
  syncUI();
}

// ---- input -----------------------------------------------------------------
// Touch: one finger pans or taps, two fingers pinch to zoom and drag together.
const fingers = new Map();
const pinchState = () => { const [a, b] = [...fingers.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 }; };
let pinch = null;
canvas.addEventListener('pointerdown', e => {
  if (e.pointerType === 'touch') {
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 2) { pinch = pinchState(); ptr.moved = true; } // a second finger cancels the tap
  }
  Object.assign(ptr, { down: true, button: e.button, sx: e.clientX, sy: e.clientY, lx: e.clientX, ly: e.clientY, moved: false, x: e.clientX, y: e.clientY, inside: true });
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', e => {
  if (fingers.has(e.pointerId)) {
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && fingers.size === 2) {
      const now = pinchState();
      zoomAt(now.cx, now.cy, now.d / pinch.d);
      camera.x += now.cx - pinch.cx; camera.y += now.cy - pinch.cy;
      pinch = now; ptr.moved = true; ptr.lx = e.clientX; ptr.ly = e.clientY;
      return;
    }
  }
  ptr.x = e.clientX; ptr.y = e.clientY; ptr.inside = true;
  if (!ptr.down) return;
  if (!ptr.moved && Math.hypot(e.clientX - ptr.sx, e.clientY - ptr.sy) > 5) ptr.moved = true;
  if (ptr.moved) { camera.x += e.clientX - ptr.lx; camera.y += e.clientY - ptr.ly; }
  ptr.lx = e.clientX; ptr.ly = e.clientY;
});
const endTouch = e => { fingers.delete(e.pointerId); if (fingers.size < 2) pinch = null; };
canvas.addEventListener('pointerup', e => {
  endTouch(e);
  if (ptr.down && !ptr.moved) click(ptr.button);
  ptr.down = false;
});
canvas.addEventListener('pointercancel', e => { endTouch(e); ptr.down = false; });
document.getElementById('rotate-btn').addEventListener('click', () => { GameState.rotation = (GameState.rotation + 1) % 4; });
canvas.addEventListener('pointerleave', () => { if (!ptr.down) ptr.inside = false; });
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('wheel', e => {
  e.preventDefault();
  zoomAt(e.clientX, e.clientY, e.deltaY < 0 ? 1.1 : 1 / 1.1);
}, { passive: false });

document.getElementById('alert').addEventListener('click', () => {
  const a = GameState.alerts[0];
  if (!a) return;
  centerOn(a.obj.x + a.obj.w / 2, a.obj.y + a.obj.h / 2, vw, vh);
  GameState.selectedObject = a.obj; GameState.selectedTool = null;
  syncUI();
});

const keys = new Set();
window.addEventListener('keydown', e => {
  if (e.target instanceof HTMLInputElement) return;
  const k = e.key.toLowerCase();
  if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) { keys.add(k); e.preventDefault(); }
  else if (k === 'r') { GameState.rotation = (GameState.rotation + 1) % 4; }
  else if (k === 'escape') {
    if (isModalOpen()) closeModal();
    else { GameState.selectedObject = null; GameState.selectedTool = null; closeFlyout(); syncUI(); }
  }
  else if (k === 'm') syncAudioButtons(toggleSound);
  else if (k === ' ') { e.preventDefault(); setSpeed(GameState.tickSpeed === 0 ? 1 : 0); }
  else if (k === '1' || k === '2' || k === '3') setSpeed([1, 2, 4][Number(k) - 1]);
});
window.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => keys.clear());

// The pane can report a 0x0 canvas at load; fit the camera once a real size arrives.
let fitted = false;
new ResizeObserver(() => {
  resize();
  if (!fitted && vw > 0 && vh > 0) { fitted = true; fitCamera(); }
}).observe(canvas);

// ---- loop ------------------------------------------------------------------
function keepMapOnScreen() {
  const c = gridToScreen(GRID / 2, GRID / 2);
  camera.x -= Math.min(0, c.x) + Math.max(0, c.x - vw);
  camera.y -= Math.min(0, c.y) + Math.max(0, c.y - vh);
}

function simTick() {
  advanceTick();
  tickGuests();
  if (GameState.boss) GameState.boss.tickSim();
  tickEconomy();
  if (GameState.timeOfDay % 60 === 0) {
    hourly();
    setCrowd(GameState.guests.length);
    if (!GameState.bankrupt) saveGame();
  }
}

let last = performance.now(), tickAcc = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!started) return requestAnimationFrame(frame);

  const speed = 650 * dt;
  if (keys.has('w') || keys.has('arrowup')) camera.y += speed;
  if (keys.has('s') || keys.has('arrowdown')) camera.y -= speed;
  if (keys.has('a') || keys.has('arrowleft')) camera.x += speed;
  if (keys.has('d') || keys.has('arrowright')) camera.x -= speed;
  keepMapOnScreen();

  tickAcc += dt * 1000 * GameState.tickSpeed;
  let ticked = false;
  while (tickAcc >= 500) { tickAcc -= 500; simTick(); ticked = true; }
  updateGuests(dt, GameState.tickSpeed);
  GameState.staff.forEach(s => s.update(dt, GameState.tickSpeed));
  if (GameState.boss) GameState.boss.update(dt, GameState.tickSpeed);
  if (ticked) syncUI();

  updateFx(dt);
  for (const p of GameState.popups) p.age += dt;
  GameState.popups = GameState.popups.filter(p => p.age < 1.4);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const picked = ptr.inside && !ptr.down ? pickObject(ptr.x, ptr.y) : null;
  canvas.classList.toggle('can-pick', !!picked && !GameState.selectedTool);
  render(ctx, vw, vh, now / 1000, { tool: GameState.selectedTool, hover: hoverTile(), selected: GameState.selectedObject, picked });
  requestAnimationFrame(frame);
}

hooks.notify = vipHooks.notify = toast;
hooks.bankrupt = () => { clearSave(); showBankrupt(); };
hooks.win = () => { GameState.tickSpeed = 0; showWin(); };

// ---- title screen ---------------------------------------------------------------
const $ = id => document.getElementById(id);
let started = false;

function begin(restored) {
  if (started) return;
  started = true;
  if (!GameState.boss) GameState.boss = new Boss('boss');
  if (!restored) {
    centerOn(GameState.boss.x, GameState.boss.y, vw, vh);
    if (!GameState.guests.length) {
      GameState.guests.push(new Guest({ whale: true }));
      GameState.guests.push(new Guest({}));
    }
  }
  unlockAudio();
  sfx('cash');
  GameState.tickSpeed = 1;
  syncUI();
  $('title').classList.add('leaving');
  setTimeout(() => $('title').classList.add('hidden'), 600);
  toast(restored ? 'Welcome back. Your casino is just as you left it.' : 'The Boss is on the floor! Right-click to move, click to dress, or place games to grow your crowd.');
}

async function boot() {
  try {
    await loadAssets(p => { $('title-bar').style.width = `${Math.round(p * 100)}%`; });
  } catch (err) {
    $('title-error').textContent = `${err.message}. Check that the assets folder is next to index.html.`;
    $('title-error').classList.remove('hidden');
    return;
  }
  initUI(toast, syncUI);
  initHUD({ onTool: setTool, onSpeed: setSpeed, onModal: openModal });
  $('title-load').classList.add('hidden');
  $('title-menu').classList.remove('hidden');
  const saved = hasSave(), cont = $('btn-continue'), fresh = $('btn-new');
  cont.classList.toggle('hidden', !saved);
  fresh.classList.toggle('alt', saved);
  cont.onclick = () => { loadGame(); begin(true); };
  let picked = 'standard';
  const pick = id => {
    picked = id;
    document.querySelectorAll('#diff-pick button').forEach(b => {
      b.classList.toggle('on', b.dataset.diff === id);
      b.setAttribute('aria-checked', b.dataset.diff === id);
    });
    $('diff-blurb').textContent = DIFFICULTY[id].blurb;
  };
  document.querySelectorAll('#diff-pick button').forEach(b => { b.onclick = () => pick(b.dataset.diff); });
  pick('standard');
  fresh.onclick = () => {
    if (saved && !fresh.dataset.sure) { // the autosave would be overwritten, so ask once
      fresh.dataset.sure = '1';
      fresh.textContent = 'Replace your saved casino?';
      return;
    }
    clearSave();
    setDifficulty(picked);
    begin(false);
  };
  requestAnimationFrame(frame);
}

boot();
window.__game = { GameState, camera, simTick, begin };
