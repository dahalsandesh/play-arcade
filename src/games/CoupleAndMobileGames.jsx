import React, { useEffect, useState } from 'react';
import { Check, Copy, Heart, RotateCcw, Sparkles, Trophy, Zap } from 'lucide-react';
import { sfx } from '../lib/sfx.js';
import { fireHearts } from '../lib/confetti.js';
import CustomPromptBox from '../components/CustomPromptBox.jsx';

// === 1. WOULD YOU RATHER? (Couple & Friends Mode) ===
export function WouldYouRatherGame({ room, pid, send }) {
  const gs = room.gameState || {};
  const myVote = gs.votes?.[pid];
  const pair = gs.pair || ['Option A', 'Option B'];
  const votes = Object.entries(gs.votes || {});
  const pct = gs.played > 0 ? Math.round((gs.matches / gs.played) * 100) : 0;
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (gs.phase === 'reveal' && votes.length >= 2 && votes.every(([, v]) => v === votes[0][1])) {
      sfx.heart();
      fireHearts();
    }
  }, [gs.phase, gs.idx]);

  const shareScore = async () => {
    const txt = `We matched ${gs.matches}/${gs.played} (${pct}%) on Would You Rather! 💕 Play free: https://play.dahalsandesh.com.np/?cat=duel`;
    try { await navigator.clipboard.writeText(txt); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* ignore */ }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-gradient-to-r from-rose-600 to-pink-600 px-4 py-3 text-white">
        <div className="inline-flex items-center gap-2 text-sm font-bold">
          <Heart size={16} /> Would You Rather? ({gs.idx + 1}/{gs.total || 10})
        </div>
        <div className="flex items-center gap-1.5">
          {['couples', 'friends'].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => send({ type: 'wyr_mode', mode: m })}
              className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${gs.mode === m ? 'bg-white text-rose-700' : 'bg-white/20 text-white'}`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {gs.played > 0 && (
        <div className="flex items-center justify-between rounded-xl bg-rose-50 px-4 py-2 text-xs font-bold text-rose-800">
          <span>Compatibility / Match Rate</span>
          <div className="flex items-center gap-2">
            <span className="font-mono-num">{gs.matches}/{gs.played} ({pct}%)</span>
            <button type="button" onClick={shareScore} className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2.5 py-0.5 text-[10px] font-bold text-white">
              {copied ? <Check size={10} /> : <Copy size={10} />}
              {copied ? 'Copied!' : 'Share'}
            </button>
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {pair.map((label, idx) => {
          const picked = myVote === idx;
          const voters = gs.phase === 'reveal'
            ? votes.filter(([, v]) => v === idx).map(([id]) => room.players.find((p) => p.id === id)?.avatar || '😀')
            : [];
          return (
            <button
              key={idx}
              type="button"
              disabled={gs.phase === 'reveal'}
              onClick={() => { sfx.move(); send({ type: 'wyr_vote', choice: idx }); }}
              className={`min-h-[120px] select-none touch-manipulation rounded-2xl border-2 p-5 text-center text-sm font-bold transition active:scale-[0.98] sm:text-base ${
                picked
                  ? 'border-rose-500 bg-rose-50 text-rose-900 shadow-md'
                  : 'border-black/10 bg-white text-[#18181b] hover:border-rose-300'
              }`}
            >
              <div className="mb-1 text-[10px] font-black uppercase tracking-widest text-rose-500">Option {idx === 0 ? 'A' : 'B'}</div>
              <div>{label}</div>
              {gs.phase === 'reveal' && (
                <div className="mt-3 text-lg">{voters.length ? voters.join(' ') : '—'}</div>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-black/10 bg-white px-4 py-2.5 text-xs">
        <span className="font-semibold text-zinc-600">
          {gs.phase === 'reveal' ? 'Votes revealed!' : `${votes.length} voted · Waiting for everyone…`}
        </span>
        <div className="flex items-center gap-1.5">
          {gs.phase === 'voting' && votes.length > 0 && (
            <button type="button" onClick={() => send({ type: 'wyr_reveal' })} className="rounded-full border border-black/15 bg-zinc-50 px-3 py-1.5 font-bold text-zinc-700 hover:bg-zinc-100">
              Reveal Now
            </button>
          )}
          {gs.phase === 'reveal' && (
            <button type="button" onClick={() => send({ type: 'wyr_next' })} className="rounded-full bg-[#18181b] px-4 py-1.5 font-bold text-white">
              Next Dilemma →
            </button>
          )}
        </div>
      </div>

      <CustomPromptBox game="wyr" mode="pair" send={send} />
    </div>
  );
}

// === 2. KNOW ME BETTER (Couple & Bestie Quiz) ===
export function KnowMeGame({ room, pid, send }) {
  const gs = room.gameState || {};
  const isSubject = gs.subjectId === pid;
  const subjName = room.players.find((p) => p.id === gs.subjectId)?.name || 'Partner';
  const myGuess = gs.guesses?.[pid];
  const [copied, setCopied] = useState(false);
  const kmPct = gs.played > 0 ? Math.round((gs.matches / gs.played) * 100) : 0;

  useEffect(() => {
    if (gs.phase === 'reveal' && Object.values(gs.guesses || {}).some((v) => v === gs.secretChoice)) {
      sfx.heart();
      fireHearts();
    }
  }, [gs.phase, gs.idx]);

  const shareKm = async () => {
    const txt = `We scored ${gs.matches}/${gs.played} (${kmPct}%) on Know Me Better! 💘 Play free: https://play.dahalsandesh.com.np/?cat=duel`;
    try { await navigator.clipboard.writeText(txt); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* ignore */ }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-gradient-to-r from-fuchsia-600 to-purple-600 px-4 py-3 text-white">
        <div className="inline-flex items-center gap-2 text-sm font-bold">
          <Sparkles size={16} /> Know Me Better
        </div>
        <div className="flex items-center gap-1.5">
          <span className="font-mono-num rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold">
            Matches: {gs.matches || 0}/{gs.played || 0}
          </span>
          {gs.played > 0 && (
            <button type="button" onClick={shareKm} className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold text-purple-700">
              {copied ? <Check size={10} /> : <Copy size={10} />}
              {copied ? 'Copied' : 'Share'}
            </button>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-black/10 bg-white p-5 text-center shadow-sm">
        <div className="text-[11px] font-bold uppercase tracking-wider text-purple-600">
          {isSubject ? 'About YOU — pick your real answer' : `Guess ${subjName}’s answer!`}
        </div>
        <h2 className="font-display mt-1 text-xl font-bold text-[#18181b]">{gs.q}</h2>
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          {(gs.opts || []).map((opt, idx) => {
            const isSecret = gs.phase === 'reveal' && gs.secretChoice === idx;
            const isMine = (isSubject && gs.secretChoice === idx) || (!isSubject && myGuess === idx);
            const canTap = (isSubject && gs.phase === 'answering') || (!isSubject && gs.phase === 'guessing' && myGuess == null);
            return (
              <button
                key={idx}
                type="button"
                disabled={!canTap}
                onClick={() => {
                  sfx.move();
                  send({ type: isSubject ? 'knowme_pick' : 'knowme_guess', idx });
                }}
                className={`min-h-[60px] select-none touch-manipulation rounded-xl border-2 px-3 py-2 text-xs font-bold transition active:scale-95 sm:text-sm ${
                  isSecret
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                    : isMine
                      ? 'border-purple-500 bg-purple-50 text-purple-900'
                      : 'border-black/10 bg-zinc-50 text-[#18181b] hover:border-purple-300 disabled:opacity-65'
                }`}
              >
                {opt}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-zinc-500">
          {gs.phase === 'answering'
            ? (isSubject ? 'Tap your honest answer!' : `Waiting for ${subjName} to lock in…`)
            : gs.phase === 'guessing'
              ? (isSubject ? 'Your answer is locked! Waiting for guesses…' : 'Pick what you think they chose!')
              : 'Answer revealed!'}
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {gs.phase === 'answering' && (
            room.players.filter((p) => p.connected).length > 2 ? (
              room.players.filter((p) => p.connected).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => send({ type: 'knowme_swap', targetId: p.id })}
                  className={`rounded-full px-2.5 py-1 text-[10px] font-bold transition ${
                    gs.subjectId === p.id ? 'bg-purple-600 text-white' : 'border border-black/15 bg-white text-zinc-700'
                  }`}
                >
                  {p.avatar} {p.name}
                </button>
              ))
            ) : (
              <button type="button" onClick={() => send({ type: 'knowme_swap' })} className="rounded-full border border-black/15 bg-white px-3 py-1.5 font-bold text-zinc-700 hover:bg-zinc-100">
                Switch Person
              </button>
            )
          )}
          {gs.phase === 'reveal' && (
            <button type="button" onClick={() => send({ type: 'knowme_next' })} className="rounded-full bg-[#18181b] px-4 py-1.5 font-bold text-white">
              Swap Turns →
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// === 3. DOTS & BOXES (Classic 2P Tap Strategy) ===
export function DotsBoxesGame({ room, pid, send }) {
  const gs = room.gameState || {};
  const isTurn = gs.turn === pid && !gs.winnerName;
  const p1Name = room.players.find((p) => p.id === gs.p1)?.name || 'P1';
  const p2Name = room.players.find((p) => p.id === gs.p2)?.name || 'P2';
  const c1 = (gs.boxes || []).filter((b) => b === gs.p1).length;
  const c2 = (gs.boxes || []).filter((b) => b === gs.p2).length;
  const colorOf = (owner) => (owner === gs.p1 ? '#f97316' : '#3b82f6');

  const S = 78; // spacing
  const PAD = 30;
  const W = PAD * 2 + S * 3;
  const H = PAD * 2 + S * 3;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between rounded-2xl bg-[#18181b] px-4 py-3 text-xs font-bold text-white">
        <span className="text-orange-400">{p1Name}: {c1}</span>
        <span>{gs.winnerName ? `🏆 ${gs.winnerName} Wins!` : isTurn ? 'Your turn!' : 'Opponent’s turn…'}</span>
        <span className="text-sky-400">{p2Name}: {c2}</span>
      </div>

      <div className="flex justify-center rounded-2xl border border-black/10 bg-white p-3">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-[320px] select-none touch-manipulation">
          {/* Filled Boxes */}
          {[0, 1, 2].map((r) => [0, 1, 2].map((c) => {
            const owner = gs.boxes?.[r * 3 + c];
            if (!owner) return null;
            return (
              <rect
                key={`b-${r}-${c}`}
                x={PAD + c * S + 5} y={PAD + r * S + 5} width={S - 10} height={S - 10} rx={10}
                fill={colorOf(owner)} opacity="0.28"
              />
            );
          }))}

          {/* Horizontal Edges */}
          {[0, 1, 2, 3].map((r) => [0, 1, 2].map((c) => {
            const idx = r * 3 + c;
            const owner = gs.h?.[idx];
            return (
              <g key={`h-${idx}`} onClick={() => { if (isTurn && !owner) { sfx.move(); send({ type: 'dots_edge', dir: 'h', idx }); } }} className={isTurn && !owner ? 'cursor-pointer' : ''}>
                <line x1={PAD + c * S} y1={PAD + r * S} x2={PAD + (c + 1) * S} y2={PAD + r * S} stroke="transparent" strokeWidth={24} />
                <line x1={PAD + c * S} y1={PAD + r * S} x2={PAD + (c + 1) * S} y2={PAD + r * S} stroke={owner ? colorOf(owner) : '#e4e4e7'} strokeWidth={owner ? 9 : 5} strokeLinecap="round" />
              </g>
            );
          }))}

          {/* Vertical Edges */}
          {[0, 1, 2].map((r) => [0, 1, 2, 3].map((c) => {
            const idx = r * 4 + c;
            const owner = gs.v?.[idx];
            return (
              <g key={`v-${idx}`} onClick={() => { if (isTurn && !owner) { sfx.move(); send({ type: 'dots_edge', dir: 'v', idx }); } }} className={isTurn && !owner ? 'cursor-pointer' : ''}>
                <line x1={PAD + c * S} y1={PAD + r * S} x2={PAD + c * S} y2={PAD + (r + 1) * S} stroke="transparent" strokeWidth={24} />
                <line x1={PAD + c * S} y1={PAD + r * S} x2={PAD + c * S} y2={PAD + (r + 1) * S} stroke={owner ? colorOf(owner) : '#e4e4e7'} strokeWidth={owner ? 9 : 5} strokeLinecap="round" />
              </g>
            );
          }))}

          {/* Dots */}
          {[0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => (
            <circle key={`d-${r}-${c}`} cx={PAD + c * S} cy={PAD + r * S} r={7} fill="#18181b" />
          )))}
        </svg>
      </div>

      {gs.winnerName && (
        <button type="button" onClick={() => send({ type: 'dots_next' })} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 py-3 text-sm font-bold text-white">
          <RotateCcw size={15} /> Rematch
        </button>
      )}
    </div>
  );
}

// === 4. THUMB WAR (1v1 Mobile Speed Tap Battle!) ===
export function ThumbWarGame({ room, pid, send }) {
  const gs = room.gameState || {};
  const p1Name = room.players.find((p) => p.id === gs.p1)?.name || 'Player 1';
  const p2Name = room.players.find((p) => p.id === gs.p2)?.name || 'Waiting…';
  const pos = gs.pos ?? 50;
  const tap = (e) => {
    e.preventDefault();
    sfx.move();
    send({ type: 'tw_tap' });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-2xl bg-[#18181b] px-4 py-3 text-xs font-bold text-white">
        <span className="text-orange-400">{p1Name} ({gs.pins?.[gs.p1] || 0}/2)</span>
        <span>{gs.winnerName ? `🏆 ${gs.winnerName}!` : `Round ${gs.round || 1}`}</span>
        <span className="text-sky-400">{p2Name} ({gs.pins?.[gs.p2] || 0}/2)</span>
      </div>

      <div className="overflow-hidden rounded-2xl border-2 border-[#18181b] bg-zinc-200 p-1">
        <div className="relative flex h-12 overflow-hidden rounded-xl">
          <div className="h-full bg-gradient-to-r from-orange-500 to-amber-400 transition-all duration-75" style={{ width: `${pos}%` }} />
          <div className="h-full flex-1 bg-gradient-to-l from-blue-600 to-sky-400" />
          <div className="absolute bottom-0 top-0 flex w-6 -translate-x-1/2 items-center justify-center rounded-full border-2 border-white bg-[#18181b] text-xs font-bold text-white shadow" style={{ left: `${pos}%` }}>
            👍
          </div>
        </div>
      </div>

      {gs.phase === 'done' ? (
        <div className="space-y-3 rounded-2xl bg-amber-50 p-6 text-center">
          <Trophy size={36} className="mx-auto text-amber-500" />
          <div className="font-display text-2xl font-bold text-[#18181b]">{gs.winnerName} wins Thumb War!</div>
          <button type="button" onClick={() => send({ type: 'tw_next' })} className="rounded-full bg-[#18181b] px-6 py-2.5 text-xs font-bold text-white">
            Play Again
          </button>
        </div>
      ) : (
        <button
          type="button"
          onPointerDown={tap}
          className={`flex h-36 w-full select-none touch-none flex-col items-center justify-center rounded-3xl border-4 border-[#18181b] text-white shadow-lg transition active:scale-[0.96] ${
            pid === gs.p1 ? 'bg-orange-500' : 'bg-blue-600'
          }`}
        >
          <span className="text-4xl">👍</span>
          <span className="mt-1 font-display text-2xl font-black tracking-wide">MASH TAP!</span>
          <span className="text-[11px] font-bold opacity-90">{gs.lastPin || 'First to 2 pins wins!'}</span>
        </button>
      )}
    </div>
  );
}

// === 5. MOST LIKELY TO (Mobile Party Voting!) ===
export function MostLikelyGame({ room, pid, send }) {
  const gs = room.gameState || {};
  const myVote = gs.votes?.[pid];
  const votes = Object.values(gs.votes || {});
  const counts = {};
  for (const t of votes) counts[t] = (counts[t] || 0) + 1;
  const topEntry = gs.phase === 'reveal'
    ? Object.entries(counts).sort((a, b) => b[1] - a[1])[0]
    : null;
  const winnerPlayer = topEntry ? room.players.find((p) => p.id === topEntry[0]) : null;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-4 text-center text-white shadow-sm">
        <div className="text-[10px] font-bold uppercase tracking-widest opacity-85">Most Likely To</div>
        <h2 className="font-display mt-1 text-xl font-bold sm:text-2xl">{gs.prompt}</h2>
        {winnerPlayer && (
          <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1 text-xs font-black text-indigo-800 shadow">
            🏆 {winnerPlayer.avatar} {winnerPlayer.name} ({topEntry[1]} vote{topEntry[1] === 1 ? '' : 's'})
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {room.players.map((p) => {
          const picked = myVote === p.id;
          const vCount = counts[p.id] || 0;
          const pct = votes.length ? Math.round((vCount / votes.length) * 100) : 0;
          return (
            <button
              key={p.id}
              type="button"
              disabled={gs.phase === 'reveal'}
              onClick={() => { sfx.move(); send({ type: 'likely_vote', targetId: p.id }); }}
              className={`relative overflow-hidden rounded-2xl border-2 p-4 text-center transition active:scale-95 ${
                picked ? 'border-indigo-500 bg-indigo-50' : 'border-black/10 bg-white hover:border-indigo-300'
              }`}
            >
              {gs.phase === 'reveal' && (
                <div className="absolute inset-y-0 left-0 bg-indigo-200/50 transition-all" style={{ width: `${pct}%` }} />
              )}
              <div className="relative">
                <div className="text-3xl">{p.avatar}</div>
                <div className="mt-1 truncate text-xs font-bold text-[#18181b]">{p.name}</div>
                {gs.phase === 'reveal' && (
                  <div className="font-mono-num mt-0.5 text-[11px] font-black text-indigo-700">{vCount} vote{vCount === 1 ? '' : 's'} ({pct}%)</div>
                )}
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-zinc-500">{votes.length} voted</span>
        <div className="flex gap-2">
          {gs.phase === 'voting' && votes.length > 0 && (
            <button type="button" onClick={() => send({ type: 'likely_reveal' })} className="rounded-full border border-black/15 px-3 py-1.5 font-bold">Reveal Now</button>
          )}
          {gs.phase === 'reveal' && (
            <button type="button" onClick={() => send({ type: 'likely_next' })} className="rounded-full bg-[#18181b] px-4 py-1.5 font-bold text-white">Next Prompt →</button>
          )}
        </div>
      </div>

      <CustomPromptBox game="likely" placeholder="e.g. Most likely to push to main on Friday?" send={send} />
    </div>
  );
}

// === 6. NUMBER BLITZ (1 -> 16 Mobile Reflex Race!) ===
export function NumberBlitzGame({ room, pid, send }) {
  const gs = room.gameState || {};
  const myNext = (gs.progress?.[pid] || 0) + 1;
  const grid = gs.grid || [];
  const finishTime = gs.finishTimes?.[pid];
  const isHost = room.hostId === pid;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between rounded-2xl bg-[#18181b] px-4 py-3 text-white">
        <span className="inline-flex items-center gap-1.5 text-sm font-bold"><Zap size={15} className="text-amber-400" /> Number Blitz</span>
        <span className="font-mono-num rounded-full bg-amber-400 px-3 py-0.5 text-xs font-black text-[#18181b]">
          {finishTime ? `DONE ${(finishTime / 1000).toFixed(2)}s` : `TAP: ${myNext}`}
        </span>
      </div>

      <div className="grid grid-cols-4 gap-2">
        {grid.map((num) => {
          const done = num < myNext;
          return (
            <button
              key={num}
              type="button"
              disabled={done || Boolean(finishTime)}
              onPointerDown={(e) => {
                e.preventDefault();
                if (num === myNext) { sfx.move(); send({ type: 'nblitz_tap', num }); }
              }}
              className={`font-mono-num flex h-16 select-none touch-none items-center justify-center rounded-2xl border-2 text-2xl font-black transition active:scale-90 sm:h-20 ${
                done
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-400'
                  : 'border-[#18181b] bg-white text-[#18181b] shadow-sm active:bg-amber-300'
              }`}
            >
              {num}
            </button>
          );
        })}
      </div>

      <div className="space-y-1.5 rounded-xl border border-black/10 bg-white p-3 text-xs">
        {room.players.map((p) => {
          const prog = gs.progress?.[p.id] || 0;
          const ft = gs.finishTimes?.[p.id];
          return (
            <div key={p.id} className="flex items-center gap-2">
              <span className="w-20 truncate font-bold">{p.avatar} {p.name}</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-100">
                <div className="h-full rounded-full bg-amber-500 transition-all" style={{ width: `${(prog / 16) * 100}%` }} />
              </div>
              <span className="font-mono-num w-14 text-right text-[11px] font-bold">{ft ? `${(ft / 1000).toFixed(2)}s` : `${prog}/16`}</span>
            </div>
          );
        })}
      </div>

      {isHost && Object.keys(gs.finishTimes || {}).length > 0 && (
        <button type="button" onClick={() => send({ type: 'nblitz_next' })} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 py-2.5 text-xs font-bold text-white">
          <RotateCcw size={14} /> New Shuffle
        </button>
      )}
    </div>
  );
}
