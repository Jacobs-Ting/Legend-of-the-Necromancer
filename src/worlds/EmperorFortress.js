// 第二十一章：王座之路——混沌大帝的要塞。牆是用搶來的靈魂容器與廢鐵堆成的，
// 一根根血肉管線從三座跨次元動力核心延伸到北方的王座之門。
// 由南往北：破碎的外門（起點；唯一的維度節點）→ 外庭（廢鐵路障）→ 核心廣場（三座動力核心）
// → 靈魂庫（四座靈魂囚籠）→ 王座之門前的親衛廣場（Boss 戰場）。
// 王座的正上方，天空裂開了一道血紅色的縫——縫的另一側，是另一個宇宙。
import * as THREE from 'three';
import { G, T, merge } from '../models/geo.js';

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
/** 要塞地面：黑鐵板拼接，縫隙裡是暗紅血肉與青綠脈絡 */
function plateTexture(seed) {
  const r = rng(seed);
  return canvasTex(512, 512, (g, S) => {
    g.fillStyle = '#3a2a2e'; g.fillRect(0, 0, S, S);
    const n = 4, c = S / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const v = 46 + r() * 18; g.fillStyle = `rgb(${v},${v - 4},${v + 2})`; g.fillRect(x * c + 4, y * c + 4, c - 8, c - 8);
      for (let i = 0; i < 300; i++) { const w = r(); g.fillStyle = `rgba(${30 + w * 30},${26 + w * 24},${30 + w * 26},0.4)`; g.fillRect(x * c + 4 + r() * (c - 8), y * c + 4 + r() * (c - 8), 2, 2); }
      g.fillStyle = 'rgba(160,150,140,0.5)'; for (const [a, b] of [[10, 10], [c - 14, 10], [10, c - 14], [c - 14, c - 14]]) g.fillRect(x * c + a, y * c + b, 4, 4);
    }
    g.strokeStyle = 'rgba(48,255,200,0.35)'; g.lineWidth = 2;
    for (let k = 0; k < 6; k++) { g.beginPath(); let x = r() * S, y = r() * S; g.moveTo(x, y); for (let j = 0; j < 5; j++) { x += (r() - 0.5) * 120; y += (r() - 0.5) * 120; g.lineTo(x, y); } g.stroke(); }
  });
}
/** 天上的血紅色裂縫：裂縫裡映著另一個宇宙（倒過來的城堡剪影） */
function mirrorRiftTexture() {
  return canvasTex(1024, 512, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    const r = rng(21);
    const pts = [];
    for (let i = 0; i <= 26; i++) { const x = (i / 26) * W; const w = Math.sin((i / 26) * Math.PI) * H * 0.3 * (0.6 + r() * 0.6); pts.push([x, H / 2 - w + (r() - 0.5) * 24, H / 2 + w + (r() - 0.5) * 24]); }
    const path = () => { g.beginPath(); g.moveTo(pts[0][0], H / 2); for (const p of pts) g.lineTo(p[0], p[1]); for (let i = pts.length - 1; i >= 0; i--) g.lineTo(pts[i][0], pts[i][2]); g.closePath(); };
    g.save(); path(); g.shadowColor = '#ff3050'; g.shadowBlur = 60; g.fillStyle = 'rgba(255,48,80,0.9)'; g.fill(); g.restore();
    g.save(); path(); g.clip();
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#2a0408'); gr.addColorStop(0.5, '#100206'); gr.addColorStop(1, '#3a0a10'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    // 倒置的白骨城堡剪影
    g.fillStyle = 'rgba(255,90,110,0.55)';
    const cx = W / 2, top = H * 0.32;
    g.fillRect(cx - 120, top, 240, 60);
    for (const [dx, h] of [[-120, 120], [-60, 90], [0, 160], [60, 90], [120, 120]]) { g.fillRect(cx + dx - 14, top, 28, h); g.beginPath(); g.moveTo(cx + dx - 18, top + h); g.lineTo(cx + dx, top + h + 40); g.lineTo(cx + dx + 18, top + h); g.fill(); }
    g.restore();
    g.strokeStyle = 'rgba(255,220,230,0.95)'; g.lineWidth = 3; path(); g.stroke();
  });
}

export function buildEmperorFortress(scene, collision, quality) {
  const group = new THREE.Group();
  scene.add(group);
  const occluders = [];
  const blocks = [];
  const r = rng(212121);
  const B = { minX: -40, maxX: 40, minZ: -110, maxZ: 70 };
  collision.bounds = B;
  const ARENA = { x: 0, z: -80, r: 20 };
  const box = (x0, z0, x1, z1) => { collision.addBox((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2); blocks.push([x0, z0, x1, z1]); };
  const circle = (x, z, rr) => { collision.addCircle(x, z, rr); blocks.push([x - rr, z - rr, x + rr, z + rr]); };

  scene.background = new THREE.Color(0x0a0610);
  scene.fog = new THREE.FogExp2(0x1a1018, 0.0075);
  const hemi = new THREE.HemisphereLight(0xb8d8e0, 0x4a2028, 2.4);
  const ambient = new THREE.AmbientLight(0x5a4858, 1.9);
  const key = new THREE.DirectionalLight(0xffb0c0, 1.3);
  key.position.set(0, 60, -50);
  key.castShadow = quality.shadows;
  if (quality.shadows) {
    key.shadow.mapSize.set(2048, 2048);
    const c = key.shadow.camera;
    c.left = -30; c.right = 30; c.top = 30; c.bottom = -30; c.near = 10; c.far = 160;
    key.shadow.bias = -0.0008; key.shadow.normalBias = 0.04;
  }
  group.add(hemi, ambient, key, key.target);

  const pt = plateTexture(21); pt.repeat.set(10, 22);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 220), new THREE.MeshStandardMaterial({ map: pt, color: 0xc8c0c4, roughness: 0.6, metalness: 0.35, emissive: 0x30ffc8, emissiveMap: pt, emissiveIntensity: 0.12 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, -20); ground.receiveShadow = true; group.add(ground);

  const iron = new THREE.MeshStandardMaterial({ color: 0x2e2a2e, metalness: 0.6, roughness: 0.5 });
  const scrap = new THREE.MeshStandardMaterial({ color: 0x4a3a34, metalness: 0.4, roughness: 0.7 });
  const flesh = new THREE.MeshStandardMaterial({ color: 0x5a2a30, roughness: 0.7, emissive: 0x200808, emissiveIntensity: 0.6 });
  const soulMat = new THREE.MeshStandardMaterial({ color: 0x203040, emissive: 0x8ac8ff, emissiveIntensity: 1.6, transparent: true, opacity: 0.9 });
  const pearl = new THREE.MeshStandardMaterial({ color: 0xb0b2be, metalness: 0.4, roughness: 0.3 });
  const glow = new THREE.MeshStandardMaterial({ color: 0x062420, emissive: 0x30ffc8, emissiveIntensity: 1.6 });

  // ---------------- 要塞外牆：靈魂容器（努阿珍珠白的圓筒，裡面透著藍光）與廢鐵疊成的牆
  const wallRun = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(len / 2.6), a = Math.atan2(x1 - x0, z1 - z0);
    const cans = [], glass = [], junk = [];
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n, x = x0 + (x1 - x0) * k, z = z0 + (z1 - z0) * k;
      for (let l = 0; l < 3; l++) {
        if (r() < 0.25) { junk.push(T(G.box(2.4, 1.6, 2), [x, 0.8 + l * 1.7, z], [r() * 0.2, a + r() * 0.4, r() * 0.2])); continue; }
        cans.push(T(G.cyl(0.9, 0.9, 1.6, 10), [x, 0.8 + l * 1.7, z], [0, a, Math.PI / 2 * (l % 2)]));
        glass.push(T(G.cyl(0.6, 0.6, 1.64, 10), [x, 0.8 + l * 1.7, z], [0, a, Math.PI / 2 * (l % 2)]));
      }
    }
    const g = new THREE.Group();
    g.add(new THREE.Mesh(merge(cans), pearl), new THREE.Mesh(merge(glass), soulMat));
    if (junk.length) g.add(new THREE.Mesh(merge(junk), scrap));
    g.userData.occluder = true; occluders.push(g); group.add(g);
    box(Math.min(x0, x1) - 1.1, Math.min(z0, z1) - 1.1, Math.max(x0, x1) + 1.1, Math.max(z0, z1) + 1.1);
  };
  wallRun(-38, 66, -38, -104); wallRun(38, 66, 38, -104);
  wallRun(-38, 40, -7, 40); wallRun(7, 40, 38, 40);
  // 破碎的外門
  group.add(new THREE.Mesh(merge([T(G.box(2.4, 9, 2.4), [-6.5, 4.5, 40]), T(G.box(2.4, 9, 2.4), [6.5, 4.5, 40]), T(G.box(4, 1.2, 2), [-4, 9.4, 40], [0, 0, 0.3]), T(G.box(5, 0.5, 3.6), [3, 0.25, 36], [0.2, 0.5, 0.1])]), iron));
  box(-7.8, 38.8, -5.2, 41.2); box(5.2, 38.8, 7.8, 41.2);
  // ---------------- 外庭：廢鐵路障
  for (let i = 0; i < 10; i++) {
    const x = (r() - 0.5) * 60, z = 4 + r() * 32;
    if (Math.abs(x) < 6) continue;
    const m = new THREE.Mesh(merge([T(G.box(3 + r() * 2, 1.4, 1.2), [0, 0.7, 0]), T(G.box(0.3, 2.4, 0.3), [1, 1.2, 0.6], [0.3, 0, 0.4]), T(G.box(0.3, 2.2, 0.3), [-1.2, 1.1, -0.5], [-0.4, 0, -0.2])]), scrap);
    m.position.set(x, 0, z); m.rotation.y = r() * 3; m.castShadow = true; group.add(m);
    circle(x, z, 1.8);
  }
  // ---------------- 血肉管線：從核心廣場延伸到王座之門
  const conduits = [];
  for (const [x0, z0] of [[-18, -18], [18, -18], [0, -34]]) {
    const x1 = 0, z1 = -100;
    const n = 14;
    for (let i = 0; i < n; i++) {
      const k = i / n, k2 = (i + 1) / n;
      const ax = x0 + (x1 - x0) * k + Math.sin(k * 9) * 1.5, az = z0 + (z1 - z0) * k;
      const bx = x0 + (x1 - x0) * k2 + Math.sin(k2 * 9) * 1.5, bz = z0 + (z1 - z0) * k2;
      const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
      conduits.push(T(G.cyl(0.35, 0.35, L, 8), [(ax + bx) / 2, 0.3, (az + bz) / 2], [Math.PI / 2, Math.atan2(dx, dz), 0]));
    }
  }
  const conduitMesh = new THREE.Mesh(merge(conduits), flesh); group.add(conduitMesh);
  // ---------------- 靈魂庫：一圈破損的努阿珍珠白拱門
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (0.1 + 0.8 * (i / 6)), x = Math.cos(a) * 30, z = -55 + Math.sin(a) * -4;
    group.add(new THREE.Mesh(merge([T(G.box(1, 7, 1), [x, 3.5, z]), T(G.box(1, 1, 3), [x, 7, z - 1])]), pearl));
    circle(x, z, 0.8);
  }
  // ---------------- 親衛廣場與王座之門
  {
    const plaza = new THREE.Mesh(new THREE.CircleGeometry(ARENA.r + 2, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x4a3a40, metalness: 0.5, roughness: 0.4 }));
    plaza.position.set(ARENA.x, 0.03, ARENA.z); plaza.receiveShadow = true; group.add(plaza);
    group.add(new THREE.Mesh(T(G.torus(ARENA.r, 0.1, 4, 96), [ARENA.x, 0.05, ARENA.z], [Math.PI / 2, 0, 0]), glow));
    const gate = new THREE.Group();
    gate.add(new THREE.Mesh(merge([T(G.box(5, 26, 5), [-14, 13, 0]), T(G.box(5, 26, 5), [14, 13, 0]), T(G.box(34, 5, 5), [0, 26, 0]), T(G.cone(3, 8, 6), [-14, 30, 0]), T(G.cone(3, 8, 6), [14, 30, 0]), T(G.cone(4, 12, 6), [0, 34, 0])]), iron));
    gate.add(new THREE.Mesh(T(G.box(23, 23, 0.6), [0, 11.5, 0.4]), new THREE.MeshStandardMaterial({ color: 0x1a1214, metalness: 0.7, roughness: 0.3 })));
    gate.add(new THREE.Mesh(merge([T(G.box(0.4, 22, 0.1), [0, 11.5, 0.8]), T(G.torus(4, 0.25, 6, 32), [0, 12, 0.8])]), glow));
    gate.position.set(0, 0, -104); group.add(gate);
    box(-17, -107, 17, -101);
    // 王座（大門後方的剪影）
    group.add(new THREE.Mesh(merge([T(G.box(10, 30, 6), [0, 15, -112]), T(G.cone(6, 16, 4), [0, 38, -112])]), iron));
  }
  // 天上的鏡像裂縫
  const mrift = new THREE.Mesh(new THREE.PlaneGeometry(200, 100), new THREE.MeshBasicMaterial({ map: mirrorRiftTexture(), transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }));
  mrift.position.set(0, 80, -190); mrift.rotation.x = 0.3; group.add(mrift);
  const riftGlow = new THREE.PointLight(0xff3050, 26, 160, 1.2); riftGlow.position.set(0, 40, -120); group.add(riftGlow);

  const lights = [];
  const addLight = (x, y, z, c, i, d) => { const l = new THREE.PointLight(c, i, d, 1.6); l.position.set(x, y, z); group.add(l); lights.push({ l, base: i, ph: r() * 6 }); };
  addLight(0, 6, 52, 0x8ac8ff, 10, 26); addLight(-20, 5, 20, 0x30ffc8, 8, 24); addLight(20, 5, 20, 0x30ffc8, 8, 24); addLight(0, 8, -56, 0x8ac8ff, 12, 30); addLight(0, 10, -80, 0xff6070, 12, 36);

  let fxT = 0;
  const baseAmb = ambient.intensity, baseHemi = hemi.intensity, baseKey = key.intensity;
  const isBlocked = (x, z) => { for (const b of blocks) if (x > b[0] - 1 && x < b[2] + 1 && z > b[1] - 1 && z < b[3] + 1) return true; return false; };
  return {
    id: 'emperorFortress',
    group, occluders,
    start: { x: 0, z: 58 },
    arena: ARENA,
    bossArea: { x: ARENA.x, z: ARENA.z, r: 18 },
    minimapBounds: B,
    mapBlocks: blocks,
    landmarks: [{ x: 0, z: 52, label: '外門' }, { x: 0, z: 20, label: '外庭' }, { x: 0, z: -20, label: '核心廣場' }, { x: 0, z: -55, label: '靈魂庫' }, { x: 0, z: -84, label: '王座之門' }],
    isBlocked,
    activateAnchor() {
      // 外門內側唯一的維度節點：插下努阿錨標
      const b = new THREE.Group();
      b.add(new THREE.Mesh(merge([T(G.cyl(0.25, 0.5, 3.4, 8), [0, 1.7, 0]), T(G.oct(0.5), [0, 3.9, 0])]), pearl));
      b.add(new THREE.Mesh(T(G.torus(0.9, 0.05, 4, 32), [0, 3.9, 0], [Math.PI / 2, 0, 0]), new THREE.MeshStandardMaterial({ color: 0x403010, emissive: 0xffdc90, emissiveIntensity: 2 })));
      const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.8, 40, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffdc90, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      pil.position.y = 20; b.add(pil);
      const l = new THREE.PointLight(0xffdc90, 10, 18, 1.6); l.position.y = 4; b.add(l);
      b.position.set(0, 0, 48); group.add(b);
    },
    update(dt, ctx, time) {
      const p = ctx.player.pos;
      key.position.set(p.x, 60, p.z - 50);
      key.target.position.set(p.x, 0, p.z);
      for (const l of lights) l.l.intensity = l.base * (0.88 + Math.sin(time * 1.7 + l.ph) * 0.12);
      riftGlow.intensity = 26 + Math.sin(time * 0.9) * 8;
      conduitMesh.material.emissiveIntensity = 0.5 + Math.max(0, Math.sin(time * 2.4)) * 0.6;
      soulMat.emissiveIntensity = 1.4 + Math.sin(time * 1.3) * 0.3;
      fxT -= dt;
      if (fxT <= 0) {
        fxT = 0.06;
        ctx.particles.emit({ x: p.x + (Math.random() - 0.5) * 30, y: 0.3 + Math.random() * 4, z: p.z + (Math.random() - 0.5) * 30, count: 1, speed: 0.15, up: 0.7, color: Math.random() < 0.5 ? 0x8ac8ff : 0xff4060, size: 0.15, life: 2.5, drag: 0 });
      }
      const dk = ctx.skills ? ctx.skills.darken : 0;
      ambient.intensity = baseAmb * (1 - dk * 0.7); hemi.intensity = baseHemi * (1 - dk * 0.7); key.intensity = baseKey * (1 - dk * 0.6);
    },
    setShadows(on) { key.castShadow = on; },
    dispose() { scene.remove(group); },
  };
}
