// The title screen. The sign starts dark; the first key, click or tap switches it on (which is also what lets
// the browser play sound), then the menu comes up. Arrow keys or the mouse choose, Enter selects, Esc backs out.
// New casino, Load, Daily challenge and Settings each open one sub-screen beside the menu. Styles: title.css.
import { DIFFICULTY, setDifficulty, fmtMoney } from './state.js';
import { loadGame, clearSave, slotSummaries, currentSlot, setSlot, peekSave } from './save.js';
import { startDaily, todaysMod, bestToday, dailyDate } from './daily.js';
import { startSeason, bestSeason, NIGHTS } from './season.js';
import { sfx, unlockAudio, audioState, setVolume } from './sound.js';

const $ = id => document.getElementById(id);
const touch = matchMedia('(pointer: coarse)').matches;
let begin = () => {};
let items = [], sel = 0, lit = false, over = false, panel = null;
const pick = { slot: 1, diff: 'standard', armed: false, seasonArmed: false };

const slots = () => slotSummaries().map((text, i) => ({ n: i + 1, text, saved: text !== 'Empty' }));
// The casino Continue opens: the slot played last if it has a save, else the first that does.
const lastPlayed = () => { const all = slots(); return all.find(s => s.n === currentSlot() && s.saved) || all.find(s => s.saved) || null; };

export function titleProgress(p) { $('title-bar').style.width = `${Math.round(p * 100)}%`; }
export function titleError(msg) { const el = $('title-error'); el.textContent = msg; el.classList.remove('hidden'); $('t-load').classList.add('hidden'); }

// ---- the menu ----------------------------------------------------------------------------
function buildMenu() {
  const cur = lastPlayed(), mod = todaysMod();
  items = [
    cur && { id: 'continue', name: 'Continue', note: `${cur.text}, slot ${cur.n}` },
    { id: 'new', name: 'New casino' },
    cur && { id: 'load', name: 'Load casino' },
    { id: 'season', name: 'Season', note: 'Host the high rollers' },
    { id: 'daily', name: 'Daily challenge', note: mod.name },
    { id: 'settings', name: 'Settings' },
  ].filter(Boolean);
  $('t-menu').innerHTML = items.map((it, i) => `<button class="t-item" type="button" data-i="${i}" style="--i:${i}">
    <span>${it.name}</span>${it.note ? `<span class="t-note">${it.note}</span>` : ''}</button>`).join('');
  select(0, true);
}

function select(i, quiet) {
  const n = items.length;
  sel = ((i % n) + n) % n;
  document.querySelectorAll('.t-item').forEach((b, k) => b.classList.toggle('sel', k === sel));
  if (!quiet) sfx('hover');
}

function choose(id) {
  sfx('click');
  if (id === 'continue') { const s = lastPlayed(); setSlot(s.n); return start(loadGame()); }
  openPanel(id);
}

// Hand over to the game. `restored` is true when a saved casino was loaded.
// The menu is usable before the sprite sheets have arrived, so starting waits for them if it has to.
let art = Promise.resolve();
async function start(restored) {
  over = true;
  const gate = $('t-gate');
  gate.textContent = 'Loading the casino…';
  const slow = setTimeout(() => gate.classList.remove('hidden'), 150);
  try { await art; } catch (err) { clearTimeout(slow); gate.classList.add('hidden'); return titleError(`${err.message}. Check that the assets folder is next to index.html.`); }
  clearTimeout(slow);
  begin(restored);
}

// ---- sub-screens --------------------------------------------------------------------------
const head = title => `<div class="t-head"><h2>${title}</h2><button class="t-back" type="button" data-back>Back</button></div>`;
const row = (attr, value, name, sub, on, disabled = false) => `<button class="t-row ${on ? 'on' : ''}" type="button" role="radio" aria-checked="${on}" data-${attr}="${value}" ${disabled ? 'disabled' : ''}>
  <b>${name}</b><small>${sub}</small></button>`;

const PANELS = {
  new() {
    const all = slots(), s = all.find(x => x.n === pick.slot);
    const go = !s.saved ? 'Open the doors' : pick.armed ? `Yes, replace the casino in slot ${s.n}` : 'Open the doors';
    return `${head('New casino')}
      <p class="t-label">Save slot</p>
      <div class="t-rows" role="radiogroup" aria-label="Save slot">${all.map(x => row('slot', x.n, `Slot ${x.n}`, x.saved ? x.text : 'Empty', x.n === pick.slot)).join('')}</div>
      <p class="t-label">Difficulty</p>
      <div class="t-rows" role="radiogroup" aria-label="Difficulty">${Object.entries(DIFFICULTY).map(([id, d]) => row('diff', id, d.label, d.blurb, id === pick.diff)).join('')}</div>
      ${s.saved ? `<p class="t-copy dim" style="margin-top:12px">Slot ${s.n} already holds a casino (${s.text}). Starting here replaces it.</p>` : ''}
      <button class="t-go ${s.saved && pick.armed ? 'warn' : ''}" type="button" data-go="new">${go}</button>`;
  },
  load() {
    return `${head('Load casino')}<p class="t-label">Pick a saved casino to carry on with.</p>
      <div class="t-rows">${slots().map(x => row('load', x.n, `Slot ${x.n}`, x.saved ? x.text : 'Empty', false, !x.saved)).join('')}</div>`;
  },
  daily() {
    const mod = todaysMod(), best = bestToday();
    return `${head('Daily challenge')}
      <p class="t-big">${mod.name}</p><p class="t-copy">${mod.blurb}</p>
      <p class="t-copy dim">Everyone gets the same twist today. You play seven in-game days on Standard, and your score is your net worth at dawn on day 8.${best != null ? ` Your best today: ${fmtMoney(best)}.` : ''}</p>
      <button class="t-go" type="button" data-go="daily">${dailyRunning() ? 'Carry on with today\'s run' : 'Play today\'s challenge'}</button>`;
  },
  season() {
    const best = bestSeason(), going = seasonRunning();
    return `${head('Season')}
      <p class="t-big">Ten nights to pay off the bank</p>
      <p class="t-copy">You open the Empire on borrowed money. Every night high rollers come to play, and the house only wins if they keep playing: comp them, lend to them, cool them down, and spot the card counters. The bank wants its money after nights 4, 7 and 10. Each morning, pick one card that changes the rules.</p>
      <p class="t-copy dim">About 25 minutes. The clock runs fast until somebody needs you.${best ? ` Your best: ${fmtMoney(best)}.` : ''}</p>
      <button class="t-go" type="button" data-go="season">${going ? 'Carry on with your season' : 'Start a season'}</button>
      ${going ? `<button class="t-go t-quiet ${pick.seasonArmed ? 'warn' : ''}" type="button" data-go="season-new">${pick.seasonArmed ? 'Yes, give up this season' : 'Start a new season'}</button>` : ''}`;
  },
  settings() {
    const a = audioState();
    const slider = (kind, label, v) => `<label class="t-slider"><span>${label}</span><input type="range" min="0" max="100" value="${Math.round(v * 100)}" data-vol="${kind}" aria-label="${label} volume"></label>`;
    return `${head('Settings')}${slider('music', 'Music', a.musicVol)}${slider('sfx', 'Sound effects', a.sfxVol)}
      <p class="t-copy dim" style="margin-top:16px">Saving, importing and exporting a casino are in the office once you are in the game.</p>`;
  },
};

// Is a season under way? It lives in its own save slot too.
function seasonRunning() {
  const prev = currentSlot();
  setSlot('season', false);
  const s = peekSave()?.season, going = !!s && !s.over;
  setSlot(prev, false);
  return going;
}

// Is today's daily run already under way? It lives in its own save slot.
function dailyRunning() {
  const cur = currentSlot();
  setSlot('daily', false);
  const going = peekSave()?.daily?.date === dailyDate();
  setSlot(cur, false);
  return going;
}

function openPanel(id) {
  if (id === 'season' && panel !== 'season') pick.seasonArmed = false;
  if (id === 'new' && panel !== 'new') { // start from the first empty slot, so nothing is replaced by accident
    const all = slots();
    Object.assign(pick, { slot: (all.find(s => !s.saved) || all.find(s => s.n === currentSlot()) || all[0]).n, armed: false });
  }
  panel = id;
  const el = $('t-panel');
  el.innerHTML = PANELS[id]();
  el.setAttribute('aria-label', el.querySelector('h2').textContent);
  el.hidden = false;
  $('title').classList.add('t-panel-open');
}

function closePanel() {
  panel = null;
  $('t-panel').hidden = true;
  $('title').classList.remove('t-panel-open');
}

function panelClick(e) {
  const t = e.target.closest('button');
  if (!t) return;
  if (t.dataset.back !== undefined) { sfx('click'); return closePanel(); }
  if (t.dataset.slot) { Object.assign(pick, { slot: Number(t.dataset.slot), armed: false }); sfx('click'); return openPanel('new'); }
  if (t.dataset.diff) { pick.diff = t.dataset.diff; sfx('click'); return openPanel('new'); }
  if (t.dataset.load) { setSlot(Number(t.dataset.load)); return start(loadGame()); }
  if (t.dataset.go === 'new') {
    const s = slots().find(x => x.n === pick.slot);
    if (s.saved && !pick.armed) { pick.armed = true; sfx('click'); return openPanel('new'); } // replacing a casino takes a second click
    setSlot(pick.slot); clearSave(); setDifficulty(pick.diff);
    return start(false);
  }
  if (t.dataset.go === 'season-new') { // giving up a season under way takes a second click
    if (!pick.seasonArmed) { pick.seasonArmed = true; sfx('click'); return openPanel('season'); }
    pick.seasonArmed = false;
    setSlot('season', false); clearSave(); setDifficulty('standard'); startSeason();
    return start(false);
  }
  if (t.dataset.go === 'season') { // its own slot; an unfinished season carries on
    setSlot('season', false);
    const s = peekSave()?.season;
    if (s && !s.over && loadGame()) return start(true);
    clearSave(); setDifficulty('standard'); startSeason();
    return start(false);
  }
  if (t.dataset.go === 'daily') { // its own slot; today's run continues where it left off
    setSlot('daily', false);
    if (peekSave()?.daily?.date === dailyDate() && loadGame()) return start(true);
    clearSave(); setDifficulty('standard'); startDaily();
    return start(false);
  }
}

// ---- switching the sign on ------------------------------------------------------------------
function powerOn() {
  if (lit) return;
  lit = true;
  unlockAudio();
  sfx('neon');
  const t = $('title');
  t.classList.remove('t-ready');
  t.classList.add('t-lit');
  $('t-gate').classList.add('hidden');
  $('t-menu').hidden = false;
}

function fullscreen() {
  if (document.fullscreenElement) document.exitFullscreen?.();
  else document.documentElement.requestFullscreen?.().catch(() => {});
}

function onKey(e) {
  if (over) return;
  if (e.metaKey || e.ctrlKey || e.altKey || ['Shift', 'Tab', 'Meta', 'Control', 'Alt'].includes(e.key)) return;
  if (!lit) { e.preventDefault(); return powerOn(); }
  const k = e.key.toLowerCase(), typing = e.target instanceof HTMLInputElement;
  if (k === 'escape') { if (panel) closePanel(); return; }
  if (k === 'f' && !typing) return fullscreen();
  if (panel && $('t-panel').contains(document.activeElement)) return; // let the sub-screen's own buttons take the keys
  if (k === 'arrowdown' || k === 's') { e.preventDefault(); select(sel + 1); }
  else if (k === 'arrowup' || k === 'w') { e.preventDefault(); select(sel - 1); }
  else if (k === 'enter' || k === ' ') { e.preventDefault(); choose(items[sel].id); }
}

// Called by main.js at once; loading is the promise for the sprite sheets. onBegin(restored) starts the game.
export function initTitle(onBegin, loading = Promise.resolve()) {
  begin = onBegin;
  art = loading;
  const t = $('title');
  buildMenu();
  art.then(() => $('t-load').classList.add('hidden'), () => {}); // the thin bar under the sign shows what is still coming in
  $('t-gate').textContent = touch ? 'Tap to start' : 'Press any key';
  $('t-gate').classList.remove('hidden');
  t.classList.remove('t-loading');
  t.classList.add('t-ready');
  window.addEventListener('keydown', onKey);
  t.addEventListener('pointerdown', () => { if (!lit) powerOn(); });
  $('t-menu').addEventListener('pointermove', e => { const b = e.target.closest('.t-item'); if (b && Number(b.dataset.i) !== sel) select(Number(b.dataset.i)); });
  $('t-menu').addEventListener('click', e => { const b = e.target.closest('.t-item'); if (b) { select(Number(b.dataset.i), true); choose(items[sel].id); } });
  $('t-panel').addEventListener('click', panelClick);
  $('t-panel').addEventListener('input', e => { const v = e.target.closest('[data-vol]'); if (v) { setVolume(v.dataset.vol, v.value / 100); if (v.dataset.vol === 'sfx') sfx('chip'); } });
  $('t-full').addEventListener('click', fullscreen);
}
