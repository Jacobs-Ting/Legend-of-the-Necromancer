// 第九章：方舟地堡 — 人類最後的據點。由南往北：被炸開的外門隧道 → 生活區與醫療區 → 訊號屏蔽陣列
// → 指揮走廊 → 反應爐大廳（掘城巨蟲的戰場）。紅色警示燈旋轉、日光燈閃爍，倖存者縮在牆邊。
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
/** 鋼板地面：方格接縫、防滑紋、髒污 */
function plateTexture(seed) {
  const r = rng(seed);
  return canvasTex(512, 512, (g, S) => {
    g.fillStyle = '#4a4e56'; g.fillRect(0, 0, S, S);
    const n = 4, c = S / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const v = 70 + r() * 18;
      g.fillStyle = `rgb(${v},${v + 3},${v + 9})`; g.fillRect(x * c + 2, y * c + 2, c - 4, c - 4);
      g.fillStyle = 'rgba(30,32,38,0.35)';
      for (let k = 0; k < 40; k++) { const px = x * c + 8 + r() * (c - 16), py = y * c + 8 + r() * (c - 16); g.save(); g.translate(px, py); g.rotate((k % 2 ? 1 : -1) * 0.7); g.fillRect(-5, -1.2, 10, 2.4); g.restore(); }
      g.fillStyle = 'rgba(20,20,24,0.8)'; for (const [ox, oy] of [[8, 8], [c - 8, 8], [8, c - 8], [c - 8, c - 8]]) { g.beginPath(); g.arc(x * c + ox, y * c + oy, 2.5, 0, Math.PI * 2); g.fill(); }
    }
    for (let i = 0; i < 18; i++) { const x = r() * S, y = r() * S, rr = 20 + r() * 50; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(20,18,16,0.4)'); gr.addColorStop(1, 'rgba(20,18,16,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
  });
}
/** 牆面：混凝土＋底部黃黑警示條紋 */
function wallTexture(seed) {
  const r = rng(seed);
  return canvasTex(256, 256, (g, S) => {
    g.fillStyle = '#6a6c70'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 2500; i++) { const v = 80 + r() * 40; g.fillStyle = `rgba(${v},${v},${v + 4},0.3)`; g.fillRect(r() * S, r() * S, 2, 2); }
    g.fillStyle = 'rgba(40,40,44,0.6)'; g.fillRect(0, S * 0.5, S, 3);
    for (let x = -S; x < S * 2; x += 32) { g.fillStyle = '#c8a020'; g.beginPath(); g.moveTo(x, S); g.lineTo(x + 16, S); g.lineTo(x + 16 + 24, S - 24); g.lineTo(x + 24, S - 24); g.closePath(); g.fill(); }
    g.fillStyle = 'rgba(20,20,20,0.9)'; g.fillRect(0, S - 26, S, 2);
  });
}
function signTexture(text, sub, color) {
  return canvasTex(512, 160, (g, W, H) => {
    g.fillStyle = 'rgba(8,10,12,0.95)'; g.fillRect(0, 0, W, H);
    g.strokeStyle = color; g.lineWidth = 5; g.strokeRect(8, 8, W - 16, H - 16);
    g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = color; g.shadowBlur = 12;
    g.font = 'bold 58px "Noto Sans TC", sans-serif'; g.fillText(text, W / 2, H * 0.42);
    g.font = '26px "Noto Sans TC", sans-serif'; g.fillText(sub, W / 2, H * 0.78);
  });
}

export function buildBunker(scene, collision, quality) {
  const M = envMaterials();
  const group = new THREE.Group();
  scene.add(group);
  const occluders = [];
  const blocks = [];
  const r = rng(9090);
  const B = { minX: -21.5, maxX: 21.5, minZ: -87.5, maxZ: 62 };
  collision.bounds = B;
  const ARENA = { x: 0, z: -66, r: 19 };
  const box = (x0, z0, x1, z1) => { collision.addBox((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2); blocks.push([x0, z0, x1, z1]); };
  const circle = (x, z, rr) => collision.addCircle(x, z, rr);

  // ---------------- 光照：地底的冷白日光燈＋紅色警示燈
  scene.background = new THREE.Color(0x07080a);
  scene.fog = new THREE.FogExp2(0x0c0d10, 0.012);
  const hemi = new THREE.HemisphereLight(0xc8d0e0, 0x2a2420, 1.9);
  const ambient = new THREE.AmbientLight(0x4a4c58, 1.5);
  const key = new THREE.DirectionalLight(0xe0e8ff, 1.4);
  key.position.set(10, 50, 20);
  key.castShadow = quality.shadows;
  if (quality.shadows) {
    key.shadow.mapSize.set(2048, 2048);
    const c = key.shadow.camera;
    c.left = -30; c.right = 30; c.top = 30; c.bottom = -30; c.near = 10; c.far = 140;
    key.shadow.bias = -0.0008; key.shadow.normalBias = 0.04;
  }
  group.add(hemi, ambient, key, key.target);

  // ---------------- 地面
  const pt = plateTexture(5); pt.repeat.set(6, 20);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(48, 156), new THREE.MeshStandardMaterial({ map: pt, color: 0xc8ccd4, roughness: 0.55, metalness: 0.45 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -13); floor.receiveShadow = true;
  group.add(floor);
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(200, 300), new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 1 }));
  outer.rotation.x = -Math.PI / 2; outer.position.set(0, -0.03, -13);
  group.add(outer);
  // 地面導引線（黃色）
  const guide = [];
  for (let z = 60; z > -44; z -= 4) guide.push(T(G.box(0.3, 0.01, 2.2), [0, 0.012, z]));
  group.add(new THREE.Mesh(merge(guide), new THREE.MeshBasicMaterial({ color: 0xc8a020, transparent: true, opacity: 0.45 })));

  // ---------------- 牆
  const wt = wallTexture(3); wt.repeat.set(1, 1);
  const wallMat = new THREE.MeshStandardMaterial({ map: wt, color: 0xb0b2b8, roughness: 0.9 });
  const wall = (x0, z0, x1, z1, h) => {
    const w = x1 - x0, d = z1 - z0;
    const geo = new THREE.BoxGeometry(w, h, d);
    const uv = geo.attributes.uv; const sc = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * sc[f][0] / 4, uv.getY(k) * sc[f][1] / 4); }
    const m = new THREE.Mesh(geo, wallMat);
    m.position.set((x0 + x1) / 2, h / 2, (z0 + z1) / 2);
    m.castShadow = true; m.receiveShadow = true;
    const g = new THREE.Group(); g.add(m);
    // 牆頂的日光燈條
    g.add(new THREE.Mesh(T(G.box(w > d ? w * 0.7 : 0.22, 0.06, w > d ? 0.22 : d * 0.7), [(x0 + x1) / 2, h + 0.04, (z0 + z1) / 2]), lampMat));
    g.userData.occluder = true; occluders.push(g);
    group.add(g);
    box(x0, z0, x1, z1);
  };
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x405060, emissive: 0xd8f0ff, emissiveIntensity: 1.0 });
  wall(-24, -89, -21.5, 62, 5); wall(21.5, -89, 24, 62, 5); wall(-24, -90, 24, -87.5, 6);
  // 隔間牆（寬門洞，讓敵人能從鄰室湧入）
  const DOORS = [38, 6, -24, -44];
  const dw = [7, 9, 8, 9];
  DOORS.forEach((z, i) => { wall(-21.5, z - 0.6, -dw[i], z + 0.6, 3); wall(dw[i], z - 0.6, 21.5, z + 0.6, 3); });
  // 門框
  const frames = [];
  DOORS.forEach((z, i) => { for (const sx of [-1, 1]) frames.push(T(G.box(0.8, 3.6, 1.6), [sx * dw[i], 1.8, z])); frames.push(T(G.box(dw[i] * 2 + 1.6, 0.5, 1.6), [0, 3.6, z])); });
  const frameMesh = new THREE.Mesh(merge(frames), M.steel);
  group.add(frameMesh);

  // ---------------- R1：被炸開的外門隧道（z 38～62）
  {
    // 炸飛的圓形防爆門
    const door = new THREE.Mesh(merge([T(G.cyl(4.2, 4.2, 0.8, 28), [0, 0, 0]), T(G.torus(3.6, 0.18, 6, 28), [0, 0.45, 0], [Math.PI / 2, 0, 0]), ...[0, 1, 2, 3].map((k) => T(G.box(7.6, 0.2, 0.5), [0, 0.5, 0], [0, k * Math.PI / 4, 0]))]), M.steel);
    door.position.set(-12, 0.9, 50); door.rotation.set(0.25, 0.4, 0.15);
    group.add(door); circle(-12, 50, 3.6);
    // 殘骸與軌道
    const debris = [];
    for (let i = 0; i < 40; i++) debris.push(T(G.dodeca(0.25 + r() * 0.6), [(r() - 0.5) * 36, 0.15, 40 + r() * 22], [r() * 3, r() * 3, 0], [1, 0.6, 1]));
    group.add(new THREE.Mesh(merge(debris), M.concrete));
    const rails = [];
    for (const x of [-1.5, 1.5]) rails.push(T(G.box(0.15, 0.1, 24), [x + 10, 0.05, 50]));
    for (let z = 39; z < 62; z += 1.2) rails.push(T(G.box(4, 0.08, 0.3), [10, 0.04, z]));
    group.add(new THREE.Mesh(merge(rails), M.iron));
    // 沙包掩體
    const bags = [];
    for (const [x, z, ry] of [[-4, 42, 0], [5, 44, 0.3], [14, 40, -0.2], [-16, 41, 0.4]]) {
      for (let i = 0; i < 5; i++) bags.push(T(G.capsule(0.28, 0.6, 3, 6), [x + (i - 2) * 0.75, 0.28 + (i % 2) * 0.05, z], [0, ry, Math.PI / 2]));
      for (let i = 0; i < 4; i++) bags.push(T(G.capsule(0.26, 0.6, 3, 6), [x + (i - 1.5) * 0.75, 0.75, z], [0, ry, Math.PI / 2]));
      circle(x, z, 1.6);
    }
    group.add(new THREE.Mesh(merge(bags), new THREE.MeshStandardMaterial({ color: 0x6a6048, roughness: 1 })));
  }
  // ---------------- R2：生活區與醫療區（z 6～38）
  const survivors = [];
  {
    const bunks = [];
    for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) {
      const x = sx * 18.5, z = 33 - i * 6.5;
      bunks.push(T(G.box(2.2, 0.15, 4.2), [x, 0.6, z]), T(G.box(2.2, 0.15, 4.2), [x, 1.9, z]), ...[[-1, -2], [1, -2], [-1, 2], [1, 2]].map(([a, b]) => T(G.box(0.1, 2.4, 0.1), [x + a, 1.2, z + b])));
      box(x - 1.2, z - 2.2, x + 1.2, z + 2.2);
    }
    group.add(new THREE.Mesh(merge(bunks), M.steel));
    const mats = [];
    for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) { mats.push(T(G.box(2, 0.15, 4), [sx * 18.5, 0.75, 33 - i * 6.5]), T(G.box(2, 0.15, 4), [sx * 18.5, 2.05, 33 - i * 6.5])); }
    group.add(new THREE.Mesh(merge(mats), new THREE.MeshStandardMaterial({ color: 0x3a4a5a, roughness: 1 })));
    // 醫療區：病床、隔簾、紅十字
    const beds = [], curtains = [];
    for (const [x, z] of [[-6, 24], [-3, 26.5], [3, 26.5], [6, 24], [-6, 15], [6, 15]]) {
      beds.push(T(G.box(1.1, 0.5, 2.2), [x, 0.5, z]), T(G.box(1.0, 0.12, 0.6), [x, 0.8, z - 0.75]));
      circle(x, z, 1.0);
    }
    for (const [x, z] of [[-8, 20], [8, 20]]) curtains.push(T(G.box(0.05, 2.2, 7), [x, 1.3, z]));
    group.add(new THREE.Mesh(merge(beds), new THREE.MeshStandardMaterial({ color: 0xd8dce0, roughness: 0.6 })));
    group.add(new THREE.Mesh(merge(curtains), new THREE.MeshStandardMaterial({ color: 0x8ab0a8, roughness: 0.9, transparent: true, opacity: 0.75, side: THREE.DoubleSide })));
    const cross = new THREE.Mesh(merge([T(G.box(1.6, 0.4, 0.02), [0, 0, 0]), T(G.box(0.4, 1.6, 0.02), [0, 0, 0])]), new THREE.MeshStandardMaterial({ color: 0x300000, emissive: 0xff3030, emissiveIntensity: 1.6 }));
    cross.position.set(0, 4.2, 37.3); group.add(cross);
    // 倖存者（縮在醫療區兩側）
    const surMats = factionMaterials('enemy');
    for (const [x, z, ry] of [[-10.5, 27, 1.2], [-11, 23, 1.5], [-10, 18, 1.9], [10.5, 27, -1.2], [11, 22, -1.5], [10.4, 16, -2.0], [-2.5, 30, 3.1], [2.8, 31, 3.3]]) {
      const g = MonsterFactory.buildGroup('engineer', surMats);
      g.root.position.set(x, -0.35, z); g.root.rotation.y = ry; g.root.scale.setScalar(0.95);
      group.add(g.root);
      survivors.push({ g, ph: r() * 10 });
      circle(x, z, 0.45);
    }
  }
  // ---------------- R3：訊號屏蔽陣列（z -24～6）
  const coils = [];
  {
    const coilMat = new THREE.MeshStandardMaterial({ color: 0x8a5a30, roughness: 0.35, metalness: 0.8 });
    const glowMat = new THREE.MeshStandardMaterial({ color: 0x200830, emissive: 0x9a60ff, emissiveIntensity: 1.8 });
    for (const [x, z] of [[-18, 2], [18, 2], [-18, -10], [18, -10], [-18, -20], [18, -20]]) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(merge([T(G.cyl(1.0, 1.2, 0.5, 12), [0, 0.25, 0]), T(G.cyl(0.35, 0.35, 4.2, 10), [0, 2.4, 0])]), M.steel));
      g.add(new THREE.Mesh(merge([0, 1, 2, 3, 4, 5, 6].map((i) => T(G.torus(0.55, 0.12, 6, 16), [0, 1.0 + i * 0.5, 0], [Math.PI / 2, 0, 0]))), coilMat));
      const top = new THREE.Mesh(G.sphere(0.5, 12, 9), glowMat); top.position.y = 4.8; g.add(top);
      g.position.set(x, 0, z); group.add(g); circle(x, z, 1.2);
      coils.push(top);
    }
    // 伺服器機櫃與電纜
    const racks = [], leds = [];
    for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) {
      const x = sx * 9, z = 2 - i * 9;
      racks.push(T(G.box(1.2, 2.4, 2.8), [x, 1.2, z]));
      for (let k = 0; k < 6; k++) leds.push(T(G.box(0.02, 0.05, 0.08), [x - sx * 0.61, 0.5 + k * 0.32, z - 1 + (k % 3) * 0.8]));
      box(x - 0.6, z - 1.4, x + 0.6, z + 1.4);
    }
    group.add(new THREE.Mesh(merge(racks), M.steel));
    group.add(new THREE.Mesh(merge(leds), M.neonCyan));
    const cables = [];
    for (let i = 0; i < 10; i++) cables.push(T(G.torus(1.5 + r() * 2, 0.07, 4, 14, Math.PI * 0.7), [(r() - 0.5) * 30, 0.06, -9 + (r() - 0.5) * 26], [Math.PI / 2, 0, r() * 6]));
    group.add(new THREE.Mesh(merge(cables), M.iron));
  }
  // ---------------- R4：指揮走廊（z -44～-24）
  const screens = [];
  {
    const cons = [];
    for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) {
      const x = sx * 16, z = -28 - i * 6;
      cons.push(T(G.box(2.6, 1.0, 1.4), [x, 0.5, z]), T(G.box(2.4, 1.2, 0.12), [x + sx * 0.4, 1.6, z], [0, sx * Math.PI / 2, 0]));
      box(x - 1.3, z - 0.7, x + 1.3, z + 0.7);
      const sc = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.0), new THREE.MeshBasicMaterial({ color: i % 2 ? 0x30c0ff : 0xff3040, transparent: true, opacity: 0.55 }));
      sc.position.set(x + sx * 0.33, 1.6, z); sc.rotation.y = -sx * Math.PI / 2;
      group.add(sc); screens.push({ m: sc.material, ph: r() * 10 });
    }
    group.add(new THREE.Mesh(merge(cons), M.steel));
    // 戰術地圖桌
    const tbl = new THREE.Mesh(merge([T(G.cyl(2.2, 2.4, 0.9, 16), [0, 0.45, 0])]), M.steel);
    tbl.position.set(0, 0, -34); group.add(tbl); circle(0, -34, 2.3);
    const holo = new THREE.Mesh(new THREE.CircleGeometry(2, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x30c0ff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
    holo.position.set(0, 0.95, -34); group.add(holo); screens.push({ m: holo.material, ph: 1, base: 0.35 });
  }
  // ---------------- R5：反應爐大廳（Boss 戰場）
  let reactorCore;
  {
    const ring = new THREE.Mesh(new THREE.RingGeometry(ARENA.r - 0.6, ARENA.r, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xc8a020, transparent: true, opacity: 0.4 }));
    ring.position.set(ARENA.x, 0.02, ARENA.z); group.add(ring);
    const g = new THREE.Group();
    g.add(new THREE.Mesh(merge([T(G.cyl(5, 5.6, 1.2, 24), [0, 0.6, 0]), T(G.cyl(3.2, 3.2, 14, 20, true), [0, 7, 0]), T(G.torus(3.4, 0.3, 6, 24), [0, 4, 0], [Math.PI / 2, 0, 0]), T(G.torus(3.4, 0.3, 6, 24), [0, 9, 0], [Math.PI / 2, 0, 0])]), M.steel));
    reactorCore = new THREE.Mesh(G.cyl(2.4, 2.4, 12, 20), new THREE.MeshStandardMaterial({ color: 0x082030, emissive: 0x60c8ff, emissiveIntensity: 1.6, transparent: true, opacity: 0.85 }));
    reactorCore.position.y = 7; g.add(reactorCore);
    g.position.set(0, 0, -91);
    group.add(g);
    const pipes = [];
    for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) pipes.push(T(G.cyl(0.4, 0.4, 40, 10), [sx * (20.6 - i * 0.9), 1 + i * 1.1, -66], [Math.PI / 2, 0, 0]));
    group.add(new THREE.Mesh(merge(pipes), M.steel));
  }
  // ---------------- 標示牌
  const sign = (t, sub, col, x, y, z, ry = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(4, 1.25), new THREE.MeshBasicMaterial({ map: signTexture(t, sub, col), transparent: true })); m.position.set(x, y, z); m.rotation.y = ry; group.add(m); };
  sign('方舟 ARK-01', '反抗軍總部', '#ffd060', 0, 4.4, 38.7);
  sign('醫療區', 'MEDICAL', '#ff5050', -14, 3.8, 6.7);
  sign('屏蔽陣列', 'SHIELD ARRAY', '#b080ff', 14, 3.8, 6.7);
  sign('指揮走廊', 'COMMAND', '#60c8ff', 0, 4.4, -23.3);
  sign('反應爐', 'REACTOR', '#ffb040', 0, 4.4, -43.3);

  // ---------------- 光源：日光燈＋旋轉的紅色警示燈
  const lights = [];
  const addLight = (x, y, z, c, i, d, kind = 'steady') => { const l = new THREE.PointLight(c, i, d, 1.6); l.position.set(x, y, z); group.add(l); lights.push({ l, base: i, ph: r() * 10, kind }); };
  addLight(0, 6, 50, 0xd8e8ff, 18, 26, 'flicker');
  addLight(0, 6, 22, 0xd8e8ff, 22, 28);
  addLight(0, 6, -9, 0xc8b0ff, 18, 26);
  addLight(0, 6, -34, 0xd8e8ff, 16, 24, 'flicker');
  addLight(0, 10, -70, 0x80c8ff, 30, 40);
  for (const [x, z] of [[-20, 40], [20, 8], [-20, -22], [20, -46]]) addLight(x, 4.2, z, 0xff2020, 26, 22, 'alarm');
  const beacons = [];
  for (const [x, z] of [[-20.8, 40], [20.8, 8], [-20.8, -22], [20.8, -46]]) {
    const b = new THREE.Group();
    b.add(new THREE.Mesh(G.cyl(0.3, 0.3, 0.4, 10), new THREE.MeshStandardMaterial({ color: 0x400000, emissive: 0xff2020, emissiveIntensity: 2.4 })));
    const fan = new THREE.Mesh(new THREE.ConeGeometry(1.4, 5, 16, 1, true).translate(0, -2.5, 0).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff2020, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    b.add(fan);
    b.position.set(x, 4.4, z); group.add(b); beacons.push(b);
  }

  let fxT = 0;
  const baseAmb = ambient.intensity, baseHemi = hemi.intensity, baseKey = key.intensity;
  const isBlocked = (x, z) => { for (const b of blocks) if (x > b[0] - 1 && x < b[2] + 1 && z > b[1] - 1 && z < b[3] + 1) return true; return false; };
  return {
    id: 'bunker',
    group, occluders,
    start: { x: 0, z: 56 },
    arena: ARENA,
    minimapBounds: B,
    mapPaths: [[-21.5, -87.5, 21.5, 62]],
    mapBlocks: blocks,
    landmarks: [
      { x: 0, z: 52, label: '外門隧道' }, { x: 0, z: 20, label: '醫療區' }, { x: 0, z: -9, label: '屏蔽陣列' }, { x: 0, z: -34, label: '指揮走廊' }, { x: 0, z: -66, label: '反應爐大廳' },
    ],
    hazards: [],
    isBlocked,
    update(dt, ctx, time) {
      const p = ctx.player.pos;
      key.position.set(p.x + 10, 50, p.z + 20);
      key.target.position.set(p.x, 0, p.z);
      for (const l of lights) {
        let k = 1;
        if (l.kind === 'flicker') k = Math.sin(time * 19 + l.ph) > 0.88 || Math.sin(time * 2.3 + l.ph) > 0.95 ? 0.2 : 0.95;
        else if (l.kind === 'alarm') k = 0.35 + Math.max(0, Math.sin(time * 4 + l.ph)) * 0.9;
        l.l.intensity = l.base * k;
      }
      for (const b of beacons) b.rotation.y += dt * 4;
      for (const s of screens) s.m.opacity = (s.base || 0.55) * (0.75 + Math.sin(time * 3 + s.ph) * 0.15 + (Math.sin(time * 37 + s.ph) > 0.9 ? -0.4 : 0));
      for (const c of coils) c.material.emissiveIntensity = 1.4 + Math.sin(time * 5) * 0.5;
      reactorCore.material.emissiveIntensity = 1.4 + Math.sin(time * 1.7) * 0.4;
      reactorCore.rotation.y += dt * 0.5;
      for (const s of survivors) animateGroup(s.g, { anim: 'idle', t: time, at: 0, time: time + s.ph, phase: 0, speed: 0, seed: s.ph });
      fxT -= dt;
      if (fxT <= 0) {
        fxT = 0.08;
        // 天花板落下的灰塵（被巨蟲震動）
        ctx.particles.emit({ x: p.x + (Math.random() - 0.5) * 30, y: 7, z: p.z + (Math.random() - 0.5) * 30, count: 1, speed: 0, up: -2, color: 0x8a8680, size: 0.12, life: 3, drag: 0 });
        if (Math.random() < 0.3) ctx.particles.emit({ x: (Math.random() < 0.5 ? -18 : 18), y: 4.8, z: -9 + (Math.random() - 0.5) * 24, count: 1, speed: 1.5, up: 0.5, color: 0xb080ff, size: 0.15, life: 0.4 });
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
