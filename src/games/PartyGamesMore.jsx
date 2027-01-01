import React, { useEffect, useState } from 'react';
import { Crosshair, RotateCcw, Trophy } from 'lucide-react';
import { sfx } from '../lib/sfx.js';

const EMOJI_PALETTE = [
  '😀', '😂', '😱', '🔥', '❄️', '🌧️', '☀️', '🌙', '⭐', '⚡', '💥', '🎉',
  '🍕', '☕', '🎂', '🍦', '🍣', '🥟', '🏔️', '🏖️', '🚀', '✈️', '🚲', '🚗',
  '💻', '🐛', '🎮', '🎸', '🎬', '⚽', '🏆', '❤️', '👑', '🗺️', '⏰', '💡',
];

const STROOP_BTNS = [
  { name: 'RED', bg: 'bg-rose-500 text-white' },
  { name: 'BLUE', bg: 'bg-blue-500 text-white' },
  { name: 'GREEN', bg: 'bg-emerald-500 text-zinc-950' },
  { name: 'YELLOW', bg: 'bg-amber-400 text-zinc-950' },
];

// 1. EMOJI CODE (Emoji Charades with secret clue isolation!)
export function EmojiCodeGame({ room, pid, secretWord, send }) {
  const gs = room.gameState || {};
  const isGiver = gs.giverId === pid;
  const giver = room.players.find((p) => p.id === gs.giverId);

  return (
    <div className="space-y-4">
      <div className="retro-crt rounded-2xl border-4 border-[#18181b] bg-[#0f1714] p-5 text-center text-white">
        <div className="mb-2 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-emerald-400">
          <span>Emoji Code</span>
          <button type="button" onClick={() => send({ type: 'emoji_next' })} className="rounded-full bg-white/10 px-3 py-1 text-[10px] text-white hover:bg-white/20">Next Round</button>
        </div>

        {isGiver && gs.phase === 'guessing' && (
          <div className="mb-3 rounded-xl bg-amber-400/15 px-3 py-2 text-xs text-amber-200">
            Your secret phrase: <strong className="font-mono-num text-sm text-amber-300">{secretWord || '…'}</strong>
          </div>
        )}
        {!isGiver && gs.phase === 'guessing' && (
          <p className="mb-3 text-xs text-zinc-300">
            {giver?.avatar} <strong>{giver?.name || 'Host'}</strong> is sending clues — guess the phrase in <strong>Room Chat →</strong>
          </p>
        )}

        <div className="mx-auto flex min-h-[76px] max-w-md flex-wrap items-center justify-center gap-2 rounded-2xl bg-black/40 p-4 text-4xl">
          {(gs.clues || []).length > 0
            ? gs.clues.map((em, i) => <span key={i} className="anim-spawn">{em}</span>)
            : <span className="text-xs font-semibold text-zinc-500">{isGiver ? 'Tap emojis below to build your clue!' : 'Waiting for emojis…'}</span>}
        </div>

        <div className="mt-3 font-mono-num text-sm tracking-[0.22em] text-emerald-300">
          {gs.phase === 'reveal' ? `ANSWER: ${gs.lastWord}` : gs.wordHint || ''}
        </div>
      </div>

      {isGiver && gs.phase === 'guessing' && (
        <div className="space-y-2 rounded-2xl border border-black/10 bg-white p-3">
          <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-500">
            <span>Tap up to 6 emojis ({(gs.clues || []).length}/6)</span>
            <div className="flex gap-2">
              <button type="button" onClick={() => { sfx.pop(); send({ type: 'emoji_hint' }); }} className="text-amber-700 hover:underline">Hint (+1 Letter)</button>
              <button type="button" onClick={() => send({ type: 'emoji_clear' })} className="text-zinc-600 hover:underline">Clear</button>
              <button type="button" onClick={() => send({ type: 'emoji_reveal' })} className="text-rose-600 hover:underline">Give up</button>
            </div>
          </div>
          <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-9">
            {EMOJI_PALETTE.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => { sfx.move(); send({ type: 'emoji_clue', emoji: em }); }}
                className="flex h-10 touch-manipulation items-center justify-center rounded-xl bg-zinc-100 text-xl hover:bg-amber-100 active:scale-95"
              >
                {em}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// 2. HIGHER OR LOWER (Simultaneous Streak Card Duel!)
export function HighLowGame({ room, pid, send }) {
  const gs = room.gameState || {};
  const card = gs.card || { label: '7', suit: '♠' };
  const isRed = card.suit === '♥' || card.suit === '♦';
  const myBet = gs.bets?.[pid];
  const myStreak = gs.streaks?.[pid] || 0;
  const pickedCount = Object.keys(gs.bets || {}).length;
  const onlineCount = room.players.filter((p) => p.connected).length;
  const isHost = room.hostId === pid;

  return (
    <div className="space-y-4">
      <div className="retro-crt rounded-2xl border-4 border-[#18181b] bg-[#0e1914] p-6 text-center text-white">
        <div className="mb-3 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-emerald-400">
          <span>Higher or Lower · Round {gs.round || 1}</span>
          <span className="font-mono-num text-amber-300">{myStreak >= 3 ? `🔥 ON FIRE (${myStreak})` : `Streak: ${myStreak}`}</span>
        </div>

        <div className="flex items-center justify-center gap-4">
          {gs.prevCard && (
            <div className="flex h-28 w-20 flex-col items-center justify-center rounded-xl border border-white/15 bg-white/10 font-display text-2xl font-bold opacity-55">
              <span>{gs.prevCard.label}</span>
              <span>{gs.prevCard.suit}</span>
            </div>
          )}
          <div className={`anim-pop flex h-36 w-24 flex-col items-center justify-center rounded-2xl border-2 border-white/20 bg-white font-display text-4xl font-extrabold shadow-xl ${isRed ? 'text-rose-500' : 'text-zinc-900'}`}>
            <span>{card.label}</span>
            <span className="text-2xl">{card.suit}</span>
          </div>
        </div>

        <div className="mt-4 font-mono-num text-xs text-emerald-200">{gs.lastNote}</div>
        <div className="mt-2 flex items-center justify-center gap-2 text-[11px] text-zinc-400">
          <span>{pickedCount}/{onlineCount} locked in</span>
          {isHost && pickedCount > 0 && pickedCount < onlineCount && (
            <button type="button" onClick={() => send({ type: 'hl_force_flip' })} className="rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[10px] font-bold text-amber-300 hover:bg-amber-400/30">
              Flip now
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onPointerDown={(e) => { e.preventDefault(); sfx.rotate(); send({ type: 'hl_bet', pick: 'higher' }); }}
          className={`flex h-16 touch-none select-none items-center justify-center rounded-2xl text-base font-extrabold transition active:scale-95 ${
            myBet === 'higher' ? 'bg-emerald-500 text-zinc-950 ring-4 ring-emerald-200' : 'bg-[#18181b] text-emerald-300'
          }`}
        >
          ▲ HIGHER
        </button>
        <button
          type="button"
          onPointerDown={(e) => { e.preventDefault(); sfx.rotate(); send({ type: 'hl_bet', pick: 'lower' }); }}
          className={`flex h-16 touch-none select-none items-center justify-center rounded-2xl text-base font-extrabold transition active:scale-95 ${
            myBet === 'lower' ? 'bg-rose-500 text-white ring-4 ring-rose-200' : 'bg-[#18181b] text-rose-400'
          }`}
        >
          ▼ LOWER
        </button>
      </div>
    </div>
  );
}

// 3. COLOR TRAP (Stroop Sprint!)
export function StroopGame({ room, pid, send }) {
  const gs = room.gameState || {};
  const myAns = gs.answered?.[pid];

  return (
    <div className="space-y-4">
      <div className="retro-crt rounded-2xl border-4 border-[#18181b] bg-[#0b1014] p-6 text-center text-white">
        <div className="mb-2 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-amber-300">
          <span>Color Trap · {gs.round || 1}/{gs.maxRounds || 10}</span>
          <button type="button" onClick={() => send({ type: 'stroop_next' })} className="rounded-full bg-white/10 px-3 py-1 text-[10px] text-white">Restart</button>
        </div>
        <p className="text-xs text-zinc-400">
          {gs.mode === 'word'
            ? <span className="rounded-full bg-amber-400 px-3 py-0.5 font-black text-[#18181b]">⚠️ TWIST: Tap the WORD, not the ink!</span>
            : <>Tap the <strong className="text-white">INK COLOR</strong> — NOT the word!</>}
        </p>

        {gs.phase === 'done' ? (
          <div className="py-8 space-y-2">
            <Trophy className="mx-auto text-amber-300" size={32} />
            <div className="font-display text-2xl font-bold text-emerald-300">Sprint Complete!</div>
            <div className="text-xs text-zinc-300">Last winner: {gs.winnerName}</div>
          </div>
        ) : (
          <div className="py-8">
            <div className="font-display text-5xl font-black tracking-wider sm:text-6xl" style={{ color: gs.inkHex || '#ef4444' }}>
              {gs.word || 'BLUE'}
            </div>
            {gs.winnerName && (
              <div className="mt-2 font-mono-num text-xs font-bold text-amber-300">{gs.winnerName}</div>
            )}
            {myAns && (
              <div className={`mt-3 font-mono-num text-xs font-bold ${myAns === 'ok' ? 'text-emerald-400' : 'text-rose-400'}`}>
                {myAns === 'ok' ? '✓ Fast hit!' : '✗ Wrong color (-5)'}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        {STROOP_BTNS.map((b) => (
          <button
            key={b.name}
            type="button"
            disabled={Boolean(myAns) || gs.phase === 'done'}
            onPointerDown={(e) => { e.preventDefault(); if (!myAns && gs.phase !== 'done') { sfx.move(); send({ type: 'stroop_pick', color: b.name }); } }}
            className={`h-16 touch-none select-none rounded-2xl text-sm font-black tracking-widest shadow-md transition active:scale-95 disabled:opacity-45 ${b.bg}`}
          >
            {b.name}
          </button>
        ))}
      </div>
    </div>
  );
}

// 4. TARGET BLITZ (Shared Real-Time Aim Race!)
export function TargetBlitzGame({ room, pid, send }) {
  const gs = room.gameState || {};
  const myPts = gs.scores?.[pid] || 0;
  const hitColor = gs.kind === 'bolt' ? 'bg-cyan-400 ring-white' : gs.kind === 'gold' ? 'bg-amber-400 ring-amber-200' : gs.kind === 'bomb' ? 'bg-rose-600 ring-rose-300' : 'bg-emerald-400 ring-emerald-200';

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between rounded-2xl bg-[#18181b] px-4 py-2.5 text-xs text-white">
        <span className="inline-flex items-center gap-1.5 font-bold text-amber-300"><Crosshair size={14} /> Target Blitz · First to 120 pts</span>
        <div className="flex items-center gap-3 font-mono-num">
          <span>You: <strong>{myPts}</strong></span>
          <button type="button" onClick={() => send({ type: 'target_next' })} className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px]">Restart</button>
        </div>
      </div>

      <div className="retro-crt relative aspect-[4/3] w-full overflow-hidden rounded-2xl border-4 border-[#18181b] bg-[#0b1311]">
        {gs.lastHit && !gs.winnerName && (
          <div className="pointer-events-none absolute left-3 top-2 z-10 font-mono-num text-[11px] font-bold text-emerald-300">
            Last: {gs.lastHit}
          </div>
        )}
        {gs.winnerName ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-white">
            <Trophy className="text-amber-300" size={34} />
            <div className="font-display text-2xl font-bold text-emerald-300">{gs.winnerName} Wins!</div>
            <button type="button" onClick={() => send({ type: 'target_next' })} className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-5 py-2 text-xs font-extrabold text-zinc-950"><RotateCcw size={13} /> Play Again</button>
          </div>
        ) : (
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              if (gs.kind === 'bomb') sfx.boom(); else sfx.brickHit(gs.kind === 'gold' ? 6 : 2);
              send({ type: 'target_hit', id: gs.id });
            }}
            style={{ left: `${gs.x || 50}%`, top: `${gs.y || 50}%` }}
            className={`anim-pop absolute flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 touch-manipulation items-center justify-center rounded-full text-xl font-black text-zinc-950 shadow-xl ring-4 transition active:scale-90 ${hitColor}`}
            aria-label="Hit target"
          >
            {gs.kind === 'bolt' ? '⚡' : gs.kind === 'bomb' ? '💣' : gs.kind === 'gold' ? '★' : '◎'}
          </button>
        )}
      </div>
      <p className="text-center text-[11px] text-zinc-500">Bolt ⚡ = +30 · Gold ★ = +20 · Green ◎ = +10 · Avoid 💣 (−10)!</p>
    </div>
  );
}

// 5. MEMORY DUEL (Shared 4×4 Live Pair Race!)
export function MemoryDuelGame({ room, send }) {
  const gs = room.gameState || {};
  const cards = gs.cards || [];
  const [picked, setPicked] = useState([]);

  useEffect(() => { setPicked([]); }, [gs.round, cards.length]);

  const flip = (idx) => {
    const c = cards[idx];
    if (!c || c.matchedBy || picked.includes(idx) || picked.length >= 2) return;
    sfx.rotate();
    const next = [...picked, idx];
    setPicked(next);
    if (next.length === 2) {
      const [a, b] = next;
      if (cards[a]?.sym === cards[b]?.sym) {
        sfx.combo(2);
        send({ type: 'mduel_claim', a, b });
        setTimeout(() => setPicked([]), 240);
      } else {
        sfx.miss();
        setTimeout(() => setPicked([]), 460);
      }
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between rounded-2xl bg-[#18181b] px-4 py-2.5 text-xs text-white">
        <span className="font-bold text-emerald-300">Memory Duel · Live Pair Race</span>
        <button type="button" onClick={() => send({ type: 'mduel_next' })} className="rounded-full bg-white/10 px-3 py-1 text-[10px]">New Board</button>
      </div>

      <div className="retro-crt grid grid-cols-4 gap-2 rounded-2xl border-4 border-[#18181b] bg-[#101815] p-3">
        {cards.map((c, idx) => {
          const open = Boolean(c.matchedBy) || picked.includes(idx);
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => flip(idx)}
              style={c.matchedBy && c.color ? { borderColor: c.color } : undefined}
              className={`flex aspect-square touch-manipulation flex-col items-center justify-center rounded-xl text-2xl transition sm:text-3xl ${
                c.matchedBy
                  ? 'border-2 bg-emerald-100/95'
                  : open
                    ? 'anim-card-flip bg-white shadow-md'
                    : 'retro-brick bg-[#24382d] text-emerald-400/50 active:scale-95'
              }`}
            >
              <span>{open ? c.sym : '◆'}</span>
              {c.matchedBy && <span className="mt-0.5 max-w-full truncate px-1 text-[8px] font-bold text-zinc-700">{c.matchedBy}</span>}
            </button>
          );
        })}
      </div>

      {gs.winnerName && (
        <div className="rounded-xl bg-emerald-100 px-4 py-2.5 text-center text-sm font-bold text-emerald-900">
          🏆 {gs.winnerName} won Memory Duel!
        </div>
      )}
    </div>
  );
}
