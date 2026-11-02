// All audio is synthesized with Web Audio: effects, floor ambience and a small lounge combo.
let ac = null, master, sfxBus, musicBus, ambBus, verb, ambGain;
let soundOn = true, musicOn = true, sfxVol = 1, musicVol = 1; // the switches mute; the volumes are 0 to 1
const last = {};
const GAP = { chip: 90, slot: 140, win: 160, click: 40, glass: 200, cash: 200, jackpot: 600, vip: 600 };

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
  const s = ac.createBufferSource(), lp = ac.createBiquadFilter(), bp = ac.createBiquadFilter();
  s.buffer = noise; s.loop = true;
  lp.type = 'lowpass'; lp.frequency.value = 760;
  bp.type = 'peaking'; bp.frequency.value = 420; bp.gain.value = 9; bp.Q.value = 0.8;
  ambGain = ac.createGain(); ambGain.gain.value = 0;
  s.connect(lp); lp.connect(bp); bp.connect(ambGain); ambGain.connect(ambBus);
  s.start();
}
export function setCrowd(n) {
  if (ac && ambGain) ambGain.gain.setTargetAtTime(Math.min(0.1, 0.008 + n * 0.0022), ac.currentTime, 1.2);
}

// ---- music: swing brushes, walking bass and soft Rhodes over a lounge turnaround -----
const CHORDS = [ // bass root (Hz), voicing (Hz)
  [69.3, [261.6, 311.1, 415.3, 466.2]], [92.5, [277.2, 349.2, 415.3, 523.3]],
  [77.8, [233.1, 311.1, 370, 466.2]], [103.8, [233.1, 293.7, 349.2, 415.3]],
];
const BEAT = 60 / 92;
let nextBar = 0, barIndex = 0;

function rhodes(f, at, len, vol) {
  tone(f, at, len, vol, 'sine', musicBus);
  tone(f * 2, at, len * 0.45, vol * 0.18, 'sine', musicBus);
}

function scheduleBar(at, i) {
  const [root, chord] = CHORDS[i % CHORDS.length];
  const walk = [1, 1.26, 1.5, 1.68];
  for (let b = 0; b < 4; b++) {
    tone(root * walk[(b + (i % 2)) % 4], at + b * BEAT, BEAT * 0.85, 0.3, 'triangle', musicBus);
    burst(at + b * BEAT, 0.06, 0.05, 7200, 1, musicBus); // ride on the beat
    if (b % 2) burst(at + b * BEAT + BEAT * 0.66, 0.05, 0.035, 7200, 1, musicBus); // swung skip
  }
  const comp = i % 4 === 3 ? [1.66, 2.66] : [0.66, 2];
  for (const beat of comp) chord.forEach((f, k) => rhodes(f, at + beat * BEAT + k * 0.008, BEAT * 1.3, 0.05));
  if (Math.random() < 0.5) { // an occasional lazy melody note
    const f = chord[Math.floor(Math.random() * 4)] * 2;
    rhodes(f, at + (3 + (Math.random() < 0.5 ? 0.66 : 0)) * BEAT, BEAT * 1.6, 0.05);
  }
}

function startMusic() {
  nextBar = ac.currentTime + 0.4;
  setInterval(() => {
    if (!ac || ac.state !== 'running' || document.hidden) { if (ac) nextBar = Math.max(nextBar, ac.currentTime + 0.1); return; }
    while (nextBar < ac.currentTime + 1.6) {
      if (musicOn) scheduleBar(nextBar, barIndex);
      nextBar += BEAT * 4; barIndex++;
    }
  }, 400);
}
