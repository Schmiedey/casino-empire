// The Casinos tab in the office: every property in the chain, what it needs to buy, and a way to go there.
import { GameState, PROPERTY_ID, fmtMoney } from './state.js';
import { PROPERTIES, PROPERTY_ORDER } from './properties.js';
import { owned, lockReason, buyProperty, switchTo, starsOf, hourlyOf, chain } from './chain.js';
import { sfx } from './sound.js';

const $ = id => document.getElementById(id);
const managed = id => (id === PROPERTY_ID ? GameState.staff.some(s => s.role === 'manager') : (chain().props[id]?.staff || []).some(d => (d.role || d) === 'manager'));

export function chainHTML() {
  return `<h2>Casinos</h2><p class="lede">One bankroll, one set of research. Each casino keeps its own floor, staff and stars.
    The ones you are not watching earn what their floor made an hour over its last three days on screen: 60% of it on their own, 90% with a General Manager (hire one on that casino's Staff menu). Stay three days after a big change before you leave.</p>
    <div>${PROPERTY_ORDER.map(id => `<div class="line chain-line" id="ch-${id}"><div><b>${PROPERTIES[id].name}</b>
      <small>${PROPERTIES[id].blurb}. ${PROPERTIES[id].grid} x ${PROPERTIES[id].grid} tiles, ${PROPERTIES[id].rooms.length} rooms.</small>
      <small class="ch-st"></small></div><button class="ink-btn" data-chain="${id}"></button></div>`).join('')}</div>`;
}

export function updateChain() {
  const mine = owned();
  for (const id of PROPERTY_ORDER) {
    const row = $(`ch-${id}`);
    if (!row) continue;
    const st = row.querySelector('.ch-st'), btn = row.querySelector('button');
    if (id === PROPERTY_ID) {
      st.textContent = `You are here. ${starsOf(id).toFixed(1)} stars.`;
      btn.textContent = 'On screen'; btn.disabled = true;
    } else if (mine.includes(id)) {
      const h = hourlyOf(id);
      st.textContent = `${starsOf(id).toFixed(1)} stars. ${h ? `Making about ${fmtMoney(h * (managed(id) ? 0.9 : 0.6))} an hour` : 'Not making anything yet: build it up first'}${managed(id) ? ', managed.' : ', no manager.'}`;
      btn.textContent = 'Go there'; btn.disabled = false;
    } else {
      const why = lockReason(id);
      st.textContent = why ? `Locked: ${why}.` : 'For sale.';
      btn.textContent = `Buy, ${fmtMoney(PROPERTIES[id].cost)}`; btn.disabled = !!why;
    }
  }
}

// Returns true if the click was on this tab's buttons.
export function chainClick(e, onToast, onChange, close) {
  const b = e.target.closest('[data-chain]');
  if (!b) return false;
  const id = b.dataset.chain;
  if (owned().includes(id)) {
    if (switchTo(id)) { sfx('place'); onToast(`Welcome to ${PROPERTIES[id].name}.`, 'good'); close(); }
  } else {
    const res = buyProperty(id);
    if (!res.ok) { onToast(res.reason, 'bad'); sfx('error'); }
    else { sfx('cash'); onToast(`You bought ${PROPERTIES[id].name}. Click Go there to start building.`, 'goal'); }
  }
  onChange();
  updateChain();
  return true;
}
