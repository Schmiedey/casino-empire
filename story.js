// Story beats: a handful of written moments across a run, each a choice with a lasting effect.
// They only fire when a screen is wired up (storyHooks.show), so the headless balance bot never
// sees them and the sweep numbers stay comparable.
import { GameState, CATALOG, earn, fmtMoney, isGame } from './state.js';
import { claimCard } from './cards.js';
import { netWorth } from './goals.js';
import { eventHooks } from './events.js';

export const storyHooks = { show: null, notify: () => {} }; // set by main.js

const st = () => (GameState.story ||= { seen: {}, flags: {} });
const flags = () => st().flags;
const nudgeRep = d => { GameState.reputation = Math.max(0, Math.min(5, GameState.reputation + d)); };
const outcome = (title, body) => ({ title, kicker: 'What came of it', body: `<p>${body}</p>` });
const loose = () => GameState.objects.filter(o => isGame(o) && o.houseEdge > CATALOG[o.type].houseEdge * 1.5).length;

const BEATS = {
  partner: {
    when: s => s.day >= 6 && s.cash < 30000,
    card: () => ({
      kicker: 'A visitor from Chicago', title: 'A friendly loan',
      body: '<p>A soft-spoken man in a camel coat says his associates admire the room. They would like to help it grow: <b>$40,000</b> today, <b>$55,000</b> back in eight days. No paperwork.</p>',
      choices: [
        { label: 'Take the money', sub: '+$40,000 now, $55,000 due on day ' + (GameState.day + 8) + '. Come up short and the debt grows', act: () => { earn(40000, 'loan'); flags().loanDue = GameState.day + 8; flags().loanOwed = 55000; } },
        { label: 'Show him the door', sub: 'Word gets around that you run a clean house', act: () => { nudgeRep(0.05); } },
      ],
    }),
  },
  crooner: {
    when: s => s.goals.index >= 2 || s.day >= 12,
    card: () => ({
      kicker: 'The lounge', title: 'Johnny Velvet wants a residency',
      body: '<p>The crooner who packed the Starlite last spring is between bookings. His manager asks <b>$12,000</b> for three nights in your lounge. The crowds follow him everywhere.</p>',
      choices: [
        { label: 'Book him', sub: '-$12,000. Busier floor and more whales for three days', act: () => { earn(-12000, 'promo'); flags().crooner = 72; } },
        { label: 'Pass', sub: 'Keep the money' },
      ],
    }),
  },
  audit: {
    when: s => s.day >= 20,
    card: () => ({
      kicker: 'Nevada Gaming Commission', title: 'An auditor at the cage',
      body: `<p>A man with a briefcase asks to see the books and the payout settings.${loose() ? ` <b>${loose()} of your games</b> run a much fatter edge than the state likes.` : ' Your games all pay within the usual range.'}</p>`,
      choices: [
        { label: 'Open the books', sub: loose() ? 'Risk a fine' : 'Nothing to hide', act: () => {
          if (!loose()) { nudgeRep(0.25); return outcome('A clean bill', 'The auditor leaves impressed. The papers call you the straightest room on the Strip.'); }
          const fine = Math.max(2000, Math.round(netWorth() * 0.02));
          earn(-fine, 'fines'); nudgeRep(-0.2);
          return outcome('Fined', `The Commission fines you ${fmtMoney(fine)} for tight payouts. Lower the house edge before they come back.`);
        } },
        { label: 'Slip him an envelope', sub: '-$6,000. He might keep quiet', act: () => {
          earn(-6000, 'fines');
          if (Math.random() < 0.35) flags().scandal = GameState.day + 4;
        } },
      ],
    }),
  },
  critic: {
    when: s => s.day >= 15 && s.reputation >= 3.2,
    card: () => ({
      kicker: 'The Las Vegas Sun', title: 'A columnist wants the weekend comped',
      body: '<p>The paper\'s nightlife writer will review the place if you cover her room and her tab, about <b>$3,000</b>. She is kind to clean, lively rooms and brutal to the rest.</p>',
      choices: [
        { label: 'Roll out the carpet', sub: '-$3,000. She judges the floor in 12 hours', act: () => { earn(-3000, 'promo'); flags().critic = 12; } },
        { label: 'No comps', sub: 'She goes to the Silver Spur instead' },
      ],
    }),
  },
  union: {
    when: s => s.staff.length >= 8,
    card: () => ({
      kicker: 'Local 226', title: 'The union wants a raise',
      body: '<p>Your dealers, guards and janitors want ten percent more an hour. The shop steward hints that not everyone will show up tomorrow if the answer is no.</p>',
      choices: [
        { label: 'Give them the raise', sub: 'Wages +10% for good', act: () => { flags().wageMult = 1.1; nudgeRep(0.05); } },
        { label: 'Refuse', sub: 'Half the time, two staff walk out', act: () => {
          if (Math.random() < 0.5) return outcome('They held firm', 'Everyone shows up and grumbles. The steward lets it go, for now.');
          for (let i = 0; i < 2 && GameState.staff.length; i++) eventHooks.fire(GameState.staff[Math.floor(Math.random() * GameState.staff.length)]);
          return outcome('A walkout', 'Two of your staff hand in their badges. Check the Staff tray and hire replacements.');
        } },
      ],
    }),
  },
  picture: {
    when: s => s.goals.index >= 4 || s.day >= 35,
    card: () => ({
      kicker: 'Paramount Pictures', title: 'A studio wants to film here',
      body: '<p>A director wants your floor for a caper picture. They pay <b>$20,000</b> and the crew clears out most guests for six hours. When the picture opens, everyone will know the room.</p>',
      choices: [
        { label: 'Roll camera', sub: '+$20,000. Quiet floor for 6 hours, a big name later', act: () => { earn(20000, 'promo'); flags().filming = 6; flags().premiere = GameState.day + 3; } },
        { label: 'Not in my casino', sub: 'Keep the floor open' },
      ],
    }),
  },
};

// Arrival and whale multipliers other systems read (upgrades.js folds them in).
export const storyArrivals = () => (flags().crooner > 0 ? 1.25 : 1) * (flags().filming > 0 ? 0.4 : 1);
export const storyWhales = () => (flags().crooner > 0 ? 1.5 : 1);
export const storyWageMult = () => flags().wageMult || 1;

// Called once an in-game hour from economy.hourly().
export function storyHour() {
  const s = GameState, f = flags(), say = storyHooks.notify;
  for (const k of ['crooner', 'filming', 'critic']) if (f[k] > 0 && --f[k] === 0) {
    if (k === 'crooner') say('Johnny Velvet takes his last bow. The crowds thin out.');
    if (k === 'filming') say('The film crew wraps. The floor is yours again.');
    if (k === 'critic') {
      const avg = s.guests.length ? s.guests.reduce((n, g) => n + g.happiness, 0) / s.guests.length : 50;
      const good = s.trash.length < 4 && avg >= 60;
      nudgeRep(good ? 0.3 : -0.25);
      say(good ? 'The Sun calls you "the liveliest room in town." Stars up.' : 'The Sun\'s review is a hatchet job. Stars down.', good ? 'good' : 'bad');
    }
  }
  const hr = Math.floor(s.timeOfDay / 60);
  if (hr === 10) { // morning business: debts and consequences
    const owed = f.loanOwed || 55000; // saves from before the debt could roll over owe the flat $55,000
    if (f.loanDue && s.day === f.loanDue - 1) say(`Chicago collects ${fmtMoney(owed)} at 10 AM tomorrow. Have it in the bankroll.`, 'bad');
    if (f.loanDue && s.day >= f.loanDue) {
      // They take what is in the bankroll, never more: what is missing comes back in three days with a fifth on top.
      const paid = Math.min(owed, Math.max(0, Math.floor(s.cash)));
      if (paid) earn(-paid, 'loan');
      if (paid >= owed) { f.loanDue = null; f.loanOwed = 0; say(`The man in the camel coat collected ${fmtMoney(owed)}. Square.`, ''); }
      else {
        f.loanOwed = Math.round((owed - paid) * 1.2); f.loanDue = s.day + 3; nudgeRep(-0.3);
        say(`Chicago took the ${fmtMoney(paid)} you had and they were not polite about it. You still owe ${fmtMoney(f.loanOwed)}, due in 3 days.`, 'bad');
      }
    }
    if (f.scandal && s.day >= f.scandal) { f.scandal = null; nudgeRep(-0.6); say('The auditor talked. Bribery story on the front page. Stars down.', 'bad'); }
    if (f.premiere && s.day >= f.premiere) { f.premiere = null; nudgeRep(0.3); say('The picture opens. Your casino is famous. Stars up.', 'good'); }
  }
  if (!storyHooks.show || hr < 12 || hr > 22 || s.bankrupt) return;
  if (s.day - (st().last || 0) < 3 || Math.random() > 0.25) return;
  const id = Object.keys(BEATS).find(k => !st().seen[k] && BEATS[k].when(s));
  if (!id || !claimCard()) return;
  st().seen[id] = s.day; st().last = s.day;
  storyHooks.show(BEATS[id].card());
}
