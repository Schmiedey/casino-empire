// Day/night cycle: the floor grade, the sky behind the building and the neon gain all follow the clock.
import { GameState } from './state.js';

// [hour, floor tint (multiply), backdrop glow, neon gain]. A modern resort is lit around the clock: the floor
// stays near white at every hour (a cool violet cast at night, never dark) while the neon gets brighter after dusk,
// and the sky behind the building runs from blue day to sunset to violet night.
const KEYS = [
  [0, [0.93, 0.92, 1], [44, 30, 96], 2.2],
  [3, [0.92, 0.92, 1], [32, 28, 84], 2.3],
  [6, [0.97, 0.96, 1], [120, 110, 175], 1.6],
  [8, [1, 1, 1], [120, 175, 225], 1.1],
  [12, [1, 1, 1], [110, 180, 235], 1],
  [16, [1, 0.99, 0.97], [140, 170, 225], 1.05],
  [18.5, [1, 0.97, 0.95], [235, 140, 120], 1.5],
  [21, [0.95, 0.93, 1], [80, 45, 130], 2],
  [24, [0.93, 0.92, 1], [44, 30, 96], 2.2],
];

const mix = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f);

function at(minutes) {
  const h = (minutes / 60) % 24;
  let i = 1;
  while (i < KEYS.length - 1 && KEYS[i][0] <= h) i++;
  const [h0, t0, b0, n0] = KEYS[i - 1], [h1, t1, b1, n1] = KEYS[i];
  const f = (h - h0) / (h1 - h0), s = f * f * (3 - 2 * f); // smoothstep keeps the transitions soft
  return { tint: mix(t0, t1, s), back: mix(b0, b1, s), neon: n0 + (n1 - n0) * s };
}

export const gradeFor = (minutes = GameState.timeOfDay) => {
  const [r, g, b] = at(minutes).tint;
  return `rgb(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)})`;
};
export const backdropFor = (minutes = GameState.timeOfDay) => `rgb(${at(minutes).back.map(Math.round).join(',')})`;
export const neon = (minutes = GameState.timeOfDay) => at(minutes).neon;
// At dusk (6:30 to 6:50 PM) the neon stutters on before it settles: a multiplier for glow and bloom.
export function neonFlicker(t) {
  const m = GameState.timeOfDay;
  if (m < 18 * 60 + 30 || m >= 18 * 60 + 50) return 1;
  return Math.sin(t * 37) + Math.sin(t * 23.7 + 1.3) > 0.7 ? 0.12 : 1;
}
// 0 at midday, about 0.2 in the dead of night (the floor never gets truly dark now)
export const darkness = (minutes = GameState.timeOfDay) => Math.max(0, Math.min(1, (1 - at(minutes).tint[0]) / 0.35));
