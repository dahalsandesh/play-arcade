import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { getBest, setBest, sfx } from '../lib/sfx.js';

const W = 480;
const H = 260;
const GROUND = 212;

export default function GameDinoRun() {
  const canvasRef = useRef(null);
  const [score, setScore] = useState(0);
  const [best, setBestState] = useState(() => getBest('dinorun'));
  const [phase, setPhase] = useState('ready'); // ready | playing | over
  const stRef = useRef(null);

  useEffect(() => { document.title = 'CRT Dash — Play Arcade'; }, []);

  const init = () => ({
    phase: 'ready',
    y: GROUND,
    vy: 0,
    duck: false,
    obs: [],
    spawnCd: 1.0,
    dist: 0,
    scroll: 0,
    nextMilestone: 200,
  });

  if (!stRef.current) stRef.current = init();

  const reset = () => {
    stRef.current = init();
    setScore(0);
    setPhase('ready');
  };

  const jump = () => {
    const st = stRef.current;
    if (st.phase === 'over') { reset(); return; }
    if (st.phase === 'ready') { st.phase = 'playing'; setPhase('playing'); }
    if (st.y >= GROUND - 1) {
      st.vy = -520;
      sfx.rotate();
    }
  };

  useEffect(() => {
    const kd = (e) => {
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w') { e.preventDefault(); jump(); }
      if (e.key === 'ArrowDown' || e.key === 's') { e.preventDefault(); stRef.current.duck = true; }
    };
    const ku = (e) => {
      if (e.key === 'ArrowDown' || e.key === 's') stRef.current.duck = false;
    };
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    return () => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); };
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
      const curScore = Math.floor(st.dist / 8);
      const speed = Math.min(540, 260 + curScore * 0.45);
      const night = Math.floor(curScore / 250) % 2 === 0;

      if (st.phase === 'playing') {
        st.scroll += speed * dt;
        st.dist += speed * dt * 0.3;
        const ns = Math.floor(st.dist / 8);
        setScore(ns);
        setBestState(setBest('dinorun', ns));
        if (ns >= st.nextMilestone) {
          st.nextMilestone += 200;
          sfx.levelUp();
        }

        st.vy += (st.duck ? 2100 : 1480) * dt;
        st.y += st.vy * dt;
        if (st.y > GROUND) { st.y = GROUND; st.vy = 0; }

        st.spawnCd -= dt;
        if (st.spawnCd <= 0) {
          const bird = ns > 90 && Math.random() < 0.3;
          st.obs.push(bird
            ? { x: W + 20, y: GROUND - 38, w: 30, h: 16, bird: true }
            : { x: W + 20, y: GROUND - (Math.random() < 0.4 ? 38 : 28), w: 18, h: Math.random() < 0.4 ? 38 : 28, bird: false });
          st.spawnCd = Math.max(0.62, 1.38 - ns * 0.002 + Math.random() * 0.35);
        }

        const dh = st.duck ? 20 : 34;
        const dx = 66;
        const dy = st.y - dh;
        for (const o of st.obs) {
          o.x -= speed * dt;
          if (dx + 22 > o.x + 3 && dx + 4 < o.x + o.w - 3 && dy + dh > o.y + 3 && dy < o.y + o.h - 3) {
            st.phase = 'over'; setPhase('over'); sfx.boom();
          }
        }
        st.obs = st.obs.filter((o) => o.x > -50);
      }

      // Draw retro monochrome phosphor runner
      ctx.fillStyle = night ? '#0d1914' : '#e6ebe3';
      ctx.fillRect(0, 0, W, H);
      const fg = night ? '#4ade80' : '#1b3a2c';
      const dim = night ? 'rgba(74,222,128,0.35)' : 'rgba(27,58,44,0.35)';

      // Ground line & pebbles
      ctx.fillStyle = fg;
      ctx.fillRect(0, GROUND, W, 2);
      ctx.fillStyle = dim;
      for (let i = 0; i < 14; i++) {
        const px = ((i * 42 - st.scroll) % W + W) % W;
        ctx.fillRect(px, GROUND + 8 + (i % 3) * 5, 8, 2);
      }

      // Dino pixel sprite
      const dh = st.duck ? 20 : 34;
      const dy = st.y - dh;
      ctx.fillStyle = fg;
      ctx.fillRect(66, dy, st.duck ? 32 : 24, dh - 6);
      ctx.fillRect(st.duck ? 84 : 74, dy - 10, 16, 12);
      ctx.fillStyle = night ? '#0d1914' : '#e6ebe3';
      ctx.fillRect(st.duck ? 92 : 82, dy - 7, 3, 3);
      ctx.fillStyle = fg;
      const stride = st.phase === 'playing' && st.y >= GROUND ? Math.floor(st.scroll / 22) % 2 : 0;
      ctx.fillRect(68 + (stride ? 0 : 8), st.y - 6, 6, 6);
      ctx.fillRect(78 + (stride ? 6 : 0), st.y - 6, 6, 6);

      // Obstacles (cacti & birds)
      for (const o of st.obs) {
        ctx.fillStyle = o.bird ? (night ? '#facc15' : '#b45309') : fg;
        if (o.bird) {
          const wing = Math.floor(now / 120) % 2 === 0;
          ctx.fillRect(o.x, o.y + 4, o.w, 8);
          ctx.fillRect(o.x + 8, wing ? o.y - 4 : o.y + 12, 12, 5);
        } else {
          ctx.fillRect(o.x + 5, o.y, o.w - 10, o.h);
          ctx.fillRect(o.x, o.y + 8, 5, 10);
          ctx.fillRect(o.x + o.w - 5, o.y + 12, 5, 9);
        }
      }

      ctx.font = 'bold 16px monospace';
      ctx.textAlign = 'right';
      ctx.fillStyle = fg;
      ctx.fillText(`HI ${String(best).padStart(5, '0')}  ${String(curScore).padStart(5, '0')}`, W - 16, 30);

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [best]);

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl font-bold">CRT Dash</h1>
          <p className="text-xs text-zinc-500">Tap/Space to jump · Hold ↓ to duck · Speed ramps up</p>
        </div>
        <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 rounded-full bg-[#18181b] px-4 py-1.5 text-xs font-bold text-white"><RotateCcw size={13} /> Reset</button>
      </div>

      <div className="retro-crt relative touch-none overflow-hidden rounded-2xl border-4 border-[#18181b] bg-[#0d1914]">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerDown={(e) => { e.preventDefault(); jump(); }}
          className="block h-auto w-full cursor-pointer"
        />
        {phase === 'ready' && (
          <div className="pointer-events-none absolute inset-x-0 bottom-5 flex justify-center">
            <span className="font-mono-num rounded-full bg-black/80 px-4 py-1 text-[10px] font-bold tracking-widest text-emerald-300">
              TAP OR SPACE TO RUN
            </span>
          </div>
        )}
        {phase === 'over' && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 bg-black/80 text-white">
            <div className="font-mono-num text-xl font-extrabold tracking-widest text-rose-400">BONKED!</div>
            <div className="font-mono-num text-xs text-emerald-300">DIST {score} · HI {best}</div>
            <button type="button" onClick={reset} className="mt-1 rounded-full bg-emerald-400 px-5 py-2 text-xs font-extrabold text-zinc-950">RUN AGAIN</button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:hidden">
        <button type="button" onPointerDown={(e) => { e.preventDefault(); stRef.current.duck = true; }} onPointerUp={() => { stRef.current.duck = false; }} onPointerLeave={() => { stRef.current.duck = false; }} className="h-12 touch-none rounded-xl border-2 border-[#18181b] bg-zinc-200 text-xs font-extrabold text-[#18181b] shadow-[0_3px_0_#18181b] active:translate-y-0.5 active:shadow-none">↓ DUCK</button>
        <button type="button" onPointerDown={(e) => { e.preventDefault(); jump(); }} className="h-12 touch-none rounded-xl border-2 border-[#18181b] bg-emerald-400 text-xs font-extrabold text-zinc-950 shadow-[0_3px_0_#18181b] active:translate-y-0.5 active:shadow-none">↑ JUMP</button>
      </div>
    </div>
  );
}
