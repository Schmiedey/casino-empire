// What each room is for, once it is open. Read by layout.js (appeal), entities.js (lounge
// comfort) and upgrades.js (the late show's crowd).
import { themeLikes } from './themes.js';
import { GameState, ROOMS, roomAt, roomOpen } from './state.js';
import { actMult } from './roomitems.js';

const room = id => ROOMS.find(r => r.id === id);
const roomOf = o => roomAt(o.x, o.y);

export const SHOW_FROM = 20, SHOW_TO = 23; // the late show, 8 PM to 11 PM
export const showOn = () => roomOpen(room('showroom')) && (h => h >= SHOW_FROM && h < SHOW_TO)(Math.floor(GameState.timeOfDay / 60));

// Appeal from the room a game stands in, for a given guest (or for anyone, if g is null).
export function roomAppeal(obj, g) {
  const base = roomOf(obj)?.highLimit ? (g && (g.whale || g.leader || g.persona === 'sharp') ? 1.6 : 1.1) : 1;
  return base * themeLikes(obj, g); // a themed room draws its own crowd
}
export const roomNote = obj => (roomOf(obj)?.highLimit ? [roomOf(obj).name, 10] : null);

// Extra happiness from using an amenity in a comfortable room (the Velvet Lounge, a pool deck, a hotel lobby).
export const loungeComfort = obj => (roomOf(obj)?.comfort ? 8 : 0);

// The late show pulls a crowd in off the Strip.
export const roomArrivals = () => (showOn() ? actMult() : 1); // the booked act sets the size of the crowd

// Once an in-game hour (economy.hourly): announce the show.
export function roomsHour(say) {
  if (!roomOpen(room('showroom'))) return;
  const h = Math.floor(GameState.timeOfDay / 60);
  if (h === SHOW_FROM) say('The late show is starting in the Showroom. The Strip is pouring in.', 'good');
  if (h === SHOW_TO) say('The late show lets out. Showgoers drift onto the floor.', '');
}
