// Owning more than one casino. The bankroll, research, stats and goals are shared; each casino keeps its
// own floor, staff, rooms, stars and stage act. Only the casino on screen is simulated in full. The others
// earn their recent average each hour: 60% of it without a General Manager, 90% with one, and their
// stars drift toward 3.0 unless a manager keeps them.
import { GameState, CATALOG, PROPERTY_ID, savedType, ENTRANCE, useProperty, restoreObject, earn, fmtMoney } from './state.js';
import { PROPERTIES, PROPERTY_ORDER } from './properties.js';

const TRAIL = 24;               // hours of history a casino's average is taken over
const GM_RATE = 0.9, NO_GM_RATE = 0.6;
const PROPERTY_RESALE = 0.5;    // what a casino itself counts for in net worth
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
    floorLevel: s.floorLevel, act: s.act, jackpotPool: s.jackpotPool, trail: prev.trail || [],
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
  if (u.stars && starsOf(u.owns) < u.stars) return u.text;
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
const avg = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
export const hourlyOf = id => avg(chain().props[id]?.trail || []); // average net an hour, from its last day on screen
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
  if (last) here.trail = [...(here.trail || []), last.income - last.expense - (last.kinds.chain || 0)].slice(-TRAIL); // its own takings only
  let total = 0;
  for (const id of owned()) {
    if (id === PROPERTY_ID) continue;
    const p = c.props[id], gm = managed(p);
    const net = avg(p.trail || []) * (gm ? GM_RATE : NO_GM_RATE);
    if (net) { earn(Math.round(net), 'chain'); total += net; }
    if (!gm) p.reputation += (3 - p.reputation) * 0.01; // nobody minding the store
  }
  if (Math.floor(GameState.timeOfDay / 60) === 6 && owned().length > 1 && total) say(`Your other casinos are making about ${fmtMoney(total)} an hour.`, total > 0 ? 'good' : 'bad');
}
