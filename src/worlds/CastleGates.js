// 第十三章：審判之日——白骨城堡外。
// 由南往北：城門（起點，背後是白骨城堡）→ 政府軍封鎖線（沙包、拒馬、軍卡、探照燈）
// → 城外的古老墓園 → 崩塌的城牆廢墟 → 北方斷崖上的努阿登陸平台（Boss 戰場）。
// 天空被一艘巨大的努阿母艦遮蔽：同心環緩緩旋轉，金色的光束不斷掃過大地。
import * as THREE from 'three';
import { GothicBuildingFactory as GB, envMaterials } from '../models/GothicBuildingFactory.js';
import { groundTexture, stoneTexture } from '../models/Materials.js';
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
/** 母艦底部：金色的幾何光紋與一圈圈艙窗 */
function hullTexture(seed) {
  const r = rng(seed);
  return canvasTex(1024, 1024, (g, S) => {
    g.fillStyle = '#0c0b14'; g.fillRect(0, 0, S, S);
    const c = S / 2;
    g.strokeStyle = 'rgba(255,214,140,0.35)';
    for (let k = 1; k < 14; k++) { g.lineWidth = k % 3 ? 1 : 3; g.beginPath(); g.arc(c, c, k * 36, 0, Math.PI * 2); g.stroke(); }
    for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; g.lineWidth = i % 4 ? 1 : 2.5; g.beginPath(); g.moveTo(c + Math.cos(a) * 60, c + Math.sin(a) * 60); g.lineTo(c + Math.cos(a) * 500, c + Math.sin(a) * 500); g.stroke(); }
    for (let i = 0; i < 900; i++) {
      const a = r() * Math.PI * 2, d = 70 + r() * 430;
      g.fillStyle = r() < 0.8 ? 'rgba(255,220,150,0.8)' : 'rgba(255,120,200,0.8)';
      g.fillRect(c + Math.cos(a) * d, c + Math.sin(a) * d, 2 + r() * 3, 2);
    }
    const rg = g.createRadialGradient(c, c, 0, c, c, 120);
    rg.addColorStop(0, 'rgba(255,240,200,1)'); rg.addColorStop(0.4, 'rgba(255,200,120,0.6)'); rg.addColorStop(1, 'rgba(255,200,120,0)');
    g.fillStyle = rg; g.beginPath(); g.arc(c, c, 120, 0, Math.PI * 2); g.fill();
  });
}
/** 努阿登陸平台的符文地紋 */
function runeFloorTexture() {
  return canvasTex(1024, 1024, (g, S) => {
    g.fillStyle = '#34364a'; g.fillRect(0, 0, S, S);
    const c = S / 2;
    g.strokeStyle = '#d0a850'; g.lineWidth = 6;
    for (const rr of [480, 400, 250, 120]) { g.beginPath(); g.arc(c, c, rr, 0, Math.PI * 2); g.stroke(); }
    g.lineWidth = 3;
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.beginPath(); g.moveTo(c + Math.cos(a) * 120, c + Math.sin(a) * 120); g.lineTo(c + Math.cos(a) * 480, c + Math.sin(a) * 480); g.stroke(); }
    g.fillStyle = '#c86aa8'; g.font = '40px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const glyphs = '◬⟁⌬⟡◈⧫⟐◇⟠⧖';
    for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2; g.save(); g.translate(c + Math.cos(a) * 440, c + Math.sin(a) * 440); g.rotate(a + Math.PI / 2); g.fillText(glyphs[i % glyphs.length], 0, 0); g.restore(); }
  });
}

export function buildCastleGates(scene, collision, quality) {
  const M = envMaterials();
  const group = new THREE.Group();
  scene.add(group);
  const occluders = [];
  const blocks = [];
  const r = rng(1313);
  const B = { minX: -40, maxX: 40, minZ: -88, maxZ: 64 };
  collision.bounds = B;
  const ARENA = { x: 0, z: -66, r: 19 };
  const box = (x0, z0, x1, z1) => { collision.addBox((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2); blocks.push([x0, z0, x1, z1]); };
  const circle = (x, z, rr) => collision.addCircle(x, z, rr);
  const used = [];
  const free = (x, z, rad) => {
    if (Math.abs(x) < 4) return false; // 主路
    if (Math.hypot(x - ARENA.x, z - ARENA.z) < ARENA.r + 3) return false;
    for (const u of used) if (Math.hypot(u[0] - x, u[1] - z) < u[2] + rad) return false;
    return true;
  };

  // ---------------- 光照：母艦遮天，只剩金色的天光與冷冽的探照燈
  scene.background = new THREE.Color(0x0a0912);
  scene.fog = new THREE.FogExp2(0x16131c, 0.011);
  const hemi = new THREE.HemisphereLight(0xc8b8a0, 0x2a2430, 1.6);
  const ambient = new THREE.AmbientLight(0x4a4258, 1.2);
  const key = new THREE.DirectionalLight(0xffe0b0, 2.0);
  key.position.set(-20, 70, -30);
  key.castShadow = quality.shadows;
  if (quality.shadows) {
    key.shadow.mapSize.set(2048, 2048);
    const c = key.shadow.camera;
    c.left = -30; c.right = 30; c.top = 30; c.bottom = -30; c.near = 10; c.far = 170;
    key.shadow.bias = -0.0008; key.shadow.normalBias = 0.04;
  }
  group.add(hemi, ambient, key, key.target);

  // ---------------- 地面與道路
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(360, 360), new THREE.MeshStandardMaterial({ map: groundTexture(), color: 0x8a8478, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; group.add(ground);
  const pathTex = stoneTexture(31, [62, 58, 60]); pathTex.repeat.set(1.5, 32);
  const path = new THREE.Mesh(new THREE.PlaneGeometry(6, 150), new THREE.MeshStandardMaterial({ map: pathTex, color: 0x9a9498, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1 }));
  path.rotation.x = -Math.PI / 2; path.position.set(0, 0.02, -8); path.receiveShadow = true; group.add(path);

  // ---------------- 白骨城堡（起點背後）：城牆、雙塔、城門
  {
    const wallMat = M.blackStone || M.darkStone;
    const wall = new THREE.Mesh(merge([T(G.box(30, 11, 4), [-21, 5.5, 72]), T(G.box(30, 11, 4), [21, 5.5, 72]), T(G.box(12, 4, 4), [0, 9, 72])]), wallMat);
    wall.castShadow = true; group.add(wall);
    const merlons = [];
    for (let x = -35; x <= 35; x += 2.2) merlons.push(T(G.box(1.2, 1.2, 4.2), [x, x > -6 && x < 6 ? 11.6 : 11.6, 72]));
    group.add(new THREE.Mesh(merge(merlons), wallMat));
    for (const x of [-9, 9]) { const t = GB.tower(3.4, 18); t.position.set(x, 0, 72); group.add(t); }
    for (const x of [-28, 28]) { const t = GB.tower(4, 24); t.position.set(x, 0, 78); group.add(t); }
    const keep = GB.tower(6, 34); keep.position.set(0, 0, 92); group.add(keep);
    // 敞開的城門：瑟蕾娜剛剛從這裡走出來
    const doorL = new THREE.Mesh(G.box(3, 6.5, 0.4), M.iron); doorL.position.set(-4.4, 3.25, 69.6); doorL.rotation.y = -1.1; group.add(doorL);
    const doorR = doorL.clone(); doorR.position.x = 4.4; doorR.rotation.y = 1.1; group.add(doorR);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(6, 7), new THREE.MeshBasicMaterial({ color: 0x8a40ff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.position.set(0, 3.5, 72.2); glow.rotation.y = Math.PI; group.add(glow);
    box(-36, 70, -6, 74); box(6, 70, 36, 74);
  }

  // ---------------- 政府軍封鎖線（z 26～50）
  const sandbags = [], barriers = [], trucks = [];
  const sandRow = (cx, cz, len, rot) => {
    for (let i = 0; i < len; i++) {
      const o = (i - (len - 1) / 2) * 0.9;
      const x = cx + Math.cos(rot) * o, z = cz - Math.sin(rot) * o;
      sandbags.push(T(G.capsule(0.22, 0.5, 3, 6), [x, 0.22, z], [0, rot, Math.PI / 2]), T(G.capsule(0.22, 0.5, 3, 6), [x + 0.2, 0.6, z], [0, rot, Math.PI / 2]));
    }
    const hw = Math.abs(Math.cos(rot)) * len * 0.45 + 0.4, hd = Math.abs(Math.sin(rot)) * len * 0.45 + 0.4;
    box(cx - hw, cz - hd, cx + hw, cz + hd);
  };
  // 呈半月形包圍城門
  for (const [x, z, rot] of [[-14, 46, 0.5], [14, 46, -0.5], [-22, 40, 1.0], [22, 40, -1.0], [-10, 36, 0.2], [10, 36, -0.2]]) { sandRow(x, z, 6, rot); used.push([x, z, 4]); }
  for (const [x, z] of [[-6, 30], [6, 30], [-18, 28], [18, 28], [-28, 32], [28, 32]]) {
    barriers.push(T(G.box(2.4, 0.9, 0.5), [x, 0.45, z]), T(G.box(2.6, 0.2, 0.8), [x, 0.1, z]));
    box(x - 1.3, z - 0.4, x + 1.3, z + 0.4); used.push([x, z, 2]);
  }
  const bagMesh = new THREE.Mesh(merge(sandbags), new THREE.MeshStandardMaterial({ color: 0x7a6a4c, roughness: 1 }));
  bagMesh.castShadow = true; group.add(bagMesh);
  group.add(new THREE.Mesh(merge(barriers), new THREE.MeshStandardMaterial({ color: 0x9a968c, roughness: 0.9 })));
  const truckMat = new THREE.MeshStandardMaterial({ color: 0x4a5040, roughness: 0.8 });
  for (const [x, z, ry] of [[-26, 48, 0.4], [26, 48, -0.4], [-30, 22, 1.4], [30, 22, -1.4]]) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(merge([T(G.box(2.4, 1.6, 5.2), [0, 1.5, 0]), T(G.box(2.4, 1.3, 1.8), [0, 1.35, 3.4]), T(G.box(2.5, 0.3, 7.2), [0, 0.7, 0.8])]), truckMat));
    g.add(new THREE.Mesh(merge([-2, 0.4, 3.2].flatMap((zz) => [T(G.cyl(0.5, 0.5, 0.4, 12), [1.25, 0.5, zz], [0, 0, Math.PI / 2]), T(G.cyl(0.5, 0.5, 0.4, 12), [-1.25, 0.5, zz], [0, 0, Math.PI / 2])])), M.iron));
    g.add(new THREE.Mesh(T(G.box(2.1, 0.6, 0.05), [0, 1.7, 4.31]), new THREE.MeshStandardMaterial({ color: 0x101418, roughness: 0.1, metalness: 0.8 })));
    g.position.set(x, 0, z); g.rotation.y = ry; group.add(g); trucks.push(g);
    g.userData.occluder = true; occluders.push(g);
    circle(x, z, 2.2); circle(x + Math.sin(ry) * 2.6, z + Math.cos(ry) * 2.6, 2.0); used.push([x, z, 5]);
  }
  // 探照燈塔
  const spots = [];
  for (const [x, z] of [[-20, 52], [20, 52], [-32, 12], [32, 12]]) {
    group.add(new THREE.Mesh(merge([T(G.cyl(0.12, 0.12, 6, 6), [x - 0.6, 3, z]), T(G.cyl(0.12, 0.12, 6, 6), [x + 0.6, 3, z]), T(G.box(1.6, 0.2, 1.6), [x, 6, z])]), M.iron));
    const head = new THREE.Mesh(G.cyl(0.4, 0.3, 0.6, 10), new THREE.MeshStandardMaterial({ color: 0x202020, emissive: 0xe8f0ff, emissiveIntensity: 1.5 }));
    head.position.set(x, 6.5, z); group.add(head);
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 4, 20, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xd8e8ff, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    cone.geometry.translate(0, -10, 0);
    const pivot = new THREE.Group(); pivot.position.set(x, 6.5, z); pivot.add(cone); group.add(pivot);
    spots.push({ pivot, ph: r() * 6, x, z });
    circle(x, z, 1.1); used.push([x, z, 2]);
  }
  // 指揮帳篷（伊蓮娜的前線指揮所）
  {
    const tent = new THREE.Mesh(merge([T(G.cone(3.2, 2.6, 4), [0, 2.4, 0], [0, Math.PI / 4, 0]), T(G.cyl(2.26, 2.26, 1.2, 4, true), [0, 0.6, 0], [0, Math.PI / 4, 0])]), new THREE.MeshStandardMaterial({ color: 0x5a6048, roughness: 1, side: THREE.DoubleSide }));
    tent.position.set(16, 0, 56); group.add(tent);
    const flag = new THREE.Mesh(G.box(1.4, 0.9, 0.03), new THREE.MeshStandardMaterial({ color: 0x2a5a9a, roughness: 0.9, side: THREE.DoubleSide }));
    flag.position.set(18.6, 4.6, 56); group.add(flag);
    group.add(new THREE.Mesh(T(G.cyl(0.05, 0.05, 5.2, 6), [18, 2.6, 56]), M.iron));
    circle(16, 56, 2.4); used.push([16, 56, 4]);
  }

  // ---------------- 古老墓園（z -12～26）
  const tombGeos = GB.tombstoneGeos();
  const tombs = tombGeos.map(() => []);
  for (let gx = -36; gx <= 36; gx += 3.2) for (let gz = -12; gz <= 24; gz += 3.4) {
    if (r() < 0.45) continue;
    const x = gx + (r() - 0.5) * 1.2, z = gz + (r() - 0.5);
    if (!free(x, z, 1)) continue;
    tombs[Math.floor(r() * tombGeos.length)].push({ x, z, rot: (r() - 0.5) * 0.5, tilt: (r() - 0.5) * 0.3, s: 0.9 + r() * 0.5 });
  }
  const tm = new THREE.Matrix4(), tq = new THREE.Quaternion(), te = new THREE.Euler(), tp = new THREE.Vector3(), ts = new THREE.Vector3();
  tombs.forEach((arr, v) => {
    const mesh = new THREE.InstancedMesh(tombGeos[v], v % 2 ? M.tombMoss : M.tomb, Math.max(1, arr.length));
    mesh.count = arr.length;
    arr.forEach((t, i) => { te.set(t.tilt, t.rot, t.tilt * 0.5); tq.setFromEuler(te); tp.set(t.x, 0, t.z); ts.setScalar(t.s); tm.compose(tp, tq, ts); mesh.setMatrixAt(i, tm); collision.addCircle(t.x, t.z, 0.38 * t.s); });
    mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh);
  });
  for (const [x, z, s] of [[-24, 8, 1], [24, 2, 2], [-22, -8, 3]]) {
    const m = GB.mausoleum(s); m.position.set(x, 0, z); m.rotation.y = x > 0 ? -Math.PI / 2 : Math.PI / 2;
    group.add(m); occluders.push(m);
    const c = m.userData.colliders[0]; collision.addBox(x, z, c.hd, c.hw); used.push([x, z, 5]);
  }

  // ---------------- 崩塌的城牆廢墟（z -48～-14）
  const ruins = [];
  for (let i = 0; i < 16; i++) {
    let x, z, k = 0;
    do { x = (r() - 0.5) * 70; z = -16 - r() * 30; k++; } while (!free(x, z, 3) && k < 40);
    if (k >= 40) continue;
    const w = 3 + r() * 5, h = 1.2 + r() * 3.6, ry = (r() - 0.5) * 0.6;
    ruins.push(T(G.box(w, h, 1.1), [x, h / 2, z], [0, ry, (r() - 0.5) * 0.08]));
    for (let j = 0; j < 4; j++) ruins.push(T(G.box(0.6 + r(), 0.4 + r() * 0.5, 0.6 + r()), [x + (r() - 0.5) * w, 0.2, z + 1 + r() * 1.5], [r(), r(), r()]));
    collision.addBox(x, z, w / 2 * Math.abs(Math.cos(ry)) + 0.6, 0.8);
    used.push([x, z, w / 2 + 1]);
  }
  const ruinMesh = new THREE.Mesh(merge(ruins), M.stone || M.darkStone);
  ruinMesh.castShadow = true; ruinMesh.receiveShadow = true; group.add(ruinMesh);
  const treeGeos = [GB.deadTreeGeo(4), GB.deadTreeGeo(5)];
  const trees = [[], []];
  for (let i = 0; i < 30; i++) { let x, z, k = 0; do { x = (r() - 0.5) * 76; z = 26 - r() * 76; k++; } while (!free(x, z, 1.5) && k < 30); if (k >= 30) continue; trees[i % 2].push({ x, z, s: 1 + r() * 0.8, rot: r() * 6 }); used.push([x, z, 1.5]); }
  for (let i = 0; i < 60; i++) { const a = r() * Math.PI * 2; trees[i % 2].push({ x: Math.sin(a) * 60 * (1 + r() * 0.3), z: -12 + Math.cos(a) * 90 * (1 + r() * 0.2), s: 1.6 + r() * 1.4, rot: r() * 6, out: true }); }
  trees.forEach((arr, v) => {
    const mesh = new THREE.InstancedMesh(treeGeos[v], M.tree, arr.length);
    arr.forEach((t, i) => { te.set(0, t.rot, 0); tq.setFromEuler(te); tp.set(t.x, 0, t.z); ts.setScalar(t.s); tm.compose(tp, tq, ts); mesh.setMatrixAt(i, tm); if (!t.out) collision.addCircle(t.x, t.z, 0.35 * t.s); });
    mesh.castShadow = true; group.add(mesh);
  });

  // ---------------- 北方斷崖：努阿登陸平台
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(19, 19.6, 0.5, 6), new THREE.MeshStandardMaterial({ map: runeFloorTexture(), color: 0xc8c8d4, roughness: 0.55, metalness: 0.25, emissive: 0x302410, emissiveIntensity: 0.4 }));
  pad.position.set(ARENA.x, 0.25, ARENA.z); pad.rotation.y = Math.PI / 6; pad.receiveShadow = true; group.add(pad);
  const padRing = new THREE.Mesh(new THREE.TorusGeometry(19.3, 0.08, 4, 6), new THREE.MeshStandardMaterial({ color: 0x403010, emissive: 0xffdc90, emissiveIntensity: 1.1 }));
  padRing.rotation.set(Math.PI / 2, 0, Math.PI / 6); padRing.position.set(ARENA.x, 0.52, ARENA.z); group.add(padRing);
  const obMat = new THREE.MeshStandardMaterial({ color: 0xb8bac8, roughness: 0.35, metalness: 0.35 });
  const obGlow = new THREE.MeshStandardMaterial({ color: 0x403010, emissive: 0xffdc90, emissiveIntensity: 2.4 });
  const obelisks = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const x = ARENA.x + Math.cos(a) * 17, z = ARENA.z + Math.sin(a) * 17;
    if (z > ARENA.z + 12) continue; // 南側入口
    const g = new THREE.Group();
    g.add(new THREE.Mesh(merge([T(G.cyl(0.4, 0.9, 7, 4), [0, 3.5, 0]), T(G.cone(0.4, 1.4, 4), [0, 7.7, 0])]), obMat));
    const cr = new THREE.Mesh(G.oct(0.5), obGlow); cr.position.y = 9.2; g.add(cr);
    g.position.set(x, 0, z); group.add(g); obelisks.push(cr);
    circle(x, z, 1.0);
  }
  // 斷崖：平台北緣之外是深谷
  const cliff = new THREE.Mesh(new THREE.BoxGeometry(200, 60, 60), new THREE.MeshStandardMaterial({ color: 0x0a0910, roughness: 1 }));
  cliff.position.set(0, -30.2, -118); group.add(cliff);
  box(-60, -100, 60, -88);
  // 從母艦垂下、照在平台上的接引光柱
  const liftMat = new THREE.MeshBasicMaterial({ color: 0xffdc90, transparent: true, opacity: 0.03, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const lift = new THREE.Mesh(new THREE.CylinderGeometry(3, 5, 140, 24, 1, true), liftMat);
  lift.position.set(ARENA.x, 70, ARENA.z - 14); group.add(lift);

  // ---------------- 天空：努阿母艦
  const ship = new THREE.Group();
  const hullMat = new THREE.MeshBasicMaterial({ map: hullTexture(7), fog: false });
  const under = new THREE.Mesh(new THREE.CircleGeometry(220, 64), hullMat);
  under.rotation.x = Math.PI / 2; ship.add(under);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(220, 48, 12, 0, Math.PI * 2, 0, 0.32), new THREE.MeshBasicMaterial({ color: 0x07060c, fog: false, side: THREE.DoubleSide }));
  dome.position.y = -210; ship.add(dome);
  const rings = [];
  for (const [rr, w, sp] of [[90, 2.2, 0.02], [150, 3, -0.012], [205, 2, 0.008]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, w, 4, 96), new THREE.MeshBasicMaterial({ color: 0xffdc90, transparent: true, opacity: 0.55, fog: false }));
    ring.rotation.x = Math.PI / 2; ring.position.y = -3; ship.add(ring); rings.push({ ring, sp });
  }
  ship.position.set(0, 135, -40);
  group.add(ship);
  // 掃過大地的金色光束
  const sweeps = [];
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: 0.025, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  for (let i = 0; i < 5; i++) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 5, 140, 12, 1, true), beamMat);
    group.add(b); sweeps.push({ b, ph: r() * 10, cx: (r() - 0.5) * 120, cz: -20 + (r() - 0.5) * 140, rr: 20 + r() * 30 });
  }
  const goldLight = new THREE.PointLight(0xffdc90, 10, 45, 1.6);
  goldLight.position.set(ARENA.x, 14, ARENA.z); group.add(goldLight);

  let fxT = 0;
  const baseAmb = ambient.intensity, baseHemi = hemi.intensity, baseKey = key.intensity;
  const isBlocked = (x, z) => {
    for (const b of blocks) if (x > b[0] - 1 && x < b[2] + 1 && z > b[1] - 1 && z < b[3] + 1) return true;
    return false;
  };
  return {
    id: 'castleGates',
    group, occluders,
    start: { x: 0, z: 58 },
    arena: ARENA,
    bossArea: { x: ARENA.x, z: ARENA.z, r: 16 },
    minimapBounds: B,
    mapPaths: [[-3, -60, 3, 64], [-19, -85, 19, -47]],
    mapBlocks: blocks,
    landmarks: [{ x: 0, z: 66, label: '白骨城堡' }, { x: 0, z: 40, label: '封鎖線' }, { x: 0, z: 6, label: '墓園' }, { x: 0, z: -30, label: '城牆廢墟' }, { x: 0, z: -66, label: '登陸平台' }],
    hazards: [],
    isBlocked,
    update(dt, ctx, time) {
      const p = ctx.player.pos;
      key.position.set(p.x - 20, 70, p.z - 30);
      key.target.position.set(p.x, 0, p.z);
      for (const rg of rings) rg.ring.rotation.z += rg.sp * dt;
      for (const s of sweeps) {
        const x = s.cx + Math.sin(time * 0.15 + s.ph) * s.rr, z = s.cz + Math.cos(time * 0.11 + s.ph) * s.rr;
        s.b.position.set(x, 70, z);
      }
      for (const s of spots) { s.pivot.rotation.set(0.6 + Math.sin(time * 0.4 + s.ph) * 0.25, Math.sin(time * 0.3 + s.ph) * 1.2 + (s.x > 0 ? 0.6 : -0.6) + (s.z > 30 ? Math.PI : 0), 0); }
      for (const o of obelisks) { o.rotation.y += dt; o.position.y = 9.2 + Math.sin(time * 1.5 + o.id) * 0.2; }
      liftMat.opacity = 0.03 + Math.sin(time * 1.3) * 0.01;
      fxT -= dt;
      if (fxT <= 0) {
        fxT = 0.06;
        // 母艦灑落的金色光塵
        ctx.particles.emit({ x: p.x + (Math.random() - 0.5) * 40, y: 16, z: p.z + (Math.random() - 0.5) * 40, count: 1, speed: 0.2, up: -1.0, color: Math.random() < 0.8 ? 0xffe0a0 : 0xa898b8, size: 0.2, life: 7, drag: 0.1 });
        if (Math.hypot(p.x - ARENA.x, p.z - ARENA.z) < 40) { const a = Math.random() * Math.PI * 2, rr = Math.random() * 7; ctx.particles.emit({ x: ARENA.x + Math.cos(a) * rr * 0.6, y: 0.6, z: ARENA.z - 14 + Math.sin(a) * rr * 0.6, count: 1, speed: 0, up: 5, color: 0xffdc90, size: 0.3, life: 3, drag: 0 }); }
      }
      const dk = ctx.skills ? ctx.skills.darken : 0;
      ambient.intensity = baseAmb * (1 - dk * 0.7); hemi.intensity = baseHemi * (1 - dk * 0.7); key.intensity = baseKey * (1 - dk * 0.6);
    },
    setShadows(on) { key.castShadow = on; },
    dispose() { scene.remove(group); group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); },
  };
}
