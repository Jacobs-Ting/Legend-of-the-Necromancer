// 第三章：墮落大教堂 — 中殿與側廊、成排哥德式石柱與尖拱、彩繪玻璃與光束、破碎長椅、
// 十字翼廊、後殿破碎祭壇、黑暗聖像、燭光（屋頂已崩塌，可見夜空）
import * as THREE from 'three';
import { GothicBuildingFactory as GB, envMaterials } from '../models/GothicBuildingFactory.js';
import { softDotTexture, stoneTexture, stainedGlassTexture } from '../models/Materials.js';
import { G, T, merge } from '../models/geo.js';

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function marbleTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const n = 4, s = 256 / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const dark = (i + j) % 2;
    g.fillStyle = dark ? '#26222c' : '#8a8494';
    g.fillRect(i * s, j * s, s, s);
    for (let k = 0; k < 30; k++) {
      g.strokeStyle = dark ? 'rgba(90,80,110,0.25)' : 'rgba(60,56,70,0.22)';
      g.beginPath();
      let x = i * s + Math.random() * s, y = j * s + Math.random() * s;
      g.moveTo(x, y);
      for (let q = 0; q < 3; q++) { x += (Math.random() - 0.5) * 30; y += (Math.random() - 0.5) * 30; g.lineTo(x, y); }
      g.stroke();
    }
  }
  g.strokeStyle = 'rgba(10,8,14,0.8)'; g.lineWidth = 2;
  for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, 256); g.stroke(); g.beginPath(); g.moveTo(0, i * s); g.lineTo(256, i * s); g.stroke(); }
  // 裂痕與污漬
  for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(20,14,24,${Math.random() * 0.25})`; g.beginPath(); g.arc(Math.random() * 256, Math.random() * 256, 4 + Math.random() * 20, 0, Math.PI * 2); g.fill(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

function shaftTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 256);
  const h = g.createLinearGradient(0, 0, 64, 0);
  h.addColorStop(0, 'rgba(0,0,0,1)'); h.addColorStop(0.5, 'rgba(0,0,0,0)'); h.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = h; g.fillRect(0, 0, 64, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildCathedral(scene, collision, quality) {
  const M = envMaterials();
  const group = new THREE.Group();
  scene.add(group);
  const occluders = [];
  const r = rng(90917);
  const B = { minX: -30, maxX: 30, minZ: -78, maxZ: 58 };
  collision.bounds = B;
  const WALL_H = 20;

  // ---------------- 光照：紫藍夜色、燭光
  scene.background = new THREE.Color(0x0a0814);
  scene.fog = new THREE.FogExp2(0x15111f, 0.011);
  const hemi = new THREE.HemisphereLight(0xa8a0d8, 0x30283a, 1.55);
  const ambient = new THREE.AmbientLight(0x4a4268, 1.15);
  const moon = new THREE.DirectionalLight(0xc8c8ff, 2.2);
  moon.position.set(30, 60, 10);
  moon.castShadow = quality.shadows;
  if (quality.shadows) {
    moon.shadow.mapSize.set(2048, 2048);
    const c = moon.shadow.camera;
    c.left = -30; c.right = 30; c.top = 30; c.bottom = -30; c.near = 10; c.far = 160;
    moon.shadow.bias = -0.0008; moon.shadow.normalBias = 0.04;
  }
  group.add(hemi, ambient, moon, moon.target);

  // ---------------- 大理石棋盤地板
  const mt = marbleTexture();
  mt.repeat.set(10, 22);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(64, 140), new THREE.MeshStandardMaterial({ map: mt, color: 0xb0aac0, roughness: 0.35, metalness: 0.1 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -10); floor.receiveShadow = true;
  group.add(floor);
  // 中殿紅毯（破損）
  const carpet = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 96), new THREE.MeshStandardMaterial({ color: 0x4a0c18, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1 }));
  carpet.rotation.x = -Math.PI / 2; carpet.position.set(0, 0.02, 4); group.add(carpet);
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x0e0c14, roughness: 1 }));
  outside.rotation.x = -Math.PI / 2; outside.position.y = -0.05; group.add(outside);

  // ---------------- 外牆（含尖拱彩繪玻璃窗）
  const stone = M.stone;
  const glassTex = stainedGlassTexture(17);
  const glassMat = new THREE.MeshStandardMaterial({ map: glassTex, emissive: 0xffffff, emissiveMap: glassTex, emissiveIntensity: 1.3, roughness: 0.4, side: THREE.DoubleSide });
  const lancetShape = (w, h) => {
    const s = new THREE.Shape(); const hs = h - 0.866 * w;
    s.moveTo(-w / 2, 0); s.lineTo(-w / 2, hs); s.absarc(w / 2, hs, w, Math.PI, (2 * Math.PI) / 3, true); s.absarc(-w / 2, hs, w, Math.PI / 3, 0, true); s.lineTo(w / 2, 0); s.lineTo(-w / 2, 0);
    return s;
  };
  const windowGeo = T(G.extrude(lancetShape(2.6, 9), 0.15), [0, 0, -0.075]);
  const wallSeg = (x, z, len, rotY, windows = true, h = WALL_H) => {
    const g = new THREE.Group();
    const wm = new THREE.Mesh(G.box(len, h, 1.4), stone);
    wm.position.y = h / 2;
    g.add(wm);
    // 扶壁柱
    for (let i = -1; i <= 1; i += 2) { const b = new THREE.Mesh(G.box(1.6, h + 1, 2.2), M.darkStone); b.position.set((i * len) / 2, (h + 1) / 2, 0); g.add(b); }
    if (windows) {
      const n = Math.max(1, Math.floor(len / 7));
      for (let i = 0; i < n; i++) {
        const w = new THREE.Mesh(windowGeo, glassMat);
        w.position.set(-len / 2 + (len / n) * (i + 0.5) - 0, 4.5, 0.72);
        g.add(w);
      }
    }
    // 牆頂鋸齒（城垛）
    const crest = [];
    for (let i = 0; i < len / 2; i++) crest.push(T(G.box(0.9, 1.0, 1.4), [-len / 2 + 1 + i * 2, h + 0.5, 0]));
    if (crest.length) g.add(new THREE.Mesh(merge(crest), M.darkStone));
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    g.userData.occluder = true;
    group.add(g);
    occluders.push(g);
    return g;
  };
  // 側牆：中殿段（z 58 → -30）
  for (let z = 52; z > -30; z -= 14) {
    wallSeg(-31, z - 7, 14, Math.PI / 2);
    wallSeg(31, z - 7, 14, -Math.PI / 2);
  }
  collision.addBox(-31, 14, 0.8, 46); collision.addBox(31, 14, 0.8, 46);
  // 翼廊端牆
  wallSeg(-31, -39, 18, Math.PI / 2); wallSeg(31, -39, 18, -Math.PI / 2);
  collision.addBox(-31, -39, 0.8, 9); collision.addBox(31, -39, 0.8, 9);
  // 後殿：多邊形半圓牆
  const apseC = { x: 0, z: -50 }, apseR = 28;
  for (let i = 0; i < 7; i++) {
    const a0 = Math.PI + (i / 7) * Math.PI, a1 = Math.PI + ((i + 1) / 7) * Math.PI, am = (a0 + a1) / 2;
    const x = apseC.x + Math.cos(am) * apseR, z = apseC.z + Math.sin(am) * apseR;
    const len = 2 * apseR * Math.sin((a1 - a0) / 2) + 0.8;
    wallSeg(x, z, len, -am - Math.PI / 2, true, WALL_H + 2);
    collision.addCircle(x, z, 2.4);
  }
  // 南側正面：大門（中央開口），較矮以免擋住視角
  wallSeg(-17, 58, 26, Math.PI, false, 9);
  wallSeg(17, 58, 26, Math.PI, false, 9);
  collision.addBox(-17, 58, 13, 0.8); collision.addBox(17, 58, 13, 0.8);
  const doorL = new THREE.Mesh(G.box(3.6, 8, 0.3), M.wood); doorL.position.set(-5.4, 4, 56.6); doorL.rotation.y = -1.2; group.add(doorL);
  const doorR = doorL.clone(); doorR.position.x = 5.4; doorR.rotation.y = 1.2; group.add(doorR);

  // ---------------- 成排石柱與尖拱拱廊
  const pillarGeo = GB.pillarGeo(14);
  const pillars = [];
  for (let z = 48; z >= -26; z -= 8) for (const x of [-11.5, 11.5]) pillars.push([x, z]);
  for (const [x, z] of [[-11.5, -36], [11.5, -36], [-11.5, -46], [11.5, -46], [-21, -30], [21, -30], [-21, -48], [21, -48]]) pillars.push([x, z]);
  const fallen = [-11.5, 8]; // 一根倒塌的石柱
  for (const [x, z] of pillars) {
    if (x === fallen[0] && z === fallen[1]) continue;
    const holder = new THREE.Group();
    const pm = new THREE.Mesh(pillarGeo, stone);
    pm.castShadow = true;
    holder.add(pm);
    holder.position.set(x, 0, z);
    holder.userData.occluder = true;
    group.add(holder);
    occluders.push(holder);
    collision.addCircle(x, z, 1.0);
  }
  const fp = new THREE.Mesh(pillarGeo, stone);
  fp.rotation.set(0, 0, Math.PI / 2 - 0.08); fp.position.set(fallen[0] - 0.5, 0.9, fallen[1]);
  fp.rotation.y = 0.35;
  group.add(fp);
  collision.addBox(fallen[0] - 7, fallen[1] + 1.5, 6.5, 1.2);
  // 縱向尖拱（拱廊）
  const archGeo = merge([T(G.torus(4, 0.45, 6, 20, Math.PI), [0, 0, 0], [0, Math.PI / 2, 0], [1, 1.25, 1]), T(G.box(0.9, 1.4, 8.6), [0, 5.6, 0])]);
  const archZ = [];
  for (let z = 44; z >= -22; z -= 8) archZ.push(z);
  const archMesh = new THREE.InstancedMesh(archGeo, M.darkStone, archZ.length * 2);
  const tm = new THREE.Matrix4(), tq = new THREE.Quaternion(), te = new THREE.Euler(), tp = new THREE.Vector3(), ts = new THREE.Vector3(1, 1, 1);
  let ai = 0;
  for (const z of archZ) for (const x of [-11.5, 11.5]) { if (z === 12 && x === -11.5) continue; te.set(0, 0, 0); tq.setFromEuler(te); tp.set(x, 15.4, z); tm.compose(tp, tq, ts); archMesh.setMatrixAt(ai++, tm); }
  archMesh.count = ai;
  group.add(archMesh);

  // ---------------- 長椅（部分翻倒、破損）
  const pewGeo = GB.pewGeo();
  const pews = [];
  for (let z = 44; z >= 12; z -= 2.6) {
    for (const x of [-6.6, 6.6]) {
      if (r() < 0.18) continue;
      const tip = r() < 0.2;
      pews.push({ x: x + (r() - 0.5) * 0.4, z, rot: (r() - 0.5) * (tip ? 0.9 : 0.1), tilt: tip ? 1.2 : 0 });
      collision.addBox(x, z, 2.1, 0.45);
    }
  }
  const pewMesh = new THREE.InstancedMesh(pewGeo, M.wood, pews.length);
  pews.forEach((p, i) => { te.set(p.tilt, p.rot, 0); tq.setFromEuler(te); tp.set(p.x, p.tilt ? 0.2 : 0, p.z); ts.set(1, 1, 1); tm.compose(tp, tq, ts); pewMesh.setMatrixAt(i, tm); });
  pewMesh.castShadow = true;
  group.add(pewMesh);

  // ---------------- 後殿：破碎祭壇、台階、巨大十字架殘骸
  const dais = new THREE.Mesh(G.cyl(9, 9.6, 0.5, 24), M.darkStone); dais.position.set(0, 0.25, -70); group.add(dais);
  const dais2 = new THREE.Mesh(G.cyl(6, 6.4, 0.5, 24), stone); dais2.position.set(0, 0.75, -72); group.add(dais2);
  const altarStone = new THREE.Mesh(merge([T(G.box(5, 1.4, 2.2), [0, 1.7, -72]), T(G.box(5.6, 0.3, 2.6), [0.4, 2.55, -72], [0, 0.1, 0.12])]), M.tomb);
  group.add(altarStone);
  collision.addBox(0, -72, 2.8, 1.4);
  const cross = new THREE.Mesh(merge([T(G.box(0.8, 11, 0.8), [0, 7, -76]), T(G.box(4.5, 0.8, 0.8), [1.2, 10, -76], [0, 0, 0.5])]), M.darkStone);
  group.add(cross);
  // 散落瓦礫（崩塌的屋頂）
  const rubble = [];
  for (let i = 0; i < 70; i++) {
    const x = (r() - 0.5) * 56, z = 50 - r() * 126;
    if (Math.abs(x) < 4) continue;
    rubble.push(T(G.dodeca(0.3 + r() * 0.8), [x, 0.2, z], [r(), r(), r()]));
  }
  group.add(new THREE.Mesh(merge(rubble), M.darkStone));

  // ---------------- 壁龕聖像（帶兜帽的石像）
  const statueGeo = merge([G.lathe([[0.45, 0], [0.42, 0.4], [0.32, 1.9], [0.26, 2.4], [0.0, 2.4]], 8), T(G.sphere(0.28, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.6), [0, 2.5, 0], [-0.3, 0, 0]), T(G.box(1.0, 0.4, 0.8), [0, 0.2, 0])]);
  const statues = [];
  for (let z = 44; z > -26; z -= 14) for (const x of [-28.5, 28.5]) statues.push({ x, z, rot: x < 0 ? Math.PI / 2 : -Math.PI / 2 });
  const stMesh = new THREE.InstancedMesh(statueGeo, M.tomb, statues.length);
  statues.forEach((s, i) => { te.set(0, s.rot, 0); tq.setFromEuler(te); tp.set(s.x, 0, s.z); ts.set(1.3, 1.3, 1.3); tm.compose(tp, tq, ts); stMesh.setMatrixAt(i, tm); collision.addCircle(s.x, s.z, 0.8); });
  group.add(stMesh);

  // ---------------- 燭台（InstancedMesh）
  const cg = GB.candelabraGeo();
  const candles = [];
  for (let z = 50; z > -26; z -= 8) for (const x of [-9.2, 9.2]) if (r() < 0.75) candles.push([x, z + 4]);
  for (let i = 0; i < 10; i++) { const a = Math.PI + 0.25 + (i / 9) * (Math.PI - 0.5); candles.push([Math.cos(a) * 11, -66 + Math.sin(a) * 11]); }
  for (const [x, z] of [[-26, -34], [-26, -44], [26, -34], [26, -44]]) candles.push([x, z]);
  for (const key of ['base', 'flame']) {
    const im = new THREE.InstancedMesh(cg[key], key === 'base' ? M.iron : M.candle, candles.length);
    candles.forEach(([x, z], i) => { te.set(0, 0, 0); tq.setFromEuler(te); tp.set(x, 0, z); ts.set(1, 1, 1); tm.compose(tp, tq, ts); im.setMatrixAt(i, tm); });
    group.add(im);
  }
  for (const [x, z] of candles) collision.addCircle(x, z, 0.3);

  // ---------------- 彩繪玻璃光束（加法混合平面）
  const sTex = shaftTexture();
  const shafts = [];
  const shaftCols = [0xb050ff, 0x5070ff, 0xff4060, 0xffc050, 0x40c0a0];
  for (let z = 44; z > -26; z -= 14) {
    for (const sx of [-1, 1]) {
      const mat = new THREE.MeshBasicMaterial({ map: sTex, color: shaftCols[shafts.length % shaftCols.length], transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 22), mat);
      m.position.set(sx * 22, 8.5, z - 4);
      m.rotation.set(0, Math.PI / 2, sx * 0.62);
      m.renderOrder = 3;
      group.add(m);
      shafts.push({ m, base: 0.32, ph: r() * 10 });
    }
  }

  // ---------------- 光源（限制數量）
  const lights = [];
  const addLight = (x, y, z, c, i, d) => { const p = new THREE.PointLight(c, i, d, 1.5); p.position.set(x, y, z); group.add(p); lights.push({ light: p, base: i, ph: r() * 10 }); };
  addLight(0, 6, 46, 0xffa050, 30, 26);
  addLight(0, 7, 14, 0xffa050, 34, 30);
  addLight(0, 7, -36, 0xa050ff, 36, 28);
  addLight(0, 8, -66, 0xff5030, 46, 34);
  addLight(-20, 6, -2, 0xb070ff, 20, 22);
  addLight(20, 6, -2, 0xb070ff, 20, 22);

  // ---------------- 夜空中的月亮（屋頂已崩塌）
  const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(16, 32, 24), new THREE.MeshBasicMaterial({ color: 0xe8e4ff, fog: false }));
  moonMesh.position.set(60, 110, -200);
  group.add(moonMesh);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDotTexture(), color: 0x9080e0, transparent: true, opacity: 0.5, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  halo.scale.set(110, 110, 1); halo.position.copy(moonMesh.position);
  group.add(halo);

  // ---------------- 祭壇（守護事件：十字翼廊中央）
  const altar = GB.altar(); altar.position.set(0, 0, -36); group.add(altar);
  collision.addCircle(0, -36, 1.2);

  let dustT = 0;
  const baseAmb = ambient.intensity, baseHemi = hemi.intensity, baseMoon = moon.intensity;
  return {
    id: 'cathedral',
    group, occluders, altarModel: altar,
    start: { x: 0, z: 52 },
    minimapBounds: B,
    mapPaths: [[-11, 0 - 30, 11, 58], [-30, -48, 30, -30], [-14, -78, 14, -48]],
    mapBlocks: [...pillars.map(([x, z]) => [x - 0.9, z - 0.9, x + 0.9, z + 0.9]), ...pews.map((p) => [p.x - 2.1, p.z - 0.35, p.x + 2.1, p.z + 0.35])],
    landmarks: [{ x: 0, z: 54, label: '正門' }, { x: 0, z: 20, label: '中殿' }, { x: 0, z: -40, label: '十字翼廊' }, { x: 0, z: -68, label: '後殿祭壇' }],
    moon,
    update(dt, ctx, time) {
      const p = ctx.player.pos;
      moon.position.set(p.x + 30, 60, p.z + 10);
      moon.target.position.set(p.x, 0, p.z);
      for (const l of lights) l.light.intensity = l.base * (0.86 + Math.sin(time * 7 + l.ph) * 0.07 + Math.sin(time * 19 + l.ph) * 0.05);
      for (const s of shafts) s.m.material.opacity = s.base * (0.8 + Math.sin(time * 0.6 + s.ph) * 0.2);
      altar.userData.crystal.rotation.y += dt;
      dustT -= dt;
      if (dustT <= 0) {
        dustT = 0.05;
        ctx.particles.emit({ x: p.x + (Math.random() - 0.5) * 36, y: 1 + Math.random() * 10, z: p.z + (Math.random() - 0.5) * 36, count: 1, speed: 0.15, up: -0.05, color: 0xd8d0f0, size: 0.18, life: 5, drag: 0.2, colorJitter: 0.2 });
        if (Math.random() < 0.25) ctx.particles.emit({ x: (Math.random() - 0.5) * 3, y: 3, z: -72, count: 1, radius: 2, speed: 0.3, up: 1.2, color: 0xff5030, size: 0.4, life: 1.5 });
      }
      const dk = ctx.skills ? ctx.skills.darken : 0;
      ambient.intensity = baseAmb * (1 - dk * 0.7);
      hemi.intensity = baseHemi * (1 - dk * 0.7);
      moon.intensity = baseMoon * (1 - dk * 0.6);
    },
    setShadows(on) { moon.castShadow = on; },
    dispose() {
      scene.remove(group);
      group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
    },
  };
}
