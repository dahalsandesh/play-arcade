import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Check, Copy, Crown, LogOut, MessageSquareHeart, Mic, Pencil, Search, Send, Sparkles, Users, X } from 'lucide-react';
import { MULTI_GAMES, ROOM_CATS, findMultiGame, matchesGameSearch } from '../data/multiGames.js';
import { API_WS_BASE, AVATARS, getProfile, saveProfile } from '../lib/profile.js';
import { useIsTouchMobile } from '../lib/device.js';
import { sfx } from '../lib/sfx.js';
import { fireBurst, fireHearts } from '../lib/confetti.js';
import VoiceChatBar from '../components/VoiceChatBar.jsx';
import FloatingReactions from '../components/FloatingReactions.jsx';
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
  WouldYouRatherGame,
} from '../games/CoupleAndMobileGames.jsx';
import { TabooGame } from '../games/TabooGame.jsx';
import {
  AirHockeyGame,
  TwoTruthsGame,
  WavelengthGame,
} from '../games/CoupleGamesMore.jsx';
import GameKartRace from '../games/GameKartRace.jsx';
import { CheckersGame } from '../games/GameCheckers.jsx';
import { FinishSentenceGame, WhoIsMoreGame } from '../games/ViralCoupleGames.jsx';
import { DeepTalksGame, NeverHaveIEverGame, TruthOrDareGame } from '../games/SocialConversationGames.jsx';
const GameRoadRash = lazy(() => import('../games/GameRoadRash.jsx'));
const GameTankWar3D = lazy(() => import('../games/GameTankWar3D.jsx'));
const LoveMatch3DGame = lazy(() => import('../games/ThreeSocialGames.jsx').then((m) => ({ default: m.LoveMatch3DGame })));
const Dice3DGame = lazy(() => import('../games/ThreeSocialGames.jsx').then((m) => ({ default: m.Dice3DGame })));
const Wheel3DGame = lazy(() => import('../games/ThreeSocialGames.jsx').then((m) => ({ default: m.Wheel3DGame })));

const REACTIONS = [
  { emoji: '❤️', sfx: 'heart', superBurst: true },
  { emoji: '😘', sfx: 'kiss', superBurst: true },
  { emoji: '😍', sfx: 'heart' },
  { emoji: '🫂', sfx: 'hug' },
  { emoji: '😂', sfx: 'laugh' },
  { emoji: '🔥', sfx: 'pop', superBurst: true },
  { emoji: '👏', sfx: 'clap' },
  { emoji: '🎉', sfx: 'airhorn', superBurst: true },
  { emoji: '🥺', sfx: 'pop' },
  { emoji: '😱', sfx: 'pop' },
  { emoji: '😭', sfx: 'pop' },
  { emoji: 'GG', sfx: 'score' },
];

const MOOD_LIST = ['', '💕 Date night', '☕ Chai time', '🔥 Competitive', '😂 Chaotic', '🎧 Vibing', '😴 Cozy', '✨ Hype'];

const ALL_ROOM_GAMES = MULTI_GAMES;

export default function RoomPage() {
  const { code: rawCode } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialGameRef = useRef((searchParams.get('game') || '').trim().toLowerCase());
  const code = String(rawCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  const isTouchMobile = useIsTouchMobile();

  const [profile, setProfile] = useState(getProfile);
  const [nameInput, setNameInput] = useState(profile.name || '');
  const [avatarInput, setAvatarInput] = useState(profile.avatar || '😀');
  const [joined, setJoined] = useState(Boolean(profile.name));

  const [room, setRoom] = useState(null);
  const [secretWord, setSecretWord] = useState('');
  const [wordChoices, setWordChoices] = useState([]);
  const [tabooCard, setTabooCard] = useState(null);
  const [impostorRole, setImpostorRole] = useState(null);
  const [connected, setConnected] = useState(false);
  const [chatText, setChatText] = useState('');
  const [copied, setCopied] = useState(false);
  const [bursts, setBursts] = useState([]);
  const [nudge, setNudge] = useState(null);
  const [nudgeTarget, setNudgeTarget] = useState(null);
  const [showAllGames, setShowAllGames] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [lobbyCat, setLobbyCat] = useState('all');
  const [lobbySearch, setLobbySearch] = useState('');
  const [suggestion, setSuggestion] = useState(null);
  const [hostNotice, setHostNotice] = useState('');
  const prevIsHostRef = useRef(false);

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
    let closedByUser = false;
    let retryMs = 1200;
    let retryTimer = null;
    let pingTimer = null;

    const connectWs = () => {
      const gameParam = initialGameRef.current ? `&game=${encodeURIComponent(initialGameRef.current)}` : '';
      const url = `${API_WS_BASE}/api/room/${code}/ws?pid=${encodeURIComponent(profileRef.current.id)}&name=${encodeURIComponent(profileRef.current.name)}&avatar=${encodeURIComponent(profileRef.current.avatar)}${gameParam}`;
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        setConnected(true);
        retryMs = 1200;
        if (initialGameRef.current) {
          initialGameRef.current = '';
          setSearchParams({}, { replace: true });
        }
      };
      ws.onclose = () => {
        setConnected(false);
        if (!closedByUser) {
          retryTimer = setTimeout(connectWs, retryMs);
          retryMs = Math.min(8000, Math.round(retryMs * 1.5));
        }
      };
      ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'state') {
          const onlineNow = (msg.players || []).filter((p) => p.connected).length;
          if (lastCountRef.current > 0 && onlineNow > lastCountRef.current) sfx.move();
          lastCountRef.current = onlineNow;
          if (msg.game && msg.game !== lastGameRef.current && msg.game !== 'lobby') sfx.levelUp();
          lastGameRef.current = msg.game || 'lobby';
          const nowHost = msg.hostId === profileRef.current.id;
          if (nowHost && !prevIsHostRef.current && (msg.players || []).filter((p) => p.connected).length > 1) {
            sfx.levelUp();
            setHostNotice('👑 You are now the room host!');
            setTimeout(() => setHostNotice(''), 4000);
          }
          prevIsHostRef.current = nowHost;
          setRoom(msg);
          if (msg.secretWord) setSecretWord(msg.secretWord);
          else if (msg.game !== 'draw' && msg.game !== 'emoji') setSecretWord('');
          if (msg.wordChoices) setWordChoices(msg.wordChoices);
          else if (msg.game !== 'draw' || msg.gameState?.phase !== 'choosing') setWordChoices([]);
          if (msg.tabooCard) setTabooCard(msg.tabooCard);
          else if (msg.game !== 'taboo') setTabooCard(null);
          if (msg.impostorRole) setImpostorRole(msg.impostorRole);
          else if (msg.game !== 'impostor') setImpostorRole(null);
          strokesRef.current = msg.gameState?.strokes || [];
        } else if (msg.type === 'draw_stroke') {
          strokesRef.current.push(msg.stroke);
          window.dispatchEvent(new CustomEvent('arcade:stroke', { detail: msg.stroke }));
        } else if (msg.type === 'draw_clear') {
          strokesRef.current = [];
          window.dispatchEvent(new CustomEvent('arcade:clear'));
        } else if (msg.type === 'close_guess') {
          window.dispatchEvent(new CustomEvent('arcade:close_guess', { detail: msg.text }));
        } else if (msg.type === 'tank_pos') {
          window.dispatchEvent(new CustomEvent('arcade:tank_pos', { detail: msg }));
        } else if (msg.type === 'tank_fire') {
          window.dispatchEvent(new CustomEvent('arcade:tank_fire', { detail: msg }));
        } else if (msg.type === 'kart_pos') {
          window.dispatchEvent(new CustomEvent('arcade:kart_pos', { detail: msg }));
        } else if (msg.type === 'kart_hazard') {
          window.dispatchEvent(new CustomEvent('arcade:kart_hazard', { detail: msg }));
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
        } else if (msg.type === 'voice_join') {
          window.dispatchEvent(new CustomEvent('arcade:voice_join', { detail: msg }));
        } else if (msg.type === 'voice_present') {
          window.dispatchEvent(new CustomEvent('arcade:voice_present', { detail: msg }));
        } else if (msg.type === 'voice_leave') {
          window.dispatchEvent(new CustomEvent('arcade:voice_leave', { detail: msg }));
        } else if (msg.type === 'voice_audio') {
          window.dispatchEvent(new CustomEvent('arcade:voice_audio', { detail: msg }));
        } else if (msg.type === 'rtc_offer') {
          window.dispatchEvent(new CustomEvent('arcade:rtc_offer', { detail: msg }));
        } else if (msg.type === 'rtc_answer') {
          window.dispatchEvent(new CustomEvent('arcade:rtc_answer', { detail: msg }));
        } else if (msg.type === 'rtc_ice') {
          window.dispatchEvent(new CustomEvent('arcade:rtc_ice', { detail: msg }));
        } else if (msg.type === 'nudge_event') {
          setNudge(msg);
          if (msg.sfx && sfx[msg.sfx]) sfx[msg.sfx](); else sfx.nudge();
          fireHearts();
          const nid = `${Date.now()}-${Math.random()}`;
          setBursts((prev) => [...prev.slice(-10), {
            id: nid, emoji: msg.emoji, name: msg.from, avatar: msg.fromAvatar,
            x: 20 + Math.random() * 60, sway: (Math.random() - 0.5) * 44,
          }]);
          setTimeout(() => setBursts((prev) => prev.filter((b) => b.id !== nid)), 2700);
          setTimeout(() => setNudge((cur) => (cur?.at === msg.at ? null : cur)), 4200);
        } else if (msg.type === 'burst') {
          const id = `${Date.now()}-${Math.random()}`;
          if (msg.sfx && sfx[msg.sfx]) sfx[msg.sfx]();
          if (msg.superBurst) {
            if (msg.emoji === '❤️' || msg.emoji === '😘') fireHearts();
            else fireBurst(msg.emoji);
          }
          setBursts((prev) => [...prev.slice(-12), {
            id, emoji: msg.emoji, name: msg.name, avatar: msg.avatar,
            x: 15 + Math.random() * 70, sway: (Math.random() - 0.5) * 52,
          }]);
          setTimeout(() => setBursts((prev) => prev.filter((b) => b.id !== id)), 2700);
        }
      } catch { /* ignore */ }
    };
    };

    connectWs();

    pingTimer = setInterval(() => {
      if (wsRef.current?.readyState === 1) wsRef.current.send(JSON.stringify({ type: 'ping' }));
    }, 12000);

    const onVis = () => {
      if (document.visibilityState === 'visible') {
        if (wsRef.current?.readyState === 1) wsRef.current.send(JSON.stringify({ type: 'ping' }));
        else if (!closedByUser && wsRef.current?.readyState > 1) connectWs();
      }
    };
    const onUnload = () => {
      closedByUser = true;
      try { wsRef.current?.close(); } catch { /* ignore */ }
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', onUnload);

    return () => {
      closedByUser = true;
      clearInterval(pingTimer);
      clearTimeout(retryTimer);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', onUnload);
      try { wsRef.current?.close(); } catch { /* ignore */ }
    };
  }, [joined, code]);

  const send = useCallback((obj) => {
    if (wsRef.current?.readyState === 1) wsRef.current.send(JSON.stringify(obj));
  }, []);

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
  const hostPlayer = (room?.players || []).find((p) => p.id === room?.hostId);
  const hostMissing = Boolean(room) && (!hostPlayer || !hostPlayer.connected);
  const players = [...(room?.players || [])].sort((a, b) => b.score - a.score);
  const onlineCount = players.filter((p) => p.connected).length;

  const isSearching = lobbySearch.trim().length > 0;
  // Dynamic player-count + mobile-touch game filtering (search always scans ALL games!)
  const visibleGames = showAllGames || isSearching
    ? ALL_ROOM_GAMES
    : ALL_ROOM_GAMES.filter((g) => {
        if (onlineCount > 2 && g.max === 2) return false; // Auto-hide 1v1 games when 3+ friends are online
        if (onlineCount < 3 && g.min >= 3) return false; // Auto-hide 3+ games until 3 join
        if (isTouchMobile && g.desktopOnly) return false; // Hide keyboard-heavy games on touch phones
        return true;
      });
  const hiddenCount = ALL_ROOM_GAMES.length - (showAllGames
    ? ALL_ROOM_GAMES.length
    : ALL_ROOM_GAMES.filter((g) => {
        if (onlineCount > 2 && g.max === 2) return false;
        if (onlineCount < 3 && g.min >= 3) return false;
        if (isTouchMobile && g.desktopOnly) return false;
        return true;
      }).length);
  const filteredLobbyGames = visibleGames.filter((g) =>
    isSearching ? matchesGameSearch(g, lobbySearch) : (lobbyCat === 'all' || g.cat === lobbyCat),
  );
  const pendingMeta = room?.pendingGame ? findMultiGame(room.pendingGame) : null;

  return (
    <div className="space-y-5">
      {/* Top Room Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/10 bg-white px-4 py-3">
        <div className="flex items-center gap-3">
          <span className={`h-2.5 w-2.5 rounded-full ${connected ? 'bg-emerald-500' : 'bg-amber-400'}`} />
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono-num text-sm font-bold">ROOM {code}</span>
              {hostPlayer && (
                <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black ${isHost ? 'bg-amber-400 text-[#18181b]' : 'bg-amber-100 text-amber-900'}`}>
                  <Crown size={10} /> {isHost ? 'You are Host' : `Host: ${hostPlayer.name}`}
                </span>
              )}
            </div>
            <div className="text-[11px] text-zinc-500">
              {connected ? `${onlineCount} online` : 'Reconnecting…'}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {hostMissing && (
            <button type="button" onClick={() => { sfx.pop(); send({ type: 'claim_host' }); }} className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-3 py-1.5 text-xs font-black text-[#18181b] shadow-sm">
              <Crown size={12} /> Claim Host
            </button>
          )}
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

      {/* Host Promotion Toast */}
      {hostNotice && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2 text-center text-xs font-black text-amber-950 shadow-sm">
          {hostNotice}
        </div>
      )}

      {/* Floating Animated Reactions & Partner Nudge Banner */}
      <FloatingReactions bursts={bursts} nudge={nudge} />

      {/* Live Voice Talk Bar (WebRTC Mesh, Zero Server Cost) */}
      <VoiceChatBar room={room} pid={profile.id} send={send} />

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

              {pendingMeta && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-orange-300 bg-orange-50 p-3.5 text-xs text-orange-950">
                  <div className="flex min-w-0 items-center gap-3">
                    <img src={pendingMeta.img} alt={pendingMeta.title} className="h-12 w-12 shrink-0 rounded-xl object-cover shadow-sm" />
                    <div className="min-w-0">
                      <div className="text-[10px] font-black uppercase tracking-wider text-orange-700">Selected Game</div>
                      <div className="truncate font-display text-base font-bold text-[#18181b]">{pendingMeta.title}</div>
                      <div className="text-[11px] text-orange-900/80">
                        {onlineCount < pendingMeta.min
                          ? `Waiting for players (${onlineCount}/${pendingMeta.min}+ recommended)`
                          : 'Everyone is ready — launch whenever you want!'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {isHost && (
                      <button
                        type="button"
                        onClick={() => { sfx.pop(); send({ type: 'select_game', game: pendingMeta.id }); }}
                        className="rounded-full bg-[#18181b] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-zinc-800"
                      >
                        Start {pendingMeta.title} →
                      </button>
                    )}
                    {isHost && (
                      <button
                        type="button"
                        onClick={() => send({ type: 'clear_pending_game' })}
                        aria-label="Clear selected game"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-orange-300 bg-white text-orange-900 hover:bg-orange-100"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Search Bar + Category Pills with Counts */}
              <div className="relative">
                <Search size={14} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
                <input
                  type="search"
                  value={lobbySearch}
                  onChange={(e) => setLobbySearch(e.target.value)}
                  placeholder="Search games (e.g. impostor, tank, draw, couple, race)…"
                  className="h-10 w-full rounded-xl border border-black/10 bg-zinc-50 pl-9 pr-9 text-base text-[#18181b] placeholder:text-zinc-400 focus:border-orange-400 focus:bg-white focus:outline-none sm:text-xs"
                />
                {lobbySearch && (
                  <button
                    type="button"
                    onClick={() => setLobbySearch('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-zinc-400 hover:bg-black/5 hover:text-zinc-700"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>

              <div className="no-scrollbar -mx-1 flex flex-nowrap items-center gap-1.5 overflow-x-auto px-1 pb-0.5">
                {ROOM_CATS.map(([key, label]) => {
                  const catCount = key === 'all'
                    ? visibleGames.length
                    : visibleGames.filter((g) => g.cat === key).length;
                  const active = !isSearching && lobbyCat === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => { setLobbySearch(''); setLobbyCat(key); }}
                      className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                        active
                          ? 'bg-[#18181b] text-white'
                          : 'border border-black/10 bg-zinc-50 text-zinc-700 hover:bg-zinc-100'
                      }`}
                    >
                      <span>{label}</span>
                      <span className={`font-mono-num text-[9px] ${active ? 'text-zinc-300' : 'text-zinc-400'}`}>{catCount}</span>
                    </button>
                  );
                })}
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
                <div className="rounded-xl bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-900">
                  Waiting for <strong className="font-black">👑 {hostPlayer?.avatar} {hostPlayer?.name || 'Host'}</strong> to launch a game — tap any card below to <span className="font-bold text-orange-600">suggest</span> it!
                </div>
              )}

              {filteredLobbyGames.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-black/15 bg-zinc-50 py-10 text-center text-xs text-zinc-500">
                  No games match “<span className="font-semibold text-zinc-800">{lobbySearch}</span>”.
                  <button type="button" onClick={() => { setLobbySearch(''); setLobbyCat('all'); setShowAllGames(true); }} className="ml-2 font-bold text-orange-600 hover:underline">
                    Reset filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-3">
                  {filteredLobbyGames.map((g) => (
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
              )}
              {onlineCount === 1 && (
                <div className="rounded-xl bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
                  Warm up solo: <Link to="/block-drop" className="font-bold underline">Block Drop</Link>, <Link to="/flappy" className="font-bold underline">Flappy</Link>, <Link to="/bagchal" className="font-bold underline">Bagchal AI</Link>, or <Link to="/tic-tac-toe" className="font-bold underline">Minimax TTT</Link>.
                </div>
              )}
            </div>
          )}

          {room?.game === 'tankwar' && (
            <Suspense fallback={<div className="flex h-80 items-center justify-center rounded-3xl border-4 border-[#18181b] bg-[#0f172a] text-xs font-bold text-lime-300">Loading 3D Tank Arena…</div>}>
              <GameTankWar3D room={room} pid={profile.id} send={send} />
            </Suspense>
          )}
          {room?.game === 'kartrace' && <GameKartRace room={room} pid={profile.id} send={send} />}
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
          {room?.game === 'buzzer' && <BuzzerGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'bagchal' && <BagchalOnlineGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'draw' && <DrawGame room={room} pid={profile.id} secretWord={secretWord} wordChoices={wordChoices} send={send} strokesRef={strokesRef} />}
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
          {room?.game === 'taboo' && <TabooGame room={room} pid={profile.id} tabooCard={tabooCard} send={send} />}
          {room?.game === 'likely' && <MostLikelyGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'nblitz' && <NumberBlitzGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'wavelength' && <WavelengthGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'hockey' && <AirHockeyGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'ttal' && <TwoTruthsGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'checkers' && <CheckersGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'whois' && <WhoIsMoreGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'finish' && <FinishSentenceGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'truthdare' && <TruthOrDareGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'deeptalk' && <DeepTalksGame room={room} send={send} />}
          {room?.game === 'never' && <NeverHaveIEverGame room={room} pid={profile.id} send={send} />}
          {room?.game === 'lovematch' && (
            <Suspense fallback={<div className="flex h-64 items-center justify-center rounded-3xl bg-[#180c24] text-xs font-bold text-pink-300">Loading 3D Heart Engine…</div>}>
              <LoveMatch3DGame room={room} pid={profile.id} send={send} />
            </Suspense>
          )}
          {room?.game === 'dice3d' && (
            <Suspense fallback={<div className="flex h-64 items-center justify-center rounded-3xl bg-[#0f172a] text-xs font-bold text-teal-300">Loading 3D Dice Studio…</div>}>
              <Dice3DGame room={room} send={send} />
            </Suspense>
          )}
          {room?.game === 'wheel3d' && (
            <Suspense fallback={<div className="flex h-64 items-center justify-center rounded-3xl bg-[#130d26] text-xs font-bold text-amber-300">Loading 3D Spin Wheel…</div>}>
              <Wheel3DGame room={room} send={send} />
            </Suspense>
          )}

          {/* Expressive Floating Emoji Reaction & Soundboard Dock */}
          <div className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto rounded-2xl border border-black/10 bg-white px-2.5 py-2 shadow-sm">
            {REACTIONS.map((r) => (
              <button
                key={r.emoji}
                type="button"
                onClick={() => send({ type: 'react', emoji: r.emoji, sfx: r.sfx, superBurst: Boolean(r.superBurst) })}
                className="shrink-0 rounded-full border border-black/8 bg-zinc-50 px-2.5 py-1.5 text-sm font-bold transition hover:-translate-y-0.5 hover:bg-rose-50 active:scale-90"
              >
                {r.emoji}
              </button>
            ))}
          </div>
        </div>

        {/* Sidebar: Leaderboard + Mood + Nudges + Room Chat */}
        <div className="min-w-0 space-y-4 lg:col-span-4">
          <div className="space-y-2.5 rounded-2xl border border-black/10 bg-white p-4">
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-zinc-500">
              <span className="inline-flex items-center gap-1.5"><Users size={13} /> Players ({players.filter((x) => x.connected).length})</span>
              {isHost && (
                <div className="flex items-center gap-2">
                  {players.some((x) => !x.connected) && (
                    <button type="button" onClick={() => send({ type: 'clear_ghosts' })} className="text-[10px] font-bold text-rose-600 hover:underline">Clear Ghosts</button>
                  )}
                  <button type="button" onClick={() => send({ type: 'reset_scores' })} className="text-[10px] font-semibold text-zinc-400 hover:text-zinc-700">Reset</button>
                </div>
              )}
            </div>

            {/* Quick Vibe / Mood Picker */}
            <div className="no-scrollbar flex flex-nowrap gap-1 overflow-x-auto pb-0.5">
              {MOOD_LIST.filter(Boolean).map((m) => {
                const myMood = players.find((x) => x.id === profile.id)?.mood || '';
                const active = myMood === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => { sfx.pop(); send({ type: 'set_mood', mood: active ? '' : m }); }}
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold transition ${active ? 'bg-pink-600 text-white' : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'}`}
                  >
                    {m}
                  </button>
                );
              })}
            </div>

            <div className="max-h-64 divide-y divide-black/5 overflow-y-auto text-xs">
              {players.map((p) => (
                <div key={p.id} className={`py-2 ${p.connected ? '' : 'opacity-45'}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex min-w-0 items-center gap-2 font-semibold">
                      <span className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${p.speaking ? 'bg-emerald-100 ring-2 ring-emerald-500 anim-voice-pulse' : ''}`}>
                        {p.avatar}
                      </span>
                      <span className="min-w-0">
                        <span className="flex items-center gap-1">
                          <span className="max-w-[96px] truncate">{p.name}</span>
                          {p.id === room?.hostId && (
                            <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-black text-amber-800">
                              <Crown size={9} /> HOST
                            </span>
                          )}
                          {p.inVoice && <Mic size={10} className={p.muted ? 'text-zinc-400' : 'text-emerald-600'} />}
                        </span>
                        {p.mood && <span className="block text-[10px] font-medium text-pink-600">{p.mood}</span>}
                      </span>
                    </span>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {p.id !== profile.id && p.connected && (
                        <button
                          type="button"
                          onClick={() => setNudgeTarget((cur) => (cur === p.id ? null : p.id))}
                          title={`Send love/nudge to ${p.name}`}
                          className="rounded-full bg-pink-50 px-1.5 py-0.5 text-[11px] hover:bg-pink-100"
                        >
                          💌
                        </button>
                      )}
                      <span className="font-mono-num font-bold text-[#18181b]">{p.score} pts</span>
                      {isHost && p.id !== profile.id && p.connected && (
                        <button
                          type="button"
                          onClick={() => { sfx.pop(); send({ type: 'transfer_host', targetId: p.id }); }}
                          title={`Give host to ${p.name}`}
                          className="rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 hover:bg-amber-100"
                        >
                          <Crown size={10} />
                        </button>
                      )}
                      {isHost && p.id !== profile.id && (
                        <button
                          type="button"
                          onClick={() => send({ type: 'kick_player', targetId: p.id })}
                          title={`Remove ${p.name}`}
                          className="rounded-full px-1 text-[11px] font-bold text-zinc-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  </div>

                  {nudgeTarget === p.id && (
                    <div className="mt-1.5 flex items-center gap-1 rounded-xl bg-pink-50 px-2 py-1.5">
                      {[
                        ['kiss', '😘 Kiss'],
                        ['hug', '🫂 Hug'],
                        ['heart', '💖 Love'],
                        ['highfive', '✋ High-5'],
                        ['chai', '☕ Chai'],
                      ].map(([kind, label]) => (
                        <button
                          key={kind}
                          type="button"
                          onClick={() => { send({ type: 'nudge', targetId: p.id, kind }); setNudgeTarget(null); }}
                          className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-rose-700 shadow-sm hover:bg-rose-100"
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="flex h-80 flex-col rounded-2xl border border-black/10 bg-white p-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">Room Chat</span>
              <button
                type="button"
                onClick={() => { sfx.pop(); send({ type: 'icebreaker' }); }}
                className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-bold text-amber-900 transition hover:bg-amber-200"
              >
                <Sparkles size={10} /> Icebreaker
              </button>
            </div>
            <div className="flex-1 space-y-1.5 overflow-y-auto pr-1 text-xs">
              {(room?.chat || []).map((c) => (
                <div
                  key={c.id}
                  className={
                    c.icebreaker
                      ? 'rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-950'
                      : c.system
                        ? 'text-center text-[11px] font-semibold text-emerald-700'
                        : ''
                  }
                >
                  {c.icebreaker
                    ? <><MessageSquareHeart size={11} className="mr-1 inline text-pink-500" /> {c.text}</>
                    : c.system
                      ? c.text
                      : <><span className="font-bold">{c.avatar} {c.name}:</span> {c.text}</>}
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
