// A ledger-paper card over the floor, used for story choices and the end-of-night report.
// The clock stops while a card is up and picks up at the old speed afterwards.
import { GameState } from './state.js';

const queue = [];
let open = false, resume = 1;

export function showCard({ title, kicker = '', body, choices = [{ label: 'Carry on' }] }) {
  queue.push({ title, kicker, body, choices });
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
