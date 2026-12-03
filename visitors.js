// Who walks through the door: celebrities who arrive by limo with fans and photographers in tow, and
// conventions booked a day ahead that bring a crowd with one favourite game.
// Screen only (visitorHooks.makeGuest is set by main.js), on its own dice, so the balance bot never sees it.
import { GameState, ENTRANCE, CATALOG, ROOMS, roomAt, isUnlocked, earn, fmtMoney } from './state.js';
import { claimCard } from './cards.js';
import { announce } from './fx.js';
import { chatter } from './chatter.js';
import { sfx } from './sound.js';
import { gridToScreen, camera } from './iso.js';

export const visitorHooks = { makeGuest: null, show: null, notify: () => {}, limo: () => {} }; // set by main.js
let seed = 1357;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const pickOf = l => l[Math.floor(rnd() * l.length)];
const v = () => (GameState.visitors ||= { lastCeleb: 0, buzz: 0, contract: null, lastOffer: 0 });
const hourNow = () => Math.floor(GameState.timeOfDay / 60);
const nudgeRep = d => { GameState.reputation = Math.max(0, Math.min(5, GameState.reputation + d)); };

// ---- celebrities -----------------------------------------------------------------------
const CELEBS = [
  { name: 'Johnny Velvet', sprite: 'crooner', reason: 'Between shows at the Starlite' },
  { name: 'Rita Marlowe', sprite: 'starlet', reason: 'In town for a film premiere' },
  { name: 'The Great Mystico', sprite: 'magician', reason: 'Looking for a new stage' },
  { name: 'Bobby Rocket', sprite: 'elvis', reason: 'On a rockabilly tour' },
  { name: 'Lola Fontaine', sprite: 'showgirl', reason: 'The star of the Jubilee revue' },
  { name: 'Dizzy Coolidge', sprite: 'jazz_sax', reason: 'Jamming on the Strip all week' },
];
export const celebOnFloor = () => GameState.guests.find(g => g.celeb && !g.dead);
let flashes = [];

function celebArrives(c) {
  const make = visitorHooks.makeGuest, s = GameState;
  const star = make();
  Object.assign(star, { celeb: c, regular: null, group: null, sprite: c.sprite, persona: 'sharp', whale: false, happiness: 60, stay: 260, patience: 90, cash: 7000, initialCash: 7000, x: ENTRANCE.x + 0.5, y: ENTRANCE.y + 0.6 });
  s.guests.push(star);
  for (let i = 0; i < 4; i++) { // fans who follow the star from table to table
    const f = make();
    Object.assign(f, { leader: star, fan: true, regular: null, group: null, patience: 90, x: ENTRANCE.x + 0.5, y: ENTRANCE.y + 0.9 });
    s.guests.push(f);
  }
  announce('CELEBRITY SIGHTING', `${c.name} just stepped out of a limo`);
  chatter(`${c.name} is on your floor, fans and photographers in tow.`, 'good');
  visitorHooks.notify(`${c.name} is here. Seat them somewhere exclusive and shake their hand.`, 'goal');
  sfx('vip');
  star.flashUntil = performance.now() + 25000;
}

// Every few minutes: a star wants somewhere exclusive (a high-limit room, or a sofa close by).
function celebMood(g) {
  const room = roomAt(Math.floor(g.x), Math.floor(g.y));
  const posh = room?.highLimit || GameState.objects.some(o => o.type === 'lounge_sofa' && Math.hypot(o.x + 1 - g.x, o.y + 0.5 - g.y) < 4);
  g.happiness = Math.max(0, Math.min(100, g.happiness + (posh ? 1.5 : -1.2)));
  if (!posh && !g.thoughtBubble && rnd() < 0.3) g.say('Is there somewhere more private?', 'bad', 2.6);
}

function celebLeaves(g) {
  const c = g.celeb;
  g.celebDone = true;
  if (g.happiness >= 70) {
    nudgeRep(0.15); v().buzz = 12;
    visitorHooks.notify(`${c.name} had a wonderful night. Tomorrow's papers will be full of your casino.`, 'good');
    chatter(`Photos of ${c.name} at your tables are on every front page.`, 'good');
  } else if (g.happiness < 40) {
    nudgeRep(-0.1);
    visitorHooks.notify(`${c.name} left early and told the press your room was "strictly small-time".`, 'bad');
  } else visitorHooks.notify(`${c.name} has left. A pleasant evening, nothing more.`);
}

// ---- conventions ---------------------------------------------------------------------------
const GROUPS = [
  { id: 'dentists', name: 'the dentists\' convention', title: 'Dentists of America', games: ['craps_table', 'blackjack_table'] },
  { id: 'shriners', name: 'the Shriners', title: 'Shriners on a weekend out', games: ['roulette_table', 'craps_table'] },
  { id: 'bowlers', name: 'the bowling league', title: 'The bowling league finals party', games: ['slot_machine', 'big_wheel'] },
  { id: 'oilmen', name: 'the Texas oilmen', title: 'Texas oilmen in town', games: ['poker_table', 'baccarat_table', 'pai_gow_table', 'blackjack_table'] },
  { id: 'teachers', name: 'the schoolteachers', title: 'Schoolteachers on summer break', games: ['three_card_table', 'blackjack_table', 'slot_machine'] },
  { id: 'studio', name: 'the studio crew', title: 'A movie studio wrap party', games: ['baccarat_table', 'roulette_table', 'craps_table'] },
];
export const contractToday = () => { const c = GameState.visitors?.contract; return c && c.accepted && c.day === GameState.day ? c : null; };

function offerContract() {
  const s = GameState, grp = pickOf(GROUPS);
  const game = grp.games.find(id => isUnlocked(id) && (!CATALOG[id].room || ROOMS.some(r => r.id === CATALOG[id].room))) || 'blackjack_table';
  const target = Math.round(20 + s.reputation * 8), reward = target * 450;
  const c = { group: grp.id, name: grp.name, game, target, reward, day: s.day + 1, served: 0, exits: 0, happy: 0, accepted: false };
  v().contract = c; v().lastOffer = s.day;
  return {
    kicker: 'A booking for tomorrow', title: grp.title,
    body: `<p>About ${target * 2} of them are coming in tomorrow, and they love the <b>${CATALOG[game].name}</b>. Get <b>${target}</b> of them playing it and keep them happy, and their organisers pay <b>${fmtMoney(reward)}</b>.</p>`,
    choices: [
      { label: 'Take the booking', sub: `${fmtMoney(reward)} if ${target} of them play the ${CATALOG[game].name} and leave happy`, act: () => { c.accepted = true; } },
      { label: 'Turn it down', act: () => { v().contract = null; } },
    ],
  };
}

// Called from persona.applyPersona for ordinary guests: on the day, many of them belong to the group.
export function joinGroup(g) {
  const c = contractToday();
  if (c && rnd() < 0.45) g.group = c.group;
}
export const groupLikes = (g, type) => { const c = contractToday(); return c && g.group === c.group && type === c.game ? 3 : 1; };
export function groupPlayed(g, obj) { // counted the first time a member plays their favourite, so the pill moves live
  const c = contractToday();
  if (c && g.group === c.group && obj.type === c.game && !g.playedFav) { g.playedFav = true; c.served++; }
}
export function groupExit(g) {
  const c = GameState.visitors?.contract;
  if (!c || !c.accepted || g.group !== c.group) return;
  c.exits++; c.happy += g.happiness;
}
export const groupName = g => (g.group && GameState.visitors?.contract?.group === g.group ? GameState.visitors.contract.name : '');

function settleContract() {
  const c = v().contract;
  v().contract = null;
  const avg = c.exits ? c.happy / c.exits : 0, ok = c.served >= c.target && avg >= 55;
  if (ok) { earn(c.reward, 'contracts'); nudgeRep(0.05); }
  else nudgeRep(-0.05);
  return {
    kicker: 'The organisers settle up', title: ok ? 'A booking well kept' : 'They expected more',
    body: `<p>${c.served} of ${c.name} played the ${CATALOG[c.game].name} (you needed ${c.target}), and they left ${avg >= 70 ? 'delighted' : avg >= 55 ? 'happy enough' : 'grumbling'}.</p>
      <p>${ok ? `They pay the ${fmtMoney(c.reward)} and promise to come back next year.` : 'No fee, and a few sharp words to the press.'}</p>`,
  };
}

// ---- clocks -------------------------------------------------------------------------------
export const visitorArrivals = () => (v().buzz > 0 ? 1.25 : 1) * (contractToday() ? 1.3 : 1);

// Once an in-game hour.
export function visitorsHour() {
  if (!visitorHooks.makeGuest) return;
  const s = GameState, h = hourNow(), st = v();
  if (st.buzz > 0) st.buzz--;
  const c = st.contract;
  if (c && c.accepted && s.day > c.day && h === 6) return visitorHooks.show(settleContract());
  if (c && !c.accepted && s.day >= c.day) st.contract = null;
  if (c && c.accepted && c.day === s.day && h === 9) visitorHooks.notify(`${c.name[0].toUpperCase() + c.name.slice(1)} arrive today. They love the ${CATALOG[c.game].name}.`, 'goal');
  if (!st.contract && h === 10 && s.day - st.lastOffer >= 2 && s.stats.visits >= 60 && rnd() < 0.5 && claimCard()) return visitorHooks.show(offerContract());
  if (h >= 19 && h <= 22 && !celebOnFloor() && s.day - st.lastCeleb >= 2 && s.reputation >= 2.5 && rnd() < 0.22) {
    st.lastCeleb = s.day;
    const celeb = pickOf(CELEBS);
    visitorHooks.limo(() => celebArrives(celeb));
  }
}

// Every sim tick.
export function visitorsTick() {
  if (!visitorHooks.makeGuest) return;
  for (const g of GameState.guests) {
    if (!g.celeb) continue;
    if (g.dead && !g.celebDone) celebLeaves(g);
    else if (!g.dead && GameState.tick % 5 === 0) celebMood(g);
  }
  const c = contractToday(), el = document.getElementById('contract');
  if (el) {
    el.classList.toggle('hidden', !c);
    if (c) el.textContent = `${c.name[0].toUpperCase() + c.name.slice(1)}: ${c.served} / ${c.target} played the ${CATALOG[c.game].name}`;
  }
}

// Photographers' flashbulbs around a star when they arrive and whenever they win.
export function drawPaparazzi(ctx) {
  const now = performance.now(), star = celebOnFloor();
  if (star && (now < star.flashUntil || star.state === 'GAMBLING') && rnd() < (now < star.flashUntil ? 0.25 : 0.04)) {
    flashes.push({ x: star.x + (rnd() - 0.5) * 3, y: star.y + (rnd() - 0.5) * 3, born: now });
  }
  flashes = flashes.filter(f => now - f.born < 220);
  for (const f of flashes) {
    const p = gridToScreen(f.x, f.y, 40), a = 1 - (now - f.born) / 220, r = 26 * camera.zoom;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const gr = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
    ctx.restore();
  }
}
