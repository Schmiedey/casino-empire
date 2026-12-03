// Money and management: hiring, wages, upkeep, staffing alerts, research and bankruptcy.
import { visitorsHour } from './visitors.js';
import { rivalMovesHour } from './rivalmoves.js';
import { callsHour, callsTick } from './calls.js';
import { promoHour } from './upgrades.js';
import { storyHour, storyWageMult } from './story.js';
import { rivalHour } from './rival.js';
import { nightly } from './nightly.js';
import { heistHour } from './heist.js';
import { roomsHour } from './rooms.js';
import { dailyHour } from './daily.js';
import { checkTrophies } from './trophies.js';
import { actHour, roomItemsTick, raceHour } from './roomitems.js';
import { chainHour, chainHooks } from './chain.js';
import { GameState, CATALOG, STAFF_TYPES, RESEARCH, TICKS_PER_HOUR, nextWing, earn, closeHour, isGame, hasDealer, fmtMoney, diff, postRole } from './state.js';
import { Staff, packStaff, unpackStaff, dispatchJanitors } from './staff.js';
import { rollEvents, eventHooks } from './events.js';
import { checkGoals, assetValue } from './goals.js';
import { seasonTick } from './season.js';

export const hooks = { notify: () => {}, bankrupt: () => {}, win: () => {} }; // wired up by main.js

export const wageOf = role => STAFF_TYPES[role].wage * (GameState.research.done.staff_training ? 0.85 : 1) * diff().costs * storyWageMult();

chainHooks.makeStaff = unpackStaff;
chainHooks.packStaff = packStaff;

export function hire(role) {
  const t = STAFF_TYPES[role];
  if (t.unique && GameState.staff.some(s => s.role === role)) return { ok: false, reason: `This casino already has a ${t.name.toLowerCase()}` };
  if (GameState.cash < t.hire) return { ok: false, reason: 'Not enough cash' };
  earn(-t.hire, 'capex');
  GameState.staff.push(new Staff(role));
  return { ok: true };
}

export function expandFloor() {
  const wing = nextWing();
  if (!wing) return { ok: false, reason: 'The whole floor is open' };
  if (GameState.cash < wing.cost) return { ok: false, reason: 'Not enough cash' };
  earn(-wing.cost, 'capex');
  GameState.floorLevel++;
  return { ok: true };
}

export function fire(staff) {
  staff.unassign();
  if (staff.job) staff.job.claimed = false;
  if (staff.chase) staff.chase = null;
  GameState.staff.splice(GameState.staff.indexOf(staff), 1);
}
eventHooks.fire = fire;

function assignDealers() {
  const open = GameState.objects.filter(o => CATALOG[o.type].requiresDealer && !o.dealer);
  for (const d of GameState.staff) {
    const tables = open.filter(o => postRole(o) === d.role && !o.dealer);
    if (d.table || !tables.length) continue;
    tables.sort((a, b) => Math.hypot(a.x - d.x, a.y - d.y) - Math.hypot(b.x - d.x, b.y - d.y));
    const t = tables.shift();
    t.dealer = d; d.table = t;
    d.goToPost();
  }
}

export function tickEconomy() {
  const s = GameState;
  assignDealers();
  s.alerts = s.objects
    .filter(o => CATALOG[o.type].requiresDealer && !o.dealer)
    .map(o => ({ obj: o, text: `${CATALOG[o.type].name} has no ${postRole(o)}` }));
  dispatchJanitors();
  for (const st of s.staff) st.tickSim();
  roomItemsTick();
  callsTick();
  seasonTick(); // Season mode only (season.js)

  const r = s.research;
  if (r.active && --r.active.remaining <= 0) {
    r.done[r.active.id] = true;
    hooks.notify(`Research complete: ${RESEARCH[r.active.id].name}`);
    r.active = null;
  }
  s.stats.peak = Math.max(s.stats.peak || 0, s.guests.length);
  if (!GameState.season) checkGoals(hooks.notify, hooks.win); // a season has its own goal: the bank
}

// Called once per in-game hour: pays upkeep and wages, closes the ledger hour.
export function hourly() {
  const s = GameState;
  const upkeep = s.objects.reduce((n, o) => n + (CATALOG[o.type].upkeep || 0), 0) * diff().costs;
  const wages = s.staff.reduce((n, st) => n + wageOf(st.role), 0);
  if (upkeep) earn(-upkeep, 'upkeep');
  if (wages) earn(-wages, 'wages');
  const news = rollEvents();
  if (news) hooks.notify(news);
  promoHour(hooks.notify);
  storyHour();
  rivalHour(hooks.notify);
  heistHour();
  roomsHour(hooks.notify);
  actHour(hooks.notify);
  callsHour();
  visitorsHour();
  rivalMovesHour();
  raceHour(hooks.notify);
  dailyHour();
  checkTrophies();
  nightly();
  closeHour();
  chainHour(hooks.notify);
  if (s.cash >= 0 || s.bankrupt) return;
  const limit = creditLimit();
  if (s.cash <= -limit) { s.bankrupt = true; s.tickSpeed = 0; hooks.bankrupt(); }
  else hooks.notify(`Overdrawn: you go bankrupt at ${fmtMoney(-limit)}. Sell something or lower your bets.`, 'bad');
}

// The bank extends more credit as the casino's assets grow.
export const creditLimit = () => 5000 + assetValue() * diff().credit;

export function startResearch(id) {
  const r = GameState.research, p = RESEARCH[id];
  if (r.done[id]) return { ok: false, reason: 'Already researched' };
  if (r.active) return { ok: false, reason: 'Another project is running' };
  if (GameState.reputation < p.minRep) return { ok: false, reason: `Needs ${p.minRep}★ reputation` };
  if (GameState.cash < p.cost) return { ok: false, reason: 'Not enough cash' };
  earn(-p.cost, 'capex');
  r.active = { id, remaining: p.ticks };
  return { ok: true };
}

export function dealerStatus(obj) {
  if (!CATALOG[obj.type].requiresDealer) return null;
  const who = postRole(obj) === 'dealer' ? 'dealer' : 'entertainer';
  return hasDealer(obj) ? 'Staffed' : obj.dealer ? `${who[0].toUpperCase() + who.slice(1)} on the way` : `No ${who}`;
}

// Rough profit per in-game hour if every seat is busy; shown in the game inspector.
export function projectedHourly(obj) {
  if (!isGame(obj)) return 0;
  const d = CATALOG[obj.type];
  const roundsPerHour = TICKS_PER_HOUR / d.playTicks;
  return roundsPerHour * (d.capacity ?? 1) * (obj.bet ?? d.bet) * (obj.houseEdge ?? d.houseEdge);
}
