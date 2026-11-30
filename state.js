// Casino Empire - constants, catalog and game state.
import { PROPERTIES } from './properties.js';
export const TILE_W = 64;
export const TILE_H = 32;
// The casino on screen. Every property (properties.js) has its own grid, rooms, doorways and front doors;
// useProperty swaps them. These are live bindings, so importers always see the current casino.
export let PROPERTY_ID, PROPERTY, GRID, ROOMS, STAGE, ENTRANCE, SIDEWALK_Y, CROWD;
let BLOCKS, DOOR_STEPS, DOOR_TILES, occ;
const doorKey = (a, b, c, d) => `${a},${b},${c},${d}`;
export function useProperty(id) {
  const p = PROPERTIES[id];
  PROPERTY_ID = id; PROPERTY = p;
  GRID = p.grid; ROOMS = p.rooms; STAGE = p.stage; BLOCKS = p.blocks; ENTRANCE = p.entrance;
  CROWD = p.crowd || 1; // the size of its crowd, against the first casino's
  SIDEWALK_Y = GRID + 1.1; // where people walk outside, in tile units
  // Doorways: pairs of tiles either side of a partition that people may step between.
  DOOR_STEPS = new Set(p.doors.flatMap(([a, b, c, d]) => [doorKey(a, b, c, d), doorKey(c, d, a, b)]));
  DOOR_TILES = new Set(p.doors.flatMap(([a, b, c, d]) => [`${a},${b}`, `${c},${d}`]));
  occ = Array.from({ length: GRID }, () => Array(GRID).fill(null));
}
useProperty('empire');
export const PROPERTIES_OK = id => !!PROPERTIES[id];
export const WALL_H = 94;
export const MIN_PER_TICK = 1; // 1 tick = 1 game minute
export const TICKS_PER_HOUR = 60 / MIN_PER_TICK;

// rot: 0 faces +y (screen lower-left), 1 faces -x, 2 faces -y, 3 faces +x
export const FACING = [{ x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 }, { x: 1, y: 0 }];

export const CATALOG = {
  slot_machine: { name: 'Slot Machine', cat: 'games', w: 1, h: 1, cost: 1000, upkeep: 6, capacity: 1, bet: 15, houseEdge: 0.12, playTicks: 4, height: 46, base: '#6d1b8f', accent: '#ff3df0', blurb: 'Cheap, fast, 12% edge' },
  blackjack_table: { name: 'Blackjack Table', cat: 'games', w: 2, h: 2, cost: 5000, upkeep: 32, capacity: 4, requiresDealer: true, bet: 100, houseEdge: 0.04, playTicks: 8, height: 16, base: '#3a2414', accent: '#35ffa0', felt: '#0e7a46', blurb: 'Needs a dealer. 4 seats' },
  roulette_table: { name: 'Roulette Table', cat: 'games', w: 2, h: 3, cost: 8000, upkeep: 58, capacity: 6, requiresDealer: true, bet: 150, houseEdge: 0.06, playTicks: 10, height: 16, base: '#3a2414', accent: '#ff5c5c', blurb: 'Needs a dealer. 6 seats' },
  diamond_slot: { name: 'Diamond Slot', cat: 'games', w: 1, h: 1, cost: 4500, upkeep: 30, capacity: 1, bet: 100, houseEdge: 0.10, playTicks: 4, height: 50, base: '#0e3b8f', accent: '#6fd8ff', research: 'diamond_slots', blurb: 'High-roller slot, $100 bets' },
  three_card_table: { name: 'Three Card Poker', cat: 'games', w: 2, h: 2, cost: 8000, upkeep: 60, capacity: 5, requiresDealer: true, bet: 250, houseEdge: 0.045, playTicks: 9, height: 16, base: '#101c4a', accent: '#5aa2ff', felt: '#12308f', research: 'three_card', blurb: 'Dealer. $250 bets, 5 seats' },
  pai_gow_table: { name: 'Pai Gow', cat: 'games', w: 2, h: 3, cost: 11000, upkeep: 75, capacity: 6, requiresDealer: true, bet: 300, houseEdge: 0.05, playTicks: 10, height: 16, base: '#3a1c08', accent: '#ffa64a', felt: '#b3530e', research: 'pai_gow', blurb: 'Dealer. $300 bets, 6 seats' },
  poker_table: { name: 'High Roller Poker', cat: 'games', w: 2, h: 2, cost: 12000, upkeep: 90, capacity: 5, requiresDealer: true, bet: 500, houseEdge: 0.05, playTicks: 10, height: 16, base: '#2a1030', accent: '#c77dff', felt: '#5a1a7a', research: 'high_roller_poker', blurb: 'Dealer. $500 bets, 5 seats' },
  baccarat_table: { name: 'VIP Baccarat', cat: 'games', w: 2, h: 3, cost: 22000, upkeep: 140, capacity: 7, requiresDealer: true, bet: 1000, houseEdge: 0.045, playTicks: 12, height: 16, base: '#3a2a08', accent: '#ffd54a', felt: '#8a1c3c', research: 'vip_baccarat', blurb: 'Dealer. $1000 bets, 7 seats' },
  drink_bar: { name: 'Drink Bar', cat: 'amenities', w: 2, h: 1, cost: 3000, upkeep: 20, capacity: 3, price: 25, height: 26, base: '#243b6b', accent: '#3de1ff', blurb: 'Quenches thirst, +risk' },
  cashier_cage: { name: 'Cashier Cage', cat: 'amenities', w: 2, h: 2, cost: 4000, upkeep: 24, capacity: 4, tipRate: 0.03, happiness: 12, height: 40, base: '#7a5a14', accent: '#ffd54a', blurb: 'Big winners cash out: happier, 3% tips' },
  atm: { name: 'ATM', cat: 'amenities', w: 1, h: 1, cost: 1500, fee: 10, refill: 200, height: 40, base: '#1d3557', accent: '#4dd0ff', blurb: '$10 fee, +$200 cash' },
  restroom: { name: 'Restroom', cat: 'amenities', w: 2, h: 2, cost: 2500, upkeep: 12, capacity: 2, height: 44, base: '#1f6f6a', accent: '#6dffe0', blurb: 'Resets bladder' },
  decor_plant: { name: 'Potted Plant', cat: 'build', w: 1, h: 1, cost: 250, upkeep: 0, appeal: 1, height: 30, base: '#6b3f1e', accent: '#4cd964', blurb: 'Boosts nearby appeal' },
  lounge_sofa: { name: 'Lounge Sofa', cat: 'build', w: 2, h: 1, cost: 600, upkeep: 0, appeal: 2, height: 12, base: '#8a1c3c', accent: '#ff7aa2', blurb: 'Boosts nearby appeal' },
  // Room items: only placeable in their room (roomitems.js runs them). They show under Rooms in the dock.
  craps_table: { name: 'Craps Table', cat: 'games', room: 'main', w: 2, h: 3, cost: 9000, upkeep: 60, capacity: 8, requiresDealer: true, bet: 60, houseEdge: 0.03, playTicks: 6, blurb: 'Dealer. 8 seats; hot streaks draw a crowd' },
  big_wheel: { name: 'Big Six Wheel', cat: 'games', room: 'main', w: 2, h: 2, cost: 6000, upkeep: 35, capacity: 6, requiresDealer: true, bet: 25, houseEdge: 0.11, playTicks: 5, blurb: 'Dealer. $25 spins tourists love' },
  salon_table: { name: 'Private Salon', cat: 'games', room: 'gold', w: 2, h: 2, cost: 40000, upkeep: 200, capacity: 4, requiresDealer: true, vipOnly: true, bet: 2500, houseEdge: 0.035, playTicks: 12, blurb: 'Dealer. $2,500 hands, whales and high rollers only' },
  cigar_bar: { name: 'Cigar Bar', cat: 'amenities', room: 'gold', w: 2, h: 1, cost: 6000, upkeep: 30, capacity: 3, price: 80, blurb: 'Whales drink here, happier and staying longer' },
  champagne_tower: { name: 'Champagne Tower', cat: 'build', room: 'gold', w: 1, h: 1, cost: 2500, upkeep: 0, appeal: 3, radius: 9, blurb: 'Big appeal over a wide radius' },
  piano_bar: { name: 'Piano Bar', cat: 'amenities', room: 'lounge', w: 2, h: 2, cost: 9000, upkeep: 40, capacity: 4, price: 30, requiresDealer: true, staffRole: 'entertainer', blurb: 'Needs a pianist. Calms everyone nearby, earns tips' },
  cocktail_booth: { name: 'Cocktail Booth', cat: 'amenities', room: 'lounge', w: 2, h: 2, cost: 3500, upkeep: 15, capacity: 4, price: 40, blurb: 'Guests sit, drink and shake off a bad run' },
  jukebox: { name: 'Jukebox', cat: 'build', room: 'lounge', w: 1, h: 1, cost: 1200, upkeep: 0, appeal: 2, blurb: 'Boosts nearby appeal' },
  theatre_seats: { name: 'Theatre Seats', cat: 'amenities', room: 'showroom', w: 2, h: 1, cost: 2000, upkeep: 5, capacity: 4, price: 40, blurb: '$40 tickets during the late show' },
  supper_booth: { name: 'Supper Booth', cat: 'amenities', room: 'showroom', w: 2, h: 2, cost: 5000, upkeep: 30, capacity: 4, price: 60, blurb: '$60 dinners in the evening; guests stay longer' },
  // Theme decor (themes.js): unlocked by restyling a room in that theme
  tiki_statue: { name: 'Tiki Statue', cat: 'build', theme: 'tiki', w: 1, h: 1, cost: 1500, upkeep: 0, appeal: 3, blurb: 'Carved tiki with torches' },
  atomic_lamp: { name: 'Atomic Lamp', cat: 'build', theme: 'space', w: 1, h: 1, cost: 1500, upkeep: 0, appeal: 3, blurb: 'A starburst lamp from the future' },
  deco_fountain: { name: 'Deco Fountain', cat: 'build', theme: 'deco', w: 1, h: 1, cost: 1500, upkeep: 0, appeal: 3, blurb: 'Tiered black and gold fountain' },
  // The Oasis
  ticket_window: { name: 'Ticket Window', cat: 'games', room: 'sportsbook', w: 2, h: 1, cost: 12000, upkeep: 25, capacity: 4, holds: 4, requiresDealer: true, bet: 200, houseEdge: 0.12, playTicks: 12, blurb: '$200 race tickets from a clerk (dealer). Room for 4 more guests' },
  bet_board: { name: 'Tote Board', cat: 'build', room: 'sportsbook', w: 3, h: 1, cost: 8000, upkeep: 10, appeal: 4, radius: 8, blurb: 'Hourly race: a rush on the windows for 20 minutes before it' },
  cabana: { name: 'Cabana', cat: 'amenities', room: 'pool', w: 2, h: 2, cost: 15000, upkeep: 40, capacity: 2, holds: 2, price: 150, blurb: '$150 rentals by day for big spenders. Room for 2 more guests' },
  pool_bar: { name: 'Poolside Bar', cat: 'amenities', room: 'pool', w: 2, h: 1, cost: 5000, upkeep: 25, capacity: 4, price: 30, blurb: 'Cold drinks by the water: sunbathers come straight over' },
  lounge_chair: { name: 'Lounge Chairs', cat: 'build', room: 'pool', w: 1, h: 1, cost: 400, upkeep: 0, appeal: 2, holds: 1, blurb: 'Guests sun themselves by day. Room for one more guest' },
  // The Grand Meridian
  front_desk: { name: 'Front Desk', cat: 'amenities', room: 'lobby', w: 2, h: 1, cost: 20000, upkeep: 80, capacity: 3, price: 120, blurb: '$120 rooms: hotel guests stay hours longer' },
  bell_cart: { name: 'Bell Cart', cat: 'build', room: 'lobby', w: 1, h: 1, cost: 800, upkeep: 0, appeal: 2, blurb: 'Boosts nearby appeal' },
  dj_booth: { name: 'DJ Booth', cat: 'amenities', room: 'club', w: 2, h: 1, cost: 15000, upkeep: 50, capacity: 0, requiresDealer: true, staffRole: 'entertainer', blurb: 'Needs an entertainer. Opens the dance floor after 10 PM' },
  dance_floor: { name: 'Dance Floor', cat: 'amenities', room: 'club', w: 2, h: 2, cost: 10000, upkeep: 30, capacity: 6, price: 0, blurb: 'Free, after 10 PM with a DJ: guests dance, then get thirsty' },
  bottle_table: { name: 'Bottle Service', cat: 'amenities', room: 'club', w: 2, h: 2, cost: 25000, upkeep: 60, capacity: 4, price: 500, blurb: '$500 tables for whales after 10 PM' },
  penthouse_baccarat: { name: 'Penthouse Baccarat', cat: 'games', room: 'penthouse', w: 2, h: 3, cost: 80000, upkeep: 400, capacity: 7, requiresDealer: true, vipOnly: true, bet: 5000, houseEdge: 0.035, playTicks: 12, blurb: 'Dealer. $5,000 hands for the biggest whales' },
};

export const STAFF_TYPES = {
  dealer: { name: 'Dealer', hire: 800, wage: 20, blurb: 'Runs one table game' },
  guard: { name: 'Security Guard', hire: 600, wage: 15, blurb: 'Calms tilt, catches cheaters' },
  janitor: { name: 'Janitor', hire: 400, wage: 10, blurb: 'Cleans trash and spills' },
  entertainer: { name: 'Entertainer', hire: 700, wage: 25, blurb: 'Plays a piano bar or spins at a DJ booth', forItems: true },
  manager: { name: 'General Manager', hire: 5000, wage: 60, blurb: 'Runs this casino while you are at another: 90% of its takings, steady stars', chainOnly: true, unique: true },
};

export const RESEARCH = {
  marketing: { name: 'Ad Campaign', cost: 5000, ticks: 120, minRep: 0, blurb: '+25% guest arrivals' },
  staff_training: { name: 'Staff Training', cost: 8000, ticks: 200, minRep: 0, blurb: 'Wages cost 15% less' },
  diamond_slots: { name: 'Diamond Slots', cost: 6000, ticks: 160, minRep: 2.5, blurb: 'Unlocks the $100-bet Diamond Slot' },
  three_card: { name: 'Three Card Poker', cost: 5000, ticks: 150, minRep: 2, blurb: 'Unlocks $250-bet tables, a step up from blackjack' },
  pai_gow: { name: 'Pai Gow', cost: 10000, ticks: 260, minRep: 2.5, blurb: 'Unlocks $300-bet tile tables' },
  high_roller_poker: { name: 'High Roller Poker', cost: 25000, ticks: 360, minRep: 3, blurb: 'Unlocks $500-bet poker tables' },
  plush_carpet: { name: 'Plush Carpet', cost: 12000, ticks: 240, minRep: 2.5, blurb: '+10% appeal on every game' },
  neon_sign: { name: 'Neon Marquee', cost: 18000, ticks: 300, minRep: 3, blurb: '+25% guest arrivals' },
  valet: { name: 'Valet Parking', cost: 25000, ticks: 400, minRep: 3.5, blurb: 'Guests arrive with 15% more cash' },
  vip_baccarat: { name: 'VIP Baccarat', cost: 40000, ticks: 600, minRep: 3.5, blurb: 'Unlocks $1000-bet baccarat; whales visit' },
};

export const CATEGORIES = [
  { id: 'build', label: 'Build', icon: '🧱' },
  { id: 'games', label: 'Games', icon: '🎰' },
  { id: 'amenities', label: 'Amenities', icon: '🍸' },
  { id: 'rooms', label: 'Rooms', icon: '' },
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
  hard: { label: 'High Stakes', blurb: '$40,000, tight credit, more trouble', cash: 40000, credit: 0.3, events: 1.4, costs: 1.35 },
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
  floorLevel: 0, // rooms open so far: index into ROOMS
  selectedTool: null, // null | 'demolish' | catalog id
  selectedObject: null, // object open in the inspector
  selectedGuest: null, // guest open in the guest card (guestcard.js)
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
  regulars: [], // named returning guests (persona.js)
  story: { seen: {}, flags: {} },
  act: null, // stage act booked in the Showroom (roomitems.js ACTS)
  chain: null, // other casinos owned (chain.js); null until the second one is bought // story beats and their consequences (story.js)
  rival: null, // the casino across the Strip (rival.js)
  dayStart: null, // snapshot for the end-of-night card (nightly.js)
  tick: 0,
  bankrupt: false,
};

let nextId = 1;

export const footprint = (def, rot) => (rot % 2 ? { w: def.h, h: def.w } : { w: def.w, h: def.h });
export const roomAt = (x, y) => ROOMS.find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) || null;
export const roomOpen = r => !!r && ROOMS.indexOf(r) <= GameState.floorLevel;
const blockAt = (x, y) => BLOCKS.find(b => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
export const onStage = (x, y) => !!blockAt(x, y); // the stage, the pool or a DJ riser: drawn in the bake, never walked on
export const tileOpen = (x, y) => roomOpen(roomAt(x, y)) && !onStage(x, y);
// An orthogonal step is fine inside one room, and between rooms only through a doorway.
export const canStep = (x1, y1, x2, y2) => roomAt(x1, y1) === roomAt(x2, y2) || DOOR_STEPS.has(doorKey(x1, y1, x2, y2));
export const nextWing = () => ROOMS[GameState.floorLevel + 1] || null;
// Guests a furnished room holds on top of the building's own crowd: what its own items seat (`holds` in the
// catalog), up to the room's `holds` (properties.js). A bare room adds nothing.
export function roomHolds() {
  let n = 0;
  for (const r of ROOMS) {
    if (!r.holds || !roomOpen(r)) continue;
    let k = 0;
    for (const o of GameState.objects) { const d = CATALOG[o.type]; if (d.holds && d.room === r.id) k += d.holds; }
    n += Math.min(r.holds, k);
  }
  return n;
}
// The crowd the building holds now, against the first casino's 80: the cap, and how much litter it carries before anyone minds.
export const crowdSize = () => CROWD + roomHolds() / 80;
export const randomOpenTile = () => {
  for (let i = 0; i < 40; i++) { const x = Math.floor(Math.random() * GRID), y = Math.floor(Math.random() * GRID); if (tileOpen(x, y)) return { x, y }; }
  return { x: ENTRANCE.x, y: ENTRANCE.y };
};
const tilesOf = o => { const t = []; for (let x = o.x; x < o.x + o.w; x++) for (let y = o.y; y < o.y + o.h; y++) t.push([x, y]); return t; };
// Old saves (column wings, side entrance) may have objects the new floor plan cannot hold.
// Open rooms until everything fits, then refund in full whatever straddles a wall or blocks a door.
// Saves from before rooms (legacy) keep as many rooms as they bought wings, and get refunds instead.
export function fitFloorToObjects(legacy = false) {
  while (!legacy && nextWing() && GameState.objects.some(o => tilesOf(o).some(([x, y]) => !roomOpen(roomAt(x, y))))) GameState.floorLevel++;
  const bad = GameState.objects.filter(o => tilesOf(o).some(([x, y]) => !roomOpen(roomAt(x, y)) || onStage(x, y) || isReserved(x, y) || roomAt(x, y) !== roomAt(o.x, o.y)));
  for (const o of bad) removeObject(o, 1);
  return bad.length;
}

// Keep the walkway inside the doors and every doorway clear.
export const isReserved = (x, y) => (x === ENTRANCE.x && y >= ENTRANCE.y - 2) || DOOR_TILES.has(`${x},${y}`);
export const objectAt = (x, y) => (x >= 0 && y >= 0 && x < GRID && y < GRID ? occ[x][y] : null);
export const isGame = o => CATALOG[o.type].cat === 'games';
export const isUnlocked = id => !CATALOG[id].research || !!GameState.research.done[CATALOG[id].research];
export const hasDealer = o => !!(o.dealer && o.dealer.atPost);
export const postRole = o => CATALOG[o.type].staffRole || 'dealer'; // who works an object that needs staff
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
      if (onStage(x, y)) { reason = blockAt(x, y).label; break; }
      if (!roomOpen(roomAt(x, y))) { reason = `Open the ${roomAt(x, y).name} to build here`; break; }
      if (roomAt(x, y) !== roomAt(ax, ay)) { reason = 'Keep it inside one room'; break; }
      if (def.room && roomAt(x, y).id !== def.room) { reason = `Only in the ${ROOMS.find(r => r.id === def.room).name}`; break; }
      if (isReserved(x, y)) { reason = 'Keep the doorways clear'; break; }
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
  if (PROPERTY.minimums?.[id]) obj.bet = PROPERTY.minimums[id]; // a richer house opens its crowd games at a higher minimum
  earn(-CATALOG[id].cost, 'capex');
  return obj;
}

// Rebuilds a saved object without charging for it.
// Catalog ids that were renamed, so saved objects of the old name still load.
const RENAMED = { chandelier: 'champagne_tower' };
export const savedType = d => RENAMED[d.type] || d.type;

export function restoreObject(d) {
  d = { ...d, type: savedType(d) };
  const obj = build(d.type, d.x, d.y, d.rot);
  if (d.bet != null && obj.bet != null) { obj.bet = d.bet; obj.houseEdge = d.houseEdge; }
  obj.profit = d.profit || 0; obj.rounds = d.rounds || 0; obj.level = d.level || 0;
  return obj;
}

// Moving: lift frees an object's tiles (it still draws where it was), drop sets it down.
const cells = (o, v) => { for (let x = o.x; x < o.x + o.w; x++) for (let y = o.y; y < o.y + o.h; y++) occ[x][y] = v; };
export const liftObject = obj => cells(obj, null);
export function dropObject(obj, ax, ay, rot) { // returns a reason if the spot is no good; '' once placed
  if (ax != null) {
    const res = checkPlacement(obj.type, ax, ay, rot);
    if (!res.valid) return res.reason;
    const fp = footprint(CATALOG[obj.type], rot);
    Object.assign(obj, { x: ax, y: ay, rot, w: fp.w, h: fp.h });
  }
  cells(obj, obj); // with no spot given, this puts it back where it was
  return '';
}

export function removeObject(obj, refundRate = 0.5) {
  for (let x = obj.x; x < obj.x + obj.w; x++) for (let y = obj.y; y < obj.y + obj.h; y++) occ[x][y] = null;
  GameState.objects.splice(GameState.objects.indexOf(obj), 1);
  if (obj.dealer) obj.dealer.table = null;
  if (GameState.selectedObject === obj) GameState.selectedObject = null;
  const refund = Math.round(CATALOG[obj.type].cost * refundRate);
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

// The house's expected win on a bet (bet x edge, less what slots owe the jackpot), kept beside the hour's real
// results. A casino off screen is paid from this (chain.js), so its rate does not hang on how the cards fell.
export function theoWin(amount) { const h = GameState.ledger.cur; h.theo = (h.theo || 0) + amount; }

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
