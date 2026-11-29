// Floor layout: where a game sits changes how well it draws. Read by appealOf (entities.js)
// and listed in the inspector so the player can see why a spot works.
import { GameState, CATALOG, ENTRANCE, isGame } from './state.js';
import { roomNote } from './rooms.js';

const SLOTS = new Set(['slot_machine', 'diamond_slot']);
const centre = o => ({ x: o.x + o.w / 2, y: o.y + o.h / 2 });
const dist = (a, b) => { const p = centre(a), q = centre(b); return Math.hypot(p.x - q.x, p.y - q.y); };
const near = (obj, test, r) => GameState.objects.some(o => o !== obj && test(o) && dist(obj, o) <= r);

export function layoutOf(obj) {
  const notes = [];
  let m = 1;
  if (!isGame(obj)) return { mult: 1, notes };
  const def = CATALOG[obj.type], table = !!def.requiresDealer;
  if (table && near(obj, o => o.type === 'drink_bar', 5)) { m *= 1.12; notes.push(['Bar close by', 12]); }
  if (SLOTS.has(obj.type) && Math.hypot(centre(obj).x - ENTRANCE.x, centre(obj).y - ENTRANCE.y) <= 6) { m *= 1.12; notes.push(['Near the door', 12]); }
  if (def.bet >= 500 && !near(obj, o => SLOTS.has(o.type), 4)) { m *= 1.1; notes.push(['Quiet high-limit corner', 10]); }
  if (near(obj, o => o.type === 'restroom', 2.5)) { m *= 0.9; notes.push(['Next to the restroom', -10]); }
  const rn = roomNote(obj);
  if (rn) { m *= 1 + rn[1] / 100; notes.push([rn[0], rn[1]]); }
  const crowd = GameState.objects.filter(o => o !== obj && isGame(o) && dist(obj, o) <= 2.6).length;
  if (crowd > 3) { const cut = Math.min(20, (crowd - 3) * 4); m *= 1 - cut / 100; notes.push(['Cramped', -cut]); }
  return { mult: m, notes };
}
