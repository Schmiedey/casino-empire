// The license track: a linear chain of goals with cash rewards, ending in a win.
import { owned, starsOf, lockReason, otherAssets, chainHooks, busyHoursOf, busyCrowd } from './chain.js';
import { PROPERTY_ORDER } from './properties.js';
import { GameState, CATALOG, RESEARCH, hasDealer, earn, fmtMoney } from './state.js';
import { sfx } from './sound.js';

export const WIN_WORTH = 1000000;
const WIN_STARS = 3.5;

export const assetValue = () => GameState.objects.reduce((n, o) => n + CATALOG[o.type].cost * 0.5, 0) + otherAssets(); // what selling everything would raise, other casinos included
export const netWorth = () => GameState.cash + assetValue();

const ownsProp = id => () => (owned().includes(id) ? { pct: 1, text: 'Owned' } : { pct: 0, text: lockReason(id) || 'For sale on the Casinos tab' });
const busyAt = (id, n) => () => ({ pct: owned().includes(id) ? ratio(busyHoursOf(id), n) : 0, text: owned().includes(id) ? `${Math.min(n, busyHoursOf(id))} / ${n} hours · now ${starsOf(id).toFixed(1)}★` : 'Buy it first' });
chainHooks.worth = () => netWorth();
const ratio = (cur, goal) => Math.max(0, Math.min(1, cur / goal));
const worth = goal => () => ({ pct: ratio(netWorth(), goal), text: `${fmtMoney(netWorth())} / ${fmtMoney(goal)}` });
const stars = goal => () => ({ pct: ratio(GameState.reputation, goal), text: `${GameState.reputation.toFixed(1)} / ${goal.toFixed(1)}★` });
const researched = id => () => {
  const r = GameState.research;
  if (r.done[id]) return { pct: 1, text: 'Done' };
  if (r.active?.id === id) return { pct: 1 - r.active.remaining / RESEARCH[id].ticks, text: 'Researching…' };
  return { pct: 0, text: `Needs ${RESEARCH[id].minRep}★ and ${fmtMoney(RESEARCH[id].cost)}` };
};

export const GOALS = [
  { name: 'Open for Business', desc: 'Serve 25 guests', reward: 1000,
    progress: () => ({ pct: ratio(GameState.stats.visits, 25), text: `${GameState.stats.visits} / 25 guests` }) },
  { name: 'Deal Me In', desc: 'Get a dealer running a table game', reward: 2000,
    progress: () => { const on = GameState.objects.some(hasDealer); return { pct: on ? 1 : 0, text: on ? 'Dealing' : 'No staffed table yet' }; } },
  { name: 'Good Word of Mouth', desc: 'Reach a 3.5★ reputation', reward: 3000, license: 'Local Casino License', progress: stars(3.5) },
  { name: 'Six Figures', desc: 'Reach a net worth of $100,000', reward: 5000, progress: worth(100000) },
  { name: 'Packed House', desc: 'Have 40 guests on the floor at once', reward: 5000,
    progress: () => ({ pct: ratio(GameState.guests.length, 40), text: `${GameState.guests.length} / 40 guests` }) },
  { name: 'High Stakes', desc: 'Research High Roller Poker', reward: 10000, license: 'Regional Gaming License', progress: researched('high_roller_poker') },
  { name: 'Half a Million', desc: 'Reach a net worth of $500,000', reward: 25000, progress: worth(500000) },
  { name: 'The Whale Room', desc: 'Research VIP Baccarat', reward: 25000, license: 'International Gaming License', progress: researched('vip_baccarat') },
  { name: 'Casino Empire', desc: `Hold a ${fmtMoney(WIN_WORTH)} net worth and ${WIN_STARS}★ at the same time`, reward: 100000, license: 'Casino Empire', win: true,
    progress: () => ({ pct: Math.min(ratio(netWorth(), WIN_WORTH), ratio(GameState.reputation, WIN_STARS)), text: `${fmtMoney(netWorth())} · ${GameState.reputation.toFixed(1)}★` }) },
  // After the win the game carries on; these are for players who keep building.
  { name: 'A Second Casino', desc: 'Buy The Oasis (Casinos tab, in the office)', reward: 100000, progress: ownsProp('oasis') },
  { name: 'Standing Room Only', desc: 'Have 75 guests on the floor at once', reward: 150000,
    progress: () => ({ pct: ratio(GameState.guests.length, 75), text: `${GameState.guests.length} / 75 guests` }) },
  { name: 'Four Star Oasis', desc: `Log 24 hours at 4.0★ in The Oasis with ${busyCrowd('oasis')}+ guests on the floor`, reward: 200000, license: 'Grand Casino Charter', progress: busyAt('oasis', 24) },
  { name: 'The Grand Meridian', desc: 'Buy The Grand Meridian', reward: 300000, progress: ownsProp('meridian') },
  { name: 'Eight Figures', desc: 'Reach a net worth of $10,000,000', reward: 500000, license: 'Legend of the Strip', progress: worth(10000000) },
  { name: 'Empire of the Desert', desc: 'A $25,000,000 net worth, with all three casinos at 4.0★', reward: 1000000, license: 'King of Las Vegas', progress: () => {
    const low = Math.min(...PROPERTY_ORDER.map(starsOf));
    return { pct: Math.min(ratio(netWorth(), 25e6), ratio(low, 4)), text: `${fmtMoney(netWorth())} · lowest ${low.toFixed(1)}★` };
  } },
];

export const currentGoal = () => GOALS[GameState.goals.index] || null;

export function currentLicense() {
  const earned = GOALS.slice(0, GameState.goals.index).filter(g => g.license);
  return earned.length ? earned[earned.length - 1].license : 'Provisional Permit';
}

const GOAL_GAP = 60; // at least an in-game hour between completions, so each one gets its moment
let lastGoalTick = -GOAL_GAP;

// Only the current goal is checked, so the chain is always worked through in order.
export function checkGoals(notify, onWin) {
  const s = GameState, goal = currentGoal();
  if (!goal || goal.progress().pct < 1 || s.tick - lastGoalTick < GOAL_GAP) return;
  lastGoalTick = s.tick;
  s.goals.index++;
  sfx('goal');
  earn(goal.reward, 'goals');
  if (goal.win) { s.goals.wonDay = s.day; return onWin(); } // the win screen says it all; no toast over it
  notify(`${goal.name} complete: +${fmtMoney(goal.reward)}${goal.license ? `. You earned the ${goal.license}.` : ''}`, 'goal');
}
