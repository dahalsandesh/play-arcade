import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Play, RotateCcw } from 'lucide-react';
import { getBest, setBest, tone, sfx } from '../lib/sfx.js';

const PADS = [
  { id: 0, label: 'C', freq: 261.63, idle: 'bg-emerald-500', active: 'bg-emerald-300 scale-95 ring-4 ring-emerald-200' },
  { id: 1, label: 'E', freq: 329.63, idle: 'bg-rose-500', active: 'bg-rose-300 scale-95 ring-4 ring-rose-200' },
  { id: 2, label: 'G', freq: 392.00, idle: 'bg-amber-400', active: 'bg-amber-200 scale-95 ring-4 ring-amber-100' },
  { id: 3, label: 'A', freq: 440.00, idle: 'bg-indigo-500', active: 'bg-indigo-300 scale-95 ring-4 ring-indigo-200' },
];

export default function GamePulse() {
  const [seq, setSeq] = useState([]);
  const [step, setStep] = useState(0);
  const [phase, setPhase] = useState('idle'); // idle | showing | input | lost
  const [lit, setLit] = useState(null);
  const [best, setBestState] = useState(() => getBest('pulse'));
  const timersRef = useRef([]);

  useEffect(() => {
    document.title = 'Pulse Memory — Play Arcade';
    return () => timersRef.current.forEach(clearTimeout);
  }, []);

  const flashPad = useCallback((id, ms = 320) => {
    setLit(id);
    tone(PADS[id].freq, ms - 40, 'triangle', 0.11);
    const t = setTimeout(() => setLit((curr) => (curr === id ? null : curr)), ms);
    timersRef.current.push(t);
  }, []);

  const playSeq = useCallback((list) => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
    setPhase('showing');
    const gap = Math.max(210, 560 - list.length * 26);
    list.forEach((padId, i) => {
      const t = setTimeout(() => flashPad(padId, gap - 90), 350 + i * gap);
      timersRef.current.push(t);
    });
    const end = setTimeout(() => { setPhase('input'); setStep(0); }, 350 + list.length * gap + 80);
    timersRef.current.push(end);
  }, [flashPad]);

  const start = () => {
    const first = [Math.floor(Math.random() * 4)];
    setSeq(first);
    setStep(0);
    playSeq(first);
  };

  const tap = (id) => {
    if (phase !== 'input') return;
    flashPad(id, 220);
    if (id !== seq[step]) {
      setPhase('lost');
      sfx.over();
      return;
    }
    if (step + 1 === seq.length) {
      setBestState(setBest('pulse', seq.length));
      const next = [...seq, Math.floor(Math.random() * 4)];
      setSeq(next);
      setPhase('showing');
      const t = setTimeout(() => playSeq(next), 520);
      timersRef.current.push(t);
    } else {
      setStep((s) => s + 1);
    }
  };

  return (
    <div className="mx-auto max-w-sm space-y-5 text-center">
      <div>
        <h1 className="font-display text-3xl font-bold">Pulse Memory</h1>
        <p className="text-xs text-zinc-500">Watch &amp; repeat the musical glow sequence</p>
      </div>

      <div className="flex justify-center gap-2 font-mono-num text-xs">
        <span className="rounded-full bg-[#18181b] px-4 py-1.5 font-bold text-white">Round {seq.length}</span>
        <span className="rounded-full border border-black/10 bg-white px-4 py-1.5 font-bold">Best {best}</span>
      </div>

      <div className={`retro-crt grid grid-cols-2 gap-3.5 rounded-3xl border-4 border-[#18181b] bg-[#0e1412] p-4 ${phase === 'lost' ? 'anim-shake' : ''}`}>
        {PADS.map((p) => (
          <button
            key={p.id}
            type="button"
            disabled={phase !== 'input'}
            onClick={() => tap(p.id)}
            className={`retro-brick aspect-square touch-manipulation select-none rounded-2xl transition-all duration-100 ${lit === p.id ? p.active : p.idle} ${phase === 'input' ? 'cursor-pointer opacity-100' : 'opacity-80'}`}
            aria-label={`Pad ${p.label}`}
          />
        ))}
      </div>

      {phase === 'idle' && (
        <button type="button" onClick={start} className="inline-flex items-center gap-2 rounded-full bg-orange-500 px-6 py-2.5 text-sm font-bold text-white shadow-md"><Play size={15} /> Start Game</button>
      )}
      {phase === 'showing' && <div className="text-xs font-bold uppercase tracking-widest text-zinc-500">Watch carefully…</div>}
      {phase === 'input' && <div className="text-xs font-bold uppercase tracking-widest text-emerald-700">Your turn ({step}/{seq.length})</div>}
      {phase === 'lost' && (
        <div className="space-y-2">
          <div className="rounded-xl bg-rose-100 px-4 py-2 text-sm font-bold text-rose-900">Wrong pad! Reached round {seq.length}.</div>
          <button type="button" onClick={start} className="inline-flex items-center gap-1.5 rounded-full bg-[#18181b] px-5 py-2 text-xs font-bold text-white"><RotateCcw size={13} /> Try Again</button>
        </div>
      )}
    </div>
  );
}
