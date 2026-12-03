// Season mode: ten nights to pay off the bank. You open on borrowed money with a small floor already built; the
// bank wants its money back on nights 4, 7 and 10, and missing a payment ends the run. Each night from 7 PM to 3 AM
// the high rollers come in (host.js) and the job is to host them; each morning you see how the night went, pay the
// bank when it is due, and pick one card of three that changes the rules for the rest of the season. Days pass in
// a blink (the panel fast-forwards them). Pure simulation; the panels are in seasonui.js, the bot in tools/seasonbot.mjs.
import { GameState, placeObject, earn, fmtMoney } from './state.js';
import { hire } from './economy.js';
import { netWorth } from './goals.js';
import { spawnVip, hostTick, collectMarkers, vipsHere } from './host.js';

export const seasonHooks = { morning: null, notify: () => {} }; // set by seasonui.js
export const NIGHTS = 10, OPEN = 19 * 60, CLOSE = 3 * 60;
const PAYMENTS = { 4: 72000, 7: 165000, 10: 300000 }; // the season bot survives 40 seasons in 48 hosting, 39 distracted, 11 doing nothing
const BEST = 'casino-empire-season';

export const CARDS = {
  host_budget: { name: 'Expense account', blurb: 'Your comp budget is half as big again, every night.' },
  junket: { name: 'Junket deal', blurb: 'An extra high roller every night. The junket keeps a tenth of what they lose.' },
  deep_pockets: { name: 'Deep pockets', blurb: 'High rollers arrive with a quarter more money.' },
  eye_sky: { name: 'Eye in the sky', blurb: 'Card counters are flagged the moment they walk in.' },
  markers: { name: 'Good paper', blurb: 'Every marker is paid back in full.' },
  rebates: { name: 'Rebate program', blurb: 'Loss rebates cost you 5% instead of 10%.' },
  suites: { name: 'Suite deal', blurb: 'Suites cost half.' },
  charm: { name: 'Charm school', blurb: 'Every comp and rebate lifts the mood half as much again.' },
  refinance: { name: 'Refinance', blurb: 'Your next payment is a quarter smaller; the last one is 15% bigger.' },
  whale_week: { name: 'Whale in town', blurb: 'Tomorrow night a steady high roller arrives with $150,000.' },
  late_licence: { name: 'Late licence', blurb: 'The night runs until 4 AM.' },
  high_limits: { name: 'No table maximums', blurb: 'High rollers bet 20% more.' },
};
// The main floor a season opens with (all on the Empire's main floor, as the balance bot builds it).
const STARTER = [['slot_machine', 1, 14], ['slot_machine', 3, 14], ['slot_machine', 5, 14], ['slot_machine', 7, 14], ['slot_machine', 9, 14],
  ['drink_bar', 15, 14], ['restroom', 19, 14], ['atm', 22, 14], ['blackjack_table', 2, 17], ['blackjack_table', 6, 17],
  ['three_card_table', 10, 17], ['blackjack_table', 14, 17], ['cashier_cage', 21, 19], ['drink_bar', 8, 20], ['restroom', 2, 21]];
const STYLE_ODDS = [['steady', .45], ['chaser', .25], ['hothead', .17], ['counter', .13]];

const has = id => GameState.season.picks.includes(id);
export const closingTime = () => CLOSE + (GameState.season && has('late_licence') ? 60 : 0);
export function paymentDue(night) {
  const s = GameState.season, base = PAYMENTS[night];
  if (!base) return 0;
  return Math.round(base * (s.adjust[night] || 1));
}
export const nextPayment = () => { const s = GameState.season; for (let n = s.night; n <= NIGHTS; n++) if (PAYMENTS[n]) return { night: n, amount: paymentDue(n) }; return null; };
export function bestSeason() { try { return Number(localStorage.getItem(BEST)) || null; } catch { return null; } }

// Call before begin(false), like startDaily: lays out the opening floor and the debt.
export function startSeason() {
  const g = GameState;
  g.research.done.three_card = true;
  g.cash = 1e6;
  for (const [id, x, y] of STARTER) placeObject(id, x, y, 0);
  for (const [role, n] of [['dealer', 4], ['janitor', 2], ['guard', 1]]) for (let i = 0; i < n; i++) hire(role);
  Object.assign(g, { cash: 30000, reputation: 3, timeOfDay: OPEN - 30 });
  g.season = { night: 1, phase: 'day', picks: [], offer: null, adjust: {}, over: null, score: 0, whaleNext: false, reports: [],
    host: { budget: 3000, spent: 0, log: [], markers: [], regulars: [] }, plan: [] };
}

// Once a game minute, from economy.tickEconomy.
export function seasonTick() {
  const s = GameState.season;
  if (!s || s.over) return;
  const m = GameState.timeOfDay;
  if (s.phase === 'day') { if (m === OPEN) startNight(); return; }
  if (s.phase !== 'night') return;
  for (const p of s.plan) if (!p.done && p.at === m) { p.done = true; spawnVip(p); }
  hostTick();
  if (m === closingTime()) endNight();
}

function startNight() {
  const s = GameState.season, n = s.night, pick = () => { let r = Math.random(); for (const [k, w] of STYLE_ODDS) if ((r -= w) < 0) return k; return 'steady'; };
  const count = 3 + Math.floor((n - 1) / 3) + (has('junket') ? 1 : 0);
  const bank = () => (25000 + Math.random() * 35000) * (1 + .12 * (n - 1)) * (has('deep_pockets') ? 1.25 : 1) * (.8 + GameState.reputation * .08);
  s.plan = [];
  for (let i = 0; i < count; i++) s.plan.push({ at: (OPEN + 20 + Math.round(i * 300 / count + Math.random() * 30)) % 1440, style: pick(), bank: bank() });
  if (s.host.regulars.length && Math.random() < .6) { // a happy high roller from an earlier night comes back
    const r = s.host.regulars.splice(Math.floor(Math.random() * s.host.regulars.length), 1)[0];
    s.plan.push({ ...r, regular: true, at: OPEN + 45 + Math.round(Math.random() * 120) });
  }
  if (s.whaleNext) { s.whaleNext = false; s.plan.push({ style: 'steady', bank: 150000, name: 'Mr. Takahashi', at: OPEN + 90 }); }
  s.phase = 'night';
  seasonHooks.notify(`Night ${n}: the doors are open. ${s.plan.length} high rollers are expected.`, 'goal');
}

function endNight() {
  const s = GameState.season, h = s.host;
  for (const g of vipsHere()) { g.vip.why ||= 'closing time'; g.release(); g.state = 'LEAVING'; g.finish(); } // last hands at closing
  GameState.guests = GameState.guests.filter(x => !x.dead);
  const log = h.log.splice(0), markers = collectMarkers();
  const report = { night: s.night, log, markers, comps: h.spent, vipResult: log.reduce((a, r) => a + r.result, 0), budget: h.budget };
  const due = paymentDue(s.night);
  if (due) {
    if (GameState.cash >= due) { earn(-due, 'bank'); report.paid = due; }
    else { report.short = due - Math.max(0, GameState.cash); s.over = 'lost'; }
  }
  if (!s.over && s.night >= NIGHTS) s.over = 'won';
  if (s.over) {
    s.score = s.over === 'won' ? Math.round(netWorth()) : 0;
    const best = bestSeason();
    report.record = s.score > 0 && (best == null || s.score > best);
    if (report.record) try { localStorage.setItem(BEST, String(s.score)); } catch { /* ignore */ }
  } else {
    const left = Object.keys(CARDS).filter(k => !s.picks.includes(k));
    s.offer = [];
    while (s.offer.length < 3 && left.length) s.offer.push(left.splice(Math.floor(Math.random() * left.length), 1)[0]);
  }
  s.phase = 'morning';
  h.budget = Math.round((2500 + 500 * s.night) * (has('host_budget') ? 1.5 : 1)); // tight enough that drinks, dinners and rebates compete
  h.spent = 0;
  s.reports.push({ night: s.night, vipResult: report.vipResult, comps: report.comps, cash: Math.round(GameState.cash) });
  s.last = report;
  seasonHooks.morning?.(report);
  return report;
}

export function pickCard(id) {
  const s = GameState.season;
  if (!s?.offer?.includes(id)) return;
  s.picks.push(id); s.offer = null;
  if (id === 'refinance') {
    const next = nextPayment();
    if (next) s.adjust[next.night] = (s.adjust[next.night] || 1) * .75;
    s.adjust[NIGHTS] = (s.adjust[NIGHTS] || 1) * 1.15;
  }
  if (id === 'whale_week') s.whaleNext = true;
  if (id === 'host_budget') s.host.budget = Math.round(s.host.budget * 1.5);
}

// After the morning: the day passes (the caller runs the clock to OPEN) and the next night starts.
export function openNight() {
  const s = GameState.season;
  if (!s || s.phase !== 'morning' || s.offer || s.over) return false;
  s.night++; s.phase = 'day';
  return true;
}

export const seasonLine = () => {
  const s = GameState.season, next = nextPayment();
  return `Night ${s.night} of ${NIGHTS}` + (next ? ` · ${fmtMoney(next.amount)} due after night ${next.night}` : '');
};
