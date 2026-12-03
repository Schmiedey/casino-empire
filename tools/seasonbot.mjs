// Plays Season mode headlessly (node tools/balance.mjs season <seed> [host|human|idle]): a host who answers what a
// sensible player would at once, the same host distracted (human), or one who never touches the VIP panel. The gap between them is what hosting is worth.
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
// meal or a drink, calm losers with a loss rebate (dinner if they already have one), lend to the broke if they are in a
// good mood, and raise the limit for steady players when the bankroll can take a bad night. It no longer lowers
// limits before a payment: over 48 seeds that cost more seasons than it saved.
import { nextPayment } from '../season.js';
const env = globalThis.process?.env || {}; // empty in a browser (tools/seasonscreen.js)
const OFF = (env.OFF || '').split(','); // OFF=drink,raise switches moves off, to see what each is worth
const actx = (g, m) => OFF.includes(m) ? 'off' : act(g, m);
// human: the same choices made by a distracted person. A need is seen 3 to LATE game minutes after it starts and
// missed altogether MISS of the time (decided by a hash of the guest and the moment, so the game's dice are untouched),
// and the unprompted moves (show-outs, limit raises) are only made when they look over the panel, every 15 minutes.
const MISS = +(env.MISS ?? .3), LATE = +(env.LATE ?? 20);
const hash = (a, b) => { let h = Math.imul(a ^ 0x9e3779b9, 2654435761) ^ Math.imul(b + 1, 40503); h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
const sees = (g, n) => hash(g.id, n.from) >= MISS && G.tick - n.from >= 3 + Math.floor(hash(g.id + 7919, n.from) * (LATE - 2));
function hostPolicy(human) {
  const next = nextPayment(), tight = next && next.night === G.season.night && G.cash < next.amount * 1.5;
  for (const g of vipsHere()) {
    if (human && (g.vip.need ? !sees(g, g.vip.need) : G.tick % 15)) continue;
    const v = g.vip, need = v.need?.kind, spread = v.hands >= 8 ? v.hi / v.lo : 1, down = (v.bank + v.credit - g.cash) / v.bank;
    if (v.known || spread >= 8) { actx(g, 'door'); continue; }
    if (need === 'up') actx(g, budgetLeft() > 9000 ? 'suite' : 'dinner') && actx(g, 'drink');
    else if (need === 'tilt') (actx(g, 'rebate') && actx(g, 'dinner')) && actx(g, 'drink'); // rebate first: it costs nothing until they leave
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

// step and fresh let a page run the same bot with every screen system on (see "Season on screen" in CLAUDE.md):
// it starts the season itself, as the title does, and passes a tick that runs the page's own simTick.
export function playSeason(mode = 'host', step = tick, fresh = true) {
  if (fresh) startSeason();
  const picks = [];
  for (let t = 0; t < 13 * 1440 && !G.season.over; t++) {
    const s = G.season;
    if (s.phase === 'morning' && !s.over && env.BUILD) buildMorning();
    if (s.phase === 'morning' && !s.over) { const c = [...s.offer].sort((a, b) => LIKES.indexOf(a) - LIKES.indexOf(b))[0]; picks.push(c); pickCard(c); openNight(); }
    step();
    if (mode !== 'idle') hostPolicy(mode === 'human');
  }
  const s = G.season, reports = s.reports;
  return { mode, over: s.over, night: s.night, worth: Math.round(netWorth()), cash: Math.round(G.cash), stars: +G.reputation.toFixed(2),
    vip: reports.reduce((a, r) => a + r.vipResult, 0), theo: Math.round(G.season.stats.theo), needs: G.season.stats.needs, why: G.season.stats.why, comps: reports.reduce((a, r) => a + r.comps, 0), cashByNight: reports.map(r => Math.round(r.cash / 1000)), picks };
}
