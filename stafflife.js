// Staff as people: every hire gets a name, a personality trait and a level that grows with hours on
// the floor (or paid training). Traits nudge the guests around them a little. Screen only: traits are
// handed out and applied from main.js's tick (staffHooks.on), so the headless balance bot is untouched.
import { GameState, earn } from './state.js';
import { FIRST, LAST } from './persona.js';

export const staffHooks = { on: false, fire: () => {} }; // set by main.js
// Integer multiplies (Math.imul): plain * on 32-bit numbers loses the low bits, and nearly every guest was called Sal.
const hash = (n, salt = 0) => { let h = (Math.imul(n, 2654435761) + Math.imul(salt, 40503)) >>> 0; h ^= h >>> 13; h = Math.imul(h, 1274126177) >>> 0; return (h ^ (h >>> 16)) >>> 0; };
const LEVEL_HOURS = [0, 8, 24, 48, 96]; // hours on the floor for levels 1 to 5
export const TRAINING = { cost: 1000, hours: 10 };

// Per role: [name, what it does, effect]. Effects run every tick on the guests near the staff member.
const TRAITS = {
  dealer: [
    ['Charmer', 'Players at their table slowly cheer up', (s, g, k) => { g.happiness = Math.min(100, g.happiness + 0.08 * k); }],
    ['Quick hands', 'Deals faster: more rounds an hour', (s, g, k) => { if (GameState.tick % Math.max(3, 9 - k) === 0 && g.state === 'GAMBLING') g.timer++; }],
    ['Steady', 'Players at their table tilt less', (s, g, k) => { g.tilt = Math.max(0, g.tilt - 0.12 * k); }],
    ['Lucky streak', 'Players feel lucky: happier, and they stay', (s, g, k) => { g.happiness = Math.min(100, g.happiness + 0.05 * k); if (GameState.tick % 30 === 0) g.stay += k; }],
    ['Sloppy', 'Fumbles the chips; players grumble', (s, g) => { g.happiness = Math.max(0, g.happiness - 0.05); }],
  ],
  guard: [
    ['Eagle-eyed', 'Spots cheaters from across the room', (s, g) => { if (g.cheater && !s.chase && Math.hypot(g.x - s.x, g.y - s.y) < 12) s.chase = g; }],
    ['Intimidating', 'Tilted guests calm down around them', (s, g, k) => { g.tilt = Math.max(0, g.tilt - 0.2 * k); }],
    ['Friendly', 'Chats with guests on the rounds', (s, g, k) => { g.happiness = Math.min(100, g.happiness + 0.05 * k); }],
    ['Lazy', 'Takes long breaks between rounds', s => { if (GameState.tick % 20 === 0) s.idle = Math.max(s.idle, 6); }],
  ],
  janitor: [
    ['Whistler', 'Whistles while working; guests nearby smile', (s, g, k) => { g.happiness = Math.min(100, g.happiness + 0.06 * k); }],
    ['Speedy', 'Cleans in half the time', s => { if (s.timer > 1) s.timer = 1; }],
    ['Daydreamer', 'Stops to watch the games', s => { if (GameState.tick % 25 === 0) s.idle = Math.max(s.idle || 0, 5); }],
  ],
  entertainer: [
    ['Crowd-pleaser', 'Draws a happy crowd', (s, g, k) => { g.happiness = Math.min(100, g.happiness + 0.1 * k); }],
    ['Moody', 'Brilliant some nights, flat on others', (s, g, k) => { g.happiness = Math.min(100, g.happiness + (GameState.day % 2 ? 0.12 * k : -0.03)); }],
  ],
  manager: [['Old hand', 'Knows every regular by name', (s, g, k) => { if (g.regular) g.happiness = Math.min(100, g.happiness + 0.1 * k); }]],
};
const RANGE = { dealer: 0, guard: 4, janitor: 3, entertainer: 6, manager: 5 }; // dealers affect their own table instead

export const staffName = s => `${FIRST[hash(s.id, 11) % FIRST.length]} ${LAST[hash(s.id, 12) % LAST.length]}`;
export function traitOf(s) {
  const list = TRAITS[s.role] || [];
  return list.length ? list[hash(s.id, 13) % list.length] : null;
}
export const levelOf = s => LEVEL_HOURS.filter(h => (s.hours || 0) >= h).length;
export const nextLevelHours = s => LEVEL_HOURS[levelOf(s)] ?? null;

export function train(s) {
  if (GameState.cash < TRAINING.cost) return 'Not enough cash';
  if (levelOf(s) >= LEVEL_HOURS.length) return 'Already at the top level';
  earn(-TRAINING.cost, 'wages');
  s.hours = (s.hours || 0) + TRAINING.hours;
  return '';
}

// Every sim tick (screen only): hours on the floor add up, and traits touch the guests nearby.
export function staffLifeTick() {
  if (!staffHooks.on) return;
  for (const s of GameState.staff) {
    const before = levelOf(s);
    s.hours = (s.hours || 0) + 1 / 60;
    if (levelOf(s) > before) s.say(`Level ${levelOf(s)}!`, 'good', 2);
    const t = traitOf(s);
    if (!t) continue;
    const k = levelOf(s);
    if (s.role === 'dealer' || (s.role === 'entertainer' && s.table)) {
      if (s.table && s.atPost && s.role === 'dealer') for (const g of s.table.users) if (!g.vip) t[2](s, g, k);
      else if (s.table && s.atPost) for (const g of GameState.guests) if (!g.vip && Math.hypot(g.x - s.x, g.y - s.y) < RANGE.entertainer) t[2](s, g, k);
      continue;
    }
    if (t[2].length === 1) { t[2](s); continue; } // traits about the staff member themselves
    for (const g of GameState.guests) if (!g.dead && !g.vip && Math.hypot(g.x - s.x, g.y - s.y) < RANGE[s.role]) t[2](s, g, k);
  } // a Season high roller's mood is the host's job, so staff traits leave them alone (the season bot never sees traits)
}
