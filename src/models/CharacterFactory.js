// 女主角 瑟蕾娜 Selena：哥德式女性死靈法師（程序化多層 Group + 關節動畫）
import * as THREE from 'three';
import { RigDef } from './Rig.js';
import { G, T, merge } from './geo.js';
import { baseMaterials } from './Materials.js';

const PI = Math.PI;
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const c01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a, b, k) => a + (b - a) * k;

function selenaRig() {
  const r = new RigDef('selena');
  r.joint('root', null, [0, 0, 0])
    .joint('hips', 'root', [0, 0.98, 0])
    .joint('skirt', 'hips', [0, 0.02, 0])
    .joint('spine', 'hips', [0, 0.1, 0])
    .joint('chest', 'spine', [0, 0.22, 0])
    .joint('neck', 'chest', [0, 0.27, 0])
    .joint('head', 'neck', [0, 0.1, 0])
    .joint('hair1', 'head', [0, 0.04, -0.1])
    .joint('hair2', 'hair1', [0, -0.34, -0.02])
    .joint('hair3', 'hair2', [0, -0.3, 0])
    .joint('armL', 'chest', [0.19, 0.2, 0]).joint('foreL', 'armL', [0, -0.29, 0]).joint('handL', 'foreL', [0, -0.26, 0])
    .joint('armR', 'chest', [-0.19, 0.2, 0]).joint('foreR', 'armR', [0, -0.29, 0]).joint('handR', 'foreR', [0, -0.26, 0])
    .joint('weapon', 'handR', [0, -0.05, 0.0])
    .joint('thighL', 'hips', [0.09, -0.06, 0]).joint('shinL', 'thighL', [0, -0.45, 0])
    .joint('thighR', 'hips', [-0.09, -0.06, 0]).joint('shinR', 'thighR', [0, -0.45, 0])
    .joint('cloak1', 'chest', [0, 0.2, -0.13]).joint('cloak2', 'cloak1', [0, -0.5, 0]).joint('cloak3', 'cloak2', [0, -0.42, 0]);

  // 腰臀 + 銀扣腰帶
  r.add('hips', 'cloth', T(G.sphere(0.16, 12, 8), [0, -0.02, 0], [0, 0, 0], [1.05, 0.75, 0.8]));
  r.add('hips', 'silver', T(G.torus(0.145, 0.015, 4, 18), [0, 0.06, 0], [PI / 2, 0, 0]));
  r.add('hips', 'silver', T(G.box(0.07, 0.06, 0.02), [0, 0.06, 0.13]));
  // 哥德式戰鬥長裙：外層黑、內層紫、尖角裙襬
  r.add('skirt', 'cloth', G.lathe([[0.15, 0.04], [0.19, -0.12], [0.28, -0.4], [0.38, -0.66], [0.41, -0.72]], 16));
  r.add('skirt', 'clothPurple', G.lathe([[0.14, -0.05], [0.25, -0.35], [0.35, -0.66], [0.39, -0.78]], 16));
  const hem = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * PI * 2;
    hem.push(T(G.cone(0.06, 0.16, 3), [Math.sin(a) * 0.38, -0.78, Math.cos(a) * 0.38], [PI, a, 0]));
  }
  r.add('skirt', 'cloth', merge(hem), true);
  r.add('skirt', 'silver', T(G.torus(0.395, 0.008, 3, 24), [0, -0.66, 0], [PI / 2, 0, 0]), true);
  // 束腰
  r.add('spine', 'cloth', G.lathe([[0.0, -0.04], [0.14, -0.04], [0.12, 0.08], [0.14, 0.2], [0.0, 0.2]], 14));
  r.add('spine', 'clothPurple', T(G.box(0.05, 0.22, 0.02), [0, 0.08, 0.13]));
  for (let i = 0; i < 4; i++) r.add('spine', 'silver', T(G.box(0.08, 0.008, 0.01), [0, 0.0 + i * 0.05, 0.142]), true);
  // 胸部與上身
  r.add('chest', 'cloth', G.lathe([[0.0, -0.02], [0.145, -0.02], [0.17, 0.08], [0.17, 0.16], [0.13, 0.25], [0.06, 0.28], [0.0, 0.28]], 14));
  r.add('chest', 'cloth', merge([T(G.sphere(0.075, 10, 8), [0.068, 0.1, 0.1], [0, 0, 0], [1, 0.95, 0.85]), T(G.sphere(0.075, 10, 8), [-0.068, 0.1, 0.1], [0, 0, 0], [1, 0.95, 0.85])]));
  r.add('chest', 'clothPurple', T(G.box(0.2, 0.025, 0.02), [0, 0.04, 0.14], [0.2, 0, 0]));
  r.add('chest', 'skin', T(G.sphere(0.09, 10, 8, 0, PI * 2, 0, PI * 0.5), [0, 0.2, 0.05], [0.35, 0, 0], [1.1, 0.7, 0.6]));
  // 高領 + 銀胸針
  r.add('chest', 'clothPurple', T(G.cyl(0.08, 0.1, 0.1, 10, true), [0, 0.3, -0.02]));
  r.add('chest', 'silver', T(G.oct(0.025), [0, 0.18, 0.15]));
  r.add('chest', 'glow', T(G.oct(0.014), [0, 0.18, 0.165]));
  // 白骨肩甲
  for (const sx of [1, -1]) {
    r.add('chest', 'bone', T(G.sphere(0.11, 10, 7, 0, PI * 2, 0, PI * 0.5), [0.2 * sx, 0.21, 0], [0, 0, -0.45 * sx], [1, 0.8, 1.15]));
    r.add('chest', 'bone', merge([0, 1, 2].map((i) => T(G.cone(0.022, 0.14 - i * 0.02, 5), [0.22 * sx + i * 0.025 * sx, 0.3 - i * 0.03, -0.05 + i * 0.05], [-0.2, 0, -0.7 * sx]))));
    r.add('chest', 'silver', T(G.torus(0.1, 0.008, 3, 14, PI), [0.2 * sx, 0.2, 0], [0, PI / 2, -0.45 * sx]), true);
  }
  // 頸部 + 銀項圈
  r.add('neck', 'skin', T(G.cyl(0.04, 0.045, 0.12, 8), [0, 0.0, 0]));
  r.add('neck', 'silver', T(G.torus(0.046, 0.007, 3, 14), [0, -0.02, 0], [PI / 2, 0, 0]));
  // 頭部：蒼白臉、紫色雙眼、唇
  r.add('head', 'skin', merge([
    T(G.sphere(0.1, 14, 12), [0, 0.08, 0.005], [0, 0, 0], [0.88, 1.08, 0.95]),
    T(G.sphere(0.06, 10, 8), [0, 0.02, 0.035], [0, 0, 0], [0.9, 0.8, 0.9]),
  ]));
  r.add('head', 'eye', merge([T(G.sphere(0.012, 6, 5), [0.034, 0.085, 0.085]), T(G.sphere(0.012, 6, 5), [-0.034, 0.085, 0.085])]));
  r.add('head', 'lips', T(G.box(0.03, 0.008, 0.01), [0, 0.035, 0.09]));
  // 銀白長髮
  r.add('head', 'hair', merge([
    T(G.sphere(0.112, 14, 10, 0, PI * 2, 0, PI * 0.58), [0, 0.09, -0.012], [-0.12, 0, 0], [0.95, 1.05, 1.05]),
    T(G.box(0.2, 0.06, 0.04), [0, 0.15, 0.08], [0.4, 0, 0]), // 瀏海
    T(G.box(0.05, 0.3, 0.04), [0.085, -0.04, 0.05], [0, 0, 0.05]), // 側髮
    T(G.box(0.05, 0.3, 0.04), [-0.085, -0.04, 0.05], [0, 0, -0.05]),
  ]));
  r.add('head', 'silver', T(G.torus(0.1, 0.006, 3, 18, PI), [0, 0.13, 0.0], [-0.3, 0, 0]), true); // 頭冠
  r.add('head', 'glow', T(G.oct(0.016), [0, 0.2, 0.075]), true);
  r.add('hair1', 'hair', T(G.box(0.22, 0.38, 0.05), [0, -0.17, 0], [0, 0, 0], [1, 1, 1]));
  r.add('hair2', 'hair', T(G.box(0.2, 0.32, 0.045), [0, -0.15, 0]));
  r.add('hair3', 'hair', merge([T(G.cone(0.1, 0.28, 4), [0, -0.12, 0], [PI, PI / 4, 0], [1, 1, 0.3])]));
  // 手臂：黑色長袖 + 皮革手套 + 銀護腕
  for (const s of ['L', 'R']) {
    r.add('arm' + s, 'cloth', T(G.capsule(0.045, 0.22, 3, 8), [0, -0.14, 0]));
    r.add('fore' + s, 'leather', T(G.capsule(0.037, 0.2, 3, 8), [0, -0.13, 0]));
    r.add('fore' + s, 'silver', T(G.cyl(0.045, 0.042, 0.08, 8), [0, -0.16, 0]));
    r.add('fore' + s, 'clothPurple', T(G.cyl(0.055, 0.075, 0.08, 8, true), [0, -0.02, 0]), true);
    r.add('hand' + s, 'leather', merge([T(G.box(0.06, 0.08, 0.035), [0, -0.03, 0]), T(G.box(0.02, 0.05, 0.02), [0.03, -0.02, 0.02])]));
    // 腿：黑長襪 + 皮革長靴
    r.add('thigh' + s, 'leather', T(G.capsule(0.06, 0.32, 3, 8), [0, -0.22, 0]));
    r.add('shin' + s, 'leather', merge([
      T(G.cyl(0.055, 0.045, 0.4, 8), [0, -0.2, 0]),
      T(G.cyl(0.065, 0.06, 0.08, 8, true), [0, -0.02, 0]),
      T(G.box(0.08, 0.06, 0.18), [0, -0.42, 0.04]),
      T(G.box(0.03, 0.06, 0.03), [0, -0.44, -0.04]),
    ]));
    r.add('shin' + s, 'silver', merge([T(G.torus(0.052, 0.006, 3, 12), [0, -0.12, 0], [PI / 2, 0, 0]), T(G.torus(0.05, 0.006, 3, 12), [0, -0.26, 0], [PI / 2, 0, 0])]), true);
  }
  // 黑色披風（三段，隨移動飄動）
  r.add('cloak1', 'cloth', T(G.box(0.46, 0.52, 0.015), [0, -0.25, 0]));
  r.add('cloak1', 'clothPurple', T(G.box(0.44, 0.5, 0.01), [0, -0.25, 0.012]));
  r.add('cloak2', 'cloth', T(G.box(0.54, 0.44, 0.015), [0, -0.21, 0]));
  r.add('cloak2', 'clothPurple', T(G.box(0.52, 0.42, 0.01), [0, -0.21, 0.012]));
  const tatter = [];
  for (let i = 0; i < 6; i++) tatter.push(T(G.cone(0.05, 0.22 + (i % 2) * 0.1, 3), [-0.26 + i * 0.104, -0.12, 0], [PI, 0, 0], [1, 1, 0.15]));
  r.add('cloak3', 'cloth', merge([T(G.box(0.6, 0.12, 0.015), [0, 0.0, 0]), ...tatter]));
  r.height = 1.75;
  return r.finalize();
}

/** 主角動畫：依狀態機輸出關節姿勢 */
function selenaAnimate(p, d, s) {
  const J = d.index;
  const t = s.time;
  const st = s.anim;
  const k = s.at ?? 0;
  // 基礎：手臂略張、持鐮
  p.r(J.armL, 0.05, 0, 0.18); p.r(J.foreL, -0.25);
  p.r(J.armR, -0.25, 0, -0.18); p.r(J.foreR, -0.9);
  p.r(J.weapon, 0.55, 0, -0.15);
  p.r(J.hair1, 0.12); p.r(J.hair2, 0.08);
  // 披風與頭髮隨速度飄動
  const v = Math.min(1, s.speed / 9);
  const flutter = Math.sin(t * 9) * 0.06 * (0.3 + v);
  p.r(J.cloak1, 0.12 + v * 0.55 + flutter); p.r(J.cloak2, v * 0.35 + flutter * 1.4); p.r(J.cloak3, v * 0.25 + flutter * 2);
  p.r(J.hair1, v * 0.4 + flutter * 0.5); p.r(J.hair2, v * 0.2 + flutter);
  p.r(J.skirt, -v * 0.08, 0, Math.sin(t * 7) * 0.02 * v);

  switch (st) {
    case 'idle': {
      const b = Math.sin(t * 1.8);
      p.r(J.chest, b * 0.025); p.r(J.head, Math.sin(t * 0.6) * 0.05, Math.sin(t * 0.4) * 0.15);
      p.o(J.hips, 0, b * 0.008, 0);
      p.r(J.armL, b * 0.04, 0, 0); p.r(J.thighL, 0, -0.1, 0.03); p.r(J.thighR, 0.05, 0.12, -0.03);
      break;
    }
    case 'walk': case 'run': {
      const run = st === 'run';
      const ph = s.phase, sw = Math.sin(ph);
      const a = run ? 0.85 : 0.5;
      p.r(J.thighL, sw * a); p.r(J.thighR, -sw * a);
      p.r(J.shinL, Math.max(0, -Math.cos(ph)) * a * 1.4); p.r(J.shinR, Math.max(0, Math.cos(ph)) * a * 1.4);
      p.o(J.hips, 0, Math.abs(Math.cos(ph)) * (run ? 0.06 : 0.03) - (run ? 0.05 : 0.01), 0);
      p.r(J.armL, -sw * a * 0.7); p.r(J.armR, sw * a * 0.3 + (run ? 0.3 : 0));
      p.r(J.spine, run ? 0.18 : 0.05, sw * 0.08); p.r(J.head, run ? -0.12 : 0);
      if (run) p.r(J.weapon, 0.4, 0, -0.3);
      break;
    }
    case 'attack1': case 'attack2': {
      // 橫向斬擊：上身由一側旋轉至另一側
      const dir = st === 'attack1' ? 1 : -1;
      const a = k < 0.3 ? -ease(k / 0.3) : k < 0.55 ? -1 + 2 * ease((k - 0.3) / 0.25) : 1 - ease((k - 0.55) / 0.45) * 0.6;
      p.r(J.spine, 0.1, a * 0.7 * dir); p.r(J.chest, 0, a * 0.5 * dir);
      p.r(J.armR, -1.35, 0, -0.3 - (dir > 0 ? 0.2 : 0)); p.r(J.foreR, 0.75);
      p.r(J.weapon, 0.9, 0, (dir > 0 ? -1.2 : 1.6));
      p.r(J.armL, -0.5, 0, 0.6); p.r(J.thighL, -0.45); p.r(J.shinL, 0.35); p.r(J.thighR, 0.3);
      p.o(J.hips, 0, -0.07, 0.05);
      break;
    }
    case 'attack3': {
      // 旋轉鐮刀：全身轉一圈
      const spin = ease(c01(k / 0.75)) * PI * 2;
      p.r(J.root, 0, spin, 0);
      p.r(J.armR, -1.4, 0, -0.5); p.r(J.foreR, 0.7); p.r(J.weapon, 1.0, 0, -1.3);
      p.r(J.armL, -1.0, 0, 0.9); p.o(J.hips, 0, -0.08, 0); p.r(J.thighL, -0.3); p.r(J.thighR, 0.3);
      break;
    }
    case 'attack4': {
      // 大範圍迴旋斬：躍起旋轉兩圈
      const spin = ease(c01(k / 0.8)) * PI * 4;
      const jump = Math.sin(c01(k / 0.8) * PI) * 0.45;
      p.r(J.root, 0, spin, 0); p.o(J.root, 0, jump, 0);
      p.r(J.armR, -1.5, 0, -0.9); p.r(J.foreR, 0.4); p.r(J.weapon, 1.2, 0, -1.5);
      p.r(J.armL, -0.6, 0, 1.2); p.r(J.thighL, -0.8); p.r(J.shinL, 1.2); p.r(J.thighR, 0.2); p.r(J.shinR, 0.6);
      break;
    }
    case 'attack5': {
      // 舉鐮過頂後向前劈下，釋放幽冥斬擊波
      const raise = k < 0.35 ? ease(k / 0.35) : k < 0.5 ? 1 - ease((k - 0.35) / 0.15) * 1.6 : -0.6 + ease((k - 0.5) / 0.5) * 0.6;
      p.r(J.armR, -1.2 - raise * 1.6, 0, -0.1); p.r(J.foreR, -0.2 - raise * 0.4);
      p.r(J.armL, -1.2 - raise * 1.4, 0, 0.3); p.r(J.foreL, -0.5);
      p.r(J.weapon, 1.4 - raise * 0.3, 0, 0);
      p.r(J.spine, -raise * 0.25 + 0.25 * (raise < 0 ? 1 : 0)); p.r(J.chest, -raise * 0.15);
      p.r(J.thighL, -0.6); p.r(J.shinL, 0.5); p.r(J.thighR, 0.4); p.o(J.hips, 0, -0.1, 0.05);
      break;
    }
    case 'charge': {
      // 蓄力：鐮刀置於身後，周身魔力聚集
      const c = s.chargeK ?? 0;
      p.r(J.spine, 0.2, -0.6 - c * 0.3); p.r(J.chest, 0, -0.3);
      p.r(J.armR, -0.8, 0, -0.8); p.r(J.foreR, -0.3); p.r(J.weapon, 1.3, 0, -1.6);
      p.r(J.armL, -1.3, 0, 0.5); p.r(J.foreL, -0.2);
      p.r(J.thighL, -0.5); p.r(J.shinL, 0.6); p.r(J.thighR, 0.5); p.r(J.shinR, 0.3);
      p.o(J.hips, 0, -0.12 - c * 0.04, 0); p.o(J.root, Math.sin(t * 40) * 0.01 * c, 0, 0);
      break;
    }
    case 'heavy': {
      // 死亡漩渦：高速旋轉
      const spin = k * PI * 6;
      p.r(J.root, 0, spin, 0); p.o(J.root, 0, Math.sin(k * PI) * 0.25, 0);
      p.r(J.armR, -1.55, 0, -1.0); p.r(J.foreR, 0.2); p.r(J.weapon, 1.4, 0, -1.55);
      p.r(J.armL, -0.6, 0, 1.3);
      p.r(J.thighL, -0.4); p.r(J.shinL, 0.8);
      break;
    }
    case 'dodge': {
      p.r(J.spine, 0.55); p.r(J.head, -0.3);
      p.r(J.thighL, -0.9); p.r(J.shinL, 1.2); p.r(J.thighR, 0.6); p.r(J.shinR, 0.5);
      p.r(J.armL, 0.8, 0, 0.4); p.r(J.armR, 0.6); p.o(J.hips, 0, -0.2, 0);
      p.r(J.cloak1, 0.9); p.r(J.cloak2, 0.5);
      break;
    }
    case 'summon': case 'collect': case 'ultimate': {
      // 舉起白骨鐮刀施法
      const up = ease(c01(k / 0.3));
      p.r(J.armR, -2.8 * up, 0, -0.2 * up); p.r(J.foreR, 0.6 * up); p.r(J.weapon, -0.4 * up, 0, 0);
      p.r(J.armL, -1.2 * up, 0, 0.9 * up); p.r(J.foreL, -0.3);
      p.r(J.chest, -0.15 * up); p.r(J.head, -0.25 * up);
      if (st === 'ultimate') p.o(J.root, 0, Math.sin(c01(k) * PI) * 0.6, 0);
      if (st === 'collect') p.o(J.root, 0, Math.sin(c01(k) * PI) * 0.15, 0);
      break;
    }
    case 'hit': {
      const h = 1 - c01(s.t / 0.3);
      p.r(J.spine, -0.3 * h); p.r(J.head, -0.4 * h); p.r(J.armL, -0.5 * h);
      break;
    }
    case 'death': {
      const dk = ease(s.t / 1.1);
      p.r(J.thighL, -1.4 * dk); p.r(J.shinL, 2.2 * dk); p.r(J.thighR, -1.3 * dk); p.r(J.shinR, 2.2 * dk);
      p.o(J.root, 0, -0.5 * dk, 0); p.r(J.spine, 0.6 * dk); p.r(J.head, 0.6 * dk);
      p.r(J.armR, 0.4 * dk); p.r(J.armL, 0.3 * dk);
      break;
    }
    case 'victory': {
      const up = ease(c01(s.t / 0.6));
      p.r(J.armR, -2.9 * up, 0, -0.3); p.r(J.foreR, 0.3); p.r(J.weapon, -0.3 * up, 0, 0);
      p.r(J.armL, 0.2, 0, 0.3); p.r(J.head, -0.2 * up);
      p.r(J.thighR, 0.15, 0.2, 0);
      break;
    }
  }
}

export const CharacterFactory = {
  _def: null,
  createSelena() {
    if (!this._def) this._def = selenaRig();
    const def = this._def;
    const mats = { ...baseMaterials() };
    mats.cloth = mats.cloth.clone(); // 受擊閃光用，獨立材質
    mats.eye = new THREE.MeshBasicMaterial({ color: 0xc070ff });
    mats.glow = new THREE.MeshStandardMaterial({ color: 0x200830, emissive: 0xb050ff, emissiveIntensity: 2.5 });
    const g = def.buildGroup(mats);
    return { def, root: g.root, joints: g.joints, pose: def.createPose(), materials: mats, animate: selenaAnimate };
  },
};
