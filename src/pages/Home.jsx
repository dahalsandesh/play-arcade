import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Plus, Trophy, Users } from 'lucide-react';
import { getBest } from '../lib/sfx.js';
import { randomRoomCode } from '../lib/profile.js';

const SOLO_GAMES = [
  { to: '/block-drop', title: 'Block Drop', tag: 'Retro CRT · Arcade', color: 'bg-[#18181b] text-emerald-300', badge: 'DROP', desc: '90s brick stacker with CRT scanlines, swipe drag, 7-bag pieces & escalating speed.', bestKey: 'blockdrop', bestLabel: (v) => (v ? `Best: ${v.toLocaleString()}` : 'CRT') },
  { to: '/brick-breaker', title: 'Brick Breaker', tag: 'Retro CRT · Arcade', color: 'bg-rose-600', badge: 'BRK', desc: 'Classic 80s breakout with touch drag, power-ups, combo audio & faster waves.', bestKey: 'breaker', bestLabel: (v) => (v ? `Best: ${v.toLocaleString()}` : 'CRT') },
  { to: '/space-defender', title: 'Space Defender', tag: 'Retro CRT · Shooter', color: 'bg-emerald-700', badge: 'UFO', desc: '1978 pixel invaders with bunkers, auto-fire toggle, bonus UFO & accelerating march.', bestKey: 'defender', bestLabel: (v) => (v ? `Best: ${v.toLocaleString()}` : 'CRT') },
  { to: '/retro-pong', title: 'Retro Pong', tag: 'Retro CRT · 1P/2P', color: 'bg-emerald-950 text-emerald-300', badge: 'PONG', desc: '1972 phosphor CRT ping duel vs AI or 2P split-screen touch. Rally speeds up!', bestKey: 'pong_rally', bestLabel: (v) => (v ? `Rally: ${v}` : '1P / 2P') },
  { to: '/snake', title: 'Snake Turbo', tag: 'Retro CRT · Reflex', color: 'bg-indigo-600', badge: 'SNAKE', desc: 'Phosphor CRT snake with swipe steering, spark bursts & climbing speed levels.', bestKey: 'snake', bestLabel: (v) => (v ? `Best: ${v}` : 'CRT') },
  { to: '/2048', title: '2048 Classic', tag: 'Retro CRT · Puzzle', color: 'bg-orange-500', badge: '2048', desc: 'Pop & swipe animations, CRT palette toggle, Undo & escalating merge sounds.', bestKey: '2048', bestLabel: (v) => (v ? `Best: ${v.toLocaleString()}` : 'Play') },
  { to: '/bagchal', title: 'Bagchal (बाघचाल)', tag: 'Strategy · 1P/2P', color: 'bg-amber-600', badge: '🐯', desc: 'Traditional Nepal 5×5 Tigers & Goats vs Minimax AI, Undo & 2P local.', bestKey: 'bagchal', bestLabel: () => 'AI + 2P' },
  { to: '/connect-four', title: 'Connect Four', tag: 'Retro CRT · 1P/2P', color: 'bg-blue-700', badge: 'C4', desc: 'Gravity disc duel with bounce drop, Minimax AI (Easy/Med/Hard) & 2P local.', bestKey: 'c4', bestLabel: () => 'AI + 2P' },
  { to: '/pulse-memory', title: 'Pulse Memory', tag: 'Retro CRT · Audio', color: 'bg-violet-600', badge: '♪', desc: 'Glowing 80s pentatonic sequence game that speeds up every round.', bestKey: 'pulse', bestLabel: (v) => (v ? `Best: R${v}` : 'Play') },
  { to: '/minesweeper', title: 'Minesweeper Pro', tag: 'Retro · Logic', color: 'bg-emerald-500', badge: 'MINE', desc: '3D beveled classic tiles, safe first click, 3 sizes & mobile Flag toggle.', bestKey: 'mine_easy', bestLabel: (v) => (v ? `Easy: ${v}s` : 'Play') },
  { to: '/memory', title: 'Memory Match', tag: 'Retro CRT · Speed', color: 'bg-rose-500', badge: 'FLIP', desc: 'Flip animations, combo audio streaks & optional Blitz countdown timer.', bestKey: 'memory_4', bestLabel: (v) => (v ? `4×4: ${v}m` : 'Play') },
  { to: '/wordle', title: 'Wordle Lite', tag: 'Word · Daily', color: 'bg-teal-600', badge: 'WORD', desc: 'Daily #N & Unlimited 5-letter words with shareable emoji grid.', bestKey: 'wordle_streak', bestLabel: (v) => (v ? `Streak: ${v}` : 'Play') },
];

export default function Home() {
  const nav = useNavigate();
  const [joinCode, setJoinCode] = useState('');

  useEffect(() => {
    document.title = 'Play Arcade — Multiplayer Office Rooms & Classic Browser Games';
  }, []);

  const createRoom = () => nav(`/room/${randomRoomCode()}`);
  const joinRoom = (e) => {
    e.preventDefault();
    const clean = joinCode.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    if (clean.length >= 3) nav(`/room/${clean}`);
  };

  return (
    <div className="space-y-10">
      {/* Live Multiplayer Office Room Hero */}
      <section className="overflow-hidden rounded-3xl bg-[#18181b] p-5 text-white shadow-xl sm:p-10">
        <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-8">
          <div className="min-w-0 space-y-3 lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/20 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-orange-300">
              <Users size={12} /> Live Office Multiplayer · Zero Signup
            </span>
            <h1 className="font-display text-3xl font-bold leading-[1.06] sm:text-5xl">
              Create a room. Send one link. Play together live.
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-zinc-400">
              Play <strong className="text-white">Typing Race</strong>, <strong className="text-white">Arena Blaster</strong>, <strong className="text-white">Office Impostor</strong>, <strong className="text-white">Nitro Dash</strong>, <strong className="text-white">Tug-of-War</strong> &amp; <strong className="text-white">Bagchal 1v1</strong> with up to 30 coworkers live — chat, reactions &amp; smart player-count filtering included.
            </p>
          </div>

          <div className="min-w-0 space-y-3 rounded-2xl bg-white/5 p-4 ring-1 ring-white/10 sm:p-5 lg:col-span-5">
            <button type="button" onClick={createRoom} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-bold text-white transition hover:bg-orange-600">
              <Plus size={16} /> Create Private Room
            </button>
            <div className="flex items-center gap-2 text-[10px] text-zinc-500">
              <span className="h-px flex-1 bg-white/10" /> OR JOIN WITH CODE <span className="h-px flex-1 bg-white/10" />
            </div>
            <form onSubmit={joinRoom} className="flex min-w-0 gap-2">
              <input
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                maxLength={8}
                placeholder="KATM"
                className="font-mono-num h-11 min-w-0 flex-1 rounded-xl bg-white/10 px-3 text-base font-bold tracking-widest text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-orange-400 sm:text-sm"
              />
              <button type="submit" disabled={joinCode.trim().length < 3} className="shrink-0 rounded-xl bg-white px-4 text-xs font-bold text-[#18181b] disabled:opacity-40">
                Join →
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Party Games Preview Strip */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold">Inside Every Room (13 Live Games · Up to 30 Players)</h2>
          <button type="button" onClick={createRoom} className="text-xs font-bold text-orange-600 hover:underline">Start a room →</button>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {[
            ['⌨️', 'Typing Race', 'Desktop best'],
            ['🔫', 'Arena Blaster', '2D Shooter'],
            ['🏎️', 'Nitro Dash', 'Banana race'],
            ['💪', 'Tug-of-War', 'Red vs Blue'],
            ['🕵️', 'Impostor', '3+ players'],
            ['💣', 'Bomb Pass', 'Hot potato'],
            ['🚨', 'Buzzer Blitz', 'Live buzzer'],
            ['🎨', 'Draw & Guess', 'Live canvas'],
            ['🧠', 'Trivia Sprint', 'Speed quiz'],
            ['⚡', 'Reaction Duel', 'ms race'],
            ['✂️', 'RPS Showdown', 'All players'],
            ['🐯', 'Bagchal 1v1', 'Smart filter'],
          ].map(([em, title, sub]) => (
            <button key={title} type="button" onClick={createRoom} className="rounded-2xl border border-black/10 bg-white p-3.5 text-left transition hover:-translate-y-0.5 hover:border-orange-400">
              <div className="text-2xl">{em}</div>
              <div className="mt-1.5 text-xs font-bold text-[#18181b]">{title}</div>
              <div className="text-[10.5px] text-zinc-500">{sub}</div>
            </button>
          ))}
        </div>
      </section>

      {/* Solo Classics */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-2xl font-bold">Retro Arcade &amp; Solo Classics (12 Games)</h2>
          <span className="rounded-full bg-emerald-950 px-3 py-1 font-mono-num text-[10px] font-bold uppercase tracking-wider text-emerald-300">Touch &amp; CRT Ready</span>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SOLO_GAMES.map((g) => {
            const best = getBest(g.bestKey);
            return (
              <Link key={g.to} to={g.to} className="group flex flex-col justify-between rounded-3xl border border-black/10 bg-white p-5 transition hover:-translate-y-0.5 hover:border-black/25 hover:shadow-lg">
                <div className="flex items-start justify-between gap-3">
                  <div className={`font-display flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-[11px] font-bold text-white ${g.color}`}>
                    {g.badge}
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-1 font-mono-num text-[10px] font-semibold text-zinc-600">
                    <Trophy size={10} className="text-amber-500" /> {g.bestLabel(best)}
                  </span>
                </div>
                <div className="mt-4">
                  <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-400">{g.tag}</div>
                  <h3 className="font-display mt-0.5 text-xl font-bold text-[#18181b]">{g.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-600">{g.desc}</p>
                </div>
                <div className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#18181b] group-hover:text-orange-600">
                  Play solo <ArrowRight size={13} />
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
