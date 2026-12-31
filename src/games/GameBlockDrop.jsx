import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, RotateCcw, RotateCw } from 'lucide-react';
import { getBest, setBest, sfx } from '../lib/sfx.js';

const W = 10;
const H = 20;
const SHAPES = [
  { color: '#06b6d4', m: [[1, 1, 1, 1]] },
  { color: '#eab308', m: [[1, 1], [1, 1]] },
  { color: '#a855f7', m: [[0, 1, 0], [1, 1, 1]] },
  { color: '#10b981', m: [[0, 1, 1], [1, 1, 0]] },
  { color: '#ef4444', m: [[1, 1, 0], [0, 1, 1]] },
  { color: '#3b82f6', m: [[1, 0, 0], [1, 1, 1]] },
  { color: '#f97316', m: [[0, 0, 1], [1, 1, 1]] },
];

const emptyBoard = () => Array.from({ length: H }, () => Array(W).fill(null));
const randPiece = () => {
  const s = SHAPES[Math.floor(Math.random() * SHAPES.length)];
  return { color: s.color, m: s.m.map((r) => [...r]), x: Math.floor((W - s.m[0].length) / 2), y: 0 };
};
const rotateM = (m) => m[0].map((_, c) => m.map((r) => r[c]).reverse());

function collides(board, p, dx = 0, dy = 0, mat = p.m) {
  for (let r = 0; r < mat.length; r++) {
    for (let c = 0; c < mat[r].length; c++) {
      if (!mat[r][c]) continue;
      const nx = p.x + c + dx;
      const ny = p.y + r + dy;
      if (nx < 0 || nx >= W || ny >= H) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

export default function GameBlockDrop() {
  const [board, setBoard] = useState(emptyBoard);
  const [piece, setPiece] = useState(randPiece);
  const [next, setNext] = useState(randPiece);
  const [score, setScore] = useState(0);
  const [lines, setLines] = useState(0);
  const [best, setBestState] = useState(() => getBest('blockdrop'));
  const [over, setOver] = useState(false);

  const stateRef = useRef({ board, piece, next, score, lines, over });
  stateRef.current = { board, piece, next, score, lines, over };

  useEffect(() => { document.title = 'Block Drop — Play Arcade'; }, []);

  const reset = () => {
    setBoard(emptyBoard());
    setPiece(randPiece());
    setNext(randPiece());
    setScore(0);
    setLines(0);
    setOver(false);
  };

  const lockPiece = useCallback((b, p, n, sc, ln) => {
    const nb = b.map((r) => [...r]);
    for (let r = 0; r < p.m.length; r++) {
      for (let c = 0; c < p.m[r].length; c++) {
        if (p.m[r][c] && p.y + r >= 0) nb[p.y + r][p.x + c] = p.color;
      }
    }
    const kept = nb.filter((row) => row.some((cell) => !cell));
    const cleared = H - kept.length;
    while (kept.length < H) kept.unshift(Array(W).fill(null));
    const lvl = Math.floor(ln / 10) + 1;
    const pts = [0, 100, 300, 500, 800][cleared] * lvl;
    const ns = sc + pts;
    const nl = ln + cleared;
    if (cleared > 0) sfx.score(); else sfx.drop();
    setBoard(kept);
    setScore(ns);
    setLines(nl);
    setBestState(setBest('blockdrop', ns));
    const np = { ...n, x: Math.floor((W - n.m[0].length) / 2), y: 0 };
    if (collides(kept, np)) { setOver(true); sfx.over(); return; }
    setPiece(np);
    setNext(randPiece());
  }, []);

  const stepDown = useCallback(() => {
    const { board: b, piece: p, next: n, score: sc, lines: ln, over: ov } = stateRef.current;
    if (ov) return;
    if (!collides(b, p, 0, 1)) setPiece({ ...p, y: p.y + 1 });
    else lockPiece(b, p, n, sc, ln);
  }, [lockPiece]);

  const moveX = useCallback((dx) => {
    const { board: b, piece: p, over: ov } = stateRef.current;
    if (ov || collides(b, p, dx, 0)) return;
    setPiece({ ...p, x: p.x + dx });
    sfx.move();
  }, []);

  const rotate = useCallback(() => {
    const { board: b, piece: p, over: ov } = stateRef.current;
    if (ov) return;
    const m = rotateM(p.m);
    if (!collides(b, p, 0, 0, m)) { setPiece({ ...p, m }); sfx.move(); }
    else if (!collides(b, p, -1, 0, m)) { setPiece({ ...p, m, x: p.x - 1 }); sfx.move(); }
    else if (!collides(b, p, 1, 0, m)) { setPiece({ ...p, m, x: p.x + 1 }); sfx.move(); }
  }, []);

  const hardDrop = useCallback(() => {
    const { board: b, piece: p, next: n, score: sc, lines: ln, over: ov } = stateRef.current;
    if (ov) return;
    let dy = 0;
    while (!collides(b, p, 0, dy + 1)) dy += 1;
    lockPiece(b, { ...p, y: p.y + dy }, n, sc + dy * 2, ln);
  }, [lockPiece]);

  useEffect(() => {
    const level = Math.floor(lines / 10) + 1;
    const ms = Math.max(120, 620 - (level - 1) * 55);
    const id = setInterval(stepDown, ms);
    return () => clearInterval(id);
  }, [lines, stepDown]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a') { e.preventDefault(); moveX(-1); }
      else if (e.key === 'ArrowRight' || e.key === 'd') { e.preventDefault(); moveX(1); }
      else if (e.key === 'ArrowDown' || e.key === 's') { e.preventDefault(); stepDown(); }
      else if (e.key === 'ArrowUp' || e.key === 'w') { e.preventDefault(); rotate(); }
      else if (e.key === ' ') { e.preventDefault(); hardDrop(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [moveX, rotate, stepDown, hardDrop]);

  let ghostY = piece.y;
  while (!collides(board, piece, 0, ghostY - piece.y + 1)) ghostY += 1;

  const display = board.map((r) => [...r]);
  for (let r = 0; r < piece.m.length; r++) {
    for (let c = 0; c < piece.m[r].length; c++) {
      if (!piece.m[r][c]) continue;
      if (ghostY + r >= 0 && !display[ghostY + r][piece.x + c]) display[ghostY + r][piece.x + c] = 'ghost';
      if (piece.y + r >= 0) display[piece.y + r][piece.x + c] = piece.color;
    }
  }

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl font-bold">Block Drop</h1>
          <p className="text-xs text-zinc-500">Arrows + Space (hard drop)</p>
        </div>
        <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 rounded-full bg-[#18181b] px-4 py-1.5 text-xs font-bold text-white"><RotateCcw size={13} /> Restart</button>
      </div>

      <div className="flex items-start justify-center gap-4">
        <div className="relative grid w-[240px] shrink-0 grid-cols-10 gap-[2px] rounded-xl bg-zinc-900 p-2 shadow-xl sm:w-[270px]">
          {display.flat().map((cell, i) => (
            <div
              key={i}
              className="aspect-square rounded-[3px]"
              style={{
                backgroundColor: cell === 'ghost' ? 'rgba(255,255,255,0.14)' : cell || '#27272a',
              }}
            />
          ))}
          {over && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-xl bg-black/80 text-white">
              <div className="font-display text-2xl font-bold">Topped Out</div>
              <div className="font-mono-num text-xs">Score: {score}</div>
              <button type="button" onClick={reset} className="mt-1 rounded-full bg-amber-400 px-4 py-1.5 text-xs font-bold text-zinc-950">Play Again</button>
            </div>
          )}
        </div>

        <div className="w-28 space-y-3 text-xs">
          <div className="rounded-xl bg-[#18181b] p-3 text-white">
            <div className="text-[9px] uppercase text-zinc-400">Score</div>
            <div className="font-mono-num text-base font-bold">{score}</div>
            <div className="mt-2 text-[9px] uppercase text-zinc-400">Best</div>
            <div className="font-mono-num text-sm font-bold text-amber-300">{best}</div>
            <div className="mt-2 text-[9px] uppercase text-zinc-400">Lines / Lvl</div>
            <div className="font-mono-num text-xs font-semibold">{lines} / {Math.floor(lines / 10) + 1}</div>
          </div>
          <div className="rounded-xl border border-black/10 bg-white p-3">
            <div className="mb-2 text-[9px] font-bold uppercase text-zinc-400">Next</div>
            <div className="grid grid-cols-4 gap-1">
              {Array.from({ length: 8 }).map((_, i) => {
                const r = Math.floor(i / 4);
                const c = i % 4;
                const filled = next.m[r]?.[c];
                return <div key={i} className="aspect-square rounded-[2px]" style={{ backgroundColor: filled ? next.color : 'transparent' }} />;
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Mobile touch controls */}
      <div className="mx-auto grid max-w-[300px] grid-cols-4 gap-2 sm:hidden">
        <button type="button" onClick={() => moveX(-1)} className="flex h-12 items-center justify-center rounded-xl border border-black/10 bg-white active:bg-zinc-100"><ArrowLeft size={18} /></button>
        <button type="button" onClick={rotate} className="flex h-12 items-center justify-center rounded-xl border border-black/10 bg-white active:bg-zinc-100"><RotateCw size={18} /></button>
        <button type="button" onClick={hardDrop} className="flex h-12 items-center justify-center rounded-xl bg-amber-400 text-xs font-bold text-zinc-950 active:bg-amber-500"><ArrowDown size={18} /></button>
        <button type="button" onClick={() => moveX(1)} className="flex h-12 items-center justify-center rounded-xl border border-black/10 bg-white active:bg-zinc-100"><ArrowRight size={18} /></button>
      </div>
    </div>
  );
}
