// Calls the player has to make: pit boss alerts about suspicious winners, the 8 PM rush at the door,
// and crises (a blackout, a bar fire, a burst pipe, the Outfit asking for a fee) whose choices last.
// Screen only, like story beats: nothing fires unless callHooks.show is wired (main.js), and the
// dice are the module's own, so the balance bot never sees any of it.
import { GameState, CATALOG, earn, fmtMoney, removeObject, isGame } from './state.js';
import { claimCard } from './cards.js';
import { perform } from './bossact.js';
import { nameOf } from './guests.js';
import { chatter } from './chatter.js';
import { sfx } from './sound.js';

export const callHooks = { show: null, notify: () => {}, focus: () => {} }; // set by main.js
let seed = 2468;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const pickOf = l => l[Math.floor(rnd() * l.length)];
const st = () => (GameState.calls ||= { fx: {}, mob: 'none', lastCrisis: 0, rushDay: 0, lastPit: -999 });
const fx = () => st().fx;
const on = k => (GameState.calls?.fx[k] || 0) > 0;
const nudgeRep = d => { GameState.reputation = Math.max(0, Math.min(5, GameState.reputation + d)); };
const hourNow = () => Math.floor(GameState.timeOfDay / 60);
const SLOTS = new Set(['slot_machine', 'diamond_slot']);

// ---- effects other systems read ------------------------------------------------------
export const callArrivals = () => (on('rope') ? 1.5 : 1) * (on('minimums') ? 0.7 : 1) * (on('comps') ? 1.2 : 1);
export const callWealth = () => (on('minimums') ? 1.6 : 1);
export const callWhales = () => (on('minimums') ? 2 : 1);
export const trashMult = () => (on('rope') ? 2 : 1);
export const blackout = () => on('outage');
export const closedNow = o => o.fire > 0 || o.closed > 0 || (blackout() && SLOTS.has(o.type));

// ---- pit boss calls ------------------------------------------------------------------
const TELLS_CHEAT = ['keeps touching his ear', 'only bets big when the shoe runs low', 'his partner signals from the bar', 'never looks at his own cards'];
const TELLS_HONEST = ['is tipping the dealer handsomely', 'is just riding a hot streak', 'is celebrating loudly with his table', 'is betting the same every hand'];
let pit = null;

// From roomitems.onRound: a winning streak at a table may draw the pit boss's eye.
export function watchStreak(g, obj, won, bet) {
  g.streak = won ? (g.streak || 0) + 1 : 0;
  if (!callHooks.show || pit || !won || !CATALOG[obj.type].requiresDealer || bet < 50) return;
  if (g.streak < (g.cheater ? 3 : 5) || GameState.tick - st().lastPit < 360) return;
  st().lastPit = GameState.tick;
  const honestTell = rnd() < (g.cheater ? 0.25 : 0.75); // tells are right most of the time, not always
  pit = { g, obj, tell: pickOf(honestTell ? TELLS_HONEST : TELLS_CHEAT), secs: 20, until: performance.now() + 20000 };
  showPit();
}

// The call panel: one at a time (the pit boss's or the doorman's), with a clock that runs out. The game keeps going.
function panel(kick, text, btns) {
  let el = document.getElementById('pitcall');
  if (!el) {
    el = document.createElement('div'); el.id = 'pitcall'; document.body.append(el);
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-pit]');
      if (b) pitChoice(b.dataset.pit);
    });
  }
  el.innerHTML = `<div class="pc-kick">${kick}</div><div class="pc-text">${text}</div>
    <div class="pc-btns">${btns.map(([id, label, sub]) => `<button data-pit="${id}">${label}${sub ? `<small>${sub}</small>` : ''}</button>`).join('')}</div>
    <span class="pc-time"><i></i></span>`;
  el.classList.remove('hidden');
  sfx('card');
}
function showPit() {
  const { g, obj, tell } = pit;
  panel('Pit boss call', `<b>${nameOf(g)}</b> has won ${g.streak} hands running at the ${CATALOG[obj.type].name}. The pit boss says he ${tell}.`,
    [['watch', 'Watch him'], ['ban', 'Throw him out'], ['ride', 'Let it ride']]);
}

function pitChoice(id) {
  if (!pit) return;
  if (pit.rush) { pit.rush[id]?.(); return closePit(); }
  const { g } = pit;
  if (id === 'watch') { callHooks.focus(g); return; }
  if (id === 'ban' && !g.dead && g.state !== 'LEAVING') {
    const whale = g.whale, wasCheat = g.cheater;
    perform(g, 'escort', callHooks.notify);
    if (!wasCheat && whale) nudgeRep(-0.1); // you insulted a whale in front of the whole room
    if (wasCheat) nudgeRep(0.01);
  }
  closePit();
}
function closePit() { pit = null; document.getElementById('pitcall')?.classList.add('hidden'); }

// Every frame: run the call's clock down; when it runs out, the streak plays on.
export function updatePit() {
  if (!pit) return;
  const now = performance.now();
  if (!GameState.tickSpeed) pit.until += now - (pit.seen || now); // pausing the game holds the call's clock too
  pit.seen = now;
  const left = (pit.until - now) / (pit.secs * 1000);
  const bar = document.querySelector('#pitcall .pc-time i');
  if (bar) bar.style.width = `${Math.max(0, left) * 100}%`;
  if (left <= 0 || pit.g?.dead) closePit();
}

// ---- the 8 PM rush --------------------------------------------------------------------
function rushCall() {
  const waiting = Math.round(GameState.guests.length * 0.6 + 10), compCost = waiting * 15;
  const set = k => { fx()[k] = 3; };
  pit = { secs: 30, until: performance.now() + 30000, rush: {
    rope: () => set('rope'), minimums: () => set('minimums'),
    comps: () => { earn(-compCost, 'comps'); set('comps'); for (const g of GameState.guests) { g.thirst = 0; g.happiness = Math.min(100, g.happiness + 10); } },
  } };
  panel('8 PM at the front doors', `<b>A crowd of ${waiting} at the rope.</b> Pick a door policy for the next 3 hours, or let the clock run out for business as usual.`,
    [['rope', 'Open the rope', '+50% guests, twice the mess'], ['minimums', 'Raise minimums', 'Fewer guests, more whales'], ['comps', 'Comp drinks', `${fmtMoney(-compCost)}, +20% guests`]]);
}

// ---- crises ---------------------------------------------------------------------------
const outcome = (title, body) => ({ title, kicker: 'What came of it', body: `<p>${body}</p>` });
const CRISES = {
  outage: {
    ok: s => s.objects.some(o => SLOTS.has(o.type)),
    card: () => {
      const cost = Math.round(Math.max(3000, GameState.cash * 0.01) / 100) * 100;
      return {
        kicker: 'Nevada Power', title: 'The lights just went out',
        body: '<p>A substation on the Strip blew. Your slot machines are dark and the floor is lit by exit signs.</p>',
        choices: [
          { label: 'Rent a generator truck', sub: `-${fmtMoney(cost)}: power back right away`, act: () => { earn(-cost, 'fines'); return outcome('Back in business', 'The generator rumbles in the alley and the reels spin again. Guests barely noticed.'); } },
          { label: 'Ride it out', sub: 'Slots dark for 2 hours, guests grumble', act: () => { fx().outage = 2; nudgeRep(-0.1); chatter('A blackout on the Strip left the slot floor dark.', 'bad'); } },
        ],
      };
    },
  },
  fire: {
    ok: s => s.objects.some(o => o.type === 'drink_bar'),
    card: () => {
      const bar = GameState.objects.find(o => o.type === 'drink_bar');
      bar.fire = 30;
      const janitors = GameState.staff.filter(x => x.role === 'janitor').length;
      return {
        kicker: 'Behind the bar', title: 'A flambé got out of hand',
        body: `<p>Flames are licking up the back bar. ${janitors ? `You have ${janitors} janitor${janitors > 1 ? 's' : ''} with extinguishers nearby.` : 'Nobody on staff has an extinguisher handy.'}</p>`,
        choices: [
          { label: 'Call the fire department', sub: '-$3,000: safe, the bar is closed for 3 hours', act: () => { earn(-3000, 'fines'); bar.fire = 0; bar.closed = 180; return outcome('Put out', 'The firemen hose down the bar. It reopens later tonight, a little damp.'); } },
          { label: 'Let the staff handle it', sub: janitors ? 'Probably fine' : 'Risky without janitors', act: () => {
            if (rnd() < (janitors ? 0.8 : 0.3)) { bar.fire = 0; nudgeRep(0.03); return outcome('Handled', 'Your crew smothers it in seconds. A couple of guests even applaud.'); }
            bar.fire = 0; removeObject(bar, 0); nudgeRep(-0.2);
            return outcome('The bar is gone', 'The fire takes the whole bar before it is out. The newspapers have a field day.');
          } },
        ],
      };
    },
  },
  pipe: {
    ok: s => s.objects.some(o => o.type === 'restroom'),
    card: () => ({
      kicker: 'Maintenance', title: 'A pipe burst in the restrooms',
      body: '<p>Water is pouring under the door. The restrooms need to close.</p>',
      choices: [
        { label: 'Call a plumber now', sub: '-$2,000: closed for an hour', act: () => { earn(-2000, 'fines'); for (const o of GameState.objects) if (o.type === 'restroom') o.closed = 60; } },
        { label: 'Wait for the morning crew', sub: 'Restrooms closed for 6 hours', act: () => { for (const o of GameState.objects) if (o.type === 'restroom') o.closed = 360; nudgeRep(-0.05); } },
      ],
    }),
  },
  mob: {
    ok: s => st().mob === 'none' && s.day >= 10,
    card: () => mobCard(),
  },
};

function mobFee() { return Math.round(Math.max(5000, GameState.cash * 0.02) / 500) * 500; }
function mobCard() {
  const fee = mobFee(), guards = GameState.staff.filter(x => x.role === 'guard').length;
  return {
    kicker: 'A man in a dark overcoat', title: 'The Outfit wants a word',
    body: `<p>He admires the place. It would be a shame if something happened to it. His friends ask <b>${fmtMoney(fee)}</b> a week to make sure nothing does.</p>`,
    choices: [
      { label: 'Pay the fee', sub: `-${fmtMoney(fee)} now, and again every week`, act: () => { earn(-fee, 'fines'); st().mob = 'paid'; st().mobDue = GameState.day + 7; } },
      { label: 'Tell him to get lost', sub: guards >= 2 ? 'Your guards will be ready' : 'You may need more guards', act: () => { st().mob = 'refused'; st().mobDue = GameState.day + 1 + Math.floor(rnd() * 3); } },
      { label: 'Call the FBI', sub: GameState.reputation >= 3.5 ? 'They might take a respected casino seriously' : 'They rarely listen to small houses', act: () => {
        if (rnd() < (GameState.reputation >= 3.5 ? 0.6 : 0.2)) { st().mob = 'gone'; nudgeRep(0.2); return outcome('Arrests on the Strip', 'Federal agents round up the crew. The papers call you the most honest house in town.'); }
        st().mob = 'refused'; st().mobDue = GameState.day + 1;
        return outcome('Nothing happens', 'The agents take notes and leave. The man in the overcoat heard about the call.');
      } },
    ],
  };
}

// The Outfit's follow-ups: a weekly fee, or a visit from their crew.
function mobHour(s) {
  const c = st();
  if (c.mob === 'paid' && s.day >= c.mobDue) {
    const fee = mobFee();
    return {
      kicker: 'The man in the overcoat is back', title: 'The weekly fee',
      body: `<p>Same time, same smile. <b>${fmtMoney(fee)}</b>.</p>`,
      choices: [
        { label: 'Pay again', sub: `-${fmtMoney(fee)}`, act: () => { earn(-fee, 'fines'); c.mobDue = s.day + 7; } },
        { label: 'Stop paying', sub: 'They will not take it well', act: () => { c.mob = 'refused'; c.mobDue = s.day + 1; } },
      ],
    };
  }
  if (c.mob === 'refused' && s.day >= c.mobDue) {
    c.mobDue = s.day + 5 + Math.floor(rnd() * 4);
    const guards = s.staff.filter(x => x.role === 'guard').length;
    if (guards >= 2 && rnd() < 0.7) { chatter('Your guards turned away three men in overcoats at the door.', 'good'); return outcome('Turned away at the door', 'Three heavies tried to come in. Your guards met them on the sidewalk, and they left without a word.'); }
    const games = s.objects.filter(isGame);
    const hit = games[Math.floor(rnd() * games.length)];
    if (!hit) return null;
    removeObject(hit, 0); nudgeRep(-0.1);
    chatter(`Vandals wrecked a ${CATALOG[hit.type].name} overnight. Nobody saw anything.`, 'bad');
    return outcome('A message from the Outfit', `Someone smashed a ${CATALOG[hit.type].name} to pieces. Hire more guards, or pay.`);
  }
  return null;
}

// ---- the hourly clock -------------------------------------------------------------------
export function callsHour() {
  const s = GameState;
  for (const k in st().fx) if (st().fx[k] > 0) st().fx[k]--;
  if (!callHooks.show) return;
  const h = hourNow(), c = st();
  if (h === 20 && s.day - (c.rushDay || -9) >= 2 && s.guests.length >= 15 && !pit) { c.rushDay = s.day; return rushCall(); }
  const follow = mobHour(s);
  if (follow) return callHooks.show(follow);
  if (s.day - c.lastCrisis < 4 || h < 11 || h > 23 || rnd() > 0.12) return;
  const options = Object.keys(CRISES).filter(k => CRISES[k].ok(s));
  if (!options.length || !claimCard(true)) return;
  c.lastCrisis = s.day;
  sfx('siren');
  callHooks.show(CRISES[pickOf(options)].card());
}

// Every sim tick: closures and fires burn down.
export function callsTick() {
  for (const o of GameState.objects) {
    if (o.closed > 0) o.closed--;
    if (o.fire > 0) o.fire--;
  }
}
