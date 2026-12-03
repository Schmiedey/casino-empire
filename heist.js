// Heists: once in a while, late at night, a crew of three hits the cashier cage.
// They walk in, work the cage for a few minutes, then run for the door with a share each.
// Guards chase them like cheaters: catch one before they grab the cash and nothing is lost,
// catch one on the way out and most of their share comes back. Only runs with a screen
// attached (heistHooks.on), like the story beats, so the balance sweep is unaffected.
import { GameState, ENTRANCE, earn, fmtMoney, addPopup } from './state.js';
import { findPath, toNodes } from './pathfinding.js';
import { announce } from './fx.js';
import { sfx } from './sound.js';
import { chatter } from './chatter.js';

export const heistHooks = { on: false, notify: () => {}, makeGuest: null }; // set by main.js
const CREW = 3, ROB_TICKS = 18, MIN_DAY = 8, GAP_DAYS = 5, CHANCE = 0.12;

// Once an in-game hour (economy.hourly).
export function heistHour() {
  const s = GameState, hr = Math.floor(s.timeOfDay / 60);
  if (!heistHooks.on || s.season || s.bankrupt || s.day < MIN_DAY || hr < 1 || hr > 4) return;
  if (s.day - (s.stats.lastHeist || 0) < GAP_DAYS || Math.random() > CHANCE) return;
  startHeist();
}

export function startHeist() {
  const s = GameState, cage = s.objects.find(o => o.type === 'cashier_cage');
  if (!cage || s.cash <= 0 || !heistHooks.makeGuest) return false;
  s.stats.lastHeist = s.day;
  s.stats.heists = (s.stats.heists || 0) + 1;
  const share = Math.round(Math.min(40000, Math.max(3000, s.cash * 0.06)) / CREW);
  for (let i = 0; i < CREW; i++) {
    const g = heistHooks.makeGuest({ cheater: true });
    Object.assign(g, { robber: true, heist: 'in', share, cash: 0, initialCash: 0, stolen: 0, stay: 9999, timer: ROB_TICKS + i * 2 });
    g.sprite = 'cheater';
    s.guests.push(g);
    if (!g.goTo(cage, 'heist')) g.heist = 'rob';
  }
  announce('HEIST', 'Robbers are hitting the cashier cage');
  sfx('siren');
  heistHooks.notify(`A crew is robbing the cashier cage! Guards catch robbers like cheaters. ${s.staff.some(st => st.role === 'guard') ? '' : 'You have no guards.'}`, 'bad');
  chatter('Three men in raincoats just walked up to the cashier cage. This looks bad.', 'bad');
  return true;
}

// Called from Guest.tickSim for robbers; true means the robber handled its own tick.
export function heistTick(g) {
  if (!g.cheater) { g.heist = null; return false; } // caught: the guard's code walks them out
  if (g.heist === 'in') { if (!g.path.length) g.heist = 'rob'; return true; }
  if (g.heist === 'rob') {
    if (g.timer % 6 === 0) g.say('Hands up!', 'bad', 1.5);
    if (--g.timer > 0) return true;
    earn(-g.share, 'theft');
    g.stolen = g.share;
    addPopup(g.x, g.y, `-${fmtMoney(g.share)}`, '#ff9d8c');
    g.say('Go, go, go!', 'bad', 2);
    g.release();
    const path = findPath(g.tx, g.ty, [ENTRANCE]);
    g.path = path ? toNodes(path) : [];
    g.heist = 'out'; g.intent = 'heist';
    return true;
  }
  if (g.heist === 'out' && !g.path.length) {
    GameState.stats.robbed = (GameState.stats.robbed || 0) + g.stolen;
    chatter(`A robber got away with ${fmtMoney(g.stolen)}. More guards near the cage next time.`, 'bad');
    g.heist = null;
    g.finish();
  }
  return true;
}
