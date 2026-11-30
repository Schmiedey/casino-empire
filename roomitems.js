// Items that only go in one room (CATALOG entries with a room id), and the Showroom's stage acts.
// entities.js calls in here for who plays what, where guests sit, and what each visit pays.
import { groupPlayed } from './visitors.js';
import { watchStreak } from './calls.js';
import { celebrate, chipFlow } from './spectacle.js';
import { reactWin } from './reactions.js';
import { GameState, CATALOG, STAGE, earn, addPopup, hasDealer, roomOpen, ROOMS } from './state.js';
import { showOn, SHOW_FROM } from './rooms.js';
import { sfx } from './sound.js';

const VIP = g => !!(g.whale || g.leader || g.persona === 'sharp');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hourNow = () => Math.floor(GameState.timeOfDay / 60);
const showroom = () => ROOMS.find(r => r.id === 'showroom');

// Minutes a guest spends at each room amenity.
export const ROOM_USE = { cigar_bar: 6, cocktail_booth: 10, piano_bar: 8, theatre_seats: 40, supper_booth: 15,
  cabana: 30, pool_bar: 3, lounge_chair: 20, front_desk: 4, dance_floor: 20, bottle_table: 25 };
const night = () => { const h = hourNow(); return h >= 22 || h < 4; };
const djOn = () => GameState.objects.some(o => o.type === 'dj_booth' && hasDealer(o));
const has = type => GameState.objects.some(o => o.type === type);
// The Oasis. The race goes off on the hour: with a tote board up, the twenty minutes before it are post time.
const POST_TIME = 40, POST_PULL = 4;
const postTime = () => GameState.timeOfDay % 60 >= POST_TIME && has('bet_board');
// The pool by day: a guest between games may walk out to a lounge chair, then to the poolside bar. The stay
// they are given covers the walk there and back, and what the chairs hold (`holds`) keeps their place on the floor.
const SUN_FROM = 10, SUN_TO = 18, SUN_ODDS = 0.25, SUN_STAY = 75, CABANA_CASH = 1500, CABANA_STAY = 90;

// ---- stage acts --------------------------------------------------------------
export const ACTS = {
  singer: { name: 'Lounge Singer', fee: 1500, mult: 1.25, cheer: 8, blurb: 'A crooner and a spotlight' },
  comedian: { name: 'Stand-up Comic', fee: 3000, mult: 1.35, cheer: 10, blurb: 'Two drink minimum' },
  magician: { name: 'Magician', fee: 5000, mult: 1.45, cheer: 12, blurb: 'Sawed in half, nightly' },
  band: { name: 'Big Band', fee: 9000, mult: 1.6, cheer: 15, minRep: 3.5, blurb: 'Sixteen pieces and a singer' },
};
const EMPTY_STAGE = 1.15; // guests still come in for a show with nobody booked, but fewer

export function bookAct(id) {
  if (id && !ACTS[id]) return { ok: false, reason: 'No such act' };
  if (!roomOpen(showroom())) return { ok: false, reason: 'Open the Showroom first' };
  if (id && ACTS[id].minRep && GameState.reputation < ACTS[id].minRep) return { ok: false, reason: `Needs ${ACTS[id].minRep} stars` };
  GameState.act = id || null;
  return { ok: true };
}
export const actMult = () => (ACTS[GameState.act]?.mult ?? EMPTY_STAGE);

// Once an hour: the act's fee is paid when the curtain goes up.
export function actHour(say) {
  const a = ACTS[GameState.act];
  if (!a || hourNow() !== SHOW_FROM || !roomOpen(showroom())) return;
  earn(-a.fee, 'show');
  say(`${a.name} takes the stage tonight (${'$' + a.fee.toLocaleString('en-US')} fee).`, '');
}

// The booked act's set, drawn on the stage (a props-atlas sprite, never placed or saved).
export function stageItems() {
  if (!GameState.act || !roomOpen(showroom())) return [];
  const o = { type: `act_${GameState.act}`, rot: 0, x: STAGE.x + 2, y: STAGE.y, w: 4, h: 2, users: [], id: -1 };
  return [{ key: o.x + o.y + o.w + o.h - 1, pri: 0, o }];
}

// ---- who plays what ---------------------------------------------------------
// A multiplier on a game's pull for this guest; 0 means they won't sit down at all.
export function itemLikes(g, o) {
  const d = CATALOG[o.type];
  if (d.vipOnly && !VIP(g)) return 0;
  if (o.type === 'big_wheel') return g.persona === 'tourist' ? 1.6 : g.persona === 'sharp' ? 0.5 : 1;
  if (o.type === 'craps_table') return o.hot > 0 ? 1.8 : 1; // a hot table draws a crowd
  if (o.type === 'ticket_window') return postTime() && !VIP(g) ? POST_PULL : 1; // a crowd at the windows before the off; the big players keep to their tables
  return 1;
}

// After each round: three wins running make a craps table hot for a while.
export function onRound(g, obj, won, bet) {
  watchStreak(g, obj, won, bet); // a long winning streak may draw a pit boss call
  groupPlayed(g, obj);
  if (won) { g.best = Math.max(g.best || 0, bet); reactWin(g, bet); if (bet >= 1000) celebrate(g.x, g.y, 30); } // biggest win; neighbours cheer
  else chipFlow(obj, bet); // the house's chips fly to the cage
  if (obj.type !== 'craps_table') return;
  obj.streak = won ? (obj.streak || 0) + 1 : 0;
  if (obj.hot > 0) obj.hot--;
  if (obj.streak === 3) {
    obj.hot = 12;
    for (const u of obj.users) u.happiness = Math.min(100, u.happiness + 5);
    g.say('Hot table!', 'good');
    sfx('win');
  }
}

// Where a thirsty guest will drink, best first.
export const drinkSpots = g => (VIP(g) ? ['cigar_bar', 'drink_bar', 'pool_bar', 'piano_bar', 'cocktail_booth'] : ['drink_bar', 'pool_bar', 'piano_bar', 'cocktail_booth']);

// A guest between games may take in the show or sit down to supper instead. Returns true if they went.
export function pickRoomVisit(g) {
  const h = hourNow();
  if (!g.sawShow && showOn() && has('theatre_seats') && g.cash >= CATALOG.theatre_seats.price && Math.random() < 0.35 && g.goToNearest('theatre_seats')) {
    g.say('Showtime'); return true;
  }
  if (!g.dined && h >= 18 && has('supper_booth') && h < 24 && g.cash >= CATALOG.supper_booth.price * 2 && Math.random() < 0.06 && g.goToNearest('supper_booth')) {
    g.say('Supper'); return true;
  }
  // The Oasis and the Grand Meridian: each check looks for the item first, so a casino without it rolls no dice.
  if (!g.hotel && has('front_desk') && g.cash >= 600 && Math.random() < 0.08 && g.goToNearest('front_desk')) { g.say('Checking in'); return true; }
  if (!g.cabana && h >= 10 && h < 19 && has('cabana') && (VIP(g) || g.cash >= CABANA_CASH) && Math.random() < 0.06 && g.goToNearest('cabana')) { g.say('Cabana'); return true; }
  if (g.sun === 2 && has('pool_bar') && g.cash >= CATALOG.pool_bar.price && g.goToNearest('pool_bar')) { g.sun = 3; return true; } // out of the sun, thirsty
  if (!g.sun && h >= SUN_FROM && h < SUN_TO && has('lounge_chair') && !VIP(g) && g.cash < CABANA_CASH && Math.random() < SUN_ODDS && g.goToNearest('lounge_chair')) { g.sun = 1; g.stay += SUN_STAY; g.say('Pool time'); return true; }
  if (night() && !g.danced && has('dance_floor') && djOn() && Math.random() < 0.2 && g.goToNearest('dance_floor')) { g.say('Dance!'); return true; }
  if (night() && !g.bottle && VIP(g) && has('bottle_table') && g.cash >= 1500 && Math.random() < 0.15 && g.goToNearest('bottle_table')) { g.say('Bottle service'); return true; }
  return false;
}

// Pays out a visit to one of the room amenities. Returns false for anything else.
export function finishRoomAmenity(g, obj) {
  const d = CATALOG[obj.type];
  if (!ROOM_USE[obj.type]) return false;
  const pay = (amount, kind) => {
    if (g.cash < amount) return;
    g.cash -= amount; earn(amount, kind); obj.profit += amount; obj.rounds++;
    addPopup(g.x, g.y, `+$${amount}`, '#a6ecbd');
  };
  const cheer = n => { g.happiness = Math.min(100, g.happiness + n); };
  switch (obj.type) {
    case 'cigar_bar':
      pay(d.price, 'drinks'); g.thirst = 0; cheer(VIP(g) ? 15 : 5);
      if (VIP(g)) g.stay += 30; // whales linger over a good cigar
      sfx('glass'); break;
    case 'piano_bar':
      pay(d.price, 'drinks'); g.thirst = 0; cheer(8); g.tilt = Math.max(0, g.tilt - 15);
      sfx('glass'); break;
    case 'cocktail_booth':
      pay(d.price, 'drinks'); g.thirst = 0; cheer(10); g.tilt = Math.max(0, g.tilt - 30);
      sfx('glass'); break;
    case 'theatre_seats':
      pay(d.price, 'tickets'); g.sawShow = true; cheer(ACTS[GameState.act]?.cheer ?? 5);
      g.say('Bravo!', 'good'); break;
    case 'supper_booth':
      pay(d.price, 'dining'); g.dined = true; g.thirst = Math.max(0, g.thirst - 40); cheer(8); g.stay += 20;
      break;
    case 'lounge_chair':
      g.sun = 2; obj.rounds++; cheer(6); g.thirst = Math.min(100, g.thirst + 30); g.tilt = Math.max(0, g.tilt - 20); break;
    case 'pool_bar':
      pay(d.price, 'drinks'); g.thirst = 0; cheer(9); sfx('glass'); break;
    case 'cabana':
      pay(d.price, 'rentals'); g.cabana = true; g.thirst = 0; cheer(15); g.stay += CABANA_STAY; break;
    case 'front_desk':
      pay(d.price, 'hotel'); g.hotel = true; cheer(6); g.stay += 120; g.say('Room 1412', 'good'); break;
    case 'dance_floor':
      g.danced = true; cheer(14); g.thirst = Math.min(100, g.thirst + 35); g.tilt = Math.max(0, g.tilt - 20); break;
    case 'bottle_table':
      pay(d.price, 'bottles'); g.bottle = true; g.thirst = 0; cheer(18); g.stay += 30; sfx('cash'); break;
  }
  return true;
}

// ---- the piano --------------------------------------------------------------
// Every tick: guests near a staffed piano bar relax. Every hour the pianist's tip jar is emptied.
export function roomItemsTick() {
  djTick();
  const pianos = GameState.objects.filter(o => o.type === 'piano_bar' && hasDealer(o));
  if (!pianos.length) return;
  for (const g of GameState.guests) {
    if (!pianos.some(p => Math.hypot(p.x + 1 - g.x, p.y + 1 - g.y) < 4)) continue;
    g.happiness = Math.min(100, g.happiness + 0.15);
    g.tilt = Math.max(0, g.tilt - 0.4);
    g.heardPiano = true;
  }
  if (GameState.timeOfDay % 60 === 0) {
    for (const p of pianos) {
      const near = GameState.guests.filter(g => Math.hypot(p.x + 1 - g.x, p.y + 1 - g.y) < 4).length;
      const tips = clamp(near * 4, 0, 60);
      if (tips) { earn(tips, 'tips'); p.profit += tips; addPopup(p.x + 1, p.y + 1, `+$${tips}`, '#a6ecbd'); }
    }
  }
}

// ---- the nightclub and the sportsbook ----------------------------------------
// After 10 PM a staffed DJ booth lifts everyone nearby, and makes them thirsty.
function djTick() {
  if (!night()) return;
  const djs = GameState.objects.filter(o => o.type === 'dj_booth' && hasDealer(o));
  for (const g of GameState.guests) {
    if (!djs.some(p => Math.hypot(p.x + 1 - g.x, p.y + 0.5 - g.y) < 6)) continue;
    g.happiness = Math.min(100, g.happiness + 0.2);
    g.thirst = Math.min(100, g.thirst + 0.3);
  }
}

// Once an hour, with a tote board up: the race goes off and the sportsbook cheers or groans as one.
const HORSES = ['Desert Rose', 'Lucky Seven', 'Neon Prince', 'Silver Dollar', 'Midnight Run', 'Copper Kettle', 'High Noon', 'Blue Agave'];
export function raceHour(say) {
  if (!GameState.objects.some(o => o.type === 'bet_board')) return;
  const longshot = Math.random() < 0.3, horse = HORSES[Math.floor(Math.random() * HORSES.length)];
  const bettors = GameState.guests.filter(g => g.target?.type === 'ticket_window' || ROOMS.find(r => r.id === 'sportsbook' && g.x >= r.x && g.x < r.x + r.w && g.y >= r.y && g.y < r.y + r.h));
  for (const g of bettors) g.happiness = clamp(g.happiness + (longshot ? 8 : -3), 0, 100);
  if (bettors.length) say(longshot ? `${horse} wins at 20 to 1! The sportsbook goes wild.` : `${horse}, the favorite, wins by a nose. A few groans in the sportsbook.`, longshot ? 'good' : '');
}
