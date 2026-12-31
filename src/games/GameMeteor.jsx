import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { getBest, setBest, sfx } from '../lib/sfx.js';

const W = 400;
const H = 400;

function spawnRock(size, wave, avoidX = W / 2, avoidY = H / 2) {
  let x = Math.random() * W;
  let y = Math.random() * H;
  if (Math.hypot(x - avoidX, y - avoidY) < 95) { x = (x + 150) % W; y = (y + 150) % H; }
  const ang = Math.random() * Math.PI * 2;
  const spd = (42 + wave * 9 + (3 - size) * 20) * (0.8 + Math.random() * 0.4);
  return { x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, size, r: size === 3 ? 28 : size === 2 ? 17 : 10 };
}

export default function GameMeteor() {
  const canvasRef = useRef(null);
  const [score, setScore] = useState(0);
  const [best, setBestState] = useState(() => getBest('meteor'));
  const [wave, setWave] = useState(1);
  const [lives, setLives] = useState(3);
  const [over, setOver] = useState(false);
  const keysRef = useRef({});
  const stRef = useRef(null);

  useEffect(() => { document.title = 'Meteor Drift — Retro Arcade'; }, []);

  const init = () => ({
    x: W / 2, y: H / 2, ang: -Math.PI / 2, vx: 0, vy: 0, inv: 2,
    bullets: [], rocks: Array.from({ length: 4 }, () => spawnRock(3, 1)),
    sparks: [], fireCd: 0, wave: 1, score: 0, lives: 3, over: false,
  });

  if (!stRef.current) stRef.current = init();

  const reset = () => {
    stRef.current = init();
    setScore(0); setWave(1); setLives(3); setOver(false);
  };

  useEffect(() => {
    const kd = (e) => { keysRef.current[e.key] = true; };
    const ku = (e) => { keysRef.current[e.key] = false; };
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    return () => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); };
  }, []);

  const aimTo = (clientX, clientY) => {
    const cv = canvasRef.current;
    if (!cv) return;
    const r = cv.getBoundingClientRect();
    const tx = ((clientX - r.left) / r.width) * W;
    const ty = ((clientY - r.top) / r.height) * H;
    const st = stRef.current;
    st.ang = Math.atan2(ty - st.y, tx - st.x);
    st.vx = Math.cos(st.ang) * 90;
    st.vy = Math.sin(st.ang) * 90;
  };

  useEffect(() => {
    const cv = canvasRef.current;
    const ctx = cv.getContext('2d');
    let raf = 0;
    let last = performance.now();

    const boom = (x, y) => {
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8;
        stRef.current.sparks.push({ x, y, vx: Math.cos(a) * 95, vy: Math.sin(a) * 95, life: 0.35 });
      }
    };

    const wrap = (o) => {
      if (o.x < 0) o.x += W; if (o.x > W) o.x -= W;
      if (o.y < 0) o.y += H; if (o.y > H) o.y -= H;
    };

    const loop = (now) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      const st = stRef.current;
      const k = keysRef.current;

      if (!st.over) {
        if (k.ArrowLeft || k.a) st.ang -= 3.8 * dt;
        if (k.ArrowRight || k.d) st.ang += 3.8 * dt;
        if (k.ArrowUp || k.w) {
          st.vx += Math.cos(st.ang) * 260 * dt;
          st.vy += Math.sin(st.ang) * 260 * dt;
        }
        st.vx *= 0.988; st.vy *= 0.988;
        st.x += st.vx * dt; st.y += st.vy * dt; wrap(st);
        st.inv = Math.max(0, st.inv - dt);

        st.fireCd -= dt;
        if (st.fireCd <= 0) {
          st.fireCd = 0.28;
          st.bullets.push({ x: st.x + Math.cos(st.ang) * 14, y: st.y + Math.sin(st.ang) * 14, vx: Math.cos(st.ang) * 340, vy: Math.sin(st.ang) * 340, life: 1.05 });
          sfx.laser();
        }

        const nextRocks = [];
        st.bullets = st.bullets.filter((b) => {
          b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; wrap(b);
          if (b.life <= 0) return false;
          for (const rk of st.rocks) {
            if (!rk.dead && Math.hypot(b.x - rk.x, b.y - rk.y) < rk.r) {
              rk.dead = true;
              boom(rk.x, rk.y);
              sfx.brickHit(rk.size);
              st.score += rk.size === 3 ? 20 : rk.size === 2 ? 50 : 100;
              setScore(st.score);
              setBestState(setBest('meteor', st.score));
              if (rk.size > 1) {
                nextRocks.push(spawnRock(rk.size - 1, st.wave, 9999, 9999));
                nextRocks[nextRocks.length - 1].x = rk.x; nextRocks[nextRocks.length - 1].y = rk.y;
                nextRocks.push(spawnRock(rk.size - 1, st.wave, 9999, 9999));
                nextRocks[nextRocks.length - 1].x = rk.x; nextRocks[nextRocks.length - 1].y = rk.y;
              }
              return false;
            }
          }
          return true;
        });

        st.rocks = [...st.rocks.filter((r) => !r.dead), ...nextRocks];
        for (const rk of st.rocks) {
          rk.x += rk.vx * dt; rk.y += rk.vy * dt; wrap(rk);
          if (st.inv <= 0 && Math.hypot(rk.x - st.x, rk.y - st.y) < rk.r + 10) {
            st.lives -= 1; setLives(st.lives); boom(st.x, st.y); sfx.boom();
            st.x = W / 2; st.y = H / 2; st.vx = 0; st.vy = 0; st.inv = 2.2;
            if (st.lives <= 0) { st.over = true; setOver(true); }
          }
        }

        if (st.rocks.length === 0) {
          st.wave += 1; setWave(st.wave); sfx.stageClear();
          st.rocks = Array.from({ length: Math.min(8, 3 + st.wave) }, () => spawnRock(3, st.wave, st.x, st.y));
        }
      }

      st.sparks = st.sparks.filter((sp) => { sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.life -= dt; return sp.life > 0; });

      // Vector CRT Phosphor render
      ctx.fillStyle = '#070c10';
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = '#6ee7b7';
      ctx.lineWidth = 2;
      for (const rk of st.rocks) {
        ctx.beginPath();
        for (let i = 0; i < 7; i++) {
          const a = (Math.PI * 2 * i) / 7;
          const rad = rk.r * (i % 2 === 0 ? 1 : 0.78);
          const px = rk.x + Math.cos(a) * rad;
          const py = rk.y + Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath(); ctx.stroke();
      }

      // Ship
      if (!st.over && (st.inv <= 0 || Math.floor(now / 90) % 2 === 0)) {
        ctx.save(); ctx.translate(st.x, st.y); ctx.rotate(st.ang);
        ctx.strokeStyle = '#facc15';
        ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-10, -9); ctx.lineTo(-6, 0); ctx.lineTo(-10, 9); ctx.closePath(); ctx.stroke();
        ctx.restore();
      }

      ctx.fillStyle = '#fef08a';
      for (const b of st.bullets) ctx.fillRect(b.x - 2, b.y - 2, 4, 4);
      ctx.fillStyle = '#fb923c';
      for (const sp of st.sparks) ctx.fillRect(sp.x - 1.5, sp.y - 1.5, 3, 3);

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="mx-auto max-w-sm space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl font-bold">Meteor Drift</h1>
          <p className="text-xs text-zinc-500">1979 Vector Shooter · Touch/drag to aim &amp; drift</p>
        </div>
        <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 rounded-full bg-[#18181b] px-4 py-1.5 text-xs font-bold text-white"><RotateCcw size={13} /> Reset</button>
      </div>

      <div className="grid grid-cols-4 gap-2 text-center font-mono-num text-xs">
        <div className="rounded-xl bg-[#18181b] p-2 text-emerald-300"><div className="text-[9px] text-zinc-400">SCORE</div><div className="font-bold">{score}</div></div>
        <div className="rounded-xl bg-[#18181b] p-2 text-amber-300"><div className="text-[9px] text-zinc-400">BEST</div><div className="font-bold">{best}</div></div>
        <div className="rounded-xl border border-black/10 bg-white p-2"><div className="text-[9px] text-zinc-400">WAVE</div><div className="font-bold">{wave}</div></div>
        <div className="rounded-xl border border-black/10 bg-white p-2"><div className="text-[9px] text-zinc-400">LIVES</div><div className="font-bold text-rose-500">{'♥'.repeat(Math.max(0, lives))}</div></div>
      </div>

      <div className="retro-crt relative touch-none overflow-hidden rounded-2xl border-4 border-[#18181b] bg-[#070c10]">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerDown={(e) => aimTo(e.clientX, e.clientY)}
          onPointerMove={(e) => { if (e.buttons || e.pointerType === 'touch') aimTo(e.clientX, e.clientY); }}
          className="block h-auto w-full cursor-crosshair"
        />
        {over && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 bg-black/80 text-white">
            <div className="font-mono-num text-2xl font-extrabold tracking-widest text-rose-400">SHATTERED!</div>
            <div className="font-mono-num text-xs text-emerald-300">SCORE {score} · WAVE {wave}</div>
            <button type="button" onClick={reset} className="mt-1 rounded-full bg-amber-400 px-5 py-2 text-xs font-extrabold text-zinc-950">DRIFT AGAIN</button>
          </div>
        )}
      </div>
    </div>
  );
}
