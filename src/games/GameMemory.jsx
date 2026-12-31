import React, { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { getBest, setBest, sfx } from '../lib/sfx.js';

const SYMBOLS = ['☕', '🚀', '🦊', '🎯', '⚡', '🎲', '🎸', '🏔️', '🔥', '🐼', '🧩', '🌈', '🎧', '🍀', '💎', '⚽', '🛸', '🍕'];

function makeDeck(pairs) {
  const items = SYMBOLS.slice(0, pairs).flatMap((s, i) => [
    { id: `${i}a`, sym: s, flipped: false, matched: false },
    { id: `${i}b`, sym: s, flipped: false, matched: false },
  ]);
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

export default function GameMemory() {
  const [size, setSize] = useState(4);
  const [deck, setDeck] = useState(() => makeDeck(8));
  const [picked, setPicked] = useState([]);
  const [moves, setMoves] = useState(0);
  const [won, setWon] = useState(false);
  const [best, setBestState] = useState(() => getBest('memory_4'));

  useEffect(() => { document.title = 'Memory Match — Play Arcade'; }, []);
  useEffect(() => { setBestState(getBest(`memory_${size}`)); }, [size]);

  const reset = (nextSize = size) => {
    setSize(nextSize);
    setDeck(makeDeck((nextSize * nextSize) / 2));
    setPicked([]);
    setMoves(0);
    setWon(false);
  };

  const flip = (idx) => {
    if (won || picked.length === 2 || deck[idx].flipped || deck[idx].matched) return;
    sfx.move();
    const next = deck.map((c, i) => (i === idx ? { ...c, flipped: true } : c));
    const nextPicked = [...picked, idx];
    setDeck(next);
    setPicked(nextPicked);

    if (nextPicked.length === 2) {
      const m = moves + 1;
      setMoves(m);
      const [a, b] = nextPicked;
      if (next[a].sym === next[b].sym) {
        sfx.merge();
        const matchedDeck = next.map((c, i) => (i === a || i === b ? { ...c, matched: true } : c));
        setDeck(matchedDeck);
        setPicked([]);
        if (matchedDeck.every((c) => c.matched)) {
          setWon(true);
          setBestState(setBest(`memory_${size}`, m, true));
          sfx.win();
        }
      } else {
        setTimeout(() => {
          setDeck((curr) => curr.map((c, i) => (i === a || i === b ? { ...c, flipped: false } : c)));
          setPicked([]);
        }, 620);
      }
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl font-bold">Memory Match</h1>
          <p className="text-xs text-zinc-500">Flip two cards to match every pair</p>
        </div>
        <button type="button" onClick={() => reset()} className="inline-flex items-center gap-1.5 rounded-full bg-[#18181b] px-4 py-1.5 text-xs font-bold text-white"><RotateCcw size={13} /> New</button>
      </div>

      <div className="flex items-center justify-between text-xs">
        <div className="flex gap-1.5">
          {[4, 6].map((n) => (
            <button key={n} type="button" onClick={() => reset(n)} className={`rounded-full px-3 py-1 font-semibold ${size === n ? 'bg-[#18181b] text-white' : 'border border-black/10 bg-white text-zinc-700'}`}>
              {n}×{n}
            </button>
          ))}
        </div>
        <div className="flex gap-2 font-mono-num">
          <span className="rounded-full bg-white px-3 py-1 font-bold border border-black/10">Moves: {moves}</span>
          {best > 0 && <span className="rounded-full bg-emerald-50 px-3 py-1 font-bold text-emerald-700">Best: {best}</span>}
        </div>
      </div>

      <div className={`grid gap-2 rounded-2xl bg-[#e6e3dc] p-3 ${size === 4 ? 'grid-cols-4' : 'grid-cols-6'}`}>
        {deck.map((c, idx) => (
          <button
            key={c.id}
            type="button"
            onClick={() => flip(idx)}
            className={`flex aspect-square items-center justify-center rounded-xl text-2xl transition-all duration-150 ${
              c.matched
                ? 'bg-emerald-100 ring-2 ring-emerald-400'
                : c.flipped
                  ? 'bg-white shadow-md'
                  : 'bg-[#18181b] text-transparent hover:bg-zinc-800 active:scale-95'
            } ${size === 6 ? 'text-lg sm:text-xl' : 'text-2xl sm:text-3xl'}`}
          >
            {c.flipped || c.matched ? c.sym : '?'}
          </button>
        ))}
      </div>

      {won && (
        <div className="rounded-xl bg-emerald-100 px-4 py-3 text-center text-sm font-bold text-emerald-900">
          Cleared in {moves} moves!
        </div>
      )}
    </div>
  );
}
