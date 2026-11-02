// Day/night cycle: the floor grade, the backdrop and the neon gain all follow the clock.
import { GameState } from './state.js';

// [hour, floor tint (multiply), backdrop glow, neon gain]
const KEYS = [
  [0, [0.78, 0.74, 0.92], [44, 20, 48], 1.5],
  [3, [0.55, 0.56, 0.78], [18, 18, 40], 1.9],
  [6, [0.7, 0.68, 0.82], [40, 26, 44], 1.5],
  [8, [0.97, 0.95, 0.92], [62, 38, 28], 1],
  [12, [1, 1, 1], [52, 32, 22], 0.85],
  [16, [1, 0.97, 0.9], [64, 36, 20], 0.9],
  [18.5, [1, 0.82, 0.7], [96, 42, 24], 1.2],
  [21, [0.8, 0.72, 0.92], [58, 24, 58], 1.6],
  [24, [0.78, 0.74, 0.92], [44, 20, 48], 1.5],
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
// 0 at midday, 1 in the dead of night
export const darkness = (minutes = GameState.timeOfDay) => Math.max(0, Math.min(1, (1 - at(minutes).tint[0]) / 0.45));
