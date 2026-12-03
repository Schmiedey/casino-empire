// Autosave to localStorage (guests are not saved; they simply start arriving again).
import { GameState, CATALOG, PROPERTIES_OK, savedType, restoreObject, fitFloorToObjects, useProperty } from './state.js';
import { packObject } from './chain.js';
import { packStaff, unpackStaff } from './staff.js';
import { Boss } from './boss.js';

const BASE = 'casino-empire-save-v1'; // slot 1 keeps the original key so old saves still load
const SLOT_PREF = 'casino-empire-slot';
export const SLOTS = 3;
const keyFor = n => (n === 1 ? BASE : `${BASE}-${n}`);
let slot = (() => { try { return Math.min(SLOTS, Math.max(1, Number(localStorage.getItem(SLOT_PREF)) || 1)); } catch { return 1; } })();
const KEY = { toString: () => keyFor(slot) }; // every storage call below reads the active slot
export const currentSlot = () => slot;
export function setSlot(n, remember = true) { slot = n; if (remember) try { localStorage.setItem(SLOT_PREF, String(n)); } catch { /* ignore */ } }
// The parsed save in the active slot, or null.
export function peekSave() { try { return JSON.parse(localStorage.getItem(String(KEY)) || 'null'); } catch { return null; } }
// A one-line summary of each slot for the title screen.
export function slotSummaries() {
  return Array.from({ length: SLOTS }, (_, i) => {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(keyFor(i + 1)) || 'null'); } catch { /* damaged */ }
    return d && Number.isFinite(d.day) ? `Day ${d.day}, $${Math.round(d.cash).toLocaleString('en-US')}` : 'Empty';
  });
}

export function saveGame() {
  const s = GameState;
  const data = {
    version: 5, // bump when a change to state.js would make older saves unsafe to load (4: rooms replace wings, 5: a chain of casinos)
    difficulty: s.difficulty, cash: s.cash, reputation: s.reputation, day: s.day, timeOfDay: s.timeOfDay, jackpotPool: s.jackpotPool,
    floorLevel: s.floorLevel, research: s.research, ledger: s.ledger, stats: s.stats, goals: s.goals, event: s.event, promo: s.promo,
    bossSprite: s.boss ? s.boss.sprite : 'boss',
    objects: s.objects.map(packObject), // the casino on screen; the others are stored whole in chain.props
    staff: s.staff.map(packStaff),
    regulars: s.regulars, story: s.story, rival: s.rival, dayStart: s.dayStart, daily: s.daily, season: s.season, act: s.act, chain: s.chain, calls: s.calls, visitors: s.visitors, themes: s.themes,
  };
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* storage unavailable */ }
}

export function hasSave() {
  try { return !!localStorage.getItem(KEY); } catch { return false; }
}

// A corrupt or hand-edited save would poison the whole simulation with NaN, so refuse it instead.
const isValid = d => !!d && Array.isArray(d.objects) && [d.cash, d.reputation, d.day, d.timeOfDay].every(Number.isFinite);

// Backup and transfer: the autosave as text, and a way to put one back.
export function exportSave() {
  saveGame();
  try { return localStorage.getItem(KEY) || ''; } catch { return ''; }
}

export function importSave(text) {
  let data;
  try { data = JSON.parse(text); } catch { return { ok: false, reason: 'That is not a saved casino.' }; }
  if (!isValid(data)) return { ok: false, reason: 'That save is damaged or from something else.' };
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { return { ok: false, reason: 'This browser would not store it.' }; }
  return { ok: true };
}

export function loadGame() {
  let data;
  try { data = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { data = null; }
  if (!isValid(data)) return false;
  const s = GameState;
  Object.assign(s, { cash: data.cash, reputation: data.reputation, day: data.day, timeOfDay: data.timeOfDay, jackpotPool: data.jackpotPool || 0 });
  s.difficulty = data.difficulty || 'standard'; // saves from before difficulty were played on standard
  if (data.research) s.research = data.research;
  if (data.ledger) s.ledger = data.ledger;
  if (data.stats) s.stats = data.stats;
  if (data.goals) s.goals = data.goals;
  if (data.event) s.event = data.event;
  s.promo = data.promo || null;
  for (const k of ['regulars', 'story', 'rival', 'dayStart', 'daily', 'season', 'act', 'calls', 'visitors', 'themes']) if (data[k]) s[k] = data[k];
  s.boss = new Boss(data.bossSprite || 'boss');
  s.chain = data.chain || null;
  useProperty(PROPERTIES_OK(data.chain?.active) ? data.chain.active : 'empire'); // before any object is restored: it sets the grid
  s.floorLevel = data.floorLevel || 0;
  for (const d of data.objects) if (CATALOG[savedType(d)]) restoreObject(d);
  const refunded = fitFloorToObjects((data.version || 0) < 4);
  if (refunded) s.stats.layoutRefunds = refunded;
  for (const d of data.staff || []) s.staff.push(unpackStaff(d));
  return true;
}

export function clearSave() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}

export function resetGame() {
  clearSave();
  location.reload();
}
