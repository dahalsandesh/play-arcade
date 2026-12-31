import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { getBest, setBest, sfx } from '../lib/sfx.js';

const W = 480;
const H = 320;
const WIN_SCORE = 7;

export default function GameRetroPong() {
  const canvasRef = useRef(null);
  const [mode, setMode] = useState('ai'); // ai | local
  const [diff, setDiff] = useState('medium');
  const [p1Score, setP1Score] = useState(0);
  const [p2Score, setP2Score] = useState(0);
  const [rally, setRally] = useState(0);
  const [bestRally, setBestRally] = useState(() => getBest('pong_rally'));
  const [winner, setWinner] = useState(null);
  const keysRef = useRef({});
  const stateRef = useRef(null);

  useEffect(() => { document.title = 'Retro Pong — Play Arcade'; }, []);

  const serve = (dir = 1) => ({
    x: W / 2,
    y: H / 2,
    vx: dir * 245,
    vy: (Math.random() - 0.5) * 180,
    r: 6,
  });

  const reset = () => {
    stateRef.current = {
      p1: H / 2 - 34,
      p2: H / 2 - 34,
      ph: 68,
      pw: 10,
      ball: serve(Math.random() < 0.5 ? 1 : -1),
      s1: 0,
      s2: 0,
      rally: 0,
      winner: null,
      sparks: [],
      mode,
      diff,
    };
    setP1Score(0);
    setP2Score(0);
    setRally(0);
    setWinner(null);
  };

  if (!stateRef.current) {
    stateRef.current = {
      p1: H / 2 - 34,
      p2: H / 2 - 34,
      ph: 68,
      pw: 10,
      ball: serve(1),
      s1: 0,
      s2: 0,
      rally: 0,
      winner: null,
      sparks: [],
      mode: 'ai',
      diff: 'medium',
    };
  }

  useEffect(() => {
    stateRef.current.mode = mode;
    stateRef.current.diff = diff;
  }, [mode, diff]);

  useEffect(() => {
    const kd = (e) => { keysRef.current[e.key] = true; };
    const ku = (e) => { keysRef.current[e.key] = false; };
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    return () => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); };
  }, []);

  const handlePointer = (clientX, clientY) => {
    const cv = canvasRef.current;
    const st = stateRef.current;
    if (!cv || !st) return;
    const rect = cv.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * W;
    const y = ((clientY - rect.top) / rect.height) * H;
    const target = Math.max(8, Math.min(H - st.ph - 8, y - st.ph / 2));
    if (st.mode === 'local' && x > W / 2) st.p2 = target;
    else st.p1 = target;
  };

  useEffect(() => {
    const cv = canvasRef.current;
    const ctx = cv.getContext('2d');
    let raf = 0;
    let last = performance.now();

    const sparksAt = (x, y) => {
      for (let i = 0; i < 6; i++) {
        stateRef.current.sparks.push({ x, y, vx: (Math.random() - 0.5) * 180, vy: (Math.random() - 0.5) * 180, life: 0.25 });
      }
    };

    const loop = (now) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      const st = stateRef.current;

      const k = keysRef.current;
      const pSpd = 310;
      if (k.w || k.W || (st.mode === 'ai' && k.ArrowUp)) st.p1 -= pSpd * dt;
      if (k.s || k.S || (st.mode === 'ai' && k.ArrowDown)) st.p1 += pSpd * dt;
      if (st.mode === 'local') {
        if (k.ArrowUp) st.p2 -= pSpd * dt;
        if (k.ArrowDown) st.p2 += pSpd * dt;
      } else if (!st.winner) {
        const aiSpd = st.diff === 'hard' ? 285 : st.diff === 'easy' ? 145 : 210;
        const center = st.p2 + st.ph / 2;
        const delta = st.ball.y - center;
        if (Math.abs(delta) > 8) st.p2 += Math.sign(delta) * Math.min(Math.abs(delta), aiSpd * dt);
      }
      st.p1 = Math.max(8, Math.min(H - st.ph - 8, st.p1));
      st.p2 = Math.max(8, Math.min(H - st.ph - 8, st.p2));

      if (!st.winner) {
        const b = st.ball;
        b.x += b.vx * dt;
        b.y += b.vy * dt;

        if (b.y - b.r < 6) { b.y = 6 + b.r; b.vy = Math.abs(b.vy); sfx.pongWall(); }
        if (b.y + b.r > H - 6) { b.y = H - 6 - b.r; b.vy = -Math.abs(b.vy); sfx.pongWall(); }

        // Left paddle
        if (b.vx < 0 && b.x - b.r <= 24 && b.x >= 10 && b.y >= st.p1 - 4 && b.y <= st.p1 + st.ph + 4) {
          const rel = (b.y - (st.p1 + st.ph / 2)) / (st.ph / 2);
          const spd = Math.min(540, Math.hypot(b.vx, b.vy) + 18); // Escalates every rally hit!
          b.vx = Math.abs(Math.cos(rel * 0.95) * spd);
          b.vy = Math.sin(rel * 0.95) * spd;
          b.x = 24 + b.r;
          st.rally += 1;
          setRally(st.rally);
          setBestRally(setBest('pong_rally', st.rally));
          sfx.pongHit(st.rally);
          sparksAt(b.x, b.y);
        }

        // Right paddle
        if (b.vx > 0 && b.x + b.r >= W - 24 && b.x <= W - 10 && b.y >= st.p2 - 4 && b.y <= st.p2 + st.ph + 4) {
          const rel = (b.y - (st.p2 + st.ph / 2)) / (st.ph / 2);
          const spd = Math.min(540, Math.hypot(b.vx, b.vy) + 18);
          b.vx = -Math.abs(Math.cos(rel * 0.95) * spd);
          b.vy = Math.sin(rel * 0.95) * spd;
          b.x = W - 24 - b.r;
          st.rally += 1;
          setRally(st.rally);
          setBestRally(setBest('pong_rally', st.rally));
          sfx.pongHit(st.rally);
          sparksAt(b.x, b.y);
        }

        if (b.x < -12) {
          st.s2 += 1;
          setP2Score(st.s2);
          st.rally = 0; setRally(0);
          if (st.s2 >= WIN_SCORE) { st.winner = st.mode === 'ai' ? 'AI' : 'P2'; setWinner(st.winner); sfx.over(); }
          else { sfx.miss(); st.ball = serve(1); }
        } else if (b.x > W + 12) {
          st.s1 += 1;
          setP1Score(st.s1);
          st.rally = 0; setRally(0);
          if (st.s1 >= WIN_SCORE) { st.winner = 'P1'; setWinner('P1'); sfx.win(); }
          else { sfx.score(); st.ball = serve(-1); }
        }
      }

      st.sparks = st.sparks.filter((sp) => { sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.life -= dt; return sp.life > 0; });

      // Retro phosphor oscilloscope CRT render
      ctx.fillStyle = '#07120c';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(74, 222, 128, 0.28)';
      for (let y = 10; y < H; y += 22) ctx.fillRect(W / 2 - 2, y, 4, 12);

      // Big retro LCD scores
      ctx.font = 'bold 52px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(74, 222, 128, 0.22)';
      ctx.fillText(String(st.s1), W / 4, 72);
      ctx.fillText(String(st.s2), (W * 3) / 4, 72);

      // Paddles
      ctx.fillStyle = '#4ade80';
      ctx.shadowColor = '#4ade80';
      ctx.shadowBlur = 10;
      ctx.fillRect(14, st.p1, st.pw, st.ph);
      ctx.fillRect(W - 24, st.p2, st.pw, st.ph);

      // Ball
      ctx.fillStyle = '#dcfce7';
      ctx.fillRect(st.ball.x - st.ball.r, st.ball.y - st.ball.r, st.ball.r * 2, st.ball.r * 2);
      ctx.shadowBlur = 0;

      // Sparks
      ctx.fillStyle = '#fef08a';
      for (const sp of st.sparks) ctx.fillRect(sp.x - 2, sp.y - 2, 4, 4);

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl font-bold">Retro Pong</h1>
          <p className="text-xs text-zinc-500">1972 CRT Ping Duel · First to {WIN_SCORE} · Speed rises every hit</p>
        </div>
        <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 rounded-full bg-[#18181b] px-4 py-1.5 text-xs font-bold text-white"><RotateCcw size={13} /> Reset</button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex gap-1.5">
          {[['ai', 'vs AI'], ['local', '2P Split Touch']].map(([k, l]) => (
            <button key={k} type="button" onClick={() => { setMode(k); setTimeout(reset, 0); }} className={`rounded-full px-3 py-1 font-bold ${mode === k ? 'bg-[#18181b] text-white' : 'border border-black/10 bg-white text-zinc-700'}`}>{l}</button>
          ))}
        </div>
        {mode === 'ai' && (
          <div className="flex gap-1">
            {['easy', 'medium', 'hard'].map((d) => (
              <button key={d} type="button" onClick={() => setDiff(d)} className={`rounded-full px-2.5 py-1 font-semibold capitalize ${diff === d ? 'bg-emerald-500 text-zinc-950' : 'bg-zinc-100 text-zinc-600'}`}>{d}</button>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between rounded-xl bg-[#18181b] px-4 py-2 font-mono-num text-xs text-emerald-300">
        <span>P1: <strong className="text-white">{p1Score}</strong> — {mode === 'ai' ? 'AI' : 'P2'}: <strong className="text-white">{p2Score}</strong></span>
        <span>RALLY {rally} · BEST {bestRally}</span>
      </div>

      <div className="retro-crt relative touch-none overflow-hidden rounded-2xl border-4 border-[#18181b] bg-[#07120c]">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onMouseMove={(e) => handlePointer(e.clientX, e.clientY)}
          onTouchStart={(e) => { for (const t of e.touches) handlePointer(t.clientX, t.clientY); }}
          onTouchMove={(e) => { e.preventDefault(); for (const t of e.touches) handlePointer(t.clientX, t.clientY); }}
          className="block h-auto w-full cursor-ns-resize"
        />
        {winner && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 bg-black/85 text-white">
            <div className="font-mono-num text-2xl font-extrabold tracking-widest text-emerald-400">{winner} WINS!</div>
            <div className="font-mono-num text-xs text-amber-300">{p1Score} – {p2Score}</div>
            <button type="button" onClick={reset} className="mt-2 rounded-full bg-emerald-400 px-5 py-2 text-xs font-extrabold text-zinc-950">REMATCH</button>
          </div>
        )}
      </div>
      <p className="text-center text-[11px] text-zinc-500">
        {mode === 'local' ? 'Touch left half for P1, right half for P2 (or W/S vs ↑/↓).' : 'Drag vertically anywhere on the screen, or use W/S / Arrow keys.'}
      </p>
    </div>
  );
}
