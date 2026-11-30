// Browser soak test: the bot plays the real game, screen systems included, far faster than real time.
// It answers every card, opens every panel once a day, and counts errors and interruptions.
// Start a game, then in the browser console:
//   (await import('/tools/soak.js')).runSoak({ days: 30, seed: 1 })
// Options: chain (play on past the win, through the chain), ui (false skips the daily pass over the panels),
// answers ('random', 'first' or 'last': which button it presses on a card), stopOnWin (end at the win),
// off (screen systems to switch off for the run: story, calls, visitors, rival, heist, staff, react, boss).
// tools/sweep.html runs several seeds one after another and prints a table.
// The report is returned and kept on window.__soak. The tools folder is not deployed, so this never ships.
import { GameState as G } from '../state.js';
import { updateGuests } from '../entities.js';
import { cardOpen } from '../cards.js';
import { openModal, closeModal, refreshInspector } from '../ui.js';
import { updateHUD } from '../hud.js';
import { audioState, toggleSound, toggleMusic } from '../sound.js';
import { netWorth } from '../goals.js';
import { setSlot } from '../save.js';
import { storyHooks } from '../story.js';
import { callHooks } from '../calls.js';
import { visitorHooks } from '../visitors.js';
import { rivalHooks } from '../rivalmoves.js';
import { heistHooks } from '../heist.js';
import { staffHooks } from '../stafflife.js';
import { reactHooks } from '../reactions.js';
import { spectacleHooks } from '../spectacle.js';
import { makeBot } from './bot.mjs';
import { chainStep, chainStarted } from './chainbot.mjs';

const TABS = ['finance', 'chain', 'research', 'goals', 'wardrobe', 'trophies', 'settings', 'help'];

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Yields to the page without the one-second timer throttling a background tab gets.
const breathe = () => new Promise(done => { const c = new MessageChannel(); c.port1.onmessage = () => done(); c.port2.postMessage(0); });

const SWITCHES = {
  story: () => { storyHooks.show = null; }, calls: () => { callHooks.show = null; }, visitors: () => { visitorHooks.makeGuest = null; },
  rival: () => { rivalHooks.show = null; }, heist: () => { heistHooks.on = false; }, staff: () => { staffHooks.on = false; },
  react: () => { reactHooks.on = false; spectacleHooks.on = false; }, boss: () => { G.boss = null; },
};

export async function runSoak({ days = 30, seed = 1, chain = false, ui = true, answers = 'random', stopOnWin = false, off = [] } = {}) {
  const { simTick } = window.__game;
  const dice = mulberry(seed + 7919); // the harness's own rolls, kept apart from the game's
  const pick = list => list[Math.floor(dice() * list.length)];
  Math.random = mulberry(seed);
  if (audioState().sound) toggleSound();
  if (audioState().music) toggleMusic();
  setSlot('soak', false); // autosaves from the run go to a slot of their own, never over a player's casino
  for (const name of off) SWITCHES[name]();

  const report = { seed, days, off, done: false, aborted: null, errors: [], interruptions: 0, closeCalls: 0, pit: 0, cards: {}, perDay: [], worth: [], rooms: [], ledger: {} };
  window.__soak = report;
  const began = performance.now(), firstDay = G.day;
  const note = (err, where) => {
    const msg = String(err?.stack || err?.message || err).split('\n').slice(0, 3).join(' | ').slice(0, 320);
    const seen = report.errors.find(e => e.msg === msg);
    if (seen) seen.count++; else report.errors.push({ where, day: G.day, minute: G.timeOfDay, count: 1, msg });
  };
  const onError = e => note(e.error || e.reason || e.message, 'page');
  addEventListener('error', onError);
  addEventListener('unhandledrejection', onError);
  const guard = (where, fn) => { try { fn(); } catch (err) { note(err, where); } };
  const stamp = () => (G.day - 1) * 1440 + G.timeOfDay;

  // A run of cards (a choice and its outcome) counts as one interruption.
  let inCard = false, lastCard = -1e9, today = 0, stuck = 0;
  function answerCard() {
    const el = document.getElementById('card');
    const buttons = [...el.querySelectorAll('button[data-i]')];
    const title = (el.querySelector('h2')?.textContent || '?').replace(/\d[\d,.]*/g, '#');
    if (!inCard) {
      inCard = true; report.interruptions++; today++;
      if (stamp() - lastCard < 60) report.closeCalls++; // two within a game hour
      lastCard = stamp();
      report.cards[title] = (report.cards[title] || 0) + 1;
    }
    const nightly = buttons.some(b => b.textContent.startsWith('Stop these reports'));
    const choice = nightly || answers === 'first' ? buttons[0] : answers === 'last' ? buttons.at(-1) : pick(buttons);
    guard('card: ' + title, () => choice.click());
    if (cardOpen() && buttons[0]?.isConnected) { if (++stuck > 8) report.aborted = 'card will not close: ' + title; } else stuck = 0;
  }

  let pitOpen = false;
  function pitCall() {
    const el = document.getElementById('pitcall');
    if (!el || el.classList.contains('hidden')) { pitOpen = false; return; }
    if (!pitOpen) { pitOpen = true; report.pit++; }
    if (dice() < 0.03) guard('pit call', () => pick([...el.querySelectorAll('[data-pit]')]).click());
  }

  // Every modal page and each kind of inspector card, drawn from whatever the floor holds right now.
  function tourPanels() {
    for (const tab of TABS) guard('tab ' + tab, () => openModal(tab));
    guard('close modal', closeModal);
    guard('inspect object', () => { G.selectedGuest = null; G.selectedObject = pick(G.objects) || null; refreshInspector(); });
    guard('inspect guest', () => { G.selectedObject = null; G.selectedGuest = pick(G.guests) || null; refreshInspector(); });
    guard('inspect staff', () => { G.selectedGuest = pick(G.staff) || null; refreshInspector(); });
    guard('clear inspector', () => { G.selectedGuest = G.selectedObject = null; refreshInspector(); updateHUD(); });
    guard('floor view', () => window.__game.setOverlay(G.day % 6)); // a different floor view each day (overlays.js), off every sixth
  }

  const bot = makeBot();
  let t = 0, level = G.floorLevel, lastHour = '';
  while (G.day - firstDay < days && !G.bankrupt && !report.aborted && !(stopOnWin && G.goals.wonDay)) {
    for (let i = 0; i < 60 && !report.aborted; i++) {
      if (cardOpen()) { answerCard(); continue; }
      inCard = false;
      pitCall();
      if (t % 10 === 0) guard('bot', () => {
        if (chain && G.goals.wonDay) chainStep();
        if (!chainStarted()) { bot.buyNext(); bot.rehire(); }
        bot.extras();
      });
      const day = G.day;
      guard('tick', () => {
        simTick();
        for (let k = 0; k < 5; k++) { updateGuests(0.1, 1); G.staff.forEach(s => s.update(0.1, 1)); G.boss?.update(0.1, 1); }
      });
      t++;
      if (ui && G.timeOfDay === 720) tourPanels();
      if (G.day !== day) { report.perDay.push(today); today = 0; report.worth.push(Math.round(netWorth() / 1000)); }
      if (G.floorLevel !== level) { level = G.floorLevel; report.rooms.push(G.day); }
      const hour = G.ledger.hours.at(-1); // totals by ledger kind for the whole run (the game itself keeps 48 hours)
      if (hour && hour.label !== lastHour) { lastHour = hour.label; for (const k in hour.kinds) report.ledger[k] = Math.round((report.ledger[k] || 0) + hour.kinds[k]); }
      if (report.errors.length > 40) report.aborted = 'too many different errors';
    }
    G.tickSpeed = 0; // the page's own loop must not tick too, or two runs of one seed drift apart
    await breathe();
  }

  removeEventListener('error', onError);
  removeEventListener('unhandledrejection', onError);
  const n = report.perDay.length || 1;
  Object.assign(report, {
    done: true, seconds: Math.round((performance.now() - began) / 1000),
    cardsPerDay: +(report.perDay.reduce((a, b) => a + b, 0) / n).toFixed(2), worstDay: Math.max(0, ...report.perDay),
    final: { day: G.day, cash: Math.round(G.cash), stars: +G.reputation.toFixed(2), guests: G.guests.length, objects: G.objects.length, staff: G.staff.length, goal: G.goals.index, won: G.goals.wonDay, bankrupt: !!G.bankrupt },
  });
  return report;
}
