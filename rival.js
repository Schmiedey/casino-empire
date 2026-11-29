// The Silver Spur, across the Strip. Its stars climb slowly through a run; when it outshines you
// it skims some of your walk-in trade, and when you outshine it you take some of its. Late in the
// game you can buy it out.
import { rivalMoveArrivals, tricksHTML } from './rivalmoves.js';
import { GameState, earn, fmtMoney } from './state.js';

const NAME = 'The Silver Spur';
export const BUYOUT_COST = 750000;
export const rivalName = () => NAME;

const r = () => (GameState.rival ||= { rep: 2.8, promo: 0, ahead: false, boughtOut: false });

export function rivalArrivals() {
  const v = r();
  if (v.boughtOut) return 1.1;
  const lead = GameState.reputation - v.rep;
  return Math.max(0.85, Math.min(1.04, 1 + lead * 0.05)) * (v.promo > 0 ? 0.88 : 1) * rivalMoveArrivals();
}

// Once an in-game hour (economy.hourly).
export function rivalHour(notify) {
  const v = r(), s = GameState;
  if (v.boughtOut) return;
  const target = Math.min(4.5, 2.8 + s.day * 0.03);
  v.rep = Math.max(1, Math.min(5, v.rep + (target - v.rep) * 0.04 + (Math.random() - 0.5) * 0.04));
  if (v.promo > 0 && --v.promo === 0) notify(`${NAME}'s promotion is over. Your walk-ins are back.`);
  if (Math.floor(s.timeOfDay / 60) === 15 && !v.promo && Math.random() < 0.15) {
    v.promo = 8;
    notify(`${NAME} is running a 99-cent shrimp cocktail. Fewer walk-ins for 8 hours.`, 'bad');
  }
  const ahead = s.reputation > v.rep;
  if (ahead !== v.ahead && Math.abs(s.reputation - v.rep) > 0.05) {
    v.ahead = ahead;
    notify(ahead ? `Your stars now outshine ${NAME}. Guests are crossing the street to you.` : `${NAME} has overtaken your rating. It is skimming your walk-ins.`, ahead ? 'good' : 'bad');
  }
}

export function buyOutRival() {
  const v = r();
  if (v.boughtOut) return { ok: false, reason: 'You already own it' };
  if (GameState.reputation <= v.rep) return { ok: false, reason: `${NAME} will not sell while it is the better-rated room` };
  if (GameState.cash < BUYOUT_COST) return { ok: false, reason: `You need ${fmtMoney(BUYOUT_COST)} in cash` };
  earn(-BUYOUT_COST, 'capex');
  v.boughtOut = true;
  return { ok: true };
}

const stars = n => `${n.toFixed(1)} stars`;
export function rivalHTML() {
  const v = r(), you = GameState.reputation;
  if (v.boughtOut) return `<p class="chart-cap" style="margin-top:14px">Across the Strip</p><p>You own ${NAME}. Its old regulars now walk across the street to you (+10% arrivals).</p>`;
  const pct = Math.round((rivalArrivals() - 1) * 100);
  return `<p class="chart-cap" style="margin-top:14px">Across the Strip</p>
    <div class="finale-stats" style="margin:0 0 8px;max-width:420px"><span>Your casino</span><b>${stars(you)}</b><span>${NAME}</span><b>${stars(v.rep)}</b>
    <span>Effect on your walk-ins</span><b style="color:${pct >= 0 ? 'var(--money)' : 'var(--loss)'}">${pct >= 0 ? '+' : ''}${pct}%</b></div>
    <button class="ink-btn" data-buyout ${you > v.rep && GameState.cash >= BUYOUT_COST ? '' : 'disabled'}>Buy out ${NAME} for ${fmtMoney(BUYOUT_COST)}</button>
    <small style="display:block;margin-top:4px;opacity:.7">Needs a better rating than theirs and the cash on hand.</small>
    <p class="chart-cap" style="margin-top:14px">Dirty tricks</p>${tricksHTML()}`;
}
