// Daily rhythm: the crowd curve over 24 hours, plus random events that shake up a day.
import { GameState, isGame, earn, fmtMoney } from './state.js';

// Arrival multiplier by hour; it averages about 1 across a full day.
const CROWD = [
  { to: 3, mult: 1.3, label: 'Late night' },
  { to: 9, mult: 0.35, label: 'Dead hours' },
  { to: 12, mult: 0.6, label: 'Quiet morning' },
  { to: 18, mult: 1, label: 'Steady' },
  { to: 24, mult: 1.75, label: 'Evening rush' },
];

const EVENT_CHANCE = 0.05; // per in-game hour, roughly one event a day
const INSPECTOR_FINE = 1000, INSPECTOR_TRASH = 6;

const nudgeRep = d => { GameState.reputation = Math.max(0, Math.min(5, GameState.reputation + d)); };

function inspector() {
  if (GameState.trash.length >= INSPECTOR_TRASH) {
    earn(-INSPECTOR_FINE, 'fines');
    nudgeRep(-0.25);
    return `Health inspector found a filthy floor: ${fmtMoney(INSPECTOR_FINE)} fine and lost stars`;
  }
  nudgeRep(0.1);
  return 'Health inspector approved of your clean floor: stars up';
}

function critic() {
  const guests = GameState.guests;
  if (!guests.length) return null;
  const mood = guests.reduce((n, g) => n + g.happiness, 0) / guests.length;
  if (mood >= 70) { nudgeRep(0.2); return 'A travel critic loved the atmosphere: stars up'; }
  if (mood < 50) { nudgeRep(-0.3); return 'A travel critic saw miserable guests: stars down'; }
  return 'A travel critic stopped by and shrugged: no change';
}

export const EVENTS = {
  convention: { name: 'Convention in town', hours: 4, crowd: 1.6, blurb: 'extra guests pouring in' },
  payday: { name: 'Payday weekend', hours: 6, cash: 1.5, blurb: 'guests arrive with 50% more cash' },
  storm: { name: 'Storm warning', hours: 4, crowd: 0.5, blurb: 'few guests braving the weather' },
  inspector: { run: inspector },
  critic: { run: critic },
};

export const crowdSlot = () => CROWD.find(c => GameState.timeOfDay / 60 < c.to);
export const eventNow = () => (GameState.event ? EVENTS[GameState.event.id] : null);
export const crowdNow = () => crowdSlot().mult * (eventNow()?.crowd ?? 1);
export const guestCashMult = () => eventNow()?.cash ?? 1;

// Called once per in-game hour. Returns a message for the player, if any.
export function rollEvents() {
  const s = GameState;
  if (s.event) {
    if (--s.event.hoursLeft > 0) return null;
    const { name } = eventNow();
    s.event = null;
    return `${name} is over`;
  }
  if (!s.objects.some(isGame) || Math.random() >= EVENT_CHANCE) return null;
  const ids = Object.keys(EVENTS), id = ids[Math.floor(Math.random() * ids.length)], e = EVENTS[id];
  if (e.run) return e.run();
  s.event = { id, hoursLeft: e.hours };
  return `${e.name}: ${e.blurb}`;
}
