import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw, Undo2 } from 'lucide-react';
import { getBest, setBest, sfx } from '../lib/sfx.js';

const CLASSIC_COLORS = {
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

const RETRO_COLORS = {
  0: 'bg-[#19261d] text-transparent',
  2: 'bg-[#253b2b] text-emerald-200',
  4: 'bg-[#2f4d36] text-emerald-100',
  8: 'bg-amber-600 text-amber-50',
  16: 'bg-amber-500 text-zinc-950',
  32: 'bg-orange-500 text-white',
  64: 'bg-rose-500 text-white',
  128: 'bg-yellow-400 text-zinc-950',
  256: 'bg-lime-400 text-zinc-950',
  512: 'bg-cyan-400 text-zinc-950',
  1024: 'bg-emerald-400 text-zinc-950',
  2048: 'bg-fuchsia-500 text-white',
};

const emptyGrid = () => Array.from({ length: 4 }, () => Array(4).fill(0));

function spawnTile(grid) {
  const empty = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if (grid[r][c] === 0) empty.push([r, c]);
  if (!empty.length) return { grid, spawned: null };
  const [r, c] = empty[Math.floor(Math.random() * empty.length)];
  const next = grid.map((row) => [...row]);
  next[r][c] = Math.random() < 0.9 ? 2 : 4;
  return { grid: next, spawned: r * 4 + c };
}

function slideRow(row) {
  const arr = row.filter(Boolean);
  let gained = 0;
  let maxMerged = 0;
  const mergedCols = [];
  for (let i = 0; i < arr.length - 1; i++) {
    if (arr[i] === arr[i + 1]) {
      arr[i] *= 2;
      gained += arr[i];
      if (arr[i] > maxMerged) maxMerged = arr[i];
      mergedCols.push(i);
      arr.splice(i + 1, 1);
    }
  }
  while (arr.length < 4) arr.push(0);
  return { row: arr, gained, maxMerged, mergedCols };
}

function rotateCoord(r, c, times) {
  let nr = r;
  let nc = c;
  for (let t = 0; t < times; t++) {
    const tmp = nr;
    nr = nc;
    nc = 3 - tmp;
  }
  return [nr, nc];
}

function moveGrid(grid, dir) {
  let g = grid.map((r) => [...r]);
  let score = 0;
  let maxMerged = 0;
  const rot = (m) => m[0].map((_, c) => m.map((r) => r[c]).reverse());
  const turns = { left: 0, down: 1, right: 2, up: 3 }[dir];
  for (let t = 0; t < turns; t++) g = rot(g);
  const backTurns = (4 - turns) % 4;
  const mergedIndices = [];

  g = g.map((row, rIdx) => {
    const res = slideRow(row);
    score += res.gained;
    if (res.maxMerged > maxMerged) maxMerged = res.maxMerged;
    for (const cIdx of res.mergedCols) {
      const [origR, origC] = rotateCoord(rIdx, cIdx, backTurns);
      mergedIndices.push(origR * 4 + origC);
    }
    return res.row;
  });

  for (let t = 0; t < backTurns; t++) g = rot(g);
  const changed = JSON.stringify(g) !== JSON.stringify(grid);
  return { grid: g, score, changed, maxMerged, mergedIndices };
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
  const [grid, setGrid] = useState(() => spawnTile(spawnTile(emptyGrid()).grid).grid);
  const [score, setScore] = useState(0);
  const [best, setBestState] = useState(() => getBest('2048'));
  const [prev, setPrev] = useState(null);
  const [over, setOver] = useState(false);
  const [retro, setRetro] = useState(true);
  const [moveSeq, setMoveSeq] = useState(0);
  const [mergedSet, setMergedSet] = useState([]);
  const [spawnIdx, setSpawnIdx] = useState(null);
  const [swipeDir, setSwipeDir] = useState('');
  const [popup, setPopup] = useState(null);
  const [won2048, setWon2048] = useState(false);

  const touchStart = useRef(null);
  const scoreRef = useRef(score);
  scoreRef.current = score;

  useEffect(() => { document.title = '2048 Classic — Play Arcade'; }, []);

  const reset = () => {
    setGrid(spawnTile(spawnTile(emptyGrid()).grid).grid);
    setScore(0);
    setPrev(null);
    setOver(false);
    setMergedSet([]);
    setSpawnIdx(null);
    setPopup(null);
    setWon2048(false);
  };

  const applyMove = useCallback((dir) => {
    if (over) return;
    setGrid((curr) => {
      const res = moveGrid(curr, dir);
      if (!res.changed) return curr;
      setPrev({ grid: curr, score: scoreRef.current });
      const { grid: next, spawned } = spawnTile(res.grid);
      const ns = scoreRef.current + res.score;
      setScore(ns);
      setBestState(setBest('2048', ns));
      setMoveSeq((n) => n + 1);
      setMergedSet(res.mergedIndices);
      setSpawnIdx(spawned);
      setSwipeDir('');
      requestAnimationFrame(() => setSwipeDir(`anim-swipe-${dir}`));
      setTimeout(() => setSwipeDir(''), 150);

      if (res.maxMerged > 0) {
        sfx.merge(res.maxMerged);
        setPopup({ id: Date.now() + Math.random(), text: `+${res.score}` });
        setTimeout(() => setPopup(null), 700);
        if (res.maxMerged >= 2048 && !won2048) {
          setWon2048(true);
          sfx.win();
        }
      } else {
        sfx.swipe();
      }

      if (!canMove(next)) { setOver(true); sfx.over(); }
      return next;
    });
  }, [over, won2048]);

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
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
    if (Math.abs(dx) > Math.abs(dy)) applyMove(dx > 0 ? 'right' : 'left');
    else applyMove(dy > 0 ? 'down' : 'up');
  };

  const palette = retro ? RETRO_COLORS : CLASSIC_COLORS;

  return (
    <div className="mx-auto max-w-md space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl font-bold">2048 Classic</h1>
          <p className="text-xs text-zinc-500">Swipe, arrow keys, or WASD · Merge to 2048</p>
        </div>
        <div className="flex gap-2">
          <div className="rounded-xl bg-[#18181b] px-3 py-1.5 text-center text-white">
            <div className="text-[9px] uppercase text-emerald-400">Score</div>
            <div className="font-mono-num text-sm font-bold">{score}</div>
          </div>
          <div className="rounded-xl border border-black/10 bg-white px-3 py-1.5 text-center">
            <div className="text-[9px] uppercase text-zinc-400">Best</div>
            <div className="font-mono-num text-sm font-bold">{best}</div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 rounded-full bg-[#18181b] px-4 py-1.5 text-xs font-bold text-white"><RotateCcw size={13} /> New Game</button>
        <button type="button" disabled={!prev} onClick={() => { if (prev) { setGrid(prev.grid); setScore(prev.score); setPrev(null); setOver(false); setMergedSet([]); setSpawnIdx(null); } }} className="inline-flex items-center gap-1.5 rounded-full border border-black/15 bg-white px-3.5 py-1.5 text-xs font-semibold disabled:opacity-40"><Undo2 size={13} /> Undo</button>
        <button type="button" onClick={() => setRetro((r) => !r)} className={`ml-auto rounded-full px-3 py-1.5 text-[11px] font-bold ${retro ? 'bg-emerald-950 text-emerald-300 ring-1 ring-emerald-500/40' : 'border border-black/15 bg-white text-zinc-700'}`}>
          {retro ? 'CRT Retro: ON' : 'Retro: OFF'}
        </button>
      </div>

      <div
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        className={`relative grid touch-none grid-cols-4 gap-2.5 rounded-2xl p-3 ${swipeDir} ${
          retro
            ? 'retro-crt border-4 border-[#18181b] bg-[#0e1712]'
            : 'bg-[#d6d1c6] shadow-inner'
        }`}
      >
        {grid.flat().map((v, idx) => {
          const isMerged = mergedSet.includes(idx);
          const isSpawn = spawnIdx === idx;
          const animClass = isMerged ? 'anim-pop' : isSpawn ? 'anim-spawn' : '';
          return (
            <div
              key={`${idx}-${isMerged || isSpawn ? moveSeq : 's'}`}
              className={`font-display flex aspect-square items-center justify-center rounded-xl font-extrabold transition-colors duration-100 ${
                v > 0 && retro ? 'retro-brick' : ''
              } ${v >= 1024 ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl'} ${palette[v] || 'bg-zinc-900 text-white'} ${animClass}`}
            >
              {v || ''}
            </div>
          );
        })}

        {popup && (
          <div
            key={popup.id}
            className="anim-float font-mono-num pointer-events-none absolute left-1/2 top-1/2 z-20 rounded-full bg-black/80 px-3 py-1 text-sm font-extrabold text-amber-300 shadow-lg"
          >
            {popup.text}
          </div>
        )}

        {over && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 rounded-2xl bg-[#18181b]/85 text-white backdrop-blur-sm">
            <div className="font-mono-num text-2xl font-extrabold tracking-widest text-rose-400">GAME OVER</div>
            <div className="font-mono-num text-sm text-emerald-300">Final score: {score}</div>
            <button type="button" onClick={reset} className="rounded-full bg-orange-500 px-5 py-2 text-xs font-bold text-white">Play Again</button>
          </div>
        )}
      </div>
    </div>
  );
}
