import React, { useEffect, useState } from 'react';
import { Flag, RotateCcw } from 'lucide-react';
import { getBest, setBest, sfx } from '../lib/sfx.js';

const LEVELS = {
  easy: { label: 'Easy (9×9)', size: 9, mines: 10 },
  medium: { label: 'Medium (12×12)', size: 12, mines: 24 },
  hard: { label: 'Hard (14×14)', size: 14, mines: 38 },
};

const NUM_COLORS = ['', 'text-blue-600', 'text-emerald-600', 'text-rose-600', 'text-indigo-700', 'text-amber-700', 'text-cyan-700', 'text-zinc-900', 'text-zinc-500'];

function buildBoard(size, mines, safeR, safeC) {
  const b = Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (_, c) => ({ r, c, mine: false, count: 0, open: false, flag: false })),
  );
  let placed = 0;
  while (placed < mines) {
    const r = Math.floor(Math.random() * size);
    const c = Math.floor(Math.random() * size);
    if (b[r][c].mine || (Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1)) continue;
    b[r][c].mine = true;
    placed += 1;
  }
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (b[r][c].mine) continue;
      let cnt = 0;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        if (b[r + dr]?.[c + dc]?.mine) cnt += 1;
      }
      b[r][c].count = cnt;
    }
  }
  return b;
}

export default function GameMinesweeper() {
  const [level, setLevel] = useState('easy');
  const cfg = LEVELS[level];
  const [board, setBoard] = useState(null);
  const [status, setStatus] = useState('ready'); // ready | playing | won | lost
  const [flagMode, setFlagMode] = useState(false);
  const [secs, setSecs] = useState(0);
  const [best, setBestState] = useState(() => getBest('mine_easy'));

  useEffect(() => { document.title = 'Minesweeper Pro — Play Arcade'; }, []);
  useEffect(() => { setBestState(getBest(`mine_${level}`)); }, [level]);

  useEffect(() => {
    if (status !== 'playing') return undefined;
    const id = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [status]);

  const reset = (nextLvl = level) => {
    setLevel(nextLvl);
    setBoard(null);
    setStatus('ready');
    setSecs(0);
  };

  const reveal = (r, c, e) => {
    if (e) e.preventDefault();
    if (status === 'won' || status === 'lost') return;
    if (flagMode || e?.type === 'contextmenu') {
      if (!board) return;
      const nb = board.map((row) => row.map((cell) => ({ ...cell })));
      if (nb[r][c].open) return;
      nb[r][c].flag = !nb[r][c].flag;
      setBoard(nb);
      sfx.flag();
      return;
    }
    let nb = board ? board.map((row) => row.map((cell) => ({ ...cell }))) : buildBoard(cfg.size, cfg.mines, r, c);
    if (status === 'ready') setStatus('playing');
    if (nb[r][c].flag || nb[r][c].open) return;
    if (nb[r][c].mine) {
      nb.forEach((row) => row.forEach((cell) => { if (cell.mine) cell.open = true; }));
      setBoard(nb);
      setStatus('lost');
      sfx.boom();
      return;
    }
    const stack = [[r, c]];
    while (stack.length) {
      const [cr, cc] = stack.pop();
      const cell = nb[cr]?.[cc];
      if (!cell || cell.open || cell.flag) continue;
      cell.open = true;
      if (cell.count === 0) {
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) stack.push([cr + dr, cc + dc]);
      }
    }
    const closedSafe = nb.flat().filter((cell) => !cell.mine && !cell.open).length;
    setBoard(nb);
    if (closedSafe === 0) {
      setStatus('won');
      setBestState(setBest(`mine_${level}`, Math.max(1, secs), true));
      sfx.win();
    } else {
      sfx.move();
    }
  };

  const flagsUsed = board ? board.flat().filter((c) => c.flag).length : 0;
  const gridCells = board || Array.from({ length: cfg.size }, (_, r) => Array.from({ length: cfg.size }, (_, c) => ({ r, c, open: false, flag: false })));

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl font-bold">Minesweeper Pro</h1>
          <p className="text-xs text-zinc-500">First click is always safe · Right-click or Flag toggle</p>
        </div>
        <button type="button" onClick={() => reset()} className="inline-flex items-center gap-1.5 rounded-full bg-[#18181b] px-4 py-1.5 text-xs font-bold text-white"><RotateCcw size={13} /> Reset</button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5">
          {Object.entries(LEVELS).map(([k, v]) => (
            <button key={k} type="button" onClick={() => reset(k)} className={`rounded-full px-3 py-1 text-xs font-semibold ${level === k ? 'bg-[#18181b] text-white' : 'border border-black/10 bg-white text-zinc-700'}`}>
              {k[0].toUpperCase() + k.slice(1)}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 text-xs">
          <button type="button" onClick={() => setFlagMode((v) => !v)} className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-bold ${flagMode ? 'bg-rose-500 text-white' : 'border border-black/12 bg-white text-zinc-700'}`}>
            <Flag size={12} /> {cfg.mines - flagsUsed}
          </button>
          <span className="font-mono-num rounded-full bg-white px-3 py-1 font-bold border border-black/10">{secs}s {best ? `(Best ${best}s)` : ''}</span>
        </div>
      </div>

      <div className={`retro-crt mx-auto overflow-x-auto rounded-2xl border-4 border-[#18181b] bg-[#191d1b] p-2.5 ${status === 'lost' ? 'anim-shake' : ''}`}>
        <div className="mx-auto grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${cfg.size}, minmax(0, 1fr))`, maxWidth: cfg.size === 9 ? '360px' : '460px' }}>
          {gridCells.flat().map((cell) => (
            <button
              key={`${cell.r}-${cell.c}`}
              type="button"
              onClick={() => reveal(cell.r, cell.c)}
              onContextMenu={(e) => reveal(cell.r, cell.c, e)}
              className={`flex aspect-square items-center justify-center rounded-[4px] font-mono-num text-xs font-extrabold transition sm:text-sm ${
                cell.open
                  ? cell.mine ? 'bg-rose-500 text-white anim-pop' : 'bg-[#d8d5cc]'
                  : cell.flag
                    ? 'retro-brick bg-amber-300 text-rose-700'
                    : 'retro-brick bg-[#f1efe9] hover:bg-white active:scale-95'
              } ${!cell.mine && cell.open ? NUM_COLORS[cell.count] : ''}`}
            >
              {cell.open ? (cell.mine ? '✹' : cell.count || '') : cell.flag ? '⚑' : ''}
            </button>
          ))}
        </div>
      </div>

      {(status === 'won' || status === 'lost') && (
        <div className={`rounded-xl px-4 py-3 text-center text-sm font-bold ${status === 'won' ? 'bg-emerald-100 text-emerald-900' : 'bg-rose-100 text-rose-900'}`}>
          {status === 'won' ? `Cleared in ${secs}s! Nice logic.` : 'Boom! Hit a mine — tap Reset to try again.'}
        </div>
      )}
    </div>
  );
}
