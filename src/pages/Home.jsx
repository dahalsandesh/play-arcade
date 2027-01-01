import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronDown, Play, Plus, Search, Users, X } from 'lucide-react';
import { getBest } from '../lib/sfx.js';
import { randomRoomCode } from '../lib/profile.js';
import { useIsTouchMobile } from '../lib/device.js';
import { MULTI_GAMES, matchesGameSearch } from '../data/multiGames.js';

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
  const [pendingGame, setPendingGame] = useState(null);
  const [homeSearch, setHomeSearch] = useState('');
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
  const openRoomForGame = (game = null) => {
    setPendingGame(game);
    setRoomModalOpen(true);
  };
  const createRoom = () => {
    const gParam = pendingGame?.id ? `?game=${encodeURIComponent(pendingGame.id)}` : '';
    setRoomModalOpen(false);
    nav(`/room/${randomRoomCode()}${gParam}`);
  };
  const joinRoom = (e) => {
    e.preventDefault();
    const clean = joinCode.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    if (clean.length >= 3) {
      setRoomModalOpen(false);
      nav(`/room/${clean}`);
    }
  };

  const isSearching = homeSearch.trim().length > 0;
  const visibleMulti = isTouchMobile && !showDesktopGames && !isSearching
    ? MULTI_GAMES.filter((g) => !g.desktopOnly)
    : MULTI_GAMES;
  const filteredSolo = isSearching
    ? SOLO_GAMES.filter((g) => `${g.title} ${g.cat} ${g.badge || ''}`.toLowerCase().includes(homeSearch.trim().toLowerCase()))
    : SOLO_GAMES;
  const filteredMulti = isSearching ? MULTI_GAMES.filter((g) => matchesGameSearch(g, homeSearch)) : visibleMulti;
  const duelGames = filteredMulti.filter((g) => g.group === 'duel');
  const partyGames = filteredMulti.filter((g) => g.group === 'party');
  const hiddenMultiCount = isSearching ? 0 : MULTI_GAMES.length - visibleMulti.length;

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

        <div className="flex w-full items-center gap-2 sm:w-auto">
          <div className="relative min-w-0 flex-1 sm:w-52">
            <Search size={13} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={homeSearch}
              onChange={(e) => setHomeSearch(e.target.value)}
              placeholder="Search games…"
              className="h-9 w-full rounded-full border border-black/10 bg-white pl-8 pr-8 text-base text-[#18181b] placeholder:text-zinc-400 focus:border-orange-400 focus:outline-none sm:text-xs"
            />
            {homeSearch && (
              <button
                type="button"
                onClick={() => setHomeSearch('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-zinc-400 hover:text-zinc-700"
              >
                <X size={13} />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => openRoomForGame(null)}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-orange-500 px-3.5 text-xs font-bold text-white shadow-sm transition hover:bg-orange-600"
          >
            <Users size={13} />
            <span>Room / Join</span>
          </button>
        </div>
      </div>

      {isSearching && filteredSolo.length === 0 && filteredMulti.length === 0 && (
        <div className="rounded-2xl border border-dashed border-black/15 bg-white py-12 text-center text-xs text-zinc-500">
          No games found for “<span className="font-semibold text-zinc-800">{homeSearch}</span>”.
          <button type="button" onClick={() => setHomeSearch('')} className="ml-2 font-bold text-orange-600 hover:underline">Clear</button>
        </div>
      )}

      {/* Category-Organized Compact Cube Grids — Zero Orphan Slots on Desktop & Mobile */}
      {isSearching && filteredSolo.length > 0 && (
        <Section title="Arcade & Classics" count={filteredSolo.length} open onToggle={() => {}}>
          <div className={gridCls}>{filteredSolo.map((g) => <SoloCube key={g.to} game={g} />)}</div>
        </Section>
      )}
      {isSearching && filteredMulti.length > 0 && (
        <Section title="Multiplayer & Party" count={filteredMulti.length} open onToggle={() => {}}>
          <div className={gridCls}>{filteredMulti.map((g) => <MultiCube key={g.id} game={g} onLaunch={() => openRoomForGame(g)} />)}</div>
        </Section>
      )}

      {!isSearching && activeCat === 'all' && (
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

      {!isSearching && activeCat === 'retro' && (
        <Section title="Retro CRT" count={retroGames.length} open onToggle={() => {}}>
          <div className={gridCls}>{retroGames.map((g) => <SoloCube key={g.to} game={g} />)}</div>
        </Section>
      )}

      {!isSearching && activeCat === 'strategy' && (
        <Section title="Strategy & Board" count={strategyGames.length} open onToggle={() => {}}>
          <div className={gridCls}>{strategyGames.map((g) => <SoloCube key={g.to} game={g} />)}</div>
        </Section>
      )}

      {!isSearching && activeCat === 'puzzle' && (
        <Section title="Puzzle & Word" count={puzzleGames.length} open onToggle={() => {}}>
          <div className={gridCls}>{puzzleGames.map((g) => <SoloCube key={g.to} game={g} />)}</div>
        </Section>
      )}

      {!isSearching && (activeCat === 'all' || activeCat === 'duel') && (
        <Section
          title="Couples & 2P Online Duels"
          count={duelGames.length}
          open={activeCat === 'duel' || openSections.duel}
          onToggle={() => toggleSection('duel')}
          right={
            <button
              type="button"
              onClick={() => openRoomForGame(null)}
              className="text-xs font-bold text-orange-600 hover:underline"
            >
              + 1v1 Room
            </button>
          }
        >
          <div className={activeCat === 'duel' ? 'grid grid-cols-2 gap-3 sm:grid-cols-6 sm:gap-3.5' : gridCls}>
            {duelGames.map((g) => (
              <MultiCube key={g.id} game={g} onLaunch={() => openRoomForGame(g)} />
            ))}
          </div>
        </Section>
      )}

      {!isSearching && (activeCat === 'all' || activeCat === 'multi') && (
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
                onClick={() => openRoomForGame(null)}
                className="text-xs font-bold text-orange-600 hover:underline"
              >
                + New
              </button>
            </div>
          }
        >
          <div className={gridCls}>
            {partyGames.map((g) => (
              <MultiCube key={g.id} game={g} onLaunch={() => openRoomForGame(g)} />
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
              <div className="min-w-0">
                <h2 className="font-display text-2xl font-bold">{pendingGame ? pendingGame.title : 'Multiplayer Room'}</h2>
                <p className="mt-0.5 text-xs text-zinc-400">
                  {pendingGame
                    ? `Selected game will be ready inside your room · ${pendingGame.tag}`
                    : 'Up to 30+ players live · Zero signup'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRoomModalOpen(false)}
                aria-label="Close"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-zinc-300 hover:bg-white/20"
              >
                <X size={15} />
              </button>
            </div>

            {pendingGame && (
              <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-2.5">
                <img src={pendingGame.img} alt={pendingGame.title} className="h-12 w-12 shrink-0 rounded-xl object-cover" />
                <div className="min-w-0 text-xs">
                  <div className="truncate font-bold text-white">{pendingGame.title}</div>
                  <div className="text-[11px] text-zinc-400">
                    {pendingGame.min >= 3 ? `Best with ${pendingGame.min}+ players` : `${pendingGame.min === 2 && pendingGame.max === 2 ? '2-player duel' : '1–30 players'}`}
                  </div>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={createRoom}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-bold text-white transition hover:bg-orange-600"
            >
              <Plus size={16} /> {pendingGame ? `Create Room for ${pendingGame.title}` : 'Create Private Room'}
            </button>

            {pendingGame && (pendingGame.soloTry || pendingGame.soloTo) && (
              <button
                type="button"
                onClick={() => {
                  setRoomModalOpen(false);
                  nav(pendingGame.soloTo || `/try/${pendingGame.id}`);
                }}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/8 px-4 text-xs font-bold text-white transition hover:bg-white/15"
              >
                <Play size={13} /> {pendingGame.soloLabel || 'Try Solo First'} · No Room Needed
              </button>
            )}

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
