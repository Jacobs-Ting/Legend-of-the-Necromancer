// 第十章：超級智能 第一數據中心 — 由南往北：冷卻水道 → 靈魂墓園（裝著數位化靈魂的玻璃機櫃）
// → 終端大廳（理查的全息投影）→ 核心大廳（啟示錄的全息核心，撒拉弗的戰場）。
// 監視器沿牆掃描；全面封鎖時，兩道防火牆門會關上。
import * as THREE from 'three';
import { envMaterials } from '../models/GothicBuildingFactory.js';
import { MonsterFactory, animateGroup } from '../models/MonsterFactory.js';
import { factionMaterials } from '../models/Materials.js';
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
/** 高架地板：淺灰方磚、通風孔 */
function floorTexture(seed) {
  const r = rng(seed);
  return canvasTex(512, 512, (g, S) => {
    g.fillStyle = '#2a2e34'; g.fillRect(0, 0, S, S);
    const n = 4, c = S / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const v = 112 + r() * 14;
      g.fillStyle = `rgb(${v},${v + 4},${v + 10})`; g.fillRect(x * c + 3, y * c + 3, c - 6, c - 6);
      if ((x + y) % 3 === 0) { g.fillStyle = 'rgba(30,34,40,0.75)'; for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) { g.beginPath(); g.arc(x * c + 16 + i * 10, y * c + 16 + j * 10, 2.4, 0, Math.PI * 2); g.fill(); } }
    }
    for (let i = 0; i < 12; i++) { const x = r() * S, y = r() * S, rr = 20 + r() * 40; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(40,44,50,0.25)'); gr.addColorStop(1, 'rgba(40,44,50,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
  });
}
function signTexture(text, sub, color) {
  return canvasTex(512, 160, (g, W, H) => {
    g.fillStyle = 'rgba(6,10,14,0.95)'; g.fillRect(0, 0, W, H);
    g.strokeStyle = color; g.lineWidth = 4; g.strokeRect(8, 8, W - 16, H - 16);
    g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = color; g.shadowBlur = 12;
    g.font = 'bold 54px "Noto Sans TC", sans-serif'; g.fillText(text, W / 2, H * 0.42);
    g.font = '24px "Noto Sans TC", sans-serif'; g.fillText(sub, W / 2, H * 0.78);
  });
}

export function buildDataCenter(scene, collision, quality) {
  const M = envMaterials();
  const group = new THREE.Group();
  scene.add(group);
  const occluders = [];
  const blocks = [];
  const r = rng(1010);
  const B = { minX: -22.5, maxX: 22.5, minZ: -87.5, maxZ: 62 };
  collision.bounds = B;
  const ARENA = { x: 0, z: -66, r: 19 };
  const box = (x0, z0, x1, z1) => { collision.addBox((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2); blocks.push([x0, z0, x1, z1]); };
  const circle = (x, z, rr) => collision.addCircle(x, z, rr);

  // ---------------- 光照：冰冷的白藍色
  scene.background = new THREE.Color(0x05080c);
  scene.fog = new THREE.FogExp2(0x0a1018, 0.011);
  const hemi = new THREE.HemisphereLight(0xc0dcff, 0x202830, 1.9);
  const ambient = new THREE.AmbientLight(0x3a4a62, 1.5);
  const key = new THREE.DirectionalLight(0xd8ecff, 1.5);
  key.position.set(-10, 50, 25);
  key.castShadow = quality.shadows;
  if (quality.shadows) {
    key.shadow.mapSize.set(2048, 2048);
    const c = key.shadow.camera;
    c.left = -30; c.right = 30; c.top = 30; c.bottom = -30; c.near = 10; c.far = 140;
    key.shadow.bias = -0.0008; key.shadow.normalBias = 0.04;
  }
  group.add(hemi, ambient, key, key.target);

  // ---------------- 地面
  const ft = floorTexture(7); ft.repeat.set(6, 19);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(48, 152), new THREE.MeshStandardMaterial({ map: ft, color: 0xc8d0dc, roughness: 0.4, metalness: 0.35 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -13); floor.receiveShadow = true;
  group.add(floor);
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(200, 300), new THREE.MeshStandardMaterial({ color: 0x06080a, roughness: 1 }));
  outer.rotation.x = -Math.PI / 2; outer.position.set(0, -0.03, -13);
  group.add(outer);

  // ---------------- 牆
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x2a3038, roughness: 0.5, metalness: 0.5 });
  const stripMat = new THREE.MeshStandardMaterial({ color: 0x042030, emissive: 0x40e8ff, emissiveIntensity: 1.2 });
  const wall = (x0, z0, x1, z1, h) => {
    const g = new THREE.Group();
    const m = new THREE.Mesh(G.box(x1 - x0, h, z1 - z0), wallMat);
    m.position.set((x0 + x1) / 2, h / 2, (z0 + z1) / 2);
    m.castShadow = true; m.receiveShadow = true;
    g.add(m);
    const w = x1 - x0, d = z1 - z0;
    g.add(new THREE.Mesh(T(G.box(w > d ? w * 0.9 : 0.1, 0.06, w > d ? 0.1 : d * 0.9), [(x0 + x1) / 2, h + 0.03, (z0 + z1) / 2]), stripMat));
    g.userData.occluder = true; occluders.push(g);
    group.add(g);
    box(x0, z0, x1, z1);
  };
  wall(-25, -89, -22.5, 62, 5); wall(22.5, -89, 25, 62, 5); wall(-25, -90, 25, -87.5, 6);
  // 冷卻水道的牆
  wall(-22.5, 40, -9, 62, 4); wall(9, 40, 22.5, 62, 4);
  // 隔間牆＋防火牆門
  const gates = [];
  const gateLaserMat = () => new THREE.MeshBasicMaterial({ color: 0xff3a5a, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const gate = (z, hw) => {
    wall(-22.5, z - 0.6, -hw, z + 0.6, 3.2); wall(hw, z - 0.6, 22.5, z + 0.6, 3.2);
    const fr = new THREE.Mesh(merge([T(G.box(0.8, 3.8, 1.4), [-hw, 1.9, z]), T(G.box(0.8, 3.8, 1.4), [hw, 1.9, z]), T(G.box(hw * 2 + 1.6, 0.5, 1.4), [0, 3.8, z])]), M.steel);
    group.add(fr);
    const lg = new THREE.Group();
    for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, 0.08), gateLaserMat()); m.position.set(0, 0.4 + i * 0.6, z); lg.add(m); }
    const wallp = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, 3.6), gateLaserMat()); wallp.material.opacity = 0.12; wallp.position.set(0, 1.8, z); lg.add(wallp);
    lg.visible = false;
    group.add(lg);
    gates.push({ x: 0, z, hw, hd: 0.7, on: false, mesh: lg });
  };
  gate(6, 6.5); gate(-40, 7);

  // ---------------- R1：冷卻水道（z 40～62）
  const water = new THREE.Mesh(new THREE.PlaneGeometry(3, 22), new THREE.MeshStandardMaterial({ color: 0x0a3050, roughness: 0.05, metalness: 0.5, emissive: 0x062030, emissiveIntensity: 0.6, transparent: true, opacity: 0.85 }));
  const water2 = water.clone();
  water.rotation.x = water2.rotation.x = -Math.PI / 2;
  water.position.set(-6.8, 0.04, 51); water2.position.set(6.8, 0.04, 51);
  group.add(water, water2);
  group.add(new THREE.Mesh(merge([T(G.box(0.3, 0.3, 22), [-5.2, 0.15, 51]), T(G.box(0.3, 0.3, 22), [5.2, 0.15, 51])]), M.steel));
  const pipes = [];
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) pipes.push(T(G.cyl(0.35, 0.35, 22, 10), [sx * (8.4 - i * 0.05), 0.6 + i * 0.9, 51], [Math.PI / 2, 0, 0]));
  group.add(new THREE.Mesh(merge(pipes), M.steel));
  // 冷凝水氣
  const mistSpots = [[-6.8, 46], [6.8, 56], [-6.8, 58]];

  // ---------------- R2：靈魂墓園（z 6～40）——一排排裝著數位化靈魂的玻璃機櫃
  const soulMat = new THREE.MeshStandardMaterial({ color: 0x043040, emissive: 0x40e8ff, emissiveIntensity: 1.6, roughness: 0.2 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x80c8e0, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.22, depthWrite: false });
  const cabinetMat = new THREE.MeshStandardMaterial({ color: 0x14181e, roughness: 0.35, metalness: 0.7 });
  const souls = [];
  const cabinetRow = (x0, x1, z, face) => {
    const n = Math.floor((x1 - x0) / 1.4);
    const cabs = [], glass = [], stones = [], leds = [];
    for (let i = 0; i < n; i++) {
      const x = x0 + 0.7 + i * 1.4;
      cabs.push(T(G.box(1.3, 2.6, 1.2), [x, 1.3, z]));
      glass.push(T(G.box(1.1, 2.2, 0.04), [x, 1.35, z + face * 0.62]));
      for (let k = 0; k < 3; k++) stones.push(T(G.oct(0.11), [x, 0.6 + k * 0.7, z + face * 0.4], [0, r() * 3, 0], [1, 1.4, 1]));
      leds.push(T(G.box(1.0, 0.03, 0.02), [x, 2.52, z + face * 0.62]));
    }
    group.add(new THREE.Mesh(merge(cabs), cabinetMat));
    group.add(new THREE.Mesh(merge(glass), glassMat));
    const sm = new THREE.Mesh(merge(stones), soulMat); group.add(sm);
    group.add(new THREE.Mesh(merge(leds), stripMat));
    box(x0, z - 0.6, x1, z + 0.6);
  };
  cabinetRow(-21.5, -4, 36, -1); cabinetRow(4, 21.5, 36, -1);
  cabinetRow(-21.5, -4, 10, 1); cabinetRow(4, 21.5, 10, 1);
  cabinetRow(-21.5, -12, 23, 1); cabinetRow(12, 21.5, 23, -1);
  // 漂浮在墓園裡的靈魂殘光
  const ghostSpots = [];
  for (let i = 0; i < 20; i++) ghostSpots.push([(r() - 0.5) * 40, 12 + r() * 24]);

  // ---------------- R3：終端大廳（z -40～6）
  {
    const racks = [], leds = [];
    for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) {
      const x = sx * 19.5, z = 0 - i * 9.5;
      racks.push(T(G.box(2.6, 3.0, 4.6), [x, 1.5, z]));
      for (let k = 0; k < 8; k++) leds.push(T(G.box(0.02, 0.05, 3.6), [x - sx * 1.31, 0.4 + k * 0.32, z]));
      box(x - 1.3, z - 2.3, x + 1.3, z + 2.3);
    }
    group.add(new THREE.Mesh(merge(racks), cabinetMat));
    group.add(new THREE.Mesh(merge(leds), stripMat));
    // 冷卻塔
    const coolers = [];
    for (const [x, z] of [[8, -6], [10, -26]]) { coolers.push(T(G.cyl(1.6, 1.6, 3.2, 16), [x, 1.6, z]), T(G.torus(1.6, 0.12, 6, 20), [x, 3.25, z], [Math.PI / 2, 0, 0])); circle(x, z, 1.7); }
    group.add(new THREE.Mesh(merge(coolers), M.steel));
  }
  // 終端台（三台）
  const terminals = [[0, 24], [-11, -14], [0, -47]];
  const termScreens = [];
  for (const [x, z] of terminals) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(merge([T(G.cyl(0.9, 1.1, 0.9, 12), [0, 0.45, 0]), T(G.box(1.6, 0.9, 0.12), [0, 1.5, -0.2], [-0.3, 0, 0])]), M.steel));
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.75), new THREE.MeshBasicMaterial({ color: 0x40e8ff, transparent: true, opacity: 0.7 }));
    sc.position.set(0, 1.52, -0.13); sc.rotation.x = -0.3;
    g.add(sc); termScreens.push(sc.material);
    g.position.set(x, 0, z);
    group.add(g);
    circle(x, z, 1.0);
  }
  // 理查的全息投影（只在第二台終端的劇情中出現）
  const projector = new THREE.Mesh(merge([T(G.cyl(0.8, 0.9, 0.2, 16), [0, 0.1, 0])]), M.steel);
  projector.position.set(-11, 0, -19); group.add(projector);
  const richard = MonsterFactory.buildGroup('engineer', factionMaterials('holo'));
  richard.root.position.set(-11, 0.2, -19); richard.root.rotation.y = 0; richard.root.scale.setScalar(1.08);
  richard.root.visible = false;
  group.add(richard.root);
  const holoBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 2.4, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0x40e8ff, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  holoBeam.position.set(-11, 1.3, -19); holoBeam.visible = false; group.add(holoBeam);

  // ---------------- R4：核心大廳——啟示錄的全息核心
  const ring = new THREE.Mesh(new THREE.RingGeometry(ARENA.r - 0.3, ARENA.r, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x40e8ff, transparent: true, opacity: 0.3 }));
  ring.position.set(ARENA.x, 0.02, ARENA.z); group.add(ring);
  const floorRunes = new THREE.Mesh(new THREE.RingGeometry(6, 6.2, 6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x40e8ff, transparent: true, opacity: 0.25 }));
  floorRunes.position.set(ARENA.x, 0.03, ARENA.z); group.add(floorRunes);
  const core = new THREE.Group();
  const coreMat = new THREE.MeshBasicMaterial({ color: 0x40e8ff, wireframe: true, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
  const coreIn = new THREE.Mesh(new THREE.IcosahedronGeometry(3.2, 1), coreMat);
  const coreOut = new THREE.Mesh(new THREE.IcosahedronGeometry(5, 1), new THREE.MeshBasicMaterial({ color: 0x9ff0ff, wireframe: true, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false }));
  const coreHeart = new THREE.Mesh(G.sphere(1.2, 16, 12), new THREE.MeshStandardMaterial({ color: 0x041820, emissive: 0x9ff0ff, emissiveIntensity: 2.4 }));
  const rings = [0, 1, 2].map((i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(6.5 + i * 0.8, 0.05, 4, 64), new THREE.MeshBasicMaterial({ color: 0x40e8ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })); m.rotation.x = Math.PI / 2 + i * 0.4; core.add(m); return m; });
  core.add(coreIn, coreOut, coreHeart);
  core.position.set(0, 9, -84);
  group.add(core);
  group.add(new THREE.Mesh(T(merge([T(G.cyl(4, 4.6, 1, 24), [0, 0.5, 0]), T(G.cyl(0.5, 0.8, 8, 8), [0, 4, 0])]), [0, 0, -84]), M.steel));
  circle(0, -84, 4.4);
  // 標示
  const sign = (t, sub, col, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(4, 1.25), new THREE.MeshBasicMaterial({ map: signTexture(t, sub, col), transparent: true })); m.position.set(x, y, z); group.add(m); };
  sign('SUPERINTELLIGENCE', '第一數據中心・冷卻區', '#40e8ff', 0, 4.6, 40.7);
  sign('儲存區 S-01', 'SOUL ARCHIVE', '#9ff0ff', 0, 4.4, 6.7);
  sign('核心區', 'APOCALYPSE CORE', '#ff5070', 0, 4.4, -39.3);

  // ---------------- 監視器（掃描光錐）
  const cameras = [];
  const camMat = new THREE.MeshStandardMaterial({ color: 0x1a1c22, roughness: 0.4, metalness: 0.7 });
  const camLens = new THREE.MeshStandardMaterial({ color: 0x300008, emissive: 0xff2a48, emissiveIntensity: 2.4 });
  const addCam = (x, z, yaw, range = 13, fov = 1.15, sweep = 0.65, speed = 0.55) => {
    const head = new THREE.Group();
    head.add(new THREE.Mesh(T(G.box(0.4, 0.3, 0.7), [0, 0, 0.2]), camMat));
    head.add(new THREE.Mesh(T(G.cyl(0.1, 0.1, 0.05, 10), [0, 0, 0.56], [Math.PI / 2, 0, 0]), camLens));
    head.position.set(x, 3.6, z);
    group.add(head);
    group.add(new THREE.Mesh(T(G.cyl(0.05, 0.05, 0.6, 5), [x, 3.9, z]), camMat));
    const coneMat = new THREE.MeshBasicMaterial({ color: 0xff5050, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide });
    const cone = new THREE.Mesh(new THREE.CircleGeometry(range, 24, Math.PI / 2 - fov / 2, fov).rotateX(-Math.PI / 2).rotateY(Math.PI), coneMat);
    // CircleGeometry 從 +x 方向起算；轉成以 +z 為前方
    cone.position.set(x, 0.04, z);
    group.add(cone);
    cameras.push({ x, z, yaw, range, fov, sweep, speed, ph: r() * 6, head, cone, coneMat });
  };
  addCam(8.6, 44, -Math.PI / 2, 9, 1.0, 0.5);
  addCam(-22.2, 30, Math.PI / 2); addCam(22.2, 16, -Math.PI / 2); addCam(0, 39.4, Math.PI, 12, 1.0, 0.9, 0.4);
  addCam(-22.2, -4, Math.PI / 2); addCam(22.2, -20, -Math.PI / 2); addCam(-22.2, -32, Math.PI / 2, 12); addCam(0, 5.4, Math.PI, 12, 1.0, 0.9, 0.4);

  // ---------------- 光源
  const lights = [];
  const addLight = (x, y, z, c, i, d) => { const l = new THREE.PointLight(c, i, d, 1.6); l.position.set(x, y, z); group.add(l); lights.push({ l, base: i, ph: r() * 10 }); };
  addLight(0, 6, 52, 0x80c8ff, 16, 24);
  addLight(0, 6, 24, 0x80e8ff, 20, 28);
  addLight(-10, 5, -12, 0x9fd8ff, 18, 26);
  addLight(10, 5, -28, 0x9fd8ff, 14, 22);
  addLight(0, 12, -72, 0x60e0ff, 36, 44);
  const coreLight = lights[lights.length - 1];

  let fxT = 0, holoOn = false, coreBoost = 0;
  const baseAmb = ambient.intensity, baseHemi = hemi.intensity, baseKey = key.intensity;
  const isBlocked = (x, z) => { for (const b of blocks) if (x > b[0] - 1 && x < b[2] + 1 && z > b[1] - 1 && z < b[3] + 1) return true; return false; };
  const roomOf = (x, z) => (z > 40 ? 0 : z > 6 ? 1 : z > -40 ? 2 : 3);
  return {
    id: 'dataCenter',
    group, occluders,
    start: { x: 0, z: 56 },
    arena: ARENA,
    cameras, gates,
    minimapBounds: B,
    mapPaths: [[-22.5, -87.5, 22.5, 62]],
    mapBlocks: blocks,
    landmarks: [
      { x: 0, z: 52, label: '冷卻水道' }, { x: 0, z: 24, label: '靈魂墓園' }, { x: -11, z: -14, label: '終端大廳' }, { x: 0, z: -66, label: '核心大廳' },
    ],
    hazards: [],
    isBlocked, roomOf,
    onEvent(id) {
      holoOn = id === 'terminal2';
      richard.root.visible = holoOn; holoBeam.visible = holoOn;
      if (id === 'confront' || id === 'boss') coreBoost = 1;
    },
    update(dt, ctx, time) {
      const p = ctx.player.pos;
      key.position.set(p.x - 10, 50, p.z + 25);
      key.target.position.set(p.x, 0, p.z);
      for (const l of lights) l.l.intensity = l.base * (0.92 + Math.sin(time * 1.7 + l.ph) * 0.08);
      coreLight.l.intensity = coreLight.base * (1 + coreBoost * 0.6);
      core.rotation.y += dt * (0.25 + coreBoost * 0.4);
      coreIn.rotation.x += dt * 0.3; coreOut.rotation.z -= dt * 0.15;
      rings.forEach((m, i) => { m.rotation.z += dt * (0.4 + i * 0.2) * (i % 2 ? 1 : -1); });
      coreHeart.scale.setScalar(1 + Math.sin(time * 2.2) * 0.08 + coreBoost * 0.2);
      for (const m of termScreens) m.opacity = 0.55 + Math.sin(time * 3) * 0.15;
      soulMat.emissiveIntensity = 1.3 + Math.sin(time * 1.3) * 0.4;
      if (holoOn) {
        richard.root.visible = Math.sin(time * 37) > -0.85;
        animateGroup(richard, { anim: 'idle', t: time, at: 0, time, phase: 0, speed: 0, seed: 2 });
        holoBeam.material.opacity = 0.08 + Math.sin(time * 9) * 0.03;
      }
      fxT -= dt;
      if (fxT <= 0) {
        fxT = 0.05;
        const [mx, mz] = mistSpots[Math.floor(Math.random() * mistSpots.length)];
        if (Math.abs(mz - p.z) < 30) ctx.particles.emit({ x: mx + (Math.random() - 0.5) * 2, y: 0.2, z: mz + (Math.random() - 0.5) * 8, count: 1, speed: 0.2, up: 0.6, color: 0xb8d8ff, size: 0.9, size1: 1.8, life: 2, drag: 0.5 });
        if (p.z > 4 && p.z < 42 && Math.random() < 0.5) { const [gx, gz] = ghostSpots[Math.floor(Math.random() * ghostSpots.length)]; ctx.particles.emit({ x: gx, y: 0.6 + Math.random() * 2, z: gz, count: 1, speed: 0.2, up: 0.5, color: 0x9ff0ff, size: 0.22, life: 2.5, drag: 0 }); }
        if (p.z < -40 && Math.random() < 0.6) ctx.particles.emit({ x: (Math.random() - 0.5) * 30, y: 0.3, z: -66 + (Math.random() - 0.5) * 30, count: 1, speed: 0, up: 0, dir: [0, 1.5, -4], color: 0x40e8ff, size: 0.2, life: 3, drag: 0 });
      }
      const dk = ctx.skills ? ctx.skills.darken : 0;
      const k = 1 - dk * 0.7;
      ambient.intensity = baseAmb * k;
      hemi.intensity = baseHemi * k;
      key.intensity = baseKey * (1 - dk * 0.6);
    },
    setShadows(on) { key.castShadow = on; },
    dispose() {
      scene.remove(group);
      group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
    },
  };
}
