// Headless balance test: node tools/balance.mjs <bot|slots|slots-cage|tables> [days] [seed] [difficulty]
// Runs the real simulation with no browser, one scenario per process because game state is a singleton.
// A seed makes a run repeatable (it replaces Math.random), so old and new builds can be compared on the same rolls.
// tools/sweep.mjs runs many seeds in parallel.
import { makeBot, row, hires } from './bot.mjs';
import { chainStep, chainStarted } from './chainbot.mjs';
import { GameState as G, placeObject, advanceTick, ROOMS, setDifficulty } from '../state.js';
import { tickGuests, updateGuests } from '../entities.js';
import { tickEconomy, hourly, hire } from '../economy.js';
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

if (scenario === 'bot' || scenario === 'chain') {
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
    if (process.env.TRACE && t % 1440 === 720) console.log('TRACE', G.day, (await import('../state.js')).PROPERTY_ID, G.reputation.toFixed(2), G.guests.length, G.trash.length, Math.round(G.cash),
      Object.entries(G.chain?.props || {}).map(([id, p]) => `${id}:${Math.round((p.trail || []).reduce((x, y) => x + y, 0) / ((p.trail || []).length || 1))}/h`).join(' ')); // each casino's hourly average (what it pays while off screen)
    if (G.goals.index > reached) { reached = G.goals.index; log.push(`${GOALS[reached - 1].name}: day ${G.day}`); }
  }
  console.log(log.join('\n'));
  const result = { seed, difficulty: G.difficulty, won: G.goals.wonDay, bankrupt: G.bankrupt, day: G.day, cash: Math.round(G.cash), worth: Math.round(netWorth()), stars: +G.reputation.toFixed(2), curve };
  console.log(result);
  console.log('RESULT ' + JSON.stringify(result));
  if (process.env.DIAG) console.log('DIAG ' + JSON.stringify({ visits: G.stats.visits, exits: G.stats.exits, revenue: Math.round(G.stats.revenue || 0), objects: G.objects.length, byType: G.objects.reduce((m, o) => { const k = o.type; m[k] = m[k] || [0, 0]; m[k][0]++; m[k][1] += Math.round(o.profit); return m; }, {}), staff: G.staff.length, rooms: G.floorLevel, onFloor: G.guests.length, trash: G.trash.length, happy: Math.round(G.guests.reduce((n, g) => n + g.happiness, 0) / Math.max(1, G.guests.length)), thirst: Math.round(G.guests.reduce((n, g) => n + g.thirst, 0) / Math.max(1, G.guests.length)), staffRoles: G.staff.map(s => s.role).join(",") }));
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
