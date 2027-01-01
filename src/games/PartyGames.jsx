import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bomb, Crosshair, Eye, EyeOff, Settings2, Trophy, Zap } from 'lucide-react';
import { getNeighbors, getJumps } from '../lib/bagchal.js';
import { BagchalBoard } from './GameBagchal.jsx';
import { sfx } from '../lib/sfx.js';
import { fireConfetti } from '../lib/confetti.js';

// 1. LIVE MULTIPLAYER TYPING RACE (Nitro Office!)
export function TypingRaceGame({ room, pid, send }) {
  const gs = room.gameState || {};
  const prompt = gs.text || '';
  const [typed, setTyped] = useState('');
  const [startedAt, setStartedAt] = useState(null);
  const lastRound = useRef(gs.round);

  useEffect(() => {
    if (lastRound.current !== gs.round) {
      lastRound.current = gs.round;
      setTyped('');
      setStartedAt(null);
    }
  }, [gs.round]);

  const handleChange = (e) => {
    const val = e.target.value;
    if (!startedAt && val.length > 0) setStartedAt(Date.now());
    setTyped(val);

    let correct = 0;
    for (let i = 0; i < val.length && i < prompt.length; i++) if (val[i] === prompt[i]) correct += 1;
    const pct = prompt.length ? Math.min(100, (correct / prompt.length) * 100) : 0;
    const mins = Math.max(0.02, (Date.now() - (startedAt || Date.now())) / 60000);
    const wpm = Math.round((correct / 5) / mins);
    const acc = val.length ? Math.round((correct / val.length) * 100) : 100;
    if (val === prompt) sfx.win();
    send({ type: 'typing_progress', pct: val === prompt ? 100 : pct, wpm, acc });
  };

  const racers = room.players.map((p) => ({
    ...p,
    prog: gs.progress?.[p.id] || { pct: 0, wpm: 0, acc: 100, done: false },
  })).sort((a, b) => b.prog.pct - a.prog.pct);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-[#18181b] p-5 text-white">
        <div className="mb-3 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-orange-400">
          <span>Typing Race · Round {gs.round || 1}</span>
          <button type="button" onClick={() => send({ type: 'typing_next' })} className="rounded-full bg-white/10 px-3 py-1 text-[11px] text-white hover:bg-white/20">New Sentence</button>
        </div>
        <div className="space-y-2.5">
          {racers.map((r) => {
            const rank = (gs.finishOrder || []).indexOf(r.id);
            return (
              <div key={r.id} className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="font-bold">{r.avatar} {r.name} {rank >= 0 ? ['🥇', '🥈', '🥉'][rank] || `#${rank + 1}` : ''}</span>
                  <span className="font-mono-num text-emerald-300">{r.prog.wpm} WPM · {Math.round(r.prog.pct)}%</span>
                </div>
                <div className="relative h-3 w-full overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-gradient-to-r from-orange-500 to-emerald-400 transition-all duration-150" style={{ width: `${Math.max(4, r.prog.pct)}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {(gs.finishOrder || []).length > 0 && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-xs">
          <div className="mb-1.5 flex items-center gap-1.5 font-bold uppercase tracking-wider text-amber-900">
            <Trophy size={13} /> Round Podium
          </div>
          <div className="flex flex-wrap gap-2">
            {gs.finishOrder.slice(0, 3).map((id, i) => {
              const p = room.players.find((x) => x.id === id);
              if (!p) return null;
              return (
                <span key={id} className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 font-bold text-zinc-900 ring-1 ring-amber-200">
                  {['🥇', '🥈', '🥉'][i]} {p.avatar} {p.name}
                  {gs.progress?.[id]?.wpm ? <span className="font-mono-num text-emerald-700">{gs.progress[id].wpm} WPM</span> : null}
                </span>
              );
            })}
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-black/10 bg-white p-5 space-y-3">
        <div className="font-mono-num text-sm leading-relaxed select-none sm:text-base">
          {prompt.split('').map((ch, i) => {
            const cls = i >= typed.length ? 'text-zinc-400' : typed[i] === ch ? 'text-emerald-700 bg-emerald-50' : 'text-white bg-rose-500';
            return <span key={i} className={cls}>{ch}</span>;
          })}
        </div>
        <input
          autoFocus
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          value={typed}
          disabled={typed === prompt}
          onChange={handleChange}
          placeholder="Start typing the sentence above…"
          className="font-mono-num h-12 w-full rounded-xl border-2 border-black/15 px-4 text-base focus:border-orange-500 focus:outline-none sm:text-sm"
        />
      </div>
    </div>
  );
}

// 2. ARENA BLASTER (Live Top-Down Multiplayer Shooter!)
export function ArenaShooterGame({ room, pid, send }) {
  const canvasRef = useRef(null);
  const entitiesRef = useRef({});
  const shotsRef = useRef([]);
  const keysRef = useRef({});
  const myPosRef = useRef({ x: 320, y: 190 });
  const [myKills, setMyKills] = useState(0);

  useEffect(() => {
    const src = room.gameState?.entities || {};
    entitiesRef.current = { ...src };
    if (src[pid]) {
      myPosRef.current = { x: src[pid].x, y: src[pid].y };
      setMyKills(src[pid].kills || 0);
    }
  }, [room.gameState?.entities, pid]);

  useEffect(() => {
    const onSync = (e) => {
      const { id, x, y, hp, kills, deadUntil } = e.detail;
      if (!entitiesRef.current[id]) entitiesRef.current[id] = { color: '#f97316' };
      entitiesRef.current[id] = { ...entitiesRef.current[id], x, y, hp, kills, deadUntil };
      if (id === pid) setMyKills(kills || 0);
    };
    const onShot = (e) => {
      shotsRef.current.push({ ...e.detail, life: 14 });
    };
    window.addEventListener('arcade:arena_sync', onSync);
    window.addEventListener('arcade:arena_shot', onShot);
    return () => {
      window.removeEventListener('arcade:arena_sync', onSync);
      window.removeEventListener('arcade:arena_shot', onShot);
    };
  }, [pid]);

  useEffect(() => {
    const down = (e) => { keysRef.current[e.key.toLowerCase()] = true; };
    const up = (e) => { keysRef.current[e.key.toLowerCase()] = false; };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);

    let lastSend = 0;
    const loop = setInterval(() => {
      const me = entitiesRef.current[pid];
      if (me && Date.now() >= (me.deadUntil || 0)) {
        let dx = 0, dy = 0;
        if (keysRef.current.w || keysRef.current.arrowup) dy -= 1;
        if (keysRef.current.s || keysRef.current.arrowdown) dy += 1;
        if (keysRef.current.a || keysRef.current.arrowleft) dx -= 1;
        if (keysRef.current.d || keysRef.current.arrowright) dx += 1;
        if (dx || dy) {
          const nx = Math.max(20, Math.min(620, myPosRef.current.x + dx * 6.5));
          const ny = Math.max(20, Math.min(360, myPosRef.current.y + dy * 6.5));
          myPosRef.current = { x: nx, y: ny };
          me.x = nx; me.y = ny;
          if (Date.now() - lastSend > 55) {
            lastSend = Date.now();
            send({ type: 'arena_move', x: nx, y: ny });
          }
        }
      }

      const cv = canvasRef.current;
      if (!cv) return;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#18181b';
      ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.strokeStyle = '#27272a';
      ctx.lineWidth = 1;
      for (let x = 0; x < 640; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 380); ctx.stroke(); }
      for (let y = 0; y < 380; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(640, y); ctx.stroke(); }

      // Shots
      shotsRef.current = shotsRef.current.filter((s) => s.life > 0);
      for (const s of shotsRef.current) {
        s.x += s.vx * 18;
        s.y += s.vy * 18;
        s.life -= 1;
        ctx.fillStyle = s.color || '#fde047';
        ctx.beginPath(); ctx.arc(s.x, s.y, 4.5, 0, Math.PI * 2); ctx.fill();
      }

      // Players
      for (const [id, ent] of Object.entries(entitiesRef.current)) {
        if (Date.now() < (ent.deadUntil || 0)) continue;
        const pl = room.players.find((p) => p.id === id);
        ctx.fillStyle = ent.color || '#f97316';
        ctx.beginPath(); ctx.arc(ent.x, ent.y, 15, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = id === pid ? '#fff' : '#000';
        ctx.lineWidth = id === pid ? 3 : 1.5;
        ctx.stroke();
        // HP dots
        for (let h = 0; h < (ent.hp || 0); h++) {
          ctx.fillStyle = '#4ade80';
          ctx.fillRect(ent.x - 10 + h * 7, ent.y - 24, 5, 3);
        }
        ctx.fillStyle = '#e4e4e7';
        ctx.font = 'bold 10px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(pl?.name || 'Bot', ent.x, ent.y + 27);
      }
    }, 33);

    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      clearInterval(loop);
    };
  }, [pid, room.players, send]);

  const fire = (e) => {
    const cv = canvasRef.current;
    const r = cv.getBoundingClientRect();
    const tx = ((e.clientX - r.left) / r.width) * cv.width;
    const ty = ((e.clientY - r.top) / r.height) * cv.height;
    const dx = tx - myPosRef.current.x;
    const dy = ty - myPosRef.current.y;
    const len = Math.hypot(dx, dy) || 1;
    sfx.drop();
    send({ type: 'arena_fire', vx: dx / len, vy: dy / len });
  };

  const nudge = (dx, dy) => {
    const me = entitiesRef.current[pid];
    if (!me || Date.now() < (me.deadUntil || 0)) return;
    const nx = Math.max(20, Math.min(620, myPosRef.current.x + dx * 24));
    const ny = Math.max(20, Math.min(360, myPosRef.current.y + dy * 24));
    myPosRef.current = { x: nx, y: ny };
    me.x = nx; me.y = ny;
    send({ type: 'arena_move', x: nx, y: ny });
  };

  const holdTimerRef = useRef(null);
  const startHold = (dx, dy) => {
    nudge(dx, dy);
    if (holdTimerRef.current) clearInterval(holdTimerRef.current);
    holdTimerRef.current = setInterval(() => nudge(dx, dy), 65);
  };
  const stopHold = () => {
    if (holdTimerRef.current) { clearInterval(holdTimerRef.current); holdTimerRef.current = null; }
  };
  useEffect(() => () => stopHold(), []);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#18181b] px-4 py-2.5 text-xs text-white">
        <span className="inline-flex items-center gap-1.5 font-bold text-orange-400"><Crosshair size={14} /> Arena Blaster · Tap arena to fire</span>
        <span className="font-mono-num font-bold">Kills: {myKills}</span>
      </div>
      <canvas ref={canvasRef} width={640} height={380} onClick={fire} className="h-auto w-full touch-none cursor-crosshair rounded-2xl border border-black/10 shadow-lg" />
      <div className="mx-auto grid w-44 grid-cols-3 gap-2 sm:hidden">
        <div />
        <button type="button" onPointerDown={(e) => { e.preventDefault(); startHold(0, -1); }} onPointerUp={stopHold} onPointerLeave={stopHold} onPointerCancel={stopHold} className="h-12 touch-none select-none rounded-xl border-2 border-[#18181b] bg-zinc-200 text-sm font-bold shadow-[0_3px_0_#18181b] active:translate-y-0.5 active:shadow-none">↑</button>
        <div />
        <button type="button" onPointerDown={(e) => { e.preventDefault(); startHold(-1, 0); }} onPointerUp={stopHold} onPointerLeave={stopHold} onPointerCancel={stopHold} className="h-12 touch-none select-none rounded-xl border-2 border-[#18181b] bg-zinc-200 text-sm font-bold shadow-[0_3px_0_#18181b] active:translate-y-0.5 active:shadow-none">←</button>
        <button type="button" onPointerDown={(e) => { e.preventDefault(); startHold(0, 1); }} onPointerUp={stopHold} onPointerLeave={stopHold} onPointerCancel={stopHold} className="h-12 touch-none select-none rounded-xl border-2 border-[#18181b] bg-zinc-200 text-sm font-bold shadow-[0_3px_0_#18181b] active:translate-y-0.5 active:shadow-none">↓</button>
        <button type="button" onPointerDown={(e) => { e.preventDefault(); startHold(1, 0); }} onPointerUp={stopHold} onPointerLeave={stopHold} onPointerCancel={stopHold} className="h-12 touch-none select-none rounded-xl border-2 border-[#18181b] bg-zinc-200 text-sm font-bold shadow-[0_3px_0_#18181b] active:translate-y-0.5 active:shadow-none">→</button>
      </div>
    </div>
  );
}

// 3. TUG-OF-WAR (Red vs Blue!)
export function TugGame({ room, pid, send }) {
  const gs = room.gameState || {};
  const myTeam = gs.teams?.[pid] || 'red';
  const rope = gs.rope || 0; // -100 red .. +100 blue
  const markerPct = 50 + rope / 2;

  return (
    <div className="space-y-4 text-center">
      <div className="rounded-3xl bg-[#18181b] p-6 text-white space-y-4">
        <div className="text-xs font-bold uppercase tracking-widest text-zinc-400">Team Tug-of-War · You are Team <span className={myTeam === 'red' ? 'text-rose-400' : 'text-sky-400'}>{myTeam.toUpperCase()}</span></div>
        <div className="relative h-8 w-full overflow-hidden rounded-full bg-gradient-to-r from-rose-500 via-zinc-700 to-sky-500">
          <div className="absolute top-0 bottom-0 left-1/2 w-0.5 bg-white/50" />
          <div className="absolute top-1 h-6 w-6 -translate-x-1/2 rounded-full border-4 border-white bg-amber-400 shadow-lg transition-all duration-75" style={{ left: `${markerPct}%` }} />
        </div>
        {gs.winner && <div className="font-display text-3xl font-bold">Team {gs.winner.toUpperCase()} Wins! 🎉</div>}
      </div>

      {gs.winner ? (
        <button type="button" onClick={() => send({ type: 'tug_next' })} className="rounded-full bg-[#18181b] px-6 py-2.5 text-sm font-bold text-white">Play Again</button>
      ) : (
        <button type="button" onPointerDown={(e) => { e.preventDefault(); sfx.drop(); send({ type: 'tug_pull' }); }} className={`h-24 w-full touch-none select-none rounded-3xl text-2xl font-extrabold text-white shadow-xl active:scale-95 ${myTeam === 'red' ? 'bg-rose-500' : 'bg-sky-500'}`}>
          PULL FOR {myTeam.toUpperCase()}! 💪
        </button>
      )}
    </div>
  );
}

// 5. OFFICE IMPOSTOR (Hold-to-Peek Secret Card, 30s Clue -> 20s Voting, Multi-Round Rules!)
export function ImpostorGame({ room, pid, impostorRole, send }) {
  const gs = room.gameState || {};
  const isHost = room.hostId === pid;
  const cfg = gs.config || { mode: 'classic', impostorCount: 1, maxRounds: 3, hintMode: 'off', tieRule: 'skip', answerSec: 15, voteSec: 20, lastChance: true, category: 'all' };
  const hostPlayer = room.players.find((p) => p.id === room.hostId);
  const votes = gs.votes || {};
  const aliveIds = gs.aliveIds || room.players.filter((p) => p.connected).map((p) => p.id);
  const aliveOnline = aliveIds.filter((id) => room.players.some((p) => p.id === id && p.connected));
  const amAlive = aliveIds.includes(pid);
  const eliminatedIds = gs.eliminatedIds || [];
  const undercoverPlayer = gs.undercoverId ? room.players.find((p) => p.id === gs.undercoverId) : null;
  const impNames = (gs.impostorIds || (gs.impostorId ? [gs.impostorId] : []))
    .filter((id) => id !== gs.undercoverId)
    .map((id) => room.players.find((p) => p.id === id)?.name || 'Unknown');

  const [holding, setHolding] = useState(false);
  const [holdPct, setHoldPct] = useState(100);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [draftCfg, setDraftCfg] = useState(cfg);
  const [customWord, setCustomWord] = useState('');
  const [finalGuess, setFinalGuess] = useState('');
  const [secsLeft, setSecsLeft] = useState(0);
  const capTimerRef = useRef(null);
  const holdRafRef = useRef(null);

  const myVote = votes[pid];
  const [clueDraft, setClueDraft] = useState('');

  useEffect(() => { setDraftCfg(cfg); }, [gs.round, gs.phase]);
  useEffect(() => { setClueDraft(''); }, [gs.turnIdx, gs.round, gs.phase]);

  // Immediately hide role when phase or round changes
  useEffect(() => {
    setHolding(false);
    setHoldPct(100);
    if (capTimerRef.current) { clearTimeout(capTimerRef.current); capTimerRef.current = null; }
    if (holdRafRef.current) { cancelAnimationFrame(holdRafRef.current); holdRafRef.current = null; }
  }, [gs.phase, gs.round]);

  // Live countdown timer for Answer, Voting, and Impostor Last-Chance Guess phases
  useEffect(() => {
    if ((gs.phase !== 'answer' && gs.phase !== 'voting' && gs.phase !== 'impostor_guess') || !gs.endsAt) {
      setSecsLeft(0);
      return undefined;
    }
    const tick = () => setSecsLeft(Math.max(0, Math.ceil((gs.endsAt - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, [gs.phase, gs.endsAt]);

  useEffect(() => {
    if (gs.phase === 'reveal') {
      sfx.win();
      fireConfetti({ particleCount: 70 });
    }
  }, [gs.phase]);

  useEffect(() => () => {
    if (capTimerRef.current) clearTimeout(capTimerRef.current);
    if (holdRafRef.current) cancelAnimationFrame(holdRafRef.current);
  }, []);

  // UNIQUE Hold-only peek: visible ONLY while pressing, smooth 2.5s shrinking neon bar!
  const startHold = (e) => {
    e.preventDefault();
    sfx.pop();
    setHolding(true);
    setHoldPct(100);
    const t0 = performance.now();
    const tickBar = () => {
      const p = Math.max(0, 100 - ((performance.now() - t0) / 2500) * 100);
      setHoldPct(p);
      if (p > 0) holdRafRef.current = requestAnimationFrame(tickBar);
    };
    holdRafRef.current = requestAnimationFrame(tickBar);
    if (capTimerRef.current) clearTimeout(capTimerRef.current);
    capTimerRef.current = setTimeout(() => {
      setHolding(false);
      setHoldPct(100);
    }, 2500);
  };
  const stopHold = () => {
    if (capTimerRef.current) { clearTimeout(capTimerRef.current); capTimerRef.current = null; }
    if (holdRafRef.current) { cancelAnimationFrame(holdRafRef.current); holdRafRef.current = null; }
    setHolding(false);
    setHoldPct(100);
  };

  const orderedVotePlayers = (gs.voteOrder?.length ? gs.voteOrder : aliveOnline)
    .map((id) => room.players.find((p) => p.id === id))
    .filter((p) => p && p.connected && aliveIds.includes(p.id) && p.id !== pid);

  const votedCount = Object.keys(votes).filter((id) => aliveOnline.includes(id)).length;
  const lr = gs.lastRound;
  const phaseMax = gs.phase === 'impostor_guess' ? 15 : gs.phase === 'voting' ? (cfg.voteSec || 20) : (cfg.answerSec || 15);

  return (
    <div className="space-y-4">
      {/* Clean 4-Step Phase Stepper so everyone instantly knows the flow */}
      <div className="no-scrollbar flex flex-nowrap items-center gap-1 overflow-x-auto text-[10px] font-black uppercase tracking-wider">
        {[
          ['answer', '1. Clues'],
          ['voting', '2. Vote'],
          ['impostor_guess', '3. Final Guess'],
          ['reveal', '4. Winner'],
        ].map(([k, label]) => {
          const active = gs.phase === k || (k === 'voting' && gs.phase === 'round_result');
          return (
            <span
              key={k}
              className={`shrink-0 rounded-full px-2.5 py-1 transition ${
                active
                  ? 'bg-[#18181b] text-amber-300 shadow-sm'
                  : 'bg-white text-zinc-400 ring-1 ring-black/8'
              }`}
            >
              {label}
            </span>
          );
        })}
      </div>

      {/* Round Header + Phase Timer + Rules */}
      <div className="space-y-1.5 rounded-2xl bg-[#18181b] px-4 py-2.5 text-xs font-bold text-white">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2">
            <span className="text-amber-300">🕵️ R{gs.round || 1}/{cfg.maxRounds}</span>
            <span className={gs.phase === 'voting' || gs.phase === 'impostor_guess' ? 'text-rose-400' : 'text-emerald-400'}>
              {gs.phase === 'answer' ? '🗣️ CLUES' : gs.phase === 'voting' ? '🗳️ VOTE' : gs.phase === 'impostor_guess' ? '🎯 LAST CHANCE' : gs.phase === 'round_result' ? 'RESULT' : 'DONE'}
            </span>
            <span className="text-zinc-400">· {aliveOnline.length} alive</span>
          </span>
          <div className="flex items-center gap-2">
            {(gs.phase === 'answer' || gs.phase === 'voting' || gs.phase === 'impostor_guess') && gs.endsAt && (
              <span className={`font-mono-num rounded-full px-2.5 py-0.5 text-[11px] font-black ${secsLeft <= 8 ? 'bg-rose-600 text-white' : 'bg-white/15 text-amber-300'}`}>
                {secsLeft}s
              </span>
            )}
            {isHost ? (
              <button type="button" onClick={() => setRulesOpen((v) => !v)} className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-1 text-[10px] font-bold text-amber-200 hover:bg-amber-400/30">
                <Settings2 size={11} /> Rules
              </button>
            ) : hostPlayer ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/15 px-2.5 py-0.5 text-[10px] font-bold text-amber-200">
                👑 Host: {hostPlayer.name}
              </span>
            ) : null}
          </div>
        </div>
        {(gs.phase === 'answer' || gs.phase === 'voting' || gs.phase === 'impostor_guess') && gs.endsAt && (
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className={`h-full rounded-full transition-all duration-200 ${gs.phase === 'voting' ? 'bg-rose-500' : secsLeft <= 8 ? 'bg-amber-400' : 'bg-emerald-400'}`}
              style={{ width: `${Math.min(100, (secsLeft / phaseMax) * 100)}%` }}
            />
          </div>
        )}
      </div>

      {/* Compact Active Rules Bar (imposter.app style!) */}
      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
        <span className="rounded-full bg-indigo-950 px-2.5 py-0.5 uppercase text-indigo-200">
          {cfg.mode === 'undercover' ? '🎭 Undercover' : cfg.mode === 'chaos' ? '💥 Chaos' : '🕵️ Classic'}
        </span>
        <span className="rounded-full bg-zinc-200/80 px-2.5 py-0.5 text-zinc-700">
          {cfg.category === 'all' ? 'All Packs (108)' : cfg.category}
        </span>
        <span className="rounded-full bg-zinc-200/80 px-2.5 py-0.5 text-zinc-700">
          {cfg.answerSec}s/turn · {cfg.voteSec}s vote
        </span>
        {cfg.lastChance !== false && (
          <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-rose-800">🎯 Steal ON</span>
        )}
      </div>

      {/* Host Configurable Rules Drawer */}
      {isHost && rulesOpen && (
        <div className="space-y-3 rounded-2xl border border-indigo-400/30 bg-[#0f1117] p-4 text-xs text-white shadow-xl">
          <div className="font-bold uppercase tracking-wider text-indigo-300">Match Setup (imposter.app Modes)</div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <label className="space-y-1 font-semibold text-zinc-300">
              Game Mode
              <select value={draftCfg.mode || 'classic'} onChange={(e) => setDraftCfg((c) => ({ ...c, mode: e.target.value }))} className="h-9 w-full rounded-lg border border-white/15 bg-white/10 px-2 text-white">
                <option value="classic" className="text-black">Classic (Mr. White)</option>
                <option value="undercover" className="text-black">Undercover (Twin Word)</option>
                <option value="chaos" className="text-black">Chaos (Impostor + Undercover)</option>
              </select>
            </label>
            <label className="space-y-1 font-semibold text-zinc-300">
              Impostors
              <select value={draftCfg.impostorCount} onChange={(e) => setDraftCfg((c) => ({ ...c, impostorCount: Number(e.target.value) }))} className="h-9 w-full rounded-lg border border-white/15 bg-white/10 px-2 text-white">
                <option value={1} className="text-black">1 Impostor</option>
                <option value={2} className="text-black">2 Impostors (5+P)</option>
              </select>
            </label>
            <label className="space-y-1 font-semibold text-zinc-300">
              Max Rounds
              <select value={draftCfg.maxRounds} onChange={(e) => setDraftCfg((c) => ({ ...c, maxRounds: Number(e.target.value) }))} className="h-9 w-full rounded-lg border border-white/15 bg-white/10 px-2 text-white">
                <option value={2} className="text-black">2 Rounds</option>
                <option value={3} className="text-black">3 Rounds</option>
                <option value={4} className="text-black">4 Rounds</option>
              </select>
            </label>
            <label className="space-y-1 font-semibold text-zinc-300">
              Word Pack
              <select value={draftCfg.category || 'all'} onChange={(e) => setDraftCfg((c) => ({ ...c, category: e.target.value }))} className="h-9 w-full rounded-lg border border-white/15 bg-white/10 px-2 text-white">
                <option value="all" className="text-black">All Mixed (108)</option>
                <option value="Nepal Specials" className="text-black">🇳🇵 Nepal Specials</option>
                <option value="Food & Drink" className="text-black">Food &amp; Drink</option>
                <option value="Animals & Nature" className="text-black">Animals &amp; Nature</option>
                <option value="Objects & Tech" className="text-black">Objects &amp; Tech</option>
                <option value="Travel" className="text-black">Travel</option>
                <option value="Outdoors" className="text-black">Outdoors</option>
                <option value="Indoors" className="text-black">Indoors</option>
                <option value="Work & Study" className="text-black">Work &amp; Study</option>
                <option value="Leisure" className="text-black">Leisure</option>
                <option value="Event" className="text-black">Event</option>
                <option value="Public Place" className="text-black">Public Place</option>
              </select>
            </label>
            <label className="space-y-1 font-semibold text-zinc-300">
              Category Hint
              <select value={draftCfg.hintMode} onChange={(e) => setDraftCfg((c) => ({ ...c, hintMode: e.target.value }))} className="h-9 w-full rounded-lg border border-white/15 bg-white/10 px-2 text-white">
                <option value="off" className="text-black">Off (Hardest)</option>
                <option value="vague" className="text-black">Broad Pack Name</option>
              </select>
            </label>
            <label className="space-y-1 font-semibold text-zinc-300">
              On Tie Vote
              <select value={draftCfg.tieRule} onChange={(e) => setDraftCfg((c) => ({ ...c, tieRule: e.target.value }))} className="h-9 w-full rounded-lg border border-white/15 bg-white/10 px-2 text-white">
                <option value="skip" className="text-black">No Elimination</option>
                <option value="random" className="text-black">Random Eject</option>
              </select>
            </label>
            <label className="space-y-1 font-semibold text-zinc-300">
              Per-Turn Clue
              <select value={draftCfg.answerSec} onChange={(e) => setDraftCfg((c) => ({ ...c, answerSec: Number(e.target.value) }))} className="h-9 w-full rounded-lg border border-white/15 bg-white/10 px-2 text-white">
                <option value={10} className="text-black">10s / player</option>
                <option value={15} className="text-black">15s / player</option>
                <option value={20} className="text-black">20s / player</option>
                <option value={30} className="text-black">30s / player</option>
              </select>
            </label>
            <label className="space-y-1 font-semibold text-zinc-300">
              Vote Deadline
              <select value={draftCfg.voteSec} onChange={(e) => setDraftCfg((c) => ({ ...c, voteSec: Number(e.target.value) }))} className="h-9 w-full rounded-lg border border-white/15 bg-white/10 px-2 text-white">
                <option value={15} className="text-black">15s</option>
                <option value={20} className="text-black">20s</option>
                <option value={30} className="text-black">30s</option>
              </select>
            </label>
            <label className="space-y-1 font-semibold text-zinc-300">
              Last-Chance Guess
              <select value={draftCfg.lastChance === false ? 'off' : 'on'} onChange={(e) => setDraftCfg((c) => ({ ...c, lastChance: e.target.value === 'on' }))} className="h-9 w-full rounded-lg border border-white/15 bg-white/10 px-2 text-white">
                <option value="on" className="text-black">On (15s Steal)</option>
                <option value="off" className="text-black">Off</option>
              </select>
            </label>
          </div>
          <label className="block space-y-1 font-semibold text-zinc-300">
            Optional Custom Word <span className="font-normal text-zinc-400">(use &quot;Word A / Word B&quot; for Undercover!)</span>
            <input
              value={customWord}
              onChange={(e) => setCustomWord(e.target.value)}
              maxLength={60}
              placeholder="e.g. Momo / Dumpling or Kathmandu Office"
              className="h-9 w-full rounded-lg border border-white/15 bg-white/10 px-3 text-base text-white placeholder:text-zinc-500 sm:text-xs"
            />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRulesOpen(false)} className="rounded-full px-3 py-1.5 font-semibold text-zinc-400">Cancel</button>
            <button
              type="button"
              onClick={() => {
                send({ type: 'impostor_config', config: { ...draftCfg, customWord: customWord.trim() } });
                setCustomWord('');
                setRulesOpen(false);
              }}
              className="rounded-full bg-indigo-500 px-5 py-1.5 font-black text-white hover:bg-indigo-400"
            >
              Apply &amp; Start Match
            </button>
          </div>
        </div>
      )}

      {/* Secret Role Card — HOLD ONLY to peek (instant hide on release + 2.5s hard cap!) */}
      {gs.phase === 'impostor_guess' ? null : gs.phase === 'reveal' ? (
        <div className={`space-y-2 rounded-3xl p-6 text-center text-white shadow-xl ${gs.winner === 'crew' ? 'bg-gradient-to-br from-emerald-600 to-teal-700' : 'bg-gradient-to-br from-rose-600 to-purple-900'}`}>
          <div className="text-xs font-black uppercase tracking-widest text-amber-200">
            {gs.winner === 'crew' ? '🎉 CREW WINS!' : '😈 IMPOSTOR WINS!'}
          </div>
          <div className="font-display text-3xl font-black">
            {impNames.length > 0 && `${impNames.join(' & ')} ${impNames.length > 1 ? 'were Impostors' : 'was the Impostor'}`}
            {impNames.length > 0 && undercoverPlayer ? ' · ' : ''}
            {undercoverPlayer && `${undercoverPlayer.name} was Undercover`}
          </div>
          <div className="text-sm text-white/90">
            Secret word: <strong className="rounded-lg bg-black/25 px-2 py-0.5 text-amber-200">{gs.secretPlace}</strong>
            {gs.undercoverWord && (
              <span className="ml-2">
                · Undercover word: <strong className="rounded-lg bg-sky-500/30 px-2 py-0.5 text-sky-200">{gs.undercoverWord}</strong>
              </span>
            )}
            {gs.impostorFinalGuess && (
              <span className="ml-2 text-xs text-white/75">(Final guess: “{gs.impostorFinalGuess}”)</span>
            )}
          </div>
          {(gs.history || []).length > 0 && (
            <div className="mt-3 space-y-1 rounded-2xl bg-black/25 p-3 text-left text-[11px]">
              {gs.history.map((h) => (
                <div key={h.round} className="flex justify-between gap-2">
                  <span className="font-bold">R{h.round}:</span>
                  <span>
                    {h.outcome === 'ejected'
                      ? `${h.ejectedName} ejected (${h.ejectedRole.toUpperCase()})`
                      : h.outcome === 'tie' ? 'Tie — nobody ejected' : 'Skipped — nobody ejected'}
                  </span>
                </div>
              ))}
            </div>
          )}
          <div className="pt-2">
            <button type="button" onClick={() => send({ type: 'impostor_next' })} className="rounded-full bg-white px-6 py-2.5 text-xs font-black text-[#18181b] shadow">
              Play Again (Fresh Word)
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onPointerDown={startHold}
          onPointerUp={stopHold}
          onPointerLeave={stopHold}
          onPointerCancel={stopHold}
          onContextMenu={(e) => e.preventDefault()}
          className={`relative w-full overflow-hidden touch-none select-none rounded-3xl border-2 p-7 text-center text-white shadow-2xl transition ${
            !holding
              ? 'border-indigo-400/50 bg-gradient-to-br from-[#0f1117] via-[#1b1636] to-[#0f172a] active:scale-[0.99]'
              : impostorRole?.isImpostor
                ? 'border-rose-400 bg-gradient-to-br from-rose-600 via-red-800 to-[#18070f]'
                : 'border-emerald-400 bg-gradient-to-br from-emerald-600 via-teal-800 to-[#06201a]'
          }`}
        >
          {holding && (
            <div className="absolute inset-x-0 top-0 h-1.5 bg-black/30">
              <div className="h-full bg-amber-300 transition-[width] duration-75" style={{ width: `${holdPct}%` }} />
            </div>
          )}
          {!holding ? (
            <div className="space-y-2 py-3">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-500/20 ring-2 ring-indigo-400/40">
                <Eye size={28} className="text-indigo-200" />
              </div>
              <div className="font-display text-2xl font-black tracking-wide">PRESS &amp; HOLD TO PEEK</div>
              <div className="text-[11px] font-semibold text-indigo-200/80">Secret card · Hides instantly when you release</div>
            </div>
          ) : impostorRole?.isImpostor ? (
            <div className="space-y-1.5 py-2">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest text-amber-200">
                <EyeOff size={13} /> Release to lock card
              </div>
              <div className="font-display text-3xl font-black sm:text-4xl">YOU ARE THE IMPOSTOR</div>
              <div className="text-xs text-rose-100">
                {impostorRole.hint ? <>Pack hint: <strong>{impostorRole.hint}</strong></> : 'No word — blend in with everyone else!'}
              </div>
            </div>
          ) : (
            <div className="space-y-1.5 py-2">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest text-amber-200">
                <EyeOff size={13} /> Release to lock card
              </div>
              <div className="text-[11px] uppercase tracking-widest text-emerald-200">Your Secret Word</div>
              <div className="font-display text-3xl font-black sm:text-4xl">{impostorRole?.place || '…'}</div>
            </div>
          )}
        </button>
      )}

      {/* Phase 1: Turn-by-Turn Clue Queue with Inline Input & Same-Room Spoken Button */}
      {gs.phase === 'answer' && (() => {
        const turnOrder = gs.turnOrder || aliveOnline;
        const turnIdx = gs.turnIdx || 0;
        const curPlayer = room.players.find((p) => p.id === gs.currentTurnId);
        const firstPlayer = room.players.find((p) => p.id === turnOrder[0]);
        const nextPlayer = room.players.find((p) => p.id === turnOrder[turnIdx + 1]);
        const isMyTurn = gs.currentTurnId === pid;
        const submitInlineClue = (e) => {
          e.preventDefault();
          const txt = clueDraft.trim();
          if (!txt) return;
          sfx.pop();
          send({ type: 'impostor_turn_done', clue: txt });
          setClueDraft('');
        };
        return (
          <div className="space-y-3 rounded-2xl border-2 border-emerald-300 bg-emerald-50 p-4 text-xs text-emerald-950">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-display text-lg font-bold">
                {isMyTurn
                  ? `🔥 YOUR TURN! (${secsLeft}s)`
                  : `🗣️ ${curPlayer?.avatar || ''} ${curPlayer?.name || 'Player'}'s turn (${secsLeft}s)`}
              </div>
              <span className="font-mono-num rounded-full bg-emerald-200 px-2.5 py-0.5 text-[10px] font-black text-emerald-950">
                Turn {Math.min(turnOrder.length, turnIdx + 1)}/{turnOrder.length}
              </span>
            </div>

            {turnIdx === 0 && firstPlayer && (
              <div className="rounded-xl bg-amber-100 px-3 py-1.5 text-[11px] font-bold text-amber-950">
                🎲 Random pick: <strong>{firstPlayer.avatar} {firstPlayer.name}</strong> goes FIRST this round!
              </div>
            )}

            {/* Turn Order Queue */}
            <div className="flex flex-wrap gap-1.5">
              {turnOrder.map((id, i) => {
                const pl = room.players.find((p) => p.id === id);
                if (!pl) return null;
                const done = i < turnIdx;
                const active = i === turnIdx;
                const clueText = gs.clues?.[id];
                return (
                  <div
                    key={id}
                    className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition ${
                      active
                        ? 'border-emerald-600 bg-[#18181b] text-amber-300 shadow-sm'
                        : done
                          ? 'border-emerald-200 bg-white/90 text-emerald-800'
                          : 'border-black/10 bg-white/60 text-zinc-500'
                    }`}
                  >
                    <span>{done ? '✅' : active ? '🔥' : `${i + 1}.`} {pl.avatar} {pl.name}</span>
                    {clueText && <span className="ml-1 font-normal opacity-85">· “{clueText}”</span>}
                  </div>
                );
              })}
            </div>

            {/* Inline Clue Box + Spoken Button (works seamlessly in same room OR online!) */}
            {isMyTurn ? (
              <form onSubmit={submitInlineClue} className="space-y-2 pt-1">
                <div className="flex gap-2">
                  <input
                    value={clueDraft}
                    onChange={(e) => setClueDraft(e.target.value)}
                    maxLength={60}
                    placeholder="Type 1-word / short clue…"
                    className="h-11 min-w-0 flex-1 rounded-xl border-2 border-emerald-500 bg-white px-3 text-base text-[#18181b] focus:outline-none sm:text-sm"
                  />
                  <button
                    type="submit"
                    disabled={!clueDraft.trim()}
                    className="shrink-0 rounded-xl bg-emerald-600 px-4 text-xs font-black text-white disabled:opacity-40"
                  >
                    Send →
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => { sfx.pop(); send({ type: 'impostor_turn_done' }); }}
                  className="w-full rounded-xl border border-emerald-400 bg-white py-2 text-[11px] font-black text-emerald-800 hover:bg-emerald-100 active:scale-[0.99]"
                >
                  🗣️ I Said It Out Loud (Next: {nextPlayer ? nextPlayer.name : 'Voting!'}) →
                </button>
              </form>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-emerald-800">
                  {nextPlayer ? `Up next: ${nextPlayer.avatar} ${nextPlayer.name}` : 'After this turn → Voting opens!'}
                </span>
                {isHost && (
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => { sfx.pop(); send({ type: 'impostor_turn_done' }); }}
                      className="rounded-full bg-emerald-600 px-3.5 py-1.5 text-[11px] font-bold text-white"
                    >
                      Skip Turn →
                    </button>
                    <button
                      type="button"
                      onClick={() => send({ type: 'impostor_start_vote' })}
                      className="rounded-full bg-[#18181b] px-3.5 py-1.5 text-[11px] font-bold text-white"
                    >
                      Vote Now
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {/* Imposter.app Signature Twist: Caught Impostor's 15s Last-Chance Guess! */}
      {gs.phase === 'impostor_guess' && (() => {
        const caughtImp = room.players.find((p) => p.id === gs.caughtImpId);
        const amCaught = gs.caughtImpId === pid;
        return (
          <div className="space-y-3 rounded-3xl border-4 border-[#18181b] bg-gradient-to-br from-rose-700 via-red-800 to-purple-950 p-6 text-center text-white shadow-2xl">
            <div className="text-[11px] font-black uppercase tracking-widest text-amber-300">
              🎯 LAST-CHANCE STEAL ({secsLeft}s left!)
            </div>
            <h2 className="font-display text-2xl font-black sm:text-3xl">
              {amCaught ? 'You were caught! Guess the secret location to STEAL THE WIN!' : `${caughtImp?.avatar || ''} ${caughtImp?.name || 'Impostor'} was caught — guessing the word!`}
            </h2>
            {amCaught ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!finalGuess.trim()) return;
                  send({ type: 'impostor_guess', guess: finalGuess.trim() });
                  setFinalGuess('');
                }}
                className="mx-auto flex max-w-sm gap-2 pt-1"
              >
                <input
                  autoFocus
                  value={finalGuess}
                  onChange={(e) => setFinalGuess(e.target.value)}
                  placeholder="Type the secret location…"
                  className="h-12 min-w-0 flex-1 rounded-xl bg-white px-4 text-base font-bold text-[#18181b] sm:text-sm"
                />
                <button type="submit" disabled={!finalGuess.trim()} className="rounded-xl bg-amber-400 px-5 text-xs font-black text-[#18181b] disabled:opacity-40">
                  Steal!
                </button>
              </form>
            ) : (
              <div className="text-xs font-semibold text-rose-100">Shhh — don&apos;t say the location out loud!</div>
            )}
          </div>
        );
      })()}

      {/* Per-Round Vote Tally Screen */}
      {gs.phase === 'round_result' && lr && (
        <div className="space-y-3 rounded-2xl border-2 border-black/15 bg-white p-5 text-center shadow-sm">
          <div className="text-[10px] font-black uppercase tracking-widest text-zinc-500">Round {lr.round} Vote Result</div>
          <div className="font-display text-2xl font-black text-[#18181b]">
            {lr.outcome === 'ejected'
              ? `${lr.ejectedName} was ejected — ${lr.ejectedRole === 'impostor' ? 'IMPOSTOR! 😈' : 'INNOCENT CREW 😬'}`
              : lr.outcome === 'tie' ? 'Vote Tied — Nobody Ejected!' : 'Skipped — Nobody Ejected!'}
          </div>
          <div className="flex flex-wrap justify-center gap-2 text-xs">
            {Object.entries(lr.counts || {}).map(([id, cnt]) => {
              const pl = room.players.find((x) => x.id === id);
              return (
                <span key={id} className="rounded-full bg-zinc-100 px-3 py-1 font-bold">
                  {pl?.avatar} {pl?.name || 'Player'}: {cnt}
                </span>
              );
            })}
            {lr.skips > 0 && <span className="rounded-full bg-amber-100 px-3 py-1 font-bold text-amber-900">Skip: {lr.skips}</span>}
          </div>
          <button type="button" onClick={() => send({ type: 'impostor_continue' })} className="rounded-full bg-[#18181b] px-6 py-2.5 text-xs font-bold text-white">
            Start Round {(gs.round || 1) + 1}/{cfg.maxRounds} ({cfg.answerSec || 30}s clue) →
          </button>
        </div>
      )}

      {/* Phase 2: 20s Voting Time (with All Clues Recap Board!) */}
      {gs.phase === 'voting' && (
        <div className="space-y-3">
          {Object.keys(gs.clues || {}).length > 0 && (
            <div className="space-y-1.5 rounded-2xl border border-black/10 bg-zinc-50 p-3 text-xs">
              <div className="text-[10px] font-black uppercase tracking-widest text-zinc-500">All Clues — Round {gs.round || 1}</div>
              <div className="flex flex-wrap gap-1.5">
                {(gs.turnOrder || aliveOnline).map((id) => {
                  const pl = room.players.find((p) => p.id === id);
                  const cl = gs.clues?.[id];
                  if (!pl || !cl) return null;
                  return (
                    <span key={id} className="rounded-xl border border-black/10 bg-white px-2.5 py-1 font-bold text-[#18181b]">
                      {pl.avatar} {pl.name}: <span className="font-normal text-zinc-600">“{cl}”</span>
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-rose-700">
            <span className="uppercase tracking-wider">
              {amAlive ? `🗳️ Vote Round ${gs.round || 1} (${votedCount}/${aliveOnline.length} voted · ${secsLeft}s left)` : '👻 You were ejected — spectating'}
            </span>
            {eliminatedIds.length > 0 && (
              <span className="text-[11px] font-semibold text-zinc-400">
                Out: {eliminatedIds.map((id) => room.players.find((p) => p.id === id)?.name).filter(Boolean).join(', ')}
              </span>
            )}
          </div>

          {amAlive && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {orderedVotePlayers.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => { sfx.move(); send({ type: 'impostor_vote', targetId: p.id }); }}
                  className={`rounded-xl border-2 p-3 text-xs font-bold transition active:scale-95 ${
                    myVote === p.id ? 'border-rose-500 bg-rose-50 text-rose-900 shadow-sm' : 'border-black/10 bg-white hover:border-rose-300'
                  }`}
                >
                  {p.avatar} {p.name}
                </button>
              ))}
              <button
                type="button"
                onClick={() => { sfx.move(); send({ type: 'impostor_vote', targetId: 'skip' }); }}
                className={`rounded-xl border-2 p-3 text-xs font-bold transition active:scale-95 ${
                  myVote === 'skip' ? 'border-amber-500 bg-amber-50 text-amber-900' : 'border-dashed border-black/20 bg-zinc-50 text-zinc-600'
                }`}
              >
                ⏭ Skip Vote
              </button>
            </div>
          )}

          {isHost && (
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => send({ type: 'impostor_end_round' })} className="rounded-full border border-black/15 bg-white px-4 py-1.5 text-xs font-bold text-zinc-700">
                Tally Votes Now
              </button>
              <button type="button" onClick={() => send({ type: 'impostor_reveal' })} className="rounded-full border border-rose-200 bg-rose-50 px-4 py-1.5 text-xs font-semibold text-rose-700">
                End Match &amp; Reveal
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// 6. HOT POTATO BOMB
export function BombGame({ room, pid, send }) {
  const gs = room.gameState || {};
  const isHolder = gs.holderId === pid;
  const holderName = room.players.find((p) => p.id === gs.holderId)?.name || 'Player';
  const [secs, setSecs] = useState(10);

  useEffect(() => {
    const id = setInterval(() => {
      if (gs.explodesAt) setSecs(Math.max(0, Math.ceil((gs.explodesAt - Date.now()) / 1000)));
    }, 200);
    return () => clearInterval(id);
  }, [gs.explodesAt]);

  return (
    <div className="space-y-4 text-center">
      <div className={`rounded-3xl p-8 text-white shadow-xl ${gs.phase === 'boom' ? 'bg-rose-600' : isHolder ? 'bg-amber-600' : 'bg-[#18181b]'}`}>
        <Bomb size={36} className="mx-auto mb-2" />
        {gs.phase === 'boom' ? (
          <div className="font-display text-4xl font-bold">BOOM! {gs.boomName} exploded!</div>
        ) : (
          <>
            <div className="font-mono-num text-xs font-bold uppercase tracking-widest opacity-85">~{secs}s left</div>
            <div className="font-display mt-1 text-3xl font-bold">{isHolder ? `YOU HAVE THE BOMB! Solve: ${gs.question}` : `${holderName} has the bomb!`}</div>
          </>
        )}
      </div>
      {/* Challenge Kind Badge */}
      {gs.phase === 'ticking' && (
        <div className="flex justify-center">
          <span className="rounded-full bg-[#18181b] px-3 py-1 text-[10px] font-black uppercase tracking-widest text-amber-300">
            {gs.kind || 'MATH'} CHALLENGE
          </span>
        </div>
      )}
      {gs.phase === 'ticking' && isHolder && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(gs.opts || []).map((v) => (
            <button key={v} type="button" onPointerDown={(e) => { e.preventDefault(); sfx.move(); send({ type: 'bomb_answer', val: v }); }} className="min-h-[56px] touch-none select-none rounded-2xl border-2 border-black/15 bg-white px-2 font-mono-num text-base font-bold hover:border-amber-500 active:scale-95 sm:text-lg">
              {v}
            </button>
          ))}
        </div>
      )}
      {gs.phase === 'boom' && (
        <button type="button" onClick={() => send({ type: 'bomb_next' })} className="rounded-full bg-[#18181b] px-5 py-2 text-xs font-bold text-white">Next Bomb</button>
      )}
    </div>
  );
}

// 7. BUZZER BLITZ
export function BuzzerGame({ room, pid, send }) {
  const gs = room.gameState || {};
  const isHost = room.hostId === pid;
  const firstBuzz = (gs.buzzes || [])[0];
  const [timer, setTimer] = useState(10);

  useEffect(() => {
    if (!firstBuzz) { setTimer(10); return undefined; }
    const start = Date.now();
    const id = setInterval(() => {
      setTimer(Math.max(0, 10 - Math.floor((Date.now() - start) / 1000)));
    }, 250);
    return () => clearInterval(id);
  }, [firstBuzz?.id, gs.prompt]);

  return (
    <div className="space-y-4 text-center">
      <div className="rounded-2xl bg-[#18181b] p-5 text-white">
        <div className="flex items-center justify-center gap-2 text-[10px] font-bold uppercase tracking-widest text-amber-300">
          <span>Fastest Answer Wins!</span>
          {firstBuzz && (
            <span className={`font-mono-num rounded-full px-2 py-0.5 ${timer <= 3 ? 'bg-rose-600 text-white' : 'bg-white/15 text-white'}`}>
              {timer}s to speak
            </span>
          )}
        </div>
        <div className="font-display mt-1 text-2xl font-bold sm:text-3xl">{gs.prompt}</div>
      </div>
      <button type="button" onPointerDown={(e) => { e.preventDefault(); sfx.score(); send({ type: 'buzzer_hit' }); }} className="flex h-36 w-full touch-none select-none items-center justify-center gap-2 rounded-3xl bg-rose-500 text-3xl font-extrabold text-white shadow-xl active:scale-95">
        <Zap size={30} /> BUZZ IN!
      </button>
      {(gs.buzzes || []).length > 0 && (
        <div className="rounded-2xl border border-black/10 bg-white p-4 text-left text-xs">
          <div className="mb-2 flex items-center gap-1.5 font-bold uppercase text-zinc-500"><Trophy size={13} className="text-amber-500" /> Buzzer Order</div>
          <div className="divide-y divide-black/5">
            {gs.buzzes.map((b, i) => (
              <div key={b.id} className="flex items-center justify-between gap-2 py-1.5">
                <span>#{i + 1} <strong>{b.avatar} {b.name}</strong></span>
                <div className="flex items-center gap-2">
                  <span className="font-mono-num text-emerald-700">{b.ms} ms</span>
                  {isHost && (
                    <button
                      type="button"
                      onClick={() => { sfx.win(); send({ type: 'buzzer_award', targetId: b.id }); }}
                      className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-bold text-white"
                    >
                      ✓ +50
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      <button type="button" onClick={() => send({ type: 'buzzer_reset' })} className="rounded-full bg-[#18181b] px-5 py-2 text-xs font-bold text-white">Next Prompt</button>
    </div>
  );
}

// 8. BAGCHAL ONLINE 1v1
export function BagchalOnlineGame({ room, pid, send }) {
  const gs = room.gameState || {};
  const [selected, setSelected] = useState(null);
  const nameOf = (id) => room.players.find((p) => p.id === id)?.name || 'Open slot';
  const mySide = pid === gs.gId ? 'G' : pid === gs.tId ? 'T' : null;
  const isTurn = !gs.winner && mySide && gs.turn === mySide;

  const validTargets = useMemo(() => {
    if (!isTurn || selected === null || !gs.board) return [];
    const out = [];
    if (gs.turn === 'T') {
      for (const j of getJumps(selected)) if (gs.board[j.mid] === 'G' && !gs.board[j.to]) out.push(j.to);
    }
    for (const n of getNeighbors(selected)) if (!gs.board[n]) out.push(n);
    return out;
  }, [gs.board, gs.turn, isTurn, selected]);

  const handleNode = (idx) => {
    if (!isTurn) return;
    if (gs.turn === 'G' && gs.goatsLeft > 0) {
      if (!gs.board[idx]) { sfx.move(); send({ type: 'bagchal_move', move: { type: 'place', to: idx } }); }
      return;
    }
    if (gs.board[idx] === gs.turn) { setSelected(idx === selected ? null : idx); return; }
    if (selected !== null) {
      if (gs.turn === 'T') {
        const jump = getJumps(selected).find((j) => j.to === idx && gs.board[j.mid] === 'G' && !gs.board[j.to]);
        if (jump) { sfx.score(); send({ type: 'bagchal_move', move: { type: 'capture', from: selected, mid: jump.mid, to: idx } }); setSelected(null); return; }
      }
      if (getNeighbors(selected).includes(idx) && !gs.board[idx]) {
        sfx.move(); send({ type: 'bagchal_move', move: { type: 'move', from: selected, to: idx } }); setSelected(null);
      }
    }
  };

  return (
    <div className="space-y-3 text-center">
      <div className="flex justify-between gap-2 text-xs font-bold">
        <div className={`flex-1 rounded-xl border p-2.5 ${gs.turn === 'G' ? 'border-emerald-500 bg-emerald-50' : 'border-black/10 bg-white'}`}>🐐 {nameOf(gs.gId)} ({gs.goatsLeft} left)</div>
        <div className={`flex-1 rounded-xl border p-2.5 ${gs.turn === 'T' ? 'border-amber-500 bg-amber-50' : 'border-black/10 bg-white'}`}>🐯 {nameOf(gs.tId)} ({gs.captured}/5)</div>
      </div>
      {(!gs.gId || !gs.tId) && !mySide && (
        <button type="button" onClick={() => send({ type: 'bagchal_join' })} className="rounded-full bg-[#18181b] px-5 py-2 text-xs font-bold text-white">Join Empty Seat</button>
      )}
      {gs.board && <BagchalBoard board={gs.board} selected={selected} validTargets={validTargets} onNodeClick={handleNode} disabled={!isTurn} />}
      {gs.winner && (
        <button type="button" onClick={() => send({ type: 'bagchal_rematch' })} className="rounded-full bg-[#18181b] px-5 py-2 text-xs font-bold text-white">Rematch (swap sides)</button>
      )}
    </div>
  );
}
