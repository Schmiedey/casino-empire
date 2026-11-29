// Photo mode (P, or the camera button): the clock stops, the interface hides, and a small bar offers
// film looks and a button that saves the picture. Pan and zoom still work to frame the shot.
import { GameState } from './state.js';
import { sfx } from './sound.js';

const FILTERS = [
  ['Natural', 'none'],
  ['Retro Film', 'sepia(.45) contrast(1.08) saturate(.85) brightness(1.04)'],
  ['Noir', 'grayscale(1) contrast(1.25) brightness(.95)'],
  ['Neon Night', 'saturate(1.6) contrast(1.12) hue-rotate(-8deg)'],
  ['Postcard', 'saturate(1.25) brightness(1.08) contrast(.95)'],
];
let on = false, speedBefore = 1, look = 0;
const $ = id => document.getElementById(id);
export const photoOn = () => on;

function bar() {
  let el = $('photo-bar');
  if (el) return el;
  el = document.createElement('div');
  el.id = 'photo-bar';
  el.innerHTML = `<span class="ph-title">Photo mode</span>
    <div class="ph-looks">${FILTERS.map(([n], i) => `<button data-look="${i}">${n}</button>`).join('')}</div>
    <button id="ph-save" class="ink-btn">Save picture</button><button id="ph-exit">Done</button>`;
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-look]');
    if (b) { look = Number(b.dataset.look); apply(); sfx('click'); }
    if (e.target.closest('#ph-save')) save();
    if (e.target.closest('#ph-exit')) togglePhoto();
  });
  document.body.appendChild(el);
  return el;
}

function apply() {
  $('game').style.filter = on ? FILTERS[look][1] : '';
  for (const b of document.querySelectorAll('[data-look]')) b.classList.toggle('active', Number(b.dataset.look) === look);
}

export function togglePhoto() {
  on = !on;
  if (on) { speedBefore = GameState.tickSpeed || 1; GameState.tickSpeed = 0; } else GameState.tickSpeed = speedBefore;
  document.body.classList.toggle('photo', on);
  bar().classList.toggle('hidden', !on);
  apply();
  sfx('click');
}

// The canvas with the chosen look baked in, as a PNG download.
function save() {
  const src = $('game'), out = document.createElement('canvas');
  out.width = src.width; out.height = src.height;
  const x = out.getContext('2d');
  x.filter = FILTERS[look][1];
  x.drawImage(src, 0, 0);
  const a = document.createElement('a');
  a.download = `casino-empire-day-${GameState.day}.png`;
  a.href = out.toDataURL('image/png');
  a.click();
  sfx('cash');
}
