// Hosting the high rollers (Season mode). A handful of named players arrive each night with real bankrolls and
// bet big and fast. The house edge only pays while they keep playing, so the host's job is to keep good players
// at the tables, get unhappy ones home without a grudge, and spot the card counters. Every move but the door
// costs money from a nightly comp budget. Pure simulation: the panel in hostui.js and the bot in
// tools/seasonbot.mjs both call act().
import { GameState, CATALOG, betOf, earn, fmtMoney, isGame, hasDealer } from './state.js';
import { Guest } from './entities.js';
import { nameOf } from './guests.js';
import { closedNow } from './calls.js';

export const hostHooks = { notify: () => {}, arrive: () => {} }; // set by the panel
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => a + Math.random() * (b - a);
const VIP_SPRITES = ['whale', 'mogul', 'crooner', 'starlet', 'tycoon', 'showgirl', 'magician', 'elvis'];

// A hand a minute at 1% of the bankroll, against an edge 1.75 times the table's: many small hands, so over a season
// the host's play shows through the luck (at 2% every two minutes a do-nothing host survived 42%, a sensible one 50%).
const PACE = 1, BET = .01, EDGE = 1.75, MOOD_PER_HAND = PACE / 2;
const DECAY = .08; // mood lost a minute: at .12 boredom was 83 of 99 needs a season and most clicks were drinks
const UP = .2, DOWN = .2, TILTAT = 35, LOW = .35, COUNTER_EDGE = -.05; // up or down this share of the bankroll (a loser also needs to be a hothead or tilted past TILTAT); asks for a marker below LOW of it
// (at 1% bets almost nobody ran out, so markers never came up); a counter's edge at blackjack
export const STYLES = {
  steady: { name: 'Steady', blurb: 'Plays a level game and stays while the evening is good.', calm: 1.5 },
  chaser: { name: 'Chaser', blurb: 'Bets up after a loss. Big swings both ways.', calm: .6 },
  hothead: { name: 'Hothead', blurb: 'Tilts fast and leaves angry if nobody steps in.', calm: 0 },
  counter: { name: 'Card counter', blurb: 'Wins at blackjack over time. Bets small, then very big.', calm: 1.5 },
};
export const COMPS = {
  drink: { name: 'Drinks', cost: 250, mood: 10, stay: 20 },
  dinner: { name: 'Dinner', cost: 1200, mood: 18, stay: 60 },
  suite: { name: 'Suite', cost: 3500, mood: 25, stay: 999 },
};
const host = () => GameState.season.host;
const has = id => GameState.season.picks.includes(id);

// The VIPs on the floor tonight, newest first.
export const vipsHere = () => GameState.guests.filter(g => g.vip && !g.dead);

export function budgetLeft() { const h = host(); return Math.max(0, h.budget - h.spent); }

// ---- arrivals ----------------------------------------------------------------------------------------
// spec: { name?, style, bank, regular? }. Called by season.js at the scheduled minute.
export function spawnVip(spec) {
  const g = new Guest({});
  const bank = Math.round(spec.bank / 500) * 500;
  Object.assign(g, {
    cash: bank, initialCash: bank, sprite: spec.sprite || VIP_SPRITES[Math.floor(Math.random() * VIP_SPRITES.length)],
    happiness: 62 + (spec.regular ? 10 : 0), tilt: 0, stay: Math.round(rand(170, 260)), riskTolerance: .9, persona: null,
    counter: spec.style === 'counter', vipPace: PACE, thirst: 10, bladder: 10,
  });
  const taken = new Set([...vipsHere().map(x => x.vip.name), ...GameState.season.host.log.map(r => r.name)]);
  let name = spec.name || nameOf(g);
  for (let k = 1; taken.has(name) && k < 20; k++) name = nameOf({ id: g.id + k * 7919 }); // no two Sal Kowalskis in one night
  g.vip = {
    name, style: spec.style, bank, credit: 0, owed: 0, comps: 0, rebate: false, returns: !!spec.regular,
    base: Math.round(bank * BET / 50) * 50 * (has('high_limits') ? 1.2 : 1), lo: Infinity, hi: 0, hands: 0, theo: 0,
    need: null, since: GameState.tick, known: spec.style === 'counter' && has('eye_sky'), regular: !!spec.regular, limit: 1,
  };
  g.seatMe = exclude => seatVip(g, exclude);
  g.nextBet = obj => vipBet(g, obj);
  g.vipEdge = obj => edgeFor(g, obj);
  g.vipRound = (won, bet, obj) => vipRound(g, won, bet, obj);
  g.onExit = () => vipExit(g);
  GameState.guests.push(g);
  hostHooks.arrive(g);
  return g;
}

// Every table full: the pit asks an ordinary player at the nearest one the high roller would play to move along.
// Without this more than half of them never got a hand on the starter floor and walked the room until they left.
function seatVip(g, exclude) {
  const tables = GameState.objects.filter(o => isGame(o) && o !== exclude && betOf(o) >= 100 && betOf(o) <= g.cash
    && (!g.counter || o.type === 'blackjack_table') && (!CATALOG[o.type].requiresDealer || hasDealer(o)) && !closedNow(o));
  tables.sort((a, b) => Math.hypot(a.x - g.x, a.y - g.y) - Math.hypot(b.x - g.x, b.y - g.y));
  for (const o of tables) {
    const out = o.users.find(u => !u.vip && u.state === 'GAMBLING' && u.intent === 'game');
    if (!out) continue;
    out.decide();
    out.happiness = clamp(out.happiness - 4, 0, 100);
    out.say('Moved for a high roller', 'neutral', 2.5);
    if (g.goTo(o, 'game')) return true;
  }
  return false;
}

function vipBet(g, obj) {
  const v = g.vip, base = Math.max(betOf(obj), v.base * v.limit);
  let bet = base;
  if (v.style === 'counter') bet = base * (Math.random() < .25 ? rand(3, 5) : rand(.25, .6)); // the tell: small, small, then very big
  else if (v.style === 'chaser' && g.cash < v.bank + v.credit) bet = base * (1 + Math.min(2, (v.bank + v.credit - g.cash) / v.bank * 3));
  else bet = base * rand(.8, 1.25);
  bet = Math.max(betOf(obj), Math.round(bet / 50) * 50);
  v.lo = Math.min(v.lo, bet / v.limit); v.hi = Math.max(v.hi, bet / v.limit); // the tell is their own spread, not the host's limit changes
  return bet;
}

// High rollers press the side bets, so the house's edge on them is steeper than the table's posted one; a card
// counter turns blackjack around.
export const edgeFor = (g, obj) => g.counter && obj.type === 'blackjack_table' ? COUNTER_EDGE : (obj.houseEdge ?? CATALOG[obj.type].houseEdge) * EDGE;

function vipRound(g, won, bet, obj) {
  const v = g.vip;
  v.hands++;
  v.theo += bet * edgeFor(g, obj);
  g.happiness = clamp(g.happiness + (won ? 2.4 : -2) * MOOD_PER_HAND, 0, 100);
  g.tilt = clamp(g.tilt + (won ? -6 : STYLES[v.style].calm < 1 ? 5 : 2.5) * MOOD_PER_HAND, 0, 100);
}

// ---- the night -----------------------------------------------------------------------------------------
// Once a game minute for every VIP: boredom, tilt, and the moments that need the host.
export function hostTick() {
  for (const g of vipsHere()) {
    const v = g.vip;
    if (g.state === 'LEAVING') { v.need = null; continue; }
    g.tilt = Math.max(0, g.tilt - STYLES[v.style].calm * .4);
    g.happiness = clamp(g.happiness - DECAY, 0, 100);
    const up = g.cash - v.bank - v.credit, down = -up;
    if (v.need && GameState.tick >= v.need.until) expire(g);
    if (v.need) continue;
    if (g.cash < (v.bank + v.credit) * LOW && v.hands > 3) setNeed(g, 'broke', 25);
    else if (up >= v.bank * UP + (v.upMark ?? 0)) { v.upMark = up; setNeed(g, 'up', 30); } // once answered, it takes another swing
    else if (down >= v.bank * DOWN + (v.downMark ?? 0) && (v.style === 'hothead' || g.tilt > TILTAT)) { v.downMark = down; setNeed(g, 'tilt', 25); }
    else if (g.happiness < 34) setNeed(g, 'bored', 40);
  }
}

const NEEDS = {
  up: 'Up big and thinking of cashing out',
  tilt: 'Down big and getting angry',
  broke: 'Running low and asking for a marker',
  bored: 'Bored and looking at the door',
};
function setNeed(g, kind, minutes) {
  const st = (GameState.season.stats ||= { theo: 0, needs: {}, why: {} });
  st.needs[kind] = (st.needs[kind] || 0) + 1;
  g.vip.need = { kind, text: NEEDS[kind], until: GameState.tick + minutes, from: GameState.tick };
  g.say(kind === 'up' ? 'Cashing in?' : kind === 'tilt' ? 'This table is rigged' : kind === 'broke' ? 'Running low' : 'Getting late...', kind === 'up' ? 'good' : 'bad', 3);
}

// Nobody stepped in: the moment plays out.
function expire(g) {
  const v = g.vip, kind = v.need.kind;
  v.need = null;
  if (kind === 'up') { v.why = 'walked'; g.startLeaving('walked'); }
  else if (kind === 'tilt') { g.happiness = Math.min(g.happiness, 15); v.why = 'stormed'; g.startLeaving('tilted'); }
  else if (kind === 'broke') { v.why = 'broke'; g.startLeaving('broke'); }
  else if (kind === 'bored') { v.why = 'bored'; g.stay = Math.min(g.stay, 15); }
}

// ---- the host's moves ------------------------------------------------------------------------------------
export const MOVES = ['drink', 'dinner', 'suite', 'credit', 'rebate', 'raise', 'lower', 'door'];
export function moveCost(g, move) {
  if (COMPS[move]) return COMPS[move].cost * (move === 'suite' && has('suites') ? .5 : 1);
  if (move === 'rebate') return 0; // paid when they leave
  return 0;
}
// Why a move is not available now, or '' when it is.
export function blocked(g, move) {
  const v = g?.vip;
  if (!v || g.dead || g.state === 'LEAVING') return 'They are on their way out';
  if (moveCost(g, move) > budgetLeft()) return 'Over tonight\'s comp budget';
  if (move === 'credit' && v.credit >= v.bank) return 'Already at their credit line';
  if (move === 'credit' && g.cash > (v.bank + v.credit) * .5) return 'They still have chips';
  if (move === 'rebate' && (v.rebate || g.cash >= v.bank + v.credit)) return v.rebate ? 'Already offered' : 'Only for a player who is down';
  if (move === 'raise' && v.limit >= 2) return 'At the top limit';
  if (move === 'lower' && v.limit <= .25) return 'At the lowest limit';
  return '';
}

export function act(g, move) {
  const why = blocked(g, move);
  if (why) return why;
  const v = g.vip, h = host(), charm = has('charm') ? 1.5 : 1, need = v.need?.kind;
  if (COMPS[move]) {
    const c = COMPS[move], cost = moveCost(g, move);
    h.spent += cost; v.comps += cost; earn(-cost, 'comps');
    g.happiness = clamp(g.happiness + c.mood * charm, 0, 100);
    g.tilt = Math.max(0, g.tilt - 25);
    g.thirst = 0;
    g.stay = move === 'suite' ? 24 * 60 : g.stay + c.stay;
    if (move === 'suite') v.returns = true;
    if (need === 'bored' || (need === 'up' && move !== 'drink') || (need === 'tilt' && move !== 'drink')) v.need = null;
    g.say(move === 'suite' ? 'A suite? Deal me in' : move === 'dinner' ? 'Dinner on the house!' : 'Cheers', 'good', 2.6);
  } else if (move === 'credit') {
    const line = Math.round(v.bank * .5 / 1000) * 1000;
    v.credit += line; v.owed += line; g.cash += line;
    earn(-line, 'markers'); // the chips go out now; what comes back is booked when they settle up
    if (need === 'broke') v.need = null;
    g.happiness = clamp(g.happiness + 8, 0, 100);
    g.say(`Marker for ${fmtMoney(line)}`, 'good', 2.6);
  } else if (move === 'rebate') {
    v.rebate = true; v.returns = true;
    g.stay += 90; // a loser who is promised a share back keeps playing
    g.happiness = clamp(g.happiness + 15 * charm, 0, 100);
    g.tilt = Math.max(0, g.tilt - 40);
    if (need === 'tilt' || need === 'bored') v.need = null;
    g.say('A rebate? That is fair', 'good', 2.6);
  } else if (move === 'raise' || move === 'lower') {
    v.limit *= move === 'raise' ? 2 : .5;
    g.happiness = clamp(g.happiness + (move === 'raise' ? 6 : -6), 0, 100);
  } else if (move === 'door') {
    v.why = 'shown out';
    if (g.counter) { GameState.reputation = clamp(GameState.reputation + .02, 0, 5); hostHooks.notify(`${v.name} was counting cards. Shown the door.`, 'good'); }
    else { GameState.reputation = clamp(GameState.reputation - .08, 0, 5); g.happiness = 0; hostHooks.notify(`${v.name} was playing straight. Word gets around.`, 'bad'); }
    v.need = null;
    g.startLeaving('escorted');
  }
  return '';
}

// ---- settling up -----------------------------------------------------------------------------------------
// The house's result on a VIP: what they brought (and borrowed) minus what they leave with.
export const resultOf = g => g.vip.bank + g.vip.credit - g.cash;

function vipExit(g) {
  const v = g.vip, s = GameState.season;
  let result = resultOf(g); // counts markers still owed as money coming; a marker that goes bad shows in the morning
  if (v.owed > 0) { // markers: settled from their chips first, the rest maybe later
    const now = Math.min(v.owed, Math.max(0, g.cash));
    if (now) { earn(now, 'markers'); g.cash -= now; v.owed -= now; }
    if (v.owed > 0) s.host.markers.push({ name: v.name, owed: v.owed, odds: has('markers') ? 1 : clamp(.35 + g.happiness / 160, 0, .95) });
  }
  if (v.rebate && result > 0) { const back = Math.round(result * (has('rebates') ? .05 : .1)); earn(-back, 'rebates'); result -= back; }
  if (has('junket') && result > 0) { const cut = Math.round(result * .1); earn(-cut, 'junket'); result -= cut; }
  const happy = g.happiness >= 60 || v.returns, angry = g.happiness < 30 && !v.returns;
  GameState.reputation = clamp(GameState.reputation + (happy ? .03 : angry ? -.06 : 0), 0, 5);
  if (happy && !g.counter && v.why !== 'shown out') s.host.regulars.push({ name: v.name, style: v.style, bank: Math.round(v.bank * 1.3), sprite: g.sprite });
  const st = (s.stats ||= { theo: 0, needs: {}, why: {} });
  st.theo += v.theo; st.why[v.why || 'played out'] = (st.why[v.why || 'played out'] || 0) + 1;
  s.host.log.push({ name: v.name, style: v.style, known: v.known || v.why === 'shown out', result, comps: v.comps, theo: Math.round(v.theo), hands: v.hands, mood: Math.round(g.happiness), why: v.why || 'played out', returns: happy && !g.counter });
}

// Each morning: markers still out are paid, or not.
export function collectMarkers() {
  const h = host(), lines = [];
  for (const m of h.markers.splice(0)) {
    const paid = Math.random() < m.odds;
    if (paid) earn(m.owed, 'markers');
    lines.push({ name: m.name, owed: m.owed, paid });
  }
  return lines;
}
