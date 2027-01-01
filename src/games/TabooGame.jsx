import React, { useEffect, useState } from 'react';
import { AlertOctagon, CheckCircle2, Mic, SkipForward } from 'lucide-react';
import { sfx } from '../lib/sfx.js';
import { fireConfetti } from '../lib/confetti.js';

/**
 * Taboo: Don't Say It! — Voice-first party hit.
 * Clue giver sees the secret word + 4 forbidden words (isolated server-side).
 * Everyone else guesses in Room Chat OR buzzes if the giver slips up on voice!
 */
export function TabooGame({ room, pid, tabooCard, send }) {
  const gs = room.gameState || {};
  const isGiver = gs.giverId === pid;
  const isHost = room.hostId === pid;
  const giver = room.players.find((p) => p.id === gs.giverId);
  const [secsLeft, setSecsLeft] = useState(60);
  const [guess, setGuess] = useState('');

  useEffect(() => {
    const id = setInterval(() => {
      if (gs.phase === 'playing' && gs.endsAt) {
        setSecsLeft(Math.max(0, Math.ceil((gs.endsAt - Date.now()) / 1000)));
      }
    }, 250);
    return () => clearInterval(id);
  }, [gs.phase, gs.endsAt]);

  useEffect(() => {
    if (gs.phase === 'reveal' && (gs.guessedBy || String(gs.lastResult || '').includes('Team got'))) {
      sfx.win();
      fireConfetti({ particleCount: 55 });
    } else if (gs.phase === 'reveal' && gs.buzzedBy) {
      sfx.airhorn();
    }
  }, [gs.phase, gs.guessedBy, gs.buzzedBy, gs.lastResult]);

  const sendGuess = (e) => {
    e.preventDefault();
    if (!guess.trim()) return;
    send({ type: 'chat', text: guess.trim() });
    setGuess('');
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1.5 rounded-2xl bg-[#18181b] px-4 py-3 text-white">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
          <span className="inline-flex items-center gap-1.5 text-rose-400">
            <Mic size={14} /> Don&apos;t Say It! · R{gs.round || 1}
          </span>
          <div className="flex items-center gap-2">
            {gs.cat && <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] text-amber-200">{gs.cat}</span>}
            {gs.phase === 'playing' && (
              <span className={`font-mono-num rounded-full px-2.5 py-0.5 text-[11px] font-black ${secsLeft <= 12 ? 'bg-rose-600 text-white' : 'bg-white/15 text-emerald-300'}`}>
                {secsLeft}s
              </span>
            )}
          </div>
        </div>
        {gs.phase === 'playing' && (
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
            <div className={`h-full rounded-full transition-all duration-200 ${secsLeft <= 12 ? 'bg-rose-500' : 'bg-emerald-400'}`} style={{ width: `${Math.min(100, (secsLeft / 60) * 100)}%` }} />
          </div>
        )}
      </div>

      {gs.phase === 'reveal' ? (
        <div className="space-y-3 rounded-3xl border-4 border-[#18181b] bg-white p-6 text-center shadow-lg">
          <div className="text-xs font-black uppercase tracking-widest text-rose-600">{gs.lastResult}</div>
          <div className="font-display text-4xl font-black text-[#18181b]">{gs.lastWord}</div>
          <button
            type="button"
            onClick={() => send({ type: 'taboo_next' })}
            className="rounded-full bg-[#18181b] px-6 py-2.5 text-xs font-bold text-white"
          >
            Next Card (Swap Speaker) →
          </button>
        </div>
      ) : isGiver && tabooCard ? (
        <div className="space-y-3">
          <div className="overflow-hidden rounded-3xl border-4 border-[#18181b] bg-white shadow-xl">
            <div className="bg-gradient-to-r from-rose-600 to-red-600 px-5 py-5 text-center text-white">
              <div className="text-[10px] font-black uppercase tracking-widest opacity-85">Describe This Word (Live Voice or Chat!)</div>
              <div className="font-display mt-1 text-4xl font-black tracking-wide">{tabooCard.word}</div>
            </div>
            <div className="p-5">
              <div className="mb-2 text-center text-[10px] font-black uppercase tracking-widest text-rose-600">🚫 Do NOT Say:</div>
              <div className="grid grid-cols-2 gap-2">
                {(tabooCard.banned || []).map((w) => (
                  <div key={w} className="rounded-xl bg-rose-50 px-3 py-2.5 text-center text-sm font-black text-rose-900 line-through decoration-rose-400">
                    {w}
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => { sfx.score(); send({ type: 'taboo_got_it' }); }}
              className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 py-3 text-xs font-black text-white shadow active:scale-95"
            >
              <CheckCircle2 size={15} /> They Guessed It!
            </button>
            <button
              type="button"
              onClick={() => { sfx.move(); send({ type: 'taboo_skip' }); }}
              className="inline-flex items-center justify-center gap-1.5 rounded-2xl border-2 border-[#18181b] bg-white py-3 text-xs font-black text-[#18181b] active:scale-95"
            >
              <SkipForward size={15} /> Skip Card
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="rounded-3xl border-4 border-[#18181b] bg-gradient-to-br from-zinc-900 to-rose-950 p-6 text-center text-white shadow-xl">
            <div className="text-4xl">{giver?.avatar || '🎙️'}</div>
            <h2 className="font-display mt-2 text-2xl font-bold">{giver?.name || 'Speaker'} is giving clues!</h2>
            <p className="mt-1 text-xs text-rose-200">
              Word length: <strong className="font-mono-num text-amber-300">{gs.wordLen || '?'} letters</strong> · Listen on Live Voice or guess in chat!
            </p>
          </div>

          <form onSubmit={sendGuess} className="flex gap-2">
            <input
              value={guess}
              onChange={(e) => setGuess(e.target.value)}
              placeholder="Type your guess fast…"
              className="h-11 min-w-0 flex-1 rounded-xl border border-black/15 bg-white px-4 text-base sm:text-sm"
            />
            <button type="submit" className="rounded-xl bg-[#18181b] px-5 text-xs font-bold text-white">Guess</button>
          </form>

          <button
            type="button"
            onClick={() => { sfx.airhorn(); send({ type: 'taboo_buzz' }); }}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-rose-600 py-3.5 text-sm font-black text-white shadow-md transition active:scale-95"
          >
            <AlertOctagon size={18} /> BUZZ! They Said a Forbidden Word!
          </button>

          {isHost && (
            <button type="button" onClick={() => send({ type: 'taboo_next' })} className="w-full rounded-xl border border-black/12 bg-white py-2 text-[11px] font-bold text-zinc-600">
              Force Next Card
            </button>
          )}
        </div>
      )}
    </div>
  );
}
