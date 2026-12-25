// 第十七章：尊者之境——至高尊者以高維空間重現的「師父的書房」，以及書房之外的星海。
// 由南往北：書房（起點；書櫃、書桌、燭火；北牆化為星空）→ 記憶之橋（懸在星海上的光橋，兩側漂浮著
// 瑟蕾娜走過的地方：哥德拱門、賽博高塔、努阿光塔）→ 燈之台（三盞「人類之燈」——抉擇之試）
// → 星環聖壇（決戰；腳下遠方是地球）。
// 平台外是虛空：不在平台上的單位會被拉回最後站過的位置。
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
function woodTexture() {
  const r = rng(7);
  return canvasTex(512, 512, (g, S) => {
    g.fillStyle = '#3a2618'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? '#422c1c' : '#36231a'; g.fillRect(0, i * 64, S, 62);
      for (let k = 0; k < 40; k++) { g.strokeStyle = `rgba(20,10,4,${0.15 + r() * 0.2})`; g.beginPath(); const y = i * 64 + r() * 62; g.moveTo(0, y); g.bezierCurveTo(S * 0.3, y + (r() - 0.5) * 8, S * 0.6, y + (r() - 0.5) * 8, S, y); g.stroke(); }
      g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, i * 64 + 62, S, 2);
    }
  });
}
function lightTexture() {
  return canvasTex(256, 256, (g, S) => {
    g.fillStyle = '#3a3428'; g.fillRect(0, 0, S, S);
    g.strokeStyle = 'rgba(200,170,110,0.45)'; g.lineWidth = 2;
    for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * S / 8, 0); g.lineTo(i * S / 8, S); g.stroke(); g.beginPath(); g.moveTo(0, i * S / 8); g.lineTo(S, i * S / 8); g.stroke(); }
  });
}
function earthTexture() {
  return canvasTex(1024, 512, (g, W, H) => {
    g.fillStyle = '#174c8c'; g.fillRect(0, 0, W, H);
    const r = rng(3);
    for (let i = 0; i < 26; i++) { g.fillStyle = r() < 0.6 ? '#3c6c34' : '#7c6c44'; g.beginPath(); g.ellipse(r() * W, H * 0.15 + r() * H * 0.7, 30 + r() * 110, 16 + r() * 60, r() * 3, 0, Math.PI * 2); g.fill(); }
    for (let i = 0; i < 90; i++) { g.fillStyle = 'rgba(255,255,255,0.45)'; g.beginPath(); g.ellipse(r() * W, r() * H, 20 + r() * 80, 4 + r() * 10, r() * 0.4, 0, Math.PI * 2); g.fill(); }
    for (let i = 0; i < 500; i++) { const x = r() * W, y = H * 0.2 + r() * H * 0.6; g.fillStyle = 'rgba(255,210,130,0.85)'; g.fillRect(x, y, 2, 2); }
  });
}

export function buildSupremeRealm(scene, collision, quality) {
  const group = new THREE.Group();
  scene.add(group);
  const occluders = [];
  const blocks = [];
  const r = rng(1717);
  const B = { minX: -32, maxX: 32, minZ: -96, maxZ: 74 };
  collision.bounds = B;
  const ARENA = { x: 0, z: -72, r: 22 };
  const PLAT = { x: 0, z: -18, r: 19 };
  const box = (x0, z0, x1, z1) => { collision.addBox((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2); blocks.push([x0, z0, x1, z1]); };
  const circle = (x, z, rr) => collision.addCircle(x, z, rr);

  scene.background = new THREE.Color(0x020208);
  scene.fog = new THREE.FogExp2(0x06060f, 0.005);
  const hemi = new THREE.HemisphereLight(0xd8d4f0, 0x1c1828, 1.4);
  const ambient = new THREE.AmbientLight(0x4c4868, 1.0);
  const key = new THREE.DirectionalLight(0xfff0d8, 1.4);
  key.position.set(-15, 60, 20);
  key.castShadow = quality.shadows;
  if (quality.shadows) {
    key.shadow.mapSize.set(2048, 2048);
    const c = key.shadow.camera;
    c.left = -30; c.right = 30; c.top = 30; c.bottom = -30; c.near = 10; c.far = 150;
    key.shadow.bias = -0.0008; key.shadow.normalBias = 0.04;
  }
  group.add(hemi, ambient, key, key.target);

  // ---------------- 星海
  {
    const pos = [], col = [];
    for (let i = 0; i < 2600; i++) {
      const u = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(1 - u * u), R = 380;
      pos.push(Math.cos(a) * s * R, u * R, Math.sin(a) * s * R);
      const c = new THREE.Color().setHSL(0.08 + r() * 0.6, 0.4, 0.6 + r() * 0.4);
      col.push(c.r, c.g, c.b);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const stars = new THREE.Points(geo, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, fog: false }));
    group.add(stars);
  }
  // 遠方的地球（在聖壇的正下方偏北）
  const earth = new THREE.Mesh(new THREE.SphereGeometry(95, 48, 32), new THREE.MeshStandardMaterial({ map: earthTexture(), roughness: 0.8, emissive: 0x0a1428, emissiveIntensity: 0.5, fog: false }));
  earth.position.set(60, -170, -320);
  group.add(earth);
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(99, 48, 32), new THREE.MeshBasicMaterial({ color: 0x5aa8ff, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide, fog: false }));
  atmo.position.copy(earth.position); group.add(atmo);
  const sun = new THREE.DirectionalLight(0xfff4e0, 1.2); sun.position.set(-200, 40, -60); sun.target = earth; group.add(sun);

  const pearl = new THREE.MeshStandardMaterial({ color: 0x8a8ca0, roughness: 0.3, metalness: 0.4 });
  const pearlDark = new THREE.MeshStandardMaterial({ color: 0x2c2c3c, roughness: 0.5, metalness: 0.35 });
  const goldGlow = new THREE.MeshStandardMaterial({ color: 0x403010, emissive: 0xffdc90, emissiveIntensity: 1.6 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x5a4420, emissive: 0xffc870, emissiveIntensity: 0.45, metalness: 0.6, roughness: 0.4 });
  const wood = new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.75 });
  const woodDark = new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 0.8 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x4a4650, roughness: 0.9 });

  // ---------------- 書房（z 38～72）
  {
    const fl = new THREE.Mesh(G.box(28, 1, 34), (() => { const m = wood.clone(); m.map = wood.map.clone(); m.map.needsUpdate = true; m.map.repeat.set(4, 5); return m; })());
    fl.position.set(0, -0.5, 55); fl.receiveShadow = true; group.add(fl);
    const wallS = (x0, z0, x1, z1, h = 8) => {
      const g = new THREE.Group();
      const m = new THREE.Mesh(G.box(x1 - x0, h, z1 - z0), stoneMat); m.position.set((x0 + x1) / 2, h / 2, (z0 + z1) / 2); m.castShadow = true; g.add(m);
      g.userData.occluder = true; occluders.push(g); group.add(g); box(x0, z0, x1, z1);
    };
    wallS(-15, 38, -14, 72); wallS(14, 38, 15, 72); wallS(-14, 71.5, 14, 72.5);
    // 北牆只剩兩截：中間是一片星空
    wallS(-14, 37.5, -5, 38.5); wallS(5, 37.5, 14, 38.5);
    // 書櫃（東西兩牆）
    const shelves = [], spines = [[], [], []];
    const spineMats = [new THREE.MeshStandardMaterial({ color: 0x5a1a1a, roughness: 0.8 }), new THREE.MeshStandardMaterial({ color: 0x1a3a2a, roughness: 0.8 }), new THREE.MeshStandardMaterial({ color: 0x2a2440, roughness: 0.8 })];
    for (const sx of [-1, 1]) for (let z = 42; z <= 68; z += 4.4) {
      const x = sx * 12.9;
      shelves.push(T(G.box(1.6, 6, 4), [x, 3, z]));
      for (let row = 0; row < 5; row++) for (let k = 0; k < 9; k++) {
        const h = 0.7 + r() * 0.35;
        spines[Math.floor(r() * 3)].push(T(G.box(0.4, h, 0.32), [x - sx * 0.62, 0.7 + row * 1.15 + h / 2, z - 1.7 + k * 0.42]));
      }
      box(x - 0.8, z - 2, x + 0.8, z + 2);
    }
    group.add(new THREE.Mesh(merge(shelves), woodDark));
    spines.forEach((s, i) => group.add(new THREE.Mesh(merge(s), spineMats[i])));
    // 書桌與燭台
    group.add(new THREE.Mesh(merge([T(G.box(5, 0.2, 2.4), [0, 1.3, 46]), T(G.box(0.2, 1.3, 0.2), [-2.3, 0.65, 45]), T(G.box(0.2, 1.3, 0.2), [2.3, 0.65, 45]), T(G.box(0.2, 1.3, 0.2), [-2.3, 0.65, 47]), T(G.box(0.2, 1.3, 0.2), [2.3, 0.65, 47])]), woodDark));
    group.add(new THREE.Mesh(merge([T(G.box(0.8, 0.12, 0.6), [-1, 1.46, 46], [0, 0.3, 0]), T(G.box(0.7, 0.3, 0.5), [1.4, 1.55, 46.4])]), new THREE.MeshStandardMaterial({ color: 0xd8ccb0, roughness: 0.9 })));
    box(-2.6, 44.6, 2.6, 47.4);
    const flames = [];
    for (const [x, z] of [[-2, 46.6], [2, 45.6], [-10, 62], [10, 62], [-10, 44], [10, 44]]) {
      const y = z === 46.6 || z === 45.6 ? 1.4 : 0;
      if (!y) { group.add(new THREE.Mesh(T(G.cyl(0.08, 0.2, 2.2, 6), [x, 1.1, z]), new THREE.MeshStandardMaterial({ color: 0x8a6a2a, metalness: 0.7, roughness: 0.4 }))); circle(x, z, 0.3); }
      flames.push(T(G.cone(0.07, 0.22, 6), [x, (y || 2.2) + 0.3, z]));
    }
    group.add(new THREE.Mesh(merge(flames), new THREE.MeshBasicMaterial({ color: 0xffc060 })));
  }
  // ---------------- 記憶之橋（z 0～38）
  const lt = lightTexture();
  const lightMat = (rx, rz) => { const t = lt.clone(); t.needsUpdate = true; t.repeat.set(rx, rz); return new THREE.MeshStandardMaterial({ map: t, color: 0xb8a888, emissive: 0x000000, emissiveIntensity: 0, transparent: true, opacity: 0.9, roughness: 0.3, metalness: 0.2 }); };
  const bridge = new THREE.Mesh(G.box(12, 0.6, 40), lightMat(3, 10)); bridge.position.set(0, -0.3, 18); group.add(bridge);
  group.add(new THREE.Mesh(merge([T(G.box(0.15, 0.15, 40), [-6, 0.5, 18]), T(G.box(0.15, 0.15, 40), [6, 0.5, 18])]), trim));
  // 兩側漂浮的記憶碎片
  const frags = [];
  const fragGroup = (x, y, z, build) => { const g = new THREE.Group(); build(g); g.position.set(x, y, z); group.add(g); frags.push({ g, y, ph: r() * 6 }); };
  fragGroup(-22, -3, 28, (g) => { // 哥德拱門（第一部）
    g.add(new THREE.Mesh(merge([T(G.box(1.2, 9, 1.2), [-3, 4.5, 0]), T(G.box(1.2, 9, 1.2), [3, 4.5, 0]), T(G.torus(3, 0.6, 6, 16, Math.PI), [0, 9, 0]), T(G.box(9, 1.2, 3), [0, -0.6, 0])]), stoneMat));
    g.add(new THREE.Mesh(T(G.sphere(0.8, 10, 8), [0, 5, 0]), new THREE.MeshBasicMaterial({ color: 0xb070ff })));
  });
  fragGroup(22, -6, 18, (g) => { // 賽博高塔（第二部）
    g.add(new THREE.Mesh(merge([T(G.box(4, 16, 4), [0, 8, 0]), T(G.box(5, 0.6, 5), [0, 16.3, 0])]), new THREE.MeshStandardMaterial({ color: 0x20242c, metalness: 0.7, roughness: 0.4 })));
    g.add(new THREE.Mesh(merge([0, 1, 2, 3, 4, 5, 6].map((i) => T(G.box(4.1, 0.12, 4.1), [0, 2 + i * 2, 0]))), new THREE.MeshBasicMaterial({ color: 0x38d8ff })));
  });
  fragGroup(-20, -4, 4, (g) => { // 努阿光塔（第三部）
    g.add(new THREE.Mesh(merge([T(G.cyl(1.6, 2.2, 0.6, 6), [0, 0, 0]), T(G.cyl(0.6, 1.0, 10, 6), [0, 5, 0]), T(G.cone(0.6, 2, 6), [0, 11, 0])]), pearl));
    g.add(new THREE.Mesh(T(G.torus(2, 0.1, 4, 32), [0, 8, 0], [Math.PI / 2, 0, 0]), goldGlow));
  });
  fragGroup(20, -2, -2, (g) => { // 混沌裂隙（第四部的伏筆）
    g.add(new THREE.Mesh(T(G.torus(3, 0.3, 6, 24), [0, 4, 0], [0, 0.4, 0]), new THREE.MeshStandardMaterial({ color: 0x062420, emissive: 0x30ffc8, emissiveIntensity: 1.4 })));
    g.add(new THREE.Mesh(T(G.cyl(2.8, 2.8, 0.05, 24), [0, 4, 0], [Math.PI / 2, 0.4, 0]), new THREE.MeshBasicMaterial({ color: 0x020806 })));
  });
  // ---------------- 燈之台（圓形，z -37～1）
  const plat = new THREE.Mesh(new THREE.CylinderGeometry(PLAT.r, PLAT.r - 1, 1.2, 64), new THREE.MeshStandardMaterial({ color: 0x55586a, roughness: 0.35, metalness: 0.4 }));
  plat.position.set(PLAT.x, -0.6, PLAT.z); plat.receiveShadow = true; group.add(plat);
  group.add(new THREE.Mesh(T(G.torus(PLAT.r, 0.12, 4, 96), [PLAT.x, 0.02, PLAT.z], [Math.PI / 2, 0, 0]), trim));
  group.add(new THREE.Mesh(T(G.torus(PLAT.r * 0.5, 0.06, 4, 64), [PLAT.x, 0.02, PLAT.z], [Math.PI / 2, 0, 0]), trim));
  // 人類之燈：燈罩裡是一座座縮小的城市燈火
  const towers = [];
  for (const t of [{ name: '東方之燈', x: -11, z: -12 }, { name: '西方之燈', x: 11, z: -12 }, { name: '南方之燈', x: 0, z: -30 }]) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(merge([T(G.cyl(1.4, 1.7, 0.5, 8), [0, 0.25, 0]), T(G.cyl(0.18, 0.24, 4.2, 8), [0, 2.4, 0]), T(G.cyl(1.2, 0.5, 0.4, 8), [0, 4.6, 0]), T(G.cone(1.1, 1.0, 8), [0, 7.3, 0])]), pearlDark));
    const emMat = new THREE.MeshStandardMaterial({ color: 0x302010, emissive: 0xffcf80, emissiveIntensity: 2, transparent: true, opacity: 0.85 });
    const globe = new THREE.Mesh(new THREE.SphereGeometry(1.05, 20, 14), emMat);
    globe.position.y = 5.8; g.add(globe);
    const city = new THREE.Mesh(merge(Array.from({ length: 18 }, (_, i) => T(G.box(0.12, 0.2 + ((i * 7) % 5) * 0.12, 0.12), [Math.cos(i * 2.1) * 0.5 * (i % 3) / 2, 5.4 + (0.2 + ((i * 7) % 5) * 0.12) / 2, Math.sin(i * 2.1) * 0.5 * (i % 3) / 2]))), new THREE.MeshBasicMaterial({ color: 0xfff0c0 }));
    g.add(city);
    const light = new THREE.PointLight(0xffcf80, 9, 14, 1.6); light.position.y = 5.8; g.add(light);
    g.position.set(t.x, 0, t.z); group.add(g);
    circle(t.x, t.z, 1.6);
    towers.push({ ...t, globe, setHp(k, hit) { emMat.emissiveIntensity = 0.3 + k * 2 + (hit ? 1 : 0); light.intensity = 1 + k * 9; }, setState(st) { const on = st === 'on'; city.visible = on; emMat.emissive.setHex(on ? 0xffcf80 : 0x201810); } });
  }
  // 往聖壇的光橋（z -60～-36）
  const bridge2 = new THREE.Mesh(G.box(8, 0.6, 26), lightMat(2, 6)); bridge2.position.set(0, -0.3, -48); group.add(bridge2);
  group.add(new THREE.Mesh(merge([T(G.box(0.15, 0.15, 26), [-4, 0.5, -48]), T(G.box(0.15, 0.15, 26), [4, 0.5, -48])]), trim));
  // ---------------- 星環聖壇（決戰）
  const altar = new THREE.Mesh(new THREE.CylinderGeometry(ARENA.r, ARENA.r - 2, 2, 72), new THREE.MeshStandardMaterial({ color: 0x5a5c70, roughness: 0.4, metalness: 0.5 }));
  altar.position.set(ARENA.x, -1, ARENA.z); altar.receiveShadow = true; group.add(altar);
  const rings = new THREE.Group();
  for (const [rr, w] of [[ARENA.r, 0.14], [ARENA.r * 0.7, 0.08], [ARENA.r * 0.35, 0.06]]) rings.add(new THREE.Mesh(T(G.torus(rr, w, 4, 96), [0, 0, 0], [Math.PI / 2, 0, 0]), trim));
  rings.position.set(ARENA.x, 0.03, ARENA.z); group.add(rings);
  // 聖壇上空緩緩旋轉的巨大星環
  const sky = new THREE.Group();
  const skyMat = new THREE.MeshBasicMaterial({ color: 0x8a7040, transparent: true, opacity: 0.45, depthWrite: false, fog: false });
  sky.add(new THREE.Mesh(new THREE.TorusGeometry(30, 0.25, 6, 120), skyMat));
  sky.add(new THREE.Mesh(new THREE.TorusGeometry(36, 0.12, 6, 120), skyMat));
  sky.position.set(ARENA.x, 40, ARENA.z - 20); sky.rotation.x = Math.PI / 2 - 0.5;
  group.add(sky);
  const skyOrbs = [0x30ffc8, 0xffdc90, 0x38d8ff, 0xe6dcc4].map((c, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1.2, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(0.6), fog: false })); sky.add(m); return { m, a: (i / 4) * Math.PI * 2 }; });

  const lights = [];
  const addLight = (x, y, z, c, i, d) => { const l = new THREE.PointLight(c, i, d, 1.6); l.position.set(x, y, z); group.add(l); lights.push({ l, base: i, ph: r() * 6 }); };
  addLight(0, 5, 62, 0xffb860, 12, 24); addLight(0, 5, 48, 0xffb860, 12, 24); addLight(0, 6, 18, 0xfff0d0, 10, 28); addLight(0, 8, -18, 0xfff0d8, 9, 34); addLight(0, 10, -72, 0xffe8c8, 12, 40); addLight(-12, 6, -64, 0xc8b8ff, 6, 22); addLight(12, 6, -80, 0xc8b8ff, 6, 22);

  // ---------------- 可行走區域
  const walkable = (x, z) => {
    if (z >= 38 && z <= 72 && Math.abs(x) <= 14) return true; // 書房
    if (z >= -1 && z <= 38.5 && Math.abs(x) <= 5.6) return true; // 記憶之橋
    if ((x - PLAT.x) ** 2 + (z - PLAT.z) ** 2 <= (PLAT.r - 0.6) ** 2) return true;
    if (z >= -61 && z <= -35 && Math.abs(x) <= 3.6) return true; // 光橋
    if ((x - ARENA.x) ** 2 + (z - ARENA.z) ** 2 <= (ARENA.r - 0.6) ** 2) return true;
    return false;
  };
  const clampWalk = (pos) => {
    if (walkable(pos.x, pos.z)) { pos._lx = pos.x; pos._lz = pos.z; return; }
    if (pos._lx !== undefined && walkable(pos._lx, pos._lz)) { pos.x = pos._lx; pos.z = pos._lz; return; }
    // 剛生成就落在虛空上：移往最近的平台中心
    let best = null, bd = 1e9;
    for (const [cx, cz] of [[0, 55], [0, 18], [PLAT.x, PLAT.z], [0, -48], [ARENA.x, ARENA.z]]) { const d = (cx - pos.x) ** 2 + (cz - pos.z) ** 2; if (d < bd) { bd = d; best = [cx, cz]; } }
    pos.x = best[0] + (Math.random() - 0.5) * 2; pos.z = best[1] + (Math.random() - 0.5) * 2; pos._lx = pos.x; pos._lz = pos.z;
  };
  const isBlocked = (x, z) => {
    if (!walkable(x, z)) return true;
    for (const b of blocks) if (x > b[0] - 1 && x < b[2] + 1 && z > b[1] - 1 && z < b[3] + 1) return true;
    return false;
  };
  let fxT = 0;
  const baseAmb = ambient.intensity, baseHemi = hemi.intensity, baseKey = key.intensity;
  return {
    id: 'supremeRealm',
    group, occluders, towers,
    start: { x: 0, z: 62 },
    arena: ARENA,
    bossArea: { x: ARENA.x, z: ARENA.z, r: 19 },
    minimapBounds: B,
    mapPaths: [[-14, 38, 14, 72], [-6, -1, 6, 38], [PLAT.x - PLAT.r, PLAT.z - PLAT.r, PLAT.x + PLAT.r, PLAT.z + PLAT.r], [-4, -61, 4, -35], [ARENA.x - ARENA.r, ARENA.z - ARENA.r, ARENA.x + ARENA.r, ARENA.z + ARENA.r]],
    mapBlocks: blocks,
    landmarks: [{ x: 0, z: 56, label: '書房' }, { x: 0, z: 18, label: '記憶之橋' }, { x: 0, z: -18, label: '燈之台' }, { x: 0, z: -72, label: '星環聖壇' }],
    isBlocked,
    walkable,
    update(dt, ctx, time) {
      const p = ctx.player.pos;
      key.position.set(p.x - 15, 60, p.z + 20);
      key.target.position.set(p.x, 0, p.z);
      clampWalk(ctx.player.pos);
      for (const e of ctx.enemies) if (e.alive && !e.fly) clampWalk(e.pos);
      for (const s of ctx.summons) if (s.alive && !s.fly) clampWalk(s.pos);
      for (const l of lights) l.l.intensity = l.base * (0.9 + Math.sin(time * 1.3 + l.ph) * 0.1);
      for (const f of frags) { f.g.position.y = f.y + Math.sin(time * 0.4 + f.ph) * 0.8; f.g.rotation.y = Math.sin(time * 0.2 + f.ph) * 0.2; }
      for (const t of towers) t.globe.rotation.y += dt * 0.4;
      earth.rotation.y += dt * 0.01;
      sky.rotation.z += dt * 0.04;
      rings.rotation.y -= dt * 0.05;
      for (const o of skyOrbs) { o.a += dt * 0.15; o.m.position.set(Math.cos(o.a) * 30, Math.sin(o.a) * 30, 0); }
      fxT -= dt;
      if (fxT <= 0) {
        fxT = 0.05;
        ctx.particles.emit({ x: p.x + (Math.random() - 0.5) * 30, y: -3 + Math.random() * 3, z: p.z + (Math.random() - 0.5) * 30, count: 1, speed: 0.1, up: 1.5, color: Math.random() < 0.7 ? 0xffdc90 : 0x8ab0ff, size: 0.2, life: 2.5, drag: 0 });
        if (p.z > 38 && Math.random() < 0.5) ctx.particles.emit({ x: p.x + (Math.random() - 0.5) * 20, y: 0.5 + Math.random() * 5, z: p.z + (Math.random() - 0.5) * 20, count: 1, speed: 0.05, up: 0.2, color: 0xd8c8a0, size: 0.08, life: 3, drag: 0 });
      }
      const dk = ctx.skills ? ctx.skills.darken : 0;
      ambient.intensity = baseAmb * (1 - dk * 0.7); hemi.intensity = baseHemi * (1 - dk * 0.7); key.intensity = baseKey * (1 - dk * 0.6);
    },
    setShadows(on) { key.castShadow = on; },
    dispose() { scene.remove(group); },
  };
}
