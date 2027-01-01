import React, { useEffect, useRef, useState } from 'react';
import { Flag, RotateCcw, Zap } from 'lucide-react';
import { sfx } from '../lib/sfx.js';
import { fireConfetti } from '../lib/confetti.js';

const W = 720;
const H = 440;

const CIRCUITS = {
  kathmandu: { bg: '#14532d', road: '#27272a', curb: '#ef4444', line: '#fde047', label: 'Kathmandu Drift', rx: 255, ry: 155, wob: 26 },
  neon: { bg: '#0b1026', road: '#1e1b4b', curb: '#38bdf8', line: '#f472b6', label: 'Neon Speedway', rx: 265, ry: 145, wob: 34 },
  emerald: { bg: '#064e3b', road: '#1f2937', curb: '#34d399', line: '#ffffff', label: 'Emerald Loop', rx: 245, ry: 162, wob: 20 },
  sunset: { bg: '#7c2d12', road: '#292524', curb: '#fbbf24', line: '#fef08a', label: 'Sunset GP', rx: 262, ry: 152, wob: 30 },
};

function buildTrack(circuitKey, seed) {
  const c = CIRCUITS[circuitKey] || CIRCUITS.kathmandu;
  const phase = ((seed || 1) % 31) * 0.2;
  const pts = [];
  const N = 84;
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2;
    const wave = Math.sin(t * 3 + phase) * c.wob + Math.cos(t * 2 - phase) * (c.wob * 0.45);
    pts.push({
      x: W / 2 + Math.cos(t) * (c.rx + wave * 0.65),
      y: H / 2 + Math.sin(t) * (c.ry + wave * 0.55),
    });
  }
  return { pts, meta: c };
}

/**
 * Turbo Drift Race — 60fps Client-Side Circuit Racing with AI Karts, Drift Boosts & Items!
 * Worker only relays tiny kart_pos / kart_hazard / kart_finish packets (~10Hz).
 */
export default function GameKartRace({ room, pid, send }) {
  const gs = room.gameState || {};
  const circuitKey = CIRCUITS[gs.circuit] ? gs.circuit : 'kathmandu';
  const lapsTotal = gs.laps || 3;
  const seed = gs.seed || 77;
  const cvRef = useRef(null);
  const keysRef = useRef({});
  const touchRef = useRef({ gas: 1, left: 0, right: 0, drift: 0 });
  const remoteRef = useRef({});
  const hazardsRef = useRef([]);
  const itemFnRef = useRef(() => {});
  const [hud, setHud] = useState({ lap: 1, place: 1, item: '', speed: 0, finished: false });

  useEffect(() => {
    const onPos = (e) => {
      if (e.detail.id !== pid) remoteRef.current[e.detail.id] = { ...e.detail, ts: performance.now() };
    };
    const onHaz = (e) => {
      hazardsRef.current.push({ x: e.detail.x, y: e.detail.y, kind: e.detail.kind, life: 22 });
    };
    window.addEventListener('arcade:kart_pos', onPos);
    window.addEventListener('arcade:kart_hazard', onHaz);
    return () => {
      window.removeEventListener('arcade:kart_pos', onPos);
      window.removeEventListener('arcade:kart_hazard', onHaz);
    };
  }, [pid]);

  useEffect(() => {
    const cv = cvRef.current;
    if (!cv) return undefined;
    const ctx = cv.getContext('2d');
    const { pts, meta } = buildTrack(circuitKey, seed);
    const N = pts.length;
    hazardsRef.current = [];

    const startPt = pts[0];
    const nextPt = pts[1];
    const startAng = Math.atan2(nextPt.y - startPt.y, nextPt.x - startPt.x);

    const me = {
      x: startPt.x, y: startPt.y, a: startAng, vx: 0, vy: 0, speed: 0,
      lap: 1, wp: 1, driftT: 0, boostT: 0, spinT: 0, item: '', finished: false,
    };

    // 4 Lively AI Rival Karts so the circuit always feels crowded & competitive!
    const aiCols = ['#38bdf8', '#a855f7', '#f43f5e', '#facc15'];
    const bots = aiCols.map((col, i) => ({
      id: `bot-${i}`, col, name: `AI-${i + 1}`,
      x: pts[(N - 2 - i) % N].x, y: pts[(N - 2 - i) % N].y,
      a: startAng, wp: i + 1, lap: 1, speed: 2.35 + i * 0.14, off: (i - 1.5) * 10,
    }));

    const boostPads = [pts[18], pts[42], pts[66]];
    const itemBoxes = [pts[10], pts[31], pts[54], pts[74]].map((p) => ({ x: p.x, y: p.y, cd: 0 }));
    const skids = [];

    const useItem = () => {
      if (!me.item || me.finished) return;
      if (me.item === 'boost') {
        me.boostT = 1.45;
        sfx.nitro();
      } else if (me.item === 'banana') {
        const bx = me.x - Math.cos(me.a) * 24;
        const by = me.y - Math.sin(me.a) * 24;
        hazardsRef.current.push({ x: bx, y: by, kind: 'banana', life: 22 });
        send({ type: 'kart_hazard', kind: 'banana', x: Math.round(bx), y: Math.round(by) });
        sfx.pop();
      }
      me.item = '';
      setHud((h) => ({ ...h, item: '' }));
    };
    itemFnRef.current = useItem;

    const kd = (e) => {
      keysRef.current[e.key.toLowerCase()] = true;
      if (e.key === ' ') { e.preventDefault(); useItem(); }
    };
    const ku = (e) => { keysRef.current[e.key.toLowerCase()] = false; };
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);

    const drawKart = (x, y, a, color, label = '', driftGlow = 0) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      if (driftGlow > 0.35) {
        ctx.fillStyle = driftGlow > 1.0 ? '#a855f7' : '#38bdf8';
        ctx.beginPath(); ctx.arc(-16, 0, 8 + Math.random() * 4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#18181b';
      ctx.fillRect(-10, -11, 8, 5); ctx.fillRect(4, -11, 8, 5);
      ctx.fillRect(-10, 6, 8, 5); ctx.fillRect(4, 6, 8, 5);
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.roundRect(-13, -8, 26, 16, 5); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(2, 0, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      if (label) {
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 10px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(label, x, y - 15);
      }
    };

    let raf = 0;
    let lastT = performance.now();
    let lastSend = 0;
    const loop = () => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;

      const k = keysRef.current;
      const steer = (k.d || k.arrowright ? 1 : 0) - (k.a || k.arrowleft ? 1 : 0) + (touchRef.current.right - touchRef.current.left);
      const accel = (k.w || k.arrowup ? 1 : 0) || (k.s || k.arrowdown ? -0.6 : 0) || (touchRef.current.gas);
      const drifting = Boolean(k.shift || touchRef.current.drift);

      if (me.spinT > 0) {
        me.spinT -= dt;
        me.a += dt * 11;
        me.speed *= 0.94;
      } else {
        // Nearest track point check for gentle off-road slowdown
        let minD = 999;
        for (let i = 0; i < N; i += 2) {
          const d = Math.hypot(me.x - pts[i].x, me.y - pts[i].y);
          if (d < minD) minD = d;
        }
        const offRoad = minD > 42;
        const topSpd = me.boostT > 0 ? 5.2 : offRoad ? 2.15 : 3.65;
        if (me.boostT > 0) me.boostT -= dt;

        me.speed += (accel * topSpd - me.speed) * (me.boostT > 0 ? 0.14 : 0.065);
        const turnRate = (drifting ? 3.55 : 2.55) * (me.speed >= 0 ? 1 : -1);
        me.a += steer * turnRate * dt;

        if (drifting && Math.abs(steer) > 0 && me.speed > 2.2) {
          me.driftT += dt;
          skids.push({ x: me.x, y: me.y, life: 0.7 });
          if (skids.length > 90) skids.shift();
        } else if (me.driftT > 0.45) {
          me.boostT = Math.max(me.boostT, me.driftT > 1.0 ? 0.95 : 0.55);
          me.driftT = 0;
          sfx.swipe();
        } else {
          me.driftT = 0;
        }

        me.x = Math.max(18, Math.min(W - 18, me.x + Math.cos(me.a) * me.speed * 58 * dt));
        me.y = Math.max(18, Math.min(H - 18, me.y + Math.sin(me.a) * me.speed * 58 * dt));
      }

      // Boost pads
      boostPads.forEach((bp) => {
        if (Math.hypot(me.x - bp.x, me.y - bp.y) < 28) {
          me.boostT = Math.max(me.boostT, 0.75);
          sfx.nitro();
        }
      });

      // Item boxes
      itemBoxes.forEach((ib) => {
        if (ib.cd > 0) { ib.cd -= dt; return; }
        if (Math.hypot(me.x - ib.x, me.y - ib.y) < 22) {
          ib.cd = 6;
          if (!me.item) {
            me.item = Math.random() < 0.62 ? 'boost' : 'banana';
            sfx.powerup();
          }
        }
      });

      // Hazards
      for (let i = hazardsRef.current.length - 1; i >= 0; i--) {
        const hz = hazardsRef.current[i];
        hz.life -= dt;
        if (hz.life <= 0) { hazardsRef.current.splice(i, 1); continue; }
        if (Math.hypot(me.x - hz.x, me.y - hz.y) < 16 && me.spinT <= 0 && hz.life < 21.3) {
          me.spinT = 0.85;
          sfx.miss();
          hazardsRef.current.splice(i, 1);
        }
      }

      // Waypoint & lap tracking
      const targetWp = pts[me.wp % N];
      if (Math.hypot(me.x - targetWp.x, me.y - targetWp.y) < 58) {
        me.wp += 1;
        if (me.wp >= N) {
          me.wp = 0;
          if (me.lap >= lapsTotal && !me.finished) {
            me.finished = true;
            sfx.win();
            fireConfetti({ particleCount: 75 });
            send({ type: 'kart_finish' });
          } else if (!me.finished) {
            me.lap += 1;
            sfx.levelUp();
          }
        }
      }

      // AI bots
      bots.forEach((b) => {
        const tp = pts[b.wp % N];
        const ang = Math.atan2(tp.y - b.y, tp.x - b.x);
        b.a += Math.sin(ang - b.a) * 5 * dt;
        b.x += Math.cos(b.a) * b.speed * 56 * dt;
        b.y += Math.sin(b.a) * b.speed * 56 * dt;
        if (Math.hypot(b.x - tp.x, b.y - tp.y) < 42) {
          b.wp += 1;
          if (b.wp >= N) { b.wp = 0; b.lap += 1; }
        }
      });

      // Calculate race rank locally
      const myProg = me.lap * N + me.wp;
      let place = 1;
      bots.forEach((b) => { if (b.lap * N + b.wp > myProg) place += 1; });
      Object.values(remoteRef.current).forEach((r) => {
        if (now - r.ts < 5000 && r.prog > myProg) place += 1;
      });

      // --- Render Circuit ---
      ctx.fillStyle = meta.bg;
      ctx.fillRect(0, 0, W, H);

      const strokeTrack = (color, width, dash = []) => {
        ctx.beginPath();
        pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.closePath();
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.lineJoin = 'round';
        ctx.setLineDash(dash);
        ctx.stroke();
        ctx.setLineDash([]);
      };
      strokeTrack(meta.curb, 78);
      strokeTrack(meta.road, 66);
      strokeTrack(meta.line, 3, [14, 14]);

      // Start/finish checkered bar
      ctx.save();
      ctx.translate(startPt.x, startPt.y);
      ctx.rotate(startAng + Math.PI / 2);
      for (let i = -3; i < 3; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#fff' : '#18181b';
        ctx.fillRect(i * 10, -5, 10, 10);
      }
      ctx.restore();

      // Skid marks
      skids.forEach((s) => {
        s.life -= dt;
        ctx.fillStyle = `rgba(0,0,0,${Math.max(0, s.life * 0.45)})`;
        ctx.fillRect(s.x - 2, s.y - 2, 4, 4);
      });

      // Boost pads
      boostPads.forEach((bp) => {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath(); ctx.arc(bp.x, bp.y, 14, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('»', bp.x, bp.y + 5);
      });

      // Item boxes
      itemBoxes.forEach((ib) => {
        if (ib.cd > 0) return;
        ctx.fillStyle = '#facc15';
        ctx.fillRect(ib.x - 9, ib.y - 9, 18, 18);
        ctx.strokeStyle = '#18181b'; ctx.lineWidth = 2; ctx.strokeRect(ib.x - 9, ib.y - 9, 18, 18);
        ctx.fillStyle = '#18181b'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('?', ib.x, ib.y + 4);
      });

      // Hazards
      hazardsRef.current.forEach((hz) => {
        ctx.font = '18px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('🍌', hz.x, hz.y + 6);
      });

      // Draw bots, remotes & player
      bots.forEach((b) => drawKart(b.x, b.y, b.a, b.col, b.name));
      Object.values(remoteRef.current).forEach((r) => {
        if (now - r.ts < 5000) drawKart(r.x, r.y, r.a, '#10b981', r.name);
      });
      drawKart(me.x, me.y, me.a, '#f97316', 'YOU', me.driftT);

      if (now - lastSend > 95) {
        lastSend = now;
        send({ type: 'kart_pos', x: Math.round(me.x), y: Math.round(me.y), a: Number(me.a.toFixed(2)), lap: me.lap, prog: myProg });
        setHud({ lap: Math.min(lapsTotal, me.lap), place, item: me.item, speed: Math.round(Math.abs(me.speed) * 42), finished: me.finished });
      }

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
    };
  }, [circuitKey, seed, lapsTotal, pid, send]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#18181b] px-4 py-2.5 text-xs font-bold text-white">
        <span className="inline-flex items-center gap-1.5 text-sky-400">
          <Flag size={14} /> {CIRCUITS[circuitKey].label} · Lap {hud.lap}/{lapsTotal}
        </span>
        <div className="flex items-center gap-3 font-mono-num">
          <span className="text-amber-300">#{hud.place}</span>
          <span>{hud.speed} km/h</span>
          <button type="button" onClick={() => send({ type: 'kart_next' })} className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-[10px]">
            <RotateCcw size={10} /> New Track
          </button>
        </div>
      </div>

      {hud.finished && (
        <div className="rounded-xl bg-emerald-100 px-4 py-2 text-center text-xs font-black text-emerald-900">
          🏁 Race Complete! Finished #{hud.place}!
        </div>
      )}

      <div className="overflow-hidden rounded-3xl border-4 border-[#18181b] shadow-2xl">
        <canvas ref={cvRef} width={W} height={H} className="h-auto w-full touch-none select-none" />
      </div>

      {/* Mobile Touch Steering + Drift + Item */}
      <div className="flex items-center justify-between gap-2 sm:hidden">
        <div className="flex gap-2">
          <button type="button" onPointerDown={(e) => { e.preventDefault(); touchRef.current.left = 1; }} onPointerUp={() => { touchRef.current.left = 0; }} onPointerCancel={() => { touchRef.current.left = 0; }} className="h-14 w-16 touch-none select-none rounded-2xl border-2 border-[#18181b] bg-zinc-200 text-xl font-black">←</button>
          <button type="button" onPointerDown={(e) => { e.preventDefault(); touchRef.current.right = 1; }} onPointerUp={() => { touchRef.current.right = 0; }} onPointerCancel={() => { touchRef.current.right = 0; }} className="h-14 w-16 touch-none select-none rounded-2xl border-2 border-[#18181b] bg-zinc-200 text-xl font-black">→</button>
        </div>
        <div className="flex gap-2">
          <button type="button" onPointerDown={(e) => { e.preventDefault(); touchRef.current.drift = 1; }} onPointerUp={() => { touchRef.current.drift = 0; }} onPointerCancel={() => { touchRef.current.drift = 0; }} className="h-14 rounded-2xl border-2 border-[#18181b] bg-amber-400 px-4 text-xs font-black text-[#18181b]">DRIFT</button>
          <button type="button" onPointerDown={(e) => { e.preventDefault(); itemFnRef.current(); }} className="h-14 rounded-2xl border-2 border-[#18181b] bg-sky-500 px-4 text-xs font-black text-white">
            <Zap size={14} className="inline" /> {hud.item ? hud.item.toUpperCase() : 'ITEM'}
          </button>
        </div>
      </div>

      <div className="hidden text-center text-[11px] text-zinc-500 sm:block">
        WASD / Arrows to drive · Hold <strong>Shift</strong> around corners for Drift Turbo · <strong>Space</strong> to use {hud.item ? `(${hud.item.toUpperCase()})` : 'Item Box (?)'}!
      </div>
    </div>
  );
}
