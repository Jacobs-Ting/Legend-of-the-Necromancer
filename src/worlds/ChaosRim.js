// 第二十章：墜入混沌——混沌界外緣。主宇宙與平行宇宙之間的過渡地帶：
// 地面是暗紅色、布滿青綠色脈絡的血肉岩，天空是緩緩旋轉的青紫色漩渦，遠方漂浮著破碎的大陸。
// 由南往北：裂隙出口（起點）→ 燒毀的怨魔聚落（第一個維度節點）→ 裂谷（第二個節點）
// → 高地（第三個節點）→ 吞界巨獸的巢穴（Boss 戰場）。
// 空中漂浮著鏡面般的碎片——次元波動的徵兆。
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
/** 血肉岩：暗紅底色、青綠色的脈絡 */
function fleshRockTexture(seed) {
  const r = rng(seed);
  return canvasTex(512, 512, (g, S) => {
    g.fillStyle = '#4a2a30'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 7000; i++) { const v = r(); g.fillStyle = `rgba(${70 + v * 40},${34 + v * 20},${40 + v * 20},${0.4 * r()})`; g.fillRect(r() * S, r() * S, 2 + r() * 6, 2 + r() * 5); }
    for (let i = 0; i < 18; i++) { const x = r() * S, y = r() * S, rr = 20 + r() * 50; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(20,8,12,0.55)'); gr.addColorStop(1, 'rgba(20,8,12,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    g.lineCap = 'round';
    for (let k = 0; k < 16; k++) {
      let x = r() * S, y = r() * S; g.strokeStyle = `rgba(48,255,200,${0.25 + r() * 0.3})`; g.lineWidth = 1 + r() * 2; g.beginPath(); g.moveTo(x, y);
      for (let j = 0; j < 9; j++) { x += (r() - 0.5) * 60; y += (r() - 0.5) * 60; g.lineTo(x, y); }
      g.stroke();
    }
  });
}
function skyTexture() {
  return canvasTex(1024, 512, (g, W, H) => {
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#0a1a24'); gr.addColorStop(0.45, '#2a1a3a'); gr.addColorStop(1, '#0a0a12'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    const r = rng(20);
    for (let i = 0; i < 60; i++) { const x = r() * W, y = r() * H * 0.6, rr = 40 + r() * 140; const c = r() < 0.5 ? '48,255,200' : '160,80,255'; const q = g.createRadialGradient(x, y, 0, x, y, rr); q.addColorStop(0, `rgba(${c},0.14)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(220,240,255,${r() * 0.7})`; g.fillRect(r() * W, r() * H * 0.7, 1.5, 1.5); }
  });
}

export function buildChaosRim(scene, collision, quality) {
  const group = new THREE.Group();
  scene.add(group);
  const occluders = [];
  const blocks = [];
  const r = rng(202020);
  const B = { minX: -44, maxX: 44, minZ: -110, maxZ: 70 };
  collision.bounds = B;
  const ARENA = { x: 0, z: -86, r: 22 };
  const box = (x0, z0, x1, z1) => { collision.addBox((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2); blocks.push([x0, z0, x1, z1]); };
  const circle = (x, z, rr) => { collision.addCircle(x, z, rr); blocks.push([x - rr, z - rr, x + rr, z + rr]); };

  scene.background = new THREE.Color(0x0a0812);
  scene.fog = new THREE.FogExp2(0x1a1424, 0.008);
  const hemi = new THREE.HemisphereLight(0x9ae8e0, 0x4a2030, 2.4);
  const ambient = new THREE.AmbientLight(0x5a4060, 1.8);
  const key = new THREE.DirectionalLight(0xc8a0ff, 1.5);
  key.position.set(-20, 60, 10);
  key.castShadow = quality.shadows;
  if (quality.shadows) {
    key.shadow.mapSize.set(2048, 2048);
    const c = key.shadow.camera;
    c.left = -30; c.right = 30; c.top = 30; c.bottom = -30; c.near = 10; c.far = 160;
    key.shadow.bias = -0.0008; key.shadow.normalBias = 0.04;
  }
  group.add(hemi, ambient, key, key.target);

  // 天空漩渦
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, fog: false, depthWrite: false }));
  group.add(sky);
  // 遠方漂浮的破碎大陸
  const floats = [];
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x3a2228, roughness: 0.9 });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + r(), d = 120 + r() * 80;
    const m = new THREE.Mesh(merge([T(G.cone(8 + r() * 10, 16 + r() * 12, 7), [0, -8, 0], [Math.PI, 0, 0]), T(G.cyl(9 + r() * 8, 9, 2, 7), [0, 0, 0])]), rockMat);
    m.position.set(Math.cos(a) * d, 20 + r() * 50, Math.sin(a) * d - 30); group.add(m);
    floats.push({ m, y: m.position.y, ph: r() * 6 });
  }

  // ---------------- 地面
  const ft = fleshRockTexture(20); ft.repeat.set(10, 18);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(130, 240), new THREE.MeshStandardMaterial({ map: ft, color: 0xd0b8c0, roughness: 0.85, emissive: 0x30ffc8, emissiveMap: ft, emissiveIntensity: 0.25 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, -20); ground.receiveShadow = true; group.add(ground);

  const hide = new THREE.MeshStandardMaterial({ color: 0x6a4434, roughness: 0.9, side: THREE.DoubleSide });
  const boneMat = new THREE.MeshStandardMaterial({ color: 0xc8bca0, roughness: 0.8 });
  const charred = new THREE.MeshStandardMaterial({ color: 0x1a1210, roughness: 1 });
  const glow = new THREE.MeshStandardMaterial({ color: 0x062420, emissive: 0x30ffc8, emissiveIntensity: 1.8 });
  const rock = new THREE.MeshStandardMaterial({ color: 0x4a2a2e, roughness: 0.9 });

  // ---------------- 裂隙出口（起點後方）
  {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(T(G.torus(4.5, 0.5, 8, 32), [0, 5, 0]), glow));
    g.add(new THREE.Mesh(new THREE.CircleGeometry(4.2, 32), new THREE.MeshBasicMaterial({ color: 0x0a2a24, transparent: true, opacity: 0.85, side: THREE.DoubleSide })).translateY(5));
    g.position.set(0, 0, 67); group.add(g);
    box(-5, 66, 5, 68);
  }
  // ---------------- 燒毀的怨魔聚落（z 10～50）
  const hut = (x, z, s, burnt) => {
    const g = new THREE.Group();
    const ribs = [];
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; ribs.push(T(G.cyl(0.08, 0.1, 3.6, 5), [Math.cos(a) * 1.4, 1.5, Math.sin(a) * 1.4], [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5])); }
    g.add(new THREE.Mesh(merge(ribs), burnt ? charred : boneMat));
    if (!burnt) g.add(new THREE.Mesh(T(G.cone(2, 2.8, 6, true), [0, 1.6, 0]), hide));
    else g.add(new THREE.Mesh(merge([T(G.box(1.6, 0.05, 1.2), [0.5, 0.05, 0.3], [0, 0.5, 0]), T(G.box(1.2, 0.05, 1), [-0.6, 0.05, -0.4], [0, -0.3, 0])]), hide));
    g.position.set(x, 0, z); g.scale.setScalar(s); group.add(g);
    circle(x, z, 1.6 * s);
  };
  const huts = [[-20, 40, 1.1, true], [-12, 46, 0.9, false], [16, 42, 1.2, true], [24, 34, 1, true], [-26, 22, 1.2, false], [22, 18, 1, true], [8, 30, 0.8, true], [-4, 38, 0.9, true]];
  for (const h of huts) hut(...h);
  // 冷掉的營火與翻倒的鍋
  for (const [x, z] of [[-6, 28], [12, 36]]) {
    group.add(new THREE.Mesh(merge([...Array.from({ length: 8 }, (_, i) => T(G.box(0.3, 0.25, 0.4), [Math.cos(i) * 0.8, 0.12, Math.sin(i) * 0.8])), T(G.cyl(0.5, 0.35, 0.5, 10, true), [1.4, 0.25, 0.2], [1.5, 0, 0.3])]), charred).translateX(x).translateZ(z));
  }
  // 被推倒的部族圖騰
  group.add(new THREE.Mesh(merge([T(G.cyl(0.4, 0.5, 6, 8), [0, 0.5, 0], [0, 0, Math.PI / 2 - 0.1]), T(G.sphere(0.7, 10, 8), [3.2, 0.7, 0])]), boneMat).translateX(-4).translateZ(14));
  box(-7.5, 13.2, -0.2, 14.8);
  // ---------------- 裂谷（z -30～10）：兩側是發光的深淵（不可通行）
  const chasm = (x0, z0, x1, z1) => {
    const m = new THREE.Mesh(G.box(x1 - x0, 0.1, z1 - z0), new THREE.MeshBasicMaterial({ color: 0x041410 }));
    m.position.set((x0 + x1) / 2, 0.03, (z0 + z1) / 2); group.add(m);
    const e = new THREE.Mesh(merge([T(G.box(x1 - x0, 0.06, 0.25), [(x0 + x1) / 2, 0.06, z0]), T(G.box(x1 - x0, 0.06, 0.25), [(x0 + x1) / 2, 0.06, z1]), T(G.box(0.25, 0.06, z1 - z0), [x0, 0.06, (z0 + z1) / 2]), T(G.box(0.25, 0.06, z1 - z0), [x1, 0.06, (z0 + z1) / 2])]), glow);
    group.add(e);
    box(x0, z0, x1, z1);
  };
  chasm(-44, -24, -26, 2); chasm(26, -36, 44, -6); chasm(-6, -6, 4, 0); chasm(-30, -62, -18, -40);
  // 岩柱
  for (let i = 0; i < 16; i++) {
    const x = (r() - 0.5) * 76, z = -70 + r() * 120;
    if (Math.abs(x) < 8 || (x - ARENA.x) ** 2 + (z - ARENA.z) ** 2 < 600) continue;
    const h = 3 + r() * 6;
    const m = new THREE.Mesh(merge([T(G.cone(1.2 + r(), h, 6), [0, h / 2, 0]), T(G.cone(0.6, h * 0.6, 5), [0.8, h * 0.3, 0.4], [0, 0, -0.3])]), rock);
    m.position.set(x, 0, z); m.castShadow = true; group.add(m);
    circle(x, z, 1.3);
  }
  // ---------------- 吞界巨獸的巢穴
  {
    const nest = new THREE.Mesh(new THREE.RingGeometry(ARENA.r - 1, ARENA.r + 3, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2a1416, roughness: 1 }));
    nest.position.set(ARENA.x, 0.04, ARENA.z); group.add(nest);
    const bones = [];
    for (let i = 0; i < 26; i++) { const a = r() * Math.PI * 2, d = ARENA.r - 1 + r() * 3; bones.push(T(G.cyl(0.12, 0.16, 2 + r() * 3, 5), [ARENA.x + Math.cos(a) * d, 0.3, ARENA.z + Math.sin(a) * d], [Math.PI / 2 * r(), a, r()])); }
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; bones.push(T(G.cone(0.4, 5, 6), [ARENA.x + Math.cos(a) * (ARENA.r + 2), 2, ARENA.z + Math.sin(a) * (ARENA.r + 2)], [Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4])); }
    group.add(new THREE.Mesh(merge(bones), boneMat));
  }
  // ---------------- 鏡面碎片（次元波動的徵兆）
  const shardMat = new THREE.MeshStandardMaterial({ color: 0xd8e8ff, metalness: 1, roughness: 0.05, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
  const shards = [];
  for (let i = 0; i < 24; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.6 + r() * 1.4, 1 + r() * 2.4), shardMat);
    m.position.set((r() - 0.5) * 80, 3 + r() * 10, -100 + r() * 160);
    m.rotation.set(r() * 3, r() * 3, r() * 3);
    group.add(m); shards.push({ m, y: m.position.y, ph: r() * 6, sp: 0.2 + r() * 0.4 });
  }

  // ---------------- 維度節點：瑟蕾娜要插上努阿人給她的錨標，才能在混沌界站穩
  const anchorSpots = [{ x: -14, z: 28, name: '聚落節點' }, { x: 14, z: -16, name: '裂谷節點' }, { x: -8, z: -50, name: '高地節點' }];
  const anchors = anchorSpots.map((a) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(merge(Array.from({ length: 6 }, (_, i) => { const ang = (i / 6) * Math.PI * 2; return T(G.box(0.6, 0.4 + (i % 2) * 0.3, 1), [Math.cos(ang) * 2.2, 0.2, Math.sin(ang) * 2.2], [0, ang, 0]); })), rock));
    // 未啟動：一根黯淡的石針；啟動後：努阿錨標升起金色光柱
    const pin = new THREE.Mesh(T(G.cone(0.4, 2.4, 6), [0, 1.2, 0]), new THREE.MeshStandardMaterial({ color: 0x2a3a38, roughness: 0.7 }));
    g.add(pin);
    const beacon = new THREE.Group();
    const gold = new THREE.MeshStandardMaterial({ color: 0x403010, emissive: 0xffdc90, emissiveIntensity: 2 });
    beacon.add(new THREE.Mesh(merge([T(G.cyl(0.25, 0.5, 3.4, 8), [0, 1.7, 0]), T(G.oct(0.5), [0, 3.9, 0])]), new THREE.MeshStandardMaterial({ color: 0xd0d2de, metalness: 0.4, roughness: 0.3 })));
    beacon.add(new THREE.Mesh(T(G.torus(0.9, 0.05, 4, 32), [0, 3.9, 0], [Math.PI / 2, 0, 0]), gold));
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.8, 40, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffdc90, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    pillar.position.y = 20; beacon.add(pillar);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(9, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffdc90, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beacon.add(dome);
    const light = new THREE.PointLight(0xffdc90, 10, 18, 1.6); light.position.y = 4; beacon.add(light);
    beacon.visible = false;
    g.add(beacon);
    g.position.set(a.x, 0, a.z); group.add(g);
    circle(a.x, a.z, 0.6);
    return { ...a, pin, beacon, ring: beacon.children[1], on: false };
  });

  let fxT = 0;
  const baseAmb = ambient.intensity, baseHemi = hemi.intensity, baseKey = key.intensity;
  const isBlocked = (x, z) => { for (const b of blocks) if (x > b[0] - 1 && x < b[2] + 1 && z > b[1] - 1 && z < b[3] + 1) return true; return false; };
  return {
    id: 'chaosRim',
    group, occluders,
    start: { x: 0, z: 58 },
    arena: ARENA,
    bossArea: { x: ARENA.x, z: ARENA.z, r: 20 },
    minimapBounds: B,
    mapBlocks: blocks,
    landmarks: [{ x: 0, z: 60, label: '裂隙出口' }, { x: 0, z: 34, label: '燒毀的聚落' }, { x: 0, z: -14, label: '裂谷' }, { x: 0, z: -50, label: '高地' }, { x: 0, z: -86, label: '巨獸巢穴' }],
    anchorSpots,
    isBlocked,
    /** 啟動維度錨標 */
    activateAnchor(i) { const a = anchors[i]; if (!a || a.on) return; a.on = true; a.pin.visible = false; a.beacon.visible = true; a.beacon.scale.setScalar(0.01); a.growT = 0; },
    update(dt, ctx, time) {
      const p = ctx.player.pos;
      key.position.set(p.x - 20, 60, p.z + 10);
      key.target.position.set(p.x, 0, p.z);
      sky.rotation.y += dt * 0.01;
      for (const f of floats) f.m.position.y = f.y + Math.sin(time * 0.2 + f.ph) * 3;
      for (const s of shards) { s.m.position.y = s.y + Math.sin(time * s.sp + s.ph) * 1.2; s.m.rotation.y += dt * s.sp * 0.5; }
      for (const a of anchors) {
        if (!a.on) continue;
        if (a.growT < 1) { a.growT = Math.min(1, a.growT + dt * 1.5); a.beacon.scale.setScalar(0.01 + a.growT * 0.99); }
        a.ring.rotation.z += dt * 0.8;
        a.ring.position.y = 3.9 + Math.sin(time * 1.6) * 0.15;
      }
      fxT -= dt;
      if (fxT <= 0) {
        fxT = 0.06;
        ctx.particles.emit({ x: p.x + (Math.random() - 0.5) * 32, y: 0.2 + Math.random() * 3, z: p.z + (Math.random() - 0.5) * 32, count: 1, speed: 0.15, up: 0.8, color: Math.random() < 0.6 ? 0x30ffc8 : 0xa060ff, size: 0.15, life: 2.5, drag: 0 });
        for (const a of anchors) if (a.on && Math.random() < 0.3) ctx.particles.emit({ x: a.x + (Math.random() - 0.5) * 12, y: 0.3, z: a.z + (Math.random() - 0.5) * 12, count: 1, speed: 0.1, up: 1.2, color: 0xffdc90, size: 0.2, life: 1.4, drag: 0 });
      }
      const dk = ctx.skills ? ctx.skills.darken : 0;
      ambient.intensity = baseAmb * (1 - dk * 0.7); hemi.intensity = baseHemi * (1 - dk * 0.7); key.intensity = baseKey * (1 - dk * 0.6);
    },
    setShadows(on) { key.castShadow = on; },
    dispose() { scene.remove(group); },
  };
}
