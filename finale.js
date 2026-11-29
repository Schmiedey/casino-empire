// End-of-game screens: a stats card plus a shareable text summary.
import { GameState, fmtMoney } from './state.js';
import { netWorth, currentLicense } from './goals.js';
import { feedbackHTML } from './feedback.js';

export { feedbackHTML }; // the line that opens the feedback box, shown under the stats and on the Settings page

const n = v => Math.round(v || 0).toLocaleString('en-US');

function rows() {
  const s = GameState, st = s.stats;
  return [
    ['Days open', s.day], ['Guests served', n(st.visits)], ['Most guests at once', n(st.peak)],
    ['Won from guests', fmtMoney(st.revenue || 0)], ['Net worth', fmtMoney(netWorth())],
    ['Reputation', `${s.reputation.toFixed(1)} stars`], ['License', currentLicense()],
  ];
}

export const statsHTML = () => `<div class="finale-stats">${rows().map(([k, v]) => `<span>${k}</span><b>${v}</b>`).join('')}</div>${feedbackHTML()}`;

export function shareText(won) {
  const lines = rows().map(([k, v]) => `${k}: ${v}`).join('\n');
  return `Casino Empire: ${won ? 'I built an empire' : 'I went bankrupt'}\n${lines}\nhttps://schmiedey.github.io/casino-empire/`;
}
