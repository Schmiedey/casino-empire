// Owning more than one casino. The bankroll, research, stats and goals are shared; each casino keeps its
// own floor, staff, rooms, stars and stage act. Only the casino on screen is simulated in full. The others
// earn the average of their last three days on screen each hour (what the floor made by running, never
// below nothing): 60% of it without a General Manager, 90% with one, and their stars drift toward 3.0
// unless a manager keeps them.
import { GameState, CATALOG, PROPERTY_ID, CROWD, savedType, ENTRANCE, useProperty, restoreObject, earn, fmtMoney } from './state.js';
import { PROPERTIES, PROPERTY_ORDER } from './properties.js';

const TRAIL = 72;               // hours of history a casino's average is taken over: whole days, so every hour of the crowd curve counts equally
const TRAIL_MIN = 24;           // a shorter stay is averaged over a full day, so a lucky afternoon cannot be frozen as the rate
// What a floor makes by running: the games' expected win (bet x house edge, recorded as theoWin in
// state.js; real results from a few days of $1,000 hands are mostly luck) and the money that really moved
// for drinks, room sales, tips, upkeep and wages. Goal rewards, loans, fines, story and promotion money,
// comps, convention fees, heists and the boss's own bets are left out: each happens once, and an average
// that caught one would pay it (or charge it) again every hour the casino is off screen.
const RUNNING = ['drinks', 'tips', 'fees', 'tickets', 'dining', 'rentals', 'hotel', 'bottles', 'security', 'upkeep', 'wages', 'show'];
export const operatingNet = h => (h.theo ?? (h.kinds.game || 0) + (h.kinds.payout || 0)) + RUNNING.reduce((n, k) => n + (h.kinds[k] || 0), 0); // hours from older saves have no theo
const GM_RATE = 0.9, NO_GM_RATE = 0.6;
const PROPERTY_RESALE = 0.5;    // what a casino itself counts for in net worth
// A casino's rating is proven by busy hours: hours on screen that end at 4.0 stars or better with at least half
// the building's own crowd on the floor. A new, nearly empty casino spikes past 4.0 within a day of opening
// (few guests, no queues, no litter), so the rating alone proved nothing.
const PROOF_STARS = 4, PROOF_CROWD = 40;
export const busyCrowd = id => PROOF_CROWD * (PROPERTIES[id].crowd || 1);
export const busyHoursOf = id => chain().props[id]?.busy4 || 0;
// onSwitch is set by main.js (refit the camera, load the bake); makeStaff by economy.js, so this file
// needn't import staff.js (that would close an import cycle through entities.js).
export const chainHooks = { onSwitch: () => {}, makeStaff: null, worth: () => GameState.cash };

export const packObject = o => ({ type: o.type, x: o.x, y: o.y, rot: o.rot, bet: o.bet, houseEdge: o.houseEdge, profit: o.profit, rounds: o.rounds, level: o.level });

export function chain() {
  return (GameState.chain ||= { active: 'empire', props: {} });
}
export const owned = () => PROPERTY_ORDER.filter(id => id === 'empire' || chain().props[id]);
export const ownsMany = () => owned().length > 1;
export const hasManager = () => GameState.staff.some(s => s.role === 'manager');

// The casino on screen, as stored for when it is not.
function pack() {
  const s = GameState, prev = chain().props[PROPERTY_ID] || {};
  return {
    objects: s.objects.map(packObject), staff: s.staff.map(chainHooks.packStaff), reputation: s.reputation, themes: s.themes || {},
    floorLevel: s.floorLevel, act: s.act, jackpotPool: s.jackpotPool, trail: prev.trail || [], busy4: prev.busy4 || 0,
  };
}

function unpack(p) {
  const s = GameState;
  s.objects = []; s.guests = []; s.staff = []; s.trash = []; s.popups = []; s.alerts = [];
  s.selectedObject = null; s.selectedGuest = null; s.selectedTool = null; s.moving = null;
  s.reputation = p.reputation ?? 3; s.floorLevel = p.floorLevel || 0; s.act = p.act || null; s.jackpotPool = p.jackpotPool || 0; s.themes = p.themes || {};
  for (const d of p.objects || []) if (CATALOG[savedType(d)]) restoreObject(d);
  for (const d of p.staff || []) s.staff.push(chainHooks.makeStaff(d));
  if (s.boss) Object.assign(s.boss, { x: ENTRANCE.x + 0.5, y: ENTRANCE.y + 0.5, path: [] });
}

export function switchTo(id) {
  if (id === PROPERTY_ID || !owned().includes(id)) return false;
  const c = chain();
  c.props[PROPERTY_ID] = pack();
  useProperty(id);
  unpack(c.props[id]);
  c.active = id;
  chainHooks.onSwitch(id);
  return true;
}

// Can this casino be bought yet? Returns '' if so, else what is still needed.
export function lockReason(id) {
  const p = PROPERTIES[id], u = p.unlock || {};
  if (chain().props[id] || id === 'empire') return 'Owned';
  if (u.goal === 'win' && !GameState.goals.wonDay) return u.text;
  if (u.owns && !chain().props[u.owns]) return u.text;
  if (u.busy && busyHoursOf(u.owns) < u.busy) return u.text;
  if (u.worth && chainWorth() < u.worth) return u.text;
  if (GameState.cash < p.cost) return `${fmtMoney(p.cost)} needed`;
  return '';
}

export function buyProperty(id) {
  const why = lockReason(id);
  if (why) return { ok: false, reason: why };
  earn(-PROPERTIES[id].cost, 'capex');
  chain().props[id] = { objects: [], staff: [], reputation: 3, floorLevel: 0, act: null, jackpotPool: 0, trail: [] };
  return { ok: true };
}

export const starsOf = id => (id === PROPERTY_ID ? GameState.reputation : chain().props[id]?.reputation ?? 0);
// Average operating net an hour over its last days on screen. Never negative: a manager closes tables
// sooner than run them at a loss, and a bad stretch caught in the window would otherwise be charged for ever.
const rateOf = p => { const t = p?.trail || []; return Math.max(0, t.reduce((x, y) => x + y, 0) / Math.max(t.length, TRAIL_MIN)); };
export const hourlyOf = id => rateOf(chain().props[id]);
const managed = p => (p.staff || []).some(d => (d.role || d) === 'manager');

// What the other casinos' floors and the buildings themselves would sell for.
export function otherAssets() {
  let n = 0;
  for (const id of owned()) {
    if (id !== 'empire') n += PROPERTIES[id].cost * PROPERTY_RESALE;
    if (id === PROPERTY_ID) continue;
    for (const o of chain().props[id]?.objects || []) n += (CATALOG[o.type]?.cost || 0) * 0.5;
  }
  return n;
}
const chainWorth = () => chainHooks.worth();

// Once an in-game hour, after the ledger closes: log the casino on screen, pay out the others.
export function chainHour(say) {
  if (!GameState.chain) return;
  const c = chain(), last = GameState.ledger.hours[GameState.ledger.hours.length - 1];
  const here = (c.props[PROPERTY_ID] ||= pack());
  if (last) here.trail = [...(here.trail || []), operatingNet(last)].slice(-TRAIL); // its own takings only
  if (GameState.reputation >= PROOF_STARS && GameState.guests.length >= PROOF_CROWD * CROWD) here.busy4 = (here.busy4 || 0) + 1;
  let total = 0;
  for (const id of owned()) {
    if (id === PROPERTY_ID) continue;
    const p = c.props[id], gm = managed(p);
    const net = rateOf(p) * (gm ? GM_RATE : NO_GM_RATE);
    if (net) { earn(Math.round(net), 'chain'); total += net; }
    if (!gm) p.reputation += (3 - p.reputation) * 0.01; // nobody minding the store
  }
  if (Math.floor(GameState.timeOfDay / 60) === 6 && owned().length > 1 && total) say(`Your other casinos are making about ${fmtMoney(total)} an hour.`, total > 0 ? 'good' : 'bad');
}
