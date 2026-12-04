// The high-roller panel (Season mode), down the left side: one card per VIP on the floor with what the house is up
// or down on them, their bets, their mood, and what they need right now with how long you have. Their cards keep
// their buttons between refreshes (only the numbers change), so a click is never lost to a redraw.
import { GameState, fmtMoney } from './state.js';
import { vipsHere, act, blocked, budgetLeft, moveCost, resultOf, STYLES, COMPS, hostHooks } from './host.js';
import { callHooks } from './calls.js';
import { sfx } from './sound.js';

const $ = id => document.getElementById(id);
const short = n => (Math.abs(n) >= 1000 ? `$${(Math.abs(n) / 1000).toFixed(Math.abs(n) >= 10000 ? 0 : 1)}k` : `$${Math.round(Math.abs(n))}`);
const cards = new Map();
let open = null; // the card with its moves showing when nothing needs attention
const MOVE_LABEL = { drink: 'Drinks', dinner: 'Dinner', suite: 'Suite', credit: 'Marker', rebate: 'Rebate', raise: 'Limit up', lower: 'Limit down', door: 'Show out' };
const MOVE_TIP = {
  drink: 'A round on the house: a little happier, 20 more minutes', dinner: 'Dinner and a show: much happier, an hour more, settles a winner or a loser',
  suite: 'A suite for the night: they stay until closing and come back another night', credit: 'Lend them half their bankroll in chips; most pay it back',
  rebate: 'Refund a tenth of what they lose when they leave: free until then, calms a loser and brings them back', raise: 'Double their bets: twice the action, twice the swing',
  lower: 'Halve their bets: a safer night when the bank is due', door: 'Escort them out. Right for a card counter; an insult to anyone else',
};

// First-time tips: the first time each kind of moment comes up (in this browser), a short note says what it means
// and what usually works, and the clock waits until it is dismissed. main.js counts an open tip as busy.
const TIPS = {
  arrive: 'A high roller just walked in. The card shows what the house is up or down on them, their bets and, in the bar, their mood. When they need you the card lights up with a clock: answer before it runs out.',
  bored: 'Bored players head for the door. Drinks keep them at the table a while; dinner costs more and lasts longer.',
  up: 'Up big, they may cash out and walk with your money. Dinner or a suite keeps them playing, and the house edge brings it back.',
  tilt: 'Losing and angry, they may storm out and cost you stars. A rebate costs nothing until they leave; dinner calms them too.',
  spread: 'Watch the bets on this card: small, small, then five times as much. That jump is how a card counter plays, and at blackjack a counter beats the house. Show them out; anyone else would take it as an insult.',
  broke: 'Out of chips. A marker lends them half their bankroll so they keep playing; most pay it back, a happy player more often.',
};
const TIP_KEY = 'casino-empire-season-tips';
let tip = null, tipSpeed = 1, seen = null;
const seenTips = () => (seen ||= (() => { try { return JSON.parse(localStorage.getItem(TIP_KEY)) || []; } catch { return []; } })());
export const tipOpen = () => !!tip;
function showTip(kind) {
  if (tip || !TIPS[kind] || seenTips().includes(kind)) return;
  tip = kind; tipSpeed = GameState.tickSpeed || 1; GameState.tickSpeed = 0;
  const el = $('vips-tip');
  el.querySelector('p').textContent = TIPS[kind];
  el.classList.remove('hidden');
}
function closeTip() {
  seen = [...seenTips(), tip];
  try { localStorage.setItem(TIP_KEY, JSON.stringify(seen)); } catch { /* ignore */ }
  tip = null; $('vips-tip').classList.add('hidden');
  GameState.tickSpeed = tipSpeed;
}

export function initHostUI() {
  let el = $('vips');
  if (!el) {
    el = document.createElement('section'); el.id = 'vips'; el.setAttribute('aria-label', 'High rollers');
    $('left-col').append(el);
    el.addEventListener('click', onClick);
  }
  el.innerHTML = '<div class="vips-head"><b>High rollers</b><span id="vips-budget"></span></div><div id="vips-tip" class="vips-tip hidden" role="note"><p></p><button type="button" class="ink-btn" data-tip>Got it</button></div><div id="vips-list"></div><p id="vips-empty" class="dim">Nobody big on the floor yet.</p>';
  cards.clear();
  hostHooks.arrive = g => { sfx('vip'); hostHooks.notify(`${g.vip.name} just walked in with ${fmtMoney(g.vip.bank)} to play.`, 'goal'); };
}

function onClick(e) {
  if (e.target.closest('[data-tip]')) { closeTip(); return renderVips(); }
  const card = e.target.closest('.vip'), g = card && vipsHere().find(x => x.id === Number(card.dataset.id));
  if (!g) return;
  const b = e.target.closest('[data-move]');
  if (b) {
    const why = act(g, b.dataset.move);
    sfx(why ? 'error' : b.dataset.move === 'door' ? 'click' : 'cash');
    if (why) hostHooks.notify(why, 'bad');
    return renderVips();
  }
  if (e.target.closest('.vip-name')) { callHooks.focus(g); return; }
  open = open === g.id ? null : g.id;
  renderVips();
}

function makeCard(g) {
  const el = document.createElement('article');
  el.className = 'vip'; el.dataset.id = g.id;
  el.innerHTML = `<div class="vip-top"><button type="button" class="vip-name" title="Show me">${g.vip.name}</button><span class="vip-style"></span></div>
    <div class="vip-row"><span class="vip-res"></span><span class="vip-bets dim"></span></div>
    <div class="vip-mood" title="Mood: below a third they get bored and look for the door"><i></i></div><div class="vip-need hidden"><span></span><em><i></i></em></div>
    <div class="vip-moves hidden">${Object.keys(MOVE_LABEL).map(m => `<button type="button" data-move="${m}" title="${MOVE_TIP[m]}">${MOVE_LABEL[m]}<small></small></button>`).join('')}</div>`;
  return el;
}

// Called with the rest of the interface after every sim tick (main.js syncUI).
export function renderVips() {
  const list = $('vips-list'), s = GameState.season;
  if (!list || !s) return;
  const h = s.host;
  $('vips-budget').textContent = `Comps left ${short(budgetLeft())} of ${short(h.budget)}`;
  const here = vipsHere().filter(g => g.state !== 'LEAVING');
  for (const [id, el] of cards) if (!here.some(g => g.id === id)) { el.remove(); cards.delete(id); }
  here.sort((a, b) => (b.vip.need ? 1 : 0) - (a.vip.need ? 1 : 0) || a.id - b.id);
  for (const g of here) {
    let el = cards.get(g.id);
    if (!el) { el = makeCard(g); cards.set(g.id, el); }
    list.append(el); // keeps the order: who needs you first
    const v = g.vip, res = resultOf(g), shown = v.known ? 'counter' : v.style === 'counter' ? 'steady' : v.style; // a counter passes for a steady player until spotted
    el.querySelector('.vip-style').textContent = (v.known ? 'Card counter' : STYLES[shown].name) + (v.regular ? ' · regular' : '') + (v.limit !== 1 ? ` · limit x${v.limit}` : '');
    el.querySelector('.vip-style').title = STYLES[shown].blurb;
    const r = el.querySelector('.vip-res');
    r.textContent = `House ${res >= 0 ? '+' : '-'}${short(res)}`; r.className = `vip-res ${res >= 0 ? 'up' : 'down'}`;
    el.querySelector('.vip-bets').textContent = v.hands ? `bets ${short(v.lo)} to ${short(v.hi)}` : 'finding a table';
    const mood = el.querySelector('.vip-mood i');
    mood.style.width = `${Math.round(g.happiness)}%`; mood.className = g.happiness < 35 ? 'low' : g.happiness > 65 ? 'high' : '';
    const need = el.querySelector('.vip-need');
    need.classList.toggle('hidden', !v.need);
    if (v.need) {
      need.querySelector('span').textContent = v.need.text;
      need.querySelector('i').style.width = `${Math.max(0, (v.need.until - GameState.tick) / (v.need.until - v.need.from)) * 100}%`;
    }
    el.classList.toggle('needs', !!v.need);
    if (v.need && el.dataset.asked !== String(v.need.from)) { el.dataset.asked = v.need.from; sfx('ask'); } // so a need is heard when the eye is on the floor
    const showMoves = !!v.need || open === g.id;
    el.querySelector('.vip-moves').classList.toggle('hidden', !showMoves);
    if (showMoves) for (const b of el.querySelectorAll('[data-move]')) {
      const m = b.dataset.move, why = blocked(g, m), cost = moveCost(g, m);
      b.disabled = !!why; b.title = why || MOVE_TIP[m];
      b.querySelector('small').textContent = cost ? short(cost) : '';
    }
  }
  $('vips-empty').classList.toggle('hidden', here.length > 0);
  const spread = here.some(g => !g.vip.known && g.vip.hands >= 6 && g.vip.hi >= g.vip.lo * 5); // only a counter's bets jump that far (a chaser's reach about 3.75x)
  if (here.length && !s.over) showTip(here.find(g => g.vip.need)?.vip.need.kind || (spread ? 'spread' : 'arrive'));
}

// For the pace: someone needs the host, or has just arrived.
export const vipsWaiting = () => vipsHere().some(g => g.state !== 'LEAVING' && (g.vip.need || GameState.tick - g.vip.since < 4));
export { COMPS };
