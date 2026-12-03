// Who each guest is: a name, a reason for being in Las Vegas, what is on their mind right now, and for
// regulars, a story that moves on a step with every visit. Display only: nothing here rolls the
// simulation's dice (choices come from a hash of the guest's id), so the balance sweep is untouched.
import { groupName } from './visitors.js';
import { GameState } from './state.js';
import { gridToScreen, camera } from './iso.js';
import { FIRST, LAST, PERSONAS } from './persona.js';

// Integer multiplies (Math.imul): plain * on 32-bit numbers loses the low bits, and nearly every guest was called Sal.
const hash = (n, salt = 0) => { let h = (Math.imul(n, 2654435761) + Math.imul(salt, 40503)) >>> 0; h ^= h >>> 13; h = Math.imul(h, 1274126177) >>> 0; return (h ^ (h >>> 16)) >>> 0; };
const pick = (list, n, salt) => list[hash(n, salt) % list.length];

export const nameOf = g => g.celeb?.name || g.regular?.name || `${pick(FIRST, g.id, 1)} ${pick(LAST, g.id, 2)}`; // cheaters too: a name must not give them away

const REASONS = ['Proposing tonight', 'Here for a bachelor party', 'Celebrating a promotion', 'Spending a lottery win', 'Drove in from Phoenix',
  'Hiding from the in-laws', 'First time in Las Vegas', 'In town for the late show', 'Forty years married today', 'Just out of the Army',
  'At a sales convention', 'Wearing the lucky socks', 'Blowing off steam after a divorce', 'Celebrating a big sale', 'Dared by a friend'];
export const reasonOf = g => (g.celeb ? g.celeb.reason : g.fan ? 'Following their favourite star' : groupName(g) ? `Here with ${groupName(g)}` : g.whale ? 'Money is no object' : g.cheater ? 'Says he is "just visiting"' : pick(REASONS, g.id, 3));

// One running story per regular, one step further along each visit.
const ARCS = [
  ['Saving up for a ring', 'Proposing at the piano tonight', 'Engaged, and booking the wedding here', 'Back for the anniversary'],
  ['Down on their luck, playing small', 'Hit a nice run last week', 'Swears they have a system now', 'The system did not work'],
  ['Opening a diner across town', 'The diner is packed every night', 'Bought a second diner', 'Retired rich, playing for fun'],
  ['Writing a novel about Las Vegas', 'Your casino is in chapter three', 'The book found a publisher', 'Signing copies at the bar tonight'],
  ['Starting over after a divorce', 'Met someone at the bar last time', 'Back with the new sweetheart', 'Wedding at the chapel down the Strip'],
  ['Fresh out of the Army', 'Dealing cards at the Silver Spur now', 'Thinking of dealing here instead', 'Says your floor is the best in town'],
];
export function storyOf(g) {
  const r = g.regular;
  if (!r) return '';
  const arc = ARCS[hash([...r.name].reduce((n, c) => n + c.charCodeAt(0), 0), 4) % ARCS.length];
  return arc[Math.min(arc.length, r.visits || 1) - 1];
}

// What they are thinking right now, from how their night is going.
export function thoughtOf(g) {
  const net = g.cash - g.initialCash;
  if (g.cheater && hash(g.id, 5) % 10 < 7) return 'Keeps glancing at the dealer\'s hands';
  if (g.celeb) return g.happiness >= 70 ? 'What a charming little room' : g.happiness < 40 ? 'Get me out of here' : 'Somewhere more exclusive, darling?';
  if (g.state === 'LEAVING') return g.happiness > 60 ? 'What a night. I\'ll be back' : 'Never again';
  if (g.tilt > 60) return 'This table is rigged';
  if (net < -g.initialCash * 0.7) return pick(['Lost my rent money', 'Just one more and I\'m square', 'How do I explain this at home?'], g.id, 6);
  if (net > g.initialCash * 0.5) return pick(['Should I cash out while I\'m ahead?', 'Drinks are on me tonight!', 'I can\'t lose!'], g.id, 7);
  if (g.thirst > 75) return 'I could really use a drink';
  if (g.bladder > 80) return 'Where is the restroom?';
  if (g.whale) return 'Bring me the good champagne';
  if (g.happiness > 80) return 'Best night in years';
  if (g.happiness < 30) return 'This place is a bust';
  if (g.state === 'ENTERING' && g.patience < 8) return 'Is there a free seat anywhere?';
  return { tourist: 'Wait till the folks back home hear about this', local: 'Same seat every Friday', sharp: 'Raise the limits and we\'ll talk', lush: 'Another round!' }[g.persona] || 'Feeling lucky';
}

export function labelOf(g) {
  if (g.celeb) return 'Celebrity';
  if (g.fan) return 'Fan';
  if (g.whale) return 'Whale';
  if (g.leader) return 'With a whale\'s party';
  if (g.regular) return `Regular, visit ${g.regular.visits || 1}`;
  return g.persona ? PERSONAS[g.persona].label : 'Guest';
}

// The guest or staff member under a screen point, front-most first. Sprites stand about 58 px tall at zoom 1.
export function pickPerson(sx, sy) {
  const z = camera.zoom;
  let best = null, bestKey = -Infinity;
  for (const m of [...GameState.guests, ...GameState.staff]) {
    if (m.dead) continue;
    const p = gridToScreen(m.x, m.y);
    if (Math.abs(sx - p.x) > 13 * z || sy > p.y + 6 * z || sy < p.y - 60 * z) continue;
    if (m.x + m.y > bestKey) { best = m; bestKey = m.x + m.y; }
  }
  return best;
}
