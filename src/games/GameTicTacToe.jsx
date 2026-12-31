import React, { useEffect, useMemo, useState } from 'react';
import { Eye, RotateCcw } from 'lucide-react';
import { getBest, setBest, sfx } from '../lib/sfx.js';

const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

function checkWinner(board) {
  for (const [a, b, c] of LINES) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line: [a, b, c] };
    }
  }
  if (board.every(Boolean)) return { winner: 'draw', line: [] };
  return null;
}

// True alpha-beta Minimax solver — mathematically unbeatable on Hard
function minimax(board, depth, isMax, ai, hu, alpha, beta) {
  const res = checkWinner(board);
  if (res) {
    if (res.winner === ai) return 10 - depth;
    if (res.winner === hu) return depth - 10;
    return 0;
  }

  if (isMax) {
    let best = -Infinity;
    for (let i = 0; i < 9; i++) {
      if (board[i]) continue;
      board[i] = ai;
      const val = minimax(board, depth + 1, false, ai, hu, alpha, beta);
      board[i] = null;
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  }
  let best = Infinity;
  for (let i = 0; i < 9; i++) {
    if (board[i]) continue;
    board[i] = hu;
    const val = minimax(board, depth + 1, true, ai, hu, alpha, beta);
    board[i] = null;
    if (val < best) best = val;
    if (best < beta) beta = best;
    if (beta <= alpha) break;
  }
  return best;
}

function evaluateMoves(board, side) {
  const opp = side === 'X' ? 'O' : 'X';
  const scores = Array(9).fill(null);
  for (let i = 0; i < 9; i++) {
    if (board[i]) continue;
    board[i] = side;
    scores[i] = minimax(board, 0, false, side, opp, -Infinity, Infinity);
    board[i] = null;
  }
  return scores;
}

function pickAiMove(board, diff, ai = 'O') {
  const empties = board.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
  if (!empties.length) return -1;
  if (diff === 'easy') return empties[Math.floor(Math.random() * empties.length)];
  if (diff === 'medium' && Math.random() < 0.35) {
    return empties[Math.floor(Math.random() * empties.length)];
  }
  const scores = evaluateMoves([...board], ai);
  let bestScore = -Infinity;
  let bestIdx = empties[0];
  for (const i of empties) {
    if (scores[i] > bestScore) { bestScore = scores[i]; bestIdx = i; }
  }
  return bestIdx;
}

export default function GameTicTacToe() {
  const [mode, setMode] = useState('ai'); // ai | local
  const [diff, setDiff] = useState('hard'); // easy | medium | hard
  const [showEval, setShowEval] = useState(false);
  const [board, setBoard] = useState(Array(9).fill(null));
  const [turn, setTurn] = useState('X');
  const [stats, setStats] = useState({ wins: 0, draws: 0, losses: 0 });
  const [streak, setStreak] = useState(() => getBest('ttt_draws'));

  useEffect(() => { document.title = 'Tic-Tac-Toe (Minimax AI) — Play Arcade'; }, []);

  const result = useMemo(() => checkWinner(board), [board]);
  const evalScores = useMemo(() => {
    if (!showEval || result) return null;
    return evaluateMoves([...board], turn);
  }, [board, showEval, result, turn]);

  const reset = () => {
    setBoard(Array(9).fill(null));
    setTurn('X');
  };

  useEffect(() => {
    if (mode !== 'ai' || result || turn !== 'O') return undefined;
    const t = setTimeout(() => {
      const idx = pickAiMove(board, diff, 'O');
      if (idx >= 0) {
        const nb = [...board];
        nb[idx] = 'O';
        setBoard(nb);
        sfx.rotate();
        const r = checkWinner(nb);
        if (r?.winner === 'O') { sfx.over(); setStats((s) => ({ ...s, losses: s.losses + 1 })); }
        else if (r?.winner === 'draw') { sfx.score(); setStats((s) => ({ ...s, draws: s.draws + 1 })); setStreak(setBest('ttt_draws', stats.draws + 1)); }
        else setTurn('X');
      }
    }, 240);
    return () => clearTimeout(t);
  }, [board, diff, mode, result, stats.draws, turn]);

  const tap = (i) => {
    if (board[i] || result) return;
    if (mode === 'ai' && turn !== 'X') return;
    const nb = [...board];
    nb[i] = turn;
    setBoard(nb);
    sfx.move();
    const r = checkWinner(nb);
    if (r?.winner === 'X') { sfx.win(); setStats((s) => ({ ...s, wins: s.wins + 1 })); }
    else if (r?.winner === 'O') { sfx.win(); setStats((s) => ({ ...s, losses: s.losses + 1 })); }
    else if (r?.winner === 'draw') { sfx.score(); setStats((s) => ({ ...s, draws: s.draws + 1 })); setStreak(setBest('ttt_draws', stats.draws + 1)); }
    else setTurn(turn === 'X' ? 'O' : 'X');
  };

  const labelScore = (s) => (s > 0 ? `+${s}` : `${s}`);

  return (
    <div className="mx-auto max-w-sm space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl font-bold">Tic-Tac-Toe</h1>
          <p className="text-xs text-zinc-500">Alpha-Beta Minimax AI · Hard is unbeatable</p>
        </div>
        <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 rounded-full bg-[#18181b] px-4 py-1.5 text-xs font-bold text-white"><RotateCcw size={13} /> Reset</button>
      </div>

      <div className="space-y-2 rounded-2xl border border-black/10 bg-white p-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1">
            {[['ai', 'vs Minimax AI'], ['local', '2P Local']].map(([k, l]) => (
              <button key={k} type="button" onClick={() => { setMode(k); reset(); }} className={`rounded-full px-3 py-1 font-bold ${mode === k ? 'bg-[#18181b] text-white' : 'bg-zinc-100 text-zinc-700'}`}>{l}</button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setShowEval((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold ${showEval ? 'bg-emerald-950 text-emerald-300' : 'bg-zinc-100 text-zinc-600'}`}
          >
            <Eye size={12} /> {showEval ? 'Scores ON' : 'Show Math'}
          </button>
        </div>
        {mode === 'ai' && (
          <div className="flex gap-1">
            {[['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard (Unbeatable)']].map(([k, l]) => (
              <button key={k} type="button" onClick={() => { setDiff(k); reset(); }} className={`rounded-full px-2.5 py-1 font-semibold ${diff === k ? 'bg-amber-400 text-zinc-950' : 'bg-zinc-100 text-zinc-600'}`}>{l}</button>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2 text-center font-mono-num text-xs">
        <div className="rounded-xl bg-[#18181b] p-2 text-cyan-300"><div className="text-[9px] text-zinc-400">X WINS</div><div className="font-bold">{stats.wins}</div></div>
        <div className="rounded-xl border border-black/10 bg-white p-2"><div className="text-[9px] text-zinc-400">DRAWS (BEST {streak})</div><div className="font-bold">{stats.draws}</div></div>
        <div className="rounded-xl bg-[#18181b] p-2 text-rose-400"><div className="text-[9px] text-zinc-400">{mode === 'ai' ? 'AI WINS' : 'O WINS'}</div><div className="font-bold">{stats.losses}</div></div>
      </div>

      <div className="retro-crt grid grid-cols-3 gap-2.5 rounded-3xl border-4 border-[#18181b] bg-[#0b1311] p-3.5">
        {board.map((cell, i) => {
          const isWin = result?.line?.includes(i);
          const ev = evalScores?.[i];
          return (
            <button
              key={i}
              type="button"
              onClick={() => tap(i)}
              className={`relative flex aspect-square items-center justify-center rounded-2xl font-display text-5xl font-extrabold transition ${
                isWin
                  ? 'anim-pop bg-emerald-400/25 ring-2 ring-emerald-300'
                  : 'retro-brick bg-[#13201b] hover:bg-[#192b24] active:scale-95'
              }`}
              aria-label={`Cell ${i + 1}`}
            >
              {cell === 'X' && <span className="anim-spawn text-cyan-300 drop-shadow-[0_0_10px_rgba(103,232,249,0.7)]">X</span>}
              {cell === 'O' && <span className="anim-spawn text-rose-400 drop-shadow-[0_0_10px_rgba(251,113,133,0.7)]">O</span>}
              {!cell && ev !== null && ev !== undefined && (
                <span className={`font-mono-num text-xs font-bold ${ev > 0 ? 'text-emerald-400' : ev < 0 ? 'text-rose-400/80' : 'text-amber-300/85'}`}>
                  {labelScore(ev)}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className={`rounded-xl px-4 py-2.5 text-center text-sm font-bold ${result?.winner === 'X' ? 'bg-emerald-100 text-emerald-900' : result?.winner === 'O' ? 'bg-rose-100 text-rose-900' : 'border border-black/10 bg-white text-zinc-700'}`}>
        {result
          ? result.winner === 'draw' ? 'Optimal Draw!' : `${result.winner} Wins!`
          : `${turn === 'X' ? 'X’s turn' : mode === 'ai' ? 'Minimax AI thinking…' : 'O’s turn'}`}
      </div>
    </div>
  );
}
