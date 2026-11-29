// The Strip outside the front doors: passers-by on the sidewalk, traffic in both lanes, and the
// casino's own sign, which grows with the rating. Purely for show: nothing here touches the
// simulation, and it keeps its own dice so the game's random sequence is never shifted.
import { GameState, ENTRANCE, SIDEWALK_Y, GRID, fmtMoney } from './state.js';
import { chatter } from './chatter.js';
import { GUEST_SPRITES } from './entities.js';

let seed = 4242;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const walkers = [], cars = [];
// Where things enter and leave, out where the street fades into the dark, and the two traffic lanes;
// both follow the size of the casino on screen (room.py lays the street the same way).
const END = { a: -20, b: 44 }, ENDS = [0, 0];
const LANES = [{ dy: 3.2, y: 27.2, dir: -1, rot: 2 }, { dy: 5.9, y: 29.9, dir: 1, rot: 0 }];
function fitStreet() {
  ENDS[0] = END.a; ENDS[1] = GRID + 20;
  for (const l of LANES) l.y = GRID + l.dy;
}
// Called when the player switches casinos: the old street empties.
export function resetStreet() { walkers.length = 0; cars.length = 0; fitStreet(); }
fitStreet();
const CARS = ['car_teal', 'car_cherry'];
let nextId = 90000;

export function updateStreet(dt, speed) {
  const s = Math.min(speed, 4);
  if (!s) { for (const w of walkers) w.moving = false; return; }
  const h = Math.floor(GameState.timeOfDay / 60), busy = BUSY[h];
  if (walkers.length < 22 * busy && rnd() < dt * s * 1.1 * busy) {
    const dir = rnd() < 0.5 ? 1 : -1, dawn = h >= 5 && h < 8, sweeper = dawn && walkers.filter(w => w.sweeper).length < 2 && rnd() < 0.5;
    walkers.push({ id: nextId++, x: dir > 0 ? ENDS[0] : ENDS[1], y: SIDEWALK_Y - 0.45 + rnd() * 0.9, dir, v: sweeper ? 0.45 : 1.1 + rnd() * 0.7, sweeper,
      sprite: sweeper ? 'janitor' : GUEST_SPRITES[Math.floor(rnd() * GUEST_SPRITES.length)], fx: dir, fy: 0, moving: true, walkPhase: rnd() * 6 });
  }
  armoredCar(dt * s);
  if (cars.filter(c => !c.armored).length < 10 * busy && rnd() < dt * s * 0.45 * busy) {
    const lane = LANES[rnd() < 0.5 ? 0 : 1];
    if (!cars.some(c => c.lane === lane && Math.abs(c.cx - (lane.dir > 0 ? ENDS[0] : ENDS[1])) < 5)) {
      cars.push({ id: nextId++, lane, cx: lane.dir > 0 ? ENDS[0] : ENDS[1], v: 3 + rnd() * 1.6, type: CARS[Math.floor(rnd() * CARS.length)] });
    }
  }
  for (const w of walkers) { w.x += w.dir * w.v * dt * s; w.moving = true; w.walkPhase += dt * s * 9; }
  for (const c of cars) if (!(c.wait > 0)) c.cx += c.lane.dir * c.v * dt * s;
  for (let i = walkers.length - 1; i >= 0; i--) if (walkers[i].x < ENDS[0] - 1 || walkers[i].x > ENDS[1] + 1) walkers.splice(i, 1);
  for (let i = cars.length - 1; i >= 0; i--) if (cars[i].cx < ENDS[0] - 2 || cars[i].cx > ENDS[1] + 2) cars.splice(i, 1);
}

// How busy the Strip is at each hour: thin at dawn, packed after dark.
const BUSY = [1, .8, .6, .35, .2, .2, .25, .35, .45, .5, .55, .55, .6, .6, .6, .65, .7, .8, .9, 1, 1, 1, 1, 1];

// At 6 AM an armored car pulls up at the doors for the night's takings, waits, and drives off.
let armoredDay = 0, limoWaiting = null;
// A celebrity's limo (visitors.js): drives up, and onStop lets the star out at the doors.
export function sendLimo(onStop) { limoWaiting = onStop; }
function armoredCar(dt) {
  const s = GameState;
  if (s.timeOfDay >= 6 * 60 && s.timeOfDay < 6 * 60 + 30 && armoredDay !== s.day && s.objects.length) {
    armoredDay = s.day;
    const lane = LANES[0], take = s.ledger.hours.slice(-24).reduce((n, hr) => n + Math.max(0, hr.kinds.game || 0), 0);
    cars.push({ id: nextId++, lane, cx: ENDS[1], v: 3, type: 'armored_car', armored: true, stopAt: ENTRANCE.x + 0.5, take });
  }
  if (limoWaiting) { cars.push({ id: nextId++, lane: LANES[0], cx: ENDS[1], v: 3.4, type: 'limo', armored: true, w: 3, stopAt: ENTRANCE.x + 0.5, onStop: limoWaiting }); limoWaiting = null; }
  for (const c of cars) {
    if (!c.armored || c.done) continue;
    if (c.wait > 0) { if ((c.wait -= dt) <= 0) c.done = true; continue; }
    if (c.cx <= c.stopAt) {
      c.cx = c.stopAt; c.wait = 6;
      c.onStop?.();
      if (c.take > 0) chatter(`The armored car collected ${fmtMoney(c.take)} from last night's tables.`, 'good');
    }
  }
}

// The sign by the doors: a lit board, then a pylon at 3 stars, then a starburst tower at 4.
const signTier = () => (GameState.reputation >= 4 ? 3 : GameState.reputation >= 3 ? 2 : 1);
const sign = () => ({ id: 89999, x: ENTRANCE.x - 4, y: GRID + 0.35, w: 1, h: 1, rot: 0 });

// Things to depth-sort with the floor: { key, o } for props, { key, m } for people.
// Fades people and cars out where the baked street fades into the dark (pack.py), so nothing floats there.
const fadeAt = x => Math.max(0, Math.min(1, (x - ENDS[0]) / 10, (ENDS[1] - x) / 10));
export function streetItems() {
  const out = walkers.map(m => ({ key: m.x + m.y, pri: 1, m, fade: fadeAt(m.x) }));
  for (const c of cars) out.push({ key: c.cx + c.lane.y + 1, pri: 0, fade: fadeAt(c.cx), o: { id: c.id, type: c.type, x: c.cx - (c.w || 2) / 2, y: c.lane.y - 0.5, w: c.w || 2, h: 1, rot: c.lane.rot } });
  const S = sign();
  out.push({ key: S.x + S.y + 1, pri: 0, o: { ...S, type: `sign_${signTier()}` } });
  return out;
}
