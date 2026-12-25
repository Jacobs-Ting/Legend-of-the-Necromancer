// 第十九章：仇恨的軍勢——北境防線。人類軍隊與努阿部隊在城市北方的平原上築起的前線要塞。
// 由南往北：要塞內院（起點；指揮帳篷、沙包、卡車、努阿登陸艇）→ 防線（混凝土牆與主城門，
// 西砲台／主城門／東砲台三處防守點）→ 無人地帶（彈坑、鐵絲網、拒馬；三座仇恨圖騰）
// → 北方的宣告台（Boss 戰場；遠方天空是那道裂隙）。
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
/** 被砲火翻過的泥地：焦黑、車轍與積水 */
function mudTexture(seed) {
  const r = rng(seed);
  return canvasTex(512, 512, (g, S) => {
    g.fillStyle = '#5a5246'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 9000; i++) { const v = 40 + r() * 30; g.fillStyle = `rgba(${v + 10},${v + 4},${v - 4},${0.35 * r()})`; g.fillRect(r() * S, r() * S, 1 + r() * 4, 1 + r() * 3); }
    for (let i = 0; i < 14; i++) { const x = r() * S, y = r() * S, rr = 14 + r() * 50; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(10,8,6,0.7)'); gr.addColorStop(1, 'rgba(10,8,6,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    g.strokeStyle = 'rgba(20,16,12,0.5)'; g.lineWidth = 6;
    for (let k = 0; k < 6; k++) { const x = r() * S; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 40, S * 0.3, x - 40, S * 0.6, x + 20, S); g.stroke(); }
  });
}
function riftTexture() {
  return canvasTex(1024, 512, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    const r = rng(19);
    const pts = [];
    for (let i = 0; i <= 24; i++) { const x = (i / 24) * W; const w = Math.sin((i / 24) * Math.PI) * H * 0.28 * (0.6 + r() * 0.6); pts.push([x, H / 2 - w + (r() - 0.5) * 20, H / 2 + w + (r() - 0.5) * 20]); }
    const path = () => { g.beginPath(); g.moveTo(pts[0][0], H / 2); for (const p of pts) g.lineTo(p[0], p[1]); for (let i = pts.length - 1; i >= 0; i--) g.lineTo(pts[i][0], pts[i][2]); g.closePath(); };
    g.save(); path(); g.shadowColor = '#30ffc8'; g.shadowBlur = 50; g.fillStyle = 'rgba(48,255,200,0.9)'; g.fill(); g.restore();
    g.save(); path(); g.clip(); const gr = g.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, W / 2); gr.addColorStop(0, '#000'); gr.addColorStop(0.6, '#04140f'); gr.addColorStop(1, '#30ffc8'); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.restore();
    g.strokeStyle = 'rgba(200,255,240,0.95)'; g.lineWidth = 3; path(); g.stroke();
  });
}

export function buildFrontFortress(scene, collision, quality) {
  const M = envMaterials();
  const group = new THREE.Group();
  scene.add(group);
  const occluders = [];
  const blocks = [];
  const r = rng(191919);
  const B = { minX: -40, maxX: 40, minZ: -100, maxZ: 60 };
  collision.bounds = B;
  const ARENA = { x: 0, z: -74, r: 22 };
  const box = (x0, z0, x1, z1) => { collision.addBox((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2); blocks.push([x0, z0, x1, z1]); };
  const circle = (x, z, rr) => collision.addCircle(x, z, rr);

  scene.background = new THREE.Color(0x0a0d12);
  scene.fog = new THREE.FogExp2(0x22242a, 0.0075);
  const hemi = new THREE.HemisphereLight(0xb8c4d0, 0x3a3024, 2.8);
  const ambient = new THREE.AmbientLight(0x5a5858, 2.0);
  const key = new THREE.DirectionalLight(0x9affe0, 1.4);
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
  const mt = mudTexture(19); mt.repeat.set(8, 16);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 220), new THREE.MeshStandardMaterial({ map: mt, color: 0xf0e6d4, roughness: 0.95 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, -20); ground.receiveShadow = true; group.add(ground);
  // 內院的水泥地
  const yard = new THREE.Mesh(G.box(76, 0.14, 44), new THREE.MeshStandardMaterial({ map: M.concrete.map, color: 0x8a8a88, roughness: 0.9 }));
  yard.position.set(0, 0.07, 38); yard.receiveShadow = true; group.add(yard);

  const concrete = new THREE.MeshStandardMaterial({ map: M.concrete.map, color: 0x9a9894, roughness: 0.9 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x4a4e50, metalness: 0.6, roughness: 0.5 });
  const olive = new THREE.MeshStandardMaterial({ color: 0x4a5236, roughness: 0.8 });
  const sandMat = new THREE.MeshStandardMaterial({ color: 0x8a7a5a, roughness: 0.95 });
  const solid = (geo, mat, occ = false) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; if (occ) { const g = new THREE.Group(); g.add(m); g.userData.occluder = true; occluders.push(g); group.add(g); } else group.add(m); return m; };

  // ---------------- 防線：混凝土牆（z 13～15），主城門 x -6～6
  for (const [x0, x1] of [[-40, -6], [6, 40]]) {
    solid(T(G.box(x1 - x0, 5, 2), [(x0 + x1) / 2, 2.5, 14]), concrete, true);
    const crenel = [];
    for (let x = x0 + 1; x < x1; x += 2.4) crenel.push(T(G.box(1.2, 0.8, 2.1), [x, 5.4, 14]));
    group.add(new THREE.Mesh(merge(crenel), concrete));
    box(x0, 13, x1, 15);
  }
  // 城門兩側的門柱與敞開的鐵門
  solid(merge([T(G.box(1.6, 7, 2.6), [-6.8, 3.5, 14]), T(G.box(1.6, 7, 2.6), [6.8, 3.5, 14]), T(G.box(15, 1, 2.6), [0, 7.5, 14])]), concrete);
  solid(merge([T(G.box(0.2, 4.5, 5.5), [-6.2, 2.25, 11.2], [0, -0.5, 0]), T(G.box(0.2, 4.5, 5.5), [6.2, 2.25, 11.2], [0, 0.5, 0])]), metal);
  // 三處防守點（防守塔）：西砲台、主城門、東砲台
  const towers = [];
  for (const t of [{ name: '西砲台', x: -20, z: 10, gun: true }, { name: '主城門', x: 0, z: 10, gun: false }, { name: '東砲台', x: 20, z: 10, gun: true }]) {
    const g = new THREE.Group();
    if (t.gun) {
      g.add(new THREE.Mesh(merge([T(G.cyl(2, 2.4, 1.2, 10), [0, 0.6, 0]), T(G.box(2, 1.2, 2.4), [0, 1.8, 0])]), metal));
      g.add(new THREE.Mesh(T(G.cyl(0.25, 0.3, 4, 10), [0, 2, -2.2], [Math.PI / 2 - 0.15, 0, 0]), metal));
    } else {
      g.add(new THREE.Mesh(merge([T(G.box(5, 1.2, 1.4), [0, 0.6, 0]), T(G.box(1.4, 1.2, 1.4), [-3, 1.8, 0]), T(G.box(1.4, 1.2, 1.4), [3, 1.8, 0])]), sandMat));
    }
    const lampMat = new THREE.MeshStandardMaterial({ color: 0x2a2a10, emissive: 0xffd060, emissiveIntensity: 2 });
    g.add(new THREE.Mesh(T(G.sphere(0.25, 10, 8), [0, t.gun ? 2.8 : 2.8, 0]), lampMat));
    const light = new THREE.PointLight(0xffd060, 6, 14, 1.6); light.position.y = 3; g.add(light);
    g.position.set(t.x, 0, t.z); group.add(g);
    circle(t.x, t.z, t.gun ? 2.2 : 1.6);
    let fireT = r() * 2;
    towers.push({ ...t, light, lampMat, fireT,
      setHp(k, hit) { lampMat.emissiveIntensity = 0.4 + k * 1.6 + (hit ? 1.2 : 0); light.intensity = 1 + k * 5; lampMat.emissive.setHex(k > 0.35 ? 0xffd060 : 0xff4020); },
      setState(st) { const on = st === 'on'; this.down = !on; lampMat.emissive.setHex(on ? 0xffd060 : 0x401008); light.intensity = on ? 6 : 0.5; } });
  }
  // ---------------- 內院：指揮帳篷、卡車、沙包、努阿登陸艇
  const tent = (x, z, rot) => { const m = solid(merge([T(G.box(6, 0.1, 4), [0, 2.6, 0]), T(G.box(6, 2.6, 0.1), [0, 1.3, -2]), T(G.box(0.1, 2.6, 4), [-3, 1.3, 0]), T(G.box(0.1, 2.6, 4), [3, 1.3, 0])]), olive); m.position.set(x, 0, z); m.rotation.y = rot; box(x - 3.2, z - 2.2, x + 3.2, z + 2.2); };
  tent(-24, 44, 0); tent(24, 44, 0); tent(-26, 28, 0);
  const truck = (x, z, rot) => { const m = solid(merge([T(G.box(2.4, 1.6, 5.4), [0, 1.4, -0.6]), T(G.box(2.4, 1.4, 1.8), [0, 1.3, 2.8]), ...[[1.2, 2.4], [-1.2, 2.4], [1.2, -1.8], [-1.2, -1.8]].map(([a, b]) => T(G.cyl(0.5, 0.5, 0.35, 10), [a, 0.5, b], [0, 0, Math.PI / 2]))]), olive); m.position.set(x, 0, z); m.rotation.y = rot; circle(x, z, 2.6); };
  truck(-14, 50, 0.2); truck(14, 30, -0.3); truck(30, 24, 1.5);
  const bags = [];
  for (const [x, z, len, rot] of [[-12, 20, 6, 0], [12, 20, 6, 0], [-32, 20, 5, 0], [32, 20, 5, 0], [-8, 36, 4, 1.57], [8, 36, 4, 1.57]]) {
    for (let i = 0; i < len; i++) bags.push(T(G.box(1.1, 0.5, 0.6), [x + Math.cos(rot) * (i - len / 2) * 1.05, 0.25 + (i % 2) * 0.02, z - Math.sin(rot) * (i - len / 2) * 1.05], [0, rot, 0]));
    for (let i = 0; i < len - 1; i++) bags.push(T(G.box(1.1, 0.5, 0.6), [x + Math.cos(rot) * (i - len / 2 + 0.5) * 1.05, 0.75, z - Math.sin(rot) * (i - len / 2 + 0.5) * 1.05], [0, rot, 0]));
    const hx = Math.abs(Math.cos(rot)) * len * 0.55 + 0.4, hz = Math.abs(Math.sin(rot)) * len * 0.55 + 0.4;
    box(x - hx, z - hz, x + hx, z + hz);
  }
  group.add(new THREE.Mesh(merge(bags), sandMat));
  // 努阿登陸艇（停在內院東側）
  {
    const pearl = new THREE.MeshStandardMaterial({ color: 0xd0d2de, roughness: 0.3, metalness: 0.35 });
    const gold = new THREE.MeshStandardMaterial({ color: 0x403010, emissive: 0xffdc90, emissiveIntensity: 1.4 });
    const g = new THREE.Group();
    g.add(new THREE.Mesh(merge([T(G.sphere(3.2, 16, 10), [0, 2.2, 0], [0, 0, 0], [1.6, 0.55, 1]), T(G.box(1.2, 2, 1.2), [-3.4, 1, 0]), T(G.box(1.2, 2, 1.2), [3.4, 1, 0])]), pearl));
    g.add(new THREE.Mesh(T(G.torus(4.4, 0.08, 4, 48), [0, 2.2, 0], [Math.PI / 2, 0, 0]), gold));
    g.position.set(26, 0, 54); group.add(g);
    box(20.5, 50.5, 31.5, 57.5);
  }
  // 探照燈：兩道光柱掃過無人地帶
  const searchLights = [];
  for (const x of [-34, 34]) {
    const pole = solid(merge([T(G.cyl(0.15, 0.2, 8, 8), [x, 4, 16.5]), T(G.box(1, 0.8, 1), [x, 8.2, 16.5])]), metal);
    const sl = new THREE.SpotLight(0xfff4d0, 40, 70, 0.22, 0.5, 1.2);
    sl.position.set(x, 8.4, 16.5); group.add(sl); group.add(sl.target);
    searchLights.push({ sl, x, ph: x > 0 ? 0 : Math.PI });
  }

  // ---------------- 無人地帶：彈坑、拒馬、鐵絲網、燃燒的殘骸
  const craterMat = new THREE.MeshStandardMaterial({ color: 0x241e18, roughness: 1 });
  const crat = [];
  for (let i = 0; i < 16; i++) { const x = (r() - 0.5) * 66, z = -96 + r() * 100; if ((x - ARENA.x) ** 2 + (z - ARENA.z) ** 2 < 100) continue; crat.push(T(G.cyl(1.8 + r() * 2, 2.6 + r() * 2, 0.06, 16), [x, 0.03, z])); }
  group.add(new THREE.Mesh(merge(crat), craterMat));
  const hedge = [];
  const hedgehog = (x, z) => { for (let k = 0; k < 3; k++) hedge.push(T(G.box(0.18, 2.4, 0.18), [x, 0.9, z], [0.7, k * 2.09, 0.6])); circle(x, z, 0.9); };
  for (let i = 0; i < 14; i++) { const x = -34 + (i % 7) * 11 + (r() - 0.5) * 3, z = i < 7 ? -8 : -40; if (Math.abs(x) < 7) continue; hedgehog(x, z + (r() - 0.5) * 3); }
  group.add(new THREE.Mesh(merge(hedge), metal));
  const wire = [];
  for (let x = -38; x < 38; x += 0.8) if (Math.abs(x) > 6) wire.push(T(G.torus(0.45, 0.02, 3, 8), [x, 0.45, 4], [0, Math.PI / 2, 0]));
  group.add(new THREE.Mesh(merge(wire), new THREE.MeshStandardMaterial({ color: 0x6a6a6a, metalness: 0.7, roughness: 0.4 })));
  const fires = [];
  const wreck = (x, z, rot) => { const m = solid(merge([T(G.box(3, 1.4, 6), [0, 0.9, 0]), T(G.box(2, 0.9, 2.4), [0, 2, -0.6]), T(G.cyl(0.18, 0.18, 3.4, 8), [0, 2.1, 2], [Math.PI / 2, 0, 0])]), new THREE.MeshStandardMaterial({ color: 0x1a1814, roughness: 0.95 })); m.position.set(x, 0, z); m.rotation.y = rot; circle(x, z, 2.8); fires.push({ x, z, y: 2.4, s: 1.4 }); };
  wreck(-16, -18, 0.6); wreck(22, -48, -0.9); wreck(-28, -60, 1.9);
  // 宣告台：北方戰場中央，用惡魔骸骨與廢鐵堆成的高台
  {
    const plat = solid(merge([T(G.cyl(5, 6, 1.2, 10), [0, 0.6, 0]), T(G.cyl(3.4, 4.4, 1, 10), [0, 1.6, 0])]), new THREE.MeshStandardMaterial({ color: 0x2a2224, roughness: 0.9 }));
    plat.position.set(ARENA.x, 0, ARENA.z - 14);
    circle(ARENA.x, ARENA.z - 14, 5.5);
    const bones = [];
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; bones.push(T(G.cone(0.2, 3 + r() * 2, 5), [ARENA.x + Math.cos(a) * 5.5, 1.4, ARENA.z - 14 + Math.sin(a) * 5.5], [Math.cos(a) * 0.4, 0, -Math.sin(a) * 0.4])); }
    group.add(new THREE.Mesh(merge(bones), new THREE.MeshStandardMaterial({ color: 0xd8d0b8, roughness: 0.8 })));
    const banners = [];
    for (const s of [-1, 1]) banners.push(T(G.box(0.15, 10, 0.15), [ARENA.x + s * 3, 5, ARENA.z - 16]), T(G.box(2.4, 4, 0.05), [ARENA.x + s * 3 + s * 1.2, 7.6, ARENA.z - 16]));
    group.add(new THREE.Mesh(merge(banners), new THREE.MeshStandardMaterial({ color: 0x0a3a30, emissive: 0x0a3a30, emissiveIntensity: 0.6, side: THREE.DoubleSide })));
  }
  const fireLights = fires.map((f) => { const l = new THREE.PointLight(0xff7a2a, 12, 16, 1.6); l.position.set(f.x, f.y + 0.5, f.z); group.add(l); return { l, base: 12, ph: r() * 6 }; });

  // ---------------- 至高尊者的全息投影（內院中央，事件 council 時出現）
  const holoMat = new THREE.MeshBasicMaterial({ color: 0xffe8b0, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const holoEdge = new THREE.MeshBasicMaterial({ color: 0xffdc90, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, wireframe: true });
  const holo = new THREE.Group();
  holo.add(new THREE.Mesh(merge([T(G.cone(0.9, 3.2, 12), [0, 1.6, 0]), T(G.sphere(0.36, 12, 10), [0, 3.4, 0]), T(G.cone(0.38, 0.6, 10), [0, 3.75, -0.08], [-0.35, 0, 0]), T(G.box(0.5, 0.06, 0.36), [-0.5, 2.0, 0.4])]), holoMat));
  holo.add(new THREE.Mesh(merge([T(G.torus(1.2, 0.03, 4, 32), [0, 3.6, -0.4]), T(G.torus(1.55, 0.02, 4, 40), [0, 3.6, -0.45]), T(G.cyl(1.4, 1.4, 0.05, 32, true), [0, 0.03, 0])]), holoEdge));
  holo.scale.setScalar(2.2);
  holo.position.set(0, 0, 30); holo.rotation.y = Math.PI;
  holo.visible = false;
  group.add(holo);
  const holoLight = new THREE.PointLight(0xffdc90, 0, 18, 1.6); holoLight.position.set(0, 5, 30); group.add(holoLight);
  let holoOn = false, holoK = 0;

  // 遠方的裂隙
  const rift = new THREE.Mesh(new THREE.PlaneGeometry(240, 100), new THREE.MeshBasicMaterial({ map: riftTexture(), transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }));
  rift.position.set(0, 60, -180); rift.rotation.x = 0.3; group.add(rift);
  const riftGlow = new THREE.PointLight(0x30ffc8, 24, 140, 1.2); riftGlow.position.set(0, 30, -110); group.add(riftGlow);

  let fxT = 0;
  const baseAmb = ambient.intensity, baseHemi = hemi.intensity, baseKey = key.intensity;
  const isBlocked = (x, z) => { for (const b of blocks) if (x > b[0] - 1 && x < b[2] + 1 && z > b[1] - 1 && z < b[3] + 1) return true; return false; };
  return {
    id: 'frontFortress',
    group, occluders, towers,
    start: { x: 0, z: 46 },
    arena: ARENA,
    bossArea: { x: ARENA.x, z: ARENA.z, r: 20 },
    minimapBounds: B,
    mapBlocks: blocks,
    landmarks: [{ x: 0, z: 40, label: '要塞內院' }, { x: 0, z: 14, label: '主城門' }, { x: 0, z: -30, label: '無人地帶' }, { x: 0, z: -80, label: '宣告台' }],
    isBlocked,
    setCouncil(on) { holoOn = on; },
    update(dt, ctx, time) {
      const p = ctx.player.pos;
      key.position.set(p.x + 10, 60, p.z - 40);
      key.target.position.set(p.x, 0, p.z);
      for (const f of fireLights) f.l.intensity = f.base * (0.75 + Math.sin(time * 9 + f.ph) * 0.12 + Math.sin(time * 23 + f.ph * 2) * 0.1);
      for (const s of searchLights) {
        const a = Math.sin(time * 0.35 + s.ph) * 0.9;
        const tx = s.x * 0.3 + Math.sin(a) * 30, tz = -30 + Math.cos(a * 1.3) * 18;
        s.sl.target.position.set(tx, 0, tz);
      }
      // 砲台開火（還在運作時）
      for (const t of towers) {
        if (!t.gun || t.down) continue;
        t.fireT -= dt;
        if (t.fireT <= 0) {
          t.fireT = 1.6 + Math.random();
          let best = null, bd = 900;
          for (const e of ctx.enemies) if (e.alive && !e.dying && !e.structure && !e.isBoss) { const d = (e.pos.x - t.x) ** 2 + (e.pos.z - t.z) ** 2; if (d < bd && e.pos.z < t.z) { bd = d; best = e; } }
          const src = ctx.structures.find((s) => s.tower === t);
          if (best && src) {
            ctx.particles.emit({ x: t.x, y: 2.4, z: t.z - 3.6, count: 8, speed: 4, up: 0.5, color: 0xffd080, size: 0.35, life: 0.25 });
            const ex = best.pos.x, ez = best.pos.z;
            ctx.skills.after(0.25, () => {
              ctx.combat.area(ex, ez, 2.2, 60 + (ctx.progression.profile.level || 1) * 6, { targetFaction: 'enemy', source: src, knock: 4 });
              ctx.particles.emit({ x: ex, y: 0.6, z: ez, count: 18, radius: 0.8, speed: 5, up: 4, color: 0xffa040, size: 0.4, life: 0.5 });
            });
          }
        }
      }
      holoK = Math.max(0, Math.min(1, holoK + (holoOn ? dt * 0.8 : -dt)));
      holo.visible = holoK > 0.02;
      if (holo.visible) { holo.children[0].material.opacity = 0.3 * holoK * (0.85 + Math.sin(time * 7) * 0.1 + (Math.random() < 0.02 ? -0.3 : 0)); holo.position.y = Math.sin(time * 1.2) * 0.08; }
      holoLight.intensity = holoK * 10;
      riftGlow.intensity = 24 + Math.sin(time * 0.8) * 5;
      fxT -= dt;
      if (fxT <= 0) {
        fxT = 0.05;
        if (fires.length) { const f = fires[Math.floor(Math.random() * fires.length)]; ctx.particles.emit({ x: f.x + (Math.random() - 0.5) * f.s, y: f.y, z: f.z + (Math.random() - 0.5) * f.s, count: 2, radius: 0.4 * f.s, speed: 0.6, up: 2.5, color: Math.random() < 0.6 ? 0xff8a2a : 0xffc050, size: 0.4 * f.s, life: 0.7 }); }
        ctx.particles.emit({ x: p.x + (Math.random() - 0.5) * 30, y: 0.5 + Math.random() * 6, z: p.z + (Math.random() - 0.5) * 30, count: 1, speed: 0.2, up: 0.6, color: 0xa0a098, size: 0.12, life: 2.5, drag: 0 });
        if (holoK > 0.5) ctx.particles.emit({ x: (Math.random() - 0.5) * 3, y: Math.random() * 6, z: 30 + (Math.random() - 0.5) * 3, count: 1, speed: 0.1, up: 0.8, color: 0xffdc90, size: 0.18, life: 0.8, drag: 0 });
      }
      const dk = ctx.skills ? ctx.skills.darken : 0;
      ambient.intensity = baseAmb * (1 - dk * 0.7); hemi.intensity = baseHemi * (1 - dk * 0.7); key.intensity = baseKey * (1 - dk * 0.6);
    },
    setShadows(on) { key.castShadow = on; },
    dispose() { scene.remove(group); },
  };
}
