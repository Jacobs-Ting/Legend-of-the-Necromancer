// 第二十二章：混沌王座——混沌大帝的王座之間。
// 一座沒有屋頂的巨大殿堂：黑鐵地板、成排的靈魂容器柱，北端是用靈魂容器與廢鐵堆成的王座。
// 殿堂正上方，就是那道血紅色的鏡像裂縫——它比上一次看到時更大、更近。
// 由南往北：王座之門（起點）→ 親衛長廊（兩側是靈魂容器柱）→ 王座前的大廳（Boss 戰場）。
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
function floorTexture() {
  const r = rng(22);
  return canvasTex(512, 512, (g, S) => {
    g.fillStyle = '#2a2026'; g.fillRect(0, 0, S, S);
    const n = 4, c = S / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const v = 38 + r() * 12; g.fillStyle = `rgb(${v + 4},${v - 4},${v})`; g.fillRect(x * c + 3, y * c + 3, c - 6, c - 6);
      for (let i = 0; i < 200; i++) { g.fillStyle = `rgba(${20 + r() * 30},${16 + r() * 20},${20 + r() * 24},0.5)`; g.fillRect(x * c + 3 + r() * (c - 6), y * c + 3 + r() * (c - 6), 2, 2); }
    }
    g.strokeStyle = 'rgba(48,255,200,0.4)'; g.lineWidth = 1.5;
    for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(S / 2, S / 2, 60 + k * 50, 0, Math.PI * 2); g.stroke(); }
  });
}
function mirrorRiftTexture() {
  return canvasTex(1024, 1024, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    const r = rng(222);
    // 星形的裂口：從中心向外放射
    const pts = [];
    for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2, rr = (i % 2 ? 0.18 : 0.42) * W * (0.7 + r() * 0.5); pts.push([W / 2 + Math.cos(a) * rr, H / 2 + Math.sin(a) * rr]); }
    const path = () => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts) g.lineTo(p[0], p[1]); g.closePath(); };
    g.save(); path(); g.shadowColor = '#ff3050'; g.shadowBlur = 80; g.fillStyle = 'rgba(255,48,80,0.9)'; g.fill(); g.restore();
    g.save(); path(); g.clip();
    const gr = g.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, W / 2); gr.addColorStop(0, '#3a0610'); gr.addColorStop(1, '#0a0104'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    // 鏡像宇宙：倒過來的城市燈火與白骨城堡
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,${80 + r() * 80},${100 + r() * 60},${0.4 + r() * 0.5})`; g.fillRect(W * 0.2 + r() * W * 0.6, H * 0.25 + r() * H * 0.5, 2, 2); }
    g.fillStyle = 'rgba(255,110,130,0.5)';
    const cx = W / 2, cy = H / 2;
    for (const [dx, h] of [[-90, 110], [-45, 80], [0, 150], [45, 80], [90, 110]]) { g.fillRect(cx + dx - 12, cy - 60, 24, h); }
    g.restore();
    g.strokeStyle = 'rgba(255,230,235,0.95)'; g.lineWidth = 4; path(); g.stroke();
  });
}

export function buildThroneHall(scene, collision, quality) {
  const group = new THREE.Group();
  scene.add(group);
  const occluders = [];
  const blocks = [];
  const r = rng(222222);
  const B = { minX: -34, maxX: 34, minZ: -96, maxZ: 50 };
  collision.bounds = B;
  const ARENA = { x: 0, z: -58, r: 24 };
  const box = (x0, z0, x1, z1) => { collision.addBox((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2); blocks.push([x0, z0, x1, z1]); };
  const circle = (x, z, rr) => { collision.addCircle(x, z, rr); blocks.push([x - rr, z - rr, x + rr, z + rr]); };

  scene.background = new THREE.Color(0x0a0408);
  scene.fog = new THREE.FogExp2(0x1a0a10, 0.007);
  const hemi = new THREE.HemisphereLight(0xd8b8c8, 0x401820, 2.4);
  const ambient = new THREE.AmbientLight(0x604850, 1.9);
  const key = new THREE.DirectionalLight(0xff8090, 1.4);
  key.position.set(0, 70, -40);
  key.castShadow = quality.shadows;
  if (quality.shadows) {
    key.shadow.mapSize.set(2048, 2048);
    const c = key.shadow.camera;
    c.left = -30; c.right = 30; c.top = 30; c.bottom = -30; c.near = 10; c.far = 160;
    key.shadow.bias = -0.0008; key.shadow.normalBias = 0.04;
  }
  group.add(hemi, ambient, key, key.target);

  const ft = floorTexture(); ft.repeat.set(8, 16);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(70, 150), new THREE.MeshStandardMaterial({ map: ft, color: 0xd0c4c8, roughness: 0.45, metalness: 0.45, emissive: 0x30ffc8, emissiveMap: ft, emissiveIntensity: 0.12 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -23); floor.receiveShadow = true; group.add(floor);

  const iron = new THREE.MeshStandardMaterial({ color: 0x2a2428, metalness: 0.6, roughness: 0.45 });
  const pearl = new THREE.MeshStandardMaterial({ color: 0xb0b2be, metalness: 0.4, roughness: 0.3 });
  const soulMat = new THREE.MeshStandardMaterial({ color: 0x203040, emissive: 0x8ac8ff, emissiveIntensity: 1.6, transparent: true, opacity: 0.9 });
  const glow = new THREE.MeshStandardMaterial({ color: 0x062420, emissive: 0x30ffc8, emissiveIntensity: 1.6 });
  const banner = new THREE.MeshStandardMaterial({ color: 0x0a3a30, emissive: 0x0a3a30, emissiveIntensity: 0.5, side: THREE.DoubleSide });

  // 外牆
  for (const [x0, z0, x1, z1] of [[-35, -97, -33, 50], [33, -97, 35, 50], [-33, -97, 33, -95]]) {
    const g = new THREE.Group();
    const m = new THREE.Mesh(G.box(x1 - x0, 14, z1 - z0), iron); m.position.set((x0 + x1) / 2, 7, (z0 + z1) / 2); g.add(m);
    g.userData.occluder = true; occluders.push(g); group.add(g);
    box(x0, z0, x1, z1);
  }
  // 王座之門（南端，起點後方）
  group.add(new THREE.Mesh(merge([T(G.box(5, 18, 4), [-10, 9, 48]), T(G.box(5, 18, 4), [10, 9, 48]), T(G.box(25, 4, 4), [0, 18, 48])]), iron));
  box(-12.5, 46, 12.5, 50);
  // 親衛長廊：兩排靈魂容器柱與混沌軍旗
  const cols = [], glass = [], ban = [];
  for (let z = 36; z >= -24; z -= 10) for (const s of [-1, 1]) {
    const x = s * 14;
    cols.push(T(G.cyl(1.4, 1.6, 1, 10), [x, 0.5, z]), T(G.cyl(1.4, 1.4, 1, 10), [x, 15.5, z]));
    for (let l = 0; l < 7; l++) { cols.push(T(G.cyl(1.1, 1.1, 0.25, 10), [x, 1.3 + l * 2, z])); glass.push(T(G.cyl(0.9, 0.9, 1.75, 10), [x, 2.3 + l * 2, z])); }
    ban.push(T(G.box(0.05, 6, 2.4), [x - s * 1.6, 9, z]));
    circle(x, z, 1.6);
  }
  group.add(new THREE.Mesh(merge(cols), pearl), new THREE.Mesh(merge(glass), soulMat), new THREE.Mesh(merge(ban), banner));
  // 長廊上的紅毯（暗紅血肉色）
  const carpet = new THREE.Mesh(G.box(8, 0.05, 74), new THREE.MeshStandardMaterial({ color: 0x4a1418, roughness: 0.8 }));
  carpet.position.set(0, 0.03, 8); group.add(carpet);
  // ---------------- 王座前的大廳
  group.add(new THREE.Mesh(T(G.torus(ARENA.r, 0.14, 4, 120), [ARENA.x, 0.05, ARENA.z], [Math.PI / 2, 0, 0]), glow));
  group.add(new THREE.Mesh(T(G.torus(ARENA.r * 0.55, 0.08, 4, 96), [ARENA.x, 0.05, ARENA.z], [Math.PI / 2, 0, 0]), glow));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = ARENA.x + Math.cos(a) * (ARENA.r + 3), z = ARENA.z + Math.sin(a) * (ARENA.r + 3);
    if (z < -84) continue;
    group.add(new THREE.Mesh(merge([T(G.cyl(1.2, 1.4, 12, 8), [x, 6, z]), T(G.oct(1.2), [x, 13, z], [0, 0, 0], [0.7, 1.8, 0.7])]), iron));
    group.add(new THREE.Mesh(T(G.oct(0.7), [x, 13, z], [0, 0, 0], [0.7, 1.8, 0.7]), glow));
    circle(x, z, 1.3);
  }
  // 王座：靈魂容器與廢鐵堆成的高台，椅背是三根巨大的裂隙結晶
  {
    const g = new THREE.Group();
    const steps = [];
    for (let i = 0; i < 5; i++) steps.push(T(G.box(22 - i * 3, 1, 8 - i * 0.8), [0, 0.5 + i, -i * 0.6]));
    g.add(new THREE.Mesh(merge(steps), iron));
    const cans = [], cg = [];
    for (let i = 0; i < 14; i++) { const x = (i - 6.5) * 1.6, y = 1.2 + (i % 3) * 1.6; cans.push(T(G.cyl(0.8, 0.8, 1.4, 10), [x, y, 2.2], [Math.PI / 2, 0, 0])); cg.push(T(G.cyl(0.55, 0.55, 1.44, 10), [x, y, 2.2], [Math.PI / 2, 0, 0])); }
    g.add(new THREE.Mesh(merge(cans), pearl), new THREE.Mesh(merge(cg), soulMat));
    g.add(new THREE.Mesh(merge([T(G.box(6, 2, 4), [0, 6, -2]), T(G.box(6, 8, 1.2), [0, 10, -3.6])]), iron));
    g.add(new THREE.Mesh(merge([T(G.oct(1.4), [0, 17, -3.6], [0, 0, 0], [0.7, 3.4, 0.7]), T(G.oct(1), [-3, 14, -3.4], [0, 0, 0.3], [0.7, 3, 0.7]), T(G.oct(1), [3, 14, -3.4], [0, 0, -0.3], [0.7, 3, 0.7])]), glow));
    g.position.set(0, 0, -90); group.add(g);
    box(-11, -94, 11, -86);
  }
  // 頭頂的鏡像裂縫
  const riftMat = new THREE.MeshBasicMaterial({ map: mirrorRiftTexture(), transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const rift = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), riftMat);
  rift.position.set(0, 70, -80); rift.rotation.x = Math.PI / 2 - 0.5;
  group.add(rift);
  const riftGlow = new THREE.PointLight(0xff3050, 30, 140, 1.2); riftGlow.position.set(0, 36, -70); group.add(riftGlow);
  // 鏡像之手（終盤演出用）：從裂縫伸出的一隻半透明的手
  const handMat = new THREE.MeshBasicMaterial({ color: 0xff3050, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const hand = new THREE.Group();
  hand.add(new THREE.Mesh(merge([T(G.box(3, 0.8, 3.4), [0, 0, 0]), T(G.cyl(0.9, 1.1, 8, 10), [0, 0, 5.6], [Math.PI / 2, 0, 0]), ...[-1.1, -0.37, 0.37, 1.1].map((x, i) => T(G.box(0.55, 0.5, 2.6 - Math.abs(i - 1.5) * 0.3), [x, 0, -2.6])), T(G.box(0.6, 0.5, 2), [-1.9, 0, -0.6], [0, 0.6, 0])]), handMat));
  hand.position.set(0, 60, -70); hand.rotation.x = 0.9; hand.scale.setScalar(1.6);
  hand.visible = false;
  group.add(hand);
  let handT = -1;

  const lights = [];
  const addLight = (x, y, z, c, i, d) => { const l = new THREE.PointLight(c, i, d, 1.6); l.position.set(x, y, z); group.add(l); lights.push({ l, base: i, ph: r() * 6 }); };
  addLight(0, 8, 30, 0x8ac8ff, 10, 30); addLight(0, 8, 0, 0x8ac8ff, 10, 30); addLight(0, 10, -40, 0x30ffc8, 12, 36); addLight(0, 12, -70, 0xff6070, 14, 40);

  let fxT = 0;
  const baseAmb = ambient.intensity, baseHemi = hemi.intensity, baseKey = key.intensity;
  const isBlocked = (x, z) => { for (const b of blocks) if (x > b[0] - 1 && x < b[2] + 1 && z > b[1] - 1 && z < b[3] + 1) return true; return false; };
  return {
    id: 'throneHall',
    group, occluders,
    start: { x: 0, z: 40 },
    arena: ARENA,
    bossArea: { x: ARENA.x, z: ARENA.z, r: 22 },
    minimapBounds: B,
    mapBlocks: blocks,
    landmarks: [{ x: 0, z: 40, label: '王座之門' }, { x: 0, z: 6, label: '親衛長廊' }, { x: 0, z: -58, label: '王座大廳' }, { x: 0, z: -90, label: '混沌王座' }],
    isBlocked,
    /** 終盤演出：鏡像之手從裂縫伸下來，然後縮回去 */
    reachHand() { handT = 0; hand.visible = true; },
    update(dt, ctx, time) {
      const p = ctx.player.pos;
      key.position.set(p.x, 70, p.z - 40);
      key.target.position.set(p.x, 0, p.z);
      for (const l of lights) l.l.intensity = l.base * (0.88 + Math.sin(time * 1.5 + l.ph) * 0.12);
      soulMat.emissiveIntensity = 1.4 + Math.sin(time * 1.3) * 0.3;
      riftGlow.intensity = 30 + Math.sin(time * 0.8) * 10 + (handT >= 0 ? 30 : 0);
      rift.rotation.z += dt * 0.02;
      if (handT >= 0) {
        handT += dt;
        const k = handT < 2.4 ? handT / 2.4 : handT < 4.2 ? 1 : Math.max(0, 1 - (handT - 4.2) / 1.6);
        hand.position.y = 60 - k * 38;
        handMat.opacity = 0.55 * k;
        if (Math.random() < 0.6) ctx.particles.emit({ x: hand.position.x + (Math.random() - 0.5) * 4, y: hand.position.y - 2, z: hand.position.z + (Math.random() - 0.5) * 4, count: 2, speed: 1, up: -2, color: 0xff4060, size: 0.4, life: 0.8, drag: 0 });
        if (handT > 5.8) { handT = -1; hand.visible = false; }
      }
      fxT -= dt;
      if (fxT <= 0) {
        fxT = 0.06;
        ctx.particles.emit({ x: p.x + (Math.random() - 0.5) * 30, y: 0.3 + Math.random() * 5, z: p.z + (Math.random() - 0.5) * 30, count: 1, speed: 0.15, up: 0.7, color: Math.random() < 0.5 ? 0x8ac8ff : 0xff4060, size: 0.15, life: 2.5, drag: 0 });
      }
      const dk = ctx.skills ? ctx.skills.darken : 0;
      ambient.intensity = baseAmb * (1 - dk * 0.7); hemi.intensity = baseHemi * (1 - dk * 0.7); key.intensity = baseKey * (1 - dk * 0.6);
    },
    setShadows(on) { key.castShadow = on; },
    dispose() { scene.remove(group); },
  };
}
