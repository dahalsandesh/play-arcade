import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RotateCcw } from 'lucide-react';
import { getBest, setBest, sfx } from '../lib/sfx.js';

const COLS = 9;
const ROWS = 11;
const CS = 40;
const W = COLS * CS;
const H = ROWS * CS;

function makeLanes(level) {
  const boost = 1 + (level - 1) * 0.16;
  return [
    { row: 9, kind: 'road', dir: 1, spd: 86 * boost, len: 1.4, gap: 3.6, color: '#fb7185' },
    { row: 8, kind: 'road', dir: -1, spd: 112 * boost, len: 1.2, gap: 3.4, color: '#facc15' },
    { row: 7, kind: 'road', dir: 1, spd: 132 * boost, len: 1.7, gap: 4.1, color: '#38bdf8' },
    { row: 6, kind: 'road', dir: -1, spd: 98 * boost, len: 1.3, gap: 3.2, color: '#fb923c' },
    { row: 4, kind: 'river', dir: 1, spd: 72 * boost, len: 2.3, gap: 4.0, color: '#92400e' },
    { row: 3, kind: 'river', dir: -1, spd: 94 * boost, len: 2.0, gap: 3.8, color: '#b45309' },
    { row: 2, kind: 'river', dir: 1, spd: 108 * boost, len: 2.2, gap: 4.2, color: '#92400e' },
    { row: 1, kind: 'river', dir: -1, spd: 82 * boost, len: 2.4, gap: 4.0, color: '#b45309' },
  ].map((l) => {
    const items = [];
    for (let x = 0; x < W + 160; x += l.gap * CS) items.push({ x, w: l.len * CS });
    return { ...l, items };
  });
}

export default function GameRoadHop() {
  const canvasRef = useRef(null);
  const [score, setScore] = useState(0);
  const [best, setBestState] = useState(() => getBest('roadhop'));
  const [level, setLevel] = useState(1);
  const [lives, setLives] = useState(3);
  const [over, setOver] = useState(false);
  const touchStart = useRef(null);
  const stRef = useRef(null);

  useEffect(() => { document.title = 'Road Hop — Retro Arcade'; }, []);

  const init = () => ({
    fx: 4 * CS + CS / 2,
    fy: 10,
    maxRow: 10,
    lanes: makeLanes(1),
    score: 0,
    level: 1,
    lives: 3,
    over: false,
  });

  if (!stRef.current) stRef.current = init();

  const reset = () => {
    stRef.current = init();
    setScore(0); setLevel(1); setLives(3); setOver(false);
  };

  const hop = (dx, dy) => {
    const st = stRef.current;
    if (st.over) return;
    const nx = st.fx + dx * CS;
    const ny = st.fy + dy;
    if (nx < 10 || nx > W - 10 || ny < 0 || ny >= ROWS) return;
    st.fx = nx; st.fy = ny;
    sfx.rotate();
    if (ny < st.maxRow) {
      st.maxRow = ny;
      st.score += 10;
      setScore(st.score);
      setBestState(setBest('roadhop', st.score));
    }
    if (ny === 0) {
      st.score += 100 * st.level;
      st.level += 1;
      st.fx = 4 * CS + CS / 2;
      st.fy = 10;
      st.maxRow = 10;
      st.lanes = makeLanes(st.level);
      setScore(st.score);
      setLevel(st.level);
      setBestState(setBest('roadhop', st.score));
      sfx.stageClear();
    }
  };

  useEffect(() => {
    const kd = (e) => {
      if (e.key === 'ArrowUp' || e.key === 'w') { e.preventDefault(); hop(0, -1); }
      else if (e.key === 'ArrowDown' || e.key === 's') { e.preventDefault(); hop(0, 1); }
      else if (e.key === 'ArrowLeft' || e.key === 'a') { e.preventDefault(); hop(-1, 0); }
      else if (e.key === 'ArrowRight' || e.key === 'd') { e.preventDefault(); hop(1, 0); }
    };
    window.addEventListener('keydown', kd);
    return () => window.removeEventListener('keydown', kd);
  }, []);

  useEffect(() => {
    const cv = canvasRef.current;
    const ctx = cv.getContext('2d');
    let raf = 0;
    let last = performance.now();

    const hurt = () => {
      const st = stRef.current;
      st.lives -= 1;
      setLives(st.lives);
      sfx.boom();
      if (st.lives <= 0) { st.over = true; setOver(true); }
      else { st.fx = 4 * CS + CS / 2; st.fy = 10; st.maxRow = 10; }
    };

    const loop = (now) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      const st = stRef.current;

      if (!st.over) {
        let onLog = false;
        let inRiver = false;
        for (const l of st.lanes) {
          for (const it of l.items) {
            it.x += l.dir * l.spd * dt;
            if (l.dir > 0 && it.x > W + 40) it.x = -it.w - 40;
            if (l.dir < 0 && it.x + it.w < -40) it.x = W + 40;
          }
          if (st.fy === l.row) {
            if (l.kind === 'road') {
              if (l.items.some((it) => st.fx + 10 > it.x + 3 && st.fx - 10 < it.x + it.w - 3)) hurt();
            } else {
              inRiver = true;
              const hit = l.items.find((it) => st.fx > it.x - 4 && st.fx < it.x + it.w + 4);
              if (hit) { onLog = true; st.fx += l.dir * l.spd * dt; }
            }
          }
        }
        if (inRiver && (!onLog || st.fx < 6 || st.fx > W - 6)) hurt();
      }

      // Draw retro CRT lanes
      ctx.fillStyle = '#0f2d1e'; ctx.fillRect(0, 0, W, CS); // Goal grass
      ctx.fillStyle = '#0e3046'; ctx.fillRect(0, CS, W, CS * 4); // River
      ctx.fillStyle = '#143326'; ctx.fillRect(0, CS * 5, W, CS); // Safe median
      ctx.fillStyle = '#18181f'; ctx.fillRect(0, CS * 6, W, CS * 4); // Highway
      ctx.fillStyle = '#143326'; ctx.fillRect(0, CS * 10, W, CS); // Start curb

      // Lane dashes
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      for (let r = 7; r <= 9; r++) for (let x = 6; x < W; x += 36) ctx.fillRect(x, r * CS - 1, 18, 2);

      for (const l of st.lanes) {
        for (const it of l.items) {
          ctx.fillStyle = l.color;
          ctx.fillRect(it.x, l.row * CS + 6, it.w, CS - 12);
          if (l.kind === 'road') {
            ctx.fillStyle = '#fef08a';
            const hx = l.dir > 0 ? it.x + it.w - 6 : it.x + 2;
            ctx.fillRect(hx, l.row * CS + 10, 4, 6);
            ctx.fillRect(hx, l.row * CS + CS - 16, 4, 6);
          } else {
            ctx.fillStyle = 'rgba(255,255,255,0.18)';
            ctx.fillRect(it.x + 6, l.row * CS + 11, it.w - 12, 4);
          }
        }
      }

      // Pixel retro frog
      const fy = st.fy * CS + CS / 2;
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(st.fx - 12, fy - 11, 24, 22);
      ctx.fillStyle = '#14532d';
      ctx.fillRect(st.fx - 16, fy - 4, 5, 10);
      ctx.fillRect(st.fx + 11, fy - 4, 5, 10);
      ctx.fillStyle = '#fff';
      ctx.fillRect(st.fx - 8, fy - 12, 6, 6);
      ctx.fillRect(st.fx + 2, fy - 12, 6, 6);
      ctx.fillStyle = '#07120c';
      ctx.fillRect(st.fx - 6, fy - 10, 3, 3);
      ctx.fillRect(st.fx + 4, fy - 10, 3, 3);

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const onTouchStart = (e) => { touchStart.current = [e.touches[0].clientX, e.touches[0].clientY]; };
  const onTouchEnd = (e) => {
    if (!touchStart.current) return;
    const dx = e.changedTouches[0].clientX - touchStart.current[0];
    const dy = e.changedTouches[0].clientY - touchStart.current[1];
    touchStart.current = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 16) { hop(0, -1); return; }
    if (Math.abs(dx) > Math.abs(dy)) hop(dx > 0 ? 1 : -1, 0);
    else hop(0, dy > 0 ? 1 : -1);
  };

  return (
    <div className="mx-auto max-w-sm space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl font-bold">Road Hop</h1>
          <p className="text-xs text-zinc-500">Swipe, tap, or Arrows · Ride logs, dodge traffic</p>
        </div>
        <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 rounded-full bg-[#18181b] px-4 py-1.5 text-xs font-bold text-white"><RotateCcw size={13} /> Reset</button>
      </div>

      <div className="grid grid-cols-4 gap-2 text-center font-mono-num text-xs">
        <div className="rounded-xl bg-[#18181b] p-2 text-emerald-300"><div className="text-[9px] text-emerald-500/80">SCORE</div><div className="font-bold">{score}</div></div>
        <div className="rounded-xl bg-[#18181b] p-2 text-amber-300"><div className="text-[9px] text-zinc-400">BEST</div><div className="font-bold">{best}</div></div>
        <div className="rounded-xl border border-black/10 bg-white p-2"><div className="text-[9px] text-zinc-400">LVL</div><div className="font-bold">{level}</div></div>
        <div className="rounded-xl border border-black/10 bg-white p-2"><div className="text-[9px] text-zinc-400">LIVES</div><div className="font-bold text-rose-500">{'♥'.repeat(Math.max(0, lives))}</div></div>
      </div>

      <div onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} className="retro-crt relative touch-none overflow-hidden rounded-2xl border-4 border-[#18181b] bg-[#143326]">
        <canvas ref={canvasRef} width={W} height={H} className="block h-auto w-full" />
        {over && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 bg-black/80 text-white">
            <div className="font-mono-num text-2xl font-extrabold tracking-widest text-rose-400">SPLASHED!</div>
            <div className="font-mono-num text-xs text-emerald-300">SCORE {score} · LVL {level}</div>
            <button type="button" onClick={reset} className="mt-1 rounded-full bg-emerald-400 px-5 py-2 text-xs font-extrabold text-zinc-950">HOP AGAIN</button>
          </div>
        )}
      </div>

      <div className="mx-auto grid w-44 grid-cols-3 gap-2 sm:hidden">
        <div />
        <button type="button" onClick={() => hop(0, -1)} className="flex h-12 touch-manipulation items-center justify-center rounded-xl border-2 border-[#18181b] bg-emerald-300 shadow-[0_3px_0_#18181b] active:translate-y-0.5 active:shadow-none"><ArrowUp size={18} /></button>
        <div />
        <button type="button" onClick={() => hop(-1, 0)} className="flex h-12 touch-manipulation items-center justify-center rounded-xl border-2 border-[#18181b] bg-zinc-200 shadow-[0_3px_0_#18181b] active:translate-y-0.5 active:shadow-none"><ArrowLeft size={18} /></button>
        <button type="button" onClick={() => hop(0, 1)} className="flex h-12 touch-manipulation items-center justify-center rounded-xl border-2 border-[#18181b] bg-zinc-200 shadow-[0_3px_0_#18181b] active:translate-y-0.5 active:shadow-none"><ArrowDown size={18} /></button>
        <button type="button" onClick={() => hop(1, 0)} className="flex h-12 touch-manipulation items-center justify-center rounded-xl border-2 border-[#18181b] bg-zinc-200 shadow-[0_3px_0_#18181b] active:translate-y-0.5 active:shadow-none"><ArrowRight size={18} /></button>
      </div>
    </div>
  );
}
