// Casino Empire - game loop, camera input and placement.
import { quietHours } from './events.js';
import { staffHooks, staffLifeTick } from './stafflife.js';
import { visitorHooks, visitorsTick } from './visitors.js';
import { rivalHooks, initTricks } from './rivalmoves.js';
import { callHooks, updatePit } from './calls.js';
import { spectacleHooks, spectacleTick, updateSpectacle, shakeOffset } from './spectacle.js';
import { GameState, GRID, PROPERTY, TILE_W, TILE_H, WALL_H, CATALOG, anchorFor, checkPlacement, placeObject, removeObject, liftObject, dropObject, objectAt, addPopup, advanceTick, fmtMoney } from './state.js';
import { camera, centerOn, zoomAt, tileAt, gridToScreen, clampZoom } from './iso.js';
import { render } from './renderer.js';
import { updateFx } from './fx.js';
import { vipHooks } from './vip.js';
import { Guest, tickGuests, updateGuests } from './entities.js';
import { tickEconomy, hourly, hooks, fire } from './economy.js';
import { initHUD, updateHUD, toast, closeFlyout, syncAudioButtons } from './hud.js';
import { inspHooks, initUI, openModal, closeModal, isModalOpen, refreshModal, refreshInspector, showBankrupt, showWin } from './ui.js';
import { saveGame, clearSave } from './save.js';
import { initTitle, titleProgress } from './title.js';
import { loadAssets, ensureSheet } from './assets.js';
import { pickObject } from './art.js';
import { pickPerson } from './guests.js';
import { togglePhoto, photoOn } from './photo.js';
import { overlayTick, overlayFrame, cycleOverlay, setOverlay, initOverlays } from './overlays.js';
import { reactHooks, reactionsTick } from './reactions.js';
import { bossHooks } from './boss.js';
import { setGuestToast } from './guestcard.js';
import { sfx, unlockAudio, setCrowd, toggleSound } from './sound.js';
import { Boss } from './boss.js';
import { storyHooks } from './story.js';
import { nightHooks } from './nightly.js';
import { showCard, cardOpen } from './cards.js';
import { updateStreet, resetStreet, sendLimo } from './street.js';
import { chainHooks } from './chain.js';
import { openBlackjack, blackjackOpen } from './bossjack.js';
import { openMinigame, minigameOpen } from './minigames.js';
import { personaHooks } from './persona.js';
import { heistHooks } from './heist.js';
import { trophyHooks } from './trophies.js';
import { dailyHooks } from './daily.js';
import { chatterTick, renderChatter, initChatter } from './chatter.js';
import { initSeasonUI, renderSeason, seasonPace, seasonUI } from './seasonui.js';
import { tipOpen } from './hostui.js';
import { OPEN as OPEN_HOUR } from './season.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let vw = 0, vh = 0, dpr = 1;

function resize() {
  // The world is drawn at no more than 1.5x: full Retina (2x) doubles the pixels painted for every guest and
  // halved the frame rate on a busy floor, for detail nobody sees at this zoom. The HTML interface stays sharp.
  dpr = Math.min(1.5, window.devicePixelRatio || 1);
  vw = canvas.clientWidth; vh = canvas.clientHeight;
  canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
}

function fitCamera() {
  camera.zoom = clampZoom(Math.min(vw / (GRID * TILE_W + 120), vh / (GRID * TILE_H + WALL_H + 260), 1.3));
  centerOn(GRID / 2, GRID / 2, vw, vh);
  camera.y += 20;
}

function syncUI() { updateHUD(); refreshInspector(); refreshModal(); renderSeason(); }

// ---- tools -----------------------------------------------------------------
function setTool(tool) {
  cancelMove();
  GameState.selectedTool = GameState.selectedTool === tool ? null : tool;
  if (GameState.selectedTool) GameState.selectedObject = null;
  syncUI();
}
function cancelMove() { if (GameState.moving) { dropObject(GameState.moving); GameState.moving = null; } }
function cancelTool() { cancelMove(); GameState.selectedTool = null; syncUI(); }
function startMove(o) {
  cancelMove();
  for (const u of [...o.users]) u.decide?.();
  if (o.dealer) o.dealer.unassign();
  liftObject(o);
  Object.assign(GameState, { moving: o, selectedTool: o.type, selectedObject: null, rotation: o.rot });
  syncUI();
}
let lastBuild = null; // undo: the most recent purchase, refundable in full for an in-game hour
function undo() {
  const b = lastBuild;
  lastBuild = null;
  if (!b || !GameState.objects.includes(b.obj) || GameState.tick - b.tick > 60 || b.obj.users.length) return toast('Nothing to undo', 'bad');
  const refund = removeObject(b.obj, 1);
  addPopup(b.obj.x + b.obj.w / 2, b.obj.y + b.obj.h / 2, `+${fmtMoney(refund)}`, '#a6ecbd');
  sfx('sell'); toast(`Undid ${CATALOG[b.obj.type].name}, full refund`); syncUI();
}
// Skipping the quiet hours (the skip button, or 4): the simulation runs flat out, 24 game minutes a frame,
// moving people in the same small steps as a normal tick, until noon, a card, a pause or bankruptcy stops it.
let skipping = false, skipTarget = null, lastPace = null; // skipTarget: a minute of the day to run to (Season mode's days)
const busy = () => GameState.bankrupt || cardOpen() || blackjackOpen() || minigameOpen() || tipOpen();
seasonUI.skipTo = m => { skipping = true; skipTarget = m; GameState.tickSpeed = 4; };
function skipQuiet() {
  if (skipping) { skipping = false; GameState.tickSpeed = 1; return syncUI(); } // a second press stops it
  if (!quietHours() || busy() || !started) return sfx('error');
  skipping = true; GameState.tickSpeed = 4;
  toast('Skipping the quiet hours. The floor wakes up at noon.');
}
function skipStep() {
  for (let i = 0; i < 24 && skipping; i++) {
    simTick();
    for (let k = 0; k < 5; k++) { updateGuests(0.1, 1); GameState.staff.forEach(s => s.update(0.1, 1)); GameState.boss?.update(0.1, 1); }
    if ((skipTarget != null ? GameState.timeOfDay === skipTarget : !quietHours()) || busy() || GameState.tickSpeed === 0) { skipping = false; skipTarget = null; }
  }
  if (!skipping && !busy() && GameState.tickSpeed) GameState.tickSpeed = 1;
  syncUI();
  $('btn-skip').classList.toggle('active', skipping);
}

function setSpeed(s) { skipping = false; document.getElementById('btn-skip').classList.remove('active'); if (!GameState.bankrupt && !cardOpen() && !blackjackOpen() && !minigameOpen()) GameState.tickSpeed = s; updateHUD(); }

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
    const person = pickPerson(ptr.x, ptr.y);
    GameState.selectedGuest = person;
    if (person) { GameState.selectedObject = null; sfx('click'); return syncUI(); }
    GameState.selectedObject = under;
    if (under) sfx('click');
    return syncUI();
  }
  if (tool === 'demolish') {
    if (!under) return;
    const refund = removeObject(under);
    addPopup(under.x + under.w / 2, under.y + under.h / 2, `+${fmtMoney(refund)}`, '#a6ecbd');
    sfx('sell');
  } else if (GameState.moving) {
    const o = GameState.moving, { x, y } = anchorFor(tool, h.x, h.y, GameState.rotation);
    const why = dropObject(o, x, y, GameState.rotation);
    if (why) { sfx('error'); return toast(why, 'bad'); }
    GameState.moving = null; GameState.selectedTool = null; GameState.selectedObject = o;
    sfx('place');
  } else {
    const { x, y } = anchorFor(tool, h.x, h.y, GameState.rotation);
    const res = checkPlacement(tool, x, y, GameState.rotation);
    if (!res.valid || !res.affordable) { sfx('error'); return toast(res.reason, 'bad'); }
    const o = placeObject(tool, x, y, GameState.rotation);
    lastBuild = { obj: o, tick: GameState.tick };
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
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || !started) return; // the title screen has its own keys (title.js)
  const k = e.key.toLowerCase();
  if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) { keys.add(k); e.preventDefault(); }
  else if (k === 'p' && started && !isModalOpen()) togglePhoto();
  else if (photoOn()) { if (k === 'escape') togglePhoto(); } // only framing keys while taking a picture
  else if (k === 'r') { GameState.rotation = (GameState.rotation + 1) % 4; }
  else if (k === 'escape') {
    if (isModalOpen()) closeModal();
    else { cancelMove(); GameState.selectedObject = null; GameState.selectedGuest = null; GameState.selectedTool = null; closeFlyout(); syncUI(); }
  }
  else if (k === 'z' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); undo(); }
  else if (k === 'm') syncAudioButtons(toggleSound);
  else if (k === 'v' && !isModalOpen()) cycleOverlay(); // floor views (overlays.js)
  else if (k === ' ') { e.preventDefault(); setSpeed(GameState.tickSpeed === 0 ? 1 : 0); }
  else if (k === '1' || k === '2' || k === '3') setSpeed([1, 2, 4][Number(k) - 1]);
  else if (k === '4') skipQuiet();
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
  chatterTick();
  reactionsTick();
  staffLifeTick();
  visitorsTick();
  spectacleTick();
  overlayTick();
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

  const pace = seasonPace(); // Season mode: fast while nobody needs the host, normal speed when somebody does
  if (pace === 'day') { if (!skipping && !busy()) seasonUI.skipTo(OPEN_HOUR); lastPace = null; }
  else if (typeof pace === 'number' && pace !== lastPace && !skipping && !busy()) { GameState.tickSpeed = pace; lastPace = pace; updateHUD(); }
  if (skipping) skipStep();
  else {
    tickAcc += dt * 1000 * GameState.tickSpeed;
    let ticked = false;
    while (tickAcc >= 500) { tickAcc -= 500; simTick(); ticked = true; }
    updateGuests(dt, GameState.tickSpeed);
    GameState.staff.forEach(s => s.update(dt, GameState.tickSpeed));
    if (GameState.boss) GameState.boss.update(dt, GameState.tickSpeed);
    if (ticked) syncUI();
  }

  updateFx(dt);
  updateSpectacle(dt);
  updatePit();
  updateStreet(dt, GameState.tickSpeed);
  renderChatter();
  overlayFrame();
  for (const p of GameState.popups) p.age += dt;
  GameState.popups = GameState.popups.filter(p => p.age < 1.4);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const picked = ptr.inside && !ptr.down ? pickObject(ptr.x, ptr.y) : null;
  canvas.classList.toggle('can-pick', !!picked && !GameState.selectedTool);
  const sh = shakeOffset(now / 1000); // big moments nudge the camera
  camera.x += sh.x; camera.y += sh.y;
  render(ctx, vw, vh, now / 1000, { tool: GameState.selectedTool, hover: hoverTile(), selected: GameState.selectedObject, picked });
  camera.x -= sh.x; camera.y -= sh.y;
  requestAnimationFrame(frame);
}

hooks.notify = vipHooks.notify = storyHooks.notify = personaHooks.notify = toast;
storyHooks.show = nightHooks.show = dailyHooks.show = callHooks.show = showCard;
callHooks.notify = toast;
visitorHooks.makeGuest = () => new Guest({}); visitorHooks.show = rivalHooks.show = showCard; visitorHooks.notify = rivalHooks.notify = toast;
visitorHooks.limo = sendLimo;
initTricks(() => syncUI());
callHooks.focus = g => { GameState.selectedGuest = g; GameState.selectedObject = null; centerOn(g.x, g.y, vw, vh); syncUI(); };
trophyHooks.notify = toast;
inspHooks.move = startMove;
inspHooks.bossPlay = o => { // the boss walks over to a free stool, then deals in
  const b = GameState.boss;
  if (b) for (const [dx, dy] of [[-1, 0], [o.w, 0], [0, -1], [0, o.h], [-1, 1], [o.w, 1]]) if (b.walkTo(o.x + dx, o.y + dy)) break;
  if (o.type === 'blackjack_table') openBlackjack(o); else openMinigame(o);
};
Object.assign(heistHooks, { on: true, notify: toast, makeGuest: o => new Guest(o) });
hooks.bankrupt = () => { clearSave(); showBankrupt(); };
hooks.win = () => { GameState.tickSpeed = 0; showWin(); };

// ---- title screen ---------------------------------------------------------------
const $ = id => document.getElementById(id);
let started = false;

// Another casino on screen: load its building, empty the old street, frame the new floor.
function enterProperty() {
  ensureSheet(PROPERTY.sheet);
  resetStreet();
  fitCamera();
}
document.getElementById('btn-skip').addEventListener('click', skipQuiet);
reactHooks.on = true; spectacleHooks.on = true; staffHooks.on = true; staffHooks.fire = fire;
initOverlays();
document.getElementById('btn-photo').addEventListener('click', togglePhoto); // guests react to each other only when there is a screen to see it
bossHooks.say = (msg, tone) => toast(msg, tone);
setGuestToast((msg, tone) => toast(msg, tone));
chainHooks.onSwitch = () => { closeFlyout(); enterProperty(); syncUI(); };

function begin(restored) {
  if (started) return;
  started = true;
  if (PROPERTY.sheet !== 'room') enterProperty();
  initChatter();
  const moved = GameState.stats.layoutRefunds;
  if (moved) { // a save from before the room plan: tell the player what was refunded
    delete GameState.stats.layoutRefunds;
    setTimeout(() => toast(`The casino has a new floor plan. ${moved} object${moved > 1 ? 's' : ''} that no longer fit ${moved > 1 ? 'were' : 'was'} refunded in full.`, 'goal'), 1500);
  }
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
  initSeasonUI(toast);
  toast(restored ? 'Welcome back. Your casino is just as you left it.' : 'The Boss is on the floor! Right-click to move, click to dress, or place games to grow your crowd.');
}

function boot() {
  const art = loadAssets(titleProgress); // the big sprite sheets come in while the player is on the title screen
  initUI(toast, syncUI);
  initHUD({ onTool: setTool, onSpeed: setSpeed, onModal: openModal });
  initTitle(begin, art); // the title screen (title.js) picks the slot and difficulty, waits for the art, then calls begin
  requestAnimationFrame(frame);
}

boot();
window.__game = { GameState, camera, simTick, begin, setOverlay };
