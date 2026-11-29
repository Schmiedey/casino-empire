// Floor chatter: a small newspaper-style strip of what is happening on the floor.
// Other systems push lines with chatter(); chatterTick() also writes its own from guest state.
import { GameState, CATALOG, fmtMoney, fmtTime } from './state.js';
import { personaLabel } from './persona.js';

const lines = [];
const MAX = 5;
let el = null, dirty = false, quiet = 0;

export function chatter(text, tone = '') {
  if (lines[0]?.text === text) return;
  lines.unshift({ text, tone, at: fmtTime(GameState.timeOfDay) });
  lines.length = Math.min(lines.length, MAX);
  dirty = true; quiet = 0;
}

const who = g => (g.regular ? g.regular.name : `A ${personaLabel(g).toLowerCase() || 'guest'}`);
const where = g => (g.target ? ` at ${CATALOG[g.target.type].name}` : '');

// Every few in-game minutes, report the most interesting guest on the floor.
export function chatterTick() {
  if (!el || ++quiet < 25 || Math.random() > 0.2) return; // no screen, no chatter (keeps the headless dice untouched)
  const gs = GameState.guests.filter(g => !g.dead && !g.cheater && !g.heist);
  if (!gs.length) return;
  const up = gs.reduce((a, g) => (g.cash - g.initialCash > a.cash - a.initialCash ? g : a));
  const down = gs.reduce((a, g) => (g.cash - g.initialCash < a.cash - a.initialCash ? g : a));
  const tilted = gs.find(g => g.tilt > 60), thirsty = gs.find(g => g.thirst > 85), reg = gs.find(g => g.regular);
  const pick = [
    up.cash - up.initialCash >= 150 && [`${who(up)} is up ${fmtMoney(up.cash - up.initialCash)}${where(up)}.`, 'good'],
    down.initialCash - down.cash >= 300 && [`${who(down)} is down ${fmtMoney(down.initialCash - down.cash)} and sweating${where(down)}.`, ''],
    tilted && [`${who(tilted)} is on tilt${where(tilted)}. A guard would calm them.`, 'bad'],
    thirsty && [`${who(thirsty)} is parched and looking for a drink.`, 'bad'],
    reg && [`${reg.regular.name} is back for visit number ${reg.regular.visits}.`, 'good'],
  ].filter(Boolean);
  if (pick.length) chatter(...pick[Math.floor(Math.random() * pick.length)]);
}

export function initChatter() {
  el = document.getElementById('chatter');
  if (!el) { el = document.createElement('aside'); el.id = 'chatter'; el.setAttribute('aria-live', 'polite'); el.setAttribute('aria-label', 'Floor chatter'); document.body.append(el); }
  dirty = true; renderChatter();
}

export function renderChatter() {
  if (!el || !dirty) return;
  dirty = false;
  el.classList.toggle('hidden', !lines.length);
  el.innerHTML = `<div class="chat-head">Floor Chatter</div>${lines.map((l, i) => `<p class="${l.tone}" style="opacity:${1 - i * 0.16}"><time>${l.at}</time>${l.text}</p>`).join('')}`;
}
