import React, { useEffect, useState } from 'react';
import { RotateCcw, Zap } from 'lucide-react';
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
  const [blitz, setBlitz] = useState(false);
  const [timeLeft, setTimeLeft] = useState(45);
  const [deck, setDeck] = useState(() => makeDeck(8));
  const [picked, setPicked] = useState([]);
  const [mismatch, setMismatch] = useState([]);
  const [justMatched, setJustMatched] = useState([]);
  const [streak, setStreak] = useState(0);
  const [moves, setMoves] = useState(0);
  const [won, setWon] = useState(false);
  const [lost, setLost] = useState(false);
  const [popup, setPopup] = useState(null);
  const [best, setBestState] = useState(() => getBest('memory_4'));

  useEffect(() => { document.title = 'Memory Match — Play Arcade'; }, []);
  useEffect(() => { setBestState(getBest(`memory_${size}`)); }, [size]);

  useEffect(() => {
    if (!blitz || won || lost || moves === 0) return undefined;
    const id = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          setLost(true);
          sfx.over();
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [blitz, won, lost, moves]);

  const reset = (nextSize = size, nextBlitz = blitz) => {
    setSize(nextSize);
    setBlitz(nextBlitz);
    setTimeLeft(nextSize === 4 ? 38 : 75);
    setDeck(makeDeck((nextSize * nextSize) / 2));
    setPicked([]);
    setMismatch([]);
    setJustMatched([]);
    setStreak(0);
    setMoves(0);
    setWon(false);
    setLost(false);
    setPopup(null);
  };

  const flip = (idx) => {
    if (won || lost || picked.length === 2 || deck[idx].flipped || deck[idx].matched) return;
    sfx.rotate();
    const next = deck.map((c, i) => (i === idx ? { ...c, flipped: true } : c));
    const nextPicked = [...picked, idx];
    setDeck(next);
    setPicked(nextPicked);

    if (nextPicked.length === 2) {
      const m = moves + 1;
      setMoves(m);
      const [a, b] = nextPicked;
      if (next[a].sym === next[b].sym) {
        const nextStreak = streak + 1;
        setStreak(nextStreak);
        sfx.combo(nextStreak);
        setJustMatched([a, b]);
        setPopup({ id: Date.now(), text: nextStreak > 1 ? `${nextStreak}× COMBO!${blitz ? ' +4s' : ''}` : blitz ? 'MATCH! +4s' : 'MATCH!' });
        setTimeout(() => setPopup(null), 750);
        if (blitz) setTimeLeft((t) => t + 4);
        const matchedDeck = next.map((c, i) => (i === a || i === b ? { ...c, matched: true } : c));
        setDeck(matchedDeck);
        setPicked([]);
        setTimeout(() => setJustMatched([]), 320);
        if (matchedDeck.every((c) => c.matched)) {
          setWon(true);
          setBestState(setBest(`memory_${size}`, m, true));
          sfx.win();
        }
      } else {
        setStreak(0);
        setMismatch([a, b]);
        sfx.miss();
        const flipBackMs = blitz ? 380 : 580; // Blitz flips back faster!
        setTimeout(() => {
          setDeck((curr) => curr.map((c, i) => (i === a || i === b ? { ...c, flipped: false } : c)));
          setPicked([]);
          setMismatch([]);
        }, flipBackMs);
      }
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl font-bold">Memory Match</h1>
          <p className="text-xs text-zinc-500">Chain matches for combo audio · Blitz adds timer</p>
        </div>
        <button type="button" onClick={() => reset()} className="inline-flex items-center gap-1.5 rounded-full bg-[#18181b] px-4 py-1.5 text-xs font-bold text-white"><RotateCcw size={13} /> New</button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex gap-1.5">
          {[4, 6].map((n) => (
            <button key={n} type="button" onClick={() => reset(n, blitz)} className={`rounded-full px-3 py-1 font-semibold ${size === n ? 'bg-[#18181b] text-white' : 'border border-black/10 bg-white text-zinc-700'}`}>
              {n}×{n}
            </button>
          ))}
          <button type="button" onClick={() => reset(size, !blitz)} className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-bold ${blitz ? 'bg-amber-400 text-zinc-950' : 'border border-black/10 bg-white text-zinc-700'}`}>
            <Zap size={12} /> Blitz
          </button>
        </div>
        <div className="flex gap-2 font-mono-num">
          {blitz && <span className={`rounded-full px-3 py-1 font-bold ${timeLeft <= 10 ? 'bg-rose-500 text-white' : 'bg-[#18181b] text-emerald-300'}`}>{timeLeft}s</span>}
          <span className="rounded-full border border-black/10 bg-white px-3 py-1 font-bold">Moves: {moves}</span>
          {best > 0 && <span className="rounded-full bg-emerald-50 px-3 py-1 font-bold text-emerald-700">Best: {best}</span>}
        </div>
      </div>

      <div className={`retro-crt relative grid gap-2 rounded-2xl border-4 border-[#18181b] bg-[#121a16] p-3 ${size === 4 ? 'grid-cols-4' : 'grid-cols-6'}`}>
        {deck.map((c, idx) => {
          const isBad = mismatch.includes(idx);
          const isHit = justMatched.includes(idx);
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => flip(idx)}
              className={`flex aspect-square items-center justify-center rounded-xl transition-colors duration-150 ${
                c.matched
                  ? `retro-brick bg-emerald-300/95 ring-2 ring-emerald-200 ${isHit ? 'anim-pop' : ''}`
                  : c.flipped
                    ? `bg-white shadow-md ${isBad ? 'anim-card-shake bg-rose-100 ring-2 ring-rose-400' : 'anim-card-flip'}`
                    : 'retro-brick bg-[#24382d] text-emerald-400/50 hover:bg-[#2d4638] active:scale-95'
              } ${size === 6 ? 'text-lg sm:text-xl' : 'text-2xl sm:text-3xl'}`}
            >
              {c.flipped || c.matched ? c.sym : '◆'}
            </button>
          );
        })}

        {popup && (
          <div key={popup.id} className="anim-float font-mono-num pointer-events-none absolute left-1/2 top-1/2 z-20 whitespace-nowrap rounded-md bg-black/85 px-3 py-1 text-xs font-extrabold tracking-widest text-amber-300">
            {popup.text}
          </div>
        )}
      </div>

      {won && (
        <div className="rounded-xl bg-emerald-100 px-4 py-3 text-center text-sm font-bold text-emerald-900">
          Cleared in {moves} moves!{blitz ? ` (${timeLeft}s left!)` : ''}
        </div>
      )}
      {lost && (
        <div className="rounded-xl bg-rose-100 px-4 py-3 text-center text-sm font-bold text-rose-900">
          Time&apos;s up! Tap New to beat the Blitz clock.
        </div>
      )}
    </div>
  );
}
