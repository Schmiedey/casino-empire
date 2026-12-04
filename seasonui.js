// Season mode's screens: the pill that says which night it is and what the bank wants, the morning panel (how the
// night went, the payment, three cards to pick from, then open the doors), and the pace: the clock runs fast while
// nobody needs the host and drops to normal speed when somebody does. The rules are in season.js and host.js.
import { GameState, fmtMoney } from './state.js';
import { CARDS, NIGHTS, OPEN, seasonHooks, pickCard, openNight, seasonLine, nextPayment, bestSeason } from './season.js';
import { STYLES, hostHooks } from './host.js';
import { initHostUI, renderVips, vipsWaiting } from './hostui.js';
import { sfx } from './sound.js';

export const seasonUI = { skipTo: null }; // set by main.js: runs the clock fast to a minute of the day
const $ = id => document.getElementById(id);
const money = n => (n < 0 ? '-' : '+') + fmtMoney(Math.abs(n)).replace('-', '');
const WHY = { 'played out': 'played out the evening', walked: 'walked out a winner', stormed: 'stormed out', broke: 'went broke', bored: 'got bored and left',
  'shown out': 'was shown the door', 'closing time': 'played to closing' };

export function initSeasonUI(toast) {
  const s = GameState.season;
  if (!s) return;
  document.body.classList.add('season');
  hostHooks.notify = seasonHooks.notify = toast;
  if (!$('season-pill')) {
    const p = document.createElement('div'); p.id = 'season-pill';
    p.innerHTML = '<b></b><span></span><em><i></i></em>';
    $('left-col').prepend(p);
  }
  initHostUI();
  // after the rest of the closing tick, so the hour's upkeep and wages are already out of the bankroll it quotes
  seasonHooks.morning = report => { sfx(report.short ? 'error' : 'cash'); setTimeout(() => showMorning(report), 0); };
  if (s.phase === 'morning') showMorning(s.last);
  renderSeason();
}

export function renderSeason() {
  const s = GameState.season, p = $('season-pill');
  if (!s || !p) return;
  const next = nextPayment();
  p.querySelector('b').textContent = s.over ? (s.over === 'won' ? 'Season won' : 'Season lost') : `Night ${s.night} of ${NIGHTS}`;
  p.querySelector('span').textContent = s.over ? `Score ${fmtMoney(s.score)}` : next ? `${fmtMoney(next.amount)} due after night ${next.night}` : '';
  p.querySelector('i').style.width = next && !s.over ? `${Math.min(100, Math.max(0, GameState.cash / next.amount * 100))}%` : '100%';
  p.classList.toggle('short', !!next && GameState.cash < next.amount);
  p.title = seasonLine();
  renderVips();
}

// What the clock should run at now, or null to leave it alone.
export function seasonPace() {
  const s = GameState.season;
  if (!s || s.over) return null;
  if (s.phase === 'morning') return 0;
  if (s.phase === 'day') return 'day';
  return vipsWaiting() ? 1 : 4;
}

function showMorning(r) {
  const s = GameState.season;
  let el = $('morning');
  if (!el) { el = document.createElement('aside'); el.id = 'morning'; document.body.append(el); el.addEventListener('click', onClick); }
  const next = nextPayment();
  const rows = (r?.log || []).map(x => `<tr><td><b>${x.name}</b><small>${x.known ? 'Card counter' : STYLES[x.style === 'counter' ? 'steady' : x.style].name}${x.returns ? ' · will be back' : ''}</small></td>
    <td class="${x.result >= 0 ? 'up' : 'down'}">${money(x.result)}</td><td class="dim">${x.comps ? fmtMoney(x.comps) : ''}</td><td class="dim">${WHY[x.why] || x.why}</td></tr>`).join('');
  const markers = (r?.markers || []).map(m => `<li class="${m.paid ? 'up' : 'down'}">${m.name} ${m.paid ? 'paid back' : 'skipped town on'} a ${fmtMoney(m.owed)} marker</li>`).join('');
  let pay = '';
  if (r?.paid) pay = `<p class="m-pay up">Paid the bank ${fmtMoney(r.paid)}.</p>`;
  if (r?.short) pay = `<p class="m-pay down">The bank wanted its money and you were ${fmtMoney(r.short)} short.</p>`;
  if (!s.over && next) pay += `<p class="m-pay">Next: ${fmtMoney(next.amount)} after night ${next.night}. You have ${fmtMoney(GameState.cash)}.</p>`;
  const end = s.over ? `<h3>${s.over === 'won' ? 'You paid off the Empire' : 'The bank takes the keys'}</h3>
    <p>${s.over === 'won' ? `Ten nights, every payment made. Your casino is worth <b>${fmtMoney(s.score)}</b>.${r?.record ? ' A new best.' : bestSeason() ? ` Your best: ${fmtMoney(bestSeason())}.` : ''}` : 'The season is over.'}</p>
    <div class="m-go"><button class="ink-btn" data-end="title">Back to the title</button><button class="ghost-btn" data-end="copy">Copy result</button>${s.over === 'won' ? '<button class="ghost-btn" data-end="keep">Keep playing</button>' : ''}</div>` : '';
  const offer = !s.over && (s.offer || s.chosen) ? `<p class="m-label">Pick one for the rest of the season</p><div class="m-cards">${(s.offer || [s.chosen]).map(id => `<button type="button" class="m-card ${s.chosen === id ? 'on' : ''}" data-card="${id}"><b>${CARDS[id].name}</b><span>${CARDS[id].blurb}</span></button>`).join('')}</div>` : '';
  el.innerHTML = `<p class="m-kick">Morning after night ${r?.night ?? s.night}</p>
    <h2>House ${money(r?.vipResult || 0)} on the high rollers</h2>
    ${rows ? `<table class="m-log"><thead><tr><th>Player</th><th>House</th><th>Comps</th><th></th></tr></thead><tbody>${rows}</tbody></table>` : '<p class="dim">No high rollers last night.</p>'}
    ${markers ? `<ul class="m-markers">${markers}</ul>` : ''}${pay}${end}${offer}
    ${s.over ? '' : `<p class="dim m-note">The clock is stopped: build, hire or move things now. The day goes by when you open.</p>
    <button class="ink-btn m-open" data-open ${s.offer ? 'disabled' : ''}>${s.offer ? 'Pick a card first' : `Open for night ${s.night + 1}`}</button>`}`;
  el.classList.remove('hidden');
  renderSeason();
}

function onClick(e) {
  const s = GameState.season, el = $('morning');
  const card = e.target.closest('[data-card]');
  if (card && s.offer) { pickCard(card.dataset.card); s.chosen = card.dataset.card; sfx('card'); return showMorning(s.last); }
  if (e.target.closest('[data-open]') && !s.offer && openNight()) {
    s.chosen = null; el.classList.add('hidden'); sfx('neon');
    seasonUI.skipTo?.(OPEN);
    return;
  }
  const end = e.target.closest('[data-end]')?.dataset.end;
  if (end === 'title') location.reload();
  if (end === 'copy') {
    const s = GameState.season, cards = s.picks.map(id => CARDS[id].name).join(', ') || 'none';
    const text = `Casino Empire, Season: ${s.over === 'won' ? `paid off the bank in ten nights, casino worth ${fmtMoney(s.score)}` : `the bank took the keys after night ${s.night}`}\nCards: ${cards}\nhttps://schmiedey.github.io/casino-empire/`;
    const b = e.target.closest('[data-end]');
    navigator.clipboard?.writeText(text).then(() => { b.textContent = 'Copied'; }, () => { b.textContent = 'Could not copy'; });
  }
  if (end === 'keep') { el.classList.add('hidden'); document.body.classList.remove('season'); GameState.tickSpeed = 1; }
}
