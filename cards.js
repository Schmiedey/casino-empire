// A ledger-paper card over the floor, used for story choices and the end-of-night report.
// The clock stops while a card is up and picks up at the old speed afterwards.
import { GameState } from './state.js';

const queue = [];
let open = false, resume = 1;

// Cards stop the clock, so the systems that raise them share a budget: one choice card a game day, and none
// within three hours of the last card of any kind. Urgent ones (a crisis) skip the daily count, not the gap.
let lastTick = -1e9, budgetDay = 0, spent = 0;
export function claimCard(urgent = false) {
  if (GameState.season) return false; // a season has its own card each morning: no story beats, rival moves, bookings or crises
  if (budgetDay !== GameState.day) { budgetDay = GameState.day; spent = 0; }
  if (open || Math.abs(GameState.tick - lastTick) < 180 || (!urgent && spent >= 1)) return false;
  if (!urgent) spent++;
  return true;
}

export function showCard({ title, kicker = '', body, choices = [{ label: 'Carry on' }] }) {
  queue.push({ title, kicker, body, choices });
  lastTick = GameState.tick;
  if (!open) next();
}

function next() {
  const c = queue.shift();
  let el = document.getElementById('card');
  if (!c) { if (el) el.classList.add('hidden'); open = false; GameState.tickSpeed = GameState.bankrupt ? 0 : resume; return; }
  if (!open) { resume = GameState.tickSpeed || 1; GameState.tickSpeed = 0; }
  open = true;
  if (!el) { el = document.createElement('div'); el.id = 'card'; document.body.append(el); }
  el.className = '';
  el.innerHTML = `<div class="paper card-box" role="dialog" aria-label="${c.title}">
    ${c.kicker ? `<div class="card-kicker">${c.kicker}</div>` : ''}<h2>${c.title}</h2><div class="card-body">${c.body}</div>
    <div class="card-choices">${c.choices.map((ch, i) => `<button class="ink-btn" data-i="${i}">${ch.label}${ch.sub ? `<small>${ch.sub}</small>` : ''}</button>`).join('')}</div></div>`;
  el.querySelectorAll('button[data-i]').forEach(b => b.onclick = () => {
    const ch = c.choices[+b.dataset.i];
    const after = ch.act?.();
    if (after) queue.unshift({ kicker: '', choices: [{ label: 'Carry on' }], ...after }); // a choice can lead straight to its outcome card
    next();
  });
  el.querySelector('button')?.focus();
}

export const cardOpen = () => open;
