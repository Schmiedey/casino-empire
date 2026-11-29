// The boss sits in at a blackjack table and plays the house's money: real blackjack
// (six-deck shoe, dealer stands on 17, blackjack pays 3 to 2, double on the first two cards).
// Near-even odds, so it is a thrill rather than a money machine. The clock stops while you play.
import { GameState, earn, fmtMoney } from './state.js';
import { sfx } from './sound.js';
import { chatter } from './chatter.js';

const BETS = [500, 2000, 10000];
const SUITS = [['♠', ''], ['♥', 'red'], ['♦', 'red'], ['♣', '']];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
let el = null, shoe = [], hand = null, resume = 1, table = null;

function newShoe() {
  shoe = [];
  for (let d = 0; d < 6; d++) for (const s of SUITS) for (const r of RANKS) shoe.push({ r, s });
  for (let i = shoe.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [shoe[i], shoe[j]] = [shoe[j], shoe[i]]; }
}
const draw = () => { if (shoe.length < 60) newShoe(); return shoe.pop(); };
function total(cards) {
  let t = 0, aces = 0;
  for (const c of cards) { if (c.r === 'A') { aces++; t += 11; } else t += ['J', 'Q', 'K'].includes(c.r) ? 10 : Number(c.r); }
  while (t > 21 && aces--) t -= 10;
  return t;
}
const isBJ = cards => cards.length === 2 && total(cards) === 21;
const cardHTML = (c, hidden) => (hidden ? '<span class="pc back"></span>'
  : `<span class="pc ${c.s[1]}">${c.r}<i>${c.s[0]}︎</i></span>`);

export function openBlackjack(obj) {
  table = obj;
  if (!el) { el = document.createElement('div'); el.id = 'bj'; document.body.append(el); el.addEventListener('click', onClick); }
  if (el.classList.contains('open')) return;
  resume = GameState.tickSpeed || 1; GameState.tickSpeed = 0;
  el.className = 'open';
  hand = null;
  render();
}

function close() {
  el.className = '';
  GameState.tickSpeed = GameState.bankrupt ? 0 : resume;
  GameState.boss?.say(GameState.stats.bossLast > 0 ? 'Still got it.' : 'Back to work.', 'neutral', 2);
}

function deal(bet) {
  hand = { bet, me: [draw(), draw()], dealer: [draw(), draw()], done: false, msg: '' };
  sfx('card');
  if (isBJ(hand.me) || isBJ(hand.dealer)) settle();
}

function dealerPlays() {
  while (total(hand.dealer) < 17) hand.dealer.push(draw());
}

function settle() {
  const h = hand, me = total(h.me), dl = total(h.dealer);
  let win = 0;
  if (isBJ(h.me) && !isBJ(h.dealer)) { win = Math.round(h.bet * 1.5); h.msg = 'Blackjack!'; }
  else if (isBJ(h.dealer) && !isBJ(h.me)) { win = -h.bet; h.msg = 'Dealer has blackjack'; }
  else if (me > 21) { win = -h.bet; h.msg = 'Bust'; }
  else if (dl > 21) { win = h.bet; h.msg = 'Dealer busts'; }
  else if (me > dl) { win = h.bet; h.msg = 'You win'; }
  else if (me < dl) { win = -h.bet; h.msg = 'Dealer wins'; }
  else h.msg = 'Push';
  h.done = true; h.win = win;
  if (win) earn(win, 'boss');
  const st = GameState.stats;
  st.bossHands = (st.bossHands || 0) + 1;
  st.bossNet = (st.bossNet || 0) + win;
  st.bossLast = win;
  if (win > 0) st.bossWins = (st.bossWins || 0) + 1;
  if (isBJ(h.me)) st.bossBlackjacks = (st.bossBlackjacks || 0) + 1;
  sfx(win > 0 ? 'win' : win < 0 ? 'error' : 'chip');
  if (Math.abs(win) >= 2000) chatter(win > 0 ? `The boss sat in at blackjack and took the table for ${fmtMoney(win)}.` : `The boss lost ${fmtMoney(-win)} at blackjack. Nobody is saying a word.`, win > 0 ? 'good' : 'bad');
}

function onClick(e) {
  const b = e.target.closest('button');
  if (!b) return;
  const a = b.dataset.a;
  if (a === 'leave') return close();
  if (a === 'bet') deal(Number(b.dataset.v));
  else if (a === 'hit') { hand.me.push(draw()); sfx('card'); if (total(hand.me) >= 21) { if (total(hand.me) <= 21) dealerPlays(); settle(); } }
  else if (a === 'stand') { dealerPlays(); settle(); }
  else if (a === 'double') { hand.bet *= 2; hand.me.push(draw()); sfx('card'); if (total(hand.me) <= 21) dealerPlays(); settle(); }
  else if (a === 'again') hand = null;
  render();
}

function render() {
  const cash = GameState.cash, h = hand, net = GameState.stats.bossNet || 0;
  let body;
  if (!h) {
    body = `<p>The dealer straightens up when you sit down. Pick a stake from the house bankroll.</p>
      <div class="bj-row">${BETS.map(v => `<button class="ink-btn" data-a="bet" data-v="${v}" ${cash < v ? 'disabled' : ''}>${fmtMoney(v)}</button>`).join('')}</div>`;
  } else {
    const hide = !h.done, me = total(h.me);
    body = `<div class="bj-hand"><small>Dealer${h.done ? `, ${total(h.dealer)}` : ''}</small><div>${h.dealer.map((c, i) => cardHTML(c, hide && i === 1)).join('')}</div></div>
      <div class="bj-hand"><small>The boss, ${me}. Stake ${fmtMoney(h.bet)}</small><div>${h.me.map(c => cardHTML(c)).join('')}</div></div>
      ${h.done ? `<p class="bj-msg ${h.win > 0 ? 'good' : h.win < 0 ? 'bad' : ''}">${h.msg}${h.win ? `: ${h.win > 0 ? '+' : '-'}${fmtMoney(Math.abs(h.win))}` : ''}</p>
        <div class="bj-row"><button class="ink-btn" data-a="again">Another hand</button></div>`
        : `<div class="bj-row"><button class="ink-btn" data-a="hit">Hit</button><button class="ink-btn" data-a="stand">Stand</button>
          <button class="ink-btn" data-a="double" ${h.me.length === 2 && cash >= h.bet ? '' : 'disabled'}>Double</button></div>`}`;
  }
  el.innerHTML = `<div class="paper card-box bj-box" role="dialog" aria-label="The boss plays blackjack">
    <div class="card-kicker">The boss sits in</div><h2>Blackjack</h2>${body}
    <p class="bj-foot">Bankroll ${fmtMoney(cash)}. Your record at the tables: ${net >= 0 ? '+' : '-'}${fmtMoney(Math.abs(net))}
    <button class="ghost-link" data-a="leave" ${h && !h.done ? 'disabled' : ''}>Leave the table</button></p></div>`;
}

export const blackjackOpen = () => !!el && el.classList.contains('open');
