// The daily challenge: everyone gets the same start for a calendar date (same twist, same
// opening dice), seven in-game days, and a score of net worth at dawn on day 8.
// It plays in its own save slot so it never touches the three regular ones.
import { GameState, fmtMoney } from './state.js';
import { netWorth } from './goals.js';

export const dailyHooks = { show: null }; // set by main.js
const BEST = 'casino-empire-daily';
export const DAILY_DAYS = 7;

const MODS = [
  { id: 'lean', name: 'Lean Start', blurb: 'You open with only $30,000.', apply: s => { s.cash = 30000; } },
  { id: 'boom', name: 'Boom Town', blurb: 'Guests carry 30% more cash.', apply: () => {} },
  { id: 'cutthroat', name: 'Cutthroat Rival', blurb: 'The Silver Spur starts at 3.8 stars.', apply: s => { s.rival = { rep: 3.8, promo: 0, ahead: false, boughtOut: false }; } },
  { id: 'hot', name: 'Hot Opening', blurb: 'You open at 4.0 stars, with $35,000.', apply: s => { s.reputation = 4; s.cash = 35000; } },
  { id: 'shady', name: 'Shady Town', blurb: 'Card cheats are three times as common.', apply: () => {} },
];

export const dailyDate = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const seedOf = date => [...date].reduce((h, c) => (Math.imul(h ^ c.charCodeAt(0), 2654435761) >>> 0), 7);
export const todaysMod = () => MODS[seedOf(dailyDate()) % MODS.length];
export const dailyMod = id => (GameState.daily?.mod === id);

function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function bests() { try { return JSON.parse(localStorage.getItem(BEST) || '{}'); } catch { return {}; } }
export const bestToday = () => bests()[dailyDate()] ?? null;

// Call before begin(false): fixes the dice for today and applies the twist.
export function startDaily() {
  const date = dailyDate(), mod = todaysMod();
  Math.random = mulberry32(seedOf(date));
  GameState.daily = { date, mod: mod.id, done: false };
  mod.apply(GameState);
}

// Once an in-game hour (economy.hourly): ends the challenge at dawn on day 8.
export function dailyHour() {
  const s = GameState, d = s.daily;
  if (!d || d.done || s.day <= DAILY_DAYS || Math.floor(s.timeOfDay / 60) !== 6) return;
  d.done = true;
  const score = Math.round(netWorth()), all = bests(), prev = all[d.date];
  const record = prev == null || score > prev;
  if (record) { all[d.date] = score; try { localStorage.setItem(BEST, JSON.stringify(all)); } catch { /* ignore */ } }
  d.score = score;
  dailyHooks.show?.({
    kicker: `Daily challenge, ${d.date}`, title: record ? 'A new best for today' : 'The week is up',
    body: `<p>Seven days with the <b>${MODS.find(m => m.id === d.mod)?.name}</b> twist. Your casino is worth <b>${fmtMoney(score)}</b>.</p>
      ${prev != null && !record ? `<p>Today's best is still ${fmtMoney(prev)}.</p>` : ''}<p>The casino keeps running if you want to carry on. A new challenge comes with tomorrow's date.</p>`,
    choices: [{ label: 'Keep playing' }],
  });
}
