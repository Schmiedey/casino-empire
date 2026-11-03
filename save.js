// Autosave to localStorage (guests are not saved; they simply start arriving again).
import { GameState, CATALOG, restoreObject, fitFloorToObjects } from './state.js';
import { Staff } from './staff.js';
import { Boss } from './boss.js';

const KEY = 'casino-empire-save-v1';

export function saveGame() {
  const s = GameState;
  const data = {
    version: 3, // bump when a change to state.js would make older saves unsafe to load
    difficulty: s.difficulty, cash: s.cash, reputation: s.reputation, day: s.day, timeOfDay: s.timeOfDay, jackpotPool: s.jackpotPool,
    floorLevel: s.floorLevel, research: s.research, ledger: s.ledger, stats: s.stats, goals: s.goals, event: s.event, promo: s.promo,
    bossSprite: s.boss ? s.boss.sprite : 'boss',
    objects: s.objects.map(o => ({ type: o.type, x: o.x, y: o.y, rot: o.rot, bet: o.bet, houseEdge: o.houseEdge, profit: o.profit, rounds: o.rounds, level: o.level })),
    staff: s.staff.map(st => st.role),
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
  s.boss = new Boss(data.bossSprite || 'boss');
  s.floorLevel = data.floorLevel || 0;
  for (const d of data.objects) if (CATALOG[d.type]) restoreObject(d);
  fitFloorToObjects();
  for (const role of data.staff || []) s.staff.push(new Staff(role));
  return true;
}

export function clearSave() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}

export function resetGame() {
  clearSave();
  location.reload();
}
