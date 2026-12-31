import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw, Undo2 } from 'lucide-react';
import { getBest, setBest, sfx } from '../lib/sfx.js';

const COLORS = {
  0: 'bg-[#e6e3dc] text-transparent',
  2: 'bg-[#faf8f5] text-zinc-800',
  4: 'bg-[#f3ead8] text-zinc-800',
  8: 'bg-orange-400 text-white',
  16: 'bg-orange-500 text-white',
  32: 'bg-orange-600 text-white',
  64: 'bg-rose-500 text-white',
  128: 'bg-amber-400 text-zinc-950',
  256: 'bg-amber-500 text-zinc-950',
  512: 'bg-yellow-500 text-zinc-950',
  1024: 'bg-emerald-500 text-white',
  2048: 'bg-indigo-600 text-white',
};

const emptyGrid = () => Array.from({ length: 4 }, () => Array(4).fill(0));

function spawnTile(grid) {
  const empty = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if (grid[r][c] === 0) empty.push([r, c]);
  if (!empty.length) return grid;
  const [r, c] = empty[Math.floor(Math.random() * empty.length)];
  const next = grid.map((row) => [...row]);
  next[r][c] = Math.random() < 0.9 ? 2 : 4;
  return next;
}

function slideRow(row) {
  const arr = row.filter(Boolean);
  let gained = 0;
  let merged = false;
  for (let i = 0; i < arr.length - 1; i++) {
    if (arr[i] === arr[i + 1]) {
      arr[i] *= 2;
      gained += arr[i];
      arr.splice(i + 1, 1);
      merged = true;
    }
  }
  while (arr.length < 4) arr.push(0);
  return { row: arr, gained, merged };
}

function moveGrid(grid, dir) {
  let g = grid.map((r) => [...r]);
  let score = 0;
  let anyMerged = false;
  const rot = (m) => m[0].map((_, c) => m.map((r) => r[c]).reverse());
  const turns = { left: 0, down: 1, right: 2, up: 3 }[dir];
  for (let t = 0; t < turns; t++) g = rot(g);
  g = g.map((row) => {
    const res = slideRow(row);
    score += res.gained;
    if (res.merged) anyMerged = true;
    return res.row;
  });
  for (let t = 0; t < (4 - turns) % 4; t++) g = rot(g);
  const changed = JSON.stringify(g) !== JSON.stringify(grid);
  return { grid: g, score, changed, anyMerged };
}

function canMove(grid) {
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (grid[r][c] === 0) return true;
      if (c < 3 && grid[r][c] === grid[r][c + 1]) return true;
      if (r < 3 && grid[r][c] === grid[r + 1][c]) return true;
    }
  }
  return false;
}

export default function Game2048() {
  const [grid, setGrid] = useState(() => spawnTile(spawnTile(emptyGrid())));
  const [score, setScore] = useState(0);
  const [best, setBestState] = useState(() => getBest('2048'));
  const [prev, setPrev] = useState(null);
  const [over, setOver] = useState(false);
  const touchStart = useRef(null);

  useEffect(() => { document.title = '2048 Classic — Play Arcade'; }, []);

  const reset = () => {
    setGrid(spawnTile(spawnTile(emptyGrid())));
    setScore(0);
    setPrev(null);
    setOver(false);
  };

  const applyMove = useCallback((dir) => {
    if (over) return;
    setGrid((curr) => {
      const res = moveGrid(curr, dir);
      if (!res.changed) return curr;
      setPrev({ grid: curr, score });
      const next = spawnTile(res.grid);
      const ns = score + res.score;
      setScore(ns);
      setBestState(setBest('2048', ns));
      if (res.anyMerged) sfx.merge(); else sfx.move();
      if (!canMove(next)) { setOver(true); sfx.over(); }
      return next;
    });
  }, [over, score]);

  useEffect(() => {
    const onKey = (e) => {
      const map = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down' };
      if (map[e.key]) { e.preventDefault(); applyMove(map[e.key]); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [applyMove]);

  const onTouchStart = (e) => { touchStart.current = [e.touches[0].clientX, e.touches[0].clientY]; };
  const onTouchEnd = (e) => {
    if (!touchStart.current) return;
    const dx = e.changedTouches[0].clientX - touchStart.current[0];
    const dy = e.changedTouches[0].clientY - touchStart.current[1];
    touchStart.current = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    if (Math.abs(dx) > Math.abs(dy)) applyMove(dx > 0 ? 'right' : 'left');
    else applyMove(dy > 0 ? 'down' : 'up');
  };

  return (
    <div className="mx-auto max-w-md space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl font-bold">2048 Classic</h1>
          <p className="text-xs text-zinc-500">Arrow keys, WASD, or swipe</p>
        </div>
        <div className="flex gap-2">
          <div className="rounded-xl bg-[#18181b] px-3 py-1.5 text-center text-white">
            <div className="text-[9px] uppercase text-zinc-400">Score</div>
            <div className="font-mono-num text-sm font-bold">{score}</div>
          </div>
          <div className="rounded-xl border border-black/10 bg-white px-3 py-1.5 text-center">
            <div className="text-[9px] uppercase text-zinc-400">Best</div>
            <div className="font-mono-num text-sm font-bold">{best}</div>
          </div>
        </div>
      </div>

      <div className="flex gap-2">
        <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 rounded-full bg-[#18181b] px-4 py-1.5 text-xs font-bold text-white"><RotateCcw size={13} /> New Game</button>
        <button type="button" disabled={!prev} onClick={() => { if (prev) { setGrid(prev.grid); setScore(prev.score); setPrev(null); setOver(false); } }} className="inline-flex items-center gap-1.5 rounded-full border border-black/15 bg-white px-4 py-1.5 text-xs font-semibold disabled:opacity-40"><Undo2 size={13} /> Undo</button>
      </div>

      <div
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        className="relative grid touch-none grid-cols-4 gap-2.5 rounded-2xl bg-[#d6d1c6] p-3 shadow-inner"
      >
        {grid.flat().map((v, idx) => (
          <div key={idx} className={`font-display flex aspect-square items-center justify-center rounded-xl font-bold transition-all duration-100 ${v >= 1024 ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl'} ${COLORS[v] || 'bg-zinc-900 text-white'}`}>
            {v || ''}
          </div>
        ))}
        {over && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-2xl bg-[#18181b]/80 text-white backdrop-blur-sm">
            <div className="font-display text-3xl font-bold">Game Over</div>
            <div className="font-mono-num text-sm">Final score: {score}</div>
            <button type="button" onClick={reset} className="rounded-full bg-orange-500 px-5 py-2 text-xs font-bold text-white">Play Again</button>
          </div>
        )}
      </div>
    </div>
  );
}
