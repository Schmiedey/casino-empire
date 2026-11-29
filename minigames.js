// The Boss plays the other games himself, with the house's money: a three-reel slot, a spin of the
// American roulette wheel, and a pass-line bet at craps. Each takes about ten seconds; fair-ish odds
// (a small edge, like the real thing). The clock stops while the overlay is open. Ledger kind 'boss'.
import { GameState, CATALOG, earn, fmtMoney } from './state.js';
import { sfx } from './sound.js';
import { chatter } from './chatter.js';

const BETS = [500, 2000, 10000];
let el = null, resume = 1, kind = null, busy = false, last = null;
const KIND = { slot_machine: 'slots', diamond_slot: 'slots', roulette_table: 'roulette', craps_table: 'craps' };
export const canPlayYourself = type => !!KIND[type];

export function openMinigame(obj) {
  kind = KIND[obj.type];
  if (!kind) return;
  if (!el) { el = document.createElement('div'); el.id = 'mg'; document.body.append(el); el.addEventListener('click', onClick); }
  resume = GameState.tickSpeed || 1; GameState.tickSpeed = 0;
  el.className = 'open';
  last = null; busy = false;
  render(`<p>${{ slots: 'One pull of the handle, on the house.', roulette: 'Pick a bet, then the croupier spins.', craps: 'A pass-line bet: 7 or 11 wins on the first roll, 2, 3 or 12 loses; anything else is the point.' }[kind]}</p>`);
}
export const minigameOpen = () => !!el && el.classList.contains('open');

function close() {
  el.className = '';
  GameState.tickSpeed = GameState.bankrupt ? 0 : resume;
}

function settle(win, label) {
  if (win) earn(win, 'boss');
  const st = GameState.stats;
  st.bossHands = (st.bossHands || 0) + 1; st.bossNet = (st.bossNet || 0) + win; st.bossLast = win;
  if (win > 0) st.bossWins = (st.bossWins || 0) + 1;
  sfx(win > 0 ? 'win' : win < 0 ? 'error' : 'chip');
  if (Math.abs(win) >= 5000) chatter(win > 0 ? `The boss won ${fmtMoney(win)} at ${label}. The floor applauds.` : `The boss dropped ${fmtMoney(-win)} at ${label}.`, win > 0 ? 'good' : 'bad');
  last = { win };
  busy = false;
}
const result = (msg, win) => `<p class="bj-msg ${win > 0 ? 'good' : win < 0 ? 'bad' : ''}">${msg}${win ? `: ${win > 0 ? '+' : '-'}${fmtMoney(Math.abs(win))}` : ''}</p>`;

// ---- slots -----------------------------------------------------------------------------
const SYMS = [['7', 1], ['BAR', 3], ['BELL', 4], ['PLUM', 5], ['LEMON', 6], ['CHERRY', 6]];
const PAYS = { 7: 60, BAR: 18, BELL: 10, PLUM: 6, LEMON: 4, CHERRY: 3 }; // three of a kind; two cherries pay 1 to 1, one gets the stake back
const spinSym = () => { let r = Math.random() * 25; for (const [s, w] of SYMS) if ((r -= w) < 0) return s; return 'CHERRY'; };
function pull(bet) {
  busy = true;
  const final = [spinSym(), spinSym(), spinSym()], shown = ['7', 'BAR', 'BELL'];
  let t = 0;
  const id = setInterval(() => {
    t++;
    for (let i = 0; i < 3; i++) shown[i] = t > 8 + i * 5 ? final[i] : SYMS[Math.floor(Math.random() * SYMS.length)][0];
    render(`<div class="mg-reels">${shown.map((s, i) => `<span class="mg-reel ${t > 8 + i * 5 ? 'stop' : ''} s-${s}">${s}</span>`).join('')}</div>`);
    if (t % 3 === 0) sfx('slot');
    if (t <= 18) return;
    clearInterval(id);
    const [a, b, c] = final, cherries = final.filter(s => s === 'CHERRY').length;
    const mult = a === b && b === c ? PAYS[a] : cherries === 2 ? 1 : cherries === 1 ? 0 : -1;
    settle(mult * bet, 'the slots');
    render(`<div class="mg-reels">${final.map(s => `<span class="mg-reel stop s-${s}">${s}</span>`).join('')}</div>${result(mult > 1 ? `${a}, ${a}, ${a}!` : mult === 1 ? 'Two cherries' : mult === 0 ? 'A cherry: stake back' : 'No luck', mult * bet)}`);
  }, 110);
}

// ---- roulette ----------------------------------------------------------------------------
const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const POCKETS = ['0', '00', ...Array.from({ length: 36 }, (_, i) => String(i + 1))];
const ROUL = {
  red: { label: 'Red', pays: 1, hit: n => REDS.has(n) }, black: { label: 'Black', pays: 1, hit: n => n > 0 && !REDS.has(n) },
  low: { label: '1 to 18', pays: 1, hit: n => n >= 1 && n <= 18 }, d2: { label: '13 to 24', pays: 2, hit: n => n >= 13 && n <= 24 },
  seven: { label: 'Lucky 7', pays: 35, hit: n => n === 7 },
};
let roulBet = 'red';
function spin(bet) {
  busy = true;
  const pocket = POCKETS[Math.floor(Math.random() * 38)], n = pocket === '00' ? -1 : Number(pocket);
  const color = n <= 0 ? 'green' : REDS.has(n) ? 'red' : 'black';
  render(`<div class="mg-wheel spinning"><i></i></div><p class="mg-note">No more bets...</p>`);
  sfx('card');
  setTimeout(() => {
    const b = ROUL[roulBet], win = b.hit(n) ? bet * b.pays : -bet;
    settle(win, 'roulette');
    render(`<div class="mg-wheel"><i></i><b class="mg-pocket ${color}">${pocket}</b></div>${result(`${pocket} ${color}. You bet ${b.label}`, win)}`);
  }, 2600);
}

// ---- craps -----------------------------------------------------------------------------
const die = n => `<span class="mg-die">${Array.from({ length: 9 }, (_, i) => `<i class="${({ 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] })[n].includes(i) ? 'on' : ''}"></i>`).join('')}</span>`;
function roll(bet) {
  busy = true;
  let point = 0;
  const log = [];
  const once = () => {
    const a = 1 + Math.floor(Math.random() * 6), b = 1 + Math.floor(Math.random() * 6), s = a + b;
    sfx('chip');
    log.push(s);
    let win = null;
    if (!point) { if (s === 7 || s === 11) win = bet; else if (s === 2 || s === 3 || s === 12) win = -bet; else point = s; }
    else if (s === point) win = bet; else if (s === 7) win = -bet;
    const status = point ? `The point is ${point}` : 'Come-out roll';
    if (win === null) { render(`<div class="mg-dice">${die(a)}${die(b)}</div><p class="mg-note">${status}. Rolls: ${log.join(', ')}</p>`); setTimeout(once, 700); return; }
    settle(win, 'craps');
    render(`<div class="mg-dice">${die(a)}${die(b)}</div>${result(win > 0 ? (point ? `Made the point, ${point}` : `${s} on the come-out`) : (point ? 'Seven out' : `Craps, ${s}`), win)}<p class="mg-note">Rolls: ${log.join(', ')}</p>`);
  };
  once();
}

// ---- shell ----------------------------------------------------------------------------
function onClick(e) {
  const b = e.target.closest('button');
  if (!b || busy) return;
  const a = b.dataset.a;
  if (a === 'leave') return close();
  if (a === 'pick') { roulBet = b.dataset.v; return render(); }
  if (a !== 'bet') return;
  const bet = Number(b.dataset.v);
  if (GameState.cash < bet) return sfx('error');
  ({ slots: pull, roulette: spin, craps: roll })[kind](bet);
}

let lastBody = '';
function render(body = lastBody) {
  lastBody = body;
  const cash = GameState.cash, net = GameState.stats.bossNet || 0;
  const title = { slots: 'The slots', roulette: 'Roulette', craps: 'Craps' }[kind];
  const picks = kind === 'roulette' ? `<div class="bj-row mg-picks">${Object.entries(ROUL).map(([id, r]) => `<button class="${roulBet === id ? 'active' : ''}" data-a="pick" data-v="${id}">${r.label}<small>${r.pays} to 1</small></button>`).join('')}</div>` : '';
  el.innerHTML = `<div class="paper card-box bj-box" role="dialog" aria-label="The boss plays ${title}">
    <div class="card-kicker">The boss plays</div><h2>${title}</h2>${body}${busy ? '' : picks}
    ${busy ? '' : `<div class="bj-row">${BETS.map(v => `<button class="ink-btn" data-a="bet" data-v="${v}" ${cash < v ? 'disabled' : ''}>${last ? 'Again, ' : ''}${fmtMoney(v)}</button>`).join('')}</div>`}
    <p class="bj-foot">Bankroll ${fmtMoney(cash)}. Your record at the tables: ${net >= 0 ? '+' : '-'}${fmtMoney(Math.abs(net))}
    <button class="ghost-link" data-a="leave" ${busy ? 'disabled' : ''}>Back to work</button></p></div>`;
}
export const minigameLabel = type => ({ slots: 'The boss pulls the handle', roulette: 'The boss spins the wheel', craps: 'The boss rolls the dice' })[KIND[type]];
export const minigameType = type => CATALOG[type] && KIND[type];
