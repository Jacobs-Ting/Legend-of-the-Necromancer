// 第十一章：方舟地表防線——方舟的入口艙口位在中央，三座屏蔽塔撐起一層紫色的訊號屏蔽力場。
// 外圈是混凝土防線（留有缺口）、沙包、防空砲與探照燈；遠處是廢墟都市的剪影。賽博亡靈從四面八方湧入。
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
function groundTexture(seed) {
  const r = rng(seed);
  return canvasTex(512, 512, (g, S) => {
    g.fillStyle = '#3a3630'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 9000; i++) { const v = 44 + r() * 36; g.fillStyle = `rgba(${v + 4},${v},${v - 6},${0.4 * r()})`; g.fillRect(r() * S, r() * S, 1 + r() * 3, 1 + r() * 3); }
    for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(${40 + r() * 20},${42 + r() * 18},${46 + r() * 16},0.55)`; g.fillRect(r() * S, r() * S, 40 + r() * 110, 30 + r() * 80); }
    for (let i = 0; i < 18; i++) { const x = r() * S, y = r() * S, rr = 14 + r() * 40; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(16,14,12,0.6)'); gr.addColorStop(1, 'rgba(16,14,12,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    g.strokeStyle = 'rgba(10,9,8,0.7)';
    for (let k = 0; k < 20; k++) { let x = r() * S, y = r() * S; g.lineWidth = 1 + r() * 1.5; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 6; j++) { x += (r() - 0.5) * 50; y += (r() - 0.5) * 50; g.lineTo(x, y); } g.stroke(); }
  });
}

/** 屏蔽塔：鋼骨塔架＋頂端的紫色發射環 */
function shieldTower(M) {
  const g = new THREE.Group();
  const legs = [];
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; legs.push(T(G.cyl(0.14, 0.2, 10, 6), [Math.cos(a) * 1.1, 5, Math.sin(a) * 1.1], [Math.sin(a) * 0.09, 0, -Math.cos(a) * 0.09])); }
  for (let k = 0; k < 5; k++) legs.push(T(G.torus(1.25 - k * 0.12, 0.06, 4, 4), [0, 1.5 + k * 1.9, 0], [Math.PI / 2, 0, Math.PI / 4]));
  g.add(new THREE.Mesh(merge([T(G.cyl(2.2, 2.4, 0.5, 8), [0, 0.25, 0]), ...legs]), M.steel));
  const emMat = new THREE.MeshStandardMaterial({ color: 0x200830, emissive: 0xb060ff, emissiveIntensity: 2.2 });
  const em = new THREE.Mesh(merge([T(G.torus(1.3, 0.16, 8, 24), [0, 10.3, 0], [Math.PI / 2, 0, 0]), T(G.sphere(0.5, 12, 9), [0, 10.9, 0])]), emMat);
  g.add(em);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 1.4, 10, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xa060ff, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.y = 5.5; g.add(beam);
  const light = new THREE.PointLight(0xa060ff, 14, 16, 1.6);
  light.position.y = 10.5; g.add(light);
  // 沙包圍
  const bags = [];
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; bags.push(T(G.capsule(0.3, 0.7, 3, 6), [Math.cos(a) * 3.3, 0.3, Math.sin(a) * 3.3], [0, -a, Math.PI / 2])); }
  g.add(new THREE.Mesh(merge(bags), new THREE.MeshStandardMaterial({ color: 0x6a6048, roughness: 1 })));
  return { g, emMat, beam, light };
}

export function buildArkSurface(scene, collision, quality) {
  const M = envMaterials();
  const group = new THREE.Group();
  scene.add(group);
  const occluders = [];
  const blocks = [];
  const r = rng(1111);
  const B = { minX: -42, maxX: 42, minZ: -42, maxZ: 42 };
  collision.bounds = B;
  const ARENA = { x: 0, z: 0, r: 30 };
  const box = (x0, z0, x1, z1) => { collision.addBox((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2); blocks.push([x0, z0, x1, z1]); };
  const circle = (x, z, rr) => collision.addCircle(x, z, rr);

  scene.background = new THREE.Color(0x07070c);
  scene.fog = new THREE.FogExp2(0x100c16, 0.011);
  const hemi = new THREE.HemisphereLight(0xa8a0d0, 0x24201c, 1.9);
  const ambient = new THREE.AmbientLight(0x443e58, 1.5);
  const key = new THREE.DirectionalLight(0xc0b8ff, 1.6);
  key.position.set(-20, 60, 30);
  key.castShadow = quality.shadows;
  if (quality.shadows) {
    key.shadow.mapSize.set(2048, 2048);
    const c = key.shadow.camera;
    c.left = -32; c.right = 32; c.top = 32; c.bottom = -32; c.near = 10; c.far = 150;
    key.shadow.bias = -0.0008; key.shadow.normalBias = 0.04;
  }
  group.add(hemi, ambient, key, key.target);

  const gt = groundTexture(13); gt.repeat.set(9, 9);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ map: gt, color: 0xc8c0b8, roughness: 0.95 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
  group.add(ground);

  // ---------------- 中央：方舟入口艙口（編譯伺服器所在的地堡）
  {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(merge([T(G.cyl(4.2, 4.8, 1.0, 20), [0, 0.5, 0]), T(G.cyl(3.0, 3.2, 0.5, 20), [0, 1.2, 0]), T(G.box(0.4, 7, 0.4), [2.2, 4.5, -1.6]), T(G.box(2.2, 0.15, 0.15), [2.2, 7.5, -1.6])]), M.steel));
    const hatch = new THREE.Mesh(merge([T(G.cyl(2.4, 2.4, 0.2, 20), [0, 1.5, 0]), T(G.torus(2.0, 0.12, 6, 24), [0, 1.62, 0], [Math.PI / 2, 0, 0])]), M.iron);
    g.add(hatch);
    const lampMat = new THREE.MeshStandardMaterial({ color: 0x043010, emissive: 0x40ff70, emissiveIntensity: 2.2 });
    const lamp = new THREE.Mesh(G.sphere(0.18, 8, 6), lampMat); lamp.position.set(2.2, 8.1, -1.6); g.add(lamp);
    group.add(g);
    circle(0, 0, 4.4);
    var hatchLamp = lamp;
  }
  // ---------------- 屏蔽塔與力場
  const towers = [];
  const towerDefs = [{ x: 0, z: -17, name: '北塔' }, { x: 15, z: 10, name: '東塔' }, { x: -15, z: 10, name: '西塔' }];
  for (const t of towerDefs) {
    const tw = shieldTower(M);
    tw.g.position.set(t.x, 0, t.z);
    group.add(tw.g);
    circle(t.x, t.z, 2.4);
    const def = {
      ...t,
      setHp(k, hit) { tw.emMat.emissiveIntensity = 0.6 + k * 1.8 + (hit ? 1 : 0); tw.light.intensity = 4 + k * 12; },
      setState(st) { const on = st === 'on'; tw.beam.visible = on; tw.emMat.emissive.setHex(on ? 0xb060ff : 0x401020); },
    };
    towers.push(def);
  }
  const domeMat = new THREE.MeshBasicMaterial({ color: 0x8a50ff, transparent: true, opacity: 0.03, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.FrontSide });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(27, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
  dome.position.y = -4;
  group.add(dome);
  const domeGrid = new THREE.Mesh(new THREE.SphereGeometry(27.1, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xa070ff, wireframe: true, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false }));
  domeGrid.position.y = -4;
  group.add(domeGrid);

  // ---------------- 外圈混凝土防線（留有缺口）
  const barriers = [];
  const R0 = 31;
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    if (i % 5 === 0 || i % 5 === 1) continue; // 缺口（八個方向）
    const x = Math.cos(a) * R0, z = Math.sin(a) * R0;
    barriers.push(T(merge([T(G.box(0.7, 1.1, 4.4), [0, 0.55, 0]), T(G.box(1.1, 0.25, 4.4), [0, 0.12, 0])]), [x, 0, z], [0, -a, 0]));
    circle(x, z, 1.4); circle(x + Math.sin(a) * 1.4, z - Math.cos(a) * 1.4, 1.0); circle(x - Math.sin(a) * 1.4, z + Math.cos(a) * 1.4, 1.0);
  }
  group.add(new THREE.Mesh(merge(barriers), M.concrete));
  // 防空砲與探照燈
  const lights = [];
  const searchCones = [];
  for (const [x, z] of [[-24, -20], [24, -20], [0, 26]]) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(merge([T(G.cyl(1.3, 1.5, 0.6, 10), [0, 0.3, 0]), T(G.box(1.2, 0.9, 1.4), [0, 1.0, 0]), T(G.cyl(0.12, 0.12, 3.2, 6), [0.3, 2.2, 0.6], [-0.7, 0, 0]), T(G.cyl(0.12, 0.12, 3.2, 6), [-0.3, 2.2, 0.6], [-0.7, 0, 0])]), M.steel));
    g.position.set(x, 0, z); g.rotation.y = Math.atan2(-x, -z) + Math.PI;
    group.add(g); circle(x, z, 1.6);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(4, 40, 16, 1, true).translate(0, -20, 0), new THREE.MeshBasicMaterial({ color: 0xd8e8ff, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    cone.position.set(x, 1.8, z);
    group.add(cone);
    searchCones.push({ cone, ph: r() * 6 });
  }
  // 廢棄車輛與燃燒的殘骸
  const fires = [];
  const wreck = [];
  for (let i = 0; i < 14; i++) {
    const a = r() * Math.PI * 2, rr = 34 + r() * 6;
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    wreck.push(T(merge([T(G.box(2, 0.7, 4.2), [0, 0.5, 0]), T(G.box(1.7, 0.6, 2), [0, 1.1, -0.3])]), [x, 0, z], [r() * 0.3, r() * 6, r() * 0.3]));
    circle(x, z, 1.8);
    if (i % 3 === 0) fires.push([x, z]);
  }
  for (let i = 0; i < 8; i++) { const a = r() * Math.PI * 2, rr = 12 + r() * 14; const x = Math.cos(a) * rr, z = Math.sin(a) * rr; wreck.push(T(G.dodeca(0.6 + r() * 0.8), [x, 0.3, z], [r() * 3, r() * 3, 0], [1.4, 0.6, 1])); }
  group.add(new THREE.Mesh(merge(wreck), M.burnt));
  // 遠處的廢墟都市剪影
  const sky = [];
  for (let i = 0; i < 46; i++) { const a = (i / 46) * Math.PI * 2 + r() * 0.08, rr = 70 + r() * 25, h = 20 + r() * 60, w = 8 + r() * 12; sky.push(T(G.box(w, h, w), [Math.cos(a) * rr, h / 2, Math.sin(a) * rr], [0, r() * 3, 0])); }
  group.add(new THREE.Mesh(merge(sky), new THREE.MeshStandardMaterial({ color: 0x0c0c14, roughness: 1 })));
  // 遠方的靈魂石信標（紅光）
  for (const [x, z] of [[-60, -70], [75, -40], [40, 80]]) {
    const m = new THREE.Mesh(G.ico(2.6, 1), M.soulStone); m.position.set(x, 50, z); m.scale.set(1, 1.6, 1); group.add(m);
  }
  const addLight = (x, y, z, c, i, d) => { const l = new THREE.PointLight(c, i, d, 1.6); l.position.set(x, y, z); group.add(l); lights.push({ l, base: i, ph: r() * 10 }); };
  addLight(0, 8, 0, 0x60ff90, 10, 18);
  for (const [x, z] of fires.slice(0, 4)) addLight(x, 2, z, 0xff7a30, 12, 14);

  let fxT = 0;
  const baseAmb = ambient.intensity, baseHemi = hemi.intensity, baseKey = key.intensity;
  const isBlocked = (x, z) => { const d = Math.hypot(x, z); if (d < 5) return true; for (const t of towerDefs) if (Math.hypot(x - t.x, z - t.z) < 3.5) return true; return false; };
  return {
    id: 'arkSurface',
    group, occluders,
    start: { x: 0, z: 7 },
    arena: ARENA,
    towers,
    minimapBounds: B,
    mapPaths: [[-42, -42, 42, 42]],
    mapBlocks: blocks,
    landmarks: [{ x: 0, z: 3, label: '方舟入口' }, ...towerDefs.map((t) => ({ x: t.x, z: t.z - 4, label: t.name }))],
    hazards: [],
    isBlocked,
    /** 敵人從防線外湧入 */
    edgePoint() { const a = Math.random() * Math.PI * 2, rr = 37 + Math.random() * 3; return { x: Math.max(B.minX + 2, Math.min(B.maxX - 2, Math.cos(a) * rr)), z: Math.max(B.minZ + 2, Math.min(B.maxZ - 2, Math.sin(a) * rr)) }; },
    update(dt, ctx, time) {
      const p = ctx.player.pos;
      key.position.set(p.x - 20, 60, p.z + 30);
      key.target.position.set(p.x, 0, p.z);
      for (const l of lights) l.l.intensity = l.base * (0.8 + Math.sin(time * 7 + l.ph) * 0.12 + Math.sin(time * 13 + l.ph) * 0.08);
      for (const s of searchCones) { s.cone.rotation.set(0.5 + Math.sin(time * 0.3 + s.ph) * 0.3, time * 0.25 + s.ph, 0); }
      const on = ctx.defense ? ctx.defense.alive().length / 3 : 1;
      domeMat.opacity = 0.008 + on * 0.022 + Math.sin(time * 2) * 0.004;
      domeGrid.material.opacity = 0.01 + on * 0.025;
      dome.rotation.y += dt * 0.05; domeGrid.rotation.y -= dt * 0.03;
      hatchLamp.visible = Math.sin(time * 4) > -0.4;
      fxT -= dt;
      if (fxT <= 0) {
        fxT = 0.04;
        for (let i = 0; i < 2; i++) ctx.particles.emit({ x: p.x + (Math.random() - 0.5) * 36, y: 11 + Math.random() * 4, z: p.z + (Math.random() - 0.5) * 36, count: 1, speed: 0, up: -16, color: 0x8a88a8, size: 0.07, life: 0.8, drag: 0 });
        const f = fires[Math.floor(Math.random() * fires.length)];
        if (f) ctx.particles.emit({ x: f[0] + (Math.random() - 0.5) * 1.5, y: 1.2, z: f[1] + (Math.random() - 0.5) * 1.5, count: 2, speed: 0.6, up: 2.5, color: Math.random() < 0.5 ? 0xff7a30 : 0xffb040, size: 0.5, size1: 0.1, life: 0.8, drag: 0.4 });
      }
      const dk = ctx.skills ? ctx.skills.darken : 0;
      const k = 1 - dk * 0.7;
      ambient.intensity = baseAmb * k; hemi.intensity = baseHemi * k; key.intensity = baseKey * (1 - dk * 0.6);
    },
    setShadows(on) { key.castShadow = on; },
    dispose() { scene.remove(group); group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); },
  };
}
