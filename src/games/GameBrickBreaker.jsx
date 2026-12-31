import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { getBest, setBest, sfx } from '../lib/sfx.js';

const W = 400;
const H = 500;
const COLS = 8;
const ROWS = 6;
const BRICK_COLORS = ['#f87171', '#fb923c', '#facc15', '#34d399', '#38bdf8', '#c084fc'];

function makeBricks(wave) {
  const rows = Math.min(ROWS, 4 + Math.floor((wave - 1) / 1));
  const bw = (W - 36 - (COLS - 1) * 5) / COLS;
  const bh = 18;
  const bricks = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < COLS; c++) {
      // Higher waves add 2-hit armored top rows for real escalating challenge
      const hp = wave >= 2 && r === 0 ? 2 : wave >= 4 && r === 1 ? 2 : 1;
      bricks.push({
        x: 18 + c * (bw + 5),
        y: 52 + r * (bh + 5),
        w: bw,
        h: bh,
        hp,
        maxHp: hp,
        color: BRICK_COLORS[r % BRICK_COLORS.length],
        alive: true,
      });
    }
  }
  return bricks;
}

export default function GameBrickBreaker() {
  const canvasRef = useRef(null);
  const [score, setScore] = useState(0);
  const [best, setBestState] = useState(() => getBest('breaker'));
  const [lives, setLives] = useState(3);
  const [wave, setWave] = useState(1);
  const [phase, setPhase] = useState('ready'); // ready | playing | over
  const [banner, setBanner] = useState('');
  const keysRef = useRef({});
  const stateRef = useRef(null);

  useEffect(() => { document.title = 'Brick Breaker — Retro Arcade'; }, []);

  const initBall = (px, py, speed) => ({
    x: px,
    y: py - 12,
    vx: (Math.random() < 0.5 ? -1 : 1) * speed * 0.62,
    vy: -speed * 0.85,
    r: 6,
  });

  const reset = () => {
    const speed = 265;
    stateRef.current = {
      phase: 'ready',
      score: 0,
      lives: 3,
      wave: 1,
      combo: 0,
      speed,
      paddle: { x: W / 2 - 42, y: H - 36, w: 84, h: 12, wideUntil: 0 },
      balls: [initBall(W / 2, H - 36, speed)],
      bricks: makeBricks(1),
      sparks: [],
      powerups: [],
    };
    setScore(0);
    setLives(3);
    setWave(1);
    setPhase('ready');
    setBanner('');
  };

  if (!stateRef.current) {
    stateRef.current = {
      phase: 'ready',
      score: 0,
      lives: 3,
      wave: 1,
      combo: 0,
      speed: 265,
      paddle: { x: W / 2 - 42, y: H - 36, w: 84, h: 12, wideUntil: 0 },
      balls: [initBall(W / 2, H - 36, 265)],
      bricks: makeBricks(1),
      sparks: [],
      powerups: [],
    };
  }

  const launch = () => {
    const st = stateRef.current;
    if (st.phase === 'ready') {
      st.phase = 'playing';
      setPhase('playing');
      sfx.swipe();
    }
  };

  const movePaddleTo = (clientX) => {
    const cv = canvasRef.current;
    const st = stateRef.current;
    if (!cv || !st) return;
    const r = cv.getBoundingClientRect();
    const x = ((clientX - r.left) / r.width) * W;
    st.paddle.x = Math.max(8, Math.min(W - st.paddle.w - 8, x - st.paddle.w / 2));
    if (st.phase === 'ready' && st.balls[0]) st.balls[0].x = st.paddle.x + st.paddle.w / 2;
  };

  useEffect(() => {
    const kd = (e) => {
      keysRef.current[e.key] = true;
      if (e.key === ' ' || e.key === 'ArrowUp') launch();
    };
    const ku = (e) => { keysRef.current[e.key] = false; };
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    return () => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); };
  }, []);

  useEffect(() => {
    const cv = canvasRef.current;
    const ctx = cv.getContext('2d');
    let raf = 0;
    let last = performance.now();

    const spawnSparks = (x, y, color, count = 8) => {
      const st = stateRef.current;
      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const spd = 60 + Math.random() * 140;
        st.sparks.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, life: 0.35, color });
      }
    };

    const loop = (now) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      const st = stateRef.current;

      // Keyboard paddle glide
      const pSpd = 380;
      if (keysRef.current.ArrowLeft || keysRef.current.a) st.paddle.x -= pSpd * dt;
      if (keysRef.current.ArrowRight || keysRef.current.d) st.paddle.x += pSpd * dt;
      st.paddle.w = now < st.paddle.wideUntil ? 124 : 84;
      st.paddle.x = Math.max(8, Math.min(W - st.paddle.w - 8, st.paddle.x));

      if (st.phase === 'ready' && st.balls[0]) {
        st.balls[0].x = st.paddle.x + st.paddle.w / 2;
        st.balls[0].y = st.paddle.y - 10;
      }

      if (st.phase === 'playing') {
        // Update powerups
        st.powerups = st.powerups.filter((pu) => {
          pu.y += 120 * dt;
          const hit = pu.y + 10 >= st.paddle.y && pu.y - 10 <= st.paddle.y + st.paddle.h && pu.x >= st.paddle.x && pu.x <= st.paddle.x + st.paddle.w;
          if (hit) {
            sfx.powerup();
            if (pu.kind === 'wide') { st.paddle.wideUntil = now + 12000; setBanner('WIDE PADDLE!'); }
            else if (pu.kind === 'multi') {
              const ref = st.balls[0];
              if (ref && st.balls.length < 4) {
                st.balls.push({ ...ref, vx: -ref.vx, vy: -Math.abs(ref.vy) });
                setBanner('MULTI BALL!');
              }
            } else if (pu.kind === 'life') {
              st.lives = Math.min(5, st.lives + 1);
              setLives(st.lives);
              setBanner('+1 LIFE!');
            }
            setTimeout(() => setBanner(''), 900);
            return false;
          }
          return pu.y < H + 20;
        });

        // Update balls
        const aliveBalls = [];
        for (const ball of st.balls) {
          ball.x += ball.vx * dt;
          ball.y += ball.vy * dt;

          if (ball.x - ball.r < 6) { ball.x = 6 + ball.r; ball.vx = Math.abs(ball.vx); sfx.pongWall(); }
          if (ball.x + ball.r > W - 6) { ball.x = W - 6 - ball.r; ball.vx = -Math.abs(ball.vx); sfx.pongWall(); }
          if (ball.y - ball.r < 6) { ball.y = 6 + ball.r; ball.vy = Math.abs(ball.vy); sfx.pongWall(); }

          // Paddle bounce with spin offset
          const p = st.paddle;
          if (ball.vy > 0 && ball.y + ball.r >= p.y && ball.y - ball.r <= p.y + p.h && ball.x >= p.x - 4 && ball.x <= p.x + p.w + 4) {
            const rel = (ball.x - (p.x + p.w / 2)) / (p.w / 2);
            const angle = rel * 1.08;
            const curSpd = Math.min(520, st.speed + st.combo * 3);
            ball.vx = Math.sin(angle) * curSpd;
            ball.vy = -Math.cos(angle) * curSpd;
            ball.y = p.y - ball.r - 1;
            st.combo = 0;
            sfx.pongHit(1);
          }

          // Brick collisions
          for (const br of st.bricks) {
            if (!br.alive) continue;
            if (ball.x + ball.r > br.x && ball.x - ball.r < br.x + br.w && ball.y + ball.r > br.y && ball.y - ball.r < br.y + br.h) {
              br.hp -= 1;
              const overlapX = Math.min(ball.x + ball.r - br.x, br.x + br.w - (ball.x - ball.r));
              const overlapY = Math.min(ball.y + ball.r - br.y, br.y + br.h - (ball.y - ball.r));
              if (overlapX < overlapY) ball.vx = -ball.vx; else ball.vy = -ball.vy;

              if (br.hp <= 0) {
                br.alive = false;
                st.combo += 1;
                const pts = 10 * st.wave * Math.min(4, Math.ceil(st.combo / 2));
                st.score += pts;
                setScore(st.score);
                setBestState(setBest('breaker', st.score));
                sfx.brickHit(st.combo);
                spawnSparks(br.x + br.w / 2, br.y + br.h / 2, br.color, 10);

                if (Math.random() < 0.16 && st.powerups.length < 2) {
                  const kinds = ['wide', 'multi', 'life'];
                  const kind = kinds[Math.floor(Math.random() * kinds.length)];
                  st.powerups.push({ x: br.x + br.w / 2, y: br.y + br.h / 2, kind });
                }
              } else {
                sfx.lock();
                spawnSparks(ball.x, ball.y, '#e2e8f0', 4);
              }
              break;
            }
          }

          if (ball.y - ball.r <= H + 10) aliveBalls.push(ball);
        }

        st.balls = aliveBalls;
        if (st.balls.length === 0) {
          st.lives -= 1;
          setLives(st.lives);
          st.combo = 0;
          if (st.lives <= 0) {
            st.phase = 'over';
            setPhase('over');
            sfx.over();
          } else {
            sfx.miss();
            st.balls = [initBall(st.paddle.x + st.paddle.w / 2, st.paddle.y, st.speed)];
            st.phase = 'ready';
            setPhase('ready');
          }
        } else if (st.bricks.every((b) => !b.alive)) {
          st.wave += 1;
          st.speed = Math.min(460, st.speed + 26); // Speed climbs every wave!
          st.bricks = makeBricks(st.wave);
          st.balls = [initBall(st.paddle.x + st.paddle.w / 2, st.paddle.y, st.speed)];
          st.phase = 'ready';
          setWave(st.wave);
          setPhase('ready');
          sfx.stageClear();
          setBanner(`WAVE ${st.wave}! FASTER`);
          setTimeout(() => setBanner(''), 1100);
        }
      }

      // Sparks update
      st.sparks = st.sparks.filter((sp) => {
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.life -= dt;
        return sp.life > 0;
      });

      // === Draw Retro CRT Scene ===
      ctx.fillStyle = '#0c1311';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(52,211,153,0.12)';
      ctx.lineWidth = 1;
      for (let x = 25; x < W; x += 25) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }

      // Bricks with 3D bevel
      for (const br of st.bricks) {
        if (!br.alive) continue;
        ctx.fillStyle = br.hp > 1 ? '#e2e8f0' : br.color;
        ctx.fillRect(br.x, br.y, br.w, br.h);
        ctx.fillStyle = 'rgba(255,255,255,0.38)';
        ctx.fillRect(br.x, br.y, br.w, 3);
        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        ctx.fillRect(br.x, br.y + br.h - 3, br.w, 3);
        if (br.hp > 1) {
          ctx.fillStyle = br.color;
          ctx.fillRect(br.x + 5, br.y + 5, br.w - 10, br.h - 10);
        }
      }

      // Powerups
      for (const pu of st.powerups) {
        ctx.fillStyle = pu.kind === 'wide' ? '#38bdf8' : pu.kind === 'multi' ? '#facc15' : '#34d399';
        ctx.beginPath();
        ctx.roundRect(pu.x - 14, pu.y - 8, 28, 16, 6);
        ctx.fill();
        ctx.fillStyle = '#0c1311';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(pu.kind === 'wide' ? 'W+' : pu.kind === 'multi' ? '×2' : '+1', pu.x, pu.y + 3);
      }

      // Paddle
      const p = st.paddle;
      ctx.fillStyle = now < p.wideUntil ? '#38bdf8' : '#6ee7b7';
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(p.x, p.y, p.w, 3);

      // Balls
      for (const b of st.balls) {
        ctx.fillStyle = 'rgba(253,224,71,0.3)';
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
      }

      // Sparks
      for (const sp of st.sparks) {
        ctx.globalAlpha = Math.max(0, sp.life / 0.35);
        ctx.fillStyle = sp.color;
        ctx.fillRect(sp.x - 2, sp.y - 2, 4, 4);
      }
      ctx.globalAlpha = 1;

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="mx-auto max-w-md space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl font-bold">Brick Breaker</h1>
          <p className="text-xs text-zinc-500">Drag screen or Arrows/Mouse · Power-ups &amp; speed waves</p>
        </div>
        <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 rounded-full bg-[#18181b] px-4 py-1.5 text-xs font-bold text-white"><RotateCcw size={13} /> Reset</button>
      </div>

      <div className="grid grid-cols-4 gap-2 text-center font-mono-num text-xs">
        <div className="rounded-xl bg-[#18181b] p-2 text-emerald-300"><div className="text-[9px] text-emerald-500/80">SCORE</div><div className="font-bold">{score}</div></div>
        <div className="rounded-xl bg-[#18181b] p-2 text-amber-300"><div className="text-[9px] text-zinc-400">BEST</div><div className="font-bold">{best}</div></div>
        <div className="rounded-xl border border-black/10 bg-white p-2"><div className="text-[9px] text-zinc-400">WAVE</div><div className="font-bold">{wave}</div></div>
        <div className="rounded-xl border border-black/10 bg-white p-2"><div className="text-[9px] text-zinc-400">LIVES</div><div className="font-bold text-rose-500">{'♥'.repeat(Math.max(0, lives))}</div></div>
      </div>

      <div className="retro-crt relative touch-none overflow-hidden rounded-2xl border-4 border-[#18181b] bg-[#0c1311]">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onMouseMove={(e) => movePaddleTo(e.clientX)}
          onClick={launch}
          onTouchStart={(e) => { movePaddleTo(e.touches[0].clientX); launch(); }}
          onTouchMove={(e) => { e.preventDefault(); movePaddleTo(e.touches[0].clientX); }}
          className="block h-auto w-full cursor-ew-resize"
        />
        {banner && (
          <div className="anim-float font-mono-num pointer-events-none absolute left-1/2 top-1/2 z-20 whitespace-nowrap rounded-md bg-black/85 px-3 py-1 text-xs font-extrabold tracking-widest text-amber-300">
            {banner}
          </div>
        )}
        {phase === 'ready' && (
          <div className="pointer-events-none absolute inset-x-0 bottom-20 flex justify-center">
            <span className="font-mono-num rounded-full bg-black/80 px-4 py-1.5 text-[11px] font-bold tracking-widest text-emerald-300 ring-1 ring-emerald-500/40">
              TAP OR SPACE TO LAUNCH
            </span>
          </div>
        )}
        {phase === 'over' && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 bg-black/85 text-white">
            <div className="font-mono-num text-2xl font-extrabold tracking-widest text-rose-400">GAME OVER</div>
            <div className="font-mono-num text-xs text-emerald-300">SCORE {score} · WAVE {wave}</div>
            <button type="button" onClick={reset} className="mt-2 rounded-full bg-amber-400 px-5 py-2 text-xs font-extrabold text-zinc-950">PLAY AGAIN</button>
          </div>
        )}
      </div>
    </div>
  );
}
