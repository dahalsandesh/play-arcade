import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RotateCcw } from 'lucide-react';
import { getBest, setBest, sfx } from '../lib/sfx.js';

const CELLS = 18;

export default function GameSnake() {
  const [score, setScore] = useState(0);
  const [best, setBestState] = useState(() => getBest('snake'));
  const [wrap, setWrap] = useState(false);
  const [over, setOver] = useState(false);
  const canvasRef = useRef(null);
  const gameRef = useRef({
    snake: [{ x: 9, y: 9 }, { x: 8, y: 9 }, { x: 7, y: 9 }],
    dir: { x: 1, y: 0 },
    nextDir: { x: 1, y: 0 },
    food: { x: 14, y: 9 },
    over: false,
    score: 0,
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
      snake: [{ x: 9, y: 9 }, { x: 8, y: 9 }, { x: 7, y: 9 }],
      dir: { x: 1, y: 0 },
      nextDir: { x: 1, y: 0 },
      food: { x: 14, y: 9 },
      over: false,
      score: 0,
    };
    setScore(0);
    setOver(false);
  };

  const setDir = (x, y) => {
    const g = gameRef.current;
    if (g.dir.x === -x && g.dir.y === -y) return;
    g.nextDir = { x, y };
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

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return undefined;
    const ctx = cv.getContext('2d');
    const size = cv.width / CELLS;
    let timer = null;

    const draw = () => {
      const g = gameRef.current;
      ctx.fillStyle = '#18181b';
      ctx.fillRect(0, 0, cv.width, cv.height);
      // Subtle grid
      ctx.fillStyle = '#222227';
      for (let r = 0; r < CELLS; r++) for (let c = 0; c < CELLS; c++) if ((r + c) % 2 === 0) ctx.fillRect(c * size, r * size, size, size);
      // Food
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc((g.food.x + 0.5) * size, (g.food.y + 0.5) * size, size * 0.36, 0, Math.PI * 2);
      ctx.fill();
      // Snake
      g.snake.forEach((s, idx) => {
        ctx.fillStyle = idx === 0 ? '#818cf8' : '#4f46e5';
        ctx.beginPath();
        ctx.roundRect(s.x * size + 1.5, s.y * size + 1.5, size - 3, size - 3, 5);
        ctx.fill();
      });
    };

    const tick = () => {
      const g = gameRef.current;
      if (g.over) { draw(); return; }
      g.dir = g.nextDir;
      let hx = g.snake[0].x + g.dir.x;
      let hy = g.snake[0].y + g.dir.y;
      if (wrap) {
        hx = (hx + CELLS) % CELLS;
        hy = (hy + CELLS) % CELLS;
      } else if (hx < 0 || hx >= CELLS || hy < 0 || hy >= CELLS) {
        g.over = true; setOver(true); sfx.over(); draw(); return;
      }
      if (g.snake.some((s) => s.x === hx && s.y === hy)) {
        g.over = true; setOver(true); sfx.over(); draw(); return;
      }
      g.snake.unshift({ x: hx, y: hy });
      if (hx === g.food.x && hy === g.food.y) {
        g.score += 1;
        setScore(g.score);
        setBestState(setBest('snake', g.score));
        g.food = spawnFood(g.snake);
        sfx.score();
      } else {
        g.snake.pop();
      }
      draw();
      timer = setTimeout(tick, Math.max(70, 140 - g.score * 2));
    };

    draw();
    timer = setTimeout(tick, 140);
    return () => clearTimeout(timer);
  }, [wrap, over]);

  return (
    <div className="mx-auto max-w-md space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl font-bold">Snake Turbo</h1>
          <p className="text-xs text-zinc-500">Arrows / WASD or D-pad below</p>
        </div>
        <div className="flex gap-2">
          <div className="rounded-xl bg-[#18181b] px-3 py-1.5 text-center text-white">
            <div className="text-[9px] uppercase text-zinc-400">Apples</div>
            <div className="font-mono-num text-sm font-bold">{score}</div>
          </div>
          <div className="rounded-xl border border-black/10 bg-white px-3 py-1.5 text-center">
            <div className="text-[9px] uppercase text-zinc-400">Best</div>
            <div className="font-mono-num text-sm font-bold">{best}</div>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 rounded-full bg-[#18181b] px-4 py-1.5 text-xs font-bold text-white"><RotateCcw size={13} /> Restart</button>
        <button type="button" onClick={() => setWrap((w) => !w)} className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${wrap ? 'bg-indigo-600 text-white' : 'border border-black/12 bg-white text-zinc-700'}`}>
          {wrap ? 'Wrap Walls: ON' : 'Wrap Walls: OFF'}
        </button>
      </div>

      <div className="relative overflow-hidden rounded-2xl shadow-xl">
        <canvas ref={canvasRef} width={360} height={360} className="block h-auto w-full" />
        {over && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/75 text-white backdrop-blur-sm">
            <div className="font-display text-3xl font-bold">Game Over</div>
            <div className="font-mono-num text-sm">Apples eaten: {score}</div>
            <button type="button" onClick={reset} className="mt-1 rounded-full bg-indigo-500 px-5 py-2 text-xs font-bold text-white">Play Again</button>
          </div>
        )}
      </div>

      {/* Touch D-pad */}
      <div className="mx-auto grid w-44 grid-cols-3 gap-2 sm:hidden">
        <div />
        <button type="button" onClick={() => setDir(0, -1)} className="flex h-12 items-center justify-center rounded-xl border border-black/10 bg-white active:bg-zinc-100"><ArrowUp size={18} /></button>
        <div />
        <button type="button" onClick={() => setDir(-1, 0)} className="flex h-12 items-center justify-center rounded-xl border border-black/10 bg-white active:bg-zinc-100"><ArrowLeft size={18} /></button>
        <button type="button" onClick={() => setDir(0, 1)} className="flex h-12 items-center justify-center rounded-xl border border-black/10 bg-white active:bg-zinc-100"><ArrowDown size={18} /></button>
        <button type="button" onClick={() => setDir(1, 0)} className="flex h-12 items-center justify-center rounded-xl border border-black/10 bg-white active:bg-zinc-100"><ArrowRight size={18} /></button>
      </div>
    </div>
  );
}
