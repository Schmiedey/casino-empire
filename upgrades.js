// Extra ways to spend money: timed promotions, table renovations and the effects of the late research perks.
import { visitorArrivals } from './visitors.js';
import { rivalMoveWhales } from './rivalmoves.js';
import { callArrivals, callWhales, callWealth } from './calls.js';
import { GameState, CATALOG, earn, fmtMoney, diff } from './state.js';
import { storyArrivals, storyWhales } from './story.js';
import { rivalArrivals } from './rival.js';
import { roomArrivals } from './rooms.js';

export const PROMOS = {
  radio: { name: 'Radio Spot', cost: 2500, hours: 12, arrivals: 1.3, whales: 1, blurb: '+30% guest arrivals for 12 hours' },
  billboard: { name: 'Strip Billboard', cost: 9000, hours: 24, arrivals: 1.6, whales: 1, blurb: '+60% guest arrivals for a day' },
  headliner: { name: 'Headline Act', cost: 35000, hours: 12, arrivals: 2, whales: 2, blurb: 'Double arrivals and double the whales for 12 hours' },
};

export const RENOVATE_MAX = 3;
const APPEAL_PER_LEVEL = 0.1; // each renovation makes a game this much more attractive

const done = id => !!GameState.research.done[id];
const promo = () => (GameState.promo ? PROMOS[GameState.promo.id] : null);

// Multipliers other systems read.
export const arrivalMult = () => (done('neon_sign') ? 1.25 : 1) * (promo()?.arrivals ?? 1) * storyArrivals() * rivalArrivals() * roomArrivals() * callArrivals() * visitorArrivals();
export const whaleMult = () => (promo()?.whales ?? 1) * storyWhales() * callWhales() * rivalMoveWhales();
export const wealthMult = () => (done('valet') ? 1.15 : 1) * callWealth();
export const decorMult = obj => (done('plush_carpet') ? 1.1 : 1) * (1 + APPEAL_PER_LEVEL * (obj.level || 0));

export function buyPromo(id) {
  const p = PROMOS[id], cost = p.cost * diff().costs;
  if (GameState.promo) return { ok: false, reason: 'A promotion is already running' };
  if (GameState.cash < cost) return { ok: false, reason: 'Not enough cash' };
  earn(-cost, 'marketing');
  GameState.promo = { id, hoursLeft: p.hours };
  return { ok: true };
}

// Called once per in-game hour.
export function promoHour(notify) {
  const pr = GameState.promo;
  if (pr && --pr.hoursLeft <= 0) { notify(`${PROMOS[pr.id].name} has ended`); GameState.promo = null; }
}

export const renovateCost = o => Math.round(CATALOG[o.type].cost * 0.5 * ((o.level || 0) + 1) * diff().costs);
export const canRenovate = o => !!CATALOG[o.type].bet && (o.level || 0) < RENOVATE_MAX;

export function renovate(o) {
  if (!canRenovate(o)) return { ok: false, reason: 'Fully renovated' };
  const cost = renovateCost(o);
  if (GameState.cash < cost) return { ok: false, reason: `Needs ${fmtMoney(cost)}` };
  earn(-cost, 'capex');
  o.level = (o.level || 0) + 1;
  return { ok: true, cost };
}
