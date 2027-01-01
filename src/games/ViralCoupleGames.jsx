import React, { useEffect, useState } from 'react';
import { Check, Copy, Heart, MessageCircleHeart } from 'lucide-react';
import { sfx } from '../lib/sfx.js';
import { fireHearts } from '../lib/confetti.js';
import CustomPromptBox from '../components/CustomPromptBox.jsx';

// === 1. WHO IS MORE? (Viral TikTok / IG Couple Pointing Challenge!) ===
export function WhoIsMoreGame({ room, pid, send }) {
  const gs = room.gameState || {};
  const myVote = gs.votes?.[pid];
  const votes = Object.entries(gs.votes || {});
  const pct = gs.played > 0 ? Math.round((gs.matches / gs.played) * 100) : 0;
  const agreed = gs.phase === 'reveal' && votes.length >= 2 && votes.every(([, v]) => v === votes[0][1]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (agreed) {
      sfx.heart();
      fireHearts();
    }
  }, [agreed, gs.idx]);

  const shareScore = async () => {
    const txt = `We agreed ${gs.matches}/${gs.played} (${pct}%) on "Who Is More?" 💕 Play free: https://play.dahalsandesh.com.np/?cat=duel`;
    try {
      await navigator.clipboard.writeText(txt);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* ignore */ }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-gradient-to-r from-pink-600 via-rose-500 to-orange-500 px-5 py-4 text-center text-white shadow-md">
        <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest opacity-90">
          <Heart size={12} /> Who Is More? ({(gs.idx || 0) + 1}/{gs.total || 24})
        </div>
        <h2 className="font-display mt-1 text-2xl font-bold leading-snug sm:text-3xl">{gs.prompt}</h2>
        {gs.played > 0 && (
          <div className="mt-2 inline-flex items-center gap-2 rounded-full bg-black/25 px-3 py-1 text-[11px] font-bold">
            <span>Agreement: {gs.matches}/{gs.played} ({pct}%)</span>
            <button type="button" onClick={shareScore} className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[10px] font-black text-rose-600">
              {copied ? <Check size={10} /> : <Copy size={10} />}
              {copied ? 'Copied!' : 'Share'}
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        {room.players.filter((p) => p.connected).map((p) => {
          const picked = myVote === p.id;
          const pointedBy = gs.phase === 'reveal'
            ? votes.filter(([, target]) => target === p.id).map(([voter]) => room.players.find((x) => x.id === voter)?.avatar || '😀')
            : [];
          return (
            <button
              key={p.id}
              type="button"
              disabled={gs.phase === 'reveal'}
              onPointerDown={(e) => {
                if (gs.phase === 'reveal') return;
                e.preventDefault();
                sfx.move();
                send({ type: 'whois_vote', targetId: p.id });
              }}
              className={`flex min-h-[116px] touch-none select-none flex-col items-center justify-center rounded-2xl border-2 p-4 text-center transition active:scale-95 ${
                picked
                  ? 'border-rose-500 bg-rose-50 shadow-md'
                  : 'border-black/10 bg-white hover:border-rose-300'
              }`}
            >
              <div className="text-4xl">{p.avatar}</div>
              <div className="mt-1 text-sm font-black text-[#18181b]">{p.id === pid ? `ME (${p.name})` : p.name}</div>
              {gs.phase === 'reveal' && (
                <div className="mt-2 min-h-[20px] text-xs font-bold text-rose-600">
                  {pointedBy.length ? `Picked by ${pointedBy.join(' ')}` : '—'}
                </div>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-black/10 bg-white px-4 py-2.5 text-xs">
        <span className="font-bold">
          {gs.phase === 'reveal'
            ? (agreed ? '🎯 AGREED! Total sync (+25)!' : '⚡ DEBATE TIME! You disagreed!')
            : `${votes.length} pointed · Secret until both lock in!`}
        </span>
        <div className="flex items-center gap-1.5">
          {gs.phase === 'voting' && votes.length > 0 && (
            <button type="button" onClick={() => send({ type: 'whois_reveal' })} className="rounded-full border border-black/15 px-3 py-1.5 font-bold text-zinc-700">Reveal</button>
          )}
          {gs.phase === 'reveal' && (
            <button type="button" onClick={() => send({ type: 'whois_next' })} className="rounded-full bg-[#18181b] px-4 py-1.5 font-bold text-white">Next Prompt →</button>
          )}
        </div>
      </div>

      <CustomPromptBox game="whois" placeholder="e.g. Who finishes all the momo first?" send={send} />
    </div>
  );
}

// === 2. FINISH MY SENTENCE (Shareable Couple Card Game!) ===
export function FinishSentenceGame({ room, pid, send }) {
  const gs = room.gameState || {};
  const myAns = gs.answers?.[pid];
  const [text, setText] = useState('');
  const [copied, setCopied] = useState(false);

  const submit = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    sfx.move();
    send({ type: 'finish_submit', text: text.trim() });
    setText('');
  };

  const copyCard = async () => {
    const lines = Object.entries(gs.answers || {}).map(([id, ans]) => {
      const p = room.players.find((x) => x.id === id);
      return `${p?.avatar || '💕'} ${p?.name || 'Partner'}: "${ans}"`;
    });
    const out = `${gs.prompt}\n${lines.join('\n')}\n— Play free: https://play.dahalsandesh.com.np/?cat=duel`;
    try {
      await navigator.clipboard.writeText(out);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* ignore */ }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-3xl bg-[#141418] p-6 text-center text-white shadow-xl ring-2 ring-pink-500/40">
        <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-pink-400">
          <MessageCircleHeart size={13} /> Finish My Sentence · R{gs.round || 1}
        </div>
        <h2 className="font-display mt-2 text-2xl font-bold leading-snug text-amber-200 sm:text-3xl">{gs.prompt}</h2>

        {gs.phase === 'reveal' && (
          <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
            {Object.entries(gs.answers || {}).map(([id, ans]) => {
              const p = room.players.find((x) => x.id === id);
              return (
                <div key={id} className="rounded-2xl bg-white/10 p-4 text-left backdrop-blur">
                  <div className="text-[11px] font-bold text-pink-300">{p?.avatar} {p?.name || 'Partner'}</div>
                  <div className="mt-1 text-base font-bold text-white">“{ans}”</div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {gs.phase === 'writing' ? (
        myAns ? (
          <div className="space-y-2 rounded-2xl border border-black/10 bg-white p-4 text-center text-xs">
            <div className="font-bold text-emerald-700">✓ Locked in: “{myAns}”</div>
            <div className="text-zinc-500">Waiting for your partner to finish…</div>
            <button type="button" onClick={() => send({ type: 'finish_reveal' })} className="rounded-full border border-black/15 px-3 py-1 font-bold text-zinc-700">Reveal Now</button>
          </div>
        ) : (
          <form onSubmit={submit} className="flex gap-2 rounded-2xl border border-black/10 bg-white p-3">
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={70}
              placeholder="Finish the sentence…"
              className="h-11 min-w-0 flex-1 rounded-xl border border-black/15 px-3 text-base sm:text-sm"
            />
            <button type="submit" disabled={!text.trim()} className="rounded-xl bg-pink-600 px-5 text-xs font-bold text-white disabled:opacity-40">
              Lock
            </button>
          </form>
        )
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button type="button" onClick={copyCard} className="inline-flex items-center gap-1.5 rounded-full border border-black/15 bg-white px-4 py-2 text-xs font-bold text-[#18181b]">
            {copied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
            {copied ? 'Card Copied!' : 'Copy Card to Share'}
          </button>
          <button type="button" onClick={() => send({ type: 'finish_next' })} className="rounded-full bg-[#18181b] px-5 py-2 text-xs font-bold text-white">
            Next Prompt →
          </button>
        </div>
      )}

      <CustomPromptBox game="finish" placeholder="e.g. Our secret late-night snack spot is ___" send={send} />
    </div>
  );
}
