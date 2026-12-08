// 第五章：永夜皇城 — 血池護城河與吊橋、外庭（騎士石像、旗幟、塔樓）、內城門、皇庭（紅毯與石柱）、王座廳（最終決戰）
// 天空懸著巨大的血月
import * as THREE from 'three';
import { GothicBuildingFactory as GB, envMaterials } from '../models/GothicBuildingFactory.js';
import { softDotTexture } from '../models/Materials.js';
import { G, T, merge } from '../models/geo.js';

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/** 石板路面：不規則石塊＋灰縫，微帶血色 */
function cobbleTexture(seed = 7) {
  const r = rng(seed);
  const S = 512;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#1c1618'; g.fillRect(0, 0, S, S);
  const rows = 10;
  const h = S / rows;
  for (let y = 0; y < rows; y++) {
    let x = -r() * 40;
    while (x < S) {
      const w = 36 + r() * 40;
      const v = 48 + r() * 26;
      g.fillStyle = `rgb(${v + 8},${v - 2},${v + 2})`;
      g.fillRect(x + 2, y * h + 2, w - 4, h - 4);
      // 石面斑駁
      for (let k = 0; k < 5; k++) { g.fillStyle = `rgba(${r() < 0.2 ? '90,20,24' : '20,16,18'},${0.15 + r() * 0.2})`; g.fillRect(x + 4 + r() * (w - 12), y * h + 4 + r() * (h - 12), 3 + r() * 8, 3 + r() * 6); }
      x += w;
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

/** 血池表面（可捲動） */
function bloodTexture(seed = 5) {
  const r = rng(seed);
  const S = 256;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#3a0008'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 160; i++) {
    const x = r() * S, y = r() * S, rr = 8 + r() * 30;
    const gr = g.createRadialGradient(x, y, 0, x, y, rr);
    const lit = r() < 0.4;
    gr.addColorStop(0, lit ? 'rgba(200,30,50,0.5)' : 'rgba(10,0,2,0.6)');
    gr.addColorStop(1, 'rgba(60,0,8,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function buildImperialCity(scene, collision, quality) {
  const M = envMaterials();
  const group = new THREE.Group();
  scene.add(group);
  const occluders = [];
  const blocks = [];
  const r = rng(51713);
  const B = { minX: -44, maxX: 44, minZ: -92, maxZ: 64 };
  collision.bounds = B;
  const block = (x, z, hw, hd) => { collision.addBox(x, z, hw, hd); blocks.push([x - hw, z - hd, x + hw, z + hd]); };
  const circle = (x, z, rr) => { collision.addCircle(x, z, rr); blocks.push([x - rr, z - rr, x + rr, z + rr]); };
  const occl = (obj) => { obj.userData.occluder = true; occluders.push(obj); return obj; };

  // ---------------- 光照：血月冷紅光
  scene.background = new THREE.Color(0x0e0408);
  scene.fog = new THREE.FogExp2(0x220a12, 0.0105);
  const hemi = new THREE.HemisphereLight(0xd8a8c0, 0x301018, 1.6);
  const ambient = new THREE.AmbientLight(0x5a3048, 1.15);
  const key = new THREE.DirectionalLight(0xffa0a8, 2.1);
  key.position.set(-10, 60, -30);
  key.castShadow = quality.shadows;
  if (quality.shadows) {
    key.shadow.mapSize.set(2048, 2048);
    const c = key.shadow.camera;
    c.left = -30; c.right = 30; c.top = 30; c.bottom = -30; c.near = 10; c.far = 160;
    key.shadow.bias = -0.0008; key.shadow.normalBias = 0.04;
  }
  group.add(hemi, ambient, key, key.target);

  // ---------------- 石板地面
  const ct = cobbleTexture(13);
  ct.repeat.set(9, 15);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(100, 170), new THREE.MeshStandardMaterial({ map: ct, color: 0xb8aab0, roughness: 0.92 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, -14); ground.receiveShadow = true;
  group.add(ground);
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), new THREE.MeshStandardMaterial({ color: 0x0e080a, roughness: 1 }));
  outside.rotation.x = -Math.PI / 2; outside.position.y = -0.05; group.add(outside);

  const tm = new THREE.Matrix4(), tq = new THREE.Quaternion(), te = new THREE.Euler(), tp = new THREE.Vector3(), ts = new THREE.Vector3();
  const inst = (geo, mat, list, cast = true) => {
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((o, i) => { te.set(o.rx || 0, o.ry || 0, o.rz || 0); tq.setFromEuler(te); tp.set(o.x, o.y || 0, o.z); ts.set(o.sx ?? o.s ?? 1, o.sy ?? o.s ?? 1, o.sz ?? o.s ?? 1); tm.compose(tp, tq, ts); im.setMatrixAt(i, tm); });
    im.castShadow = cast; im.receiveShadow = true;
    group.add(im);
    return im;
  };
  const place = (obj, x, z, ry = 0, s = 1) => { obj.position.set(x, 0, z); obj.rotation.y = ry; obj.scale.setScalar(s); group.add(obj); return obj; };

  // ---------------- 血池護城河與吊橋（z 37～47）
  const bt = bloodTexture(9);
  bt.repeat.set(10, 1.2);
  const bloodMat = new THREE.MeshStandardMaterial({ map: bt, emissive: 0x500010, emissiveMap: bt, emissiveIntensity: 0.8, roughness: 0.25, metalness: 0.2 });
  for (const sx of [-1, 1]) {
    const moat = new THREE.Mesh(new THREE.PlaneGeometry(40, 9), bloodMat);
    moat.rotation.x = -Math.PI / 2; moat.position.set(sx * 25, 0.03, 42);
    group.add(moat);
    block(sx * 25, 42, 20.5, 4.6);
  }
  // 護城河石岸
  const bank = [];
  for (let x = -44; x <= 44; x += 2.2) if (Math.abs(x) > 5.5) for (const z of [37.3, 46.7]) bank.push(T(G.box(2.1, 0.35, 0.6), [x, 0.17, z]));
  group.add(new THREE.Mesh(merge(bank), M.blackStone));
  // 吊橋：木板＋鐵鏈
  const bridge = [];
  for (let z = 36.5; z <= 47.5; z += 0.55) bridge.push(T(G.box(8.6, 0.18, 0.5), [0, 0.12, z], [0, (r() - 0.5) * 0.02, 0]));
  group.add(new THREE.Mesh(merge(bridge), M.wood));
  const rails = [];
  for (const sx of [-4.5, 4.5]) { for (let z = 37; z <= 47; z += 2.5) rails.push(T(G.cyl(0.1, 0.12, 0.8, 6), [sx, 0.4, z])); rails.push(T(G.cyl(0.04, 0.04, 11, 4), [sx, 0.75, 42], [Math.PI / 2, 0, 0])); }
  group.add(new THREE.Mesh(merge(rails), M.iron));
  // 吊橋鐵鏈拉向城門塔

  // ---------------- 城門塔（吊橋北端）
  for (const sx of [-1, 1]) {
    const tw = place(GB.tower(3.2, 13), sx * 8.5, 33);
    if (sx > 0) tw.rotation.y = Math.PI;
    occl(tw);
    circle(sx * 8.5, 33, 3.4);
  }
  // 外牆：從城門塔向兩側延伸（矮牆，避免擋住視角）
  const wallSeg = (x0, x1, z, h, d = 1.6) => {
    const g = new THREE.Group();
    const n = Math.max(1, Math.round(Math.abs(x1 - x0) / 2));
    const parts = [T(G.box(Math.abs(x1 - x0), h, d), [(x0 + x1) / 2, h / 2, z])];
    for (let i = 0; i <= n; i++) parts.push(T(G.box(0.9, 0.9, d + 0.2), [x0 + (x1 - x0) * (i / n), h + 0.45, z]));
    const m = new THREE.Mesh(merge(parts), M.blackStone);
    m.castShadow = true; m.receiveShadow = true;
    g.add(m);
    group.add(g);
    block((x0 + x1) / 2, z, Math.abs(x1 - x0) / 2, d / 2 + 0.3);
    return occl(g);
  };
  wallSeg(-44, -11.5, 33.5, 3.2); wallSeg(11.5, 44, 33.5, 3.2);

  // ---------------- 外庭（z 32～-12）：騎士石像大道、旗幟、角樓、火盆
  for (const z of [24, 12, 0]) for (const sx of [-1, 1]) { place(GB.knightStatue(), sx * 7, z, sx > 0 ? -Math.PI / 2 : Math.PI / 2); circle(sx * 7, z, 1.2); }
  for (const [x, z] of [[-36, 26], [36, 26], [-37, -6], [37, -6]]) { occl(place(GB.tower(3.4, 15), x, z)); circle(x, z, 3.6); }
  const banners = [];
  for (const [x, z] of [[-14, 30], [14, 30], [-20, 6], [20, 6], [-14, -10], [14, -10], [-12, -52], [12, -52], [-22, -60], [22, -60]]) { banners.push(place(GB.bannerPole(7), x, z, x > 0 ? Math.PI : 0)); circle(x, z, 0.4); }
  // 火盆（紅焰）
  const brazierGeo = merge([T(G.cyl(0.2, 0.3, 1.2, 8), [0, 0.6, 0]), T(G.cyl(0.6, 0.3, 0.4, 10, true), [0, 1.35, 0])]);
  const braziers = [[-4.5, 30], [4.5, 30], [-12, 18], [12, 18], [-12, -4], [12, -4], [-6, -16], [6, -16], [-6, -54], [6, -54]];
  inst(brazierGeo, M.iron, braziers.map(([x, z]) => ({ x, z })));
  const flameMat = new THREE.MeshStandardMaterial({ color: 0x400008, emissive: 0xff3040, emissiveIntensity: 2.4, transparent: true, opacity: 0.9 });
  const flames = inst(G.cone(0.45, 1.1, 6), flameMat, braziers.map(([x, z]) => ({ x, z, y: 2.0 })), false);
  for (const [x, z] of braziers) circle(x, z, 0.6);
  // 散落的瓦礫與斷劍
  const rubble = [];
  for (let i = 0; i < 70; i++) { const x = (r() - 0.5) * 84, z = 30 - r() * 120; if (Math.abs(x) < 4) continue; rubble.push({ x, z, y: 0.1, s: 0.2 + r() * 0.35, ry: r() * 6, rx: r() }); }
  inst(G.dodeca(1), M.darkStone, rubble, false);

  // ---------------- 內城牆與內城門（z ≈ -14）
  wallSeg(-44, -12, -14, 4.5, 2); wallSeg(12, 44, -14, 4.5, 2);
  for (const sx of [-1, 1]) { occl(place(GB.tower(2.8, 12), sx * 11, -14)); circle(sx * 11, -14, 3); }

  // ---------------- 皇庭（z -16～-52）：紅毯、石柱長廊、祭壇
  const carpet = new THREE.Mesh(new THREE.PlaneGeometry(5, 76), new THREE.MeshStandardMaterial({ color: 0x2e0a10, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2 }));
  carpet.rotation.x = -Math.PI / 2; carpet.position.set(0, 0.02, -50);
  group.add(carpet);
  const carpetEdge = new THREE.Mesh(merge([T(G.box(0.12, 0.02, 76), [-2.52, 0.025, -50]), T(G.box(0.12, 0.02, 76), [2.52, 0.025, -50])]), new THREE.MeshStandardMaterial({ color: 0x5a4628, roughness: 0.6, metalness: 0.5 }));
  group.add(carpetEdge);
  const pillarGeo = merge([T(G.box(1.6, 0.5, 1.6), [0, 0.25, 0]), T(G.cyl(0.55, 0.62, 8, 10), [0, 4.5, 0]), T(G.box(1.5, 0.6, 1.5), [0, 8.8, 0])]);
  const pillars = [];
  for (let z = -20; z >= -46; z -= 6.5) for (const sx of [-12, 12]) { pillars.push({ x: sx, z }); circle(sx, z, 0.85); }
  inst(pillarGeo, M.blackStone, pillars);
  const altar = GB.altar(); altar.position.set(0, 0, -28); group.add(altar);
  collision.addCircle(0, -28, 1.2);

  // ---------------- 王座廳（z -54～-92）：階梯、環形石柱、王座、血月彩窗
  const ring = [];
  for (let i = 0; i < 14; i++) {
    const a = Math.PI * 0.08 + (i / 13) * Math.PI * 0.84;
    const x = Math.cos(a) * 26, z = -68 - Math.sin(a) * 19;
    ring.push({ x, z, s: 1.05 });
    circle(x, z, 0.9);
  }
  inst(pillarGeo, M.blackStone, ring);
  const throne = GB.throne(); throne.position.set(0, 0, -87); group.add(throne);
  block(0, -87, 4.5, 3);
  // 後方高牆與血月彩窗
  const back = new THREE.Mesh(merge([T(G.box(60, 16, 2), [0, 8, -92]), ...[-1, 1].map((sx) => T(G.box(2.2, 20, 2.4), [sx * 9, 10, -91.5]))]), M.blackStone);
  back.receiveShadow = true;
  group.add(back);
  const roseMat = new THREE.MeshStandardMaterial({ color: 0x300008, emissive: 0xff2040, emissiveIntensity: 1.4, side: THREE.DoubleSide });
  const rose = new THREE.Mesh(merge([T(G.cyl(4.2, 4.2, 0.2, 24), [0, 11, -90.9], [Math.PI / 2, 0, 0])]), roseMat);
  group.add(rose);
  const roseFrame = new THREE.Mesh(merge([T(G.torus(4.3, 0.3, 6, 32), [0, 11, -90.7]), ...[0, 1, 2, 3, 4, 5].map((i) => T(G.box(0.18, 8.4, 0.2), [0, 11, -90.75], [0, 0, (i / 6) * Math.PI]))]), M.iron);
  group.add(roseFrame);
  // 決戰地紋
  const runeRing = new THREE.Mesh(new THREE.RingGeometry(15, 15.35, 72), new THREE.MeshBasicMaterial({ color: 0xff2040, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false }));
  runeRing.rotation.x = -Math.PI / 2; runeRing.position.set(0, 0.05, -68);
  group.add(runeRing);

  // ---------------- 遠景：城堡尖塔群與血月
  for (let i = 0; i < 16; i++) {
    const side = i % 2 ? 1 : -1;
    const tw = GB.tower(3 + r() * 2.5, 18 + r() * 16);
    tw.position.set(side * (54 + r() * 16), 0, 50 - i * 9.5);
    group.add(tw);
  }
  for (let i = 0; i < 6; i++) { const tw = GB.tower(4 + r() * 2, 30 + r() * 14); tw.position.set(-40 + i * 16, 0, -112 - r() * 12); group.add(tw); }
  const moon = new THREE.Mesh(new THREE.SphereGeometry(26, 32, 24), new THREE.MeshBasicMaterial({ color: 0xff3040, fog: false }));
  moon.position.set(-30, 120, -280);
  group.add(moon);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDotTexture(), color: 0xc01030, transparent: true, opacity: 0.6, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  halo.scale.set(180, 180, 1); halo.position.copy(moon.position);
  group.add(halo);

  // ---------------- 光源（限制數量）
  const lights = [];
  const addLight = (x, y, z, c, i, d) => { const p = new THREE.PointLight(c, i, d, 1.5); p.position.set(x, y, z); group.add(p); lights.push({ light: p, base: i, ph: r() * 10 }); };
  addLight(0, 6, 44, 0xff5060, 22, 26);
  addLight(0, 6, 22, 0xff4050, 30, 30);
  addLight(-24, 6, 8, 0xff6040, 24, 26);
  addLight(24, 6, 2, 0xff6040, 24, 26);
  addLight(0, 7, -30, 0xff3050, 34, 30);
  addLight(0, 9, -68, 0xff2040, 60, 42);
  addLight(0, 8, -85, 0xff4060, 30, 22);

  let emberT = 0;
  const baseAmb = ambient.intensity, baseHemi = hemi.intensity, baseKey = key.intensity;
  return {
    id: 'imperialCity',
    group, occluders, altarModel: altar,
    start: { x: 0, z: 56 },
    minimapBounds: B,
    mapPaths: [[-6, 36, 6, 64], [-42, -12, 42, 32], [-9, -18, 9, -10], [-42, -52, 42, -16], [-30, -90, 30, -52]],
    mapBlocks: blocks,
    landmarks: [
      { x: 0, z: 52, label: '血池吊橋' }, { x: 0, z: 14, label: '外庭' }, { x: 0, z: -32, label: '皇庭' }, { x: 0, z: -70, label: '王座廳' },
    ],
    hazards: [],
    /** 護城河南岸與血池：不生成魔物 */
    isBlocked(x, z) { return z > 34; },
    moon: key,
    update(dt, ctx, time) {
      const p = ctx.player.pos;
      key.position.set(p.x - 10, 60, p.z - 30);
      key.target.position.set(p.x, 0, p.z);
      for (const l of lights) l.light.intensity = l.base * (0.85 + Math.sin(time * 3 + l.ph) * 0.08 + Math.sin(time * 11 + l.ph) * 0.05);
      bt.offset.set(time * 0.01, time * 0.004);
      runeRing.material.opacity = 0.16 + Math.sin(time * 2) * 0.06;
      flameMat.emissiveIntensity = 2.1 + Math.sin(time * 13) * 0.35;
      altar.userData.crystal.rotation.y += dt;
      emberT -= dt;
      if (emberT <= 0) {
        emberT = 0.06;
        ctx.particles.emit({ x: p.x + (Math.random() - 0.5) * 40, y: 0.3 + Math.random() * 3, z: p.z + (Math.random() - 0.5) * 40, count: 1, speed: 0.3, up: 0.6, color: Math.random() < 0.6 ? 0xff3040 : 0x9a2030, size: 0.2, life: 3.5, drag: 0.2, colorJitter: 0.2 });
        const [bx, bz] = braziers[Math.floor(Math.random() * braziers.length)];
        ctx.particles.emit({ x: bx, y: 2.2, z: bz, count: 1, radius: 0.3, speed: 0.3, up: 2.4, color: Math.random() < 0.5 ? 0xff3040 : 0xff8060, size: 0.4, size1: 0.1, life: 0.9, drag: 0.5 });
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
