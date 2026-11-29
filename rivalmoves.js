// The Silver Spur fights back: a cut-price buffet, free suites for your whales, a spy on your floor.
// Each move is a card with answers. And you can strike first from the Finance page: send a heckler
// to their lounge, or steal their headliner. Screen only (rivalHooks.show), on its own dice.
import { GameState, earn, fmtMoney } from './state.js';
import { claimCard } from './cards.js';
import { rivalName } from './rival.js';
import { chatter } from './chatter.js';
import { sfx } from './sound.js';

export const rivalHooks = { show: null, notify: () => {} }; // set by main.js
let seed = 8642;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const R = () => (GameState.rival ||= { rep: 2.8, promo: 0, ahead: false, boughtOut: false });
const fx = () => (R().fx ||= {});
const on = k => (GameState.rival?.fx?.[k] || 0) > 0;
const nudgeRep = d => { GameState.reputation = Math.max(0, Math.min(5, GameState.reputation + d)); };
const nudgeRival = d => { R().rep = Math.max(1, Math.min(5, R().rep + d)); };
const outcome = (title, body) => ({ title, kicker: 'What came of it', body: `<p>${body}</p>` });

// Read by rival.js and upgrades.js.
export const rivalMoveArrivals = () => (on('buffet') ? 0.85 : 1) * (on('headliner') ? 1.3 : 1);
export const rivalMoveWhales = () => (on('suites') ? 0.5 : 1);

const MOVES = {
  buffet: () => {
    const N = rivalName();
    return {
      kicker: 'Across the Strip', title: `${N} opened a $1.99 buffet`,
      body: '<p>There is a line around the block for their prime rib. Some of it is your walk-in trade.</p>',
      choices: [
        { label: 'Match it with your own buffet', sub: '-$8,000: cancels their pull', act: () => { earn(-8000, 'marketing'); return outcome('Prime rib for everyone', 'Your buffet opens tonight and the line splits down the middle.'); } },
        { label: 'Spread rumours about their kitchen', sub: '-$3,000: a gamble', act: () => {
          earn(-3000, 'marketing');
          if (rnd() < 0.55) { nudgeRival(-0.3); return outcome('Food poisoning, allegedly', `The papers print the rumour. ${N}'s buffet empties overnight.`); }
          fx().buffet = 48; nudgeRep(-0.1);
          return outcome('It backfired', 'A reporter traced the rumour back to you. Their buffet is busier than ever.');
        } },
        { label: 'Ignore it', sub: '15% fewer walk-ins for 2 days', act: () => { fx().buffet = 48; } },
      ],
    };
  },
  suites: () => ({
    kicker: 'Across the Strip', title: `${rivalName()} is offering your whales free suites`,
    body: '<p>Their hosts are working the airport, handing your best customers keys to the penthouse.</p>',
    choices: [
      { label: 'Comp suites of your own', sub: '-$10,000: your whales stay loyal', act: () => { earn(-10000, 'comps'); } },
      { label: 'Let them go', sub: 'Half as many whales for 2 days', act: () => { fx().suites = 48; } },
    ],
  }),
  spy: () => ({
    kicker: 'Security', title: 'A spy on your floor',
    body: `<p>Your guards spotted a man from ${rivalName()} writing down your table limits and counting your staff.</p>`,
    choices: [
      { label: 'Throw him out', sub: 'Free, and the end of it' },
      { label: 'Feed him false numbers', sub: 'Their next plans go wrong', act: () => { nudgeRival(-0.2); return outcome('Bad intelligence', 'They raised their limits on a hunch from your fake numbers. Their regulars walked.'); } },
      { label: 'Turn him into a double agent', sub: '-$5,000: he reports back on them', act: () => { earn(-5000, 'security'); nudgeRival(-0.3); fx().buffet = 0; fx().suites = 0; return outcome('Our man inside', 'Every promotion they plan now lands on your desk first. You get ahead of all of them.'); } },
    ],
  }),
};

// Once an in-game hour.
export function rivalMovesHour() {
  const f = GameState.rival?.fx;
  if (f) for (const k in f) if (f[k] > 0) f[k]--;
  if (!rivalHooks.show || R().boughtOut) return;
  const s = GameState, h = Math.floor(s.timeOfDay / 60);
  if (h !== 14 || s.day < 5 || s.day - (R().lastMove || 0) < 3 || rnd() > 0.5 || !claimCard()) return;
  R().lastMove = s.day;
  const keys = Object.keys(MOVES);
  sfx('card');
  rivalHooks.show(MOVES[keys[Math.floor(rnd() * keys.length)]]());
}

// ---- your own dirty tricks, from the Finance page --------------------------------------
export const TRICKS = {
  heckler: { label: 'Send a heckler to their lounge', cost: 5000, blurb: 'Their stars drop; 25% chance you get caught' },
  headliner: { label: 'Steal their headliner', cost: 15000, blurb: '+30% walk-ins for 12 hours, their stars dip' },
};
export function playTrick(id) {
  const t = TRICKS[id], s = GameState;
  if (R().boughtOut) return 'You own them now';
  if ((R().lastTrick || 0) >= s.day) return 'One trick a day';
  if (s.cash < t.cost) return 'Not enough cash';
  earn(-t.cost, 'marketing'); R().lastTrick = s.day;
  if (id === 'heckler') {
    if (rnd() < 0.25) { nudgeRep(-0.15); rivalHooks.notify('Your heckler got caught and named you. Embarrassing.', 'bad'); chatter('A heckler at the Silver Spur turned out to be on your payroll.', 'bad'); }
    else { nudgeRival(-0.25); rivalHooks.notify(`Your heckler ruined ${rivalName()}'s lounge show.`, 'good'); }
  } else {
    fx().headliner = 12; nudgeRival(-0.1);
    rivalHooks.notify(`You signed ${rivalName()}'s headliner. The crowd follows them across the street.`, 'good');
  }
  sfx('cash');
  return '';
}
export function tricksHTML() {
  return `<div class="rival-tricks">${Object.entries(TRICKS).map(([id, t]) => `<button class="ink-btn" data-trick="${id}">${t.label}, ${fmtMoney(t.cost)}<small>${t.blurb}</small></button>`).join('')}</div>`;
}
// One listener for the trick buttons, wherever the Finance page draws them.
export function initTricks(onChange) {
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-trick]');
    if (!b) return;
    const why = playTrick(b.dataset.trick);
    if (why) { sfx('error'); rivalHooks.notify(why, 'bad'); }
    onChange();
  });
}
