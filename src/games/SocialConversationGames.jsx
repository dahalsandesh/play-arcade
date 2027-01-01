import React, { useEffect, useState } from 'react';
import { Bookmark, Check, Copy, Flame, Heart, MessageSquarePlus, Moon, RotateCcw, Sparkles } from 'lucide-react';
import { sfx } from '../lib/sfx.js';
import { fireConfetti, fireHearts } from '../lib/confetti.js';
import CustomPromptBox from '../components/CustomPromptBox.jsx';

// === 1. TRUTH OR DARE (Couples & Party + Spin the Bottle!) ===
export function TruthOrDareGame({ room, pid, send }) {
  const gs = room.gameState || {};
  const isTurn = gs.turnId === pid;
  const turnPlayer = room.players.find((p) => p.id === gs.turnId);
  const [spinning, setSpinning] = useState(false);
  const [copied, setCopied] = useState(false);

  const spinBottle = () => {
    setSpinning(true);
    sfx.wheelTick(2);
    setTimeout(() => sfx.wheelTick(5), 140);
    setTimeout(() => sfx.wheelTick(8), 280);
    setTimeout(() => {
      setSpinning(false);
      sfx.pop();
      send({ type: 'td_spin' });
    }, 520);
  };

  const shareCard = async () => {
    const out = `Truth or Dare (${gs.choice?.toUpperCase()}): "${gs.prompt}" — Play free: https://play.dahalsandesh.com.np/?cat=duel`;
    try { await navigator.clipboard.writeText(out); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* ignore */ }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-gradient-to-r from-rose-600 via-pink-600 to-purple-600 px-4 py-3 text-white shadow-sm">
        <div className="inline-flex items-center gap-2 text-sm font-bold">
          <Flame size={16} /> Truth or Dare
        </div>
        <div className="flex items-center gap-1.5">
          {['couples', 'party'].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => send({ type: 'td_mode', mode: m })}
              className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${gs.mode === m ? 'bg-white text-rose-700' : 'bg-white/20 text-white'}`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-black/10 bg-white px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2 font-bold">
          <span className="text-xl">{turnPlayer?.avatar || '🎯'}</span>
          <span>
            {isTurn ? 'YOUR TURN!' : `${turnPlayer?.name || 'Player'}’s turn`}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono-num text-[11px] font-semibold text-zinc-500">
            ✅ {gs.doneCount || 0} · 🐔 {gs.chickenCount || 0}
          </span>
          <button
            type="button"
            onClick={spinBottle}
            className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-3 py-1 text-[11px] font-black text-[#18181b] shadow-sm transition active:scale-95"
          >
            <span className={spinning ? 'inline-block animate-spin' : ''}>🍾</span> Spin
          </button>
        </div>
      </div>

      {gs.lastAction && (
        <div className="text-center text-xs font-bold text-rose-700">{gs.lastAction}</div>
      )}

      {gs.phase === 'pick' ? (
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => { sfx.pop(); send({ type: 'td_pick', choice: 'truth' }); }}
            className="flex min-h-[150px] flex-col items-center justify-center gap-2 rounded-3xl border-4 border-[#18181b] bg-white p-5 text-[#18181b] shadow-lg transition hover:-translate-y-0.5 hover:bg-sky-50 active:scale-95"
          >
            <span className="text-4xl">🤫</span>
            <span className="font-display text-2xl font-black">TRUTH</span>
            <span className="text-[11px] font-semibold text-zinc-500">+25 pts · Honest answer</span>
          </button>
          <button
            type="button"
            onClick={() => { sfx.airhorn(); send({ type: 'td_pick', choice: 'dare' }); }}
            className="flex min-h-[150px] flex-col items-center justify-center gap-2 rounded-3xl border-4 border-[#18181b] bg-gradient-to-br from-rose-500 to-orange-500 p-5 text-white shadow-lg transition hover:-translate-y-0.5 active:scale-95"
          >
            <span className="text-4xl">🔥</span>
            <span className="font-display text-2xl font-black">DARE</span>
            <span className="text-[11px] font-semibold text-white/90">+40 pts · Do it live!</span>
          </button>
        </div>
      ) : (
        <div className={`space-y-4 rounded-3xl border-4 border-[#18181b] p-6 text-center shadow-xl ${gs.choice === 'dare' ? 'bg-gradient-to-br from-rose-600 to-orange-500 text-white' : 'bg-[#141418] text-white'}`}>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-[10px] font-black uppercase tracking-widest">
            {gs.choice === 'dare' ? '🔥 DARE' : '🤫 TRUTH'} · {turnPlayer?.name}
          </div>
          <h2 className="font-display text-2xl font-bold leading-snug sm:text-3xl">{gs.prompt}</h2>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => { sfx.win(); fireConfetti(); send({ type: 'td_complete', done: true }); }}
              className="rounded-full bg-emerald-400 px-5 py-2.5 text-xs font-black text-[#18181b] shadow active:scale-95"
            >
              ✅ Did It! (+{gs.choice === 'dare' ? 40 : 25})
            </button>
            <button
              type="button"
              onClick={() => { sfx.miss(); send({ type: 'td_complete', done: false }); }}
              className="rounded-full bg-white/20 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/30 active:scale-95"
            >
              🐔 Chicken Out
            </button>
            <button
              type="button"
              onClick={shareCard}
              className="inline-flex items-center gap-1 rounded-full bg-black/30 px-3.5 py-2.5 text-xs font-bold text-white"
            >
              {copied ? <Check size={12} /> : <Copy size={12} />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>
      )}

      <CustomPromptBox game="truthdare" placeholder="Write your own custom Truth or Dare…" send={send} />
    </div>
  );
}

// === 2. DEEP TALKS (Late-Night Conversation Flip Deck!) ===
const DT_CATS = [
  ['romantic', '💕 Romantic'],
  ['deep', '🌙 Deep'],
  ['warmup', '☕ Warm-Up'],
  ['funny', '😂 Funny'],
];
const FAV_KEY = 'play_arcade_deeptalk_favs_v1';

export function DeepTalksGame({ room, send }) {
  const gs = room.gameState || {};
  const turnPlayer = room.players.find((p) => p.id === gs.turnId);
  const [favs, setFavs] = useState(() => {
    try { return JSON.parse(localStorage.getItem(FAV_KEY) || '[]'); } catch { return []; }
  });
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    try { localStorage.setItem(FAV_KEY, JSON.stringify(favs.slice(0, 40))); } catch { /* ignore */ }
  }, [favs]);

  const isFav = favs.includes(gs.prompt);
  const toggleFav = () => {
    if (!gs.prompt) return;
    sfx.heart();
    setFavs((prev) => (prev.includes(gs.prompt) ? prev.filter((x) => x !== gs.prompt) : [gs.prompt, ...prev]));
  };

  const copyPrompt = async () => {
    try { await navigator.clipboard.writeText(`🌙 Deep Talk: "${gs.prompt}"`); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch { /* ignore */ }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950 to-purple-900 px-4 py-3 text-white">
        <span className="inline-flex items-center gap-2 text-sm font-bold"><Moon size={16} className="text-amber-300" /> Deep Talks ({(gs.idx || 0) + 1}/{gs.total || 8})</span>
        <span className="text-[11px] font-semibold text-indigo-200">{turnPlayer?.avatar} {turnPlayer?.name || 'You'} answers first</span>
      </div>

      <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5">
        {DT_CATS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => { sfx.move(); send({ type: 'dt_cat', category: key }); }}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
              gs.category === key ? 'bg-[#18181b] text-white' : 'border border-black/10 bg-white text-zinc-700 hover:bg-zinc-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={() => { sfx.pop(); send({ type: 'dt_flip' }); }}
        className="group relative flex min-h-[220px] w-full flex-col items-center justify-center rounded-3xl border-2 border-indigo-400/30 bg-gradient-to-br from-[#0f172a] via-[#1e1b4b] to-[#312e81] p-7 text-center text-white shadow-2xl transition active:scale-[0.99]"
      >
        <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-pink-300">
          <Sparkles size={11} /> {gs.category || 'romantic'} card
        </div>
        <h2 className="font-display max-w-lg text-2xl font-bold leading-snug text-amber-100 sm:text-3xl">
          {gs.prompt}
        </h2>
        <div className="mt-4 text-[11px] font-semibold text-indigo-300">
          {gs.flipped ? '✨ Take your time — talk it out on live voice!' : 'Tap card to highlight · Turn on Live Voice for the best vibe'}
        </div>
      </button>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={toggleFav}
            className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-bold transition ${isFav ? 'border-pink-400 bg-pink-50 text-pink-700' : 'border-black/12 bg-white text-zinc-700'}`}
          >
            <Bookmark size={12} fill={isFav ? 'currentColor' : 'none'} /> {isFav ? 'Saved' : 'Save'}
          </button>
          <button
            type="button"
            onClick={() => { sfx.move(); send({ type: 'dt_pin' }); }}
            className="inline-flex items-center gap-1 rounded-full border border-black/12 bg-white px-3 py-1.5 text-xs font-bold text-zinc-700 hover:bg-zinc-50"
          >
            <MessageSquarePlus size={12} /> Pin to Chat
          </button>
          <button
            type="button"
            onClick={copyPrompt}
            className="inline-flex items-center gap-1 rounded-full border border-black/12 bg-white px-3 py-1.5 text-xs font-bold text-zinc-700"
          >
            {copied ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />} {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
        <button
          type="button"
          onClick={() => { sfx.swipe(); send({ type: 'dt_next' }); }}
          className="rounded-full bg-[#18181b] px-5 py-2 text-xs font-bold text-white"
        >
          Next Card →
        </button>
      </div>

      {favs.length > 0 && (
        <div className="rounded-2xl border border-black/10 bg-white p-3 text-[11px]">
          <div className="mb-1.5 font-bold uppercase tracking-wider text-zinc-400">❤️ Saved Questions ({favs.length})</div>
          <div className="max-h-28 space-y-1 overflow-y-auto text-zinc-700">
            {favs.map((f, i) => <div key={i} className="truncate">• {f}</div>)}
          </div>
        </div>
      )}

      <CustomPromptBox game="deeptalk" placeholder="Add a personal question for tonight…" send={send} />
    </div>
  );
}

// === 3. NEVER HAVE I EVER (5-Finger Couple & Party Classic!) ===
export function NeverHaveIEverGame({ room, pid, send }) {
  const gs = room.gameState || {};
  const myVote = gs.votes?.[pid];
  const votes = Object.entries(gs.votes || {});
  const haveList = votes.filter(([, v]) => v === 'have').map(([id]) => room.players.find((p) => p.id === id)).filter(Boolean);
  const neverList = votes.filter(([, v]) => v === 'never').map(([id]) => room.players.find((p) => p.id === id)).filter(Boolean);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-rose-500 px-4 py-3 text-white">
        <span className="inline-flex items-center gap-2 text-sm font-bold"><Heart size={15} /> Never Have I Ever ({(gs.idx || 0) + 1}/{gs.total || 12})</span>
        <div className="flex items-center gap-1.5">
          {['couples', 'party'].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => send({ type: 'never_mode', mode: m })}
              className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${gs.mode === m ? 'bg-white text-rose-600' : 'bg-white/20 text-white'}`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* 5-Finger Lives Strip */}
      <div className="flex flex-wrap gap-2">
        {room.players.filter((p) => p.connected).map((p) => {
          const fingers = gs.lives?.[p.id] ?? 5;
          return (
            <div key={p.id} className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-3 py-1 text-[11px] font-bold">
              <span>{p.avatar} {p.name}</span>
              <span className="font-mono-num text-amber-600">{'✋'.repeat(Math.max(0, fingers))}{fingers === 0 ? '💀' : ''}</span>
            </div>
          );
        })}
      </div>

      <div className="rounded-3xl bg-[#18181b] p-6 text-center text-white shadow-lg">
        <div className="text-[10px] font-bold uppercase tracking-widest text-amber-300">Be Honest!</div>
        <h2 className="font-display mt-2 text-2xl font-bold leading-snug sm:text-3xl">{gs.prompt}</h2>
      </div>

      {gs.phase === 'voting' ? (
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => { sfx.laugh(); fireHearts(); send({ type: 'never_vote', val: 'have' }); }}
            className={`min-h-[84px] rounded-2xl border-2 text-sm font-black transition active:scale-95 ${
              myVote === 'have' ? 'border-rose-500 bg-rose-50 text-rose-800' : 'border-black/10 bg-white text-[#18181b] hover:border-rose-300'
            }`}
          >
            🙋 I HAVE! <span className="block text-[10px] font-semibold text-zinc-500">(−1 finger)</span>
          </button>
          <button
            type="button"
            onClick={() => { sfx.move(); send({ type: 'never_vote', val: 'never' }); }}
            className={`min-h-[84px] rounded-2xl border-2 text-sm font-black transition active:scale-95 ${
              myVote === 'never' ? 'border-emerald-500 bg-emerald-50 text-emerald-800' : 'border-black/10 bg-white text-[#18181b] hover:border-emerald-300'
            }`}
          >
            😇 NEVER! <span className="block text-[10px] font-semibold text-zinc-500">(safe!)</span>
          </button>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-center">
            <div className="text-[11px] font-black uppercase text-rose-700">🙋 Guilties ({haveList.length})</div>
            <div className="mt-2 flex flex-wrap justify-center gap-1.5 text-xs font-bold text-rose-900">
              {haveList.length ? haveList.map((p) => <span key={p.id} className="rounded-full bg-white px-2.5 py-1">{p.avatar} {p.name}</span>) : 'Nobody! 😇'}
            </div>
          </div>
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-center">
            <div className="text-[11px] font-black uppercase text-emerald-700">😇 Saints ({neverList.length})</div>
            <div className="mt-2 flex flex-wrap justify-center gap-1.5 text-xs font-bold text-emerald-900">
              {neverList.length ? neverList.map((p) => <span key={p.id} className="rounded-full bg-white px-2.5 py-1">{p.avatar} {p.name}</span>) : 'Everyone did it! 😂'}
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <button type="button" onClick={() => send({ type: 'never_reset_lives' })} className="inline-flex items-center gap-1 rounded-full border border-black/12 bg-white px-3 py-1.5 font-semibold text-zinc-600">
          <RotateCcw size={12} /> Reset Fingers
        </button>
        <div className="flex gap-1.5">
          {gs.phase === 'voting' && votes.length > 0 && (
            <button type="button" onClick={() => send({ type: 'never_reveal' })} className="rounded-full border border-black/15 bg-white px-3 py-1.5 font-bold">Reveal</button>
          )}
          {gs.phase === 'reveal' && (
            <button type="button" onClick={() => send({ type: 'never_next' })} className="rounded-full bg-[#18181b] px-4 py-1.5 font-bold text-white">Next Card →</button>
          )}
        </div>
      </div>

      <CustomPromptBox game="never" placeholder="e.g. Never have I ever slept through an alarm…" send={send} />
    </div>
  );
}
