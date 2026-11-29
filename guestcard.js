// The guest card: click a guest to see who they are and how their night is going, and send the Boss
// over to do something about it. It shares the inspector panel with placed objects.
import { GameState, STAFF_TYPES, fmtMoney } from './state.js';
import { thumb } from './assets.js';
import { nameOf, reasonOf, storyOf, thoughtOf, labelOf } from './guests.js';
import { ACTIONS, blocked, request } from './bossact.js';
import { sfx } from './sound.js';
import { staffName, traitOf, levelOf, nextLevelHours, train, TRAINING, staffHooks } from './stafflife.js';

const CLOSE = '<svg viewBox="0 0 16 16"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.8" fill="none"/></svg>';
let shown = null;
let onToast = () => {};
export const setGuestToast = fn => { onToast = fn; };

const meter = (v, tone) => `<span class="gc-meter ${tone}"><i style="width:${Math.max(0, Math.min(100, v))}%"></i></span>`;

function build(el, g) {
  shown = g;
  el.innerHTML = `<div class="insp-head"><img src="${thumb('people', `${g.sprite}_se_idle0`)}" alt="">
      <div><b>${nameOf(g)}</b><small id="gc-sub"></small></div>
      <button id="gc-close" class="close" aria-label="Close">${CLOSE}</button></div>
    <p class="gc-thought" id="gc-thought"></p>
    <div id="insp-stats"></div>
    <p class="gc-why"><span>Here because</span>${reasonOf(g)}</p>
    ${g.regular ? `<p class="gc-why"><span>Their story</span>${storyOf(g)}</p>` : ''}
    <div class="gc-acts">${Object.entries(ACTIONS).map(([id, a]) => `<button class="gc-act" data-act="${id}" title="${a.hint}">${a.label}<small></small></button>`).join('')}</div>`;
  el.onclick = e => {
    if (e.target.closest('#gc-close')) { GameState.selectedGuest = null; el.classList.add('hidden'); shown = null; return; }
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const why = request(g, b.dataset.act);
    if (why) { sfx('error'); onToast(why, 'bad'); }
    update(el, g);
  };
}

function update(el, g) {
  const net = g.cash - g.initialCash;
  el.querySelector('#gc-sub').textContent = g.dead ? 'Gone home' : labelOf(g);
  el.querySelector('#gc-thought').textContent = g.dead ? 'Gone home for the night.' : `"${thoughtOf(g)}"`;
  el.querySelector('#insp-stats').innerHTML = [
    ['Came in with', fmtMoney(g.initialCash)],
    ['Tonight', `<span style="color:${net >= 0 ? 'var(--money)' : 'var(--loss)'}">${net >= 0 ? '+' : ''}${fmtMoney(net)}</span>`],
    ['Biggest win', g.best ? fmtMoney(g.best) : 'None yet'],
    ['Mood', meter(g.happiness, g.happiness < 35 ? 'bad' : 'good')],
    ['Tilt', meter(g.tilt, 'bad')],
    ['Thirst', meter(g.thirst, 'warn')],
  ].map(([k, v]) => `<span>${k}</span><span>${v}</span>`).join('');
  for (const b of el.querySelectorAll('[data-act]')) {
    const why = blocked(g, b.dataset.act);
    b.disabled = !!why && why !== 'On the way';
    b.classList.toggle('going', why === 'On the way');
    b.querySelector('small').textContent = why || ACTIONS[b.dataset.act].hint;
  }
}

// ---- staff (stafflife.js) ----------------------------------------------------------------
function buildStaff(el, s) {
  shown = s;
  const t = traitOf(s);
  el.innerHTML = `<div class="insp-head"><img src="${thumb('people', `${s.sprite}_se_idle0`)}" alt="">
      <div><b>${staffName(s)}</b><small>${STAFF_TYPES[s.role].name}</small></div>
      <button id="gc-close" class="close" aria-label="Close">${CLOSE}</button></div>
    ${t ? `<p class="gc-why"><span>Personality</span><b>${t[0]}</b>: ${t[1]}</p>` : ''}
    <div id="insp-stats"></div>
    <div class="gc-acts"><button class="gc-act" data-train>Send on a course<small>${fmtMoney(TRAINING.cost)}: ${TRAINING.hours} hours of experience</small></button>
      <button class="gc-act" data-fire-staff>Let them go<small>They leave the payroll</small></button></div>`;
  el.onclick = e => {
    if (e.target.closest('#gc-close')) { GameState.selectedGuest = null; el.classList.add('hidden'); shown = null; return; }
    if (e.target.closest('[data-train]')) { const why = train(s); if (why) { sfx('error'); onToast(why, 'bad'); } else sfx('cash'); }
    if (e.target.closest('[data-fire-staff]')) { staffHooks.fire(s); GameState.selectedGuest = null; el.classList.add('hidden'); shown = null; sfx('click'); return; }
    updateStaff(el, s);
  };
}
function updateStaff(el, s) {
  const lv = levelOf(s), next = nextLevelHours(s);
  el.querySelector('#insp-stats').innerHTML = [
    ['Level', `${lv} of 5`],
    ['Experience', next ? meter(((s.hours || 0) / next) * 100, 'warn') : 'Top of their game'],
    ['Hours on the floor', Math.floor(s.hours || 0)],
    ['Working', s.table ? (s.atPost ? 'At their post' : 'On the way') : s.role === 'dealer' || s.role === 'entertainer' ? 'Waiting for a post' : 'On the rounds'],
  ].map(([k, v]) => `<span>${k}</span><span>${v}</span>`).join('');
}

// Called from ui.refreshInspector when a guest or staff member, not an object, is selected.
export function guestCard(el) {
  const g = GameState.selectedGuest;
  if (g.kind === 'staff') {
    if (!GameState.staff.includes(g)) { GameState.selectedGuest = null; el.classList.add('hidden'); shown = null; return; }
    if (shown !== g) buildStaff(el, g);
    return updateStaff(el, g);
  }
  if (shown !== g) build(el, g);
  update(el, g);
  if (g.dead) setTimeout(() => { if (GameState.selectedGuest === g) { GameState.selectedGuest = null; el.classList.add('hidden'); shown = null; } }, 2500);
}
export const forgetGuestCard = () => { shown = null; };
