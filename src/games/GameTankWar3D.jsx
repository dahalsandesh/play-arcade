import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Crosshair, RotateCcw, Shield } from 'lucide-react';
import { sfx } from '../lib/sfx.js';
import { fireConfetti } from '../lib/confetti.js';

const THEMES = {
  canyon: { sky: '#3b1d14', ground: '#78350f', wall: '#b45309', fog: 0x3b1d14, grid: 0x92400e },
  neon: { sky: '#09091a', ground: '#111827', wall: '#0ea5e9', fog: 0x09091a, grid: 0x1e3a8a },
  snow: { sky: '#1e293b', ground: '#cbd5e1', wall: '#475569', fog: 0x1e293b, grid: 0x94a3b8 },
  desert: { sky: '#451a03', ground: '#d97706', wall: '#78350f', fog: 0x451a03, grid: 0xb45309 },
};

const ARENA = 28; // half-size (-28..+28)

function seededRand(seed) {
  let s = (seed || 1234) % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeTankMesh(colorHex = 0x84cc16) {
  const g = new THREE.Group();
  const treadMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 });
  const hullMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.35, metalness: 0.35 });
  const leftT = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 2.3), treadMat);
  leftT.position.set(-0.92, 0.25, 0);
  const rightT = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 2.3), treadMat);
  rightT.position.set(0.92, 0.25, 0);
  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 1.95), hullMat);
  hull.position.set(0, 0.48, 0);
  g.add(leftT, rightT, hull);

  const turret = new THREE.Group();
  turret.position.set(0, 0.85, 0);
  const head = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.48, 1.1), hullMat);
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.13, 1.75, 10),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.25 })
  );
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.05, -1.0);
  turret.add(head, barrel);
  g.add(turret);

  const shield = new THREE.Mesh(
    new THREE.SphereGeometry(1.65, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.25, wireframe: true })
  );
  shield.position.y = 0.7;
  shield.visible = false;
  g.add(shield);

  g.userData = { turret, shield, barrel };
  return g;
}

/**
 * Tank War 3D — 100% Client-Side Three.js War Arena.
 * Worker acts ONLY as an ultra-light relay for tank_pos / tank_fire / tank_kill packets.
 */
export default function GameTankWar3D({ room, pid, send }) {
  const gs = room.gameState || {};
  const seed = gs.seed || 42;
  const themeKey = THEMES[gs.theme] ? gs.theme : 'canyon';
  const mountRef = useRef(null);
  const keysRef = useRef({});
  const remoteRef = useRef({});
  const shellsRef = useRef([]);
  const powerRef = useRef({ type: null, until: 0 });
  const touchMoveRef = useRef({ x: 0, z: 0 });
  const fireFnRef = useRef(() => {});
  const [hud, setHud] = useState({ hp: 100, kills: 0, power: '' });

  useEffect(() => {
    const onPos = (e) => {
      if (e.detail.id !== pid) remoteRef.current[e.detail.id] = { ...e.detail, ts: performance.now() };
    };
    const onFire = (e) => {
      if (e.detail.id !== pid) {
        shellsRef.current.push({
          owner: e.detail.id, x: e.detail.x, z: e.detail.z,
          vx: e.detail.vx, vz: e.detail.vz, life: 1.9, remote: true,
        });
      }
    };
    window.addEventListener('arcade:tank_pos', onPos);
    window.addEventListener('arcade:tank_fire', onFire);
    return () => {
      window.removeEventListener('arcade:tank_pos', onPos);
      window.removeEventListener('arcade:tank_fire', onFire);
    };
  }, [pid]);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return undefined;
    const theme = THEMES[themeKey];
    const W = el.clientWidth || 640;
    const H = 390;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(theme.sky);
    scene.fog = new THREE.FogExp2(theme.fog, 0.015);

    const camera = new THREE.PerspectiveCamera(48, W / H, 0.5, 160);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(W, H);
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffffff, 0.72));
    const sun = new THREE.DirectionalLight(0xffffff, 1.3);
    sun.position.set(16, 28, 12);
    scene.add(sun);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(ARENA * 2 + 8, ARENA * 2 + 8),
      new THREE.MeshStandardMaterial({ color: theme.ground, roughness: 0.9 })
    );
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);
    scene.add(new THREE.GridHelper(ARENA * 2, 16, theme.grid, theme.grid));

    // Deterministic random cover walls from room seed
    const rng = seededRand(seed);
    const walls = [];
    const wallMat = new THREE.MeshStandardMaterial({ color: theme.wall, roughness: 0.65 });
    for (let i = 0; i < 12; i++) {
      const w = 2.6 + rng() * 3.8;
      const d = 2.2 + rng() * 3.2;
      const h = 1.6 + rng() * 1.4;
      const x = (rng() - 0.5) * (ARENA * 1.5);
      const z = (rng() - 0.5) * (ARENA * 1.5);
      if (Math.hypot(x, z) < 5) continue;
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
      m.position.set(x, h / 2, z);
      scene.add(m);
      walls.push({ x, z, hw: w / 2, hd: d / 2 });
    }

    // Power-ups spawned locally
    const powerKinds = ['rapid', 'triple', 'shield', 'repair'];
    const powerColors = { rapid: 0xfacc15, triple: 0xf97316, shield: 0x38bdf8, repair: 0x22c55e };
    const pickups = Array.from({ length: 4 }, (_, i) => {
      const k = powerKinds[i];
      const mesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.75, 0),
        new THREE.MeshStandardMaterial({ color: powerColors[k], emissive: powerColors[k], emissiveIntensity: 0.5 })
      );
      mesh.position.set((rng() - 0.5) * ARENA * 1.4, 1.0, (rng() - 0.5) * ARENA * 1.4);
      scene.add(mesh);
      return { k, mesh, respawnAt: 0 };
    });

    // Player tank
    const me = { x: (rng() - 0.5) * 14, z: 12, rot: 0, turret: 0, hp: 100, kills: 0, cd: 0, shake: 0 };
    const myMesh = makeTankMesh(0x22c55e);
    scene.add(myMesh);

    // 3 Local AI Enemy Tanks so solo / 2P rooms ALWAYS have a fierce war!
    const aiTanks = [0, 1, 2].map((i) => {
      const m = makeTankMesh(0xef4444);
      scene.add(m);
      return {
        id: `ai-${i}`, name: `Bot-${i + 1}`,
        x: (i - 1) * 14, z: -15, rot: Math.PI, turret: 0, hp: 100, cd: 1.2 + rng() * 1.5, mesh: m,
        targetX: (rng() - 0.5) * 32, targetZ: (rng() - 0.5) * 32,
      };
    });

    const remoteMeshes = new Map();
    const shellMeshes = new Map();
    const particles = [];
    const shellGeo = new THREE.SphereGeometry(0.28, 8, 8);
    const shellMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });

    const blocked = (x, z, r = 1.2) => {
      if (Math.abs(x) > ARENA - r || Math.abs(z) > ARENA - r) return true;
      return walls.some((w) => Math.abs(x - w.x) < w.hw + r && Math.abs(z - w.z) < w.hd + r);
    };

    const spawnBurst = (x, z, color = 0xf97316, n = 10) => {
      for (let i = 0; i < n; i++) {
        const pm = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.32, 0.32),
          new THREE.MeshBasicMaterial({ color })
        );
        pm.position.set(x, 0.9, z);
        scene.add(pm);
        particles.push({
          m: pm, vx: (Math.random() - 0.5) * 14, vy: 4 + Math.random() * 6,
          vz: (Math.random() - 0.5) * 14, life: 0.45,
        });
      }
    };

    const fireShell = () => {
      if (me.cd > 0) return;
      const rapid = powerRef.current.type === 'rapid' && performance.now() < powerRef.current.until;
      const triple = powerRef.current.type === 'triple' && performance.now() < powerRef.current.until;
      me.cd = rapid ? 0.16 : 0.42;
      const angles = triple ? [-0.22, 0, 0.22] : [0];
      angles.forEach((off) => {
        const a = me.rot + me.turret + off;
        const vx = -Math.sin(a) * 34;
        const vz = -Math.cos(a) * 34;
        const sx = me.x - Math.sin(a) * 1.9;
        const sz = me.z - Math.cos(a) * 1.9;
        shellsRef.current.push({ owner: pid, x: sx, z: sz, vx, vz, life: 1.7, remote: false });
        send({ type: 'tank_fire', x: Number(sx.toFixed(2)), z: Number(sz.toFixed(2)), vx: Number(vx.toFixed(1)), vz: Number(vz.toFixed(1)) });
      });
      me.shake = 0.25;
      sfx.boom();
    };
    fireFnRef.current = fireShell;

    const kd = (e) => {
      keysRef.current[e.key.toLowerCase()] = true;
      if (e.key === ' ') { e.preventDefault(); fireShell(); }
    };
    const ku = (e) => { keysRef.current[e.key.toLowerCase()] = false; };
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);

    const onMouseClick = () => fireShell();
    renderer.domElement.addEventListener('pointerdown', onMouseClick);

    let raf = 0;
    let lastT = performance.now();
    let lastSend = 0;
    const animate = () => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;

      // Player steering
      const k = keysRef.current;
      let move = 0; let turn = 0;
      if (k.w || k.arrowup) move += 1;
      if (k.s || k.arrowdown) move -= 1;
      if (k.a || k.arrowleft) turn += 1;
      if (k.d || k.arrowright) turn -= 1;
      move += touchMoveRef.current.z;
      turn += touchMoveRef.current.x;
      if (turn) me.rot += turn * 2.7 * dt;
      if (move) {
        const nx = me.x - Math.sin(me.rot) * move * 11 * dt;
        const nz = me.z - Math.cos(me.rot) * move * 11 * dt;
        if (!blocked(nx, me.z)) me.x = nx;
        if (!blocked(me.x, nz)) me.z = nz;
      }
      if (me.cd > 0) me.cd -= dt;
      if (me.shake > 0) me.shake = Math.max(0, me.shake - dt * 1.4);

      myMesh.position.set(me.x, 0, me.z);
      myMesh.rotation.y = me.rot;
      myMesh.userData.shield.visible = powerRef.current.type === 'shield' && now < powerRef.current.until;

      // Power-ups
      pickups.forEach((p) => {
        if (p.respawnAt > now) { p.mesh.visible = false; return; }
        p.mesh.visible = true;
        p.mesh.rotation.y += dt * 2.2;
        if (Math.hypot(p.mesh.position.x - me.x, p.mesh.position.z - me.z) < 2.1) {
          sfx.powerup();
          p.respawnAt = now + 11000;
          if (p.k === 'repair') me.hp = Math.min(100, me.hp + 45);
          else powerRef.current = { type: p.k, until: now + 9000 };
          spawnBurst(p.mesh.position.x, p.mesh.position.z, powerColors[p.k], 8);
          setHud({ hp: me.hp, kills: me.kills, power: powerRef.current.type || '' });
        }
      });

      // AI tanks roam & shoot locally
      aiTanks.forEach((bot) => {
        if (Math.hypot(bot.targetX - bot.x, bot.targetZ - bot.z) < 2.5) {
          bot.targetX = (Math.random() - 0.5) * ARENA * 1.5;
          bot.targetZ = (Math.random() - 0.5) * ARENA * 1.5;
        }
        const desired = Math.atan2(bot.x - bot.targetX, bot.z - bot.targetZ);
        bot.rot += Math.sin(desired - bot.rot) * 2.4 * dt;
        const bx = bot.x - Math.sin(bot.rot) * 5.6 * dt;
        const bz = bot.z - Math.cos(bot.rot) * 5.6 * dt;
        if (!blocked(bx, bz)) { bot.x = bx; bot.z = bz; }
        else { bot.targetX = (Math.random() - 0.5) * ARENA * 1.5; bot.targetZ = (Math.random() - 0.5) * ARENA * 1.5; }
        const aim = Math.atan2(bot.x - me.x, bot.z - me.z);
        bot.turret = aim - bot.rot;
        bot.mesh.position.set(bot.x, 0, bot.z);
        bot.mesh.rotation.y = bot.rot;
        bot.mesh.userData.turret.rotation.y = bot.turret;
        bot.cd -= dt;
        if (bot.cd <= 0 && Math.hypot(bot.x - me.x, bot.z - me.z) < 24) {
          bot.cd = 2.1 + Math.random() * 1.4;
          shellsRef.current.push({
            owner: bot.id, x: bot.x - Math.sin(aim) * 1.9, z: bot.z - Math.cos(aim) * 1.9,
            vx: -Math.sin(aim) * 20, vz: -Math.cos(aim) * 20, life: 1.6, remote: false,
          });
        }
      });

      // Remote player tanks
      for (const [id, r] of Object.entries(remoteRef.current)) {
        if (now - r.ts > 6000) continue;
        let rm = remoteMeshes.get(id);
        if (!rm) {
          rm = makeTankMesh(0x38bdf8);
          scene.add(rm);
          remoteMeshes.set(id, rm);
        }
        rm.position.set(r.x, 0, r.z);
        rm.rotation.y = r.rot;
      }

      // Shells update & collisions
      shellsRef.current = shellsRef.current.filter((sh) => {
        sh.x += sh.vx * dt;
        sh.z += sh.vz * dt;
        sh.life -= dt;
        if (sh.life <= 0 || blocked(sh.x, sh.z, 0.25)) {
          spawnBurst(sh.x, sh.z, 0xfde047, 5);
          return false;
        }
        // Hit AI bot
        if (sh.owner === pid) {
          for (const bot of aiTanks) {
            if (Math.hypot(sh.x - bot.x, sh.z - bot.z) < 1.5) {
              bot.hp -= 50;
              spawnBurst(bot.x, bot.z, 0xf97316, 12);
              if (bot.hp <= 0) {
                bot.hp = 100;
                bot.x = (Math.random() - 0.5) * ARENA * 1.4;
                bot.z = (Math.random() - 0.5) * ARENA * 1.4;
                me.kills += 1;
                sfx.win();
                fireConfetti({ particleCount: 30, spread: 50 });
                send({ type: 'tank_kill', victim: bot.name });
                setHud({ hp: me.hp, kills: me.kills, power: powerRef.current.type || '' });
              }
              return false;
            }
          }
        }
        // Hit me
        if (sh.owner !== pid && Math.hypot(sh.x - me.x, sh.z - me.z) < 1.4) {
          const shielded = powerRef.current.type === 'shield' && now < powerRef.current.until;
          if (!shielded) {
            me.hp -= 20;
            me.shake = 0.4;
            sfx.miss();
            if (me.hp <= 0) {
              spawnBurst(me.x, me.z, 0xef4444, 18);
              me.hp = 100;
              me.x = (Math.random() - 0.5) * 16;
              me.z = 12;
            }
            setHud({ hp: me.hp, kills: me.kills, power: powerRef.current.type || '' });
          }
          return false;
        }
        return true;
      });

      // Sync shell meshes
      for (const [k, m] of shellMeshes.entries()) {
        if (k >= shellsRef.current.length) { scene.remove(m); shellMeshes.delete(k); }
      }
      shellsRef.current.forEach((sh, i) => {
        let m = shellMeshes.get(i);
        if (!m) { m = new THREE.Mesh(shellGeo, shellMat); scene.add(m); shellMeshes.set(i, m); }
        m.position.set(sh.x, 0.9, sh.z);
      });

      // Particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.life -= dt;
        pt.m.position.x += pt.vx * dt;
        pt.m.position.y += pt.vy * dt;
        pt.m.position.z += pt.vz * dt;
        pt.vy -= 18 * dt;
        pt.m.scale.setScalar(Math.max(0.01, pt.life * 2.2));
        if (pt.life <= 0) { scene.remove(pt.m); particles.splice(i, 1); }
      }

      // Dynamic chase camera
      const sx = me.shake ? (Math.random() - 0.5) * me.shake * 2 : 0;
      const camX = me.x + Math.sin(me.rot) * 12 + sx;
      const camZ = me.z + Math.cos(me.rot) * 12 + sx;
      camera.position.lerp(new THREE.Vector3(camX, 11.5, camZ), 0.14);
      camera.lookAt(me.x, 0.5, me.z);

      // Throttled lightweight packet relay (~10Hz)
      if (now - lastSend > 95) {
        lastSend = now;
        send({ type: 'tank_pos', x: Number(me.x.toFixed(1)), z: Number(me.z.toFixed(1)), rot: Number(me.rot.toFixed(2)), hp: me.hp });
      }

      renderer.render(scene, camera);
      raf = requestAnimationFrame(animate);
    };
    raf = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      renderer.domElement.removeEventListener('pointerdown', onMouseClick);
      renderer.dispose();
    };
  }, [seed, themeKey, pid, send]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#18181b] px-4 py-2.5 text-xs font-bold text-white">
        <span className="inline-flex items-center gap-1.5 text-lime-400">
          <Crosshair size={14} /> Tank War 3D · {themeKey.toUpperCase()}
        </span>
        <div className="flex items-center gap-3 font-mono-num">
          <span className={hud.hp > 40 ? 'text-emerald-400' : 'text-rose-400'}>HP {hud.hp}</span>
          <span className="text-amber-300">KO {hud.kills}</span>
          {hud.power && <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/25 px-2 py-0.5 text-[10px] uppercase text-sky-300"><Shield size={10} /> {hud.power}</span>}
          <button type="button" onClick={() => send({ type: 'tank_next' })} className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-[10px]">
            <RotateCcw size={10} /> New Map
          </button>
        </div>
      </div>

      {gs.lastEvent && <div className="text-center text-xs font-bold text-zinc-700">{gs.lastEvent}</div>}

      <div className="overflow-hidden rounded-3xl border-4 border-[#18181b] bg-[#0f172a] shadow-2xl">
        <div ref={mountRef} className="h-[390px] w-full cursor-crosshair" />
      </div>

      {/* Mobile Dual-Thumb Controls */}
      <div className="flex items-center justify-between gap-3 sm:hidden">
        <div className="grid grid-cols-3 gap-1.5">
          <div />
          <button type="button" onPointerDown={(e) => { e.preventDefault(); touchMoveRef.current.z = 1; }} onPointerUp={() => { touchMoveRef.current.z = 0; }} onPointerCancel={() => { touchMoveRef.current.z = 0; }} className="h-12 w-12 touch-none select-none rounded-xl border-2 border-[#18181b] bg-zinc-200 font-black">↑</button>
          <div />
          <button type="button" onPointerDown={(e) => { e.preventDefault(); touchMoveRef.current.x = 1; }} onPointerUp={() => { touchMoveRef.current.x = 0; }} onPointerCancel={() => { touchMoveRef.current.x = 0; }} className="h-12 w-12 touch-none select-none rounded-xl border-2 border-[#18181b] bg-zinc-200 font-black">↺</button>
          <button type="button" onPointerDown={(e) => { e.preventDefault(); touchMoveRef.current.z = -1; }} onPointerUp={() => { touchMoveRef.current.z = 0; }} onPointerCancel={() => { touchMoveRef.current.z = 0; }} className="h-12 w-12 touch-none select-none rounded-xl border-2 border-[#18181b] bg-zinc-200 font-black">↓</button>
          <button type="button" onPointerDown={(e) => { e.preventDefault(); touchMoveRef.current.x = -1; }} onPointerUp={() => { touchMoveRef.current.x = 0; }} onPointerCancel={() => { touchMoveRef.current.x = 0; }} className="h-12 w-12 touch-none select-none rounded-xl border-2 border-[#18181b] bg-zinc-200 font-black">↻</button>
        </div>
        <button
          type="button"
          onPointerDown={(e) => { e.preventDefault(); fireFnRef.current(); }}
          className="h-24 w-24 touch-none select-none rounded-full border-4 border-[#18181b] bg-rose-600 font-display text-lg font-black text-white shadow-xl active:scale-95"
        >
          FIRE!
        </button>
      </div>
      <div className="hidden text-center text-[11px] text-zinc-500 sm:block">
        WASD / Arrows to drive · Space or Click arena to fire · Collect glowing power-ups!
      </div>
    </div>
  );
}
