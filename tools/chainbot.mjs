// The balance bot's late game (node tools/balance.mjs chain [days] [seed]): after the win it hires a manager,
// buys The Oasis and then The Grand Meridian as they unlock, and builds each from a floor plan a careful
// player would draw. It checks that the chain goals can be reached.
// `node tools/balance.mjs floor [days] [seed] <oasis|meridian>` builds a whole plan at once and reports what
// the finished casino makes an hour, which is the quick way to judge a change to a plan or to a room's items.
import { GameState as G, CATALOG, RESEARCH, PROPERTY_ID, CROWD, checkPlacement, placeObject, nextWing } from '../state.js';
import { hire, expandFloor, startResearch } from '../economy.js';
import { buyProperty, switchTo, lockReason, owned } from '../chain.js';
import { PROPERTIES, PROPERTY_ORDER } from '../properties.js';

const D = 'dealer';
const hires = (role, n) => Array.from({ length: n }, () => ['hire', role]);

// The casino floor, the same shape in both buildings. E is the front doors' column and B their row.
// Slots stand within six tiles of the doors; tables sit on a three-tile lattice either side of the centre
// aisle, so every seat can be reached and no game is cramped; each table has a bar within five tiles;
// restrooms line the side walls, more than two tiles from any game; each high-limit table has a sofa and
// a bar within seven tiles, which is what a whale calls a VIP corner (vip.js). One wheel and one craps
// table stand by the slots, where people coming in pass them: at the house minimum (properties.js) each
// covers its dealer, but more of them would only take players from richer tables.
function casinoFloor(E, B) {
  const [l4, l3, l2, l1] = [E - 13, E - 10, E - 7, E - 4], [r1, r2, r3, r4] = [E + 2, E + 5, E + 8, E + 11];
  const [a, b, c, d] = [B - 13, B - 9, B - 5, B - 2]; // rows, back to front
  return [
    ...[E - 5, E - 3, E + 2, E + 4].map(x => ['slot_machine', x, d]), ['drink_bar', l2, b], ['restroom', E - 16, c], ...hires('janitor', 2), ...hires('guard', 1),
    ['blackjack_table', l1, b, D], ['blackjack_table', r1, b, D], ['cashier_cage', l3, d], ['atm', l2, d], ['drink_bar', r2, b], ['restroom', E + 14, c],
    ['three_card_table', l3, b, D], ['three_card_table', r3, b, D], ['blackjack_table', l4, b, D], ['blackjack_table', r4, b, D], ...hires('janitor', 1),
    ...[E - 5, E - 3, E + 2, E + 4].map(x => ['slot_machine', x, d - 2]), ['drink_bar', l3, a + 1], ['drink_bar', r3, a + 1],
    ['poker_table', l1, a, D], ['lounge_sofa', l1, a - 1], ['poker_table', r1, a, D], ['lounge_sofa', r1, a - 1],
    ['pai_gow_table', l2, a, D], ['pai_gow_table', r2, a, D], ...hires('guard', 1),
    ['restroom', E - 16, a], ['restroom', E + 14, a], ['pai_gow_table', l4, a, D], ['pai_gow_table', r4, a, D], ...hires('janitor', 2),
    ['drink_bar', l3, c], ['drink_bar', r3, c], ['three_card_table', l4, c, D], ['roulette_table', r4, c, D], ['cashier_cage', r3, d], ['atm', E + 6, d], ...hires('guard', 1),
    // a restroom takes two guests at a time and every guest needs one each hour and a half: eight for this crowd
    ['restroom', E - 16, b], ['restroom', E + 14, b], ['restroom', E - 16, d], ['restroom', E + 14, d], ['drink_bar', l4, d + 1], ['drink_bar', r4, d + 1],
    ['big_wheel', l1, c - 1, D], ['craps_table', r2, c - 2, D], // the crowd games, where people coming in pass them
  ];
}

// The Grand Meridian's floor is four rows deeper and its crowd a third bigger: one more row of tables behind the others.
const backRow = (E, z) => [['poker_table', E - 4, z, D], ['poker_table', E + 2, z, D], ['drink_bar', E - 7, z + 1], ['drink_bar', E + 5, z + 1],
  ['blackjack_table', E - 13, z, D], ['blackjack_table', E + 11, z, D], ['roulette_table', E - 10, z, D], ['three_card_table', E + 8, z, D],
  ['restroom', E - 16, z], ['restroom', E + 14, z], ...hires('janitor', 2), ...hires('guard', 1)];

// A high-limit room, x0 its left wall: two columns of tables either side of the aisle, a sofa and a bar for each pair.
const highLimit = (x0, top, mid, low) => { // rows of the three pairs of tables, back to front
  const [L, R] = [x0 + 1, x0 + 5];
  return [[mid[0], L, mid[1], D], ['lounge_sofa', L, mid[1] + 3], [mid[0], R, mid[1], D], ['drink_bar', R, mid[1] + 3],
    [low[0], L, low[1], D], [low[0], R, low[1], D],
    [top[0], L, top[1], D], ['lounge_sofa', L, top[1] - 1], ['drink_bar', L, top[1] + 4], [top[0], R, top[1], D], ['lounge_sofa', R, top[1] + 4]];
};

// The Oasis's Sportsbook: three windows facing the doors from the floor, the tote board over them, a bar between.
const sportsbook = [['ticket_window', 2, 13, D], ['ticket_window', 8, 13, D], ['bet_board', 5, 11], ['drink_bar', 5, 9], ['ticket_window', 2, 10, D], ['restroom', 0, 5]];
// Its Pool Deck: chairs round the water, two bars between the pool and the doors, cabanas along the walls.
const poolDeck = [...[22, 23, 24, 27, 28, 29].map(x => ['lounge_chair', x, 10]), ['pool_bar', 23, 13], ['pool_bar', 27, 13],
  ...[3, 4, 5, 6, 7, 8].flatMap(y => [['lounge_chair', 21, y], ['lounge_chair', 30, y]]), ['cabana', 20, 11], ['cabana', 30, 11], ['cabana', 20, 14],
  ...[23, 24, 25, 26, 27, 28].map(x => ['lounge_chair', x, 2])]; // 24 chairs and three cabanas: the 30 guests the deck can hold

const PLAN = {
  // The first casino as the build-order bot left it has no VIP corner, so its whales sulk: a bar and a sofa
  // in the Gold Room, a sofa by the Showroom's baccarat, and two more janitors, before it is left to a manager.
  empire: [['drink_bar', 17, 4], ['lounge_sofa', 20, 4], ['lounge_sofa', 7, 6], ...hires('janitor', 2)],
  // Rooms open in the order they are listed: the Sportsbook, the Salon behind it, then the Pool Deck.
  oasis: [...casinoFloor(16, 31), ...sportsbook, ...highLimit(12, ['baccarat_table', 1], ['baccarat_table', 9], ['poker_table', 13]), ...poolDeck],
  meridian: [...casinoFloor(20, 39), ...backRow(20, 22),
    ['front_desk', 3, 16], ['front_desk', 9, 16], ['restroom', 1, 12], ['bell_cart', 4, 14], ['bell_cart', 9, 14],
    ['drink_bar', 16, 16], ['drink_bar', 24, 16], ['dj_booth', 20, 3, 'entertainer'], ['dance_floor', 17, 7], ['dance_floor', 23, 7],
    ['bottle_table', 16, 12], ['bottle_table', 24, 12],
    ...highLimit(29, ['baccarat_table', 2], ['baccarat_table', 11], ['penthouse_baccarat', 15])],
};
export const planFor = id => PLAN[id];
const queues = {};

const SETTLE = 72 * 60;
let switched = false, lastBuilt = 0;
export const chainStarted = () => switched;

// Every ten minutes after the win.
export function chainStep() {
  const here = PROPERTY_ID;
  const managed = () => G.staff.some(s => s.role === 'manager');
  const next = PROPERTY_ORDER.find(id => !owned().includes(id));
  if (!queues.empire) queues.empire = [...PLAN.empire];
  if (!G.research.active) { // the perks the first bot skipped, cheap at this point and shared by every casino
    const r = ['valet', 'neon_sign', 'plush_carpet', 'staff_training'].find(id => !G.research.done[id] && G.reputation >= RESEARCH[id].minRep && G.cash > RESEARCH[id].cost + 50000);
    if (r) startResearch(r);
  }
  // A casino pays the average of its last three days on screen once it is left: stay that long after the last change to it.
  if (next && lockReason(next) === '' && G.cash > 300000 + PROPERTIES[next].cost && !queues[here].length && G.tick - lastBuilt >= SETTLE) {
    if (!managed()) { hire('manager'); return; }
    buyProperty(next); switchTo(next); switched = true;
    queues[next] = [...PLAN[next]]; lastBuilt = G.tick;
    return;
  }
  // a bigger floor with a full house makes more mess: keep up with it, as a player would
  if (G.trash.length > 6 * CROWD && G.staff.filter(st => st.role === 'janitor').length < 14 * CROWD && G.cash > 50000) hire('janitor');
  const q = queues[here];
  if (!q) return;
  if (!q.length) { if (!managed() && G.cash > 50000) hire('manager'); return; }
  const [a, b, c, staff] = q[0];
  lastBuilt = G.tick;
  if (a === 'hire') { if (G.cash > 20000) { hire(b); q.shift(); } return; }
  const res = checkPlacement(a, b, c, 0);
  if (res.reason.startsWith('Open the')) { // its room is still closed
    if (G.cash > nextWing().cost + 50000) expandFloor();
    return;
  }
  if (G.cash < CATALOG[a].cost + 30000) return;
  if (res.reason.includes('guest')) return; // someone is standing there: try again in ten minutes
  if (placeObject(a, b, c, 0) && staff) hire(staff);
  q.shift();
}
