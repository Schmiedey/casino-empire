// Headless balance test: node tools/balance.mjs <bot|chain|slots|slots-cage|tables> [days] [seed] [difficulty]
// `floor [days] [seed] <empire|oasis|meridian>` builds a bot's whole floor at once, with everything researched,
// and reports what the finished casino makes an hour (the figure it would pay off screen) and how long litter lies.
// JANITORS=n keeps exactly n janitors for that run.
// Runs the real simulation with no browser, one scenario per process because game state is a singleton.
// A seed makes a run repeatable (it replaces Math.random), so old and new builds can be compared on the same rolls.
// tools/sweep.mjs runs many seeds in parallel.
import { makeBot, row, hires, BOT_ORDER } from './bot.mjs';
import { chainStep, chainStarted, planFor } from './chainbot.mjs';
import { chain, switchTo, operatingNet } from '../chain.js';
import { GameState as G, RESEARCH, placeObject, checkPlacement, advanceTick, ROOMS, CROWD, setDifficulty } from '../state.js';
import { tickGuests, updateGuests } from '../entities.js';
import { tickEconomy, hourly, hire, fire } from '../economy.js';
import { GOALS, netWorth } from '../goals.js';

const [scenario = 'bot', daysArg, seedArg, difficulty] = process.argv.slice(2);
const days = Number(daysArg) || (scenario === 'bot' || scenario === 'chain' ? 120 : 8);
const seed = seedArg === undefined ? null : Number(seedArg);
if (seed !== null) { // mulberry32
  let a = seed >>> 0;
  Math.random = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function tick() {
  advanceTick();
  tickGuests();
  tickEconomy();
  if (G.timeOfDay % 60 === 0) hourly();
  for (let k = 0; k < 5; k++) {
    updateGuests(0.1, 1);
    G.staff.forEach(s => s.update(0.1, 1));
  }
}

const BASICS = [['drink_bar', 4, 9], ['restroom', 8, 9], ['atm', 12, 9]];
const LAYOUTS = {
  slots: [...row('slot_machine', 5, 10, 4, 2), ...BASICS, ...hires('janitor', 1), ...hires('guard', 1)],
  'slots-cage': [...row('slot_machine', 5, 10, 4, 2), ...BASICS, ['cashier_cage', 20, 9], ...hires('janitor', 1), ...hires('guard', 1)],
  tables: [...row('blackjack_table', 4, 4, 4, 4), ['roulette_table', 4, 16], ['roulette_table', 10, 16], ...BASICS, ['drink_bar', 16, 9], ['restroom', 20, 9], ['cashier_cage', 20, 15], ...hires('dealer', 6), ...hires('janitor', 2), ...hires('guard', 2)],
};

if (scenario === 'season') { // node tools/balance.mjs season <seed> [host|human|idle]
  const { playSeason } = await import('./seasonbot.mjs');
  let a = (Number(process.argv[3]) || 1) >>> 0; // seeded like the other scenarios
  Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const seed = Number(process.argv[3]) || 1, r = playSeason(process.argv[4] || 'host');
  console.log('RESULT ' + JSON.stringify({ seed, ...r }));
} else if (scenario === 'bot' || scenario === 'chain') {
  const chainMode = scenario === 'chain';
  if (difficulty) setDifficulty(difficulty);
  const bot = makeBot(), log = [], curve = {}; // curve: net worth in $k at the start of days 10, 20, 30...
  let reached = 0;
  for (let t = 0; t < days * 1440 && (chainMode || !G.goals.wonDay) && !G.bankrupt; t++) {
    if (t % 10 === 0) {
      if (G.goals.wonDay && chainMode) chainStep();
      if (!chainStarted()) { bot.buyNext(); bot.rehire(); }
      bot.extras();
    }
    tick();
    if (G.day % 10 === 0 && !(G.day in curve)) curve[G.day] = Math.round(netWorth() / 1000);
    if (process.env.TRACE && t % 1440 === 720) console.log('TRACE', G.day, (await import('../state.js')).PROPERTY_ID, G.reputation.toFixed(2), G.guests.length, G.trash.length, Math.round(G.cash), Math.round(netWorth()),
      Object.entries(G.chain?.props || {}).map(([id, p]) => `${id}:${Math.round((p.trail || []).reduce((x, y) => x + y, 0) / ((p.trail || []).length || 1))}/h`).join(' ')); // each casino's mean operating net an hour over its trail (it pays this, floored at zero, while off screen)
    if (G.goals.index > reached) { reached = G.goals.index; log.push(`${GOALS[reached - 1].name}: day ${G.day}`); }
  }
  console.log(log.join('\n'));
  const result = { seed, difficulty: G.difficulty, won: G.goals.wonDay, bankrupt: G.bankrupt, day: G.day, cash: Math.round(G.cash), worth: Math.round(netWorth()), stars: +G.reputation.toFixed(2), curve };
  console.log(result);
  console.log('RESULT ' + JSON.stringify(result));
  if (process.env.DIAG) console.log('DIAG ' + JSON.stringify({ visits: G.stats.visits, exits: G.stats.exits, revenue: Math.round(G.stats.revenue || 0), objects: G.objects.length, byType: G.objects.reduce((m, o) => { const k = o.type; m[k] = m[k] || [0, 0]; m[k][0]++; m[k][1] += Math.round(o.profit); return m; }, {}), staff: G.staff.length, rooms: G.floorLevel, onFloor: G.guests.length, trash: G.trash.length, happy: Math.round(G.guests.reduce((n, g) => n + g.happiness, 0) / Math.max(1, G.guests.length)), thirst: Math.round(G.guests.reduce((n, g) => n + g.thirst, 0) / Math.max(1, G.guests.length)), staffRoles: G.staff.map(s => s.role).join(","),
    kinds48: G.ledger.hours.reduce((m, h) => { for (const k in h.kinds) m[k] = Math.round((m[k] || 0) + h.kinds[k]); return m; }, {}) })); // the last 48 hours by ledger kind
} else if (scenario === 'floor') {
  const id = difficulty || 'oasis';
  G.goals.index = GOALS.length; G.goals.wonDay = 1; G.cash = 1e8; // no rewards, money no object
  for (const k in RESEARCH) G.research.done[k] = true;
  if (id !== 'empire') { chain().props[id] = { objects: [], staff: [], reputation: 3, floorLevel: 0, act: null, jackpotPool: 0, trail: [] }; switchTo(id); }
  G.floorLevel = ROOMS.length - 1;
  for (const [a, b, c, staff] of id === 'empire' ? [...BOT_ORDER, ...(process.env.PLAIN ? [] : planFor(id))] : planFor(id)) { // PLAIN=1: the first casino as the build-order bot leaves it
    if (a === 'hire') hire(b);
    else if (!placeObject(a, b, c, 0)) console.log('could not place', a, b, c, checkPlacement(a, b, c, 0).reason);
    else if (staff && staff !== 'staffed') hire(staff);
  }
  let hours = 0, theo = 0, real = 0, stars = 0, guests = 0, trash = 0, n = 0;
  const janitors = () => G.staff.filter(st => st.role === 'janitor');
  const fixed = process.env.JANITORS === undefined ? null : Number(process.env.JANITORS); // JANITORS=n: exactly n, none hired as litter builds
  if (fixed !== null) { for (const st of janitors().slice(fixed)) fire(st); while (janitors().length < fixed) hire('janitor'); }
  const born = new Map(); let life = 0, cleared = 0; // how long each piece of litter lay, in game minutes
  for (let t = 0; t < days * 1440; t++) {
    if (t % 10 === 0 && fixed === null && id !== 'empire' && G.trash.length > 6 * CROWD && janitors().length < 14 * CROWD) hire('janitor'); // as the chain bot does
    while (fixed !== null && janitors().length < fixed) hire('janitor'); // a rival can poach one
    tick();
    for (const p of G.trash) if (!born.has(p)) born.set(p, t);
    for (const [p, t0] of born) if (!G.trash.includes(p)) { born.delete(p); if (t0 >= 2880) { life += t - t0; cleared++; } }
    if (t < 2880) continue; // two days to fill up and settle
    stars += G.reputation; guests += G.guests.length; trash += G.trash.length; n++;
    if (G.timeOfDay % 60 === 0) { const h = G.ledger.hours[G.ledger.hours.length - 1]; hours++; theo += operatingNet(h); real += h.income - h.expense; }
  }
  const seatHours = o => Math.round(o.profit / days / 24);
  console.log('floor', id, { perHour: Math.round(theo / hours), realPerHour: Math.round(real / hours), avgStars: +(stars / n).toFixed(2), avgGuests: Math.round(guests / n), avgTrash: +(trash / n).toFixed(1), litterMinutes: +(life / (cleared || 1)).toFixed(1), cleared,
    janitors: janitors().length, exits: Object.fromEntries(Object.entries(G.stats.exits).map(([k, v]) => [k, Math.round(v)])) });
  console.log('per hour by type (count, takings before upkeep and wages):', JSON.stringify(G.objects.reduce((m, o) => { const k = o.type; m[k] = m[k] || [0, 0]; m[k][0]++; m[k][1] += seatHours(o); return m; }, {})));
} else {
  G.floorLevel = ROOMS.length - 1; // these layouts use the whole building
  G.goals.index = GOALS.length; // goal rewards would distort the income figures
  G.goals.wonDay = 0;
  G.cash = 100000;
  for (const [a, b, c] of LAYOUTS[scenario]) {
    if (a === 'hire') hire(b);
    else if (!placeObject(a, b, c, 0)) console.log('could not place', a, b, c);
  }
  const start = G.cash;
  let stars = 0, n = 0;
  for (let t = 0; t < days * 1440; t++) {
    tick();
    if (t > 1440) { stars += G.reputation; n++; }
  }
  const cages = G.objects.filter(o => o.type === 'cashier_cage').map(o => ({ paid: o.rounds, tips: o.profit }));
  console.log(scenario, { netPerDay: Math.round((G.cash - start) / days), avgStars: +(stars / n).toFixed(2), visits: G.stats.visits, cages });
}
