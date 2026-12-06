// 第一章：永夜墓園 — 墓碑、石棺、枯樹、鐵柵欄、哥德式大門、陵墓、廢棄大教堂、巨大月亮、薄霧、鬼火
import * as THREE from 'three';
import { GothicBuildingFactory as GB, envMaterials } from '../models/GothicBuildingFactory.js';
import { groundTexture, fogTexture, softDotTexture, stoneTexture } from '../models/Materials.js';

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

export function buildGraveyard(scene, collision, quality) {
  const M = envMaterials();
  const group = new THREE.Group();
  scene.add(group);
  const occluders = [];
  const flames = [];
  const r = rng(20251);
  const B = { minX: -60, maxX: 60, minZ: -70, maxZ: 70 };
  collision.bounds = B;

  // ---------------- 環境光照
  scene.background = new THREE.Color(0x0c0a16);
  scene.fog = new THREE.FogExp2(0x161226, 0.0125);
  const hemi = new THREE.HemisphereLight(0x9a90d0, 0x3a3040, 1.7);
  group.add(hemi);
  const ambient = new THREE.AmbientLight(0x4a4270, 1.3);
  group.add(ambient);
  const moon = new THREE.DirectionalLight(0xc8d0ff, 2.8);
  moon.position.set(40, 60, -50);
  moon.castShadow = quality.shadows;
  if (quality.shadows) {
    moon.shadow.mapSize.set(2048, 2048);
    const c = moon.shadow.camera;
    c.left = -30; c.right = 30; c.top = 30; c.bottom = -30; c.near = 10; c.far = 160;
    moon.shadow.bias = -0.0008;
    moon.shadow.normalBias = 0.04;
  }
  group.add(moon);
  group.add(moon.target);

  // ---------------- 地面與道路
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(320, 320), new THREE.MeshStandardMaterial({ map: groundTexture(), color: 0x8a8a90, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);
  const pathTex = stoneTexture(21, [58, 56, 64]);
  pathTex.repeat.set(1.5, 30);
  const pathMat = new THREE.MeshStandardMaterial({ map: pathTex, color: 0x9a96a8, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1 });
  const addPath = (x, z, w, l, rot = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), pathMat);
    m.rotation.set(-Math.PI / 2, 0, rot);
    m.position.set(x, 0.02, z);
    m.receiveShadow = true;
    group.add(m);
  };
  addPath(0, 0, 5, 140);
  const crossTex = pathTex.clone(); crossTex.repeat.set(1.5, 20); crossTex.needsUpdate = true;
  const cross = new THREE.Mesh(new THREE.PlaneGeometry(4, 100), new THREE.MeshStandardMaterial({ map: crossTex, color: 0x9a96a8, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1 }));
  cross.rotation.set(-Math.PI / 2, 0, Math.PI / 2); cross.position.set(0, 0.021, 4); cross.receiveShadow = true; group.add(cross);
  // Boss 廣場與祭壇廣場
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(13, 40), new THREE.MeshStandardMaterial({ map: stoneTexture(33, [62, 60, 70]), color: 0x9a96a8, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2 }));
  plaza.rotation.x = -Math.PI / 2; plaza.position.set(0, 0.03, -48); plaza.receiveShadow = true; group.add(plaza);
  const plaza2 = plaza.clone(); plaza2.scale.setScalar(0.6); plaza2.position.set(0, 0.03, -18); group.add(plaza2);

  // 保留區（不放墓碑）
  const keep = [
    { x: 0, z: 58, r: 9 }, { x: 0, z: -48, r: 14 }, { x: 0, z: -18, r: 8 }, { x: -28, z: 12, r: 5 }, { x: 28, z: 8, r: 5 }, { x: 0, z: -4, r: 5 },
    { x: 0, z: 50, r: 6 }, { x: -20, z: -28, r: 4 }, { x: 20, z: -28, r: 4 },
  ];
  const buildings = [
    { x: -42, z: 22, s: 0 }, { x: 42, z: 30, s: 1 }, { x: -44, z: -32, s: 1 }, { x: 44, z: -28, s: 0 }, { x: -28, z: -58, s: 0 }, { x: 30, z: -58, s: 1 },
  ];
  const free = (x, z, pad = 0) => {
    if (Math.abs(x) < 4.5) return false; // 主道
    if (Math.abs(z - 4) < 3.5) return false; // 橫道
    for (const k of keep) if ((x - k.x) ** 2 + (z - k.z) ** 2 < (k.r + pad) ** 2) return false;
    for (const b of buildings) if (Math.abs(x - b.x) < 5 + pad && Math.abs(z - b.z) < 6 + pad) return false;
    return true;
  };

  // ---------------- 墓碑（InstancedMesh）
  const tombGeos = GB.tombstoneGeos();
  const tombs = tombGeos.map(() => []);
  for (let gx = -56; gx <= 56; gx += 3.2) {
    for (let gz = -66; gz <= 46; gz += 3.6) {
      if (r() < 0.38) continue;
      const x = gx + (r() - 0.5) * 1.2, z = gz + (r() - 0.5) * 1.0;
      if (!free(x, z, 1)) continue;
      const v = Math.floor(r() * tombGeos.length);
      tombs[v].push({ x, z, rot: (r() - 0.5) * 0.5 + (r() < 0.1 ? Math.PI : 0), tilt: (r() - 0.5) * 0.25, s: 0.9 + r() * 0.5 });
    }
  }
  const tm = new THREE.Matrix4(), tq = new THREE.Quaternion(), te = new THREE.Euler(), tp = new THREE.Vector3(), ts = new THREE.Vector3();
  tombs.forEach((arr, v) => {
    const mesh = new THREE.InstancedMesh(tombGeos[v], v % 2 ? M.tombMoss : M.tomb, arr.length);
    arr.forEach((t, i) => {
      te.set(t.tilt, t.rot, t.tilt * 0.5);
      tq.setFromEuler(te);
      tp.set(t.x, 0, t.z); ts.setScalar(t.s);
      tm.compose(tp, tq, ts);
      mesh.setMatrixAt(i, tm);
      collision.addCircle(t.x, t.z, 0.38 * t.s);
    });
    mesh.castShadow = true; mesh.receiveShadow = true;
    group.add(mesh);
  });

  // ---------------- 石棺
  for (let i = 0; i < 16; i++) {
    let x, z, k = 0;
    do { x = (r() - 0.5) * 110; z = (r() - 0.5) * 120 - 5; k++; } while (!free(x, z, 1.5) && k < 30);
    if (k >= 30) continue;
    const s = GB.sarcophagus();
    s.position.set(x, 0, z);
    s.rotation.y = r() < 0.5 ? 0 : Math.PI / 2;
    group.add(s);
    if (s.rotation.y) collision.addBox(x, z, 1.25, 0.65); else collision.addBox(x, z, 0.65, 1.25);
  }

  // ---------------- 枯樹
  const treeGeos = [GB.deadTreeGeo(1), GB.deadTreeGeo(2), GB.deadTreeGeo(3)];
  const trees = [[], [], []];
  for (let i = 0; i < 46; i++) {
    let x, z, k = 0;
    do { x = (r() - 0.5) * 114; z = (r() - 0.5) * 134; k++; } while (!free(x, z, 1.5) && k < 30);
    if (k >= 30) continue;
    trees[i % 3].push({ x, z, s: 1 + r() * 0.9, rot: r() * 6 });
  }
  // 圍欄外的枯樹林
  for (let i = 0; i < 90; i++) {
    const a = r() * Math.PI * 2;
    const d = 1 + r() * 0.35;
    const x = Math.sin(a) * 80 * d, z = Math.cos(a) * 92 * d;
    if (z < -74 && Math.abs(x) < 34) continue; // 保留教堂視線
    trees[i % 3].push({ x, z, s: 1.4 + r() * 1.5, rot: r() * 6, out: true });
  }
  trees.forEach((arr, v) => {
    const mesh = new THREE.InstancedMesh(treeGeos[v], M.tree, arr.length);
    arr.forEach((t, i) => {
      te.set(0, t.rot, 0); tq.setFromEuler(te); tp.set(t.x, 0, t.z); ts.setScalar(t.s);
      tm.compose(tp, tq, ts);
      mesh.setMatrixAt(i, tm);
      if (!t.out) collision.addCircle(t.x, t.z, 0.35 * t.s);
    });
    mesh.castShadow = true;
    group.add(mesh);
  });

  // ---------------- 破敗鐵柵欄
  const fenceGeo = GB.fenceSegmentGeo(4);
  const fences = [];
  for (let x = B.minX + 2; x < B.maxX; x += 4) { fences.push({ x, z: B.minZ - 0.5, rot: 0 }); fences.push({ x, z: B.maxZ + 0.5, rot: 0 }); }
  for (let z = B.minZ + 2; z < B.maxZ; z += 4) { fences.push({ x: B.minX - 0.5, z, rot: Math.PI / 2 }); fences.push({ x: B.maxX + 0.5, z, rot: Math.PI / 2 }); }
  // 內牆（大門兩側）
  for (let x = -58; x <= 58; x += 4) if (Math.abs(x) > 5) fences.push({ x, z: 50, rot: 0, inner: true });
  const fenceMesh = new THREE.InstancedMesh(fenceGeo, M.iron, fences.length);
  fences.forEach((f, i) => {
    const broken = r() < 0.12;
    te.set(broken ? 0.25 : 0, f.rot, broken ? (r() - 0.5) * 0.4 : 0); tq.setFromEuler(te); tp.set(f.x, 0, f.z); ts.set(1, broken ? 0.7 : 1, 1);
    tm.compose(tp, tq, ts);
    fenceMesh.setMatrixAt(i, tm);
    if (f.inner) collision.addBox(f.x, f.z, 2.05, 0.25);
  });
  fenceMesh.castShadow = true;
  group.add(fenceMesh);

  // ---------------- 哥德式墓園大門
  const gate = GB.gate();
  gate.position.set(0, 0, 50);
  gate.userData.occluder = true;
  occluders.push(gate);
  group.add(gate);
  for (const c of gate.userData.colliders) collision.addCircle(c.x, 50 + c.z, c.r);

  // ---------------- 起始墓穴
  const crypt = GB.crypt();
  crypt.position.set(0, 0, 63);
  crypt.userData.occluder = true;
  occluders.push(crypt);
  group.add(crypt);
  for (const c of crypt.userData.colliders) collision.addCircle(c.x, 63 + c.z, c.r);

  // ---------------- 陵墓
  for (const b of buildings) {
    const m = GB.mausoleum(b.s);
    m.position.set(b.x, 0, b.z);
    m.rotation.y = b.x > 0 ? -Math.PI / 2 : Math.PI / 2;
    group.add(m);
    occluders.push(m);
    const c = m.userData.colliders[0];
    collision.addBox(b.x, b.z, c.hd, c.hw); // 旋轉 90°
  }

  // ---------------- 遠處廢棄大教堂
  const cath = GB.cathedral();
  cath.position.set(0, 0, -80);
  group.add(cath);

  // ---------------- 燭台燈柱 + 點光源（限制數量）
  const lampSpots = [];
  for (let z = 44; z >= -60; z -= 13) lampSpots.push([3.4, z], [-3.4, z - 6]);
  for (const [x, z] of lampSpots) {
    const l = GB.lampPost();
    l.position.set(x, 0, z);
    group.add(l);
    flames.push(l.userData.flame);
    collision.addCircle(x, z, 0.3);
  }
  const lights = [];
  const addLight = (x, y, z, color, intensity, dist) => {
    const p = new THREE.PointLight(color, intensity, dist, 1.6);
    p.position.set(x, y, z);
    group.add(p);
    lights.push({ light: p, base: intensity, phase: r() * 10 });
  };
  addLight(0, 4.5, 59, 0xffa050, 9, 16);
  addLight(0, 5, 50, 0xffa050, 16, 18);
  addLight(0, 4, -18, 0xa050ff, 22, 20);
  addLight(-8, 4, -48, 0xffa050, 18, 20);
  addLight(8, 4, -48, 0xffa050, 18, 20);
  addLight(0, 8, -74, 0xa060ff, 30, 30);

  // ---------------- 巨大的月亮
  const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 24), new THREE.MeshBasicMaterial({ color: 0xeae6ff, fog: false }));
  moonMesh.position.set(70, 95, -230);
  group.add(moonMesh);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDotTexture(), color: 0x8a80d0, transparent: true, opacity: 0.55, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  halo.scale.set(130, 130, 1);
  halo.position.copy(moonMesh.position);
  group.add(halo);

  // ---------------- 遠山輪廓
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x14121c, roughness: 1 });
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    const h = new THREE.Mesh(new THREE.ConeGeometry(25 + r() * 20, 18 + r() * 22, 6), hillMat);
    h.position.set(Math.sin(a) * 150, 4, Math.cos(a) * 160);
    group.add(h);
  }

  // ---------------- 祭壇（守護事件使用）
  const altar = GB.altar();
  altar.position.set(0, 0, -18);
  altar.visible = true;
  group.add(altar);
  for (const c of altar.userData.colliders) collision.addCircle(c.x, -18 + c.z, c.r);

  // ---------------- 鬼火
  const wisps = [];
  const wispGeo = new THREE.SphereGeometry(0.16, 8, 6);
  for (let i = 0; i < 18; i++) {
    let x, z, k = 0;
    do { x = (r() - 0.5) * 110; z = (r() - 0.5) * 120; k++; } while (!free(x, z) && k < 20);
    const m = new THREE.Mesh(wispGeo, M.wisp);
    m.position.set(x, 1.5, z);
    group.add(m);
    wisps.push({ m, x, z, ph: r() * 10 });
  }

  // ---------------- 地面薄霧
  const fogTex = fogTexture();
  const mists = [];
  const mistMat = new THREE.MeshBasicMaterial({ map: fogTex, transparent: true, opacity: 0.55, depthWrite: false, color: 0xb0a8d8 });
  for (let i = 0; i < quality.fogParticles; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), mistMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set((r() - 0.5) * 110, 0.4 + r() * 0.8, (r() - 0.5) * 130);
    m.renderOrder = 1;
    group.add(m);
    mists.push({ m, vx: (r() - 0.5) * 0.6, vz: (r() - 0.5) * 0.4, rs: (r() - 0.5) * 0.05 });
  }

  let ashT = 0;
  const baseAmb = ambient.intensity, baseHemi = hemi.intensity, baseMoon = moon.intensity;
  return {
    id: 'graveyard',
    group, occluders, altarModel: altar,
    start: { x: 0, z: 58 },
    minimapBounds: B,
    mapPaths: [[-2.5, B.minZ, 2.5, B.maxZ], [-50, 2, 50, 6]],
    landmarks: [
      { x: 0, z: 63, label: '墓穴' }, { x: 0, z: 50, label: '大門' }, { x: 0, z: -18, label: '祭壇' }, { x: 0, z: -48, label: '教堂廣場' },
    ],
    moon,
    update(dt, ctx, time) {
      // 月光陰影跟隨女主角
      const p = ctx.player.pos;
      moon.position.set(p.x + 40, 60, p.z - 50);
      moon.target.position.set(p.x, 0, p.z);
      for (const l of lights) l.light.intensity = l.base * (0.85 + Math.sin(time * 9 + l.phase) * 0.08 + Math.sin(time * 23 + l.phase) * 0.05);
      for (const w of wisps) {
        w.m.position.set(w.x + Math.sin(time * 0.6 + w.ph) * 2, 1.4 + Math.sin(time * 1.7 + w.ph) * 0.5, w.z + Math.cos(time * 0.5 + w.ph) * 2);
        if (Math.random() < dt * 4) ctx.particles.emit({ x: w.m.position.x, y: w.m.position.y, z: w.m.position.z, count: 1, speed: 0.2, up: 0.4, color: 0xb070ff, size: 0.35, life: 0.8 });
      }
      for (const m of mists) {
        m.m.position.x += m.vx * dt; m.m.position.z += m.vz * dt; m.m.rotation.z += m.rs * dt;
        if (Math.abs(m.m.position.x - p.x) > 60) m.m.position.x = p.x - Math.sign(m.m.position.x - p.x) * 55;
        if (Math.abs(m.m.position.z - p.z) > 60) m.m.position.z = p.z - Math.sign(m.m.position.z - p.z) * 55;
      }
      altar.userData.crystal.rotation.y += dt;
      // 飄落灰燼
      ashT -= dt;
      if (ashT <= 0) {
        ashT = 0.05;
        ctx.particles.emit({ x: p.x + (Math.random() - 0.5) * 40, y: 14, z: p.z + (Math.random() - 0.5) * 40, count: 1, speed: 0.6, up: -1.2, color: 0x8a8090, size: 0.22, life: 6, drag: 0.1, colorJitter: 0.3 });
      }
      // 無雙：環境變暗
      const dk = ctx.skills ? ctx.skills.darken : 0;
      ambient.intensity = baseAmb * (1 - dk * 0.7);
      hemi.intensity = baseHemi * (1 - dk * 0.7);
      moon.intensity = baseMoon * (1 - dk * 0.6);
    },
    setShadows(on) { moon.castShadow = on; },
    dispose() {
      scene.remove(group);
      group.traverse((o) => { if (o.geometry && o.isInstancedMesh) o.dispose(); });
    },
  };
}
