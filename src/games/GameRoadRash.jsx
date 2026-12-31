import React, { useEffect, useRef, useState } from 'react';
import { Flame, RotateCcw, Trophy } from 'lucide-react';
import { isSoundOn, sfx } from '../lib/sfx.js';

const W = 560;
const H = 360;
const HORIZON = 148;
const ROAD_W = 540;

// Deterministic traffic generator from room seed so EVERY player sees the same cars
function getTrafficCar(idx, seed) {
  const h = Math.abs(Math.sin(idx * 12.9898 + seed * 78.233) * 43758.5453) % 1;
  const h2 = Math.abs(Math.sin(idx * 41.21 + seed * 19.7) * 19283.1) % 1;
  const lane = [-0.62, -0.22, 0.22, 0.62][Math.floor(h * 4)];
  const baseDist = 320 + idx * 240;
  const speed = 38 + h2 * 34;
  const color = ['#ef4444', '#38bdf8', '#facc15', '#a855f7', '#e2e8f0'][Math.floor(h2 * 5)];
  return { id: idx, lane, baseDist, speed, color };
}

function drawRider(ctx, x, y, scale, color, tilt, attack, isMe, hp, label, stunned) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  if (stunned) {
    ctx.rotate(Math.sin(performance.now() / 60) * 0.45);
    ctx.globalAlpha = 0.72;
  } else {
    ctx.rotate(tilt * 0.22);
  }

  // Contact shadow
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 26, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rear tire
  ctx.fillStyle = '#09090b';
  ctx.fillRect(-10, -20, 20, 28);
  ctx.fillStyle = '#27272a';
  ctx.fillRect(-6, -16, 12, 20);

  // Bike fairing & glowing taillights
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-18, -14);
  ctx.lineTo(18, -14);
  ctx.lineTo(12, -38);
  ctx.lineTo(-12, -38);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ff2a55';
  ctx.shadowColor = '#ff2a55';
  ctx.shadowBlur = isMe ? 10 : 4;
  ctx.fillRect(-10, -24, 20, 6);
  ctx.shadowBlur = 0;

  // Exhaust flame when attacking or fast
  if (isMe) {
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.moveTo(-15, -4);
    ctx.lineTo(-11, -12);
    ctx.lineTo(-19, -12);
    ctx.fill();
  }

  // Rider jacket & shoulders
  ctx.fillStyle = isMe ? '#18181b' : '#27272a';
  ctx.beginPath();
  ctx.roundRect(-16, -64, 32, 30, 8);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.fillRect(-14, -60, 28, 7);

  // Animated Kick leg extension
  if (attack && attack.startsWith('kick')) {
    const side = attack.endsWith('_l') ? -1 : 1;
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(side * 12, -34);
    ctx.lineTo(side * 52, -26);
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(side * 46 - 7, -34, 14, 14);
  }

  // Animated Punch arm swing
  if (attack && attack.startsWith('punch')) {
    const side = attack.endsWith('_l') ? -1 : 1;
    ctx.strokeStyle = color;
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(side * 14, -56);
    ctx.lineTo(side * 50, -58);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(side * 54, -58, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glossy retro helmet + visor
  ctx.fillStyle = isMe ? '#fafafa' : '#e2e8f0';
  ctx.beginPath();
  ctx.arc(0, -76, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-8, -80, 16, 6);

  ctx.restore();

  // Floating name & HP bar for rival riders
  if (!isMe && label) {
    const bw = Math.max(36, 48 * scale);
    ctx.fillStyle = 'rgba(0,0,0,0.68)';
    ctx.fillRect(x - bw / 2, y - 104 * scale, bw, 5);
    ctx.fillStyle = hp > 50 ? '#4ade80' : hp > 25 ? '#facc15' : '#ef4444';
    ctx.fillRect(x - bw / 2, y - 104 * scale, bw * Math.max(0, hp / 100), 5);
    if (scale > 0.32) {
      ctx.font = `bold ${Math.max(9, Math.round(11 * scale))}px monospace`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff';
      ctx.fillText(label, x, y - 110 * scale);
    }
  }
}

export default function GameRoadRash({ room, pid, send }) {
  const canvasRef = useRef(null);
  const keysRef = useRef({});
  const rivalsRef = useRef({});
  const hitFxRef = useRef([]);
  const shakeRef = useRef(0);
  const revRef = useRef(null);
  const myRef = useRef({ dist: 0, lane: 0, speed: 0, hp: 100, kos: 0, nitro: 100, stunUntil: 0, attack: null, attackUntil: 0 });
  const touchSteerRef = useRef(0);
  const lastSyncRef = useRef(0);
  const tStartRef = useRef(0);

  const [hud, setHud] = useState({ speed: 0, dist: 0, hp: 100, nitro: 100, kos: 0, rank: 1, banner: '' });
  const gs = room.gameState || {};
  const trackLen = gs.trackLen || 4200;
  const seed = gs.seed || 42;

  // Reset local physics on new round
  useEffect(() => {
    const me = gs.racers?.[pid];
    myRef.current = {
      dist: me?.dist || 0,
      lane: me?.lane || 0,
      speed: 0,
      hp: 100,
      kos: 0,
      nitro: 100,
      stunUntil: 0,
      attack: null,
      attackUntil: 0,
    };
    rivalsRef.current = { ...(gs.racers || {}) };
    tStartRef.current = performance.now();
  }, [gs.round]);

  // Listen for live position & combat hit events from Durable Object
  useEffect(() => {
    const onPos = (e) => {
      const m = e.detail;
      if (m.id === pid) {
        if (m.stunUntil > myRef.current.stunUntil) myRef.current.stunUntil = m.stunUntil;
        myRef.current.hp = m.hp;
        myRef.current.kos = m.kos;
        return;
      }
      rivalsRef.current[m.id] = { ...(rivalsRef.current[m.id] || {}), ...m };
    };
    const onHit = (e) => {
      const m = e.detail;
      shakeRef.current = 0.25;
      hitFxRef.current.push({ x: W / 2 + m.dir * 40, y: H - 108, life: 0.4 });
      if (m.target === pid) {
        myRef.current.hp = m.hp;
        myRef.current.lane = m.lane;
        myRef.current.stunUntil = m.stunUntil;
        myRef.current.speed = Math.max(0, myRef.current.speed - 45);
        sfx.crash();
      } else if (m.attacker === pid) {
        if (m.kind === 'kick') sfx.kick(); else sfx.punch();
      }
    };
    window.addEventListener('arcade:rash_pos', onPos);
    window.addEventListener('arcade:rash_hit', onHit);
    return () => {
      window.removeEventListener('arcade:rash_pos', onPos);
      window.removeEventListener('arcade:rash_hit', onHit);
    };
  }, [pid]);

  // Continuous synthesized motorcycle engine rev (respects mute!)
  useEffect(() => {
    if (!isSoundOn()) return undefined;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return undefined;
      const ac = new AC();
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 60;
      gain.gain.value = 0.02;
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start();
      revRef.current = { ac, osc, gain };
      return () => {
        try { osc.stop(); ac.close(); } catch {}
        revRef.current = null;
      };
    } catch {
      return undefined;
    }
  }, []);

  const doAttack = (kind) => {
    const me = myRef.current;
    if (Date.now() < me.stunUntil || gs.phase !== 'racing') return;
    // Smart auto-aim toward closest rival left or right!
    let bestDir = kind === 'kick' ? 'right' : 'left';
    let bestDist = 9999;
    for (const [id, r] of Object.entries(rivalsRef.current)) {
      if (id === pid) continue;
      const dd = Math.abs(r.dist - me.dist);
      if (dd < 140 && dd < bestDist) {
        bestDist = dd;
        bestDir = r.lane < me.lane ? 'left' : 'right';
      }
    }
    me.attack = `${kind}_${bestDir === 'left' ? 'l' : 'r'}`;
    me.attackUntil = Date.now() + 340;
    if (kind === 'kick') sfx.kick(); else sfx.punch();
    send({ type: 'rash_attack', kind, dir: bestDir });
  };

  const triggerNitro = () => {
    const me = myRef.current;
    if (me.nitro < 20 || Date.now() < me.stunUntil) return;
    me.nitro = Math.max(0, me.nitro - 25);
    me.speed = Math.min(245, me.speed + 65);
    sfx.nitro();
  };

  useEffect(() => {
    const kd = (e) => {
      keysRef.current[e.key] = true;
      if (e.key === 'z' || e.key === 'Z' || e.key === 'j' || e.key === 'J') doAttack('punch');
      if (e.key === 'x' || e.key === 'X' || e.key === 'k' || e.key === 'K') doAttack('kick');
      if (e.key === ' ' || e.key === 'Shift') { e.preventDefault(); triggerNitro(); }
    };
    const ku = (e) => { keysRef.current[e.key] = false; };
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    return () => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); };
  }, [gs.phase]);

  // Main 60fps pseudo-3D Road Rash render & physics loop
  useEffect(() => {
    const cv = canvasRef.current;
    const ctx = cv.getContext('2d');
    let raf = 0;
    let last = performance.now();
    let hudTimer = 0;

    const loop = (now) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      const me = myRef.current;
      const stunned = Date.now() < me.stunUntil;
      const k = keysRef.current;

      // Steer
      let steer = touchSteerRef.current;
      if (k.ArrowLeft || k.a || k.A) steer -= 1;
      if (k.ArrowRight || k.d || k.D) steer += 1;

      if (!stunned && gs.phase === 'racing') {
        // Auto-cruise smoothly on both mobile & desktop (hold Down/S to brake)
        const braking = k.ArrowDown || k.s || k.S;
        const targetSpd = braking ? 70 : (k.ArrowUp || k.w || k.W ? 195 : 165);
        me.speed += (targetSpd - me.speed) * Math.min(1, dt * 1.8);
        me.lane = Math.max(-0.92, Math.min(0.92, me.lane + steer * 1.55 * dt));
        me.nitro = Math.min(100, me.nitro + 9 * dt);
      } else {
        me.speed *= Math.pow(0.28, dt);
      }

      me.dist += me.speed * dt;
      const elapsedSec = (now - tStartRef.current) / 1000;

      // Check traffic collisions
      if (!stunned && gs.phase === 'racing') {
        for (let i = Math.max(0, Math.floor((me.dist - 200) / 240)); i < Math.floor((me.dist + 200) / 240) + 2; i++) {
          const car = getTrafficCar(i, seed);
          const carDist = car.baseDist + elapsedSec * car.speed;
          if (Math.abs(carDist - me.dist) < 28 && Math.abs(car.lane - me.lane) < 0.24) {
            me.stunUntil = Date.now() + 1350;
            me.speed *= 0.35;
            me.hp = Math.max(0, me.hp - 28);
            shakeRef.current = 0.32;
            sfx.crash();
            send({ type: 'rash_crash' });
            break;
          }
        }
      }

      // Sync position to Durable Object ~12x/sec
      if (now - lastSyncRef.current > 85) {
        lastSyncRef.current = now;
        send({ type: 'rash_sync', dist: Math.round(me.dist), lane: Number(me.lane.toFixed(3)), speed: Math.round(me.speed) });
      }

      // Update motorcycle engine rev sound
      if (revRef.current) {
        const { osc, gain, ac } = revRef.current;
        if (!isSoundOn()) gain.gain.setTargetAtTime(0, ac.currentTime, 0.05);
        else {
          if (ac.state === 'suspended') ac.resume().catch(() => {});
          osc.frequency.setTargetAtTime(56 + me.speed * 0.85, ac.currentTime, 0.05);
          gain.gain.setTargetAtTime(gs.phase === 'racing' ? 0.018 + (me.speed / 260) * 0.025 : 0, ac.currentTime, 0.05);
        }
      }

      // Update HUD ~6x/sec
      hudTimer += dt;
      if (hudTimer > 0.16) {
        hudTimer = 0;
        const ahead = Object.entries(rivalsRef.current).filter(([id, r]) => id !== pid && r.dist > me.dist).length;
        setHud({
          speed: Math.round(me.speed),
          dist: Math.min(trackLen, Math.round(me.dist)),
          hp: me.hp,
          nitro: Math.round(me.nitro),
          kos: me.kos,
          rank: ahead + 1,
          banner: gs.lastEvent || '',
        });
      }

      // === RENDER PSEUDO-3D SUNSET HIGHWAY ===
      const shakeX = shakeRef.current > 0 ? (Math.random() - 0.5) * 10 : 0;
      const shakeY = shakeRef.current > 0 ? (Math.random() - 0.5) * 8 : 0;
      shakeRef.current = Math.max(0, shakeRef.current - dt);

      ctx.save();
      ctx.translate(shakeX, shakeY);

      // Sunset sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, HORIZON);
      sky.addColorStop(0, '#1e1b4b');
      sky.addColorStop(0.55, '#7c2d12');
      sky.addColorStop(1, '#fb923c');
      ctx.fillStyle = sky;
      ctx.fillRect(-10, -10, W + 20, HORIZON + 10);

      // Retro glowing sun
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(W / 2, HORIZON - 26, 34, 0, Math.PI * 2);
      ctx.fill();

      // Parallax mountains
      const curve = Math.sin(me.dist * 0.0028) * 65;
      ctx.fillStyle = '#27172a';
      ctx.beginPath();
      ctx.moveTo(0, HORIZON);
      for (let x = 0; x <= W; x += 40) {
        const mh = 18 + Math.abs(Math.sin((x + curve * 0.4) * 0.02)) * 36;
        ctx.lineTo(x, HORIZON - mh);
      }
      ctx.lineTo(W, HORIZON);
      ctx.closePath();
      ctx.fill();

      // Ground strips with perspective stripes
      const segs = 46;
      const roadH = H - HORIZON;
      for (let i = 0; i < segs; i++) {
        const y0 = HORIZON + (i / segs) * roadH;
        const y1 = HORIZON + ((i + 1) / segs) * roadH;
        const p = (i + 1) / segs;
        const z = 1 / Math.max(0.08, p);
        const stripe = Math.floor(z * 1.4 + me.dist * 0.035) % 2 === 0;
        const cx = W / 2 + curve * Math.pow(1 - p, 1.8) - me.lane * p * 120;
        const rw = p * ROAD_W;

        // Desert grass shoulder
        ctx.fillStyle = stripe ? '#1a3326' : '#14291e';
        ctx.fillRect(-10, y0, W + 20, y1 - y0 + 1);

        // Rumble curbs
        ctx.fillStyle = stripe ? '#dc2626' : '#f8fafc';
        ctx.fillRect(cx - rw * 0.56, y0, rw * 1.12, y1 - y0 + 1);

        // Asphalt
        ctx.fillStyle = stripe ? '#27272a' : '#303036';
        ctx.fillRect(cx - rw * 0.5, y0, rw, y1 - y0 + 1);

        // Dashed center line
        if (stripe) {
          ctx.fillStyle = 'rgba(250,204,21,0.75)';
          ctx.fillRect(cx - rw * 0.015, y0, rw * 0.03, y1 - y0 + 1);
        }

        // Roadside cacti / trees
        if (i % 7 === 2 && stripe) {
          const tx = cx - rw * 0.68;
          const tr = cx + rw * 0.68;
          const th = 22 * p;
          ctx.fillStyle = '#064e3b';
          ctx.fillRect(tx - th * 0.18, y0 - th, th * 0.36, th);
          ctx.fillRect(tr - th * 0.18, y0 - th, th * 0.36, th);
        }
      }

      // Draw deterministic traffic cars & rival bikers sorted back-to-front
      const drawables = [];
      for (let i = Math.max(0, Math.floor((me.dist - 60) / 240)); i < Math.floor((me.dist + 520) / 240) + 1; i++) {
        const car = getTrafficCar(i, seed);
        const carDist = car.baseDist + elapsedSec * car.speed;
        const rel = carDist - me.dist;
        if (rel > 20 && rel < 480) drawables.push({ kind: 'car', rel, lane: car.lane, color: car.color });
      }
      for (const [id, r] of Object.entries(rivalsRef.current)) {
        if (id === pid) continue;
        const rel = (r.dist || 0) - me.dist;
        if (rel > -25 && rel < 480) {
          const rp = room.players.find((x) => x.id === id);
          drawables.push({ kind: 'rival', rel, r, name: rp?.name || 'Rival' });
        }
      }
      drawables.sort((a, b) => b.rel - a.rel);

      for (const d of drawables) {
        const p = Math.max(0.12, Math.min(1.15, 1 - d.rel / 500));
        const sy = HORIZON + p * p * roadH;
        const cx = W / 2 + curve * Math.pow(1 - p, 1.8) - me.lane * p * 120;
        const sx = cx + d.lane * p * ROAD_W * 0.5;
        if (d.kind === 'car') {
          const cw = 64 * p;
          const ch = 36 * p;
          ctx.fillStyle = d.color;
          ctx.fillRect(sx - cw / 2, sy - ch, cw, ch);
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(sx - cw * 0.36, sy - ch * 0.82, cw * 0.72, ch * 0.32);
          ctx.fillStyle = '#ff2a55';
          ctx.fillRect(sx - cw * 0.44, sy - ch * 0.32, cw * 0.18, ch * 0.16);
          ctx.fillRect(sx + cw * 0.26, sy - ch * 0.32, cw * 0.18, ch * 0.16);
        } else {
          drawRider(ctx, sx, sy, p * 0.92, d.r.color || '#f97316', 0, d.r.attack, false, d.r.hp ?? 100, d.name, Date.now() < (d.r.stunUntil || 0));
        }
      }

      // Draw my bike in foreground
      const myAttack = Date.now() < me.attackUntil ? me.attack : null;
      drawRider(ctx, W / 2, H - 18, 1.08, '#38bdf8', steer, myAttack, true, me.hp, '', stunned);

      // Combat hit spark bursts
      hitFxRef.current = hitFxRef.current.filter((fx) => {
        fx.life -= dt;
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 20px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('POW!', fx.x, fx.y - (0.4 - fx.life) * 50);
        return fx.life > 0;
      });

      ctx.restore();
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [gs.phase, pid, seed, trackLen, room.players]);

  const pct = Math.min(100, Math.round((hud.dist / trackLen) * 100));

  return (
    <div className="space-y-3">
      {/* Retro Racing HUD */}
      <div className="grid grid-cols-4 gap-2 text-center font-mono-num text-xs">
        <div className="rounded-xl bg-[#18181b] p-2 text-amber-300"><div className="text-[9px] text-zinc-400">POS</div><div className="font-bold">#{hud.rank}/{room.players.length}</div></div>
        <div className="rounded-xl bg-[#18181b] p-2 text-emerald-300"><div className="text-[9px] text-zinc-400">MPH</div><div className="font-bold">{hud.speed}</div></div>
        <div className="rounded-xl bg-[#18181b] p-2 text-rose-400"><div className="text-[9px] text-zinc-400">HP</div><div className="font-bold">{hud.hp}%</div></div>
        <div className="rounded-xl bg-[#18181b] p-2 text-cyan-300"><div className="text-[9px] text-zinc-400">KO</div><div className="font-bold">{hud.kos}</div></div>
      </div>

      {/* Track Progress Bar */}
      <div className="space-y-1">
        <div className="flex justify-between text-[11px] font-semibold text-zinc-600">
          <span className="truncate pr-2">{hud.banner || 'Punch (Z) · Kick (X) · Nitro (Space)'}</span>
          <span className="font-mono-num shrink-0">{(hud.dist / 1000).toFixed(1)}/{(trackLen / 1000).toFixed(1)} km</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-black/10">
          <div className="h-full bg-gradient-to-r from-orange-500 via-amber-400 to-emerald-400 transition-all duration-150" style={{ width: `${Math.max(2, pct)}%` }} />
        </div>
      </div>

      <div className="retro-crt relative overflow-hidden rounded-2xl border-4 border-[#18181b] bg-[#1e1b4b]">
        <canvas ref={canvasRef} width={W} height={H} className="block h-auto w-full" />
        {(gs.finishOrder || []).length > 0 && gs.phase === 'done' && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-black/80 p-4 text-center text-white backdrop-blur-sm">
            <Trophy className="text-amber-300" size={36} />
            <div className="font-display text-3xl font-bold text-amber-300">Finish Podium</div>
            <div className="flex flex-wrap justify-center gap-2 text-xs">
              {gs.finishOrder.slice(0, 3).map((id, i) => {
                const pl = room.players.find((x) => x.id === id);
                return (
                  <span key={id} className="rounded-full bg-white/15 px-3 py-1 font-bold">
                    {['🥇', '🥈', '🥉'][i]} {pl?.avatar} {pl?.name || 'Racer'}
                  </span>
                );
              })}
            </div>
            <button type="button" onClick={() => send({ type: 'rash_next' })} className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-orange-500 px-5 py-2 text-xs font-extrabold text-white"><RotateCcw size={13} /> Race Again</button>
          </div>
        )}
      </div>

      {/* Tactile Combat + Steer Controls (Mobile & Desktop clickable!) */}
      <div className="grid grid-cols-5 gap-2">
        <button
          type="button"
          onPointerDown={(e) => { e.preventDefault(); touchSteerRef.current = -1; }}
          onPointerUp={() => { touchSteerRef.current = 0; }}
          onPointerLeave={() => { touchSteerRef.current = 0; }}
          onPointerCancel={() => { touchSteerRef.current = 0; }}
          className="flex h-12 touch-none select-none items-center justify-center rounded-xl border-2 border-[#18181b] bg-zinc-200 text-base font-black text-[#18181b] shadow-[0_3px_0_#18181b] active:translate-y-0.5 active:shadow-none"
        >
          ←
        </button>
        <button
          type="button"
          onPointerDown={(e) => { e.preventDefault(); doAttack('punch'); }}
          className="flex h-12 touch-none select-none items-center justify-center rounded-xl border-2 border-[#18181b] bg-amber-400 text-xs font-black text-zinc-950 shadow-[0_3px_0_#18181b] active:translate-y-0.5 active:shadow-none"
        >
          👊 Z
        </button>
        <button
          type="button"
          onPointerDown={(e) => { e.preventDefault(); doAttack('kick'); }}
          className="flex h-12 touch-none select-none items-center justify-center rounded-xl border-2 border-[#18181b] bg-rose-500 text-xs font-black text-white shadow-[0_3px_0_#18181b] active:translate-y-0.5 active:shadow-none"
        >
          🦵 X
        </button>
        <button
          type="button"
          onPointerDown={(e) => { e.preventDefault(); triggerNitro(); }}
          disabled={hud.nitro < 20}
          className="flex h-12 touch-none select-none items-center justify-center gap-1 rounded-xl border-2 border-[#18181b] bg-orange-500 text-xs font-black text-white shadow-[0_3px_0_#18181b] active:translate-y-0.5 active:shadow-none disabled:opacity-45"
        >
          <Flame size={14} /> {hud.nitro}%
        </button>
        <button
          type="button"
          onPointerDown={(e) => { e.preventDefault(); touchSteerRef.current = 1; }}
          onPointerUp={() => { touchSteerRef.current = 0; }}
          onPointerLeave={() => { touchSteerRef.current = 0; }}
          onPointerCancel={() => { touchSteerRef.current = 0; }}
          className="flex h-12 touch-none select-none items-center justify-center rounded-xl border-2 border-[#18181b] bg-zinc-200 text-base font-black text-[#18181b] shadow-[0_3px_0_#18181b] active:translate-y-0.5 active:shadow-none"
        >
          →
        </button>
      </div>
    </div>
  );
}
