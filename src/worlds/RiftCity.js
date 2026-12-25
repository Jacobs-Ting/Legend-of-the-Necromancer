// 第十八章：裂隙降臨——重建後的城市（第二部的廢墟都市，如今高樓重新亮起燈）在今夜再次陷入火海。
// 北方天空被一道巨大的青綠色裂隙撕開，惡魔從裂隙中墜落。
// 由南往北：南廣場（起點）→ 中央大道（兩側是新大樓；中段有地鐵站的東西兩個入口——撤離點）
// → 裂隙廣場（三座裂隙錨柱；裂隙先鋒的戰場）。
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
function asphaltTexture(seed) {
  const r = rng(seed);
  return canvasTex(512, 512, (g, S) => {
    g.fillStyle = '#34363e'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 8000; i++) { const v = 40 + r() * 30; g.fillStyle = `rgba(${v},${v + 1},${v + 4},${0.4 * r()})`; g.fillRect(r() * S, r() * S, 1 + r() * 3, 1 + r() * 3); }
    // 焦痕與碎玻璃
    for (let i = 0; i < 10; i++) { const x = r() * S, y = r() * S, rr = 16 + r() * 40; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(8,6,6,0.65)'); gr.addColorStop(1, 'rgba(8,6,6,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    for (let i = 0; i < 200; i++) { g.fillStyle = `rgba(200,220,230,${0.2 + r() * 0.3})`; g.fillRect(r() * S, r() * S, 1 + r() * 2, 1); }
    g.strokeStyle = 'rgba(6,6,8,0.8)';
    for (let k = 0; k < 16; k++) { let x = r() * S, y = r() * S; g.lineWidth = 0.8 + r() * 1.4; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 6; j++) { x += (r() - 0.5) * 50; y += (r() - 0.5) * 50; g.lineTo(x, y); } g.stroke(); }
  });
}
/** 重建後的新大樓：大部分窗戶亮著（人們剛逃離），少數被火光映紅 */
function facadeTexture(seed, tint) {
  const r = rng(seed);
  return canvasTex(256, 512, (g, W, H) => {
    g.fillStyle = '#10141c'; g.fillRect(0, 0, W, H);
    const cols = 8, rows = 16, cw = W / cols, rh = H / rows;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const v = r();
      g.fillStyle = v < 0.12 ? '#ffe2b0' : v < 0.16 ? tint : v < 0.2 ? '#ff7a30' : `rgb(${22 + r() * 14},${28 + r() * 14},${40 + r() * 16})`;
      g.globalAlpha = v < 0.2 ? 0.7 + r() * 0.3 : 1;
      g.fillRect(x * cw + 3, y * rh + 4, cw - 6, rh - 8);
    }
    g.globalAlpha = 1;
    g.fillStyle = 'rgba(70,76,90,0.9)';
    for (let y = 0; y < rows; y++) g.fillRect(0, y * rh, W, 2);
  });
}
function boxUV(w, h, d, cell = 4) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  const scale = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * scale[f][0] / cell, uv.getY(k) * scale[f][1] / (cell * 2)); }
  return geo;
}
function signTexture(text, color) {
  return canvasTex(512, 128, (g, W, H) => {
    g.fillStyle = 'rgba(4,4,8,0.92)'; g.fillRect(0, 0, W, H);
    g.strokeStyle = color; g.lineWidth = 4; g.strokeRect(8, 8, W - 16, H - 16);
    g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `bold ${H * 0.48}px "Noto Sans TC", sans-serif`; g.fillText(text, W / 2, H / 2);
  });
}
/** 天上的裂隙：一道鋸齒狀、邊緣發光的青綠色傷口，裡面是旋轉的黑暗 */
function riftTexture() {
  return canvasTex(1024, 512, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    const r = rng(18);
    const pts = [];
    for (let i = 0; i <= 24; i++) { const x = (i / 24) * W; const w = Math.sin((i / 24) * Math.PI) * H * 0.4 * (0.6 + r() * 0.6); pts.push([x, H / 2 - w + (r() - 0.5) * 20, H / 2 + w + (r() - 0.5) * 20]); }
    const path = () => { g.beginPath(); g.moveTo(pts[0][0], H / 2); for (const p of pts) g.lineTo(p[0], p[1]); for (let i = pts.length - 1; i >= 0; i--) g.lineTo(pts[i][0], pts[i][2]); g.closePath(); };
    g.save(); path(); g.shadowColor = '#30ffc8'; g.shadowBlur = 60; g.fillStyle = 'rgba(48,255,200,0.9)'; g.fill(); g.restore();
    g.save(); path(); g.clip();
    const gr = g.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, W / 2); gr.addColorStop(0, '#000'); gr.addColorStop(0.6, '#04140f'); gr.addColorStop(1, '#30ffc8'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(160,255,230,${r() * 0.6})`; g.fillRect(r() * W, r() * H, 1.5, 1.5); }
    g.restore();
    g.strokeStyle = 'rgba(200,255,240,0.95)'; g.lineWidth = 3; path(); g.stroke();
  });
}

export function buildRiftCity(scene, collision, quality) {
  const M = envMaterials();
  const group = new THREE.Group();
  scene.add(group);
  const occluders = [];
  const blocks = [];
  const r = rng(181818);
  const B = { minX: -36, maxX: 36, minZ: -96, maxZ: 64 };
  collision.bounds = B;
  const ARENA = { x: 0, z: -62, r: 22 };
  const box = (x0, z0, x1, z1) => { collision.addBox((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2); blocks.push([x0, z0, x1, z1]); };
  const circle = (x, z, rr) => collision.addCircle(x, z, rr);

  scene.background = new THREE.Color(0x070a10);
  scene.fog = new THREE.FogExp2(0x1a1416, 0.0085);
  const hemi = new THREE.HemisphereLight(0x9ab8c8, 0x2a1c18, 1.9);
  const ambient = new THREE.AmbientLight(0x4a4450, 1.5);
  const key = new THREE.DirectionalLight(0x8affe0, 1.5); // 裂隙的青綠色光，從北方斜照
  key.position.set(10, 60, -40);
  key.castShadow = quality.shadows;
  if (quality.shadows) {
    key.shadow.mapSize.set(2048, 2048);
    const c = key.shadow.camera;
    c.left = -30; c.right = 30; c.top = 30; c.bottom = -30; c.near = 10; c.far = 160;
    key.shadow.bias = -0.0008; key.shadow.normalBias = 0.04;
  }
  group.add(hemi, ambient, key, key.target);

  // ---------------- 地面
  const at = asphaltTexture(18); at.repeat.set(8, 16);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(120, 220), new THREE.MeshStandardMaterial({ map: at, color: 0xd0d4dc, roughness: 0.8, metalness: 0.05 }));
  road.rotation.x = -Math.PI / 2; road.position.set(0, 0, -20); road.receiveShadow = true;
  group.add(road);
  const walkMat = new THREE.MeshStandardMaterial({ map: M.concrete.map, color: 0x7a7e88, roughness: 0.92 });
  const sidewalk = (x0, z0, x1, z1) => { const m = new THREE.Mesh(G.box(x1 - x0, 0.16, z1 - z0), walkMat); m.position.set((x0 + x1) / 2, 0.08, (z0 + z1) / 2); m.receiveShadow = true; group.add(m); };
  sidewalk(-15, -36, -9.5, 30); sidewalk(9.5, -36, 15, 30);
  const lines = [];
  for (let z = 58; z > -34; z -= 6) lines.push(T(G.box(0.22, 0.01, 3.2), [0, 0.012, z]));
  group.add(new THREE.Mesh(merge(lines), new THREE.MeshBasicMaterial({ color: 0xc0a850, transparent: true, opacity: 0.55 })));

  // ---------------- 大樓
  const facades = [facadeTexture(11, '#9fe8ff'), facadeTexture(23, '#ffb0e0'), facadeTexture(37, '#c8ffd8')];
  const facadeMats = facades.map((t, i) => new THREE.MeshStandardMaterial({ map: t, color: [0xa0a6b4, 0x9094a0, 0xaaa8b4][i], roughness: 0.5, metalness: 0.4, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.4 }));
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x24262c, roughness: 0.9 });
  const signCols = ['#38d8ff', '#ff40c0', '#40ffa0', '#ffd040'];
  const signTexts = ['重建紀念館', '便利商店', '咖啡', '地鐵', '醫院', '書店'];
  const building = (x, z, w, d, h) => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(boxUV(w, h, d), facadeMats[Math.floor(r() * facadeMats.length)]);
    body.position.y = h / 2; body.castShadow = true; body.receiveShadow = true;
    g.add(body);
    g.add(new THREE.Mesh(T(G.box(w + 0.3, 0.4, d + 0.3), [0, h + 0.2, 0]), roofMat));
    if (r() < 0.5) {
      const tx = signTexture(signTexts[Math.floor(r() * signTexts.length)], signCols[Math.floor(r() * signCols.length)]);
      const s = new THREE.Mesh(new THREE.PlaneGeometry(4, 1), new THREE.MeshBasicMaterial({ map: tx }));
      s.position.set(x > 0 ? -w / 2 - 0.05 : w / 2 + 0.05, 4 + r() * 3, 0); s.rotation.y = x > 0 ? -Math.PI / 2 : Math.PI / 2;
      g.add(s);
    }
    g.position.set(x, 0, z);
    g.userData.occluder = true; occluders.push(g); group.add(g);
    box(x - w / 2, z - d / 2, x + w / 2, z + d / 2);
  };
  // 中央大道兩側（地鐵站一帶 z 0～14 留出空地）
  for (const sx of [-1, 1]) {
    for (const [z, d] of [[24, 10], [-10, 12], [-26, 8]]) building(sx * (15 + 6), z, 12, d, 18 + r() * 22);
    building(sx * 21, 46, 12, 18, 14 + r() * 10);
  }
  // 南廣場的邊緣
  building(-26, 58, 20, 8, 12); building(26, 58, 20, 8, 12);
  // 裂隙廣場外圍
  for (const [x, z, w, d] of [[-30, -48, 10, 12], [30, -48, 10, 12], [-30, -76, 10, 16], [30, -76, 10, 16], [-16, -93, 18, 6], [16, -93, 18, 6]]) building(x, z, w, d, 20 + r() * 20);

  // ---------------- 地鐵站（撤離點）：大道中段，東西兩側各一個入口
  const metroMat = new THREE.MeshStandardMaterial({ color: 0x5a6070, metalness: 0.5, roughness: 0.4 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x80c8ff, transparent: true, opacity: 0.35, metalness: 0.6, roughness: 0.1 });
  const towers = [];
  for (const t of [{ name: '地鐵站東入口', x: 12.5, z: 7 }, { name: '地鐵站西入口', x: -12.5, z: 7 }]) {
    const g = new THREE.Group();
    const s = t.x > 0 ? 1 : -1;
    g.add(new THREE.Mesh(merge([T(G.box(4.4, 0.2, 5.4), [0, 3.3, 0]), T(G.box(0.2, 3.2, 0.2), [-2, 1.6, -2.5]), T(G.box(0.2, 3.2, 0.2), [2, 1.6, -2.5]), T(G.box(0.2, 3.2, 0.2), [-2, 1.6, 2.5]), T(G.box(0.2, 3.2, 0.2), [2, 1.6, 2.5])]), metroMat));
    g.add(new THREE.Mesh(merge([T(G.box(0.08, 2.6, 5), [s * 2, 1.5, 0])]), glassMat));
    // 往下的樓梯
    const steps = [];
    for (let i = 0; i < 6; i++) steps.push(T(G.box(3.6, 0.2, 0.6), [0, -0.1 - i * 0.25, -1.8 + i * 0.6]));
    g.add(new THREE.Mesh(merge(steps), new THREE.MeshStandardMaterial({ color: 0x3a3e46, roughness: 0.8 })));
    const signM = new THREE.MeshBasicMaterial({ map: signTexture('M 地鐵', '#40c0ff') });
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.75), signM); sg.position.set(0, 3.8, 2.75); g.add(sg);
    const sg2 = sg.clone(); sg2.rotation.y = Math.PI; sg2.position.z = -2.75; g.add(sg2);
    // 撤離中的燈：綠色＝通道暢通
    const lampMat = new THREE.MeshStandardMaterial({ color: 0x0a2a10, emissive: 0x40ff80, emissiveIntensity: 2.2 });
    g.add(new THREE.Mesh(T(G.sphere(0.25, 10, 8), [0, 3.6, 0]), lampMat));
    const light = new THREE.PointLight(0x40ff80, 6, 12, 1.6); light.position.y = 3; g.add(light);
    g.position.set(t.x, 0, t.z);
    group.add(g);
    circle(t.x + s * 2, t.z, 1.2);
    towers.push({ ...t, setHp(k, hit) { lampMat.emissiveIntensity = 0.4 + k * 1.8 + (hit ? 1.2 : 0); light.intensity = 1 + k * 5; lampMat.emissive.setHex(k > 0.35 ? 0x40ff80 : 0xffa030); }, setState(st) { const on = st === 'on'; this.down = !on; lampMat.emissive.setHex(on ? 0x40ff80 : 0xff3030); light.color.setHex(on ? 0x40ff80 : 0xff3030); } });
  }
  // 撤離的市民（裝飾）：從大道兩端走向地鐵站入口，走到後消失
  const civMat = [0x6a5a4a, 0x3a4a6a, 0x7a3a3a, 0x4a6a4a, 0x8a8a8a].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }));
  const civGeo = merge([T(G.cyl(0.16, 0.2, 0.9, 6), [0, 0.75, 0]), T(G.sphere(0.13, 8, 6), [0, 1.35, 0]), T(G.box(0.1, 0.5, 0.1), [0.08, 0.25, 0]), T(G.box(0.1, 0.5, 0.1), [-0.08, 0.25, 0])]);
  const civs = [];
  for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(civGeo, civMat[i % civMat.length]); m.visible = false; group.add(m); civs.push({ m, t: -r() * 8, path: null }); }
  let evac = false;
  const newPath = (c) => {
    const tgt = towers[Math.floor(Math.random() * towers.length)];
    const fromN = Math.random() < 0.5;
    const x0 = tgt.x * 0.4 + (Math.random() - 0.5) * 6, z0 = fromN ? -24 + Math.random() * 6 : 26 + Math.random() * 6;
    c.path = { x0, z0, x1: tgt.x, z1: tgt.z + (Math.random() - 0.5) * 2, dur: 5 + Math.random() * 4, tower: tgt };
    c.t = 0;
  };

  // ---------------- 燃燒的車輛、路障與碎石
  const carMat = [0x3a4048, 0x5a1a1a, 0x2a3a5a, 0x4a4a4a].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, metalness: 0.5 }));
  const burnt = new THREE.MeshStandardMaterial({ color: 0x141210, roughness: 0.95 });
  const fires = [];
  const car = (x, z, rot, burning) => {
    const g = new THREE.Group();
    const m = burning ? burnt : carMat[Math.floor(r() * carMat.length)];
    g.add(new THREE.Mesh(merge([T(G.box(1.9, 0.7, 4.2), [0, 0.6, 0]), T(G.box(1.7, 0.6, 2.2), [0, 1.2, -0.2])]), m));
    g.add(new THREE.Mesh(merge([[0.9, 1.3], [-0.9, 1.3], [0.9, -1.3], [-0.9, -1.3]].map(([a, b]) => T(G.cyl(0.32, 0.32, 0.25, 10), [a, 0.32, b], [0, 0, Math.PI / 2]))), new THREE.MeshStandardMaterial({ color: 0x111111 })));
    g.position.set(x, 0, z); g.rotation.y = rot; group.add(g);
    circle(x, z, 1.8);
    if (burning) fires.push({ x, z, y: 1.4, s: 1 });
  };
  car(-6, 40, 0.4, true); car(5, 34, -0.2, false); car(-4, 18, 1.4, false); car(6, -4, 0.8, true); car(-6, -20, -0.5, true); car(4, -28, 0.1, false); car(-18, -40, 1.2, true); car(20, -36, -1, false);
  const rubble = [];
  for (let i = 0; i < 40; i++) { const x = (r() - 0.5) * 60, z = -90 + r() * 150; if (Math.abs(x) < 4) continue; rubble.push(T(G.box(0.4 + r() * 1.2, 0.2 + r() * 0.6, 0.4 + r() * 1.2), [x, 0.15, z], [r(), r() * 3, r()])); }
  group.add(new THREE.Mesh(merge(rubble), new THREE.MeshStandardMaterial({ color: 0x5a5856, roughness: 0.95 })));
  // 大樓上的火
  for (const [x, z, y] of [[-15, 24, 12], [15, -10, 18], [-15, -26, 9], [24, -48, 14], [-24, -76, 20], [15, 46, 8]]) fires.push({ x, z, y, s: 1.8 });
  const fireLights = fires.slice(0, 8).map((f) => { const l = new THREE.PointLight(0xff7a2a, 10 * f.s, 14 * f.s, 1.6); l.position.set(f.x, f.y + 0.5, f.z); group.add(l); return { l, base: 10 * f.s, ph: r() * 6 }; });

  // ---------------- 裂隙廣場
  {
    const plaza = new THREE.Mesh(new THREE.CircleGeometry(ARENA.r + 2, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: M.concrete.map, color: 0x8a8890, roughness: 0.9 }));
    plaza.position.set(ARENA.x, 0.03, ARENA.z); plaza.receiveShadow = true; group.add(plaza);
    // 廣場中央的重建紀念碑（被打斷）
    group.add(new THREE.Mesh(merge([T(G.box(3, 0.6, 3), [0, 0.3, 0]), T(G.box(1, 4, 1), [0, 2.6, 0], [0.1, 0.3, 0.12]), T(G.box(1, 1.5, 1), [1.6, 0.4, 1.2], [1.3, 0.5, 0.2])]), new THREE.MeshStandardMaterial({ color: 0xa8a4a0, roughness: 0.8 })).translateX(ARENA.x).translateZ(ARENA.z));
    circle(ARENA.x, ARENA.z, 2);
    // 地面的裂縫（發光）
    const cracks = [];
    for (let i = 0; i < 14; i++) { const a = r() * Math.PI * 2, d = 4 + r() * 16; cracks.push(T(G.box(0.15, 0.02, 2 + r() * 4), [ARENA.x + Math.cos(a) * d, 0.05, ARENA.z + Math.sin(a) * d], [0, a + r(), 0])); }
    group.add(new THREE.Mesh(merge(cracks), new THREE.MeshBasicMaterial({ color: 0x30ffc8 })));
  }
  // 天上的裂隙
  const riftMat = new THREE.MeshBasicMaterial({ map: riftTexture(), transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const rift = new THREE.Mesh(new THREE.PlaneGeometry(220, 110), riftMat);
  rift.position.set(0, 70, -150); rift.rotation.x = 0.35;
  group.add(rift);
  const riftGlow = new THREE.PointLight(0x30ffc8, 30, 140, 1.2); riftGlow.position.set(0, 30, -90); group.add(riftGlow);

  // ---------------- 墜落的惡魔（裝飾）：拖著青綠色尾焰從天而降
  const meteors = [];
  const meteorMat = new THREE.MeshBasicMaterial({ color: 0x80ffe0, fog: false });
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), meteorMat); m.visible = false; group.add(m); meteors.push({ m, t: -r() * 6 }); }

  let fxT = 0;
  const baseAmb = ambient.intensity, baseHemi = hemi.intensity, baseKey = key.intensity;
  const isBlocked = (x, z) => { for (const b of blocks) if (x > b[0] - 1 && x < b[2] + 1 && z > b[1] - 1 && z < b[3] + 1) return true; return false; };
  return {
    id: 'riftCity',
    group, occluders, towers,
    start: { x: 0, z: 52 },
    arena: ARENA,
    bossArea: { x: ARENA.x, z: ARENA.z, r: 20 },
    minimapBounds: B,
    mapBlocks: blocks,
    landmarks: [{ x: 0, z: 48, label: '南廣場' }, { x: 0, z: 7, label: '地鐵站' }, { x: 0, z: -62, label: '裂隙廣場' }],
    isBlocked,
    setEvac(on) { evac = on; },
    update(dt, ctx, time) {
      const p = ctx.player.pos;
      key.position.set(p.x + 10, 60, p.z - 40);
      key.target.position.set(p.x, 0, p.z);
      for (const f of fireLights) f.l.intensity = f.base * (0.75 + Math.sin(time * 9 + f.ph) * 0.12 + Math.sin(time * 23 + f.ph * 2) * 0.1);
      riftGlow.intensity = 30 + Math.sin(time * 0.8) * 6;
      // 市民撤離
      for (const c of civs) {
        if (!evac) { c.m.visible = false; continue; }
        c.t += dt;
        if (!c.path) { if (c.t > 0) newPath(c); continue; }
        const k = c.t / c.path.dur;
        if (k >= 1 || (c.path.tower.down)) { c.m.visible = false; c.path = null; c.t = -Math.random() * 3; continue; }
        c.m.visible = true;
        c.m.position.set(c.path.x0 + (c.path.x1 - c.path.x0) * k, Math.abs(Math.sin(c.t * 9)) * 0.06, c.path.z0 + (c.path.z1 - c.path.z0) * k);
        c.m.rotation.y = Math.atan2(c.path.x1 - c.path.x0, c.path.z1 - c.path.z0);
      }
      // 墜落的惡魔
      for (const m of meteors) {
        m.t += dt;
        if (m.t < 0) continue;
        if (!m.path) { const x = p.x + (Math.random() - 0.5) * 50, z = p.z - 10 - Math.random() * 40; m.path = { x, z, x0: x + 20, z0: z - 60 }; }
        const k = m.t / 1.6;
        if (k >= 1) {
          ctx.particles.emit({ x: m.path.x, y: 0.4, z: m.path.z, count: 22, radius: 1, speed: 6, up: 3, color: 0x30ffc8, size: 0.4, life: 0.6 });
          m.m.visible = false; m.path = null; m.t = -2 - Math.random() * 5; continue;
        }
        m.m.visible = true;
        m.m.position.set(m.path.x0 + (m.path.x - m.path.x0) * k, 60 * (1 - k), m.path.z0 + (m.path.z - m.path.z0) * k);
        ctx.particles.emit({ x: m.m.position.x, y: m.m.position.y, z: m.m.position.z, count: 1, speed: 0.2, up: 0, color: 0x30ffc8, size: 0.6, life: 0.4, drag: 0 });
      }
      fxT -= dt;
      if (fxT <= 0) {
        fxT = 0.05;
        const f = fires[Math.floor(Math.random() * fires.length)];
        ctx.particles.emit({ x: f.x + (Math.random() - 0.5) * f.s, y: f.y, z: f.z + (Math.random() - 0.5) * f.s, count: 2, radius: 0.4 * f.s, speed: 0.6, up: 2.5, color: Math.random() < 0.6 ? 0xff8a2a : 0xffc050, size: 0.4 * f.s, life: 0.7 });
        ctx.particles.emit({ x: p.x + (Math.random() - 0.5) * 30, y: 0.5 + Math.random() * 6, z: p.z + (Math.random() - 0.5) * 30, count: 1, speed: 0.2, up: 0.8, color: 0xff9a40, size: 0.12, life: 2, drag: 0 });
      }
      const dk = ctx.skills ? ctx.skills.darken : 0;
      ambient.intensity = baseAmb * (1 - dk * 0.7); hemi.intensity = baseHemi * (1 - dk * 0.7); key.intensity = baseKey * (1 - dk * 0.6);
    },
    setShadows(on) { key.castShadow = on; },
    dispose() { scene.remove(group); },
  };
}
