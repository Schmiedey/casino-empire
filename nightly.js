// The end-of-night report: at 6 AM a ledger card sums up the last 24 hours with one tip.
// Players can switch it off from the card itself (kept with the browser, not the save).
import { GameState, CATALOG, fmtMoney } from './state.js';
import { netWorth } from './goals.js';
import { regularsOnFloor } from './persona.js';

export const nightHooks = { show: null }; // set by main.js
const PREF = 'casino-empire-nightly';
const enabled = () => { try { return localStorage.getItem(PREF) !== 'off'; } catch { return true; } };
const setEnabled = on => { try { localStorage.setItem(PREF, on ? 'on' : 'off'); } catch { /* ignore */ } };

const PROBLEMS = {
  waited: ['Guests gave up waiting for a game', 'Add seats: more games, or dealers for idle tables.'],
  broke: ['Guests ran out of money fast', 'Lower minimum bets so small wallets last longer, or add an ATM.'],
  tilted: ['Guests tilted out after losing streaks', 'Hire a security guard. Guards calm tilted guests.'],
  unhappy: ['Guests left unhappy', 'Check thirst and restrooms, and keep the floor clean.'],
};

function snapshot() {
  const s = GameState;
  s.dayStart = {
    day: s.day, cash: s.cash, net: netWorth(), rep: s.reputation, visits: s.stats.visits,
    exits: { ...(s.stats.exits || {}) }, profits: Object.fromEntries(s.objects.map(o => [o.id, o.profit])),
  };
}

// Called once an in-game hour (economy.hourly).
export function nightly() {
  const s = GameState, d = s.dayStart;
  if (!d) return snapshot();
  if (Math.floor(s.timeOfDay / 60) !== 6 || s.day === d.day) return;
  const report = buildReport(d);
  snapshot();
  if (nightHooks.show && enabled() && !s.bankrupt && !s.season) nightHooks.show(report); // a season has its own morning panel
}

function buildReport(d) {
  const s = GameState, guests = s.stats.visits - d.visits;
  let best = null, worst = null;
  for (const o of s.objects) {
    if (CATALOG[o.type].cat !== 'games') continue;
    const p = o.profit - (d.profits[o.id] ?? 0);
    if (!best || p > best.p) best = { o, p };
    if (!worst || p < worst.p) worst = { o, p };
  }
  const exits = s.stats.exits || {};
  const top = Object.keys(PROBLEMS).map(k => [k, (exits[k] || 0)]).sort((a, b) => b[1] - a[1])[0];
  const total = Object.values(exits).reduce((a, b) => a + b, 0);
  const problem = top && total >= 6 && top[1] / total > 0.15 ? PROBLEMS[top[0]] : null;
  const net = netWorth() - d.net, rep = s.reputation - d.rep;
  const col = n => `style="color:${n >= 0 ? 'var(--money)' : 'var(--loss)'}"`;
  const sign = n => (n >= 0 ? '+' : '-') + fmtMoney(Math.abs(n));
  const rows = [
    ['Change in net worth', `<b ${col(net)}>${sign(net)}</b>`],
    ['Guests through the door', `<b>${guests}</b>`],
    ['Rating', `<b ${col(rep)}>${s.reputation.toFixed(2)} (${rep >= 0 ? '+' : ''}${rep.toFixed(2)})</b>`],
    ['Regulars on file', `<b>${(s.regulars || []).length}${regularsOnFloor() ? `, ${regularsOnFloor()} here now` : ''}</b>`],
  ];
  if (best) rows.push(['Best earner', `<b>${CATALOG[best.o.type].name}, ${sign(best.p)}</b>`]);
  if (worst && worst !== best && worst.p < 0) rows.push(['Lost money', `<b ${col(-1)}>${CATALOG[worst.o.type].name}, ${sign(worst.p)}</b>`]);
  const tip = problem ? `<p><b>${problem[0]}.</b> ${problem[1]}</p>`
    : guests === 0 ? '<p>No guests came. Place a game near the door to get started.</p>'
      : '<p>A smooth night. Consider a renovation or a promotion to push the rating higher.</p>';
  return {
    kicker: `Dawn, day ${s.day}`, title: 'The night in the ledger',
    body: `<div class="finale-stats">${rows.map(([a, b]) => `<span>${a}</span>${b}`).join('')}</div>${tip}`,
    choices: [{ label: 'Open the doors' }, { label: 'Stop these reports', sub: 'You can still check the Finance page any time', act: () => setEnabled(false) }],
  };
}
