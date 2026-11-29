// The house vault on the Finance page: a Blender-rendered strongroom whose shelves fill as the bankroll grows.
import { GameState, fmtMoney } from './state.js';
import { thumb } from './assets.js';

const STAGES = [[0, 'Echoing and empty'], [100000, 'A few stacks on the shelves'], [1000000, 'Shelves full, gold bars stacked'], [10000000, 'Spilling onto the floor']];
const stageOf = cash => STAGES.reduce((n, [min], i) => (cash >= min ? i : n), 0);
let shown = -1;

export function updateVault() {
  const el = document.getElementById('fin-vault');
  if (!el) return;
  const cash = Math.max(0, GameState.cash), st = stageOf(cash);
  if (st !== shown || !el.innerHTML) {
    shown = st;
    el.innerHTML = `<img src="${thumb('props', `vault_${st + 1}_0`, 160)}" alt="The vault">
      <div><span class="vault-label">The vault</span><b id="vault-amt"></b><small>${STAGES[st][1]}</small></div>`;
  }
  el.querySelector('#vault-amt').textContent = fmtMoney(cash);
}
export const resetVault = () => { shown = -1; };
