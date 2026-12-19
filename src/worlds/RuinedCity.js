// 第八章：廢墟都市 — 另一條時間線的千年後。靈魂石降臨後的城市：霓虹熄滅的高樓、倒塌的高架橋、
// 被遺棄的車輛與水窪；北端是「超級智能」的總部大樓，十字路口（收割巨像的戰場）旁半埋著地堡的防爆門。
import * as THREE from 'three';
import { envMaterials } from '../models/GothicBuildingFactory.js';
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

/** 柏油路面：深灰顆粒、補丁、裂縫與油漬 */
function asphaltTexture(seed) {
  const r = rng(seed);
  return canvasTex(512, 512, (g, S) => {
    g.fillStyle = '#3a3d45'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 9000; i++) { const v = 40 + r() * 34; g.fillStyle = `rgba(${v},${v + 1},${v + 4},${0.4 * r()})`; g.fillRect(r() * S, r() * S, 1 + r() * 3, 1 + r() * 3); }
    for (let i = 0; i < 10; i++) { g.fillStyle = `rgba(${36 + r() * 12},${37 + r() * 12},${42 + r() * 12},0.5)`; g.fillRect(r() * S, r() * S, 30 + r() * 90, 20 + r() * 60); }
    for (let i = 0; i < 14; i++) { const x = r() * S, y = r() * S, rr = 10 + r() * 30; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(14,16,22,0.4)'); gr.addColorStop(1, 'rgba(8,10,14,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    g.strokeStyle = 'rgba(6,6,8,0.8)'; g.lineCap = 'round';
    for (let k = 0; k < 22; k++) {
      let x = r() * S, y = r() * S; g.lineWidth = 0.8 + r() * 1.6; g.beginPath(); g.moveTo(x, y);
      for (let j = 0; j < 7; j++) { x += (r() - 0.5) * 50; y += (r() - 0.5) * 50; g.lineTo(x, y); }
      g.stroke();
    }
  });
}
/** 大樓外牆：窗格（大部分漆黑，少數仍亮著） */
function facadeTexture(seed, tint) {
  const r = rng(seed);
  return canvasTex(256, 512, (g, W, H) => {
    g.fillStyle = '#0a0c10'; g.fillRect(0, 0, W, H);
    const cols = 8, rows = 16, cw = W / cols, rh = H / rows;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const lit = r() < 0.07;
      const broken = r() < 0.12;
      g.fillStyle = lit ? (r() < 0.5 ? tint : '#ffd8a0') : broken ? '#020203' : `rgb(${16 + r() * 14},${20 + r() * 14},${28 + r() * 16})`;
      g.globalAlpha = lit ? 0.75 + r() * 0.25 : 1;
      g.fillRect(x * cw + 3, y * rh + 4, cw - 6, rh - 8);
    }
    g.globalAlpha = 1;
    // 樓層分隔
    g.fillStyle = 'rgba(40,44,52,0.9)';
    for (let y = 0; y < rows; y++) g.fillRect(0, y * rh, W, 2);
  });
}
/** 霓虹招牌 */
function signTexture(text, color, sub = '', w = 512, h = 128) {
  return canvasTex(w, h, (g, W, H) => {
    g.fillStyle = 'rgba(4,4,8,0.92)'; g.fillRect(0, 0, W, H);
    g.strokeStyle = color; g.lineWidth = 4; g.shadowColor = color; g.shadowBlur = 18;
    g.strokeRect(8, 8, W - 16, H - 16);
    g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `bold ${sub ? H * 0.38 : H * 0.5}px "Noto Sans TC", sans-serif`;
    g.fillText(text, W / 2, sub ? H * 0.4 : H / 2);
    if (sub) { g.font = `${H * 0.18}px "Noto Sans TC", sans-serif`; g.fillText(sub, W / 2, H * 0.75); }
  });
}
/** 依世界尺寸設定方塊的 UV（讓窗格大小在每棟樓上一致） */
function boxUV(w, h, d, cell = 4) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  const scale = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
    const k = f * 4 + i;
    uv.setXY(k, uv.getX(k) * scale[f][0] / cell, uv.getY(k) * scale[f][1] / (cell * 2));
  }
  return geo;
}

export function buildRuinedCity(scene, collision, quality) {
  const M = envMaterials();
  const group = new THREE.Group();
  scene.add(group);
  const occluders = [];
  const blocks = [];
  const r = rng(80808);
  const B = { minX: -38, maxX: 38, minZ: -92, maxZ: 62 };
  collision.bounds = B;
  const ARENA = { x: 0, z: -66, r: 22 };
  const box = (x0, z0, x1, z1) => { collision.addBox((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2); blocks.push([x0, z0, x1, z1]); };
  const circle = (x, z, rr) => collision.addCircle(x, z, rr);

  // ---------------- 光照：沒有月亮的城市夜空，冷藍色調＋零星霓虹
  scene.background = new THREE.Color(0x06080e);
  scene.fog = new THREE.FogExp2(0x0e1420, 0.0095);
  const hemi = new THREE.HemisphereLight(0x9aacd8, 0x24242e, 2.1);
  const ambient = new THREE.AmbientLight(0x404a6c, 1.6);
  const key = new THREE.DirectionalLight(0xb0c8ff, 1.9);
  key.position.set(-20, 60, 30);
  key.castShadow = quality.shadows;
  if (quality.shadows) {
    key.shadow.mapSize.set(2048, 2048);
    const c = key.shadow.camera;
    c.left = -30; c.right = 30; c.top = 30; c.bottom = -30; c.near = 10; c.far = 160;
    key.shadow.bias = -0.0008; key.shadow.normalBias = 0.04;
  }
  group.add(hemi, ambient, key, key.target);

  // ---------------- 地面：柏油道路＋人行道
  const at = asphaltTexture(31); at.repeat.set(8, 16);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(120, 220), new THREE.MeshStandardMaterial({ map: at, color: 0xd8dce8, roughness: 0.85, metalness: 0.05 }));
  road.rotation.x = -Math.PI / 2; road.position.set(0, 0, -20); road.receiveShadow = true;
  group.add(road);
  const walkMat = new THREE.MeshStandardMaterial({ map: M.concrete.map, color: 0x6a6e78, roughness: 0.92 });
  const sidewalk = (x0, z0, x1, z1) => { const m = new THREE.Mesh(G.box(x1 - x0, 0.16, z1 - z0), walkMat); m.position.set((x0 + x1) / 2, 0.08, (z0 + z1) / 2); m.receiveShadow = true; group.add(m); };
  // 道路標線
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xb8a050, transparent: true, opacity: 0.55 });
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0x8a8e98, transparent: true, opacity: 0.3 });
  const lines = [], stripes = [];
  for (let z = 60; z > -44; z -= 6) if (z > 26 || z < -14) lines.push(T(G.box(0.22, 0.01, 3.2), [0, 0.012, z]));
  const crosswalk = (cx, cz, alongX, n = 9) => { for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 1.4; stripes.push(alongX ? T(G.box(0.7, 0.01, 4), [cx + o, 0.013, cz]) : T(G.box(4, 0.01, 0.7), [cx, 0.013, cz + o])); } };
  crosswalk(0, 27, true); crosswalk(0, -16, true); crosswalk(0, -44, true); crosswalk(0, -88, true); crosswalk(-20, -66, false); crosswalk(20, -66, false);
  group.add(new THREE.Mesh(merge(lines), lineMat));
  group.add(new THREE.Mesh(merge(stripes), whiteMat));

  // ---------------- 大樓
  const facades = [facadeTexture(11, '#9fe8ff'), facadeTexture(23, '#ffb0e0'), facadeTexture(37, '#c8d8ff')];
  const facadeMats = facades.map((t, i) => new THREE.MeshStandardMaterial({ map: t, color: [0x9aa0b0, 0x8a8e9c, 0xa8a4b0][i], roughness: 0.55, metalness: 0.35, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.55 }));
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x202228, roughness: 0.9 });
  const signs = [];
  const neonCols = ['#38d8ff', '#ff40c0', '#ff3a5a', '#b060ff', '#40ffa0'];
  const signTexts = [['拉麵', '24H'], ['藥局', 'PHARMACY'], ['NEON', ''], ['網咖', 'NET CAFE'], ['旅館', 'HOTEL'], ['當鋪', ''], ['義體診所', 'CYBER CLINIC'], ['便利商店', '']];
  const building = (x, z, w, d, h, ruined) => {
    const g = new THREE.Group();
    const mat = facadeMats[Math.floor(r() * facadeMats.length)];
    const body = new THREE.Mesh(boxUV(w, h, d), mat);
    body.position.y = h / 2; body.castShadow = true; body.receiveShadow = true;
    g.add(body);
    g.add(new THREE.Mesh(T(G.box(w + 0.3, 0.4, d + 0.3), [0, h + 0.2, 0]), roofMat));
    if (ruined) {
      // 崩塌的樓頂：參差的斷面、露出的鋼筋
      const parts = [];
      for (let i = 0; i < 5; i++) parts.push(T(G.box(w * (0.2 + r() * 0.3), 1 + r() * 3, d * (0.2 + r() * 0.4)), [(r() - 0.5) * w * 0.6, h + 0.5 + r(), (r() - 0.5) * d * 0.6], [r() * 0.5, r(), r() * 0.5]));
      g.add(new THREE.Mesh(merge(parts), M.concrete));
      const rebar = [];
      for (let i = 0; i < 10; i++) rebar.push(T(G.cyl(0.04, 0.04, 1.5 + r() * 2, 4), [(r() - 0.5) * w * 0.9, h + 1, (r() - 0.5) * d * 0.9], [(r() - 0.5) * 0.8, 0, (r() - 0.5) * 0.8]));
      g.add(new THREE.Mesh(merge(rebar), M.iron));
    } else if (r() < 0.6) {
      // 屋頂設備：水塔、天線
      g.add(new THREE.Mesh(merge([T(G.cyl(0.9, 0.9, 1.6, 10), [w * 0.2, h + 1.2, d * 0.15]), T(G.box(1.6, 1, 1.4), [-w * 0.2, h + 0.9, -d * 0.2]), T(G.cyl(0.05, 0.05, 5, 4), [0, h + 2.9, 0])]), M.steel));
    }
    // 招牌（朝向道路）
    if (r() < 0.75) {
      const face = x > 0 ? -1 : 1;
      const [t1, t2] = signTexts[Math.floor(r() * signTexts.length)];
      const col = neonCols[Math.floor(r() * neonCols.length)];
      const vertical = r() < 0.5;
      const tex = vertical ? signTexture(t1, col, '', 128, 384) : signTexture(t1, col, t2);
      const sm = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.95, side: THREE.DoubleSide });
      const sp = new THREE.Mesh(vertical ? new THREE.PlaneGeometry(1.4, 4.2) : new THREE.PlaneGeometry(4.6, 1.15), sm);
      const sy = 3.5 + r() * Math.min(10, h - 6);
      if (vertical) { sp.position.set(face * (w / 2 + 0.75), sy, (r() - 0.5) * d * 0.6); sp.rotation.y = Math.PI / 2; }
      else { sp.position.set(face * (w / 2 + 0.06), sy, (r() - 0.5) * d * 0.5); sp.rotation.y = face * Math.PI / 2; }
      g.add(sp);
      signs.push({ m: sm, ph: r() * 10, flick: r() < 0.35 });
    }
    g.position.set(x, 0, z);
    g.userData.occluder = true;
    occluders.push(g);
    group.add(g);
    box(x - w / 2, z - d / 2, x + w / 2, z + d / 2);
  };
  /** 把一塊街區填滿大樓 */
  const lot = (x0, x1, z0, z1, hMin, hMax) => {
    sidewalk(x0 - (x0 > 0 ? 2.2 : 0), z0, x1 + (x1 < 0 ? 2.2 : 0), z1);
    let z = z1;
    while (z > z0 + 4) {
      const d = Math.min(z - z0, 8 + r() * 6);
      const inner = x0 > 0 ? x0 : x1; // 靠近道路的一側
      const w = Math.min(x1 - x0, 9 + r() * 8);
      const cx = x0 > 0 ? inner + w / 2 : inner - w / 2;
      const ruined = r() < 0.35;
      building(cx, z - d / 2, w, d - 0.6, ruined ? hMin * 0.6 + r() * 10 : hMin + r() * (hMax - hMin), ruined);
      // 後排的高樓（只當背景）
      if (Math.abs(cx) + w / 2 < 37) building(cx + Math.sign(cx) * (w / 2 + 5), z - d / 2, 10, d - 0.6, hMax * 0.8 + r() * 20, r() < 0.3);
      z -= d;
    }
  };
  lot(12, 40, 30, 64, 16, 44); lot(-40, -12, 30, 64, 16, 44);
  lot(26, 40, -12, 22, 14, 36); lot(-40, -26, -12, 22, 14, 36);
  lot(12, 40, -40, -18, 18, 46); lot(-40, -12, -40, -18, 18, 46);
  lot(30, 40, -88, -46, 20, 50); lot(-40, -30, -88, -46, 20, 50);

  // ---------------- 北端：「超級智能」總部大樓（戰場的背景）
  {
    const g = new THREE.Group();
    const towerMat = new THREE.MeshStandardMaterial({ color: 0x141820, roughness: 0.15, metalness: 0.8, emissive: 0x08101a, emissiveIntensity: 0.6 });
    g.add(new THREE.Mesh(merge([T(G.box(26, 90, 14), [0, 45, 0]), T(G.box(18, 30, 12), [0, 105, 0]), T(G.cyl(0.3, 0.3, 26, 6), [0, 133, 0])]), towerMat));
    const stripMat = new THREE.MeshStandardMaterial({ color: 0x042030, emissive: 0x40e8ff, emissiveIntensity: 1.6 });
    g.add(new THREE.Mesh(merge([T(G.box(0.3, 90, 0.3), [-13, 45, 7.1]), T(G.box(0.3, 90, 0.3), [13, 45, 7.1]), T(G.box(26, 0.3, 0.3), [0, 90, 7.1]), ...[20, 40, 60].map((y) => T(G.box(26, 0.2, 0.2), [0, y, 7.1]))]), stripMat));
    const logo = new THREE.Mesh(new THREE.PlaneGeometry(22, 5.5), new THREE.MeshBasicMaterial({ map: signTexture('SUPERINTELLIGENCE', '#40e8ff', '超級智能・讓死亡成為選項', 1024, 256), transparent: true }));
    logo.position.set(0, 74, 7.2);
    g.add(logo);
    // 頂端的巨大靈魂石
    const top = new THREE.Mesh(G.ico(3.2, 1), M.soulStone);
    top.position.set(0, 126, 0); top.scale.set(1, 1.5, 1);
    g.add(top);
    g.position.set(0, 0, -118);
    group.add(g);
    var hqStone = top;
    const hl = new THREE.PointLight(0x40e8ff, 40, 80, 1.4);
    hl.position.set(0, 40, -105);
    group.add(hl);
  }

  // ---------------- 倒塌的高架橋（z≈40）
  {
    const deck = new THREE.Group();
    const conc = M.concrete;
    deck.add(new THREE.Mesh(merge([T(G.box(22, 1.2, 9), [16, 7.2, 0]), T(G.box(22, 0.6, 0.4), [16, 8.1, 4.3]), T(G.box(22, 0.6, 0.4), [16, 8.1, -4.3])]), conc));
    // 斷成斜坡的另一半
    deck.add(new THREE.Mesh(merge([T(G.box(20, 1.2, 9), [-17, 3.4, 0], [0, 0, -0.36]), T(G.box(20, 0.6, 0.4), [-17, 4.2, 4.3], [0, 0, -0.36])]), conc));
    const rebar = [];
    for (let i = 0; i < 16; i++) rebar.push(T(G.cyl(0.05, 0.05, 2 + r() * 1.5, 4), [5 + r() * 0.6, 7 + (r() - 0.5), (r() - 0.5) * 8], [0, 0, Math.PI / 2 + (r() - 0.5) * 0.8]));
    deck.add(new THREE.Mesh(merge(rebar), M.iron));
    deck.add(new THREE.Mesh(merge([T(G.cyl(1.1, 1.3, 6.6, 10), [12, 3.3, 0]), T(G.cyl(1.1, 1.3, 6.6, 10), [24, 3.3, 0])]), conc));
    deck.position.set(0, 0, 40);
    deck.userData.occluder = true;
    occluders.push(deck);
    group.add(deck);
    circle(12, 40, 1.3); circle(24, 40, 1.3);
    box(-27, 36, -12, 44); // 斜坡碰撞
  }

  // ---------------- 道具：廢棄車輛、路燈、護欄、瓦礫、水窪
  const carCols = [0x5a2a2a, 0x2a3a5a, 0x6a6a70, 0x2a2a30, 0xa0a0a8, 0x3a4a3a];
  const carBodyMats = carCols.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45, metalness: 0.6 }));
  const burnt = M.burnt;
  const car = (x, z, ry, flipped, burned) => {
    const g = new THREE.Group();
    const mat = burned ? burnt : carBodyMats[Math.floor(r() * carBodyMats.length)];
    g.add(new THREE.Mesh(merge([T(G.box(1.9, 0.6, 4.2), [0, 0.6, 0]), T(G.box(1.7, 0.55, 2.2), [0, 1.15, -0.2])]), mat));
    g.add(new THREE.Mesh(merge([T(G.box(1.72, 0.45, 0.05), [0, 1.15, 0.92], [-0.5, 0, 0]), T(G.box(1.72, 0.4, 0.05), [0, 1.15, -1.32], [0.5, 0, 0])]), M.darkGlass));
    g.add(new THREE.Mesh(merge([[0.85, 1.3], [-0.85, 1.3], [0.85, -1.3], [-0.85, -1.3]].map(([wx, wz]) => T(G.cyl(0.36, 0.36, 0.3, 10), [wx, 0.36, wz], [0, 0, Math.PI / 2]))), M.iron));
    if (!burned && r() < 0.5) g.add(new THREE.Mesh(merge([T(G.box(0.3, 0.1, 0.05), [0.6, 0.7, 2.11]), T(G.box(0.3, 0.1, 0.05), [-0.6, 0.7, 2.11])]), M.neonRed));
    if (flipped) { g.rotation.z = Math.PI; g.position.y = 1.5; }
    g.position.x = x; g.position.z = z; g.rotation.y = ry;
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    group.add(g);
    circle(x, z, 1.7);
  };
  const carSpots = [[-6, 48, 0.3], [5, 44, -0.2], [7, 31, 1.4], [-8, 22, 2.8], [18, 12, 0.9], [-20, 4, -1.2], [22, -8, 2.1], [-7, -22, 0.1], [6, -30, -0.4], [-4, -38, 1.7], [9, -48, 2.5], [-16, -54, 0.6], [24, -78, 1.2], [-25, -82, -0.5], [15, -86, 0.2]];
  carSpots.forEach(([x, z, ry], i) => car(x, z, ry, i % 5 === 3, i % 4 === 1));
  // 路燈（大多熄滅，少數仍閃爍）
  const poles = [], lamps = [], lampLit = [];
  const lights = [];
  const addLight = (x, y, z, c, i, d) => { const l = new THREE.PointLight(c, i, d, 1.6); l.position.set(x, y, z); group.add(l); lights.push({ l, base: i, ph: r() * 10, flick: false }); return lights[lights.length - 1]; };
  let litN = 0;
  for (let z = 58; z > -90; z -= 13) for (const sx of [-1, 1]) {
    const x = sx * 10.5;
    if (z < -44 && z > -88) continue; // 十字路口保持開闊
    if (Math.abs(z - 40) < 6) continue;
    const bent = r() < 0.25;
    poles.push(T(G.cyl(0.1, 0.14, 7, 6), [x, 3.5, z], bent ? [0, 0, sx * 0.4] : [0, 0, 0]));
    if (!bent) {
      poles.push(T(G.box(2.2, 0.12, 0.2), [x - sx * 1.0, 7, z]));
      const lit = r() < 0.4 && litN < 6;
      (lit ? lampLit : lamps).push(T(G.box(0.7, 0.14, 0.4), [x - sx * 2.0, 6.9, z]));
      if (lit) { litN++; const L = addLight(x - sx * 2, 6.3, z, 0xb8e0ff, 14, 16); L.flick = r() < 0.5; }
    }
    circle(x, z, 0.3);
  }
  group.add(new THREE.Mesh(merge(poles), M.steel));
  if (lamps.length) group.add(new THREE.Mesh(merge(lamps), M.iron));
  if (lampLit.length) group.add(new THREE.Mesh(merge(lampLit), new THREE.MeshStandardMaterial({ color: 0x203040, emissive: 0xd0f0ff, emissiveIntensity: 2 })));
  // 水泥護欄
  const barriers = [];
  for (const [x, z, ry] of [[-3, 34, 0.2], [2, 34, -0.1], [-14, -12, 1.4], [14, 22, 1.6], [-10, -42, 0.3], [12, -42, -0.3], [-2, -42, 0]]) {
    barriers.push(T(merge([T(G.box(0.6, 0.9, 2.4), [0, 0.45, 0]), T(G.box(0.9, 0.2, 2.4), [0, 0.1, 0])]), [x, 0, z], [0, ry, 0]));
    circle(x, z, 1.1);
  }
  group.add(new THREE.Mesh(merge(barriers), M.concrete));
  // 瓦礫堆
  const rubble = [];
  for (let i = 0; i < 90; i++) {
    const side = r() < 0.5 ? -1 : 1;
    const x = side * (9 + r() * 4), z = 60 - r() * 150;
    if (z < -44 && z > -88 && Math.abs(x) < 26) continue;
    rubble.push(T(G.dodeca(0.3 + r() * 0.7), [x, 0.15, z], [r() * 3, r() * 3, r() * 3], [1, 0.6, 1]));
  }
  for (let i = 0; i < 26; i++) { const x = (r() - 0.5) * 20, z = 58 - r() * 140; rubble.push(T(G.dodeca(0.15 + r() * 0.3), [x, 0.08, z], [r() * 3, r() * 3, r() * 3], [1, 0.5, 1])); }
  const rubbleMesh = new THREE.Mesh(merge(rubble), M.concrete);
  rubbleMesh.receiveShadow = true;
  group.add(rubbleMesh);
  // 水窪（反射霓虹）
  const puddleMat = new THREE.MeshStandardMaterial({ color: 0x3a4a64, roughness: 0.12, metalness: 0.25, transparent: true, opacity: 0.45, emissive: 0x10203a, emissiveIntensity: 0.6, depthWrite: false });
  const puddles = [];
  for (let i = 0; i < 18; i++) puddles.push(T(new THREE.CircleGeometry(0.6 + r() * 1.2, 14), [(r() - 0.5) * 22, 0.02, 56 - r() * 146], [-Math.PI / 2, 0, 0], [1, 0.6 + r() * 0.4, 1]));
  group.add(new THREE.Mesh(merge(puddles), puddleMat));
  // 散落在地上的熄滅靈魂石碎片（偶爾閃一下）
  const shardMat = new THREE.MeshStandardMaterial({ color: 0x062028, emissive: 0x40e8ff, emissiveIntensity: 0.5, roughness: 0.2 });
  const shards = [];
  for (let i = 0; i < 40; i++) shards.push(T(G.oct(0.12 + r() * 0.12), [(r() - 0.5) * 30, 0.08, 56 - r() * 146], [r() * 3, r() * 3, 0], [1, 1.6, 1]));
  group.add(new THREE.Mesh(merge(shards), shardMat));

  // ---------------- 地下鐵入口（起點）與地堡防爆門（十字路口旁）
  {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(merge([T(G.box(5, 0.3, 7), [0, 0.15, 0]), T(G.box(0.2, 2.6, 6), [2.4, 1.3, 0]), T(G.box(0.2, 2.6, 6), [-2.4, 1.3, 0]), T(G.box(5.2, 0.2, 6.6), [0, 2.7, 0], [0.08, 0, 0])]), M.steel));
    g.add(new THREE.Mesh(T(G.box(4.2, 0.05, 5.2), [0, 0.31, 0.2]), new THREE.MeshBasicMaterial({ color: 0x020203 })));
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.9), new THREE.MeshBasicMaterial({ map: signTexture('地下鐵 M', '#ffd060', 'METRO・東區線'), transparent: true }));
    sm.position.set(0, 3.2, 3.3);
    g.add(sm);
    g.position.set(-14, 0, 56);
    group.add(g);
    box(-16.6, 52.5, -11.4, 59.5);
  }
  const bunker = new THREE.Group();
  {
    bunker.add(new THREE.Mesh(merge([T(G.box(4.4, 3.6, 0.8), [0, 1.2, 0], [-0.25, 0, 0]), T(G.cyl(1.4, 1.4, 0.5, 16), [0, 1.3, 0.35], [Math.PI / 2 - 0.25, 0, 0])]), M.steel));
    bunker.add(new THREE.Mesh(merge([0, 1, 2, 3, 4, 5].map((i) => T(G.dodeca(0.8 + r() * 0.6), [(r() - 0.5) * 5, 0.4, -0.8 + r() * 1.5], [r() * 3, r() * 3, 0]))), M.concrete));
    const lamp = new THREE.Mesh(G.sphere(0.12, 8, 6), new THREE.MeshStandardMaterial({ color: 0x043010, emissive: 0x40ff70, emissiveIntensity: 2.4 }));
    lamp.position.set(1.6, 2.6, 0.5);
    bunker.add(lamp);
    bunker.userData.lamp = lamp;
    bunker.position.set(14, 0, -88);
    bunker.rotation.y = -0.4;
    group.add(bunker);
    circle(14, -88, 2.4);
  }

  // ---------------- 收割十字路口（Boss 戰場）
  const arenaRing = new THREE.Mesh(new THREE.RingGeometry(ARENA.r - 0.35, ARENA.r, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x40e8ff, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false }));
  arenaRing.position.set(ARENA.x, 0.04, ARENA.z);
  group.add(arenaRing);
  // 巨像留下的爪痕
  const scars = [];
  for (let i = 0; i < 12; i++) { const a = r() * Math.PI * 2, rr = 4 + r() * 14; scars.push(T(G.box(0.22, 0.02, 2.5 + r() * 3), [ARENA.x + Math.cos(a) * rr, 0.02, ARENA.z + Math.sin(a) * rr], [0, r() * 3, 0])); }
  group.add(new THREE.Mesh(merge(scars), new THREE.MeshBasicMaterial({ color: 0x14161c, transparent: true, opacity: 0.6 })));

  // ---------------- 霓虹光源
  addLight(-12, 5, 20, 0xff40c0, 16, 18);
  addLight(14, 5, 2, 0x38d8ff, 16, 18);
  addLight(-14, 5, -26, 0xb060ff, 14, 18);
  addLight(14, 5, -32, 0xff3a5a, 12, 16);
  addLight(0, 9, -66, 0x5080ff, 22, 34);
  addLight(-14, 3.5, 58, 0xffd060, 10, 12);
  const bunkerLight = addLight(13.5, 3, -86.5, 0x40ff70, 6, 8);
  bunkerLight.flick = true;

  let fxT = 0;
  const baseAmb = ambient.intensity, baseHemi = hemi.intensity, baseKey = key.intensity;
  const isBlocked = (x, z) => { for (const b of blocks) if (x > b[0] - 1 && x < b[2] + 1 && z > b[1] - 1 && z < b[3] + 1) return true; return false; };
  return {
    id: 'ruinedCity',
    group, occluders,
    start: { x: 0, z: 56 },
    arena: ARENA,
    minimapBounds: B,
    mapPaths: [[-38, -92, 38, 62]],
    mapBlocks: blocks,
    landmarks: [
      { x: -14, z: 54, label: '地下鐵入口' }, { x: 0, z: 40, label: '倒塌的高架橋' }, { x: 0, z: 6, label: '信標廣場' }, { x: 0, z: -30, label: '霓虹街' }, { x: 0, z: -66, label: '收割十字路口' },
    ],
    hazards: [],
    isBlocked,
    update(dt, ctx, time) {
      const p = ctx.player.pos;
      key.position.set(p.x - 20, 60, p.z + 30);
      key.target.position.set(p.x, 0, p.z);
      for (const l of lights) {
        let k = 0.9 + Math.sin(time * 2 + l.ph) * 0.06;
        if (l.flick) k *= Math.sin(time * 23 + l.ph) > 0.85 || Math.sin(time * 3.1 + l.ph) > 0.92 ? 0.15 : 1;
        l.l.intensity = l.base * k;
      }
      for (const s of signs) if (s.flick) s.m.opacity = Math.sin(time * 17 + s.ph) > 0.7 && Math.sin(time * 1.3 + s.ph) > 0.4 ? 0.25 : 0.95;
      arenaRing.material.opacity = 0.14 + Math.sin(time * 1.6) * 0.06;
      hqStone.rotation.y += dt * 0.3;
      bunker.userData.lamp.visible = Math.sin(time * 4) > -0.3;
      shardMat.emissiveIntensity = 0.4 + Math.max(0, Math.sin(time * 1.7)) * 0.4;
      fxT -= dt;
      if (fxT <= 0) {
        fxT = 0.03;
        // 細雨
        for (let i = 0; i < 2; i++) ctx.particles.emit({ x: p.x + (Math.random() - 0.5) * 36, y: 10 + Math.random() * 4, z: p.z + (Math.random() - 0.5) * 36, count: 1, speed: 0, up: -16, color: 0x8090b0, size: 0.07, life: 0.75, drag: 0 });
        // 漂浮的靈魂殘光（被信標吸往北方）
        if (Math.random() < 0.15) ctx.particles.emit({ x: p.x + (Math.random() - 0.5) * 40, y: 0.5 + Math.random() * 2, z: p.z + (Math.random() - 0.5) * 30, count: 1, speed: 0, up: 0.5, dir: [0, 0.3, -1.2], color: 0x40e8ff, size: 0.18, life: 3, drag: 0 });
      }
      const dk = ctx.skills ? ctx.skills.darken : 0;
      const k = 1 - dk * 0.7;
      ambient.intensity = baseAmb * k;
      hemi.intensity = baseHemi * k;
      key.intensity = baseKey * (1 - dk * 0.6);
    },
    setShadows(on) { key.castShadow = on; },
    dispose() {
      scene.remove(group);
      group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
    },
  };
}
