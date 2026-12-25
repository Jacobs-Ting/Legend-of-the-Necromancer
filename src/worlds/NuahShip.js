// 第十四章：異星方舟——努阿母艦內部。
// 由南往北：牢房區（起點，瑟蕾娜的牢房；兩側是一間間金色光柵的囚室）→ 封印大廳（三座封印節點）
// → 觀景迴廊（地板中央是一整片圓形的觀景窗，腳下就是藍色的地球）
// → 高維區域（地板碎裂成浮島，裂隙之間是旋轉的高維虛空，漂浮著不斷翻轉的超立方體；高維裂隙會把人吸過去）
// → 機庫（Boss 戰場：典獄長・努-卡塔；北側的艙門外是星空）。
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
/** 珍珠白的六角地板，接縫透出金光 */
function hexFloorTexture() {
  return canvasTex(512, 512, (g, S) => {
    g.fillStyle = '#5a5c6c'; g.fillRect(0, 0, S, S);
    const R = 32, h = R * Math.sqrt(3);
    for (let row = -1; row < S / h + 1; row++) for (let col = -1; col < S / (R * 1.5) + 1; col++) {
      const cx = col * R * 1.5, cy = row * h + (col % 2 ? h / 2 : 0);
      const v = 104 + ((row * 7 + col * 13) % 5) * 4;
      g.fillStyle = `rgb(${v},${v + 2},${v + 12})`;
      g.beginPath();
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; const x = cx + Math.cos(a) * (R - 2), y = cy + Math.sin(a) * (R - 2); i ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,214,140,0.35)'; g.lineWidth = 1.5; g.stroke();
    }
  });
}
/** 高維虛空：一圈圈扭曲的金紫色螺旋 */
function voidTexture(seed) {
  const r = rng(seed);
  return canvasTex(1024, 1024, (g, S) => {
    const c = S / 2;
    const grd = g.createRadialGradient(c, c, 10, c, c, c);
    grd.addColorStop(0, '#fff0c8'); grd.addColorStop(0.12, '#e8a050'); grd.addColorStop(0.4, '#4a1868'); grd.addColorStop(1, '#05030c');
    g.fillStyle = grd; g.fillRect(0, 0, S, S);
    for (let k = 0; k < 9; k++) {
      g.strokeStyle = k % 3 ? 'rgba(255,200,130,0.28)' : 'rgba(255,110,210,0.3)'; g.lineWidth = 2 + r() * 4;
      g.beginPath();
      for (let a = 0; a < 14; a += 0.04) { const rr = 8 + a * 34; const x = c + Math.cos(a + k * 0.7) * rr, y = c + Math.sin(a + k * 0.7) * rr; a === 0 ? g.moveTo(x, y) : g.lineTo(x, y); }
      g.stroke();
    }
    for (let i = 0; i < 500; i++) { g.fillStyle = r() < 0.7 ? 'rgba(255,230,180,0.7)' : 'rgba(255,120,220,0.7)'; g.fillRect(r() * S, r() * S, 2, 2); }
  });
}
/** 從軌道上看見的地球 */
function earthTexture() {
  return canvasTex(1024, 1024, (g, S) => {
    g.fillStyle = '#020308'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.8})`; g.fillRect(Math.random() * S, Math.random() * S, 1.5, 1.5); }
    const c = S / 2, R = S * 0.42;
    const sea = g.createRadialGradient(c - R * 0.3, c - R * 0.3, R * 0.1, c, c, R);
    sea.addColorStop(0, '#3a8ad8'); sea.addColorStop(0.7, '#164a90'); sea.addColorStop(1, '#0a1838');
    g.fillStyle = sea; g.beginPath(); g.arc(c, c, R, 0, Math.PI * 2); g.fill();
    g.save(); g.beginPath(); g.arc(c, c, R, 0, Math.PI * 2); g.clip();
    const r = rng(42);
    for (let i = 0; i < 14; i++) { g.fillStyle = r() < 0.5 ? '#4a7a3a' : '#8a7a4a'; g.beginPath(); const x = c + (r() - 0.5) * R * 1.6, y = c + (r() - 0.5) * R * 1.6; g.ellipse(x, y, 30 + r() * 120, 20 + r() * 70, r() * 3, 0, Math.PI * 2); g.fill(); }
    for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(255,255,255,0.45)'; g.beginPath(); g.ellipse(c + (r() - 0.5) * R * 1.8, c + (r() - 0.5) * R * 1.8, 20 + r() * 90, 6 + r() * 14, r() * 3, 0, Math.PI * 2); g.fill(); }
    // 城市燈火（夜面）
    for (let i = 0; i < 400; i++) { const a = r() * Math.PI * 2, d = r() * R; const x = c + Math.cos(a) * d, y = c + Math.sin(a) * d; if (x > c + R * 0.2) { g.fillStyle = 'rgba(255,200,120,0.8)'; g.fillRect(x, y, 2, 2); } }
    const night = g.createLinearGradient(c - R * 0.2, 0, c + R, 0);
    night.addColorStop(0, 'rgba(0,0,10,0)'); night.addColorStop(1, 'rgba(0,0,10,0.75)');
    g.fillStyle = night; g.fillRect(0, 0, S, S);
    g.restore();
    g.strokeStyle = 'rgba(120,190,255,0.6)'; g.lineWidth = 8; g.beginPath(); g.arc(c, c, R + 3, 0, Math.PI * 2); g.stroke();
  });
}

export function buildNuahShip(scene, collision, quality) {
  const group = new THREE.Group();
  scene.add(group);
  const occluders = [];
  const blocks = [];
  const r = rng(1414);
  const B = { minX: -24, maxX: 24, minZ: -88, maxZ: 64 };
  collision.bounds = B;
  const ARENA = { x: 0, z: -66, r: 19 };
  const box = (x0, z0, x1, z1) => { collision.addBox((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2); blocks.push([x0, z0, x1, z1]); };
  const circle = (x, z, rr) => collision.addCircle(x, z, rr);

  scene.background = new THREE.Color(0x04030a);
  scene.fog = new THREE.FogExp2(0x0c0a14, 0.008);
  const hemi = new THREE.HemisphereLight(0xe0d8f0, 0x201828, 1.5);
  const ambient = new THREE.AmbientLight(0x50486a, 1.1);
  const key = new THREE.DirectionalLight(0xfff0d8, 1.6);
  key.position.set(-15, 60, 20);
  key.castShadow = quality.shadows;
  if (quality.shadows) {
    key.shadow.mapSize.set(2048, 2048);
    const c = key.shadow.camera;
    c.left = -30; c.right = 30; c.top = 30; c.bottom = -30; c.near = 10; c.far = 150;
    key.shadow.bias = -0.0008; key.shadow.normalBias = 0.04;
  }
  group.add(hemi, ambient, key, key.target);

  const pearl = new THREE.MeshStandardMaterial({ color: 0x74768a, roughness: 0.3, metalness: 0.4 });
  const pearlDark = new THREE.MeshStandardMaterial({ color: 0x3a3a4c, roughness: 0.5, metalness: 0.35 });
  const goldGlow = new THREE.MeshStandardMaterial({ color: 0x403010, emissive: 0xffdc90, emissiveIntensity: 1.6 });
  const roseGlow = new THREE.MeshStandardMaterial({ color: 0x300818, emissive: 0xff6ac8, emissiveIntensity: 1.6 });
  const ht = hexFloorTexture();
  const floorMat = (rx, rz) => { const t = ht.clone(); t.needsUpdate = true; t.repeat.set(rx, rz); return new THREE.MeshStandardMaterial({ map: t, color: 0xb8bac8, roughness: 0.35, metalness: 0.3 }); };
  const slab = (x0, z0, x1, z1) => {
    const m = new THREE.Mesh(G.box(x1 - x0, 1, z1 - z0), floorMat((x1 - x0) / 6, (z1 - z0) / 6));
    m.position.set((x0 + x1) / 2, -0.5, (z0 + z1) / 2); m.receiveShadow = true; group.add(m);
  };
  // 牆：珍珠白的高牆，中段一條金色光縫
  const wall = (x0, z0, x1, z1, h = 6) => {
    const g = new THREE.Group();
    const m = new THREE.Mesh(G.box(x1 - x0, h, z1 - z0), pearl);
    m.position.set((x0 + x1) / 2, h / 2, (z0 + z1) / 2); m.castShadow = true; g.add(m);
    const sx = x1 - x0 > z1 - z0;
    g.add(new THREE.Mesh(T(G.box(sx ? x1 - x0 : z1 - z0 + 0.04, 0.06, sx ? z1 - z0 + 0.04 : x1 - x0 + 0.04), [(x0 + x1) / 2, h * 0.55, (z0 + z1) / 2], [0, sx ? 0 : Math.PI / 2, 0]), goldGlow));
    g.userData.occluder = true; occluders.push(g); group.add(g);
    box(x0, z0, x1, z1);
  };

  // ---------------- 牢房區（z 34～64）
  slab(-12, 34, 12, 64);
  wall(-13, 34, -12, 64); wall(12, 34, 13, 64); wall(-12, 63.5, 12, 64.5);
  const bars = [];
  const cells = [];
  for (let i = 0; i < 4; i++) {
    const z = 40 + i * 6;
    for (const side of [-1, 1]) {
      // 囚室隔牆
      wall(side < 0 ? -12 : 7, z - 3.1, side < 0 ? -7 : 12, z - 2.7, 4);
      // 金色光柵（玩家那一間已經被破壞）
      const broken = i === 3 && side < 0;
      if (!broken) {
        for (let k = 0; k < 8; k++) bars.push(T(G.box(0.05, 3.2, 0.05), [side * 7, 1.6, z - 2.4 + k * 0.68]));
        box(side < 0 ? -7.2 : 6.8, z - 2.7, side < 0 ? -6.8 : 7.2, z + 2.7);
      }
      cells.push({ x: side * 9.5, z, broken });
    }
  }
  wall(-12, 63, -7, 63.4, 4);
  group.add(new THREE.Mesh(merge(bars), goldGlow));
  // 囚室裡關著的「其他種族」：只看得見發光的眼睛
  const eyes = [];
  for (const c of cells) if (!c.broken && r() < 0.7) { const y = 0.8 + r() * 1.8; eyes.push(T(G.sphere(0.06, 6, 4), [c.x - 0.15, y, c.z + (r() - 0.5) * 3]), T(G.sphere(0.06, 6, 4), [c.x + 0.15, y, c.z + (r() - 0.5) * 3])); }
  const eyeMesh = new THREE.Mesh(merge(eyes), new THREE.MeshBasicMaterial({ color: 0x80ffb0 }));
  group.add(eyeMesh);
  // 瑟蕾娜的牢房：碎掉的光柵
  const shards = [];
  for (let k = 0; k < 10; k++) shards.push(T(G.box(0.05, 0.4 + r() * 1.2, 0.05), [-7 + (r() - 0.5) * 2, 0.05, 56 + (r() - 0.5) * 4], [Math.PI / 2, r() * 3, 0]));
  group.add(new THREE.Mesh(merge(shards), goldGlow));

  // ---------------- 封印大廳（z 26～34，加寬）＋觀景迴廊（z -2～26）
  slab(-18, 26, 18, 34);
  {
    // 迴廊地板：中央挖出圓形觀景窗
    const sh = new THREE.Shape();
    sh.moveTo(-18, 2); sh.lineTo(18, 2); sh.lineTo(18, -26); sh.lineTo(-18, -26); sh.lineTo(-18, 2);
    const hole = new THREE.Path(); hole.absarc(0, -10, 9, 0, Math.PI * 2, true); sh.holes.push(hole);
    const geo = new THREE.ShapeGeometry(sh, 48);
    geo.rotateX(-Math.PI / 2);
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 6, uv.getY(i) / 6);
    const m = new THREE.Mesh(geo, floorMat(1, 1));
    m.receiveShadow = true; group.add(m);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 1.2, 48, 1, true), pearlDark);
    rim.position.set(0, -0.6, 10); group.add(rim);
  }
  wall(-19, -2, -18, 34); wall(18, -2, 19, 34);
  wall(-18, 33.5, -12, 34.5); wall(12, 33.5, 18, 34.5);
  // 觀景窗：地板中央一整片圓形玻璃，腳下是地球
  const winR = 9;
  const win = new THREE.Mesh(new THREE.CircleGeometry(winR, 48), new THREE.MeshStandardMaterial({ color: 0x8ab0ff, roughness: 0.05, metalness: 0.6, transparent: true, opacity: 0.18, depthWrite: false }));
  win.rotation.x = -Math.PI / 2; win.position.set(0, 0.03, 10); group.add(win);
  const winRing = new THREE.Mesh(new THREE.TorusGeometry(winR, 0.1, 6, 64), goldGlow);
  winRing.rotation.x = Math.PI / 2; winRing.position.set(0, 0.05, 10); group.add(winRing);
  const earth = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshBasicMaterial({ map: earthTexture(), fog: false }));
  earth.rotation.x = -Math.PI / 2; earth.position.set(0, -9, 10); group.add(earth);
  // 地球透過窗戶照上來的藍光
  const earthLight = new THREE.PointLight(0x5a9aff, 14, 22, 1.6);
  earthLight.position.set(0, 1.5, 10); group.add(earthLight);
  // 迴廊兩側的柱列
  for (const z of [-0.5, 6, 14, 22]) for (const x of [-15, 15]) {
    group.add(new THREE.Mesh(merge([T(G.cyl(0.6, 0.9, 6, 6), [x, 3, z]), T(G.box(1.6, 0.3, 1.6), [x, 6.1, z])]), pearl));
    group.add(new THREE.Mesh(T(G.box(0.08, 4.6, 0.08), [x + Math.sign(-x) * 0.75, 3, z]), roseGlow));
    circle(x, z, 1.0);
  }

  // ---------------- 高維區域（z -46～-2）：浮島與虛空
  const voidMat = new THREE.MeshBasicMaterial({ map: voidTexture(9), fog: false });
  const voidPlane = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), voidMat);
  voidPlane.rotation.x = -Math.PI / 2; voidPlane.position.set(0, -18, -24); group.add(voidPlane);
  // 浮島（可行走）
  const islands = [[0, -8, 12, 7], [-10, -18, 9, 8], [9, -22, 9, 9], [-3, -32, 10, 8], [10, -38, 8, 7], [-12, -38, 8, 6], [0, -44, 14, 5]];
  const islandMat = floorMat(2, 2);
  for (const [x, z, w, d] of islands) {
    const m = new THREE.Mesh(G.box(w, 1, d), islandMat);
    m.position.set(x, -0.5, z); m.receiveShadow = true; group.add(m);
    const under = new THREE.Mesh(G.cone(Math.max(w, d) * 0.5, 4, 6), pearlDark);
    under.rotation.x = Math.PI; under.position.set(x, -3, z); group.add(under);
    const edge = new THREE.Mesh(G.box(w + 0.1, 0.06, d + 0.1), goldGlow); edge.position.set(x, -0.95, z); group.add(edge);
  }
  // 浮島之間的光橋
  const bridges = [];
  for (const [x0, z0, x1, z1] of [[0, -8, -10, -18], [0, -8, 9, -22], [-10, -18, -3, -32], [9, -22, -3, -32], [9, -22, 10, -38], [-3, -32, -12, -38], [-3, -32, 0, -44], [10, -38, 0, -44], [-12, -38, 0, -44]]) {
    const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz);
    bridges.push(T(G.box(3.6, 0.15, L), [(x0 + x1) / 2, -0.08, (z0 + z1) / 2], [0, Math.atan2(dx, dz), 0]));
  }
  const bridgeMat = new THREE.MeshStandardMaterial({ color: 0x302410, emissive: 0xffdc90, emissiveIntensity: 0.3, transparent: true, opacity: 0.5, roughness: 0.2 });
  const bridgeMesh = new THREE.Mesh(merge(bridges), bridgeMat); group.add(bridgeMesh);
  // 可行走範圍：浮島＋光橋（之外是虛空）
  const walkable = (x, z) => {
    for (const [ix, iz, w, d] of islands) if (Math.abs(x - ix) < w / 2 + 0.3 && Math.abs(z - iz) < d / 2 + 0.3) return true;
    for (const [x0, z0, x1, z1] of [[0, -8, -10, -18], [0, -8, 9, -22], [-10, -18, -3, -32], [9, -22, -3, -32], [9, -22, 10, -38], [-3, -32, -12, -38], [-3, -32, 0, -44], [10, -38, 0, -44], [-12, -38, 0, -44]]) {
      const dx = x1 - x0, dz = z1 - z0, L2 = dx * dx + dz * dz;
      const t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / L2));
      if (Math.hypot(x - (x0 + dx * t), z - (z0 + dz * t)) < 2.0) return true;
    }
    return false;
  };
  // 漂浮的超立方體
  const tess = [];
  const tessMat = new THREE.LineBasicMaterial({ color: 0xffdc90, transparent: true, opacity: 0.7, fog: false });
  for (let i = 0; i < 10; i++) {
    const s = 1 + r() * 2.2;
    const g = new THREE.Group();
    g.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(s, s, s)), tessMat));
    g.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(s * 0.5, s * 0.5, s * 0.5)), tessMat));
    g.position.set((r() - 0.5) * 44, 2 + r() * 8, -4 - r() * 40);
    group.add(g); tess.push({ g, sp: 0.3 + r(), ph: r() * 6, y: g.position.y });
  }
  // 高維裂隙（危險區域）：把人吸過去、靠近核心會受傷
  const rifts = [{ x: -4, z: -20, r: 5.5 }, { x: 4, z: -30, r: 5.5 }, { x: 3, z: -40, r: 5 }];
  const riftMats = [];
  for (const h of rifts) {
    const m = new THREE.MeshBasicMaterial({ map: voidMat.map, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, fog: false });
    const d = new THREE.Mesh(new THREE.CircleGeometry(1.8, 32), m);
    d.position.set(h.x, 2.4, h.z); group.add(d);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.06, 4, 40), roseGlow); ring.position.copy(d.position); group.add(ring);
    const gl = new THREE.Mesh(new THREE.CircleGeometry(h.r, 40), new THREE.MeshBasicMaterial({ color: 0xff6ac8, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false }));
    gl.rotation.x = -Math.PI / 2; gl.position.set(h.x, 0.04, h.z); group.add(gl);
    h.disc = d; h.ring = ring;
    riftMats.push(m);
  }

  // ---------------- 機庫（Boss 戰場）
  const hangar = new THREE.Mesh(new THREE.CylinderGeometry(21, 21, 1, 48), floorMat(6, 6));
  hangar.position.set(ARENA.x, -0.5, ARENA.z); hangar.receiveShadow = true; group.add(hangar);
  const hRing = new THREE.Mesh(new THREE.TorusGeometry(21, 0.12, 4, 64), goldGlow);
  hRing.rotation.x = Math.PI / 2; hRing.position.set(ARENA.x, 0.03, ARENA.z); group.add(hRing);
  // 機庫的圓形外牆（南側留出入口）
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    if (Math.abs(Math.sin(a) - 1) < 0.1) continue; // 南
    if (Math.abs(Math.sin(a) + 1) < 0.2) continue; // 北：艙門
    const x = ARENA.x + Math.cos(a) * 21.5, z = ARENA.z + Math.sin(a) * 21.5;
    const seg = new THREE.Mesh(G.box(3.9, 7, 1), pearl);
    seg.position.set(x, 3.5, z); seg.rotation.y = -a + Math.PI / 2; group.add(seg);
    circle(x, z, 2.0);
  }
  // 北側敞開的艙門：門外是星空
  const stars = canvasTex(512, 256, (g, W, H) => { g.fillStyle = '#000006'; g.fillRect(0, 0, W, H); for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(255,255,255,${Math.random()})`; g.fillRect(Math.random() * W, Math.random() * H, 1.4, 1.4); } });
  const space = new THREE.Mesh(new THREE.PlaneGeometry(14, 8), new THREE.MeshBasicMaterial({ map: stars, fog: false }));
  space.position.set(ARENA.x, 4, ARENA.z - 21.9); group.add(space);
  const shieldField = new THREE.Mesh(new THREE.PlaneGeometry(14, 8), new THREE.MeshBasicMaterial({ color: 0x80b0ff, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false }));
  shieldField.position.set(ARENA.x, 4, ARENA.z - 21.5); group.add(shieldField);
  box(-8, -89, 8, -87.4);
  // 停放的小型努阿穿梭艇（瑟蕾娜之後要搭它逃走）
  const shuttle = new THREE.Group();
  shuttle.add(new THREE.Mesh(T(G.sphere(3, 24, 12), [0, 1.4, 0], [0, 0, 0], [1, 0.32, 1.6]), pearl));
  shuttle.add(new THREE.Mesh(T(G.torus(2.9, 0.06, 4, 40), [0, 1.4, 0], [Math.PI / 2, 0, 0], [1, 1.6, 1]), goldGlow));
  shuttle.add(new THREE.Mesh(T(G.sphere(0.9, 12, 8), [0, 2.1, 1.6], [0, 0, 0], [1, 0.5, 1.2]), new THREE.MeshStandardMaterial({ color: 0x40204a, roughness: 0.1, metalness: 0.8 })));
  shuttle.position.set(ARENA.x + 13, 0, ARENA.z - 10); shuttle.rotation.y = -0.6;
  group.add(shuttle); circle(ARENA.x + 13, ARENA.z - 10, 3.4);
  const shuttleGlow = new THREE.PointLight(0xffdc90, 6, 12, 1.6); shuttleGlow.position.set(ARENA.x + 13, 2, ARENA.z - 10); group.add(shuttleGlow);
  // 迴廊、牢房區頂上的光帶照明
  const lights = [];
  const addLight = (x, y, z, c, i, d) => { const l = new THREE.PointLight(c, i, d, 1.6); l.position.set(x, y, z); group.add(l); lights.push({ l, base: i, ph: r() * 6 }); };
  addLight(0, 6, 50, 0xfff0d8, 12, 24); addLight(0, 6, 28, 0xffe0b0, 12, 24); addLight(0, 6, -66, 0xffe8c8, 16, 32);
  addLight(0, 5, -26, 0xff8ad8, 10, 26);

  let fxT = 0, hazT = 0, warned = false;
  const baseAmb = ambient.intensity, baseHemi = hemi.intensity, baseKey = key.intensity;
  const inRift = (x, z) => z < -2 && z > -46;
  const isBlocked = (x, z) => {
    if (inRift(x, z) && !walkable(x, z)) return true;
    for (const b of blocks) if (x > b[0] - 1 && x < b[2] + 1 && z > b[1] - 1 && z < b[3] + 1) return true;
    return false;
  };
  // 高維區域：不在浮島或光橋上就把單位推回最近的可行走點（墜入虛空前被拉回來）
  const clampWalk = (pos) => {
    if (!inRift(pos.x, pos.z) || walkable(pos.x, pos.z)) { pos._lx = pos.x; pos._lz = pos.z; return; }
    if (pos._lx !== undefined && walkable(pos._lx, pos._lz)) { pos.x = pos._lx; pos.z = pos._lz; return; }
    // 沒有紀錄（剛生成就落在虛空上）：移到最近的浮島
    let best = null, bd = 1e9;
    for (const [ix, iz] of islands) { const d = (ix - pos.x) ** 2 + (iz - pos.z) ** 2; if (d < bd) { bd = d; best = [ix, iz]; } }
    pos.x = best[0] + (Math.random() - 0.5) * 2; pos.z = best[1] + (Math.random() - 0.5) * 2; pos._lx = pos.x; pos._lz = pos.z;
  };
  return {
    id: 'nuahShip',
    group, occluders,
    start: { x: -9, z: 56 },
    arena: ARENA,
    bossArea: { x: ARENA.x, z: ARENA.z, r: 16 },
    minimapBounds: B,
    mapPaths: [[-12, 34, 12, 64], [-18, -2, 18, 34], ...islands.map(([x, z, w, d]) => [x - w / 2, z - d / 2, x + w / 2, z + d / 2]), [-19, -85, 19, -47]],
    mapBlocks: blocks,
    landmarks: [{ x: -9, z: 56, label: '牢房' }, { x: 0, z: 30, label: '封印大廳' }, { x: 0, z: 10, label: '觀景迴廊' }, { x: 0, z: -24, label: '高維區域' }, { x: 0, z: -66, label: '機庫' }],
    hazards: rifts,
    isBlocked,
    update(dt, ctx, time) {
      const p = ctx.player.pos;
      key.position.set(p.x - 15, 60, p.z + 20);
      key.target.position.set(p.x, 0, p.z);
      clampWalk(ctx.player.pos);
      for (const e of ctx.enemies) if (e.alive && !e.fly) clampWalk(e.pos);
      for (const s of ctx.summons) if (s.alive && !s.fly) clampWalk(s.pos);
      for (const l of lights) l.l.intensity = l.base * (0.92 + Math.sin(time * 1.3 + l.ph) * 0.08);
      voidPlane.rotation.z += dt * 0.05;
      for (const t of tess) { t.g.rotation.x += dt * t.sp; t.g.rotation.y += dt * t.sp * 0.7; t.g.children[1].rotation.z -= dt * t.sp * 2; t.g.position.y = t.y + Math.sin(time * 0.5 + t.ph) * 0.8; }
      for (const h of rifts) { h.disc.rotation.z -= dt * 1.4; h.ring.rotation.z += dt; h.disc.lookAt(ctx.player.pos.x, 2.4, ctx.player.pos.z + 10); h.ring.quaternion.copy(h.disc.quaternion); }
      earth.rotation.z += dt * 0.01;
      fxT -= dt;
      if (fxT <= 0) {
        fxT = 0.05;
        if (inRift(p.x, p.z) || p.z < -2) ctx.particles.emit({ x: p.x + (Math.random() - 0.5) * 30, y: -2 + Math.random() * 3, z: p.z + (Math.random() - 0.5) * 30, count: 1, speed: 0.2, up: 2.5, color: Math.random() < 0.7 ? 0xffdc90 : 0xff70d0, size: 0.2, life: 2.5, drag: 0 });
        for (const h of rifts) if (Math.random() < 0.4) { const a = Math.random() * Math.PI * 2; ctx.particles.emit({ x: h.x + Math.cos(a) * h.r, y: 0.5, z: h.z + Math.sin(a) * h.r, count: 1, speed: 0, up: 1, dir: [-Math.cos(a) * h.r * 0.6, 1.2, -Math.sin(a) * h.r * 0.6], color: 0xff70d0, size: 0.25, life: 1.2, drag: 0 }); }
        if (Math.random() < 0.3) ctx.particles.emit({ x: 0, y: 0.2, z: 10, count: 1, radius: winR, speed: 0, up: 0.6, color: 0x80b0ff, size: 0.15, life: 2 });
      }
      // 高維裂隙：吸引（女主角與友軍、敵人）＋ 核心傷害
      const pull = (u, k) => { for (const h of rifts) { const dx = h.x - u.pos.x, dz = h.z - u.pos.z, d = Math.hypot(dx, dz); if (d < h.r && d > 0.5) { const f = (1 - d / h.r) * 3.2 * k * dt; u.pos.x += (dx / d) * f; u.pos.z += (dz / d) * f; } } };
      if (ctx.player.alive) pull(ctx.player, 1);
      for (const e of ctx.enemies) if (e.alive && !e.isBoss && !e.structure) pull(e, 0.8);
      hazT -= dt;
      if (hazT <= 0 && ctx.combat && ctx.player.alive) {
        hazT = 0.5;
        for (const h of rifts) if ((p.x - h.x) ** 2 + (p.z - h.z) ** 2 < 2.2 * 2.2) {
          if (!warned) { warned = true; ctx.hud.toast('高維裂隙會把人吸過去——別靠近核心！', 'warn'); }
          ctx.combat.damagePlayer(ctx.player.maxHp * 0.03, null, {});
          break;
        }
      }
      const dk = ctx.skills ? ctx.skills.darken : 0;
      ambient.intensity = baseAmb * (1 - dk * 0.7); hemi.intensity = baseHemi * (1 - dk * 0.7); key.intensity = baseKey * (1 - dk * 0.6);
    },
    setShadows(on) { key.castShadow = on; },
    dispose() { scene.remove(group); },
  };
}
