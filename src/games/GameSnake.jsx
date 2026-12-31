import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RotateCcw } from 'lucide-react';
import { getBest, setBest, sfx } from '../lib/sfx.js';

const CELLS = 18;
const speedForScore = (sc) => Math.max(48, Math.round(155 * Math.pow(0.955, sc)));

export default function GameSnake() {
  const [score, setScore] = useState(0);
  const [best, setBestState] = useState(() => getBest('snake'));
  const [wrap, setWrap] = useState(false);
  const [over, setOver] = useState(false);
  const [started, setStarted] = useState(false);
  const [shake, setShake] = useState(false);
  const [popup, setPopup] = useState(null);

  const canvasRef = useRef(null);
  const touchStart = useRef(null);
  const gameRef = useRef({
    snake: [{ x: 6, y: 9 }, { x: 5, y: 9 }, { x: 4, y: 9 }],
    dir: { x: 1, y: 0 },
    nextDir: { x: 1, y: 0 },
    food: { x: 12, y: 9 },
    over: false,
    started: false,
    score: 0,
    pulse: 0,
    sparks: [],
  });

  useEffect(() => { document.title = 'Snake Turbo — Play Arcade'; }, []);

  const spawnFood = (snake) => {
    while (true) {
      const f = { x: Math.floor(Math.random() * CELLS), y: Math.floor(Math.random() * CELLS) };
      if (!snake.some((s) => s.x === f.x && s.y === f.y)) return f;
    }
  };

  const reset = () => {
    gameRef.current = {
      snake: [{ x: 6, y: 9 }, { x: 5, y: 9 }, { x: 4, y: 9 }],
      dir: { x: 1, y: 0 },
      nextDir: { x: 1, y: 0 },
      food: { x: 12, y: 9 },
      over: false,
      started: false,
      score: 0,
      pulse: 0,
      sparks: [],
    };
    setScore(0);
    setOver(false);
    setStarted(false);
    setPopup(null);
  };

  const setDir = (x, y) => {
    const g = gameRef.current;
    if (!g.started) {
      g.started = true;
      setStarted(true);
    }
    if (g.dir.x === -x && g.dir.y === -y) return;
    if (g.nextDir.x !== x || g.nextDir.y !== y) {
      g.nextDir = { x, y };
      sfx.move();
    }
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowUp' || e.key === 'w') { e.preventDefault(); setDir(0, -1); }
      else if (e.key === 'ArrowDown' || e.key === 's') { e.preventDefault(); setDir(0, 1); }
      else if (e.key === 'ArrowLeft' || e.key === 'a') { e.preventDefault(); setDir(-1, 0); }
      else if (e.key === 'ArrowRight' || e.key === 'd') { e.preventDefault(); setDir(1, 0); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const onTouchStart = (e) => { touchStart.current = [e.touches[0].clientX, e.touches[0].clientY]; };
  const onTouchEnd = (e) => {
    if (!touchStart.current) return;
    const dx = e.changedTouches[0].clientX - touchStart.current[0];
    const dy = e.changedTouches[0].clientY - touchStart.current[1];
    touchStart.current = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
    if (Math.abs(dx) > Math.abs(dy)) setDir(dx > 0 ? 1 : -1, 0);
    else setDir(0, dy > 0 ? 1 : -1);
  };

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return undefined;
    const ctx = cv.getContext('2d');
    const size = cv.width / CELLS;
    let timer = null;

    const triggerShake = () => {
      setShake(false);
      requestAnimationFrame(() => setShake(true));
      setTimeout(() => setShake(false), 240);
    };

    const draw = () => {
      const g = gameRef.current;
      g.pulse += 0.35;
      // Retro CRT phosphor dark green ground
      ctx.fillStyle = '#0d1912';
      ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.fillStyle = '#12241a';
      for (let r = 0; r < CELLS; r++) for (let c = 0; c < CELLS; c++) if ((r + c) % 2 === 0) ctx.fillRect(c * size, r * size, size, size);

      // Pulsing glowing retro apple
      const fr = size * (0.31 + Math.sin(g.pulse) * 0.04);
      const fx = (g.food.x + 0.5) * size;
      const fy = (g.food.y + 0.5) * size;
      ctx.fillStyle = 'rgba(251, 146, 60, 0.25)';
      ctx.beginPath();
      ctx.arc(fx, fy, fr * 1.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.arc(fx, fy, fr, 0, Math.PI * 2);
      ctx.fill();

      // Match/eat spark particles
      g.sparks = g.sparks.filter((sp) => sp.life > 0);
      g.sparks.forEach((sp) => {
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.life -= 1;
        ctx.fillStyle = `rgba(253, 224, 71, ${sp.life / 8})`;
        ctx.fillRect(sp.x - 2, sp.y - 2, 4, 4);
      });

      // Snake segments with retro phosphor look
      g.snake.forEach((s, idx) => {
        ctx.fillStyle = idx === 0 ? '#6ee7b7' : idx % 2 === 0 ? '#10b981' : '#059669';
        ctx.fillRect(s.x * size + 1.5, s.y * size + 1.5, size - 3, size - 3);
        if (idx === 0) {
          ctx.fillStyle = '#0d1912';
          const ex = s.x * size + size / 2;
          const ey = s.y * size + size / 2;
          ctx.fillRect(ex + g.dir.x * 4 - g.dir.y * 3 - 1.5, ey + g.dir.y * 4 + g.dir.x * 3 - 1.5, 3, 3);
          ctx.fillRect(ex + g.dir.x * 4 + g.dir.y * 3 - 1.5, ey + g.dir.y * 4 - g.dir.x * 3 - 1.5, 3, 3);
        }
      });
    };

    const tick = () => {
      const g = gameRef.current;
      if (g.over) { draw(); return; }
      if (!g.started) {
        draw();
        timer = setTimeout(tick, 180);
        return;
      }
      g.dir = g.nextDir;
      let hx = g.snake[0].x + g.dir.x;
      let hy = g.snake[0].y + g.dir.y;
      if (wrap) {
        hx = (hx + CELLS) % CELLS;
        hy = (hy + CELLS) % CELLS;
      } else if (hx < 0 || hx >= CELLS || hy < 0 || hy >= CELLS) {
        g.over = true; setOver(true); sfx.over(); triggerShake(); draw(); return;
      }
      if (g.snake.some((s) => s.x === hx && s.y === hy)) {
        g.over = true; setOver(true); sfx.over(); triggerShake(); draw(); return;
      }
      g.snake.unshift({ x: hx, y: hy });
      if (hx === g.food.x && hy === g.food.y) {
        const oldLvl = Math.floor(g.score / 3) + 1;
        g.score += 1;
        const newLvl = Math.floor(g.score / 3) + 1;
        setScore(g.score);
        setBestState(setBest('snake', g.score));
        for (let i = 0; i < 10; i++) {
          const ang = (Math.PI * 2 * i) / 10;
          g.sparks.push({ x: (hx + 0.5) * size, y: (hy + 0.5) * size, vx: Math.cos(ang) * 4, vy: Math.sin(ang) * 4, life: 8 });
        }
        g.food = spawnFood(g.snake);
        if (newLvl > oldLvl) {
          sfx.levelUp();
          setPopup({ id: Date.now(), text: `SPEED LVL ${newLvl}!` });
        } else {
          sfx.eat(g.score);
          setPopup({ id: Date.now(), text: '+1' });
        }
        setTimeout(() => setPopup(null), 700);
      } else {
        g.snake.pop();
      }
      draw();
      timer = setTimeout(tick, speedForScore(g.score));
    };

    draw();
    timer = setTimeout(tick, speedForScore(gameRef.current.score));
    return () => clearTimeout(timer);
  }, [wrap, over]);

  const lvl = Math.floor(score / 3) + 1;
  const spdMs = speedForScore(score);

  return (
    <div className="mx-auto max-w-md space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl font-bold">Snake Turbo</h1>
          <p className="text-xs text-zinc-500">Swipe screen, Arrows/WASD, or D-pad · Speed climbs</p>
        </div>
        <div className="flex gap-2">
          <div className="rounded-xl bg-[#18181b] px-3 py-1.5 text-center text-white">
            <div className="text-[9px] uppercase text-emerald-400">Apples</div>
            <div className="font-mono-num text-sm font-bold">{score}</div>
          </div>
          <div className="rounded-xl border border-black/10 bg-white px-3 py-1.5 text-center">
            <div className="text-[9px] uppercase text-zinc-400">Best</div>
            <div className="font-mono-num text-sm font-bold">{best}</div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 rounded-full bg-[#18181b] px-4 py-1.5 text-xs font-bold text-white"><RotateCcw size={13} /> Restart</button>
        <button type="button" onClick={() => setWrap((w) => !w)} className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${wrap ? 'bg-emerald-700 text-white' : 'border border-black/12 bg-white text-zinc-700'}`}>
          {wrap ? 'Wrap Walls: ON' : 'Wrap Walls: OFF'}
        </button>
        <span className="ml-auto font-mono-num rounded-full bg-emerald-950 px-3 py-1 text-[11px] font-bold text-emerald-300">
          LVL {lvl} · {spdMs}ms
        </span>
      </div>

      <div
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        className={`retro-crt relative touch-none overflow-hidden rounded-2xl border-4 border-[#18181b] bg-[#0d1912] ${shake ? 'anim-shake' : ''}`}
      >
        <canvas ref={canvasRef} width={360} height={360} className="block h-auto w-full" />
        {!started && !over && (
          <div className="pointer-events-none absolute inset-x-0 bottom-4 z-10 flex justify-center">
            <span className="font-mono-num rounded-full bg-black/75 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-emerald-300 ring-1 ring-emerald-500/40">
              Swipe or press arrow to start
            </span>
          </div>
        )}
        {popup && (
          <div key={popup.id} className="anim-float font-mono-num pointer-events-none absolute left-1/2 top-1/3 z-20 rounded-md bg-black/85 px-2.5 py-1 text-xs font-extrabold text-amber-300">
            {popup.text}
          </div>
        )}
        {over && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 bg-black/80 text-white backdrop-blur-sm">
            <div className="font-mono-num text-2xl font-extrabold tracking-widest text-rose-400">GAME OVER</div>
            <div className="font-mono-num text-sm text-emerald-300">Apples: {score} · Speed Lvl {lvl}</div>
            <button type="button" onClick={reset} className="mt-1 rounded-full bg-emerald-500 px-5 py-2 text-xs font-extrabold text-zinc-950">Play Again</button>
          </div>
        )}
      </div>

      {/* Retro Handheld Touch D-pad */}
      <div className="mx-auto grid w-44 grid-cols-3 gap-2 sm:hidden">
        <div />
        <button type="button" onClick={() => setDir(0, -1)} className="flex h-12 touch-manipulation items-center justify-center rounded-xl border-2 border-[#18181b] bg-zinc-200 shadow-[0_3px_0_#18181b] active:translate-y-0.5 active:shadow-none"><ArrowUp size={18} /></button>
        <div />
        <button type="button" onClick={() => setDir(-1, 0)} className="flex h-12 touch-manipulation items-center justify-center rounded-xl border-2 border-[#18181b] bg-zinc-200 shadow-[0_3px_0_#18181b] active:translate-y-0.5 active:shadow-none"><ArrowLeft size={18} /></button>
        <button type="button" onClick={() => setDir(0, 1)} className="flex h-12 touch-manipulation items-center justify-center rounded-xl border-2 border-[#18181b] bg-zinc-200 shadow-[0_3px_0_#18181b] active:translate-y-0.5 active:shadow-none"><ArrowDown size={18} /></button>
        <button type="button" onClick={() => setDir(1, 0)} className="flex h-12 touch-manipulation items-center justify-center rounded-xl border-2 border-[#18181b] bg-zinc-200 shadow-[0_3px_0_#18181b] active:translate-y-0.5 active:shadow-none"><ArrowRight size={18} /></button>
      </div>
    </div>
  );
}
