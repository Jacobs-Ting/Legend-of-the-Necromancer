// 第二十三章：裂鏡入侵——河畔的新金融區。整片玻璃帷幕大樓映著天上那道血紅色的裂縫；
// 裂縫裡倒掛著另一座城市的天際線（鏡像宇宙）。巨大的碎鏡從天而降，插在街道上。
// 由南往北：跨河大橋（起點，伊蓮娜的封鎖線）→ 金融大道 → 倒影廣場（鏡面水池；三座鏡門）
// → 市政中心廣場（坍塌的玻璃穹頂；碎鏡騎士的戰場）。
import * as THREE from 'three';
import { envMaterials } from '../models/GothicBuildingFactory.js';
import { G, T, merge } from '../models/geo.js';
import { mirrorEnv } from '../models/Materials.js';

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
function boxUV(w, h, d, cell = 4) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  const scale = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * scale[f][0] / cell, uv.getY(k) * scale[f][1] / (cell * 2)); }
  return geo;
}
/** 石板路面：淺灰色花崗岩方磚，散落著碎鏡片 */
function pavingTexture(seed) {
  const r = rng(seed);
  return canvasTex(512, 512, (g, S) => {
    g.fillStyle = '#4a4c54'; g.fillRect(0, 0, S, S);
    const n = 8, c = S / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = 66 + r() * 22; g.fillStyle = `rgb(${v},${v + 1},${v + 6})`; g.fillRect(x * c + 2, y * c + 2, c - 4, c - 4); }
    for (let i = 0; i < 5000; i++) { const v = 50 + r() * 40; g.fillStyle = `rgba(${v},${v},${v + 4},${0.3 * r()})`; g.fillRect(r() * S, r() * S, 1 + r() * 2, 1 + r() * 2); }
    // 碎鏡片的反光
    for (let i = 0; i < 160; i++) { g.fillStyle = r() < 0.3 ? `rgba(255,80,100,${0.3 + r() * 0.4})` : `rgba(220,230,245,${0.3 + r() * 0.4})`; const x = r() * S, y = r() * S; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3 + r() * 4, y + r() * 3); g.lineTo(x + r() * 3, y + 3 + r() * 4); g.fill(); }
    g.strokeStyle = 'rgba(10,10,14,0.7)';
    for (let k = 0; k < 10; k++) { let x = r() * S, y = r() * S; g.lineWidth = 0.8 + r(); g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 5; j++) { x += (r() - 0.5) * 60; y += (r() - 0.5) * 60; g.lineTo(x, y); } g.stroke(); }
  });
}
/** 玻璃帷幕：深色的反射玻璃，窗格映著裂縫的紅光；少數樓層還亮著燈 */
function curtainTexture(seed) {
  const r = rng(seed);
  return canvasTex(256, 512, (g, W, H) => {
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#3a1820'); gr.addColorStop(0.35, '#1a1c28'); gr.addColorStop(1, '#10141e');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    const cols = 6, rows = 20, cw = W / cols, rh = H / rows;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const v = r();
      g.fillStyle = v < 0.06 ? '#ffe4b8' : v < 0.085 ? '#ff4060' : `rgba(${70 + r() * 14},${76 + r() * 12},${96 + r() * 16},${0.16 + r() * 0.08})`;
      g.globalAlpha = v < 0.085 ? 0.55 + r() * 0.3 : 1;
      g.fillRect(x * cw + 1, y * rh + 1, cw - 2, rh - 2);
    }
    g.globalAlpha = 1;
    // 斜向的反光條紋
    for (let i = 0; i < 3; i++) { const y0 = r() * H; const gl = g.createLinearGradient(0, y0, W, y0 - 120); gl.addColorStop(0, 'rgba(255,255,255,0)'); gl.addColorStop(0.5, 'rgba(220,230,255,0.12)'); gl.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gl; g.fillRect(0, 0, W, H); }
    g.fillStyle = 'rgba(150,156,170,0.8)';
    for (let x = 0; x <= cols; x++) g.fillRect(x * cw - 1, 0, 2, H);
    for (let y = 0; y < rows; y++) g.fillRect(0, y * rh, W, 1);
  });
}
/** 天上的血紅裂縫：鋸齒狀、邊緣發白，裡面是倒掛的另一座城市的剪影 */
function crackTexture() {
  return canvasTex(1024, 512, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    const r = rng(23);
    const pts = [];
    for (let i = 0; i <= 26; i++) { const x = (i / 26) * W; const w = Math.sin((i / 26) * Math.PI) * H * 0.42 * (0.55 + r() * 0.6); pts.push([x, H / 2 - w + (r() - 0.5) * 24, H / 2 + w + (r() - 0.5) * 24]); }
    const path = () => { g.beginPath(); g.moveTo(pts[0][0], H / 2); for (const p of pts) g.lineTo(p[0], p[1]); for (let i = pts.length - 1; i >= 0; i--) g.lineTo(pts[i][0], pts[i][2]); g.closePath(); };
    g.save(); path(); g.shadowColor = '#ff2040'; g.shadowBlur = 70; g.fillStyle = 'rgba(255,40,64,0.9)'; g.fill(); g.restore();
    g.save(); path(); g.clip();
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#5a0a14'); gr.addColorStop(0.5, '#a0142a'); gr.addColorStop(1, '#3a040c'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    // 倒掛的天際線（另一個宇宙的城市，從裂縫上緣往下長）
    g.fillStyle = 'rgba(12,4,8,0.92)';
    let x = 0;
    while (x < W) { const w = 14 + r() * 40, h = 40 + r() * 170; g.fillRect(x, 0, w, H * 0.22 + h); if (r() < 0.3) g.fillRect(x + w / 2 - 2, H * 0.22 + h, 4, 30); x += w + r() * 6; }
    // 倒掛的白骨城堡（尖塔朝下）
    g.beginPath(); g.moveTo(W * 0.45, H * 0.2); g.lineTo(W * 0.55, H * 0.2); g.lineTo(W * 0.53, H * 0.55); g.lineTo(W * 0.5, H * 0.78); g.lineTo(W * 0.47, H * 0.55); g.closePath(); g.fill();
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,${120 + r() * 100},${130 + r() * 80},${r() * 0.6})`; g.fillRect(r() * W, H * 0.2 + r() * H * 0.6, 1.5, 1.5); }
    g.restore();
    g.strokeStyle = 'rgba(255,230,235,0.95)'; g.lineWidth = 3; path(); g.stroke();
  });
}
function signTexture(text, color) {
  return canvasTex(512, 128, (g, W, H) => {
    g.fillStyle = 'rgba(6,6,10,0.92)'; g.fillRect(0, 0, W, H);
    g.strokeStyle = color; g.lineWidth = 4; g.strokeRect(8, 8, W - 16, H - 16);
    g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `bold ${H * 0.46}px "Noto Sans TC", sans-serif`; g.fillText(text, W / 2, H / 2);
  });
}

export function buildMirrorCity(scene, collision, quality) {
  const M = envMaterials();
  const group = new THREE.Group();
  scene.add(group);
  const occluders = [];
  const blocks = [];
  const r = rng(232323);
  const B = { minX: -36, maxX: 36, minZ: -94, maxZ: 66 };
  collision.bounds = B;
  const ARENA = { x: 0, z: -64, r: 21 };
  const POOL = { x: 0, z: -6, r: 7 };
  const box = (x0, z0, x1, z1) => { collision.addBox((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2); blocks.push([x0, z0, x1, z1]); };
  const circle = (x, z, rr) => collision.addCircle(x, z, rr);

  scene.background = new THREE.Color(0x0c0608);
  scene.fog = new THREE.FogExp2(0x1e0c10, 0.0078);
  const hemi = new THREE.HemisphereLight(0xc0b4c4, 0x2a1418, 2.0);
  const ambient = new THREE.AmbientLight(0x544650, 1.6);
  const key = new THREE.DirectionalLight(0xff8090, 1.5); // 裂縫的紅光，從北方斜照
  key.position.set(-10, 60, -40);
  key.castShadow = quality.shadows;
  if (quality.shadows) {
    key.shadow.mapSize.set(2048, 2048);
    const c = key.shadow.camera;
    c.left = -30; c.right = 30; c.top = 30; c.bottom = -30; c.near = 10; c.far = 160;
    key.shadow.bias = -0.0008; key.shadow.normalBias = 0.04;
  }
  const moon = new THREE.DirectionalLight(0x9ab0d8, 0.7); moon.position.set(20, 40, 50);
  group.add(hemi, ambient, key, key.target, moon);

  // ---------------- 河流與大橋（起點）
  const water = new THREE.Mesh(new THREE.PlaneGeometry(140, 30), new THREE.MeshStandardMaterial({ color: 0x140a12, metalness: 0.9, roughness: 0.15, emissive: 0x2a0610, emissiveIntensity: 0.5 }));
  water.rotation.x = -Math.PI / 2; water.position.set(0, -0.6, 58); group.add(water);
  const pv = pavingTexture(23); pv.repeat.set(10, 18);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 150), new THREE.MeshStandardMaterial({ map: pv, color: 0xc8c8d0, roughness: 0.75, metalness: 0.1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, -30); ground.receiveShadow = true; group.add(ground);
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x5a5c64, roughness: 0.85 });
  const deck = new THREE.Mesh(G.box(16, 0.6, 30), deckMat); deck.position.set(0, -0.3, 58); deck.receiveShadow = true; group.add(deck);
  box(-36, 43, -8.2, 66); box(8.2, 43, 36, 66); // 河面不能走
  // 斜張橋的塔與鋼索
  const steel = new THREE.MeshStandardMaterial({ color: 0x8a8e98, metalness: 0.8, roughness: 0.3 });
  const cables = [];
  for (const sx of [-1, 1]) {
    group.add(new THREE.Mesh(T(G.box(0.8, 22, 0.8), [sx * 7.6, 11, 58]), steel));
    for (let i = -5; i <= 5; i++) if (i) { const z = 58 + i * 2.6; const len = Math.hypot(20, i * 2.6); cables.push(T(G.box(0.05, len, 0.05), [sx * 7.6, 11, (58 + z) / 2], [Math.atan2(i * 2.6, 20), 0, 0])); }
  }
  group.add(new THREE.Mesh(merge(cables), steel));
  const rail = [];
  for (const sx of [-1, 1]) rail.push(T(G.box(0.15, 1, 30), [sx * 7.9, 0.5, 58]));
  group.add(new THREE.Mesh(merge(rail), steel));
  // 伊蓮娜的封鎖線：沙包與軍車（橋的北端）
  const sandMat = new THREE.MeshStandardMaterial({ color: 0x6a6048, roughness: 0.95 });
  const bags = [];
  for (const [x0, x1] of [[-7, -2.5], [2.5, 7]]) for (let x = x0; x <= x1; x += 0.9) for (let k = 0; k < 2; k++) bags.push(T(G.capsule(0.22, 0.5, 3, 6), [x, 0.25 + k * 0.42, 44], [0, 0, Math.PI / 2]));
  group.add(new THREE.Mesh(merge(bags), sandMat));
  const armyMat = new THREE.MeshStandardMaterial({ color: 0x3e4636, roughness: 0.7, metalness: 0.3 });
  for (const [x, z, ry] of [[-11, 40, 0.3], [11, 41, -0.4]]) {
    const v = new THREE.Mesh(merge([T(G.box(2.4, 1.2, 5), [0, 1, 0]), T(G.box(2.2, 1, 2.4), [0, 2, -0.6]), ...[[1.1, 1.6], [-1.1, 1.6], [1.1, -1.6], [-1.1, -1.6]].map(([a, b]) => T(G.cyl(0.45, 0.45, 0.35, 10), [a, 0.45, b], [0, 0, Math.PI / 2]))]), armyMat);
    v.position.set(x, 0, z); v.rotation.y = ry; group.add(v); circle(x, z, 2.2);
  }
  const lampRed = new THREE.PointLight(0xffa040, 5, 14, 1.6); lampRed.position.set(0, 3, 42); group.add(lampRed);

  // ---------------- 玻璃帷幕大樓
  const curtains = [curtainTexture(5), curtainTexture(17), curtainTexture(29)];
  const glassMats = curtains.map((t, i) => new THREE.MeshStandardMaterial({ map: t, color: [0xb0b4c4, 0xa4a8b8, 0xbcbcc8][i], roughness: 0.15, metalness: 0.6, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.32, envMap: mirrorEnv(), envMapIntensity: 0.35 }));
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x22242a, roughness: 0.8 });
  const finMat = new THREE.MeshStandardMaterial({ color: 0x6a6e78, metalness: 0.8, roughness: 0.3 });
  const signCols = ['#ff4060', '#dcecff', '#ffd040', '#40c0ff'];
  const signTexts = ['國際金融中心', '證券交易所', '銀行', '捷運', '美術館', '飯店'];
  const tower = (x, z, w, d, h, broken = false) => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(boxUV(w, h, d), glassMats[Math.floor(r() * glassMats.length)]);
    body.position.y = h / 2; body.castShadow = true; body.receiveShadow = true;
    g.add(body);
    g.add(new THREE.Mesh(T(G.box(w + 0.4, 0.5, d + 0.4), [0, h + 0.25, 0]), roofMat));
    // 立面的直向鋁鰭
    const fins = [];
    for (let i = 0; i <= 4; i++) { const fx = -w / 2 + (i / 4) * w; fins.push(T(G.box(0.18, h, 0.3), [fx, h / 2, d / 2 + 0.1]), T(G.box(0.18, h, 0.3), [fx, h / 2, -d / 2 - 0.1])); }
    g.add(new THREE.Mesh(merge(fins), finMat));
    if (r() < 0.55) {
      const tx = signTexture(signTexts[Math.floor(r() * signTexts.length)], signCols[Math.floor(r() * signCols.length)]);
      const s = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.1), new THREE.MeshBasicMaterial({ map: tx }));
      s.position.set(x > 0 ? -w / 2 - 0.25 : w / 2 + 0.25, 3.5 + r() * 2, 0); s.rotation.y = x > 0 ? -Math.PI / 2 : Math.PI / 2;
      g.add(s);
    }
    if (broken) {
      // 被碎鏡砸穿的樓層：一圈發紅的破口
      const hole = new THREE.Mesh(T(G.box(w * 0.6, 3, 0.2), [0, h * 0.6, x > 0 ? -d / 2 - 0.15 : d / 2 + 0.15]), new THREE.MeshStandardMaterial({ color: 0x200408, emissive: 0xff3048, emissiveIntensity: 1.4 }));
      hole.rotation.y = x > 0 ? 0 : 0; g.add(hole);
    }
    g.position.set(x, 0, z);
    g.userData.occluder = true; occluders.push(g); group.add(g);
    box(x - w / 2, z - d / 2, x + w / 2, z + d / 2);
  };
  // 金融大道兩側（倒影廣場 z -16～4 留出空地）
  for (const sx of [-1, 1]) {
    tower(sx * 21, 30, 12, 14, 26 + r() * 20, sx > 0);
    tower(sx * 21, 13, 12, 10, 34 + r() * 24);
    tower(sx * 23, -26, 10, 12, 30 + r() * 20, sx < 0);
    tower(sx * 26, -6, 6, 18, 18 + r() * 8);
  }
  // 市政中心廣場外圍
  for (const [x, z, w, d] of [[-30, -48, 10, 12], [30, -48, 10, 12], [-30, -78, 10, 16], [30, -78, 10, 16], [-16, -92, 18, 6], [16, -92, 18, 6]]) tower(x, z, w, d, 24 + r() * 24);

  // ---------------- 插在街上的巨大碎鏡（障礙物）
  const shardMat = new THREE.MeshStandardMaterial({ color: 0xc8ccd8, metalness: 1, roughness: 0.06, emissive: 0x300610, emissiveIntensity: 0.5, side: THREE.DoubleSide, envMap: mirrorEnv(), envMapIntensity: 1.3 });
  const shardEdge = new THREE.MeshBasicMaterial({ color: 0xff3050 });
  const bigShards = [];
  const bigShard = (x, z, h, ry, tilt) => {
    const geo = T(G.oct(1), [0, h * 0.42, 0], [tilt, ry, tilt * 0.5], [h * 0.22, h * 0.6, 0.12]);
    const m = new THREE.Mesh(geo, shardMat); m.position.set(x, 0, z); m.castShadow = true; group.add(m);
    const e = new THREE.Mesh(T(G.oct(1), [0, h * 0.42, 0], [tilt, ry, tilt * 0.5], [h * 0.225, h * 0.61, 0.04]), shardEdge); e.position.set(x, 0, z); group.add(e);
    circle(x, z, Math.max(0.9, h * 0.16));
    bigShards.push({ x, z, h });
  };
  bigShard(-5, 26, 7, 0.4, 0.2); bigShard(6, 18, 9, -0.6, -0.25); bigShard(-6, -32, 8, 1.2, 0.3); bigShard(7, -38, 6, 0.2, -0.2); bigShard(-13, -56, 10, 0.9, 0.18); bigShard(14, -74, 9, -0.4, -0.22);
  // 散落的小碎鏡與翻倒的車
  const debris = [];
  for (let i = 0; i < 70; i++) { const x = (r() - 0.5) * 56, z = -88 + r() * 130; if (Math.abs(x) < 3 && r() < 0.6) continue; debris.push(T(G.tetra(0.2 + r() * 0.5), [x, 0.08, z], [r() * 3, r() * 3, r() * 3], [1, 0.25, 1])); }
  group.add(new THREE.Mesh(merge(debris), shardMat));
  const carMat = [0x2a2e38, 0x6a1a22, 0x3a4a5a, 0xb0b4bc].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.4, metalness: 0.6 }));
  for (const [x, z, ry, flip] of [[-4, 34, 0.5, 0], [5, 8, -0.3, 1], [-7, -20, 1.2, 0], [4, -28, 0.2, 1], [-18, -42, 1.4, 0]]) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(merge([T(G.box(1.9, 0.7, 4.2), [0, 0.6, 0]), T(G.box(1.7, 0.6, 2.2), [0, 1.2, -0.2])]), carMat[Math.floor(r() * carMat.length)]));
    g.position.set(x, flip ? 1.2 : 0, z); g.rotation.set(0, ry, flip ? Math.PI : 0); group.add(g); circle(x, z, 1.8);
  }

  // ---------------- 倒影廣場：圓形的鏡面水池，池裡映的不是這座城市
  {
    const rim = new THREE.Mesh(G.cyl(POOL.r + 0.8, POOL.r + 1, 0.5, 40), new THREE.MeshStandardMaterial({ color: 0x8a8a92, roughness: 0.6 }));
    rim.position.set(POOL.x, 0.25, POOL.z); group.add(rim);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(POOL.r, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1a0a10, metalness: 1, roughness: 0.02, emissive: 0x5a0a18, emissiveIntensity: 0.6 }));
    pool.position.set(POOL.x, 0.52, POOL.z); group.add(pool);
    circle(POOL.x, POOL.z, POOL.r + 0.8);
    var poolMat = pool.material;
  }
  // ---------------- 市政中心廣場：坍塌的玻璃穹頂
  {
    const plaza = new THREE.Mesh(new THREE.CircleGeometry(ARENA.r + 2, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: M.concrete.map, color: 0x9a989e, roughness: 0.85 }));
    plaza.position.set(ARENA.x, 0.03, ARENA.z); plaza.receiveShadow = true; group.add(plaza);
    const ribs = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      if (i % 3 === 1) continue; // 斷掉的肋骨
      for (let k = 0; k < 6; k++) { const t0 = (k / 6) * Math.PI * 0.5, t1 = ((k + 1) / 6) * Math.PI * 0.5; const R = ARENA.r + 1.5; const p0 = [Math.cos(a) * Math.cos(t0) * R, Math.sin(t0) * R * 0.6, Math.sin(a) * Math.cos(t0) * R], p1 = [Math.cos(a) * Math.cos(t1) * R, Math.sin(t1) * R * 0.6, Math.sin(a) * Math.cos(t1) * R]; const mid = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2]; const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]); if (i % 3 === 2 && k > 2) break; const m = new THREE.Mesh(G.box(0.35, len, 0.35), finMat); m.position.set(ARENA.x + mid[0], mid[1], ARENA.z + mid[2]); m.lookAt(ARENA.x + p1[0], p1[1], ARENA.z + p1[2]); m.rotateX(Math.PI / 2); group.add(m); }
    }
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; ribs.push([ARENA.x + Math.cos(a) * (ARENA.r + 1.5), ARENA.z + Math.sin(a) * (ARENA.r + 1.5)]); }
    for (const [x, z] of ribs) circle(x, z, 0.6);
    const cracks = [];
    for (let i = 0; i < 16; i++) { const a = r() * Math.PI * 2, d = 4 + r() * 15; cracks.push(T(G.box(0.14, 0.02, 2 + r() * 4), [ARENA.x + Math.cos(a) * d, 0.05, ARENA.z + Math.sin(a) * d], [0, a + r(), 0])); }
    group.add(new THREE.Mesh(merge(cracks), new THREE.MeshBasicMaterial({ color: 0xff3050 })));
  }
  // ---------------- 天上的血紅裂縫
  const crack = new THREE.Mesh(new THREE.PlaneGeometry(230, 115), new THREE.MeshBasicMaterial({ map: crackTexture(), transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }));
  crack.position.set(0, 72, -150); crack.rotation.x = 0.35;
  group.add(crack);
  const crackGlow = new THREE.PointLight(0xff2040, 28, 140, 1.2); crackGlow.position.set(0, 30, -90); group.add(crackGlow);

  // ---------------- 從天而降的碎鏡（裝飾）
  const falls = [];
  const fallMat = new THREE.MeshBasicMaterial({ color: 0xffd0d8, fog: false });
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(G.tetra(0.6), fallMat); m.visible = false; group.add(m); falls.push({ m, t: -r() * 6 }); }

  // ---------------- 亡靈大帝的倒影（事件觸發後出現在裂縫前）
  let empress = null;
  const makeEmpress = (ctx) => {
    const src = ctx.player.root;
    const body = src.clone(true);
    const chrome = new THREE.MeshBasicMaterial({ color: 0x686c7c, fog: false, transparent: true, opacity: 0 });
    body.traverse((o) => { if (o.isMesh) { o.material = chrome; o.castShadow = false; o.receiveShadow = false; } });
    const halo = src.clone(true);
    const red = new THREE.MeshBasicMaterial({ color: 0xff2040, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.BackSide });
    halo.traverse((o) => { if (o.isMesh) { o.material = red; o.castShadow = false; } });
    for (const o of [body, halo]) { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); }
    halo.scale.setScalar(1.06);
    const g = new THREE.Group(); g.add(body, halo);
    g.scale.setScalar(16);
    g.position.set(0, 18, -128);
    g.rotation.set(0, 0, 0);
    group.add(g);
    return { g, chrome, red, k: 0, on: true };
  };

  let fxT = 0;
  const baseAmb = ambient.intensity, baseHemi = hemi.intensity, baseKey = key.intensity;
  const isBlocked = (x, z) => { for (const b of blocks) if (x > b[0] - 1 && x < b[2] + 1 && z > b[1] - 1 && z < b[3] + 1) return true; for (const s of bigShards) if ((x - s.x) ** 2 + (z - s.z) ** 2 < 4) return true; if ((x - POOL.x) ** 2 + (z - POOL.z) ** 2 < (POOL.r + 1.5) ** 2) return true; return false; };
  return {
    id: 'mirrorCity',
    group, occluders,
    start: { x: 0, z: 56 },
    arena: ARENA,
    bossArea: { x: ARENA.x, z: ARENA.z, r: 19 },
    minimapBounds: B,
    mapBlocks: blocks,
    landmarks: [{ x: 0, z: 56, label: '跨河大橋' }, { x: 0, z: -6, label: '倒影廣場' }, { x: 0, z: -64, label: '市政中心' }],
    isBlocked,
    setEmpress(on, ctx) {
      if (on && !empress) empress = makeEmpress(ctx);
      if (empress) empress.on = on;
    },
    update(dt, ctx, time) {
      const p = ctx.player.pos;
      key.position.set(p.x - 10, 60, p.z - 40);
      key.target.position.set(p.x, 0, p.z);
      crackGlow.intensity = 28 + Math.sin(time * 0.7) * 6;
      if (poolMat) poolMat.emissiveIntensity = 0.5 + Math.sin(time * 1.3) * 0.2;
      if (empress) {
        empress.k = Math.max(0, Math.min(1, empress.k + (empress.on ? dt * 0.4 : -dt * 0.6)));
        empress.chrome.opacity = empress.k * 0.92; empress.red.opacity = empress.k * (0.16 + Math.sin(time * 2) * 0.06);
        empress.g.position.y = 18 + Math.sin(time * 0.6) * 0.8;
        empress.g.visible = empress.k > 0.01;
      }
      // 從天而降的碎鏡
      for (const m of falls) {
        m.t += dt;
        if (m.t < 0) continue;
        if (!m.path) { const x = p.x + (Math.random() - 0.5) * 50, z = p.z - 10 - Math.random() * 40; m.path = { x, z, x0: x - 18, z0: z - 60 }; }
        const k = m.t / 1.5;
        if (k >= 1) {
          ctx.particles.emit({ x: m.path.x, y: 0.4, z: m.path.z, count: 20, radius: 1, speed: 6, up: 3, color: 0xdce4f0, size: 0.25, life: 0.6 });
          m.m.visible = false; m.path = null; m.t = -2 - Math.random() * 5; continue;
        }
        m.m.visible = true;
        m.m.position.set(m.path.x0 + (m.path.x - m.path.x0) * k, 62 * (1 - k), m.path.z0 + (m.path.z - m.path.z0) * k);
        m.m.rotation.set(time * 5, time * 3, 0);
        ctx.particles.emit({ x: m.m.position.x, y: m.m.position.y, z: m.m.position.z, count: 1, speed: 0.2, up: 0, color: 0xff3050, size: 0.5, life: 0.35, drag: 0 });
      }
      fxT -= dt;
      if (fxT <= 0) {
        fxT = 0.08;
        ctx.particles.emit({ x: p.x + (Math.random() - 0.5) * 30, y: 0.5 + Math.random() * 6, z: p.z + (Math.random() - 0.5) * 30, count: 1, speed: 0.2, up: 0.5, color: Math.random() < 0.5 ? 0xff4060 : 0xdce4f0, size: 0.1, life: 2, drag: 0 });
      }
      const dk = ctx.skills ? ctx.skills.darken : 0;
      ambient.intensity = baseAmb * (1 - dk * 0.7); hemi.intensity = baseHemi * (1 - dk * 0.7); key.intensity = baseKey * (1 - dk * 0.6);
    },
    setShadows(on) { key.castShadow = on; },
    dispose() { scene.remove(group); },
  };
}
