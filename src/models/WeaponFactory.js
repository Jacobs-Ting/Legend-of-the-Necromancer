// 白骨鐮刀（五階進化）：彎曲骨質刀刃、脊椎骨握柄、暗紫魔力核心
import * as THREE from 'three';
import { G, T, merge, curvedBlade } from './geo.js';
import { baseMaterials } from './Materials.js';

const PI = Math.PI;

export const WeaponFactory = {
  /**
   * 建立鐮刀。握點在原點，柄沿 +Y，刀刃在頂端朝 +Z 彎曲。
   * 回傳 { group, tipLocal: Vector3, baseLocal: Vector3, coreMat }
   */
  scythe(tier = 1, colorHex = '#9c5cff', opts = {}) {
    const enhance = opts.enhance || 0;
    const runeColors = opts.runeColors || [];
    const m = baseMaterials();
    const color = new THREE.Color(colorHex);
    const coreMat = new THREE.MeshStandardMaterial({ color: 0x14061e, emissive: color, emissiveIntensity: Math.min(2.8, (1.6 + tier * 0.2) * (1 + enhance * 0.04)) }); // 刃光不再蓋過角色本身
    const boneMat = tier >= 4
      ? new THREE.MeshStandardMaterial({ color: 0xd8ccb0, roughness: 0.5, emissive: color, emissiveIntensity: 0.04 })
      : m.bone;
    const s = 1 + (tier - 1) * 0.05; // 模型隨階級略為變大
    const group = new THREE.Group();
    const top = 1.25 * s, bottom = -0.75 * s;

    // 脊椎骨握柄：椎骨節 + 椎間盤
    const shaft = [];
    const n = 14 + tier * 2;
    for (let i = 0; i < n; i++) {
      const y = bottom + ((top - bottom) * (i + 0.5)) / n;
      shaft.push(T(G.cyl(0.038, 0.042, ((top - bottom) / n) * 0.62, 7), [0, y, 0]));
      if (i % 2 === 0) shaft.push(T(G.box(0.13, 0.025, 0.035), [0, y, -0.02])); // 橫突
      shaft.push(T(G.cone(0.018, 0.06, 4), [0, y, -0.05], [-PI / 2, 0, 0])); // 棘突
    }
    group.add(new THREE.Mesh(merge(shaft), boneMat));
    // 皮革握把
    group.add(new THREE.Mesh(T(G.cyl(0.05, 0.05, 0.32, 8), [0, 0, 0]), m.leather));
    // 尾端骨刺
    group.add(new THREE.Mesh(merge([T(G.cone(0.05, 0.22, 6), [0, bottom - 0.1, 0], [PI, 0, 0]), T(G.sphere(0.06, 8, 6), [0, bottom + 0.02, 0])]), boneMat));

    // 刀刃根部：頭骨裝飾
    const head = [
      T(G.sphere(0.11 * s, 10, 8), [0, top + 0.02, 0], [0, 0, 0], [1, 1.1, 1]),
      T(G.box(0.12 * s, 0.05, 0.1), [0, top - 0.08, 0.04]),
    ];
    group.add(new THREE.Mesh(merge(head), boneMat));
    // 刀刃：彎曲骨質，自頂端朝前彎下
    const bladeLen = (1.05 + tier * 0.12) * s;
    const blade = T(curvedBlade(bladeLen, 0.22 * s, 0.38 * s, 0.035), [0, top + 0.05, 0.05], [0, -PI / 2, 0]);
    const bladeMesh = new THREE.Mesh(blade, boneMat);
    group.add(bladeMesh);
    // 刀刃脊骨鋸齒
    const teeth = [];
    for (let i = 0; i < 5 + tier; i++) {
      const k = (i + 1) / (6 + tier);
      teeth.push(T(G.cone(0.025, 0.1, 4), [0, top + 0.12 + Math.sin(k * PI) * 0.18 * s, 0.05 + k * bladeLen * 0.95], [-0.3, 0, 0]));
    }
    group.add(new THREE.Mesh(merge(teeth), m.boneDark));
    // 刀刃發光邊
    const edge = T(curvedBlade(bladeLen * 0.97, 0.05, 0.38 * s, 0.045), [0, top - 0.02, 0.06], [0, -PI / 2, 0]);
    group.add(new THREE.Mesh(edge, coreMat));
    // 背刃（第 4 階起）
    if (tier >= 4) {
      const back = T(curvedBlade(bladeLen * 0.45, 0.12, 0.15, 0.03), [0, top + 0.02, -0.02], [0, PI / 2, 0]);
      group.add(new THREE.Mesh(back, boneMat));
    }
    // 暗紫魔力核心
    const core = new THREE.Mesh(G.oct(0.085 * s), coreMat);
    core.position.set(0, top + 0.02, 0.12);
    group.add(core);
    // 骨環（第 2 階起）
    for (let i = 0; i < tier - 1; i++) {
      const ring = new THREE.Mesh(T(G.torus(0.09 + i * 0.015, 0.012, 4, 14), [0, top - 0.25 - i * 0.18, 0], [PI / 2, 0, 0]), i % 2 ? m.silver : coreMat);
      group.add(ring);
    }
    // 王冠尖刺（第 5 階）
    if (tier >= 5) {
      const crown = [];
      for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; crown.push(T(G.cone(0.025, 0.2, 4), [Math.cos(a) * 0.12, top + 0.18, Math.sin(a) * 0.12])); }
      group.add(new THREE.Mesh(merge(crown), m.gold));
    }
    // 強化光效：+4 背脊光刃、+7 環繞魂晶、+10 魔力光環
    if (enhance >= 4) {
      const spine = T(curvedBlade(bladeLen * 0.9, 0.035, 0.38 * s, 0.05), [0, top + 0.14, 0.04], [0, -PI / 2, 0]);
      group.add(new THREE.Mesh(spine, coreMat));
    }
    if (enhance >= 7) {
      const shards = [];
      for (let i = 0; i < 3; i++) { const a = (i / 3) * PI * 2; shards.push(T(G.oct(0.045), [Math.cos(a) * 0.2, top - 0.1, Math.sin(a) * 0.2])); }
      group.add(new THREE.Mesh(merge(shards), coreMat));
    }
    if (enhance >= 10) {
      group.add(new THREE.Mesh(T(G.torus(0.26 * s, 0.014, 4, 24), [0, top + 0.05, 0.1], [PI / 2, 0, 0]), coreMat));
    }
    // 符文寶石（鑲嵌在握柄上）
    runeColors.forEach((c, i) => {
      if (!c) return;
      const m = new THREE.MeshStandardMaterial({ color: 0x100810, emissive: new THREE.Color(c), emissiveIntensity: 2.2 });
      const gem = new THREE.Mesh(G.oct(0.045), m);
      gem.position.set(0, 0.35 + i * 0.22, 0.05);
      group.add(gem);
    });
    // 流派寶石：鑲在刃根的大型寶石座（品質越高越大越亮，皇家品質加金色外框）
    if (opts.gem) {
      const gc = new THREE.Color(opts.gem.color);
      const q = opts.gem.q || 0;
      const gm = new THREE.MeshStandardMaterial({ color: 0x100008, emissive: gc, emissiveIntensity: 2.4 + q * 0.4, roughness: 0.1, metalness: 0.3 });
      const jewel = new THREE.Mesh(G.oct(0.09 + q * 0.012), gm);
      jewel.scale.set(1, 1.35, 0.8);
      jewel.position.set(0, top - 0.06, 0.12);
      group.add(jewel);
      const setting = new THREE.Mesh(T(G.torus(0.11 + q * 0.012, 0.018, 4, 14), [0, top - 0.06, 0.1]), q >= 4 ? m.gold : m.bone);
      group.add(setting);
    }
    group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    return {
      group, core, coreMat, color,
      tipLocal: new THREE.Vector3(0, top - 0.3 * s, 0.05 + bladeLen * 0.95),
      baseLocal: new THREE.Vector3(0, top + 0.05, 0.1),
    };
  },
};
