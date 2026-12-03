// Things the Boss can do for (or to) a guest, picked from the guest card. The Boss walks over first;
// each action has its own cooldown, so it stays a choice rather than a button to spam.
// Screen only: the balance bot has no Boss, so none of this touches the sweep.
import { GameState, earn, addPopup } from './state.js';
import { sfx } from './sound.js';
import { chatter } from './chatter.js';

const COMP_COST = 25;
export const ACTIONS = {
  comp: { label: 'Comp a drink', cd: 15, hint: `$${COMP_COST}: thirst gone, much happier` },
  calm: { label: 'Talk them down', cd: 20, hint: 'Cools a tilted or unhappy guest' },
  shake: { label: 'Shake hands', cd: 40, hint: 'They stay longer; whales and regulars love it' },
  escort: { label: 'Escort out', cd: 30, hint: 'Throw out a cheater. Get it wrong and you insult an honest guest' },
};
const ready = () => (GameState.bossCd ||= {});

// '' if the Boss can do it now, else why not.
export function blocked(g, id) {
  const b = GameState.boss, wait = (ready()[id] || 0) - GameState.tick;
  if (!b) return 'No Boss on the floor';
  if (g.dead || g.state === 'LEAVING') return 'They are on their way out';
  if (g.vip) return 'High rollers are hosted from their panel'; // so a free handshake cannot stand in for a comp
  if (b.errand && b.errand.guest !== g) return 'The Boss is busy';
  if (b.errand?.guest === g) return 'On the way';
  if (wait > 0) return `Ready in ${wait} min`;
  if (id === 'comp' && GameState.cash < COMP_COST) return 'Not enough cash';
  if (id === 'calm' && g.tilt < 30 && g.happiness > 45) return 'They are fine';
  return '';
}

export function request(g, id) {
  const why = blocked(g, id);
  if (why) return why;
  GameState.boss.errand = { guest: g, act: id, ticks: 0 };
  GameState.boss.say('On my way', 'neutral', 1.4);
  sfx('click');
  return '';
}

// Called by the Boss once he is standing next to the guest.
export function perform(g, id, say) {
  ready()[id] = GameState.tick + ACTIONS[id].cd;
  const s = GameState, cheer = n => { g.happiness = Math.min(100, g.happiness + n); };
  switch (id) {
    case 'comp':
      earn(-COMP_COST, 'comps');
      g.thirst = 0; cheer(15);
      g.say('Thanks, Boss!', 'good');
      sfx('glass');
      break;
    case 'calm':
      g.tilt = Math.max(0, g.tilt - 60); g.calm = 20; cheer(10);
      g.say('You\'re right. Deep breath', 'good');
      break;
    case 'shake': {
      const vip = g.whale || g.persona === 'sharp' || g.regular;
      g.stay += vip ? 60 : 25; cheer(vip ? 12 : 6);
      if (g.whale) s.reputation = Math.min(5, s.reputation + 0.02);
      g.say(vip ? 'An honor, Boss' : 'Nice to meet you!', 'good');
      break;
    }
    case 'escort':
      if (g.cheater) {
        const loot = Math.round(g.stolen);
        if (loot > 0) { earn(loot, 'security'); addPopup(g.x, g.y, `+$${loot}`, '#a6ecbd'); }
        g.cheater = false; g.cashedOut = true; g.happiness = 0;
        s.stats.caught++;
        s.reputation = Math.min(5, s.reputation + 0.02);
        g.say('Busted', 'bad', 3);
        say(`You caught a cheat yourself${loot ? ` and got $${loot.toLocaleString('en-US')} back` : ''}.`, 'good');
        chatter('The Boss personally showed a card cheat the door.', 'good');
        sfx('alarm');
      } else {
        g.happiness = 0;
        s.reputation = Math.max(0, s.reputation - 0.05);
        g.say('I\'ve never been so insulted!', 'bad', 3);
        say(`${g.regular ? g.regular.name : 'That guest'} was honest. Word gets around.`, 'bad');
        if (g.regular) g.regular.loyalty = 0;
        sfx('error');
        g.why = 'insulted';
      }
      g.startLeaving();
      break;
  }
}
