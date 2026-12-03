// Plays a whole season inside the running page with every screen system on (staff traits, reactions, the Boss,
// visitors, calls), using the season bot's policy from tools/seasonbot.mjs, so the result can be set beside the
// headless bot's on the same seed. From the title screen, after one key press:
//   (await import('/tools/seasonscreen.js')).run(seed, 'host' | 'human' | 'idle')
// It plays in the soak slot and puts the slot back to 1. The game has no in-memory reset, so reload between runs.
import { GameState as G, setDifficulty } from '../state.js';
import { updateGuests } from '../entities.js';
import { setSlot, clearSave } from '../save.js';
import { startSeason } from '../season.js';
import { playSeason } from './seasonbot.mjs';

export function run(seed = 1, mode = 'host') {
  let a = seed >>> 0; // the same generator as balance.mjs (the page's own start rolls a few more, so runs pair loosely)
  Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  setSlot('soak', false); clearSave(); setDifficulty('standard'); startSeason();
  window.__game.begin(false);
  G.tickSpeed = 0;
  const step = () => {
    window.__game.simTick();
    for (let k = 0; k < 5; k++) { updateGuests(0.1, 1); G.staff.forEach(s => s.update(0.1, 1)); G.boss?.update(0.1, 1); }
  };
  const t0 = performance.now(), r = playSeason(mode, step, false);
  localStorage.setItem('casino-empire-slot', '1');
  return (window.__seasonScreen = { seed, ...r, seconds: Math.round((performance.now() - t0) / 1000) });
}
