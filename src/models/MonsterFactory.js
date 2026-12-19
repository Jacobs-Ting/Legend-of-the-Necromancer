// 八種魔物的程序化 3D 骨架模型與動畫
import * as THREE from 'three';
import { RigDef } from './Rig.js';
import { pastSelenaRig } from './CharacterFactory.js';
import { G, T, merge, boneSeg, skullGeo, eyePair, ribCage, pelvisGeo, curvedBlade, straightBlade, featherFan, membrane } from './geo.js';

const PI = Math.PI;
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

// ---------------------------------------------------------------- 人形共用骨架
function humanoidJoints(r, o = {}) {
  const hip = o.hip ?? 0.95, sh = o.shoulder ?? 0.24, up = o.upper ?? 0.32, fl = o.fore ?? 0.3, th = o.thigh ?? 0.44, sn = o.shin ?? 0.42;
  r.joint('root', null, [0, 0, 0])
    .joint('hips', 'root', [0, hip, 0])
    .joint('spine', 'hips', [0, 0.08, 0])
    .joint('chest', 'spine', [0, o.chestY ?? 0.28, 0])
    .joint('head', 'chest', [0, o.headY ?? 0.42, 0])
    .joint('armL', 'chest', [sh, o.armY ?? 0.24, 0])
    .joint('foreL', 'armL', [0, -up, 0])
    .joint('armR', 'chest', [-sh, o.armY ?? 0.24, 0])
    .joint('foreR', 'armR', [0, -up, 0])
    .joint('thighL', 'hips', [o.hipW ?? 0.11, -0.05, 0])
    .joint('shinL', 'thighL', [0, -th, 0])
    .joint('thighR', 'hips', [-(o.hipW ?? 0.11), -0.05, 0])
    .joint('shinR', 'thighR', [0, -th, 0]);
  return { up, fl, th, sn };
}

function boneLimbs(r, L, mat = 'bone', rad = 0.038) {
  r.add('armL', mat, T(boneSeg(L.up - 0.04, rad), [0, -L.up / 2, 0]));
  r.add('armR', mat, T(boneSeg(L.up - 0.04, rad), [0, -L.up / 2, 0]));
  r.add('foreL', mat, merge([T(boneSeg(L.fl - 0.04, rad * 0.85), [0.015, -L.fl / 2, 0]), T(boneSeg(L.fl - 0.04, rad * 0.7), [-0.02, -L.fl / 2, 0])]));
  r.add('foreR', mat, merge([T(boneSeg(L.fl - 0.04, rad * 0.85), [0.015, -L.fl / 2, 0]), T(boneSeg(L.fl - 0.04, rad * 0.7), [-0.02, -L.fl / 2, 0])]));
  // 手掌（指骨）
  const hand = merge([T(G.box(0.08, 0.06, 0.05), [0, -L.fl - 0.03, 0]), T(G.box(0.07, 0.07, 0.02), [0, -L.fl - 0.09, 0.02])]);
  r.add('foreL', mat, hand);
  r.add('foreR', mat, hand);
  r.add('thighL', mat, T(boneSeg(L.th - 0.04, rad * 1.2), [0, -L.th / 2, 0]));
  r.add('thighR', mat, T(boneSeg(L.th - 0.04, rad * 1.2), [0, -L.th / 2, 0]));
  const shin = merge([T(boneSeg(L.sn - 0.04, rad), [0, -L.sn / 2, 0]), T(G.box(0.1, 0.05, 0.2), [0, -L.sn - 0.02, 0.05])]);
  r.add('shinL', mat, shin);
  r.add('shinR', mat, shin);
}

/** 通用人形動畫 */
function humanoidAnim(p, d, s, o = {}) {
  const J = d.index;
  const t = s.time;
  const two = o.twoHanded;
  p.r(J.armL, 0, 0, 0.14 + (o.armSpread || 0));
  p.r(J.armR, 0, 0, -0.14 - (o.armSpread || 0));
  p.r(J.foreL, -0.15);
  p.r(J.foreR, -0.25);
  if (o.hunch) { p.r(J.spine, o.hunch); p.r(J.head, -o.hunch * 0.7); }
  if (o.float) p.o(J.root, 0, o.float + Math.sin(t * 2.2 + s.seed) * 0.12, 0);
  // 武器持握：雙手武器時左手靠向右手
  if (two) { p.r(J.armL, -0.6, 0, -0.35); p.r(J.foreL, -0.7); p.r(J.armR, -0.5, 0, 0.2); p.r(J.foreR, -0.5); }

  switch (s.anim) {
    case 'idle': {
      const b = Math.sin(t * 2 + s.seed);
      p.r(J.chest, b * 0.03);
      p.r(J.head, Math.sin(t * 0.7 + s.seed) * 0.08, Math.sin(t * 0.5 + s.seed) * 0.2);
      p.r(J.armL, b * 0.04); p.r(J.armR, -b * 0.04);
      if (o.jitter) p.r(J.head, 0, 0, Math.sin(t * 13 + s.seed) * 0.05);
      break;
    }
    case 'walk': {
      const ph = s.phase, sw = Math.sin(ph), amp = Math.min(1.2, 0.5 + s.speed * 0.12) * (o.stride || 1);
      if (!o.float) {
        p.r(J.thighL, sw * 0.65 * amp); p.r(J.thighR, -sw * 0.65 * amp);
        p.r(J.shinL, Math.max(0, -Math.cos(ph)) * 0.9 * amp); p.r(J.shinR, Math.max(0, Math.cos(ph)) * 0.9 * amp);
        p.o(J.hips, 0, Math.abs(Math.cos(ph)) * 0.05 - 0.03, 0);
      } else {
        p.r(J.thighL, 0.3); p.r(J.thighR, 0.3); p.r(J.shinL, 0.4); p.r(J.shinR, 0.4);
      }
      if (!two) { p.r(J.armL, -sw * 0.5 * amp); p.r(J.armR, sw * 0.4 * amp); }
      p.r(J.chest, 0.06 * amp, sw * 0.1);
      if (o.lurch) p.r(J.spine, 0, 0, sw * 0.15);
      break;
    }
    case 'attack': case 'skill': {
      const a = s.at, big = s.anim === 'skill' ? 1.25 : 1;
      let raise, twist;
      if (a < 0.45) { const k = ease(a / 0.45); raise = k; twist = k; }
      else if (a < 0.62) { const k = ease((a - 0.45) / 0.17); raise = 1 - k * 1.25; twist = 1 - k * 2; }
      else { const k = ease((a - 0.62) / 0.38); raise = -0.25 * (1 - k); twist = -1 * (1 - k); }
      if (o.claw) {
        p.r(J.armR, -1.6 * raise - 0.4, 0, -0.4 * raise); p.r(J.armL, -1.4 * (1 - Math.abs(raise)) - 0.3, 0, 0.5 * raise);
        p.r(J.chest, 0.25, twist * 0.4 * big);
      } else {
        p.r(J.armR, -2.3 * raise * big - 0.2, 0, -0.2 * twist);
        if (two) p.r(J.armL, -2.0 * raise * big, 0, 0.2);
        p.r(J.chest, -0.15 * raise + 0.1, twist * 0.45 * big);
      }
      p.r(J.thighL, -0.3 * Math.abs(raise)); p.r(J.shinL, 0.25); p.r(J.thighR, 0.35 * Math.abs(raise));
      p.o(J.hips, 0, -0.06 * Math.abs(raise), 0);
      break;
    }
    case 'cast': {
      const k = Math.sin(clamp01(s.at) * PI);
      p.r(J.armR, -1.6 * k - 0.2, 0, -0.2); p.r(J.armL, -1.2 * k, 0, 0.4 * k);
      p.r(J.chest, -0.15 * k); p.r(J.head, -0.15 * k);
      break;
    }
    case 'hit': {
      const k = 1 - clamp01(s.t / 0.25);
      p.r(J.chest, -0.35 * k); p.r(J.head, -0.3 * k); p.r(J.armL, -0.5 * k); p.r(J.armR, -0.4 * k);
      break;
    }
    case 'death': {
      const k = ease(s.t / 0.55);
      p.r(J.root, -1.45 * k); p.o(J.root, 0, -0.15 * k, -0.2 * k);
      p.r(J.armL, -1.2 * k, 0, 0.6 * k); p.r(J.armR, -1.0 * k, 0, -0.6 * k);
      p.r(J.head, -0.5 * k); p.r(J.thighL, 0.5 * k);
      break;
    }
    case 'spawn': {
      const k = ease(s.t / 0.9);
      p.o(J.root, 0, -(1 - k) * 1.9, 0);
      p.r(J.armL, -2.2 * (1 - k)); p.r(J.armR, -2.4 * (1 - k)); p.r(J.chest, 0.5 * (1 - k));
      break;
    }
    case 'victory': {
      p.r(J.armR, -2.8); p.r(J.chest, -0.1);
      break;
    }
  }
  if (o.wings) {
    const f = s.anim === 'walk' || o.float ? Math.sin(t * 7 + s.seed) : Math.sin(t * 2 + s.seed) * 0.4;
    p.r(J.wingL, 0, -0.4 + f * 0.45, 0.2 + f * 0.25);
    p.r(J.wingR, 0, 0.4 - f * 0.45, -0.2 - f * 0.25);
  }
}

// ---------------------------------------------------------------- 骸骨劍士
function skeleton() {
  const r = new RigDef('skeleton');
  const L = humanoidJoints(r, {});
  r.add('hips', 'bone', pelvisGeo());
  r.add('hips', 'rust', T(G.cyl(0.17, 0.24, 0.26, 8, true), [0, -0.08, 0]), true);
  r.add('spine', 'bone', T(G.cyl(0.035, 0.035, 0.3, 6), [0, 0.1, -0.03]));
  r.add('chest', 'bone', T(ribCage(0.19, 0.34, 4), [0, 0.1, 0]));
  r.add('chest', 'bone', T(G.box(0.46, 0.05, 0.08), [0, 0.25, -0.02])); // 鎖骨
  r.add('chest', 'rust', T(G.box(0.2, 0.26, 0.04), [0.08, 0.1, 0.2], [0.1, 0.3, 0]), true); // 破胸甲
  r.add('chest', 'rust', T(G.sphere(0.12, 8, 6, 0, PI * 2, 0, PI / 2), [0.27, 0.24, 0], [0, 0, -0.4]));
  r.add('head', 'bone', skullGeo(1));
  r.add('head', 'eye', eyePair(1));
  r.add('head', 'rust', T(G.sphere(0.175, 10, 6, 0, PI * 2, 0, PI * 0.45), [0, 0.04, -0.01]), true);
  boneLimbs(r, L);
  // 長劍
  r.add('foreR', 'metal', T(straightBlade(0.85, 0.08, 0.025), [0, -L.fl - 0.06, 0.06], [PI / 2, 0, 0]));
  r.add('foreR', 'rust', T(G.box(0.24, 0.04, 0.05), [0, -L.fl - 0.06, 0.06]));
  r.add('foreR', 'leather', T(G.cyl(0.022, 0.022, 0.16, 6), [0, -L.fl - 0.06, -0.04], [PI / 2, 0, 0]));
  r.animator = (p, d, s) => humanoidAnim(p, d, s, {});
  r.height = 1.9; r.weaponTip = 0.9;
  return r.finalize();
}

// ---------------------------------------------------------------- 地獄骸犬
function hound() {
  const r = new RigDef('hound');
  r.joint('root', null, [0, 0, 0])
    .joint('body', 'root', [0, 0.66, 0])
    .joint('neck', 'body', [0, 0.08, 0.42])
    .joint('head', 'neck', [0, 0.14, 0.18])
    .joint('jaw', 'head', [0, -0.06, 0.02])
    .joint('legFL', 'body', [0.14, -0.04, 0.34]).joint('lowFL', 'legFL', [0, -0.32, 0])
    .joint('legFR', 'body', [-0.14, -0.04, 0.34]).joint('lowFR', 'legFR', [0, -0.32, 0])
    .joint('legBL', 'body', [0.13, -0.02, -0.36]).joint('lowBL', 'legBL', [0, -0.32, 0])
    .joint('legBR', 'body', [-0.13, -0.02, -0.36]).joint('lowBR', 'legBR', [0, -0.32, 0])
    .joint('tail1', 'body', [0, 0.04, -0.5]).joint('tail2', 'tail1', [0, 0, -0.22]);
  r.add('body', 'bone', T(G.cyl(0.04, 0.04, 0.95, 6), [0, 0.03, 0], [PI / 2, 0, 0]));
  r.add('body', 'bone', T(ribCage(0.17, 0.42, 5), [0, -0.06, 0.06], [PI / 2, 0, 0], [1, 1, 0.9]));
  r.add('body', 'bone', T(pelvisGeo(0.85), [0, -0.02, -0.38], [0.3, 0, 0]));
  for (let i = 0; i < 5; i++) r.add('body', 'boneDark', T(G.cone(0.03, 0.12, 4), [0, 0.1, 0.3 - i * 0.16]), true); // 背棘
  r.add('neck', 'bone', T(G.cyl(0.04, 0.045, 0.24, 6), [0, 0.06, 0.08], [0.9, 0, 0]));
  // 犬型頭骨
  r.add('head', 'bone', merge([
    T(G.sphere(0.12, 8, 6), [0, 0.02, -0.02], [0, 0, 0], [1, 0.9, 1.1]),
    T(G.box(0.13, 0.09, 0.24), [0, -0.01, 0.15]),
    T(G.box(0.1, 0.06, 0.08), [0, -0.01, 0.3]),
  ]));
  r.add('head', 'eye', eyePair(1, 0.04, 0.08, 0.06, 0.03));
  r.add('head', 'bone', merge([T(G.cone(0.015, 0.08, 4), [0.04, -0.07, 0.3], [PI, 0, 0]), T(G.cone(0.015, 0.08, 4), [-0.04, -0.07, 0.3], [PI, 0, 0])]));
  r.add('head', 'boneDark', merge([T(G.cone(0.025, 0.12, 4), [0.07, 0.11, -0.04], [-0.5, 0, 0.3]), T(G.cone(0.025, 0.12, 4), [-0.07, 0.11, -0.04], [-0.5, 0, -0.3])]));
  r.add('jaw', 'bone', merge([T(G.box(0.1, 0.035, 0.26), [0, -0.03, 0.15]), T(G.cone(0.012, 0.06, 4), [0.035, 0.0, 0.25]), T(G.cone(0.012, 0.06, 4), [-0.035, 0.0, 0.25])]));
  for (const leg of ['FL', 'FR', 'BL', 'BR']) {
    r.add('leg' + leg, 'bone', T(boneSeg(0.28, 0.035), [0, -0.16, 0]));
    r.add('low' + leg, 'bone', merge([T(boneSeg(0.28, 0.03), [0, -0.15, 0]), T(G.box(0.08, 0.04, 0.12), [0, -0.31, 0.04])]));
  }
  r.add('tail1', 'bone', T(boneSeg(0.2, 0.025), [0, 0, -0.1], [PI / 2, 0, 0]));
  r.add('tail2', 'bone', T(G.cone(0.025, 0.24, 5), [0, 0, -0.12], [-PI / 2, 0, 0]));
  r.animator = (p, d, s) => {
    const J = d.index, t = s.time;
    p.r(J.tail1, 0.4, Math.sin(t * 6 + s.seed) * 0.4);
    p.r(J.neck, -0.15);
    switch (s.anim) {
      case 'idle': {
        const b = Math.sin(t * 3 + s.seed);
        p.o(J.body, 0, b * 0.01, 0); p.r(J.head, b * 0.05); p.r(J.jaw, 0.1 + Math.max(0, b) * 0.15);
        break;
      }
      case 'walk': {
        const ph = s.phase * 1.2, a = Math.sin(ph), b = Math.sin(ph + PI * 0.5);
        const amp = 0.7;
        p.r(J.legFL, a * amp); p.r(J.lowFL, Math.max(0, -a) * 0.7);
        p.r(J.legBR, a * amp); p.r(J.lowBR, -Math.max(0, a) * 0.6);
        p.r(J.legFR, -b * amp); p.r(J.lowFR, Math.max(0, b) * 0.7);
        p.r(J.legBL, -b * amp); p.r(J.lowBL, -Math.max(0, -b) * 0.6);
        p.r(J.body, Math.sin(ph * 2) * 0.06); p.o(J.body, 0, Math.abs(Math.sin(ph)) * 0.06, 0);
        p.r(J.head, -Math.sin(ph * 2) * 0.1); p.r(J.jaw, 0.25);
        break;
      }
      case 'attack': case 'skill': {
        const a = s.at;
        const k = a < 0.4 ? -ease(a / 0.4) * 0.5 : a < 0.6 ? -0.5 + ease((a - 0.4) / 0.2) * 1.5 : 1 - ease((a - 0.6) / 0.4);
        p.o(J.body, 0, Math.max(0, k) * 0.18, k * 0.35);
        p.r(J.body, -k * 0.25); p.r(J.head, k * 0.35); p.r(J.jaw, 0.2 + Math.max(0, k) * 0.7);
        p.r(J.legFL, -k * 0.9); p.r(J.legFR, -k * 0.9); p.r(J.legBL, k * 0.6); p.r(J.legBR, k * 0.6);
        break;
      }
      case 'hit': { const k = 1 - clamp01(s.t / 0.25); p.r(J.body, -0.2 * k); p.r(J.head, -0.4 * k); break; }
      case 'death': {
        const k = ease(s.t / 0.5);
        p.r(J.root, 0, 0, 1.5 * k); p.o(J.root, 0, -0.1 * k, 0);
        p.r(J.legFL, 0.5 * k); p.r(J.legBL, 0.5 * k); p.r(J.jaw, 0.6 * k);
        break;
      }
      case 'spawn': { const k = ease(s.t / 0.9); p.o(J.root, 0, -(1 - k) * 1.2, 0); p.r(J.body, -0.8 * (1 - k)); break; }
    }
  };
  r.height = 1.0; r.quad = true;
  return r.finalize();
}

// ---------------------------------------------------------------- 腐化食屍鬼
function ghoul() {
  const r = new RigDef('ghoul');
  const L = humanoidJoints(r, { hip: 0.86, upper: 0.36, fore: 0.36, thigh: 0.4, shin: 0.4, shoulder: 0.25 });
  r.add('hips', 'flesh', T(G.sphere(0.17, 8, 6), [0, 0, 0], [0, 0, 0], [1, 0.7, 0.85]));
  r.add('hips', 'cloth', T(G.cyl(0.15, 0.24, 0.3, 7, true), [0, -0.12, 0]), true);
  r.add('spine', 'flesh', T(G.sphere(0.15, 8, 6), [0, 0.1, 0], [0, 0, 0], [1, 1.2, 0.8]));
  r.add('chest', 'flesh', T(G.sphere(0.21, 9, 7), [0, 0.08, 0], [0, 0, 0], [1.1, 1, 0.8]));
  r.add('chest', 'bone', T(ribCage(0.2, 0.28, 3), [0, 0.08, 0.04]));
  r.add('chest', 'boneDark', T(G.sphere(0.13, 6, 5, 0, PI * 2, 0, PI / 2), [0.25, 0.2, 0], [0, 0, -0.5]), true);
  r.add('chest', 'boneDark', T(G.box(0.16, 0.06, 0.14), [-0.25, 0.22, 0], [0, 0, 0.4]), true);
  for (let i = 0; i < 4; i++) r.add('chest', 'boneDark', T(G.cone(0.03, 0.14, 4), [0, 0.25 - i * 0.08, -0.17], [-1.0, 0, 0]), true);
  // 頭：拉長頭骨 + 腐肉
  r.add('head', 'flesh', T(G.sphere(0.14, 9, 7), [0, 0.02, 0], [0, 0, 0], [0.95, 1.1, 1.15]));
  r.add('head', 'bone', merge([T(G.box(0.16, 0.05, 0.12), [0, -0.1, 0.07]), ...[-0.05, -0.017, 0.017, 0.05].map((x) => T(G.cone(0.012, 0.05, 4), [x, -0.06, 0.12], [PI, 0, 0]))]));
  r.add('head', 'eye', eyePair(1, 0.03, 0.12, 0.05, 0.03));
  // 四肢：皮包骨
  for (const s of ['L', 'R']) {
    r.add('arm' + s, 'flesh', T(G.capsule(0.05, L.up - 0.08), [0, -L.up / 2, 0]));
    r.add('fore' + s, 'flesh', T(G.capsule(0.04, L.fl - 0.08), [0, -L.fl / 2, 0]));
    r.add('fore' + s, 'bone', merge([-0.04, 0, 0.04].map((x) => T(G.cone(0.018, 0.26, 4), [x, -L.fl - 0.12, 0.05], [PI - 0.3, 0, 0]))));
    r.add('thigh' + s, 'flesh', T(G.capsule(0.06, L.th - 0.08), [0, -L.th / 2, 0]));
    r.add('shin' + s, 'flesh', merge([T(G.capsule(0.045, L.sn - 0.08), [0, -L.sn / 2, 0]), T(G.box(0.1, 0.05, 0.2), [0, -L.sn - 0.01, 0.05])]));
  }
  r.animator = (p, d, s) => humanoidAnim(p, d, s, { hunch: 0.55, claw: true, lurch: true, jitter: true, armSpread: 0.1 });
  r.height = 1.6;
  return r.finalize();
}

// ---------------------------------------------------------------- 骸骨巫妖
function lich() {
  const r = new RigDef('lich');
  const L = humanoidJoints(r, { hip: 1.0 });
  r.add('hips', 'cloth', G.lathe([[0.0, 0.1], [0.2, 0.08], [0.28, -0.3], [0.38, -0.75], [0.46, -1.0], [0.0, -1.0]], 10));
  r.add('hips', 'clothPurple', T(G.torus(0.21, 0.03, 4, 10), [0, 0.05, 0], [PI / 2, 0, 0]));
  r.add('spine', 'bone', T(G.cyl(0.035, 0.035, 0.3, 6), [0, 0.1, -0.03]));
  r.add('chest', 'bone', T(ribCage(0.19, 0.32, 4), [0, 0.1, 0.02]));
  r.add('chest', 'cloth', merge([T(G.box(0.12, 0.42, 0.3), [0.17, 0.08, -0.02], [0, 0, -0.1]), T(G.box(0.12, 0.42, 0.3), [-0.17, 0.08, -0.02], [0, 0, 0.1])]));
  r.add('chest', 'bone', merge([T(G.cone(0.05, 0.22, 5), [0.3, 0.32, 0], [0, 0, -0.6]), T(G.cone(0.05, 0.22, 5), [-0.3, 0.32, 0], [0, 0, 0.6]), T(G.sphere(0.11, 6, 5), [0.27, 0.24, 0]), T(G.sphere(0.11, 6, 5), [-0.27, 0.24, 0])]));
  r.add('head', 'bone', skullGeo(1));
  r.add('head', 'eye', eyePair(1));
  r.add('head', 'cloth', T(G.sphere(0.22, 10, 8, 0, PI * 2, 0, PI * 0.62), [0, 0.0, -0.04], [-0.25, 0, 0], [1, 1.25, 1.1]));
  r.add('head', 'gold', T(G.torus(0.15, 0.015, 4, 12), [0, 0.12, 0], [PI / 2, 0, 0]), true);
  for (const s of ['L', 'R']) {
    r.add('arm' + s, 'cloth', T(G.cyl(0.07, 0.1, L.up, 7, true), [0, -L.up / 2, 0]));
  }
  boneLimbs(r, L, 'bone', 0.03);
  // 法杖
  r.add('foreR', 'wood', T(G.cyl(0.025, 0.03, 1.7, 6), [0, -L.fl - 0.06, 0.02], [0, 0, 0]));
  r.add('foreR', 'bone', merge([0, 1, 2].map((i) => T(G.cone(0.02, 0.18, 4), [Math.cos(i * 2.1) * 0.06, -L.fl + 0.85, Math.sin(i * 2.1) * 0.06], [Math.sin(i * 2.1) * 0.4, 0, -Math.cos(i * 2.1) * 0.4]))));
  r.add('foreR', 'glow', T(G.oct(0.08), [0, -L.fl + 0.85, 0.02]));
  r.animator = (p, d, s) => {
    humanoidAnim(p, d, s, { float: 0.25, armSpread: 0.05 });
    const J = d.index;
    p.r(J.thighL, 0.0); // 長袍遮蓋
  };
  r.height = 2.1; r.castPoint = [0, 2.0, 0.2];
  return r.finalize();
}

// ---------------------------------------------------------------- 墓園守護者（巨型骷髏騎士）
function guardian() {
  const r = new RigDef('guardian');
  const L = humanoidJoints(r, { hip: 0.95, shoulder: 0.3, upper: 0.34, fore: 0.32 });
  r.add('hips', 'bone', pelvisGeo(1.1));
  r.add('hips', 'darkMetal', merge([0, 1, 2, 3, 4, 5].map((i) => {
    const a = (i / 6) * PI * 2;
    return T(G.box(0.16, 0.34, 0.03), [Math.sin(a) * 0.22, -0.15, Math.cos(a) * 0.22], [0.15 * Math.cos(a), a, 0]);
  })));
  r.add('spine', 'darkMetal', T(G.cyl(0.16, 0.18, 0.2, 8), [0, 0.1, 0]));
  r.add('chest', 'darkMetal', merge([
    T(G.box(0.48, 0.42, 0.32), [0, 0.1, 0]),
    T(G.box(0.36, 0.3, 0.06), [0, 0.12, 0.17], [-0.05, 0, 0]),
  ]));
  r.add('chest', 'gold', T(G.box(0.05, 0.3, 0.02), [0, 0.12, 0.205]), true);
  r.add('chest', 'bone', T(ribCage(0.15, 0.2, 2), [0, -0.12, 0.05]), true);
  // 巨大肩甲 + 尖刺
  for (const sx of [1, -1]) {
    r.add('chest', 'darkMetal', T(G.sphere(0.2, 10, 6, 0, PI * 2, 0, PI / 2), [0.33 * sx, 0.26, 0], [0, 0, -0.35 * sx], [1, 0.8, 1.1]));
    r.add('chest', 'boneDark', merge([0, 1, 2].map((i) => T(G.cone(0.04, 0.24, 5), [0.33 * sx + (i - 1) * 0.06 * sx, 0.42, (i - 1) * 0.08], [0, 0, -0.3 * sx]))));
  }
  // 破損披風
  r.add('chest', 'cloth', T(G.box(0.5, 1.0, 0.02), [0, -0.3, -0.2], [0.12, 0, 0]), true);
  r.add('head', 'bone', skullGeo(1.05));
  r.add('head', 'eye', eyePair(1.05));
  r.add('head', 'darkMetal', merge([
    T(G.sphere(0.2, 10, 8, 0, PI * 2, 0, PI * 0.55), [0, 0.03, 0]),
    T(G.box(0.05, 0.12, 0.36), [0, 0.2, 0]), // 頭冠鬃
    T(G.box(0.3, 0.04, 0.04), [0, 0.0, 0.18]),
  ]));
  r.add('head', 'boneDark', merge([T(G.cone(0.04, 0.28, 5), [0.17, 0.15, 0], [0, 0, -0.9]), T(G.cone(0.04, 0.28, 5), [-0.17, 0.15, 0], [0, 0, 0.9])]));
  boneLimbs(r, L, 'bone', 0.05);
  for (const s of ['L', 'R']) {
    r.add('fore' + s, 'darkMetal', T(G.cyl(0.08, 0.06, 0.22, 7), [0, -0.12, 0]));
    r.add('shin' + s, 'darkMetal', T(G.cyl(0.08, 0.07, 0.3, 7), [0, -0.15, 0.01]));
    r.add('thigh' + s, 'darkMetal', T(G.cyl(0.09, 0.08, 0.22, 7), [0, -0.12, 0]));
  }
  // 巨型雙手劍
  r.add('foreR', 'metal', T(straightBlade(1.5, 0.2, 0.04), [0, -L.fl - 0.06, 0.2], [PI / 2, 0, 0]));
  r.add('foreR', 'glow', T(G.box(0.03, 0.03, 1.0), [0, -L.fl - 0.06, 0.75]), true);
  r.add('foreR', 'darkMetal', merge([T(G.box(0.46, 0.06, 0.08), [0, -L.fl - 0.06, 0.18]), T(G.cyl(0.03, 0.03, 0.3, 6), [0, -L.fl - 0.06, 0.0], [PI / 2, 0, 0]), T(G.sphere(0.05, 6, 5), [0, -L.fl - 0.06, -0.16])]));
  r.animator = (p, d, s) => humanoidAnim(p, d, s, { twoHanded: true, stride: 0.8 });
  r.height = 2.0; r.weaponTip = 1.7;
  return r.finalize();
}

// ---------------------------------------------------------------- 白骨牛頭魔
function minotaur() {
  const r = new RigDef('minotaur');
  const L = humanoidJoints(r, { hip: 1.0, shoulder: 0.34, upper: 0.38, fore: 0.36, thigh: 0.46, shin: 0.46, hipW: 0.16 });
  r.add('hips', 'bone', pelvisGeo(1.3));
  r.add('hips', 'leather', T(G.cyl(0.24, 0.3, 0.3, 8, true), [0, -0.1, 0]), true);
  r.add('spine', 'bone', T(G.cyl(0.06, 0.06, 0.3, 6), [0, 0.1, -0.05]));
  r.add('chest', 'bone', T(ribCage(0.28, 0.44, 5), [0, 0.12, 0]));
  r.add('chest', 'bone', merge([T(G.sphere(0.16, 8, 6), [0.33, 0.28, 0]), T(G.sphere(0.16, 8, 6), [-0.33, 0.28, 0]), T(G.box(0.7, 0.08, 0.12), [0, 0.32, 0])]));
  r.add('chest', 'rust', T(G.torus(0.1, 0.03, 4, 8), [0.33, 0.38, 0], [0, 0, 0.4]), true);
  // 牛頭骨
  r.add('head', 'bone', merge([
    T(G.sphere(0.2, 10, 8), [0, 0.06, -0.02], [0, 0, 0], [1, 0.95, 1]),
    T(G.box(0.22, 0.18, 0.32), [0, -0.04, 0.18], [0.25, 0, 0]),
    T(G.box(0.18, 0.1, 0.12), [0, -0.12, 0.33], [0.25, 0, 0]),
  ]));
  r.add('head', 'eye', eyePair(1.1, 0.06, 0.15, 0.08, 0.035));
  // 彎角
  for (const sx of [1, -1]) {
    r.add('head', 'boneDark', merge([
      T(G.cyl(0.05, 0.06, 0.25, 6), [0.27 * sx, 0.16, 0], [0, 0, (PI / 2) * sx]),
      T(G.cone(0.05, 0.32, 6), [0.42 * sx, 0.3, 0.06], [0.2, 0, -0.25 * sx]),
    ]));
  }
  r.add('head', 'rust', T(G.torus(0.04, 0.012, 4, 8), [0, -0.2, 0.35]), true);
  boneLimbs(r, L, 'bone', 0.065);
  for (const s of ['L', 'R']) r.add('shin' + s, 'boneDark', T(G.cyl(0.09, 0.07, 0.12, 6), [0, -L.sn + 0.02, 0.02])); // 蹄
  // 巨型戰斧
  const aY = -L.fl - 0.06;
  r.add('foreR', 'wood', T(G.cyl(0.035, 0.035, 1.5, 6), [0, aY, 0.45], [PI / 2, 0, 0]));
  r.add('foreR', 'rust', merge([
    T(curvedBlade(0.55, 0.32, 0.35, 0.05), [0.04, aY, 1.05], [PI / 2, PI / 2, 0], [1, 1, 1]),
    T(curvedBlade(0.45, 0.26, 0.3, 0.05), [-0.04, aY, 1.05], [PI / 2, -PI / 2, 0], [1, 1, 1]),
  ]));
  r.animator = (p, d, s) => humanoidAnim(p, d, s, { twoHanded: true, hunch: 0.15, stride: 0.85 });
  r.height = 2.3;
  return r.finalize();
}

// ---------------------------------------------------------------- 墮落天使
function angel() {
  const r = new RigDef('angel');
  const L = humanoidJoints(r, { hip: 1.0, shoulder: 0.22 });
  r.joint('wingL', 'chest', [0.12, 0.2, -0.14]).joint('wingR', 'chest', [-0.12, 0.2, -0.14]);
  r.add('hips', 'bone', pelvisGeo(0.9));
  r.add('hips', 'cloth', G.lathe([[0.15, 0.05], [0.22, -0.2], [0.3, -0.62], [0.0, -0.62]], 10));
  r.add('hips', 'gold', T(G.torus(0.16, 0.02, 4, 12), [0, 0.0, 0], [PI / 2, 0, 0]));
  r.add('spine', 'bone', T(G.cyl(0.11, 0.13, 0.22, 8), [0, 0.08, 0]));
  r.add('chest', 'bone', merge([T(G.box(0.38, 0.38, 0.24), [0, 0.1, 0]), T(G.box(0.26, 0.22, 0.05), [0, 0.14, 0.13])]));
  r.add('chest', 'gold', merge([T(G.box(0.04, 0.3, 0.02), [0, 0.1, 0.16]), T(G.box(0.3, 0.03, 0.02), [0, 0.2, 0.16])]));
  r.add('chest', 'bone', merge([T(G.sphere(0.12, 8, 6, 0, PI * 2, 0, PI / 2), [0.24, 0.24, 0], [0, 0, -0.4]), T(G.sphere(0.12, 8, 6, 0, PI * 2, 0, PI / 2), [-0.24, 0.24, 0], [0, 0, 0.4])]));
  r.add('head', 'skin', T(G.sphere(0.13, 10, 8), [0, 0.02, 0], [0, 0, 0], [0.9, 1.05, 1]));
  r.add('head', 'bone', merge([T(G.sphere(0.15, 10, 8, 0, PI * 2, 0, PI * 0.5), [0, 0.03, -0.01]), T(G.box(0.03, 0.12, 0.2), [0, 0.15, 0]), T(G.box(0.2, 0.05, 0.03), [0, 0.04, 0.13])]));
  r.add('head', 'eye', eyePair(1, 0.0, 0.11, 0.045, 0.025));
  r.add('head', 'hair', T(G.box(0.24, 0.4, 0.08), [0, -0.12, -0.1], [0.15, 0, 0]), true);
  r.add('head', 'glow', T(G.torus(0.14, 0.012, 4, 16, PI * 1.6), [0, 0.32, -0.05], [PI / 2 - 0.2, 0, 0.6]), true); // 破損光環
  for (const s of ['L', 'R']) {
    r.add('arm' + s, 'bone', T(G.capsule(0.05, L.up - 0.08), [0, -L.up / 2, 0]));
    r.add('fore' + s, 'bone', merge([T(G.capsule(0.04, L.fl - 0.08), [0, -L.fl / 2, 0]), T(G.box(0.07, 0.1, 0.05), [0, -L.fl - 0.04, 0])]));
    r.add('thigh' + s, 'bone', T(G.capsule(0.06, L.th - 0.08), [0, -L.th / 2, 0]));
    r.add('shin' + s, 'darkMetal', merge([T(G.capsule(0.05, L.sn - 0.08), [0, -L.sn / 2, 0]), T(G.cone(0.05, 0.15, 5), [0, -L.sn, 0.05], [PI / 2, 0, 0])]));
  }
  // 暗影長劍
  r.add('foreR', 'darkMetal', T(straightBlade(1.05, 0.09, 0.025), [0, -L.fl - 0.06, 0.06], [PI / 2, 0, 0]));
  r.add('foreR', 'glow', T(G.box(0.015, 0.015, 0.85), [0, -L.fl - 0.06, 0.5]));
  r.add('foreR', 'gold', T(G.box(0.22, 0.04, 0.04), [0, -L.fl - 0.06, 0.06]));
  // 黑色羽翼
  for (const [w, sx] of [['wingL', 1], ['wingR', -1]]) {
    r.add(w, 'boneDark', T(boneSeg(0.7, 0.03), [0.35 * sx, 0.18, 0], [0, 0, -1.2 * sx]));
    r.add(w, 'feather', T(featherFan(9, 1.3, 1.5, 0.14), [0.62 * sx, 0.36, -0.02], [0, 0, (PI / 2 + 0.35) * sx]));
    r.add(w, 'feather', T(featherFan(7, 0.8, 1.2, 0.12), [0.4 * sx, 0.2, 0.02], [0, 0, (PI / 2 + 0.6) * sx]), true);
  }
  r.animator = (p, d, s) => humanoidAnim(p, d, s, { wings: true, float: 0.15 });
  r.height = 2.0;
  return r.finalize();
}

// ---------------------------------------------------------------- 深淵骨龍
function dragon() {
  const r = new RigDef('dragon');
  r.joint('root', null, [0, 0, 0])
    .joint('body', 'root', [0, 1.3, 0])
    .joint('neck1', 'body', [0, 0.2, 0.85]).joint('neck2', 'neck1', [0, 0.25, 0.35]).joint('neck3', 'neck2', [0, 0.2, 0.35])
    .joint('head', 'neck3', [0, 0.1, 0.3]).joint('jaw', 'head', [0, -0.12, 0.05])
    .joint('wingL', 'body', [0.3, 0.3, 0.35]).joint('wingL2', 'wingL', [1.5, 0.3, 0])
    .joint('wingR', 'body', [-0.3, 0.3, 0.35]).joint('wingR2', 'wingR', [-1.5, 0.3, 0])
    .joint('tail1', 'body', [0, 0, -0.85]).joint('tail2', 'tail1', [0, 0, -0.55]).joint('tail3', 'tail2', [0, 0, -0.5]).joint('tail4', 'tail3', [0, 0, -0.45])
    .joint('legFL', 'body', [0.35, -0.2, 0.45]).joint('legFR', 'body', [-0.35, -0.2, 0.45])
    .joint('legBL', 'body', [0.35, -0.15, -0.55]).joint('legBR', 'body', [-0.35, -0.15, -0.55]);
  r.add('body', 'bone', T(G.cyl(0.07, 0.07, 1.8, 6), [0, 0.15, 0], [PI / 2, 0, 0]));
  r.add('body', 'bone', T(ribCage(0.42, 1.1, 7), [0, -0.1, 0.05], [PI / 2, 0, 0], [1, 1, 0.85]));
  r.add('body', 'glow', T(G.ico(0.18, 0), [0, -0.05, 0.15]));
  for (let i = 0; i < 8; i++) r.add('body', 'boneDark', T(G.cone(0.05, 0.28, 4), [0, 0.28, 0.8 - i * 0.22], [-0.3, 0, 0]), true);
  r.add('body', 'bone', T(pelvisGeo(2), [0, 0, -0.65], [0.3, 0, 0]));
  for (const n of ['neck1', 'neck2', 'neck3']) r.add(n, 'bone', merge([T(G.cyl(0.08, 0.08, 0.38, 6), [0, 0.12, 0.17], [0.95, 0, 0]), T(G.cone(0.04, 0.16, 4), [0, 0.2, 0.12], [-0.4, 0, 0])]));
  r.add('head', 'bone', merge([
    T(G.box(0.36, 0.26, 0.5), [0, 0.02, 0.1]),
    T(G.box(0.26, 0.16, 0.42), [0, -0.02, 0.5]),
    T(G.sphere(0.2, 8, 6), [0, 0.05, -0.1]),
  ]));
  r.add('head', 'eye', eyePair(1.5, 0.06, 0.22, 0.1, 0.04));
  r.add('head', 'boneDark', merge([
    T(G.cone(0.06, 0.6, 6), [0.15, 0.25, -0.3], [-1.0, 0, -0.25]),
    T(G.cone(0.06, 0.6, 6), [-0.15, 0.25, -0.3], [-1.0, 0, 0.25]),
    T(G.cone(0.04, 0.35, 5), [0.2, 0.1, -0.25], [-1.3, 0, -0.6]),
    T(G.cone(0.04, 0.35, 5), [-0.2, 0.1, -0.25], [-1.3, 0, 0.6]),
  ]));
  r.add('head', 'bone', merge([-0.1, -0.03, 0.03, 0.1].map((x) => T(G.cone(0.02, 0.1, 4), [x, -0.12, 0.62], [PI, 0, 0]))));
  r.add('jaw', 'bone', merge([T(G.box(0.24, 0.07, 0.68), [0, -0.03, 0.32]), ...[-0.08, 0.08].map((x) => T(G.cone(0.02, 0.1, 4), [x, 0.04, 0.55]))]));
  for (const [w, w2, sx] of [['wingL', 'wingL2', 1], ['wingR', 'wingR2', -1]]) {
    r.add(w, 'bone', T(G.cyl(0.06, 0.05, 1.55, 6), [0.76 * sx, 0.15, 0], [0, 0, -1.37 * sx]));
    r.add(w2, 'bone', merge([0, 1, 2, 3].map((i) => {
      const a = -0.3 - i * 0.38;
      const l = 1.9 - i * 0.25;
      return T(G.cyl(0.035, 0.02, l, 5), [Math.cos(a) * l / 2 * sx, Math.sin(a) * l / 2, -i * 0.12], [0, 0, (a - PI / 2) * sx]);
    })));
    // 骨翼膜
    const pts = [[0, 0, 0]];
    for (let i = 0; i < 4; i++) { const a = -0.3 - i * 0.38, l = 1.9 - i * 0.25; pts.push([Math.cos(a) * l * sx, Math.sin(a) * l, -i * 0.12]); }
    pts.push([-1.4 * sx, -0.5, -0.4]);
    r.add(w2, 'membrane', membrane(pts));
    r.add(w, 'membrane', membrane([[0, 0, 0], [1.5 * sx, 0.3, 0], [0.9 * sx, -0.9, -0.3], [0.2 * sx, -0.4, -0.5]]));
  }
  ['tail1', 'tail2', 'tail3', 'tail4'].forEach((tn, i) => {
    const rr = 0.07 - i * 0.012;
    r.add(tn, 'bone', merge([T(G.cyl(rr, rr * 0.8, 0.5, 6), [0, 0, -0.25], [PI / 2, 0, 0]), T(G.cone(0.03, 0.16, 4), [0, 0.09, -0.2], [-0.4, 0, 0])]));
  });
  r.add('tail4', 'boneDark', T(G.cone(0.12, 0.4, 4), [0, 0, -0.6], [-PI / 2, 0, 0]));
  for (const l of ['legFL', 'legFR', 'legBL', 'legBR']) r.add(l, 'bone', merge([T(boneSeg(0.55, 0.05), [0, -0.3, 0.05], [0.2, 0, 0]), T(G.box(0.16, 0.06, 0.22), [0, -0.6, 0.12])]));
  r.animator = (p, d, s) => {
    const J = d.index, t = s.time + s.seed;
    const flap = Math.sin(t * 3.2);
    p.r(J.wingL, 0, 0.1, 0.35 + flap * 0.55); p.r(J.wingL2, 0, 0, flap * 0.35);
    p.r(J.wingR, 0, -0.1, -0.35 - flap * 0.55); p.r(J.wingR2, 0, 0, -flap * 0.35);
    p.o(J.body, 0, -flap * 0.15, 0);
    for (const [i, tn] of ['tail1', 'tail2', 'tail3', 'tail4'].entries()) p.r(J[tn], -0.06, Math.sin(t * 1.6 - i * 0.7) * 0.22);
    p.r(J.neck1, -0.25 + Math.sin(t * 1.1) * 0.06); p.r(J.neck2, 0.1); p.r(J.neck3, 0.3); p.r(J.head, 0.2);
    for (const l of ['legFL', 'legFR', 'legBL', 'legBR']) p.r(J[l], 0.6);
    if (s.anim === 'attack' || s.anim === 'skill' || s.anim === 'cast') {
      const k = Math.sin(clamp01(s.at) * PI);
      p.r(J.neck1, 0.3 * k); p.r(J.neck3, -0.2 * k); p.r(J.head, 0.3 * k); p.r(J.jaw, 0.7 * k);
    } else if (s.anim === 'death') {
      const k = ease(s.t / 0.8); p.r(J.root, 0, 0, 1.2 * k); p.o(J.root, 0, -1.2 * k, 0);
    } else if (s.anim === 'hit') {
      p.r(J.head, -0.3 * (1 - clamp01(s.t / 0.25)));
    } else if (s.anim === 'spawn') {
      const k = ease(s.t / 1.2); p.o(J.root, 0, -(1 - k) * 3, 0);
    } else p.r(J.jaw, 0.15 + Math.max(0, Math.sin(t * 0.8)) * 0.2);
  };
  r.height = 2.6; r.quad = true;
  return r.finalize();
}


// ---------------------------------------------------------------- 瘟疫醫者（第二章）
function plagueDoctor() {
  const r = new RigDef('plagueDoctor');
  const L = humanoidJoints(r, { hip: 0.95, shoulder: 0.22 });
  // 長大衣下擺
  r.add('hips', 'oldLeather', G.lathe([[0.17, 0.08], [0.2, -0.1], [0.27, -0.5], [0.34, -0.82], [0.0, -0.82]], 10));
  r.add('hips', 'leather', T(G.torus(0.18, 0.025, 4, 12), [0, 0.04, 0], [Math.PI / 2, 0, 0]));
  r.add('hips', 'toxic', merge([T(G.cyl(0.03, 0.03, 0.09, 6), [0.14, 0.0, 0.11]), T(G.cyl(0.03, 0.03, 0.09, 6), [-0.05, 0.0, 0.18]), T(G.cyl(0.025, 0.025, 0.08, 6), [-0.15, 0.0, 0.1])]), true);
  r.add('spine', 'oldLeather', T(G.cyl(0.16, 0.18, 0.3, 9), [0, 0.1, 0]));
  r.add('chest', 'oldLeather', G.lathe([[0.0, -0.04], [0.17, -0.04], [0.2, 0.14], [0.17, 0.3], [0.0, 0.32]], 10));
  r.add('chest', 'cloth', G.lathe([[0.1, 0.36], [0.28, 0.2], [0.34, 0.02], [0.0, 0.02]], 10)); // 短披肩
  r.add('chest', 'leather', merge([T(G.box(0.04, 0.3, 0.02), [0.05, 0.12, 0.19]), T(G.box(0.04, 0.3, 0.02), [-0.05, 0.12, 0.19])]), true);
  // 鳥喙面具＋寬簷帽
  r.add('head', 'mask', merge([
    T(G.sphere(0.14, 10, 8), [0, 0.04, 0], [0, 0, 0], [0.95, 1.05, 1]),
    T(G.cone(0.075, 0.42, 8), [0, -0.02, 0.32], [Math.PI / 2 + 0.35, 0, 0]),
  ]));
  r.add('head', 'eye', merge([T(G.sphere(0.04, 8, 6), [0.06, 0.06, 0.12]), T(G.sphere(0.04, 8, 6), [-0.06, 0.06, 0.12])]));
  r.add('head', 'leather', merge([T(G.cyl(0.32, 0.32, 0.025, 16), [0, 0.15, 0]), T(G.cyl(0.13, 0.15, 0.2, 12), [0, 0.26, 0])]));
  r.add('head', 'cloth', T(G.sphere(0.16, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), [0, 0.0, -0.04], [-0.6, 0, 0], [1, 1.1, 1.2]), true);
  for (const s of ['L', 'R']) {
    r.add('arm' + s, 'oldLeather', T(G.cyl(0.06, 0.08, L.up, 8), [0, -L.up / 2, 0]));
    r.add('fore' + s, 'oldLeather', T(G.cyl(0.05, 0.07, L.fl, 8), [0, -L.fl / 2, 0]));
    r.add('fore' + s, 'leather', T(G.box(0.08, 0.1, 0.06), [0, -L.fl - 0.04, 0]));
    r.add('thigh' + s, 'leather', T(G.capsule(0.06, L.th - 0.1), [0, -L.th / 2, 0]));
    r.add('shin' + s, 'leather', merge([T(G.cyl(0.06, 0.05, L.sn - 0.05, 8), [0, -L.sn / 2, 0]), T(G.box(0.1, 0.06, 0.2), [0, -L.sn, 0.05])]));
  }
  // 左手手杖、右手藥瓶
  r.add('foreL', 'wood', merge([T(G.cyl(0.02, 0.02, 1.05, 6), [0, -L.fl - 0.5, 0.06]), T(G.sphere(0.04, 6, 5), [0, -L.fl + 0.02, 0.06])]));
  r.add('foreR', 'toxic', T(G.sphere(0.06, 8, 6), [0, -L.fl - 0.12, 0.04]));
  r.add('foreR', 'silver', T(G.cyl(0.018, 0.022, 0.06, 6), [0, -L.fl - 0.05, 0.04]));
  r.animator = (p, d, s) => humanoidAnim(p, d, s, { hunch: 0.12, armSpread: 0.05 });
  r.height = 2.0;
  return r.finalize();
}

// ---------------------------------------------------------------- 瘟疫女巫（第二章 Boss）
function plagueWitch() {
  const r = new RigDef('plagueWitch');
  const L = humanoidJoints(r, { hip: 1.0, shoulder: 0.22, upper: 0.35, fore: 0.34 });
  // 襤褸長袍
  r.add('hips', 'plagueCloth', G.lathe([[0.16, 0.08], [0.22, -0.2], [0.34, -0.6], [0.46, -0.98], [0.0, -0.98]], 12));
  const hem = [];
  for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2; hem.push(T(G.cone(0.07, 0.24 + (i % 3) * 0.08, 3), [Math.sin(a) * 0.44, -1.04, Math.cos(a) * 0.44], [Math.PI, a, 0])); }
  r.add('hips', 'plagueCloth', merge(hem), true);
  r.add('hips', 'bone', merge([0, 1, 2, 3].map((i) => T(G.sphere(0.04, 6, 5), [Math.sin(i * 0.6 - 0.9) * 0.19, 0.02, Math.cos(i * 0.6 - 0.9) * 0.19]))), true);
  r.add('spine', 'plagueCloth', T(G.cyl(0.13, 0.17, 0.28, 9), [0, 0.1, 0]));
  r.add('chest', 'plagueCloth', G.lathe([[0.0, -0.04], [0.15, -0.04], [0.18, 0.14], [0.15, 0.3], [0.0, 0.3]], 10));
  r.add('chest', 'bone', T(ribCage(0.13, 0.2, 3), [0, 0.12, 0.06]), true);
  // 骷髏項鍊
  r.add('chest', 'bone', merge([-2, -1, 0, 1, 2].map((i) => T(skullGeo(0.22), [i * 0.05, 0.2 - Math.abs(i) * 0.02, 0.17 - Math.abs(i) * 0.02]))));
  // 頭：枯槁臉、鷹勾鼻、灰白亂髮、彎折尖帽
  r.add('head', 'witchSkin', merge([
    T(G.sphere(0.12, 10, 8), [0, 0.03, 0], [0, 0, 0], [0.85, 1.15, 0.95]),
    T(G.cone(0.03, 0.14, 6), [0, 0.02, 0.15], [Math.PI / 2 + 0.5, 0, 0]),
    T(G.box(0.1, 0.05, 0.08), [0, -0.1, 0.05], [0.3, 0, 0]),
  ]));
  r.add('head', 'eye', eyePair(1, 0.05, 0.1, 0.045, 0.028));
  r.add('head', 'hair', merge([
    T(G.box(0.26, 0.5, 0.05), [0, -0.12, -0.1], [0.1, 0, 0]),
    T(G.box(0.05, 0.42, 0.05), [0.12, -0.12, 0.0], [0, 0, 0.12]),
    T(G.box(0.05, 0.42, 0.05), [-0.12, -0.12, 0.0], [0, 0, -0.12]),
  ]));
  r.add('head', 'cloth', merge([
    T(G.cyl(0.42, 0.44, 0.03, 18), [0, 0.13, 0]),
    T(G.cone(0.17, 0.42, 12), [0, 0.35, -0.02]),
    T(G.cone(0.09, 0.32, 10), [0, 0.62, -0.14], [-0.75, 0, 0]),
  ]));
  r.add('head', 'toxic', T(G.torus(0.17, 0.012, 4, 16), [0, 0.18, -0.01], [Math.PI / 2, 0, 0]), true);
  for (const s of ['L', 'R']) {
    r.add('arm' + s, 'plagueCloth', T(G.cyl(0.06, 0.1, L.up, 8, true), [0, -L.up / 2, 0]));
    r.add('fore' + s, 'plagueCloth', T(G.cyl(0.08, 0.15, L.fl * 0.8, 8, true), [0, -L.fl * 0.4, 0]));
    r.add('fore' + s, 'witchSkin', T(G.box(0.07, 0.09, 0.05), [0, -L.fl - 0.03, 0]));
    r.add('fore' + s, 'bone', merge([-0.03, 0, 0.03].map((x) => T(G.cone(0.012, 0.15, 4), [x, -L.fl - 0.13, 0.03], [Math.PI - 0.3, 0, 0]))));
  }
  // 扭曲法杖＋懸掛小煉鍋
  const yH = -L.fl - 0.05;
  r.add('foreR', 'wood', merge([
    T(G.cyl(0.025, 0.03, 0.9, 6), [0, yH - 0.35, 0.03], [0.08, 0, 0]),
    T(G.cyl(0.025, 0.025, 0.8, 6), [0, yH + 0.45, 0.06], [-0.1, 0, 0.06]),
    T(G.torus(0.12, 0.022, 5, 10, Math.PI * 1.2), [0, yH + 0.9, 0.14], [0, Math.PI / 2, 0]),
  ]));
  r.add('foreR', 'darkMetal', T(G.sphere(0.09, 8, 6, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), [0, yH + 0.66, 0.26]));
  r.add('foreR', 'toxic', T(G.sphere(0.065, 8, 6), [0, yH + 0.7, 0.26]));
  r.animator = (p, d, s) => humanoidAnim(p, d, s, { float: 0.2, hunch: 0.32, armSpread: 0.1 });
  r.height = 2.3; r.castPoint = [0, 2.2, 0.3];
  return r.finalize();
}

// ---------------------------------------------------------------- 石像鬼（第三章）
function gargoyle() {
  const r = new RigDef('gargoyle');
  const L = humanoidJoints(r, { hip: 0.8, shoulder: 0.26, upper: 0.32, fore: 0.32, thigh: 0.36, shin: 0.36, hipW: 0.14 });
  r.joint('wingL', 'chest', [0.12, 0.22, -0.16]).joint('wingR', 'chest', [-0.12, 0.22, -0.16]).joint('tail', 'hips', [0, -0.05, -0.18]);
  r.add('hips', 'gargoyleStone', T(G.sphere(0.2, 8, 6), [0, 0, 0], [0, 0, 0], [1, 0.8, 0.9]));
  r.add('spine', 'gargoyleStone', T(G.sphere(0.2, 8, 6), [0, 0.12, 0], [0, 0, 0], [1, 1.2, 0.85]));
  r.add('chest', 'gargoyleStone', merge([T(G.sphere(0.27, 10, 8), [0, 0.12, 0], [0, 0, 0], [1.15, 1, 0.9]), T(G.sphere(0.12, 8, 6), [0.27, 0.24, 0]), T(G.sphere(0.12, 8, 6), [-0.27, 0.24, 0])]));
  r.add('chest', 'gargoyleStone', merge([0, 1, 2].map((i) => T(G.cone(0.04, 0.16, 4), [0, 0.32 - i * 0.12, -0.22], [-1.2, 0, 0]))), true);
  // 頭：吻部、獠牙、彎角
  r.add('head', 'gargoyleStone', merge([
    T(G.sphere(0.15, 10, 8), [0, 0.04, 0], [0, 0, 0], [1, 0.9, 1]),
    T(G.box(0.16, 0.1, 0.2), [0, -0.02, 0.14]),
    T(G.cone(0.04, 0.22, 5), [0.1, 0.2, -0.04], [-0.6, 0, -0.35]),
    T(G.cone(0.04, 0.22, 5), [-0.1, 0.2, -0.04], [-0.6, 0, 0.35]),
    T(G.cone(0.05, 0.12, 4), [0.12, 0.08, 0.02], [0, 0, -1.2]),
    T(G.cone(0.05, 0.12, 4), [-0.12, 0.08, 0.02], [0, 0, 1.2]),
  ]));
  r.add('head', 'bone', merge([T(G.cone(0.014, 0.06, 4), [0.05, -0.08, 0.22], [Math.PI, 0, 0]), T(G.cone(0.014, 0.06, 4), [-0.05, -0.08, 0.22], [Math.PI, 0, 0])]));
  r.add('head', 'eye', eyePair(1, 0.06, 0.12, 0.06, 0.03));
  for (const s of ['L', 'R']) {
    r.add('arm' + s, 'gargoyleStone', T(G.capsule(0.07, L.up - 0.1), [0, -L.up / 2, 0]));
    r.add('fore' + s, 'gargoyleStone', merge([T(G.capsule(0.06, L.fl - 0.1), [0, -L.fl / 2, 0]), ...[-0.04, 0, 0.04].map((x) => T(G.cone(0.016, 0.14, 4), [x, -L.fl - 0.08, 0.04], [Math.PI - 0.4, 0, 0]))]));
    r.add('thigh' + s, 'gargoyleStone', T(G.capsule(0.08, L.th - 0.1), [0, -L.th / 2, 0], [0.2, 0, 0]));
    r.add('shin' + s, 'gargoyleStone', merge([T(G.capsule(0.06, L.sn - 0.1), [0, -L.sn / 2, 0]), T(G.box(0.14, 0.06, 0.2), [0, -L.sn, 0.06])]));
  }
  // 石翼（骨架 + 膜）
  for (const [w, sx] of [['wingL', 1], ['wingR', -1]]) {
    r.add(w, 'gargoyleStone', merge([T(G.cyl(0.035, 0.025, 0.8, 5), [0.36 * sx, 0.22, 0], [0, 0, -1.0 * sx]), T(G.cyl(0.025, 0.015, 0.6, 5), [0.75 * sx, 0.3, 0], [0, 0, -2.2 * sx])]));
    r.add(w, 'membrane', membrane([[0, 0, 0], [0.7 * sx, 0.5, 0], [1.05 * sx, 0.05, 0], [0.75 * sx, -0.35, 0], [0.3 * sx, -0.3, 0]]));
  }
  r.add('tail', 'gargoyleStone', merge([T(G.cyl(0.05, 0.02, 0.7, 5), [0, -0.1, -0.32], [-1.1, 0, 0]), T(G.cone(0.06, 0.14, 3), [0, -0.3, -0.65], [-1.9, 0, 0])]));
  r.animator = (p, d, s) => {
    humanoidAnim(p, d, s, { wings: true, float: 0.1, hunch: 0.35, claw: true });
    p.r(d.index.tail, Math.sin(s.time * 3 + s.seed) * 0.15, Math.sin(s.time * 2 + s.seed) * 0.3);
  };
  r.height = 1.6;
  return r.finalize();
}

// ---------------------------------------------------------------- 墮落大天使（第三章 Boss）
function archangel() {
  const r = new RigDef('archangel');
  const L = humanoidJoints(r, { hip: 1.05, shoulder: 0.24, upper: 0.34, fore: 0.32, thigh: 0.48, shin: 0.46 });
  r.joint('wingL', 'chest', [0.12, 0.24, -0.15]).joint('wingR', 'chest', [-0.12, 0.24, -0.15]);
  r.joint('wing2L', 'chest', [0.1, 0.05, -0.15]).joint('wing2R', 'chest', [-0.1, 0.05, -0.15]);
  // 黑金盔甲裙甲
  r.add('hips', 'blackGold', merge([0, 1, 2, 3, 4, 5, 6].map((i) => { const a = (i / 7) * Math.PI * 2; return T(G.box(0.18, 0.5, 0.03), [Math.sin(a) * 0.22, -0.2, Math.cos(a) * 0.22], [0.18 * Math.cos(a), a, 0]); })));
  r.add('hips', 'cloth', G.lathe([[0.17, 0.0], [0.24, -0.3], [0.34, -0.8], [0.0, -0.8]], 12), true);
  r.add('spine', 'blackGold', T(G.cyl(0.14, 0.16, 0.24, 9), [0, 0.1, 0]));
  r.add('chest', 'blackGold', merge([T(G.box(0.42, 0.4, 0.27), [0, 0.12, 0]), T(G.box(0.3, 0.26, 0.05), [0, 0.15, 0.15], [-0.1, 0, 0])]));
  r.add('chest', 'gold', merge([T(G.box(0.04, 0.32, 0.02), [0, 0.12, 0.18]), T(G.box(0.26, 0.04, 0.02), [0, 0.2, 0.18]), T(G.torus(0.08, 0.012, 4, 12), [0, 0.2, 0.19])]));
  for (const sx of [1, -1]) {
    r.add('chest', 'blackGold', T(G.sphere(0.15, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), [0.28 * sx, 0.26, 0], [0, 0, -0.4 * sx], [1, 0.8, 1.15]));
    r.add('chest', 'gold', merge([0, 1, 2].map((i) => T(G.cone(0.03, 0.22 - i * 0.04, 4), [0.3 * sx + i * 0.04 * sx, 0.4 - i * 0.03, -0.04 + i * 0.05], [-0.25, 0, -0.6 * sx]))));
  }
  // 頭：蒼白面容、角盔、破碎紅色光環
  r.add('head', 'skin', T(G.sphere(0.13, 10, 8), [0, 0.03, 0], [0, 0, 0], [0.9, 1.05, 1]));
  r.add('head', 'blackGold', merge([T(G.sphere(0.155, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), [0, 0.04, -0.01]), T(G.box(0.2, 0.04, 0.04), [0, 0.06, 0.13])]));
  r.add('head', 'gold', merge([T(G.cone(0.03, 0.3, 5), [0.1, 0.2, -0.04], [-0.4, 0, -0.5]), T(G.cone(0.03, 0.3, 5), [-0.1, 0.2, -0.04], [-0.4, 0, 0.5])]));
  r.add('head', 'eye', eyePair(1, 0.02, 0.11, 0.045, 0.026));
  r.add('head', 'hair', T(G.box(0.24, 0.6, 0.06), [0, -0.18, -0.12], [0.12, 0, 0]));
  r.add('head', 'glow', merge([T(G.torus(0.2, 0.016, 4, 18, Math.PI * 0.8), [0, 0.36, -0.08], [Math.PI / 2 - 0.25, 0, 0.3]), T(G.torus(0.2, 0.016, 4, 18, Math.PI * 0.6), [0, 0.36, -0.08], [Math.PI / 2 - 0.25, 0, 3.6])]));
  for (const s of ['L', 'R']) {
    r.add('arm' + s, 'blackGold', T(G.capsule(0.06, L.up - 0.08), [0, -L.up / 2, 0]));
    r.add('fore' + s, 'blackGold', merge([T(G.capsule(0.055, L.fl - 0.08), [0, -L.fl / 2, 0]), T(G.box(0.09, 0.11, 0.07), [0, -L.fl - 0.04, 0])]));
    r.add('thigh' + s, 'blackGold', T(G.capsule(0.07, L.th - 0.1), [0, -L.th / 2, 0]));
    r.add('shin' + s, 'blackGold', merge([T(G.capsule(0.06, L.sn - 0.08), [0, -L.sn / 2, 0]), T(G.cone(0.06, 0.18, 5), [0, -L.sn, 0.06], [Math.PI / 2, 0, 0])]));
  }
  // 燃燒的巨劍（雙手）
  const yH = -L.fl - 0.06;
  r.add('foreR', 'blackGold', T(straightBlade(1.7, 0.2, 0.04), [0, yH, 0.2], [Math.PI / 2, 0, 0]));
  r.add('foreR', 'holyFire', T(G.box(0.05, 0.05, 1.4), [0, yH, 0.95]));
  r.add('foreR', 'gold', merge([T(G.box(0.5, 0.07, 0.09), [0, yH, 0.18]), T(G.cyl(0.03, 0.03, 0.3, 6), [0, yH, 0.0], [Math.PI / 2, 0, 0]), T(G.oct(0.06), [0, yH, -0.17])]));
  // 四翼：上大下小，黑羽金邊
  for (const [w, w2, sx] of [['wingL', 'wing2L', 1], ['wingR', 'wing2R', -1]]) {
    r.add(w, 'gold', T(boneSeg(0.9, 0.03), [0.45 * sx, 0.24, 0], [0, 0, -1.2 * sx]));
    r.add(w, 'feather', T(featherFan(11, 1.7, 1.6, 0.16), [0.8 * sx, 0.46, -0.02], [0, 0, (Math.PI / 2 + 0.3) * sx]));
    r.add(w2, 'feather', T(featherFan(7, 1.0, 1.2, 0.13), [0.45 * sx, 0.0, 0.0], [0, 0, (Math.PI / 2 + 1.0) * sx]));
  }
  r.animator = (p, d, s) => {
    humanoidAnim(p, d, s, { wings: true, float: 0.25, twoHanded: true, stride: 0.8 });
    const J = d.index, f = Math.sin(s.time * 2.4 + s.seed);
    p.r(J.wing2L, 0, -0.3 + f * 0.25, 0.3 + f * 0.15);
    p.r(J.wing2R, 0, 0.3 - f * 0.25, -0.3 - f * 0.15);
  };
  r.height = 2.4;
  return r.finalize();
}

// ---------------------------------------------------------------- 第四章：深淵魔窟
const _qa = new THREE.Quaternion(), _ea = new THREE.Euler(), _up = new THREE.Vector3(0, 1, 0), _dv = new THREE.Vector3();
/** 兩點之間的圓柱段 */
function segBetween(a, b, r0, r1 = r0, seg = 6) {
  _dv.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = _dv.length();
  _qa.setFromUnitVectors(_up, _dv.normalize());
  _ea.setFromQuaternion(_qa);
  return T(G.cyl(r1, r0, len, seg), [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [_ea.x, _ea.y, _ea.z]);
}
/** 不規則水晶簇 */
function crystalCluster(n, h, seed = 1) {
  let sd = seed;
  const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  const parts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI * 2 + rnd() * 0.6, tilt = i === 0 ? 0 : 0.35 + rnd() * 0.4;
    const hh = h * (i === 0 ? 1 : 0.45 + rnd() * 0.45), w = hh * 0.22;
    parts.push(T(G.cone(w, hh, 5), [Math.cos(a) * w * (i ? 1.2 : 0), hh / 2, Math.sin(a) * w * (i ? 1.2 : 0)], [Math.sin(a) * tilt, a, -Math.cos(a) * tilt]));
  }
  return merge(parts);
}

// 熔岩魔裔：古代骸骨為骨架、黑曜石甲殼、胸腔燃著地火
function lavaFiend() {
  const r = new RigDef('lavaFiend');
  const L = humanoidJoints(r, { hip: 0.92, shoulder: 0.28, upper: 0.32, fore: 0.34, thigh: 0.42, shin: 0.42, hipW: 0.13, chestY: 0.26 });
  r.add('hips', 'bone', pelvisGeo(1.05));
  r.add('hips', 'obsidian', merge([0, 1, 2, 3, 4].map((i) => { const a = (i / 5) * PI * 2; return T(G.cone(0.1, 0.34, 4), [Math.sin(a) * 0.17, -0.12, Math.cos(a) * 0.17], [PI + Math.cos(a) * 0.3, a, -Math.sin(a) * 0.3]); })));
  r.add('spine', 'bone', merge([0, 1].map((i) => T(G.cyl(0.05, 0.06, 0.1, 6), [0, 0.04 + i * 0.12, -0.03]))));
  r.add('spine', 'lava', T(G.sphere(0.07, 6, 5), [0, 0.12, 0.02]));
  // 胸腔：肋骨＋熔岩心臟＋黑曜石肩甲
  r.add('chest', 'bone', T(ribCage(0.22, 0.36, 5), [0, 0.12, 0]));
  r.add('chest', 'lava', T(G.ico(0.12, 1), [0, 0.13, 0.02]));
  r.add('chest', 'obsidian', merge([
    T(G.box(0.36, 0.1, 0.26), [0, 0.32, -0.02]),
    T(G.dodeca(0.17), [0.3, 0.3, 0], [0.3, 0.2, 0.5], [1.1, 0.8, 1]),
    T(G.dodeca(0.17), [-0.3, 0.3, 0], [0.3, -0.2, -0.5], [1.1, 0.8, 1]),
    ...[0, 1, 2].map((i) => T(G.cone(0.05, 0.26 - i * 0.04, 4), [0.3 + i * 0.05, 0.42, -0.06 + i * 0.05], [-0.3, 0, -0.5])),
    ...[0, 1, 2].map((i) => T(G.cone(0.05, 0.26 - i * 0.04, 4), [-0.3 - i * 0.05, 0.42, -0.06 + i * 0.05], [-0.3, 0, 0.5])),
    ...[0, 1, 2, 3].map((i) => T(G.cone(0.045, 0.2, 4), [0, 0.38 - i * 0.1, -0.2], [-1.25, 0, 0])),
  ]));
  // 頭：低垂的顱骨、黑曜石冠角、熔岩口
  r.add('head', 'bone', merge([
    T(G.sphere(0.14, 10, 8), [0, 0.03, -0.01], [0, 0, 0], [1, 0.92, 1.05]),
    T(G.box(0.14, 0.08, 0.14), [0, -0.07, 0.09]),
  ]));
  r.add('head', 'obsidian', merge([
    T(G.cone(0.04, 0.3, 5), [0.1, 0.17, -0.06], [-0.8, 0, -0.45]),
    T(G.cone(0.04, 0.3, 5), [-0.1, 0.17, -0.06], [-0.8, 0, 0.45]),
    T(G.cone(0.03, 0.18, 4), [0, 0.18, -0.02], [-0.5, 0, 0]),
    T(G.box(0.17, 0.04, 0.06), [0, 0.07, 0.11]),
  ]));
  r.add('head', 'eye', eyePair(1, 0.02, 0.12, 0.05, 0.03));
  r.add('head', 'lava', T(G.box(0.1, 0.025, 0.04), [0, -0.09, 0.15]));
  for (const sd of ['L', 'R']) {
    r.add('arm' + sd, 'bone', T(boneSeg(L.up - 0.04, 0.05), [0, -L.up / 2, 0]));
    r.add('arm' + sd, 'lava', T(G.box(0.02, L.up * 0.6, 0.02), [0, -L.up / 2, 0.05]), true);
    r.add('fore' + sd, 'obsidian', merge([
      T(G.cyl(0.08, 0.1, L.fl, 6), [0, -L.fl / 2, 0]),
      T(G.box(0.12, 0.1, 0.1), [0, -L.fl - 0.04, 0.01]),
      ...[-0.04, 0, 0.04].map((x) => T(G.cone(0.02, 0.2, 4), [x, -L.fl - 0.14, 0.05], [PI - 0.4, 0, 0])),
      T(G.cone(0.04, 0.14, 4), [0, -0.08, -0.09], [-1.4, 0, 0]),
    ]));
    r.add('thigh' + sd, 'bone', T(boneSeg(L.th - 0.04, 0.05), [0, -L.th / 2, 0]));
    r.add('thigh' + sd, 'obsidian', T(G.dodeca(0.11), [0, -0.1, 0.04], [0, 0, 0], [1, 1.3, 0.8]));
    r.add('shin' + sd, 'obsidian', merge([T(G.cyl(0.05, 0.07, L.sn, 6), [0, -L.sn / 2, 0]), T(G.box(0.14, 0.06, 0.22), [0, -L.sn - 0.01, 0.05]), ...[-0.04, 0.04].map((x) => T(G.cone(0.02, 0.08, 4), [x, -L.sn, 0.17], [PI / 2, 0, 0]))]));
  }
  r.animator = (p, d, s) => humanoidAnim(p, d, s, { hunch: 0.42, claw: true, armSpread: 0.18, stride: 1.05 });
  r.height = 1.85;
  return r.finalize();
}

// 深淵晶蛛：八足巨蛛，腹部長滿吸收亡魂的紫晶
function crystalSpider() {
  const r = new RigDef('crystalSpider');
  r.joint('root', null, [0, 0, 0])
    .joint('body', 'root', [0, 0.72, 0])
    .joint('abdomen', 'body', [0, 0.06, -0.3])
    .joint('head', 'body', [0, 0.02, 0.36])
    .joint('fangs', 'head', [0, -0.08, 0.14]);
  const LEGS = [];
  const ang = [0.75, 0.25, -0.22, -0.7], zo = [0.22, 0.07, -0.07, -0.2];
  for (const [sd, sx] of [['L', 1], ['R', -1]]) {
    ang.forEach((a, i) => {
      const n = 'leg' + (i + 1) + sd, kn = 'knee' + (i + 1) + sd;
      const ca = Math.cos(a) * sx, sa = Math.sin(a);
      const hip = [0.2 * sx, -0.02, zo[i]];
      const up = 0.6 - Math.abs(i - 1.5) * 0.05;
      const knee = [ca * up, 0.36, sa * up];
      const foot = [ca * 0.5, -0.72 - 0.36 + 0.02, sa * 0.5];
      r.joint(n, 'body', hip).joint(kn, n, knee);
      r.add(n, 'chitin', segBetween([0, 0, 0], knee, 0.045, 0.035));
      r.add(n, 'boneDark', T(G.sphere(0.05, 6, 5), knee));
      r.add(kn, 'chitin', segBetween([0, 0, 0], [foot[0] * 0.8, foot[1] * 0.8, foot[2] * 0.8], 0.035, 0.025));
      r.add(kn, 'abyssCrystal', segBetween([foot[0] * 0.8, foot[1] * 0.8, foot[2] * 0.8], foot, 0.028, 0.004, 4));
      LEGS.push({ n, kn, i, sx, group: (i + (sx > 0 ? 0 : 1)) % 2 });
    });
  }
  // 頭胸部
  r.add('body', 'chitin', T(G.sphere(0.24, 10, 8), [0, 0, 0.02], [0, 0, 0], [1, 0.62, 1.15]));
  r.add('body', 'obsidian', merge([0, 1, 2].map((i) => T(G.box(0.2 - i * 0.03, 0.03, 0.07), [0, 0.15, 0.12 - i * 0.12], [0.1, 0, 0]))));
  // 頭與多眼
  r.add('head', 'chitin', T(G.sphere(0.13, 8, 6), [0, 0, 0.02], [0, 0, 0], [1, 0.8, 1]));
  r.add('head', 'eye', merge([[0.05, 0.07, 0.11, 0.032], [-0.05, 0.07, 0.11, 0.032], [0.09, 0.04, 0.09, 0.02], [-0.09, 0.04, 0.09, 0.02], [0.03, 0.1, 0.07, 0.018], [-0.03, 0.1, 0.07, 0.018]].map(([x, y, z, rr]) => T(G.sphere(rr, 6, 4), [x, y, z]))));
  r.add('fangs', 'bone', merge([0.05, -0.05].map((x) => T(G.cone(0.03, 0.16, 5), [x, -0.06, 0.02], [PI - 0.35, 0, x * -3]))));
  r.add('head', 'boneDark', merge([0.07, -0.07].map((x) => segBetween([x, -0.02, 0.08], [x * 1.4, -0.16, 0.24], 0.022, 0.015))));
  // 腹部：黑曜石甲殼＋紫晶簇
  r.add('abdomen', 'chitin', T(G.sphere(0.36, 12, 9), [0, 0.12, -0.3], [0.25, 0, 0], [0.95, 0.8, 1.2]));
  r.add('abdomen', 'obsidian', merge([0, 1, 2, 3].map((i) => T(G.torus(0.33 - Math.abs(i - 1.5) * 0.05, 0.02, 4, 14, PI), [0, 0.14, -0.08 - i * 0.16], [0, PI / 2, PI / 2 - 0.25]))));
  r.add('abdomen', 'abyssCrystal', merge([
    T(crystalCluster(5, 0.55, 7), [0, 0.38, -0.32], [-0.25, 0, 0]),
    T(crystalCluster(3, 0.32, 11), [0.18, 0.3, -0.12], [-0.2, 0, -0.6]),
    T(crystalCluster(3, 0.3, 19), [-0.18, 0.3, -0.18], [-0.2, 0, 0.6]),
    T(crystalCluster(3, 0.26, 23), [0, 0.22, -0.6], [-1.0, 0, 0]),
  ]));
  r.add('abdomen', 'glow', T(G.sphere(0.07, 6, 5), [0, 0.05, -0.66]), true);
  r.animator = (p, d, s) => {
    const J = d.index, t = s.time;
    p.r(J.abdomen, Math.sin(t * 2 + s.seed) * 0.04);
    switch (s.anim) {
      case 'idle': {
        const b = Math.sin(t * 2.5 + s.seed);
        p.o(J.body, 0, b * 0.015, 0);
        p.r(J.fangs, Math.max(0, b) * 0.2);
        for (const l of LEGS) p.r(J[l.n], 0, Math.sin(t * 1.5 + l.i + s.seed) * 0.04, 0);
        break;
      }
      case 'walk': {
        const ph = s.phase * 1.7;
        for (const l of LEGS) {
          const q = ph + (l.group ? PI : 0) + l.i * 0.3;
          p.r(J[l.n], 0, Math.sin(q) * 0.38 * -l.sx, 0);
          p.o(J[l.n], 0, Math.max(0, Math.cos(q)) * 0.1, 0);
        }
        p.o(J.body, 0, Math.abs(Math.sin(ph * 2)) * 0.03, 0);
        p.r(J.abdomen, Math.sin(ph * 2) * 0.06, Math.sin(ph) * 0.08);
        break;
      }
      case 'attack': {
        const a = s.at;
        const k = a < 0.45 ? ease(a / 0.45) : 1 - ease((a - 0.45) / 0.55);
        p.r(J.body, -0.35 * k); p.o(J.body, 0, 0.1 * k, 0.1 * k);
        p.r(J.fangs, 0.5 * k);
        for (const l of LEGS) if (l.i === 0) { p.o(J[l.n], 0, 0.25 * k, 0.05 * k); p.r(J[l.kn], 0, 0, -0.5 * k * l.sx); }
        p.r(J.abdomen, 0.3 * k);
        break;
      }
      case 'skill': case 'cast': {
        const a = s.at;
        const k = Math.sin(clamp01(a) * PI);
        p.r(J.abdomen, -0.55 * k); p.r(J.body, 0.12 * k); p.o(J.body, 0, -0.06 * k, 0);
        p.r(J.fangs, 0.3 * k);
        for (const l of LEGS) p.o(J[l.n], 0, Math.sin(t * 30 + l.i) * 0.02 * k, 0);
        break;
      }
      case 'hit': { const k = 1 - clamp01(s.t / 0.25); p.r(J.body, 0.25 * k); p.o(J.body, 0, 0, -0.08 * k); break; }
      case 'death': {
        const k = ease(s.t / 0.6);
        p.o(J.body, 0, -0.5 * k, 0); p.r(J.root, 0, 0, 0.3 * k);
        for (const l of LEGS) { p.r(J[l.kn], 0, 0, -1.4 * k * l.sx); p.r(J[l.n], 0, 0, -0.4 * k * l.sx); }
        break;
      }
      case 'spawn': { const k = ease(s.t / 0.9); p.o(J.root, 0, -(1 - k) * 1.1, 0); break; }
    }
  };
  r.height = 1.25; r.quad = true;
  return r.finalize();
}

// ---------------------------------------------------------------- 第五章：永夜皇城
// 血月弩手：兜帽骸骨弩兵
function bloodArbalest() {
  const r = new RigDef('bloodArbalest');
  const L = humanoidJoints(r, { hip: 0.9, shoulder: 0.21 });
  r.add('hips', 'bone', pelvisGeo(0.95));
  r.add('hips', 'crimson', T(G.cyl(0.16, 0.26, 0.42, 8, true), [0, -0.16, 0]), true);
  r.add('spine', 'bone', T(G.cyl(0.035, 0.035, 0.22, 5), [0, 0.1, -0.02]));
  r.add('chest', 'bone', T(ribCage(0.15, 0.24, 4), [0, 0.08, 0]));
  r.add('chest', 'oldLeather', merge([T(G.box(0.32, 0.26, 0.2), [0, 0.1, 0]), T(G.box(0.04, 0.4, 0.03), [0.08, 0.08, 0.11], [0, 0, 0.6])]));
  // 背後箭袋
  r.add('chest', 'oldLeather', T(G.cyl(0.06, 0.06, 0.4, 6), [-0.1, 0.12, -0.15], [0.3, 0, 0.3]));
  r.add('chest', 'bloodGlow', merge([0, 1, 2].map((i) => T(G.cone(0.02, 0.08, 4), [-0.14 + i * 0.03, 0.36, -0.2 + i * 0.01], [0.3, 0, 0.3]))), true);
  r.add('head', 'bone', skullGeo(0.95));
  r.add('head', 'eye', eyePair(0.95));
  r.add('head', 'crimson', merge([T(G.cone(0.19, 0.38, 8, 1, true), [0, 0.12, -0.03], [-0.25, 0, 0]), T(G.cyl(0.19, 0.2, 0.1, 8, true), [0, -0.04, -0.02])]));
  boneLimbs(r, L, 'bone', 0.036);
  // 骨弩（右手持，左手扶）
  r.add('foreR', 'oldLeather', T(G.box(0.06, 0.06, 0.5), [0, -L.fl - 0.03, 0.18]));
  r.add('foreR', 'boneDark', merge([
    T(G.torus(0.26, 0.02, 4, 12, PI * 0.8), [0, -L.fl - 0.03, 0.4], [PI / 2, 0, PI * 0.6]),
    T(G.box(0.5, 0.01, 0.01), [0, -L.fl - 0.03, 0.33]),
  ]));
  r.add('foreR', 'bloodGlow', T(G.cone(0.025, 0.14, 4), [0, -L.fl - 0.01, 0.5], [PI / 2, 0, 0]), true);
  r.animator = (p, d, s) => {
    humanoidAnim(p, d, s, { hunch: 0.08 });
    const J = d.index;
    // 持弩姿勢：雙手在胸前
    p.r(J.armR, -1.1, 0, 0.15); p.r(J.foreR, -0.3);
    p.r(J.armL, -1.0, 0, -0.45); p.r(J.foreL, -0.9);
  };
  r.height = 1.75;
  return r.finalize();
}

// 亡靈禁衛：塔盾＋長戟，紅色罩袍
function imperialGuard() {
  const r = new RigDef('imperialGuard');
  const L = humanoidJoints(r, { hip: 0.95, shoulder: 0.27, upper: 0.32, fore: 0.31 });
  r.add('hips', 'bone', pelvisGeo(1.05));
  r.add('hips', 'royalPlate', merge([0, 1, 2, 3, 4].map((i) => { const a = (i / 5) * PI * 2; return T(G.box(0.15, 0.3, 0.03), [Math.sin(a) * 0.2, -0.13, Math.cos(a) * 0.2], [0.12 * Math.cos(a), a, 0]); })));
  r.add('hips', 'crimson', T(G.box(0.26, 0.55, 0.02), [0, -0.3, 0.2], [-0.05, 0, 0]), true);
  r.add('spine', 'royalPlate', T(G.cyl(0.14, 0.16, 0.2, 8), [0, 0.1, 0]));
  r.add('chest', 'royalPlate', merge([T(G.box(0.42, 0.38, 0.28), [0, 0.1, 0]), T(G.box(0.3, 0.26, 0.05), [0, 0.12, 0.15], [-0.05, 0, 0])]));
  r.add('chest', 'crimson', T(G.box(0.3, 0.4, 0.02), [0, 0.06, 0.18]), true);
  r.add('chest', 'gold', merge([T(G.box(0.04, 0.22, 0.02), [0, 0.1, 0.195]), T(G.box(0.16, 0.04, 0.02), [0, 0.15, 0.195])]), true);
  for (const sx of [1, -1]) r.add('chest', 'royalPlate', T(G.sphere(0.17, 10, 6, 0, PI * 2, 0, PI / 2), [0.29 * sx, 0.25, 0], [0, 0, -0.3 * sx], [1, 0.75, 1.1]));
  r.add('chest', 'crimson', T(G.box(0.46, 0.95, 0.02), [0, -0.28, -0.18], [0.1, 0, 0]), true);
  r.add('head', 'bone', skullGeo(1.0));
  r.add('head', 'eye', eyePair(1.0));
  r.add('head', 'royalPlate', merge([
    T(G.sphere(0.19, 10, 8, 0, PI * 2, 0, PI * 0.6), [0, 0.03, 0]),
    T(G.box(0.24, 0.05, 0.05), [0, -0.01, 0.16]),
    T(G.box(0.03, 0.14, 0.05), [0, 0.02, 0.17]),
  ]));
  r.add('head', 'crimson', T(G.box(0.04, 0.12, 0.34), [0, 0.24, -0.04], [0.1, 0, 0]));
  boneLimbs(r, L, 'bone', 0.045);
  for (const sd of ['L', 'R']) {
    r.add('fore' + sd, 'royalPlate', T(G.cyl(0.075, 0.06, 0.22, 7), [0, -0.12, 0]));
    r.add('shin' + sd, 'royalPlate', T(G.cyl(0.075, 0.065, 0.3, 7), [0, -0.15, 0.01]));
  }
  // 塔盾（左）
  r.add('foreL', 'royalPlate', T(G.box(0.08, 0.95, 0.6), [0.1, -L.fl - 0.05, 0.1]));
  r.add('foreL', 'crimson', T(G.box(0.02, 0.8, 0.46), [0.145, -L.fl - 0.05, 0.1]));
  r.add('foreL', 'gold', merge([T(G.box(0.02, 0.6, 0.06), [0.16, -L.fl - 0.05, 0.1]), T(G.box(0.02, 0.06, 0.34), [0.16, -L.fl + 0.08, 0.1]), T(G.torus(0.1, 0.015, 4, 12), [0.16, -L.fl - 0.05, 0.1], [0, PI / 2, 0])]), true);
  // 長戟（右）
  r.add('foreR', 'oldLeather', T(G.cyl(0.025, 0.025, 2.0, 6), [0, -L.fl - 0.05, 0.25], [PI / 2, 0, 0]));
  r.add('foreR', 'metal', merge([
    T(G.box(0.03, 0.34, 0.24), [0, -L.fl + 0.05, 1.18], [0, 0, 0]),
    T(G.cone(0.05, 0.36, 4), [0, -L.fl - 0.05, 1.42], [PI / 2, 0, 0]),
  ]));
  r.add('foreR', 'bloodGlow', T(G.box(0.01, 0.26, 0.02), [0.02, -L.fl + 0.05, 1.12]), true);
  r.animator = (p, d, s) => {
    humanoidAnim(p, d, s, { stride: 0.85 });
    const J = d.index;
    p.r(J.armL, -0.5, 0, 0.25); p.r(J.foreL, -0.9); // 盾舉在身前
  };
  r.height = 2.0; r.weaponTip = 1.6;
  return r.finalize();
}

// 永夜魔皇：血月王冠、黑金板甲、長披風與血月魔劍
function eternalEmperor() {
  const r = new RigDef('eternalEmperor');
  const L = humanoidJoints(r, { hip: 1.0, shoulder: 0.3, upper: 0.35, fore: 0.33, thigh: 0.45, shin: 0.45, hipW: 0.14 });
  r.add('hips', 'bone', pelvisGeo(1.15));
  r.add('hips', 'royalPlate', merge([0, 1, 2, 3, 4, 5, 6].map((i) => { const a = (i / 7) * PI * 2; return T(G.box(0.17, 0.42, 0.03), [Math.sin(a) * 0.23, -0.2, Math.cos(a) * 0.23], [0.16 * Math.cos(a), a, 0]); })));
  r.add('hips', 'crimson', T(G.cyl(0.26, 0.42, 0.75, 10, true), [0, -0.42, 0]), true);
  r.add('hips', 'gold', T(G.torus(0.25, 0.025, 4, 16), [0, 0, 0], [PI / 2, 0, 0]), true);
  r.add('spine', 'royalPlate', T(G.cyl(0.16, 0.18, 0.22, 8), [0, 0.1, 0]));
  r.add('chest', 'royalPlate', merge([
    T(G.box(0.5, 0.44, 0.32), [0, 0.12, 0]),
    T(G.box(0.38, 0.32, 0.06), [0, 0.14, 0.17], [-0.06, 0, 0]),
  ]));
  r.add('chest', 'gold', merge([
    T(G.box(0.05, 0.34, 0.02), [0, 0.14, 0.21]), T(G.box(0.3, 0.04, 0.02), [0, 0.22, 0.21]),
    ...[1, -1].map((sx) => T(G.torus(0.2, 0.02, 4, 12, PI), [0.34 * sx, 0.3, 0], [PI / 2, 0, PI / 2 + sx * 0.4])),
  ]), true);
  r.add('chest', 'bloodGlow', T(G.oct(0.07), [0, 0.2, 0.23], [0, 0, 0], [1, 1.4, 0.6]), true);
  for (const sx of [1, -1]) {
    r.add('chest', 'royalPlate', T(G.sphere(0.24, 10, 6, 0, PI * 2, 0, PI / 2), [0.36 * sx, 0.28, 0], [0, 0, -0.4 * sx], [1, 0.85, 1.15]));
    r.add('chest', 'gold', merge([0, 1, 2].map((i) => T(G.cone(0.035, 0.3 - i * 0.05, 5), [0.36 * sx + (i - 1) * 0.07 * sx, 0.48, (i - 1) * 0.09], [0, 0, -0.35 * sx]))));
  }
  // 長披風
  r.add('chest', 'crimson', merge([T(G.box(0.62, 1.55, 0.02), [0, -0.55, -0.24], [0.14, 0, 0]), T(G.box(0.7, 0.12, 0.2), [0, 0.32, -0.12])]), true);
  // 頭：顱骨＋面甲＋血月王冠
  r.add('head', 'bone', skullGeo(1.1));
  r.add('head', 'eye', eyePair(1.1));
  r.add('head', 'royalPlate', merge([T(G.sphere(0.2, 10, 8, 0, PI * 2, 0, PI * 0.5), [0, 0.04, -0.02]), T(G.box(0.26, 0.06, 0.05), [0, -0.06, 0.17])]));
  r.add('head', 'gold', merge([
    T(G.cyl(0.2, 0.19, 0.08, 12, true), [0, 0.16, 0]),
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = (i / 8) * PI * 2; const h = i % 2 ? 0.18 : 0.3; return T(G.cone(0.035, h, 4), [Math.sin(a) * 0.19, 0.2 + h / 2, Math.cos(a) * 0.19], [Math.cos(a) * 0.15, 0, -Math.sin(a) * 0.15]); }),
  ]));
  r.add('head', 'bloodGlow', T(G.oct(0.045), [0, 0.2, 0.2]), true);
  boneLimbs(r, L, 'bone', 0.05);
  for (const sd of ['L', 'R']) {
    r.add('fore' + sd, 'royalPlate', merge([T(G.cyl(0.085, 0.065, 0.26, 7), [0, -0.13, 0]), T(G.box(0.12, 0.08, 0.12), [0, -L.fl, 0])]));
    r.add('thigh' + sd, 'royalPlate', T(G.cyl(0.1, 0.085, 0.26, 7), [0, -0.14, 0]));
    r.add('shin' + sd, 'royalPlate', merge([T(G.cyl(0.085, 0.07, 0.34, 7), [0, -0.17, 0.01]), T(G.box(0.14, 0.06, 0.24), [0, -L.sn, 0.05])]));
  }
  r.add('foreL', 'bloodGlow', T(G.sphere(0.07, 8, 6), [0, -L.fl - 0.1, 0.05]), true);
  // 血月魔劍
  r.add('foreR', 'royalPlate', T(straightBlade(1.75, 0.22, 0.04), [0, -L.fl - 0.06, 0.2], [PI / 2, 0, 0]));
  r.add('foreR', 'bloodGlow', merge([T(G.box(0.035, 0.035, 1.5), [0, -L.fl - 0.06, 0.95]), T(G.oct(0.06), [0, -L.fl - 0.06, 0.13])]), true);
  r.add('foreR', 'gold', merge([T(G.box(0.52, 0.07, 0.09), [0, -L.fl - 0.06, 0.18]), T(G.cyl(0.03, 0.03, 0.3, 6), [0, -L.fl - 0.06, 0.0], [PI / 2, 0, 0]), T(G.sphere(0.06, 6, 5), [0, -L.fl - 0.06, -0.16])]));
  r.animator = (p, d, s) => humanoidAnim(p, d, s, { twoHanded: true, stride: 0.85 });
  r.height = 2.1; r.weaponTip = 1.9;
  return r.finalize();
}


// ---------------------------------------------------------------- 第六章：終結之地（混沌生物）
/** 觸手鏈：在 parent 關節下建立 n 段逐漸變細的觸手，回傳關節名稱陣列 */
function tentacleChain(r, name, parent, base, dir, n, segLen, r0, r1, mat = 'chaosFlesh', suckers = false) {
  const names = [];
  let par = parent, pos = base;
  for (let i = 0; i < n; i++) {
    const jn = `${name}_${i}`;
    r.joint(jn, par, pos);
    const k0 = i / n, k1 = (i + 1) / n;
    const ra = r0 + (r1 - r0) * k0, rb = r0 + (r1 - r0) * k1;
    const end = [dir[0] * segLen, dir[1] * segLen, dir[2] * segLen];
    r.add(jn, mat, segBetween([0, 0, 0], end, ra, rb, 7));
    r.add(jn, mat, T(G.sphere(ra * 1.02, 7, 5), [0, 0, 0]));
    if (suckers && i < n - 1) r.add(jn, 'voidGlow', merge([0.3, 0.7].map((f) => T(G.sphere(ra * 0.28, 5, 4), [end[0] * f, end[1] * f + ra * 0.5, end[2] * f + ra * 0.7]))), true);
    names.push(jn);
    par = jn; pos = end;
  }
  return names;
}
/** 觸手波動：每段依序延遲的擺動 */
function writhe(p, J, names, t, amp, freq, phase, axis = 'x') {
  names.forEach((n, i) => {
    const w = Math.sin(t * freq - i * 0.7 + phase) * amp * (0.6 + i * 0.25);
    const w2 = Math.cos(t * freq * 0.7 - i * 0.6 + phase * 1.3) * amp * 0.6 * (0.5 + i * 0.2);
    if (axis === 'x') p.r(J[n], w, 0, w2); else p.r(J[n], w2, 0, w);
  });
}
/** 混沌之眼：外殼＋虹膜＋瞳孔（面向 +z） */
function chaosEyeGeo(rr) {
  return {
    shell: T(G.sphere(rr, 14, 10), [0, 0, 0]),
    iris: T(G.sphere(rr * 0.62, 12, 8, 0, PI * 2, 0, PI * 0.45), [0, 0, rr * 0.48], [PI / 2, 0, 0], [1, 0.5, 1]),
    pupil: T(G.box(rr * 0.16, rr * 0.75, rr * 0.08), [0, 0, rr * 0.86]),
  };
}

// 無貌者：佝僂的人形，臉是一團垂下的觸手，胸口裂開一隻直立的眼
function faceless() {
  const r = new RigDef('faceless');
  const L = humanoidJoints(r, { hip: 0.95, shoulder: 0.26, upper: 0.4, fore: 0.44, thigh: 0.44, shin: 0.44, hipW: 0.12 });
  r.add('hips', 'chaosFlesh', G.lathe([[0.0, 0.12], [0.2, 0.1], [0.24, -0.1], [0.2, -0.24], [0.0, -0.26]], 9));
  r.add('spine', 'chaosFlesh', T(G.cyl(0.15, 0.19, 0.3, 8), [0, 0.12, 0]));
  r.add('chest', 'chaosFlesh', T(G.sphere(0.3, 12, 9), [0, 0.12, 0], [0, 0, 0], [1.05, 1.05, 0.85]));
  r.add('chest', 'chaosHide', merge([0, 1, 2, 3].map((i) => T(G.cone(0.04, 0.26 - i * 0.03, 4), [0, 0.36 - i * 0.11, -0.22], [-1.3, 0, 0]))));
  // 胸口直立之眼
  r.add('chest', 'chaosHide', T(G.torus(0.11, 0.03, 5, 12), [0, 0.12, 0.25], [0, 0, 0], [0.55, 1.2, 1]));
  r.add('chest', 'chaosEye', T(G.sphere(0.09, 8, 6), [0, 0.12, 0.23], [0, 0, 0], [0.5, 1.1, 0.6]), true);
  r.add('chest', 'chaosPupil', T(G.box(0.02, 0.14, 0.02), [0, 0.12, 0.29]), true);
  // 頭：無臉的肉瘤＋垂下的臉部觸手
  r.add('head', 'chaosFlesh', T(G.sphere(0.17, 10, 8), [0, 0.06, -0.02], [0, 0, 0], [1, 1.25, 1.05]));
  r.add('head', 'chaosHide', merge([0, 1, 2, 3, 4, 5, 6].map((i) => {
    const a = -0.9 + (i / 6) * 1.8;
    return segBetween([Math.sin(a) * 0.12, 0.0, 0.1], [Math.sin(a) * 0.2, -0.34 - Math.abs(Math.cos(i * 1.7)) * 0.12, 0.2 + Math.cos(a) * 0.06], 0.035, 0.008, 5);
  })));
  r.add('head', 'voidGlow', merge([0.06, -0.06].map((x) => T(G.sphere(0.022, 5, 4), [x, 0.02, 0.15]))), true);
  for (const sd of ['L', 'R']) {
    r.add('arm' + sd, 'chaosFlesh', segBetween([0, 0, 0], [0, -L.up, 0], 0.08, 0.06, 7));
    r.add('fore' + sd, 'chaosFlesh', segBetween([0, 0, 0], [0, -L.fl, 0], 0.06, 0.04, 7));
    r.add('fore' + sd, 'chaosHide', merge([-0.05, 0, 0.05].map((x) => segBetween([x, -L.fl, 0], [x * 1.6, -L.fl - 0.26, 0.1], 0.02, 0.004, 4))));
    r.add('thigh' + sd, 'chaosFlesh', segBetween([0, 0, 0], [0, -L.th, 0], 0.09, 0.065, 7));
    r.add('shin' + sd, 'chaosFlesh', merge([segBetween([0, 0, 0], [0, -L.sn, 0], 0.065, 0.045, 7), T(G.box(0.12, 0.05, 0.22), [0, -L.sn - 0.01, 0.05])]));
  }
  r.animator = (p, d, s) => {
    humanoidAnim(p, d, s, { hunch: 0.5, claw: true, armSpread: 0.22, stride: 1.1, lurch: true, jitter: true });
    const J = d.index;
    p.r(J.head, Math.sin(s.time * 9 + s.seed) * 0.06, 0, Math.sin(s.time * 6.3 + s.seed) * 0.12);
  };
  r.height = 1.95;
  return r.finalize();
}

// 凝視之眼：漂浮的巨眼，周圍長著眼柄，下方垂著觸手
function gazer() {
  const r = new RigDef('gazer');
  r.joint('root', null, [0, 0, 0]).joint('body', 'root', [0, 1.1, 0]);
  const E = chaosEyeGeo(0.48);
  r.add('body', 'chaosHide', E.shell);
  r.add('body', 'chaosEye', E.iris, true);
  r.add('body', 'chaosPupil', E.pupil, true);
  // 眼瞼
  r.add('body', 'chaosFlesh', merge([T(G.torus(0.42, 0.07, 6, 18, PI), [0, 0.04, 0.22], [0, 0, 0]), T(G.torus(0.42, 0.06, 6, 18, PI), [0, -0.04, 0.22], [0, 0, PI])]));
  // 眼柄
  const stalks = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2;
    const dir = [Math.cos(a) * 0.55, 0.75, Math.sin(a) * 0.4 - 0.2];
    const n = 'stalk' + i;
    r.joint(n, 'body', [Math.cos(a) * 0.3, 0.32, Math.sin(a) * 0.22 - 0.1]);
    const tip = [dir[0] * 0.5, dir[1] * 0.5, dir[2] * 0.5];
    r.add(n, 'chaosFlesh', segBetween([0, 0, 0], tip, 0.04, 0.025, 5));
    r.add(n, 'chaosHide', T(G.sphere(0.08, 8, 6), tip));
    r.add(n, 'chaosEye', T(G.sphere(0.05, 6, 5), [tip[0], tip[1], tip[2] + 0.05]), true);
    stalks.push(n);
  }
  // 下垂觸手
  const tents = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2 + 0.3;
    tents.push(tentacleChain(r, 'tent' + i, 'body', [Math.cos(a) * 0.28, -0.32, Math.sin(a) * 0.28], [Math.cos(a) * 0.1, -1, Math.sin(a) * 0.1], 3, 0.32, 0.06, 0.012, 'chaosFlesh'));
  }
  r.animator = (p, d, s) => {
    const J = d.index, t = s.time;
    p.o(J.body, 0, Math.sin(t * 1.7 + s.seed) * 0.08, 0);
    stalks.forEach((n, i) => p.r(J[n], Math.sin(t * 2 + i) * 0.2, 0, Math.cos(t * 1.6 + i * 1.3) * 0.2));
    tents.forEach((c, i) => writhe(p, J, c, t, 0.22, 2.4, i * 1.1 + s.seed));
    switch (s.anim) {
      case 'attack': case 'skill': case 'cast': {
        const k = Math.sin(clamp01(s.at) * PI);
        p.r(J.body, -0.25 * k); p.o(J.body, 0, 0.1 * k, -0.15 * k);
        const sc = 1 + 0.12 * k; p.s(J.body, sc);
        break;
      }
      case 'hit': { const k = 1 - clamp01(s.t / 0.25); p.r(J.body, 0.4 * k); break; }
      case 'death': { const k = ease(s.t / 0.7); p.o(J.body, 0, -1.1 * k, 0); p.r(J.body, 1.2 * k, 0, 0.6 * k); break; }
      case 'spawn': { const k = ease(s.t / 0.9); p.s(J.body, 0.2 + 0.8 * k); break; }
    }
  };
  r.height = 1.6; r.castPoint = [0, 1.1, 0.5];
  return r.finalize();
}

// 低語祭司：被混沌同化的人類祭司，兜帽下是觸手，手持頂端嵌著眼球的法杖
function cultist() {
  const r = new RigDef('cultist');
  const L = humanoidJoints(r, { hip: 1.0, shoulder: 0.22 });
  r.add('hips', 'voidRobe', G.lathe([[0.0, 0.12], [0.2, 0.1], [0.3, -0.3], [0.42, -0.75], [0.5, -1.0], [0.0, -1.0]], 11));
  r.add('hips', 'voidGlow', T(G.torus(0.47, 0.015, 4, 20), [0, -0.92, 0], [PI / 2, 0, 0]), true);
  r.add('spine', 'voidRobe', T(G.cyl(0.18, 0.2, 0.3, 9), [0, 0.12, 0]));
  r.add('chest', 'voidRobe', merge([T(G.box(0.42, 0.44, 0.28), [0, 0.1, 0]), T(G.box(0.5, 0.12, 0.3), [0, 0.32, 0])]));
  // 胸前混沌符印
  r.add('chest', 'voidGlow', merge([T(G.torus(0.08, 0.012, 4, 14), [0, 0.12, 0.15]), T(G.box(0.012, 0.2, 0.01), [0, 0.12, 0.15]), T(G.box(0.14, 0.012, 0.01), [0, 0.12, 0.15], [0, 0, 0.6])]), true);
  r.add('head', 'voidRobe', T(G.sphere(0.24, 10, 8, 0, PI * 2, 0, PI * 0.65), [0, 0.02, -0.04], [-0.25, 0, 0], [1, 1.3, 1.15]));
  r.add('head', 'chaosFlesh', merge([0, 1, 2, 3, 4].map((i) => { const a = -0.6 + (i / 4) * 1.2; return segBetween([Math.sin(a) * 0.07, -0.02, 0.08], [Math.sin(a) * 0.12, -0.3, 0.16], 0.025, 0.006, 4); })));
  r.add('head', 'chaosEye', merge([0.05, -0.05].map((x) => T(G.sphere(0.02, 5, 4), [x, 0.03, 0.12]))), true);
  for (const sd of ['L', 'R']) {
    r.add('arm' + sd, 'voidRobe', T(G.cyl(0.07, 0.11, L.up, 7, true), [0, -L.up / 2, 0]));
    r.add('fore' + sd, 'voidRobe', T(G.cyl(0.06, 0.1, L.fl, 7, true), [0, -L.fl / 2, 0]));
    r.add('fore' + sd, 'chaosFlesh', T(G.box(0.07, 0.1, 0.05), [0, -L.fl - 0.05, 0]));
  }
  // 眼杖
  r.add('foreR', 'wood', T(G.cyl(0.025, 0.03, 1.8, 6), [0, -L.fl - 0.05, 0.02]));
  r.add('foreR', 'chaosFlesh', merge([0, 1, 2, 3].map((i) => segBetween([0, -L.fl + 0.82, 0.02], [Math.cos(i * 1.6) * 0.14, -L.fl + 1.02, Math.sin(i * 1.6) * 0.14 + 0.02], 0.02, 0.005, 4))));
  r.add('foreR', 'chaosHide', T(G.sphere(0.09, 8, 6), [0, -L.fl + 0.95, 0.02]));
  r.add('foreR', 'chaosEye', T(G.sphere(0.06, 8, 6), [0, -L.fl + 0.95, 0.08]), true);
  r.animator = (p, d, s) => {
    humanoidAnim(p, d, s, { float: 0.15, armSpread: 0.05 });
    const J = d.index;
    p.r(J.thighL, 0); p.r(J.thighR, 0);
    p.r(J.head, 0, 0, Math.sin(s.time * 3 + s.seed) * 0.1);
  };
  r.height = 2.1; r.castPoint = [0, 2.0, 0.2];
  return r.finalize();
}

// 深淵觸手：從地面裂縫竄出的巨型觸手，尖端裂開一張長滿眼睛的口
function abyssTentacle() {
  const r = new RigDef('abyssTentacle');
  r.joint('root', null, [0, 0, 0]).joint('base', 'root', [0, 0, 0]);
  r.add('root', 'chaosHide', merge([0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = (i / 8) * PI * 2; return T(G.dodeca(0.35), [Math.cos(a) * 0.9, 0.05, Math.sin(a) * 0.9], [a, i, 0], [1.2, 0.35, 0.8]); })));
  r.add('root', 'voidGlow', T(G.cyl(0.75, 0.85, 0.04, 16), [0, 0.02, 0]), true);
  const chain = tentacleChain(r, 'seg', 'base', [0, 0, 0], [0, 1, 0], 7, 0.62, 0.42, 0.06, 'chaosFlesh', true);
  const tip = chain[chain.length - 1];
  r.joint('maw', tip, [0, 0.62, 0]);
  r.add('maw', 'chaosHide', merge([0, 1, 2, 3].map((i) => { const a = (i / 4) * PI * 2; return T(G.cone(0.08, 0.38, 5), [Math.cos(a) * 0.08, 0.16, Math.sin(a) * 0.08], [Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6]); })));
  r.add('maw', 'chaosEye', T(G.sphere(0.1, 8, 6), [0, 0.06, 0]), true);
  r.add('maw', 'bone', merge([0, 1, 2, 3, 4, 5].map((i) => { const a = (i / 6) * PI * 2; return T(G.cone(0.02, 0.1, 4), [Math.cos(a) * 0.12, 0.14, Math.sin(a) * 0.12], [0, 0, 0]); })));
  r.animator = (p, d, s) => {
    const J = d.index, t = s.time;
    writhe(p, J, chain, t, 0.12, 1.6, s.seed);
    p.r(J.maw, 0, t * 0.6, 0);
    switch (s.anim) {
      case 'attack': case 'skill': {
        const a = s.at;
        const k = a < 0.5 ? -ease(a / 0.5) * 0.35 : ease((a - 0.5) / 0.2) * 1.0 - ease((a - 0.7) / 0.3) * 1.0;
        chain.forEach((n, i) => p.r(J[n], k * (0.12 + i * 0.05), 0, 0));
        break;
      }
      case 'cast': { const k = Math.sin(clamp01(s.at) * PI); chain.forEach((n, i) => p.r(J[n], -0.12 * k, i * 0.2 * k, 0)); break; }
      case 'hit': { const k = 1 - clamp01(s.t / 0.25); p.r(J.seg_0, -0.2 * k); break; }
      case 'death': { const k = ease(s.t / 0.8); p.o(J.base, 0, -3.6 * k, 0); chain.forEach((n, i) => p.r(J[n], 0.25 * k, 0, 0.1 * k * i)); break; }
      case 'spawn': { const k = ease(s.t / 0.9); p.o(J.base, 0, -(1 - k) * 4.5, 0); break; }
    }
  };
  r.height = 4.6; r.castPoint = [0, 4.2, 0];
  return r.finalize();
}

// 混沌領主：從異次元裂隙中擠進世界的存在——巨眼、眼冠、三張口與八條巨觸手
function chaosLord() {
  const r = new RigDef('chaosLord');
  r.joint('root', null, [0, 0, 0]).joint('body', 'root', [0, 3.2, 0]).joint('eye', 'body', [0, 0.6, 1.2]).joint('crown', 'body', [0, 2.2, 0]);
  // 裂隙基座
  r.add('root', 'chaosHide', merge([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => { const a = (i / 12) * PI * 2; return T(G.cone(0.5, 2.2 + (i % 3) * 0.6, 5), [Math.cos(a) * 3.2, 0.6, Math.sin(a) * 3.2], [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5]); })));
  r.add('root', 'voidGlow', T(G.cyl(3.4, 3.6, 0.06, 28), [0, 0.03, 0]), true);
  // 主體：層疊的肉塊
  r.add('body', 'chaosFlesh', merge([
    T(G.sphere(2.0, 18, 14), [0, 0, 0], [0, 0, 0], [1.05, 1.15, 0.95]),
    T(G.sphere(1.3, 14, 10), [1.1, -1.4, 0.3], [0.3, 0, 0.4]),
    T(G.sphere(1.25, 14, 10), [-1.15, -1.3, 0.2], [0.2, 0, -0.5]),
    T(G.sphere(1.4, 14, 10), [0, -2.0, -0.6]),
  ]));
  r.add('body', 'chaosHide', merge([0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => { const a = -1.2 + (i / 8) * 2.4; return T(G.cone(0.16, 1.1 - Math.abs(i - 4) * 0.08, 5), [Math.sin(a) * 1.6, 1.4 - Math.abs(i - 4) * 0.12, -Math.cos(a) * 1.1], [-0.6, a, 0]); })));
  // 三張口
  for (const [x, y, z, rr, rot] of [[0, -0.9, 1.75, 0.55, 0], [1.4, -0.4, 1.2, 0.35, 0.7], [-1.4, -0.5, 1.15, 0.38, -0.7]]) {
    r.add('body', 'chaosPupil', T(G.sphere(rr, 10, 8), [x, y, z], [0, rot, 0], [1, 0.55, 0.4]), true);
    r.add('body', 'bone', merge([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => { const a = (i / 10) * PI * 2; return T(G.cone(0.05, rr * 0.5, 4), [x + Math.cos(a) * rr * 0.9 * Math.cos(rot), y + Math.sin(a) * rr * 0.5, z + 0.12 - Math.cos(a) * rr * 0.9 * Math.sin(rot)], [0, rot, a + PI / 2]); })), true);
  }
  // 巨眼
  const E = chaosEyeGeo(1.05);
  r.add('eye', 'chaosHide', T(G.torus(1.05, 0.22, 8, 24), [0, 0, 0.35], [0, 0, 0], [1.15, 0.85, 1]));
  r.add('eye', 'bone', E.shell);
  r.add('eye', 'chaosEye', E.iris, true);
  r.add('eye', 'chaosPupil', E.pupil, true);
  // 眼冠
  const crown = [];
  for (let i = 0; i < 7; i++) {
    const a = -1.1 + (i / 6) * 2.2;
    const n = 'ce' + i;
    r.joint(n, 'crown', [Math.sin(a) * 1.0, Math.cos(a) * 0.3 - 0.2, Math.cos(a) * 0.6]);
    const tip = [Math.sin(a) * 0.4, 0.9 - Math.abs(a) * 0.2, Math.cos(a) * 0.3];
    r.add(n, 'chaosFlesh', segBetween([0, 0, 0], tip, 0.12, 0.07, 6));
    r.add(n, 'chaosHide', T(G.sphere(0.24, 10, 8), tip));
    r.add(n, 'chaosEye', T(G.sphere(0.15, 8, 6), [tip[0], tip[1], tip[2] + 0.13]), true);
    crown.push(n);
  }
  // 八條巨觸手
  const tents = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2 + PI / 8;
    const base = [Math.sin(a) * 1.7, -1.2 + (i % 2) * 0.6, Math.cos(a) * 1.4];
    const dir = [Math.sin(a) * 0.75, 0.55, Math.cos(a) * 0.75];
    tents.push({ c: tentacleChain(r, 'lt' + i, 'body', base, dir, 5, 1.05, 0.42, 0.08, 'chaosFlesh', true), a, i });
  }
  r.animator = (p, d, s) => {
    const J = d.index, t = s.time;
    p.o(J.body, 0, Math.sin(t * 0.9 + s.seed) * 0.15, 0);
    p.r(J.body, Math.sin(t * 0.6) * 0.04, Math.sin(t * 0.4) * 0.08, 0);
    crown.forEach((n, i) => p.r(J[n], Math.sin(t * 1.8 + i) * 0.15, 0, Math.cos(t * 1.3 + i * 1.7) * 0.15));
    p.r(J.eye, Math.sin(t * 0.9) * 0.08, Math.sin(t * 0.7) * 0.15, 0);
    for (const T0 of tents) writhe(p, J, T0.c, t, 0.16, 1.2, T0.i * 0.9);
    switch (s.anim) {
      case 'attack': case 'skill': {
        // 前方觸手高舉再砸下
        const a = s.at;
        const k = a < 0.45 ? -ease(a / 0.45) : -1 + ease((a - 0.45) / 0.15) * 2.2 - ease((a - 0.6) / 0.4) * 1.2;
        for (const T0 of tents) if (Math.cos(T0.a) > 0.2) T0.c.forEach((n, i) => p.r(J[n], k * (0.25 + i * 0.06), 0, 0));
        p.r(J.body, -0.12 * Math.max(0, -k));
        break;
      }
      case 'cast': {
        const k = Math.sin(clamp01(s.at) * PI);
        p.o(J.body, 0, 0.6 * k, 0); p.s(J.eye, 1 + 0.25 * k);
        for (const T0 of tents) T0.c.forEach((n, i) => p.r(J[n], -0.25 * k, 0, 0));
        break;
      }
      case 'hit': { const k = 1 - clamp01(s.t / 0.3); p.r(J.body, 0.12 * k); p.s(J.eye, 1 - 0.15 * k); break; }
      case 'death': {
        const k = ease(s.t / 2.4);
        p.o(J.body, 0, -4.5 * k, 0); p.r(J.body, 0.3 * k, 0, 0.2 * k); p.s(J.eye, 1 - 0.6 * k);
        for (const T0 of tents) T0.c.forEach((n, i) => p.r(J[n], 0.3 * k, 0, 0.2 * k));
        break;
      }
      case 'spawn': { const k = ease(s.t / 2); p.o(J.body, 0, -(1 - k) * 7, 0); break; }
    }
  };
  r.height = 7.5; r.castPoint = [0, 4.2, 1.8];
  return r.finalize();
}


// ================================================================ 第二部：賽博亡靈時代
// 機械獵犬：四足底盤＋碳纖維脊椎，頭部是一道紅色感測器（骨架與動畫沿用地獄骸犬）
function cyberHound() {
  const r = new RigDef('cyberHound');
  r.joint('root', null, [0, 0, 0])
    .joint('body', 'root', [0, 0.66, 0])
    .joint('neck', 'body', [0, 0.08, 0.42])
    .joint('head', 'neck', [0, 0.14, 0.18])
    .joint('jaw', 'head', [0, -0.06, 0.02])
    .joint('legFL', 'body', [0.15, -0.04, 0.34]).joint('lowFL', 'legFL', [0, -0.32, 0])
    .joint('legFR', 'body', [-0.15, -0.04, 0.34]).joint('lowFR', 'legFR', [0, -0.32, 0])
    .joint('legBL', 'body', [0.14, -0.02, -0.36]).joint('lowBL', 'legBL', [0, -0.32, 0])
    .joint('legBR', 'body', [-0.14, -0.02, -0.36]).joint('lowBR', 'legBR', [0, -0.32, 0])
    .joint('tail1', 'body', [0, 0.04, -0.5]).joint('tail2', 'tail1', [0, 0, -0.22]);
  r.add('body', 'cyberDark', merge([T(G.box(0.16, 0.14, 0.98), [0, 0, 0]), T(G.box(0.26, 0.2, 0.32), [0, -0.04, 0.24])]));
  r.add('body', 'cyberShell', merge([T(G.box(0.32, 0.1, 0.46), [0, 0.11, 0.14], [0.06, 0, 0]), T(G.box(0.28, 0.09, 0.3), [0, 0.09, -0.3], [-0.08, 0, 0]), T(G.box(0.05, 0.16, 0.36), [0.16, 0, 0.18]), T(G.box(0.05, 0.16, 0.36), [-0.16, 0, 0.18])]));
  r.add('body', 'neon', merge([T(G.box(0.012, 0.02, 0.4), [0.186, 0.02, 0.18]), T(G.box(0.012, 0.02, 0.4), [-0.186, 0.02, 0.18])]), true);
  r.add('body', 'soulStone', T(G.oct(0.07), [0, -0.12, 0.4], [0, 0, 0], [1, 1.4, 1]), true);
  r.add('neck', 'cyberMetal', T(G.cyl(0.05, 0.06, 0.26, 6), [0, 0.06, 0.08], [0.9, 0, 0]));
  r.add('head', 'cyberShell', merge([T(G.box(0.17, 0.11, 0.26), [0, 0.01, 0.1]), T(G.box(0.12, 0.07, 0.14), [0, -0.01, 0.28])]));
  r.add('head', 'neon', T(G.box(0.18, 0.026, 0.05), [0, 0.04, 0.2]), true);
  r.add('head', 'cyberMetal', merge([T(G.cone(0.02, 0.14, 4), [0.06, 0.1, -0.02], [-0.6, 0, 0.3]), T(G.cone(0.02, 0.14, 4), [-0.06, 0.1, -0.02], [-0.6, 0, -0.3])]));
  r.add('jaw', 'cyberDark', merge([T(G.box(0.1, 0.035, 0.24), [0, -0.03, 0.15]), T(G.cone(0.012, 0.05, 4), [0.035, 0.0, 0.25]), T(G.cone(0.012, 0.05, 4), [-0.035, 0.0, 0.25])]));
  for (const leg of ['FL', 'FR', 'BL', 'BR']) {
    r.add('leg' + leg, 'cyberShell', T(G.box(0.08, 0.28, 0.12), [0, -0.14, 0]));
    r.add('low' + leg, 'cyberMetal', T(G.cyl(0.022, 0.026, 0.3, 6), [0, -0.15, 0]));
    r.add('low' + leg, 'cyberDark', T(G.box(0.08, 0.04, 0.13), [0, -0.31, 0.04]));
  }
  r.add('tail1', 'cyberMetal', T(G.cyl(0.015, 0.02, 0.22, 5), [0, 0, -0.1], [PI / 2, 0, 0]));
  r.add('tail2', 'neon', T(G.sphere(0.03, 6, 4), [0, 0, -0.06]), true);
  r.animator = hound().animator;
  r.height = 1.0; r.quad = true;
  return r.finalize();
}

// 合成士兵：白色陶瓷裝甲的戰術人形，沒有五官的黑色面板上有一道紅色掃描線
function synthSoldier() {
  const r = new RigDef('synthSoldier');
  const L = humanoidJoints(r, { hip: 1.0, shoulder: 0.25, thigh: 0.46, shin: 0.46 });
  r.add('hips', 'cyberDark', merge([T(G.box(0.34, 0.18, 0.22), [0, 0, 0]), T(G.box(0.38, 0.05, 0.24), [0, 0.08, 0])]));
  r.add('spine', 'cyberDark', T(G.cyl(0.13, 0.15, 0.3, 8), [0, 0.12, 0]));
  r.add('chest', 'cyberShell', merge([T(G.box(0.44, 0.36, 0.26), [0, 0.12, 0]), T(G.box(0.5, 0.1, 0.28), [0, 0.3, 0]), T(G.box(0.18, 0.12, 0.3), [0.26, 0.3, 0]), T(G.box(0.18, 0.12, 0.3), [-0.26, 0.3, 0])]));
  r.add('chest', 'cyberDark', T(G.box(0.3, 0.3, 0.12), [0, 0.12, -0.16]));
  r.add('chest', 'neon', merge([T(G.box(0.2, 0.014, 0.01), [0, 0.04, 0.132]), T(G.box(0.014, 0.12, 0.01), [0.16, 0.14, 0.132]), T(G.box(0.014, 0.12, 0.01), [-0.16, 0.14, 0.132])]), true);
  r.add('chest', 'soulStone', T(G.oct(0.05), [0, 0.18, 0.135], [0, 0, 0], [1, 1.3, 0.5]), true);
  r.add('head', 'cyberShell', T(G.sphere(0.15, 12, 9), [0, 0.08, -0.01], [0, 0, 0], [0.95, 1.15, 1.05]));
  r.add('head', 'visor', T(G.sphere(0.13, 12, 8, -0.9, 1.8, 0.5, 1.4), [0, 0.07, 0.03], [0, 0, 0], [1, 1, 1.05]));
  r.add('head', 'neon', T(G.box(0.17, 0.014, 0.02), [0, 0.09, 0.15]), true);
  for (const sd of ['L', 'R']) {
    r.add('arm' + sd, 'cyberShell', T(G.cyl(0.06, 0.07, L.up, 7), [0, -L.up / 2, 0]));
    r.add('fore' + sd, 'cyberDark', T(G.cyl(0.05, 0.06, L.fl, 7), [0, -L.fl / 2, 0]));
    r.add('fore' + sd, 'cyberDark', T(G.box(0.08, 0.1, 0.06), [0, -L.fl - 0.05, 0]));
    r.add('thigh' + sd, 'cyberShell', T(G.box(0.14, L.th, 0.16), [0, -L.th / 2, 0]));
    r.add('shin' + sd, 'cyberDark', merge([T(G.box(0.11, L.sn, 0.13), [0, -L.sn / 2, 0]), T(G.box(0.13, 0.07, 0.24), [0, -L.sn - 0.01, 0.05])]));
    r.add('shin' + sd, 'cyberShell', T(G.box(0.12, 0.14, 0.04), [0, -0.06, 0.08]));
  }
  // 脈衝步槍
  r.add('foreR', 'cyberDark', merge([T(G.box(0.07, 0.11, 0.72), [0, -L.fl - 0.06, 0.2]), T(G.box(0.05, 0.14, 0.06), [0, -L.fl - 0.14, 0.05])]));
  r.add('foreR', 'cyberMetal', T(G.cyl(0.018, 0.018, 0.26, 6), [0, -L.fl - 0.04, 0.68], [PI / 2, 0, 0]));
  r.add('foreR', 'neon', T(G.box(0.074, 0.014, 0.4), [0, -L.fl - 0.0, 0.22]), true);
  r.animator = (p, d, s) => humanoidAnim(p, d, s, { twoHanded: true, stride: 1.05 });
  r.height = 1.9; r.castPoint = [0, 1.4, 0.8];
  return r.finalize();
}

// 收割無人機：四旋翼＋機腹砲塔，下方懸著一顆小小的靈魂石
function reaperDrone() {
  const r = new RigDef('reaperDrone');
  r.joint('root', null, [0, 0, 0]).joint('body', 'root', [0, 1.1, 0]);
  r.add('body', 'cyberDark', T(G.sphere(0.3, 14, 10), [0, 0, 0], [0, 0, 0], [1.2, 0.55, 1.35]));
  r.add('body', 'cyberShell', merge([T(G.sphere(0.28, 14, 8, 0, PI * 2, 0, PI * 0.5), [0, 0.04, -0.02], [0, 0, 0], [1.15, 0.6, 1.3]), T(G.box(0.2, 0.06, 0.3), [0, 0.15, -0.05])]));
  r.add('body', 'neon', T(G.torus(0.14, 0.022, 4, 16), [0, 0, 0.36], [0, 0, 0], [1, 0.45, 1]), true);
  const arms = [], rotors = [];
  for (let i = 0; i < 4; i++) {
    const a = PI / 4 + (i / 4) * PI * 2;
    const x = Math.sin(a) * 0.6, z = Math.cos(a) * 0.6;
    arms.push(segBetween([Math.sin(a) * 0.2, 0.02, Math.cos(a) * 0.2], [x, 0.08, z], 0.03, 0.025, 5));
    r.add('body', 'cyberDark', T(G.cyl(0.13, 0.13, 0.06, 14, true), [x, 0.1, z]));
    r.add('body', 'neon', T(G.torus(0.13, 0.008, 3, 16), [x, 0.07, z], [PI / 2, 0, 0]), true);
    const n = 'rotor' + i;
    r.joint(n, 'body', [x, 0.12, z]);
    r.add(n, 'cyberMetal', merge([T(G.box(0.22, 0.01, 0.03), [0, 0, 0]), T(G.box(0.03, 0.01, 0.22), [0, 0, 0])]), true);
    rotors.push(n);
  }
  r.add('body', 'cyberMetal', merge(arms));
  // 機腹砲塔
  r.joint('turret', 'body', [0, -0.16, 0.12]);
  r.add('turret', 'cyberDark', merge([T(G.sphere(0.08, 8, 6), [0, 0, 0]), T(G.cyl(0.015, 0.015, 0.2, 5), [0.03, -0.02, 0.1], [PI / 2, 0, 0]), T(G.cyl(0.015, 0.015, 0.2, 5), [-0.03, -0.02, 0.1], [PI / 2, 0, 0])]));
  r.add('body', 'cyberMetal', T(G.cyl(0.008, 0.008, 0.16, 4), [0, -0.22, -0.06]));
  r.add('body', 'soulStone', T(G.oct(0.07), [0, -0.33, -0.06], [0, 0, 0], [1, 1.5, 1]), true);
  r.animator = (p, d, s) => {
    const J = d.index, t = s.time;
    p.o(J.body, 0, Math.sin(t * 2.3 + s.seed) * 0.07, 0);
    p.r(J.body, 0.08 + Math.sin(t * 1.7 + s.seed) * 0.04, 0, Math.sin(t * 1.3 + s.seed) * 0.05);
    rotors.forEach((n, i) => p.r(J[n], 0, t * 38 * (i % 2 ? 1 : -1), 0));
    switch (s.anim) {
      case 'walk': p.r(J.body, 0.18); break;
      case 'attack': case 'skill': case 'cast': {
        const k = Math.sin(clamp01(s.at) * PI);
        p.r(J.body, 0.25 * k); p.r(J.turret, -0.4 * k);
        break;
      }
      case 'hit': { const k = 1 - clamp01(s.t / 0.25); p.r(J.body, -0.4 * k, 0, 0.3 * k); break; }
      case 'death': { const k = ease(s.t / 0.6); p.o(J.body, 0, -1.05 * k, 0); p.r(J.body, 0.6 * k, 4 * k, 0.9 * k); break; }
      case 'spawn': { const k = ease(s.t / 0.9); p.o(J.body, 0, -(1 - k) * 2.5, 0); break; }
    }
  };
  r.height = 1.5; r.castPoint = [0, 0.95, 0.35];
  return r.finalize();
}

// 重裝執行者：三公尺高的雙足鎮暴機甲，駕駛艙的窗口一片漆黑
function enforcer() {
  const r = new RigDef('enforcer');
  const L = humanoidJoints(r, { hip: 1.5, shoulder: 0.66, upper: 0.55, fore: 0.55, thigh: 0.72, shin: 0.74, hipW: 0.27, chestY: 0.42, headY: 0.82, armY: 0.5 });
  r.add('hips', 'cyberDark', merge([T(G.box(0.72, 0.36, 0.52), [0, 0, 0]), T(G.cyl(0.14, 0.14, 0.8, 8), [0, -0.06, 0], [0, 0, PI / 2])]));
  r.add('spine', 'cyberMetal', T(G.cyl(0.26, 0.3, 0.44, 10), [0, 0.2, 0]));
  r.add('chest', 'cyberShell', merge([T(G.box(1.1, 0.82, 0.84), [0, 0.3, 0]), T(G.box(0.86, 0.3, 0.7), [0, -0.12, 0.02]), T(G.box(0.48, 0.32, 0.64), [0.66, 0.66, 0], [0, 0, -0.2]), T(G.box(0.48, 0.32, 0.64), [-0.66, 0.66, 0], [0, 0, 0.2])]));
  r.add('chest', 'cyberDark', merge([T(G.box(0.7, 0.5, 0.3), [0, 0.3, -0.52]), T(G.cyl(0.08, 0.08, 0.5, 6), [0.22, 0.55, -0.62]), T(G.cyl(0.08, 0.08, 0.5, 6), [-0.22, 0.55, -0.62])]));
  r.add('chest', 'visor', T(G.box(0.62, 0.26, 0.05), [0, 0.46, 0.43]));
  r.add('chest', 'neon', merge([T(G.box(0.64, 0.02, 0.02), [0, 0.31, 0.43]), T(G.box(0.03, 0.2, 0.02), [0.5, 0.1, 0.43]), T(G.box(0.03, 0.2, 0.02), [-0.5, 0.1, 0.43]), T(G.box(0.03, 0.03, 0.66), [0.9, 0.82, 0], [0, 0, -0.2]), T(G.box(0.03, 0.03, 0.66), [-0.9, 0.82, 0], [0, 0, 0.2])]), true);
  r.add('chest', 'soulStone', T(G.oct(0.13), [0, -0.02, 0.44], [0, 0, 0], [1, 1.4, 0.5]), true);
  r.add('head', 'cyberDark', T(G.box(0.36, 0.22, 0.34), [0, 0.08, 0.08]));
  r.add('head', 'neon', T(G.box(0.3, 0.04, 0.02), [0, 0.1, 0.26]), true);
  for (const sd of ['L', 'R']) {
    r.add('arm' + sd, 'cyberMetal', merge([T(G.sphere(0.2, 10, 8), [0, 0, 0]), T(G.cyl(0.13, 0.15, L.up, 8), [0, -L.up / 2, 0])]));
    r.add('fore' + sd, 'cyberShell', T(G.box(0.34, L.fl, 0.36), [0, -L.fl / 2, 0]));
    r.add('fore' + sd, 'cyberDark', merge([T(G.box(0.38, 0.32, 0.38), [0, -L.fl - 0.16, 0]), T(G.box(0.4, 0.06, 0.4), [0, -L.fl + 0.02, 0])]));
    r.add('thigh' + sd, 'cyberShell', T(G.box(0.34, L.th, 0.38), [0, -L.th / 2, 0]));
    r.add('thigh' + sd, 'cyberMetal', T(G.sphere(0.16, 8, 6), [0, -L.th, 0]));
    r.add('shin' + sd, 'cyberDark', merge([T(G.box(0.26, L.sn, 0.3), [0, -L.sn / 2, 0]), T(G.box(0.42, 0.13, 0.62), [0, -L.sn - 0.04, 0.1])]));
    r.add('shin' + sd, 'cyberShell', T(G.box(0.3, 0.3, 0.08), [0, -0.14, 0.17]));
  }
  r.animator = (p, d, s) => {
    humanoidAnim(p, d, s, { stride: 0.8 });
    const J = d.index;
    if (s.anim === 'walk') p.o(J.hips, 0, -Math.abs(Math.sin(s.phase)) * 0.06, 0);
  };
  r.height = 3.4; r.castPoint = [0, 2.6, 0.5];
  return r.finalize();
}

// 第十一章 Boss：攻城巨神・歌利亞（以重裝執行者為底，加上雙聯砲與反應爐）
function goliath() {
  const r = new RigDef('goliath');
  const L = humanoidJoints(r, { hip: 1.5, shoulder: 0.66, upper: 0.55, fore: 0.55, thigh: 0.72, shin: 0.74, hipW: 0.27, chestY: 0.42, headY: 0.82, armY: 0.5 });
  r.add('hips', 'cyberDark', merge([T(G.box(0.72, 0.36, 0.52), [0, 0, 0]), T(G.cyl(0.14, 0.14, 0.8, 8), [0, -0.06, 0], [0, 0, PI / 2])]));
  r.add('spine', 'cyberMetal', T(G.cyl(0.26, 0.3, 0.44, 10), [0, 0.2, 0]));
  r.add('chest', 'cyberShell', merge([T(G.box(1.1, 0.82, 0.84), [0, 0.3, 0]), T(G.box(0.86, 0.3, 0.7), [0, -0.12, 0.02]), T(G.box(0.48, 0.32, 0.64), [0.66, 0.66, 0], [0, 0, -0.2]), T(G.box(0.48, 0.32, 0.64), [-0.66, 0.66, 0], [0, 0, 0.2])]));
  r.add('chest', 'cyberDark', merge([T(G.box(0.7, 0.5, 0.3), [0, 0.3, -0.52]), T(G.cyl(0.08, 0.08, 0.5, 6), [0.22, 0.55, -0.62]), T(G.cyl(0.08, 0.08, 0.5, 6), [-0.22, 0.55, -0.62])]));
  r.add('chest', 'visor', T(G.box(0.62, 0.26, 0.05), [0, 0.46, 0.43]));
  r.add('chest', 'neon', merge([T(G.box(0.64, 0.02, 0.02), [0, 0.31, 0.43]), T(G.box(0.03, 0.2, 0.02), [0.5, 0.1, 0.43]), T(G.box(0.03, 0.2, 0.02), [-0.5, 0.1, 0.43]), T(G.box(0.03, 0.03, 0.66), [0.9, 0.82, 0], [0, 0, -0.2]), T(G.box(0.03, 0.03, 0.66), [-0.9, 0.82, 0], [0, 0, 0.2])]), true);
  r.add('chest', 'soulStone', T(G.oct(0.13), [0, -0.02, 0.44], [0, 0, 0], [1, 1.4, 0.5]), true);
  r.add('head', 'cyberDark', T(G.box(0.36, 0.22, 0.34), [0, 0.08, 0.08]));
  r.add('head', 'neon', T(G.box(0.3, 0.04, 0.02), [0, 0.1, 0.26]), true);
  for (const sd of ['L', 'R']) {
    r.add('arm' + sd, 'cyberMetal', merge([T(G.sphere(0.2, 10, 8), [0, 0, 0]), T(G.cyl(0.13, 0.15, L.up, 8), [0, -L.up / 2, 0])]));
    r.add('fore' + sd, 'cyberShell', T(G.box(0.34, L.fl, 0.36), [0, -L.fl / 2, 0]));
    r.add('fore' + sd, 'cyberDark', merge([T(G.box(0.38, 0.32, 0.38), [0, -L.fl - 0.16, 0]), T(G.box(0.4, 0.06, 0.4), [0, -L.fl + 0.02, 0])]));
    r.add('thigh' + sd, 'cyberShell', T(G.box(0.34, L.th, 0.38), [0, -L.th / 2, 0]));
    r.add('thigh' + sd, 'cyberMetal', T(G.sphere(0.16, 8, 6), [0, -L.th, 0]));
    r.add('shin' + sd, 'cyberDark', merge([T(G.box(0.26, L.sn, 0.3), [0, -L.sn / 2, 0]), T(G.box(0.42, 0.13, 0.62), [0, -L.sn - 0.04, 0.1])]));
    r.add('shin' + sd, 'cyberShell', T(G.box(0.3, 0.3, 0.08), [0, -0.14, 0.17]));
  }
  // 攻城巨神：肩上的雙聯砲、背後的靈魂石反應爐、天線
  r.joint('cannonL', 'chest', [0.7, 0.98, -0.05]).joint('cannonR', 'chest', [-0.7, 0.98, -0.05]);
  for (const sd of ['L', 'R']) {
    r.add('cannon' + sd, 'cyberDark', merge([T(G.box(0.42, 0.36, 0.7), [0, 0.1, 0]), T(G.cyl(0.08, 0.08, 0.9, 8), [0.1, 0.12, 0.7], [PI / 2, 0, 0]), T(G.cyl(0.08, 0.08, 0.9, 8), [-0.1, 0.12, 0.7], [PI / 2, 0, 0])]));
    r.add('cannon' + sd, 'neon', merge([T(G.cyl(0.06, 0.06, 0.02, 8), [0.1, 0.12, 1.16], [PI / 2, 0, 0]), T(G.cyl(0.06, 0.06, 0.02, 8), [-0.1, 0.12, 1.16], [PI / 2, 0, 0])]), true);
  }
  r.add('chest', 'cyberMetal', merge([T(G.cyl(0.32, 0.36, 0.7, 12), [0, 0.42, -0.72], [PI / 2, 0, 0]), T(G.cyl(0.03, 0.03, 1.2, 4), [0.35, 1.2, -0.5])]));
  r.add('chest', 'soulStone', T(G.ico(0.26, 1), [0, 0.42, -1.1]), true);
  r.animator = (p, d, s) => {
    humanoidAnim(p, d, s, { stride: 0.8 });
    if (s.anim === 'cast') { const k = Math.sin(clamp01(s.at) * PI); p.r(d.index.cannonL, -0.5 * k); p.r(d.index.cannonR, -0.5 * k); }
    const J = d.index;
    if (s.anim === 'walk') p.o(J.hips, 0, -Math.abs(Math.sin(s.phase)) * 0.06, 0);
  };
  r.height = 3.8; r.castPoint = [0, 3.0, 0.9];
  return r.finalize();
}

// 收割巨像：六足步行的移動信標，胸口是一顆關著整座城市靈魂的巨大靈魂石
function harvester() {
  const r = new RigDef('harvester');
  r.joint('root', null, [0, 0, 0]).joint('body', 'root', [0, 4.2, 0]).joint('head', 'body', [0, 0.7, 1.9]).joint('pod', 'body', [0, 1.25, -1.0]).joint('core', 'body', [0, -0.2, 1.75]);
  r.add('body', 'cyberDark', merge([T(G.sphere(1.8, 18, 12), [0, 0, 0], [0, 0, 0], [1.2, 0.55, 1.35]), T(G.box(1.6, 0.5, 2.4), [0, -0.75, 0])]));
  r.add('body', 'cyberShell', merge([
    T(G.sphere(1.75, 18, 10, 0, PI * 2, 0, PI * 0.42), [0, 0.15, -0.1], [0, 0, 0], [1.2, 0.6, 1.3]),
    T(G.box(0.9, 0.3, 2.6), [1.3, 0.25, 0], [0, 0, -0.35]), T(G.box(0.9, 0.3, 2.6), [-1.3, 0.25, 0], [0, 0, 0.35]),
    T(G.box(1.4, 0.4, 0.7), [0, 0.35, 1.55], [0.3, 0, 0]),
  ]));
  r.add('body', 'neon', merge([T(G.box(0.04, 0.04, 2.4), [1.62, 0.05, 0], [0, 0, -0.35]), T(G.box(0.04, 0.04, 2.4), [-1.62, 0.05, 0], [0, 0, 0.35]), T(G.box(2.2, 0.04, 0.04), [0, -0.5, 1.98])]), true);
  r.add('body', 'cyberMetal', merge([0, 1, 2, 3, 4].map((i) => T(G.cyl(0.08, 0.08, 1.4, 6), [-0.8 + i * 0.4, -1.05, -0.4], [PI / 2, 0, 0]))));
  // 靈魂石核心＋金屬籠
  r.add('core', 'soulStone', T(G.ico(0.72, 1), [0, 0, 0]), true);
  r.add('core', 'cyberMetal', merge([T(G.torus(0.86, 0.07, 6, 24), [0, 0, 0]), T(G.torus(0.86, 0.06, 6, 24), [0, 0, 0], [PI / 2, 0, 0]), T(G.torus(0.86, 0.05, 6, 24), [0, 0, 0], [0, PI / 2, 0])]));
  // 感測頭
  r.add('head', 'cyberShell', merge([T(G.box(1.1, 0.46, 0.8), [0, 0, 0.2]), T(G.box(0.7, 0.3, 0.5), [0, 0.3, 0])]));
  r.add('head', 'visor', T(G.box(0.96, 0.2, 0.06), [0, 0.02, 0.62]));
  r.add('head', 'neon', merge([T(G.box(0.86, 0.05, 0.02), [0, 0.03, 0.66]), T(G.sphere(0.06, 6, 4), [0.3, 0.03, 0.66]), T(G.sphere(0.06, 6, 4), [-0.3, 0.03, 0.66])]), true);
  // 背部飛彈莢艙
  for (const sx of [-1, 1]) {
    r.add('pod', 'cyberDark', T(G.box(0.7, 0.6, 1.2), [sx * 0.75, 0, 0]));
    r.add('pod', 'neon', merge([0, 1, 2].flatMap((i) => [0, 1].map((j) => T(G.cyl(0.08, 0.08, 0.04, 8), [sx * 0.75 - 0.2 + i * 0.2, -0.12 + j * 0.24, 0.62], [PI / 2, 0, 0])))), true);
  }
  // 六條機腳
  const legs = [];
  for (let i = 0; i < 6; i++) {
    const side = i < 3 ? 1 : -1;
    const k = i % 3;
    const a = side * (PI / 2 + (k - 1) * 0.75); // 前、中、後
    const sx = Math.sin(a), sz = Math.cos(a);
    const h = 'hip' + i, kn = 'knee' + i;
    r.joint(h, 'body', [sx * 1.7, -0.3, sz * 1.5]);
    r.joint(kn, h, [sx * 1.6, 1.2, sz * 1.6]);
    r.add(h, 'cyberMetal', T(G.sphere(0.36, 10, 8), [0, 0, 0]));
    r.add(h, 'cyberShell', segBetween([0, 0, 0], [sx * 1.6, 1.2, sz * 1.6], 0.3, 0.22, 8));
    r.add(kn, 'cyberMetal', merge([T(G.sphere(0.3, 10, 8), [0, 0, 0]), T(G.cone(0.1, 0.6, 5), [sx * 0.1, 0.4, sz * 0.1])]));
    r.add(kn, 'cyberDark', segBetween([0, 0, 0], [sx * 0.8, -5.1, sz * 0.8], 0.22, 0.08, 8));
    r.add(kn, 'neon', T(G.sphere(0.09, 6, 4), [sx * 0.8, -5.0, sz * 0.8]), true);
    legs.push({ h, kn, g: (i + k) % 2, sx, sz });
  }
  r.animator = (p, d, s) => {
    const J = d.index, t = s.time;
    p.o(J.body, 0, Math.sin(t * 1.1 + s.seed) * 0.08, 0);
    p.r(J.core, t * 0.6, t * 0.9, 0);
    p.s(J.core, 1 + Math.sin(t * 3) * 0.04);
    p.r(J.head, Math.sin(t * 0.7) * 0.05, Math.sin(t * 0.5) * 0.18, 0);
    switch (s.anim) {
      case 'walk': {
        const ph = s.phase * 0.9;
        for (const L of legs) {
          const w = Math.sin(ph + L.g * PI), lift = Math.max(0, Math.cos(ph + L.g * PI));
          p.o(J[L.h], 0, lift * 0.5, -w * 0.7);
        }
        p.o(J.body, 0, -Math.abs(Math.sin(ph)) * 0.12, 0);
        p.r(J.body, 0, 0, Math.sin(ph) * 0.03);
        break;
      }
      case 'attack': case 'skill': {
        const a = s.at;
        const k = a < 0.5 ? ease(a / 0.5) : 1 - ease((a - 0.5) / 0.5);
        p.o(J.body, 0, -0.6 * k, 0.4 * k); p.r(J.body, 0.12 * k); p.r(J.head, 0.3 * k);
        // 前腳抬起再踏下
        for (const L of legs) if (L.sz > 0.3) p.o(J[L.h], 0, (a < 0.45 ? ease(a / 0.45) : 1 - ease((a - 0.45) / 0.15)) * 1.2, 0);
        break;
      }
      case 'cast': {
        const k = Math.sin(clamp01(s.at) * PI);
        p.o(J.body, 0, 0.5 * k, 0); p.r(J.body, -0.15 * k); p.s(J.core, 1 + 0.35 * k); p.r(J.pod, -0.3 * k);
        break;
      }
      case 'hit': { const k = 1 - clamp01(s.t / 0.3); p.r(J.body, -0.06 * k); break; }
      case 'death': {
        const k = ease(s.t / 2.2);
        p.o(J.body, 0, -3.1 * k, 0); p.r(J.body, 0.15 * k, 0, 0.12 * k); p.s(J.core, 1 - 0.5 * k);
        for (const L of legs) p.o(J[L.h], L.sx * 0.6 * k, 0.4 * k, L.sz * 0.6 * k);
        break;
      }
      case 'spawn': { const k = ease(s.t / 2); p.o(J.body, 0, -(1 - k) * 3.5, 0); break; }
    }
  };
  r.height = 7; r.castPoint = [0, 4.0, 2.2];
  return r.finalize();
}

// 地堡工程師（城堡 NPC）：護目鏡、連帽外套、手上的平板
function engineer() {
  const r = new RigDef('engineer');
  const L = humanoidJoints(r, { hip: 0.95, shoulder: 0.21, upper: 0.3, fore: 0.28, thigh: 0.44, shin: 0.43, hipW: 0.1 });
  r.add('hips', 'denim', T(G.box(0.3, 0.18, 0.2), [0, 0, 0]));
  r.add('spine', 'hoodie', T(G.cyl(0.15, 0.16, 0.3, 9), [0, 0.12, 0]));
  r.add('chest', 'hoodie', merge([T(G.sphere(0.21, 12, 9), [0, 0.1, 0], [0, 0, 0], [1.05, 1.0, 0.75]), T(G.sphere(0.2, 10, 8, 0, PI * 2, 0, PI * 0.55), [0, 0.36, -0.07], [-0.5, 0, 0], [1, 0.7, 0.9])]));
  r.add('chest', 'cyberDark', merge([T(G.box(0.02, 0.18, 0.01), [0.04, 0.08, 0.16]), T(G.box(0.02, 0.18, 0.01), [-0.04, 0.08, 0.16])]));
  r.add('head', 'skin', T(G.sphere(0.13, 12, 10), [0, 0.07, 0], [0, 0, 0], [0.92, 1.08, 1]));
  r.add('head', 'leather', T(G.sphere(0.14, 12, 8, 0, PI * 2, 0, PI * 0.5), [0, 0.1, -0.015], [-0.15, 0, 0], [1, 0.9, 1.05]));
  // 推到額頭上的護目鏡
  r.add('head', 'cyberDark', T(G.torus(0.13, 0.015, 4, 16), [0, 0.15, 0], [PI / 2 - 0.25, 0, 0]));
  r.add('head', 'neon', merge([T(G.cyl(0.04, 0.04, 0.03, 10), [0.05, 0.17, 0.11], [PI / 2 - 0.5, 0, 0]), T(G.cyl(0.04, 0.04, 0.03, 10), [-0.05, 0.17, 0.11], [PI / 2 - 0.5, 0, 0])]), true);
  for (const sd of ['L', 'R']) {
    r.add('arm' + sd, 'hoodie', T(G.cyl(0.06, 0.07, L.up, 7), [0, -L.up / 2, 0]));
    r.add('fore' + sd, 'hoodie', T(G.cyl(0.05, 0.06, L.fl, 7), [0, -L.fl / 2, 0]));
    r.add('fore' + sd, 'skin', T(G.box(0.06, 0.09, 0.04), [0, -L.fl - 0.04, 0]));
    r.add('thigh' + sd, 'denim', T(G.cyl(0.07, 0.08, L.th, 7), [0, -L.th / 2, 0]));
    r.add('shin' + sd, 'denim', T(G.cyl(0.055, 0.065, L.sn, 7), [0, -L.sn / 2, 0]));
    r.add('shin' + sd, 'leather', T(G.box(0.1, 0.07, 0.2), [0, -L.sn - 0.02, 0.04]));
  }
  // 平板
  r.add('foreL', 'cyberDark', T(G.box(0.24, 0.015, 0.17), [-0.02, -L.fl - 0.06, 0.08]));
  r.add('foreL', 'neon', T(G.box(0.21, 0.005, 0.14), [-0.02, -L.fl - 0.05, 0.08]), true);
  r.animator = (p, d, s) => {
    humanoidAnim(p, d, s, {});
    const J = d.index, t = s.time;
    if (s.anim === 'idle' || s.anim === 'cast') {
      p.r(J.armL, -0.7, 0, 0.15); p.r(J.foreL, -1.1); p.r(J.head, 0.35);
      p.r(J.armR, -0.5, 0, -0.1); p.r(J.foreR, -1.0 + Math.sin(t * 9) * 0.08);
    }
  };
  r.height = 1.75;
  return r.finalize();
}

// ---------------------------------------------------------------- 第九章：方舟地堡
// 靈石屍傀：靈魂被收走的人，脊椎接著纜線、胸口嵌著靈魂石，穿著倒下那天的衣服
function soulHusk() {
  const r = new RigDef('soulHusk');
  const L = humanoidJoints(r, { hip: 0.95, shoulder: 0.22, upper: 0.32, fore: 0.32, thigh: 0.44, shin: 0.43, hipW: 0.1 });
  r.add('hips', 'denim', T(G.box(0.3, 0.2, 0.2), [0, 0, 0]));
  r.add('spine', 'hoodie', T(G.cyl(0.14, 0.15, 0.3, 8), [0, 0.12, 0]));
  r.add('chest', 'hoodie', merge([T(G.sphere(0.2, 10, 8), [0, 0.1, 0], [0, 0, 0], [1.05, 1.05, 0.72]), T(G.box(0.12, 0.3, 0.02), [0.12, 0.0, 0.14], [0, 0, 0.3])]));
  r.add('chest', 'flesh', T(G.box(0.16, 0.18, 0.03), [0, 0.12, 0.13]));
  r.add('chest', 'soulStone', T(G.oct(0.06), [0, 0.13, 0.16], [0, 0, 0], [1, 1.4, 0.6]), true);
  // 背後的纜線與脊椎植入物
  r.add('chest', 'cyberDark', merge([T(G.box(0.08, 0.36, 0.06), [0, 0.08, -0.15]), ...[0, 1, 2].map((i) => segBetween([-0.04 + i * 0.04, 0.2, -0.17], [-0.15 + i * 0.15, -0.5, -0.4], 0.015, 0.01, 4))]));
  r.add('chest', 'neon', merge([0, 1, 2].map((i) => T(G.box(0.05, 0.012, 0.01), [0, -0.04 + i * 0.1, -0.185]))), true);
  r.add('head', 'flesh', T(G.sphere(0.13, 10, 8), [0, 0.07, 0], [0, 0, 0], [0.9, 1.08, 1]));
  r.add('head', 'cyberDark', T(G.box(0.24, 0.05, 0.12), [0, 0.09, 0.07]));
  r.add('head', 'neon', T(G.box(0.2, 0.02, 0.02), [0, 0.09, 0.13]), true);
  r.add('head', 'leather', T(G.sphere(0.135, 10, 6, 0, PI * 2, 0, PI * 0.45), [0, 0.1, -0.02], [-0.2, 0, 0]));
  for (const sd of ['L', 'R']) {
    r.add('arm' + sd, 'hoodie', T(G.cyl(0.06, 0.065, L.up, 6), [0, -L.up / 2, 0]));
    r.add('fore' + sd, 'flesh', T(G.cyl(0.045, 0.05, L.fl, 6), [0, -L.fl / 2, 0]));
    r.add('fore' + sd, 'flesh', merge([-0.03, 0, 0.03].map((x) => T(G.box(0.015, 0.08, 0.015), [x, -L.fl - 0.05, 0.02]))));
    r.add('thigh' + sd, 'denim', T(G.cyl(0.07, 0.075, L.th, 6), [0, -L.th / 2, 0]));
    r.add('shin' + sd, 'denim', T(G.cyl(0.055, 0.065, L.sn, 6), [0, -L.sn / 2, 0]));
    r.add('shin' + sd, 'leather', T(G.box(0.1, 0.07, 0.2), [0, -L.sn - 0.02, 0.04]));
  }
  r.animator = (p, d, s) => {
    humanoidAnim(p, d, s, { hunch: 0.35, claw: true, armSpread: 0.15, stride: 0.8, lurch: true, jitter: true });
    const J = d.index;
    p.r(J.head, 0, 0, 0.25 + Math.sin(s.time * 7 + s.seed) * 0.06);
  };
  r.height = 1.8;
  return r.finalize();
}

// 相位刺客：纖細的暗殺人形，雙臂刃，沒有臉——只有一道紅線
function phaseStalker() {
  const r = new RigDef('phaseStalker');
  const L = humanoidJoints(r, { hip: 1.05, shoulder: 0.22, upper: 0.34, fore: 0.34, thigh: 0.5, shin: 0.5, hipW: 0.09 });
  r.add('hips', 'cyberDark', T(G.box(0.26, 0.16, 0.16), [0, 0, 0]));
  r.add('spine', 'cyberDark', T(G.cyl(0.09, 0.11, 0.3, 8), [0, 0.12, 0]));
  r.add('chest', 'cyberDark', T(G.sphere(0.2, 10, 8), [0, 0.12, 0], [0, 0, 0], [1.05, 1.1, 0.7]));
  r.add('chest', 'cyberShell', merge([T(G.box(0.08, 0.3, 0.05), [0.1, 0.12, 0.12], [0, 0, 0.15]), T(G.box(0.08, 0.3, 0.05), [-0.1, 0.12, 0.12], [0, 0, -0.15])]));
  r.add('chest', 'neon', T(G.box(0.012, 0.32, 0.012), [0, 0.12, 0.145]), true);
  r.add('head', 'visor', T(G.sphere(0.12, 12, 9), [0, 0.07, 0], [0, 0, 0], [0.85, 1.25, 1.05]));
  r.add('head', 'neon', T(G.box(0.012, 0.22, 0.012), [0, 0.07, 0.125]), true);
  for (const sd of ['L', 'R']) {
    r.add('arm' + sd, 'cyberDark', T(G.cyl(0.045, 0.05, L.up, 6), [0, -L.up / 2, 0]));
    r.add('fore' + sd, 'cyberDark', T(G.cyl(0.04, 0.045, L.fl, 6), [0, -L.fl / 2, 0]));
    // 臂刃
    r.add('fore' + sd, 'cyberMetal', T(G.box(0.015, 0.7, 0.09), [0, -L.fl - 0.2, 0.08], [0.35, 0, 0]));
    r.add('fore' + sd, 'neon', T(G.box(0.02, 0.66, 0.012), [0, -L.fl - 0.2, 0.13], [0.35, 0, 0]), true);
    r.add('thigh' + sd, 'cyberDark', T(G.cyl(0.055, 0.06, L.th, 6), [0, -L.th / 2, 0]));
    r.add('shin' + sd, 'cyberDark', merge([T(G.cyl(0.045, 0.05, L.sn, 6), [0, -L.sn / 2, 0]), T(G.cone(0.05, 0.22, 5), [0, -L.sn - 0.02, 0.06], [PI / 2, 0, 0])]));
    r.add('shin' + sd, 'cyberShell', T(G.box(0.07, 0.16, 0.04), [0, -0.08, 0.06]));
  }
  r.animator = (p, d, s) => {
    humanoidAnim(p, d, s, { hunch: 0.25, claw: true, armSpread: 0.25, stride: 1.2 });
  };
  r.height = 2.0;
  return r.finalize();
}

// 自爆蛛雷：背著不穩定靈魂石核心的六足小機械
function spiderMine() {
  const r = new RigDef('spiderMine');
  r.joint('root', null, [0, 0, 0]).joint('body', 'root', [0, 0.38, 0]);
  r.add('body', 'cyberDark', merge([T(G.sphere(0.24, 12, 8), [0, 0, 0], [0, 0, 0], [1, 0.55, 1.2]), T(G.box(0.18, 0.08, 0.14), [0, -0.02, 0.27])]));
  r.add('body', 'cyberShell', T(G.sphere(0.22, 12, 6, 0, PI * 2, 0, PI * 0.4), [0, 0.03, -0.02], [0, 0, 0], [1, 0.6, 1.15]));
  r.add('body', 'neon', merge([T(G.torus(0.22, 0.012, 3, 18), [0, 0.02, 0], [PI / 2, 0, 0], [1, 1.2, 1]), T(G.box(0.12, 0.02, 0.02), [0, 0.0, 0.34])]), true);
  r.add('body', 'soulStone', T(G.ico(0.09, 0), [0, 0.16, -0.04], [0, 0, 0], [1, 1.3, 1]), true);
  const legs = [];
  for (let i = 0; i < 6; i++) {
    const side = i < 3 ? 1 : -1, k = i % 3;
    const a = side * (PI / 2 + (k - 1) * 0.6);
    const sx = Math.sin(a), sz = Math.cos(a);
    const n = 'leg' + i;
    r.joint(n, 'body', [sx * 0.2, 0, sz * 0.2]);
    r.add(n, 'cyberMetal', merge([segBetween([0, 0, 0], [sx * 0.24, 0.12, sz * 0.24], 0.022, 0.018, 4), segBetween([sx * 0.24, 0.12, sz * 0.24], [sx * 0.4, -0.38, sz * 0.4], 0.018, 0.008, 4)]));
    legs.push({ n, g: (i + k) % 2 });
  }
  r.animator = (p, d, s) => {
    const J = d.index, t = s.time;
    p.o(J.body, 0, Math.sin(t * 9 + s.seed) * 0.01, 0);
    switch (s.anim) {
      case 'walk': {
        const ph = s.phase * 2.2;
        for (const L of legs) p.r(J[L.n], Math.sin(ph + L.g * PI) * 0.4, Math.cos(ph + L.g * PI) * 0.25, 0);
        p.o(J.body, 0, Math.abs(Math.sin(ph)) * 0.03, 0);
        break;
      }
      case 'attack': case 'skill': {
        const k = clamp01(s.at);
        p.s(J.body, 1 + k * 0.45 + Math.sin(t * 50) * 0.05 * k);
        p.o(J.body, 0, -0.1 * k, 0);
        break;
      }
      case 'hit': { const k = 1 - clamp01(s.t / 0.2); p.r(J.body, -0.3 * k); break; }
      case 'death': { const k = ease(s.t / 0.4); p.s(J.body, 1 - 0.6 * k); p.o(J.body, 0, -0.25 * k, 0); break; }
      case 'spawn': { const k = ease(s.t / 0.7); p.o(J.root, 0, -(1 - k) * 0.8, 0); break; }
    }
  };
  r.height = 0.7; r.quad = true;
  return r.finalize();
}

// 掘城巨蟲：上百節裝甲環組成的機械巨蟲，前端是旋轉鑽頭
function borer() {
  const r = new RigDef('borer');
  r.joint('root', null, [0, 0, 0]).joint('base', 'root', [0, 0, 0]);
  // 破土的地面裂口
  r.add('root', 'cyberDark', merge([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => { const a = (i / 10) * PI * 2; return T(G.dodeca(0.6 + (i % 3) * 0.15), [Math.cos(a) * 2.3, 0.15, Math.sin(a) * 2.3], [a, i, 0], [1.3, 0.45, 0.9]); })));
  const chain = tentacleChain(r, 'seg', 'base', [0, 0, 0], [0, 1, 0], 7, 1.05, 1.35, 0.95, 'cyberDark');
  chain.forEach((n, i) => {
    const rr = 1.35 - (0.4 * i) / 7;
    r.add(n, 'cyberShell', merge([T(G.torus(rr + 0.04, 0.13, 6, 18), [0, 0.5, 0], [PI / 2, 0, 0]), ...[0, 1, 2, 3].map((k) => T(G.box(0.5, 0.7, 0.18), [Math.cos(k * PI / 2 + i) * (rr + 0.05), 0.55, Math.sin(k * PI / 2 + i) * (rr + 0.05)], [0, -(k * PI / 2 + i), 0]))]));
    r.add(n, 'neon', T(G.torus(rr + 0.06, 0.03, 3, 20), [0, 0.95, 0], [PI / 2, 0, 0]), true);
  });
  const tip = chain[chain.length - 1];
  r.joint('head', tip, [0, 1.05, 0]);
  r.add('head', 'cyberMetal', merge([T(G.cyl(1.05, 0.95, 0.6, 16), [0, 0.2, 0]), T(G.torus(1.0, 0.1, 6, 20), [0, 0.5, 0], [PI / 2, 0, 0])]));
  // 三片大顎
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * PI * 2;
    r.add('head', 'cyberShell', T(merge([T(G.box(0.3, 1.3, 0.16), [0, 0.6, 0]), T(G.cone(0.1, 0.5, 4), [0, 1.35, 0.05], [0.4, 0, 0])]), [Math.cos(a) * 0.95, 0.4, Math.sin(a) * 0.95], [0, -a + PI / 2, 0]));
    r.add('head', 'neon', T(G.box(0.05, 1.1, 0.05), [Math.cos(a) * 1.05, 1.0, Math.sin(a) * 1.05]), true);
  }
  r.joint('drill', 'head', [0, 0.5, 0]);
  r.add('drill', 'cyberMetal', T(G.cone(0.85, 2.4, 12), [0, 1.2, 0]));
  r.add('drill', 'cyberDark', merge([0, 1, 2, 3, 4, 5].map((i) => T(G.box(0.12, 0.5, 0.05), [Math.cos(i * 1.05) * (0.7 - i * 0.1), 0.3 + i * 0.35, Math.sin(i * 1.05) * (0.7 - i * 0.1)], [0.3, -i * 1.05, 0.5]))));
  r.add('drill', 'neon', T(G.sphere(0.12, 8, 6), [0, 2.35, 0]), true);
  r.add('head', 'soulStone', T(G.ico(0.4, 1), [0, 0.45, 0]), true);
  r.animator = (p, d, s) => {
    const J = d.index, t = s.time;
    writhe(p, J, chain, t, 0.05, 1.4, s.seed);
    // 整條蟲身逐節前傾，讓鑽頭朝向前方（+z）
    chain.forEach((n, i) => p.r(J[n], 0.05 + i * 0.022));
    p.r(J.drill, 0, t * 14, 0);
    switch (s.anim) {
      case 'attack': case 'skill': {
        const a = s.at;
        const k = a < 0.45 ? -ease(a / 0.45) * 0.6 : a < 0.6 ? -0.6 + ease((a - 0.45) / 0.15) * 1.8 : 1.2 - ease((a - 0.6) / 0.4) * 1.2;
        chain.forEach((n, i) => p.r(J[n], k * (0.05 + i * 0.03)));
        p.r(J.drill, 0, t * 30, 0);
        break;
      }
      case 'cast': {
        const k = Math.sin(clamp01(s.at) * PI);
        chain.forEach((n, i) => p.r(J[n], -0.08 * k));
        p.s(J.head, 1 + 0.12 * k);
        break;
      }
      case 'hit': { const k = 1 - clamp01(s.t / 0.25); p.r(J.seg_0, -0.06 * k); break; }
      case 'death': { const k = ease(s.t / 2.2); chain.forEach((n, i) => p.r(J[n], 0.22 * k, 0, 0.05 * k)); p.o(J.base, 0, -1.5 * k, 0); break; }
      case 'spawn': { const k = ease(s.t / 1.2); p.o(J.base, 0, -(1 - k) * 9, 0); break; }
    }
  };
  r.height = 9; r.castPoint = [0, 7.5, 1.5];
  return r.finalize();
}

// ---------------------------------------------------------------- 第十章：第一數據中心
// 守護程序・撒拉弗：由資料流組成的全息天使——六翼、光環、沒有雙腿，只有一道向下消散的資料尾流
function seraph() {
  const r = new RigDef('seraph');
  r.joint('root', null, [0, 0, 0]).joint('body', 'root', [0, 1.5, 0]).joint('chest', 'body', [0, 0.5, 0]).joint('head', 'chest', [0, 0.62, 0])
    .joint('armL', 'chest', [0.36, 0.38, 0]).joint('foreL', 'armL', [0, -0.42, 0])
    .joint('armR', 'chest', [-0.36, 0.38, 0]).joint('foreR', 'armR', [0, -0.42, 0]);
  r.add('body', 'holoBody', merge([T(G.cone(0.36, 1.6, 10), [0, -0.75, 0], [PI, 0, 0]), T(G.sphere(0.32, 12, 9), [0, 0.12, 0], [0, 0, 0], [1, 0.8, 0.8])]));
  r.add('body', 'neon', merge([0, 1, 2, 3].map((i) => T(G.torus(0.3 - i * 0.06, 0.012, 3, 18), [0, -0.3 - i * 0.35, 0], [PI / 2, 0, 0]))), true);
  r.add('chest', 'holoBody', merge([T(G.sphere(0.34, 12, 10), [0, 0.18, 0], [0, 0, 0], [1.1, 1.05, 0.72]), T(G.box(0.86, 0.1, 0.24), [0, 0.42, 0])]));
  r.add('chest', 'soulStone', T(G.ico(0.11, 1), [0, 0.2, 0.22]), true);
  r.add('head', 'holoBody', T(G.sphere(0.17, 12, 10), [0, 0.06, 0], [0, 0, 0], [0.88, 1.1, 0.95]));
  r.add('head', 'neon', merge([T(G.torus(0.3, 0.025, 4, 28), [0, 0.38, -0.05], [PI / 2 - 0.3, 0, 0]), T(G.box(0.18, 0.02, 0.02), [0, 0.08, 0.16])]), true);
  for (const sd of ['L', 'R']) {
    r.add('arm' + sd, 'holoBody', T(G.cyl(0.07, 0.06, 0.42, 7), [0, -0.21, 0]));
    r.add('fore' + sd, 'holoBody', merge([T(G.cyl(0.06, 0.05, 0.4, 7), [0, -0.2, 0]), T(G.cone(0.05, 0.22, 5), [0, -0.5, 0], [PI, 0, 0])]));
  }
  // 六翼（三對），每片翼由數片資料面板組成
  const wings = [];
  for (let k = 0; k < 3; k++) for (const sx of [1, -1]) {
    const n = `wing${sx > 0 ? 'L' : 'R'}${k}`;
    const up = [0.55, 0.2, -0.2][k];
    r.joint(n, 'chest', [sx * 0.12, 0.3 + up * 0.3, -0.22]);
    const panels = [];
    for (let i = 0; i < 5; i++) {
      const L = 1.1 + i * 0.28 - k * 0.15;
      panels.push(T(G.box(L, 0.16, 0.02), [sx * (L / 2 + 0.05), up + 0.1 - i * 0.2, -i * 0.04], [0, 0, sx * (up * 0.8 - i * 0.12)]));
    }
    r.add(n, 'holoWing', merge(panels), true);
    r.add(n, 'neon', T(G.box(1.5 - k * 0.2, 0.02, 0.02), [sx * 0.75, up + 0.14, 0], [0, 0, sx * up * 0.8]), true);
    wings.push({ n, sx, k });
  }
  r.animator = (p, d, s) => {
    const J = d.index, t = s.time;
    p.o(J.body, 0, Math.sin(t * 1.6 + s.seed) * 0.12, 0);
    for (const w of wings) p.r(J[w.n], 0, w.sx * (0.15 + Math.sin(t * 1.8 + w.k * 0.6) * 0.18), w.sx * Math.sin(t * 1.8 + w.k * 0.6) * 0.12);
    p.r(J.armL, 0.1, 0, -0.35); p.r(J.armR, 0.1, 0, 0.35);
    p.r(J.foreL, -0.3); p.r(J.foreR, -0.3);
    switch (s.anim) {
      case 'walk': p.r(J.body, 0.15); break;
      case 'attack': case 'skill': {
        const a = clamp01(s.at), k = a < 0.5 ? ease(a / 0.5) : 1 - ease((a - 0.5) / 0.5);
        p.r(J.armR, -2.2 * k, 0, 0.3); p.r(J.armL, -1.2 * k, 0, -0.3); p.r(J.body, 0.25 * k);
        for (const w of wings) p.r(J[w.n], 0, w.sx * (0.6 * k), 0);
        break;
      }
      case 'cast': {
        const k = Math.sin(clamp01(s.at) * PI);
        p.r(J.armL, -2.6 * k, 0, -0.6 * k); p.r(J.armR, -2.6 * k, 0, 0.6 * k); p.r(J.head, -0.3 * k);
        p.o(J.body, 0, 0.3 * k, 0);
        for (const w of wings) p.r(J[w.n], 0, -w.sx * 0.4 * k, 0);
        break;
      }
      case 'hit': { const k = 1 - clamp01(s.t / 0.25); p.r(J.body, -0.25 * k); break; }
      case 'death': { const k = ease(s.t / 2); p.s(J.body, 1 - 0.85 * k); p.o(J.body, 0, 1.5 * k, 0); break; }
      case 'spawn': { const k = ease(s.t / 1.5); p.s(J.body, 0.1 + 0.9 * k); p.o(J.body, 0, (1 - k) * 4, 0); break; }
    }
  };
  r.height = 3.4; r.castPoint = [0, 2.6, 0.4];
  return r.finalize();
}

// ---------------------------------------------------------------- 第十二章：永生之塔
// 理查・蘭德爾（死靈博士）：白色長袍、蒼白消瘦，右臂是嵌著靈魂石的機械義肢，背後是維生裝置
function richard() {
  const r = new RigDef('richard');
  const L = humanoidJoints(r, { hip: 0.98, shoulder: 0.22, upper: 0.31, fore: 0.3, thigh: 0.46, shin: 0.45, hipW: 0.1 });
  r.add('hips', 'cyberDark', T(G.box(0.3, 0.2, 0.2), [0, 0, 0]));
  // 長袍下擺
  r.add('hips', 'cyberShell', T(G.cyl(0.2, 0.36, 0.75, 10, true), [0, -0.38, 0]));
  r.add('spine', 'cyberShell', T(G.cyl(0.15, 0.16, 0.3, 9), [0, 0.12, 0]));
  r.add('chest', 'cyberShell', merge([T(G.sphere(0.2, 12, 9), [0, 0.1, 0], [0, 0, 0], [1.05, 1.05, 0.72]), T(G.box(0.06, 0.4, 0.02), [0.06, 0.06, 0.15], [0, 0, 0.15]), T(G.box(0.06, 0.4, 0.02), [-0.06, 0.06, 0.15], [0, 0, -0.15])]));
  r.add('chest', 'cyberDark', T(G.box(0.12, 0.3, 0.02), [0, 0.06, 0.142]));
  // 維生裝置與管線
  r.add('chest', 'cyberMetal', merge([T(G.box(0.3, 0.36, 0.14), [0, 0.12, -0.2]), T(G.cyl(0.05, 0.05, 0.3, 8), [0.1, 0.4, -0.22])]));
  r.add('chest', 'neon', merge([T(G.box(0.2, 0.02, 0.01), [0, 0.2, -0.275]), segBetween([0.12, 0.2, -0.22], [0.08, 0.32, 0.06], 0.012, 0.012, 4)]), true);
  r.add('head', 'skin', T(G.sphere(0.12, 12, 10), [0, 0.07, 0], [0, 0, 0], [0.86, 1.12, 0.98]));
  r.add('head', 'hair', T(G.sphere(0.125, 12, 8, 0, PI * 2, 0, PI * 0.42), [0, 0.11, -0.02], [-0.2, 0, 0]));
  r.add('head', 'cyberDark', merge([T(G.torus(0.035, 0.006, 3, 10), [0.04, 0.08, 0.11]), T(G.torus(0.035, 0.006, 3, 10), [-0.04, 0.08, 0.11])]));
  for (const sd of ['L', 'R']) {
    r.add('thigh' + sd, 'cyberDark', T(G.cyl(0.065, 0.07, L.th, 7), [0, -L.th / 2, 0]));
    r.add('shin' + sd, 'cyberDark', T(G.cyl(0.05, 0.06, L.sn, 7), [0, -L.sn / 2, 0]));
    r.add('shin' + sd, 'leather', T(G.box(0.1, 0.07, 0.2), [0, -L.sn - 0.02, 0.04]));
  }
  r.add('armL', 'cyberShell', T(G.cyl(0.06, 0.07, L.up, 7), [0, -L.up / 2, 0]));
  r.add('foreL', 'cyberShell', T(G.cyl(0.05, 0.065, L.fl, 7), [0, -L.fl / 2, 0]));
  r.add('foreL', 'skin', T(G.box(0.06, 0.09, 0.04), [0, -L.fl - 0.04, 0]));
  // 機械右臂
  r.add('armR', 'cyberMetal', merge([T(G.sphere(0.09, 8, 6), [0, 0, 0]), T(G.cyl(0.06, 0.07, L.up, 8), [0, -L.up / 2, 0])]));
  r.add('foreR', 'cyberDark', merge([T(G.cyl(0.065, 0.08, L.fl, 8), [0, -L.fl / 2, 0]), ...[0, 1, 2].map((i) => T(G.box(0.02, 0.12, 0.02), [-0.03 + i * 0.03, -L.fl - 0.08, 0.03], [0.3, 0, 0]))]));
  r.add('foreR', 'soulStone', T(G.ico(0.06, 0), [0, -L.fl * 0.5, 0.07]), true);
  r.add('foreR', 'neon', T(G.torus(0.075, 0.008, 3, 14), [0, -L.fl * 0.2, 0], [PI / 2, 0, 0]), true);
  r.animator = (p, d, s) => {
    humanoidAnim(p, d, s, { hunch: 0.12, stride: 0.85 });
    const J = d.index;
    if (s.anim === 'idle') { p.r(J.chest, Math.sin(s.time * 0.9) * 0.04 + 0.08); p.r(J.armL, -0.3, 0, 0.1); p.r(J.foreL, -0.9); }
    if (s.anim === 'death') { const k = ease(s.t / 1.2); p.r(J.hips, -1.3 * k); p.o(J.hips, 0, -0.75 * k, 0); }
  };
  r.height = 1.85; r.castPoint = [0, 1.3, 0.5];
  return r.finalize();
}

// 啟示錄・終焉形態：巨大的全息面具、旋轉的光環與四隻資料之手
function apocalypse() {
  const r = new RigDef('apocalypse');
  r.joint('root', null, [0, 0, 0]).joint('body', 'root', [0, 3.2, 0]).joint('mask', 'body', [0, 1.4, 0.2]);
  r.add('body', 'holoBody', merge([T(G.ico(1.25, 1), [0, 0, 0]), T(G.cone(0.9, 2.6, 8), [0, -1.8, 0], [PI, 0, 0])]));
  r.add('body', 'soulStone', T(G.ico(0.55, 1), [0, 0.05, 0.6]), true);
  r.add('mask', 'holoBody', T(G.sphere(1.0, 18, 12, -1.3, 2.6, 0.2, 2.4), [0, 0, 0.1], [0, 0, 0], [1, 1.25, 0.8]));
  r.add('mask', 'neon', merge([T(G.box(1.2, 0.06, 0.04), [0, 0.15, 0.86]), T(G.box(0.04, 0.5, 0.04), [0, -0.35, 0.82])]), true);
  r.joint('halo', 'body', [0, 2.6, -0.2]);
  r.add('halo', 'neon', merge([T(G.torus(1.6, 0.04, 4, 48), [0, 0, 0], [PI / 2 - 0.25, 0, 0]), T(G.torus(2.1, 0.025, 4, 48), [0, 0.1, 0], [PI / 2 - 0.35, 0, 0])]), true);
  r.add('halo', 'holoWing', merge([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => { const a = (i / 12) * PI * 2; return T(G.box(0.08, 0.7, 0.02), [Math.cos(a) * 1.85, Math.sin(a) * 1.85 * 0.97, 0], [0, 0, a + PI / 2]); })), true);
  const hands = [];
  for (let i = 0; i < 4; i++) {
    const n = 'hand' + i;
    const a = (i / 4) * PI * 2 + PI / 4;
    r.joint(n, 'body', [Math.cos(a) * 3.0, 0.4 - (i % 2) * 0.8, Math.sin(a) * 1.6]);
    r.add(n, 'holoBody', merge([T(G.box(0.55, 0.18, 0.7), [0, 0, 0]), ...[0, 1, 2, 3].map((k) => T(G.box(0.1, 0.1, 0.55), [-0.2 + k * 0.13, 0, 0.55], [0.3, 0, 0]))]));
    r.add(n, 'neon', T(G.torus(0.32, 0.02, 3, 16), [0, 0, 0], [PI / 2, 0, 0]), true);
    hands.push({ n, a });
  }
  r.animator = (p, d, s) => {
    const J = d.index, t = s.time;
    p.o(J.body, 0, Math.sin(t * 1.2) * 0.2, 0);
    p.r(J.halo, 0, 0, t * 0.4);
    p.r(J.mask, Math.sin(t * 0.7) * 0.06, Math.sin(t * 0.5) * 0.1, 0);
    hands.forEach((h, i) => p.o(J[h.n], Math.sin(t * 1.1 + i) * 0.3, Math.cos(t * 1.3 + i) * 0.35, Math.sin(t * 0.9 + i * 2) * 0.3));
    switch (s.anim) {
      case 'attack': case 'skill': {
        const k = Math.sin(clamp01(s.at) * PI);
        hands.forEach((h, i) => p.o(J[h.n], 0, -2.2 * k, 1.2 * k));
        p.r(J.mask, 0.25 * k);
        break;
      }
      case 'cast': {
        const k = Math.sin(clamp01(s.at) * PI);
        hands.forEach((h, i) => p.o(J[h.n], Math.cos(h.a) * 1.2 * k, 1.4 * k, 0));
        p.s(J.body, 1 + 0.12 * k);
        break;
      }
      case 'hit': { const k = 1 - clamp01(s.t / 0.25); p.r(J.mask, -0.2 * k); break; }
      case 'death': { const k = ease(s.t / 3); p.s(J.body, 1 - 0.9 * k); p.o(J.body, 0, 3 * k, 0); break; }
      case 'spawn': { const k = ease(s.t / 2); p.s(J.body, 0.1 + 0.9 * k); break; }
    }
  };
  r.height = 6; r.castPoint = [0, 4.6, 1.2];
  return r.finalize();
}

const builders = { skeleton, hound, ghoul, lich, guardian, minotaur, angel, dragon, plagueDoctor, plagueWitch, gargoyle, archangel, lavaFiend, crystalSpider, bloodArbalest, imperialGuard, eternalEmperor, faceless, gazer, cultist, abyssTentacle, chaosLord, pastSelena: () => pastSelenaRig(), cyberHound, synthSoldier, reaperDrone, enforcer, harvester, engineer, soulHusk, phaseStalker, spiderMine, borer, seraph, goliath, richard, apocalypse };
const cache = {};

export const MonsterFactory = {
  types: Object.keys(builders),
  get(model) {
    if (!cache[model]) cache[model] = builders[model]();
    return cache[model];
  },
  /** 建立獨立 Object3D（圖鑑、城堡展示用） */
  buildGroup(model, materials) {
    const def = this.get(model);
    const g = def.buildGroup(materials);
    g.def = def;
    g.pose = def.createPose();
    return g;
  },
};

/** 為 Object3D 版本的魔物套用動畫 */
export function animateGroup(g, state) {
  g.pose.reset();
  g.def.animator(g.pose, g.def, state);
  g.def.applyPose(g.joints, g.pose);
}
