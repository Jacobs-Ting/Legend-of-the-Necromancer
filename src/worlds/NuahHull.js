// 第十五章：混沌來襲——努阿母艦。
// 由南往北：外殼甲板（起點；艦體外是星空、月亮與地球，混沌裂隙在太空中撕開）
// → 靈魂庫（一排排盛裝靈魂的金色容器；東西兩側牆上被撕開的裂隙，是搬運者逃走的出口）
// → 動力核心區（巨大的跨次元動力源，三座核心穩定器）
// → 艦橋前廣場（Boss 戰場；北側是混沌大帝撤退用的大裂隙）。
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
function hullTexture() {
  return canvasTex(512, 512, (g, S) => {
    g.fillStyle = '#4a4c5a'; g.fillRect(0, 0, S, S);
    const r = rng(5);
    for (let y = 0; y < S; y += 64) for (let x = 0; x < S; x += 128) {
      const v = 78 + Math.floor(r() * 16);
      g.fillStyle = `rgb(${v},${v + 2},${v + 12})`; g.fillRect(x + 2 + (y / 64 % 2) * 64, y + 2, 124, 60);
    }
    g.strokeStyle = 'rgba(255,214,140,0.3)'; g.lineWidth = 2;
    for (let y = 0; y < S; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); }
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(20,20,28,0.5)'; g.fillRect(r() * S, r() * S, 4 + r() * 10, 2); }
  });
}
function riftTexture(seed) {
  const r = rng(seed);
  return canvasTex(512, 512, (g, S) => {
    const c = S / 2;
    const grd = g.createRadialGradient(c, c, 6, c, c, c);
    grd.addColorStop(0, '#e8fff8'); grd.addColorStop(0.15, '#60ffd8'); grd.addColorStop(0.45, '#0c4a40'); grd.addColorStop(0.8, 'rgba(4,20,18,0.6)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, S, S);
    for (let k = 0; k < 7; k++) {
      g.strokeStyle = `rgba(120,255,220,${0.2 + r() * 0.3})`; g.lineWidth = 2 + r() * 3;
      g.beginPath();
      for (let a = 0; a < 11; a += 0.05) { const rr = 6 + a * 20; const x = c + Math.cos(a + k * 0.9) * rr, y = c + Math.sin(a + k * 0.9) * rr; a === 0 ? g.moveTo(x, y) : g.lineTo(x, y); }
      g.stroke();
    }
  });
}
function spaceTexture() {
  return canvasTex(2048, 1024, (g, W, H) => {
    g.fillStyle = '#01010a'; g.fillRect(0, 0, W, H);
    const r = rng(77);
    for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.9})`; const s = r() < 0.05 ? 2.5 : 1.2; g.fillRect(r() * W, r() * H, s, s); }
    // 地球（左下）
    const ex = W * 0.2, ey = H * 0.9, R = H * 0.45;
    const sea = g.createRadialGradient(ex - R * 0.3, ey - R * 0.4, R * 0.1, ex, ey, R);
    sea.addColorStop(0, '#4a9ae8'); sea.addColorStop(0.7, '#1a4a90'); sea.addColorStop(1, '#0a1838');
    g.fillStyle = sea; g.beginPath(); g.arc(ex, ey, R, 0, Math.PI * 2); g.fill();
    g.save(); g.beginPath(); g.arc(ex, ey, R, 0, Math.PI * 2); g.clip();
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(255,255,255,0.4)'; g.beginPath(); g.ellipse(ex + (r() - 0.5) * R * 2, ey + (r() - 0.5) * R * 2, 30 + r() * 80, 6 + r() * 12, r() * 3, 0, Math.PI * 2); g.fill(); }
    g.restore();
    g.strokeStyle = 'rgba(140,200,255,0.55)'; g.lineWidth = 6; g.beginPath(); g.arc(ex, ey, R + 3, 0, Math.PI * 2); g.stroke();
    // 月亮（右上），以及月亮背後撕開的混沌裂隙
    const mx = W * 0.78, my = H * 0.28, mR = H * 0.11;
    const rg = g.createRadialGradient(mx, my, 0, mx, my, mR * 3.2);
    rg.addColorStop(0, 'rgba(80,255,210,0.8)'); rg.addColorStop(0.35, 'rgba(20,140,120,0.35)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.beginPath(); g.arc(mx + mR * 0.8, my - mR * 0.4, mR * 3.2, 0, Math.PI * 2); g.fill();
    const mg = g.createRadialGradient(mx - mR * 0.3, my - mR * 0.3, 2, mx, my, mR);
    mg.addColorStop(0, '#e8e6e0'); mg.addColorStop(1, '#7a7870');
    g.fillStyle = mg; g.beginPath(); g.arc(mx, my, mR, 0, Math.PI * 2); g.fill();
  });
}

export function buildNuahHull(scene, collision, quality) {
  const group = new THREE.Group();
  scene.add(group);
  const occluders = [];
  const blocks = [];
  const r = rng(1515);
  const B = { minX: -26, maxX: 26, minZ: -88, maxZ: 64 };
  collision.bounds = B;
  const ARENA = { x: 0, z: -66, r: 19 };
  const box = (x0, z0, x1, z1) => { collision.addBox((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2); blocks.push([x0, z0, x1, z1]); };
  const circle = (x, z, rr) => collision.addCircle(x, z, rr);

  scene.background = new THREE.Color(0x02020a);
  scene.fog = new THREE.FogExp2(0x060810, 0.006);
  const hemi = new THREE.HemisphereLight(0xd8e0f0, 0x18202a, 1.5);
  const ambient = new THREE.AmbientLight(0x485068, 1.1);
  const key = new THREE.DirectionalLight(0xfff4e0, 1.8);
  key.position.set(25, 60, 20);
  key.castShadow = quality.shadows;
  if (quality.shadows) {
    key.shadow.mapSize.set(2048, 2048);
    const c = key.shadow.camera;
    c.left = -30; c.right = 30; c.top = 30; c.bottom = -30; c.near = 10; c.far = 160;
    key.shadow.bias = -0.0008; key.shadow.normalBias = 0.04;
  }
  group.add(hemi, ambient, key, key.target);

  // 太空背景（大型天球）
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.MeshBasicMaterial({ map: spaceTexture(), side: THREE.BackSide, fog: false }));
  sky.rotation.y = Math.PI * 0.85;
  group.add(sky);

  const pearl = new THREE.MeshStandardMaterial({ color: 0x74768a, roughness: 0.3, metalness: 0.45 });
  const pearlDark = new THREE.MeshStandardMaterial({ color: 0x34343e, roughness: 0.5, metalness: 0.4 });
  const goldGlow = new THREE.MeshStandardMaterial({ color: 0x403010, emissive: 0xffdc90, emissiveIntensity: 1.5 });
  const tealGlow = new THREE.MeshStandardMaterial({ color: 0x043028, emissive: 0x30ffc8, emissiveIntensity: 1.8 });
  const ht = hullTexture();
  const floorMat = (rx, rz) => { const t = ht.clone(); t.needsUpdate = true; t.repeat.set(rx, rz); return new THREE.MeshStandardMaterial({ map: t, color: 0xb0b4c4, roughness: 0.45, metalness: 0.35 }); };
  const slab = (x0, z0, x1, z1) => {
    const m = new THREE.Mesh(G.box(x1 - x0, 1, z1 - z0), floorMat((x1 - x0) / 8, (z1 - z0) / 8));
    m.position.set((x0 + x1) / 2, -0.5, (z0 + z1) / 2); m.receiveShadow = true; group.add(m);
  };
  const wall = (x0, z0, x1, z1, h = 6) => {
    const g = new THREE.Group();
    const m = new THREE.Mesh(G.box(x1 - x0, h, z1 - z0), pearl);
    m.position.set((x0 + x1) / 2, h / 2, (z0 + z1) / 2); m.castShadow = true; g.add(m);
    const sx = x1 - x0 > z1 - z0;
    g.add(new THREE.Mesh(T(G.box(sx ? x1 - x0 : z1 - z0 + 0.04, 0.06, sx ? z1 - z0 + 0.04 : x1 - x0 + 0.04), [(x0 + x1) / 2, h * 0.55, (z0 + z1) / 2], [0, sx ? 0 : Math.PI / 2, 0]), goldGlow));
    g.userData.occluder = true; occluders.push(g); group.add(g);
    box(x0, z0, x1, z1);
  };

  // ---------------- 外殼甲板（z 32～64）：露天，只有低矮的護欄
  slab(-22, 32, 22, 64);
  const rails = [];
  for (let z = 33; z < 64; z += 2.2) for (const x of [-21.6, 21.6]) rails.push(T(G.box(0.15, 1.1, 0.15), [x, 0.55, z]));
  rails.push(T(G.box(0.1, 0.08, 31), [-21.6, 1.1, 48]), T(G.box(0.1, 0.08, 31), [21.6, 1.1, 48]), T(G.box(44, 0.08, 0.1), [0, 1.1, 63.6]));
  group.add(new THREE.Mesh(merge(rails), pearl));
  box(-23, 32, -21.4, 64); box(21.4, 32, 23, 64); box(-22, 63.4, 22, 65);
  // 停靠的穿梭艇（瑟蕾娜從地球搭來的那一艘）
  const shuttle = new THREE.Group();
  shuttle.add(new THREE.Mesh(T(G.sphere(2.6, 24, 12), [0, 1.2, 0], [0, 0, 0], [1, 0.32, 1.6]), pearl));
  shuttle.add(new THREE.Mesh(T(G.torus(2.5, 0.05, 4, 40), [0, 1.2, 0], [Math.PI / 2, 0, 0], [1, 1.6, 1]), goldGlow));
  shuttle.position.set(-12, 0, 58); shuttle.rotation.y = 0.5; group.add(shuttle); circle(-12, 58, 3);
  // 甲板上的砲塔與殘骸（混沌第一波攻擊的痕跡）
  for (const [x, z] of [[14, 52], [-16, 40], [15, 38]]) {
    const t = new THREE.Group();
    t.add(new THREE.Mesh(merge([T(G.cyl(1.4, 1.7, 0.8, 8), [0, 0.4, 0]), T(G.sphere(1.1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), [0, 0.8, 0]), T(G.cyl(0.18, 0.18, 2.8, 8), [0, 1.6, 1.2], [1.2, 0, 0])]), pearl));
    t.add(new THREE.Mesh(T(G.torus(1.2, 0.04, 3, 24), [0, 0.85, 0], [Math.PI / 2, 0, 0]), goldGlow));
    t.position.set(x, 0, z); t.rotation.y = r() * 6; group.add(t); circle(x, z, 1.8);
  }
  const debris = [];
  for (let i = 0; i < 22; i++) { const x = (r() - 0.5) * 38, z = 34 + r() * 28; if (Math.abs(x) < 4) continue; debris.push(T(G.box(0.4 + r() * 1.2, 0.15 + r() * 0.4, 0.4 + r()), [x, 0.15, z], [r(), r(), r()])); }
  group.add(new THREE.Mesh(merge(debris), pearlDark));
  // 太空中的混沌裂隙（遠景）
  const riftTex = riftTexture(3);
  const spaceRifts = [];
  for (const [x, y, z, s] of [[-60, 18, 30, 26], [70, 26, -10, 34], [-40, 40, -90, 30], [50, 12, 70, 18]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s * 1.4), new THREE.MeshBasicMaterial({ map: riftTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); group.add(m); spaceRifts.push(m);
  }

  // ---------------- 靈魂庫（z -6～32）
  slab(-18, -6, 18, 32);
  wall(-19, -6, -18, 12); wall(-19, 20, -18, 32); wall(18, -6, 19, 12); wall(18, 20, 19, 32);
  wall(-22, 31.5, -5, 32.5); wall(5, 31.5, 22, 32.5);
  // 東西兩側牆上被撕開的裂隙（z 12～20）：搬運者的逃生出口
  const exits = [{ x: -18.5, z: 16 }, { x: 18.5, z: 16 }];
  const exitMeshes = [];
  for (const ex of exits) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 7), new THREE.MeshBasicMaterial({ map: riftTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.position.set(ex.x, 3.4, ex.z); m.rotation.y = Math.PI / 2; group.add(m); exitMeshes.push(m);
    const rim = new THREE.Mesh(merge([T(G.box(0.6, 7, 0.4), [ex.x, 3.5, ex.z - 3.4], [0, 0, 0.2]), T(G.box(0.6, 7, 0.4), [ex.x, 3.5, ex.z + 3.4], [0, 0, -0.2])]), pearlDark);
    group.add(rim);
    const l = new THREE.PointLight(0x30ffc8, 10, 14, 1.6); l.position.set(ex.x * 0.9, 3, ex.z); group.add(l);
  }
  // 靈魂容器：一排排金色光柱
  const pods = [], podGlow = [];
  for (let z = -2; z <= 28; z += 5) for (const x of [-13, -8, 8, 13]) {
    if (z > 10 && z < 22 && Math.abs(x) > 10) continue; // 裂隙前留空
    pods.push(T(G.cyl(0.9, 1.0, 0.4, 10), [x, 0.2, z]), T(G.cyl(0.9, 1.0, 0.3, 10), [x, 3.6, z]));
    podGlow.push(T(G.cyl(0.6, 0.6, 3.0, 12, true), [x, 1.9, z]));
    circle(x, z, 1.0);
  }
  group.add(new THREE.Mesh(merge(pods), pearl));
  const soulMat = new THREE.MeshStandardMaterial({ color: 0x403010, emissive: 0xffdc90, emissiveIntensity: 1.2, transparent: true, opacity: 0.7, side: THREE.DoubleSide });
  group.add(new THREE.Mesh(merge(podGlow), soulMat));

  // ---------------- 動力核心區（z -46～-6）
  slab(-22, -46, 22, -6);
  wall(-23, -46, -22, -6); wall(22, -46, 23, -6);
  wall(-22, -6.5, -5, -5.5); wall(5, -6.5, 22, -5.5);
  wall(-22, -46.5, -6, -45.5); wall(6, -46.5, 22, -45.5);
  const CORE = { x: 0, z: -26 };
  const coreG = new THREE.Group();
  coreG.add(new THREE.Mesh(merge([T(G.cyl(4.2, 5, 1, 12), [0, 0.5, 0]), T(G.cyl(3, 3.4, 0.6, 12), [0, 9.6, 0])]), pearl));
  const coreMat = new THREE.MeshStandardMaterial({ color: 0x403010, emissive: 0xffdc90, emissiveIntensity: 2.2 });
  const coreOrb = new THREE.Mesh(new THREE.IcosahedronGeometry(2.2, 1), coreMat);
  coreOrb.position.y = 5; coreG.add(coreOrb);
  const coreRings = [];
  for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(3 + i * 0.7, 0.07, 4, 48), goldGlow); t.position.y = 5; coreG.add(t); coreRings.push(t); }
  coreG.position.set(CORE.x, 0, CORE.z); group.add(coreG);
  circle(CORE.x, CORE.z, 4.8);
  const coreLight = new THREE.PointLight(0xffdc90, 24, 30, 1.5); coreLight.position.set(CORE.x, 6, CORE.z); group.add(coreLight);
  // 三座核心穩定器
  const towers = [];
  for (const t of [{ x: 0, z: -14, name: '南穩定器' }, { x: -12, z: -34, name: '西穩定器' }, { x: 12, z: -34, name: '東穩定器' }]) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(merge([T(G.cyl(1.4, 1.8, 0.6, 6), [0, 0.3, 0]), T(G.cyl(0.4, 0.7, 4.2, 6), [0, 2.6, 0])]), pearl));
    const emMat = new THREE.MeshStandardMaterial({ color: 0x403010, emissive: 0xffdc90, emissiveIntensity: 2 });
    const crystal = new THREE.Mesh(G.oct(0.7), emMat); crystal.position.y = 5.4; g.add(crystal);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1, 6), new THREE.MeshBasicMaterial({ color: 0xffdc90, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
    const dx = CORE.x - t.x, dz = CORE.z - t.z, D = Math.hypot(dx, dz), f = (D - 3) / D;
    const end = new THREE.Vector3(dx * f, 0, dz * f);
    beam.scale.y = end.length();
    beam.position.set(end.x / 2, 5.2, end.z / 2);
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().normalize());
    g.add(beam);
    const light = new THREE.PointLight(0xffdc90, 8, 10, 1.6); light.position.y = 5; g.add(light);
    g.position.set(t.x, 0, t.z); group.add(g); circle(t.x, t.z, 1.9);
    towers.push({ ...t, crystal, setHp(k, hit) { emMat.emissiveIntensity = 0.5 + k * 1.8 + (hit ? 1 : 0); light.intensity = 2 + k * 8; }, setState(st) { const on = st === 'on'; beam.visible = on; emMat.emissive.setHex(on ? 0xffdc90 : 0x401808); } });
  }

  // ---------------- 艦橋前廣場（Boss 戰場）
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(21, 21, 1, 48), floorMat(5, 5));
  plaza.position.set(ARENA.x, -0.5, ARENA.z); plaza.receiveShadow = true; group.add(plaza);
  const pRing = new THREE.Mesh(new THREE.TorusGeometry(21, 0.1, 4, 64), goldGlow);
  pRing.rotation.x = Math.PI / 2; pRing.position.set(ARENA.x, 0.03, ARENA.z); group.add(pRing);
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    if (Math.abs(Math.sin(a) - 1) < 0.1) continue;
    if (Math.abs(Math.sin(a) + 1) < 0.25) continue;
    const x = ARENA.x + Math.cos(a) * 21.5, z = ARENA.z + Math.sin(a) * 21.5;
    const seg = new THREE.Mesh(G.box(3.9, 5, 1), pearl);
    seg.position.set(x, 2.5, z); seg.rotation.y = -a + Math.PI / 2; group.add(seg);
    circle(x, z, 2.0);
  }
  // 艦橋（北側高塔，努-艾爾在上面指揮）
  const bridgeT = new THREE.Mesh(merge([T(G.cyl(5, 7, 16, 8), [0, 8, 0]), T(G.cyl(8, 5, 4, 8), [0, 18, 0])]), pearl);
  bridgeT.position.set(-26, 0, -78); group.add(bridgeT);
  group.add(new THREE.Mesh(T(G.torus(8, 0.12, 4, 32), [-26, 19, -78], [Math.PI / 2, 0, 0]), goldGlow));
  // 北側被撕開的大裂隙（混沌大帝的退路）
  const RIFT = { x: 0, z: -85 };
  const bigRift = new THREE.Mesh(new THREE.PlaneGeometry(16, 20), new THREE.MeshBasicMaterial({ map: riftTexture(9), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  bigRift.position.set(RIFT.x, 8, RIFT.z); group.add(bigRift);
  const riftLight = new THREE.PointLight(0x30ffc8, 20, 36, 1.4); riftLight.position.set(RIFT.x, 6, RIFT.z + 4); group.add(riftLight);

  const lights = [];
  const addLight = (x, y, z, c, i, d) => { const l = new THREE.PointLight(c, i, d, 1.6); l.position.set(x, y, z); group.add(l); lights.push({ l, base: i, ph: r() * 6 }); };
  addLight(0, 7, 48, 0xd8e8ff, 10, 28); addLight(0, 7, 12, 0xffe8c0, 12, 26); addLight(0, 7, -66, 0xffe8d0, 14, 32);

  let fxT = 0, coreTaken = false, coreGone = 0;
  const baseAmb = ambient.intensity, baseHemi = hemi.intensity, baseKey = key.intensity;
  const isBlocked = (x, z) => {
    for (const b of blocks) if (x > b[0] - 1 && x < b[2] + 1 && z > b[1] - 1 && z < b[3] + 1) return true;
    return false;
  };
  return {
    id: 'nuahHull',
    group, occluders, towers,
    start: { x: -6, z: 56 },
    arena: ARENA,
    bossArea: { x: ARENA.x, z: ARENA.z, r: 16 },
    riftExit: RIFT,
    carrierExits: exits,
    minimapBounds: B,
    mapPaths: [[-22, 32, 22, 64], [-18, -6, 18, 32], [-22, -46, 22, -6], [-19, -85, 19, -47]],
    mapBlocks: blocks,
    landmarks: [{ x: 0, z: 50, label: '外殼甲板' }, { x: 0, z: 14, label: '靈魂庫' }, { x: 0, z: -26, label: '動力核心' }, { x: 0, z: -66, label: '艦橋廣場' }],
    hazards: [],
    isBlocked,
    onEvent(id) {
      if (id === 'emperorRetreat') coreTaken = true;
    },
    update(dt, ctx, time) {
      const p = ctx.player.pos;
      key.position.set(p.x + 25, 60, p.z + 20);
      key.target.position.set(p.x, 0, p.z);
      for (const l of lights) l.l.intensity = l.base * (0.92 + Math.sin(time * 1.3 + l.ph) * 0.08);
      for (const m of spaceRifts) m.rotation.z += dt * 0.05;
      for (const m of exitMeshes) m.rotation.z += dt * 0.6;
      bigRift.rotation.z -= dt * 0.25;
      coreOrb.rotation.y += dt * 0.5; coreOrb.rotation.x += dt * 0.2;
      coreRings.forEach((t, i) => { t.rotation.x = Math.PI / 2 + Math.sin(time * 0.6 + i) * 0.5; t.rotation.y += dt * (0.4 + i * 0.3) * (i % 2 ? -1 : 1); });
      for (const t of towers) t.crystal.rotation.y += dt;
      soulMat.emissiveIntensity = 1.0 + Math.sin(time * 2) * 0.25;
      // 混沌大帝撤退時，最大的那顆動力核心被他扯走了（核心區的主核心逐漸熄滅）
      if (coreTaken) { coreGone = Math.min(1, coreGone + dt * 0.3); coreMat.emissiveIntensity = 2.2 * (1 - coreGone) + 0.1; coreLight.intensity = 24 * (1 - coreGone); }
      fxT -= dt;
      if (fxT <= 0) {
        fxT = 0.05;
        if (p.z > 32) ctx.particles.emit({ x: p.x + (Math.random() - 0.5) * 40, y: 0.3, z: p.z + (Math.random() - 0.5) * 30, count: 1, speed: 0, up: 0.3, dir: [0, 0.3, -2], color: 0xa8b8d8, size: 0.12, life: 2.5, drag: 0 });
        for (const ex of exits) if (Math.random() < 0.5) ctx.particles.emit({ x: ex.x * 0.92, y: 1 + Math.random() * 4, z: ex.z + (Math.random() - 0.5) * 5, count: 1, speed: 0.3, up: 0.4, color: 0x30ffc8, size: 0.3, life: 0.9 });
        if (Math.hypot(p.x - RIFT.x, p.z - RIFT.z) < 40) ctx.particles.emit({ x: RIFT.x + (Math.random() - 0.5) * 12, y: 1 + Math.random() * 12, z: RIFT.z + 1, count: 1, speed: 0.6, up: 0.2, color: 0x30ffc8, size: 0.35, life: 1.2 });
        if (Math.hypot(p.x - CORE.x, p.z - CORE.z) < 28 && !coreTaken) { const a = Math.random() * Math.PI * 2; ctx.particles.emit({ x: CORE.x + Math.cos(a) * 3.5, y: 5, z: CORE.z + Math.sin(a) * 3.5, count: 1, speed: 0, up: 0.6, color: 0xffdc90, size: 0.25, life: 1.2 }); }
      }
      const dk = ctx.skills ? ctx.skills.darken : 0;
      ambient.intensity = baseAmb * (1 - dk * 0.7); hemi.intensity = baseHemi * (1 - dk * 0.7); key.intensity = baseKey * (1 - dk * 0.6);
    },
    setShadows(on) { key.castShadow = on; },
    dispose() { scene.remove(group); },
  };
}
