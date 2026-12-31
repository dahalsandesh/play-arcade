import React, { useEffect, useRef, useState } from 'react';
import { Crosshair, RotateCcw } from 'lucide-react';
import { getBest, setBest, sfx } from '../lib/sfx.js';

const W = 420;
const H = 480;

function makeAliens(wave) {
  const cols = 8;
  const rows = Math.min(5, 3 + Math.floor((wave - 1) / 2));
  const list = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      list.push({
        x: 42 + c * 42,
        y: 66 + r * 32,
        row: r,
        alive: true,
      });
    }
  }
  return list;
}

function makeBunkers() {
  const blocks = [];
  [54, 154, 254, 344].forEach((bx) => {
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        if (r === 2 && (c === 1 || c === 2)) continue;
        blocks.push({ x: bx + c * 9, y: 382 + r * 8, w: 8, h: 7, alive: true });
      }
    }
  });
  return blocks;
}

export default function GameSpaceDefender() {
  const canvasRef = useRef(null);
  const [score, setScore] = useState(0);
  const [best, setBestState] = useState(() => getBest('defender'));
  const [lives, setLives] = useState(3);
  const [wave, setWave] = useState(1);
  const [autoFire, setAutoFire] = useState(true);
  const [over, setOver] = useState(false);

  const keysRef = useRef({});
  const autoRef = useRef(true);
  const stRef = useRef(null);

  useEffect(() => { autoRef.current = autoFire; }, [autoFire]);
  useEffect(() => { document.title = 'Space Defender — Retro Arcade'; }, []);

  const init = () => ({
    shipX: W / 2,
    bullets: [],
    enemyBullets: [],
    aliens: makeAliens(1),
    bunkers: makeBunkers(),
    ufo: null,
    sparks: [],
    dir: 1,
    stepTimer: 0,
    beat: 0,
    fireCd: 0,
    enemyFireCd: 1.1,
    ufoCd: 11,
    wave: 1,
    score: 0,
    lives: 3,
    over: false,
  });

  if (!stRef.current) stRef.current = init();

  const reset = () => {
    stRef.current = init();
    setScore(0);
    setLives(3);
    setWave(1);
    setOver(false);
  };

  const fire = () => {
    const st = stRef.current;
    if (st.over || st.fireCd > 0) return;
    st.bullets.push({ x: st.shipX, y: 430 });
    st.fireCd = 0.24;
    sfx.laser();
  };

  const steerTo = (clientX) => {
    const cv = canvasRef.current;
    if (!cv) return;
    const r = cv.getBoundingClientRect();
    const x = ((clientX - r.left) / r.width) * W;
    stRef.current.shipX = Math.max(20, Math.min(W - 20, x));
  };

  useEffect(() => {
    const kd = (e) => {
      keysRef.current[e.key] = true;
      if (e.key === ' ') { e.preventDefault(); fire(); }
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

    const boomAt = (x, y, color) => {
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8;
        stRef.current.sparks.push({ x, y, vx: Math.cos(a) * 110, vy: Math.sin(a) * 110, life: 0.28, color });
      }
    };

    const drawAlien = (x, y, row, frame) => {
      ctx.fillStyle = row === 0 ? '#f472b6' : row === 1 ? '#facc15' : '#4ade80';
      // Crisp 8-bit pixel sprite with alternating march legs
      ctx.fillRect(x - 10, y - 6, 20, 10);
      ctx.fillRect(x - 13, y - 2, 26, 6);
      ctx.fillStyle = '#070b0f';
      ctx.fillRect(x - 6, y - 3, 3, 3);
      ctx.fillRect(x + 3, y - 3, 3, 3);
      ctx.fillStyle = row === 0 ? '#f472b6' : row === 1 ? '#facc15' : '#4ade80';
      if (frame % 2 === 0) {
        ctx.fillRect(x - 12, y + 4, 4, 4);
        ctx.fillRect(x + 8, y + 4, 4, 4);
      } else {
        ctx.fillRect(x - 6, y + 4, 4, 4);
        ctx.fillRect(x + 2, y + 4, 4, 4);
      }
    };

    const loop = (now) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      const st = stRef.current;

      if (!st.over) {
        if (keysRef.current.ArrowLeft || keysRef.current.a) st.shipX -= 270 * dt;
        if (keysRef.current.ArrowRight || keysRef.current.d) st.shipX += 270 * dt;
        st.shipX = Math.max(20, Math.min(W - 20, st.shipX));

        st.fireCd = Math.max(0, st.fireCd - dt);
        if (autoRef.current && st.fireCd <= 0) fire();

        // Alien march accelerates as aliens thin out & wave climbs!
        const alive = st.aliens.filter((a) => a.alive);
        const stepInterval = Math.max(0.09, 0.56 - (st.wave - 1) * 0.055 - (1 - alive.length / Math.max(1, st.aliens.length)) * 0.34);
        st.stepTimer += dt;
        if (st.stepTimer >= stepInterval && alive.length > 0) {
          st.stepTimer = 0;
          st.beat += 1;
          sfx.alienBeat(st.beat);
          let hitEdge = false;
          for (const a of alive) {
            if (st.dir > 0 && a.x > W - 28) hitEdge = true;
            if (st.dir < 0 && a.x < 28) hitEdge = true;
          }
          if (hitEdge) {
            st.dir *= -1;
            for (const a of alive) a.y += 14;
          } else {
            for (const a of alive) a.x += st.dir * 12;
          }
          if (alive.some((a) => a.y >= 370)) {
            st.over = true; setOver(true); sfx.boom();
          }
        }

        // Enemy fire
        st.enemyFireCd -= dt;
        if (st.enemyFireCd <= 0 && alive.length > 0) {
          const shooter = alive[Math.floor(Math.random() * alive.length)];
          st.enemyBullets.push({ x: shooter.x, y: shooter.y + 8 });
          st.enemyFireCd = Math.max(0.45, 1.3 - st.wave * 0.09);
        }

        // UFO bonus saucer
        st.ufoCd -= dt;
        if (st.ufoCd <= 0 && !st.ufo) {
          st.ufo = { x: -24, y: 34, vx: 95 };
          st.ufoCd = 13 + Math.random() * 6;
          sfx.ufo();
        }
        if (st.ufo) {
          st.ufo.x += st.ufo.vx * dt;
          if (st.ufo.x > W + 30) st.ufo = null;
        }

        // Player bullets
        st.bullets = st.bullets.filter((b) => {
          b.y -= 390 * dt;
          if (b.y < 0) return false;
          if (st.ufo && Math.abs(b.x - st.ufo.x) < 18 && Math.abs(b.y - st.ufo.y) < 12) {
            st.score += 150; setScore(st.score); setBestState(setBest('defender', st.score));
            boomAt(st.ufo.x, st.ufo.y, '#38bdf8');
            sfx.powerup();
            st.ufo = null;
            return false;
          }
          for (const bk of st.bunkers) {
            if (bk.alive && b.x > bk.x && b.x < bk.x + bk.w && b.y > bk.y && b.y < bk.y + bk.h) {
              bk.alive = false; return false;
            }
          }
          for (const a of st.aliens) {
            if (a.alive && Math.abs(b.x - a.x) < 15 && Math.abs(b.y - a.y) < 11) {
              a.alive = false;
              const pts = a.row === 0 ? 30 : a.row === 1 ? 20 : 10;
              st.score += pts * st.wave;
              setScore(st.score);
              setBestState(setBest('defender', st.score));
              boomAt(a.x, a.y, '#fde047');
              sfx.brickHit(3);
              return false;
            }
          }
          return true;
        });

        // Enemy bullets
        st.enemyBullets = st.enemyBullets.filter((b) => {
          b.y += (175 + st.wave * 18) * dt;
          if (b.y > H) return false;
          for (const bk of st.bunkers) {
            if (bk.alive && b.x > bk.x && b.x < bk.x + bk.w && b.y > bk.y && b.y < bk.y + bk.h) {
              bk.alive = false; return false;
            }
          }
          if (Math.abs(b.x - st.shipX) < 16 && Math.abs(b.y - 438) < 12) {
            st.lives -= 1;
            setLives(st.lives);
            boomAt(st.shipX, 438, '#f87171');
            sfx.boom();
            if (st.lives <= 0) { st.over = true; setOver(true); }
            return false;
          }
          return true;
        });

        // Wave cleared!
        if (st.aliens.every((a) => !a.alive)) {
          st.wave += 1;
          setWave(st.wave);
          st.aliens = makeAliens(st.wave);
          st.enemyBullets = [];
          sfx.stageClear();
        }
      }

      st.sparks = st.sparks.filter((sp) => { sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.life -= dt; return sp.life > 0; });

      // Render CRT starfield & sprites
      ctx.fillStyle = '#070b0f';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      for (let i = 0; i < 24; i++) ctx.fillRect((i * 73) % W, (i * 127) % H, 2, 2);

      // UFO
      if (st.ufo) {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(st.ufo.x - 16, st.ufo.y - 4, 32, 8);
        ctx.fillRect(st.ufo.x - 8, st.ufo.y - 10, 16, 6);
      }

      // Aliens
      for (const a of st.aliens) if (a.alive) drawAlien(a.x, a.y, a.row, st.beat);

      // Bunkers
      ctx.fillStyle = '#34d399';
      for (const bk of st.bunkers) if (bk.alive) ctx.fillRect(bk.x, bk.y, bk.w, bk.h);

      // Ship
      ctx.fillStyle = '#6ee7b7';
      ctx.fillRect(st.shipX - 15, 438, 30, 10);
      ctx.fillRect(st.shipX - 5, 430, 10, 8);

      // Bullets
      ctx.fillStyle = '#fef08a';
      for (const b of st.bullets) ctx.fillRect(b.x - 2, b.y - 8, 4, 10);
      ctx.fillStyle = '#f87171';
      for (const b of st.enemyBullets) ctx.fillRect(b.x - 2, b.y, 4, 9);

      // Sparks
      for (const sp of st.sparks) {
        ctx.globalAlpha = Math.max(0, sp.life / 0.28);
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
          <h1 className="font-display text-3xl font-bold">Space Defender</h1>
          <p className="text-xs text-zinc-500">1978 CRT Shooter · Drag to steer · March speeds up!</p>
        </div>
        <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 rounded-full bg-[#18181b] px-4 py-1.5 text-xs font-bold text-white"><RotateCcw size={13} /> Reset</button>
      </div>

      <div className="grid grid-cols-4 gap-2 text-center font-mono-num text-xs">
        <div className="rounded-xl bg-[#18181b] p-2 text-emerald-300"><div className="text-[9px] text-emerald-500/80">SCORE</div><div className="font-bold">{score}</div></div>
        <div className="rounded-xl bg-[#18181b] p-2 text-amber-300"><div className="text-[9px] text-zinc-400">BEST</div><div className="font-bold">{best}</div></div>
        <div className="rounded-xl border border-black/10 bg-white p-2"><div className="text-[9px] text-zinc-400">WAVE</div><div className="font-bold">{wave}</div></div>
        <div className="rounded-xl border border-black/10 bg-white p-2"><div className="text-[9px] text-zinc-400">LIVES</div><div className="font-bold text-rose-500">{'♥'.repeat(Math.max(0, lives))}</div></div>
      </div>

      <div className="retro-crt relative touch-none overflow-hidden rounded-2xl border-4 border-[#18181b] bg-[#070b0f]">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onMouseMove={(e) => steerTo(e.clientX)}
          onClick={fire}
          onTouchStart={(e) => { steerTo(e.touches[0].clientX); fire(); }}
          onTouchMove={(e) => { e.preventDefault(); steerTo(e.touches[0].clientX); }}
          className="block h-auto w-full cursor-crosshair"
        />
        {over && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 bg-black/85 text-white">
            <div className="font-mono-num text-2xl font-extrabold tracking-widest text-rose-400">INVADED!</div>
            <div className="font-mono-num text-xs text-emerald-300">SCORE {score} · WAVE {wave}</div>
            <button type="button" onClick={reset} className="mt-2 rounded-full bg-emerald-400 px-5 py-2 text-xs font-extrabold text-zinc-950">TRY AGAIN</button>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-2">
        <button type="button" onClick={() => setAutoFire((v) => !v)} className={`rounded-full px-3.5 py-2 text-xs font-bold ${autoFire ? 'bg-emerald-950 text-emerald-300 ring-1 ring-emerald-500/40' : 'border border-black/12 bg-white text-zinc-700'}`}>
          Auto-Fire: {autoFire ? 'ON' : 'OFF'}
        </button>
        <button type="button" onClick={fire} className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border-2 border-[#18181b] bg-amber-400 text-xs font-extrabold text-zinc-950 shadow-[0_3px_0_#18181b] active:translate-y-0.5 active:shadow-none sm:hidden">
          <Crosshair size={15} /> FIRE LASER
        </button>
      </div>
    </div>
  );
}
