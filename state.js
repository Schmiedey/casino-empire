// Casino Empire - constants, catalog and game state.
export const TILE_W = 64;
export const TILE_H = 32;
export const GRID = 24;
// The room is baked at full size; players open it up in wings, front to back, as the casino grows.
export const FLOOR_STEPS = [{ w: 12 }, { w: 16, cost: 30000 }, { w: 20, cost: 75000 }, { w: 24, cost: 150000 }];
export const WALL_H = 94;
export const ENTRANCE = { x: 0, y: 12 };
export const MIN_PER_TICK = 1; // 1 tick = 1 game minute
export const TICKS_PER_HOUR = 60 / MIN_PER_TICK;

// rot: 0 faces +y (screen lower-left), 1 faces -x, 2 faces -y, 3 faces +x
export const FACING = [{ x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 }, { x: 1, y: 0 }];

export const CATALOG = {
  slot_machine: { name: 'Slot Machine', cat: 'games', w: 1, h: 1, cost: 1000, upkeep: 8, capacity: 1, bet: 15, houseEdge: 0.12, playTicks: 4, height: 46, base: '#6d1b8f', accent: '#ff3df0', blurb: 'Cheap, fast, 12% edge' },
  blackjack_table: { name: 'Blackjack Table', cat: 'games', w: 2, h: 2, cost: 5000, upkeep: 45, capacity: 4, requiresDealer: true, bet: 100, houseEdge: 0.04, playTicks: 8, height: 16, base: '#3a2414', accent: '#35ffa0', felt: '#0e7a46', blurb: 'Needs a dealer. 4 seats' },
  roulette_table: { name: 'Roulette Table', cat: 'games', w: 2, h: 3, cost: 8000, upkeep: 80, capacity: 6, requiresDealer: true, bet: 150, houseEdge: 0.06, playTicks: 10, height: 16, base: '#3a2414', accent: '#ff5c5c', blurb: 'Needs a dealer. 6 seats' },
  diamond_slot: { name: 'Diamond Slot', cat: 'games', w: 1, h: 1, cost: 4500, upkeep: 30, capacity: 1, bet: 100, houseEdge: 0.10, playTicks: 4, height: 50, base: '#0e3b8f', accent: '#6fd8ff', research: 'diamond_slots', blurb: 'High-roller slot, $100 bets' },
  poker_table: { name: 'High Roller Poker', cat: 'games', w: 2, h: 2, cost: 12000, upkeep: 90, capacity: 5, requiresDealer: true, bet: 500, houseEdge: 0.05, playTicks: 10, height: 16, base: '#2a1030', accent: '#c77dff', felt: '#5a1a7a', research: 'high_roller_poker', blurb: 'Dealer. $500 bets, 5 seats' },
  baccarat_table: { name: 'VIP Baccarat', cat: 'games', w: 2, h: 3, cost: 22000, upkeep: 140, capacity: 7, requiresDealer: true, bet: 1000, houseEdge: 0.045, playTicks: 12, height: 16, base: '#3a2a08', accent: '#ffd54a', felt: '#8a1c3c', research: 'vip_baccarat', blurb: 'Dealer. $1000 bets, 7 seats' },
  drink_bar: { name: 'Drink Bar', cat: 'amenities', w: 2, h: 1, cost: 3000, upkeep: 25, capacity: 3, price: 25, height: 26, base: '#243b6b', accent: '#3de1ff', blurb: 'Quenches thirst, +risk' },
  cashier_cage: { name: 'Cashier Cage', cat: 'amenities', w: 2, h: 2, cost: 4000, upkeep: 30, capacity: 4, tipRate: 0.03, happiness: 12, height: 40, base: '#7a5a14', accent: '#ffd54a', blurb: 'Big winners cash out: happier, 3% tips' },
  atm: { name: 'ATM', cat: 'amenities', w: 1, h: 1, cost: 1500, fee: 10, refill: 200, height: 40, base: '#1d3557', accent: '#4dd0ff', blurb: '$10 fee, +$200 cash' },
  restroom: { name: 'Restroom', cat: 'amenities', w: 2, h: 2, cost: 2500, upkeep: 15, capacity: 2, height: 44, base: '#1f6f6a', accent: '#6dffe0', blurb: 'Resets bladder' },
  decor_plant: { name: 'Potted Plant', cat: 'build', w: 1, h: 1, cost: 250, upkeep: 0, appeal: 1, height: 30, base: '#6b3f1e', accent: '#4cd964', blurb: 'Boosts nearby appeal' },
  lounge_sofa: { name: 'Lounge Sofa', cat: 'build', w: 2, h: 1, cost: 600, upkeep: 0, appeal: 2, height: 12, base: '#8a1c3c', accent: '#ff7aa2', blurb: 'Boosts nearby appeal' },
};

export const STAFF_TYPES = {
  dealer: { name: 'Dealer', hire: 800, wage: 20, blurb: 'Runs one table game' },
  guard: { name: 'Security Guard', hire: 600, wage: 15, blurb: 'Calms tilt, catches cheaters' },
  janitor: { name: 'Janitor', hire: 400, wage: 10, blurb: 'Cleans trash and spills' },
};

export const RESEARCH = {
  marketing: { name: 'Ad Campaign', cost: 5000, ticks: 120, minRep: 0, blurb: '+25% guest arrivals' },
  staff_training: { name: 'Staff Training', cost: 8000, ticks: 200, minRep: 0, blurb: 'Wages cost 15% less' },
  diamond_slots: { name: 'Diamond Slots', cost: 6000, ticks: 160, minRep: 2.5, blurb: 'Unlocks the $100-bet Diamond Slot' },
  high_roller_poker: { name: 'High Roller Poker', cost: 15000, ticks: 360, minRep: 3, blurb: 'Unlocks $500-bet poker tables' },
  plush_carpet: { name: 'Plush Carpet', cost: 12000, ticks: 240, minRep: 2.5, blurb: '+10% appeal on every game' },
  neon_sign: { name: 'Neon Marquee', cost: 18000, ticks: 300, minRep: 3, blurb: '+25% guest arrivals' },
  valet: { name: 'Valet Parking', cost: 25000, ticks: 400, minRep: 3.5, blurb: 'Guests arrive with 15% more cash' },
  vip_baccarat: { name: 'VIP Baccarat', cost: 30000, ticks: 600, minRep: 3.5, blurb: 'Unlocks $1000-bet baccarat; whales visit' },
};

export const CATEGORIES = [
  { id: 'build', label: 'Build', icon: '🧱' },
  { id: 'games', label: 'Games', icon: '🎰' },
  { id: 'amenities', label: 'Amenities', icon: '🍸' },
  { id: 'staff', label: 'Staff', icon: '🧑‍💼' },
  { id: 'wardrobe', label: 'Wardrobe', icon: '🎩' },
  { id: 'finance', label: 'Finance', icon: '💰' },
  { id: 'research', label: 'Research', icon: '🔬' },
  { id: 'goals', label: 'Goals', icon: '🏆' },
];

// Chosen on the title screen. credit: share of asset value the bank will lend before bankruptcy.
// events: multiplier on random-event odds. costs: multiplier on upkeep and wages.
export const DIFFICULTY = {
  easy: { label: 'Easygoing', blurb: '$75,000, generous credit, quiet nights', cash: 75000, credit: 0.5, events: 0.7, costs: 0.9 },
  standard: { label: 'Standard', blurb: '$50,000, the intended game', cash: 50000, credit: 0.4, events: 1, costs: 1 },
  hard: { label: 'High Stakes', blurb: '$40,000, tight credit, more trouble', cash: 40000, credit: 0.3, events: 1.4, costs: 1.15 },
};
export const diff = () => DIFFICULTY[GameState.difficulty] || DIFFICULTY.standard;
export function setDifficulty(id) {
  GameState.difficulty = DIFFICULTY[id] ? id : 'standard';
  GameState.cash = diff().cash;
}

const newHour = () => ({ income: 0, expense: 0, kinds: {} });

export const GameState = {
  difficulty: 'standard',
  cash: 50000,
  reputation: 3.0,
  tickSpeed: 0, // 0, 1, 2, 4; the title screen starts the clock
  day: 1,
  timeOfDay: 9 * 60, // minutes since midnight
  gridSize: GRID,
  floorLevel: 0, // index into FLOOR_STEPS
  selectedTool: null, // null | 'demolish' | catalog id
  selectedObject: null, // object open in the inspector
  rotation: 0,
  objects: [],
  guests: [],
  staff: [],
  boss: null,
  trash: [],
  popups: [],
  jackpotPool: 0, // progressive slot jackpot
  alerts: [], // staffing alerts: { obj, text }
  ledger: { cur: newHour(), hours: [], capex: 0 },
  research: { done: {}, active: null }, // active: { id, remaining }
  goals: { index: 0, wonDay: null }, // index: next goal in GOALS (goals.js)
  promo: null, // running promotion: { id, hoursLeft } (upgrades.js)
  event: null, // running timed event: { id, hoursLeft }
  stats: { visits: 0, caught: 0 },
  tick: 0,
  bankrupt: false,
};

let nextId = 1;
const occ = Array.from({ length: GRID }, () => Array(GRID).fill(null));

export const footprint = (def, rot) => (rot % 2 ? { w: def.h, h: def.w } : { w: def.w, h: def.h });
export const floorWidth = () => FLOOR_STEPS[GameState.floorLevel].w;
export const nextWing = () => FLOOR_STEPS[GameState.floorLevel + 1] || null;
// Saves from before wings existed may have built anywhere, so open whatever they already use.
export function fitFloorToObjects() {
  while (nextWing() && GameState.objects.some(o => o.x + o.w > floorWidth())) GameState.floorLevel++;
}

export const isReserved = (x, y) => y === ENTRANCE.y && x <= 2; // keep the entrance walkway clear
export const objectAt = (x, y) => (x >= 0 && y >= 0 && x < GRID && y < GRID ? occ[x][y] : null);
export const isGame = o => CATALOG[o.type].cat === 'games';
export const isUnlocked = id => !CATALOG[id].research || !!GameState.research.done[CATALOG[id].research];
export const hasDealer = o => !!(o.dealer && o.dealer.atPost);
export const betOf = o => o.bet ?? CATALOG[o.type].bet;
export const edgeOf = o => o.houseEdge ?? CATALOG[o.type].houseEdge;

// Anchor so the footprint is roughly centered on the hovered tile.
export function anchorFor(id, tx, ty, rot) {
  const fp = footprint(CATALOG[id], rot);
  return { x: tx - Math.floor((fp.w - 1) / 2), y: ty - Math.floor((fp.h - 1) / 2), fp };
}

export function checkPlacement(id, ax, ay, rot) {
  const def = CATALOG[id];
  const fp = footprint(def, rot);
  let reason = !isUnlocked(id) ? 'Research this first' : '';
  for (let x = ax; x < ax + fp.w && !reason; x++) {
    for (let y = ay; y < ay + fp.h; y++) {
      if (x < 0 || y < 0 || x >= GRID || y >= GRID) { reason = 'Outside the casino floor'; break; }
      if (x >= floorWidth()) { reason = 'Expand the floor to build here'; break; }
      if (isReserved(x, y)) { reason = 'Keep the entrance clear'; break; }
      if (occ[x][y]) { reason = 'Something is already there'; break; }
      if (GameState.guests.some(g => Math.floor(g.x) === x && Math.floor(g.y) === y)) { reason = 'A guest is in the way'; break; }
    }
  }
  const affordable = GameState.cash >= def.cost;
  return { valid: !reason, affordable, reason: reason || (affordable ? '' : 'Not enough cash') };
}

function build(id, ax, ay, rot) {
  const def = CATALOG[id];
  const fp = footprint(def, rot);
  const obj = { id: nextId++, type: id, x: ax, y: ay, w: fp.w, h: fp.h, rot, users: [], dealer: null, profit: 0, rounds: 0 };
  if (def.bet) { obj.bet = def.bet; obj.houseEdge = def.houseEdge; }
  for (let x = ax; x < ax + fp.w; x++) for (let y = ay; y < ay + fp.h; y++) occ[x][y] = obj;
  GameState.objects.push(obj);
  return obj;
}

export function placeObject(id, ax, ay, rot) {
  const res = checkPlacement(id, ax, ay, rot);
  if (!res.valid || !res.affordable) return null;
  const obj = build(id, ax, ay, rot);
  earn(-CATALOG[id].cost, 'capex');
  return obj;
}

// Rebuilds a saved object without charging for it.
export function restoreObject(d) {
  const obj = build(d.type, d.x, d.y, d.rot);
  if (d.bet != null && obj.bet != null) { obj.bet = d.bet; obj.houseEdge = d.houseEdge; }
  obj.profit = d.profit || 0; obj.rounds = d.rounds || 0; obj.level = d.level || 0;
  return obj;
}

export function removeObject(obj) {
  for (let x = obj.x; x < obj.x + obj.w; x++) for (let y = obj.y; y < obj.y + obj.h; y++) occ[x][y] = null;
  GameState.objects.splice(GameState.objects.indexOf(obj), 1);
  if (obj.dealer) obj.dealer.table = null;
  if (GameState.selectedObject === obj) GameState.selectedObject = null;
  const refund = Math.round(CATALOG[obj.type].cost * 0.5);
  earn(refund, 'capex');
  return refund;
}

// Every change to the casino's cash goes through here so the finance ledger stays honest.
export function earn(amount, kind = 'game') {
  const s = GameState;
  s.cash += amount;
  if (kind === 'capex') { s.ledger.capex -= amount; return; }
  const h = s.ledger.cur;
  if (amount >= 0) h.income += amount; else h.expense -= amount;
  h.kinds[kind] = (h.kinds[kind] || 0) + amount;
  if (kind === 'game' && amount > 0) s.stats.revenue = (s.stats.revenue || 0) + amount;
}

export function closeHour() {
  const L = GameState.ledger;
  const hr = Math.floor(GameState.timeOfDay / 60);
  L.hours.push({ label: `D${GameState.day} ${((hr + 11) % 12) + 1}${hr >= 12 ? 'p' : 'a'}`, ...L.cur });
  if (L.hours.length > 48) L.hours.shift();
  L.cur = newHour();
}

export function addPopup(gx, gy, text, color) {
  if (GameState.popups.length < 12) GameState.popups.push({ gx, gy, text, color, age: 0 });
}

// Exit tallies feed the Finance page's report; halving them nightly keeps it about the last couple of days.
function fadeExitStats() {
  for (const k of ['exits', 'needs']) for (const r in GameState.stats[k] || {}) GameState.stats[k][r] *= 0.5;
}

export function advanceTick() {
  GameState.tick++;
  GameState.timeOfDay += MIN_PER_TICK;
  if (GameState.timeOfDay >= 24 * 60) { GameState.timeOfDay -= 24 * 60; GameState.day++; fadeExitStats(); }
}

export const fmtMoney = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
export function fmtTime(min) {
  const h = Math.floor(min / 60), m = min % 60, ap = h >= 12 ? 'PM' : 'AM';
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${ap}`;
}
