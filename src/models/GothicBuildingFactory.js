// 哥德式建築與墓園場景物件（程序化建模）
import * as THREE from 'three';
import { G, T, merge, featherFan } from './geo.js';
import { stoneTexture, stainedGlassTexture, baseMaterials } from './Materials.js';

const PI = Math.PI;
let M = null;

function plasterTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#c8c0ac'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 260; i++) {
    const v = Math.random();
    g.fillStyle = v < 0.5 ? `rgba(90,80,60,${Math.random() * 0.18})` : `rgba(60,70,40,${Math.random() * 0.15})`;
    const r = 2 + Math.random() * 12;
    g.beginPath(); g.arc(Math.random() * 128, Math.random() * 128, r, 0, Math.PI * 2); g.fill();
  }
  // 由下往上的污漬
  const gr = g.createLinearGradient(0, 128, 0, 60);
  gr.addColorStop(0, 'rgba(40,46,30,0.55)'); gr.addColorStop(1, 'rgba(40,46,30,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function envMaterials() {
  if (M) return M;
  const st = stoneTexture(3);
  const st2 = stoneTexture(9, [52, 50, 58]);
  const glass = stainedGlassTexture(5);
  M = {
    stone: new THREE.MeshStandardMaterial({ map: st, color: 0x9a96a4, roughness: 0.92 }),
    darkStone: new THREE.MeshStandardMaterial({ map: st2, color: 0x7a7686, roughness: 0.95 }),
    tomb: new THREE.MeshStandardMaterial({ color: 0x6e6c76, roughness: 0.9 }),
    tombMoss: new THREE.MeshStandardMaterial({ color: 0x57604e, roughness: 0.95 }),
    roof: new THREE.MeshStandardMaterial({ color: 0x24222c, roughness: 0.8, metalness: 0.2 }),
    iron: new THREE.MeshStandardMaterial({ color: 0x1c1b20, roughness: 0.55, metalness: 0.8 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x2b2420, roughness: 0.95 }),
    tree: new THREE.MeshStandardMaterial({ color: 0x1e1a18, roughness: 1 }),
    glass: new THREE.MeshStandardMaterial({ map: glass, emissive: 0xffffff, emissiveMap: glass, emissiveIntensity: 0.9, roughness: 0.4 }),
    candle: new THREE.MeshStandardMaterial({ color: 0xffd0a0, emissive: 0xffa040, emissiveIntensity: 3 }),
    wisp: new THREE.MeshBasicMaterial({ color: 0xc080ff }),
    crystal: new THREE.MeshStandardMaterial({ color: 0x3a1050, emissive: 0x9a40ff, emissiveIntensity: 1.8, roughness: 0.2, metalness: 0.3 }),
    gold: baseMaterials().gold,
    bone: baseMaterials().bone,
    cloth: new THREE.MeshStandardMaterial({ color: 0x3a1630, roughness: 0.9, side: THREE.DoubleSide }),
    plaster: new THREE.MeshStandardMaterial({ map: plasterTexture(), color: 0xb8b2a0, roughness: 0.95 }),
    beam: new THREE.MeshStandardMaterial({ color: 0x2a1c14, roughness: 0.9 }),
    thatch: new THREE.MeshStandardMaterial({ color: 0x3e3426, roughness: 1 }),
    burnt: new THREE.MeshStandardMaterial({ color: 0x16120f, roughness: 1 }),
    windowLit: new THREE.MeshStandardMaterial({ color: 0x402010, emissive: 0xffa040, emissiveIntensity: 1.6 }),
    windowDark: new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.6 }),
    toxicLiquid: new THREE.MeshStandardMaterial({ color: 0x1a3008, emissive: 0x6aff30, emissiveIntensity: 1.8, roughness: 0.3 }),
    fire: new THREE.MeshStandardMaterial({ color: 0x401000, emissive: 0xff7020, emissiveIntensity: 2.5 }),
    hay: new THREE.MeshStandardMaterial({ color: 0x6a5a30, roughness: 1 }),
    // 第四章：深淵魔窟
    caveRock: new THREE.MeshStandardMaterial({ map: st2, color: 0x5a5262, roughness: 0.95 }),
    obsidian: new THREE.MeshStandardMaterial({ color: 0x1a1620, roughness: 0.25, metalness: 0.4 }),
    lavaGlow: new THREE.MeshStandardMaterial({ color: 0x3a0c00, emissive: 0xff4a08, emissiveIntensity: 1.3, roughness: 0.6 }),
    abyssCrystal: new THREE.MeshStandardMaterial({ color: 0x3a1858, emissive: 0x8a38e0, emissiveIntensity: 0.75, roughness: 0.15, metalness: 0.3 }),
    ancientBone: new THREE.MeshStandardMaterial({ color: 0xb8ab90, roughness: 0.85 }),
    // 第五章：永夜皇城
    bloodGlow: new THREE.MeshStandardMaterial({ color: 0x300008, emissive: 0xff2030, emissiveIntensity: 1.6 }),
    bloodCrystal: new THREE.MeshStandardMaterial({ color: 0x40000c, emissive: 0xe01838, emissiveIntensity: 0.9, roughness: 0.15, metalness: 0.3 }),
    banner: new THREE.MeshStandardMaterial({ color: 0x6a0e1a, roughness: 0.85, side: THREE.DoubleSide }),
    blackStone: new THREE.MeshStandardMaterial({ map: st2, color: 0x4a4652, roughness: 0.9 }),
    // 第六章：終結之地
    chaosFlesh: new THREE.MeshStandardMaterial({ color: 0x1e2a2a, roughness: 0.5, metalness: 0.1, emissive: 0x0a1a18, emissiveIntensity: 0.6 }),
    chaosHide: new THREE.MeshStandardMaterial({ color: 0x2a1f34, roughness: 0.4, metalness: 0.25, emissive: 0x12061e, emissiveIntensity: 0.6 }),
    voidGlow: new THREE.MeshStandardMaterial({ color: 0x062420, emissive: 0x30ffc8, emissiveIntensity: 1.8 }),
    chaosEye: new THREE.MeshStandardMaterial({ color: 0x404000, emissive: 0xd8ff40, emissiveIntensity: 2.2, roughness: 0.2 }),
    soulGlow: new THREE.MeshStandardMaterial({ color: 0x1a0830, emissive: 0xb060ff, emissiveIntensity: 1.6, transparent: true, opacity: 0.85 }),
    voidRock: new THREE.MeshStandardMaterial({ map: st2, color: 0x3a3448, roughness: 0.9 }),
    cobble: new THREE.MeshStandardMaterial({ map: st, color: 0x6a6470, roughness: 0.95 }),
    // 第二部：賽博亡靈時代
    concrete: new THREE.MeshStandardMaterial({ map: st2, color: 0x6a6c72, roughness: 0.95 }),
    asphalt: new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.92 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x3a3e46, roughness: 0.4, metalness: 0.8 }),
    darkGlass: new THREE.MeshStandardMaterial({ color: 0x0c1218, roughness: 0.15, metalness: 0.6 }),
    soulStone: new THREE.MeshStandardMaterial({ color: 0x043040, emissive: 0x40e8ff, emissiveIntensity: 2.0, roughness: 0.15 }),
    neonRed: new THREE.MeshStandardMaterial({ color: 0x300008, emissive: 0xff2a48, emissiveIntensity: 2.2 }),
    neonCyan: new THREE.MeshStandardMaterial({ color: 0x042030, emissive: 0x38d8ff, emissiveIntensity: 2.0 }),
    neonPink: new THREE.MeshStandardMaterial({ color: 0x300020, emissive: 0xff40c0, emissiveIntensity: 1.8 }),
    neonViolet: new THREE.MeshStandardMaterial({ color: 0x200830, emissive: 0xb060ff, emissiveIntensity: 2.2 }),
  };
  return M;
}

function mesh(geo, mat, cast = true, recv = true) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast;
  m.receiveShadow = recv;
  return m;
}

/** 尖拱外形（2D shape） */
function lancetShape(w, h) {
  const s = new THREE.Shape();
  const hs = Math.max(0, h - 0.866 * w);
  s.moveTo(-w / 2, 0);
  s.lineTo(-w / 2, hs);
  s.absarc(w / 2, hs, w, PI, (2 * PI) / 3, true);
  s.absarc(-w / 2, hs, w, PI / 3, 0, true);
  s.lineTo(w / 2, 0);
  s.lineTo(-w / 2, 0);
  return s;
}
function lancet(w, h, depth) {
  return G.extrude(lancetShape(w, h), depth);
}

/** 三角屋頂稜柱 */
function prismRoof(w, h, len) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(0, h); s.lineTo(w / 2, 0); s.lineTo(-w / 2, 0);
  return T(G.extrude(s, len), [0, 0, -len / 2]);
}

export const GothicBuildingFactory = {
  // ------------------------------------------------- 墓碑變體（供 InstancedMesh）
  tombstoneGeos() {
    return [
      merge([T(G.box(0.7, 0.9, 0.16), [0, 0.45, 0]), T(G.cyl(0.35, 0.35, 0.16, 12, false), [0, 0.9, 0], [PI / 2, 0, 0]), T(G.box(0.85, 0.12, 0.3), [0, 0.06, 0])]),
      merge([T(G.box(0.16, 1.5, 0.16), [0, 0.75, 0]), T(G.box(0.75, 0.16, 0.16), [0, 1.1, 0]), T(G.box(0.5, 0.2, 0.4), [0, 0.1, 0])]),
      merge([T(G.cyl(0.14, 0.24, 1.6, 4), [0, 0.8, 0], [0, PI / 4, 0]), T(G.cone(0.17, 0.35, 4), [0, 1.77, 0], [0, PI / 4, 0]), T(G.box(0.6, 0.25, 0.6), [0, 0.12, 0])]),
      merge([T(G.box(0.6, 0.55, 0.16), [0, 0.27, 0], [0, 0, 0.15]), T(G.box(0.35, 0.2, 0.14), [0.4, 0.07, 0.15], [0.3, 0.5, 1.2])]),
      merge([T(lancet(0.7, 1.3, 0.18), [0, 0, -0.09]), T(G.box(0.9, 0.14, 0.34), [0, 0.07, 0])]),
    ];
  },
  sarcophagus() {
    const m = envMaterials();
    const g = new THREE.Group();
    g.add(mesh(T(G.box(1.1, 0.7, 2.3), [0, 0.35, 0]), m.tomb));
    g.add(mesh(T(G.box(1.25, 0.14, 2.45), [0, 0.77, 0], [0, 0, 0.05]), m.darkStone));
    g.add(mesh(merge([T(G.box(0.12, 0.6, 0.12), [0, 0.96, 0.6]), T(G.box(0.4, 0.1, 0.12), [0, 1.05, 0.6]), T(G.box(0.9, 0.08, 0.05), [0, 0.4, 1.16])]), m.tombMoss));
    return g;
  },
  deadTreeGeo(seed = 1) {
    let s = seed * 9301 + 49297;
    const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    const parts = [];
    const branch = (p, dir, len, r, depth) => {
      const end = p.clone().addScaledVector(dir, len);
      const mid = p.clone().add(end).multiplyScalar(0.5);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      const e = new THREE.Euler().setFromQuaternion(q);
      parts.push(T(G.cyl(r * 0.65, r, len, 5), [mid.x, mid.y, mid.z], [e.x, e.y, e.z]));
      if (depth <= 0) return;
      const n = depth > 2 ? 2 : 2 + Math.floor(rnd() * 2);
      for (let i = 0; i < n; i++) {
        const nd = dir.clone().add(new THREE.Vector3((rnd() - 0.5) * 1.6, rnd() * 0.5, (rnd() - 0.5) * 1.6)).normalize();
        branch(end, nd, len * (0.6 + rnd() * 0.2), r * 0.62, depth - 1);
      }
    };
    branch(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1, 0), 2.4, 0.32, 4);
    parts.push(T(G.cone(0.7, 0.6, 6), [0, 0.2, 0]));
    return merge(parts);
  },
  fenceSegmentGeo(len = 4) {
    const parts = [];
    const n = Math.round(len / 0.32);
    for (let i = 0; i <= n; i++) {
      const x = -len / 2 + (len * i) / n;
      parts.push(T(G.cyl(0.025, 0.025, 1.9, 4), [x, 0.95, 0]));
      parts.push(T(G.cone(0.05, 0.18, 4), [x, 1.98, 0]));
    }
    parts.push(T(G.box(len, 0.06, 0.06), [0, 0.4, 0]), T(G.box(len, 0.06, 0.06), [0, 1.6, 0]));
    parts.push(T(G.box(0.22, 2.3, 0.22), [-len / 2, 1.15, 0]), T(G.cone(0.18, 0.4, 4), [-len / 2, 2.5, 0], [0, PI / 4, 0]));
    return merge(parts);
  },
  // ------------------------------------------------- 哥德式墓園大門
  gate() {
    const m = envMaterials();
    const g = new THREE.Group();
    for (const sx of [-1, 1]) {
      g.add(mesh(T(G.box(1.4, 7, 1.4), [sx * 3.4, 3.5, 0]), m.stone));
      g.add(mesh(T(G.box(1.7, 0.4, 1.7), [sx * 3.4, 7.1, 0]), m.darkStone));
      g.add(mesh(T(G.cone(0.85, 3.2, 4), [sx * 3.4, 8.9, 0], [0, PI / 4, 0]), m.roof));
      g.add(mesh(T(G.cone(0.22, 1.1, 4), [sx * 3.4 + 0.6, 7.7, 0.6], [0, PI / 4, 0]), m.roof));
      g.add(mesh(T(G.cone(0.22, 1.1, 4), [sx * 3.4 - 0.6, 7.7, -0.6], [0, PI / 4, 0]), m.roof));
      g.add(mesh(T(G.sphere(0.35, 8, 6), [sx * 3.4, 10.6, 0]), m.darkStone));
    }
    // 尖拱
    g.add(mesh(T(G.torus(2.75, 0.32, 6, 18, PI), [0, 6.0, 0], [0, 0, 0], [1, 0.85, 1]), m.stone));
    g.add(mesh(T(G.cone(0.3, 1.4, 4), [0, 9.0, 0], [0, PI / 4, 0]), m.roof));
    // 半開鐵門
    for (const sx of [-1, 1]) {
      const door = new THREE.Group();
      const bars = [];
      for (let i = 0; i < 7; i++) bars.push(T(G.cyl(0.04, 0.04, 5, 4), [sx * (0.2 + i * 0.36), 2.5, 0]), T(G.cone(0.08, 0.3, 4), [sx * (0.2 + i * 0.36), 5.1, 0]));
      bars.push(T(G.box(2.6, 0.1, 0.08), [sx * 1.3, 1.2, 0]), T(G.box(2.6, 0.1, 0.08), [sx * 1.3, 3.8, 0]));
      bars.push(T(G.torus(0.6, 0.05, 4, 12), [sx * 1.3, 2.5, 0]));
      door.add(mesh(merge(bars), m.iron));
      door.position.set(sx * 2.7, 0, 0);
      door.rotation.y = sx * -1.1;
      door.children[0].position.x = -sx * 0.0;
      g.add(door);
    }
    g.userData.colliders = [{ x: -3.4, z: 0, r: 1.0 }, { x: 3.4, z: 0, r: 1.0 }];
    return g;
  },
  // ------------------------------------------------- 遠處廢棄大教堂
  cathedral() {
    const m = envMaterials();
    const g = new THREE.Group();
    const W = 16, L = 40, H = 16;
    // 中殿
    g.add(mesh(T(G.box(W, H, L), [0, H / 2, -L / 2]), m.stone));
    g.add(mesh(T(prismRoof(W + 1.5, 8, L + 1), [0, H, -L / 2]), m.roof));
    // 側廊
    for (const sx of [-1, 1]) {
      g.add(mesh(T(G.box(6, 9, L - 4), [sx * (W / 2 + 3), 4.5, -L / 2 - 1]), m.darkStone));
      g.add(mesh(T(prismRoof(6.8, 3, L - 3), [sx * (W / 2 + 3), 9, -L / 2 - 1], [0, 0, 0]), m.roof));
      // 飛扶壁
      for (let i = 0; i < 6; i++) {
        const z = -5 - i * 6;
        g.add(mesh(T(G.box(1.2, 13, 1.4), [sx * (W / 2 + 7), 6.5, z]), m.stone));
        g.add(mesh(T(G.cone(0.7, 3, 4), [sx * (W / 2 + 7), 14.5, z], [0, PI / 4, 0]), m.roof));
        g.add(mesh(T(G.box(0.6, 0.8, 8.2), [sx * (W / 2 + 3.6), 12.6, z], [0, PI / 2, sx * -0.55]), m.stone));
        // 尖拱彩繪玻璃
        g.add(mesh(T(lancet(1.8, 6, 0.3), [sx * (W / 2 + 0.05), 5.5, z - 3], [0, sx * PI / 2, 0]), m.glass, false));
      }
    }
    // 正立面雙塔與尖塔
    for (const sx of [-1, 1]) {
      const tx = sx * (W / 2 + 1);
      g.add(mesh(T(G.box(6, 26, 6), [tx, 13, 1]), m.stone));
      g.add(mesh(T(G.box(6.6, 0.8, 6.6), [tx, 26.4, 1]), m.darkStone));
      g.add(mesh(T(G.cone(3.6, 16, 8), [tx, 34.8, 1], [0, PI / 8, 0]), m.roof));
      for (const cx of [-1, 1]) for (const cz of [-1, 1]) g.add(mesh(T(G.cone(0.45, 3.5, 4), [tx + cx * 2.8, 28.4, 1 + cz * 2.8], [0, PI / 4, 0]), m.roof));
      g.add(mesh(T(lancet(2, 6, 0.3), [tx, 15, 4.05]), m.glass, false));
      g.add(mesh(T(lancet(1.6, 4, 0.3), [tx, 6, 4.05]), m.glass, false));
    }
    // 玫瑰窗
    g.add(mesh(T(G.cyl(3.4, 3.4, 0.5, 24), [0, 13, 0.3], [PI / 2, 0, 0]), m.darkStone));
    const rose = mesh(T(G.cyl(3.0, 3.0, 0.3, 24), [0, 13, 0.5], [PI / 2, 0, 0]), m.glass, false);
    g.add(rose);
    g.add(mesh(T(G.torus(3.1, 0.25, 6, 24), [0, 13, 0.6]), m.stone));
    // 正門尖拱
    g.add(mesh(T(lancet(4.2, 8, 1.2), [0, 0, 0]), m.darkStone));
    g.add(mesh(T(G.box(3.2, 6.2, 0.2), [0, 3.1, 1.25]), m.wood));
    // 中央尖塔
    g.add(mesh(T(G.cyl(1.6, 2.2, 5, 8), [0, H + 9, -L * 0.6]), m.stone));
    g.add(mesh(T(G.cone(2, 14, 8), [0, H + 18.5, -L * 0.6]), m.roof));
    g.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    return g;
  },
  // ------------------------------------------------- 陵墓（可遮擋）
  mausoleum(seed = 0) {
    const m = envMaterials();
    const g = new THREE.Group();
    const w = 5 + (seed % 2), d = 6, h = 4.5;
    g.add(mesh(T(G.box(w + 1, 0.6, d + 1), [0, 0.3, 0]), m.darkStone));
    g.add(mesh(T(G.box(w, h, d), [0, 0.6 + h / 2, 0]), m.stone));
    g.add(mesh(T(prismRoof(w + 0.8, 2.6, d + 0.6), [0, 0.6 + h, 0], [0, PI / 2, 0]), m.roof));
    // 前廊柱
    for (const sx of [-1, 1]) {
      g.add(mesh(T(G.cyl(0.25, 0.3, h + 0.6, 8), [sx * (w / 2 - 0.4), 0.3 + h / 2 + 0.3, d / 2 + 0.6]), m.stone));
      g.add(mesh(T(G.cone(0.35, 1.6, 4), [sx * (w / 2 - 0.4), h + 2.2, d / 2 + 0.6], [0, PI / 4, 0]), m.roof));
    }
    g.add(mesh(T(lancet(1.8, 3.4, 0.2), [0, 0.6, d / 2 + 0.02]), m.iron));
    g.add(mesh(T(lancet(0.9, 1.4, 0.1), [0, h - 1.4, d / 2 + 0.05]), m.glass, false));
    g.add(mesh(merge([T(G.box(0.2, 1.4, 0.2), [0, h + 3.4, 0]), T(G.box(0.8, 0.2, 0.2), [0, h + 3.6, 0])]), m.iron));
    g.userData.occluder = true;
    g.userData.colliders = [{ box: true, hw: w / 2 + 0.3, hd: d / 2 + 0.6 }];
    return g;
  },
  // ------------------------------------------------- 起始墓穴入口
  crypt() {
    const m = envMaterials();
    const g = new THREE.Group();
    g.add(mesh(T(G.box(10, 0.5, 8), [0, 0.25, 0]), m.darkStone));
    for (const sx of [-1, 1]) {
      g.add(mesh(T(G.box(1.2, 5, 1.2), [sx * 4, 2.5, -3]), m.stone));
      g.add(mesh(T(G.cone(0.7, 2.4, 4), [sx * 4, 6.2, -3], [0, PI / 4, 0]), m.roof));
    }
    g.add(mesh(T(G.torus(3.9, 0.4, 6, 16, PI), [0, 4.6, -3], [0, 0, 0], [1, 0.7, 1]), m.stone));
    // 打開的石棺（女主角甦醒處）
    g.add(mesh(T(G.box(1.2, 0.7, 2.4), [0, 0.85, -0.5]), m.tomb));
    g.add(mesh(T(G.box(1.3, 0.14, 2.5), [1.2, 0.6, 0.2], [0.1, 0.4, 0.5]), m.darkStone));
    // 階梯
    for (let i = 0; i < 4; i++) g.add(mesh(T(G.box(6, 0.25, 0.8), [0, 0.12 + i * 0.0, 4 + i * 0.8]), m.stone));
    g.userData.colliders = [{ x: -4, z: -3, r: 0.9 }, { x: 4, z: -3, r: 0.9 }, { x: 0, z: -0.5, r: 1.2 }];
    return g;
  },
  // ------------------------------------------------- 燭台燈柱
  lampPost() {
    const m = envMaterials();
    const g = new THREE.Group();
    g.add(mesh(merge([T(G.cyl(0.08, 0.12, 3, 6), [0, 1.5, 0]), T(G.box(0.5, 0.1, 0.1), [0, 2.9, 0]), T(G.cyl(0.25, 0.3, 0.2, 6), [0, 0.1, 0])]), m.iron));
    g.add(mesh(merge([T(G.cyl(0.05, 0.05, 0.25, 6), [0.22, 3.05, 0]), T(G.cyl(0.05, 0.05, 0.25, 6), [-0.22, 3.05, 0])]), m.bone, false));
    const flame = mesh(merge([T(G.cone(0.05, 0.16, 6), [0.22, 3.27, 0]), T(G.cone(0.05, 0.16, 6), [-0.22, 3.27, 0])]), m.candle, false);
    g.add(flame);
    g.userData.flame = flame;
    return g;
  },
  // ------------------------------------------------- 亡靈祭壇
  altar() {
    const m = envMaterials();
    const g = new THREE.Group();
    g.add(mesh(T(G.cyl(3.4, 3.8, 0.5, 12), [0, 0.25, 0]), m.darkStone));
    g.add(mesh(T(G.cyl(2.4, 2.6, 0.4, 12), [0, 0.7, 0]), m.stone));
    g.add(mesh(T(G.cyl(0.7, 0.9, 1.4, 8), [0, 1.6, 0]), m.stone));
    const crystal = mesh(T(G.oct(0.7), [0, 3.1, 0], [0, 0, 0], [1, 1.6, 1]), m.crystal, false);
    g.add(crystal);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * PI * 2;
      g.add(mesh(merge([T(G.box(0.4, 2.6, 0.4), [Math.cos(a) * 3, 1.3, Math.sin(a) * 3]), T(G.sphere(0.3, 8, 6), [Math.cos(a) * 3, 2.75, Math.sin(a) * 3])]), m.stone));
      g.add(mesh(T(G.sphere(0.12, 6, 5), [Math.cos(a) * 3, 3.1, Math.sin(a) * 3]), m.candle, false));
    }
    g.userData.crystal = crystal;
    g.userData.colliders = [{ x: 0, z: 0, r: 1.2 }];
    return g;
  },

  // ================================================= 第二章：瘟疫村莊
  /** 中世紀木構房屋（半木架結構），ruined 時屋頂坍塌、焦黑 */
  timberHouse(seed = 1, ruined = false) {
    const m = envMaterials();
    let sd = seed * 7919 + 13;
    const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    const g = new THREE.Group();
    const w = 4.6 + rnd() * 2.2, d = 5.4 + rnd() * 2.4, h = 3.2 + rnd() * 1.4;
    const two = !ruined && rnd() < 0.5;
    const H = two ? h + 2.6 : h;
    const wallMat = ruined ? m.burnt : m.plaster;
    g.add(mesh(T(G.box(w + 0.3, 0.4, d + 0.3), [0, 0.2, 0]), m.darkStone));
    g.add(mesh(T(G.box(w, H, d), [0, 0.4 + H / 2, 0]), wallMat));
    if (two) g.add(mesh(T(G.box(w + 0.5, 0.18, d + 0.5), [0, 0.4 + h, 0]), m.beam)); // 二樓出挑
    // 木架：角柱、橫樑、斜撐
    const beams = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) beams.push(T(G.box(0.22, H, 0.22), [sx * w / 2, 0.4 + H / 2, sz * d / 2]));
    for (const y of [0.5, 0.4 + h * 0.5, 0.4 + h, ...(two ? [0.4 + H] : [0.4 + H])]) {
      beams.push(T(G.box(w + 0.05, 0.16, 0.12), [0, y, d / 2 + 0.03]), T(G.box(w + 0.05, 0.16, 0.12), [0, y, -d / 2 - 0.03]));
      beams.push(T(G.box(0.12, 0.16, d + 0.05), [w / 2 + 0.03, y, 0]), T(G.box(0.12, 0.16, d + 0.05), [-w / 2 - 0.03, y, 0]));
    }
    for (const sz of [-1, 1]) {
      beams.push(T(G.box(0.14, h * 0.62, 0.1), [-w / 4, 0.4 + h * 0.72, sz * (d / 2 + 0.04)], [0, 0, 0.6]));
      beams.push(T(G.box(0.14, h * 0.62, 0.1), [w / 4, 0.4 + h * 0.72, sz * (d / 2 + 0.04)], [0, 0, -0.6]));
      beams.push(T(G.box(0.1, H, 0.1), [0, 0.4 + H / 2, sz * (d / 2 + 0.04)]));
    }
    g.add(mesh(merge(beams), ruined ? m.burnt : m.beam));
    // 屋頂
    const roofH = 2.4 + rnd() * 1.2;
    if (!ruined) {
      const roof = new THREE.Shape();
      roof.moveTo(-w / 2 - 0.6, 0); roof.lineTo(0, roofH); roof.lineTo(w / 2 + 0.6, 0); roof.lineTo(-w / 2 - 0.6, 0);
      g.add(mesh(T(G.extrude(roof, d + 0.8), [0, 0.4 + H, -d / 2 - 0.4]), rnd() < 0.5 ? m.thatch : m.roof));
      g.add(mesh(T(G.box(0.7, 2.2, 0.7), [w * 0.25, 0.4 + H + roofH * 0.6, -d * 0.2]), m.darkStone)); // 煙囪
    } else {
      // 坍塌：殘存屋樑與瓦礫
      const ribs = [];
      for (let i = 0; i < 4; i++) ribs.push(T(G.box(0.16, 0.16, w * 0.75), [-w / 2 + 0.4 + i * w * 0.3, 0.4 + H + 0.6, d * (rnd() - 0.5) * 0.6], [0.4 + rnd() * 0.5, Math.PI / 2, 0]));
      g.add(mesh(merge(ribs), m.burnt));
      const rub = [];
      for (let i = 0; i < 7; i++) rub.push(T(G.dodeca(0.3 + rnd() * 0.4), [(rnd() - 0.5) * w * 1.3, 0.3, (rnd() - 0.5) * d * 1.3]));
      g.add(mesh(merge(rub), m.darkStone));
    }
    // 窗戶與門（朝 +Z）
    const lit = !ruined && rnd() < 0.55;
    const wins = [];
    for (const wx of [-w / 4 - 0.25, w / 4 + 0.25]) wins.push(T(G.box(0.7, 0.9, 0.06), [wx, 0.4 + h * 0.55, d / 2 + 0.06]));
    if (two) for (const wx of [-w / 4, w / 4]) wins.push(T(G.box(0.6, 0.8, 0.06), [wx, 0.4 + h + 1.2, d / 2 + 0.06]));
    g.add(mesh(merge(wins), lit ? m.windowLit : m.windowDark, false));
    g.add(mesh(T(lancet(1.1, 2.0, 0.08), [0, 0.4, d / 2 + 0.02]), m.wood));
    g.userData.occluder = true;
    g.userData.colliders = [{ box: true, hw: w / 2 + 0.2, hd: d / 2 + 0.2 }];
    g.userData.lit = lit;
    g.userData.size = [w, d];
    return g;
  },
  /** 枯井 */
  well() {
    const m = envMaterials();
    const g = new THREE.Group();
    g.add(mesh(G.lathe([[1.1, 0], [1.15, 0.9], [0.85, 0.9], [0.8, 0.2], [0.0, 0.2]], 14), m.stone));
    g.add(mesh(T(G.cyl(0.82, 0.82, 0.05, 14), [0, 0.25, 0]), m.windowDark, false));
    g.add(mesh(merge([T(G.box(0.15, 2.3, 0.15), [0.95, 1.15, 0]), T(G.box(0.15, 2.3, 0.15), [-0.95, 1.15, 0]), T(G.cyl(0.08, 0.08, 2.1, 6), [0, 1.9, 0], [0, 0, Math.PI / 2])]), m.wood));
    const roof = new THREE.Shape(); roof.moveTo(-1.4, 0); roof.lineTo(0, 0.9); roof.lineTo(1.4, 0); roof.lineTo(-1.4, 0);
    g.add(mesh(T(G.extrude(roof, 1.6), [0, 2.3, -0.8]), m.thatch));
    g.add(mesh(merge([T(G.cyl(0.004, 0.004, 0.9, 3), [0.3, 1.45, 0]), T(G.cyl(0.18, 0.15, 0.25, 8), [0.3, 0.95, 0])]), m.wood));
    g.userData.colliders = [{ x: 0, z: 0, r: 1.2 }];
    return g;
  },
  /** 推車 */
  cart() {
    const m = envMaterials();
    const g = new THREE.Group();
    g.add(mesh(merge([T(G.box(1.6, 0.12, 2.6), [0, 0.8, 0]), T(G.box(1.6, 0.5, 0.08), [0, 1.05, 1.27]), T(G.box(1.6, 0.5, 0.08), [0, 1.05, -1.27]), T(G.box(0.08, 0.5, 2.6), [0.78, 1.05, 0]), T(G.box(0.08, 0.5, 2.6), [-0.78, 1.05, 0]), T(G.box(0.08, 0.08, 1.8), [0.35, 0.75, 2.2]), T(G.box(0.08, 0.08, 1.8), [-0.35, 0.75, 2.2])]), m.wood));
    g.add(mesh(merge([T(G.torus(0.55, 0.06, 5, 14), [0.9, 0.55, 0], [0, Math.PI / 2, 0]), T(G.torus(0.55, 0.06, 5, 14), [-0.9, 0.55, 0.3], [0.3, Math.PI / 2, 0])]), m.beam));
    g.add(mesh(T(G.sphere(0.7, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), [0, 0.86, 0], [0, 0, 0], [1, 0.5, 1.5]), m.hay));
    g.userData.colliders = [{ x: 0, z: 0, r: 1.3 }];
    return g;
  },
  barrelGeo() { return merge([G.lathe([[0.32, 0], [0.38, 0.45], [0.32, 0.9], [0, 0.9]], 10), T(G.torus(0.36, 0.02, 3, 12), [0, 0.2, 0], [Math.PI / 2, 0, 0]), T(G.torus(0.36, 0.02, 3, 12), [0, 0.7, 0], [Math.PI / 2, 0, 0])]); },
  crateGeo() { return merge([T(G.box(0.8, 0.8, 0.8), [0, 0.4, 0]), T(G.box(0.84, 0.1, 0.84), [0, 0.05, 0]), T(G.box(0.84, 0.1, 0.84), [0, 0.75, 0])]); },
  /** 瘟疫煉鍋（第二章可破壞結構） */
  plagueCauldron() {
    const m = envMaterials();
    const g = new THREE.Group();
    g.add(mesh(T(G.sphere(1.5, 16, 10, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.65), [0, 1.5, 0]), m.iron));
    g.add(mesh(T(G.torus(1.22, 0.12, 6, 20), [0, 1.98, 0], [Math.PI / 2, 0, 0]), m.iron));
    const liquid = mesh(T(G.cyl(1.18, 1.18, 0.08, 20), [0, 1.9, 0]), m.toxicLiquid, false);
    g.add(liquid);
    g.add(mesh(merge([0, 1, 2].map((i) => { const a = (i / 3) * Math.PI * 2; return T(G.cyl(0.1, 0.14, 1.0, 6), [Math.cos(a) * 1.0, 0.45, Math.sin(a) * 1.0], [Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3]); })), m.iron));
    g.add(mesh(merge([0, 1, 2, 3, 4].map((i) => T(G.cone(0.2, 0.6, 5), [Math.cos(i * 1.3) * 0.4, 0.3, Math.sin(i * 1.3) * 0.4]))), m.fire, false));
    g.add(mesh(merge([0, 1, 2, 3, 4, 5].map((i) => { const a = i * 1.05; return T(G.box(0.12, 0.12, 0.9), [Math.cos(a) * 1.9, 0.1, Math.sin(a) * 1.9], [0, a, 0]); })), m.bone));
    const light = new THREE.PointLight(0x6aff30, 6, 10, 1.6);
    light.position.set(0, 3, 0);
    g.add(light);
    g.userData.cauldron = true;
    g.userData.liquid = liquid;
    return g;
  },
  /** 村莊禮拜堂 */
  chapel() {
    const m = envMaterials();
    const g = new THREE.Group();
    const W = 8, L = 14, H = 7;
    g.add(mesh(T(G.box(W + 0.6, 0.5, L + 0.6), [0, 0.25, 0]), m.darkStone));
    g.add(mesh(T(G.box(W, H, L), [0, 0.5 + H / 2, 0]), m.stone));
    const roof = new THREE.Shape(); roof.moveTo(-W / 2 - 0.5, 0); roof.lineTo(0, 4.5); roof.lineTo(W / 2 + 0.5, 0); roof.lineTo(-W / 2 - 0.5, 0);
    g.add(mesh(T(G.extrude(roof, L + 0.6), [0, 0.5 + H, -L / 2 - 0.3]), m.roof));
    g.add(mesh(T(G.box(3.4, 12, 3.4), [0, 6, L / 2 + 1.2]), m.stone));
    g.add(mesh(T(G.cone(2.4, 7, 4), [0, 15.5, L / 2 + 1.2], [0, Math.PI / 4, 0]), m.roof));
    g.add(mesh(merge([T(G.box(0.15, 1.6, 0.15), [0, 19.6, L / 2 + 1.2]), T(G.box(0.9, 0.15, 0.15), [0, 19.8, L / 2 + 1.2])]), m.iron));
    g.add(mesh(T(lancet(1.8, 3.4, 0.2), [0, 0.5, L / 2 + 2.92]), m.wood));
    for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) g.add(mesh(T(lancet(1.1, 3.2, 0.2), [sx * (W / 2 + 0.05), 2.2, -L / 2 + 3 + i * 4], [0, sx * Math.PI / 2, 0]), m.glass, false));
    g.userData.occluder = true;
    g.userData.colliders = [{ box: true, hw: W / 2 + 0.3, hd: L / 2 + 0.3 }, { x: 0, z: L / 2 + 1.2, r: 2.2 }];
    return g;
  },
  /** 乾涸噴泉 */
  fountain() {
    const m = envMaterials();
    const g = new THREE.Group();
    g.add(mesh(G.lathe([[3.2, 0], [3.3, 0.7], [2.9, 0.7], [2.85, 0.25], [0, 0.25]], 20), m.stone));
    g.add(mesh(T(G.cyl(0.5, 0.7, 2.2, 10), [0, 1.3, 0]), m.stone));
    g.add(mesh(T(G.lathe([[1.3, 0], [1.4, 0.3], [1.1, 0.3], [0, 0.15]], 14), [0, 2.4, 0]), m.stone));
    g.add(mesh(T(G.sphere(0.45, 10, 8), [0, 3.1, 0]), m.darkStone));
    g.userData.colliders = [{ x: 0, z: 0, r: 3.2 }];
    return g;
  },
  /** 絞刑台 */
  gallows() {
    const m = envMaterials();
    const g = new THREE.Group();
    g.add(mesh(merge([T(G.box(3.2, 0.3, 2.4), [0, 1.2, 0]), ...[[-1.4, -1], [1.4, -1], [-1.4, 1], [1.4, 1]].map(([x, z]) => T(G.box(0.2, 1.2, 0.2), [x, 0.6, z])), T(G.box(0.25, 3.6, 0.25), [-1.2, 3.1, 0]), T(G.box(2.2, 0.25, 0.25), [-0.2, 4.8, 0]), T(G.box(0.15, 1.0, 0.15), [-0.8, 4.3, 0], [0, 0, 0.7])]), m.beam));
    g.add(mesh(merge([T(G.cyl(0.02, 0.02, 1.2, 4), [0.5, 4.2, 0]), T(G.torus(0.14, 0.025, 4, 10), [0.5, 3.5, 0])]), m.hay));
    g.userData.colliders = [{ box: true, hw: 1.7, hd: 1.3 }];
    return g;
  },

  // ================================================= 第三章：墮落大教堂
  /** 黑暗聖像（可破壞結構）：墮落天使雕像，紅光符文 */
  darkIdol() {
    const m = envMaterials();
    const g = new THREE.Group();
    const red = new THREE.MeshStandardMaterial({ color: 0x300404, emissive: 0xff2a20, emissiveIntensity: 2.2 });
    g.add(mesh(merge([T(G.cyl(1.6, 1.9, 0.5, 8), [0, 0.25, 0]), T(G.cyl(1.0, 1.2, 1.4, 8), [0, 1.2, 0])]), m.darkStone));
    // 雕像：長袍、低垂的頭、折翼
    g.add(mesh(merge([
      G.lathe([[0.55, 1.9], [0.5, 2.4], [0.38, 3.4], [0.3, 3.9], [0.0, 3.9]], 10),
      T(G.sphere(0.25, 10, 8), [0, 4.1, 0.08]),
      T(G.sphere(0.32, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), [0, 4.12, 0.02], [-0.4, 0, 0]),
      T(G.box(0.2, 0.9, 0.2), [0.42, 3.3, 0.25], [-0.8, 0, -0.3]),
      T(G.box(0.2, 0.9, 0.2), [-0.42, 3.3, 0.25], [-0.8, 0, 0.3]),
      T(featherFan(7, 1.8, 1.2, 0.18), [0.4, 3.7, -0.3], [0, 0.4, Math.PI / 2 + 0.6]),
      T(featherFan(7, 1.8, 1.2, 0.18), [-0.4, 3.7, -0.3], [0, -0.4, -Math.PI / 2 - 0.6]),
    ]), m.darkStone));
    g.add(mesh(merge([T(G.sphere(0.05, 6, 5), [0.08, 4.12, 0.3]), T(G.sphere(0.05, 6, 5), [-0.08, 4.12, 0.3]), T(G.torus(0.35, 0.03, 4, 16, Math.PI * 1.4), [0, 4.6, -0.05], [Math.PI / 2, 0, 0.8])]), red, false));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.add(mesh(T(G.box(0.12, 0.5, 0.04), [Math.cos(a) * 1.21, 1.2, Math.sin(a) * 1.21], [0, -a + Math.PI / 2, 0]), red, false));
    }
    const light = new THREE.PointLight(0xff3020, 8, 12, 1.6);
    light.position.set(0, 4, 1);
    g.add(light);
    g.userData.idol = true;
    return g;
  },
  /** 哥德式石柱（柱身、柱頭、柱礎） */
  pillarGeo(h = 14) {
    const parts = [T(G.cyl(0.9, 1.0, 0.6, 8), [0, 0.3, 0]), T(G.cyl(0.72, 0.72, h, 12), [0, h / 2 + 0.6, 0]), T(G.cyl(1.0, 0.75, 0.9, 8), [0, h + 1.0, 0])];
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; parts.push(T(G.cyl(0.18, 0.18, h, 6), [Math.cos(a) * 0.72, h / 2 + 0.6, Math.sin(a) * 0.72])); }
    return merge(parts);
  },
  /** 長椅 */
  pewGeo() {
    return merge([T(G.box(4.2, 0.12, 0.7), [0, 0.6, 0]), T(G.box(4.2, 0.8, 0.1), [0, 1.0, -0.32]), T(G.box(0.12, 0.6, 0.7), [-2.0, 0.3, 0]), T(G.box(0.12, 0.6, 0.7), [2.0, 0.3, 0]), T(G.box(0.12, 1.2, 0.12), [-2.0, 0.6, -0.32]), T(G.box(0.12, 1.2, 0.12), [2.0, 0.6, -0.32])]);
  },
  /** 燭台（多燭） */
  candelabraGeo() {
    return {
      base: merge([T(G.cyl(0.05, 0.25, 1.6, 6), [0, 0.8, 0]), T(G.cyl(0.32, 0.32, 0.06, 8), [0, 1.62, 0]), ...[0, 1, 2, 3, 4].map((i) => { const a = (i / 5) * Math.PI * 2; return T(G.cyl(0.04, 0.04, 0.35, 5), [Math.cos(a) * 0.25, 1.8, Math.sin(a) * 0.25]); })]),
      flame: merge([0, 1, 2, 3, 4].map((i) => { const a = (i / 5) * Math.PI * 2; return T(G.cone(0.04, 0.12, 5), [Math.cos(a) * 0.25, 2.05, Math.sin(a) * 0.25]); })),
    };
  },
  // ================================================= 第四章：深淵魔窟
  /** 不規則水晶簇幾何 */
  crystalClusterGeo(n = 6, h = 3, seed = 1) {
    let sd = seed * 9973 + 7;
    const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    const parts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * PI * 2 + rnd() * 0.8, tilt = i === 0 ? rnd() * 0.15 : 0.3 + rnd() * 0.5;
      const hh = h * (i === 0 ? 1 : 0.35 + rnd() * 0.5), w = hh * (0.16 + rnd() * 0.08);
      const off = i ? w * 1.3 : 0;
      parts.push(T(G.cone(w, hh, 5 + (i % 2)), [Math.cos(a) * off, hh / 2 - 0.05, Math.sin(a) * off], [Math.sin(a) * tilt, rnd() * PI, -Math.cos(a) * tilt]));
    }
    return merge(parts);
  },
  /** 深淵魔晶（可破壞結構）：漂浮旋轉的晶核、晶簇基座、符文環 */
  abyssCrystal() {
    const m = envMaterials();
    const g = new THREE.Group();
    g.add(mesh(merge([T(G.dodeca(1.6), [0, 0.2, 0], [0.3, 0.5, 0.1], [1.3, 0.45, 1.3]), T(G.dodeca(0.8), [1.3, 0.3, 0.4], [0.5, 0, 0.3]), T(G.dodeca(0.7), [-1.1, 0.25, -0.8], [0.2, 1, 0])]), m.caveRock));
    g.add(mesh(T(this.crystalClusterGeo(7, 2.6, 3), [0, 0.5, 0]), m.abyssCrystal, false));
    g.add(mesh(T(this.crystalClusterGeo(4, 1.4, 8), [1.3, 0.5, 0.6]), m.abyssCrystal, false));
    g.add(mesh(T(this.crystalClusterGeo(4, 1.2, 13), [-1.2, 0.4, -0.7]), m.abyssCrystal, false));
    const coreMat = new THREE.MeshStandardMaterial({ color: 0x3a1060, emissive: 0xd070ff, emissiveIntensity: 2.6, roughness: 0.1 });
    const core = mesh(merge([T(G.oct(0.75), [0, 0, 0], [0, 0, 0], [1, 1.7, 1]), T(G.torus(1.25, 0.05, 4, 24), [0, 0, 0], [PI / 2, 0, 0])]), coreMat, false);
    core.position.y = 4.2;
    g.add(core);
    const runeMat = new THREE.MeshBasicMaterial({ color: 0xb050ff, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.5, 32), runeMat);
    ring.rotation.x = -PI / 2; ring.position.y = 0.06;
    g.add(ring);
    const light = new THREE.PointLight(0xb050ff, 9, 13, 1.6);
    light.position.set(0, 3.5, 0);
    g.add(light);
    g.userData.crystal = true;
    g.userData.core = core;
    g.userData.coreY = 4.2;
    return g;
  },
  /** 巨型古代魔物肋骨（弧形，供 InstancedMesh） */
  giantRibGeo(h = 9, span = 6) {
    const parts = [];
    const N = 9;
    let prev = null;
    for (let i = 0; i <= N; i++) {
      const f = i / N;
      const x = span * Math.sin(f * PI * 0.55), y = h * Math.sin(f * PI * 0.5) * (1 - f * 0.1);
      const pt = [x, y];
      if (prev) {
        const dx = pt[0] - prev[0], dy = pt[1] - prev[1], len = Math.hypot(dx, dy);
        const r = 0.3 * (1 - f * 0.5);
        parts.push(T(G.cyl(r * 0.9, r, len + 0.1, 7), [(pt[0] + prev[0]) / 2, (pt[1] + prev[1]) / 2, 0], [0, 0, -Math.atan2(dx, dy)]));
      }
      prev = pt;
    }
    parts.push(T(G.sphere(0.4, 8, 6), [0, 0.1, 0]));
    return merge(parts);
  },
  /** 古龍顱骨（巨大，場景用） */
  giantSkull() {
    const m = envMaterials();
    const g = new THREE.Group();
    g.add(mesh(merge([
      T(G.sphere(3, 14, 10), [0, 2.4, 0], [0, 0, 0], [1, 0.8, 1.1]),
      T(G.box(3.4, 2.2, 5.4), [0, 1.6, 3.6], [0.12, 0, 0]),
      T(G.box(2.6, 1.4, 2.6), [0, 1.2, 6.6], [0.18, 0, 0]),
      T(G.box(2.8, 0.8, 6), [0.2, 0.4, 4.2], [-0.05, 0.05, 0.08]),
    ]), m.ancientBone));
    g.add(mesh(merge([
      T(G.cone(0.6, 5, 6), [1.8, 4.8, -2.2], [-1.1, 0, -0.4]), T(G.cone(0.6, 5, 6), [-1.8, 4.8, -2.2], [-1.1, 0, 0.4]),
      T(G.cone(0.4, 3, 5), [2.4, 3.2, -1.2], [-1.4, 0, -0.9]), T(G.cone(0.4, 3, 5), [-2.4, 3.2, -1.2], [-1.4, 0, 0.9]),
      ...[-1, -0.4, 0.4, 1].map((x) => T(G.cone(0.22, 1.1, 5), [x, 0.6, 7.6], [PI, 0, 0])),
    ]), m.obsidian));
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xb050ff });
    g.add(mesh(merge([T(G.sphere(0.45, 8, 6), [1.2, 2.9, 2.2]), T(G.sphere(0.45, 8, 6), [-1.2, 2.9, 2.2])]), eyeMat, false));
    return g;
  },
  // ================================================= 第五章：永夜皇城
  /** 浮動的血月晶核（共用） */
  _bloodCore(y, size = 0.7) {
    const coreMat = new THREE.MeshStandardMaterial({ color: 0x400010, emissive: 0xff2040, emissiveIntensity: 2.6, roughness: 0.1 });
    const core = mesh(merge([T(G.oct(size), [0, 0, 0], [0, 0, 0], [1, 1.6, 1]), T(G.torus(size * 1.6, 0.05, 4, 24), [0, 0, 0], [PI / 2, 0, 0])]), coreMat, false);
    core.position.y = y;
    return core;
  },
  /** 血月方尖碑（可破壞結構） */
  bloodObelisk() {
    const m = envMaterials();
    const g = new THREE.Group();
    g.add(mesh(merge([T(G.box(3.4, 0.5, 3.4), [0, 0.25, 0]), T(G.box(2.6, 0.5, 2.6), [0, 0.75, 0])]), m.blackStone));
    const ob = new THREE.CylinderGeometry(0.35, 0.95, 6.5, 4, 1);
    ob.rotateY(PI / 4); ob.translate(0, 4.25, 0);
    g.add(mesh(merge([ob, T(G.cone(0.5, 1, 4), [0, 8, 0], [0, PI / 4, 0])]), m.obsidian));
    g.add(mesh(merge([0, 1, 2, 3].map((i) => { const a = (i / 4) * PI * 2; return T(G.box(0.08, 4.8, 0.04), [Math.sin(a) * 0.62, 4.1, Math.cos(a) * 0.62], [Math.cos(a) * 0.1, a, -Math.sin(a) * 0.1]); })), m.bloodGlow, false));
    const core = this._bloodCore(10, 0.6);
    g.add(core);
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.4, 2.7, 32), new THREE.MeshBasicMaterial({ color: 0xff2040, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -PI / 2; ring.position.y = 1.02;
    g.add(ring);
    const light = new THREE.PointLight(0xff2040, 9, 13, 1.6);
    light.position.set(0, 6, 0);
    g.add(light);
    g.userData.core = core; g.userData.coreY = 10;
    return g;
  },
  /** 血月結晶（魔皇護盾的支柱） */
  bloodCrystal() {
    const m = envMaterials();
    const g = new THREE.Group();
    g.add(mesh(T(G.dodeca(1.3), [0, 0.15, 0], [0.3, 0.5, 0.1], [1.3, 0.4, 1.3]), m.blackStone));
    g.add(mesh(T(this.crystalClusterGeo(7, 3.2, 21), [0, 0.4, 0]), m.bloodCrystal, false));
    const core = this._bloodCore(4.6, 0.55);
    g.add(core);
    const light = new THREE.PointLight(0xff2040, 8, 12, 1.6);
    light.position.set(0, 3, 0);
    g.add(light);
    g.userData.core = core; g.userData.coreY = 4.6;
    return g;
  },
  /** 圓形塔樓＋圓錐尖頂 */
  tower(r = 3, h = 14) {
    const m = envMaterials();
    const g = new THREE.Group();
    g.add(mesh(merge([T(G.cyl(r, r * 1.08, h, 14), [0, h / 2, 0]), ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => { const a = (i / 10) * PI * 2; return T(G.box(0.8, 1, 0.6), [Math.sin(a) * r, h + 0.5, Math.cos(a) * r], [0, a, 0]); })]), m.blackStone));
    g.add(mesh(T(G.cone(r * 1.15, h * 0.75, 14), [0, h + 1 + h * 0.375, 0]), m.roof));
    g.add(mesh(merge([0, 1, 2].map((i) => T(G.box(0.4, 1.2, 0.1), [Math.sin(i * 2.1) * (r + 0.02), h * (0.35 + i * 0.18), Math.cos(i * 2.1) * (r + 0.02)], [0, i * 2.1, 0]))), m.windowLit, false));
    g.add(mesh(T(G.box(0.04, 3, 1.4), [0, h * 1.9, 0.7]), m.banner, false));
    return g;
  },
  /** 皇家旗幟（旗桿＋血紅長旗） */
  bannerPole(h = 7) {
    const m = envMaterials();
    const g = new THREE.Group();
    g.add(mesh(merge([T(G.cyl(0.08, 0.1, h, 6), [0, h / 2, 0]), T(G.cone(0.14, 0.4, 6), [0, h + 0.2, 0])]), m.iron));
    g.add(mesh(T(G.box(1.3, 3.2, 0.03), [0.7, h - 1.8, 0]), m.banner, false));
    g.add(mesh(T(G.box(0.4, 0.4, 0.04), [0.7, h - 1.4, 0], [0, 0, PI / 4]), m.gold, false));
    return g;
  },
  /** 跪姿騎士石像 */
  knightStatue() {
    const m = envMaterials();
    const g = new THREE.Group();
    g.add(mesh(merge([
      T(G.box(1.8, 1, 1.8), [0, 0.5, 0]),
      T(G.box(0.9, 1.1, 0.7), [0, 1.85, 0]), T(G.sphere(0.32, 8, 6), [0, 2.65, 0.05]),
      T(G.box(0.8, 0.5, 1.1), [0, 1.25, 0.25]), T(G.box(0.3, 0.7, 0.3), [0.2, 1.3, 0.75]),
      T(G.box(0.08, 2.4, 0.22), [0, 1.9, 0.75]), T(G.box(0.6, 0.08, 0.1), [0, 2.4, 0.75]),
      T(G.sphere(0.3, 8, 6, 0, PI * 2, 0, PI / 2), [0.55, 2.3, 0]), T(G.sphere(0.3, 8, 6, 0, PI * 2, 0, PI / 2), [-0.55, 2.3, 0]),
    ]), m.darkStone));
    return g;
  },
  /** 王座 */
  throne() {
    const m = envMaterials();
    const g = new THREE.Group();
    g.add(mesh(merge([T(G.box(9, 0.5, 6), [0, 0.25, 0]), T(G.box(7, 0.5, 4.5), [0, 0.75, -0.3]), T(G.box(5, 0.5, 3), [0, 1.25, -0.6])]), m.blackStone));
    g.add(mesh(merge([T(G.box(2.4, 0.6, 1.8), [0, 1.8, -0.8]), T(G.box(2.4, 4.5, 0.4), [0, 3.8, -1.6]), T(G.box(0.35, 1.4, 1.8), [1.2, 2.3, -0.8]), T(G.box(0.35, 1.4, 1.8), [-1.2, 2.3, -0.8])]), m.obsidian));
    g.add(mesh(merge([...[-1, -0.5, 0, 0.5, 1].map((x, i) => T(G.cone(0.14, 1 + (2 - Math.abs(i - 2)) * 0.5, 5), [x, 6.4 + (2 - Math.abs(i - 2)) * 0.25, -1.6])), T(G.torus(0.6, 0.06, 4, 16), [0, 5.2, -1.38])]), m.gold));
    g.add(mesh(T(G.box(2.0, 0.05, 3.5), [0, 1.53, 1.3]), m.banner, false));
    return g;
  },
  // ------------------------------------------------- 第六章：混沌結構
  /** 混沌孵化囊：脈動的肉囊，會不斷孵出混沌生物 */
  chaosHive() {
    const m = envMaterials();
    const g = new THREE.Group();
    g.add(mesh(merge([0, 1, 2, 3, 4, 5, 6].map((i) => { const a = (i / 7) * PI * 2; return T(G.dodeca(0.9), [Math.cos(a) * 1.6, 0.2, Math.sin(a) * 1.6], [a, i, 0], [1.3, 0.5, 0.9]); })), m.voidRock));
    const sac = new THREE.Group();
    sac.add(mesh(merge([T(G.sphere(1.5, 16, 12), [0, 0, 0], [0, 0, 0], [1, 1.25, 1]), T(G.sphere(0.8, 12, 9), [0.9, -0.6, 0.4]), T(G.sphere(0.7, 12, 9), [-0.8, -0.7, -0.3])]), m.chaosFlesh));
    sac.add(mesh(merge([0, 1, 2, 3, 4, 5].map((i) => { const a = (i / 6) * PI * 2; return T(G.torus(1.48, 0.06, 4, 18, PI * 0.9), [0, 0, 0], [PI / 2 + Math.cos(a) * 0.3, a, 0]); })), m.voidGlow, false));
    sac.add(mesh(merge([[0.6, 0.6, 1.2], [-0.7, 0.3, 1.2], [0, 1.2, 0.8], [1.2, -0.2, 0.8]].map(([x, y, z]) => T(G.sphere(0.2, 8, 6), [x, y, z]))), m.chaosEye, false));
    sac.position.y = 2.1;
    g.add(sac);
    const tent = [];
    for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2; tent.push(T(G.cone(0.18, 2.6, 6), [Math.cos(a) * 1.4, 1.4, Math.sin(a) * 1.4], [Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6])); }
    g.add(mesh(merge(tent), m.chaosHide));
    const light = new THREE.PointLight(0x30ffc8, 8, 12, 1.6);
    light.position.set(0, 2.5, 0);
    g.add(light);
    g.userData.core = sac; g.userData.coreY = 2.1; g.userData.chaos = true; g.userData.pulse = sac;
    return g;
  },
  /** 混沌錨點：把混沌領主束縛在裂隙中的肉柱 */
  chaosAnchor() {
    const m = envMaterials();
    const g = new THREE.Group();
    g.add(mesh(T(G.dodeca(1.4), [0, 0.2, 0], [0.3, 0.5, 0.1], [1.3, 0.4, 1.3]), m.voidRock));
    const parts = [];
    for (let i = 0; i < 4; i++) { const a = (i / 4) * PI * 2; parts.push(T(G.cyl(0.18, 0.5, 6.5, 7), [Math.cos(a) * 0.4, 3.2, Math.sin(a) * 0.4], [Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12])); }
    g.add(mesh(merge(parts), m.chaosFlesh));
    const eye = new THREE.Group();
    eye.add(mesh(T(G.sphere(0.75, 14, 10), [0, 0, 0]), m.bone));
    eye.add(mesh(T(G.sphere(0.48, 12, 8, 0, PI * 2, 0, PI * 0.45), [0, 0, 0.35], [PI / 2, 0, 0], [1, 0.5, 1]), m.chaosEye, false));
    eye.position.y = 6.8;
    g.add(eye);
    g.add(mesh(T(G.torus(0.9, 0.05, 4, 24), [0, 6.8, 0], [PI / 2, 0, 0]), m.voidGlow, false));
    const light = new THREE.PointLight(0xd8ff40, 8, 12, 1.6);
    light.position.set(0, 6, 0);
    g.add(light);
    g.userData.core = eye; g.userData.coreY = 6.8; g.userData.chaos = true; g.userData.lookAt = eye;
    return g;
  },
  /** 靈魂繭：混沌領主吞下的靈魂被包在其中 */
  soulCocoon() {
    const m = envMaterials();
    const g = new THREE.Group();
    const shell = new THREE.Group();
    shell.add(mesh(merge([0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = (i / 8) * PI * 2; return T(G.torus(1.0, 0.09, 5, 16, PI), [0, 0, 0], [0, a, PI / 2]); })), m.chaosFlesh));
    shell.add(mesh(T(G.sphere(0.65, 12, 9), [0, 0, 0]), m.soulGlow, false));
    shell.position.y = 1.6;
    g.add(shell);
    g.add(mesh(merge([0, 1, 2, 3].map((i) => { const a = (i / 4) * PI * 2; return T(G.cone(0.14, 1.8, 5), [Math.cos(a) * 0.7, 0.6, Math.sin(a) * 0.7], [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5]); })), m.chaosHide));
    const light = new THREE.PointLight(0xb060ff, 7, 10, 1.6);
    light.position.set(0, 1.6, 0);
    g.add(light);
    g.userData.core = shell; g.userData.coreY = 1.6; g.userData.soul = true;
    return g;
  },
  // ------------------------------------------------- 第七章：亡靈戰場
  /** 白骨圖騰：千年前瑟蕾娜「骨之壁壘」的支柱 */
  boneTotem() {
    const m = envMaterials();
    const g = new THREE.Group();
    const parts = [T(G.cyl(0.35, 0.55, 5.2, 8), [0, 2.6, 0])];
    for (let i = 0; i < 5; i++) parts.push(T(G.sphere(0.42, 10, 8), [Math.cos(i * 1.4) * 0.4, 1.0 + i * 0.95, Math.sin(i * 1.4) * 0.4], [0, i, 0], [1, 0.9, 1.1]));
    for (let i = 0; i < 8; i++) parts.push(T(G.cone(0.08, 1.3, 4), [0, 4.4 + (i % 2) * 0.4, 0], [Math.cos(i) * 1.1, 0, Math.sin(i) * 1.1]));
    g.add(mesh(merge(parts), m.bone));
    const core = new THREE.Group();
    core.add(mesh(T(G.oct(0.42), [0, 0, 0]), new THREE.MeshStandardMaterial({ color: 0x302000, emissive: 0xffd870, emissiveIntensity: 2.4 }), false));
    core.position.y = 5.8;
    g.add(core);
    const light = new THREE.PointLight(0xffd870, 9, 12, 1.6);
    light.position.set(0, 5.5, 0);
    g.add(light);
    g.userData.core = core; g.userData.coreY = 5.8; g.userData.ancient = true;
    return g;
  },
  /** 時間裂隙：混沌領主撕開的時空傷口，會吐出混沌生物 */
  timeRift() {
    const m = envMaterials();
    const g = new THREE.Group();
    g.add(mesh(merge([0, 1, 2, 3, 4, 5].map((i) => { const a = (i / 6) * PI * 2; return T(G.dodeca(0.6), [Math.cos(a) * 1.7, 0.2, Math.sin(a) * 1.7], [a, i, 0], [1.2, 0.5, 0.9]); })), m.voidRock));
    const ring = new THREE.Group();
    ring.add(mesh(T(G.torus(1.8, 0.16, 8, 32), [0, 0, 0]), m.chaosHide));
    ring.add(mesh(T(G.torus(1.62, 0.05, 4, 32), [0, 0, 0.05]), m.voidGlow, false));
    ring.add(mesh(new THREE.CircleGeometry(1.6, 32), new THREE.MeshBasicMaterial({ color: 0x050208, side: THREE.DoubleSide }), false));
    ring.add(mesh(merge([0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = (i / 8) * PI * 2; return T(G.cone(0.09, 0.8, 4), [Math.cos(a) * 1.9, Math.sin(a) * 1.9, 0], [0, 0, a - PI / 2]); })), m.chaosFlesh));
    ring.position.y = 2.6;
    g.add(ring);
    const light = new THREE.PointLight(0x30ffc8, 9, 12, 1.6);
    light.position.set(0, 2.6, 0);
    g.add(light);
    g.userData.core = ring; g.userData.coreY = 2.6; g.userData.chaos = true; g.userData.spinRing = ring;
    return g;
  },
  // ------------------------------------------------- 第二部：賽博亡靈時代
  /** 靈魂石信標：黑色方尖柱頂端懸著一顆青色的靈魂石，持續吸取周圍的靈魂 */
  soulPylon() {
    const m = envMaterials();
    const g = new THREE.Group();
    g.add(mesh(merge([T(G.cyl(1.9, 2.2, 0.4, 8), [0, 0.2, 0]), T(G.cyl(1.4, 1.6, 0.3, 8), [0, 0.55, 0])]), m.steel));
    const fins = [];
    for (let i = 0; i < 4; i++) { const a = (i / 4) * PI * 2 + PI / 4; fins.push(T(G.box(0.35, 5.6, 0.9), [Math.cos(a) * 0.75, 3.3, Math.sin(a) * 0.75], [0, -a, 0.06 * (i % 2 ? 1 : -1)])); }
    g.add(mesh(merge([T(G.box(0.7, 6.4, 0.7), [0, 3.4, 0]), ...fins]), m.darkGlass));
    g.add(mesh(merge([0, 1, 2, 3].map((i) => { const a = (i / 4) * PI * 2 + PI / 4; return T(G.box(0.05, 5.0, 0.05), [Math.cos(a) * 0.96, 3.3, Math.sin(a) * 0.96]); })), m.neonCyan, false));
    // 散落的電纜
    g.add(mesh(merge([0, 1, 2, 3, 4].map((i) => { const a = i * 1.3; return T(G.torus(1.2 + i * 0.3, 0.06, 4, 10, PI * 0.6), [Math.cos(a) * 1.8, 0.05, Math.sin(a) * 1.8], [PI / 2, 0, a]); })), m.iron));
    const core = new THREE.Group();
    core.add(mesh(T(G.ico(0.7, 1), [0, 0, 0], [0, 0, 0], [1, 1.5, 1]), m.soulStone, false));
    core.add(mesh(T(G.torus(1.0, 0.04, 4, 28), [0, 0, 0], [PI / 2, 0, 0]), m.neonCyan, false));
    core.add(mesh(T(G.torus(1.25, 0.03, 4, 28), [0, 0, 0], [PI / 2 + 0.5, 0, 0]), m.neonCyan, false));
    core.position.y = 7.8;
    g.add(core);
    const light = new THREE.PointLight(0x40e8ff, 10, 16, 1.6);
    light.position.set(0, 7.5, 0);
    g.add(light);
    g.userData.core = core; g.userData.coreY = 7.8; g.userData.cyber = true;
    return g;
  },
  /** 防火牆節點：封鎖時出現的紅色防護柱（擊破兩座即可解除封鎖） */
  firewallNode() {
    const m = envMaterials();
    const g = new THREE.Group();
    g.add(mesh(merge([T(G.cyl(1.0, 1.2, 0.4, 8), [0, 0.2, 0]), T(G.box(0.7, 3.2, 0.7), [0, 1.9, 0]), T(G.cyl(0.6, 0.6, 0.2, 8), [0, 3.6, 0])]), m.steel));
    g.add(mesh(merge([0, 1, 2, 3].map((i) => T(G.box(0.04, 2.8, 0.04), [Math.cos(i * PI / 2 + PI / 4) * 0.38, 1.9, Math.sin(i * PI / 2 + PI / 4) * 0.38]))), m.neonRed, false));
    const shield = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 3.6, 6, 1, true), new THREE.MeshBasicMaterial({ color: 0xff3a5a, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, wireframe: true }));
    shield.position.y = 1.9;
    g.add(shield);
    const light = new THREE.PointLight(0xff3a5a, 6, 9, 1.6);
    light.position.set(0, 3, 0);
    g.add(light);
    g.userData.shield = shield;
    return g;
  },
  /** 靈魂石中繼器：啟示錄裝在地堡裡、用來破壞訊號屏蔽的裝置 */
  soulRelay() {
    const m = envMaterials();
    const g = new THREE.Group();
    g.add(mesh(merge([T(G.box(2.6, 0.3, 2.0), [0, 0.15, 0]), T(G.box(2.0, 1.6, 1.4), [0, 1.1, 0]), T(G.box(1.6, 0.2, 1.1), [0, 1.98, 0])]), m.steel));
    g.add(mesh(merge([T(G.box(1.7, 0.08, 0.02), [0, 0.7, 0.71]), T(G.box(1.7, 0.08, 0.02), [0, 1.1, 0.71]), T(G.box(1.7, 0.08, 0.02), [0, 1.5, 0.71])]), m.neonRed, false));
    // 天線陣列
    g.add(mesh(merge([-0.6, -0.2, 0.2, 0.6].map((x, i) => T(G.cyl(0.04, 0.05, 1.6 + i % 2 * 0.6, 5), [x, 2.9 + (i % 2) * 0.3, -0.3]))), m.iron));
    g.add(mesh(merge([0, 1, 2].map((i) => T(G.torus(0.7 + i * 0.2, 0.03, 4, 20, Math.PI), [0, 3.2 + i * 0.35, -0.3], [0, 0, 0]))), m.neonCyan, false));
    const core = new THREE.Group();
    core.add(mesh(T(G.ico(0.42, 1), [0, 0, 0], [0, 0, 0], [1, 1.4, 1]), m.soulStone, false));
    core.position.y = 2.7;
    g.add(core);
    const light = new THREE.PointLight(0x40e8ff, 8, 12, 1.6);
    light.position.set(0, 2.8, 0.6);
    g.add(light);
    g.userData.core = core; g.userData.coreY = 2.7; g.userData.cyber = true;
    return g;
  },
  /** 亡靈伺服器：地堡借來的伺服器機櫃，中央的全息投影是一顆紫色的骷髏 */
  undeadServer() {
    const m = envMaterials();
    const g = new THREE.Group();
    g.add(mesh(T(G.box(7.4, 0.2, 3.4), [0, 0.1, 0]), m.steel));
    const racks = [], leds = [], ledsV = [];
    for (const x of [-2.7, -1.6, 1.6, 2.7]) {
      racks.push(T(G.box(1.0, 2.6, 1.2), [x, 1.5, -0.4]));
      for (let k = 0; k < 9; k++) {
        const y = 0.5 + k * 0.24;
        racks.push(T(G.box(0.9, 0.02, 0.02), [x, y, 0.21]));
        (k % 3 === 1 ? ledsV : leds).push(T(G.box(0.05, 0.04, 0.02), [x - 0.32 + (k % 4) * 0.09, y + 0.08, 0.215]));
      }
    }
    g.add(mesh(merge(racks), m.steel));
    g.add(mesh(merge(leds), m.neonCyan, false));
    g.add(mesh(merge(ledsV), m.neonViolet, false));
    // 中央投影台
    g.add(mesh(merge([T(G.cyl(0.8, 0.95, 0.5, 12), [0, 0.45, 0.1]), T(G.cyl(0.5, 0.5, 0.06, 16), [0, 0.73, 0.1])]), m.darkGlass));
    g.add(mesh(T(G.torus(0.55, 0.03, 4, 24), [0, 0.76, 0.1], [PI / 2, 0, 0]), m.neonViolet, false));
    const holo = new THREE.Group();
    const hm = new THREE.MeshBasicMaterial({ color: 0xb060ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
    holo.add(new THREE.Mesh(merge([T(G.sphere(0.38, 12, 10), [0, 0.1, 0], [0, 0, 0], [1, 1.05, 1.05]), T(G.box(0.36, 0.2, 0.3), [0, -0.22, 0.06])]), hm));
    const hm2 = new THREE.MeshBasicMaterial({ color: 0x38d8ff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false });
    holo.add(new THREE.Mesh(merge([T(G.sphere(0.08, 8, 6), [0.13, 0.12, 0.33]), T(G.sphere(0.08, 8, 6), [-0.13, 0.12, 0.33])]), hm2));
    holo.position.set(0, 1.9, 0.1);
    g.add(holo);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.55, 1.1, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0x8a50ff, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.set(0, 1.3, 0.1);
    g.add(beam);
    // 地上的電纜
    g.add(mesh(merge([0, 1, 2].map((i) => T(G.torus(1.1 + i * 0.4, 0.05, 4, 12, PI * 0.8), [0, 0.06, 1.2], [PI / 2, 0, i * 0.4]))), m.iron));
    const light = new THREE.PointLight(0x8a60ff, 14, 12, 1.6);
    light.position.set(0, 2.2, 1);
    g.add(light);
    g.userData.holo = holo; g.userData.light = light;
    return g;
  },
  // ------------------------------------------------- 魔物傳送門
  portal() {
    const g = new THREE.Group();
    const m = envMaterials();
    const ringMat = new THREE.MeshStandardMaterial({ color: 0x300808, emissive: 0xff2a10, emissiveIntensity: 2 });
    g.add(mesh(T(G.torus(2, 0.25, 6, 20), [0, 2.4, 0]), m.darkStone));
    g.add(mesh(T(G.torus(1.8, 0.08, 4, 24), [0, 2.4, 0.05]), ringMat, false));
    const swirlMat = new THREE.MeshBasicMaterial({ color: 0xff3020, transparent: true, opacity: 0.55, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    const swirl = new THREE.Mesh(new THREE.CircleGeometry(1.75, 24), swirlMat);
    swirl.position.y = 2.4;
    g.add(swirl);
    for (let i = 0; i < 5; i++) {
      const a = PI * 1.1 + (i / 4) * PI * 0.8;
      g.add(mesh(T(G.cone(0.2, 1.0, 4), [Math.cos(a) * 2.2, 2.4 + Math.sin(a) * 2.2, 0], [0, 0, a - PI / 2]), m.roof));
    }
    g.add(mesh(T(G.cyl(2.2, 2.5, 0.3, 10), [0, 0.15, 0]), m.darkStone));
    g.userData.swirl = swirl;
    return g;
  },
};
