import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Flame, RotateCcw, Trophy } from 'lucide-react';
import { isSoundOn, sfx } from '../lib/sfx.js';

// Shared deterministic highway curvature & elevation (identical across all players)
const ROAD_HALF_W = 8.4; // total asphalt width = 16.8 units (4 lanes)
const LANE_SCALE = 6.2; // maps normalized lane [-0.95..0.95] -> world X offset

function roadCurveX(d, seed) {
  const s = (seed % 97) * 0.13;
  return (
    Math.sin(d * 0.0022 + s) * 18 +
    Math.sin(d * 0.0051 + s * 1.9) * 7.5
  );
}

function roadHillY(d, seed) {
  const s = (seed % 53) * 0.21;
  return Math.sin(d * 0.0031 + s) * 3.8 + Math.cos(d * 0.0014) * 1.8;
}

// Deterministic traffic generator from room seed so EVERY player dodges the same cars
function getTrafficDef(idx, seed) {
  const h = Math.abs(Math.sin(idx * 12.9898 + seed * 78.233) * 43758.5453) % 1;
  const h2 = Math.abs(Math.sin(idx * 41.21 + seed * 19.7) * 19283.1) % 1;
  const lanes = [-0.66, -0.22, 0.22, 0.66];
  const lane = lanes[Math.floor(h * 4)];
  const baseDist = 260 + idx * 145;
  const speed = 34 + h2 * 36;
  const palette = [0xdc2626, 0x2563eb, 0xf59e0b, 0x10b981, 0xe5e7eb, 0x7c3aed];
  const color = palette[Math.floor(h2 * palette.length)];
  const isTruck = h > 0.72;
  return { id: idx, lane, baseDist, speed, color, isTruck };
}

// Deterministic roadside weapon pickup generator (OG Road Rash CHAIN / BAT / CROWBAR!)
const WEAPONS = ['chain', 'bat', 'crowbar'];
const WEAPON_META = {
  chain: { label: 'CHAIN', icon: '⛓', color: 0xfacc15 },
  bat: { label: 'BAT', icon: '🏏', color: 0xd97706 },
  crowbar: { label: 'BAR', icon: '🔧', color: 0xef4444 },
};
function getPickupDef(idx, seed) {
  const h = Math.abs(Math.sin(idx * 91.17 + seed * 13.37) * 29481.7) % 1;
  const lane = [-0.55, 0, 0.55][Math.floor(h * 3)];
  const dist = 140 + idx * 340;
  const weapon = WEAPONS[idx % WEAPONS.length];
  return { id: idx, dist, lane, weapon };
}
function buildPickupMesh(weapon) {
  const g = new THREE.Group();
  const meta = WEAPON_META[weapon] || WEAPON_META.chain;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.9, 0.12, 8, 20),
    new THREE.MeshBasicMaterial({ color: meta.color })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.2;
  const box = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.65, 0),
    new THREE.MeshStandardMaterial({ color: meta.color, emissive: meta.color, emissiveIntensity: 0.45, metalness: 0.5, roughness: 0.25 })
  );
  box.position.y = 1.25;
  g.add(ring, box);
  g.userData = { box, ring };
  return g;
}

function createAsphaltTexture() {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const ctx = cv.getContext('2d');

  // Base asphalt gradient with subtle tire wear bands
  ctx.fillStyle = '#2c2f36';
  ctx.fillRect(0, 0, 512, 512);
  ctx.fillStyle = 'rgba(15,17,21,0.34)';
  [90, 200, 312, 422].forEach((x) => ctx.fillRect(x - 18, 0, 36, 512));

  // Fine asphalt grain
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 35 + Math.floor(Math.random() * 45);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 5},0.35)`;
    ctx.fillRect(x, y, 2, 2);
  }

  // White shoulder stripes
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(14, 0, 10, 512);
  ctx.fillRect(488, 0, 10, 512);

  // Double yellow center divider
  ctx.fillStyle = '#facc15';
  ctx.fillRect(247, 0, 6, 512);
  ctx.fillRect(259, 0, 6, 512);

  // Dashed lane lines
  ctx.fillStyle = 'rgba(248,250,252,0.75)';
  for (let y = 0; y < 512; y += 64) {
    ctx.fillRect(130, y, 6, 30);
    ctx.fillRect(376, y, 6, 30);
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

const RASH_SKY_PALETTES = {
  sunset: { stops: ['#1e3a8a', '#3b82f6', '#f97316', '#fbbf24', '#fef3c7'], fog: 0xea9d6a, sun: 0xfde047 },
  neon: { stops: ['#09061a', '#1e1b4b', '#581c87', '#be185d', '#f472b6'], fog: 0x1e1338, sun: 0xf472b6 },
  alpine: { stops: ['#0f172a', '#1d4ed8', '#38bdf8', '#bae6fd', '#f8fafc'], fog: 0x93c5fd, sun: 0xfef9c3 },
  desert: { stops: ['#7c2d12', '#c2410c', '#ea580c', '#fbbf24', '#fef08a'], fog: 0xd97706, sun: 0xfffbeb },
};

function createSkyTexture(themeKey = 'sunset') {
  const pal = RASH_SKY_PALETTES[themeKey] || RASH_SKY_PALETTES.sunset;
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const ctx = cv.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, pal.stops[0]);
  g.addColorStop(0.32, pal.stops[1]);
  g.addColorStop(0.56, pal.stops[2]);
  g.addColorStop(0.74, pal.stops[3]);
  g.addColorStop(1.0, pal.stops[4]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle clouds
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  for (let i = 0; i < 16; i++) {
    const cx = Math.random() * 512;
    const cy = 120 + Math.random() * 150;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 38 + Math.random() * 55, 8 + Math.random() * 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(cv);
  return tex;
}

function makeNameSprite(text, hp = 100) {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 72;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, 256, 72);
  ctx.fillStyle = 'rgba(15,23,42,0.78)';
  ctx.beginPath();
  ctx.roundRect(18, 6, 220, 40, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text.slice(0, 14), 128, 26);

  // HP bar
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(42, 52, 172, 10);
  ctx.fillStyle = hp > 50 ? '#22c55e' : hp > 25 ? '#f59e0b' : '#ef4444';
  ctx.fillRect(42, 52, Math.max(0, (172 * hp) / 100), 10);

  const tex = new THREE.CanvasTexture(cv);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(2.8, 0.78, 1);
  sp.position.set(0, 3.05, 0);
  sp.userData = { cv, ctx, tex, text, hp };
  return sp;
}

function updateNameSprite(sp, text, hp) {
  if (!sp?.userData) return;
  if (sp.userData.hp === hp && sp.userData.text === text) return;
  const { cv, ctx, tex } = sp.userData;
  sp.userData.text = text;
  sp.userData.hp = hp;
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.fillStyle = 'rgba(15,23,42,0.78)';
  ctx.beginPath();
  ctx.roundRect(18, 6, 220, 40, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text.slice(0, 14), 128, 26);
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(42, 52, 172, 10);
  ctx.fillStyle = hp > 50 ? '#22c55e' : hp > 25 ? '#f59e0b' : '#ef4444';
  ctx.fillRect(42, 52, Math.max(0, (172 * hp) / 100), 10);
  tex.needsUpdate = true;
}

// Sculpted 3D articulated motorcycle + leather-jacket rider with punch/kick limbs
function buildBikeGroup(colorHex = '#ef4444', isMe = false, label = '') {
  const group = new THREE.Group();
  const bodyColor = new THREE.Color(colorHex);

  const paintMat = new THREE.MeshStandardMaterial({ color: bodyColor, metalness: 0.45, roughness: 0.25 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.3, roughness: 0.65 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.22 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.92 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: isMe ? 0x111827 : 0x1f2937, roughness: 0.72 });
  const jeansMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.85 });

  // Ground contact shadow
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(1.15, 20),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.38, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(0.72, 1.55, 1);
  shadow.position.y = 0.04;
  group.add(shadow);

  // Bike + Rider tilt container
  const tilt = new THREE.Group();
  group.add(tilt);

  // Wheels (actually spin!)
  const wheelGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.28, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const rearWheel = new THREE.Mesh(wheelGeo, tireMat);
  rearWheel.position.set(0, 0.46, 1.0);
  const frontWheel = new THREE.Mesh(wheelGeo, tireMat);
  frontWheel.position.set(0, 0.46, -1.05);
  tilt.add(rearWheel, frontWheel);

  // Wheel rims
  const rimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.3, 10);
  rimGeo.rotateZ(Math.PI / 2);
  const rearRim = new THREE.Mesh(rimGeo, metalMat);
  rearRim.position.copy(rearWheel.position);
  const frontRim = new THREE.Mesh(rimGeo, metalMat);
  frontRim.position.copy(frontWheel.position);
  tilt.add(rearRim, frontRim);

  // Lower chassis / engine block
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 1.65), darkMat);
  chassis.position.set(0, 0.68, 0.02);
  tilt.add(chassis);

  // Sculpted sportbike fairing + tail cowl + fuel tank
  const fairing = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.5, 1.2), paintMat);
  fairing.position.set(0, 1.02, -0.45);
  fairing.rotation.x = 0.14;
  tilt.add(fairing);

  const tank = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.85), paintMat);
  tank.position.set(0, 1.18, -0.15);
  tilt.add(tank);

  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.32, 0.92), paintMat);
  tail.position.set(0, 1.06, 0.82);
  tail.rotation.x = -0.16;
  tilt.add(tail);

  // Windshield
  const windshield = new THREE.Mesh(
    new THREE.BoxGeometry(0.52, 0.46, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55, metalness: 0.8, roughness: 0.1 })
  );
  windshield.position.set(0, 1.38, -0.82);
  windshield.rotation.x = -0.58;
  tilt.add(windshield);

  // Handlebars
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.08, 8), metalMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 1.36, -0.58);
  tilt.add(bar);

  // Glowing twin taillights
  const tailLight = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.14, 0.08),
    new THREE.MeshBasicMaterial({ color: 0xff1e42 })
  );
  tailLight.position.set(0, 1.04, 1.28);
  tilt.add(tailLight);

  // Exhaust pipes + animated nitro flames
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.0 });
  const flameGeo = new THREE.ConeGeometry(0.14, 0.95, 8);
  flameGeo.rotateX(Math.PI / 2);
  const flameL = new THREE.Mesh(flameGeo, flameMat);
  flameL.position.set(-0.32, 0.62, 1.65);
  const flameR = new THREE.Mesh(flameGeo, flameMat);
  flameR.position.set(0.32, 0.62, 1.65);
  const pipeGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.92, 8);
  pipeGeo.rotateX(Math.PI / 2);
  const pipeL = new THREE.Mesh(pipeGeo, metalMat);
  pipeL.position.set(-0.32, 0.62, 0.86);
  const pipeR = new THREE.Mesh(pipeGeo, metalMat);
  pipeR.position.set(0.32, 0.62, 0.86);
  tilt.add(pipeL, pipeR, flameL, flameR);

  // --- Rider body ---
  const rider = new THREE.Group();
  tilt.add(rider);

  // Torso (leather jacket leaning forward aggressively)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.78, 0.42), jacketMat);
  torso.position.set(0, 1.64, 0.16);
  torso.rotation.x = 0.34;
  rider.add(torso);

  // Accent stripe across rider shoulders
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.16, 0.44), paintMat);
  stripe.position.set(0, 1.88, 0.1);
  stripe.rotation.x = 0.34;
  rider.add(stripe);

  // Helmet + glossy dark visor
  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 16, 12),
    new THREE.MeshStandardMaterial({ color: isMe ? 0xffffff : bodyColor, metalness: 0.4, roughness: 0.2 })
  );
  helmet.position.set(0, 2.18, -0.02);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.28), darkMat);
  visor.position.set(0, 2.16, -0.18);
  rider.add(helmet, visor);

  // Articulated Left & Right Arms (swing out on Punch!)
  const armGeo = new THREE.BoxGeometry(0.22, 0.22, 0.74);
  armGeo.translate(0, 0, -0.32);
  const armL = new THREE.Group();
  armL.position.set(-0.42, 1.84, 0.08);
  const armLMesh = new THREE.Mesh(armGeo, jacketMat);
  const fistL = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x000000 }));
  fistL.position.set(0, 0, -0.72);
  armL.add(armLMesh, fistL);

  const armR = new THREE.Group();
  armR.position.set(0.42, 1.84, 0.08);
  const armRMesh = new THREE.Mesh(armGeo, jacketMat);
  const fistR = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x000000 }));
  fistR.position.set(0, 0, -0.72);
  // 3D Weapon Mesh mounted to right hand (visible when holding CHAIN / BAT / CROWBAR!)
  const weaponMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.12, 1.35),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x451a03, metalness: 0.7, roughness: 0.2 })
  );
  weaponMesh.position.set(0, 0, -1.35);
  weaponMesh.visible = false;
  armR.add(armRMesh, fistR, weaponMesh);
  rider.add(armL, armR);

  // Articulated Left & Right Legs (extend out straight on Kick!)
  const legGeo = new THREE.BoxGeometry(0.25, 0.25, 0.85);
  legGeo.translate(0, 0, -0.35);
  const legL = new THREE.Group();
  legL.position.set(-0.34, 1.18, 0.3);
  const legLMesh = new THREE.Mesh(legGeo, jeansMat);
  const bootL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.34), new THREE.MeshStandardMaterial({ color: 0xfacc15 }));
  bootL.position.set(0, -0.02, -0.82);
  legL.add(legLMesh, bootL);

  const legR = new THREE.Group();
  legR.position.set(0.34, 1.18, 0.3);
  const legRMesh = new THREE.Mesh(legGeo, jeansMat);
  const bootR = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.34), new THREE.MeshStandardMaterial({ color: 0xfacc15 }));
  bootR.position.set(0, -0.02, -0.82);
  legR.add(legRMesh, bootR);
  rider.add(legL, legR);

  let sprite = null;
  if (!isMe && label) {
    sprite = makeNameSprite(label, 100);
    group.add(sprite);
  }

  group.userData = {
    tilt,
    rider,
    rearWheel,
    frontWheel,
    armL,
    armR,
    legL,
    legR,
    fistL,
    fistR,
    weaponMesh,
    flameL,
    flameR,
    flameMat,
    sprite,
  };
  return group;
}

function buildTrafficMesh(isTruck, colorHex) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, metalness: 0.35, roughness: 0.38 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.75, roughness: 0.15 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.9 });

  const w = isTruck ? 2.4 : 2.1;
  const h = isTruck ? 1.75 : 0.85;
  const l = isTruck ? 5.6 : 4.2;

  const base = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), bodyMat);
  base.position.y = h / 2 + 0.32;
  g.add(base);

  if (!isTruck) {
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.72, l * 0.52), glassMat);
    cabin.position.set(0, 1.48, 0.15);
    g.add(cabin);
  } else {
    const cab = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, 0.7, 1.5), glassMat);
    cab.position.set(0, 1.65, -1.9);
    g.add(cab);
  }

  // Taillights
  const tlMat = new THREE.MeshBasicMaterial({ color: 0xff1e42 });
  const tlL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.22, 0.08), tlMat);
  tlL.position.set(-w * 0.34, 0.75, l / 2 + 0.02);
  const tlR = tlL.clone();
  tlR.position.x = w * 0.34;
  g.add(tlL, tlR);

  // Wheels
  const wg = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 12);
  wg.rotateZ(Math.PI / 2);
  [[-w / 2, -l * 0.32], [w / 2, -l * 0.32], [-w / 2, l * 0.32], [w / 2, l * 0.32]].forEach(([x, z]) => {
    const wh = new THREE.Mesh(wg, wheelMat);
    wh.position.set(x, 0.38, z);
    g.add(wh);
  });

  // Shadow
  const sh = new THREE.Mesh(
    new THREE.PlaneGeometry(w * 1.15, l * 1.08),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false })
  );
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.03;
  g.add(sh);
  return g;
}

function buildTree() {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.38, 5.2, 7),
    new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.92 })
  );
  trunk.position.y = 2.6;
  const crown = new THREE.Mesh(
    new THREE.ConeGeometry(2.3, 5.4, 7),
    new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.85 })
  );
  crown.position.y = 6.2;
  const crown2 = new THREE.Mesh(
    new THREE.ConeGeometry(1.7, 4.0, 7),
    new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 })
  );
  crown2.position.y = 8.4;
  g.add(trunk, crown, crown2);
  return g;
}

function buildPole() {
  const g = new THREE.Group();
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.16, 7.2, 6),
    new THREE.MeshStandardMaterial({ color: 0x4b3b2b, roughness: 0.9 })
  );
  post.position.y = 3.6;
  const arm = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.14, 0.14),
    new THREE.MeshStandardMaterial({ color: 0x3b2f24, roughness: 0.9 })
  );
  arm.position.set(0.6, 6.9, 0);
  g.add(post, arm);
  return g;
}

// Local AI pack riders so the highway immediately feels alive even when playing solo or 1v1!
const INITIAL_AI = [
  { id: 'ai-viper', name: 'Viper', color: '#22c55e', lane: -0.36, baseDist: 28, speed: 146 },
  { id: 'ai-blaze', name: 'Blaze', color: '#f97316', lane: 0.34, baseDist: 52, speed: 152 },
  { id: 'ai-razor', name: 'Razor', color: '#a855f7', lane: -0.04, baseDist: 88, speed: 158 },
];

export default function GameRoadRash({ room, pid, send }) {
  const gs = room?.gameState || {};
  const seed = gs.seed || 42;
  const trackLen = gs.trackLen || 4200;
  const players = room?.players || [];
  const isHost = room?.hostId === pid;

  const mountRef = useRef(null);
  const myRef = useRef({
    dist: 0,
    lane: 0,
    speed: 0,
    hp: 100,
    nitro: 100,
    kos: 0,
    weapon: null,
    stunUntil: 0,
    attack: null,
    attackUntil: 0,
    steerVisual: 0,
    crashSpin: 0,
  });
  const claimedPickupsRef = useRef(new Set());
  const rivalsRef = useRef({});
  const aiRef = useRef([]);
  const keysRef = useRef({});
  const touchSteerRef = useRef(0);
  const syncTimerRef = useRef(0);
  const shakeRef = useRef(0);
  const hitStopRef = useRef(0);
  const tStartRef = useRef(performance.now());
  const revRef = useRef(null);
  const phaseRef = useRef(gs.phase || 'racing');
  phaseRef.current = gs.phase || 'racing';

  const [hud, setHud] = useState({ speed: 0, dist: 0, hp: 100, nitro: 100, rank: 1, total: 1, kos: 0, weapon: null, rearL: false, rearR: false });
  const [banner, setBanner] = useState('');
  const bannerTimerRef = useRef(null);

  const showBanner = (text) => {
    setBanner(text);
    clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = setTimeout(() => setBanner(''), 1800);
  };

  // Reset on new race
  useEffect(() => {
    myRef.current = {
      dist: 0, lane: 0, speed: 0, hp: 100, nitro: 100, kos: 0, weapon: null,
      stunUntil: 0, attack: null, attackUntil: 0, steerVisual: 0, crashSpin: 0,
    };
    claimedPickupsRef.current = new Set();
    rivalsRef.current = {};
    aiRef.current = INITIAL_AI.map((a, idx) => ({
      ...a,
      dist: a.baseDist,
      hp: 100,
      weapon: idx === 1 ? 'chain' : idx === 2 ? 'bat' : null, // AI rivals carry weapons you can snatch!
      stunUntil: 0,
      attack: null,
      attackUntil: 0,
      aiCooldown: 1 + Math.random() * 2,
    }));
    tStartRef.current = performance.now();
  }, [gs.seed, gs.phase === 'racing']);

  // Multiplayer WebSocket event listeners
  useEffect(() => {
    const onPos = (e) => {
      const m = e.detail;
      if (m.id === pid) {
        if (m.stunUntil > myRef.current.stunUntil) myRef.current.stunUntil = m.stunUntil;
        myRef.current.hp = m.hp;
        myRef.current.kos = m.kos;
        myRef.current.weapon = m.weapon ?? myRef.current.weapon;
        return;
      }
      rivalsRef.current[m.id] = { ...(rivalsRef.current[m.id] || {}), ...m };
    };
    const onHit = (e) => {
      const m = e.detail;
      shakeRef.current = 0.45;
      hitStopRef.current = 0.045;
      if (m.target === pid) {
        myRef.current.hp = m.hp;
        myRef.current.lane = m.lane;
        myRef.current.stunUntil = m.stunUntil;
        myRef.current.speed = Math.max(0, myRef.current.speed - 52);
        if (m.snatched) myRef.current.weapon = null;
        sfx.crash();
        showBanner(m.lastEvent || '💥 You got hit!');
      } else if (m.attacker === pid) {
        if (m.snatched) myRef.current.weapon = m.snatched;
        if (m.kind === 'kick') sfx.kick(); else sfx.punch();
        showBanner(m.lastEvent || 'Direct hit!');
      }
    };
    window.addEventListener('arcade:rash_pos', onPos);
    window.addEventListener('arcade:rash_hit', onHit);
    return () => {
      window.removeEventListener('arcade:rash_pos', onPos);
      window.removeEventListener('arcade:rash_hit', onHit);
    };
  }, [pid]);

  // Continuous synthesized motorcycle V-twin engine purr
  useEffect(() => {
    if (!isSoundOn()) return undefined;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return undefined;
      const ac = new AC();
      const osc = ac.createOscillator();
      const osc2 = ac.createOscillator();
      const filter = ac.createBiquadFilter();
      const gain = ac.createGain();
      osc.type = 'sawtooth';
      osc2.type = 'triangle';
      filter.type = 'lowpass';
      filter.frequency.value = 340;
      osc.frequency.value = 54;
      osc2.frequency.value = 108;
      gain.gain.value = 0.025;
      osc.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(ac.destination);
      osc.start();
      osc2.start();
      revRef.current = { ac, osc, osc2, filter, gain };
      return () => {
        try { osc.stop(); osc2.stop(); ac.close(); } catch {}
        revRef.current = null;
      };
    } catch {
      return undefined;
    }
  }, []);

  const doAttack = (kind) => {
    const me = myRef.current;
    if (Date.now() < me.stunUntil || phaseRef.current !== 'racing') return;

    // Smart auto-aim toward closest human OR AI rider within reach
    let bestDir = kind === 'kick' ? 'right' : 'left';
    let bestDist = 9999;
    const allTargets = [
      ...Object.entries(rivalsRef.current).map(([id, r]) => ({ id, ...r, isAI: false })),
      ...aiRef.current.map((a) => ({ ...a, isAI: true })),
    ];
    for (const t of allTargets) {
      if (t.id === pid) continue;
      const dd = Math.abs((t.dist || 0) - me.dist);
      if (dd < 16 && dd < bestDist) {
        bestDist = dd;
        bestDir = t.lane < me.lane ? 'left' : 'right';
      }
    }

    me.attack = `${kind}_${bestDir === 'left' ? 'l' : 'r'}`;
    me.attackUntil = Date.now() + 360;
    if (kind === 'kick') sfx.kick(); else sfx.punch();
    send({ type: 'rash_attack', kind, dir: bestDir });

    // Local hit resolution for AI pack riders (instant juicy feedback + WEAPON SNATCHING!)
    const dirNum = bestDir === 'left' ? -1 : 1;
    const w = me.weapon;
    const reachBonus = w === 'chain' ? 5 : w === 'bat' ? 4 : w === 'crowbar' ? 3 : 0;
    const reachD = (kind === 'kick' ? 14 : 11) + reachBonus;
    const reachL = (kind === 'kick' ? 0.65 : 0.48) + (w ? 0.14 : 0);
    const dmg = w === 'crowbar' ? 40 : w === 'chain' ? 38 : w === 'bat' ? 34 : (kind === 'kick' ? 36 : 24);
    for (const a of aiRef.current) {
      if (Date.now() < a.stunUntil) continue;
      const dDist = Math.abs(a.dist - me.dist);
      const dLane = a.lane - me.lane;
      if (dDist <= reachD && Math.abs(dLane) <= reachL && dLane * dirNum >= -0.2) {
        a.hp = Math.max(0, a.hp - dmg);
        a.lane = Math.max(-0.92, Math.min(0.92, a.lane + dirNum * (kind === 'kick' ? 0.45 : 0.25)));
        a.speed = Math.max(85, a.speed - 28);
        shakeRef.current = 0.34;
        hitStopRef.current = 0.04;
        let snatched = null;
        if (a.weapon && !me.weapon) {
          snatched = a.weapon;
          me.weapon = snatched;
          a.weapon = null;
          send({ type: 'rash_pickup', weapon: snatched });
        }
        if (a.hp <= 0) {
          a.stunUntil = Date.now() + 2600;
          a.hp = 100;
          a.weapon = null;
          me.kos += 1;
          showBanner(snatched ? `💥 KO'd ${a.name} & snatched ${snatched.toUpperCase()}!` : `💥 KO'd ${a.name}!`);
        } else if (snatched) {
          showBanner(`🧲 Snatched ${a.name}'s ${snatched.toUpperCase()}!`);
        } else {
          showBanner(w ? `⚡ Whacked ${a.name} w/ ${w.toUpperCase()}!` : `${kind === 'kick' ? '🦵' : '👊'} Hit ${a.name}!`);
        }
        break;
      }
    }
  };

  const triggerNitro = () => {
    const me = myRef.current;
    if (me.nitro < 18 || Date.now() < me.stunUntil) return;
    me.nitro = Math.max(0, me.nitro - 24);
    me.speed = Math.min(252, me.speed + 68);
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
  }, []);

  // === MAIN THREE.JS 3D ENGINE ===
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth || 640, container.clientHeight || 400);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const themeKey = RASH_SKY_PALETTES[gs.theme] ? gs.theme : 'sunset';
    const pal = RASH_SKY_PALETTES[themeKey];
    const scene = new THREE.Scene();
    const skyTex = createSkyTexture(themeKey);
    scene.background = skyTex;
    scene.fog = new THREE.FogExp2(pal.fog, themeKey === 'alpine' ? 0.0052 : 0.0044);

    const camera = new THREE.PerspectiveCamera(62, (container.clientWidth || 640) / (container.clientHeight || 400), 0.2, 420);

    // Theme-matched lighting
    const hemi = new THREE.HemisphereLight(0xffe7ba, 0x3b3d4a, themeKey === 'neon' ? 0.72 : 0.95);
    scene.add(hemi);
    const sunLight = new THREE.DirectionalLight(0xfff1c9, themeKey === 'neon' ? 1.15 : 1.55);
    sunLight.position.set(22, 34, -40);
    scene.add(sunLight);

    // Glowing horizon sun disc
    const sunDisc = new THREE.Mesh(
      new THREE.CircleGeometry(36, 32),
      new THREE.MeshBasicMaterial({ color: pal.sun, fog: false })
    );
    scene.add(sunDisc);

    // --- Rolling terrain & dynamic 3D highway ribbon (60 segments ahead) ---
    const SEG_COUNT = 58;
    const SEG_LEN = 5.2;
    const roadTex = createAsphaltTexture();
    roadTex.repeat.set(1, 1);

    const roadGeo = new THREE.BufferGeometry();
    const roadVerts = new Float32Array((SEG_COUNT + 1) * 2 * 3);
    const roadUvs = new Float32Array((SEG_COUNT + 1) * 2 * 2);
    const roadIdx = [];
    for (let i = 0; i < SEG_COUNT; i++) {
      const a = i * 2;
      roadIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    roadGeo.setAttribute('position', new THREE.BufferAttribute(roadVerts, 3));
    roadGeo.setAttribute('uv', new THREE.BufferAttribute(roadUvs, 2));
    roadGeo.setIndex(roadIdx);
    const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.88, metalness: 0.08 });
    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    scene.add(roadMesh);

    // Grass shoulders left & right
    const shoulderMatL = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.96 });
    const shoulderMatR = new THREE.MeshStandardMaterial({ color: 0x365314, roughness: 0.96 });
    const curbRedMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 });
    const curbWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });

    const shoulderStrips = [];
    for (let i = 0; i < SEG_COUNT; i++) {
      const sl = new THREE.Mesh(new THREE.PlaneGeometry(55, SEG_LEN * 1.08), shoulderMatL);
      sl.rotation.x = -Math.PI / 2;
      const sr = new THREE.Mesh(new THREE.PlaneGeometry(55, SEG_LEN * 1.08), shoulderMatR);
      sr.rotation.x = -Math.PI / 2;
      const cl = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.22, SEG_LEN * 1.04), i % 2 === 0 ? curbRedMat : curbWhiteMat);
      const cr = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.22, SEG_LEN * 1.04), i % 2 === 0 ? curbRedMat : curbWhiteMat);
      scene.add(sl, sr, cl, cr);
      shoulderStrips.push({ sl, sr, cl, cr });
    }

    // Distant mountain ring silhouettes
    const mtnGroup = new THREE.Group();
    const mtnMat = new THREE.MeshBasicMaterial({ color: 0x312e4b, fog: true });
    for (let i = 0; i < 16; i++) {
      const mh = 22 + ((i * 19) % 28);
      const mw = 34 + ((i * 23) % 26);
      const m = new THREE.Mesh(new THREE.ConeGeometry(mw, mh, 5), mtnMat);
      const ang = (i / 16) * Math.PI * 2;
      m.position.set(Math.sin(ang) * 260, mh * 0.36 - 4, -Math.cos(ang) * 260);
      mtnGroup.add(m);
    }
    scene.add(mtnGroup);

    // Pooled roadside trees & utility poles
    const props = [];
    for (let i = 0; i < 30; i++) {
      const isPole = i % 3 === 0;
      const side = i % 2 === 0 ? -1 : 1;
      const obj = isPole ? buildPole() : buildTree();
      scene.add(obj);
      props.push({ obj, side, offset: isPole ? 11.2 : 14 + (i % 5) * 3.8, dist: i * 10 });
    }

    // Finish arch banner at 4200m
    const finishGroup = new THREE.Group();
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
    const fpL = new THREE.Mesh(new THREE.BoxGeometry(0.8, 10, 0.8), pillarMat);
    fpL.position.set(-ROAD_HALF_W - 0.5, 5, 0);
    const fpR = fpL.clone();
    fpR.position.x = ROAD_HALF_W + 0.5;
    const fBar = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF_W * 2 + 2, 2.1, 0.6), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    fBar.position.set(0, 9.2, 0);
    finishGroup.add(fpL, fpR, fBar);
    scene.add(finishGroup);

    // Player's bike
    const myColor = '#ef4444';
    const myBike = buildBikeGroup(myColor, true, '');
    scene.add(myBike);

    // Rival & AI bike mesh maps
    const rivalMeshes = new Map();
    const trafficMeshes = new Map();
    const pickupMeshes = new Map();

    // Hit spark burst pool
    const sparkGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    const sparks = [];
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xfde047 : 0xf97316 }));
      m.visible = false;
      scene.add(m);
      sparks.push({ m, vx: 0, vy: 0, vz: 0, life: 0 });
    }
    const spawnSparks = (x, y, z) => {
      sparks.forEach((s) => {
        s.m.position.set(x, y, z);
        s.vx = (Math.random() - 0.5) * 9;
        s.vy = Math.random() * 7 + 2;
        s.vz = (Math.random() - 0.5) * 7;
        s.life = 0.38;
        s.m.visible = true;
      });
    };

    // Helper: animate articulated bike limbs, 3D weapon & nitro flames
    const animateBike = (mesh, speed, lean, attack, weapon, nitroActive, stunned, dt) => {
      const u = mesh.userData;
      u.rearWheel.rotation.x -= (speed / 28) * dt * 8;
      u.frontWheel.rotation.x -= (speed / 28) * dt * 8;
      if (u.weaponMesh) {
        u.weaponMesh.visible = Boolean(weapon);
        if (weapon) {
          u.weaponMesh.material.color.setHex(WEAPON_META[weapon]?.color || 0xfacc15);
        }
      }
      if (stunned) {
        u.tilt.rotation.z = Math.sin(performance.now() * 0.028) * 0.72;
        u.tilt.position.y = Math.abs(Math.sin(performance.now() * 0.02)) * 0.55;
      } else {
        u.tilt.rotation.z += (lean - u.tilt.rotation.z) * Math.min(1, dt * 10);
        u.tilt.position.y = 0;
      }

      // Reset limbs
      u.armL.rotation.y += (0 - u.armL.rotation.y) * Math.min(1, dt * 14);
      u.armR.rotation.y += (0 - u.armR.rotation.y) * Math.min(1, dt * 14);
      u.legL.rotation.y += (0 - u.legL.rotation.y) * Math.min(1, dt * 14);
      u.legR.rotation.y += (0 - u.legR.rotation.y) * Math.min(1, dt * 14);
      u.fistL.material.emissive.setHex(0x000000);
      u.fistR.material.emissive.setHex(0x000000);

      if (attack === 'punch_l') { u.armL.rotation.y = Math.PI * 0.52; u.fistL.material.emissive.setHex(0xfacc15); }
      if (attack === 'punch_r') { u.armR.rotation.y = -Math.PI * 0.52; u.fistR.material.emissive.setHex(0xfacc15); }
      if (attack === 'kick_l') u.legL.rotation.y = Math.PI * 0.5;
      if (attack === 'kick_r') u.legR.rotation.y = -Math.PI * 0.5;

      // Exhaust flame
      const showFlame = nitroActive || speed > 190;
      u.flameMat.opacity = showFlame ? 0.75 + Math.random() * 0.25 : 0;
      const fs = showFlame ? 0.9 + Math.random() * 0.45 : 0.1;
      u.flameL.scale.set(1, 1, fs);
      u.flameR.scale.set(1, 1, fs);
    };

    const onResize = () => {
      if (!container) return;
      const cw = container.clientWidth || 640;
      const ch = container.clientHeight || 400;
      renderer.setSize(cw, ch);
      camera.aspect = cw / ch;
      camera.updateProjectionMatrix();
    };
    window.addEventListener('resize', onResize);

    let raf = 0;
    let last = performance.now();
    let hudTimer = 0;

    const loop = (now) => {
      const rawDt = Math.min(0.032, (now - last) / 1000);
      last = now;
      if (hitStopRef.current > 0) {
        hitStopRef.current -= rawDt;
        renderer.render(scene, camera);
        raf = requestAnimationFrame(loop);
        return;
      }
      const dt = rawDt;
      const me = myRef.current;
      const stunned = Date.now() < me.stunUntil;
      const k = keysRef.current;
      const elapsedSec = (now - tStartRef.current) / 1000;

      // Controls: Steer + Auto-cruise throttle
      let steer = touchSteerRef.current;
      if (k.ArrowLeft || k.a || k.A) steer -= 1;
      if (k.ArrowRight || k.d || k.D) steer += 1;
      me.steerVisual += (steer - me.steerVisual) * Math.min(1, dt * 8);

      const braking = k.ArrowDown || k.s || k.S;
      const gas = k.ArrowUp || k.w || k.W;
      if (!stunned && phaseRef.current === 'racing') {
        const targetSpd = braking ? 72 : gas ? 196 : 164;
        me.speed += (targetSpd - me.speed) * Math.min(1, dt * 1.9);
        me.lane = Math.max(-0.92, Math.min(0.92, me.lane + steer * 1.48 * dt));
        me.nitro = Math.min(100, me.nitro + 9 * dt);
      } else {
        me.speed *= Math.pow(0.24, dt);
      }
      me.dist += me.speed * dt * 0.42; // scaled to crisp 3D meters (4200m race ~60-75s)

      // Update AI pack riders (rubber-banded slightly so races stay exciting & punchy!)
      for (const a of aiRef.current) {
        const aiStunned = Date.now() < a.stunUntil;
        if (!aiStunned && phaseRef.current === 'racing') {
          const gap = me.dist - a.dist;
          const boost = gap > 35 ? 24 : gap < -45 ? -18 : 0;
          a.dist += (a.speed + boost) * dt * 0.42;
          // Gentle weave
          a.lane = Math.max(-0.82, Math.min(0.82, a.lane + Math.sin(now * 0.001 + a.baseDist) * 0.14 * dt));
          a.aiCooldown -= dt;
          if (a.aiCooldown <= 0 && Math.abs(a.dist - me.dist) < 10 && Math.abs(a.lane - me.lane) < 0.48 && !stunned) {
            a.aiCooldown = 2.8 + Math.random() * 2;
            const side = me.lane < a.lane ? 'l' : 'r';
            a.attack = `punch_${side}`;
            a.attackUntil = Date.now() + 340;
            me.hp = Math.max(0, me.hp - 12);
            shakeRef.current = 0.25;
            spawnSparks(myBike.position.x, myBike.position.y + 1.4, myBike.position.z);
            sfx.punch();
            if (me.hp <= 0) {
              me.stunUntil = Date.now() + 1400;
              me.hp = 100;
              sfx.crash();
              showBanner(`💥 ${a.name} knocked you down!`);
            }
          }
        }
      }

      // Compute my world position on winding 3D road
      const baseRx = roadCurveX(me.dist, seed);
      const baseRy = roadHillY(me.dist, seed);
      const worldX = baseRx + me.lane * LANE_SCALE;
      const worldY = baseRy;

      // Update dynamic undulating road mesh ahead of player
      const posAttr = roadGeo.attributes.position;
      const uvAttr = roadGeo.attributes.uv;
      for (let i = 0; i <= SEG_COUNT; i++) {
        const d = me.dist - 8 + i * SEG_LEN;
        const cx = roadCurveX(d, seed);
        const cy = roadHillY(d, seed);
        const z = -(d - me.dist);
        const vi = i * 2;
        posAttr.setXYZ(vi, cx - ROAD_HALF_W, cy, z);
        posAttr.setXYZ(vi + 1, cx + ROAD_HALF_W, cy, z);
        const vCoord = d * 0.085;
        uvAttr.setXY(vi, 0, vCoord);
        uvAttr.setXY(vi + 1, 1, vCoord);

        if (i < SEG_COUNT) {
          const strip = shoulderStrips[i];
          const midD = d + SEG_LEN * 0.5;
          const mcx = roadCurveX(midD, seed);
          const mcy = roadHillY(midD, seed);
          const mz = -(midD - me.dist);
          strip.sl.position.set(mcx - ROAD_HALF_W - 27.5, mcy - 0.04, mz);
          strip.sr.position.set(mcx + ROAD_HALF_W + 27.5, mcy - 0.04, mz);
          strip.cl.position.set(mcx - ROAD_HALF_W - 0.42, mcy + 0.06, mz);
          strip.cr.position.set(mcx + ROAD_HALF_W + 0.42, mcy + 0.06, mz);
        }
      }
      posAttr.needsUpdate = true;
      uvAttr.needsUpdate = true;
      roadGeo.computeVertexNormals();

      // Wrap props (trees & poles) seamlessly around player
      for (const p of props) {
        if (p.dist < me.dist - 16) p.dist += 300;
        const px = roadCurveX(p.dist, seed) + p.side * p.offset;
        const py = roadHillY(p.dist, seed);
        p.obj.position.set(px, py, -(p.dist - me.dist));
      }

      // Finish line arch
      const finZ = -(trackLen - me.dist);
      finishGroup.visible = Math.abs(finZ) < 280;
      if (finishGroup.visible) {
        finishGroup.position.set(roadCurveX(trackLen, seed), roadHillY(trackLen, seed), finZ);
      }

      // Update distant mountains & sun relative to camera
      mtnGroup.position.set(baseRx, baseRy, 0);
      sunDisc.position.set(baseRx + 18, baseRy + 42, -310);

      // Update Player Bike
      myBike.position.set(worldX, worldY, 0);
      const myAttackNow = Date.now() < me.attackUntil ? me.attack : null;
      animateBike(myBike, me.speed, -me.steerVisual * 0.42, myAttackNow, me.weapon, me.speed > 195, stunned, dt);

      // --- Glowing 3D Roadside Weapon Pickups (CHAIN / BAT / CROWBAR) ---
      const activePickups = new Set();
      for (let i = 0; i < 12; i++) {
        const pd = getPickupDef(i, seed);
        if (claimedPickupsRef.current.has(i)) continue;
        const relZ = -(pd.dist - me.dist);
        if (relZ < -220 || relZ > 16) continue;
        activePickups.add(i);
        let pm = pickupMeshes.get(i);
        if (!pm) {
          pm = buildPickupMesh(pd.weapon);
          scene.add(pm);
          pickupMeshes.set(i, pm);
        }
        pm.position.set(roadCurveX(pd.dist, seed) + pd.lane * LANE_SCALE, roadHillY(pd.dist, seed), relZ);
        pm.userData.box.rotation.y += dt * 3.2;
        pm.userData.box.position.y = 1.25 + Math.sin(now * 0.006 + i) * 0.25;
        if (!stunned && phaseRef.current === 'racing' && Math.abs(relZ) < 2.8 && Math.abs(pd.lane - me.lane) < 0.34) {
          claimedPickupsRef.current.add(i);
          me.weapon = pd.weapon;
          sfx.levelUp();
          showBanner(`🔧 Grabbed ${pd.weapon.toUpperCase()}! Press Z/X to swing!`);
          send({ type: 'rash_pickup', weapon: pd.weapon });
        }
      }
      for (const [id, pm] of pickupMeshes.entries()) {
        if (!activePickups.has(id)) {
          scene.remove(pm);
          pickupMeshes.delete(id);
        }
      }

      // --- Traffic Cars (deterministic from seed) ---
      const activeTraffic = new Set();
      const tStartIdx = Math.max(0, Math.floor((me.dist - 40) / 145));
      for (let i = tStartIdx; i < tStartIdx + 12; i++) {
        const def = getTrafficDef(i, seed);
        const carDist = def.baseDist + elapsedSec * def.speed * 0.25;
        const relZ = -(carDist - me.dist);
        if (relZ < -260 || relZ > 22) continue;
        activeTraffic.add(i);
        let mesh = trafficMeshes.get(i);
        if (!mesh) {
          mesh = buildTrafficMesh(def.isTruck, def.color);
          scene.add(mesh);
          trafficMeshes.set(i, mesh);
        }
        const tx = roadCurveX(carDist, seed) + def.lane * LANE_SCALE;
        const ty = roadHillY(carDist, seed);
        mesh.position.set(tx, ty, relZ);

        // Collision check with player bike
        if (!stunned && phaseRef.current === 'racing' && Math.abs(relZ) < (def.isTruck ? 3.5 : 2.8) && Math.abs(def.lane - me.lane) < 0.24) {
          me.stunUntil = Date.now() + 1400;
          me.speed *= 0.3;
          shakeRef.current = 0.65;
          spawnSparks(worldX, worldY + 1.2, 0);
          sfx.crash();
          showBanner('💥 Crashed into traffic!');
          send({ type: 'rash_crash' });
        }
      }
      for (const [id, mesh] of trafficMeshes.entries()) {
        if (!activeTraffic.has(id)) {
          scene.remove(mesh);
          trafficMeshes.delete(id);
        }
      }

      // --- Render Human Rivals + AI Pack Riders ---
      const activeRivals = new Set();
      let rearL = false;
      let rearR = false;
      const allBikes = [
        ...Object.entries(rivalsRef.current).map(([id, r]) => ({
          id,
          name: players.find((p) => p.id === id)?.name || 'Rival',
          dist: r.dist || 0,
          lane: r.lane || 0,
          speed: r.speed || 150,
          hp: r.hp ?? 100,
          weapon: r.weapon || null,
          color: r.color || '#38bdf8',
          stunned: Date.now() < (r.stunUntil || 0),
          attack: r.attack,
        })),
        ...aiRef.current.map((a) => ({
          id: a.id,
          name: a.name,
          dist: a.dist,
          lane: a.lane,
          speed: a.speed,
          hp: a.hp,
          weapon: a.weapon || null,
          color: a.color,
          stunned: Date.now() < a.stunUntil,
          attack: Date.now() < a.attackUntil ? a.attack : null,
        })),
      ];

      let aheadCount = 0;
      for (const b of allBikes) {
        if (b.dist > me.dist) aheadCount += 1;
        const relZ = -(b.dist - me.dist);
        if (relZ > 3 && relZ < 28) {
          if (b.lane < me.lane) rearL = true;
          else rearR = true;
        }
        if (relZ < -220 || relZ > 18) continue;
        activeRivals.add(b.id);
        let mesh = rivalMeshes.get(b.id);
        if (!mesh) {
          mesh = buildBikeGroup(b.color, false, b.name);
          scene.add(mesh);
          rivalMeshes.set(b.id, mesh);
        }
        const rx = roadCurveX(b.dist, seed) + b.lane * LANE_SCALE;
        const ry = roadHillY(b.dist, seed);
        mesh.position.set(rx, ry, relZ);
        animateBike(mesh, b.speed, 0, b.attack, b.weapon, b.speed > 185, b.stunned, dt);
        updateNameSprite(mesh.userData.sprite, b.weapon ? `${WEAPON_META[b.weapon]?.icon || ''} ${b.name}` : b.name, b.hp);
      }
      for (const [id, mesh] of rivalMeshes.entries()) {
        if (!activeRivals.has(id)) {
          scene.remove(mesh);
          rivalMeshes.delete(id);
        }
      }

      // Sparks physics
      for (const s of sparks) {
        if (s.life > 0) {
          s.life -= dt;
          s.m.position.x += s.vx * dt;
          s.m.position.y += s.vy * dt;
          s.m.position.z += s.vz * dt;
          s.vy -= 18 * dt;
          if (s.life <= 0) s.m.visible = false;
        }
      }

      // Dynamic chase camera with speed FOV kick + hit shake
      const targetFov = 60 + Math.max(0, (me.speed - 140) * 0.14);
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6);
      camera.updateProjectionMatrix();

      let shakeX = 0; let shakeY = 0;
      if (shakeRef.current > 0) {
        shakeRef.current = Math.max(0, shakeRef.current - dt * 1.4);
        shakeX = (Math.random() - 0.5) * shakeRef.current * 1.1;
        shakeY = (Math.random() - 0.5) * shakeRef.current * 0.8;
      }
      camera.position.set(
        baseRx + me.lane * LANE_SCALE * 0.72 + shakeX,
        baseRy + 3.45 + shakeY,
        7.4
      );
      const lookD = me.dist + 26;
      camera.lookAt(roadCurveX(lookD, seed) * 0.75 + me.lane * LANE_SCALE * 0.35, roadHillY(lookD, seed) + 1.4, -26);

      // Engine rev sound mapped to speed
      if (revRef.current) {
        const { ac, osc, osc2, filter, gain } = revRef.current;
        if (isSoundOn()) {
          if (ac.state === 'suspended') ac.resume().catch(() => {});
          const baseF = 44 + (me.speed / 240) * 112;
          osc.frequency.setTargetAtTime(baseF, ac.currentTime, 0.06);
          osc2.frequency.setTargetAtTime(baseF * 2.02, ac.currentTime, 0.06);
          filter.frequency.setTargetAtTime(240 + me.speed * 2.5, ac.currentTime, 0.08);
          gain.gain.setTargetAtTime(stunned ? 0.008 : 0.024, ac.currentTime, 0.06);
        } else {
          gain.gain.setTargetAtTime(0, ac.currentTime, 0.04);
        }
      }

      // Network position sync (~12 Hz)
      syncTimerRef.current += dt;
      if (syncTimerRef.current >= 0.08) {
        syncTimerRef.current = 0;
        send({ type: 'rash_sync', dist: Math.round(me.dist), lane: Number(me.lane.toFixed(2)), speed: Math.round(me.speed) });
      }

      // HUD throttle (~10 Hz)
      hudTimer += dt;
      if (hudTimer >= 0.1) {
        hudTimer = 0;
        setHud({
          speed: Math.round(me.speed),
          dist: Math.min(trackLen, Math.round(me.dist)),
          hp: Math.round(me.hp),
          nitro: Math.round(me.nitro),
          rank: aheadCount + 1,
          total: allBikes.length + 1,
          kos: me.kos,
          weapon: me.weapon,
          rearL,
          rearR,
        });
      }

      renderer.render(scene, camera);
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      roadGeo.dispose();
      roadTex.dispose();
      skyTex.dispose();
      renderer.dispose();
    };
  }, [seed, trackLen, gs.theme]);

  const progressPct = Math.min(100, (hud.dist / trackLen) * 100);
  const finishedNames = (gs.finishOrder || []).map((id) => players.find((p) => p.id === id)?.name || 'Rider');

  return (
    <div className="space-y-3">
      {/* Classic Road Rash Top Dashboard Strip */}
      <div className="grid grid-cols-5 gap-1.5 text-center">
        <div className="rounded-xl bg-[#111318] px-1.5 py-2 text-white">
          <div className="text-[9px] font-bold uppercase tracking-wider text-zinc-400">POS</div>
          <div className="font-mono-num text-sm font-bold text-amber-400">#{hud.rank}/{hud.total}</div>
        </div>
        <div className="rounded-xl bg-[#111318] px-1.5 py-2 text-white">
          <div className="text-[9px] font-bold uppercase tracking-wider text-zinc-400">MPH</div>
          <div className="font-mono-num text-sm font-bold text-emerald-400">{hud.speed}</div>
        </div>
        <div className="rounded-xl bg-[#111318] px-1.5 py-2 text-white">
          <div className="text-[9px] font-bold uppercase tracking-wider text-zinc-400">HP</div>
          <div className={`font-mono-num text-sm font-bold ${hud.hp > 50 ? 'text-emerald-400' : hud.hp > 25 ? 'text-amber-400' : 'text-rose-400'}`}>{hud.hp}%</div>
        </div>
        <div className="rounded-xl bg-[#111318] px-1.5 py-2 text-white">
          <div className="text-[9px] font-bold uppercase tracking-wider text-zinc-400">KO</div>
          <div className="font-mono-num text-sm font-bold text-sky-400">{hud.kos}</div>
        </div>
        <div className="rounded-xl bg-[#111318] px-1.5 py-2 text-white">
          <div className="text-[9px] font-bold uppercase tracking-wider text-zinc-400">GEAR</div>
          <div className="truncate font-mono-num text-xs font-bold text-yellow-300">
            {hud.weapon ? `${WEAPON_META[hud.weapon]?.icon} ${WEAPON_META[hud.weapon]?.label}` : 'FIST'}
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="flex items-center justify-between text-[11px] font-bold text-zinc-600">
        <span>{banner || gs.lastEvent || 'Punch & kick rivals · Dodge traffic!'}</span>
        <span className="font-mono-num">{(hud.dist / 1000).toFixed(1)}/{(trackLen / 1000).toFixed(1)} km</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-200">
        <div className="h-full rounded-full bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 transition-all duration-150" style={{ width: `${progressPct}%` }} />
      </div>

      {/* Real 3D WebGL Viewport */}
      <div className="relative overflow-hidden rounded-2xl border-2 border-[#18181b] bg-[#1e293b] shadow-xl">
        {/* Classic Rearview Mirror Danger Indicators */}
        <div className="pointer-events-none absolute left-2 right-2 top-2 z-10 flex justify-between">
          <div className={`rounded-md px-2 py-0.5 text-[10px] font-bold backdrop-blur-sm transition ${hud.rearL ? 'bg-rose-600/90 text-white' : 'bg-black/40 text-zinc-300'}`}>
            {hud.rearL ? '◀ RIVAL BEHIND' : 'MIRROR L'}
          </div>
          <div className={`rounded-md px-2 py-0.5 text-[10px] font-bold backdrop-blur-sm transition ${hud.rearR ? 'bg-rose-600/90 text-white' : 'bg-black/40 text-zinc-300'}`}>
            {hud.rearR ? 'RIVAL BEHIND ▶' : 'MIRROR R'}
          </div>
        </div>

        <div ref={mountRef} className="aspect-[16/10] w-full select-none touch-none" />

        {gs.phase === 'done' && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-black/75 p-5 text-center text-white backdrop-blur-sm">
            <Trophy size={40} className="text-amber-400" />
            <div className="font-display text-2xl font-bold">Finish Podium!</div>
            <div className="space-y-1 text-sm">
              {finishedNames.map((n, i) => (
                <div key={n + i} className="font-mono-num">
                  {i === 0 ? '🥇' : i === 1 ? '🥈' : '🥉'} #{i + 1} {n}
                </div>
              ))}
            </div>
            {isHost ? (
              <button type="button" onClick={() => send({ type: 'rash_next' })} className="mt-2 inline-flex items-center gap-2 rounded-full bg-orange-500 px-5 py-2 text-xs font-bold text-white hover:bg-orange-600">
                <RotateCcw size={14} /> Race Again
              </button>
            ) : (
              <div className="text-xs text-zinc-300">Waiting for host to restart…</div>
            )}
          </div>
        )}
      </div>

      {/* Tactile Combat & Steer Controls (Multi-Touch Thumb-First on Mobile + Desktop) */}
      <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
        <button
          type="button"
          onPointerDown={(e) => { e.preventDefault(); touchSteerRef.current = -1; }}
          onPointerUp={() => { touchSteerRef.current = 0; }}
          onPointerCancel={() => { touchSteerRef.current = 0; }}
          onPointerLeave={() => { touchSteerRef.current = 0; }}
          aria-label="Steer Left"
          className="h-14 select-none touch-none rounded-xl border-2 border-[#18181b] bg-zinc-100 text-xl font-black active:bg-zinc-300 sm:h-12"
        >
          ←
        </button>
        <button
          type="button"
          onPointerDown={(e) => { e.preventDefault(); doAttack('punch'); }}
          className="flex h-14 select-none touch-none flex-col items-center justify-center rounded-xl border-2 border-[#18181b] bg-amber-400 text-[10px] font-black leading-tight text-[#18181b] active:scale-95 sm:h-12 sm:flex-row sm:gap-1 sm:text-xs"
        >
          <span className="text-base leading-none">👊</span>
          <span><span className="sm:hidden">HIT</span><span className="hidden sm:inline">Z</span></span>
        </button>
        <button
          type="button"
          onPointerDown={(e) => { e.preventDefault(); doAttack('kick'); }}
          className="flex h-14 select-none touch-none flex-col items-center justify-center rounded-xl border-2 border-[#18181b] bg-rose-500 text-[10px] font-black leading-tight text-white active:scale-95 sm:h-12 sm:flex-row sm:gap-1 sm:text-xs"
        >
          <span className="text-base leading-none">🦵</span>
          <span><span className="sm:hidden">KICK</span><span className="hidden sm:inline">X</span></span>
        </button>
        <button
          type="button"
          onPointerDown={(e) => { e.preventDefault(); triggerNitro(); }}
          className="flex h-14 select-none touch-none flex-col items-center justify-center rounded-xl border-2 border-[#18181b] bg-orange-500 text-[10px] font-black leading-tight text-white active:scale-95 sm:h-12 sm:flex-row sm:gap-1 sm:text-xs"
        >
          <Flame size={15} />
          <span className="font-mono-num">{hud.nitro}%</span>
        </button>
        <button
          type="button"
          onPointerDown={(e) => { e.preventDefault(); touchSteerRef.current = 1; }}
          onPointerUp={() => { touchSteerRef.current = 0; }}
          onPointerCancel={() => { touchSteerRef.current = 0; }}
          onPointerLeave={() => { touchSteerRef.current = 0; }}
          aria-label="Steer Right"
          className="h-14 select-none touch-none rounded-xl border-2 border-[#18181b] bg-zinc-100 text-xl font-black active:bg-zinc-300 sm:h-12"
        >
          →
        </button>
      </div>
      <div className="hidden text-center text-[11px] text-zinc-500 sm:block">
        Steer: <kbd className="rounded bg-zinc-200 px-1">←/→</kbd> · Gas/Brake: <kbd className="rounded bg-zinc-200 px-1">↑/↓</kbd> · Punch: <kbd className="rounded bg-zinc-200 px-1">Z</kbd> · Kick: <kbd className="rounded bg-zinc-200 px-1">X</kbd> · Nitro: <kbd className="rounded bg-zinc-200 px-1">Space</kbd>
      </div>
    </div>
  );
}
