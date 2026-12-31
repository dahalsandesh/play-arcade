import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { getBest, setBest, sfx } from '../lib/sfx.js';

const HOLES = 9;
const ROUND_SECS = 30;

export default function GameWhack() {
  const [phase, setPhase] = useState('ready'); // ready | playing | over
  const [score, setScore] = useState(0);
  const [best, setBestState] = useState(() => getBest('whack'));
  const [timeLeft, setTimeLeft] = useState(ROUND_SECS);
  const [combo, setCombo] = useState(0);
  const [active, setActive] = useState(Array(HOLES).fill(null)); // null | 'mole' | 'gold' | 'bomb'
  const [hitIdx, setHitIdx] = useState(null);
  const [popup, setPopup] = useState(null);
  const timeRef = useRef(ROUND_SECS);
  timeRef.current = timeLeft;

  useEffect(() => { document.title = 'Whack Retro — Play Arcade'; }, []);

  useEffect(() => {
    if (phase !== 'playing') return undefined;
    const t = setInterval(() => {
      setTimeLeft((s) => {
        if (s <= 1) {
          setPhase('over');
          setActive(Array(HOLES).fill(null));
          sfx.win();
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [phase]);

  // Spawn speed accelerates as timer counts down!
  useEffect(() => {
    if (phase !== 'playing') return undefined;
    const spawnMs = Math.max(380, 790 - (ROUND_SECS - timeLeft) * 14);
    const id = setTimeout(() => {
      const idx = Math.floor(Math.random() * HOLES);
      const r = Math.random();
      const kind = r < 0.16 ? 'bomb' : r < 0.3 ? 'gold' : 'mole';
      setActive((curr) => {
        const next = [...curr];
        next[idx] = kind;
        return next;
      });
      const stayMs = Math.max(540, 1080 - (ROUND_SECS - timeLeft) * 18);
      setTimeout(() => {
        setActive((curr) => {
          if (curr[idx] !== kind) return curr;
          const next = [...curr];
          next[idx] = null;
          return next;
        });
      }, stayMs);
    }, spawnMs);
    return () => clearTimeout(id);
  }, [phase, timeLeft, active]);

  const start = () => {
    setScore(0);
    setCombo(0);
    setTimeLeft(ROUND_SECS);
    setActive(Array(HOLES).fill(null));
    setPopup(null);
    setPhase('playing');
    sfx.levelUp();
  };

  const whack = (idx) => {
    if (phase !== 'playing') return;
    const kind = active[idx];
    if (!kind) { setCombo(0); return; }
    setActive((curr) => { const n = [...curr]; n[idx] = null; return n; });
    setHitIdx(idx);
    setTimeout(() => setHitIdx(null), 160);

    if (kind === 'bomb') {
      setScore((s) => Math.max(0, s - 5));
      setCombo(0);
      sfx.boom();
      setPopup({ id: Date.now(), text: 'BOOM! -5', color: 'text-rose-400' });
    } else {
      const nextCombo = combo + 1;
      setCombo(nextCombo);
      const pts = (kind === 'gold' ? 3 : 1) + (nextCombo >= 4 ? 1 : 0);
      setScore((s) => {
        const ns = s + pts;
        setBestState(setBest('whack', ns));
        return ns;
      });
      sfx.combo(nextCombo);
      setPopup({ id: Date.now(), text: kind === 'gold' ? `GOLD +${pts}!` : `+${pts}`, color: kind === 'gold' ? 'text-amber-300' : 'text-emerald-300' });
    }
    setTimeout(() => setPopup(null), 600);
  };

  return (
    <div className="mx-auto max-w-sm space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl font-bold">Whack Retro</h1>
          <p className="text-xs text-zinc-500">Speed climbs for 30s · Hit gold, dodge bombs!</p>
        </div>
        <button type="button" onClick={start} className="inline-flex items-center gap-1.5 rounded-full bg-[#18181b] px-4 py-1.5 text-xs font-bold text-white"><RotateCcw size={13} /> {phase === 'ready' ? 'Start' : 'Restart'}</button>
      </div>

      <div className="grid grid-cols-3 gap-2 text-center font-mono-num text-xs">
        <div className="rounded-xl bg-[#18181b] p-2 text-emerald-300"><div className="text-[9px] text-zinc-400">SCORE</div><div className="font-bold">{score}</div></div>
        <div className={`rounded-xl p-2 font-bold ${timeLeft <= 7 && phase === 'playing' ? 'bg-rose-500 text-white' : 'border border-black/10 bg-white'}`}><div className="text-[9px] opacity-70">TIME</div><div>{timeLeft}s</div></div>
        <div className="rounded-xl bg-[#18181b] p-2 text-amber-300"><div className="text-[9px] text-zinc-400">BEST</div><div className="font-bold">{best}</div></div>
      </div>

      <div className={`retro-crt relative grid grid-cols-3 gap-3 rounded-3xl border-4 border-[#18181b] bg-[#14251c] p-4 ${hitIdx !== null ? '' : ''}`}>
        {active.map((kind, idx) => (
          <button
            key={idx}
            type="button"
            onPointerDown={(e) => { e.preventDefault(); whack(idx); }}
            className="flex aspect-square touch-manipulation select-none items-center justify-center rounded-2xl border-2 border-emerald-950/60 bg-[#0b1510] shadow-inner transition active:scale-95"
            aria-label={`Hole ${idx + 1}`}
          >
            {kind === 'mole' && <span className="anim-spawn text-4xl sm:text-5xl">🐹</span>}
            {kind === 'gold' && <span className="anim-pop text-4xl drop-shadow-[0_0_12px_rgba(250,204,21,0.8)] sm:text-5xl">👑</span>}
            {kind === 'bomb' && <span className="anim-spawn text-4xl sm:text-5xl">💣</span>}
            {!kind && <span className="h-3 w-12 rounded-full bg-black/50" />}
          </button>
        ))}

        {popup && (
          <div key={popup.id} className={`anim-float font-mono-num pointer-events-none absolute left-1/2 top-1/2 z-20 rounded-md bg-black/85 px-3 py-1 text-xs font-extrabold ${popup.color}`}>
            {popup.text}
          </div>
        )}

        {phase === 'ready' && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/55 backdrop-blur-[1px]">
            <button type="button" onClick={start} className="rounded-full bg-amber-400 px-6 py-2.5 text-sm font-extrabold text-zinc-950 shadow-lg">START 30s BLITZ</button>
          </div>
        )}
        {phase === 'over' && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 bg-black/80 text-white">
            <div className="font-mono-num text-2xl font-extrabold text-emerald-400">TIME UP!</div>
            <div className="font-mono-num text-xs text-amber-300">SCORE {score} · BEST {best}</div>
            <button type="button" onClick={start} className="mt-2 rounded-full bg-amber-400 px-5 py-2 text-xs font-extrabold text-zinc-950">PLAY AGAIN</button>
          </div>
        )}
      </div>
      {combo >= 3 && phase === 'playing' && (
        <div className="text-center font-mono-num text-xs font-bold text-amber-600">🔥 {combo}× STREAK (+1 bonus per hit!)</div>
      )}
    </div>
  );
}
