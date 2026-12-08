// 第四章：深淵魔窟 — 巨大洞穴、紫色水晶洞、熔岩裂谷與熔岩池（傷害區）、古代魔物骨骼、骨龍巢穴
import * as THREE from 'three';
import { GothicBuildingFactory as GB, envMaterials } from '../models/GothicBuildingFactory.js';
import { softDotTexture } from '../models/Materials.js';
import { G, T, merge } from '../models/geo.js';

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/** 玄武岩地面：深灰帶紫色斑點；同時產生熔岩裂縫的發光貼圖 */
function basaltTextures(seed = 5) {
  const r = rng(seed);
  const S = 512;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#2a2630'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 1600; i++) {
    const v = 26 + r() * 30;
    g.fillStyle = `rgba(${v + 6},${v},${v + 12},${0.25 + r() * 0.4})`;
    const rr = 2 + r() * 18;
    g.beginPath(); g.arc(r() * S, r() * S, rr, 0, Math.PI * 2); g.fill();
  }
  // 板塊狀的玄武岩縫
  g.strokeStyle = 'rgba(8,6,12,0.6)'; g.lineWidth = 2;
  for (let i = 0; i < 40; i++) {
    let x = r() * S, y = r() * S;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 90; y += (r() - 0.5) * 90; g.lineTo(x, y); }
    g.stroke();
  }
  for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(150,80,220,${r() * 0.18})`; g.fillRect(r() * S, r() * S, 2, 2); }
  // 熔岩裂縫（emissive map）
  const e = document.createElement('canvas'); e.width = e.height = S;
  const eg = e.getContext('2d');
  eg.fillStyle = '#000'; eg.fillRect(0, 0, S, S);
  eg.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    let x = r() * S, y = r() * S;
    const pts = [[x, y]];
    for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 110; y += (r() - 0.5) * 110; pts.push([x, y]); }
    for (const [w, col] of [[7, 'rgba(255,60,10,0.18)'], [3, 'rgba(255,100,20,0.55)'], [1.2, 'rgba(255,190,110,0.9)']]) {
      eg.strokeStyle = col; eg.lineWidth = w;
      eg.beginPath(); eg.moveTo(pts[0][0], pts[0][1]);
      for (const p of pts) eg.lineTo(p[0], p[1]);
      eg.stroke();
    }
    // 同步在顏色貼圖畫出暗色裂縫
    g.strokeStyle = 'rgba(20,6,2,0.9)'; g.lineWidth = 6;
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
    for (const p of pts) g.lineTo(p[0], p[1]);
    g.stroke();
  }
  const mk = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
  return { map: mk(c), emissive: mk(e) };
}

/** 熔岩表面貼圖（可捲動） */
function lavaTexture(seed = 3) {
  const r = rng(seed);
  const S = 256;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#b02800'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 220; i++) {
    const x = r() * S, y = r() * S, rr = 6 + r() * 30;
    const gr = g.createRadialGradient(x, y, 0, x, y, rr);
    const hot = r() < 0.5;
    gr.addColorStop(0, hot ? 'rgba(255,220,120,0.8)' : 'rgba(40,8,2,0.7)');
    gr.addColorStop(1, hot ? 'rgba(255,120,20,0)' : 'rgba(60,10,2,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function buildAbyss(scene, collision, quality) {
  const M = envMaterials();
  const group = new THREE.Group();
  scene.add(group);
  const occluders = [];
  const blocks = [];
  const r = rng(40417);
  const B = { minX: -42, maxX: 42, minZ: -82, maxZ: 62 };
  collision.bounds = B;

  // ---------------- 光照：紫色冷光＋熔岩暖光
  scene.background = new THREE.Color(0x07040c);
  scene.fog = new THREE.FogExp2(0x160a1e, 0.012);
  const hemi = new THREE.HemisphereLight(0xa890d8, 0x3a1810, 1.6);
  const ambient = new THREE.AmbientLight(0x4a3466, 1.2);
  const key = new THREE.DirectionalLight(0xc0a8ff, 1.9);
  key.position.set(-20, 60, 20);
  key.castShadow = quality.shadows;
  if (quality.shadows) {
    key.shadow.mapSize.set(2048, 2048);
    const c = key.shadow.camera;
    c.left = -30; c.right = 30; c.top = 30; c.bottom = -30; c.near = 10; c.far = 160;
    key.shadow.bias = -0.0008; key.shadow.normalBias = 0.04;
  }
  group.add(hemi, ambient, key, key.target);

  // ---------------- 玄武岩地面（含發光熔岩裂縫）
  const bt = basaltTextures(11);
  bt.map.repeat.set(5, 8); bt.emissive.repeat.set(5, 8);
  const groundMat = new THREE.MeshStandardMaterial({ map: bt.map, emissiveMap: bt.emissive, emissive: 0xff6a20, emissiveIntensity: 0.7, color: 0xb0a8b8, roughness: 0.9 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(100, 160), groundMat);
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, -10); ground.receiveShadow = true;
  group.add(ground);
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), new THREE.MeshStandardMaterial({ color: 0x0c0810, roughness: 1 }));
  outside.rotation.x = -Math.PI / 2; outside.position.y = -0.05; group.add(outside);

  const tm = new THREE.Matrix4(), tq = new THREE.Quaternion(), te = new THREE.Euler(), tp = new THREE.Vector3(), ts = new THREE.Vector3();
  const inst = (geo, mat, list, cast = true) => {
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((o, i) => { te.set(o.rx || 0, o.ry || 0, o.rz || 0); tq.setFromEuler(te); tp.set(o.x, o.y || 0, o.z); ts.set(o.sx ?? o.s ?? 1, o.sy ?? o.s ?? 1, o.sz ?? o.s ?? 1); tm.compose(tp, tq, ts); im.setMatrixAt(i, tm); });
    im.castShadow = cast; im.receiveShadow = true;
    group.add(im);
    return im;
  };

  // ---------------- 洞窟岩壁（邊界）：南側壓低避免擋住視角
  const rockGeo = G.dodeca(1);
  const wallRocks = [];
  const edge = (x, z, tall) => wallRocks.push({ x, z, y: tall * 0.3, s: 2.4 + r() * 2.2, sy: tall, rx: r(), ry: r() * 6, rz: r() * 0.3 });
  for (let z = B.maxZ; z >= B.minZ; z -= 3.2) { edge(B.minX - 1.5 - r() * 2, z, 4 + r() * 5); edge(B.maxX + 1.5 + r() * 2, z, 4 + r() * 5); }
  for (let x = B.minX; x <= B.maxX; x += 3.2) { edge(x, B.minZ - 1.5 - r() * 2, 5 + r() * 6); edge(x, B.maxZ + 2.5 + r() * 2, 0.8 + r() * 0.6); }
  // 洞頂垂下的鐘乳石柱（外圍高聳岩柱）
  for (let i = 0; i < 26; i++) { const side = i % 2 ? 1 : -1; wallRocks.push({ x: side * (46 + r() * 8), z: 58 - i * 5.6, y: 6, s: 3 + r() * 2, sy: 10 + r() * 8, ry: r() * 6 }); }
  inst(rockGeo, M.caveRock, wallRocks);

  // ---------------- 入口隧道（z 36～62）與巢穴關口（z ≈ -38）的岩壁
  const rockWall = (x0, x1, z, depth, h, occl) => {
    const holder = new THREE.Group();
    const parts = [];
    const n = Math.max(2, Math.round(Math.abs(x1 - x0) / 2.6));
    for (let i = 0; i <= n; i++) {
      const x = x0 + (x1 - x0) * (i / n);
      parts.push(T(G.dodeca(1), [x, h * 0.3, z + (r() - 0.5) * depth], [r(), r() * 6, r()], [2 + r() * 1.4, h * (0.7 + r() * 0.5), 2 + r() * 1.2]));
    }
    const m = new THREE.Mesh(merge(parts), M.caveRock);
    m.castShadow = true; m.receiveShadow = true;
    holder.add(m);
    group.add(holder);
    if (occl) { holder.userData.occluder = true; occluders.push(holder); }
    const cx = (x0 + x1) / 2, hw = Math.abs(x1 - x0) / 2 + 1.2;
    collision.addBox(cx, z, hw, depth / 2 + 1);
    blocks.push([cx - hw, z - depth / 2 - 1, cx + hw, z + depth / 2 + 1]);
  };
  const tunnel = (x, z0, z1, h) => {
    const parts = [];
    for (let z = z0; z <= z1; z += 2.4) parts.push(T(G.dodeca(1), [x + (r() - 0.5) * 2, h * 0.3, z], [r(), r() * 6, r()], [2.2 + r(), h * (0.7 + r() * 0.5), 2 + r()]));
    const m = new THREE.Mesh(merge(parts), M.caveRock);
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
    collision.addBox(x, (z0 + z1) / 2, 2, (z1 - z0) / 2 + 1);
    blocks.push([x - 2.5, z0 - 1, x + 2.5, z1 + 1]);
  };
  tunnel(-17, 36, 62, 9); tunnel(17, 36, 62, 9);
  // 隧道兩側為實心岩盤（不可進入、不會生成魔物）
  collision.addBox(-30.5, 49.5, 11.5, 13.5); collision.addBox(30.5, 49.5, 11.5, 13.5);
  const solid = [[-42, 34.5, -15, 62], [15, 34.5, 42, 62]];
  const tunnelFill = [];
  for (const [x0, z0, x1, z1] of solid) for (let x = x0 + 4; x < x1; x += 5.5) for (let z = z0 + 4; z < z1; z += 5.5) tunnelFill.push({ x: x + (r() - 0.5) * 2, z: z + (r() - 0.5) * 2, y: 1, s: 3 + r() * 1.5, sy: 2 + r() * 4, ry: r() * 6, rx: r() });
  inst(G.dodeca(1), M.caveRock, tunnelFill);
  rockWall(-42, -19, 36, 3, 8, false); rockWall(19, 42, 36, 3, 8, false);
  // 巢穴關口：較矮並可透明化
  rockWall(-42, -13, -38, 3, 5, true); rockWall(13, 42, -38, 3, 5, true);

  // ---------------- 紫晶洞窟（西側）：晶簇 + 少量碰撞
  const clusterGeo = GB.crystalClusterGeo(6, 3, 2);
  const crystals = [];
  const addCrystal = (x, z, s, col = true) => {
    crystals.push({ x, z, s, ry: r() * 6, rx: (r() - 0.5) * 0.3, rz: (r() - 0.5) * 0.3 });
    if (col) { collision.addCircle(x, z, 0.8 * s); blocks.push([x - 0.8 * s, z - 0.8 * s, x + 0.8 * s, z + 0.8 * s]); }
  };
  for (let i = 0; i < 26; i++) addCrystal(-39 + r() * 3, 32 - i * 2.6, 0.7 + r() * 0.8, false);
  for (let i = 0; i < 20; i++) addCrystal(39 - r() * 3, 32 - i * 3.2, 0.5 + r() * 0.5, false);
  for (const [x, z, s] of [[-32, 24, 1.0], [-20, 26, 0.7], [-34, 4, 1.1], [-17, 6, 0.6], [-30, -8, 0.9], [-18, -18, 0.7], [-34, -28, 1.0], [-14, 30, 0.55], [-25, -2, 0.6]]) addCrystal(x, z, s);
  // 巢穴周圍的晶柱
  for (let i = 0; i < 16; i++) { const a = Math.PI * 0.08 + (i / 15) * Math.PI * 0.84; addCrystal(Math.cos(a) * 36, -60 - Math.sin(a) * 20, 0.9 + r() * 0.7, false); }
  for (const [x, z, s] of [[-28, -48, 0.9], [28, -50, 0.85], [-31, -72, 1.0], [31, -70, 1.0]]) addCrystal(x, z, s);
  inst(clusterGeo, M.abyssCrystal, crystals, false);

  // ---------------- 石筍（散布，帶碰撞）
  const stalGeo = merge([G.cone(0.9, 4.5, 7), T(G.cone(0.5, 2.4, 6), [0.7, -0.9, 0.3], [0, 0, -0.25])]);
  stalGeo.translate(0, 2.25, 0);
  const stals = [];
  for (const [x, z] of [[-9, 30], [10, 26], [22, 34], [-24, 34], [6, 12], [-6, -6], [12, -24], [-14, -30], [34, 28], [30, -32], [-4, 44], [5, 40]]) {
    const s = 0.7 + r() * 0.6;
    stals.push({ x, z, s, sy: s * (0.8 + r() * 0.7), ry: r() * 6 });
    collision.addCircle(x, z, 0.8 * s);
    blocks.push([x - 0.8 * s, z - 0.8 * s, x + 0.8 * s, z + 0.8 * s]);
  }
  inst(stalGeo, M.caveRock, stals);

  // ---------------- 熔岩池（傷害區）＋岩緣
  const lavaTex = lavaTexture(17);
  const lavaMat = new THREE.MeshStandardMaterial({ map: lavaTex, emissive: 0xff5010, emissiveMap: lavaTex, emissiveIntensity: 1.05, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 });
  const hazards = [
    { x: 24, z: 26, r: 4 }, { x: 33, z: 6, r: 3.6 }, { x: 18, z: -10, r: 3.4 }, { x: 33, z: -22, r: 3.8 },
    { x: -6, z: 22, r: 2.6 }, { x: -20, z: -64, r: 3.6 }, { x: 20, z: -64, r: 3.6 }, { x: 0, z: -79, r: 3 },
  ];
  const rimRocks = [];
  for (const h of hazards) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(h.r, 28), lavaMat);
    m.rotation.x = -Math.PI / 2; m.position.set(h.x, 0.04, h.z); m.renderOrder = 1;
    group.add(m);
    const n = Math.round(h.r * 3.2);
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + r() * 0.3; rimRocks.push({ x: h.x + Math.cos(a) * (h.r + 0.2), z: h.z + Math.sin(a) * (h.r + 0.2), y: 0.1, s: 0.4 + r() * 0.35, sy: 0.3 + r() * 0.3, ry: r() * 6 }); }
  }
  inst(G.dodeca(1), M.obsidian, rimRocks, false);
  // 熔岩裂谷：東側一道發光的地裂
  const riftParts = [];
  let rx = 40, rz = 34;
  for (let i = 0; i < 26; i++) {
    const nx = rx - 1.1 - r() * 0.8, nz = rz - 2.2 - r() * 0.8;
    const dx = nx - rx, dz = nz - rz, len = Math.hypot(dx, dz);
    riftParts.push(T(G.box(0.22 + r() * 0.3, 0.06, len + 0.3), [(rx + nx) / 2, 0.03, (rz + nz) / 2], [0, Math.atan2(dx, dz), 0]));
    rx = nx + (r() - 0.5) * 1.6; rz = nz;
    if (rx < 14) break;
  }
  group.add(new THREE.Mesh(merge(riftParts), M.lavaGlow));

  // ---------------- 古代魔物遺骸（中西側）：巨型肋骨、脊椎與古龍顱骨
  // 倒伏的巨獸骨骸：低矮拱肋＋脊椎，整組可在遮擋視角時透明化
  const fossil = new THREE.Group();
  const ribGeo = GB.giantRibGeo(3.4, 2.7);
  const ribs = [];
  for (let i = 0; i < 7; i++) {
    const z = 14 - i * 3, h = 1 - Math.abs(i - 3) * 0.09;
    ribs.push({ x: -13.2, z, rz: 0.05, s: h });
    ribs.push({ x: -6.8, z, ry: Math.PI, rz: 0.05, s: h });
    collision.addCircle(-13.2, z, 0.5); collision.addCircle(-6.8, z, 0.5);
  }
  const ribIm = new THREE.InstancedMesh(ribGeo, M.ancientBone, ribs.length);
  ribs.forEach((o, i) => { te.set(0, o.ry || 0, o.rz || 0); tq.setFromEuler(te); tp.set(o.x, 0, o.z); ts.set(o.s, o.s, o.s); tm.compose(tp, tq, ts); ribIm.setMatrixAt(i, tm); });
  ribIm.castShadow = true;
  fossil.add(ribIm);
  const spine = [];
  for (let i = 0; i < 16; i++) spine.push(T(merge([G.cyl(0.32, 0.32, 0.8, 8), T(G.cone(0.18, 0.8, 4), [0, 0.6, 0])]), [-10, 3.0 - Math.abs(i - 7.5) * 0.06, 17.5 - i * 1.4], [Math.PI / 2 - 0.15, 0, 0]));
  // 尾椎一路延伸到地面
  for (let i = 0; i < 8; i++) spine.push(T(G.cyl(0.26 - i * 0.025, 0.26 - i * 0.025, 0.7, 7), [-10 + Math.sin(i * 0.5) * 1.5, 1.4 - i * 0.17, -5 - i * 1.1], [Math.PI / 2, 0, 0]));
  fossil.add(new THREE.Mesh(merge(spine), M.ancientBone));
  fossil.userData.occluder = true;
  group.add(fossil); occluders.push(fossil);
  const skull = GB.giantSkull();
  skull.position.set(-24, 0, -20); skull.rotation.y = 0.9; skull.scale.setScalar(0.9);
  skull.userData.occluder = true;
  group.add(skull); occluders.push(skull);
  collision.addCircle(-24, -20, 3.4); collision.addCircle(-20, -17, 2.2);
  blocks.push([-27, -23, -18, -15]);
  // 散落骨片
  const shard = [];
  for (let i = 0; i < 90; i++) {
    const x = (r() - 0.5) * 78, z = 56 - r() * 134;
    if (Math.abs(x) < 3) continue;
    shard.push(T(G.cyl(0.08, 0.1, 0.8 + r() * 1.4, 5), [x, 0.08, z], [Math.PI / 2, 0, r() * 6]));
  }
  group.add(new THREE.Mesh(merge(shard), M.ancientBone));

  // ---------------- 骨龍巢穴：巨型骨堆與熔岩祭盆
  const nest = [];
  for (let i = 0; i < 70; i++) {
    const a = r() * Math.PI * 2, d = 5 + r() * 5;
    nest.push(T(G.cyl(0.18, 0.22, 2 + r() * 2.5, 5), [Math.cos(a) * d, 0.2 + r() * 0.5, -70 + Math.sin(a) * d], [Math.PI / 2 + (r() - 0.5) * 0.5, 0, r() * 6]));
  }
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; nest.push(T(G.sphere(0.6, 7, 5), [Math.cos(a) * 9.5, 0.3, -70 + Math.sin(a) * 9.5], [0, 0, 0], [1, 0.8, 1.2])); }
  group.add(new THREE.Mesh(merge(nest), M.ancientBone));
  // 巢穴外圈的符文地紋
  const runeRing = new THREE.Mesh(new THREE.RingGeometry(14, 14.35, 64), new THREE.MeshBasicMaterial({ color: 0xff5020, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false }));
  runeRing.rotation.x = -Math.PI / 2; runeRing.position.set(0, 0.05, -62);
  group.add(runeRing);

  // ---------------- 祭壇（守護事件：古龍遺骸旁）
  const altar = GB.altar(); altar.position.set(0, 0, -20); group.add(altar);
  collision.addCircle(0, -20, 1.2);

  // ---------------- 光源（限制數量）
  const lights = [];
  const addLight = (x, y, z, c, i, d) => { const p = new THREE.PointLight(c, i, d, 1.5); p.position.set(x, y, z); group.add(p); lights.push({ light: p, base: i, ph: r() * 10 }); };
  addLight(0, 6, 48, 0xb070ff, 26, 26);
  addLight(-28, 6, 12, 0xb050ff, 36, 30);
  addLight(26, 5, 14, 0xff5a10, 40, 30);
  addLight(28, 5, -16, 0xff5a10, 32, 26);
  addLight(-10, 8, -4, 0xa080ff, 26, 26);
  addLight(0, 8, -62, 0xff4010, 60, 40);
  addLight(-22, 6, -32, 0xb050ff, 24, 22);

  // ---------------- 洞頂的遠方紫色裂隙（天幕代替月亮）
  const rift = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDotTexture(), color: 0x7030c0, transparent: true, opacity: 0.45, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  rift.scale.set(160, 60, 1); rift.position.set(0, 90, -220);
  group.add(rift);

  let emberT = 0, hazT = 0, warned = false;
  const baseAmb = ambient.intensity, baseHemi = hemi.intensity, baseKey = key.intensity;
  return {
    id: 'abyss',
    group, occluders, altarModel: altar,
    start: { x: 0, z: 52 },
    minimapBounds: B,
    mapPaths: [[-14, 34, 14, 62], [-40, -36, 40, 34], [-11, -42, 11, -34], [-40, -82, 40, -40]],
    mapBlocks: blocks,
    landmarks: [
      { x: 0, z: 56, label: '洞窟入口' }, { x: -28, z: 2, label: '紫晶洞窟' }, { x: 28, z: 12, label: '熔岩裂谷' },
      { x: -10, z: 4, label: '古龍遺骸' }, { x: 0, z: -64, label: '骨龍巢穴' },
    ],
    hazards,
    /** 不可生成魔物的區域（實心岩盤） */
    isBlocked(x, z) { return z > 34 && Math.abs(x) > 14.5; },
    moon: key,
    update(dt, ctx, time) {
      const p = ctx.player.pos;
      key.position.set(p.x - 20, 60, p.z + 20);
      key.target.position.set(p.x, 0, p.z);
      for (const l of lights) l.light.intensity = l.base * (0.85 + Math.sin(time * 3 + l.ph) * 0.08 + Math.sin(time * 11 + l.ph) * 0.05);
      groundMat.emissiveIntensity = 0.6 + Math.sin(time * 1.3) * 0.18;
      lavaTex.offset.set(time * 0.02, time * 0.013);
      runeRing.material.opacity = 0.16 + Math.sin(time * 2) * 0.06;
      altar.userData.crystal.rotation.y += dt;
      // 上升的餘燼與紫色微光
      emberT -= dt;
      if (emberT <= 0) {
        emberT = 0.05;
        const purple = Math.random() < 0.4;
        ctx.particles.emit({ x: p.x + (Math.random() - 0.5) * 40, y: 0.3 + Math.random() * 2, z: p.z + (Math.random() - 0.5) * 40, count: 1, speed: 0.3, up: 0.8, color: purple ? 0xb070ff : 0xff7a30, size: 0.2, life: 3.5, drag: 0.2, colorJitter: 0.2 });
        const h = hazards[Math.floor(Math.random() * hazards.length)];
        ctx.particles.emit({ x: h.x, y: 0.2, z: h.z, count: 1, radius: h.r * 0.8, speed: 0.3, up: 2.4, color: Math.random() < 0.5 ? 0xff5010 : 0xffb040, size: 0.5, size1: 0.15, life: 1.2, drag: 0.6 });
      }
      // 熔岩池傷害：每 0.5 秒扣除最大生命 2%
      hazT -= dt;
      if (hazT <= 0 && ctx.combat && ctx.combat.damagePlayer && ctx.player.alive) {
        hazT = 0.5;
        for (const h of hazards) {
          if ((p.x - h.x) ** 2 + (p.z - h.z) ** 2 < h.r * h.r) {
            if (!warned) { warned = true; ctx.hud.toast('熔岩池會灼燒生命，盡快離開橘紅色區域！', 'warn'); }
            ctx.combat.damagePlayer(ctx.player.maxHp * 0.02, null, {});
            break;
          }
        }
      }
      const dk = ctx.skills ? ctx.skills.darken : 0;
      ambient.intensity = baseAmb * (1 - dk * 0.7);
      hemi.intensity = baseHemi * (1 - dk * 0.7);
      key.intensity = baseKey * (1 - dk * 0.6);
    },
    setShadows(on) { key.castShadow = on; },
    dispose() {
      scene.remove(group);
      group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
    },
  };
}
