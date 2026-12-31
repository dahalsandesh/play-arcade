import React, { useCallback, useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { sfx } from '../lib/sfx.js';

const ROWS = 6;
const COLS = 7;

function checkWin(b) {
  const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const p = b[r][c];
      if (!p) continue;
      for (const [dr, dc] of dirs) {
        const line = [[r, c]];
        for (let k = 1; k < 4; k++) {
          const nr = r + dr * k;
          const nc = c + dc * k;
          if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS || b[nr][nc] !== p) break;
          line.push([nr, nc]);
        }
        if (line.length === 4) return { winner: p, line };
      }
    }
  }
  if (b[0].every(Boolean)) return { winner: 'draw', line: [] };
  return null;
}

function dropRow(b, col) {
  for (let r = ROWS - 1; r >= 0; r--) if (!b[r][col]) return r;
  return -1;
}

function evalWindow(w, ai, hu) {
  const a = w.filter((x) => x === ai).length;
  const h = w.filter((x) => x === hu).length;
  const e = w.filter((x) => !x).length;
  if (a === 4) return 10000;
  if (h === 4) return -10000;
  if (a === 3 && e === 1) return 120;
  if (a === 2 && e === 2) return 14;
  if (h === 3 && e === 1) return -150;
  return 0;
}

function scoreBoard(b, ai, hu) {
  let s = 0;
  // Center column control is critical in Connect Four
  for (let r = 0; r < ROWS; r++) if (b[r][3] === ai) s += 8;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS - 3; c++) s += evalWindow([b[r][c], b[r][c + 1], b[r][c + 2], b[r][c + 3]], ai, hu);
  for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS - 3; r++) s += evalWindow([b[r][c], b[r + 1][c], b[r + 2][c], b[r + 3][c]], ai, hu);
  for (let r = 0; r < ROWS - 3; r++) for (let c = 0; c < COLS - 3; c++) s += evalWindow([b[r][c], b[r + 1][c + 1], b[r + 2][c + 2], b[r + 3][c + 3]], ai, hu);
  for (let r = 3; r < ROWS; r++) for (let c = 0; c < COLS - 3; c++) s += evalWindow([b[r][c], b[r - 1][c + 1], b[r - 2][c + 2], b[r - 3][c + 3]], ai, hu);
  return s;
}

function minimax(b, depth, alpha, beta, maxing, ai, hu) {
  const res = checkWin(b);
  if (res?.winner === ai) return 100000 + depth;
  if (res?.winner === hu) return -100000 - depth;
  if (res?.winner === 'draw' || depth === 0) return scoreBoard(b, ai, hu);

  const cols = [3, 2, 4, 1, 5, 0, 6].filter((c) => dropRow(b, c) !== -1);
  if (maxing) {
    let best = -Infinity;
    for (const c of cols) {
      const r = dropRow(b, c);
      b[r][c] = ai;
      const val = minimax(b, depth - 1, alpha, beta, false, ai, hu);
      b[r][c] = null;
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  }
  let best = Infinity;
  for (const c of cols) {
    const r = dropRow(b, c);
    b[r][c] = hu;
    const val = minimax(b, depth - 1, alpha, beta, true, ai, hu);
    b[r][c] = null;
    if (val < best) best = val;
    if (best < beta) beta = best;
    if (beta <= alpha) break;
  }
  return best;
}

function pickAiCol(board, difficulty) {
  const valid = [3, 2, 4, 1, 5, 0, 6].filter((c) => dropRow(board, c) !== -1);
  if (!valid.length) return -1;
  if (difficulty === 'easy') return valid[Math.floor(Math.random() * valid.length)];
  const depth = difficulty === 'hard' ? 5 : 3;
  const copy = board.map((r) => [...r]);
  let bestCol = valid[0];
  let bestVal = -Infinity;
  for (const c of valid) {
    const r = dropRow(copy, c);
    copy[r][c] = 'Y';
    const val = minimax(copy, depth - 1, -Infinity, Infinity, false, 'Y', 'R');
    copy[r][c] = null;
    if (val > bestVal) { bestVal = val; bestCol = c; }
  }
  return bestCol;
}

const empty = () => Array.from({ length: ROWS }, () => Array(COLS).fill(null));

export default function GameConnectFour() {
  const [board, setBoard] = useState(empty);
  const [turn, setTurn] = useState('R'); // R = player / P1, Y = AI / P2
  const [mode, setMode] = useState('ai'); // ai | local
  const [diff, setDiff] = useState('medium');
  const [result, setResult] = useState(null);
  const [hoverCol, setHoverCol] = useState(3);
  const [thinking, setThinking] = useState(false);

  useEffect(() => { document.title = 'Connect Four Pro — Play Arcade'; }, []);

  const reset = () => {
    setBoard(empty());
    setTurn('R');
    setResult(null);
    setThinking(false);
  };

  const drop = useCallback((col, player) => {
    const r = dropRow(board, col);
    if (r === -1 || result) return false;
    const next = board.map((row) => [...row]);
    next[r][col] = player;
    setBoard(next);
    sfx.drop();
    const res = checkWin(next);
    if (res) {
      setResult(res);
      if (res.winner === 'R') sfx.win(); else if (res.winner === 'Y' && mode === 'ai') sfx.over();
    } else {
      setTurn(player === 'R' ? 'Y' : 'R');
    }
    return true;
  }, [board, mode, result]);

  useEffect(() => {
    if (mode !== 'ai' || turn !== 'Y' || result) return undefined;
    setThinking(true);
    const id = setTimeout(() => {
      const col = pickAiCol(board, diff);
      if (col !== -1) drop(col, 'Y');
      setThinking(false);
    }, 300);
    return () => clearTimeout(id);
  }, [board, diff, drop, mode, result, turn]);

  const isWinCell = (r, c) => (result?.line || []).some(([wr, wc]) => wr === r && wc === c);

  return (
    <div className="mx-auto max-w-md space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl font-bold">Connect Four</h1>
          <p className="text-xs text-zinc-500">Drop discs · 4 in a row wins · Minimax AI</p>
        </div>
        <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 rounded-full bg-[#18181b] px-4 py-1.5 text-xs font-bold text-white"><RotateCcw size={13} /> Reset</button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-black/10 bg-white p-3 text-xs">
        <div className="flex gap-1">
          {[['ai', 'vs AI'], ['local', '2P Local']].map(([k, l]) => (
            <button key={k} type="button" onClick={() => { setMode(k); reset(); }} className={`rounded-full px-3 py-1 font-bold ${mode === k ? 'bg-[#18181b] text-white' : 'bg-zinc-100 text-zinc-700'}`}>{l}</button>
          ))}
        </div>
        {mode === 'ai' && (
          <div className="flex gap-1">
            {['easy', 'medium', 'hard'].map((d) => (
              <button key={d} type="button" onClick={() => { setDiff(d); reset(); }} className={`rounded-full px-2.5 py-1 font-semibold capitalize ${diff === d ? 'bg-amber-400 text-zinc-950' : 'bg-zinc-100 text-zinc-600'}`}>{d}</button>
            ))}
          </div>
        )}
      </div>

      {/* Column tap arrows */}
      <div className="grid grid-cols-7 gap-1.5 px-3">
        {Array.from({ length: COLS }).map((_, c) => (
          <button
            key={c}
            type="button"
            disabled={Boolean(result || thinking || (mode === 'ai' && turn !== 'R'))}
            onMouseEnter={() => setHoverCol(c)}
            onClick={() => drop(c, turn)}
            className="flex h-6 items-center justify-center rounded-full text-xs font-bold transition hover:bg-black/5 disabled:opacity-30"
          >
            <span className={`h-3.5 w-3.5 rounded-full transition ${hoverCol === c && !result ? (turn === 'R' ? 'bg-rose-500' : 'bg-amber-400') : 'bg-zinc-300'}`} />
          </button>
        ))}
      </div>

      {/* Cobalt Board */}
      <div className="retro-crt grid grid-cols-7 gap-2 rounded-3xl border-4 border-[#18181b] bg-[#1e3a8a] p-3">
        {board.map((row, r) =>
          row.map((cell, c) => (
            <button
              key={`${r}-${c}-${cell || 'e'}`}
              type="button"
              onMouseEnter={() => setHoverCol(c)}
              onClick={() => { if (!result && !thinking && (mode === 'local' || turn === 'R')) drop(c, turn); }}
              className={`aspect-square rounded-full transition-colors duration-150 ${
                cell === 'R' ? 'anim-disc-drop retro-brick bg-rose-500'
                  : cell === 'Y' ? 'anim-disc-drop retro-brick bg-amber-400'
                    : 'bg-[#0f172a]/70 shadow-inner'
              } ${isWinCell(r, c) ? 'anim-pop ring-4 ring-emerald-300' : ''}`}
              aria-label={`Column ${c + 1}`}
            />
          )),
        )}
      </div>

      <div className={`rounded-xl px-4 py-2.5 text-center text-sm font-bold ${result?.winner === 'R' ? 'bg-emerald-100 text-emerald-900' : result?.winner === 'Y' ? 'bg-amber-100 text-amber-900' : 'bg-white border border-black/10 text-zinc-700'}`}>
        {result
          ? result.winner === 'draw' ? 'Board full — Draw!' : `${result.winner === 'R' ? 'Red' : mode === 'ai' ? 'AI (Amber)' : 'Amber'} wins!`
          : thinking ? 'AI is thinking…' : `${turn === 'R' ? 'Red’s' : mode === 'ai' ? 'AI’s' : 'Amber’s'} turn`}
      </div>
    </div>
  );
}
