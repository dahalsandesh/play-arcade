import React, { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Check, Copy, Crown, LogOut, Pencil, Send, Users } from 'lucide-react';
import { API_WS_BASE, AVATARS, getProfile, saveProfile } from '../lib/profile.js';
import { useIsTouchMobile } from '../lib/device.js';
import { DrawGame, ReactionGame, RpsGame, TriviaGame, TttGame } from '../games/MultiGames.jsx';
import {
  ArenaShooterGame,
  BagchalOnlineGame,
  BombGame,
  BuzzerGame,
  ImpostorGame,
  NitroRushGame,
  TugGame,
  TypingRaceGame,
} from '../games/PartyGames.jsx';
import {
  EmojiCodeGame,
  HighLowGame,
  MemoryDuelGame,
  StroopGame,
  TargetBlitzGame,
} from '../games/PartyGamesMore.jsx';

const ALL_ROOM_GAMES = [
  { id: 'typing', title: '⌨️ Typing Race', desc: 'Live nitro typing speed race + WPM track', min: 1, max: 30, tag: 'Desktop', desktopOnly: true },
  { id: 'arena', title: '🔫 Arena Blaster', desc: 'Top-down 2D shooter — move & fire live', min: 1, max: 20, tag: 'Up to 20' },
  { id: 'rush', title: '🏎️ Nitro Dash', desc: 'Tap boost & drop bananas on the leader!', min: 1, max: 30, tag: 'Up to 30' },
  { id: 'tug', title: '💪 Tug-of-War', desc: 'Auto Red vs Blue team pulling chaos', min: 2, max: 30, tag: 'Teams' },
  { id: 'impostor', title: '🕵️ Office Impostor', desc: 'Secret location — vote out the spy!', min: 3, max: 25, tag: '3+ Players' },
  { id: 'bomb', title: '💣 Hot Potato Bomb', desc: 'Solve fast math to pass the ticking bomb', min: 2, max: 20, tag: 'Up to 20' },
  { id: 'buzzer', title: '🚨 Buzzer Blitz', desc: 'Fastest finger locks in verbal questions', min: 2, max: 30, tag: 'Up to 30' },
  { id: 'draw', title: '🎨 Draw & Guess', desc: 'Shared canvas, secret word, chat race', min: 2, max: 20, tag: 'Up to 20' },
  { id: 'trivia', title: '🧠 Trivia Sprint', desc: 'Tech, Nepal & world timed quiz', min: 1, max: 30, tag: 'Up to 30' },
  { id: 'reaction', title: '⚡ Reaction Duel', desc: 'Wait for green — ms leaderboard', min: 1, max: 30, tag: 'Up to 30' },
  { id: 'rps', title: '✂️ RPS Showdown', desc: 'Simultaneous secret picks for everyone', min: 2, max: 30, tag: 'Up to 30' },
  { id: 'emoji', title: '😄 Emoji Code', desc: 'Send emoji clues — chat races to guess', min: 2, max: 30, tag: 'Up to 30' },
  { id: 'highlow', title: '🃏 Higher or Lower', desc: 'Card streak duel for the whole room', min: 1, max: 30, tag: 'Up to 30' },
  { id: 'stroop', title: '🎨 Color Trap', desc: 'Tap the INK color, not the word!', min: 1, max: 30, tag: 'Up to 30' },
  { id: 'targets', title: '🎯 Target Blitz', desc: 'Race to hit live popping bullseyes', min: 1, max: 30, tag: 'Up to 30' },
  { id: 'mduel', title: '🧩 Memory Duel', desc: 'Shared 4×4 board live pair race', min: 1, max: 30, tag: 'Up to 30' },
  { id: 'bagchal', title: '🐯 Bagchal 1v1', desc: 'Traditional Nepal Tigers & Goats online', min: 2, max: 2, tag: '2 Players' },
  { id: 'ttt', title: '❌ Tic-Tac-Toe 1v1', desc: 'Classic head-to-head + spectators', min: 2, max: 2, tag: '2 Players' },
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
  const [impostorRole, setImpostorRole] = useState(null);
  const [connected, setConnected] = useState(false);
  const [chatText, setChatText] = useState('');
  const [copied, setCopied] = useState(false);
  const [bursts, setBursts] = useState([]);
  const [showAllGames, setShowAllGames] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);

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
          else if (msg.game !== 'draw' && msg.game !== 'emoji') setSecretWord('');
          if (msg.impostorRole) setImpostorRole(msg.impostorRole);
          else if (msg.game !== 'impostor') setImpostorRole(null);
          strokesRef.current = msg.gameState?.strokes || [];
        } else if (msg.type === 'draw_stroke') {
          strokesRef.current.push(msg.stroke);
          window.dispatchEvent(new CustomEvent('arcade:stroke', { detail: msg.stroke }));
        } else if (msg.type === 'draw_clear') {
          strokesRef.current = [];
          window.dispatchEvent(new CustomEvent('arcade:clear'));
        } else if (msg.type === 'arena_sync') {
          window.dispatchEvent(new CustomEvent('arcade:arena_sync', { detail: msg }));
        } else if (msg.type === 'arena_shot') {
          window.dispatchEvent(new CustomEvent('arcade:arena_shot', { detail: msg.shot }));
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
    setEditingProfile(false);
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
          <p className="mt-1 text-xs text-zinc-500">Pick a display name and avatar — supports 2 to 30+ players live.</p>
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
  const isTouchMobile = useIsTouchMobile();
  const players = [...(room?.players || [])].sort((a, b) => b.score - a.score);
  const onlineCount = players.filter((p) => p.connected).length;

  // Dynamic player-count + mobile-touch game filtering!
  const visibleGames = showAllGames
    ? ALL_ROOM_GAMES
    : ALL_ROOM_GAMES.filter((g) => {
        if (onlineCount > 2 && g.max === 2) return false; // Auto-hide 1v1 games when 3+ friends are online
        if (onlineCount < 3 && g.min >= 3) return false; // Auto-hide 3+ games until 3 join
        if (isTouchMobile && g.desktopOnly) return false; // Hide keyboard-heavy games on touch phones
        return true;
      });
  const hiddenCount = ALL_ROOM_GAMES.length - visibleGames.length;

  return (
    <div className="space-y-5">
      {/* Top Room Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/10 bg-white px-4 py-3">
        <div className="flex items-center gap-3">
          <span className={`h-2.5 w-2.5 rounded-full ${connected ? 'bg-emerald-500' : 'bg-amber-400'}`} />
          <div>
            <div className="font-mono-num text-sm font-bold">ROOM {code}</div>
            <div className="text-[11px] text-zinc-500">{connected ? `${onlineCount} online` : 'Connecting…'} {isHost ? '· You are Host' : ''}</div>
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
          <button
            type="button"
            onClick={() => {
              setNameInput(profile.name || '');
              setAvatarInput(profile.avatar || '😀');
              setEditingProfile((v) => !v);
            }}
            className="inline-flex items-center gap-1 rounded-full border border-black/15 px-3 py-1.5 text-xs font-semibold text-zinc-700"
            title="Edit name & avatar"
          >
            <Pencil size={12} /> <span className="hidden sm:inline">{profile.avatar}</span>
          </button>
          <Link to="/" className="inline-flex items-center gap-1 rounded-full border border-black/15 px-3 py-1.5 text-xs font-semibold text-zinc-600"><LogOut size={12} /> Leave</Link>
        </div>
      </div>

      {editingProfile && (
        <form onSubmit={enterRoom} className="flex flex-wrap items-center gap-3 rounded-2xl border border-black/10 bg-white p-3.5 text-xs">
          <input
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            maxLength={20}
            placeholder="Display name"
            className="h-9 w-40 rounded-lg border border-black/15 px-2.5 text-base sm:text-xs"
          />
          <div className="flex flex-wrap gap-1">
            {AVATARS.slice(0, 12).map((av) => (
              <button key={av} type="button" onClick={() => setAvatarInput(av)} className={`flex h-8 w-8 items-center justify-center rounded-lg text-base ${avatarInput === av ? 'bg-[#18181b] ring-2 ring-orange-400' : 'bg-zinc-100'}`}>
                {av}
              </button>
            ))}
          </div>
          <button type="submit" disabled={!nameInput.trim()} className="rounded-lg bg-[#18181b] px-3.5 py-2 font-bold text-white disabled:opacity-40">Save</button>
        </form>
      )}

      {/* Reaction Toast */}
      {bursts.length > 0 && (
        <div className="pointer-events-none fixed bottom-5 right-5 z-50 flex flex-col items-end gap-1">
          {bursts.map((b) => (
            <div key={b.id} className="rounded-full bg-[#18181b]/90 px-3 py-1 text-xs font-bold text-white shadow-lg">{b.emoji} {b.name}</div>
          ))}
        </div>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-12">
        <div className="min-w-0 space-y-4 lg:col-span-8">
          {(!room || room.game === 'lobby') && (
            <div className="space-y-4 rounded-3xl border border-black/10 bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h1 className="font-display text-3xl font-bold">
                    {onlineCount <= 1 ? 'Waiting for friends…' : onlineCount === 2 ? '1v1 & Party Games (2 online)' : `Party Games for ${onlineCount} Players`}
                  </h1>
                  <p className="text-xs text-zinc-500">
                    {onlineCount > 2
                      ? 'Auto-showing group games only (1v1 games hidden so everyone plays together).'
                      : isTouchMobile
                        ? 'Showing touch-friendly games (desktop-keyboard games hidden).'
                        : onlineCount === 2
                          ? 'Showing both 1v1 duels & party games.'
                          : 'Share the invite link above, or warm up with a solo game below.'}
                  </p>
                </div>
                {hiddenCount > 0 && (
                  <button type="button" onClick={() => setShowAllGames((v) => !v)} className="rounded-full border border-black/12 bg-zinc-50 px-3 py-1 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-100">
                    {showAllGames ? 'Smart filter' : `Show all (${hiddenCount} hidden)`}
                  </button>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {visibleGames.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    disabled={!isHost}
                    onClick={() => send({ type: 'select_game', game: g.id })}
                    className="rounded-2xl border border-black/10 bg-[#f9f8f5] p-4 text-left transition hover:border-orange-400 hover:bg-orange-50/40 disabled:opacity-65"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-bold text-[#18181b]">{g.title}</span>
                      <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-zinc-500 ring-1 ring-black/10">{g.tag}</span>
                    </div>
                    <div className="mt-1 text-xs text-zinc-500">{g.desc}</div>
                  </button>
                ))}
              </div>
              {onlineCount === 1 && (
                <div className="rounded-xl bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
                  Tip: While waiting, you can also play <Link to="/bagchal" className="font-bold underline">Bagchal vs AI</Link>, <Link to="/2048" className="font-bold underline">2048</Link>, or <Link to="/wordle" className="font-bold underline">Wordle</Link>.
                </div>
              )}
            </div>
          )}

          {room?.game === 'typing' && <TypingRaceGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'arena' && <ArenaShooterGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'rush' && <NitroRushGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'tug' && <TugGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'impostor' && <ImpostorGame room={room} pid={profile.id} impostorRole={impostorRole} send={send} />}
          {room?.game === 'bomb' && <BombGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'buzzer' && <BuzzerGame room={room} send={send} />}
          {room?.game === 'bagchal' && <BagchalOnlineGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'draw' && <DrawGame room={room} pid={profile.id} secretWord={secretWord} send={send} strokesRef={strokesRef} />}
          {room?.game === 'ttt' && <TttGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'reaction' && <ReactionGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'trivia' && <TriviaGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'rps' && <RpsGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'emoji' && <EmojiCodeGame room={room} pid={profile.id} secretWord={secretWord} send={send} />}
          {room?.game === 'highlow' && <HighLowGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'stroop' && <StroopGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'targets' && <TargetBlitzGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'mduel' && <MemoryDuelGame room={room} send={send} />}

          <div className="flex flex-wrap items-center gap-1.5">
            {['🔥', '😂', '👏', '😱', '🍌', 'GG'].map((em) => (
              <button key={em} type="button" onClick={() => send({ type: 'react', emoji: em })} className="rounded-full border border-black/10 bg-white px-3 py-1 text-xs font-bold hover:bg-zinc-100">{em}</button>
            ))}
          </div>
        </div>

        {/* Sidebar: Leaderboard + Room Chat */}
        <div className="min-w-0 space-y-4 lg:col-span-4">
          <div className="rounded-2xl border border-black/10 bg-white p-4">
            <div className="mb-2 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-zinc-500">
              <span className="inline-flex items-center gap-1.5"><Users size={13} /> Players ({players.length})</span>
              {isHost && <button type="button" onClick={() => send({ type: 'reset_scores' })} className="text-[10px] font-semibold text-zinc-400 hover:text-zinc-700">Reset</button>}
            </div>
            <div className="max-h-60 divide-y divide-black/5 overflow-y-auto text-xs">
              {players.map((p) => (
                <div key={p.id} className={`flex items-center justify-between py-2 ${p.connected ? '' : 'opacity-45'}`}>
                  <span className="inline-flex items-center gap-2 font-semibold">
                    <span>{p.avatar}</span>
                    <span className="max-w-[120px] truncate">{p.name}</span>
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
