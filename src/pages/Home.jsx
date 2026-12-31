import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Trophy } from 'lucide-react';
import { getBest } from '../lib/sfx.js';

const GAMES = [
  {
    to: '/2048',
    title: '2048 Classic',
    tag: 'Puzzle',
    color: 'bg-orange-500',
    badge: '2048',
    desc: 'Slide and merge matching tiles to reach 2048. Includes 1-step undo, swipe gestures & arrow keys.',
    bestKey: '2048',
    bestLabel: (v) => (v ? `Best: ${v.toLocaleString()}` : 'Not played yet'),
  },
  {
    to: '/block-drop',
    title: 'Block Drop',
    tag: 'Arcade',
    color: 'bg-amber-400 text-zinc-950',
    badge: 'DROP',
    desc: 'Fast 10×20 falling-block puzzle with ghost piece, next preview, hard drop & level speeds.',
    bestKey: 'blockdrop',
    bestLabel: (v) => (v ? `Best: ${v.toLocaleString()}` : 'Not played yet'),
  },
  {
    to: '/minesweeper',
    title: 'Minesweeper Pro',
    tag: 'Logic',
    color: 'bg-emerald-500',
    badge: 'MINE',
    desc: 'First-click is always safe. Easy, Medium & Hard grids with a dedicated Flag mode for phones.',
    bestKey: 'mine_easy',
    bestLabel: (v) => (v ? `Best Easy: ${v}s` : 'Not played yet'),
  },
  {
    to: '/snake',
    title: 'Snake Turbo',
    tag: 'Reflex',
    color: 'bg-indigo-500',
    badge: 'SNAKE',
    desc: 'Crisp classic snake with smooth turns, speed scaling, wall/wrap toggle & mobile D-pad.',
    bestKey: 'snake',
    bestLabel: (v) => (v ? `Best: ${v} apples` : 'Not played yet'),
  },
];

export default function Home() {
  useEffect(() => {
    document.title = 'Play Arcade — 2048, Block Drop, Minesweeper & Snake';
  }, []);

  return (
    <div className="space-y-8">
      <section className="max-w-2xl space-y-3">
        <span className="inline-flex rounded-full bg-[#18181b] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-orange-400">
          4 Instant Classic Games
        </span>
        <h1 className="font-display text-4xl font-bold tracking-tight text-[#18181b] sm:text-6xl">
          Zero downloads. Pure arcade feel.
        </h1>
        <p className="text-sm leading-relaxed text-zinc-600 sm:text-base">
          Tactile, mobile-ready browser classics with crisp Web Audio sound effects and local high scores. Pick a tile and play immediately.
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        {GAMES.map((g) => {
          const best = getBest(g.bestKey);
          return (
            <Link
              key={g.to}
              to={g.to}
              className="group flex flex-col justify-between rounded-3xl border border-black/10 bg-white p-6 transition hover:-translate-y-0.5 hover:border-black/25 hover:shadow-xl"
            >
              <div className="flex items-start justify-between gap-4">
                <div className={`font-display flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-sm font-bold text-white shadow-sm ${g.color}`}>
                  {g.badge}
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-1 font-mono-num text-[11px] font-semibold text-zinc-600">
                  <Trophy size={11} className="text-amber-500" /> {g.bestLabel(best)}
                </span>
              </div>
              <div className="mt-5">
                <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-400">{g.tag}</div>
                <h2 className="font-display mt-0.5 text-2xl font-bold text-[#18181b]">{g.title}</h2>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 sm:text-sm">{g.desc}</p>
              </div>
              <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-[#18181b] group-hover:text-orange-600">
                Play now <ArrowRight size={14} />
              </div>
            </Link>
          );
        })}
      </section>
    </div>
  );
}
