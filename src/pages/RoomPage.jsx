import React, { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Check, Copy, Crown, LogOut, Send, Users } from 'lucide-react';
import { API_WS_BASE, AVATARS, getProfile, saveProfile } from '../lib/profile.js';
import { DrawGame, ReactionGame, RpsGame, TriviaGame, TttGame } from '../games/MultiGames.jsx';

const MULTI_GAMES = [
  ['draw', '🎨 Draw & Guess', 'One draws, everyone races to guess'],
  ['trivia', '🧠 Trivia Sprint', 'Timed tech, Nepal & world quiz'],
  ['reaction', '⚡ Reaction Duel', 'Fastest finger wins milliseconds'],
  ['ttt', '❌ Tic-Tac-Toe', 'Live 1v1 + spectators'],
  ['rps', '✂️ Rock Paper Scissors', 'Simultaneous office showdown'],
];

export default function RoomPage() {
  const { code: rawCode } = useParams();
  const code = String(rawCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);

  const [profile, setProfile] = useState(getProfile);
  const [nameInput, setNameInput] = useState(profile.name || '');
  const [avatarInput, setAvatarInput] = useState(profile.avatar || '😀');
  const [joined, setJoined] = useState(Boolean(profile.name));

  const [room, setRoom] = useState(null);
  const [secretWord, setSecretWord] = useState('');
  const [connected, setConnected] = useState(false);
  const [chatText, setChatText] = useState('');
  const [copied, setCopied] = useState(false);
  const [bursts, setBursts] = useState([]);

  const wsRef = useRef(null);
  const strokesRef = useRef([]);

  useEffect(() => {
    document.title = `Room ${code} — Play Arcade Multiplayer`;
  }, [code]);

  useEffect(() => {
    if (!joined || !code) return undefined;
    const url = `${API_WS_BASE}/api/room/${code}/ws?pid=${encodeURIComponent(profile.id)}&name=${encodeURIComponent(profile.name)}&avatar=${encodeURIComponent(profile.avatar)}`;
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => setConnected(true);
    ws.onclose = () => setConnected(false);
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'state') {
          setRoom(msg);
          if (msg.secretWord) setSecretWord(msg.secretWord);
          else if (msg.game !== 'draw') setSecretWord('');
          strokesRef.current = msg.gameState?.strokes || [];
        } else if (msg.type === 'draw_stroke') {
          strokesRef.current.push(msg.stroke);
          window.dispatchEvent(new CustomEvent('arcade:stroke', { detail: msg.stroke }));
        } else if (msg.type === 'draw_clear') {
          strokesRef.current = [];
          window.dispatchEvent(new CustomEvent('arcade:clear'));
        } else if (msg.type === 'burst') {
          const id = `${Date.now()}-${Math.random()}`;
          setBursts((prev) => [...prev.slice(-6), { id, emoji: msg.emoji, name: msg.name }]);
          setTimeout(() => setBursts((prev) => prev.filter((b) => b.id !== id)), 1800);
        }
      } catch { /* ignore */ }
    };

    const ping = setInterval(() => {
      if (ws.readyState === 1) ws.send(JSON.stringify({ type: 'ping' }));
    }, 25000);

    return () => {
      clearInterval(ping);
      ws.close();
    };
  }, [joined, code, profile.id, profile.name, profile.avatar]);

  const send = (obj) => {
    if (wsRef.current?.readyState === 1) wsRef.current.send(JSON.stringify(obj));
  };

  const enterRoom = (e) => {
    e.preventDefault();
    const clean = nameInput.trim();
    if (!clean) return;
    const saved = saveProfile({ name: clean.slice(0, 20), avatar: avatarInput });
    setProfile(saved);
    setJoined(true);
  };

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/room/${code}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* ignore */ }
  };

  const sendChat = (e) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    send({ type: 'chat', text: chatText.trim() });
    setChatText('');
  };

  if (!joined) {
    return (
      <div className="mx-auto max-w-md space-y-5 rounded-3xl border border-black/10 bg-white p-6 shadow-sm sm:p-8">
        <div>
          <div className="font-mono-num inline-flex rounded-full bg-orange-100 px-3 py-1 text-xs font-bold text-orange-800">Room Code: {code}</div>
          <h1 className="font-display mt-2 text-3xl font-bold">Join Office Room</h1>
          <p className="mt-1 text-xs text-zinc-500">Pick a display name and avatar — no account needed.</p>
        </div>
        <form onSubmit={enterRoom} className="space-y-4">
          <label className="block text-xs font-semibold text-zinc-700">
            Your Name
            <input autoFocus value={nameInput} onChange={(e) => setNameInput(e.target.value)} maxLength={20} placeholder="e.g. Sandesh" className="mt-1 h-11 w-full rounded-xl border border-black/15 px-3.5 text-base" />
          </label>
          <div>
            <div className="mb-1.5 text-xs font-semibold text-zinc-700">Pick Avatar</div>
            <div className="flex flex-wrap gap-1.5">
              {AVATARS.map((av) => (
                <button key={av} type="button" onClick={() => setAvatarInput(av)} className={`flex h-10 w-10 items-center justify-center rounded-xl text-xl ${avatarInput === av ? 'bg-[#18181b] ring-2 ring-orange-400' : 'bg-zinc-100 hover:bg-zinc-200'}`}>
                  {av}
                </button>
              ))}
            </div>
          </div>
          <button type="submit" disabled={!nameInput.trim()} className="h-11 w-full rounded-xl bg-[#18181b] text-sm font-bold text-white disabled:opacity-40">
            Enter Room {code} →
          </button>
        </form>
      </div>
    );
  }

  const isHost = room?.hostId === profile.id;
  const players = [...(room?.players || [])].sort((a, b) => b.score - a.score);

  return (
    <div className="space-y-5">
      {/* Top Room Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/10 bg-white px-4 py-3">
        <div className="flex items-center gap-3">
          <span className={`h-2.5 w-2.5 rounded-full ${connected ? 'bg-emerald-500' : 'bg-amber-400'}`} />
          <div>
            <div className="font-mono-num text-sm font-bold">ROOM {code}</div>
            <div className="text-[11px] text-zinc-500">{connected ? `${players.filter((p) => p.connected).length} online` : 'Connecting…'} {isHost ? '· You are Host' : ''}</div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={copyInvite} className="inline-flex items-center gap-1.5 rounded-full bg-[#18181b] px-3.5 py-1.5 text-xs font-bold text-white">
            {copied ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
            {copied ? 'Invite Copied!' : 'Copy Invite Link'}
          </button>
          {isHost && room?.game !== 'lobby' && (
            <button type="button" onClick={() => send({ type: 'select_game', game: 'lobby' })} className="rounded-full border border-black/15 px-3 py-1.5 text-xs font-semibold">Switch Game</button>
          )}
          <Link to="/" className="inline-flex items-center gap-1 rounded-full border border-black/15 px-3 py-1.5 text-xs font-semibold text-zinc-600"><LogOut size={12} /> Leave</Link>
        </div>
      </div>

      {/* Reaction Burst Toast */}
      {bursts.length > 0 && (
        <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-1 pointer-events-none">
          {bursts.map((b) => (
            <div key={b.id} className="rounded-full bg-[#18181b]/90 px-3 py-1 text-xs font-bold text-white shadow-lg">
              {b.emoji} {b.name}
            </div>
          ))}
        </div>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-12">
        {/* Main Game Area */}
        <div className="space-y-4 lg:col-span-8">
          {(!room || room.game === 'lobby') && (
            <div className="rounded-3xl border border-black/10 bg-white p-6 space-y-4">
              <div>
                <h1 className="font-display text-3xl font-bold">Pick a Party Game</h1>
                <p className="text-xs text-zinc-500">
                  {isHost ? 'Share the invite link above, then click any game to start everyone together.' : 'Waiting for the room host to pick a game…'}
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {MULTI_GAMES.map(([id, title, desc]) => (
                  <button
                    key={id}
                    type="button"
                    disabled={!isHost}
                    onClick={() => send({ type: 'select_game', game: id })}
                    className="rounded-2xl border border-black/10 bg-[#f9f8f5] p-4 text-left transition hover:border-orange-400 hover:bg-orange-50/40 disabled:opacity-65"
                  >
                    <div className="text-base font-bold text-[#18181b]">{title}</div>
                    <div className="mt-0.5 text-xs text-zinc-500">{desc}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {room?.game === 'draw' && <DrawGame room={room} pid={profile.id} secretWord={secretWord} send={send} strokesRef={strokesRef} />}
          {room?.game === 'ttt' && <TttGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'reaction' && <ReactionGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'trivia' && <TriviaGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'rps' && <RpsGame room={room} pid={profile.id} send={send} />}

          {/* Quick Reactions */}
          <div className="flex flex-wrap items-center gap-1.5">
            {['🔥', '😂', '👏', '😱', 'GG'].map((em) => (
              <button key={em} type="button" onClick={() => send({ type: 'react', emoji: em })} className="rounded-full border border-black/10 bg-white px-3 py-1 text-xs font-bold hover:bg-zinc-100">
                {em}
              </button>
            ))}
          </div>
        </div>

        {/* Sidebar: Leaderboard + Room Chat */}
        <div className="space-y-4 lg:col-span-4">
          <div className="rounded-2xl border border-black/10 bg-white p-4">
            <div className="mb-2 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-zinc-500">
              <span className="inline-flex items-center gap-1.5"><Users size={13} /> Players ({players.length})</span>
              {isHost && <button type="button" onClick={() => send({ type: 'reset_scores' })} className="text-[10px] font-semibold text-zinc-400 hover:text-zinc-700">Reset</button>}
            </div>
            <div className="divide-y divide-black/5 text-xs">
              {players.map((p) => (
                <div key={p.id} className={`flex items-center justify-between py-2 ${p.connected ? '' : 'opacity-45'}`}>
                  <span className="inline-flex items-center gap-2 font-semibold">
                    <span>{p.avatar}</span>
                    <span>{p.name}</span>
                    {p.id === room?.hostId && <Crown size={12} className="text-amber-500" />}
                  </span>
                  <span className="font-mono-num font-bold text-[#18181b]">{p.score} pts</span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex h-72 flex-col rounded-2xl border border-black/10 bg-white p-4">
            <div className="mb-2 text-xs font-bold uppercase tracking-wider text-zinc-500">Room Chat</div>
            <div className="flex-1 space-y-1.5 overflow-y-auto pr-1 text-xs">
              {(room?.chat || []).map((c) => (
                <div key={c.id} className={c.system ? 'text-center text-[11px] font-semibold text-emerald-700' : ''}>
                  {c.system ? c.text : <><span className="font-bold">{c.avatar} {c.name}:</span> {c.text}</>}
                </div>
              ))}
            </div>
            <form onSubmit={sendChat} className="mt-2 flex gap-1.5">
              <input value={chatText} onChange={(e) => setChatText(e.target.value)} placeholder="Say hi or guess…" className="h-9 min-w-0 flex-1 rounded-lg border border-black/12 px-2.5 text-base sm:text-xs" />
              <button type="submit" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#18181b] text-white" aria-label="Send"><Send size={13} /></button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
