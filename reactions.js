// Guests noticing each other: a cheer around a big win, a crowd turning for a huge one, a tilted player
// snapping at the table, couples asking each other to dance by the piano or the DJ late at night.
// Screen only (reactHooks.on is set by main.js) and on its own dice, so the balance sweep never sees it.
import { GameState, hasDealer } from './state.js';

export const reactHooks = { on: false };
let seed = 777;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const pickOf = list => list[Math.floor(rnd() * list.length)];
const near = (a, b, r) => Math.hypot(a.x - b.x, a.y - b.y) < r;
const free = g => !g.thoughtBubble && !g.dead && g.state !== 'LEAVING';

// From a won round (roomitems.onRound): neighbours cheer, and for a really big one the room turns to look.
export function reactWin(g, bet) {
  const late = Math.floor(GameState.timeOfDay / 60) < 4; // after midnight the room gets louder
  if (!reactHooks.on || (bet < (late ? 40 : 100) && !g.whale)) return;
  const big = bet >= 1000;
  for (const o of GameState.guests) {
    if (o === g || o.vip || !near(o, g, big ? 6 : 2.6)) continue; // a high roller's mood is the host's job
    if (big) o.faceToward(g.x, g.y);
    if (free(o) && rnd() < (big ? 0.5 : 0.35)) {
      o.say(pickOf(['Nice one!', 'Whoa!', 'Lucky!', 'Way to go!', 'Let it ride!']), 'good', 2);
      o.happiness = Math.min(100, o.happiness + (big ? 3 : 1.5));
    }
  }
}

// Every sim tick while a screen is up.
export function reactionsTick() {
  if (!reactHooks.on || GameState.tick % 4) return;
  const gs = GameState.guests;
  // A tilted player snaps at someone at the same table; a guard nearby settles it.
  const hot = gs.find(g => g.tilt > 75 && g.state === 'GAMBLING' && free(g) && g.target?.users.length > 1 && rnd() < 0.25);
  if (hot) {
    const other = hot.target.users.find(u => u !== hot && free(u));
    hot.say(pickOf(['Quit breathing on my cards!', 'You\'re jinxing me!', 'Back off, pal!']), 'bad', 2.6);
    if (other) {
      other.faceToward(hot.x, hot.y);
      other.say(pickOf(['Hey, easy!', 'Relax, buddy', 'Somebody call security']), 'bad', 2.4);
      if (!other.vip) other.happiness -= 3;
    }
    const guard = GameState.staff.find(s => s.role === 'guard' && near(s, hot, 5));
    if (guard) { guard.say('Settle down, folks', 'neutral', 2.2); hot.tilt = Math.max(0, hot.tilt - 25); }
  }
  const h = Math.floor(GameState.timeOfDay / 60);
  // After midnight the night owls get rowdy.
  if (h < 4) {
    const owl = gs.find(g => g.persona === 'lush' && free(g) && rnd() < 0.08);
    if (owl) owl.say(pickOf(['Woo!', 'Another round for everybody!', 'Who wants to dance?', 'The night is young!']), 'good', 2.2);
  }
  // Late at night, near live music, two idle guests pair up for a dance.
  if (h < 21 && h >= 3) return;
  const music = GameState.objects.filter(o => (o.type === 'piano_bar' || o.type === 'dj_booth') && hasDealer(o));
  for (const m of music) {
    const idle = gs.filter(g => free(g) && g.state !== 'GAMBLING' && !g.using && near(g, { x: m.x + 1, y: m.y + 1 }, 5));
    if (idle.length < 2 || rnd() > 0.3) continue;
    const [a, b] = [idle[0], idle.find(g => g !== idle[0] && near(g, idle[0], 2.5))];
    if (!b) continue;
    a.faceToward(b.x, b.y); b.faceToward(a.x, a.y);
    a.say('Care to dance?', 'neutral', 2.2);
    b.say('I\'d love to', 'good', 2.4);
    a.happiness = Math.min(100, a.happiness + 4); b.happiness = Math.min(100, b.happiness + 4);
  }
}
