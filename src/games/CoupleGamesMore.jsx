import React, { useEffect, useRef, useState } from 'react';
import { Radio, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import { sfx } from '../lib/sfx.js';
import { fireConfetti } from '../lib/confetti.js';

// === 1. SYNC WAVELENGTH (Viral Couple & Bestie Spectrum Game!) ===
export function WavelengthGame({ room, pid, send }) {
  const gs = room.gameState || {};
  const isGiver = gs.clueGiverId === pid;
  const giverName = room.players.find((p) => p.id === gs.clueGiverId)?.name || 'Partner';
  const [clue, setClue] = useState('');
  const [guess, setGuess] = useState(50);

  useEffect(() => {
    setClue('');
    setGuess(50);
  }, [gs.round]);

  useEffect(() => {
    if (gs.phase === 'reveal' && gs.lastScore === 100) {
      sfx.win();
      fireConfetti({ particleCount: 75 });
    }
  }, [gs.phase, gs.lastScore]);

  const sendClue = (e) => {
    e.preventDefault();
    if (!clue.trim()) return;
    sfx.move();
    send({ type: 'wl_clue', clue: clue.trim() });
  };

  const lockGuess = () => {
    sfx.score();
    send({ type: 'wl_guess', val: guess });
  };

  const markerTarget = gs.target ?? 50;
  const markerGuess = gs.phase === 'reveal' ? (gs.guess ?? 50) : guess;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-2xl bg-gradient-to-r from-cyan-600 to-teal-600 px-4 py-3 text-white">
        <span className="inline-flex items-center gap-2 text-sm font-bold"><Radio size={16} /> Sync Wavelength · R{gs.round || 1}</span>
        {gs.phase === 'reveal' && (
          <span className="font-mono-num rounded-full bg-white px-2.5 py-0.5 text-xs font-black text-teal-800">
            {gs.lastScore === 100 ? '🎯 BULLSEYE +100' : `+${gs.lastScore} pts`}
          </span>
        )}
      </div>

      {/* Spectrum Bar */}
      <div className="space-y-3 rounded-2xl border border-black/10 bg-white p-5 shadow-sm">
        <div className="flex justify-between text-xs font-black uppercase tracking-wide text-[#18181b]">
          <span className="rounded-lg bg-cyan-50 px-2.5 py-1 text-cyan-800">{gs.left}</span>
          <span className="rounded-lg bg-rose-50 px-2.5 py-1 text-rose-800">{gs.right}</span>
        </div>

        <div className="relative h-14 overflow-hidden rounded-2xl border-2 border-[#18181b] bg-gradient-to-r from-cyan-400 via-amber-200 to-rose-400">
          {/* Secret target zone (shown to clue giver OR on reveal) */}
          {(isGiver || gs.phase === 'reveal') && (
            <div
              className="absolute bottom-0 top-0 -translate-x-1/2 border-x-2 border-emerald-900 bg-emerald-500/75"
              style={{ left: `${markerTarget}%`, width: '16%' }}
            >
              <div className="mx-auto mt-1 h-2 w-2 rounded-full bg-white" />
            </div>
          )}

          {/* Guesser marker */}
          {(gs.phase === 'guessing' && !isGiver || gs.phase === 'reveal') && (
            <div
              className="absolute bottom-0 top-0 w-1.5 -translate-x-1/2 bg-[#18181b] shadow"
              style={{ left: `${markerGuess}%` }}
            >
              <div className="absolute -left-2.5 top-1/2 h-6 w-6 -translate-y-1/2 rounded-full border-2 border-white bg-[#18181b]" />
            </div>
          )}
        </div>

        {gs.phase === 'clue' && isGiver && (
          <form onSubmit={sendClue} className="space-y-2">
            <div className="text-center text-xs font-semibold text-zinc-600">
              Give a <strong>1–3 word clue</strong> matching the green zone ({markerTarget}%):
            </div>
            <div className="flex gap-2">
              <input value={clue} onChange={(e) => setClue(e.target.value)} maxLength={40} placeholder="e.g. Rooftop chai" className="h-11 min-w-0 flex-1 rounded-xl border border-black/15 px-3 text-base sm:text-sm" />
              <button type="button" onClick={() => send({ type: 'wl_skip' })} className="rounded-xl border border-black/15 bg-zinc-50 px-3 text-xs font-bold text-zinc-700 hover:bg-zinc-100">Skip</button>
              <button type="submit" disabled={!clue.trim()} className="rounded-xl bg-[#18181b] px-4 text-xs font-bold text-white disabled:opacity-40">Send</button>
            </div>
          </form>
        )}

        {gs.phase === 'clue' && !isGiver && (
          <div className="py-2 text-center text-xs font-semibold text-zinc-500">Waiting for {giverName} to give a clue…</div>
        )}

        {gs.phase === 'guessing' && (
          <div className="space-y-3 text-center">
            <div className="inline-block rounded-full bg-zinc-900 px-4 py-1.5 text-sm font-bold text-amber-300">
              Clue: “{gs.clue}”
            </div>
            {!isGiver ? (
              <>
                <input
                  type="range" min={0} max={100} value={guess}
                  onChange={(e) => setGuess(Number(e.target.value))}
                  className="h-4 w-full cursor-pointer accent-[#18181b]"
                />
                <button type="button" onClick={lockGuess} className="w-full rounded-xl bg-teal-600 py-3 text-sm font-bold text-white active:scale-[0.98]">
                  Lock Guess ({guess}%)
                </button>
              </>
            ) : (
              <div className="text-xs font-semibold text-zinc-500">Waiting for partner to slide &amp; lock…</div>
            )}
          </div>
        )}

        {gs.phase === 'reveal' && (
          <div className="space-y-2 text-center">
            <div className="text-xs font-bold text-zinc-600">
              Clue: <strong>“{gs.clue}”</strong> · Target: <strong>{markerTarget}%</strong> · Guess: <strong>{gs.guess}%</strong>
            </div>
            <button type="button" onClick={() => send({ type: 'wl_next' })} className="rounded-full bg-[#18181b] px-5 py-2 text-xs font-bold text-white">
              Next Round (Swap Clue Giver) →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// === 2. AIR HOCKEY 1v1 (Smooth Real-Time Portrait Touch Canvas!) ===
export function AirHockeyGame({ room, pid, send }) {
  const gs = room.gameState || {};
  const isP1 = pid === gs.p1;
  const p1Name = room.players.find((p) => p.id === gs.p1)?.name || 'P1';
  const hasRealP2 = Boolean(gs.p2 && room.players.find((p) => p.id === gs.p2 && p.connected));
  const p2Name = hasRealP2 ? (room.players.find((p) => p.id === gs.p2)?.name || 'P2') : 'AI Bot';

  const W = 360;
  const H = 520;
  const PR = 14;
  const MR = 26;
  const GOAL_W = 126;

  const cvRef = useRef(null);
  const myPad = useRef({ x: W / 2, y: isP1 ? H - 70 : 70 });
  const opPad = useRef({ x: W / 2, y: isP1 ? 70 : H - 70 });
  const puck = useRef({ x: W / 2, y: H / 2, vx: 3.2, vy: 3.8 });
  const trail = useRef([]);
  const goalFlash = useRef(0);
  const lastSend = useRef(0);

  useEffect(() => {
    const onPad = (e) => {
      if (e.detail.id !== pid) opPad.current = { x: e.detail.x, y: e.detail.y };
    };
    const onPuck = (e) => {
      if (!isP1) puck.current = { x: e.detail.x, y: e.detail.y, vx: e.detail.vx, vy: e.detail.vy };
    };
    window.addEventListener('arcade:hk_paddle', onPad);
    window.addEventListener('arcade:hk_puck', onPuck);
    return () => {
      window.removeEventListener('arcade:hk_paddle', onPad);
      window.removeEventListener('arcade:hk_puck', onPuck);
    };
  }, [pid, isP1]);

  useEffect(() => {
    const cv = cvRef.current;
    if (!cv) return undefined;
    const ctx = cv.getContext('2d');
    let raf = 0;

    const resetPuck = (dir) => {
      puck.current = { x: W / 2, y: H / 2, vx: (Math.random() - 0.5) * 4, vy: dir * 4.5 };
    };

    const collide = (pad) => {
      const dx = puck.current.x - pad.x;
      const dy = puck.current.y - pad.y;
      const d = Math.hypot(dx, dy);
      if (d < PR + MR && d > 0.001) {
        const nx = dx / d;
        const ny = dy / d;
        puck.current.x = pad.x + nx * (PR + MR + 1);
        puck.current.y = pad.y + ny * (PR + MR + 1);
        const sp = Math.min(11, Math.max(6.2, Math.hypot(puck.current.vx, puck.current.vy) * 1.12));
        puck.current.vx = nx * sp;
        puck.current.vy = ny * sp;
        sfx.move();
      }
    };

    const loop = () => {
      if (isP1 && !gs.winnerName) {
        const pk = puck.current;
        pk.x += pk.vx;
        pk.y += pk.vy;
        pk.vx *= 0.997;
        pk.vy *= 0.997;

        // Walls
        if (pk.x < PR) { pk.x = PR; pk.vx = Math.abs(pk.vx); sfx.drop(); }
        if (pk.x > W - PR) { pk.x = W - PR; pk.vx = -Math.abs(pk.vx); sfx.drop(); }

        // Goals
        const inGoalX = Math.abs(pk.x - W / 2) < GOAL_W / 2;
        if (pk.y < PR) {
          if (inGoalX) { sfx.win(); goalFlash.current = 30; send({ type: 'hk_goal', scorer: 1 }); resetPuck(1); }
          else { pk.y = PR; pk.vy = Math.abs(pk.vy); }
        }
        if (pk.y > H - PR) {
          if (inGoalX) { sfx.win(); goalFlash.current = 30; send({ type: 'hk_goal', scorer: 2 }); resetPuck(-1); }
          else { pk.y = H - PR; pk.vy = -Math.abs(pk.vy); }
        }

        // Smooth AI opponent goalie/striker when waiting for P2!
        if (!hasRealP2) {
          const targetX = pk.y < H * 0.58 ? pk.x : W / 2;
          const targetY = pk.y < H * 0.45 && Math.abs(pk.x - opPad.current.x) < 60 ? Math.min(H / 2 - MR - 8, pk.y - 10) : 66;
          opPad.current.x += Math.max(-4.5, Math.min(4.5, targetX - opPad.current.x)) * 0.72;
          opPad.current.y += Math.max(-4.0, Math.min(4.0, targetY - opPad.current.y)) * 0.55;
          opPad.current.x = Math.max(MR, Math.min(W - MR, opPad.current.x));
          opPad.current.y = Math.max(MR, Math.min(H / 2 - MR, opPad.current.y));
        }

        collide(myPad.current);
        collide(opPad.current);

        const now = performance.now();
        if (now - lastSend.current > 45) {
          lastSend.current = now;
          send({ type: 'hk_puck', x: pk.x, y: pk.y, vx: pk.vx, vy: pk.vy });
        }
      }

      // Render neon ice rink
      ctx.fillStyle = '#0c1628';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(56,189,248,0.28)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(W / 2, H / 2, 54, 0, Math.PI * 2); ctx.stroke();

      // Goals
      ctx.fillStyle = '#ef4444';
      ctx.fillRect((W - GOAL_W) / 2, 0, GOAL_W, 8);
      ctx.fillStyle = '#f97316';
      ctx.fillRect((W - GOAL_W) / 2, H - 8, GOAL_W, 8);

      // Paddles
      const p1p = isP1 ? myPad.current : opPad.current;
      const p2p = isP1 ? opPad.current : myPad.current;
      ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.arc(p1p.x, p1p.y, MR, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.stroke();
      ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.arc(p2p.x, p2p.y, MR, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.stroke();

      // Glowing Puck Trail
      trail.current.push({ x: puck.current.x, y: puck.current.y });
      if (trail.current.length > 7) trail.current.shift();
      trail.current.forEach((pt, idx) => {
        ctx.fillStyle = `rgba(250, 204, 21, ${(idx + 1) * 0.06})`;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, PR * (0.45 + idx * 0.07), 0, Math.PI * 2); ctx.fill();
      });

      // Puck
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.arc(puck.current.x, puck.current.y, PR, 0, Math.PI * 2); ctx.fill();

      // Goal Flash Overlay
      if (goalFlash.current > 0) {
        goalFlash.current -= 1;
        ctx.fillStyle = `rgba(250, 204, 21, ${(goalFlash.current / 30) * 0.35})`;
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = '900 42px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('GOAL!', W / 2, H / 2 + 12);
      }

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [isP1, hasRealP2, gs.winnerName, send]);

  const movePad = (e) => {
    const cv = cvRef.current;
    if (!cv) return;
    const r = cv.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    let x = ((clientX - r.left) / r.width) * W;
    let y = ((clientY - r.top) / r.height) * H;
    x = Math.max(MR, Math.min(W - MR, x));
    y = isP1 ? Math.max(H / 2 + MR, Math.min(H - MR, y)) : Math.max(MR, Math.min(H / 2 - MR, y));
    myPad.current = { x, y };
    if (performance.now() - lastSend.current > 30) {
      send({ type: 'hk_paddle', x, y });
    }
  };

  return (
    <div className="space-y-3 text-center">
      <div className="flex items-center justify-between rounded-2xl bg-[#18181b] px-4 py-2.5 text-xs font-bold text-white">
        <span className="text-sky-400">{p2Name}: {gs.score2 || 0}</span>
        <span>{gs.winnerName ? `🏆 ${gs.winnerName}!` : 'First to 5!'}</span>
        <span className="text-orange-400">{p1Name}: {gs.score1 || 0}</span>
      </div>
      <div className="relative mx-auto max-w-[360px] overflow-hidden rounded-2xl border-4 border-[#18181b] shadow-xl">
        <canvas
          ref={cvRef} width={W} height={H}
          onPointerMove={(e) => { if (e.buttons || e.pointerType === 'touch') { e.preventDefault(); movePad(e); } }}
          onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId); movePad(e); }}
          className="h-auto w-full touch-none select-none"
        />
        {gs.winnerName && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/75 p-4 text-white">
            <Trophy size={38} className="text-amber-400" />
            <div className="font-display text-2xl font-bold">{gs.winnerName} Wins!</div>
            <button type="button" onClick={() => send({ type: 'hk_next' })} className="inline-flex items-center gap-2 rounded-full bg-orange-500 px-5 py-2 text-xs font-bold text-white">
              <RotateCcw size={14} /> Rematch
            </button>
          </div>
        )}
      </div>
      <div className="text-[11px] text-zinc-500">Drag your striker with your thumb to slam the puck!</div>
    </div>
  );
}

// === 3. TWO TRUTHS & A LIE (Couples & Party Icebreaker!) ===
const TTAL_IDEAS = [
  ['I have never broken a bone', 'I can cook momo from scratch', 'I once met a celebrity'],
  ['I secretly talk to stray dogs', 'I hate waking up before 8 AM', 'I have traveled outside Nepal'],
  ['I still remember my first crush', 'I love pineapple on pizza', 'I can swim across a lake'],
];

export function TwoTruthsGame({ room, pid, send }) {
  const gs = room.gameState || {};
  const isAuthor = gs.authorId === pid;
  const authorName = room.players.find((p) => p.id === gs.authorId)?.name || 'Player';
  const [lines, setLines] = useState(['', '', '']);
  const [lieIdx, setLieIdx] = useState(2);
  const myVote = gs.votes?.[pid];

  const fillIdea = () => {
    sfx.pop();
    setLines([...TTAL_IDEAS[Math.floor(Math.random() * TTAL_IDEAS.length)]]);
  };

  const submit = (e) => {
    e.preventDefault();
    if (lines.some((l) => !l.trim())) return;
    sfx.move();
    send({ type: 'ttal_submit', statements: lines, lieIdx });
    setLines(['', '', '']);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 px-4 py-3 text-center text-white">
        <div className="text-sm font-bold">🤥 Two Truths &amp; a Lie · Round {gs.round || 1}</div>
        <div className="text-[11px] opacity-90">
          {gs.phase === 'writing'
            ? (isAuthor ? 'Write 2 truths & 1 lie — tap which one is the LIE!' : `${authorName} is writing 3 statements…`)
            : gs.phase === 'voting'
              ? (isAuthor ? 'Waiting for everyone to spot your lie!' : `Spot ${authorName}’s LIE!`)
              : 'Lie revealed!'}
        </div>
      </div>

      {gs.phase === 'writing' && isAuthor && (
        <form onSubmit={submit} className="space-y-2.5 rounded-2xl border border-black/10 bg-white p-4">
          {lines.map((val, i) => (
            <div key={i} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setLieIdx(i)}
                className={`shrink-0 rounded-xl px-2.5 py-2 text-[10px] font-black uppercase ${lieIdx === i ? 'bg-rose-600 text-white' : 'bg-emerald-100 text-emerald-800'}`}
              >
                {lieIdx === i ? 'LIE' : 'TRUE'}
              </button>
              <input
                value={val}
                onChange={(e) => setLines((prev) => prev.map((x, j) => (j === i ? e.target.value : x)))}
                maxLength={80}
                placeholder={`Statement #${i + 1}`}
                className="h-10 min-w-0 flex-1 rounded-xl border border-black/15 px-3 text-base sm:text-xs"
              />
            </div>
          ))}
          <div className="flex gap-2">
            <button type="button" onClick={fillIdea} className="inline-flex items-center gap-1 rounded-xl border border-black/15 bg-zinc-50 px-3 py-3 text-xs font-bold text-zinc-700 hover:bg-zinc-100">
              <Sparkles size={13} /> Ideas
            </button>
            <button type="submit" disabled={lines.some((l) => !l.trim())} className="flex-1 rounded-xl bg-[#18181b] py-3 text-xs font-bold text-white disabled:opacity-40">
              Lock In Statements →
            </button>
          </div>
        </form>
      )}

      {gs.phase !== 'writing' && (
        <div className="space-y-2.5">
          {(gs.statements || []).map((st, idx) => {
            const isLie = gs.phase === 'reveal' && gs.lieIdx === idx;
            const isMine = myVote === idx;
            const voters = gs.phase === 'reveal'
              ? Object.entries(gs.votes || {}).filter(([, v]) => v === idx).map(([id]) => room.players.find((p) => p.id === id)?.avatar || '😀')
              : [];
            return (
              <button
                key={idx}
                type="button"
                disabled={isAuthor || gs.phase !== 'voting' || myVote != null}
                onClick={() => { sfx.move(); send({ type: 'ttal_vote', idx }); }}
                className={`w-full rounded-2xl border-2 p-4 text-left text-sm font-bold transition ${
                  isLie
                    ? 'border-rose-500 bg-rose-50 text-rose-900'
                    : isMine
                      ? 'border-amber-500 bg-amber-50 text-amber-900'
                      : 'border-black/10 bg-white text-[#18181b] hover:border-amber-400'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <span className="mr-2 font-mono-num text-xs text-zinc-400">#{idx + 1}</span>
                    {st}
                    {isLie && <span className="ml-2 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-black text-white">THE LIE!</span>}
                  </span>
                  {voters.length > 0 && <span className="text-base">{voters.join(' ')}</span>}
                </div>
              </button>
            );
          })}
          {gs.phase === 'voting' && Object.keys(gs.votes || {}).length > 0 && (
            <button type="button" onClick={() => send({ type: 'ttal_reveal' })} className="w-full rounded-xl border border-black/15 bg-white py-2.5 text-xs font-bold text-zinc-700">
              Reveal Now ({Object.keys(gs.votes || {}).length} voted)
            </button>
          )}
          {gs.phase === 'reveal' && (
            <button type="button" onClick={() => send({ type: 'ttal_next' })} className="w-full rounded-xl bg-[#18181b] py-3 text-xs font-bold text-white">
              Next Player’s Turn →
            </button>
          )}
        </div>
      )}
    </div>
  );
}
