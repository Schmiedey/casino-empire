// Trophies: kept by the browser across every casino you open, not by one save.
// Checked once an in-game hour; each unlocks once with a toast and a line in the chatter.
import { GameState } from './state.js';
import { netWorth } from './goals.js';
import { chatter } from './chatter.js';
import { sfx } from './sound.js';

export const trophyHooks = { notify: () => {} }; // set by main.js
const KEY = 'casino-empire-trophies';
const st = () => GameState.stats;
const n = k => st()[k] || 0;

export const TROPHIES = [
  ['doors', 'Doors Open', 'Your first guest walks in', s => n('visits') >= 1],
  ['busy', 'Busy Room', '500 guests through the door', s => n('visits') >= 500],
  ['bell', 'Ring the Bell', 'A slot pays its jackpot', s => n('jackpots') >= 1],
  ['lucky', 'Lucky Machines', 'Five jackpots in one run', s => n('jackpots') >= 5],
  ['whale', 'Whale Watching', 'A high roller arrives', s => n('whales') >= 1],
  ['pod', 'The Whole Pod', 'Ten high rollers in one run', s => n('whales') >= 10],
  ['gotcha', 'Gotcha', 'Security catches a cheat', s => n('caught') >= 1],
  ['eye', 'Eye in the Sky', '25 cheats caught in one run', s => n('caught') >= 25],
  ['foiled', 'Not on My Floor', 'Catch three robbers', s => n('robbersCaught') >= 3],
  ['faces', 'Familiar Faces', 'Five regulars on file', s => (s.regulars || []).length >= 5],
  ['roster', 'Full Roster', 'Twelve regulars on file', s => (s.regulars || []).length >= 12],
  ['four', 'Four Stars', 'Reach a 4.0 rating', s => s.reputation >= 4],
  ['best', 'Best in Nevada', 'Reach a 4.8 rating', s => s.reputation >= 4.8],
  ['street', 'Across the Street', 'Outshine the Silver Spur', s => !!s.rival?.ahead],
  ['takeover', 'Hostile Takeover', 'Buy out the Silver Spur', s => !!s.rival?.boughtOut],
  ['natural', 'Natural', 'The boss is dealt blackjack', s => n('bossBlackjacks') >= 1],
  ['housemoney', 'House Money', 'The boss is up $10,000 at the tables', s => n('bossNet') >= 10000],
  ['standing', 'Standing Room Only', '75 guests on the floor at once', s => n('peak') >= 75],
  ['spotless', 'Spotless', 'No trash with 30 guests on the floor', s => s.guests.length >= 30 && !s.trash.length],
  ['million', 'Millionaire', 'Net worth of $1,000,000', s => netWorth() >= 1e6],
  ['seenit', 'Seen It All', 'Face all six story choices', s => Object.keys(s.story?.seen || {}).length >= 6],
  ['highstakes', 'High Stakes Champion', 'Win on High Stakes', s => s.difficulty === 'hard' && !!s.goals.wonDay],
  ['daily', 'Daily Grind', 'Finish a daily challenge', s => !!s.daily?.done],
];

function load() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } }
function store(t) { try { localStorage.setItem(KEY, JSON.stringify(t)); } catch { /* storage unavailable */ } }

export function checkTrophies() {
  const s = GameState, got = load();
  let changed = false;
  for (const [id, name, blurb, test] of TROPHIES) {
    if (got[id] || !test(s)) continue;
    got[id] = new Date().toISOString().slice(0, 10);
    changed = true;
    trophyHooks.notify(`Trophy: ${name}. ${blurb}.`, 'good');
    chatter(`New trophy on the shelf: ${name}.`, 'good');
    sfx('goal');
  }
  if (changed) store(got);
}

export function trophiesHTML() {
  const got = load(), have = TROPHIES.filter(t => got[t[0]]).length;
  return `<h2>Trophy Shelf</h2><p class="lede">${have} of ${TROPHIES.length} won. Trophies stay with this browser across every casino you open.</p>
    <div class="trophies">${TROPHIES.map(([id, name, blurb]) => `<div class="trophy ${got[id] ? 'won' : ''}"><b>${name}</b><small>${blurb}</small>${got[id] ? `<time>${got[id]}</time>` : ''}</div>`).join('')}</div>`;
}

