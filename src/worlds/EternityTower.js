// 第十二章：永生之塔——超級智能總部大樓的頂層。由南往北：懸空的玻璃天橋 → 中庭（靈魂導管）
// → 理查的實驗室 → 屋頂（頭頂懸著那顆從第八章就看得見的巨大靈魂石，啟示錄的最後戰場）。
// 四周是萬丈深淵，遠遠的腳下是廢墟都市的燈火。
import * as THREE from 'three';
import { envMaterials } from '../models/GothicBuildingFactory.js';
import { MonsterFactory } from '../models/MonsterFactory.js';
import { factionMaterials } from '../models/Materials.js';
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
/** 白色大理石地磚 */
function marbleTexture(seed) {
  const r = rng(seed);
  return canvasTex(512, 512, (g, S) => {
    g.fillStyle = '#3a3e48'; g.fillRect(0, 0, S, S);
    const n = 2, c = S / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const v = 70 + r() * 14; g.fillStyle = `rgb(${v},${v + 3},${v + 10})`; g.fillRect(x * c + 2, y * c + 2, c - 4, c - 4);
      g.strokeStyle = 'rgba(150,170,200,0.25)';
      for (let k = 0; k < 5; k++) { let px = x * c + r() * c, py = y * c + r() * c; g.lineWidth = 0.5 + r() * 1.5; g.beginPath(); g.moveTo(px, py); for (let j = 0; j < 8; j++) { px += (r() - 0.5) * 60; py += (r() - 0.3) * 40; g.lineTo(px, py); } g.stroke(); }
    }
  });
}
/** 腳下遠方的城市燈火 */
function cityLightsTexture(seed) {
  const r = rng(seed);
  return canvasTex(1024, 1024, (g, S) => {
    g.fillStyle = '#04050a'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 2600; i++) { const x = r() * S, y = r() * S; const c = r(); g.fillStyle = c < 0.6 ? 'rgba(255,200,140,0.6)' : c < 0.85 ? 'rgba(120,220,255,0.6)' : 'rgba(255,80,120,0.5)'; g.fillRect(x, y, 1 + r() * 2, 1 + r() * 2); }
    for (let i = 0; i < 30; i++) { g.strokeStyle = 'rgba(255,190,120,0.25)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(r() * S, r() * S); g.lineTo(r() * S, r() * S); g.stroke(); }
  });
}
function signTexture(text, sub, color) {
  return canvasTex(512, 160, (g, W, H) => {
    g.fillStyle = 'rgba(6,10,14,0.92)'; g.fillRect(0, 0, W, H);
    g.strokeStyle = color; g.lineWidth = 4; g.strokeRect(8, 8, W - 16, H - 16);
    g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = color; g.shadowBlur = 12;
    g.font = 'bold 50px "Noto Sans TC", sans-serif'; g.fillText(text, W / 2, H * 0.42);
    g.font = '24px "Noto Sans TC", sans-serif'; g.fillText(sub, W / 2, H * 0.78);
  });
}

export function buildEternityTower(scene, collision, quality) {
  const M = envMaterials();
  const group = new THREE.Group();
  scene.add(group);
  const occluders = [];
  const blocks = [];
  const r = rng(1212);
  const B = { minX: -22, maxX: 22, minZ: -88, maxZ: 62 };
  collision.bounds = B;
  const ARENA = { x: 0, z: -68, r: 19 };
  const box = (x0, z0, x1, z1) => { collision.addBox((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2); blocks.push([x0, z0, x1, z1]); };
  const circle = (x, z, rr) => collision.addCircle(x, z, rr);

  scene.background = new THREE.Color(0x04060c);
  scene.fog = new THREE.FogExp2(0x070a14, 0.009);
  const hemi = new THREE.HemisphereLight(0x9fb4e0, 0x141620, 1.3);
  const ambient = new THREE.AmbientLight(0x404c68, 1.0);
  const key = new THREE.DirectionalLight(0xc8dcff, 1.3);
  key.position.set(-15, 60, 25);
  key.castShadow = quality.shadows;
  if (quality.shadows) {
    key.shadow.mapSize.set(2048, 2048);
    const c = key.shadow.camera;
    c.left = -30; c.right = 30; c.top = 30; c.bottom = -30; c.near = 10; c.far = 150;
    key.shadow.bias = -0.0008; key.shadow.normalBias = 0.04;
  }
  group.add(hemi, ambient, key, key.target);

  // ---------------- 腳下的深淵與城市燈火
  const city = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshBasicMaterial({ map: cityLightsTexture(3) }));
  city.material.map.repeat.set(3, 3);
  city.rotation.x = -Math.PI / 2; city.position.y = -80;
  group.add(city);

  // ---------------- 樓板
  const mt = marbleTexture(9); mt.repeat.set(6, 18);
  const floorMat = new THREE.MeshStandardMaterial({ map: mt, color: 0xa8b0c0, roughness: 0.45, metalness: 0.2 });
  const slab = (x0, z0, x1, z1) => {
    const m = new THREE.Mesh(G.box(x1 - x0, 1.2, z1 - z0), floorMat);
    m.position.set((x0 + x1) / 2, -0.6, (z0 + z1) / 2); m.receiveShadow = true; group.add(m);
    const edge = new THREE.Mesh(G.box(x1 - x0 + 0.2, 0.06, z1 - z0 + 0.2), new THREE.MeshStandardMaterial({ color: 0x042030, emissive: 0x40e8ff, emissiveIntensity: 1.2 }));
    edge.position.set((x0 + x1) / 2, -1.2, (z0 + z1) / 2); group.add(edge);
  };
  slab(-7.5, 34, 7.5, 62); // 天橋
  slab(-22, -6, 22, 34); // 中庭
  slab(-22, -44, 22, -6); // 實驗室
  // 屋頂（圓形平台）
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(21, 21, 1.2, 48), floorMat);
  roof.position.set(ARENA.x, -0.6, ARENA.z); roof.receiveShadow = true; group.add(roof);
  const roofRing = new THREE.Mesh(new THREE.TorusGeometry(21, 0.12, 6, 64), new THREE.MeshStandardMaterial({ color: 0x042030, emissive: 0x40e8ff, emissiveIntensity: 1.6 }));
  roofRing.rotation.x = Math.PI / 2; roofRing.position.set(ARENA.x, 0.05, ARENA.z); group.add(roofRing);

  // ---------------- 玻璃欄杆與牆
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x9fd8ff, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.18, depthWrite: false });
  const railMat = M.steel;
  const rail = (x0, z0, x1, z1) => {
    const w = x1 - x0, d = z1 - z0;
    group.add(new THREE.Mesh(T(G.box(Math.max(0.08, w), 1.1, Math.max(0.08, d)), [(x0 + x1) / 2, 0.55, (z0 + z1) / 2]), glassMat));
    group.add(new THREE.Mesh(T(G.box(Math.max(0.12, w), 0.08, Math.max(0.12, d)), [(x0 + x1) / 2, 1.12, (z0 + z1) / 2]), railMat));
    box(Math.min(x0, x1) - 0.1, Math.min(z0, z1) - 0.1, Math.max(x0, x1) + 0.1, Math.max(z0, z1) + 0.1);
  };
  rail(-7.6, 34, -7.4, 62); rail(7.4, 34, 7.6, 62);
  rail(-22.1, -6, -21.9, 34); rail(21.9, -6, 22.1, 34); rail(-22, 33.9, -7.5, 34.1); rail(7.5, 33.9, 22, 34.1);
  rail(-22.1, -44, -21.9, -6); rail(21.9, -44, 22.1, -6);
  // 屋頂外緣（多段欄杆圍成圓）
  for (let i = 0; i < 32; i++) {
    const a0 = (i / 32) * Math.PI * 2, a1 = ((i + 1) / 32) * Math.PI * 2;
    const am = (a0 + a1) / 2;
    if (Math.abs(Math.sin(am) - 1) < 0.08) continue; // 南側入口
    const x = ARENA.x + Math.cos(am) * 20.6, z = ARENA.z + Math.sin(am) * 20.6;
    const L = 20.6 * (a1 - a0);
    const m = new THREE.Mesh(T(G.box(L, 1.1, 0.08), [0, 0.55, 0]), glassMat); m.position.set(x, 0, z); m.rotation.y = -am + Math.PI / 2; group.add(m);
    circle(x, z, 1.2);
  }
  // 隔間牆（實驗室入口、屋頂入口）
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x5a606e, roughness: 0.4, metalness: 0.3 });
  const wall = (x0, z0, x1, z1, h) => {
    const g = new THREE.Group();
    const m = new THREE.Mesh(G.box(x1 - x0, h, z1 - z0), wallMat);
    m.position.set((x0 + x1) / 2, h / 2, (z0 + z1) / 2); m.castShadow = true;
    g.add(m);
    g.add(new THREE.Mesh(T(G.box(x1 - x0, 0.05, 0.12), [(x0 + x1) / 2, h * 0.6, (z0 + z1) / 2 + 0.62]), new THREE.MeshStandardMaterial({ color: 0x042030, emissive: 0x40e8ff, emissiveIntensity: 1.2 })));
    g.userData.occluder = true; occluders.push(g); group.add(g);
    box(x0, z0, x1, z1);
  };
  wall(-22, -6.6, -6, -5.4, 3.4); wall(6, -6.6, 22, -5.4, 3.4);
  wall(-22, -44.6, -7, -43.4, 3.4); wall(7, -44.6, 22, -43.4, 3.4);

  // ---------------- 中庭：全息廣告、懸浮的靈魂導管底座
  const ads = [];
  const ad = (t, sub, col, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.9), new THREE.MeshBasicMaterial({ map: signTexture(t, sub, col), transparent: true, opacity: 0.85, side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.y = ry; group.add(m); ads.push(m); };
  ad('永生之塔', 'SUPERINTELLIGENCE HQ', '#40e8ff', 0, 5, 34.3, 0);
  ad('讓死亡成為選項', 'APOCALYPSE PROGRAM', '#9ff0ff', -21.6, 4, 14, Math.PI / 2);
  ad('沒有痛苦的世界', 'SOUL ARCHIVE', '#ff70c0', 21.6, 4, 6, -Math.PI / 2);
  const planters = [];
  for (const [x, z] of [[-14, 26], [14, 26], [-14, 2], [14, 2]]) { planters.push(T(G.cyl(1.6, 1.8, 0.8, 16), [x, 0.4, z])); circle(x, z, 1.8); }
  group.add(new THREE.Mesh(merge(planters), wallMat));
  const deadTrees = [];
  for (const [x, z] of [[-14, 26], [14, 26], [-14, 2], [14, 2]]) { deadTrees.push(T(G.cyl(0.12, 0.2, 3.4, 6), [x, 2.1, z])); for (let k = 0; k < 4; k++) deadTrees.push(T(G.cyl(0.04, 0.08, 1.4, 4), [x + Math.cos(k * 1.6) * 0.4, 3.2 + k * 0.2, z + Math.sin(k * 1.6) * 0.4], [Math.sin(k * 1.6) * 0.8, 0, -Math.cos(k * 1.6) * 0.8])); }
  group.add(new THREE.Mesh(merge(deadTrees), M.burnt));

  // ---------------- 理查的實驗室（z -44～-6）
  {
    const lab = [];
    lab.push(T(G.box(1.2, 0.8, 2.4), [0, 0.4, -36])); // 手術台
    lab.push(T(G.box(2.6, 1.0, 1.0), [-14, 0.5, -20]), T(G.box(2.6, 1.0, 1.0), [14, 0.5, -20]), T(G.box(2.6, 1.0, 1.0), [-14, 0.5, -32]), T(G.box(2.6, 1.0, 1.0), [14, 0.5, -32]));
    group.add(new THREE.Mesh(merge(lab), M.steel));
    circle(0, -36, 1.3);
    for (const [x, z] of [[-14, -20], [14, -20], [-14, -32], [14, -32]]) box(x - 1.3, z - 0.5, x + 1.3, z + 0.5);
    // 理查自己的維生艙
    const pod = new THREE.Mesh(merge([T(G.cyl(1.1, 1.1, 0.4, 16), [0, 0.2, 0]), T(G.cyl(1.1, 1.1, 0.4, 16), [0, 3.2, 0])]), M.steel);
    pod.position.set(-17, 0, -40); group.add(pod);
    const podGlass = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 2.6, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0x40e8ff, transparent: true, opacity: 0.25, emissive: 0x104050, side: THREE.DoubleSide, depthWrite: false }));
    podGlass.position.set(-17, 1.7, -40); group.add(podGlass);
    circle(-17, -40, 1.2);
    // 全息螢幕：理查的生命徵象
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.4), new THREE.MeshBasicMaterial({ map: signTexture('R. RANDALL', '生命徵象：危急', '#ff5070'), transparent: true, opacity: 0.85 }));
    sc.position.set(-17, 4.3, -39); group.add(sc);
    var vitals = sc;
  }
  // 倒下的理查（劇情用，平時隱藏）
  const body = MonsterFactory.buildGroup('richard', factionMaterials('enemy'));
  body.root.visible = false;
  group.add(body.root);

  // ---------------- 屋頂：懸在頭頂的巨大靈魂石
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x043040, emissive: 0x40e8ff, emissiveIntensity: 1.5, roughness: 0.15 });
  const stone = new THREE.Mesh(new THREE.IcosahedronGeometry(4.2, 1), stoneMat);
  stone.scale.set(1, 1.5, 1); stone.position.set(ARENA.x, 20, ARENA.z - 4);
  group.add(stone);
  const cables = [];
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; cables.push(T(G.cyl(0.12, 0.12, 24, 6), [ARENA.x + Math.cos(a) * 9, 9, ARENA.z - 4 + Math.sin(a) * 9], [Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45])); }
  group.add(new THREE.Mesh(merge(cables), M.steel));
  const anchors = [];
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; const x = ARENA.x + Math.cos(a) * 17, z = ARENA.z - 4 + Math.sin(a) * 17; if (z > ARENA.z + 14) continue; anchors.push(T(G.box(1.4, 1.6, 1.4), [x, 0.8, z])); circle(x, z, 1.0); }
  group.add(new THREE.Mesh(merge(anchors), M.steel));
  const stoneLight = new THREE.PointLight(0x40e8ff, 16, 40, 1.6);
  stoneLight.position.set(ARENA.x, 15, ARENA.z - 4); group.add(stoneLight);

  const lights = [];
  const addLight = (x, y, z, c, i, d) => { const l = new THREE.PointLight(c, i, d, 1.6); l.position.set(x, y, z); group.add(l); lights.push({ l, base: i, ph: r() * 10 }); };
  addLight(0, 6, 48, 0x9fd8ff, 9, 20);
  addLight(0, 7, 14, 0x9fe0ff, 12, 26);
  addLight(0, 6, -25, 0xffc0d0, 10, 24);

  let fxT = 0, released = 0, onFarewell = false;
  const baseAmb = ambient.intensity, baseHemi = hemi.intensity, baseKey = key.intensity;
  const isBlocked = (x, z) => {
    if (z > 34 && Math.abs(x) > 6.5) return true; // 天橋外是深淵
    if (z < -44 && Math.hypot(x - ARENA.x, z - ARENA.z) > 19.5) return true;
    for (const b of blocks) if (x > b[0] - 1 && x < b[2] + 1 && z > b[1] - 1 && z < b[3] + 1) return true;
    return false;
  };
  // 屋頂是圓形、天橋很窄：在碰撞系統之外再把單位限制在樓板上
  const clampFloor = (pos) => {
    if (pos.z > 34) pos.x = Math.max(-6.9, Math.min(6.9, pos.x));
    else if (pos.z < -44) { const dx = pos.x - ARENA.x, dz = pos.z - ARENA.z, d = Math.hypot(dx, dz); if (d > 19.8 && !(dz > 0 && Math.abs(dx) < 6)) { pos.x = ARENA.x + (dx / d) * 19.8; pos.z = ARENA.z + (dz / d) * 19.8; } }
  };
  return {
    id: 'eternityTower',
    group, occluders,
    start: { x: 0, z: 56 },
    arena: ARENA,
    bossArea: { x: 0, z: -25, r: 15 },
    minimapBounds: B,
    mapPaths: [[-7.5, 34, 7.5, 62], [-22, -44, 22, 34], [-19, -87, 19, -48]],
    mapBlocks: blocks,
    landmarks: [{ x: 0, z: 52, label: '天橋' }, { x: 0, z: 14, label: '中庭' }, { x: 0, z: -25, label: '理查的實驗室' }, { x: 0, z: -68, label: '屋頂' }],
    hazards: [],
    isBlocked, clampFloor,
    onEvent(id) {
      if (id === 'farewell') {
        onFarewell = true;
        body.root.visible = true;
        body.root.position.set(0, 0.15, -26);
        body.root.rotation.set(-Math.PI / 2, 0, 0.3);
        body.root.scale.setScalar(1.15);
      }
      if (id === 'final') { onFarewell = false; }
    },
    update(dt, ctx, time) {
      const p = ctx.player.pos;
      key.position.set(p.x - 15, 60, p.z + 25);
      key.target.position.set(p.x, 0, p.z);
      clampFloor(ctx.player.pos);
      for (const e of ctx.enemies) if (e.alive && !e.fly) clampFloor(e.pos);
      for (const s of ctx.summons) if (s.alive && !s.fly) clampFloor(s.pos);
      for (const l of lights) l.l.intensity = l.base * (0.92 + Math.sin(time * 1.5 + l.ph) * 0.08);
      for (const a of ads) a.material.opacity = 0.75 + Math.sin(time * 2 + a.position.x) * 0.1 - (Math.sin(time * 29 + a.position.z) > 0.93 ? 0.5 : 0);
      vitals.material.opacity = 0.6 + Math.max(0, Math.sin(time * 3)) * 0.35;
      // 靈魂解放：最終 Boss 倒下後，靈魂石熄滅、光點升空
      const ev = ctx.spawn.event;
      if (ev && ev.id === 'final' && ctx.battle.bossDefeated) released = Math.min(1, released + dt * 0.4);
      stone.rotation.y += dt * (0.2 + released * 2);
      stoneMat.emissiveIntensity = 1.5 * (1 - released) + Math.sin(time * 2) * 0.2 * (1 - released);
      stoneLight.intensity = 16 * (1 - released * 0.8);
      fxT -= dt;
      if (fxT <= 0) {
        fxT = 0.04;
        if (Math.random() < 0.6) ctx.particles.emit({ x: p.x + (Math.random() - 0.5) * 34, y: 0.5 + Math.random() * 3, z: p.z + (Math.random() - 0.5) * 34, count: 1, speed: 0, up: 0, dir: [-3, 0.3, 0], color: 0xd8e8ff, size: 0.1, life: 1.2, drag: 0 }); // 高空的風
        if (p.z < -44 && !released && Math.random() < 0.7) { const a = Math.random() * Math.PI * 2, rr = 6 + Math.random() * 14; ctx.particles.emit({ x: ARENA.x + Math.cos(a) * rr, y: 0.5, z: ARENA.z + Math.sin(a) * rr, count: 1, speed: 0, up: 0, dir: [(ARENA.x - (ARENA.x + Math.cos(a) * rr)) * 0.1, 4, (ARENA.z - 4 - (ARENA.z + Math.sin(a) * rr)) * 0.1], color: 0x40e8ff, size: 0.25, life: 4, drag: 0 }); }
        if (released > 0) for (let i = 0; i < 8; i++) ctx.particles.emit({ x: p.x + (Math.random() - 0.5) * 60, y: Math.random() * 4, z: p.z + (Math.random() - 0.5) * 60, count: 1, speed: 0.3, up: 5 + Math.random() * 3, color: Math.random() < 0.7 ? 0xe8f4ff : 0xc8a0ff, size: 0.3, life: 4, drag: 0 });
        if (onFarewell && Math.random() < 0.4) ctx.particles.emit({ x: 0, y: 0.6, z: -26, count: 1, speed: 0.2, up: 1.2, color: 0xe8f4ff, size: 0.25, life: 2 });
      }
      const dk = ctx.skills ? ctx.skills.darken : 0;
      const k = 1 - dk * 0.7;
      ambient.intensity = baseAmb * k * (1 + released * 0.4); hemi.intensity = baseHemi * k * (1 + released * 0.3); key.intensity = baseKey * (1 - dk * 0.6);
    },
    setShadows(on) { key.castShadow = on; },
    dispose() { scene.remove(group); group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); },
  };
}
