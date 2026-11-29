// The balance bot's late game (node tools/balance.mjs chain [days] [seed]): after the win it hires a manager,
// buys The Oasis and then The Grand Meridian as they unlock, and fills each from a simple shopping list,
// placing things wherever they fit in the right room. It checks that the chain goals can be reached.
import { GameState as G, CATALOG, PROPERTY_ID, ROOMS, checkPlacement, placeObject, nextWing } from '../state.js';
import { hire, expandFloor } from '../economy.js';
import { buyProperty, switchTo, lockReason, owned } from '../chain.js';
import { PROPERTY_ORDER } from '../properties.js';

const FLOOR = [['slot_machine', 'main', 8], ['drink_bar', 'main', 2], ['restroom', 'main', 2], ['hire', 'janitor', 2], ['hire', 'guard', 1],
  ['blackjack_table', 'main', 4, 'dealer'], ['cashier_cage', 'main', 1], ['atm', 'main', 1], ['craps_table', 'main', 2, 'dealer'],
  ['hire', 'janitor', 2], ['hire', 'guard', 1], ['roulette_table', 'main', 2, 'dealer'], ['poker_table', 'main', 2, 'dealer'], ['big_wheel', 'main', 1, 'dealer']];
const ROOM_PLAN = {
  oasis: [['ticket_window', 'sportsbook', 4, 'dealer'], ['bet_board', 'sportsbook', 1], ['drink_bar', 'sportsbook', 1],
    ['baccarat_table', 'salon', 3, 'dealer'], ['poker_table', 'salon', 1, 'dealer'], ['cabana', 'pool', 3], ['pool_bar', 'pool', 2], ['lounge_chair', 'pool', 4]],
  meridian: [['front_desk', 'lobby', 2], ['restroom', 'lobby', 1], ['bell_cart', 'lobby', 2], ['dj_booth', 'club', 1, 'entertainer'], ['dance_floor', 'club', 2],
    ['bottle_table', 'club', 2], ['drink_bar', 'club', 2], ['penthouse_baccarat', 'penthouse', 2, 'dealer'], ['baccarat_table', 'penthouse', 2, 'dealer']],
};
const queues = {};
const expand = list => list.flatMap(([a, b, n, staff]) => Array.from({ length: n }, () => [a, b, staff]));

// First spot in the room, back to front, that fits with a tile of space around it.
function spotFor(type, roomId) {
  const r = ROOMS.find(q => q.id === roomId), d = CATALOG[type];
  for (let y = r.y + 1; y + d.h < r.y + r.h; y += d.h + 1) {
    for (let x = r.x + 1; x + d.w < r.x + r.w; x += d.w + 1) {
      if (checkPlacement(type, x, y, 0).valid) return { x, y };
    }
  }
  return null;
}

let switched = false;
export const chainStarted = () => switched;

// Every ten minutes after the win.
export function chainStep() {
  const here = PROPERTY_ID;
  const managed = () => G.staff.some(s => s.role === 'manager');
  const next = PROPERTY_ORDER.find(id => !owned().includes(id));
  if (next && lockReason(next) === '' && G.cash > 300000 + (next === 'oasis' ? 750000 : 3000000)) {
    if (!managed()) { hire('manager'); return; }
    buyProperty(next); switchTo(next); switched = true;
    queues[next] = expand([...FLOOR, ...ROOM_PLAN[next]]);
    return;
  }
  // a bigger floor with a full house makes more mess: keep up with it, as a player would
  if (G.trash.length > 6 && G.staff.filter(st => st.role === 'janitor').length < 14 && G.cash > 50000) hire('janitor');
  const q = queues[here];
  if (!q) return;
  if (!q.length) { if (!managed() && G.cash > 50000) hire('manager'); return; }
  const [a, b, staff] = q[0];
  if (a === 'hire') { if (G.cash > 20000) { hire(b); q.shift(); } return; }
  const room = ROOMS.find(r => r.id === b), idx = ROOMS.indexOf(room);
  if (idx > G.floorLevel) {
    if (G.cash > nextWing().cost + 50000) expandFloor();
    return;
  }
  if (G.cash < CATALOG[a].cost + 30000) return;
  const s = spotFor(a, b);
  if (s && placeObject(a, s.x, s.y, 0) && staff) hire(staff);
  q.shift();
}
