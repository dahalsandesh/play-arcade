import React, { Suspense, lazy, useCallback, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, Sparkles } from 'lucide-react';
import { findMultiGame } from '../data/multiGames.js';
import { getProfile, randomRoomCode } from '../lib/profile.js';
import GameKartRace from '../games/GameKartRace.jsx';
import { DeepTalksGame } from '../games/SocialConversationGames.jsx';

const GameRoadRash = lazy(() => import('../games/GameRoadRash.jsx'));
const GameTankWar3D = lazy(() => import('../games/GameTankWar3D.jsx'));
const Dice3DGame = lazy(() => import('../games/ThreeSocialGames.jsx').then((m) => ({ default: m.Dice3DGame })));
const Wheel3DGame = lazy(() => import('../games/ThreeSocialGames.jsx').then((m) => ({ default: m.Wheel3DGame })));

const TANK_THEMES = ['canyon', 'neon', 'snow', 'desert'];
const KART_CIRCUITS = ['kathmandu', 'neon', 'emerald', 'sunset'];
const RASH_THEMES = ['sunset', 'neon', 'alpine', 'desert'];

const WHEEL_MODES = {
  party: ['Truth', 'Dare', 'Chai Run', 'Song!', 'Skip', 'Compliment', 'Joke', 'Wildcard'],
  date: ['Cook Together', 'Movie Night', 'Long Walk', 'Late Drive', 'Coffee Date', 'Photo Walk', 'Board Game', 'Stargazing'],
  food: ['Momo', 'Thukpa', 'Pizza', 'Ramen', 'Biryani', 'Tacos', 'Burgers', 'Chai & Cake'],
};

const DATE_PACKS = {
  classic: {
    activity: ['Sunset Walk', 'Board Game Duel', 'Cook Together', 'Movie Marathon', 'Photo Stroll', 'Karaoke'],
    food: ['Steamed Momo', 'Hot Ramen', 'Wood-Fire Pizza', 'Masala Chai', 'Gelato', 'Street Tacos'],
    vibe: ['Cozy Blanket', 'Neon Night', 'Rooftop Breeze', 'Rainy Indoors', 'Candlelight', 'Golden Hour'],
  },
  cozy: {
    activity: ['Read Aloud', 'Puzzle Night', 'Hot Shower & Tea', 'Blanket Fort', 'Playlist Swap', 'Sketch Each Other'],
    food: ['Hot Chocolate', 'Soup & Bread', 'Pancakes', 'Popcorn Bowl', 'Ginger Tea', 'Warm Brownies'],
    vibe: ['Soft Lo-Fi', 'Dim Lamps', 'Slow Evening', 'No Phones', 'Warm Socks', 'Window Rain'],
  },
  adventure: {
    activity: ['Hilltop Hike', 'Night Drive', 'Arcade Challenge', 'Bike Ride', 'Sunrise Spot', 'Spontaneous Bus'],
    food: ['Roadside Sekuwa', 'Iced Coffee', 'Spicy Noodles', 'Fruit Smoothies', 'Campfire Snacks', 'Late-Night Fries'],
    vibe: ['Windows Down', 'High Energy', 'Photo Hunt', 'First Time', 'Wild Detour', 'Open Sky'],
  },
};

const DEEP_DECKS = {
  deep: [
    'What is a small habit that quietly improved your life this year?',
    'What kind of place immediately makes you feel calm?',
    'When do you feel most understood by someone?',
    'What dream have you kept slightly secret because it feels big?',
    'What memory always makes you smile even on a rough day?',
    'What lesson took you the longest time to actually believe?',
  ],
  love: [
    'What tiny gesture makes you feel genuinely cared for?',
    'What is your favorite ordinary moment to share with someone close?',
    'How do you know when you truly trust a person?',
    'What song reminds you of a happy season in your life?',
  ],
  late: [
    'If you could pause tonight and freeze one feeling, what would it be?',
    'What version of your future self are you rooting for the most?',
    'What is something you miss that surprised you?',
    'What honest compliment do you wish people said more often?',
  ],
  fun: [
    'If we had a random weekend budget tomorrow, where would we go?',
    'What completely useless talent are you weirdly proud of?',
    'Which movie universe would be the most fun to visit for one day?',
    'What food could you eat three times a week without getting bored?',
  ],
};

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function initialGameState(gameId) {
  const seed = Math.floor(Math.random() * 9000) + 100;
  if (gameId === 'tankwar') {
    return { seed, theme: pick(TANK_THEMES), lastEvent: 'Solo skirmish vs 3 AI tanks!' };
  }
  if (gameId === 'kartrace') {
    return { seed, circuit: pick(KART_CIRCUITS), laps: 3, lastEvent: 'Solo race — beat your best lap!' };
  }
  if (gameId === 'rash') {
    return { seed, theme: pick(RASH_THEMES), trackLen: 4200, phase: 'racing', finishOrder: [], lastEvent: 'Solo highway ride!' };
  }
  if (gameId === 'dice3d') {
    return { mode: 'date', theme: 'classic', dice: [1, 2, 3], rollSeq: 0, duelRolls: {}, roundWinner: null, dateResult: null };
  }
  if (gameId === 'wheel3d') {
    return { mode: 'party', items: WHEEL_MODES.party, angle: 0, spinSeq: 0, result: '' };
  }
  if (gameId === 'deeptalk') {
    return { category: 'deep', idx: 0, flipped: false, pinned: false, card: DEEP_DECKS.deep[0] };
  }
  return {};
}

export default function SoloTryPage() {
  const { gameId } = useParams();
  const nav = useNavigate();
  const meta = findMultiGame(gameId);
  const profile = useMemo(() => getProfile(), []);
  const pid = profile.id || 'solo-player';

  const [gs, setGs] = useState(() => initialGameState(gameId));

  const createRoomNow = () => {
    nav(`/room/${randomRoomCode()}?game=${encodeURIComponent(gameId)}`);
  };

  // Pure local state handler — ZERO server/WebSocket traffic!
  const send = useCallback((msg) => {
    if (!msg?.type) return;
    if (msg.type === 'tank_next') {
      setGs({ seed: Math.floor(Math.random() * 9000) + 100, theme: pick(TANK_THEMES), lastEvent: 'New arena generated!' });
    } else if (msg.type === 'tank_kill') {
      setGs((prev) => ({ ...prev, lastEvent: `💥 Knocked out ${msg.victim || 'Bot'}!` }));
    } else if (msg.type === 'kart_next') {
      setGs({ seed: Math.floor(Math.random() * 9000) + 100, circuit: pick(KART_CIRCUITS), laps: 3, lastEvent: 'New circuit loaded!' });
    } else if (msg.type === 'kart_finish') {
      setGs((prev) => ({ ...prev, lastEvent: '🏁 Finished the race! Create a room to race friends.' }));
    } else if (msg.type === 'rash_next') {
      setGs({ seed: Math.floor(Math.random() * 9000) + 100, theme: pick(RASH_THEMES), trackLen: 4200, phase: 'racing', finishOrder: [], lastEvent: 'New highway ride!' });
    } else if (msg.type === 'dice_mode') {
      setGs((prev) => ({ ...prev, mode: msg.mode, dateResult: null, duelRolls: {}, roundWinner: null }));
    } else if (msg.type === 'dice_theme') {
      setGs((prev) => ({ ...prev, theme: msg.theme, dateResult: null }));
    } else if (msg.type === 'dice_reset') {
      setGs((prev) => ({ ...prev, duelRolls: {}, roundWinner: null, dateResult: null }));
    } else if (msg.type === 'dice_roll') {
      setGs((prev) => {
        const d1 = 1 + Math.floor(Math.random() * 6);
        const d2 = 1 + Math.floor(Math.random() * 6);
        const d3 = 1 + Math.floor(Math.random() * 6);
        const pack = DATE_PACKS[prev.theme] || DATE_PACKS.classic;
        if (prev.mode === 'duel') {
          const total = d1 + d2;
          return {
            ...prev,
            dice: [d1, d2],
            rollSeq: (prev.rollSeq || 0) + 1,
            duelRolls: { [pid]: { name: profile.name || 'You', dice: [d1, d2], total } },
            roundWinner: `${profile.name || 'You'} (${total})`,
          };
        }
        return {
          ...prev,
          dice: [d1, d2, d3],
          rollSeq: (prev.rollSeq || 0) + 1,
          dateResult: { activity: pack.activity[d1 - 1], food: pack.food[d2 - 1], vibe: pack.vibe[d3 - 1] },
        };
      });
    } else if (msg.type === 'wheel_mode') {
      const items = WHEEL_MODES[msg.mode] || WHEEL_MODES.party;
      setGs((prev) => ({ ...prev, mode: msg.mode, items, result: '' }));
    } else if (msg.type === 'wheel_spin') {
      setGs((prev) => {
        const items = prev.items?.length ? prev.items : WHEEL_MODES.party;
        const idx = Math.floor(Math.random() * items.length);
        const seg = (Math.PI * 2) / items.length;
        const spins = 5 + Math.floor(Math.random() * 3);
        const angle = (prev.angle || 0) + spins * Math.PI * 2 + idx * seg + seg * 0.5;
        return { ...prev, angle, spinSeq: (prev.spinSeq || 0) + 1, result: items[idx] };
      });
    } else if (msg.type === 'dt_cat') {
      const deck = DEEP_DECKS[msg.category] || DEEP_DECKS.deep;
      setGs({ category: msg.category, idx: 0, flipped: false, pinned: false, card: deck[0] });
    } else if (msg.type === 'dt_flip') {
      setGs((prev) => ({ ...prev, flipped: !prev.flipped }));
    } else if (msg.type === 'dt_pin') {
      setGs((prev) => ({ ...prev, pinned: !prev.pinned }));
    } else if (msg.type === 'dt_next') {
      setGs((prev) => {
        const deck = DEEP_DECKS[prev.category] || DEEP_DECKS.deep;
        const nextIdx = ((prev.idx || 0) + 1) % deck.length;
        return { ...prev, idx: nextIdx, flipped: false, pinned: false, card: deck[nextIdx] };
      });
    }
  }, [pid, profile.name]);

  const fakeRoom = useMemo(() => ({
    hostId: pid,
    game: gameId,
    players: [{ id: pid, name: profile.name || 'You', avatar: profile.avatar || '🎮', score: 0, wins: 0, connected: true }],
    chat: [],
    gameState: gs,
  }), [gameId, gs, pid, profile.avatar, profile.name]);

  if (!meta || !meta.soloTry) {
    return (
      <div className="mx-auto max-w-md space-y-4 rounded-3xl border border-black/10 bg-white p-6 text-center">
        <h1 className="font-display text-2xl font-bold">Multiplayer Room Required</h1>
        <p className="text-xs text-zinc-500">This game is designed for live play with friends in a room.</p>
        <div className="flex justify-center gap-2">
          <Link to="/" className="rounded-full border border-black/15 px-4 py-2 text-xs font-bold">← Back</Link>
          <button type="button" onClick={createRoomNow} className="rounded-full bg-orange-500 px-4 py-2 text-xs font-bold text-white">
            Create Room
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-orange-200 bg-orange-50 px-4 py-3 text-xs">
        <div className="flex items-center gap-2.5">
          <Link to="/?cat=multi" className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-black/10 bg-white text-zinc-700 hover:bg-zinc-50" aria-label="Back to arcade">
            <ArrowLeft size={14} />
          </Link>
          <div>
            <div className="flex items-center gap-1.5 font-bold text-[#18181b]">
              <Sparkles size={13} className="text-orange-500" />
              <span>Solo Practice · {meta.title}</span>
            </div>
            <div className="text-[11px] text-orange-900/80">Runs 100% locally — zero room needed. Ready for friends?</div>
          </div>
        </div>
        <button
          type="button"
          onClick={createRoomNow}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#18181b] px-4 py-2 text-xs font-bold text-white transition hover:bg-orange-600"
        >
          <Plus size={13} /> Create Room for {meta.title}
        </button>
      </div>

      {gameId === 'tankwar' && (
        <Suspense fallback={<div className="flex h-80 items-center justify-center rounded-3xl border-4 border-[#18181b] bg-[#0f172a] text-xs font-bold text-lime-300">Loading 3D Tank Arena…</div>}>
          <GameTankWar3D room={fakeRoom} pid={pid} send={send} />
        </Suspense>
      )}
      {gameId === 'kartrace' && <GameKartRace room={fakeRoom} pid={pid} send={send} />}
      {gameId === 'rash' && (
        <Suspense fallback={<div className="flex aspect-[16/10] items-center justify-center rounded-2xl border-2 border-[#18181b] bg-[#111318] text-xs font-bold text-amber-300">Loading 3D Highway Engine…</div>}>
          <GameRoadRash room={fakeRoom} pid={pid} send={send} />
        </Suspense>
      )}
      {gameId === 'dice3d' && (
        <Suspense fallback={<div className="flex h-64 items-center justify-center rounded-3xl bg-[#0f172a] text-xs font-bold text-teal-300">Loading 3D Dice Studio…</div>}>
          <Dice3DGame room={fakeRoom} send={send} />
        </Suspense>
      )}
      {gameId === 'wheel3d' && (
        <Suspense fallback={<div className="flex h-64 items-center justify-center rounded-3xl bg-[#130d26] text-xs font-bold text-amber-300">Loading 3D Spin Wheel…</div>}>
          <Wheel3DGame room={fakeRoom} send={send} />
        </Suspense>
      )}
      {gameId === 'deeptalk' && <DeepTalksGame room={fakeRoom} send={send} />}
    </div>
  );
}
