// The object inspector, plus the office: Finance, Research, Goals and How to play on ledger paper.
import { guestCard, forgetGuestCard } from './guestcard.js';
import { chainHTML, updateChain, chainClick } from './chainui.js';
import { GameState, CATALOG, RESEARCH, TICKS_PER_HOUR, crowdSize, diff, fmtMoney, isGame, betOf, edgeOf, removeObject, addPopup } from './state.js';
import { appealOf } from './entities.js';
import { layoutOf } from './layout.js';
import { rivalHTML, buyOutRival } from './rival.js';
import { trophiesHTML } from './trophies.js';
import { dealerStatus, projectedHourly, startResearch } from './economy.js';
import { resetGame, exportSave, importSave } from './save.js';
import { GOALS, netWorth, currentLicense } from './goals.js';
import { thumb, blit } from './assets.js';
import { updateVault, resetVault } from './vault.js';
import { canPlayYourself, minigameLabel } from './minigames.js';
import { sfx, audioState, setVolume } from './sound.js';
import { BOSS_ARCHETYPES } from './boss.js';
import { PROMOS, buyPromo, canRenovate, renovate, renovateCost, RENOVATE_MAX } from './upgrades.js';
import { statsHTML, shareText, feedbackHTML } from './finale.js';

const $ = id => document.getElementById(id);
const money = fmtMoney;
const compact = n => (Math.abs(n) >= 1000 ? (n / 1000).toFixed(Math.abs(n) >= 10000 ? 0 : 1) + 'k' : String(Math.round(n)));
const CLOSE = '<svg viewBox="0 0 16 16"><path d="M3 3l10 10M13 3L3 13" fill="none"/></svg>';

// ---- inspector --------------------------------------------------------------
let shown = null;

export function refreshInspector() {
  const o = GameState.selectedObject, el = $('inspector');
  if (!o && GameState.selectedGuest) { shown = null; el.classList.remove('hidden'); return guestCard(el); }
  if (!o) { el.classList.add('hidden'); shown = null; forgetGuestCard(); return; }
  if (shown !== o) { shown = o; el.onclick = null; forgetGuestCard(); buildInspector(o); }
  el.classList.remove('hidden');
  updateInspector(o);
}

function buildInspector(o) {
  const d = CATALOG[o.type];
  let html = `<div class="insp-head"><img src="${thumb('props', `${o.type}_${o.rot}`)}" alt="">
    <div><b>${d.name}</b><small id="insp-sub"></small></div>
    <button id="insp-close" class="close" aria-label="Close">${CLOSE}</button></div>
    <div id="insp-stats"></div>`;
  if (isGame(o)) {
    const step = d.bet >= 100 ? 25 : 5, min = Math.max(5, Math.round(d.bet * 0.25 / step) * step), max = d.bet * 4;
    html += `<label class="slider"><span><span>Minimum bet</span><b id="insp-bet-v"></b></span>
      <input id="insp-bet" type="range" min="${min}" max="${max}" step="${step}" value="${betOf(o)}"></label>
      <label class="slider"><span><span>House edge</span><b id="insp-edge-v"></b></span>
      <input id="insp-edge" type="range" min="1" max="20" step="0.5" value="${edgeOf(o) * 100}"></label>
      <div id="insp-hint"></div>`;
  }
  if (isGame(o)) html += '<button id="insp-reno"></button>';
  if (o.type === 'blackjack_table' || canPlayYourself(o.type)) html += `<button id="insp-boss">${o.type === 'blackjack_table' ? 'The boss sits in for a hand' : minigameLabel(o.type)}</button>`;
  html += `<div class="insp-row"><button id="insp-move">Move</button><button id="insp-sell">Sell for ${money(d.cost * 0.5)}</button></div>`;
  $('inspector').innerHTML = html;
  $('insp-close').onclick = () => { GameState.selectedObject = null; refreshInspector(); };
  $('insp-move').onclick = () => inspHooks.move(o);
  if ($('insp-boss')) $('insp-boss').onclick = () => inspHooks.bossPlay(o);
  $('insp-sell').onclick = () => {
    addPopup(o.x + o.w / 2, o.y + o.h / 2, `+${money(removeObject(o))}`, '#a6ecbd');
    sfx('sell');
    refreshInspector();
  };
  if (isGame(o)) {
    $('insp-reno').onclick = () => {
      const r = renovate(o);
      if (r.ok) { addPopup(o.x + o.w / 2, o.y + o.h / 2, `-${money(r.cost)}`, '#ff9d8c'); sfx('place'); } else { onToastRef(r.reason, 'bad'); sfx('error'); }
      updateInspector(o);
    };
    $('insp-bet').oninput = e => { o.bet = Number(e.target.value); updateInspector(o); };
    $('insp-edge').oninput = e => { o.houseEdge = Number(e.target.value) / 100; updateInspector(o); };
  }
}

function updateInspector(o) {
  const d = CATALOG[o.type], status = dealerStatus(o);
  $('insp-sub').textContent = status ? `${status}, ${o.users.length} of ${d.capacity ?? 1} seats busy` : d.blurb;
  const rows = [['Guests here', o.users.length]];
  if (isGame(o)) {
    rows.push(['Rounds played', o.rounds], ['Lifetime profit', `<span style="color:${o.profit >= 0 ? 'var(--money)' : 'var(--loss)'}">${money(o.profit)}</span>`],
      ['Profit an hour, if full', money(projectedHourly(o))], ['Appeal to guests', appealOf(o).toFixed(2)]);
    rows.push(['Renovation', `${o.level || 0} of ${RENOVATE_MAX}`]);
    for (const [t, p] of layoutOf(o).notes) rows.push([t, `<span style="color:${p > 0 ? 'var(--money)' : 'var(--loss)'}">${p > 0 ? '+' : ''}${p}% appeal</span>`]);
    const reno = $('insp-reno'), can = canRenovate(o);
    reno.classList.toggle('hidden', !can);
    if (can) reno.textContent = `Renovate for ${money(renovateCost(o))}: +10% appeal`;
    $('insp-bet-v').textContent = money(betOf(o));
    $('insp-edge-v').textContent = (edgeOf(o) * 100).toFixed(1) + '%';
    const e = edgeOf(o);
    $('insp-hint').textContent = e > 0.12 ? 'High edge: more profit per bet, but guests leave unhappy and your rating drops.'
      : e < 0.04 ? 'Generous odds: guests love it and crowds grow, but profit is thin.'
        : 'Balanced odds. Raise the edge for cash, lower it for stars and crowds.';
  } else if (d.upkeep) {
    rows.push(['Upkeep an hour', money(d.upkeep)]);
    if (o.type === 'cashier_cage') rows.push(['Winners paid', o.rounds], ['Tips collected', money(o.profit)]);
    else if (d.room) rows.push(['Visits', o.rounds], ['Takings', money(o.profit)]);
    if (d.staffRole) rows.push(['Entertainer', dealerStatus(o)]);
  }
  $('insp-stats').innerHTML = rows.map(([k, v]) => `<span>${k}</span><span>${v}</span>`).join('');
}

// ---- the office --------------------------------------------------------------
let tab = null;
const TABS = [['finance', 'Finance'], ['chain', 'Casinos'], ['research', 'Research'], ['goals', 'Goals'], ['wardrobe', 'Wardrobe'], ['trophies', 'Trophies'], ['settings', 'Settings'], ['help', 'How to play']];

export function openModal(which) { tab = which; $('modal').classList.remove('hidden'); buildModal(); }
export function closeModal() { tab = null; $('modal').classList.add('hidden'); }
export const isModalOpen = () => tab !== null;
export function refreshModal() {
  if (tab === 'finance') updateFinance();
  else if (tab === 'research') updateResearch();
  else if (tab === 'goals') updateGoals();
  else if (tab === 'wardrobe') updateWardrobe();
  else if (tab === 'chain') updateChain();
}

function buildModal() {
  const body = { finance: financeHTML, chain: chainHTML, research: researchHTML, goals: goalsHTML, wardrobe: wardrobeHTML, trophies: trophiesHTML, settings: settingsHTML, help: helpHTML }[tab]();
  $('modal-box').innerHTML = `<div class="tabs">${TABS.map(([id, label]) => `<button class="tab ${tab === id ? 'active' : ''}" data-tab="${id}">${label}</button>`).join('')}
    <button id="modal-close" class="close" aria-label="Close">${CLOSE}</button></div><div class="paper">${body}</div>`;
  refreshModal();
}

function settingsHTML() {
  const a = audioState(), slider = (kind, label, v) => `<label class="setting"><span>${label}</span>
    <input type="range" min="0" max="100" value="${Math.round(v * 100)}" data-vol="${kind}" aria-label="${label} volume"></label>`;
  return `<h2>Settings</h2>${slider('sfx', 'Sound effects', a.sfxVol)}${slider('music', 'Music', a.musicVol)}
    <p class="chart-cap" style="margin-top:18px">Your save</p>
    <p class="lede">Copy your casino to keep a backup or to move it to another browser, then paste it back here to import.</p>
    <textarea id="save-text" rows="5" spellcheck="false" placeholder="Paste a saved casino here to import it"></textarea>
    <div class="foot"><span id="save-msg"></span><button id="save-export" class="ghost-btn">Copy save</button><button id="save-import" class="ghost-btn">Import</button></div>${feedbackHTML()}`;
}

let importArmed = false; // importing replaces the current casino, so it takes two clicks
async function saveAction(which) {
  const box = $('save-text'), msg = $('save-msg');
  if (which === 'export') {
    importArmed = false;
    box.value = exportSave();
    box.select();
    try { await navigator.clipboard.writeText(box.value); msg.textContent = 'Copied to the clipboard.'; }
    catch { msg.textContent = 'Select the text and copy it.'; }
    return;
  }
  if (!box.value.trim()) { msg.textContent = 'Paste a saved casino first.'; return; }
  if (!importArmed) { importArmed = true; msg.textContent = 'This replaces your current casino. Click Import again to confirm.'; return; }
  const res = importSave(box.value.trim());
  importArmed = false;
  if (!res.ok) { msg.textContent = res.reason; return; }
  msg.textContent = 'Imported. Reloading...';
  setTimeout(() => location.reload(), 500);
}

function financeHTML() {
  resetVault();
  return `<div id="fin-vault"></div><div class="figures" id="fin-tiles"></div>
    <p class="chart-cap">Profit each hour, last 24 hours</p>
    <canvas id="fin-chart" width="1520" height="400"></canvas>
    <div id="fin-kinds"></div>
    <p class="chart-cap" style="margin-top:14px">Why guests left, recent days</p>
    <div id="fin-exits"></div>
    <p id="fin-advice"></p>
    <div id="fin-rival"></div>
    <div class="foot"><span id="fin-foot"></span><button id="new-game" class="ghost-btn">Start over</button></div>`;
}

const KIND_LABELS = { game: 'Game winnings', payout: 'Payouts to guests', drinks: 'Drink sales', fees: 'ATM fees', tips: 'Cashier and piano tips', comps: 'Boss comps', contracts: 'Convention bookings', show: 'Stage act fees', tickets: 'Show tickets', chain: 'Your other casinos', hotel: 'Hotel rooms', bottles: 'Bottle service', rentals: 'Cabana rentals', dining: 'Supper booths', security: 'Recovered from cheaters', goals: 'Goal rewards', fines: 'Fines', upkeep: 'Upkeep', wages: 'Wages', loan: 'Chicago loan', promo: 'Bookings and promotions' };

const EXIT_LABELS = { insulted: 'Thrown out by mistake', done: 'Left satisfied', waited: 'Gave up waiting for a game', broke: 'Ran out of money', tilted: 'Tilted out', unhappy: 'Left unhappy' };

// The first problem that stands out, in plain words; thresholds are shares of recent departures.
function exitAdvice(exits, needs, total) {
  if (total < 10) return 'Not enough guests yet to say what is going wrong.';
  const share = n => (n || 0) / total, s = GameState;
  if (share(exits.waited) >= 0.15) return 'Many guests gave up waiting. Add games, or staff the tables that have no dealer.';
  if (share(needs.thirst) >= 0.2) return 'Guests are leaving thirsty. Add a drink bar.';
  if (share(needs.bladder) >= 0.2) return 'Guests are leaving desperate for a restroom. Add one.';
  if (share(exits.broke) >= 0.12) return 'Guests are running out of money. Add an ATM or lower your bets.';
  if (s.trash.length >= 8 * crowdSize()) return `Trash is piling up and costing you stars. Hire ${s.staff.some(st => st.role === 'janitor') ? 'another janitor' : 'a janitor'}.`;
  if ((s.stats.escaped || 0) >= 500 && s.stats.escaped > (s.stats.caught || 0) * 300) return `Cheaters have walked off with ${money(s.stats.escaped)}. Hire more security guards.`;
  if (s.stats.poached && s.staff.length < (s.stats.peakStaff || 0)) return 'A rival poached your staff and you have not replaced them. Hire again from the Staff chip.';
  return 'Nothing stands out. Keep building and watch your stars.';
}

function updateFinance() {
  updateVault();
  const L = GameState.ledger;
  const hours = L.hours.slice(-23).concat({ label: 'now', ...L.cur });
  const rv = rivalHTML(), box = $('fin-rival');
  if (box && box.dataset.html !== rv) { box.innerHTML = rv; box.dataset.html = rv; }
  const inc = hours.reduce((n, h) => n + h.income, 0), exp = hours.reduce((n, h) => n + h.expense, 0);
  const kinds = {};
  hours.forEach(h => { for (const k in h.kinds) kinds[k] = (kinds[k] || 0) + h.kinds[k]; });
  const fig = (label, v, cls = '') => `<div><small>${label}</small><b class="${cls}">${money(v)}</b></div>`;
  $('fin-tiles').innerHTML = fig('Cash', GameState.cash, GameState.cash < 0 ? 'down' : '')
    + fig('Net, 24 hours', inc - exp, inc - exp >= 0 ? 'up' : 'down') + fig('Income', inc, 'up') + fig('Expenses', -exp, 'down');
  const CORE = ['game', 'payout', 'drinks', 'upkeep', 'wages']; // always listed; the rest only once they have moved money
  $('fin-kinds').innerHTML = Object.keys(KIND_LABELS).map(k => [k, kinds[k] || 0]).filter(([k, v]) => CORE.includes(k) || Math.round(v))
    .map(([k, v]) => `<div><span>${KIND_LABELS[k]}</span><b class="${v > 0 ? 'up' : v < 0 ? 'down' : ''}">${money(v)}</b></div>`).join('');
  const exits = GameState.stats.exits || {}, needs = GameState.stats.needs || {};
  const total = Object.values(exits).reduce((n, v) => n + v, 0);
  $('fin-exits').innerHTML = Object.keys(EXIT_LABELS).map(k => {
    const v = exits[k] || 0;
    return `<div><span>${EXIT_LABELS[k]}</span><b>${total ? Math.round(v / total * 100) : 0}%</b></div>`;
  }).join('');
  $('fin-advice').textContent = exitAdvice(exits, needs, total);
  $('fin-foot').textContent = `${GameState.stats.visits.toLocaleString('en-US')} guests served, ${GameState.stats.caught} cheaters caught (${money(GameState.stats.escaped || 0)} lost to ones who got away), ${GameState.stats.poached || 0} staff poached, ${money(L.capex)} invested in the floor`;
  drawChart(hours);
}

function drawChart(hours) {
  const c = $('fin-chart'), ctx = c.getContext('2d'), W = c.width, H = c.height, padL = 92, padB = 40, padT = 12;
  ctx.clearRect(0, 0, W, H);
  const nets = hours.map(h => h.income - h.expense);
  const max = Math.max(100, ...nets.map(Math.abs)), mid = padT + (H - padB - padT) / 2, half = (H - padB - padT) / 2 - 6;
  ctx.font = '500 24px "Inter", sans-serif'; ctx.textAlign = 'right';
  for (const f of [1, 0, -1]) {
    const y = mid - f * half;
    ctx.strokeStyle = f ? 'rgba(43,26,16,.2)' : 'rgba(43,26,16,.75)'; ctx.lineWidth = f ? 1 : 2;
    ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - 8, y); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.6)';
    ctx.fillText((f < 0 ? '-' : '') + '$' + compact(Math.abs(f) * max), padL - 12, y + 8);
  }
  const slot = (W - padL - 8) / 24, bw = slot * 0.68;
  hours.forEach((h, i) => {
    const net = nets[i], x = padL + (24 - hours.length + i) * slot + (slot - bw) / 2, bh = Math.abs(net) / max * half;
    ctx.fillStyle = net >= 0 ? '#3fbf78' : '#e0606a';
    ctx.globalAlpha = h.label === 'now' ? 0.5 : 1;
    ctx.fillRect(x, net >= 0 ? mid - bh : mid, bw, Math.max(2, bh));
    ctx.globalAlpha = 1;
    if (i % 4 === 0 || h.label === 'now') { ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.textAlign = 'center'; ctx.fillText(h.label, x + bw / 2, H - 10); }
  });
  if (hours.length === 1 && !hours[0].income && !hours[0].expense) {
    ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.textAlign = 'center'; ctx.fillText('Your first hour of trading will appear here', W / 2, mid - 20);
  }
}

function researchHTML() {
  return `<h2>Research</h2><p class="lede">One project at a time. Everything you finish stays unlocked for good.</p>
    <div id="rs-active"></div>
    <div>${Object.entries(RESEARCH).map(([id, p]) => `
      <div class="line"><div><b>${p.name}</b><small>${p.blurb}. ${money(p.cost)}, about ${Math.round(p.ticks / TICKS_PER_HOUR)} in-game hours${p.minRep ? `, needs ${p.minRep}★` : ''}.</small></div>
        <span id="rs-st-${id}" class="rs-status"></span>
        <button class="ink-btn" data-research="${id}">Start</button></div>`).join('')}</div>
    <h2 class="sub">Promotions</h2><p class="lede">Pay for a burst of guests. One runs at a time, and you can buy again when it ends.</p>
    <p id="promo-active" class="chart-cap"></p>
    <div>${Object.entries(PROMOS).map(([id, p]) => `
      <div class="line"><div><b>${p.name}</b><small>${p.blurb}.</small></div>
        <button class="ink-btn" data-promo="${id}">${money(p.cost * diff().costs)}</button></div>`).join('')}</div>`;
}

function updateResearch() {
  const r = GameState.research, pr = GameState.promo;
  $('promo-active').textContent = pr ? `${PROMOS[pr.id].name} running, ${pr.hoursLeft} hours left` : '';
  for (const [id, p] of Object.entries(PROMOS)) document.querySelector(`[data-promo="${id}"]`).disabled = !!pr || GameState.cash < p.cost * diff().costs;
  $('rs-active').innerHTML = r.active ? (() => {
    const p = RESEARCH[r.active.id], pct = Math.round((1 - r.active.remaining / p.ticks) * 100);
    return `<p class="chart-cap">Researching ${p.name}, ${pct}% done</p><span class="ink-meter"><i style="width:${pct}%"></i></span>`;
  })() : '';
  for (const [id, p] of Object.entries(RESEARCH)) {
    const done = r.done[id], active = r.active?.id === id, lowRep = GameState.reputation < p.minRep;
    $('rs-st-' + id).textContent = done ? 'Finished' : active ? 'In progress' : lowRep ? `Needs ${p.minRep}★` : GameState.cash < p.cost ? 'Too expensive' : '';
    const btn = document.querySelector(`[data-research="${id}"]`);
    btn.disabled = done || !!r.active || lowRep || GameState.cash < p.cost;
    btn.classList.toggle('hidden', !!done);
  }
}

function goalsHTML() {
  return `<h2 id="goals-head"></h2><p class="lede" id="goals-sub"></p><div id="goals-list"></div>`;
}

function updateGoals() {
  const at = GameState.goals.index;
  $('goals-head').textContent = currentLicense();
  $('goals-sub').textContent = `Net worth ${money(netWorth())}. Each goal unlocks the next.`;
  $('goals-list').innerHTML = GOALS.map((g, i) => {
    const done = i < at, now = i === at, p = now ? g.progress() : null;
    return `<div class="line goal-line ${now ? 'now' : done ? '' : 'todo'}">
      <div><b>${g.name}</b><small>${g.desc}${g.license ? `. Earns the ${g.license}.` : ''}</small>
      ${now ? `<small>${p.text}</small><span class="ink-meter"><i style="width:${Math.round(p.pct * 100)}%"></i></span>` : ''}</div>
      ${done ? '<span class="stamp">Earned</span>' : `<span class="reward">+${money(g.reward)}</span>`}</div>`;
  }).join('');
}

function wardrobeHTML() {
  const cur = GameState.boss ? GameState.boss.sprite : 'boss';
  return `<h2><img src="assets/icon_wardrobe.webp" alt="" style="width:32px;height:32px;vertical-align:middle;margin-right:8px;filter:drop-shadow(0 2px 4px rgba(0,0,0,.35))">The Boss's Wardrobe</h2>
    <p class="lede">Select your personal player model for the floor. Right-click any open floor tile to walk there, or click your Boss anytime to change wardrobe.</p>
    <div class="wardrobe-grid">${BOSS_ARCHETYPES.map(a => `
      <div class="wardrobe-card ${cur === a.id ? 'active' : ''}">
        <canvas id="w-cvs-${a.id}" width="96" height="120"></canvas>
        <div class="w-info">
          <span class="w-role">${a.role}</span>
          <b>${a.name}</b>
          <small>${a.blurb}</small>
          <button class="ink-btn" style="margin-top:6px" data-wardrobe="${a.id}">${cur === a.id ? 'Selected' : 'Wear This'}</button>
        </div>
      </div>`).join('')}</div>`;
}

function updateWardrobe() {
  for (const a of BOSS_ARCHETYPES) {
    const c = $(`w-cvs-${a.id}`);
    if (!c) continue;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = 'rgba(8,2,2,.25)';
    ctx.beginPath(); ctx.ellipse(48, 106, 24, 12, 0, 0, Math.PI * 2); ctx.fill();
    blit(ctx, 'people', `${a.id}_s_idle0`, 48, 106, false, 2.2);
  }
}

function helpHTML() {
  return `<h2>How to play</h2><p class="lede">Build a floor, keep guests happy and work through the goals until you hold the top license.</p>
    <h3>Running the house</h3>
    <ul><li>Tables need a dealer before guests can sit down. Hire one from the Staff chip.</li>
    <li>Guests get thirsty and need restrooms. Bars and restrooms keep them playing.</li>
    <li>Winners want a Cashier Cage on the way out. It makes them happier and earns tips.</li>
    <li>Janitors clear trash, guards calm tilted guests and catch cheaters.</li>
    <li>The evening rush is your best trade. Have enough seats ready, because guests with nowhere to sit leave unhappy.</li>
    <li>Higher stars bring guests with deeper pockets.</li>
    <li>Each room you open has its own items under Rooms in the dock, and the Showroom books stage acts.</li>
    <li>After you win, buy a second and third casino on the Casinos tab. A General Manager keeps one earning while you are at another.</li></ul>
    <h3>Controls</h3>
    <dl class="keys"><dt>WASD, arrows or drag</dt><dd>Move the camera</dd><dt>Scroll</dt><dd>Zoom</dd>
    <dt>Click an object</dt><dd>Inspect it, change its bet and house edge, or sell it</dd>
    <dt>R</dt><dd>Rotate what you are placing</dd><dt>Esc or right-click</dt><dd>Stop placing</dd>
    <dt>Space</dt><dd>Pause</dd><dt>1, 2, 3</dt><dd>Game speed</dd><dt>M</dt><dd>Sound on or off</dd><dt>V</dt><dd>Floor views: profit, mood, traffic, guards, mess</dd></dl>`;
}

function showFinale(html) {
  tab = null;
  $('modal').classList.remove('hidden');
  $('modal-box').innerHTML = `<div class="paper finale">${html}</div>`;
}

export function showBankrupt() {
  showFinale(`<h2>Bankrupt</h2><p>The bank has called in your credit and the doors are locked. Here is how the run went.</p>${statsHTML()}
    <button id="new-game" class="ink-btn">Open a new casino</button><button class="ink-btn" data-share="lost">Copy results</button>`);
}

export function showWin() {
  showFinale(`<h2>You built a Casino Empire</h2><p>You earned the Casino Empire license on day ${GameState.goals.wonDay}. The game carries on if you want it to.</p>${statsHTML()}
    <button id="keep-playing" class="ink-btn">Keep playing</button><button id="new-game" class="ink-btn">Open a new casino</button><button class="ink-btn" data-share="won">Copy results</button>`);
}

let onToastRef = () => {};
export const inspHooks = { move: () => {}, bossPlay: () => {} }; // set by main.js
export function initUI(onToast, onChange) {
  onToastRef = onToast;
  $('modal').addEventListener('input', e => {
    const v = e.target.closest('[data-vol]');
    if (v) setVolume(v.dataset.vol, v.value / 100);
  });
  $('modal').addEventListener('click', e => {
    if (e.target.closest('#keep-playing')) { GameState.tickSpeed = 1; closeModal(); return onChange(); }
    if (e.target === $('modal') && !tab) return; // the finale screens need a choice
    if (e.target === $('modal') || e.target.closest('#modal-close')) { sfx('click'); return closeModal(); }
    const t = e.target.closest('[data-tab]');
    if (t) { sfx('click'); tab = t.dataset.tab; return buildModal(); }
    if (chainClick(e, onToast, onChange, closeModal)) return;
    if (e.target.closest('#new-game')) return resetGame();
    if (e.target.closest('#save-export')) return saveAction('export');
    if (e.target.closest('#save-import')) return saveAction('import');
    if (e.target.closest('[data-buyout]')) {
      const res = buyOutRival();
      if (!res.ok) { onToast(res.reason, 'bad'); sfx('error'); } else { onToast('The Silver Spur is yours.', 'good'); sfx('place'); }
      return onChange();
    }
    const rs = e.target.closest('[data-research]');
    if (rs) {
      const res = startResearch(rs.dataset.research);
      if (!res.ok) { onToast(res.reason, 'bad'); sfx('error'); } else sfx('place');
      onChange();
      refreshModal();
    }
    const pb = e.target.closest('[data-promo]');
    if (pb) {
      const res = buyPromo(pb.dataset.promo);
      if (!res.ok) { onToast(res.reason, 'bad'); sfx('error'); } else { onToast(`${PROMOS[pb.dataset.promo].name} is on air`, 'good'); sfx('cash'); }
      onChange();
      refreshModal();
    }
    const sh = e.target.closest('[data-share]');
    if (sh) navigator.clipboard?.writeText(shareText(sh.dataset.share === 'won')).then(() => { sh.textContent = 'Copied'; }, () => { sh.textContent = 'Copy failed'; });
    const wb = e.target.closest('[data-wardrobe]');
    if (wb) {
      const id = wb.dataset.wardrobe;
      if (GameState.boss) GameState.boss.setSprite(id);
      sfx('place');
      const arch = BOSS_ARCHETYPES.find(a => a.id === id);
      onToast(`The Boss is now wearing: ${arch?.name || id}`, 'good');
      onChange();
      buildModal();
    }
  });
}
