// Top rail, chip dock, build tray, goal plaque and toasts (DOM overlay).
import { CATALOG, CATEGORIES, STAFF_TYPES, RESEARCH, GameState, FLOOR_STEPS, nextWing, fmtMoney, fmtTime, isUnlocked } from './state.js';
import { hire, fire, wageOf, creditLimit, expandFloor } from './economy.js';
import { crowdSlot, eventNow, crowdNow } from './events.js';
import { currentGoal, currentLicense } from './goals.js';
import { thumb } from './assets.js';
import { sfx, toggleSound, toggleMusic, audioState } from './sound.js';

const $ = id => document.getElementById(id);
let openCat = null;
let onTool = () => {};
let onSpeed = () => {};
let onModal = () => {};

const CHIP_COLORS = { build: '#7b1a22', games: '#14603f', amenities: '#1b4a86', staff: '#26211f', wardrobe: '#5c1320', finance: '#8c6420', research: '#552a78', goals: '#a23a18' };

export function initHUD(handlers) {
  ({ onTool, onSpeed, onModal } = handlers);
  $('dock').innerHTML = CATEGORIES.map(c =>
    `<button class="chip" data-cat="${c.id}" style="--c:${CHIP_COLORS[c.id]}"><span class="disc"><img src="assets/icon_${c.id}.webp" alt=""></span><span>${c.label}</span></button>`).join('');
  $('dock').addEventListener('click', e => {
    const b = e.target.closest('[data-cat]');
    if (!b) return;
    sfx('click');
    if (['finance', 'research', 'goals', 'wardrobe'].includes(b.dataset.cat)) { closeFlyout(); onModal(b.dataset.cat); }
    else toggleCat(b.dataset.cat);
  });
  $('expand').addEventListener('click', buyWing);
  $('goal').addEventListener('click', () => { sfx('click'); onModal('goals'); });
  $('speeds').addEventListener('click', e => {
    const b = e.target.closest('[data-speed]');
    if (b) { sfx('click'); onSpeed(Number(b.dataset.speed)); }
  });
  $('flyout').addEventListener('click', e => {
    if (e.target.closest('[data-expand]')) return buyWing();
    const tool = e.target.closest('[data-tool]');
    if (tool) {
      sfx(tool.dataset.locked ? 'error' : 'click');
      return tool.dataset.locked ? toast(tool.dataset.locked) : onTool(tool.dataset.tool);
    }
    const h = e.target.closest('[data-hire]');
    if (h) {
      const res = hire(h.dataset.hire);
      if (!res.ok) { toast(res.reason, 'bad'); sfx('error'); } else sfx('place');
      renderFlyout(); updateHUD();
      return;
    }
    const f = e.target.closest('[data-fire]');
    if (f) {
      const st = GameState.staff.find(s => s.id === Number(f.dataset.fire));
      if (st) fire(st);
      sfx('click');
      renderFlyout(); updateHUD();
    }
  });
  $('btn-sound').addEventListener('click', syncAudioButtons.bind(null, toggleSound));
  $('btn-music').addEventListener('click', syncAudioButtons.bind(null, toggleMusic));
  syncAudioButtons();
  updateHUD();
}

export function syncAudioButtons(action) {
  if (typeof action === 'function') action();
  const a = audioState();
  $('btn-sound').classList.toggle('off', !a.sound);
  $('btn-music').classList.toggle('off', !a.music);
}

function toggleCat(id) {
  openCat = openCat === id ? null : id;
  renderFlyout();
}

export function closeFlyout() { openCat = null; renderFlyout(); }

function card(id) {
  const d = CATALOG[id], locked = !isUnlocked(id);
  const lockMsg = locked ? `Research ${RESEARCH[d.research].name} first` : '';
  return `<button class="row ${locked ? 'locked' : ''}" data-tool="${id}" data-cost="${d.cost}" ${locked ? `data-locked="${lockMsg}"` : ''}>
    <img src="${thumb('props', `${id}_0`)}" alt="">
    <div><b>${d.name}</b><small>${locked ? lockMsg : d.blurb}</small></div>
    <span class="price">${fmtMoney(d.cost)}</span></button>`;
}

function staffHTML() {
  const cards = Object.entries(STAFF_TYPES).map(([role, t]) => `<button class="row" data-hire="${role}" data-cost="${t.hire}">
    <img src="${thumb('people', `${role}_se_idle0`)}" alt="">
    <div><b>Hire ${t.name.toLowerCase()}</b><small>${t.blurb}, ${fmtMoney(wageOf(role))} an hour</small></div>
    <span class="price">${fmtMoney(t.hire)}</span></button>`).join('');
  const roster = GameState.staff.map(s => `<div class="who">
    <span>${STAFF_TYPES[s.role].name}${s.table ? ` <small>at ${CATALOG[s.table.type].name}</small>` : ''}</span>
    <button class="fire" data-fire="${s.id}">Fire</button></div>`).join('');
  return `${cards}<div class="staff-roster"><p>${GameState.staff.length ? `On the payroll: ${GameState.staff.length}` : 'Nobody on the payroll yet'}</p>${roster}</div>`;
}

function renderFlyout() {
  const fly = $('flyout');
  document.querySelectorAll('.chip').forEach(b => b.classList.toggle('active', b.dataset.cat === openCat));
  if (!openCat) { fly.classList.add('hidden'); return; }
  let html = '';
  if (openCat === 'staff') html = staffHTML();
  else {
    if (openCat === 'build') {
      const wing = nextWing(); // also here because the goal column is hidden on small screens
      if (wing) html += `<button class="row" data-expand data-cost="${wing.cost}"><img src="${thumb('props', 'decor_plant_0')}" alt="">
        <div><b>Open the next wing</b><small>${wing.w - FLOOR_STEPS[GameState.floorLevel].w} more columns of floor to build on</small></div>
        <span class="price">${fmtMoney(wing.cost)}</span></button>`;
      html += `<button class="row" data-tool="demolish"><img src="${thumb('props', 'trash_cup_0')}" alt="">
        <div><b>Demolish</b><small>Click anything you own for a 50% refund</small></div></button>`;
    }
    html += Object.keys(CATALOG).filter(id => CATALOG[id].cat === openCat).map(card).join('');
  }
  fly.innerHTML = html;
  fly.classList.remove('hidden');
  updateHUD();
}

// The bankroll counter: digits roll on reels, and the bulbs chase on a big gain.
let cashPattern = '', lastCash = null, chaseTimer, lastRoll = 0;
function setCash(n) {
  const now = performance.now();
  if (now - lastRoll < 420 && lastCash !== null) return; // keep the reels readable at high speed
  lastRoll = now;
  const s = fmtMoney(n), el = $('cash'), pattern = s.replace(/\d/g, '0');
  if (pattern !== cashPattern) {
    cashPattern = pattern;
    const strip = '<span class="strip">' + '0123456789'.split('').map(d => `<i>${d}</i>`).join('') + '</span>';
    el.innerHTML = [...s].map(c => (/\d/.test(c) ? `<span class="reel">${strip}</span>` : `<span class="sep">${c}</span>`)).join('');
  }
  el.classList.toggle('neg', n < 0);
  const chars = [...s];
  [...el.children].forEach((c, i) => { if (c.firstChild?.classList?.contains('strip')) c.firstChild.style.transform = `translateY(${-Number(chars[i]) * 10}%)`; });
  if (lastCash !== null && n - lastCash >= Math.max(1000, lastCash * 0.05)) celebrate();
  lastCash = n;
}

export function celebrate() {
  $('marquee').classList.add('chase');
  clearTimeout(chaseTimer);
  chaseTimer = setTimeout(() => $('marquee').classList.remove('chase'), 1500);
}

export function updateHUD() {
  const s = GameState;
  $('date').textContent = `Day ${s.day}, ${fmtTime(s.timeOfDay)}`;
  setCash(s.cash);
  $('guests').textContent = s.guests.length;
  $('stars').style.setProperty('--fill', `${(s.reputation / 5) * 100}%`);
  $('stars-wrap').title = `${s.reputation.toFixed(1)} of 5 stars. A higher rating brings guests with deeper pockets.`;
  const slot = crowdSlot(), ev = eventNow();
  $('crowd').textContent = slot.label;
  $('crowd').title = `Guests are arriving at ${crowdNow().toFixed(2)} times the usual rate`;
  $('event').classList.toggle('hidden', !ev);
  if (ev) $('event').textContent = `${ev.name}: ${s.event.hoursLeft}h left`;
  const hasSlots = s.objects.some(o => o.type.includes('slot'));
  $('jackpot').classList.toggle('hidden', !hasSlots);
  if (hasSlots) $('jackpot-amt').textContent = fmtMoney(Math.max(0, s.jackpotPool || 0));
  updateGoalPanel();
  updateAlert();
  document.querySelectorAll('[data-speed]').forEach(b => b.classList.toggle('active', Number(b.dataset.speed) === s.tickSpeed));
  document.querySelectorAll('#flyout [data-tool], #flyout [data-hire]').forEach(b => {
    b.classList.toggle('active', b.dataset.tool === s.selectedTool);
    b.classList.toggle('poor', b.dataset.cost !== undefined && Number(b.dataset.cost) > s.cash);
  });
  const chip = $('toolchip'), t = s.selectedTool;
  chip.classList.toggle('hidden', !t);
  if (t) chip.textContent = t === 'demolish' ? 'Demolishing. Esc to stop.' : `Placing ${CATALOG[t].name}. R to rotate, Esc to stop.`;
}

const TRASH_ALERT = 8;

function updateAlert() {
  const s = GameState, alert = $('alert');
  const broke = s.cash < 0, messy = s.trash.length >= TRASH_ALERT; // trash drags reputation down until a janitor clears it
  alert.classList.toggle('hidden', !broke && !s.alerts.length && !messy);
  alert.classList.toggle('money', broke);
  if (broke) {
    alert.textContent = `Overdrawn. Bankrupt at ${fmtMoney(-creditLimit())}`;
    alert.title = 'Sell something, lower your bets or wait for the evening crowd.';
  } else if (s.alerts.length) {
    alert.textContent = s.alerts.length > 1 ? `${s.alerts.length} tables need dealers` : 'A table needs a dealer';
    alert.title = 'Click to go to the table. Hire a dealer from the Staff chip.';
  } else {
    alert.textContent = 'Trash is hurting your stars';
    alert.title = 'Hire another janitor from the Staff chip.';
  }
}

// New players start in an empty room, so point them at the first thing to do until a game is placed.
function updateHint() {
  const s = GameState, hint = $('hint');
  const text = !s.objects.length ? 'Open Games below, pick a Slot Machine, then click the floor to place it.'
    : !s.objects.some(o => CATALOG[o.type].bet) ? 'Place a game so guests have something to play.' : '';
  hint.textContent = text;
  hint.classList.toggle('hidden', !text || s.goals.index > 0);
}

function buyWing() {
  const wing = nextWing(), res = expandFloor();
  if (res.ok) { sfx('cash'); toast(`You opened a new wing of the floor for ${fmtMoney(wing.cost)}.`, 'goal'); if (openCat === 'build') renderFlyout(); else updateHUD(); }
  else { sfx('error'); toast(res.reason, 'bad'); }
}

function updateExpand() {
  const wing = nextWing(), btn = $('expand');
  btn.classList.toggle('hidden', !wing);
  if (!wing) return;
  btn.classList.toggle('poor', GameState.cash < wing.cost);
  btn.innerHTML = `Open the next wing, ${fmtMoney(wing.cost)}<small>${wing.w - FLOOR_STEPS[GameState.floorLevel].w} more columns of floor</small>`;
  btn.title = 'Unlocks more of the casino floor to build on.';
}

function updateGoalPanel() {
  updateHint();
  updateExpand();
  const goal = currentGoal();
  $('goal-license').textContent = currentLicense();
  if (!goal) {
    $('goal-name').textContent = 'Empire complete';
    $('goal-text').textContent = 'Every license earned';
    $('goal-bar').style.width = '100%';
    return;
  }
  const p = goal.progress();
  $('goal-name').textContent = goal.name;
  $('goal-text').textContent = p.text;
  $('goal-bar').style.width = `${Math.round(p.pct * 100)}%`;
}

// Toasts play one at a time so a burst of news is never overwritten.
const queue = [];
let showing = false;
export function toast(msg, tone = '') {
  queue.push({ msg, tone });
  if (queue.length > 4) queue.shift();
  if (!showing) nextToast();
}
function nextToast() {
  const n = queue.shift(), el = $('toast');
  if (!n) { showing = false; el.classList.remove('show'); return; }
  showing = true;
  el.textContent = n.msg;
  el.className = `show ${n.tone}`;
  if (n.tone === 'goal') celebrate();
  setTimeout(nextToast, n.tone === 'goal' ? 3600 : 2600);
}
