// Guest personalities and returning regulars.
// Each ordinary guest gets a persona that shapes budget, length of stay, thirst and taste in
// games. Happy guests may become named regulars who come back, and whose verdict counts double.
import { joinGroup, groupLikes, groupExit } from './visitors.js';
import { GameState, CATALOG } from './state.js';
import { dailyMod } from './daily.js';

const SLOTS = new Set(['slot_machine', 'diamond_slot']);
const TABLES = new Set(['blackjack_table', 'roulette_table', 'three_card_table', 'pai_gow_table', 'poker_table', 'baccarat_table']);

// share: odds among ordinary guests. Cash multipliers average about 0.92: the spread makes guests worth more, so the mean is trimmed to keep the balance sweep on target.
export const PERSONAS = {
  tourist: { label: 'Tourist', share: 0.42, cash: 0.7, stay: 0.85, thirst: 0.9, likes: t => (SLOTS.has(t) ? 1.3 : 0.9), gripe: 'Too pricey' },
  local: { label: 'Local', share: 0.28, cash: 0.95, stay: 1.05, thirst: 0.9, likes: t => (t === 'blackjack_table' ? 1.5 : 1), gripe: 'Same old floor' },
  sharp: { label: 'High roller', share: 0.12, cash: 1.6, stay: 0.95, thirst: 0.8, likes: t => (TABLES.has(t) ? 1.5 : 0.7), gripe: 'Stakes too low' },
  lush: { label: 'Night owl', share: 0.18, cash: 0.95, stay: 1.0, thirst: 1.4, likes: t => (t === 'roulette_table' ? 1.4 : 1), gripe: 'Where is the bar?' },
};

export const FIRST = ['Sal', 'Dolores', 'Vic', 'Marge', 'Lou', 'Bunny', 'Frankie', 'Hazel', 'Gus', 'Rita', 'Benny', 'Opal', 'Moe', 'Trixie', 'Earl', 'June'];
export const LAST = ['Carbone', 'Mays', 'the Hat', 'from Reno', 'Lucky', 'Two-Dice', 'Delgado', 'Pruitt', 'Kowalski', 'Fontaine'];
const MAX_REGULARS = 12;
export const personaHooks = { notify: () => {} }; // set by main.js

const regs = () => (GameState.regulars ||= []);
const pickPersona = () => {
  let r = Math.random();
  for (const [id, p] of Object.entries(PERSONAS)) if ((r -= p.share) < 0) return id;
  return 'tourist';
};

// Called from the Guest constructor for ordinary guests (not whales or cheaters).
export function applyPersona(g) {
  const list = regs();
  const back = list.length && Math.random() < Math.min(0.3, list.length * 0.03)
    ? list[Math.floor(Math.random() * list.length)] : null;
  if (back && !GameState.guests.some(x => x.regular === back)) {
    g.regular = back;
    g.persona = back.persona;
    g.happiness = Math.min(100, g.happiness + 3 + back.loyalty);
    back.visits++;
  } else g.persona = pickPersona();
  const p = PERSONAS[g.persona];
  g.cash *= p.cash * (dailyMod('boom') ? 1.3 : 1); g.initialCash = g.cash;
  g.stay = Math.round(g.stay * p.stay);
  g.thirstRate = p.thirst;
  joinGroup(g); // on a convention day, many walk-ins belong to the group
}

export const personaLikes = (g, obj) => (g.persona ? PERSONAS[g.persona].likes(obj.type) * groupLikes(g, obj.type) : 1);
export const personaLabel = g => (g.regular ? `Regular: ${g.regular.name}` : g.persona ? PERSONAS[g.persona].label : '');
export const gripeOf = g => (g.persona ? PERSONAS[g.persona].gripe : 'Bad night');

// Called when a guest leaves. Returns how much their verdict weighs on reputation.
export function personaFinish(g) {
  const notify = personaHooks.notify;
  groupExit(g);
  if (!g.persona) return 1;
  const list = regs(), happy = g.happiness >= 70, sour = g.happiness < 35;
  if (g.regular) {
    const r = g.regular;
    r.loyalty = Math.max(0, Math.min(5, r.loyalty + (happy ? 1 : sour ? -2 : 0)));
    if (r.loyalty === 0) { list.splice(list.indexOf(r), 1); notify(`${r.name} says they won't be back.`, 'bad'); }
    return 1.5;
  }
  if (happy && list.length < MAX_REGULARS && Math.random() < 0.12) {
    let name;
    do name = `${FIRST[Math.floor(Math.random() * FIRST.length)]} ${LAST[Math.floor(Math.random() * LAST.length)]}`;
    while (list.some(r => r.name === name) && list.length < 40);
    list.push({ name, persona: g.persona, sprite: g.sprite, loyalty: 2, visits: 1, since: GameState.day });
    notify(`${name} had a swell time and will be a regular.`, 'good');
  }
  return 1;
}

export const regularsOnFloor = () => GameState.guests.filter(g => g.regular).length;
