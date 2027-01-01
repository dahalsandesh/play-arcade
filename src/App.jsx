import React, { useEffect, useState } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import { Gamepad2, User, Volume2, VolumeX } from 'lucide-react';
import { isSoundOn, setSoundOn } from './lib/sfx.js';
import { AVATARS, getProfile, saveProfile } from './lib/profile.js';
import Home from './pages/Home.jsx';
import RoomPage from './pages/RoomPage.jsx';
import SoloTryPage from './pages/SoloTryPage.jsx';
import PrivacyPage from './pages/PrivacyPage.jsx';
import { trackEvent, trackVisitOnce } from './lib/analytics.js';
import Game2048 from './games/Game2048.jsx';
import GameBlockDrop from './games/GameBlockDrop.jsx';
import GameMinesweeper from './games/GameMinesweeper.jsx';
import GameSnake from './games/GameSnake.jsx';
import GameMemory from './games/GameMemory.jsx';
import GameWordle from './games/GameWordle.jsx';
import GameBagchal from './games/GameBagchal.jsx';
import GameConnectFour from './games/GameConnectFour.jsx';
import GamePulse from './games/GamePulse.jsx';
import GameBrickBreaker from './games/GameBrickBreaker.jsx';
import GameRetroPong from './games/GameRetroPong.jsx';
import GameSpaceDefender from './games/GameSpaceDefender.jsx';
import GameTicTacToe from './games/GameTicTacToe.jsx';
import GameFlappy from './games/GameFlappy.jsx';
import GameDinoRun from './games/GameDinoRun.jsx';
import GameRoadHop from './games/GameRoadHop.jsx';
import GameWhack from './games/GameWhack.jsx';
import GameMeteor from './games/GameMeteor.jsx';

const LINKS = [
  ['/', 'All', ''],
  ['/?cat=duel', 'Couples & 2P', 'duel'],
  ['/?cat=multi', 'Party Rooms', 'multi'],
  ['/?cat=retro', 'Retro CRT', 'retro'],
  ['/?cat=strategy', 'Board & AI', 'strategy'],
  ['/?cat=puzzle', 'Puzzle', 'puzzle'],
];

export default function App() {
  const location = useLocation();
  const activeCat = new URLSearchParams(location.search).get('cat') || '';
  const isHome = location.pathname === '/';
  const [sound, setSound] = useState(isSoundOn);
  const [profile, setProfile] = useState(getProfile);
  const [editOpen, setEditOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState(profile.name || '');
  const [avatarDraft, setAvatarDraft] = useState(profile.avatar || '😀');

  useEffect(() => {
    const onProf = (e) => { if (e.detail) setProfile(e.detail); };
    window.addEventListener('arcade:profile', onProf);
    return () => window.removeEventListener('arcade:profile', onProf);
  }, []);

  useEffect(() => {
    trackVisitOnce();
  }, []);

  useEffect(() => {
    const p = location.pathname;
    if (p !== '/' && p !== '/privacy' && !p.startsWith('/room/')) {
      trackEvent('solo_play', p.replace(/^\//, ''));
    }
  }, [location.pathname]);

  const toggleSound = () => {
    const next = !sound;
    setSound(next);
    setSoundOn(next);
  };

  const saveUser = (e) => {
    e.preventDefault();
    const updated = saveProfile({ name: nameDraft.trim().slice(0, 20), avatar: avatarDraft });
    setProfile(updated);
    setEditOpen(false);
  };

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-[#f5f4f0] text-[#18181b]">
      <header className="sticky top-0 z-40 border-b border-black/10 bg-[#f5f4f0]/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-4 sm:px-6">
          <Link to="/" className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap text-sm font-bold text-[#18181b]">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#18181b] text-orange-400">
              <Gamepad2 size={15} />
            </span>
            <span className="font-display">Play Arcade</span>
          </Link>
          <nav className="hidden items-center gap-0.5 md:flex">
            {LINKS.map(([to, label, cat]) => {
              const active = isHome && activeCat === cat;
              return (
                <Link
                  key={to}
                  to={to}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${active ? 'bg-[#18181b] text-white' : 'text-zinc-600 hover:bg-black/5'}`}
                >
                  {label}
                </Link>
              );
            })}
          </nav>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => { setNameDraft(profile.name || ''); setAvatarDraft(profile.avatar || '😀'); setEditOpen(true); }}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-black/12 bg-white px-3 text-xs font-semibold text-zinc-800 hover:bg-zinc-50"
            >
              {profile.name ? <span>{profile.avatar}</span> : <User size={13} />}
              <span className="max-w-[90px] truncate">{profile.name || 'Set Name'}</span>
            </button>
            <button
              type="button"
              onClick={toggleSound}
              aria-label={sound ? 'Mute sound' : 'Unmute sound'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-black/12 bg-white text-zinc-700 hover:bg-zinc-50"
            >
              {sound ? <Volume2 size={14} /> : <VolumeX size={14} />}
            </button>
          </div>
        </div>
      </header>

      {editOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <form onSubmit={saveUser} className="w-full max-w-sm space-y-4 rounded-3xl bg-white p-6 shadow-2xl">
            <h2 className="font-display text-2xl font-bold">Your Player Profile</h2>
            <p className="text-xs text-zinc-500">Saved locally — used automatically when you create or join office rooms.</p>
            <input autoFocus value={nameDraft} onChange={(e) => setNameDraft(e.target.value)} maxLength={20} placeholder="Your display name" className="h-11 w-full rounded-xl border border-black/15 px-3 text-base" />
            <div className="flex flex-wrap gap-1.5">
              {AVATARS.map((av) => (
                <button key={av} type="button" onClick={() => setAvatarDraft(av)} className={`flex h-10 w-10 items-center justify-center rounded-xl text-xl ${avatarDraft === av ? 'bg-[#18181b] ring-2 ring-orange-400' : 'bg-zinc-100'}`}>
                  {av}
                </button>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditOpen(false)} className="rounded-full px-4 py-2 text-xs font-semibold text-zinc-600">Cancel</button>
              <button type="submit" className="rounded-full bg-[#18181b] px-5 py-2 text-xs font-bold text-white">Save Profile</button>
            </div>
          </form>
        </div>
      )}

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-10">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/room/:code" element={<RoomPage />} />
          <Route path="/try/:gameId" element={<SoloTryPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/bagchal" element={<GameBagchal />} />
          <Route path="/connect-four" element={<GameConnectFour />} />
          <Route path="/pulse-memory" element={<GamePulse />} />
          <Route path="/2048" element={<Game2048 />} />
          <Route path="/block-drop" element={<GameBlockDrop />} />
          <Route path="/brick-breaker" element={<GameBrickBreaker />} />
          <Route path="/space-defender" element={<GameSpaceDefender />} />
          <Route path="/retro-pong" element={<GameRetroPong />} />
          <Route path="/tic-tac-toe" element={<GameTicTacToe />} />
          <Route path="/flappy" element={<GameFlappy />} />
          <Route path="/dino-run" element={<GameDinoRun />} />
          <Route path="/road-hop" element={<GameRoadHop />} />
          <Route path="/whack" element={<GameWhack />} />
          <Route path="/meteor-drift" element={<GameMeteor />} />
          <Route path="/minesweeper" element={<GameMinesweeper />} />
          <Route path="/snake" element={<GameSnake />} />
          <Route path="/memory" element={<GameMemory />} />
          <Route path="/wordle" element={<GameWordle />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>

      <footer className="border-t border-black/10 bg-white py-5 text-xs text-zinc-500">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6">
          <span>© {new Date().getFullYear()} Play Arcade · Built by Sandesh Dahal · Zero signup multiplayer.</span>
          <div className="flex items-center gap-3">
            <Link to="/privacy" className="text-[11px] text-zinc-400 hover:text-zinc-700 hover:underline">Privacy</Link>
            <a href="https://dahalsandesh.com.np" className="font-semibold text-zinc-800 hover:underline">dahalsandesh.com.np ↗</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
