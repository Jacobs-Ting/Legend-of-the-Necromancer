// 第七章：亡靈戰場 — 千年前的亡靈大戰。血月剛剛升起的平原上，兩大死靈法師的軍隊正在廝殺：
// 西側是瑟蕾娜的骨之軍團陣地（白骨圖騰、骸骨祭壇），東側是魔皇的血之軍團陣地（血旗、血池、帝國營帳），
// 中央是屍骸交疊的焦土；戰場深處是詛咒發動之地「誓約之丘」。
// 戰場上散落著仍在掙扎的骷髏、垂死哀鳴的幽靈、奄奄一息的巨龍，以及 12 枚「記憶碎片」。
import * as THREE from 'three';
import { GothicBuildingFactory as GB, envMaterials } from '../models/GothicBuildingFactory.js';
import { softDotTexture } from '../models/Materials.js';
import { G, T, merge } from '../models/geo.js';

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/** 焦土地面：焦黑泥土、乾涸血跡與燒焦的草 */
function battleGroundTexture(seed = 7) {
  const r = rng(seed);
  const S = 512;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#2a2420'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 1400; i++) {
    const v = 28 + r() * 30;
    g.fillStyle = `rgba(${v + 8},${v},${v - 6},${0.3 + r() * 0.4})`;
    g.fillRect(r() * S, r() * S, 2 + r() * 14, 2 + r() * 10);
  }
  for (let i = 0; i < 26; i++) {
    const x = r() * S, y = r() * S, rr = 10 + r() * 40;
    const gr = g.createRadialGradient(x, y, 0, x, y, rr);
    gr.addColorStop(0, r() < 0.4 ? 'rgba(90,10,14,0.55)' : 'rgba(10,8,6,0.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
  }
  g.strokeStyle = 'rgba(60,52,30,0.5)'; g.lineWidth = 1;
  for (let i = 0; i < 300; i++) { const x = r() * S, y = r() * S; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 6, y - 4 - r() * 6); g.stroke(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

export function buildUndeadBattlefield(scene, collision, quality) {
  const M = envMaterials();
  const group = new THREE.Group();
  scene.add(group);
  const occluders = [];
  const blocks = [];
  const r = rng(1000);
  const B = { minX: -56, maxX: 56, minZ: -96, maxZ: 60 };
  collision.bounds = B;
  const circle = (x, z, rr) => { collision.addCircle(x, z, rr); blocks.push([x - rr, z - rr, x + rr, z + rr]); };
  const ARENA = { x: 0, z: -72, r: 20 };

  // ---------------- 光照：血月剛升起的夜
  scene.background = new THREE.Color(0x0a0608);
  scene.fog = new THREE.FogExp2(0x1a0a10, 0.0085);
  const hemi = new THREE.HemisphereLight(0xa8a0c0, 0x1a0c10, 1.45);
  const ambient = new THREE.AmbientLight(0x4a3c58, 1.05);
  const key = new THREE.DirectionalLight(0xd8c0d0, 1.55);
  key.position.set(-20, 50, -40);
  key.castShadow = quality.shadows;
  if (quality.shadows) {
    key.shadow.mapSize.set(2048, 2048);
    const c = key.shadow.camera;
    c.left = -30; c.right = 30; c.top = 30; c.bottom = -30; c.near = 10; c.far = 160;
    key.shadow.bias = -0.0008; key.shadow.normalBias = 0.04;
  }
  group.add(hemi, ambient, key, key.target);

  // ---------------- 地面
  const gt = battleGroundTexture(11);
  gt.repeat.set(8, 11);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 260), new THREE.MeshStandardMaterial({ map: gt, color: 0x9c9298, roughness: 0.95 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, -18); ground.receiveShadow = true;
  group.add(ground);

  const tm = new THREE.Matrix4(), tq = new THREE.Quaternion(), te = new THREE.Euler(), tp = new THREE.Vector3(), ts = new THREE.Vector3();
  const inst = (geo, mat, list, cast = true) => {
    if (!list.length) return null;
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((o, i) => { te.set(o.rx || 0, o.ry || 0, o.rz || 0); tq.setFromEuler(te); tp.set(o.x, o.y || 0, o.z); ts.set(o.sx ?? o.s ?? 1, o.sy ?? o.s ?? 1, o.sz ?? o.s ?? 1); tm.compose(tp, tq, ts); im.setMatrixAt(i, tm); });
    im.castShadow = cast; im.receiveShadow = true;
    group.add(im);
    return im;
  };
  const place = (obj, x, z, ry = 0, s = 1) => { obj.position.set(x, 0, z); obj.rotation.y = ry; obj.scale.setScalar(s); group.add(obj); return obj; };
  const avoidPath = (x) => Math.abs(x) > 4;

  // ---------------- 邊界：遠方的山丘與焦黑森林剪影
  const hills = [];
  for (let i = 0; i < 60; i++) {
    const side = i % 4;
    let x, z;
    if (side === 0) { x = -62 - r() * 10; z = 60 - r() * 160; } else if (side === 1) { x = 62 + r() * 10; z = 60 - r() * 160; } else if (side === 2) { x = (r() - 0.5) * 130; z = 66 + r() * 8; } else { x = (r() - 0.5) * 130; z = -102 - r() * 8; }
    hills.push({ x, z, y: -1, sx: 8 + r() * 10, sy: 4 + r() * 8, sz: 8 + r() * 10, ry: r() * 6 });
  }
  inst(G.dodeca(1), new THREE.MeshStandardMaterial({ color: 0x1c1416, roughness: 1 }), hills, false);
  const treeGeo = GB.deadTreeGeo(9);
  const trees = [];
  for (let i = 0; i < 40; i++) { const sx = i % 2 ? 1 : -1; trees.push({ x: sx * (52 + r() * 8), z: 58 - r() * 150, s: 1 + r() * 0.6, ry: r() * 6 }); }
  inst(treeGeo, M.tree, trees);

  // ---------------- 中央焦土：插在地上的長矛、散落的盾與骸骨、攻城器殘骸、燃燒的戰車
  const spears = [], shields = [], boneBits = [], skulls = [];
  for (let i = 0; i < 150; i++) {
    const x = (r() - 0.5) * 100, z = 56 - r() * 120;
    if (!avoidPath(x)) continue;
    spears.push({ x, z, y: 0.75, rx: (r() - 0.5) * 0.9, rz: (r() - 0.5) * 0.9, ry: r() * 6, sy: 0.8 + r() * 0.3 });
    if (spears.length >= 80) break;
  }
  inst(merge([T(G.cyl(0.03, 0.03, 1.6, 5), [0, 0, 0]), T(G.cone(0.06, 0.26, 4), [0, 0.9, 0])]), M.wood, spears);
  for (let i = 0; i < 60; i++) { const x = (r() - 0.5) * 100, z = 56 - r() * 120; if (!avoidPath(x)) continue; shields.push({ x, z, y: 0.06, rx: -Math.PI / 2 + (r() - 0.5) * 0.4, ry: r() * 6, s: 0.8 + r() * 0.4 }); }
  inst(G.cyl(0.42, 0.42, 0.05, 10), new THREE.MeshStandardMaterial({ color: 0x4a1a18, roughness: 0.7, metalness: 0.4 }), shields, false);
  for (let i = 0; i < 160; i++) { const x = (r() - 0.5) * 104, z = 58 - r() * 124; if (Math.abs(x) < 2.5) continue; boneBits.push({ x, z, y: 0.07, s: 0.5 + r() * 0.8, ry: r() * 6, rz: Math.PI / 2 }); }
  inst(G.cyl(0.05, 0.07, 0.9, 5), M.bone, boneBits, false);
  for (let i = 0; i < 70; i++) { const x = (r() - 0.5) * 100, z = 58 - r() * 124; if (Math.abs(x) < 2.5) continue; skulls.push({ x, z, y: 0.12, s: 0.9 + r() * 0.5, ry: r() * 6, rx: (r() - 0.5) * 0.6 }); }
  inst(merge([T(G.sphere(0.16, 8, 6), [0, 0.04, 0], [0, 0, 0], [1, 0.9, 1.15]), T(G.box(0.14, 0.07, 0.12), [0, -0.06, 0.06])]), M.bone, skulls, false);
  // 攻城投石器殘骸
  const woodMat = M.wood || new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 0.9 });
  const catapult = () => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(merge([T(G.box(2.6, 0.3, 0.3), [0, 0.3, 0.9]), T(G.box(2.6, 0.3, 0.3), [0, 0.3, -0.9]), T(G.box(0.3, 0.3, 2.1), [1.2, 0.3, 0]), T(G.box(0.3, 0.3, 2.1), [-1.2, 0.3, 0]),
      T(G.box(0.25, 2.2, 0.25), [0, 1.3, 0.8], [0, 0, 0.2]), T(G.box(0.25, 2.2, 0.25), [0, 1.3, -0.8], [0, 0, 0.2]), T(G.box(0.2, 3.4, 0.2), [-0.6, 1.0, 0], [0, 0, 1.2]),
      T(G.cyl(0.5, 0.5, 0.15, 10), [1.4, 0.5, 1.1], [PI2, 0, 0]), T(G.cyl(0.5, 0.5, 0.15, 10), [-1.6, 0.2, -1.1], [PI2 * 0.6, 0.3, 0.5])]), woodMat));
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return g;
  };
  const PI2 = Math.PI / 2;
  const fires = [];
  for (const [x, z, ry, tilt] of [[-12, 14, 0.6, 0.25], [14, 4, 2.1, -0.2], [-8, -22, 1.2, 0.1], [11, -36, 2.8, 0.3]]) {
    const c = place(catapult(), x, z, ry); c.rotation.z = tilt; circle(x, z, 1.8);
    fires.push([x, z]);
  }
  // 燃燒的戰車殘骸（GB.cart）
  for (const [x, z, ry] of [[18, 26, 1.0], [-20, -2, 2.4], [6, -14, 0.3], [-14, -46, 1.9], [22, -50, 0.7]]) {
    const c = place(GB.cart(), x, z, ry); c.rotation.z = 0.35; circle(x, z, 1.4);
    fires.push([x, z]);
  }

  // ---------------- 西側：骨之軍團陣地（千年前的瑟蕾娜）
  const boneTotems = [];
  const totem = () => {
    const g = new THREE.Group();
    const parts = [T(G.cyl(0.25, 0.35, 4.6, 7), [0, 2.3, 0])];
    for (let i = 0; i < 4; i++) parts.push(T(G.sphere(0.32, 9, 7), [Math.cos(i * 1.6) * 0.3, 1.2 + i * 0.95, Math.sin(i * 1.6) * 0.3], [0, i, 0], [1, 0.9, 1.1]));
    for (let i = 0; i < 6; i++) parts.push(T(G.cone(0.06, 0.9, 4), [0, 3.6 + (i % 2) * 0.4, 0], [Math.cos(i) * 1.1, 0, Math.sin(i) * 1.1]));
    g.add(new THREE.Mesh(merge(parts), M.bone));
    g.add(new THREE.Mesh(T(G.oct(0.22), [0, 4.9, 0]), new THREE.MeshStandardMaterial({ color: 0x302000, emissive: 0xffd870, emissiveIntensity: 2.2 })));
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    return g;
  };
  for (const [x, z] of [[-26, 18], [-34, 8], [-44, 14], [-28, -22], [-46, -14], [-40, -30], [-24, -4]]) { place(totem(), x, z, r() * 6, 1 + r() * 0.3); circle(x, z, 0.6); boneTotems.push([x, z]); }
  // 骸骨祭壇
  for (const [x, z] of [[-38, -2], [-48, 2]]) { place(GB.altar(), x, z, r() * 6, 1.2); circle(x, z, 1.6); }
  // 骸骨堆
  const piles = [];
  for (let i = 0; i < 26; i++) { const x = -24 - r() * 30, z = 24 - r() * 58; piles.push({ x, z, y: 0.1, sx: 1 + r() * 1.4, sy: 0.4 + r() * 0.5, sz: 1 + r() * 1.4, ry: r() * 6 }); }
  inst(G.dodeca(1), M.bone, piles);
  // 白色戰旗
  const whiteFlag = new THREE.MeshStandardMaterial({ color: 0xd8d0c0, roughness: 0.9, side: THREE.DoubleSide });
  for (const [x, z] of [[-30, 26], [-22, 10], [-50, -6], [-32, -36], [-20, -18]]) {
    const pole = new THREE.Group();
    pole.add(new THREE.Mesh(T(G.cyl(0.06, 0.08, 7, 6), [0, 3.5, 0]), woodMat));
    pole.add(new THREE.Mesh(T(G.box(1.6, 2.4, 0.03), [0.85, 5.6, 0]), whiteFlag));
    pole.add(new THREE.Mesh(T(G.sphere(0.25, 8, 6), [0, 7.1, 0]), M.bone));
    place(pole, x, z, r() * 6); circle(x, z, 0.3);
  }

  // ---------------- 東側：血之軍團陣地（千年前的魔皇）
  const tentMat = new THREE.MeshStandardMaterial({ color: 0x5a0c14, roughness: 0.85, side: THREE.DoubleSide });
  for (const [x, z, s] of [[30, 20, 1.2], [44, 10, 1.5], [38, -6, 1.1], [48, -24, 1.4], [30, -30, 1.2], [42, -42, 1.1]]) {
    const t = new THREE.Group();
    t.add(new THREE.Mesh(T(G.cone(2.4, 3.2, 8), [0, 1.6, 0]), tentMat));
    t.add(new THREE.Mesh(T(G.cyl(0.06, 0.06, 4, 5), [0, 2, 0]), woodMat));
    t.add(new THREE.Mesh(T(G.box(0.8, 0.5, 0.03), [0.45, 3.9, 0]), new THREE.MeshStandardMaterial({ color: 0xb01020, side: THREE.DoubleSide })));
    t.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    place(t, x, z, r() * 6, s); circle(x, z, 2.2 * s);
    occluders.push(t); t.userData.occluder = true;
  }
  for (const [x, z] of [[24, 14], [26, -12], [36, 28], [50, -4], [24, -40], [36, -52]]) { const b = place(GB.bannerPole(7), x, z, r() * 6); circle(x, z, 0.4); void b; }
  // 血池
  const poolMat = new THREE.MeshStandardMaterial({ color: 0x3a0006, emissive: 0xc01020, emissiveIntensity: 0.9, roughness: 0.15, metalness: 0.3, polygonOffset: true, polygonOffsetFactor: -2 });
  const pools = [];
  for (const [x, z, rr] of [[34, 4, 3], [46, -16, 2.4], [28, -22, 2.2], [40, 22, 2]]) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(rr, 24), poolMat);
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.03, z);
    group.add(m); pools.push([x, z, rr]);
  }
  // 帝國火盆
  for (const [x, z] of [[24, 4], [28, -2], [44, -32], [32, 34]]) {
    const b = new THREE.Group();
    b.add(new THREE.Mesh(merge([T(G.cyl(0.5, 0.3, 0.5, 8), [0, 1.2, 0]), T(G.cyl(0.08, 0.12, 1.0, 6), [0, 0.5, 0])]), M.iron || M.stone));
    place(b, x, z); circle(x, z, 0.5); fires.push([x, z, true]);
  }

  // ---------------- 誓約之丘（最終決戰）：古老的立石環與誓約石台
  const hill = new THREE.Mesh(new THREE.CylinderGeometry(ARENA.r + 2, ARENA.r + 6, 0.6, 48), new THREE.MeshStandardMaterial({ color: 0x24202a, roughness: 0.95 }));
  hill.position.set(ARENA.x, -0.25, ARENA.z); hill.receiveShadow = true;
  group.add(hill);
  const stones = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const x = ARENA.x + Math.cos(a) * (ARENA.r + 0.5), z = ARENA.z + Math.sin(a) * (ARENA.r + 0.5);
    stones.push({ x, z, y: 2.4, sx: 1.5, sy: 4.8, sz: 0.9, ry: -a, rz: (r() - 0.5) * 0.15 });
    if (i % 3 !== 0) circle(x, z, 0.8);
  }
  inst(G.box(1, 1, 1), M.stone, stones);
  const oathStone = new THREE.Mesh(merge([T(G.box(4, 0.8, 2.4), [0, 0.4, 0]), T(G.box(2.6, 1.6, 0.5), [0, 1.6, -0.8])]), M.stone);
  oathStone.position.set(ARENA.x, 0, ARENA.z - 9); oathStone.castShadow = true;
  group.add(oathStone); circle(ARENA.x, ARENA.z - 9, 2);
  const runeRing = new THREE.Mesh(new THREE.RingGeometry(ARENA.r - 0.6, ARENA.r - 0.2, 96), new THREE.MeshBasicMaterial({ color: 0xff3040, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false }));
  runeRing.rotation.x = -Math.PI / 2; runeRing.position.set(ARENA.x, 0.08, ARENA.z);
  group.add(runeRing);

  // ---------------- 仍在掙扎的骷髏（只剩上半身、手臂向前爬）
  const crawlers = [];
  const crawler = () => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(merge([T(G.sphere(0.15, 8, 6), [0, 0.26, 0.42], [0, 0, 0], [1, 0.9, 1.15]), T(G.box(0.12, 0.06, 0.1), [0, 0.18, 0.5])]), M.bone));
    for (let i = 0; i < 4; i++) g.add(new THREE.Mesh(T(G.torus(0.13, 0.018, 4, 10, Math.PI), [0, 0.18, 0.1 - i * 0.08], [0, PI2, 0]), M.bone));
    g.add(new THREE.Mesh(T(G.cyl(0.025, 0.025, 0.5, 5), [0, 0.12, -0.05], [PI2, 0, 0]), M.bone));
    const arms = [];
    for (const sx of [1, -1]) {
      const arm = new THREE.Group();
      arm.position.set(0.16 * sx, 0.18, 0.32);
      arm.add(new THREE.Mesh(T(G.cyl(0.022, 0.02, 0.42, 5), [0, 0, 0.2], [PI2, 0, 0]), M.bone));
      arm.add(new THREE.Mesh(T(G.box(0.07, 0.02, 0.09), [0, -0.04, 0.44]), M.bone));
      g.add(arm); arms.push(arm);
    }
    return { g, arms };
  };
  for (let i = 0; i < 18; i++) {
    const x = (r() - 0.5) * 90, z = 54 - r() * 110;
    if (Math.abs(x) < 3) continue;
    const c = crawler();
    c.g.position.set(x, 0, z); c.g.rotation.y = r() * 6;
    group.add(c.g);
    crawlers.push({ ...c, ph: r() * 6, sp: 1.5 + r() * 2 });
  }
  // ---------------- 垂死哀鳴的幽靈（半透明、閃爍、偶爾發出哀鳴的光點）
  const ghostMat = new THREE.MeshStandardMaterial({ color: 0x8890a8, emissive: 0x6070a0, emissiveIntensity: 0.6, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide });
  const ghosts = [];
  for (let i = 0; i < 12; i++) {
    const x = (r() - 0.5) * 84, z = 50 - r() * 104;
    if (Math.abs(x) < 3) continue;
    const g = new THREE.Group();
    g.add(new THREE.Mesh(G.lathe([[0.0, 0.62], [0.16, 0.56], [0.22, 0.3], [0.26, -0.1], [0.34, -0.6], [0.0, -0.7]], 10), ghostMat));
    g.add(new THREE.Mesh(merge([T(G.sphere(0.03, 5, 4), [0.07, 0.45, 0.17]), T(G.sphere(0.03, 5, 4), [-0.07, 0.45, 0.17]), T(G.sphere(0.04, 5, 4), [0, 0.32, 0.2], [0, 0, 0], [1, 1.6, 1])]), new THREE.MeshBasicMaterial({ color: 0x101018 })));
    g.position.set(x, 0.8, z);
    g.rotation.z = 0.5 + r() * 0.4; // 垂倒在地面附近
    group.add(g);
    ghosts.push({ g, x, z, ph: r() * 6, wail: r() * 5 });
  }
  // ---------------- 奄奄一息的巨龍（倒在西側戰場邊緣，胸口仍在微弱起伏）
  const dragon = new THREE.Group();
  const dSkull = GB.giantSkull(); dSkull.scale.setScalar(0.8); dSkull.position.set(4.6, 0, 2.2); dSkull.rotation.set(0, -0.9, 0.25);
  dragon.add(dSkull);
  const chest = new THREE.Group();
  chest.add(new THREE.Mesh(GB.giantRibGeo(4.2, 4.4), M.bone));
  dragon.add(chest);
  const spine = [];
  for (let i = 0; i < 14; i++) spine.push(T(G.sphere(0.34 - i * 0.015, 8, 6), [-2.4 - i * 0.62, 0.35 + Math.sin(i * 0.6) * 0.15, Math.sin(i * 0.35) * 1.2]));
  dragon.add(new THREE.Mesh(merge(spine), M.bone));
  const wingMat = new THREE.MeshStandardMaterial({ color: 0x3a2a28, roughness: 0.8, side: THREE.DoubleSide, transparent: true, opacity: 0.85 });
  const wing = new THREE.Group();
  wing.add(new THREE.Mesh(merge([T(G.cyl(0.12, 0.08, 6, 6), [0, 0, 3], [PI2, 0, 0]), T(G.cyl(0.08, 0.05, 4, 6), [1.6, 0, 5.4], [PI2, 0, -0.6])]), M.bone));
  wing.add(new THREE.Mesh(T(G.box(3.2, 0.03, 5.6), [0.9, -0.05, 3.2], [0, 0.25, 0]), wingMat));
  wing.position.set(0, 1.2, 1.2); wing.rotation.set(0.15, 0.3, -0.25);
  dragon.add(wing);
  dragon.position.set(-18, 0, 30); dragon.rotation.y = 0.5;
  group.add(dragon);
  circle(-18, 30, 3.6); circle(-14.5, 32, 1.8);
  const dragonEye = new THREE.PointLight(0xff6040, 6, 6, 1.6); dragonEye.position.set(-14, 1.6, 33); group.add(dragonEye);

  // ---------------- 遠方：皇城剪影與剛升起的血月
  const sky = new THREE.Group();
  sky.position.set(0, 0, -240);
  group.add(sky);
  const silhouette = new THREE.MeshBasicMaterial({ color: 0x0a0406, fog: false });
  const city = [];
  for (let i = 0; i < 22; i++) { const x = (i - 11) * 9 + (r() - 0.5) * 4, h = 14 + r() * 26; city.push(T(G.box(5 + r() * 4, h, 6), [x, h / 2, 0])); if (r() < 0.6) city.push(T(G.cone(3, 10, 6), [x, h + 5, 0])); }
  sky.add(new THREE.Mesh(merge(city), silhouette));
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDotTexture(), color: 0xff2a20, transparent: true, opacity: 0.95, depthWrite: false, fog: false }));
  moon.scale.set(90, 90, 1); moon.position.set(30, 70, -20);
  sky.add(moon);
  const moonCore = new THREE.Mesh(new THREE.CircleGeometry(20, 40), new THREE.MeshBasicMaterial({ color: 0xc01818, fog: false }));
  moonCore.position.set(30, 70, -19);
  sky.add(moonCore);

  // ---------------- 記憶碎片（12 枚）
  const FRAG_POS = [[-6, 44], [10, 36], [-18, 24], [-36, 18], [-44, -8], [-26, -30], [20, 10], [42, 2], [34, -38], [4, -24], [-10, -56], [10, -62]];
  const fragMat = new THREE.MeshStandardMaterial({ color: 0x403010, emissive: 0xffe090, emissiveIntensity: 2.6, transparent: true, opacity: 0.95 });
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xffd870, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const fragments = FRAG_POS.map(([x, z], i) => {
    const g = new THREE.Group();
    const shard = new THREE.Mesh(G.oct(0.32), fragMat);
    shard.scale.set(0.8, 1.4, 0.8);
    shard.position.y = 1.3;
    g.add(shard);
    g.add(new THREE.Mesh(T(G.cyl(0.1, 0.22, 3.2, 8, true), [0, 1.6, 0]), beamMat));
    const glow = new THREE.PointLight(0xffd870, 4, 6, 1.6); glow.position.y = 1.3; g.add(glow);
    g.position.set(x, 0, z);
    group.add(g);
    return { i, x, z, g, shard, got: false };
  });

  // ---------------- 光源
  const lights = [];
  const addLight = (x, y, z, c, i, d) => { const p = new THREE.PointLight(c, i, d, 1.5); p.position.set(x, y, z); group.add(p); lights.push({ light: p, base: i, ph: r() * 10 }); };
  for (const f of fires) addLight(f[0], 2, f[1], 0xff7030, f[2] ? 12 : 14, 12);
  addLight(-36, 6, 0, 0xffd870, 22, 30);
  addLight(38, 6, -10, 0xff2030, 24, 30);
  addLight(0, 8, -72, 0xff3040, 40, 40);
  addLight(0, 6, 40, 0xffa070, 16, 30);

  let fxT = 0;
  const baseAmb = ambient.intensity, baseHemi = hemi.intensity, baseKey = key.intensity;
  const world = {
    id: 'undeadBattlefield',
    group, occluders,
    start: { x: 0, z: 52 },
    arena: ARENA,
    minimapBounds: B,
    mapPaths: [[-56, -96, 56, 60]],
    mapBlocks: blocks,
    landmarks: [
      { x: -14, z: 30, label: '垂死的巨龍' }, { x: -38, z: 0, label: '骨之軍團陣地' }, { x: 38, z: -10, label: '血之軍團陣地' }, { x: 0, z: -10, label: '焦土' }, { x: 0, z: -72, label: '誓約之丘' },
    ],
    hazards: [],
    fragments,
    update(dt, ctx, time) {
      const p = ctx.player.pos;
      key.position.set(p.x - 20, 50, p.z - 40);
      key.target.position.set(p.x, 0, p.z);
      for (const l of lights) l.light.intensity = l.base * (0.8 + Math.sin(time * 7 + l.ph) * 0.1 + Math.sin(time * 13 + l.ph) * 0.06);
      runeRing.material.opacity = 0.22 + Math.sin(time * 1.4) * 0.1;
      // 掙扎的骷髏：手臂交替向前爬
      for (const c of crawlers) { const k = time * c.sp + c.ph; c.arms[0].rotation.x = Math.sin(k) * 0.5 - 0.2; c.arms[1].rotation.x = Math.sin(k + Math.PI) * 0.5 - 0.2; c.g.children[0].rotation.x = Math.sin(k * 0.5) * 0.08; }
      // 垂死的幽靈：忽明忽滅、低聲哀鳴
      for (const g of ghosts) {
        g.g.position.y = 0.7 + Math.sin(time * 0.8 + g.ph) * 0.12;
        g.g.children[0].material.opacity = 0.3 + Math.abs(Math.sin(time * 1.7 + g.ph)) * 0.25;
        g.wail -= dt;
        if (g.wail <= 0) { g.wail = 4 + Math.random() * 5; if (Math.abs(g.z - p.z) < 30) ctx.particles.emit({ x: g.x, y: 1.3, z: g.z, count: 8, radius: 0.3, speed: 0.8, up: 1.2, color: 0xa0b0e0, size: 0.3, size1: 0.05, life: 1.6, drag: 0.4 }); }
      }
      // 巨龍：胸口微弱起伏，偶爾吐出一口殘火
      const br = 1 + Math.sin(time * 0.9) * 0.035;
      chest.scale.set(1, br, br);
      dragonEye.intensity = 4 + Math.sin(time * 0.9) * 2;
      // 記憶碎片
      for (const f of fragments) {
        if (f.got) continue;
        f.shard.rotation.y += dt * 1.4;
        f.shard.position.y = 1.3 + Math.sin(time * 2 + f.i) * 0.15;
        const d = Math.hypot(p.x - f.x, p.z - f.z);
        if (d < 2.4) { f.got = true; f.g.visible = false; if (ctx.battle && ctx.battle.onFragment) ctx.battle.onFragment(f.i, f.x, f.z); }
      }
      fxT -= dt;
      if (fxT <= 0) {
        fxT = 0.06;
        const f = fires[Math.floor(Math.random() * fires.length)];
        if (Math.abs(f[1] - p.z) < 36) ctx.particles.emit({ x: f[0] + (Math.random() - 0.5) * 1.2, y: f[2] ? 1.5 : 0.8, z: f[1] + (Math.random() - 0.5) * 1.2, count: 1, speed: 0.3, up: 2.6, color: Math.random() < 0.6 ? 0xff6a20 : 0xffb040, size: 0.45, size1: 0.05, life: 1, drag: 0.2 });
        // 戰場上空飄落的灰燼
        ctx.particles.emit({ x: p.x + (Math.random() - 0.5) * 40, y: 6 + Math.random() * 4, z: p.z + (Math.random() - 0.5) * 40, count: 1, speed: 0.2, up: -0.6, color: Math.random() < 0.7 ? 0x504040 : 0xff5030, size: 0.16, life: 5, drag: 0 });
        // 兩軍交戰的魂火（遠方骨之陣地的金光、血之陣地的紅光）
        if (Math.random() < 0.25) { const west = Math.random() < 0.5; ctx.particles.emit({ x: (west ? -36 : 38) + (Math.random() - 0.5) * 14, y: 0.5, z: (Math.random() - 0.5) * 40 - 8, count: 2, speed: 0.5, up: 2, color: west ? 0xffd870 : 0xff2030, size: 0.3, life: 1.2 }); }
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
  return world;
}
