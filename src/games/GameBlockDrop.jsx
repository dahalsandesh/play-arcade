import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, RotateCcw, RotateCw } from 'lucide-react';
import { getBest, setBest, sfx } from '../lib/sfx.js';

const W = 10;
const H = 20;
const SHAPES = [
  { color: '#22d3ee', m: [[1, 1, 1, 1]] },       // I
  { color: '#facc15', m: [[1, 1], [1, 1]] },      // O
  { color: '#c084fc', m: [[0, 1, 0], [1, 1, 1]] },// T
  { color: '#34d399', m: [[0, 1, 1], [1, 1, 0]] },// S
  { color: '#f87171', m: [[1, 1, 0], [0, 1, 1]] },// Z
  { color: '#60a5fa', m: [[1, 0, 0], [1, 1, 1]] },// J
  { color: '#fb923c', m: [[0, 0, 1], [1, 1, 1]] },// L
];

const CLEAR_LABELS = ['', 'LINE!', 'DOUBLE!', 'TRIPLE!', 'TETRIS!!'];
const LEVEL_SPEED_MS = (lvl) => Math.max(65, Math.round(600 * Math.pow(0.84, lvl - 1)));

const emptyBoard = () => Array.from({ length: H }, () => Array(W).fill(null));
const rotateM = (m) => m[0].map((_, c) => m.map((r) => r[c]).reverse());

function makePiece(shape) {
  return {
    color: shape.color,
    m: shape.m.map((r) => [...r]),
    x: Math.floor((W - shape.m[0].length) / 2),
    y: 0,
  };
}

function shuffledBag() {
  const arr = [...SHAPES];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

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
  const bagRef = useRef([]);
  const drawNext = useCallback(() => {
    if (bagRef.current.length === 0) bagRef.current = shuffledBag();
    return makePiece(bagRef.current.pop());
  }, []);

  const [board, setBoard] = useState(emptyBoard);
  const [piece, setPiece] = useState(() => {
    bagRef.current = shuffledBag();
    return makePiece(bagRef.current.pop());
  });
  const [next, setNext] = useState(() => makePiece(bagRef.current.pop()));
  const [score, setScore] = useState(0);
  const [lines, setLines] = useState(0);
  const [best, setBestState] = useState(() => getBest('blockdrop'));
  const [over, setOver] = useState(false);
  const [clearingRows, setClearingRows] = useState([]);
  const [shake, setShake] = useState(false);
  const [popup, setPopup] = useState(null);
  const [swipeAnim, setSwipeAnim] = useState('');

  const dragRef = useRef(null);
  const busyRef = useRef(false);
  const stateRef = useRef({ board, piece, next, score, lines, over });
  stateRef.current = { board, piece, next, score, lines, over };

  const level = Math.floor(lines / 5) + 1; // Level ramps every 5 lines for real arcade tension
  const dropMs = LEVEL_SPEED_MS(level);

  useEffect(() => { document.title = 'Block Drop (Retro Brick) — Play Arcade'; }, []);

  const triggerShake = () => {
    setShake(false);
    requestAnimationFrame(() => setShake(true));
    setTimeout(() => setShake(false), 240);
  };

  const showPopup = (text, color = 'text-amber-300') => {
    setPopup({ id: Date.now() + Math.random(), text, color });
    setTimeout(() => setPopup(null), 860);
  };

  const triggerSwipe = (dir) => {
    setSwipeAnim('');
    requestAnimationFrame(() => setSwipeAnim(`anim-swipe-${dir}`));
    setTimeout(() => setSwipeAnim(''), 150);
  };

  const reset = () => {
    bagRef.current = shuffledBag();
    busyRef.current = false;
    setBoard(emptyBoard());
    setPiece(makePiece(bagRef.current.pop()));
    setNext(makePiece(bagRef.current.pop()));
    setScore(0);
    setLines(0);
    setClearingRows([]);
    setPopup(null);
    setOver(false);
  };

  const spawnNext = useCallback((kept, n) => {
    const np = { ...n, x: Math.floor((W - n.m[0].length) / 2), y: 0 };
    if (collides(kept, np)) {
      setOver(true);
      sfx.over();
      triggerShake();
      return;
    }
    setPiece(np);
    setNext(drawNext());
  }, [drawNext]);

  const lockPiece = useCallback((b, p, n, sc, ln, isHardDrop = false) => {
    if (busyRef.current) return;
    const nb = b.map((r) => [...r]);
    for (let r = 0; r < p.m.length; r++) {
      for (let c = 0; c < p.m[r].length; c++) {
        if (p.m[r][c] && p.y + r >= 0) nb[p.y + r][p.x + c] = p.color;
      }
    }

    const fullRows = [];
    for (let r = 0; r < H; r++) if (nb[r].every(Boolean)) fullRows.push(r);

    if (fullRows.length > 0) {
      busyRef.current = true;
      const oldLvl = Math.floor(ln / 5) + 1;
      const nl = ln + fullRows.length;
      const newLvl = Math.floor(nl / 5) + 1;
      const pts = [0, 100, 300, 500, 800][fullRows.length] * oldLvl;
      const ns = sc + pts;

      setBoard(nb);
      setClearingRows(fullRows);
      sfx.clear(fullRows.length);
      if (fullRows.length >= 2 || isHardDrop) triggerShake();
      showPopup(`${CLEAR_LABELS[fullRows.length]} +${pts}`, fullRows.length >= 4 ? 'text-cyan-300' : 'text-amber-300');

      setTimeout(() => {
        const kept = nb.filter((_, idx) => !fullRows.includes(idx));
        while (kept.length < H) kept.unshift(Array(W).fill(null));
        setBoard(kept);
        setClearingRows([]);
        setScore(ns);
        setLines(nl);
        setBestState(setBest('blockdrop', ns));
        if (newLvl > oldLvl) {
          sfx.levelUp();
          setTimeout(() => showPopup(`LVL ${newLvl}! FASTER`, 'text-emerald-300'), 140);
        }
        busyRef.current = false;
        spawnNext(kept, n);
      }, 240);
      return;
    }

    if (isHardDrop) { sfx.drop(); triggerShake(); } else sfx.lock();
    setBoard(nb);
    setScore(sc);
    setBestState(setBest('blockdrop', sc));
    spawnNext(nb, n);
  }, [spawnNext]);

  const stepDown = useCallback(() => {
    if (busyRef.current) return;
    const { board: b, piece: p, next: n, score: sc, lines: ln, over: ov } = stateRef.current;
    if (ov) return;
    if (!collides(b, p, 0, 1)) setPiece({ ...p, y: p.y + 1 });
    else lockPiece(b, p, n, sc, ln, false);
  }, [lockPiece]);

  const moveX = useCallback((dx) => {
    if (busyRef.current) return;
    const { board: b, piece: p, over: ov } = stateRef.current;
    if (ov || collides(b, p, dx, 0)) return;
    setPiece({ ...p, x: p.x + dx });
    sfx.move();
  }, []);

  const rotate = useCallback(() => {
    if (busyRef.current) return;
    const { board: b, piece: p, over: ov } = stateRef.current;
    if (ov) return;
    const m = rotateM(p.m);
    for (const kick of [0, -1, 1, -2, 2]) {
      if (!collides(b, p, kick, 0, m)) {
        setPiece({ ...p, m, x: p.x + kick });
        sfx.rotate();
        return;
      }
    }
  }, []);

  const hardDrop = useCallback(() => {
    if (busyRef.current) return;
    const { board: b, piece: p, next: n, score: sc, lines: ln, over: ov } = stateRef.current;
    if (ov) return;
    let dy = 0;
    while (!collides(b, p, 0, dy + 1)) dy += 1;
    triggerSwipe('down');
    lockPiece(b, { ...p, y: p.y + dy }, n, sc + dy * 2, ln, true);
  }, [lockPiece]);

  useEffect(() => {
    const id = setInterval(stepDown, dropMs);
    return () => clearInterval(id);
  }, [dropMs, stepDown]);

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

  // Direct touch swipe + tap gestures on the retro cabinet screen
  const onTouchStart = (e) => {
    const t = e.touches[0];
    dragRef.current = { sx: t.clientX, sy: t.clientY, lastX: t.clientX, lastY: t.clientY, moved: false };
  };
  const onTouchMove = (e) => {
    if (!dragRef.current) return;
    const t = e.touches[0];
    const dx = t.clientX - dragRef.current.lastX;
    const dy = t.clientY - dragRef.current.lastY;
    if (Math.abs(dx) >= 24) {
      moveX(dx > 0 ? 1 : -1);
      dragRef.current.lastX = t.clientX;
      dragRef.current.moved = true;
    } else if (dy >= 28) {
      stepDown();
      dragRef.current.lastY = t.clientY;
      dragRef.current.moved = true;
    }
  };
  const onTouchEnd = (e) => {
    if (!dragRef.current) return;
    const t = e.changedTouches[0];
    const totalDx = t.clientX - dragRef.current.sx;
    const totalDy = t.clientY - dragRef.current.sy;
    const moved = dragRef.current.moved;
    dragRef.current = null;
    if (!moved && Math.abs(totalDx) < 12 && Math.abs(totalDy) < 12) {
      rotate();
    } else if (totalDy > 62 && Math.abs(totalDy) > Math.abs(totalDx) * 1.4) {
      hardDrop();
    }
  };

  let ghostY = piece.y;
  while (!collides(board, piece, 0, ghostY - piece.y + 1)) ghostY += 1;

  const display = board.map((r) => [...r]);
  if (clearingRows.length === 0) {
    for (let r = 0; r < piece.m.length; r++) {
      for (let c = 0; c < piece.m[r].length; c++) {
        if (!piece.m[r][c]) continue;
        if (ghostY + r >= 0 && !display[ghostY + r][piece.x + c]) display[ghostY + r][piece.x + c] = 'ghost';
        if (piece.y + r >= 0) display[piece.y + r][piece.x + c] = piece.color;
      }
    }
  }

  const speedPct = Math.min(100, Math.round(((600 - dropMs) / (600 - 65)) * 100));

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl font-bold">Block Drop</h1>
          <p className="text-xs text-zinc-500">Swipe/drag board · Tap to rotate · Arrows + Space</p>
        </div>
        <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 rounded-full bg-[#18181b] px-4 py-1.5 text-xs font-bold text-white"><RotateCcw size={13} /> Restart</button>
      </div>

      {/* Retro Arcade Cabinet Frame */}
      <div className={`mx-auto flex max-w-[440px] items-start justify-center gap-3 rounded-3xl border-4 border-[#18181b] bg-[#232329] p-3.5 shadow-2xl sm:gap-4 sm:p-5 ${shake ? 'anim-shake' : ''}`}>
        <div
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
          className={`retro-crt relative grid w-[224px] shrink-0 touch-none grid-cols-10 gap-[2px] rounded-xl border-2 border-emerald-500/25 bg-[#0e1412] p-2 sm:w-[258px] ${swipeAnim}`}
        >
          {display.map((row, rIdx) => {
            const flashing = clearingRows.includes(rIdx);
            return row.map((cell, cIdx) => (
              <div
                key={`${rIdx}-${cIdx}`}
                className={`aspect-square rounded-[2px] ${flashing ? 'anim-row-flash' : cell && cell !== 'ghost' ? 'retro-brick' : ''}`}
                style={{
                  backgroundColor: flashing
                    ? '#fef08a'
                    : cell === 'ghost'
                      ? 'rgba(52,211,153,0.18)'
                      : cell || '#16201c',
                  border: cell === 'ghost' ? '1px dashed rgba(52,211,153,0.45)' : '1px solid transparent',
                }}
              />
            ));
          })}

          {popup && (
            <div
              key={popup.id}
              className={`anim-float font-mono-num pointer-events-none absolute left-1/2 top-1/2 z-20 whitespace-nowrap rounded-md bg-black/85 px-2.5 py-1 text-xs font-extrabold tracking-widest shadow-lg ring-1 ring-white/20 ${popup.color}`}
            >
              {popup.text}
            </div>
          )}

          {over && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 rounded-xl bg-black/85 text-white">
              <div className="font-mono-num text-xl font-extrabold tracking-widest text-rose-400">GAME OVER</div>
              <div className="font-mono-num text-xs text-emerald-300">SCORE {score} · LVL {level}</div>
              <button type="button" onClick={reset} className="mt-2 rounded-full bg-amber-400 px-5 py-2 text-xs font-extrabold text-zinc-950">INSERT COIN / RETRY</button>
            </div>
          )}
        </div>

        {/* Retro LCD Side Panel */}
        <div className="w-28 space-y-3 text-xs sm:w-32">
          <div className="retro-crt rounded-xl border border-emerald-500/25 bg-[#0f1914] p-3 font-mono-num text-emerald-300">
            <div className="text-[9px] tracking-widest text-emerald-500/80">SCORE</div>
            <div className="text-base font-extrabold text-emerald-200">{score.toString().padStart(6, '0')}</div>
            <div className="mt-2 text-[9px] tracking-widest text-emerald-500/80">BEST</div>
            <div className="text-sm font-bold text-amber-300">{best.toString().padStart(6, '0')}</div>
            <div className="mt-2 flex items-center justify-between text-[10px]">
              <span className="text-emerald-500/80">LINES</span>
              <span className="font-bold text-white">{lines}</span>
            </div>
            <div className="mt-1 flex items-center justify-between text-[10px]">
              <span className="text-emerald-500/80">LEVEL</span>
              <span className="font-bold text-amber-300">{level}</span>
            </div>
            <div className="mt-2 space-y-1">
              <div className="flex justify-between text-[9px] text-emerald-500/80">
                <span>SPEED</span>
                <span>{dropMs}ms</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-emerald-950">
                <div className="h-full bg-gradient-to-r from-emerald-400 via-amber-400 to-rose-500 transition-all duration-300" style={{ width: `${Math.max(8, speedPct)}%` }} />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#14171a] p-3">
            <div className="mb-2 font-mono-num text-[9px] font-bold uppercase tracking-widest text-zinc-400">NEXT</div>
            <div className="grid grid-cols-4 gap-1">
              {Array.from({ length: 8 }).map((_, i) => {
                const r = Math.floor(i / 4);
                const c = i % 4;
                const filled = next.m[r]?.[c];
                return (
                  <div
                    key={i}
                    className={`aspect-square rounded-[2px] ${filled ? 'retro-brick' : ''}`}
                    style={{ backgroundColor: filled ? next.color : 'transparent' }}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Tactile Retro Handheld Buttons */}
      <div className="mx-auto grid max-w-[320px] grid-cols-4 gap-2 sm:hidden">
        <button type="button" onClick={() => moveX(-1)} className="flex h-12 touch-manipulation items-center justify-center rounded-xl border-2 border-[#18181b] bg-zinc-200 text-[#18181b] shadow-[0_3px_0_#18181b] active:translate-y-0.5 active:shadow-none"><ArrowLeft size={18} /></button>
        <button type="button" onClick={rotate} className="flex h-12 touch-manipulation items-center justify-center rounded-xl border-2 border-[#18181b] bg-emerald-300 text-[#18181b] shadow-[0_3px_0_#18181b] active:translate-y-0.5 active:shadow-none"><RotateCw size={18} /></button>
        <button type="button" onClick={hardDrop} className="flex h-12 touch-manipulation items-center justify-center rounded-xl border-2 border-[#18181b] bg-amber-400 text-[#18181b] shadow-[0_3px_0_#18181b] active:translate-y-0.5 active:shadow-none"><ArrowDown size={18} /></button>
        <button type="button" onClick={() => moveX(1)} className="flex h-12 touch-manipulation items-center justify-center rounded-xl border-2 border-[#18181b] bg-zinc-200 text-[#18181b] shadow-[0_3px_0_#18181b] active:translate-y-0.5 active:shadow-none"><ArrowRight size={18} /></button>
      </div>
    </div>
  );
}
