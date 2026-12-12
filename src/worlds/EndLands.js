// 第六章：終結之地 — 被撕碎的世界拼貼。前五章土地的碎片（墓園、瘟疫城鎮、教堂、深淵、皇城）
// 被觸手與混沌結晶縫合在虛空中；天空是緩緩睜開的異次元巨眼，眼之王座（最終決戰）周圍竄出巨大觸手。
import * as THREE from 'three';
import { GothicBuildingFactory as GB, envMaterials } from '../models/GothicBuildingFactory.js';
import { softDotTexture } from '../models/Materials.js';
import { G, T, merge } from '../models/geo.js';

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/** 虛空岩地面：暗紫岩面＋發光裂紋 */
function voidGroundTexture(seed = 3) {
  const r = rng(seed);
  const S = 512;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#17121f'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 900; i++) {
    const v = 18 + r() * 26;
    g.fillStyle = `rgba(${v + 6},${v},${v + 12},${0.35 + r() * 0.4})`;
    g.fillRect(r() * S, r() * S, 2 + r() * 18, 2 + r() * 14);
  }
  g.lineCap = 'round';
  // 大塊石板接縫
  g.strokeStyle = 'rgba(6,4,10,0.7)'; g.lineWidth = 2;
  for (let k = 0; k < 18; k++) { const x = r() * S, y = r() * S; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 160, y + (r() - 0.5) * 160); g.stroke(); }
  // 少量細微的混沌脈絡
  for (let k = 0; k < 5; k++) {
    let x = r() * S, y = r() * S;
    g.strokeStyle = r() < 0.6 ? 'rgba(48,255,200,0.28)' : 'rgba(170,80,255,0.25)';
    g.lineWidth = 0.8 + r() * 0.8;
    g.beginPath(); g.moveTo(x, y);
    for (let j = 0; j < 9; j++) { x += (r() - 0.5) * 40; y += (r() - 0.5) * 40; g.lineTo(x, y); }
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

/** 巨眼虹膜貼圖 */
function irisTexture() {
  const S = 256;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, '#000000'); gr.addColorStop(0.18, '#000000'); gr.addColorStop(0.22, '#f0ff60');
  gr.addColorStop(0.5, '#7acc20'); gr.addColorStop(0.85, '#1a4020'); gr.addColorStop(1, '#0a0a0a');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  g.strokeStyle = 'rgba(0,0,0,0.5)';
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * Math.PI * 2;
    g.lineWidth = 1 + (i % 3);
    g.beginPath(); g.moveTo(S / 2 + Math.cos(a) * S * 0.22, S / 2 + Math.sin(a) * S * 0.22); g.lineTo(S / 2 + Math.cos(a) * S * 0.48, S / 2 + Math.sin(a) * S * 0.48); g.stroke();
  }
  // 直立的瞳孔
  g.fillStyle = '#000'; g.beginPath(); g.ellipse(S / 2, S / 2, S * 0.06, S * 0.2, 0, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildEndLands(scene, collision, quality) {
  const M = envMaterials();
  const group = new THREE.Group();
  scene.add(group);
  const occluders = [];
  const blocks = [];
  const r = rng(66613);
  const B = { minX: -42, maxX: 42, minZ: -100, maxZ: 62 };
  collision.bounds = B;
  const circle = (x, z, rr) => { collision.addCircle(x, z, rr); blocks.push([x - rr, z - rr, x + rr, z + rr]); };
  const occl = (obj) => { obj.userData.occluder = true; occluders.push(obj); return obj; };
  const ARENA = { x: 0, z: -78, r: 21 };

  // ---------------- 光照：病態的青綠與紫
  scene.background = new THREE.Color(0x05030a);
  scene.fog = new THREE.FogExp2(0x120a1e, 0.0098);
  const hemi = new THREE.HemisphereLight(0xa8c8d8, 0x201030, 1.55);
  const ambient = new THREE.AmbientLight(0x48386a, 1.15);
  const key = new THREE.DirectionalLight(0xc0ffe8, 1.9);
  key.position.set(10, 60, -30);
  key.castShadow = quality.shadows;
  if (quality.shadows) {
    key.shadow.mapSize.set(2048, 2048);
    const c = key.shadow.camera;
    c.left = -30; c.right = 30; c.top = 30; c.bottom = -30; c.near = 10; c.far = 160;
    key.shadow.bias = -0.0008; key.shadow.normalBias = 0.04;
  }
  group.add(hemi, ambient, key, key.target);

  // ---------------- 漂浮的大地：主島＋懸垂的岩底
  const gt = voidGroundTexture(17);
  gt.repeat.set(6, 11);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(88, 166), new THREE.MeshStandardMaterial({ map: gt, color: 0xc8c0d8, roughness: 0.9, emissive: 0x30ffc8, emissiveMap: gt, emissiveIntensity: 0.07 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, -19); ground.receiveShadow = true;
  group.add(ground);
  // 島緣：不規則岩塊＋向下懸垂的岩錐
  const rim = [], under = [];
  const edge = (x, z) => {
    rim.push({ x, z, y: -0.1, s: 1.4 + r() * 1.6, ry: r() * 6, rx: r() * 0.4 });
    under.push({ x, z, y: -3 - r() * 4, sx: 2.2 + r() * 2, sy: 6 + r() * 10, sz: 2.2 + r() * 2, rx: Math.PI, ry: r() * 6 });
  };
  for (let x = -44; x <= 44; x += 3.2) { edge(x + (r() - 0.5) * 2, 63 + r() * 1.5); edge(x + (r() - 0.5) * 2, -101 - r() * 1.5); }
  for (let z = -100; z <= 62; z += 3.2) { edge(-43 - r() * 1.5, z + (r() - 0.5) * 2); edge(43 + r() * 1.5, z + (r() - 0.5) * 2); }
  const tm = new THREE.Matrix4(), tq = new THREE.Quaternion(), te = new THREE.Euler(), tp = new THREE.Vector3(), ts = new THREE.Vector3();
  const inst = (geo, mat, list, cast = true) => {
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((o, i) => { te.set(o.rx || 0, o.ry || 0, o.rz || 0); tq.setFromEuler(te); tp.set(o.x, o.y || 0, o.z); ts.set(o.sx ?? o.s ?? 1, o.sy ?? o.s ?? 1, o.sz ?? o.s ?? 1); tm.compose(tp, tq, ts); im.setMatrixAt(i, tm); });
    im.castShadow = cast; im.receiveShadow = true;
    group.add(im);
    return im;
  };
  inst(G.dodeca(1), M.voidRock, rim, false);
  inst(G.cone(0.6, 1, 6), M.voidRock, under, false);
  const place = (obj, x, z, ry = 0, s = 1, y = 0) => { obj.position.set(x, y, z); obj.rotation.y = ry; obj.scale.setScalar(s); group.add(obj); return obj; };

  // ---------------- 碎片一：墓園（z 34～60）——傾斜的墓碑與枯樹
  const tombGeos = GB.tombstoneGeos();
  tombGeos.forEach((geo, gi) => {
    const list = [];
    for (let i = 0; i < 16; i++) {
      const x = (r() - 0.5) * 70, z = 36 + r() * 24;
      if (Math.abs(x) < 5) continue;
      list.push({ x, z, ry: r() * 6, rz: (r() - 0.5) * 0.5, rx: (r() - 0.5) * 0.4, s: 1 + r() * 0.4 });
      if (gi === 0 && i % 3 === 0) collision.addCircle(x, z, 0.5);
    }
    inst(geo, M.tomb, list);
  });
  const treeGeo = GB.deadTreeGeo(5);
  const trees = [[-24, 50], [26, 44], [-34, 38], [33, 56]];
  inst(treeGeo, M.tree, trees.map(([x, z]) => ({ x, z, s: 1.3, ry: r() * 6, rz: (r() - 0.5) * 0.3 })));
  for (const [x, z] of trees) circle(x, z, 0.6);

  // ---------------- 碎片二：瘟疫城鎮（z 8～32）——歪斜、倒懸的木屋
  for (const [x, z, ry, tilt] of [[-24, 24, 0.4, 0.12], [24, 18, -0.6, -0.15], [-30, 10, 1.4, 0.08], [30, 28, 2.6, 0.1]]) {
    const h = GB.timberHouse(Math.floor(r() * 5), true);
    h.position.set(x, 0, z); h.rotation.set(0, ry, tilt);
    group.add(h); occl(h);
    circle(x, z, 4.2);
  }
  // 倒懸在空中的屋子
  const floaters = [];
  const addFloater = (obj, x, y, z, spin) => { obj.position.set(x, y, z); group.add(obj); floaters.push({ obj, y, spin, ph: r() * 6 }); return obj; };
  { const h = GB.timberHouse(2, true); h.rotation.set(Math.PI, 0.5, 0.2); addFloater(h, -54, 10, 20, 0.05); }
  { const h = GB.timberHouse(3, true); h.rotation.set(Math.PI * 0.85, 1.6, 0); addFloater(h, 56, 12, 6, -0.04); }

  // ---------------- 碎片三：墮落教堂（z -18～6）——傾倒的石柱與漂浮的彩窗
  const pillarGeo = GB.pillarGeo(12);
  const pillars = [];
  for (const [x, z, rz, rx] of [[-14, 2, 0.15, 0], [14, -2, -0.22, 0.05], [-12, -12, -0.08, 0.1], [12, -14, 0.3, 0], [-26, -6, 0, 0], [26, -10, 0.05, 0]]) { pillars.push({ x, z, rz, rx, s: 1 }); circle(x, z, 1.1); }
  inst(pillarGeo, M.stone, pillars);
  // 倒懸的石柱（從天空垂下）
  inst(pillarGeo, M.stone, [{ x: -48, z: -6, y: 4, rx: Math.PI, rz: 0.3, s: 1.3 }, { x: 49, z: -16, y: 2, rx: Math.PI, rz: -0.25, s: 1.1 }], false);
  const glassShards = [];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(T(G.box(2.4, 4.2, 0.1), [0, 0, 0]), M.glass);
    addFloater(m, (i % 2 ? 1 : -1) * (46 + r() * 10), 4 + r() * 8, -18 + r() * 24, 0.2 + r() * 0.3);
    m.rotation.set(r(), r() * 6, r());
    glassShards.push(m);
  }

  // ---------------- 碎片四：深淵（z -44～-20）——紫晶簇與「往上流」的熔岩裂縫
  const crystalGeo = GB.crystalClusterGeo(6, 3.2, 31);
  const crystals = [[-22, -26], [24, -30], [-30, -40], [28, -42], [-12, -38], [14, -22]];
  inst(crystalGeo, M.abyssCrystal, crystals.map(([x, z]) => ({ x, z, s: 0.9 + r() * 0.6, ry: r() * 6 })));
  for (const [x, z] of crystals) circle(x, z, 1.3);
  const lavaMat = new THREE.MeshStandardMaterial({ color: 0x3a0c00, emissive: 0xff5a10, emissiveIntensity: 2.0, polygonOffset: true, polygonOffsetFactor: -2 });
  const cracks = [];
  for (let i = 0; i < 10; i++) cracks.push(T(G.box(0.5 + r() * 0.6, 0.02, 4 + r() * 6), [(r() - 0.5) * 60, 0.03, -22 - r() * 22], [0, r() * 3, 0]));
  group.add(new THREE.Mesh(merge(cracks), lavaMat));
  const lavaSpots = [];
  for (let i = 0; i < 10; i++) lavaSpots.push([(r() - 0.5) * 60, -22 - r() * 22]);

  // ---------------- 碎片五：皇城（z -62～-46）——斷裂的騎士石像與倒插的旗桿
  for (const [x, z, ry] of [[-16, -50, 1.2], [16, -54, -1.4], [-28, -58, 0.4]]) { const k = place(GB.knightStatue(), x, z, ry); k.rotation.z = (r() - 0.5) * 0.4; circle(x, z, 1.2); }
  for (const [x, z] of [[-9, -48], [9, -48], [-22, -46], [22, -60]]) { const b = place(GB.bannerPole(7), x, z, r() * 6); b.rotation.z = (r() - 0.5) * 0.35; circle(x, z, 0.4); }
  { const b = GB.bannerPole(8); b.rotation.set(Math.PI, 0.3, 0); addFloater(b, 48, 10, -54, 0.08); }

  // ---------------- 散落全場的碎石、骸骨與混沌肉瘤（填滿中央通道兩側）
  const rubble = [], blobs = [], boneBits = [];
  for (let i = 0; i < 110; i++) {
    const x = (r() - 0.5) * 80, z = 60 - r() * 128;
    if (Math.abs(x) < 3.5) continue;
    rubble.push({ x, z, y: 0.1, s: 0.25 + r() * 0.5, ry: r() * 6, rx: r() });
  }
  inst(G.dodeca(1), M.voidRock, rubble, false);
  for (let i = 0; i < 40; i++) {
    const x = (r() - 0.5) * 70, z = 58 - r() * 120;
    if (Math.abs(x) < 4) continue;
    blobs.push({ x, z, y: 0.05, sx: 0.6 + r() * 1.2, sy: 0.3 + r() * 0.5, sz: 0.6 + r() * 1.2, ry: r() * 6 });
  }
  inst(G.sphere(1, 10, 8), M.chaosFlesh, blobs, false);
  for (let i = 0; i < 50; i++) {
    const x = (r() - 0.5) * 72, z = 60 - r() * 124;
    if (Math.abs(x) < 3) continue;
    boneBits.push({ x, z, y: 0.08, s: 0.6 + r() * 0.6, ry: r() * 6, rz: Math.PI / 2 });
  }
  inst(G.cyl(0.06, 0.08, 1.1, 5), M.bone, boneBits, false);
  // 深淵碎片中的巨獸顱骨
  { const sk = GB.giantSkull(); sk.position.set(-24, 0, -34); sk.rotation.set(0, 0.8, 0.15); group.add(sk); circle(-24, -34, 3.2); }

  // ---------------- 縫合：連接碎片的肉質觸手根與混沌結晶
  const roots = [];
  for (let i = 0; i < 26; i++) {
    const x = (r() - 0.5) * 70, z = 58 - r() * 120;
    if (Math.abs(x) < 5) continue;
    const len = 4 + r() * 7, a = r() * 6;
    roots.push(T(G.cyl(0.08, 0.35, len, 6), [x, 0.2, z], [Math.PI / 2 - 0.08, a, 0]));
  }
  group.add(new THREE.Mesh(merge(roots), M.chaosFlesh));
  const chaosCrys = [];
  for (let i = 0; i < 18; i++) { const x = (r() - 0.5) * 78, z = 60 - r() * 125; if (Math.abs(x) < 5) continue; chaosCrys.push({ x, z, s: 0.5 + r() * 0.8, ry: r() * 6, rz: (r() - 0.5) * 0.4 }); }
  inst(GB.crystalClusterGeo(5, 2.4, 77), M.voidGlow, chaosCrys, false);
  // 地面上的眼睛（會轉向女主角）
  const groundEyes = [];
  for (let i = 0; i < 14; i++) {
    const x = (r() - 0.5) * 76, z = 58 - r() * 118;
    if (Math.abs(x) < 4) continue;
    const eg = new THREE.Group();
    const lid = new THREE.Mesh(T(G.torus(0.42, 0.14, 6, 16), [0, 0, 0], [Math.PI / 2, 0, 0], [1, 1, 0.6]), M.chaosHide);
    const ball = new THREE.Mesh(T(G.sphere(0.36, 12, 9), [0, 0, 0]), M.bone);
    const iris = new THREE.Mesh(T(G.sphere(0.22, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.45), [0, 0, 0.18], [Math.PI / 2, 0, 0], [1, 0.5, 1]), M.chaosEye);
    const look = new THREE.Group(); look.add(ball, iris);
    eg.add(lid, look);
    eg.position.set(x, 0.12, z);
    group.add(eg);
    groundEyes.push(look);
  }

  // ---------------- 眼之王座（最終決戰，z -100～-62）
  const arenaRing = new THREE.Mesh(new THREE.RingGeometry(ARENA.r - 0.4, ARENA.r, 96), new THREE.MeshBasicMaterial({ color: 0x30ffc8, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
  arenaRing.rotation.x = -Math.PI / 2; arenaRing.position.set(ARENA.x, 0.05, ARENA.z);
  group.add(arenaRing);
  const rift = new THREE.Mesh(new THREE.CircleGeometry(4.2, 40), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  rift.rotation.x = -Math.PI / 2; rift.position.set(ARENA.x, 0.04, ARENA.z - 4);
  group.add(rift);
  const riftGlow = new THREE.Mesh(new THREE.RingGeometry(4.2, 5.6, 40), new THREE.MeshBasicMaterial({ color: 0x8040ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  riftGlow.rotation.x = -Math.PI / 2; riftGlow.position.copy(rift.position); riftGlow.position.y = 0.06;
  group.add(riftGlow);
  // 王座殘骸（魔皇的王座被撕裂後拋在一旁）
  const throne = GB.throne(); throne.position.set(-26, 0, -92); throne.rotation.set(0, 0.6, -0.12); group.add(throne);
  circle(-26, -92, 4);
  // 環繞決戰場的巨型觸手（裝飾，持續扭動）
  const bigTents = [];
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * 0.15 + (i / 6) * Math.PI * 1.7;
    const x = ARENA.x + Math.sin(a) * 31, z = ARENA.z + Math.cos(a) * 24;
    if (z > -58) continue;
    const root = new THREE.Group();
    root.position.set(x, -2, z);
    root.rotation.y = Math.atan2(ARENA.x - x, ARENA.z - z);
    group.add(root);
    const segs = [];
    let par = root;
    const n = 9, L = 2.6;
    for (let k = 0; k < n; k++) {
      const s = new THREE.Group();
      s.position.y = k === 0 ? 0 : L;
      const rr0 = 1.5 * (1 - k / n) + 0.15, rr1 = 1.5 * (1 - (k + 1) / n) + 0.15;
      const m = new THREE.Mesh(T(G.cyl(rr1, rr0, L, 9), [0, L / 2, 0]), M.chaosFlesh);
      m.castShadow = true;
      s.add(m);
      if (k % 2 === 1) s.add(new THREE.Mesh(merge([0.3, 0.7].map((f) => T(G.sphere(rr0 * 0.25, 6, 5), [0, L * f, rr0 * 0.85]))), M.voidGlow));
      par.add(s);
      segs.push(s);
      par = s;
    }
    bigTents.push({ segs, ph: r() * 6 });
    circle(x, z, 1.8);
  }

  // ---------------- 漂浮在虛空中的碎島
  for (let i = 0; i < 22; i++) {
    const side = i % 2 ? 1 : -1;
    const isl = new THREE.Group();
    const s = 2 + r() * 5;
    isl.add(new THREE.Mesh(T(G.cone(1, 2.2, 7), [0, -1.1, 0], [Math.PI, 0, 0]), M.voidRock));
    isl.add(new THREE.Mesh(T(G.cyl(1, 1, 0.3, 7), [0, 0, 0]), M.voidRock));
    if (r() < 0.5) isl.add(new THREE.Mesh(T(GB.crystalClusterGeo(4, 1.2, i + 3), [0, 0.1, 0]), M.voidGlow));
    isl.scale.setScalar(s);
    addFloater(isl, side * (52 + r() * 40), -6 + r() * 26, 70 - r() * 190, (r() - 0.5) * 0.1);
  }

  // ---------------- 天空：星空、異次元裂隙與巨眼
  const starGeo = new THREE.BufferGeometry();
  const sp = new Float32Array(900 * 3);
  for (let i = 0; i < 900; i++) {
    const u = r() * Math.PI * 2, v = Math.acos(r() * 1.6 - 0.6), R = 340;
    sp[i * 3] = Math.sin(v) * Math.cos(u) * R; sp[i * 3 + 1] = Math.cos(v) * R * 0.8 + 30; sp[i * 3 + 2] = Math.sin(v) * Math.sin(u) * R;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xb8e8ff, size: 1.4, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.8 }));
  group.add(stars);
  const EYE_POS = new THREE.Vector3(0, 110, -260);
  const sky = new THREE.Group();
  sky.position.copy(EYE_POS);
  group.add(sky);
  const riftRing = new THREE.Mesh(new THREE.RingGeometry(40, 70, 64), new THREE.MeshBasicMaterial({ color: 0x5a20c0, transparent: true, opacity: 0.35, fog: false, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  sky.add(riftRing);
  const lid = new THREE.Mesh(new THREE.SphereGeometry(38, 32, 24), new THREE.MeshBasicMaterial({ color: 0x0a0610, fog: false }));
  lid.scale.set(1.6, 1, 0.4);
  sky.add(lid);
  const eyeBall = new THREE.Group();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(30, 32, 24), new THREE.MeshBasicMaterial({ color: 0xd8d0b8, fog: false }));
  const irisMesh = new THREE.Mesh(new THREE.CircleGeometry(19, 48), new THREE.MeshBasicMaterial({ map: irisTexture(), fog: false }));
  irisMesh.position.z = 29.2;
  eyeBall.add(ball, irisMesh);
  sky.add(eyeBall);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDotTexture(), color: 0x30ffc8, transparent: true, opacity: 0.35, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  halo.scale.set(260, 260, 1);
  sky.add(halo);
  // 眼瞼：覆蓋在巨眼上的上下兩片（隨劇情慢慢睜開）
  const lidMat = new THREE.MeshBasicMaterial({ color: 0x120a18, fog: false });
  const upperLid = new THREE.Mesh(new THREE.SphereGeometry(31.5, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), lidMat);
  const lowerLid = new THREE.Mesh(new THREE.SphereGeometry(31.5, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), lidMat);
  sky.add(upperLid, lowerLid);
  // 裂隙中垂下的觸手剪影
  const skyTents = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const t0 = new THREE.Mesh(T(G.cone(4, 70, 7), [0, -35, 0], [0, 0, 0]), new THREE.MeshBasicMaterial({ color: 0x0c0814, fog: false }));
    t0.position.set(Math.cos(a) * 52, Math.sin(a) * 30, -6);
    t0.rotation.z = a + Math.PI / 2 + 0.3;
    sky.add(t0);
    skyTents.push({ m: t0, base: t0.rotation.z, ph: r() * 6 });
  }

  // ---------------- 光源
  const lights = [];
  const addLight = (x, y, z, c, i, d) => { const p = new THREE.PointLight(c, i, d, 1.5); p.position.set(x, y, z); group.add(p); lights.push({ light: p, base: i, ph: r() * 10 }); };
  addLight(0, 6, 48, 0x30ffc8, 20, 28);
  addLight(-14, 6, 20, 0x9a50ff, 22, 28);
  addLight(14, 6, -6, 0x30ffc8, 22, 28);
  addLight(0, 6, -32, 0xff6030, 24, 28);
  addLight(0, 7, -54, 0x9a50ff, 22, 26);
  addLight(0, 10, -78, 0x30ffc8, 55, 44);
  addLight(0, 3, -82, 0x8040ff, 30, 18);

  let fxT = 0, eyeOpen = 0.15;
  const baseAmb = ambient.intensity, baseHemi = hemi.intensity, baseKey = key.intensity;
  const _v = new THREE.Vector3();
  return {
    id: 'endLands',
    group, occluders,
    start: { x: 0, z: 56 },
    arena: ARENA,
    minimapBounds: B,
    mapPaths: [[-42, -100, 42, 62]],
    mapBlocks: blocks,
    landmarks: [
      { x: 0, z: 48, label: '墓園碎片' }, { x: 0, z: 20, label: '崩落的城鎮' }, { x: 0, z: -6, label: '倒懸聖堂' }, { x: 0, z: -32, label: '深淵裂谷' }, { x: 0, z: -54, label: '皇城殘骸' }, { x: 0, z: -78, label: '眼之王座' },
    ],
    hazards: [],
    /** 天空巨眼睜開的程度（0～1），由劇情與 Boss 控制 */
    setEyeOpen(v) { eyeOpen = Math.max(0, Math.min(1, v)); },
    update(dt, ctx, time) {
      const p = ctx.player.pos;
      key.position.set(p.x + 10, 60, p.z - 30);
      key.target.position.set(p.x, 0, p.z);
      for (const l of lights) l.light.intensity = l.base * (0.82 + Math.sin(time * 2.2 + l.ph) * 0.1 + Math.sin(time * 9 + l.ph) * 0.05);
      arenaRing.material.opacity = 0.25 + Math.sin(time * 1.6) * 0.1;
      riftGlow.material.opacity = 0.4 + Math.sin(time * 3) * 0.15;
      riftGlow.rotation.z += dt * 0.4;
      gt.offset.set(Math.sin(time * 0.05) * 0.01, time * 0.002);
      for (const f of floaters) { f.obj.position.y = f.y + Math.sin(time * 0.5 + f.ph) * 1.2; f.obj.rotation.y += f.spin * dt; }
      for (const e of groundEyes) { e.getWorldPosition(_v); e.rotation.y = Math.atan2(p.x - _v.x, p.z - _v.z); e.rotation.x = -0.9; }
      for (const t of bigTents) t.segs.forEach((s, k) => { s.rotation.x = Math.sin(time * 0.9 - k * 0.5 + t.ph) * 0.09 * (k ? 1 : 0.3) + (k ? 0.04 : -0.05); s.rotation.z = Math.cos(time * 0.7 - k * 0.45 + t.ph) * 0.07; });
      // 巨眼：注視女主角、隨劇情睜開
      _v.set(p.x, 0, p.z).sub(EYE_POS).normalize();
      eyeBall.lookAt(EYE_POS.x + _v.x * 100, EYE_POS.y + _v.y * 100, EYE_POS.z + _v.z * 100);
      const open = eyeOpen * (0.92 + Math.sin(time * 0.4) * 0.08);
      upperLid.rotation.x = -open * 1.25; lowerLid.rotation.x = open * 1.0;
      riftRing.rotation.z += dt * 0.05;
      riftRing.material.opacity = 0.25 + eyeOpen * 0.25;
      halo.material.opacity = 0.15 + eyeOpen * 0.35;
      for (const st of skyTents) st.m.rotation.z = st.base + Math.sin(time * 0.3 + st.ph) * 0.12;
      fxT -= dt;
      if (fxT <= 0) {
        fxT = 0.07;
        // 往上飄的虛空塵埃與「往上流」的熔岩火星
        ctx.particles.emit({ x: p.x + (Math.random() - 0.5) * 40, y: 0.3 + Math.random() * 2, z: p.z + (Math.random() - 0.5) * 40, count: 1, speed: 0.2, up: 1.2, color: Math.random() < 0.6 ? 0x30ffc8 : 0x9a50ff, size: 0.18, life: 4, drag: 0.1, colorJitter: 0.2 });
        const [lx, lz] = lavaSpots[Math.floor(Math.random() * lavaSpots.length)];
        if (Math.abs(lz - p.z) < 40) ctx.particles.emit({ x: lx + (Math.random() - 0.5) * 2, y: 0.2, z: lz + (Math.random() - 0.5) * 3, count: 1, speed: 0.2, up: 3.5, color: 0xff7030, size: 0.3, size1: 0.05, life: 2.2, drag: 0 });
      }
      const dk = ctx.skills ? ctx.skills.darken : 0;
      const nd = ctx.battle ? ctx.battle.nightDark || 0 : 0;
      const k = 1 - Math.max(dk * 0.7, nd * 0.75);
      ambient.intensity = baseAmb * k;
      hemi.intensity = baseHemi * k;
      key.intensity = baseKey * (1 - Math.max(dk * 0.6, nd * 0.7));
    },
    setShadows(on) { key.castShadow = on; },
    dispose() {
      scene.remove(group);
      group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
    },
  };
}
