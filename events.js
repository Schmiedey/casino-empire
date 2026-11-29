// Daily rhythm: the crowd curve over 24 hours, plus random events that shake up a day.
import { GameState, isGame, earn, fmtMoney, diff } from './state.js';
import { netWorth } from './goals.js';
import { rivalName } from './rival.js';
import { dailyMod } from './daily.js';

export const eventHooks = { fire: () => {} }; // wired up by economy.js (importing it here would be circular)

// Arrival multiplier by hour; it averages about 1 across a full day.
const CROWD = [
  { to: 3, mult: 1.3, label: 'Late night' },
  { to: 9, mult: 0.35, label: 'Dead hours' },
  { to: 12, mult: 0.6, label: 'Quiet morning' },
  { to: 18, mult: 1, label: 'Steady' },
  { to: 24, mult: 1.75, label: 'Evening rush' },
];

const EVENT_CHANCE = 0.05, BUSY_EVENT_CHANCE = 0.08; // per in-game hour; the casino draws more attention once it has a name
const INSPECTOR_FINE = 1000, INSPECTOR_TRASH = 6;
const BASE_CHEATER_RATE = 0.04;

const nudgeRep = d => { GameState.reputation = Math.max(0, Math.min(5, GameState.reputation + d)); };

function inspector() {
  if (GameState.trash.length >= INSPECTOR_TRASH) {
    const fine = Math.round(Math.max(INSPECTOR_FINE, netWorth() * 0.01)); // a big casino has more to lose
    earn(-fine, 'fines');
    nudgeRep(-0.25);
    return `Health inspector found a filthy floor: ${fmtMoney(fine)} fine and lost stars`;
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

// A rival casino tempts one of your people away; a training program keeps most of them loyal.
function poach() {
  const staff = GameState.staff;
  if (staff.length < 2) return null;
  const who = staff[Math.floor(Math.random() * staff.length)];
  if (GameState.research.done.staff_training && Math.random() < 0.6) return `${rivalName()} tried to poach your ${who.role}, but staff training kept them loyal`;
  GameState.stats.poached = (GameState.stats.poached || 0) + 1;
  GameState.stats.peakStaff = staff.length;
  eventHooks.fire(who);
  return `${rivalName()} poached one of your ${who.role}s. Hire a replacement from the Staff chip`;
}

export const EVENTS = {
  cheaters: { name: 'Card sharps in town', hours: 3, cheaters: 0.3, blurb: 'a crooked crowd is working the floor. Guards catch them' },
  convention: { name: 'Convention in town', hours: 4, crowd: 1.6, blurb: 'extra guests pouring in' },
  payday: { name: 'Payday weekend', hours: 6, cash: 1.5, blurb: 'guests arrive with 50% more cash' },
  storm: { name: 'Storm warning', hours: 4, crowd: 0.5, blurb: 'few guests braving the weather' },
  inspector: { run: inspector },
  critic: { run: critic },
  poach: { run: poach },
};

export const crowdSlot = () => CROWD.find(c => GameState.timeOfDay / 60 < c.to);
export const eventNow = () => (GameState.event ? EVENTS[GameState.event.id] : null);
// 3 AM to noon: the dead hours and the quiet morning, which the player can skip (main.js skipQuiet).
export const quietHours = () => { const h = GameState.timeOfDay / 60; return h >= 3 && h < 12; };
export const crowdNow = () => crowdSlot().mult * (eventNow()?.crowd ?? 1);
export const cheaterRate = () => (eventNow()?.cheaters ?? BASE_CHEATER_RATE) * (dailyMod('shady') ? 3 : 1);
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
  if (!s.objects.some(isGame) || Math.random() >= (s.goals.index >= 3 ? BUSY_EVENT_CHANCE : EVENT_CHANCE) * diff().events) return null;
  const ids = Object.keys(EVENTS), id = ids[Math.floor(Math.random() * ids.length)], e = EVENTS[id];
  if (e.run) return e.run();
  s.event = { id, hoursLeft: e.hours };
  return `${e.name}: ${e.blurb}`;
}
