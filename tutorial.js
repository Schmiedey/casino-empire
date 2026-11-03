// The opening checklist. Derived from the floor itself, so it needs no saving and old saves just skip what they have.
import { GameState, isGame, hasDealer } from './state.js';

const STEPS = [
  { text: 'Open Games below, pick a Slot Machine, then click the floor to place it.', done: s => s.objects.some(isGame) },
  { text: 'Open Staff and hire a Janitor. Trash costs you stars.', done: s => s.staff.some(m => m.role === 'janitor') },
  { text: 'Guests get thirsty: open Amenities and place a Drink Bar.', done: s => s.objects.some(o => o.type === 'drink_bar') },
  { text: 'Add a Blackjack Table and hire a Dealer to run it.', done: s => s.objects.some(hasDealer) },
];

// The first step still to do, or null once the basics are in place.
export function nextStep() {
  const s = GameState, i = STEPS.findIndex(x => !x.done(s));
  return i < 0 ? null : { text: `Getting started ${i + 1} of ${STEPS.length}: ${STEPS[i].text}`, n: i };
}
