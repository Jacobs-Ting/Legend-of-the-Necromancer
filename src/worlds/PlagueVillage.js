// 第二章：瘟疫村莊 — 廢棄中世紀木構房屋、破敗街道、枯井、市集廣場、禮拜堂、瘟疫迷霧（毒霧區域會持續造成傷害）、女巫巢穴
import * as THREE from 'three';
import { GothicBuildingFactory as GB, envMaterials } from '../models/GothicBuildingFactory.js';
import { groundTexture, fogTexture, softDotTexture, stoneTexture } from '../models/Materials.js';

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function pathTex(seed, rx, ry) {
  const t = stoneTexture(seed, [64, 58, 50]);
  t.repeat.set(rx, ry);
  return t;
}

export function buildPlagueVillage(scene, collision, quality) {
  const M = envMaterials();
  const group = new THREE.Group();
  scene.add(group);
  const occluders = [];
  const r = rng(77031);
  const B = { minX: -58, maxX: 58, minZ: -68, maxZ: 68 };
  collision.bounds = B;

  // ---------------- 瘟疫色調的光照與霧
  scene.background = new THREE.Color(0x0d110b);
  scene.fog = new THREE.FogExp2(0x1b2317, 0.0145);
  const hemi = new THREE.HemisphereLight(0xa8b698, 0x34322a, 1.6);
  const ambient = new THREE.AmbientLight(0x48503c, 1.05);
  const moon = new THREE.DirectionalLight(0xdce6b4, 2.6);
  moon.position.set(-40, 60, -40);
  moon.castShadow = quality.shadows;
  if (quality.shadows) {
    moon.shadow.mapSize.set(2048, 2048);
    const c = moon.shadow.camera;
    c.left = -30; c.right = 30; c.top = 30; c.bottom = -30; c.near = 10; c.far = 160;
    moon.shadow.bias = -0.0008; moon.shadow.normalBias = 0.04;
  }
  group.add(hemi, ambient, moon, moon.target);

  // ---------------- 地面（泥濘）與石板街道
  const gt = groundTexture(31);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(320, 320), new THREE.MeshStandardMaterial({ map: gt, color: 0x8c8a6e, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);
  const streets = [
    [-3.5, -34, 3.5, B.maxZ], // 主街（南北，止於女巫巢穴）
    [-50, 0, 50, 8], // 市集橫街
    [-46, -24, 46, -18], // 北側後街
    [-46, 26, -3.5, 31], // 西南巷
    [3.5, 34, 46, 39], // 東南巷
  ];
  streets.forEach((s, i) => {
    const w = s[2] - s[0], l = s[3] - s[1];
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), new THREE.MeshStandardMaterial({ map: pathTex(50 + i, Math.max(1, w / 6), Math.max(1, l / 6)), color: 0xa09684, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1 - i * 0.1 }));
    m.rotation.x = -Math.PI / 2;
    m.position.set((s[0] + s[2]) / 2, 0.02 + i * 0.001, (s[1] + s[3]) / 2);
    m.receiveShadow = true;
    group.add(m);
  });
  // 市集廣場
  const square = new THREE.Mesh(new THREE.CircleGeometry(13, 40), new THREE.MeshStandardMaterial({ map: pathTex(61, 4, 4), color: 0xa49a88, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -3 }));
  square.rotation.x = -Math.PI / 2; square.position.set(0, 0.03, 4); square.receiveShadow = true;
  group.add(square);
  // 女巫巢穴：腐爛泥沼地面
  const mud = new THREE.Mesh(new THREE.CircleGeometry(17, 40), new THREE.MeshStandardMaterial({ map: groundTexture(44), color: 0xb4bc94, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3 }));
  mud.rotation.x = -Math.PI / 2; mud.position.set(0, 0.03, -50); mud.receiveShadow = true;
  group.add(mud);

  // ---------------- 保留區
  const keep = [
    { x: 0, z: 60, r: 8 }, { x: 0, z: 4, r: 14 }, { x: 28, z: -14, r: 7 }, { x: -30, z: 16, r: 6 }, { x: 30, z: 20, r: 6 }, { x: -14, z: -22, r: 6 },
    { x: 0, z: -50, r: 17 }, { x: -26, z: -30, r: 4 }, { x: 26, z: -30, r: 4 }, { x: 0, z: -30, r: 4 },
  ];
  const chapelBox = { x0: 26, x1: 46, z0: -8, z1: 4 };
  const onStreet = (x, z, pad) => streets.some((s) => x > s[0] - pad && x < s[2] + pad && z > s[1] - pad && z < s[3] + pad);
  const placed = [];
  const free = (x, z, rad) => {
    if (x < B.minX + rad || x > B.maxX - rad || z < B.minZ + rad || z > B.maxZ - rad) return false;
    for (const k of keep) if ((x - k.x) ** 2 + (z - k.z) ** 2 < (k.r + rad) ** 2) return false;
    if (x > chapelBox.x0 - rad && x < chapelBox.x1 + rad && z > chapelBox.z0 - rad && z < chapelBox.z1 + rad) return false;
    for (const p of placed) if ((x - p.x) ** 2 + (z - p.z) ** 2 < (p.r + rad) ** 2) return false;
    return true;
  };

  // ---------------- 中世紀房屋：沿街排列，門朝街道
  const houses = [];
  const addHouse = (x, z, rotY, ruined) => {
    const h = GB.timberHouse(houses.length + 3, ruined);
    const [w, d] = h.userData.size;
    const rad = Math.max(w, d) / 2 + 0.6;
    if (!free(x, z, rad) || onStreet(x, z, rad - 1.2)) return false;
    h.position.set(x, 0, z);
    h.rotation.y = rotY;
    group.add(h);
    occluders.push(h);
    const c = h.userData.colliders[0];
    const swap = Math.abs(Math.sin(rotY)) > 0.5;
    collision.addBox(x, z, swap ? c.hd : c.hw, swap ? c.hw : c.hd);
    placed.push({ x, z, r: rad });
    houses.push(h);
    return true;
  };
  for (let z = 50; z >= -44; z -= 8.5) {
    addHouse(-9.5 - r() * 1.5, z + r() * 2, Math.PI / 2, r() < 0.3);
    addHouse(9.5 + r() * 1.5, z + r() * 2, -Math.PI / 2, r() < 0.3);
  }
  // 外圍街區
  for (let i = 0; i < 140 && houses.length < 46; i++) {
    const x = (r() - 0.5) * 104, z = (r() - 0.5) * 120;
    // 門朝最近的街道方向
    let best = 0, bd = Infinity;
    for (const s of streets) {
      const cx = Math.max(s[0], Math.min(s[2], x)), cz = Math.max(s[1], Math.min(s[3], z));
      const d = (cx - x) ** 2 + (cz - z) ** 2;
      if (d < bd) { bd = d; best = Math.atan2(cx - x, cz - z); }
    }
    const rot = Math.round(best / (Math.PI / 2)) * (Math.PI / 2);
    addHouse(x, z, rot, r() < 0.35);
  }

  // ---------------- 地標：噴泉、絞刑台、禮拜堂、枯井、推車
  const fountain = GB.fountain(); fountain.position.set(0, 0, 4); group.add(fountain);
  collision.addCircle(0, 4, 3.3);
  const gallows = GB.gallows(); gallows.position.set(-8, 0, -4); gallows.rotation.y = 0.3; group.add(gallows);
  collision.addBox(-8, -4, 1.8, 1.5);
  const chapel = GB.chapel();
  chapel.position.set(38, 0, -2);
  chapel.rotation.y = -Math.PI / 2;
  group.add(chapel);
  occluders.push(chapel);
  collision.addBox(38, -2, 7.3, 4.3);
  collision.addCircle(29.8, -2, 2.2);
  for (const [x, z] of [[-6, 30], [18, -27], [-32, -8], [24, 44]]) {
    if (!free(x, z, 1.4)) continue;
    const w = GB.well(); w.position.set(x, 0, z); group.add(w);
    collision.addCircle(x, z, 1.25); placed.push({ x, z, r: 1.6 });
  }
  for (let i = 0; i < 9; i++) {
    let x, z, k = 0;
    do { x = (r() - 0.5) * 100; z = (r() - 0.5) * 110; k++; } while (!free(x, z, 1.6) && k < 30);
    if (k >= 30) continue;
    const c = GB.cart(); c.position.set(x, 0, z); c.rotation.y = r() * 6; group.add(c);
    collision.addCircle(x, z, 1.2); placed.push({ x, z, r: 1.6 });
  }
  // 木桶與木箱（InstancedMesh）
  const props = [{ geo: GB.barrelGeo(), mat: M.wood, list: [] }, { geo: GB.crateGeo(), mat: M.beam, list: [] }];
  for (const h of houses) {
    if (r() < 0.45) continue;
    const n = 1 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2;
      const x = h.position.x + Math.cos(a) * 4.2, z = h.position.z + Math.sin(a) * 4.2;
      if (!free(x, z, 0.5) || onStreet(x, z, -0.5)) continue;
      props[i % 2].list.push({ x, z, rot: r() * 6, s: 0.9 + r() * 0.3 });
      collision.addCircle(x, z, 0.45);
    }
  }
  const tm = new THREE.Matrix4(), tq = new THREE.Quaternion(), te = new THREE.Euler(), tp = new THREE.Vector3(), ts = new THREE.Vector3();
  for (const pr of props) {
    const im = new THREE.InstancedMesh(pr.geo, pr.mat, Math.max(1, pr.list.length));
    pr.list.forEach((o, i) => { te.set(0, o.rot, 0); tq.setFromEuler(te); tp.set(o.x, 0, o.z); ts.setScalar(o.s); tm.compose(tp, tq, ts); im.setMatrixAt(i, tm); });
    im.count = pr.list.length;
    im.castShadow = true;
    group.add(im);
  }

  // ---------------- 枯樹與木柵圍籬
  const treeGeos = [GB.deadTreeGeo(5), GB.deadTreeGeo(6)];
  const trees = [[], []];
  for (let i = 0; i < 26; i++) {
    let x, z, k = 0;
    do { x = (r() - 0.5) * 108; z = (r() - 0.5) * 128; k++; } while ((!free(x, z, 1) || onStreet(x, z, 1)) && k < 30);
    if (k >= 30) continue;
    trees[i % 2].push({ x, z, s: 0.9 + r() * 0.8, rot: r() * 6 });
    collision.addCircle(x, z, 0.35);
  }
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + 0.3; if (Math.sin(a) > 0.6) continue; trees[i % 2].push({ x: Math.cos(a) * 19, z: -50 + Math.sin(a) * 15, s: 1.1 + r() * 0.4, rot: r() * 6, lair: true }); collision.addCircle(Math.cos(a) * 19, -50 + Math.sin(a) * 15, 0.5); }
  for (let i = 0; i < 80; i++) { const a = r() * Math.PI * 2; trees[i % 2].push({ x: Math.sin(a) * 78 * (1 + r() * 0.3), z: Math.cos(a) * 90 * (1 + r() * 0.3), s: 1.5 + r() * 1.5, rot: r() * 6 }); }
  trees.forEach((arr, v) => {
    const im = new THREE.InstancedMesh(treeGeos[v], M.tree, arr.length);
    arr.forEach((t, i) => { te.set(0, t.rot, 0); tq.setFromEuler(te); tp.set(t.x, 0, t.z); ts.setScalar(t.s); tm.compose(tp, tq, ts); im.setMatrixAt(i, tm); });
    im.castShadow = true;
    group.add(im);
  });
  // 尖木樁圍籬
  const stakeGeo = new THREE.CylinderGeometry(0.16, 0.2, 2.6, 6).translate(0, 1.3, 0);
  const stakeTip = new THREE.ConeGeometry(0.17, 0.5, 6).translate(0, 2.85, 0);
  const stakes = [];
  for (let x = B.minX; x <= B.maxX; x += 0.55) { stakes.push([x, B.minZ - 0.4]); if (Math.abs(x) > 4) stakes.push([x, B.maxZ + 0.4]); }
  for (let z = B.minZ; z <= B.maxZ; z += 0.55) { stakes.push([B.minX - 0.4, z]); stakes.push([B.maxX + 0.4, z]); }
  for (const geo of [stakeGeo, stakeTip]) {
    const im = new THREE.InstancedMesh(geo, M.beam, stakes.length);
    stakes.forEach(([x, z], i) => { const h = 0.75 + r() * 0.35; te.set((r() - 0.5) * 0.12, 0, (r() - 0.5) * 0.12); tq.setFromEuler(te); tp.set(x, 0, z); ts.set(1, h, 1); tm.compose(tp, tq, ts); im.setMatrixAt(i, tm); });
    group.add(im);
  }
  // 村口木門
  const gate = new THREE.Group();
  gate.add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 6, 0.5).translate(-4.2, 3, 0), M.beam), new THREE.Mesh(new THREE.BoxGeometry(0.5, 6, 0.5).translate(4.2, 3, 0), M.beam));
  gate.add(new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.5, 0.5).translate(0, 5.6, 0), M.beam));
  gate.add(new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.1, 0.12).translate(0, 4.6, 0.3), M.wood));
  gate.position.set(0, 0, 54);
  group.add(gate);
  collision.addCircle(-4.2, 54, 0.4); collision.addCircle(4.2, 54, 0.4);

  // ---------------- 女巫巢穴：巨大煉鍋、立石、骨堆
  const bigCauldron = GB.plagueCauldron();
  bigCauldron.scale.setScalar(1.8);
  bigCauldron.position.set(0, 0, -62);
  group.add(bigCauldron);
  collision.addCircle(0, -62, 2.8);
  const stoneGeo = new THREE.BoxGeometry(1.1, 4.2, 0.8).translate(0, 2.1, 0);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.2;
    if (Math.sin(a) > 0.55) continue; // 南側（鏡頭方向）留出入口
    const st = new THREE.Mesh(stoneGeo, M.stone);
    const holder = new THREE.Group();
    holder.add(st);
    holder.userData.occluder = true;
    holder.position.set(Math.cos(a) * 14.5, 0, -50 + Math.sin(a) * 14.5);
    st.rotation.set((r() - 0.5) * 0.2, -a, (r() - 0.5) * 0.2);
    st.castShadow = true;
    group.add(holder);
    occluders.push(holder);
    collision.addCircle(holder.position.x, holder.position.z, 0.7);
  }

  // ---------------- 瘟疫迷霧毒區（會持續造成傷害）
  const hazards = [
    { x: -20, z: 34, r: 4 }, { x: 22, z: 46, r: 3.5 }, { x: 14, z: -36, r: 4 }, { x: -30, z: -36, r: 4.5 },
    { x: -9, z: -57, r: 3.6 }, { x: 10, z: -44, r: 3.2 }, { x: -38, z: 4, r: 3.5 }, { x: 40, z: 14, r: 3.5 },
  ];
  const hazTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(110,230,50,0.32)'); gr.addColorStop(0.7, 'rgba(70,180,40,0.16)'); gr.addColorStop(1, 'rgba(60,160,30,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const hazMat = new THREE.MeshBasicMaterial({ map: hazTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  for (const h of hazards) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(h.r * 2.4, h.r * 2.4), hazMat);
    m.rotation.x = -Math.PI / 2; m.position.set(h.x, 0.05, h.z); m.renderOrder = 2;
    group.add(m);
  }

  // ---------------- 光源（限制數量）
  const lights = [];
  const addLight = (x, y, z, color, i, d) => { const p = new THREE.PointLight(color, i, d, 1.6); p.position.set(x, y, z); group.add(p); lights.push({ light: p, base: i, ph: r() * 10 }); };
  addLight(0, 4, 56, 0xffa050, 12, 16);
  addLight(0, 5, 4, 0xffa050, 18, 22);
  addLight(28, 5, -12, 0xa050ff, 20, 20);
  addLight(0, 7, -56, 0x8aff50, 60, 34);
  addLight(0, 8, -44, 0xd0d8b8, 50, 30);
  // 亮燈的窗戶附近加一點暖光（最多 2 盞）
  houses.filter((h) => h.userData.lit).slice(0, 2).forEach((h) => addLight(h.position.x, 2.5, h.position.z, 0xff9040, 8, 10));

  // ---------------- 病態的月亮
  const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(18, 32, 24), new THREE.MeshBasicMaterial({ color: 0xe0e8b0, fog: false }));
  moonMesh.position.set(-80, 90, -220);
  group.add(moonMesh);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDotTexture(), color: 0x8aa060, transparent: true, opacity: 0.5, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  halo.scale.set(120, 120, 1); halo.position.copy(moonMesh.position);
  group.add(halo);
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x14160f, roughness: 1 });
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; const h = new THREE.Mesh(new THREE.ConeGeometry(26 + r() * 18, 16 + r() * 20, 6), hillMat); h.position.set(Math.sin(a) * 150, 4, Math.cos(a) * 160); group.add(h); }

  // ---------------- 祭壇（守護事件）
  const altar = GB.altar(); altar.position.set(28, 0, -14); group.add(altar);
  collision.addCircle(28, -14, 1.2);

  // ---------------- 瘟疫綠霧
  const fogTex = fogTexture(9);
  const mistMat = new THREE.MeshBasicMaterial({ map: fogTex, transparent: true, opacity: 0.16, depthWrite: false, color: 0x9cc884 });
  const mists = [];
  for (let i = 0; i < quality.fogParticles; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(28, 28), mistMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set((r() - 0.5) * 110, 0.5 + r() * 1.0, (r() - 0.5) * 130);
    m.renderOrder = 1;
    group.add(m);
    mists.push({ m, vx: (r() - 0.5) * 0.7, vz: (r() - 0.5) * 0.5, rs: (r() - 0.5) * 0.05 });
  }

  let sporeT = 0, hazT = 0, warned = false;
  const baseAmb = ambient.intensity, baseHemi = hemi.intensity, baseMoon = moon.intensity;
  return {
    id: 'plagueVillage',
    group, occluders, altarModel: altar,
    start: { x: 0, z: 60 },
    minimapBounds: B,
    mapPaths: streets,
    mapBlocks: houses.map((h) => { const [w, d] = h.userData.size; const sw = Math.abs(Math.sin(h.rotation.y)) > 0.5; const hw = (sw ? d : w) / 2, hd = (sw ? w : d) / 2; return [h.position.x - hw, h.position.z - hd, h.position.x + hw, h.position.z + hd]; }),
    landmarks: [
      { x: 0, z: 58, label: '村口' }, { x: 0, z: 4, label: '市集廣場' }, { x: 38, z: -2, label: '禮拜堂' }, { x: 0, z: -52, label: '女巫巢穴' },
    ],
    hazards,
    moon,
    update(dt, ctx, time) {
      const p = ctx.player.pos;
      moon.position.set(p.x - 40, 60, p.z - 40);
      moon.target.position.set(p.x, 0, p.z);
      for (const l of lights) l.light.intensity = l.base * (0.85 + Math.sin(time * 8 + l.ph) * 0.08 + Math.sin(time * 21 + l.ph) * 0.05);
      for (const m of mists) {
        m.m.position.x += m.vx * dt; m.m.position.z += m.vz * dt; m.m.rotation.z += m.rs * dt;
        if (Math.abs(m.m.position.x - p.x) > 60) m.m.position.x = p.x - Math.sign(m.m.position.x - p.x) * 55;
        if (Math.abs(m.m.position.z - p.z) > 60) m.m.position.z = p.z - Math.sign(m.m.position.z - p.z) * 55;
      }
      altar.userData.crystal.rotation.y += dt;
      bigCauldron.userData.liquid.rotation.y += dt * 0.5;
      // 漂浮孢子與毒區氣泡
      sporeT -= dt;
      if (sporeT <= 0) {
        sporeT = 0.06;
        ctx.particles.emit({ x: p.x + (Math.random() - 0.5) * 40, y: 0.5 + Math.random() * 4, z: p.z + (Math.random() - 0.5) * 40, count: 1, speed: 0.4, up: 0.15, color: 0x8acc50, size: 0.22, life: 4, drag: 0.2, colorJitter: 0.3 });
        const h = hazards[Math.floor(Math.random() * hazards.length)];
        ctx.particles.emit({ x: h.x, y: 0.2, z: h.z, count: 1, radius: h.r * 0.8, speed: 0.2, up: 0.9, color: 0x6aff30, size: 0.7, size1: 1.4, life: 1.6, drag: 1 });
        if (Math.random() < 0.3) ctx.particles.emit({ x: 0, y: 3.8, z: -62, count: 1, radius: 1.8, speed: 0.3, up: 2, color: 0x7dff3a, size: 0.8, life: 1.4 });
      }
      // 毒區傷害：每 0.5 秒扣除最大生命 1.5%（戰鬥中才生效）
      hazT -= dt;
      if (hazT <= 0 && ctx.combat && ctx.combat.damagePlayer && ctx.player.alive) {
        hazT = 0.5;
        for (const h of hazards) {
          if ((p.x - h.x) ** 2 + (p.z - h.z) ** 2 < h.r * h.r) {
            if (!warned) { warned = true; ctx.hud.toast('瘟疫迷霧會持續侵蝕生命，盡快離開綠色毒區！', 'warn'); }
            ctx.combat.damagePlayer(ctx.player.maxHp * 0.015, null, {});
            break;
          }
        }
      }
      const dk = ctx.skills ? ctx.skills.darken : 0;
      ambient.intensity = baseAmb * (1 - dk * 0.7);
      hemi.intensity = baseHemi * (1 - dk * 0.7);
      moon.intensity = baseMoon * (1 - dk * 0.6);
    },
    setShadows(on) { moon.castShadow = on; },
    dispose() {
      scene.remove(group);
      group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
    },
  };
}
