// Jackpots on the slots and the high-roller (whale) experience: entourage, VIP lounge, comps.
import { GameState, CATALOG, earn, theoWin, fmtMoney, addPopup, objectAt } from './state.js';
import { announce, jackpotBurst, fireworks } from './fx.js';
import { chatter } from './chatter.js';
import { sfx } from './sound.js';

export const vipHooks = { notify: () => {} }; // wired up by main.js (importing economy.js here would be circular)
let lastFanfare = -1e9;
const JP_CHANCE = 0.004, JP_CUT = 0.05, JP_MIN_BETS = 12; // chance per slot win; share of each slot loss; floor in bets
const LOUNGE_RANGE = 7;
const isSlot = o => o.type.includes('slot');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---- progressive jackpot -------------------------------------------------------
export function feedJackpot(obj, bet) {
  if (isSlot(obj)) { GameState.jackpotPool = (GameState.jackpotPool || 0) + bet * JP_CUT; theoWin(-bet * JP_CUT); } // owed to the pool from now on
}

export function tryJackpot(guest, obj, bet) {
  if (!isSlot(obj) || Math.random() >= JP_CHANCE) return false;
  const pay = Math.round(Math.max(GameState.jackpotPool || 0, bet * JP_MIN_BETS));
  theoWin((GameState.jackpotPool || 0) - pay); // whatever the pool does not cover
  GameState.jackpotPool = 0;
  earn(-pay, 'payout'); obj.profit -= pay; guest.cash += pay;
  guest.happiness = 100; guest.tilt = 0;
  guest.say('JACKPOT!', 'good', 4);
  for (const g of GameState.guests) { // the whole room turns to look
    if (g === guest || Math.hypot(g.x - guest.x, g.y - guest.y) > 7) continue;
    g.happiness = clamp(g.happiness + 6, 0, 100);
    if (Math.random() < 0.5) g.say('Wow!', 'good');
  }
  addPopup(guest.x, guest.y, `-${fmtMoney(pay)}`, '#ffd86a');
  jackpotBurst(obj, pay, fmtMoney);
  fireworks(obj.x + obj.w / 2, obj.y + obj.h / 2, pay >= 5000 ? 8 : 5);
  GameState.stats.jackpots = (GameState.stats.jackpots || 0) + 1;
  chatter(`Jackpot! ${fmtMoney(pay)} at ${CATALOG[obj.type].name}. The whole room turns to look.`, 'good');
  if (pay < 1000) vipHooks.notify(`Jackpot! A guest hit ${fmtMoney(pay)} at ${CATALOG[obj.type].name}`); // the banner covers bigger ones
  return true;
}

// ---- whales ----------------------------------------------------------------------
export function whaleArrives(whale, makeGuest) {
  whale.vipSeen = 0;
  const crew = [];
  for (let i = 0; i < 2; i++) { // an entourage: free-spending friends who follow the whale's table
    const g = makeGuest();
    g.leader = whale; g.cash *= 2.2; g.initialCash = g.cash; g.happiness += 8;
    crew.push(g);
  }
  GameState.stats.whales = (GameState.stats.whales || 0) + 1;
  if (Math.abs(GameState.tick - lastFanfare) >= 180) { // at four stars whales come in all evening: the fanfare plays at most once in three game hours
    lastFanfare = GameState.tick;
    announce('HIGH ROLLER', 'A whale and entourage have arrived');
    chatter('A whale just walked in, entourage in tow. Everyone wants a look.', 'good');
    sfx('vip');
  }
  if (GameState.stats.whales <= 3) vipHooks.notify('A high roller has arrived with an entourage. Build a VIP corner (sofa + bar) near their table.');
  return crew;
}

// A VIP corner is a lounge sofa and a drink bar within range of the table.
export function hasLounge(table) {
  const cx = table.x + table.w / 2, cy = table.y + table.h / 2;
  let sofa = false, bar = false;
  for (const o of GameState.objects) {
    if (Math.hypot(o.x + o.w / 2 - cx, o.y + o.h / 2 - cy) > LOUNGE_RANGE) continue;
    if (o.type === 'lounge_sofa') sofa = true; else if (o.type === 'drink_bar') bar = true;
  }
  return sofa && bar;
}

// Called every sim tick while a whale is gambling.
export function whaleTick(w) {
  w.vipSeen++;
  const lounge = hasLounge(w.target);
  w.vipRaise = lounge; // comped whales raise their stakes
  if (w.vipSeen % 10) return;
  if (lounge) {
    w.happiness = clamp(w.happiness + 4, 0, 100); w.stay += 3;
    w.say(Math.random() < 0.5 ? 'Comped!' : 'Raise it', 'good');
    sfx('glass');
  } else {
    w.happiness -= 3;
    if (!w.nagged) { w.nagged = true; w.say('No VIP lounge?', 'bad', 3.4); }
  }
}

export function whaleExit(w) {
  if (w.happiness >= 65) {
    const tip = Math.round(Math.max(0, w.cash) * 0.05 + w.initialCash * 0.02);
    earn(tip, 'tips'); addPopup(w.x, w.y, `+${fmtMoney(tip)}`, '#ffd86a');
    GameState.reputation = clamp(GameState.reputation + 0.04, 0, 5);
    vipHooks.notify(`The high roller left delighted: ${fmtMoney(tip)} tip and stars up`);
  } else if (w.happiness < 40) {
    GameState.reputation = clamp(GameState.reputation - 0.1, 0, 5);
    vipHooks.notify('The high roller left unimpressed: word is getting around');
  }
}
