import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Check, Copy, Dices, Heart, RotateCcw, Sparkles } from 'lucide-react';
import { sfx } from '../lib/sfx.js';
import { fireConfetti, fireHearts } from '../lib/confetti.js';

// === Helper: Rounded Heart 3D Geometry ===
function createHeartGeo() {
  const shape = new THREE.Shape();
  const x = 0; const y = 0;
  shape.moveTo(x, y + 0.55);
  shape.bezierCurveTo(x, y + 0.55, x - 0.15, y + 1.05, x - 0.62, y + 1.05);
  shape.bezierCurveTo(x - 1.25, y + 1.05, x - 1.25, y + 0.3, x - 1.25, y + 0.3);
  shape.bezierCurveTo(x - 1.25, y - 0.25, x - 0.65, y - 0.78, x, y - 1.2);
  shape.bezierCurveTo(x + 0.65, y - 0.78, x + 1.25, y - 0.25, x + 1.25, y + 0.3);
  shape.bezierCurveTo(x + 1.25, y + 0.3, x + 1.25, y + 1.05, x + 0.62, y + 1.05);
  shape.bezierCurveTo(x + 0.15, y + 1.05, x, y + 0.55, x, y + 0.55);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.45,
    bevelEnabled: true,
    bevelSegments: 5,
    steps: 2,
    bevelSize: 0.14,
    bevelThickness: 0.14,
  });
  geo.center();
  return geo;
}

// === 1. LOVE MATCH 3D (Real Three.js Beating Heart Compatibility Test!) ===
function HeartScene3D({ pct = 80 }) {
  const mountRef = useRef(null);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return undefined;
    const W = el.clientWidth || 360;
    const H = 220;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, W / H, 0.1, 100);
    camera.position.set(0, 0, 5.2);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(W, H);
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    const amb = new THREE.AmbientLight(0xffffff, 0.8);
    scene.add(amb);
    const key = new THREE.DirectionalLight(0xffe4e6, 2.2);
    key.position.set(3, 4, 5);
    scene.add(key);
    const rim = new THREE.PointLight(0xfde047, 4, 15);
    rim.position.set(-3, -2, 3);
    scene.add(rim);

    const color = pct >= 80 ? 0xf43f5e : pct >= 55 ? 0xec4899 : 0xa855f7;
    const heart = new THREE.Mesh(
      createHeartGeo(),
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.35,
        metalness: 0.35,
        roughness: 0.2,
      })
    );
    scene.add(heart);

    // Orbiting spark ring
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.9, 0.045, 12, 64),
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.65 })
    );
    ring.rotation.x = 1.1;
    scene.add(ring);

    const starsGeo = new THREE.BufferGeometry();
    const count = 70;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 1.6 + Math.random() * 1.4;
      const a = Math.random() * Math.PI * 2;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 2.6;
      pos[i * 3 + 2] = Math.sin(a) * r;
    }
    starsGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const stars = new THREE.Points(starsGeo, new THREE.PointsMaterial({ color: 0xfbcfe8, size: 0.08 }));
    scene.add(stars);

    let raf = 0;
    const t0 = performance.now();
    const animate = () => {
      const t = (performance.now() - t0) / 1000;
      const beat = 1 + Math.pow(Math.max(0, Math.sin(t * 4.4)), 6) * 0.14;
      heart.scale.set(beat, beat, beat);
      heart.rotation.y = Math.sin(t * 0.9) * 0.45 + t * 0.35;
      ring.rotation.z = t * 0.65;
      stars.rotation.y = -t * 0.25;
      renderer.render(scene, camera);
      raf = requestAnimationFrame(animate);
    };
    animate();

    return () => {
      cancelAnimationFrame(raf);
      renderer.dispose();
    };
  }, [pct]);

  return <div ref={mountRef} className="mx-auto h-[220px] w-full max-w-[420px]" />;
}

export function LoveMatch3DGame({ room, pid, send }) {
  const gs = room.gameState || {};
  const total = gs.total || 10;
  const pct = total > 0 ? Math.round(((gs.matches || 0) / total) * 100) : 0;
  const curQ = gs.deck?.[gs.idx];
  const myPick = gs.answers?.[pid];
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (gs.phase === 'done') {
      sfx.win();
      fireHearts();
      if (pct >= 70) setTimeout(() => fireConfetti({ particleCount: 70 }), 350);
    }
  }, [gs.phase, pct]);

  const verdict = pct >= 90 ? 'SOULMATES 💍' : pct >= 70 ? 'POWER COUPLE 💕' : pct >= 50 ? 'CUTE MATCH ✨' : 'OPPOSITES ATTRACT 😂';

  const share = async () => {
    const txt = `We scored ${pct}% (${verdict}) on Love Match 3D! 💗 Try it free: https://play.dahalsandesh.com.np/?cat=duel`;
    try { await navigator.clipboard.writeText(txt); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* ignore */ }
  };

  if (gs.phase === 'done') {
    return (
      <div className="space-y-4">
        <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#180c24] via-[#4c0519] to-[#831843] p-5 text-center text-white shadow-2xl">
          <div className="text-[10px] font-bold uppercase tracking-widest text-pink-300">Love Match 3D Result</div>
          <HeartScene3D pct={pct} />
          <div className="font-display text-5xl font-black text-amber-200">{pct}%</div>
          <div className="mt-1 text-sm font-black tracking-wide text-pink-200">{verdict}</div>
          <div className="mt-1 text-xs text-white/75">{gs.matches}/{total} exact matches!</div>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={share} className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-black text-rose-700">
              {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? 'Copied!' : 'Share Score'}
            </button>
            <button type="button" onClick={() => send({ type: 'lm_restart' })} className="inline-flex items-center gap-1.5 rounded-full bg-pink-500 px-4 py-2 text-xs font-black text-white">
              <RotateCcw size={13} /> Play Again
            </button>
          </div>
        </div>

        <div className="grid gap-1.5 rounded-2xl border border-black/10 bg-white p-3.5 text-xs">
          {(gs.history || []).map((h, i) => (
            <div key={i} className={`flex items-center justify-between rounded-xl px-3 py-2 ${h.matched ? 'bg-rose-50 text-rose-900' : 'bg-zinc-50 text-zinc-600'}`}>
              <span className="font-bold">{h.q}</span>
              <span className="font-semibold">{h.matched ? '💗 Match!' : '⚡ Split'}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-gradient-to-r from-pink-600 to-rose-600 px-4 py-3 text-white">
        <div className="flex items-center justify-between text-xs font-bold">
          <span className="inline-flex items-center gap-1.5"><Heart size={14} /> Love Match 3D · Q{(gs.idx || 0) + 1}/{total}</span>
          <span className="font-mono-num">Matches: {gs.matches || 0}</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/25">
          <div className="h-full rounded-full bg-amber-300 transition-all" style={{ width: `${(((gs.idx || 0) + 1) / total) * 100}%` }} />
        </div>
      </div>

      <div className="text-center">
        <div className="text-[11px] font-bold uppercase tracking-widest text-rose-500">Pick Fast — No Overthinking!</div>
        <h2 className="font-display mt-1 text-2xl font-bold text-[#18181b]">{curQ?.q}</h2>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {[curQ?.a, curQ?.b].map((label, idx) => (
          <button
            key={idx}
            type="button"
            disabled={myPick != null}
            onClick={() => { sfx.heart(); send({ type: 'lm_pick', choice: idx }); }}
            className={`min-h-[112px] rounded-3xl border-2 p-5 text-lg font-black transition active:scale-95 ${
              myPick === idx
                ? 'border-rose-500 bg-rose-50 text-rose-800 shadow-md'
                : 'border-black/10 bg-white text-[#18181b] hover:border-rose-400 disabled:opacity-60'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between text-xs text-zinc-500">
        <span>{Object.keys(gs.answers || {}).length} answered · Waiting for partner…</span>
        <button type="button" onClick={() => send({ type: 'lm_skip' })} className="font-bold hover:text-zinc-900">Skip →</button>
      </div>
    </div>
  );
}

// === Helper: Canvas Pip Texture for 3D Dice ===
function makeDieFaceTexture(num, bg = '#ffffff', pipColor = '#18181b') {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 14;
  ctx.strokeRect(8, 8, 240, 240);

  const pips = {
    1: [[128, 128]],
    2: [[72, 72], [184, 184]],
    3: [[72, 72], [128, 128], [184, 184]],
    4: [[72, 72], [184, 72], [72, 184], [184, 184]],
    5: [[72, 72], [184, 72], [128, 128], [72, 184], [184, 184]],
    6: [[72, 64], [184, 64], [72, 128], [184, 128], [72, 192], [184, 192]],
  }[num] || [[128, 128]];

  ctx.fillStyle = num === 1 ? '#e11d48' : pipColor;
  for (const [x, y] of pips) {
    ctx.beginPath();
    ctx.arc(x, y, 24, 0, Math.PI * 2);
    ctx.fill();
  }
  return new THREE.CanvasTexture(cv);
}

// Rotations that bring face value (1..6) forward (+Z)
// Box material order: +X(3), -X(4), +Y(5), -Y(2), +Z(1), -Z(6)
const FACE_ROT = {
  1: [0, 0, 0],
  2: [-Math.PI / 2, 0, 0],
  3: [0, -Math.PI / 2, 0],
  4: [0, Math.PI / 2, 0],
  5: [Math.PI / 2, 0, 0],
  6: [0, Math.PI, 0],
};

// === 2. 3D DATE & DUEL DICE (Real Three.js Tumbling Physics-Style Dice!) ===
export function Dice3DGame({ room, send }) {
  const gs = room.gameState || {};
  const mountRef = useRef(null);
  const rollRef = useRef({ active: false, start: 0, targets: [1, 4, 2] });
  const diceCount = gs.mode === 'date' ? 3 : 2;

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return undefined;
    const W = el.clientWidth || 520;
    const H = 260;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0f172a');
    const camera = new THREE.PerspectiveCamera(40, W / H, 0.1, 100);
    camera.position.set(0, 1.4, 7.6);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(W, H);
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffffff, 0.72));
    const dir = new THREE.DirectionalLight(0xffffff, 1.5);
    dir.position.set(4, 7, 6);
    scene.add(dir);
    const pt = new THREE.PointLight(0x38bdf8, 5, 16);
    pt.position.set(-4, 2, 4);
    scene.add(pt);
    const pt2 = new THREE.PointLight(0xf472b6, 4, 16);
    pt2.position.set(4, -2, 3);
    scene.add(pt2);

    // Subtle reflective stage floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 14),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.35 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.65;
    scene.add(floor);

    const palettes = [
      { bg: '#ffffff', pip: '#18181b' },
      { bg: '#fde047', pip: '#18181b' },
      { bg: '#fda4af', pip: '#881337' },
    ];

    const diceMeshes = [];
    const spacing = diceCount === 3 ? 2.25 : 2.5;
    for (let i = 0; i < diceCount; i++) {
      const pal = palettes[i % palettes.length];
      // Order: +X(3), -X(4), +Y(5), -Y(2), +Z(1), -Z(6)
      const order = [3, 4, 5, 2, 1, 6];
      const mats = order.map((n) => new THREE.MeshStandardMaterial({
        map: makeDieFaceTexture(n, pal.bg, pal.pip),
        roughness: 0.25,
        metalness: 0.1,
      }));
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.45, 1.45), mats);
      mesh.position.x = (i - (diceCount - 1) / 2) * spacing;
      mesh.position.y = 0;
      scene.add(mesh);
      diceMeshes.push(mesh);
    }

    let raf = 0;
    const animate = () => {
      const now = performance.now();
      const state = rollRef.current;
      diceMeshes.forEach((m, idx) => {
        const val = state.targets[idx] || 1;
        const [tx, ty, tz] = FACE_ROT[val] || [0, 0, 0];
        if (state.active) {
          const p = Math.min(1, (now - state.start) / 980);
          const ease = 1 - Math.pow(1 - p, 3);
          const spin = (1 - ease) * (10 + idx * 3.5);
          m.rotation.x = tx + spin;
          m.rotation.y = ty + spin * 1.3;
          m.rotation.z = tz + (1 - ease) * 4;
          m.position.y = Math.abs(Math.sin(p * Math.PI * 3)) * (1 - ease) * 1.5;
          if (p >= 1) state.active = false;
        } else {
          m.rotation.x += (tx - m.rotation.x) * 0.18;
          m.rotation.y += (ty - m.rotation.y) * 0.18;
          m.rotation.z += (tz - m.rotation.z) * 0.18;
          m.position.y = Math.sin(now * 0.002 + idx * 1.4) * 0.12;
        }
      });
      renderer.render(scene, camera);
      raf = requestAnimationFrame(animate);
    };
    animate();

    return () => {
      cancelAnimationFrame(raf);
      renderer.dispose();
    };
  }, [diceCount]);

  useEffect(() => {
    if (!gs.rollSeq) return;
    rollRef.current = {
      active: true,
      start: performance.now(),
      targets: gs.dice || [1, 2, 3],
    };
    sfx.diceTick();
    const t1 = setTimeout(() => sfx.diceTick(), 180);
    const t2 = setTimeout(() => sfx.diceTick(), 360);
    const t3 = setTimeout(() => { sfx.pop(); if (gs.mode === 'date') fireSparkleSafe(); }, 950);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
  }, [gs.rollSeq]);

  function fireSparkleSafe() {
    fireConfetti({ particleCount: 35, spread: 55, origin: { y: 0.6 } });
  }

  const duelEntries = Object.values(gs.duelRolls || {}).sort((a, b) => b.total - a.total);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-gradient-to-r from-slate-900 to-teal-700 px-4 py-3 text-white">
        <span className="inline-flex items-center gap-2 text-sm font-bold"><Dices size={16} /> 3D Date &amp; Duel Dice</span>
        <div className="flex items-center gap-1.5">
          {[['date', 'Date Night'], ['duel', 'Dice Duel']].map(([m, label]) => (
            <button
              key={m}
              type="button"
              onClick={() => send({ type: 'dice_mode', mode: m })}
              className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${gs.mode === m ? 'bg-white text-teal-800' : 'bg-white/20 text-white'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-3xl border-4 border-[#18181b] bg-[#0f172a] shadow-2xl">
        <div ref={mountRef} className="h-[260px] w-full" />
      </div>

      {gs.mode === 'date' && (
        <div className="flex flex-wrap justify-center gap-1.5">
          {[['classic', 'Classic'], ['cozy', 'Cozy In'], ['adventure', 'Adventure']].map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => send({ type: 'dice_theme', theme: k })}
              className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${(gs.theme || 'classic') === k ? 'bg-[#18181b] text-amber-300' : 'border border-black/12 bg-white text-zinc-700'}`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {gs.mode === 'date' && gs.dateResult && (
        <div className="grid gap-2 sm:grid-cols-3">
          {[
            ['Activity', gs.dateResult.activity, 'bg-pink-50 text-pink-900 border-pink-200'],
            ['Food', gs.dateResult.food, 'bg-amber-50 text-amber-900 border-amber-200'],
            ['Vibe', gs.dateResult.vibe, 'bg-teal-50 text-teal-900 border-teal-200'],
          ].map(([k, v, cls]) => (
            <div key={k} className={`rounded-2xl border p-3.5 text-center ${cls}`}>
              <div className="text-[10px] font-bold uppercase tracking-widest opacity-70">{k}</div>
              <div className="mt-1 text-sm font-black">{v}</div>
            </div>
          ))}
        </div>
      )}

      {gs.mode === 'duel' && duelEntries.length > 0 && (
        <div className="space-y-1.5 rounded-2xl border border-black/10 bg-white p-3.5 text-xs">
          {gs.roundWinner && (
            <div className="mb-2 rounded-xl bg-amber-50 px-3 py-2 text-center font-black text-amber-900">
              🏆 Winner: {gs.roundWinner}!
            </div>
          )}
          {duelEntries.map((r, i) => (
            <div key={r.name + i} className="flex items-center justify-between py-1">
              <span className="font-bold">{r.avatar} {r.name}</span>
              <span className="font-mono-num font-black text-teal-700">{r.d1} + {r.d2} = {r.total}</span>
            </div>
          ))}
        </div>
      )}

      <div className="flex justify-center gap-2">
        <button
          type="button"
          onClick={() => send({ type: 'dice_roll' })}
          className="inline-flex items-center gap-2 rounded-full bg-[#18181b] px-7 py-3 text-sm font-black text-amber-300 shadow-lg transition hover:bg-zinc-800 active:scale-95"
        >
          <Dices size={16} /> {gs.mode === 'date' ? 'Roll Tonight’s Date!' : 'Roll My Dice!'}
        </button>
        {gs.mode === 'duel' && gs.roundWinner && (
          <button type="button" onClick={() => send({ type: 'dice_reset' })} className="rounded-full border border-black/15 bg-white px-4 py-3 text-xs font-bold">
            New Round
          </button>
        )}
      </div>
    </div>
  );
}

// === Helper: Canvas Wheel Texture ===
const WHEEL_COLORS = ['#f43f5e', '#f59e0b', '#10b981', '#38bdf8', '#a855f7', '#ec4899', '#14b8a6', '#f97316'];

function makeWheelTexture(items) {
  const S = 512;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const ctx = cv.getContext('2d');
  const cx = S / 2;
  const cy = S / 2;
  const r = S / 2 - 12;
  const n = Math.max(2, items.length);
  const slice = (Math.PI * 2) / n;

  ctx.fillStyle = '#18181b';
  ctx.fillRect(0, 0, S, S);

  for (let i = 0; i < n; i++) {
    const start = -Math.PI / 2 + i * slice;
    const end = start + slice;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, start, end);
    ctx.closePath();
    ctx.fillStyle = WHEEL_COLORS[i % WHEEL_COLORS.length];
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(start + slice / 2);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${n > 8 ? 20 : 25}px Inter, sans-serif`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const label = String(items[i] || '').slice(0, 16);
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 4;
    ctx.fillText(label, r - 22, 0);
    ctx.restore();
  }

  // Outer glow ring
  ctx.beginPath();
  ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#fde047';
  ctx.stroke();

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// === 3. 3D SPIN WHEEL (Synchronized Three.js Party & Couple Roulette!) ===
export function Wheel3DGame({ room, send }) {
  const gs = room.gameState || {};
  const items = useMemo(() => (gs.items?.length ? gs.items : ['Hug', 'Truth', 'Dare', 'Chai']), [gs.items]);
  const mountRef = useRef(null);
  const wheelMeshRef = useRef(null);
  const spinAnimRef = useRef({ from: 0, to: 0, start: 0, active: false });

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return undefined;
    const W = el.clientWidth || 480;
    const H = 310;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#130d26');
    const camera = new THREE.PerspectiveCamera(42, W / H, 0.1, 100);
    camera.position.set(0, -1.65, 5.4);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(W, H);
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffffff, 0.95));
    const key = new THREE.DirectionalLight(0xffffff, 1.3);
    key.position.set(0, 3, 5);
    scene.add(key);

    // 3D Wheel Disk inside a front-facing group so rotation.z spins cleanly like a game-show wheel
    const wheelGroup = new THREE.Group();
    const sideMat = new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.6, roughness: 0.2 });
    const faceMat = new THREE.MeshStandardMaterial({ map: makeWheelTexture(items), roughness: 0.3 });
    const geo = new THREE.CylinderGeometry(2.1, 2.1, 0.24, 64);
    const wheel = new THREE.Mesh(geo, [sideMat, faceMat, sideMat]);
    wheel.rotation.x = Math.PI / 2;
    wheelGroup.add(wheel);
    scene.add(wheelGroup);
    wheelMeshRef.current = wheelGroup;

    // Center crystal hub
    const hub = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 24, 24),
      new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 0.5, metalness: 0.7, roughness: 0.15 })
    );
    hub.position.z = 0.2;
    scene.add(hub);

    // Top pointer cone
    const pointer = new THREE.Mesh(
      new THREE.ConeGeometry(0.26, 0.56, 4),
      new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xfacc15, emissiveIntensity: 0.4 })
    );
    pointer.rotation.z = Math.PI;
    pointer.position.set(0, 2.15, 0.35);
    scene.add(pointer);

    let raf = 0;
    const animate = () => {
      const a = spinAnimRef.current;
      if (a.active) {
        const p = Math.min(1, (performance.now() - a.start) / 3400);
        const ease = 1 - Math.pow(1 - p, 4);
        wheelGroup.rotation.z = a.from + (a.to - a.from) * ease;
        if (p >= 1) a.active = false;
      } else {
        wheelGroup.rotation.z = a.to;
      }
      renderer.render(scene, camera);
      raf = requestAnimationFrame(animate);
    };
    animate();

    return () => {
      cancelAnimationFrame(raf);
      renderer.dispose();
    };
  }, [items]);

  useEffect(() => {
    if (!gs.spinSeq) return;
    const from = spinAnimRef.current.to || 0;
    const to = -(gs.angle || Math.PI * 6);
    spinAnimRef.current = { from, to, start: performance.now(), active: true };
    const ticks = [0, 180, 380, 620, 920, 1280, 1700, 2200, 2750].map((ms, i) =>
      setTimeout(() => sfx.wheelTick(i), ms)
    );
    const endT = setTimeout(() => {
      sfx.win();
      fireConfetti({ particleCount: 55 });
    }, 3400);
    return () => {
      ticks.forEach(clearTimeout);
      clearTimeout(endT);
    };
  }, [gs.spinSeq]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-gradient-to-r from-indigo-900 to-purple-700 px-4 py-3 text-white">
        <span className="inline-flex items-center gap-2 text-sm font-bold"><Sparkles size={16} /> 3D Spin Wheel</span>
        <div className="flex flex-wrap gap-1">
          {[
            ['players', "Who's Next"],
            ['sweet', 'Sweet Acts'],
            ['date', 'Date Night'],
            ['dare', 'Party Dare'],
          ].map(([m, label]) => (
            <button
              key={m}
              type="button"
              onClick={() => send({ type: 'wheel_mode', mode: m })}
              className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${gs.mode === m ? 'bg-amber-300 text-[#18181b]' : 'bg-white/15 text-white'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-3xl border-4 border-[#18181b] bg-[#130d26] shadow-2xl">
        <div ref={mountRef} className="h-[310px] w-full" />
      </div>

      {gs.winnerText && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-center">
          <div className="text-[10px] font-bold uppercase tracking-widest text-amber-700">
            {gs.spinnerName ? `${gs.spinnerName} spun →` : 'Landed on'}
          </div>
          <div className="font-display mt-0.5 text-2xl font-black text-[#18181b]">{gs.winnerText}</div>
        </div>
      )}

      <div className="flex justify-center">
        <button
          type="button"
          onClick={() => send({ type: 'wheel_spin' })}
          className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 px-8 py-3.5 text-sm font-black text-[#18181b] shadow-lg transition active:scale-95"
        >
          🎡 SPIN THE WHEEL!
        </button>
      </div>
    </div>
  );
}
