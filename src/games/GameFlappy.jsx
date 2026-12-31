import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { getBest, setBest, sfx } from '../lib/sfx.js';

const W = 380;
const H = 500;
const GRAVITY = 960;
const FLAP = -315;

export default function GameFlappy() {
  const canvasRef = useRef(null);
  const [score, setScore] = useState(0);
  const [best, setBestState] = useState(() => getBest('flappy'));
  const [phase, setPhase] = useState('ready'); // ready | playing | over
  const stRef = useRef(null);

  useEffect(() => { document.title = 'Flappy Retro — Play Arcade'; }, []);

  const init = () => ({
    phase: 'ready',
    y: H * 0.44,
    vy: 0,
    pipes: [],
    spawnCd: 0.9,
    scroll: 0,
    score: 0,
    sparks: [],
  });

  if (!stRef.current) stRef.current = init();

  const reset = () => {
    stRef.current = init();
    setScore(0);
    setPhase('ready');
  };

  const flap = () => {
    const st = stRef.current;
    if (st.phase === 'over') { reset(); return; }
    if (st.phase === 'ready') { st.phase = 'playing'; setPhase('playing'); }
    st.vy = FLAP;
    sfx.swipe();
    for (let i = 0; i < 4; i++) {
      st.sparks.push({ x: 86, y: st.y + 8, vx: -50 - Math.random() * 50, vy: 20 + Math.random() * 40, life: 0.25 });
    }
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w') {
        e.preventDefault();
        flap();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const cv = canvasRef.current;
    const ctx = cv.getContext('2d');
    let raf = 0;
    let last = performance.now();

    const loop = (now) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      const st = stRef.current;
      const speed = Math.min(265, 148 + st.score * 4.5); // Smooth escalating speed!
      const gap = Math.max(106, 148 - st.score * 1.4);

      if (st.phase === 'ready') {
        st.y = H * 0.44 + Math.sin(now / 260) * 10;
        st.scroll += 60 * dt;
      } else if (st.phase === 'playing') {
        st.scroll += speed * dt;
        st.vy += GRAVITY * dt;
        st.y += st.vy * dt;

        st.spawnCd -= dt;
        if (st.spawnCd <= 0) {
          const topH = 60 + Math.random() * (H - 120 - gap - 90);
          st.pipes.push({ x: W + 20, topH, gap, passed: false });
          st.spawnCd = Math.max(1.08, 1.68 - st.score * 0.02);
        }

        const bx = 94;
        const br = 12;
        for (const p of st.pipes) {
          p.x -= speed * dt;
          if (!p.passed && p.x + 48 < bx) {
            p.passed = true;
            st.score += 1;
            setScore(st.score);
            setBestState(setBest('flappy', st.score));
            sfx.eat(st.score);
          }
          const inX = bx + br > p.x && bx - br < p.x + 48;
          if (inX && (st.y - br < p.topH || st.y + br > p.topH + p.gap)) {
            st.phase = 'over'; setPhase('over'); sfx.boom();
          }
        }
        st.pipes = st.pipes.filter((p) => p.x > -70);

        if (st.y + br > H - 46 || st.y - br < 0) {
          st.phase = 'over'; setPhase('over'); sfx.boom();
        }
      }

      st.sparks = st.sparks.filter((sp) => { sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.life -= dt; return sp.life > 0; });

      // Retro phosphor night-sky arcade scene
      ctx.fillStyle = '#091518';
      ctx.fillRect(0, 0, W, H);
      // Parallax distant skyline blocks
      ctx.fillStyle = '#0f2429';
      for (let i = 0; i < 8; i++) {
        const x = ((i * 64 - st.scroll * 0.25) % (W + 64) + (W + 64)) % (W + 64) - 64;
        const h = 48 + ((i * 29) % 55);
        ctx.fillRect(x, H - 46 - h, 50, h);
      }
      // Pipes
      for (const p of st.pipes) {
        ctx.fillStyle = '#10b981';
        ctx.fillRect(p.x, 0, 48, p.topH);
        ctx.fillRect(p.x, p.topH + p.gap, 48, H - 46 - (p.topH + p.gap));
        ctx.fillStyle = '#6ee7b7';
        ctx.fillRect(p.x - 4, p.topH - 16, 56, 16);
        ctx.fillRect(p.x - 4, p.topH + p.gap, 56, 16);
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(p.x + 36, 0, 12, p.topH);
        ctx.fillRect(p.x + 36, p.topH + p.gap, 12, H - 46 - (p.topH + p.gap));
      }
      // Ground strip
      ctx.fillStyle = '#1f3630';
      ctx.fillRect(0, H - 46, W, 46);
      ctx.fillStyle = '#34d399';
      for (let i = 0; i < 16; i++) {
        const gx = ((i * 32 - st.scroll) % (W + 32) + (W + 32)) % (W + 32) - 32;
        ctx.fillRect(gx, H - 46, 18, 6);
      }
      // Sparks
      ctx.fillStyle = '#fef08a';
      for (const sp of st.sparks) ctx.fillRect(sp.x, sp.y, 4, 4);
      // Pixel retro bird
      ctx.save();
      ctx.translate(94, st.y);
      ctx.rotate(Math.max(-0.45, Math.min(0.65, st.vy / 520)));
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-13, -10, 26, 20);
      ctx.fillStyle = '#fb923c';
      ctx.fillRect(10, -2, 8, 6);
      ctx.fillStyle = '#fff';
      ctx.fillRect(4, -7, 6, 6);
      ctx.fillStyle = '#091518';
      ctx.fillRect(7, -5, 3, 3);
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(-11, st.vy < 0 ? 0 : -4, 12, 8);
      ctx.restore();

      // Big LCD score
      ctx.font = 'bold 40px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.fillText(String(st.score), W / 2, 58);

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="mx-auto max-w-sm space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl font-bold">Flappy Retro</h1>
          <p className="text-xs text-zinc-500">1-Tap or Space · Speed &amp; gap tighten each pipe</p>
        </div>
        <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 rounded-full bg-[#18181b] px-4 py-1.5 text-xs font-bold text-white"><RotateCcw size={13} /> Reset</button>
      </div>

      <div className="flex justify-between rounded-xl bg-[#18181b] px-4 py-2 font-mono-num text-xs text-emerald-300">
        <span>SCORE <strong className="text-white">{score}</strong></span>
        <span>BEST <strong className="text-amber-300">{best}</strong></span>
      </div>

      <div className="retro-crt relative touch-none overflow-hidden rounded-2xl border-4 border-[#18181b] bg-[#091518]">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerDown={(e) => { e.preventDefault(); flap(); }}
          className="block h-auto w-full cursor-pointer"
        />
        {phase === 'ready' && (
          <div className="pointer-events-none absolute inset-x-0 bottom-24 flex justify-center">
            <span className="font-mono-num rounded-full bg-black/80 px-4 py-1.5 text-[11px] font-bold tracking-widest text-amber-300 ring-1 ring-amber-400/40">
              TAP OR SPACE TO FLY
            </span>
          </div>
        )}
        {phase === 'over' && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 bg-black/80 text-white">
            <div className="font-mono-num text-2xl font-extrabold tracking-widest text-rose-400">CRASHED!</div>
            <div className="font-mono-num text-xs text-emerald-300">SCORE {score} · BEST {best}</div>
            <button type="button" onClick={reset} className="mt-2 rounded-full bg-amber-400 px-5 py-2 text-xs font-extrabold text-zinc-950">FLY AGAIN</button>
          </div>
        )}
      </div>
    </div>
  );
}
