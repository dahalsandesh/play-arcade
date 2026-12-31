import React, { useState } from 'react';
import { Link, NavLink, Route, Routes } from 'react-router-dom';
import { Gamepad2, Volume2, VolumeX } from 'lucide-react';
import { isSoundOn, setSoundOn } from './lib/sfx.js';
import Home from './pages/Home.jsx';
import Game2048 from './games/Game2048.jsx';
import GameBlockDrop from './games/GameBlockDrop.jsx';
import GameMinesweeper from './games/GameMinesweeper.jsx';
import GameSnake from './games/GameSnake.jsx';

const LINKS = [
  ['/2048', '2048'],
  ['/block-drop', 'Block Drop'],
  ['/minesweeper', 'Minesweeper'],
  ['/snake', 'Snake'],
];

export default function App() {
  const [sound, setSound] = useState(isSoundOn);

  const toggleSound = () => {
    const next = !sound;
    setSound(next);
    setSoundOn(next);
  };

  return (
    <div className="min-h-screen overflow-x-clip bg-[#f5f4f0] text-[#18181b]">
      <header className="sticky top-0 z-40 border-b border-black/10 bg-[#f5f4f0]/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-4 sm:px-6">
          <Link to="/" className="inline-flex items-center gap-2 whitespace-nowrap text-sm font-bold text-[#18181b]">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#18181b] text-orange-400">
              <Gamepad2 size={15} />
            </span>
            <span className="font-display">Play Arcade</span>
          </Link>
          <nav className="hidden items-center gap-1 sm:flex">
            {LINKS.map(([to, label]) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `rounded-full px-3 py-1.5 text-xs font-semibold transition ${isActive ? 'bg-[#18181b] text-white' : 'text-zinc-600 hover:bg-black/5'}`
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>
          <button
            type="button"
            onClick={toggleSound}
            aria-label={sound ? 'Mute sound' : 'Unmute sound'}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-black/12 bg-white px-3 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
          >
            {sound ? <Volume2 size={14} /> : <VolumeX size={14} />}
            <span className="hidden sm:inline">{sound ? 'SFX On' : 'Muted'}</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/2048" element={<Game2048 />} />
          <Route path="/block-drop" element={<GameBlockDrop />} />
          <Route path="/minesweeper" element={<GameMinesweeper />} />
          <Route path="/snake" element={<GameSnake />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>

      <footer className="border-t border-black/10 bg-white py-5 text-xs text-zinc-500">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6">
          <span>© {new Date().getFullYear()} Play Arcade · Built by Sandesh Dahal · High scores saved locally.</span>
          <a href="https://dahalsandesh.com.np" className="font-semibold text-zinc-800 hover:underline">dahalsandesh.com.np ↗</a>
        </div>
      </footer>
    </div>
  );
}
