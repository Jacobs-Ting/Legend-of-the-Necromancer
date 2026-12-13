// 女主角 瑟蕾娜 Selena：哥德式女性死靈法師（程序化多層 Group + 關節動畫）
import * as THREE from 'three';
import { RigDef } from './Rig.js';
import { G, T, merge, curvedBlade } from './geo.js';
import { baseMaterials } from './Materials.js';

const PI = Math.PI;
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const c01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a, b, k) => a + (b - a) * k;

function selenaRig(extra = null, name = 'selena') {
  const r = new RigDef(name);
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

  // ================= 依 Higgsfield 立繪重新設計：哥德式破碎長禮服、寬袖、及腰銀髮、荊棘骨冠 =================
  // 腰臀 + 骨飾腰帶（垂掛三顆小頭骨與骨鍊）
  r.add('hips', 'gown', T(G.sphere(0.17, 12, 8), [0, -0.02, 0], [0, 0, 0], [1.05, 0.75, 0.85]));
  r.add('hips', 'crownBone', merge([
    T(G.torus(0.165, 0.016, 4, 20), [0, 0.04, 0], [PI / 2, 0, 0]),
    ...[-0.12, 0, 0.12].map((x) => T(G.sphere(0.03, 7, 5), [x, -0.02, 0.15 - Math.abs(x) * 0.25], [0, 0, 0], [1, 1.1, 0.9])),
    ...[-0.13, 0.13].map((x) => T(G.torus(0.05, 0.007, 3, 10, PI), [x * 0.7, -0.03, 0.14], [0, 0, PI])),
  ]));
  // 長禮服：外層深紫黑（寬大蓬裙、長及地面、破碎裙襬），內層紫色襯裙稍長露出
  r.add('skirt', 'gown', G.lathe([[0.16, 0.04], [0.21, -0.1], [0.33, -0.36], [0.47, -0.66], [0.58, -0.9], [0.6, -0.94]], 20));
  r.add('skirt', 'gownSheen', G.lathe([[0.15, -0.06], [0.28, -0.36], [0.44, -0.7], [0.55, -0.97], [0.56, -0.98]], 20));
  const hem = [];
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * PI * 2, L = 0.12 + ((i * 7) % 5) * 0.035;
    hem.push(T(G.cone(0.07, L, 3), [Math.sin(a) * 0.585, -0.93 - L * 0.3, Math.cos(a) * 0.585], [PI - 0.25, a, 0]));
  }
  r.add('skirt', 'gown', merge(hem), true);
  // 裙面縱向撕裂條＋前方脊骨裝飾
  const rips = [];
  for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2 + 0.2; rips.push(T(G.box(0.04, 0.55, 0.01), [Math.sin(a) * 0.45, -0.62, Math.cos(a) * 0.45], [-0.32 * Math.cos(a), a, 0.32 * Math.sin(a)])); }
  r.add('skirt', 'gownSheen', merge(rips), true);
  r.add('skirt', 'crownBone', merge([0, 1, 2, 3, 4, 5, 6].map((i) => T(G.box(0.07 - i * 0.004, 0.035, 0.03), [0, -0.12 - i * 0.1, 0.22 + i * 0.045], [-0.4, 0, 0]))), true);
  // 馬甲：紫色光澤＋骨質束帶
  r.add('spine', 'gownSheen', G.lathe([[0.0, -0.04], [0.15, -0.04], [0.125, 0.08], [0.15, 0.2], [0.0, 0.2]], 14));
  for (let i = 0; i < 5; i++) r.add('spine', 'crownBone', T(G.box(0.1, 0.012, 0.012), [0, -0.02 + i * 0.05, 0.145]), true);
  // 上身：露肩領口、胸前鳥頭骨墜飾、骨鍊
  r.add('chest', 'gown', G.lathe([[0.0, -0.02], [0.15, -0.02], [0.175, 0.08], [0.17, 0.15], [0.12, 0.2], [0.0, 0.2]], 14));
  r.add('chest', 'gown', merge([T(G.sphere(0.078, 10, 8), [0.07, 0.1, 0.1], [0, 0, 0], [1, 0.95, 0.85]), T(G.sphere(0.078, 10, 8), [-0.07, 0.1, 0.1], [0, 0, 0], [1, 0.95, 0.85])]));
  r.add('chest', 'skin', merge([T(G.sphere(0.13, 12, 8, 0, PI * 2, 0, PI * 0.45), [0, 0.17, 0], [0, 0, 0], [1.45, 0.75, 0.85])]));
  r.add('chest', 'gownSheen', T(G.torus(0.165, 0.02, 4, 20, PI * 1.1), [0, 0.19, 0], [PI / 2 - 0.15, 0, -PI * 0.05]));
  r.add('chest', 'crownBone', merge([
    T(G.cone(0.035, 0.11, 5), [0, 0.16, 0.16], [PI, 0, 0]), T(G.sphere(0.03, 7, 5), [0, 0.2, 0.15]),
    T(G.torus(0.09, 0.006, 3, 12, PI), [0, 0.22, 0.09], [0.6, 0, PI]),
  ]));
  r.add('chest', 'glow', T(G.oct(0.012), [0, 0.2, 0.18]), true);
  // 荊棘骨肩飾
  for (const sx of [1, -1]) {
    r.add('chest', 'crownBone', merge([0, 1, 2].map((i) => T(G.cone(0.02, 0.12 - i * 0.02, 5), [0.21 * sx + i * 0.02 * sx, 0.24 - i * 0.02, -0.04 + i * 0.04], [-0.2, 0, -0.9 * sx]))));
    r.add('chest', 'gown', T(G.sphere(0.07, 8, 6, 0, PI * 2, 0, PI * 0.5), [0.21 * sx, 0.17, 0], [0, 0, -0.6 * sx], [1, 0.7, 1.1]));
  }
  // 頸部 + 骨質頸環
  r.add('neck', 'skin', T(G.cyl(0.04, 0.045, 0.12, 8), [0, 0.0, 0]));
  r.add('neck', 'crownBone', T(G.torus(0.046, 0.009, 3, 14), [0, -0.01, 0], [PI / 2, 0, 0]));
  // 頭部：蒼白臉、紫色雙眼、唇
  r.add('head', 'skin', merge([
    T(G.sphere(0.1, 14, 12), [0, 0.08, 0.005], [0, 0, 0], [0.88, 1.08, 0.95]),
    T(G.sphere(0.06, 10, 8), [0, 0.02, 0.035], [0, 0, 0], [0.9, 0.8, 0.9]),
  ]));
  r.add('head', 'eye', merge([T(G.sphere(0.013, 6, 5), [0.034, 0.085, 0.085]), T(G.sphere(0.013, 6, 5), [-0.034, 0.085, 0.085])]));
  r.add('head', 'lips', T(G.box(0.03, 0.008, 0.01), [0, 0.035, 0.09]));
  // 銀白長髮：蓬鬆頭頂＋垂到胸前的兩側長髮束
  r.add('head', 'hairS', merge([
    T(G.sphere(0.118, 14, 10, 0, PI * 2, 0, PI * 0.6), [0, 0.09, -0.015], [-0.12, 0, 0], [1.02, 1.08, 1.1]),
    // 瀏海（側分、柔和的弧形）
    T(G.sphere(0.06, 8, 6), [0.04, 0.15, 0.075], [0.3, 0, -0.4], [1.3, 0.5, 0.6]),
    T(G.sphere(0.05, 8, 6), [-0.05, 0.14, 0.075], [0.3, 0, 0.3], [1.1, 0.5, 0.6]),
    // 兩側垂到胸前的長髮束：圓潤、往下收細
    ...[1, -1].flatMap((sx) => [
      T(G.capsule(0.04, 0.26, 4, 8), [0.105 * sx, -0.06, 0.0], [0.05, 0, 0.1 * sx], [1.1, 1, 0.6]),
      T(G.capsule(0.03, 0.22, 4, 8), [0.12 * sx, -0.3, 0.03], [0.12, 0, 0.06 * sx], [1, 1, 0.6]),
      T(G.cone(0.03, 0.12, 6), [0.125 * sx, -0.48, 0.045], [PI, 0, 0.05 * sx], [1, 1, 0.6]),
    ]),
  ]));
  // 荊棘骨冠：七根長短不一的骨刺
  r.add('head', 'crownBone', merge([
    T(G.torus(0.105, 0.014, 4, 20), [0, 0.15, 0.0], [PI / 2 + 0.25, 0, 0]),
    ...[-3, -2, -1, 0, 1, 2, 3].map((i) => {
      const a = i * 0.42, h = 0.2 - Math.abs(i) * 0.035;
      return T(G.cone(0.016, h, 4), [Math.sin(a) * 0.1, 0.17 + h * 0.45 - Math.abs(i) * 0.01, Math.cos(a) * 0.1 - 0.01], [-0.25 + Math.cos(a) * 0.1, 0, -Math.sin(a) * 0.35]);
    }),
  ]), true);
  r.add('head', 'glow', T(G.oct(0.018), [0, 0.19, 0.1]), true);
  // 背後及腰長髮（三段，跑動時飄動）
  // 背後及腰長髮：由多束圓潤、交錯的髮束組成，往下逐漸散開收細
  const strand = (x, y, len, rr, rz, z = 0) => T(G.capsule(rr, len, 4, 8), [x, y, z], [0, 0, rz], [1.15, 1, 0.55]);
  r.add('hair1', 'hairS', merge([
    T(G.sphere(0.13, 12, 8), [0, 0.02, -0.01], [0, 0, 0], [1.1, 0.9, 0.55]),
    strand(0, -0.18, 0.3, 0.07, 0), strand(0.09, -0.17, 0.3, 0.06, 0.06, 0.01), strand(-0.09, -0.17, 0.3, 0.06, -0.06, 0.01),
    strand(0.16, -0.14, 0.26, 0.045, 0.14, 0.03), strand(-0.16, -0.14, 0.26, 0.045, -0.14, 0.03),
  ]));
  r.add('hair2', 'hairS', merge([
    strand(0, -0.15, 0.26, 0.065, 0), strand(0.1, -0.14, 0.26, 0.055, 0.08), strand(-0.1, -0.14, 0.26, 0.055, -0.08),
    strand(0.18, -0.1, 0.22, 0.04, 0.18, 0.02), strand(-0.18, -0.1, 0.22, 0.04, -0.18, 0.02),
  ]));
  r.add('hair3', 'hairS', merge([-0.15, -0.075, 0, 0.075, 0.15].map((x, i) => T(G.cone(0.05, 0.26 + ((i * 3) % 4) * 0.05, 6), [x * 1.1, -0.12, 0], [PI, 0, x * 0.6], [1, 1, 0.5]))));
  // 手臂：貼身長袖＋垂墜的破碎喇叭袖
  for (const s of ['L', 'R']) {
    r.add('arm' + s, 'gown', T(G.capsule(0.046, 0.22, 3, 8), [0, -0.14, 0]));
    r.add('fore' + s, 'gown', T(G.capsule(0.038, 0.2, 3, 8), [0, -0.13, 0]));
    r.add('fore' + s, 'gown', T(G.cyl(0.05, 0.17, 0.3, 10, true), [0, -0.16, -0.02], [0.18, 0, 0]));
    r.add('fore' + s, 'gownSheen', T(G.cyl(0.045, 0.155, 0.27, 10, true), [0, -0.15, -0.02], [0.18, 0, 0]), true);
    const cuff = [];
    for (let i = 0; i < 7; i++) { const a = (i / 7) * PI * 2; cuff.push(T(G.cone(0.035, 0.14 + (i % 3) * 0.05, 3), [Math.sin(a) * 0.16, -0.36, Math.cos(a) * 0.16 - 0.06], [PI + 0.2, a, 0])); }
    r.add('fore' + s, 'gown', merge(cuff), true);
    r.add('hand' + s, 'skin', merge([T(G.box(0.055, 0.075, 0.032), [0, -0.03, 0]), T(G.box(0.018, 0.05, 0.018), [0.028, -0.02, 0.02])]));
    // 腿：長靴（多半被長裙遮住）
    r.add('thigh' + s, 'leather', T(G.capsule(0.058, 0.32, 3, 8), [0, -0.22, 0]));
    r.add('shin' + s, 'leather', merge([
      T(G.cyl(0.055, 0.045, 0.4, 8), [0, -0.2, 0]),
      T(G.box(0.08, 0.06, 0.18), [0, -0.42, 0.04]),
    ]));
  }
  // 左手：掌心的紫色魂火
  r.add('handL', 'glow', merge([T(G.oct(0.05), [0, -0.1, 0.04]), T(G.oct(0.03), [0.02, -0.16, 0.05], [0.4, 0, 0.3])]), true);
  // 背後的破碎長披擺（與禮服同色，延伸到地面）
  r.add('cloak1', 'gown', T(G.box(0.5, 0.52, 0.015), [0, -0.25, 0]));
  r.add('cloak1', 'gownSheen', T(G.box(0.46, 0.5, 0.01), [0, -0.25, 0.012]));
  r.add('cloak2', 'gown', T(G.box(0.62, 0.44, 0.015), [0, -0.21, 0]));
  r.add('cloak2', 'gownSheen', T(G.box(0.58, 0.42, 0.01), [0, -0.21, 0.012]));
  const tatter = [];
  for (let i = 0; i < 8; i++) tatter.push(T(G.cone(0.05, 0.24 + (i % 3) * 0.1, 3), [-0.33 + i * 0.094, -0.12, 0], [PI, 0, 0], [1, 1, 0.15]));
  r.add('cloak3', 'gown', merge([T(G.box(0.7, 0.12, 0.015), [0, 0.0, 0]), ...tatter]));
  r.height = 1.75;
  if (extra) extra(r);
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

/** 千年前的瑟蕾娜（第七章 Boss）：同一副骨架＋內建骨鐮，供怪物渲染器使用 */
export function pastSelenaRig() {
  const def = selenaRig((r) => {
    const top = 1.25, bottom = -0.75, n = 16;
    const shaft = [];
    for (let i = 0; i < n; i++) {
      const y = bottom + ((top - bottom) * (i + 0.5)) / n;
      shaft.push(T(G.cyl(0.038, 0.042, ((top - bottom) / n) * 0.62, 7), [0, y, 0]));
      if (i % 2 === 0) shaft.push(T(G.box(0.13, 0.025, 0.035), [0, y, -0.02]));
    }
    r.add('weapon', 'bone', merge(shaft));
    r.add('weapon', 'bone', T(curvedBlade(1.25, 0.24, 0.38, 0.035), [0, top + 0.05, 0.05], [0, -PI / 2, 0]));
    r.add('weapon', 'glow', T(curvedBlade(1.2, 0.05, 0.38, 0.045), [0, top - 0.02, 0.06], [0, -PI / 2, 0]), true);
    r.add('weapon', 'glow', T(G.oct(0.07), [0, top + 0.02, 0]), true);
  }, 'pastSelena');
  def.animator = (p, d, s) => {
    // 怪物狀態名稱 → 瑟蕾娜動畫名稱
    const map = { walk: 'run', attack: 'attack2', skill: 'heavy', cast: 'summon', spawn: 'victory' };
    const st = { ...s, anim: map[s.anim] || s.anim, speed: s.speed || 0, phase: s.phase || 0, chargeK: s.chargeK || 0.8, at: s.at || 0 };
    selenaAnimate(p, d, st);
  };
  def.castPoint = [0, 1.5, 0.3];
  return def;
}

export const CharacterFactory = {
  _def: null,
  createSelena() {
    if (!this._def) this._def = selenaRig();
    const def = this._def;
    const mats = { ...baseMaterials() };
    mats.cloth = mats.cloth.clone(); // 受擊閃光用，獨立材質
    mats.gown = mats.gown.clone();
    mats.eye = new THREE.MeshBasicMaterial({ color: 0xc070ff });
    mats.glow = new THREE.MeshStandardMaterial({ color: 0x200830, emissive: 0xb050ff, emissiveIntensity: 2.5 });
    const g = def.buildGroup(mats);
    return { def, root: g.root, joints: g.joints, pose: def.createPose(), materials: mats, animate: selenaAnimate };
  },
};
