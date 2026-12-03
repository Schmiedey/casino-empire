// Autonomous guests: spawning, the NPC state machine, trash, and the shared Mover base class.
import { GameState, CATALOG, ENTRANCE, GRID, SIDEWALK_Y, CROWD, crowdSize, tileOpen, isGame, hasDealer, betOf, edgeOf, earn, theoWin, addPopup } from './state.js';
import { findPath, standTiles, toNodes, walkable } from './pathfinding.js';
import { arrivalMult, whaleMult, wealthMult, decorMult } from './upgrades.js';
import { crowdNow, guestCashMult, cheaterRate } from './events.js';
import { sfx } from './sound.js';
import { applyPersona, personaLikes, personaFinish, gripeOf } from './persona.js';
import { layoutOf } from './layout.js';
import { heistTick } from './heist.js';
import { roomAppeal, loungeComfort } from './rooms.js';
import { closedNow, trashMult } from './calls.js';
import { ROOM_USE, itemLikes, onRound, drinkSpots, pickRoomVisit, finishRoomAmenity } from './roomitems.js';
import { feedJackpot, tryJackpot, whaleArrives, whaleTick, whaleExit } from './vip.js';

export const rand = (a, b) => a + Math.random() * (b - a);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const SPEED = 2.4; // tiles per second at 1x (raised from 1.7 with the room plan: the building is bigger and walls route people through doorways)
const USE_TICKS = { drink_bar: 3, restroom: 4, atm: 2, cashier_cage: 3, ...ROOM_USE };
const CASHOUT_MIN = 40, BIG_WIN = 500; // winnings that send a guest to the cage / upset them if there is none
export const capacityOf = o => CATALOG[o.type].capacity ?? 1;
let nextId = 1;

// ---- seating ---------------------------------------------------------------
export function dealerTile(obj) { // back-most stand tile, reserved for the dealer
  const t = standTiles(obj).sort((a, b) => a.x + a.y - (b.x + b.y));
  return t[0] || null;
}

function seatTiles(obj) {
  const t = standTiles(obj);
  if (!CATALOG[obj.type].requiresDealer) return t;
  const d = dealerTile(obj);
  return t.filter(s => !(d && s.x === d.x && s.y === d.y));
}

function freeSeats(obj, self) {
  const taken = new Set(obj.users.filter(u => u !== self && u.seat).map(u => u.seat.x + ',' + u.seat.y));
  return seatTiles(obj).filter(s => !taken.has(s.x + ',' + s.y));
}

function isOpen(obj, self) {
  const def = CATALOG[obj.type];
  if ((def.requiresDealer && !hasDealer(obj)) || closedNow(obj)) return false; // closedNow: fires, burst pipes, blackouts
  return obj.users.filter(u => u !== self).length < capacityOf(obj) && freeSeats(obj, self).length > 0;
}

const SAME_TYPE_FADE = 0.03, SAME_TYPE_FLOOR = 0.7; // appeal lost per extra copy of one game, and its lower limit

export function appealOf(obj) {
  let a = 1;
  for (const o of GameState.objects) {
    const d = CATALOG[o.type];
    if (!d.appeal) continue;
    const dist = Math.hypot(o.x + o.w / 2 - obj.x - obj.w / 2, o.y + o.h / 2 - obj.y - obj.h / 2);
    const R = d.radius || 6;
    if (dist < R) a += d.appeal * 0.12 * (1 - dist / R);
  }
  a *= decorMult(obj) * layoutOf(obj).mult;
  if (obj.houseEdge != null) a *= clamp(1 + (0.08 - obj.houseEdge) * 4, 0.5, 1.5); // fair games draw crowds
  if (isGame(obj)) { // novelty fades: a floor of one machine type is less of a draw than a varied one
    const same = GameState.objects.reduce((n, o) => n + (o.type === obj.type ? 1 : 0), 0);
    a *= Math.max(SAME_TYPE_FLOOR, 1 - SAME_TYPE_FADE * (same - 1));
  }
  return a;
}

export function spawnTrash(x, y) {
  const t = GameState.trash, tx = Math.floor(x), ty = Math.floor(y);
  if (t.length >= 40 || tx < 0 || ty < 0 || ty >= GRID || !tileOpen(tx, ty)) return;
  if (t.some(s => s.x === tx && s.y === ty)) return;
  t.push({ x: tx, y: ty, kind: Math.random() < 0.5 ? 'cup' : 'spill', claimed: false });
}

// ---- movement base ---------------------------------------------------------
export class Mover {
  constructor(x, y) {
    Object.assign(this, { x, y, path: [], moving: false, walkPhase: Math.random() * 6, thoughtBubble: null, fx: 1, fy: 0, busy: false });
  }
  get tx() { return Math.floor(this.x); }
  get ty() { return Math.floor(this.y); }
  say(text, tone = 'neutral', secs = 2.4) { this.thoughtBubble = { text, tone, timer: secs }; }
  faceToward(x, y) {
    const dx = x - this.x, dy = y - this.y, d = Math.hypot(dx, dy) || 1;
    this.fx = Math.round(dx / d); this.fy = Math.round(dy / d);
    if (!this.fx && !this.fy) this.fy = 1;
  }
  onArrive() {}
  onBlocked() {}

  update(dt, speed) {
    const b = this.thoughtBubble;
    if (b && (b.timer -= dt) <= 0) this.thoughtBubble = null;
    this.moving = false;
    if (!speed || !this.path.length) return;
    let step = SPEED * dt * Math.min(speed, 4);
    while (step > 0 && this.path.length) {
      const n = this.path[0];
      if (!n.raw && !walkable(Math.floor(n.cx), Math.floor(n.cy))) return this.onBlocked();
      const dx = n.cx - this.x, dy = n.cy - this.y, d = Math.hypot(dx, dy);
      if (d > 0.001) this.faceToward(n.cx, n.cy);
      if (d <= step) { this.x = n.cx; this.y = n.cy; step -= d; this.path.shift(); }
      else { this.x += dx / d * step; this.y += dy / d * step; step = 0; }
      this.moving = true;
    }
    this.walkPhase += dt * Math.min(speed, 4) * 9;
    if (!this.path.length) this.onArrive();
  }
}

export const GUEST_SPRITES = [
  'guest_a', 'guest_b', 'guest_c', 'guest_d', 'guest_e', 'guest_f', 'guest_g', 'guest_h',
  'tourist', 'card_sharp', 'socialite', 'dice_roller', 'waitress', 'spy', 'madam',
  'jazz_sax', 'duster_cowboy', 'champagne_hostess', 'pit_boxman', 'adventurer',
];

export const VIP_SPRITES = [
  'whale', 'mogul', 'crooner', 'starlet', 'tycoon', 'showgirl', 'magician', 'elvis', 'bouncer',
  'mob_boss', 'heiress', 'matador',
];

// ---- guest -----------------------------------------------------------------
export class Guest extends Mover {
  constructor({ whale = false, cheater = false } = {}) {
    super(ENTRANCE.x + 0.5, ENTRANCE.y + 0.9);
    this.id = nextId++;
    this.kind = 'guest';
    this.whale = whale; this.cheater = cheater; this.stolen = 0;
    const wealth = cheater ? 1 : 0.6 + 0.2 * GameState.reputation; // a better name draws deeper pockets
    this.cash = (whale ? rand(4000, 9000) : cheater ? rand(800, 2500) : 100 + Math.random() ** 2 * 2400) * wealth * guestCashMult() * wealthMult();
    this.initialCash = this.cash;
    this.cashedOut = false;
    Object.assign(this, {
      thirst: rand(0, 40), bladder: rand(0, 40), happiness: rand(55, 75), tilt: 0, calm: 0,
      riskTolerance: rand(0.2, 0.8), stay: Math.round(rand(70, 170)), patience: 14,
      state: 'ENTERING', intent: null, target: null, seat: null, using: false, timer: 0,
      atmUsed: false, exiting: false, dead: false, cooldown: { drink_bar: 0, restroom: 0 },
    });
    if (!whale && !cheater) applyPersona(this);
    const pickSprite = () => {
      if (cheater) return 'cheater';
      if (whale) return VIP_SPRITES[Math.floor(Math.random() * VIP_SPRITES.length)];
      if (this.cash >= 1600 && Math.random() < 0.35) return VIP_SPRITES[Math.floor(Math.random() * VIP_SPRITES.length)];
      return GUEST_SPRITES[Math.floor(Math.random() * GUEST_SPRITES.length)];
    };
    this.sprite = this.regular?.sprite || pickSprite();
  }

  // -- targeting
  release() {
    if (this.target) {
      const i = this.target.users.indexOf(this);
      if (i >= 0) this.target.users.splice(i, 1);
    }
    this.target = null; this.seat = null;
  }

  goTo(obj, intent) {
    const seats = freeSeats(obj, this);
    if (!seats.length) return false;
    const path = findPath(this.tx, this.ty, seats);
    if (!path) return false;
    const seat = path.length ? path[path.length - 1] : { x: this.tx, y: this.ty };
    this.release();
    this.busy = false;
    Object.assign(this, { target: obj, seat, intent, using: false, state: intent === 'game' ? 'WALKING' : 'SEEKING_AMENITY' });
    obj.users.push(this);
    this.path = toNodes(path);
    if (!path.length) this.onArrive();
    return true;
  }

  decide() {
    this.release();
    this.busy = false;
    Object.assign(this, { state: 'ENTERING', intent: null, path: [], using: false, patience: 14 });
  }

  chooseGame(exclude) {
    const cands = GameState.objects.filter(o => isGame(o) && o !== exclude && betOf(o) <= this.cash && isOpen(o, this) && itemLikes(this, o) > 0 && !(this.vip && betOf(o) < 100)); // high rollers do not play the slots
    const weight = o => {
      const bet = betOf(o);
      let w = appealOf(o) / (1 + Math.hypot(o.x + o.w / 2 - this.x, o.y + o.h / 2 - this.y) / 10);
      if (this.cash < bet * 4) w *= 0.4;
      w *= 1 + this.riskTolerance * bet / 100;
      if (this.whale && bet >= 100) w *= 3;
      w *= personaLikes(this, o) * roomAppeal(o, this) * itemLikes(this, o);
      if (this.leader && this.leader.target === o) w *= 5; // entourage sticks with the whale
      if (this.vip) w *= this.counter ? (o.type === 'blackjack_table' ? 12 : .1) : 4; // host.js: high rollers want the tables; counters want blackjack
      return w;
    };
    while (cands.length) {
      const ws = cands.map(weight);
      let r = Math.random() * ws.reduce((a, b) => a + b, 0), i = 0;
      while (i < ws.length - 1 && (r -= ws[i]) > 0) i++;
      const [pick] = cands.splice(i, 1);
      if (this.goTo(pick, 'game')) return true;
    }
    return !!this.seatMe?.(exclude); // host.js: the pit makes room for a high roller
  }

  // Winners stop at the cage on their way out; one attempt per visit.
  tryCashOut() {
    const won = this.cash - this.initialCash;
    if (this.cashedOut || this.cheater || won < CASHOUT_MIN) return false;
    this.cashedOut = true;
    if (this.goToNearest('cashier_cage')) { this.say('Cashing out', 'good'); return true; }
    if (won >= BIG_WIN) { this.say('No cashier?', 'bad', 3); this.happiness -= 12; }
    return false;
  }

  startLeaving(why) {
    this.why ??= why; // the first reason sticks, for the Finance page's exit report
    if (this.happiness < 35 && this.persona && !this.cashedOut) this.say(gripeOf(this), 'bad', 3);
    if (this.tryCashOut()) return;
    this.release();
    this.busy = false;
    Object.assign(this, { intent: 'leave', state: 'LEAVING', using: false, exiting: false });
    const path = findPath(this.tx, this.ty, [ENTRANCE]);
    if (!path) return this.finish();
    this.path = toNodes(path);
    if (!path.length) this.onArrive();
  }

  finish() {
    this.dead = true;
    if (this.whale) whaleExit(this);
    this.onExit?.(this);
    const s = GameState;
    const exits = (s.stats.exits ||= {}), needs = (s.stats.needs ||= {});
    const why = this.why || 'done';
    exits[why] = (exits[why] || 0) + 1;
    if (this.thirst > 75) needs.thirst = (needs.thirst || 0) + 1;
    if (this.bladder > 80) needs.bladder = (needs.bladder || 0) + 1;
    const weight = personaFinish(this);
    s.reputation = clamp(s.reputation + (clamp((this.happiness + 15) / 20, 0, 5) - s.reputation) * 0.025 * weight, 0, 5);
    if (this.cheater && this.stolen > 0) s.stats.escaped = (s.stats.escaped || 0) + this.stolen;
    s.stats.visits++;
  }

  // -- movement callbacks
  onArrive() {
    if (this.intent === 'game' || this.intent === 'amenity') this.faceToward(this.target.x + this.target.w / 2, this.target.y + this.target.h / 2);
    if (this.intent === 'game') { this.state = 'GAMBLING'; this.timer = 0; this.busy = true; }
    else if (this.intent === 'amenity') { this.using = true; this.timer = USE_TICKS[this.target.type] || 3; }
    else if (this.intent === 'leave') {
      if (this.exiting) this.finish();
      else { this.exiting = true; this.path = [{ cx: ENTRANCE.x + 0.5, cy: SIDEWALK_Y, raw: true }]; }
    }
  }

  onBlocked() {
    if (this.intent === 'leave') this.startLeaving();
    else if (!(this.target && this.goTo(this.target, this.intent))) this.decide();
  }

  // -- simulation tick (500ms at 1x)
  tickSim() {
    if (this.heist && heistTick(this)) return;
    const g = GameState;
    this.thirst = Math.min(100, this.thirst + 1.1 * (this.thirstRate || 1));
    this.bladder = Math.min(100, this.bladder + 0.8);
    if (this.thirst > 75) this.happiness -= 0.35;
    if (this.bladder > 80) this.happiness -= 0.35;
    this.happiness = clamp(this.happiness - Math.min(10, g.trash.length / SIZE) * 0.03, 0, 100);
    if (this.calm > 0) { this.calm--; this.tilt = Math.max(0, this.tilt - 1.5); }
    for (const k in this.cooldown) if (this.cooldown[k] > 0) this.cooldown[k]--;
    if (this.thirst > 70 && this.state !== 'LEAVING' && Math.random() < 0.03 * trashMult()) spawnTrash(this.x, this.y);
    if (this.state === 'LEAVING') return;
    this.stay--;
    if (this.whale && this.state === 'GAMBLING') whaleTick(this);

    const t = this.target;
    if (t && (!g.objects.includes(t) || (this.intent === 'game' && CATALOG[t.type].requiresDealer && !hasDealer(t)))) this.decide();

    if (this.state === 'ENTERING') {
      if (this.stay <= 0 || !g.objects.some(isGame)) return this.startLeaving();
      if (pickRoomVisit(this) || this.chooseGame()) return;
      const minBet = Math.min(...g.objects.filter(isGame).map(betOf));
      if (this.cash < minBet) return this.handleBroke();
      if (--this.patience <= 0) { this.happiness -= 8; this.startLeaving('waited'); }
    } else if (this.state === 'GAMBLING') {
      const need = this.needAmenity();
      if (need && this.startAmenity(need)) return;
      if (++this.timer >= (this.vipPace || CATALOG[this.target.type].playTicks)) { this.timer = 0; this.resolveBet(); }
    } else if (this.state === 'SEEKING_AMENITY' && this.using && --this.timer <= 0) this.finishAmenity();
  }

  needAmenity() {
    if (this.thirst > 75 && this.cooldown.drink_bar <= 0) return 'drink_bar';
    if (this.bladder > 80 && this.cooldown.restroom <= 0) return 'restroom';
    return null;
  }

  startAmenity(type) {
    if (Math.random() < 0.4) this.say(type === 'drink_bar' ? 'Thirsty' : 'Restroom');
    if (type === 'drink_bar' && this.cash < CATALOG.drink_bar.price) { this.cooldown[type] = 30; return false; }
    if (this.goToNearest(type === 'drink_bar' ? drinkSpots(this) : type)) return true;
    this.cooldown[type] = 20;
    return false;
  }

  goToNearest(type) { // a type, or a list of types in order of preference
    const pref = t => (Array.isArray(type) ? type.indexOf(t) * 3 : 0);
    const objs = GameState.objects.filter(o => (Array.isArray(type) ? type.includes(o.type) : o.type === type) && isOpen(o, this))
      .sort((a, b) => Math.hypot(a.x - this.x, a.y - this.y) + pref(a.type) - Math.hypot(b.x - this.x, b.y - this.y) - pref(b.type));
    return objs.some(o => this.goTo(o, 'amenity'));
  }

  handleBroke() {
    if (!this.atmUsed && this.goToNearest('atm')) return;
    this.say("I'm broke", 'bad', 3);
    this.happiness -= 15;
    this.startLeaving('broke');
  }

  finishAmenity() {
    const type = this.target.type, d = CATALOG[type];
    if (finishRoomAmenity(this, this.target)) return this.decide();
    if (type === 'drink_bar') {
      if (this.cash >= d.price) { this.cash -= d.price; earn(d.price, 'drinks'); this.target.profit += d.price; addPopup(this.x, this.y, `+$${d.price}`, '#a6ecbd'); sfx('glass'); }
      this.thirst = 0;
      this.happiness = Math.min(100, this.happiness + 6 + loungeComfort(this.target));
      this.riskTolerance = Math.min(1, this.riskTolerance + 0.05);
      if (Math.random() < 0.2) spawnTrash(this.x, this.y);
    } else if (type === 'restroom') {
      this.bladder = 0;
      this.happiness = Math.min(100, this.happiness + 3 + loungeComfort(this.target));
    } else if (type === 'atm') {
      this.cash += d.refill; this.initialCash += d.refill; this.atmUsed = true;
      earn(d.fee, 'fees'); this.target.profit += d.fee; addPopup(this.x, this.y, `+$${d.fee}`, '#a6ecbd');
    } else if (type === 'cashier_cage') {
      const tip = Math.round((this.cash - this.initialCash) * d.tipRate);
      this.cash -= tip; earn(tip, 'tips'); addPopup(this.x, this.y, `+$${tip}`, '#a6ecbd');
      this.target.profit += tip; this.target.rounds++;
      this.happiness = Math.min(100, this.happiness + d.happiness);
      this.say('Paid out', 'good');
      sfx('cash');
      return this.startLeaving();
    }
    this.decide();
  }

  resolveBet() {
    const obj = this.target, bet = Math.min(this.nextBet ? this.nextBet(obj) : betOf(obj) * (this.vipRaise ? 2 : 1), this.cash);
    const edge = this.cheater ? -0.15 : this.vipEdge ? this.vipEdge(obj) : edgeOf(obj);
    obj.rounds++; theoWin(bet * edge);
    const won = Math.random() < 0.5 - edge / 2;
    if (won) {
      this.cash += bet; earn(-bet, 'payout'); obj.profit -= bet;
      if (!this.vipRound) { this.happiness = Math.min(100, this.happiness + 10); this.tilt = Math.max(0, this.tilt - 8); }
      if (this.cheater) this.stolen += bet;
      if (!tryJackpot(this, obj, bet)) {
        if (bet >= 100 || Math.random() < 0.3) this.say('Win!', 'good');
        sfx(bet >= 100 ? 'win' : 'chip');
      }
      addPopup(this.x, this.y, `-$${bet}`, '#ff9d8c');
    } else {
      this.cash -= bet; earn(bet, 'game'); obj.profit += bet; feedJackpot(obj, bet);
      if (!this.vipRound) { this.happiness -= 1.5; this.tilt += this.calm > 0 ? 2 : 5; }
      sfx(CATALOG[obj.type].requiresDealer ? 'chip' : 'slot');
      addPopup(this.x, this.y, `+$${bet}`, '#a6ecbd');
    }
    if (this.vipRound) this.vipRound(won, bet, obj);
    else this.happiness = clamp(this.happiness + (0.08 - edgeOf(obj)) * 15, 0, 100);
    onRound(this, obj, won, bet);

    if (this.tilt > 90) { this.say('Tilted', 'bad'); this.happiness -= 10; return this.startLeaving('tilted'); }
    if (this.happiness < 8) return this.startLeaving('unhappy');
    if (this.stay <= 0) return this.startLeaving();
    if (this.cash < betOf(obj)) return this.handleBroke();
    if (Math.random() < 0.1) this.chooseGame(obj);
  }
}

// ---- spawning & per-frame update --------------------------------------------
let SIZE = 1; // crowdSize() this tick: CROWD, plus what the furnished rooms hold
export function tickGuests() {
  const g = GameState;
  const open = g.objects.filter(o => isGame(o) && (!CATALOG[o.type].requiresDealer || hasDealer(o)));
  const seats = open.reduce((n, o) => n + capacityOf(o), 0);
  const crowd = crowdNow();
  SIZE = crowdSize();
  const cap = Math.min(80 * SIZE, Math.ceil(seats * 1.5 * Math.min(crowd, 1.4)) + 1); // the floor empties overnight and overflows at rush hour
  let rate = (0.2 + 0.08 * g.reputation) * (g.research.done.marketing ? 1.25 : 1) * arrivalMult() * crowd * (CROWD / Math.ceil(CROWD));
  rate *= clamp(open.length ? open.reduce((s, o) => s + appealOf(o), 0) / open.length : 1, 0.5, 1.4);
  for (let k = Math.ceil(CROWD); k--;) if (seats > 0 && g.guests.length < cap && Math.random() < rate) { // a bigger building: more than one arrival a minute
    const whale = g.reputation >= 3 && open.some(o => betOf(o) >= 500) && Math.random() < 0.013 * g.reputation * whaleMult();
    const guest = new Guest({ whale, cheater: !whale && Math.random() < cheaterRate() });
    g.guests.push(guest);
    if (whale) g.guests.push(...whaleArrives(guest, () => new Guest({})));
  }
  for (const guest of g.guests) guest.tickSim();
  g.guests = g.guests.filter(x => !x.dead);
  g.reputation = clamp(g.reputation - Math.min(10, g.trash.length / SIZE) * 0.0004, 0, 5);
}

export function updateGuests(dt, speed) {
  for (const guest of GameState.guests) guest.update(dt, speed);
}
