// 第十六章：戒律聖堂——努阿母艦最深處，高階評議會審判之地。
// 由南往北：試煉長廊（起點；兩側是高聳的珍珠白柱列，柱間懸著金色戒律文）
// → 戒律碑廳（三座戒律碑，擊破即是通過試煉）
// → 聖所（圓形決鬥場；外圈高台上坐著評議會長老的全息投影，北端最高的座位屬於議長）。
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
/** 大理石般的地板，嵌著金色同心圓紋 */
function floorTexture() {
  const r = rng(16);
  return canvasTex(512, 512, (g, S) => {
    g.fillStyle = '#6a6c7c'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 900; i++) { const v = 96 + r() * 30; g.fillStyle = `rgba(${v},${v + 2},${v + 14},0.35)`; g.fillRect(r() * S, r() * S, 2 + r() * 10, 1 + r() * 3); }
    g.strokeStyle = 'rgba(40,40,56,0.6)'; g.lineWidth = 2;
    for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * S / 4, 0); g.lineTo(i * S / 4, S); g.stroke(); g.beginPath(); g.moveTo(0, i * S / 4); g.lineTo(S, i * S / 4); g.stroke(); }
    g.strokeStyle = 'rgba(255,214,140,0.28)'; g.lineWidth = 1.5;
    for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(S / 2, S / 2, 40 + k * 48, 0, Math.PI * 2); g.stroke(); }
  });
}
/** 決鬥場中央的戒律法陣 */
function sigilTexture() {
  return canvasTex(1024, 1024, (g, S) => {
    g.clearRect(0, 0, S, S);
    const c = S / 2;
    g.strokeStyle = 'rgba(255,220,150,0.9)';
    for (const [rr, w] of [[480, 6], [440, 2], [300, 4], [180, 2]]) { g.lineWidth = w; g.beginPath(); g.arc(c, c, rr, 0, Math.PI * 2); g.stroke(); }
    g.lineWidth = 3;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2, b = ((i + 3) / 7) * Math.PI * 2;
      g.beginPath(); g.moveTo(c + Math.cos(a) * 440, c + Math.sin(a) * 440); g.lineTo(c + Math.cos(b) * 440, c + Math.sin(b) * 440); g.stroke();
    }
    g.font = '28px serif'; g.fillStyle = 'rgba(255,220,150,0.85)';
    const glyph = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ';
    for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; g.save(); g.translate(c + Math.cos(a) * 465, c + Math.sin(a) * 465); g.rotate(a + Math.PI / 2); g.fillText(glyph[i % glyph.length], -10, 10); g.restore(); }
  });
}

export function buildPreceptSanctum(scene, collision, quality) {
  const group = new THREE.Group();
  scene.add(group);
  const occluders = [];
  const blocks = [];
  const r = rng(1616);
  const B = { minX: -30, maxX: 30, minZ: -66, maxZ: 72 };
  collision.bounds = B;
  const ARENA = { x: 0, z: -34, r: 21 };
  const box = (x0, z0, x1, z1) => { collision.addBox((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2); blocks.push([x0, z0, x1, z1]); };
  const circle = (x, z, rr) => collision.addCircle(x, z, rr);

  scene.background = new THREE.Color(0x05040c);
  scene.fog = new THREE.FogExp2(0x0e0c18, 0.009);
  const hemi = new THREE.HemisphereLight(0xe8e0f4, 0x241c2c, 1.5);
  const ambient = new THREE.AmbientLight(0x544c6c, 1.1);
  const key = new THREE.DirectionalLight(0xfff0d8, 1.5);
  key.position.set(-15, 60, 20);
  key.castShadow = quality.shadows;
  if (quality.shadows) {
    key.shadow.mapSize.set(2048, 2048);
    const c = key.shadow.camera;
    c.left = -30; c.right = 30; c.top = 30; c.bottom = -30; c.near = 10; c.far = 150;
    key.shadow.bias = -0.0008; key.shadow.normalBias = 0.04;
  }
  group.add(hemi, ambient, key, key.target);

  const pearl = new THREE.MeshStandardMaterial({ color: 0x7a7c90, roughness: 0.3, metalness: 0.4 });
  const pearlDark = new THREE.MeshStandardMaterial({ color: 0x3c3c50, roughness: 0.5, metalness: 0.35 });
  const goldGlow = new THREE.MeshStandardMaterial({ color: 0x403010, emissive: 0xffdc90, emissiveIntensity: 1.6 });
  const ft = floorTexture();
  const floorMat = (rx, rz) => { const t = ft.clone(); t.needsUpdate = true; t.repeat.set(rx, rz); return new THREE.MeshStandardMaterial({ map: t, color: 0xc0c2d0, roughness: 0.3, metalness: 0.3 }); };
  const slab = (x0, z0, x1, z1) => {
    const m = new THREE.Mesh(G.box(x1 - x0, 1, z1 - z0), floorMat((x1 - x0) / 8, (z1 - z0) / 8));
    m.position.set((x0 + x1) / 2, -0.5, (z0 + z1) / 2); m.receiveShadow = true; group.add(m);
  };
  const wall = (x0, z0, x1, z1, h = 7) => {
    const g = new THREE.Group();
    const m = new THREE.Mesh(G.box(x1 - x0, h, z1 - z0), pearl);
    m.position.set((x0 + x1) / 2, h / 2, (z0 + z1) / 2); m.castShadow = true; g.add(m);
    const sx = x1 - x0 > z1 - z0;
    g.add(new THREE.Mesh(T(G.box(sx ? x1 - x0 : z1 - z0 + 0.04, 0.06, sx ? z1 - z0 + 0.04 : x1 - x0 + 0.04), [(x0 + x1) / 2, h * 0.6, (z0 + z1) / 2], [0, sx ? 0 : Math.PI / 2, 0]), goldGlow));
    g.userData.occluder = true; occluders.push(g); group.add(g);
    box(x0, z0, x1, z1);
  };
  const column = (x, z, h = 9) => {
    group.add(new THREE.Mesh(merge([T(G.cyl(0.9, 1.1, 0.6, 8), [x, 0.3, z]), T(G.cyl(0.6, 0.7, h, 10), [x, h / 2, z]), T(G.cyl(1.0, 0.7, 0.5, 8), [x, h, z])]), pearl));
    circle(x, z, 0.9);
  };

  // ---------------- 試煉長廊（z 30～72）
  slab(-11, 30, 11, 72);
  wall(-12, 30, -11, 72); wall(11, 30, 12, 72); wall(-11, 71.5, 11, 72.5);
  const banners = [];
  for (let z = 36; z <= 66; z += 6) {
    column(-8, z); column(8, z);
    // 柱間懸掛的戒律文：一條條金色的光帶
    for (const s of [-1, 1]) for (let k = 0; k < 5; k++) banners.push(T(G.box(0.03, 0.06, 0.5 + ((k * 5 + z) % 3) * 0.3), [s * 10.9, 2.4 + k * 0.6, z + 3]));
  }
  group.add(new THREE.Mesh(merge(banners), goldGlow));

  // ---------------- 戒律碑廳（z -8～30）
  slab(-20, -8, 20, 30);
  wall(-21, -8, -20, 30); wall(20, -8, 21, 30);
  wall(-20, 29.5, -11, 30.5); wall(11, 29.5, 20, 30.5);
  for (const [x, z] of [[-16, 24], [16, 24], [-16, 0], [16, 0]]) column(x, z, 10);
  // 碑廳中央的長方形水池：倒映金光（不可通行）
  {
    const pool = new THREE.Mesh(G.box(8, 0.1, 4), new THREE.MeshStandardMaterial({ color: 0x101830, roughness: 0.05, metalness: 0.9, emissive: 0x1a1408 }));
    pool.position.set(0, 0.02, 20); group.add(pool);
    group.add(new THREE.Mesh(merge([T(G.box(8.6, 0.3, 0.3), [0, 0.15, 17.85]), T(G.box(8.6, 0.3, 0.3), [0, 0.15, 22.15]), T(G.box(0.3, 0.3, 4.6), [-4.15, 0.15, 20]), T(G.box(0.3, 0.3, 4.6), [4.15, 0.15, 20])]), pearlDark));
    box(-4.3, 17.7, 4.3, 22.3);
  }

  // ---------------- 聖所（z -66～-8）：圓形決鬥場
  slab(-30, -66, 30, -8);
  wall(-31, -66, -30, -8); wall(30, -66, 31, -8); wall(-30, -66.5, 30, -65.5);
  wall(-30, -8.5, -9, -7.5); wall(9, -8.5, 30, -7.5);
  const sigil = new THREE.Mesh(new THREE.CircleGeometry(ARENA.r - 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: sigilTexture(), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  sigil.position.set(ARENA.x, 0.03, ARENA.z); group.add(sigil);
  // 外圈高台（評議席）
  const seats = [];
  const holoMat = new THREE.MeshBasicMaterial({ color: 0x9ae8ff, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const holoEdge = new THREE.MeshBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, wireframe: true });
  const holos = [];
  const N = 9;
  for (let i = 0; i < N; i++) {
    // 北半圈：從西北到東北，議長在正北
    const a = Math.PI * (0.15 + 0.7 * (i / (N - 1)));
    const x = ARENA.x + Math.cos(a) * 25, z = ARENA.z - Math.sin(a) * 25 + 0; // 往北（z 較小）
    const chair = i === (N - 1) / 2;
    const h = chair ? 4.2 : 2.6;
    seats.push(T(G.cyl(1.6, 1.9, h, 8), [x, h / 2, z]));
    seats.push(T(G.box(1.8, 3.2 + (chair ? 2 : 0), 0.4), [x + Math.cos(a) * 1.2, h + 1.6 + (chair ? 1 : 0), z - Math.sin(a) * 1.2], [0, Math.PI / 2 - a, 0]));
    circle(x, z, 1.9);
    // 長老的全息投影：細長的袍服輪廓與發光的頭冠
    const g = new THREE.Group();
    const sc = chair ? 1.35 : 1;
    const body = new THREE.Mesh(merge([T(G.cone(0.75, 2.8, 10), [0, 1.4, 0]), T(G.sphere(0.32, 10, 8), [0, 3.05, 0]), T(G.box(1.5, 0.18, 0.3), [0, 2.55, 0])]), holoMat);
    const edge = new THREE.Mesh(merge([T(G.cone(0.78, 2.85, 8), [0, 1.4, 0]), T(G.torus(0.4, 0.03, 4, 16), [0, 3.4, 0], [Math.PI / 2, 0, 0])]), holoEdge);
    g.add(body, edge);
    g.scale.setScalar(sc * 1.25);
    g.position.set(x, h, z);
    g.rotation.y = Math.atan2(ARENA.x - x, ARENA.z - z);
    g.visible = false;
    group.add(g);
    holos.push({ g, ph: r() * 6, chair, x, z, h });
  }
  group.add(new THREE.Mesh(merge(seats), pearlDark));
  // 決鬥場邊緣的金色光環
  const rim = new THREE.Mesh(new THREE.TorusGeometry(ARENA.r, 0.08, 4, 96).rotateX(Math.PI / 2), goldGlow);
  rim.position.set(ARENA.x, 0.05, ARENA.z); group.add(rim);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.2; column(ARENA.x + Math.cos(a) * (ARENA.r + 7), ARENA.z + Math.sin(a) * (ARENA.r + 7) * 0.98, 11); }
  // 穹頂的光：從天花板落下的金色光束
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(6, 10, 40, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: 0.06, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  shaft.position.set(ARENA.x, 20, ARENA.z); group.add(shaft);

  const lights = [];
  const addLight = (x, y, z, c, i, d) => { const l = new THREE.PointLight(c, i, d, 1.6); l.position.set(x, y, z); group.add(l); lights.push({ l, base: i, ph: r() * 6 }); };
  addLight(0, 6, 60, 0xfff0d8, 11, 24); addLight(0, 6, 42, 0xfff0d8, 11, 24); addLight(0, 7, 12, 0xffe0b0, 14, 30); addLight(0, 10, -34, 0xffe8c8, 20, 40);
  const holoLight = new THREE.PointLight(0x9ae8ff, 0, 40, 1.4); holoLight.position.set(0, 8, -54); group.add(holoLight);

  let fxT = 0, holoK = 0, holoOn = false;
  const baseAmb = ambient.intensity, baseHemi = hemi.intensity, baseKey = key.intensity;
  const isBlocked = (x, z) => { for (const b of blocks) if (x > b[0] - 1 && x < b[2] + 1 && z > b[1] - 1 && z < b[3] + 1) return true; return false; };
  return {
    id: 'preceptSanctum',
    group, occluders,
    start: { x: 0, z: 64 },
    arena: ARENA,
    bossArea: { x: ARENA.x, z: ARENA.z, r: 18 },
    minimapBounds: B,
    mapPaths: [[-11, 30, 11, 72], [-20, -8, 20, 30], [-30, -66, 30, -8]],
    mapBlocks: blocks,
    landmarks: [{ x: 0, z: 52, label: '試煉長廊' }, { x: 0, z: 10, label: '戒律碑廳' }, { x: 0, z: -34, label: '聖所' }],
    isBlocked,
    /** 評議會的全息投影：show=true 依序亮起 */
    setCouncil(show) { holoOn = show; },
    update(dt, ctx, time) {
      const p = ctx.player.pos;
      key.position.set(p.x - 15, 60, p.z + 20);
      key.target.position.set(p.x, 0, p.z);
      for (const l of lights) l.l.intensity = l.base * (0.92 + Math.sin(time * 1.3 + l.ph) * 0.08);
      sigil.rotation.y += dt * 0.03;
      holoK = Math.max(0, Math.min(1, holoK + (holoOn ? dt * 0.6 : -dt)));
      holoLight.intensity = holoK * 10;
      holos.forEach((h, i) => {
        const order = Math.abs(i - (N - 1) / 2); // 由外往內依序亮起，議長最後
        const vis = holoK * (N / 2 + 1) > (N - 1) / 2 - order + (h.chair ? 1 : 0) + 0.3;
        h.g.visible = vis;
        if (vis) {
          const flick = 0.75 + Math.sin(time * 7 + h.ph) * 0.12 + (Math.random() < 0.02 ? -0.4 : 0);
          h.g.children[0].material.opacity = 0.32 * flick;
          h.g.position.y = h.h + Math.sin(time * 1.2 + h.ph) * 0.06;
        }
      });
      fxT -= dt;
      if (fxT <= 0) {
        fxT = 0.06;
        ctx.particles.emit({ x: p.x + (Math.random() - 0.5) * 28, y: 0.2 + Math.random() * 4, z: p.z + (Math.random() - 0.5) * 28, count: 1, speed: 0.1, up: 0.5, color: 0xffdc90, size: 0.15, life: 2.5, drag: 0 });
        if (holoK > 0.5) { const h = holos[Math.floor(Math.random() * N)]; ctx.particles.emit({ x: h.x, y: h.h + Math.random() * 4, z: h.z, count: 1, radius: 0.6, speed: 0.1, up: 0.8, color: 0x9ae8ff, size: 0.18, life: 0.8, drag: 0 }); }
      }
      const dk = ctx.skills ? ctx.skills.darken : 0;
      ambient.intensity = baseAmb * (1 - dk * 0.7); hemi.intensity = baseHemi * (1 - dk * 0.7); key.intensity = baseKey * (1 - dk * 0.6);
    },
    setShadows(on) { key.castShadow = on; },
    dispose() { scene.remove(group); },
  };
}
