// Plays Season mode headlessly (node tools/balance.mjs season <seed> [host|idle]): a host who answers what a
// sensible player would, or one who never touches the VIP panel. The gap between them is what hosting is worth.
import { GameState as G, advanceTick, CATALOG, placeObject, checkPlacement, isUnlocked } from '../state.js';
import { tickGuests, updateGuests } from '../entities.js';
import { tickEconomy, hourly, hire } from '../economy.js';
import { startSeason, pickCard, openNight } from '../season.js';
import { vipsHere, act, budgetLeft } from '../host.js';
import { netWorth } from '../goals.js';

function tick() {
  advanceTick(); tickGuests(); tickEconomy();
  if (G.timeOfDay % 60 === 0) hourly();
  for (let k = 0; k < 5; k++) { updateGuests(0.1, 1); G.staff.forEach(s => s.update(0.1, 1)); }
}

// A sensible host: show out the card counters by their tell, keep winners and the bored at the table with a
// meal or a drink, calm losers with dinner (a rebate once the comp budget is spent), lend to the broke if they are in a
// good mood, and raise the limit for steady players when the bankroll can take a bad night. It no longer lowers
// limits before a payment: over 48 seeds that cost more seasons than it saved.
import { nextPayment } from '../season.js';
const OFF = (process.env.OFF || '').split(','); // OFF=drink,raise switches moves off, to see what each is worth
const actx = (g, m) => OFF.includes(m) ? 'off' : act(g, m);
function hostPolicy() {
  const next = nextPayment(), tight = next && next.night === G.season.night && G.cash < next.amount * 1.5;
  for (const g of vipsHere()) {
    const v = g.vip, need = v.need?.kind, spread = v.hands >= 8 ? v.hi / v.lo : 1, down = (v.bank + v.credit - g.cash) / v.bank;
    if (v.known || spread >= 8) { actx(g, 'door'); continue; }
    if (need === 'up') actx(g, budgetLeft() > 9000 ? 'suite' : 'dinner') && actx(g, 'drink');
    else if (need === 'tilt') (actx(g, 'dinner') && actx(g, 'rebate')) && actx(g, 'drink'); // a rebate once the comp budget is spent: it is paid at the door
    else if (need === 'broke' && g.happiness >= 40 && v.style !== 'hothead' && !tight) actx(g, 'credit');
    else if (need === 'bored') actx(g, 'drink');
    else if (!tight && v.style === 'steady' && v.limit === 1 && v.hands > 10 && g.happiness > 55 && G.cash > 60000) actx(g, 'raise');
  }
}
// Both bots take cards in the same order of preference, so the only difference between them is the hosting.
const LIKES = ['eye_sky', 'host_budget', 'charm', 'markers', 'suites', 'late_licence', 'deep_pockets', 'refinance', 'rebates', 'high_limits', 'whale_week', 'junket'];

// BUILD=1: each morning, add one table and its dealer while the bankroll covers the next payment with $20,000 to spare.
function buildMorning() {
  const next = nextPayment(), spare = G.cash - (next ? next.amount : 0) - 20000;
  const t = ['blackjack_table', 'three_card_table'].find(id => isUnlocked(id) && CATALOG[id].cost + 1500 <= spare);
  if (!t) return;
  for (let y = 13; y < 22; y++) for (let x = 1; x < 23; x++) if (checkPlacement(t, x, y, 0).valid && placeObject(t, x, y, 0)) { hire('dealer'); return; }
}

export function playSeason(mode = 'host') {
  startSeason();
  const picks = [];
  for (let t = 0; t < 13 * 1440 && !G.season.over; t++) {
    const s = G.season;
    if (s.phase === 'morning' && !s.over && process.env.BUILD) buildMorning();
    if (s.phase === 'morning' && !s.over) { const c = [...s.offer].sort((a, b) => LIKES.indexOf(a) - LIKES.indexOf(b))[0]; picks.push(c); pickCard(c); openNight(); }
    tick();
    if (mode === 'host') hostPolicy();
  }
  const s = G.season, reports = s.reports;
  return { mode, over: s.over, night: s.night, worth: Math.round(netWorth()), cash: Math.round(G.cash), stars: +G.reputation.toFixed(2),
    vip: reports.reduce((a, r) => a + r.vipResult, 0), theo: Math.round(G.season.stats.theo), needs: G.season.stats.needs, why: G.season.stats.why, comps: reports.reduce((a, r) => a + r.comps, 0), cashByNight: reports.map(r => Math.round(r.cash / 1000)), picks };
}
