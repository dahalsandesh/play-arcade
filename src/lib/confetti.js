import confetti from 'canvas-confetti';

let heartShape = null;
function getHeartShape() {
  if (heartShape) return heartShape;
  try {
    heartShape = confetti.shapeFromText({ text: '❤️', scalar: 2 });
  } catch {
    heartShape = null;
  }
  return heartShape;
}

export function fireConfetti(opts = {}) {
  try {
    confetti({
      particleCount: 55,
      spread: 70,
      origin: { y: 0.65 },
      disableForReducedMotion: true,
      ...opts,
    });
  } catch { /* ignore */ }
}

export function fireHearts() {
  try {
    const h = getHeartShape();
    confetti({
      particleCount: 28,
      spread: 85,
      startVelocity: 32,
      gravity: 0.85,
      scalar: 1.5,
      origin: { y: 0.7 },
      colors: ['#ec4899', '#f43f5e', '#fb7185', '#fde047'],
      ...(h ? { shapes: [h] } : {}),
      disableForReducedMotion: true,
    });
  } catch { /* ignore */ }
}

export function fireBurst(emoji = '🔥') {
  try {
    const shape = confetti.shapeFromText({ text: emoji, scalar: 2.2 });
    confetti({
      particleCount: 16,
      spread: 65,
      startVelocity: 28,
      gravity: 0.9,
      scalar: 1.6,
      origin: { x: 0.25 + Math.random() * 0.5, y: 0.75 },
      shapes: [shape],
      disableForReducedMotion: true,
    });
  } catch { /* ignore */ }
}
