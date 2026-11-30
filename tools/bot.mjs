// The build-order bot, shared by the headless balance runs (balance.mjs) and the browser soak test (soak.js).
// Keep its calls in the same order from build to build, so seeded balance runs can be compared. The order last changed
// when the middle tier (Three Card Poker, Pai Gow) went in; runs from before that differ seed for seed.
import { bookAct } from '../roomitems.js';
import { GameState as G, CATALOG, RESEARCH, placeObject, checkPlacement, isUnlocked, nextWing } from '../state.js';
import { hire, startResearch, expandFloor } from '../economy.js';

export const row = (t, y, n, x0, dx) => Array.from({ length: n }, (_, i) => [t, x0 + i * dx, y]);
export const hires = (role, n) => Array.from({ length: n }, () => ['hire', role]);
const dealt = (t, x, y) => [[t, x, y, 'staffed'], ['hire', 'dealer']]; // flagged: while the table's room is closed, its dealer waits too
// Laid out for the room plan: main floor first, then the Gold Room, Velvet Lounge and Showroom.
export const BOT_ORDER = [...row('slot_machine', 14, 6, 1, 2), ['drink_bar', 15, 14], ['restroom', 19, 14], ...hires('janitor', 1), ...hires('guard', 1), ['atm', 22, 14],
  ...dealt('blackjack_table', 2, 17), ['cashier_cage', 21, 19], ...dealt('blackjack_table', 6, 17),
  ...dealt('three_card_table', 10, 17), // the middle tier starts as soon as it is researched: the best table the main floor can hold
  ...dealt('blackjack_table', 14, 17), ...dealt('blackjack_table', 18, 17),
  ['drink_bar', 8, 20], ['restroom', 2, 21], ...hires('janitor', 3), ...hires('guard', 1), ['drink_bar', 15, 21], ['restroom', 18, 21],
  ...dealt('three_card_table', 5, 20), ...dealt('pai_gow_table', 12, 12), ...dealt('pai_gow_table', 22, 16),
  ['drink_bar', 2, 8], ['restroom', 8, 8],
  ...dealt('poker_table', 14, 2), ...dealt('poker_table', 17, 2), ...dealt('poker_table', 20, 2), ...dealt('poker_table', 14, 6),
  ...dealt('baccarat_table', 17, 6), ...dealt('baccarat_table', 20, 6), ...dealt('baccarat_table', 2, 3), ...dealt('baccarat_table', 7, 3),
  // room items (roomitems.js)
  ['cigar_bar', 21, 10], ['champagne_tower', 13, 10], ['piano_bar', 1, 6, 'staffed'], ['hire', 'entertainer'], ['theatre_seats', 4, 2], ['theatre_seats', 10, 2]];

export function makeBot(order = BOT_ORDER) {
  const queue = [...order];
  const hired = {}; // roles bought so far, so the bot can replace anyone a rival poaches

  function rehire() {
    for (const role in hired) while (G.staff.filter(st => st.role === role).length < hired[role] && G.cash >= 1500) hire(role);
  }

  function buyNext() {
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

  // The stage act and research, bought as soon as the bankroll allows.
  function extras() {
    if (!G.act && G.floorLevel >= 3 && G.cash > 60000) bookAct('comedian');
    if (!G.research.active) {
      const next = ['marketing', 'three_card', 'pai_gow', 'high_roller_poker', 'vip_baccarat'].find(id => !G.research.done[id] && G.reputation >= RESEARCH[id].minRep && G.cash > RESEARCH[id].cost + 5000);
      if (next) startResearch(next);
    }
  }

  return { buyNext, rehire, extras };
}
