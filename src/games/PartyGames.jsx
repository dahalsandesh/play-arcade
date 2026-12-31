import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bomb, Crosshair, Flame, Trophy, Zap } from 'lucide-react';
import { getNeighbors, getJumps } from '../lib/bagchal.js';
import { BagchalBoard } from './GameBagchal.jsx';
import { sfx } from '../lib/sfx.js';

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

// 3. NITRO DASH (Chaotic Multi-Player Banana Sprint!)
export function NitroRushGame({ room, pid, send }) {
  const gs = room.gameState || {};
  const racers = room.players.map((p) => ({
    ...p,
    r: gs.racers?.[p.id] || { pos: 0, stunUntil: 0, color: '#f97316' },
  })).sort((a, b) => b.r.pos - a.r.pos);
  const myStun = Date.now() < (gs.racers?.[pid]?.stunUntil || 0);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === ' ' && gs.phase === 'racing') { e.preventDefault(); send({ type: 'rush_tap' }); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gs.phase, send]);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-[#18181b] p-5 text-white space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-amber-300">Nitro Dash · Round {gs.round || 1}</span>
          <button type="button" onClick={() => send({ type: 'rush_next' })} className="rounded-full bg-white/10 px-3 py-1 text-[11px]">Restart</button>
        </div>
        {racers.map((p) => {
          const rank = (gs.finishOrder || []).indexOf(p.id);
          const stunned = Date.now() < (p.r.stunUntil || 0);
          return (
            <div key={p.id} className="space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="font-bold">{p.avatar} {p.name} {stunned ? '🍌' : ''} {rank >= 0 ? ['🥇', '🥈', '🥉'][rank] || `#${rank + 1}` : ''}</span>
                <span className="font-mono-num">{Math.round(p.r.pos)}%</span>
              </div>
              <div className="h-3.5 w-full overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full transition-all duration-100" style={{ width: `${Math.max(4, p.r.pos)}%`, backgroundColor: stunned ? '#facc15' : p.r.color }} />
              </div>
            </div>
          );
        })}
      </div>
      {(gs.finishOrder || []).length > 0 && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-xs">
          <div className="mb-1.5 flex items-center gap-1.5 font-bold uppercase tracking-wider text-amber-900">
            <Trophy size={13} /> Finish Podium
          </div>
          <div className="flex flex-wrap gap-2">
            {gs.finishOrder.slice(0, 3).map((id, i) => {
              const p = room.players.find((x) => x.id === id);
              if (!p) return null;
              return (
                <span key={id} className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 font-bold text-zinc-900 ring-1 ring-amber-200">
                  {['🥇', '🥈', '🥉'][i]} {p.avatar} {p.name}
                </span>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <button type="button" disabled={myStun || gs.phase !== 'racing'} onClick={() => { sfx.move(); send({ type: 'rush_tap' }); }} className="flex h-20 touch-manipulation select-none items-center justify-center gap-2 rounded-2xl bg-orange-500 text-lg font-extrabold text-white shadow-lg active:scale-95 disabled:opacity-50">
          <Flame size={22} /> {myStun ? 'SLIPPED!' : 'BOOST!'}
        </button>
        <button type="button" disabled={gs.phase !== 'racing'} onClick={() => { sfx.flag(); send({ type: 'rush_drop' }); }} className="flex h-20 touch-manipulation select-none items-center justify-center gap-2 rounded-2xl border-2 border-amber-400 bg-amber-50 text-base font-extrabold text-amber-900 active:scale-95 disabled:opacity-50">
          🍌 Banana Leader
        </button>
      </div>
    </div>
  );
}

// 4. TUG-OF-WAR (Red vs Blue!)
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
        <button type="button" onClick={() => { sfx.drop(); send({ type: 'tug_pull' }); }} className={`h-24 w-full touch-manipulation select-none rounded-3xl text-2xl font-extrabold text-white shadow-xl active:scale-95 ${myTeam === 'red' ? 'bg-rose-500' : 'bg-sky-500'}`}>
          PULL FOR {myTeam.toUpperCase()}! 💪
        </button>
      )}
    </div>
  );
}

// 5. OFFICE IMPOSTOR (Find the Spy!)
export function ImpostorGame({ room, pid, impostorRole, send }) {
  const gs = room.gameState || {};
  const votes = gs.votes || {};
  const myVote = votes[pid];
  const impName = room.players.find((p) => p.id === gs.impostorId)?.name || 'Unknown';

  return (
    <div className="space-y-4">
      <div className="rounded-3xl bg-[#18181b] p-6 text-center text-white">
        {gs.phase === 'reveal' ? (
          <>
            <div className="text-xs font-bold uppercase text-amber-300">Impostor Revealed</div>
            <div className="font-display mt-1 text-3xl font-bold">{impName} was the Impostor!</div>
            <div className="mt-1 text-sm text-zinc-400">Secret location: <strong className="text-emerald-400">{gs.secretPlace}</strong></div>
          </>
        ) : impostorRole?.isImpostor ? (
          <>
            <div className="text-xs font-bold uppercase text-rose-400">Your Secret Role</div>
            <div className="font-display mt-1 text-4xl font-bold text-rose-300">YOU ARE THE IMPOSTOR</div>
            <div className="mt-1 text-xs text-zinc-400">Bluff! Hint: {impostorRole.hint}</div>
          </>
        ) : (
          <>
            <div className="text-xs font-bold uppercase text-emerald-400">Secret Location (Don’t say it!)</div>
            <div className="font-display mt-1 text-4xl font-bold">{impostorRole?.place || '…'}</div>
            <div className="mt-1 text-xs text-zinc-400">Ask clues &amp; vote out the Impostor.</div>
          </>
        )}
      </div>

      {gs.phase === 'discuss' && (
        <div className="space-y-2">
          <div className="text-xs font-bold uppercase text-zinc-500">Vote who is the Impostor ({Object.keys(votes).length} voted)</div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {room.players.filter((p) => p.id !== pid).map((p) => (
              <button key={p.id} type="button" onClick={() => { sfx.move(); send({ type: 'impostor_vote', targetId: p.id }); }} className={`rounded-xl border-2 p-3 text-xs font-bold ${myVote === p.id ? 'border-rose-500 bg-rose-50 text-rose-900' : 'border-black/10 bg-white'}`}>
                {p.avatar} {p.name}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => send({ type: 'impostor_reveal' })} className="rounded-full border border-black/15 bg-white px-4 py-1.5 text-xs font-semibold">Reveal Early</button>
        </div>
      )}

      {gs.phase === 'reveal' && (
        <button type="button" onClick={() => send({ type: 'impostor_next' })} className="rounded-full bg-[#18181b] px-5 py-2 text-xs font-bold text-white">New Round</button>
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
      {gs.phase === 'ticking' && isHolder && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(gs.opts || []).map((v) => (
            <button key={v} type="button" onClick={() => { sfx.move(); send({ type: 'bomb_answer', val: v }); }} className="h-14 rounded-2xl border-2 border-black/15 bg-white font-mono-num text-xl font-bold hover:border-amber-500">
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
export function BuzzerGame({ room, send }) {
  const gs = room.gameState || {};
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
      <button type="button" onClick={() => { sfx.score(); send({ type: 'buzzer_hit' }); }} className="flex h-36 w-full touch-manipulation select-none items-center justify-center gap-2 rounded-3xl bg-rose-500 text-3xl font-extrabold text-white shadow-xl active:scale-95">
        <Zap size={30} /> BUZZ IN!
      </button>
      {(gs.buzzes || []).length > 0 && (
        <div className="rounded-2xl border border-black/10 bg-white p-4 text-left text-xs">
          <div className="mb-2 flex items-center gap-1.5 font-bold uppercase text-zinc-500"><Trophy size={13} className="text-amber-500" /> Buzzer Order</div>
          <div className="divide-y divide-black/5">
            {gs.buzzes.map((b, i) => (
              <div key={b.id} className="flex justify-between py-1.5">
                <span>#{i + 1} <strong>{b.avatar} {b.name}</strong></span>
                <span className="font-mono-num text-emerald-700">{b.ms} ms</span>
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
