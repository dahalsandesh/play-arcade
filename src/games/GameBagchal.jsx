import React, { useEffect, useMemo, useState } from 'react';
import { RotateCcw, Undo2 } from 'lucide-react';
import { INITIAL_BAGCHAL, applyMove, getLegalMoves, getNeighbors, pickAiMove } from '../lib/bagchal.js';
import { sfx } from '../lib/sfx.js';

// Shared traditional 5x5 Nepali Bagchal SVG board
export function BagchalBoard({ board, selected, validTargets = [], onNodeClick, disabled }) {
  const pad = 34;
  const step = 68;
  const size = pad * 2 + step * 4;
  const pt = (i) => [pad + (i % 5) * step, pad + Math.floor(i / 5) * step];

  const lines = useMemo(() => {
    const seen = new Set();
    const out = [];
    for (let i = 0; i < 25; i++) {
      for (const n of getNeighbors(i)) {
        const key = i < n ? `${i}-${n}` : `${n}-${i}`;
        if (!seen.has(key)) {
          seen.add(key);
          out.push([pt(i), pt(n)]);
        }
      }
    }
    return out;
  }, []);

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="mx-auto h-auto w-full max-w-[380px] select-none rounded-3xl border border-amber-900/15 bg-[#f3e6cf] shadow-inner">
      {lines.map(([[x1, y1], [x2, y2]], idx) => (
        <line key={idx} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#5c4028" strokeWidth="2.5" strokeLinecap="round" />
      ))}
      {Array.from({ length: 25 }).map((_, i) => {
        const [x, y] = pt(i);
        const piece = board[i];
        const isSel = selected === i;
        const isTarget = validTargets.includes(i);
        return (
          <g key={i} onClick={() => !disabled && onNodeClick(i)} className={disabled ? '' : 'cursor-pointer'}>
            <circle cx={x} cy={y} r={22} fill="transparent" />
            <circle cx={x} cy={y} r={isTarget ? 10 : 4.5} fill={isTarget ? '#10b981' : '#5c4028'} opacity={isTarget ? 0.55 : 0.7} />
            {piece === 'T' && (
              <g>
                <circle cx={x} cy={y} r={19} fill={isSel ? '#b45309' : '#d97706'} stroke="#fff" strokeWidth={isSel ? 3.5 : 2} />
                <text x={x} y={y + 6.5} textAnchor="middle" fontSize="18">🐯</text>
              </g>
            )}
            {piece === 'G' && (
              <g>
                <circle cx={x} cy={y} r={16.5} fill={isSel ? '#0f172a' : '#ffffff'} stroke={isSel ? '#f97316' : '#3f2e1f'} strokeWidth={isSel ? 3 : 2} />
                <text x={x} y={y + 5.5} textAnchor="middle" fontSize="15">🐐</text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export default function GameBagchal() {
  const [mode, setMode] = useState('ai'); // ai | local
  const [difficulty, setDifficulty] = useState('medium'); // easy | medium | hard
  const [humanSide, setHumanSide] = useState('G'); // G | T
  const [state, setState] = useState(INITIAL_BAGCHAL);
  const [history, setHistory] = useState([]);
  const [selected, setSelected] = useState(null);
  const [thinking, setThinking] = useState(false);

  useEffect(() => { document.title = 'Bagchal (Tigers & Goats) — Play Arcade'; }, []);

  const legal = useMemo(() => getLegalMoves(state), [state]);
  const validTargets = useMemo(() => {
    if (state.turn === 'G' && state.goatsLeft > 0) return legal.map((m) => m.to);
    if (selected === null) return [];
    return legal.filter((m) => m.from === selected).map((m) => m.to);
  }, [legal, selected, state.goatsLeft, state.turn]);

  const reset = () => {
    setState(INITIAL_BAGCHAL());
    setHistory([]);
    setSelected(null);
    setThinking(false);
  };

  const undo = () => {
    if (thinking || history.length === 0) return;
    const steps = mode === 'ai' && history.length >= 2 && state.turn === humanSide ? 2 : 1;
    const idx = Math.max(0, history.length - steps);
    setState(history[idx]);
    setHistory((h) => h.slice(0, idx));
    setSelected(null);
  };

  // Trigger Minimax AI when it's the computer's turn
  useEffect(() => {
    if (mode !== 'ai' || state.winner || state.turn === humanSide) return undefined;
    setThinking(true);
    const id = setTimeout(() => {
      const m = pickAiMove(state, difficulty);
      if (m) {
        setHistory((h) => [...h, state]);
        setState((curr) => applyMove(curr, m));
        if (m.type === 'capture') sfx.drop(); else sfx.move();
      }
      setSelected(null);
      setThinking(false);
    }, difficulty === 'hard' ? 280 : 380);
    return () => clearTimeout(id);
  }, [state, mode, humanSide, difficulty]);

  const handleNode = (idx) => {
    if (state.winner || thinking) return;
    if (mode === 'ai' && state.turn !== humanSide) return;

    // Goat placement phase
    if (state.turn === 'G' && state.goatsLeft > 0) {
      const m = legal.find((x) => x.type === 'place' && x.to === idx);
      if (m) {
        const next = applyMove(state, m);
        setHistory((h) => [...h, state]);
        setState(next);
        sfx.move();
        if (next.winner) sfx.win();
      }
      return;
    }

    // Select own piece
    if (state.board[idx] === state.turn) {
      setSelected(idx === selected ? null : idx);
      return;
    }

    // Move or capture
    if (selected !== null) {
      const m = legal.find((x) => x.from === selected && x.to === idx);
      if (m) {
        const next = applyMove(state, m);
        setHistory((h) => [...h, state]);
        setState(next);
        setSelected(null);
        if (m.type === 'capture') sfx.score(); else sfx.move();
        if (next.winner) sfx.win();
      }
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl font-bold">Bagchal (बाघचाल)</h1>
          <p className="text-xs text-zinc-500">Traditional 5×5 Tigers &amp; Goats · Minimax AI</p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={undo}
            disabled={thinking || history.length === 0}
            className="inline-flex items-center gap-1 rounded-full border border-black/15 bg-white px-3 py-1.5 text-xs font-bold text-[#18181b] disabled:opacity-35"
            title="Undo last move"
          >
            <Undo2 size={13} /> Undo
          </button>
          <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 rounded-full bg-[#18181b] px-3.5 py-1.5 text-xs font-bold text-white"><RotateCcw size={13} /> Reset</button>
        </div>
      </div>

      {/* Controls */}
      <div className="space-y-2 rounded-2xl border border-black/10 bg-white p-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1">
            {[['ai', 'vs AI'], ['local', '2P Local']].map(([k, l]) => (
              <button key={k} type="button" onClick={() => { setMode(k); reset(); }} className={`rounded-full px-3 py-1 font-bold ${mode === k ? 'bg-[#18181b] text-white' : 'bg-zinc-100 text-zinc-700'}`}>{l}</button>
            ))}
          </div>
          {mode === 'ai' && (
            <div className="flex gap-1">
              {['easy', 'medium', 'hard'].map((d) => (
                <button key={d} type="button" onClick={() => { setDifficulty(d); reset(); }} className={`rounded-full px-2.5 py-1 font-semibold capitalize ${difficulty === d ? 'bg-amber-500 text-zinc-950' : 'bg-zinc-100 text-zinc-600'}`}>{d}</button>
              ))}
            </div>
          )}
        </div>
        {mode === 'ai' && (
          <div className="flex items-center gap-2 pt-1">
            <span className="text-zinc-500">Play as:</span>
            {[['G', '🐐 Goats (First)'], ['T', '🐯 Tigers']].map(([k, l]) => (
              <button key={k} type="button" onClick={() => { setHumanSide(k); reset(); }} className={`rounded-full px-2.5 py-0.5 font-semibold ${humanSide === k ? 'bg-emerald-600 text-white' : 'bg-zinc-100 text-zinc-600'}`}>{l}</button>
            ))}
          </div>
        )}
      </div>

      {/* Scoreboard */}
      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        <div className="rounded-xl bg-white p-2.5 border border-black/10">
          <div className="text-[10px] text-zinc-400">Turn</div>
          <div className="font-bold">{state.winner ? 'Done' : thinking ? 'AI…' : state.turn === 'G' ? '🐐 Goat' : '🐯 Tiger'}</div>
        </div>
        <div className="rounded-xl bg-white p-2.5 border border-black/10">
          <div className="text-[10px] text-zinc-400">Goats Left</div>
          <div className="font-mono-num font-bold">{state.goatsLeft}</div>
        </div>
        <div className="rounded-xl bg-white p-2.5 border border-black/10">
          <div className="text-[10px] text-zinc-400">Captured</div>
          <div className="font-mono-num font-bold text-rose-600">{state.captured} / 5</div>
        </div>
      </div>

      <BagchalBoard
        board={state.board}
        selected={selected}
        validTargets={state.turn === 'G' && state.goatsLeft > 0 ? [] : validTargets}
        onNodeClick={handleNode}
        disabled={Boolean(state.winner || thinking || (mode === 'ai' && state.turn !== humanSide))}
      />

      {state.winner ? (
        <div className="rounded-xl bg-emerald-100 px-4 py-3 text-center text-sm font-bold text-emerald-900">
          {state.winner === 'T' ? '🐯 Tigers win! (5 goats captured)' : '🐐 Goats win! (All 4 tigers trapped)'}
        </div>
      ) : (
        <p className="text-center text-xs text-zinc-500">
          {state.turn === 'G'
            ? state.goatsLeft > 0 ? 'Tap any empty intersection to place a Goat.' : 'Tap a Goat, then tap a green dot to move.'
            : 'Tap a Tiger, then tap a green dot to move or jump-capture a Goat.'}
        </p>
      )}
    </div>
  );
}
