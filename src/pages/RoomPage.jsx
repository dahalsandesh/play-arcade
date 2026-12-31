import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Check, Copy, Crown, LogOut, Pencil, Send, Users } from 'lucide-react';
import { API_WS_BASE, AVATARS, getProfile, saveProfile } from '../lib/profile.js';
import { useIsTouchMobile } from '../lib/device.js';
import { sfx } from '../lib/sfx.js';
import { DrawGame, ReactionGame, RpsGame, TriviaGame, TttGame } from '../games/MultiGames.jsx';
import {
  ArenaShooterGame,
  BagchalOnlineGame,
  BombGame,
  BuzzerGame,
  ImpostorGame,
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
import {
  DotsBoxesGame,
  KnowMeGame,
  MostLikelyGame,
  NumberBlitzGame,
  ThumbWarGame,
  WouldYouRatherGame,
} from '../games/CoupleAndMobileGames.jsx';
import {
  AirHockeyGame,
  TwoTruthsGame,
  WavelengthGame,
} from '../games/CoupleGamesMore.jsx';
import { CheckersGame } from '../games/GameCheckers.jsx';
import { FinishSentenceGame, WhoIsMoreGame } from '../games/ViralCoupleGames.jsx';
const GameRoadRash = lazy(() => import('../games/GameRoadRash.jsx'));

const ALL_ROOM_GAMES = [
  { id: 'rash', title: 'Nitro Rash 3D', img: '/games/mp-rash.svg', min: 1, max: 20, tag: '20P', cat: 'action' },
  { id: 'arena', title: 'Arena Blaster', img: '/games/mp-arena.svg', min: 1, max: 20, tag: '20P', cat: 'action' },
  { id: 'nblitz', title: 'Number Blitz', img: '/games/mp-nblitz.svg', min: 1, max: 30, tag: '30P', cat: 'party' },
  { id: 'likely', title: 'Most Likely To', img: '/games/mp-likely.svg', min: 2, max: 30, tag: '30P', cat: 'party' },
  { id: 'typing', title: 'Typing Race', img: '/games/mp-typing.svg', min: 1, max: 30, tag: 'PC', desktopOnly: true, cat: 'action' },
  { id: 'tug', title: 'Tug-of-War', img: '/games/mp-tug.svg', min: 2, max: 30, tag: 'Teams', cat: 'party' },
  { id: 'impostor', title: 'Impostor', img: '/games/mp-impostor.svg', min: 3, max: 25, tag: '3+', cat: 'party' },
  { id: 'bomb', title: 'Bomb Pass', img: '/games/mp-bomb.svg', min: 2, max: 20, tag: '20P', cat: 'party' },
  { id: 'buzzer', title: 'Buzzer Blitz', img: '/games/mp-buzzer.svg', min: 2, max: 30, tag: '30P', cat: 'party' },
  { id: 'draw', title: 'Draw & Guess', img: '/games/mp-draw.svg', min: 2, max: 20, tag: '20P', cat: 'party' },
  { id: 'trivia', title: 'Trivia Sprint', img: '/games/mp-trivia.svg', min: 1, max: 30, tag: '30P', cat: 'party' },
  { id: 'reaction', title: 'Reaction Duel', img: '/games/mp-reaction.svg', min: 1, max: 30, tag: '30P', cat: 'action' },
  { id: 'rps', title: 'RPS Showdown', img: '/games/mp-rps.svg', min: 2, max: 30, tag: '30P', cat: 'party' },
  { id: 'emoji', title: 'Emoji Code', img: '/games/mp-emoji.svg', min: 2, max: 30, tag: '30P', cat: 'party' },
  { id: 'highlow', title: 'Higher/Lower', img: '/games/mp-highlow.svg', min: 1, max: 30, tag: '30P', cat: 'party' },
  { id: 'stroop', title: 'Color Trap', img: '/games/mp-stroop.svg', min: 1, max: 30, tag: '30P', cat: 'action' },
  { id: 'targets', title: 'Target Blitz', img: '/games/mp-targets.svg', min: 1, max: 30, tag: '30P', cat: 'action' },
  { id: 'mduel', title: 'Memory Duel', img: '/games/mp-mduel.svg', min: 1, max: 30, tag: '30P', cat: 'party' },
  { id: 'whois', title: 'Who Is More?', img: '/games/mp-whois.svg', min: 2, max: 2, tag: '💕 2P', cat: 'couple' },
  { id: 'finish', title: 'Finish Sentence', img: '/games/mp-finish.svg', min: 2, max: 2, tag: '💕 2P', cat: 'couple' },
  { id: 'wavelength', title: 'Sync Wavelength', img: '/games/mp-wavelength.svg', min: 2, max: 2, tag: '💕 2P', cat: 'couple' },
  { id: 'ttal', title: 'Two Truths & Lie', img: '/games/mp-ttal.svg', min: 2, max: 12, tag: '💕 2P+', cat: 'couple' },
  { id: 'wyr', title: 'Would You Rather', img: '/games/mp-wyr.svg', min: 2, max: 2, tag: '💕 2P', cat: 'couple' },
  { id: 'knowme', title: 'Know Me Better', img: '/games/mp-knowme.svg', min: 2, max: 2, tag: '💕 2P', cat: 'couple' },
  { id: 'hockey', title: 'Air Hockey', img: '/games/mp-hockey.svg', min: 2, max: 2, tag: '2P', cat: 'duel' },
  { id: 'dots', title: 'Dots & Boxes', img: '/games/mp-dots.svg', min: 2, max: 2, tag: '2P', cat: 'duel' },
  { id: 'checkers', title: 'Checkers 1v1', img: '/games/mp-checkers.svg', min: 2, max: 2, tag: '2P', cat: 'duel' },
  { id: 'thumbwar', title: 'Thumb War', img: '/games/mp-thumbwar.svg', min: 2, max: 2, tag: '2P', cat: 'duel' },
  { id: 'bagchal', title: 'Bagchal 1v1', img: '/games/bagchal.webp', min: 2, max: 2, tag: '2P', cat: 'duel' },
  { id: 'ttt', title: 'Tic-Tac-Toe', img: '/games/tic-tac-toe.svg', min: 2, max: 2, tag: '2P', cat: 'duel' },
];

const ROOM_CATS = [
  ['all', 'All'],
  ['couple', '💕 Couples'],
  ['duel', '2P Duels'],
  ['party', 'Party'],
  ['action', 'Action'],
];

export default function RoomPage() {
  const { code: rawCode } = useParams();
  const code = String(rawCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  const isTouchMobile = useIsTouchMobile();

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
  const [lobbyCat, setLobbyCat] = useState('all');
  const [suggestion, setSuggestion] = useState(null);

  const wsRef = useRef(null);
  const strokesRef = useRef([]);
  const lastGameRef = useRef('lobby');
  const lastCountRef = useRef(0);
  const profileRef = useRef(profile);
  profileRef.current = profile;

  useEffect(() => {
    document.title = `Room ${code} — Play Arcade Multiplayer`;
  }, [code]);

  useEffect(() => {
    if (!joined || !code) return undefined;
    const url = `${API_WS_BASE}/api/room/${code}/ws?pid=${encodeURIComponent(profileRef.current.id)}&name=${encodeURIComponent(profileRef.current.name)}&avatar=${encodeURIComponent(profileRef.current.avatar)}`;
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => setConnected(true);
    ws.onclose = () => setConnected(false);
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'state') {
          const onlineNow = (msg.players || []).filter((p) => p.connected).length;
          if (lastCountRef.current > 0 && onlineNow > lastCountRef.current) sfx.move();
          lastCountRef.current = onlineNow;
          if (msg.game && msg.game !== lastGameRef.current && msg.game !== 'lobby') sfx.levelUp();
          lastGameRef.current = msg.game || 'lobby';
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
        } else if (msg.type === 'rash_pos') {
          window.dispatchEvent(new CustomEvent('arcade:rash_pos', { detail: msg }));
        } else if (msg.type === 'rash_hit') {
          window.dispatchEvent(new CustomEvent('arcade:rash_hit', { detail: msg }));
        } else if (msg.type === 'hk_paddle') {
          window.dispatchEvent(new CustomEvent('arcade:hk_paddle', { detail: msg }));
        } else if (msg.type === 'hk_puck') {
          window.dispatchEvent(new CustomEvent('arcade:hk_puck', { detail: msg }));
        } else if (msg.type === 'game_suggested') {
          setSuggestion(msg);
          sfx.move();
          setTimeout(() => setSuggestion((cur) => (cur?.at === msg.at ? null : cur)), 9000);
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
  }, [joined, code]);

  const send = (obj) => {
    if (wsRef.current?.readyState === 1) wsRef.current.send(JSON.stringify(obj));
  };

  const enterRoom = (e) => {
    e.preventDefault();
    const clean = nameInput.trim();
    if (!clean) return;
    const saved = saveProfile({ name: clean.slice(0, 20), avatar: avatarInput });
    setProfile(saved);
    if (joined && wsRef.current?.readyState === 1) {
      // Live in-place profile update — zero WebSocket reconnect blip!
      wsRef.current.send(JSON.stringify({ type: 'update_profile', name: saved.name, avatar: saved.avatar }));
    }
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

              <div className="no-scrollbar -mx-1 flex flex-nowrap items-center gap-1.5 overflow-x-auto px-1 pb-0.5">
                {ROOM_CATS.map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setLobbyCat(key)}
                    className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                      lobbyCat === key
                        ? 'bg-[#18181b] text-white'
                        : 'border border-black/10 bg-zinc-50 text-zinc-700 hover:bg-zinc-100'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {suggestion && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
                  <span className="font-bold">
                    💡 {suggestion.avatar} {suggestion.by} suggested{' '}
                    <span className="underline">{ALL_ROOM_GAMES.find((x) => x.id === suggestion.game)?.title || suggestion.game}</span>
                  </span>
                  {isHost && (
                    <button
                      type="button"
                      onClick={() => { send({ type: 'select_game', game: suggestion.game }); setSuggestion(null); }}
                      className="rounded-full bg-[#18181b] px-3 py-1 text-[11px] font-bold text-white"
                    >
                      Play Now →
                    </button>
                  )}
                </div>
              )}

              {!isHost && (
                <div className="text-[11px] font-semibold text-zinc-500">
                  Tap any game below to <span className="font-bold text-orange-600">suggest</span> it to the host!
                </div>
              )}

              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-3">
                {visibleGames
                  .filter((g) => lobbyCat === 'all' || g.cat === lobbyCat)
                  .map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => {
                        sfx.move();
                        if (isHost) send({ type: 'select_game', game: g.id });
                        else send({ type: 'suggest_game', game: g.id });
                      }}
                      className="group block min-w-0 text-left"
                    >
                      <div className={`relative aspect-square overflow-hidden rounded-2xl border border-black/10 bg-[#0f1714] shadow-sm transition group-hover:-translate-y-0.5 group-hover:ring-2 ${g.cat === 'couple' ? 'group-hover:ring-pink-400' : g.cat === 'duel' ? 'group-hover:ring-emerald-400' : 'group-hover:ring-orange-400'}`}>
                        <img src={g.img} alt={g.title} loading="lazy" className="h-full w-full object-cover" />
                        <span className={`font-mono-num absolute right-1.5 top-1.5 rounded-md bg-black/75 px-1.5 py-0.5 text-[9px] font-bold backdrop-blur-sm ${g.cat === 'couple' ? 'text-pink-300' : g.cat === 'duel' ? 'text-emerald-300' : 'text-orange-300'}`}>
                          {g.tag}
                        </span>
                        {!isHost && (
                          <span className="absolute bottom-1.5 left-1.5 rounded bg-black/75 px-1.5 py-0.5 text-[8px] font-bold uppercase text-amber-300">
                            Suggest
                          </span>
                        )}
                      </div>
                      <div className="mt-1 truncate text-center text-[11px] font-bold text-[#18181b] sm:text-xs">{g.title}</div>
                    </button>
                  ))}
              </div>
              {onlineCount === 1 && (
                <div className="rounded-xl bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
                  Warm up solo: <Link to="/block-drop" className="font-bold underline">Block Drop</Link>, <Link to="/flappy" className="font-bold underline">Flappy</Link>, <Link to="/bagchal" className="font-bold underline">Bagchal AI</Link>, or <Link to="/tic-tac-toe" className="font-bold underline">Minimax TTT</Link>.
                </div>
              )}
            </div>
          )}

          {room?.game === 'rash' && (
            <Suspense fallback={<div className="flex aspect-[16/10] items-center justify-center rounded-2xl border-2 border-[#18181b] bg-[#111318] text-xs font-bold text-amber-300">Loading 3D Highway Engine…</div>}>
              <GameRoadRash room={room} pid={profile.id} send={send} />
            </Suspense>
          )}
          {room?.game === 'typing' && <TypingRaceGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'arena' && <ArenaShooterGame room={room} pid={profile.id} send={send} />}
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
          {room?.game === 'wyr' && <WouldYouRatherGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'knowme' && <KnowMeGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'dots' && <DotsBoxesGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'thumbwar' && <ThumbWarGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'likely' && <MostLikelyGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'nblitz' && <NumberBlitzGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'wavelength' && <WavelengthGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'hockey' && <AirHockeyGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'ttal' && <TwoTruthsGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'checkers' && <CheckersGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'whois' && <WhoIsMoreGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'finish' && <FinishSentenceGame room={room} pid={profile.id} send={send} />}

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
