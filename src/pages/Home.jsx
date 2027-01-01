import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronDown, Plus, Users, X } from 'lucide-react';
import { getBest } from '../lib/sfx.js';
import { randomRoomCode } from '../lib/profile.js';
import { useIsTouchMobile } from '../lib/device.js';

const SOLO_GAMES = [
  { to: '/block-drop', title: 'Block Drop', cat: 'retro', img: '/games/block-drop.webp', badge: 'CRT', bestKey: 'blockdrop' },
  { to: '/brick-breaker', title: 'Brick Breaker', cat: 'retro', img: '/games/brick-breaker.webp', badge: 'CRT', bestKey: 'breaker' },
  { to: '/space-defender', title: 'Space Defender', cat: 'retro', img: '/games/space-defender.webp', badge: 'CRT', bestKey: 'defender' },
  { to: '/retro-pong', title: 'Retro Pong', cat: 'retro', img: '/games/retro-pong.webp', badge: '2P', bestKey: 'pong_rally' },
  { to: '/snake', title: 'Snake Turbo', cat: 'retro', img: '/games/snake.webp', badge: 'CRT', bestKey: 'snake' },
  { to: '/flappy', title: 'Flappy Retro', cat: 'retro', img: '/games/flappy.svg', badge: 'CRT', bestKey: 'flappy' },
  { to: '/dino-run', title: 'CRT Dash', cat: 'retro', img: '/games/dino-run.svg', badge: 'CRT', bestKey: 'dinorun' },
  { to: '/road-hop', title: 'Road Hop', cat: 'retro', img: '/games/road-hop.svg', badge: 'CRT', bestKey: 'roadhop' },
  { to: '/meteor-drift', title: 'Meteor Drift', cat: 'retro', img: '/games/meteor-drift.svg', badge: 'CRT', bestKey: 'meteor' },
  { to: '/whack', title: 'Whack Retro', cat: 'retro', img: '/games/whack.svg', badge: '30s', bestKey: 'whack' },
  { to: '/bagchal', title: 'Bagchal', cat: 'strategy', img: '/games/bagchal.webp', badge: 'AI', bestKey: 'bagchal' },
  { to: '/connect-four', title: 'Connect Four', cat: 'strategy', img: '/games/connect-four.webp', badge: 'AI', bestKey: 'c4' },
  { to: '/tic-tac-toe', title: 'Tic-Tac-Toe', cat: 'strategy', img: '/games/tic-tac-toe.svg', badge: 'AI', bestKey: 'ttt_draws' },
  { to: '/2048', title: '2048', cat: 'puzzle', img: '/games/2048.webp', badge: 'CRT', bestKey: '2048' },
  { to: '/wordle', title: 'Wordle', cat: 'puzzle', img: '/games/wordle.webp', badge: 'DAY', bestKey: 'wordle_streak' },
  { to: '/minesweeper', title: 'Minesweeper', cat: 'puzzle', img: '/games/minesweeper.webp', badge: '', bestKey: 'mine_easy' },
  { to: '/memory', title: 'Memory', cat: 'puzzle', img: '/games/memory.webp', badge: 'BLZ', bestKey: 'memory_4' },
  { to: '/pulse-memory', title: 'Pulse Memory', cat: 'puzzle', img: '/games/pulse-memory.webp', badge: 'SFX', bestKey: 'pulse' },
];

const MULTI_GAMES = [
  { id: 'tankwar', title: 'Tank War 3D', img: '/games/mp-tankwar.svg', tag: 'WAR 3D', group: 'party' },
  { id: 'kartrace', title: 'Turbo Drift', img: '/games/mp-kartrace.svg', tag: 'RACE', group: 'party' },
  { id: 'rash', title: 'Nitro Rash 3D', img: '/games/mp-rash.svg', tag: '20P', group: 'party' },
  { id: 'nblitz', title: 'Number Blitz', img: '/games/mp-nblitz.svg', tag: '30P', group: 'party' },
  { id: 'likely', title: 'Most Likely To', img: '/games/mp-likely.svg', tag: '30P', group: 'party' },
  { id: 'typing', title: 'Typing Race', img: '/games/mp-typing.svg', tag: 'Desktop', desktopOnly: true, group: 'party' },
  { id: 'arena', title: 'Arena Blaster', img: '/games/mp-arena.svg', tag: '20P', group: 'party' },
  { id: 'tug', title: 'Tug-of-War', img: '/games/mp-tug.svg', tag: 'Teams', group: 'party' },
  { id: 'impostor', title: 'Impostor', img: '/games/mp-impostor.svg', tag: '3+', group: 'party' },
  { id: 'bomb', title: 'Bomb Pass', img: '/games/mp-bomb.svg', tag: '20P', group: 'party' },
  { id: 'buzzer', title: 'Buzzer Blitz', img: '/games/mp-buzzer.svg', tag: '30P', group: 'party' },
  { id: 'draw', title: 'Draw & Guess', img: '/games/mp-draw.svg', tag: '20P', group: 'party' },
  { id: 'trivia', title: 'Trivia Sprint', img: '/games/mp-trivia.svg', tag: '30P', group: 'party' },
  { id: 'reaction', title: 'Reaction Duel', img: '/games/mp-reaction.svg', tag: '30P', group: 'party' },
  { id: 'rps', title: 'RPS Showdown', img: '/games/mp-rps.svg', tag: '30P', group: 'party' },
  { id: 'emoji', title: 'Emoji Code', img: '/games/mp-emoji.svg', tag: '30P', group: 'party' },
  { id: 'highlow', title: 'Higher/Lower', img: '/games/mp-highlow.svg', tag: '30P', group: 'party' },
  { id: 'stroop', title: 'Color Trap', img: '/games/mp-stroop.svg', tag: '30P', group: 'party' },
  { id: 'targets', title: 'Target Blitz', img: '/games/mp-targets.svg', tag: '30P', group: 'party' },
  { id: 'wheel3d', title: '3D Spin Wheel', img: '/games/mp-wheel3d.svg', tag: '🎡 3D', group: 'party' },
  { id: 'taboo', title: "Don't Say It!", img: '/games/mp-taboo.svg', tag: '🎙️ 30P', group: 'party' },
  { id: 'never', title: 'Never Have I', img: '/games/mp-never.svg', tag: '✋ 30P', group: 'party' },
  { id: 'mduel', title: 'Memory Duel', img: '/games/mp-mduel.svg', tag: '30P', group: 'party' },
  { id: 'lovematch', title: 'Love Match 3D', img: '/games/mp-lovematch.svg', tag: '💗 3D', group: 'duel' },
  { id: 'truthdare', title: 'Truth or Dare', img: '/games/mp-truthdare.svg', tag: '🔥 2P+', group: 'duel' },
  { id: 'deeptalk', title: 'Deep Talks', img: '/games/mp-deeptalk.svg', tag: '🌙 Talk', group: 'duel' },
  { id: 'dice3d', title: '3D Date Dice', img: '/games/mp-dice3d.svg', tag: '🎲 3D', group: 'duel' },
  { id: 'whois', title: 'Who Is More?', img: '/games/mp-whois.svg', tag: '💕 2P', group: 'duel' },
  { id: 'finish', title: 'Finish Sentence', img: '/games/mp-finish.svg', tag: '💕 2P', group: 'duel' },
  { id: 'wavelength', title: 'Sync Wavelength', img: '/games/mp-wavelength.svg', tag: '💕 2P', group: 'duel' },
  { id: 'hockey', title: 'Air Hockey', img: '/games/mp-hockey.svg', tag: '2P', group: 'duel' },
  { id: 'ttal', title: 'Two Truths & Lie', img: '/games/mp-ttal.svg', tag: '💕 2P+', group: 'duel' },
  { id: 'wyr', title: 'Would You Rather', img: '/games/mp-wyr.svg', tag: '💕 2P', group: 'duel' },
  { id: 'knowme', title: 'Know Me Better', img: '/games/mp-knowme.svg', tag: '💕 2P', group: 'duel' },
  { id: 'dots', title: 'Dots & Boxes', img: '/games/mp-dots.svg', tag: '2P', group: 'duel' },
  { id: 'checkers', title: 'Checkers 1v1', img: '/games/mp-checkers.svg', tag: '2P', group: 'duel' },
  { id: 'bagchal', title: 'Bagchal 1v1', img: '/games/bagchal.webp', tag: '2P', group: 'duel' },
  { id: 'ttt', title: 'Tic-Tac-Toe', img: '/games/tic-tac-toe.svg', tag: '2P', group: 'duel' },
];

const CATEGORIES = [
  ['all', 'All'],
  ['duel', 'Couples & 2P'],
  ['multi', 'Party (3–30P)'],
  ['retro', 'Retro'],
  ['strategy', 'Board'],
  ['puzzle', 'Puzzle'],
];

function SoloCube({ game }) {
  const best = getBest(game.bestKey);
  const pill = best > 0 ? best.toLocaleString() : game.badge;
  return (
    <Link to={game.to} className="group block min-w-0">
      <div className="relative aspect-square overflow-hidden rounded-2xl border border-black/10 bg-[#0f1714] shadow-sm transition duration-200 group-hover:-translate-y-0.5 group-hover:shadow-lg group-hover:ring-2 group-hover:ring-orange-400">
        <img
          src={game.img}
          alt={game.title}
          loading="lazy"
          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
        />
        {pill && (
          <span className="font-mono-num absolute right-1.5 top-1.5 rounded-md bg-black/75 px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-emerald-300 backdrop-blur-sm">
            {pill}
          </span>
        )}
      </div>
      <div className="mt-1.5 truncate text-center text-xs font-bold text-[#18181b] group-hover:text-orange-600 sm:text-[13px]">
        {game.title}
      </div>
    </Link>
  );
}

function MultiCube({ game, onLaunch }) {
  return (
    <button type="button" onClick={onLaunch} className="group block min-w-0 text-left">
      <div className="relative aspect-square overflow-hidden rounded-2xl border border-black/10 bg-[#0f1714] shadow-sm transition duration-200 group-hover:-translate-y-0.5 group-hover:shadow-lg group-hover:ring-2 group-hover:ring-orange-400">
        <img
          src={game.img}
          alt={game.title}
          loading="lazy"
          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
        />
        <span className="font-mono-num absolute right-1.5 top-1.5 rounded-md bg-black/75 px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-orange-300 backdrop-blur-sm">
          {game.tag}
        </span>
      </div>
      <div className="mt-1.5 truncate text-center text-xs font-bold text-[#18181b] group-hover:text-orange-600 sm:text-[13px]">
        {game.title}
      </div>
    </button>
  );
}

function Section({ title, count, open, onToggle, right, children }) {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onToggle}
          className="inline-flex items-center gap-2 text-left group"
        >
          <ChevronDown size={16} className={`text-zinc-400 transition-transform ${open ? '' : '-rotate-90'}`} />
          <h2 className="font-display text-lg font-bold text-[#18181b] sm:text-xl">{title}</h2>
          <span className="font-mono-num rounded-full bg-black/5 px-2 py-0.5 text-[10px] font-bold text-zinc-500">{count}</span>
        </button>
        {right}
      </div>
      {open && children}
    </section>
  );
}

export default function Home() {
  const nav = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const isTouchMobile = useIsTouchMobile();
  const urlCat = searchParams.get('cat') || 'all';
  const activeCat = CATEGORIES.some(([k]) => k === urlCat) ? urlCat : 'all';
  const setActiveCat = (cat) => {
    if (cat === 'all') setSearchParams({});
    else setSearchParams({ cat });
  };
  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [showDesktopGames, setShowDesktopGames] = useState(false);
  const [openSections, setOpenSections] = useState({
    retro: true,
    strategy: true,
    puzzle: true,
    duel: true,
    party: true,
  });

  useEffect(() => {
    document.title = 'Play Arcade — Retro CRT & Multiplayer Games';
  }, []);

  const toggleSection = (key) => setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  const createRoom = () => {
    setRoomModalOpen(false);
    nav(`/room/${randomRoomCode()}`);
  };
  const joinRoom = (e) => {
    e.preventDefault();
    const clean = joinCode.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    if (clean.length >= 3) {
      setRoomModalOpen(false);
      nav(`/room/${clean}`);
    }
  };

  const visibleMulti = isTouchMobile && !showDesktopGames
    ? MULTI_GAMES.filter((g) => !g.desktopOnly)
    : MULTI_GAMES;
  const duelGames = visibleMulti.filter((g) => g.group === 'duel');
  const partyGames = visibleMulti.filter((g) => g.group === 'party');
  const hiddenMultiCount = MULTI_GAMES.length - visibleMulti.length;

  const retroGames = SOLO_GAMES.filter((g) => g.cat === 'retro');
  const strategyGames = SOLO_GAMES.filter((g) => g.cat === 'strategy');
  const puzzleGames = SOLO_GAMES.filter((g) => g.cat === 'puzzle');

  const gridCls = 'grid grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-3.5 md:grid-cols-5 lg:grid-cols-6';

  return (
    <div className="space-y-6">
      {/* Compact Category Bar + Merged Multiplayer Room Trigger */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="no-scrollbar flex max-w-full flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5">
          {CATEGORIES.map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveCat(key)}
              className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                activeCat === key
                  ? 'bg-[#18181b] text-white'
                  : 'border border-black/10 bg-white text-zinc-700 hover:bg-zinc-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setRoomModalOpen(true)}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-orange-500 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-orange-600"
        >
          <Users size={13} />
          <span>Room / Join</span>
        </button>
      </div>

      {/* Category-Organized Compact Cube Grids — Zero Orphan Slots on Desktop & Mobile */}
      {activeCat === 'all' && (
        <Section
          title="Arcade & Classics"
          count={SOLO_GAMES.length}
          open={openSections.retro}
          onToggle={() => toggleSection('retro')}
        >
          <div className={gridCls}>
            {SOLO_GAMES.map((g) => <SoloCube key={g.to} game={g} />)}
          </div>
        </Section>
      )}

      {activeCat === 'retro' && (
        <Section title="Retro CRT" count={retroGames.length} open onToggle={() => {}}>
          <div className={gridCls}>{retroGames.map((g) => <SoloCube key={g.to} game={g} />)}</div>
        </Section>
      )}

      {activeCat === 'strategy' && (
        <Section title="Strategy & Board" count={strategyGames.length} open onToggle={() => {}}>
          <div className={gridCls}>{strategyGames.map((g) => <SoloCube key={g.to} game={g} />)}</div>
        </Section>
      )}

      {activeCat === 'puzzle' && (
        <Section title="Puzzle & Word" count={puzzleGames.length} open onToggle={() => {}}>
          <div className={gridCls}>{puzzleGames.map((g) => <SoloCube key={g.to} game={g} />)}</div>
        </Section>
      )}

      {(activeCat === 'all' || activeCat === 'duel') && (
        <Section
          title="Couples & 2P Online Duels"
          count={duelGames.length}
          open={activeCat === 'duel' || openSections.duel}
          onToggle={() => toggleSection('duel')}
          right={
            <button
              type="button"
              onClick={() => setRoomModalOpen(true)}
              className="text-xs font-bold text-orange-600 hover:underline"
            >
              + 1v1 Room
            </button>
          }
        >
          <div className={activeCat === 'duel' ? 'grid grid-cols-2 gap-3 sm:grid-cols-6 sm:gap-3.5' : gridCls}>
            {duelGames.map((g) => (
              <MultiCube key={g.id} game={g} onLaunch={() => setRoomModalOpen(true)} />
            ))}
          </div>
        </Section>
      )}

      {(activeCat === 'all' || activeCat === 'multi') && (
        <Section
          title="Party Rooms (3–30P)"
          count={partyGames.length}
          open={activeCat === 'multi' || openSections.party}
          onToggle={() => toggleSection('party')}
          right={
            <div className="flex shrink-0 items-center gap-2 whitespace-nowrap">
              {hiddenMultiCount > 0 && (
                <button
                  type="button"
                  onClick={() => setShowDesktopGames((v) => !v)}
                  className="rounded-full border border-black/10 bg-white px-2.5 py-1 text-[10px] font-semibold text-zinc-600"
                >
                  {showDesktopGames ? 'Hide PC' : `+${hiddenMultiCount} PC`}
                </button>
              )}
              <button
                type="button"
                onClick={() => setRoomModalOpen(true)}
                className="text-xs font-bold text-orange-600 hover:underline"
              >
                + New
              </button>
            </div>
          }
        >
          <div className={gridCls}>
            {partyGames.map((g) => (
              <MultiCube key={g.id} game={g} onLaunch={() => setRoomModalOpen(true)} />
            ))}
          </div>
        </Section>
      )}

      {/* Compact Create / Join Multiplayer Room Modal */}
      {roomModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
          onClick={(e) => { if (e.target === e.currentTarget) setRoomModalOpen(false); }}
        >
          <div className="w-full max-w-sm space-y-4 rounded-3xl bg-[#18181b] p-6 text-white shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-2xl font-bold">Multiplayer Room</h2>
                <p className="mt-0.5 text-xs text-zinc-400">Up to 30+ players live · Zero signup</p>
              </div>
              <button
                type="button"
                onClick={() => setRoomModalOpen(false)}
                aria-label="Close"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-zinc-300 hover:bg-white/20"
              >
                <X size={15} />
              </button>
            </div>

            <button
              type="button"
              onClick={createRoom}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-bold text-white transition hover:bg-orange-600"
            >
              <Plus size={16} /> Create Private Room
            </button>

            <div className="flex items-center gap-2 text-[10px] text-zinc-500">
              <span className="h-px flex-1 bg-white/10" /> OR JOIN WITH CODE <span className="h-px flex-1 bg-white/10" />
            </div>

            <form onSubmit={joinRoom} className="flex gap-2">
              <input
                autoFocus
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                maxLength={8}
                placeholder="e.g. KATM"
                className="font-mono-num h-11 min-w-0 flex-1 rounded-xl bg-white/10 px-3 text-base font-bold tracking-widest text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-orange-400 sm:text-sm"
              />
              <button
                type="submit"
                disabled={joinCode.trim().length < 3}
                className="shrink-0 rounded-xl bg-white px-4 text-xs font-bold text-[#18181b] disabled:opacity-40"
              >
                Join →
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
