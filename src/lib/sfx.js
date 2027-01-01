// Lightweight retro 8-bit Web Audio chiptune synthesizer — zero audio files required
let ctx = null;
const SOUND_KEY = 'play_arcade_sound';

export function isSoundOn() {
  try { return localStorage.getItem(SOUND_KEY) !== 'off'; } catch { return true; }
}

export function setSoundOn(on) {
  try { localStorage.setItem(SOUND_KEY, on ? 'on' : 'off'); } catch { /* ignore */ }
}

function getCtx() {
  if (!isSoundOn()) return null;
  if (!ctx && typeof window !== 'undefined') {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx?.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

export function tone(freq = 440, ms = 60, type = 'square', vol = 0.06, endFreq = null) {
  const c = getCtx();
  if (!c) return;
  const now = c.currentTime;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, now);
  if (endFreq !== null) {
    o.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + ms / 1000);
  }
  g.gain.setValueAtTime(vol, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + ms / 1000);
  o.connect(g);
  g.connect(c.destination);
  o.start(now);
  o.stop(now + ms / 1000 + 0.01);
}

export const sfx = {
  move: () => tone(240, 32, 'square', 0.032, 200),
  swipe: () => tone(280, 55, 'triangle', 0.055, 520),
  rotate: () => tone(420, 40, 'square', 0.035, 620),
  drop: () => tone(160, 65, 'triangle', 0.09, 68),
  lock: () => tone(135, 55, 'square', 0.045, 72),
  flag: () => tone(380, 45, 'square', 0.04),
  miss: () => tone(165, 110, 'sawtooth', 0.045, 115),
  boom: () => {
    tone(140, 190, 'sawtooth', 0.09, 38);
    setTimeout(() => tone(95, 220, 'square', 0.06, 30), 40);
  },
  merge: (val = 4) => {
    const tier = Math.min(11, Math.max(0, Math.log2(val || 4) - 1));
    const base = 320 * Math.pow(1.09, tier);
    tone(base, 65, 'square', 0.042, base * 1.18);
    setTimeout(() => tone(base * 1.5, 85, 'triangle', 0.06), 32);
  },
  combo: (streak = 1) => {
    const base = 440 + Math.min(8, streak) * 58;
    tone(base, 60, 'square', 0.04);
    setTimeout(() => tone(base * 1.25, 85, 'triangle', 0.06), 45);
  },
  eat: (score = 1) => {
    const f = 520 + Math.min(18, score) * 18;
    tone(f, 52, 'square', 0.04, f * 1.35);
    setTimeout(() => tone(f * 1.5, 60, 'triangle', 0.05), 35);
  },
  score: () => {
    tone(587, 60, 'square', 0.045);
    setTimeout(() => tone(880, 95, 'square', 0.04), 48);
  },
  clear: (lines = 1) => {
    const seq = lines >= 4
      ? [523, 659, 784, 1046, 1318]
      : lines === 3
        ? [494, 659, 784, 988]
        : lines === 2
          ? [440, 587, 784]
          : [440, 660];
    seq.forEach((f, i) => setTimeout(() => tone(f, lines >= 4 ? 95 : 70, 'square', 0.045), i * 48));
  },
  levelUp: () => {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 80, 'square', 0.04), i * 55));
  },
  pongHit: (rally = 1) => tone(380 + Math.min(10, rally) * 28, 45, 'square', 0.048),
  pongWall: () => tone(210, 32, 'square', 0.03),
  brickHit: (combo = 1) => tone(480 + Math.min(10, combo) * 42, 48, 'square', 0.042, 620 + combo * 30),
  powerup: () => [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => tone(f, 55, 'triangle', 0.055), i * 38)),
  laser: () => tone(880, 75, 'square', 0.035, 220),
  alienBeat: (step = 0) => tone([110, 98, 87, 82][step % 4], 65, 'square', 0.028),
  ufo: () => tone(640, 110, 'triangle', 0.045, 920),
  stageClear: () => [523, 659, 784, 659, 1046].forEach((f, i) => setTimeout(() => tone(f, 95, 'square', 0.045), i * 68)),
  punch: () => { tone(180, 75, 'sawtooth', 0.09, 58); setTimeout(() => tone(420, 40, 'square', 0.05, 110), 18); },
  kick: () => { tone(135, 110, 'sawtooth', 0.11, 42); setTimeout(() => tone(290, 55, 'triangle', 0.07, 72), 25); },
  nitro: () => tone(220, 180, 'sawtooth', 0.04, 620),
  crash: () => { tone(110, 260, 'sawtooth', 0.12, 28); setTimeout(() => tone(75, 310, 'square', 0.08, 22), 50); },
  win: () => {
    [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => tone(f, 110, 'square', 0.042), i * 62));
  },
  over: () => {
    [330, 277, 220, 146].forEach((f, i) => setTimeout(() => tone(f, 125, 'sawtooth', 0.05), i * 85));
  },
  // Social, Couple & Reaction Soundboard SFX
  pop: () => tone(520, 48, 'sine', 0.06, 940),
  heart: () => {
    tone(587, 70, 'sine', 0.05, 784);
    setTimeout(() => tone(880, 120, 'triangle', 0.055, 1175), 55);
  },
  kiss: () => {
    tone(980, 42, 'sine', 0.05, 420);
    setTimeout(() => tone(660, 75, 'triangle', 0.04, 1100), 48);
  },
  laugh: () => {
    [480, 620, 520, 680].forEach((f, i) => setTimeout(() => tone(f, 45, 'triangle', 0.045, f * 1.15), i * 60));
  },
  clap: () => {
    [220, 290, 260].forEach((f, i) => setTimeout(() => tone(f, 36, 'square', 0.035, 95), i * 75));
  },
  airhorn: () => {
    tone(392, 180, 'sawtooth', 0.055);
    setTimeout(() => tone(494, 260, 'sawtooth', 0.055), 90);
    setTimeout(() => tone(587, 300, 'sawtooth', 0.05), 140);
  },
  diceTick: () => tone(340 + Math.random() * 180, 28, 'triangle', 0.045),
  wheelTick: (pitch = 0) => tone(420 + pitch * 18, 22, 'square', 0.028),
  hug: () => {
    [392, 494, 587].forEach((f, i) => setTimeout(() => tone(f, 160, 'sine', 0.04), i * 75));
  },
  nudge: () => {
    tone(523, 60, 'sine', 0.05);
    setTimeout(() => tone(784, 90, 'sine', 0.05), 65);
  },
};

export function getBest(key) {
  try { return Number(localStorage.getItem(`play_best_${key}`) || 0); } catch { return 0; }
}

export function setBest(key, val, lowerIsBetter = false) {
  try {
    const prev = getBest(key);
    const better = prev === 0 || (lowerIsBetter ? val < prev : val > prev);
    if (better && val > 0) {
      localStorage.setItem(`play_best_${key}`, String(val));
      return val;
    }
    return prev;
  } catch { return val; }
}
