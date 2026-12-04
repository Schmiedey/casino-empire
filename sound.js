// All audio is synthesized with Web Audio: effects, floor ambience and a small lounge combo.
let ac = null, master, sfxBus, musicBus, ambBus, verb, ambGain;
let soundOn = true, musicOn = true, sfxVol = 1, musicVol = 1; // the switches mute; the volumes are 0 to 1
const last = {};
const GAP = { hover: 30, chip: 90, slot: 140, win: 160, click: 40, glass: 200, cash: 200, jackpot: 600, vip: 600, ask: 1500 };

try {
  const saved = JSON.parse(localStorage.getItem('casino-empire-audio') || '{}');
  if (saved.sound === false) soundOn = false;
  if (saved.music === false) musicOn = false;
  if (Number.isFinite(saved.sfxVol)) sfxVol = Math.max(0, Math.min(1, saved.sfxVol));
  if (Number.isFinite(saved.musicVol)) musicVol = Math.max(0, Math.min(1, saved.musicVol));
} catch { /* storage unavailable */ }

export const audioState = () => ({ sound: soundOn, music: musicOn, sfxVol, musicVol });
function persist() {
  try { localStorage.setItem('casino-empire-audio', JSON.stringify({ sound: soundOn, music: musicOn, sfxVol, musicVol })); } catch { /* ignore */ }
}
function applyLevels() {
  if (!ac) return;
  sfxBus.gain.value = soundOn ? 0.8 * sfxVol : 0;
  ambBus.gain.value = soundOn ? sfxVol : 0;
  musicBus.gain.value = musicOn ? 0.34 * musicVol : 0;
}
export function setVolume(kind, v) {
  const x = Math.max(0, Math.min(1, v));
  if (kind === 'music') musicVol = x; else sfxVol = x;
  persist(); applyLevels();
}
export function toggleSound() { soundOn = !soundOn; persist(); applyLevels(); return soundOn; }
export function toggleMusic() { musicOn = !musicOn; persist(); applyLevels(); return musicOn; }

function noiseBuffer(secs = 2) {
  const b = ac.createBuffer(1, ac.sampleRate * secs, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

function impulse() { // a small carpeted room
  const n = ac.sampleRate * 1.1, b = ac.createBuffer(2, n, ac.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2;
  }
  return b;
}

let noise;
export function unlockAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ac = new AC();
  master = ac.createDynamicsCompressor();
  master.connect(ac.destination);
  verb = ac.createConvolver(); verb.buffer = impulse();
  const vg = ac.createGain(); vg.gain.value = 0.22; verb.connect(vg); vg.connect(master);
  sfxBus = ac.createGain(); musicBus = ac.createGain(); ambBus = ac.createGain();
  sfxBus.connect(master); sfxBus.connect(verb); musicBus.connect(master); musicBus.connect(verb); ambBus.connect(master);
  noise = noiseBuffer();
  startAmbience();
  applyLevels();
  startMusic();
}

// ---- building blocks -----------------------------------------------------------
function tone(f, at, len, vol, type = 'sine', dest = sfxBus, glide = 0) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, at);
  if (glide) o.frequency.exponentialRampToValueAtTime(glide, at + len);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(g); g.connect(dest);
  o.start(at); o.stop(at + len + 0.02);
}

function burst(at, len, vol, freq, q = 4, dest = sfxBus) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noise; s.loop = true;
  f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  s.connect(f); f.connect(g); g.connect(dest);
  s.start(at, Math.random()); s.stop(at + len + 0.02);
}

const bell = (f, at, vol, len = 0.5) => { tone(f, at, len, vol); tone(f * 2.76, at, len * 0.35, vol * 0.3); };

const SFX = {
  click(t) { burst(t, 0.03, 0.25, 2600, 2); },
  error(t) { tone(150, t, 0.16, 0.14, 'square'); tone(112, t + 0.09, 0.2, 0.12, 'square'); },
  chip(t) { for (let i = 0; i < 3; i++) burst(t + i * 0.038 + Math.random() * 0.012, 0.03, 0.1, 3800 + Math.random() * 1800, 7); },
  slot(t) {
    const scale = [659, 784, 880, 988, 1175], f = scale[Math.floor(Math.random() * 5)];
    bell(f, t, 0.035, 0.22); bell(f * 1.5, t + 0.08, 0.028, 0.22);
  },
  win(t) { [784, 988, 1175].forEach((f, i) => bell(f, t + i * 0.07, 0.07, 0.5)); SFX.chip(t + 0.05); },
  cash(t) { bell(1568, t, 0.09, 0.5); bell(2093, t + 0.1, 0.09, 0.7); burst(t, 0.07, 0.12, 900, 1); },
  glass(t) { bell(2637, t, 0.035, 0.28); bell(3136, t + 0.05, 0.022, 0.2); },
  place(t) { tone(150, t, 0.16, 0.34, 'sine', sfxBus, 62); burst(t, 0.05, 0.2, 700, 1); },
  sell(t) { tone(90, t, 0.18, 0.24, 'sine', sfxBus, 180); bell(1318, t + 0.06, 0.05, 0.3); },
  goal(t) { [523, 659, 784, 1047].forEach((f, i) => { const at = t + i * 0.13; tone(f, at, 0.6, 0.09, 'sawtooth'); tone(f / 2, at, 0.6, 0.08, 'triangle'); }); bell(2093, t + 0.52, 0.09, 1); },
  jackpot(t) {
    [784, 988, 1175, 1568, 1976, 2349].forEach((f, i) => { bell(f, t + i * 0.09, 0.09, 0.8); tone(f / 2, t + i * 0.09, 0.4, 0.05, 'triangle'); });
    for (let i = 0; i < 16; i++) burst(t + 0.3 + i * 0.05, 0.04, 0.12, 3600 + Math.random() * 2400, 7);
  },
  vip(t) { [392, 523, 659, 784].forEach((f, i) => { tone(f, t + i * 0.1, 0.5, 0.07, 'sawtooth'); tone(f * 2, t + i * 0.1, 0.4, 0.03, 'triangle'); }); bell(1568, t + 0.45, 0.07, 0.9); },
  pop(t) { burst(t, 0.35, 0.22, 380, 0.7); burst(t + 0.05, 0.6, 0.06, 5200, 1); },
  siren(t) { for (let i = 0; i < 4; i++) tone(700, t + i * 0.5, 0.48, 0.06, 'sawtooth', sfxBus, 1050); },
  card(t) { burst(t, 0.05, 0.18, 3200, 1.5); },
  ask(t) { bell(1319, t, 0.05, 0.45); bell(1760, t + 0.09, 0.04, 0.55); }, // a desk bell: a high roller needs the host
  hover(t) { burst(t, 0.025, 0.06, 4600, 3); }, // a menu line lighting up on the title screen
  neon(t) { // the sign striking: two false starts, then the hum settles and a bell rings out
    [[0, 0.06], [0.1, 0.05], [0.24, 0.1], [0.42, 0.16]].forEach(([d, len]) => { tone(120, t + d, len, 0.05, 'sawtooth'); burst(t + d, len, 0.05, 6200, 2); });
    tone(120, t + 0.6, 1.1, 0.03, 'sawtooth'); bell(1319, t + 0.62, 0.06, 1.2); bell(1976, t + 0.7, 0.04, 1.4);
  },
  alarm(t) { tone(660, t, 0.14, 0.08, 'square'); tone(494, t + 0.17, 0.2, 0.08, 'square'); },
};

export function sfx(name) {
  if (!ac || !soundOn || document.hidden) return;
  const now = performance.now();
  if (now - (last[name] || 0) < (GAP[name] ?? 60)) return;
  last[name] = now;
  SFX[name]?.(ac.currentTime + 0.002);
}

// ---- floor ambience: crowd murmur that follows the head count ---------------------
function startAmbience() {
  // Band-limited noise alone reads as wind; a few "voices" whose loudness wobbles at
  // speech rate (3-6 Hz) read as a room of people talking.
  ambGain = ac.createGain(); ambGain.gain.value = 0;
  ambGain.connect(ambBus);
  [[300, 3.1], [520, 4.3], [800, 5.7]].forEach(([freq, rate], i) => {
    const s = ac.createBufferSource(), bp = ac.createBiquadFilter(), amp = ac.createGain();
    const lfo = ac.createOscillator(), depth = ac.createGain();
    s.buffer = noise; s.loop = true; s.loopStart = i * 0.5;
    bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = 1.4;
    amp.gain.value = 0.5; lfo.frequency.value = rate; depth.gain.value = 0.45;
    lfo.connect(depth); depth.connect(amp.gain);
    s.connect(bp); bp.connect(amp); amp.connect(ambGain);
    s.start(0, i * 0.5); lfo.start();
  });
}
export function setCrowd(n) {
  if (ac && ambGain) ambGain.gain.setTargetAtTime(Math.min(0.035, 0.003 + n * 0.0008), ac.currentTime, 1.2);
}

// ---- music: a composed 32-bar AABA lounge tune (vibes, walking bass, brushes) -------
// Every part is written out, so notes never pile on each other: the melody is one voice
// (each note ends before the next), comping is short stabs, the bass walks in quarters.
const BEAT = 60 / 112;
const mtof = m => 440 * 2 ** ((m - 69) / 12);
const Q = { maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], 7: [0, 4, 7, 10] };
// Chords per bar: [root midi, quality] or two of them (two beats each).
const A_CH = [[[53, 'maj7']], [[50, 'm7']], [[55, 'm7']], [[48, '7']], [[57, 'm7']], [[50, '7']], [[55, 'm7'], [48, '7']], [[53, 'maj7']]];
const B_CH = [[[58, 'maj7']], [[58, 'm7'], [51, '7']], [[57, 'm7']], [[50, '7']], [[55, 'm7']], [[48, '7']], [[53, 'maj7'], [50, '7']], [[55, 'm7'], [48, '7']]];
// Melody per bar: [beat, midi, beats]. null bars rest.
const A_MEL = [
  [[0, 72, 1.5], [1.5, 69, 0.5], [2, 72, 2]], [[0, 74, 1], [1, 72, 1], [2, 69, 2]],
  [[0, 70, 1.5], [1.5, 69, 0.5], [2, 67, 1], [3, 70, 1]], [[0, 69, 3]],
  [[0, 76, 1.5], [1.5, 74, 0.5], [2, 72, 2]], [[0, 72, 1], [1, 74, 1], [2, 66, 2]],
  [[0, 67, 1], [1, 70, 1], [2, 72, 1], [3, 76, 1]], [[0, 77, 3]],
];
const B_MEL = [
  [[0, 74, 1.5], [1.5, 72, 0.5], [2, 69, 2]], [[0, 73, 2], [2, 72, 1], [3, 70, 1]],
  [[0, 72, 1], [1, 69, 1], [2, 67, 1], [3, 69, 1]], [[0, 66, 1.5], [1.5, 69, 0.5], [2, 72, 2]],
  [[0, 70, 1.5], [1.5, 74, 0.5], [2, 77, 2]], [[0, 76, 1], [1, 74, 1], [2, 72, 1], [3, 70, 1]],
  [[0, 69, 2], [2, 66, 2]], [[0, 67, 2], [2, 64, 2]],
];
const FORM = [[A_CH, A_MEL], [A_CH, A_MEL], [B_CH, B_MEL], [A_CH, A_MEL]];
let nextBar = 0, barIndex = 0;

// Sustained note with a real release, so it never smears into the next one.
function note(f, at, len, vol, type, partial = 0) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.value = f;
  const rel = Math.min(0.12, len * 0.3);
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vol, at + 0.012);
  g.gain.exponentialRampToValueAtTime(vol * 0.45, at + len - rel);
  g.gain.linearRampToValueAtTime(0, at + len);
  o.connect(g); g.connect(musicBus); o.start(at); o.stop(at + len + 0.02);
  if (partial) tone(f * 4, at, Math.min(0.25, len), vol * partial, 'sine', musicBus);
}

function voicing([root, q]) { // 3rd, 5th, 7th folded into the middle register
  return Q[q].slice(1).map(iv => { let m = root + iv; while (m < 57) m += 12; while (m > 68) m -= 12; return mtof(m); });
}

function scheduleBar(at, i) {
  const [chords, mel] = FORM[Math.floor(i / 8) % 4], bar = i % 8;
  const here = chords[bar], next = (FORM[Math.floor((i + 1) / 8) % 4][0])[(i + 1) % 8][0];
  const slots = here.length === 1 ? [here[0], here[0], here[0], here[0]] : [here[0], here[0], here[1], here[1]];
  // Walking bass: root, chord tone, fifth, then a half step into the next chord.
  for (let b = 0; b < 4; b++) {
    const [r, q] = slots[b], target = b === 3 ? next[0] : (slots[b + 1] || next)[0];
    let m = b === 0 || slots[b] !== slots[b - 1] ? r : b === 3 || slots[b] !== slots[b + 1] ? target + (target > r ? -1 : 1) : r + (b === 1 ? Q[q][1] : 7);
    while (m > 52) m -= 12; while (m < 36) m += 12;
    note(mtof(m), at + b * BEAT, BEAT * 0.9, 0.2, 'triangle');
  }
  // Comping: short stabs on the "and" of 2 and on 4.
  [[1.66, slots[1]], [3, slots[3]]].forEach(([beat, ch]) =>
    voicing(ch).forEach(f => note(f, at + beat * BEAT, BEAT * 0.45, 0.028, 'sine')));
  // Melody (vibes): one voice, so each note is clipped to the next one's start.
  for (const [b, m, len] of mel[bar]) note(mtof(m), at + b * BEAT, len * BEAT * 0.94, 0.085, 'sine', 0.12);
  // Brushes: swung ride, soft hat on 2 and 4.
  for (let b = 0; b < 4; b++) {
    burst(at + b * BEAT, 0.09, 0.03, 6800, 0.8, musicBus);
    if (b % 2) { burst(at + b * BEAT + BEAT * 0.66, 0.06, 0.022, 6800, 0.8, musicBus); burst(at + b * BEAT, 0.04, 0.03, 9500, 2, musicBus); }
  }
}

function startMusic() {
  nextBar = ac.currentTime + 0.4;
  setInterval(() => {
    if (!ac || ac.state !== 'running' || document.hidden) { if (ac) nextBar = Math.max(nextBar, ac.currentTime + 0.1); return; }
    if (nextBar < ac.currentTime) nextBar = ac.currentTime + 0.1; // never stack up missed bars
    while (nextBar < ac.currentTime + 1.2) {
      if (musicOn) scheduleBar(nextBar, barIndex);
      nextBar += BEAT * 4; barIndex = (barIndex + 1) % 32;
    }
  }, 300);
}
