// Lightweight tactile Web Audio synthesizer — zero audio files required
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

export function tone(freq = 440, ms = 60, type = 'triangle', vol = 0.08) {
  const c = getCtx();
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(vol, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + ms / 1000);
  o.connect(g);
  g.connect(c.destination);
  o.start();
  o.stop(c.currentTime + ms / 1000);
}

export const sfx = {
  move: () => tone(260, 35, 'triangle', 0.045),
  merge: () => { tone(520, 70, 'triangle', 0.08); setTimeout(() => tone(680, 75, 'sine', 0.06), 30); },
  score: () => { tone(580, 65, 'square', 0.04); setTimeout(() => tone(860, 90, 'triangle', 0.06), 45); },
  flag: () => tone(380, 45, 'square', 0.04),
  drop: () => tone(180, 55, 'triangle', 0.08),
  win: () => { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 110, 'triangle', 0.07), i * 65)); },
  over: () => { [280, 220, 160].forEach((f, i) => setTimeout(() => tone(f, 120, 'sawtooth', 0.05), i * 80)); },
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
