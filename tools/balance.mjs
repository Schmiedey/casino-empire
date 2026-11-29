// Headless balance test: node tools/balance.mjs <bot|slots|slots-cage|tables> [days] [seed] [difficulty]
// Runs the real simulation with no browser, one scenario per process because game state is a singleton.
// A seed makes a run repeatable (it replaces Math.random), so old and new builds can be compared on the same rolls.
// tools/sweep.mjs runs many seeds in parallel.
import { bookAct } from '../roomitems.js';
import { chainStep, chainStarted } from './chainbot.mjs';
import { GameState as G, CATALOG, RESEARCH, placeObject, checkPlacement, isUnlocked, advanceTick, nextWing, ROOMS, setDifficulty } from '../state.js';
import { tickGuests, updateGuests } from '../entities.js';
import { tickEconomy, hourly, hire, startResearch, expandFloor } from '../economy.js';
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

const row = (t, y, n, x0, dx) => Array.from({ length: n }, (_, i) => [t, x0 + i * dx, y]);
const hires = (role, n) => Array.from({ length: n }, () => ['hire', role]);
const BASICS = [['drink_bar', 4, 9], ['restroom', 8, 9], ['atm', 12, 9]];
const LAYOUTS = {
  slots: [...row('slot_machine', 5, 10, 4, 2), ...BASICS, ...hires('janitor', 1), ...hires('guard', 1)],
  'slots-cage': [...row('slot_machine', 5, 10, 4, 2), ...BASICS, ['cashier_cage', 20, 9], ...hires('janitor', 1), ...hires('guard', 1)],
  tables: [...row('blackjack_table', 4, 4, 4, 4), ['roulette_table', 4, 16], ['roulette_table', 10, 16], ...BASICS, ['drink_bar', 16, 9], ['restroom', 20, 9], ['cashier_cage', 20, 15], ...hires('dealer', 6), ...hires('janitor', 2), ...hires('guard', 2)],
};
const dealt = (t, x, y) => [[t, x, y], ['hire', 'dealer']];
// Laid out for the room plan: main floor first, then the Gold Room, Velvet Lounge and Showroom.
const BOT_ORDER = [...row('slot_machine', 14, 6, 1, 2), ['drink_bar', 15, 14], ['restroom', 19, 14], ...hires('janitor', 1), ...hires('guard', 1), ['atm', 22, 14],
  ...dealt('blackjack_table', 2, 17), ['cashier_cage', 21, 19], ...dealt('blackjack_table', 6, 17), ...dealt('blackjack_table', 14, 17), ...dealt('blackjack_table', 18, 17),
  ['drink_bar', 8, 20], ['restroom', 2, 21], ...hires('janitor', 3), ...hires('guard', 1), ['drink_bar', 15, 21], ['restroom', 18, 21], ['drink_bar', 2, 8], ['restroom', 8, 8],
  ...dealt('poker_table', 14, 2), ...dealt('poker_table', 17, 2), ...dealt('poker_table', 20, 2), ...dealt('poker_table', 14, 6),
  ...dealt('baccarat_table', 17, 6), ...dealt('baccarat_table', 20, 6), ...dealt('baccarat_table', 2, 3), ...dealt('baccarat_table', 7, 3),
  // room items (roomitems.js)
  ['cigar_bar', 21, 10], ['champagne_tower', 13, 10], ['piano_bar', 1, 6, 'staffed'], ['hire', 'entertainer'], ['theatre_seats', 4, 2], ['theatre_seats', 10, 2]];

const hired = {}; // roles bought so far, so the bot can replace anyone a rival poaches
function rehire() {
  for (const role in hired) while (G.staff.filter(st => st.role === role).length < hired[role] && G.cash >= 1500) hire(role);
}

function buyNext(queue) {
  for (let i = 0; i < queue.length;) {
    const [a, b, c] = queue[i];
    if (a === 'hire') {
      if (G.cash < 1500) return;
      hire(b);
      hired[b] = (hired[b] || 0) + 1;
    } else {
      if (!isUnlocked(a)) return;
      const cost = CATALOG[a].cost;
      if (G.cash < cost + (cost >= 5000 ? 15000 : 2000)) return;
      const res = checkPlacement(a, b, c, 0);
      if (res.reason.startsWith('Open the')) { // this spot is in a room that is still closed
        if (G.cash >= nextWing().cost + 30000) { expandFloor(); continue; }
        i += queue[i][3] ? 2 : 1; // build the rest meanwhile and come back for this one (flagged: and for the hire after it)
        continue;
      }
      if (!placeObject(a, b, c, 0) && res.reason.includes('guest')) return;
    }
    queue.splice(i, 1);
  }
}

if (scenario === 'bot' || scenario === 'chain') {
  const chainMode = scenario === 'chain';
  if (difficulty) setDifficulty(difficulty);
  const queue = [...BOT_ORDER], log = [];
  let reached = 0;
  for (let t = 0; t < days * 1440 && (chainMode || !G.goals.wonDay) && !G.bankrupt; t++) {
    if (t % 10 === 0) {
      if (G.goals.wonDay && chainMode) chainStep();
      if (!chainStarted()) { buyNext(queue); rehire(); }
      if (!G.act && G.floorLevel >= 3 && G.cash > 60000) bookAct('comedian');
      if (!G.research.active) {
        const next = ['marketing', 'high_roller_poker', 'vip_baccarat'].find(id => !G.research.done[id] && G.reputation >= RESEARCH[id].minRep && G.cash > RESEARCH[id].cost + 5000);
        if (next) startResearch(next);
      }
    }
    tick();
    if (process.env.TRACE && t % 1440 === 720) console.log('TRACE', G.day, (await import('../state.js')).PROPERTY_ID, G.reputation.toFixed(2), G.guests.length, G.trash.length, Math.round(G.cash));
    if (G.goals.index > reached) { reached = G.goals.index; log.push(`${GOALS[reached - 1].name}: day ${G.day}`); }
  }
  console.log(log.join('\n'));
  const result = { seed, difficulty: G.difficulty, won: G.goals.wonDay, bankrupt: G.bankrupt, day: G.day, cash: Math.round(G.cash), worth: Math.round(netWorth()), stars: +G.reputation.toFixed(2) };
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
