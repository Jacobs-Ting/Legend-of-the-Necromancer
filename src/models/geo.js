// 程序化幾何工具：所有幾何轉為 non-indexed，以便合併成單一 BufferGeometry
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

function clean(g) {
  let out = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(out.attributes)) {
    if (k !== 'position' && k !== 'normal' && k !== 'uv') out.deleteAttribute(k);
  }
  if (!out.attributes.normal) out.computeVertexNormals();
  if (!out.attributes.uv) {
    const n = out.attributes.position.count;
    out.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
  }
  out.clearGroups();
  return out;
}

/** 對幾何套用位置/旋轉/縮放，回傳新幾何 */
export function T(geo, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
  const g = clean(geo.clone());
  _e.set(r[0], r[1], r[2]);
  _q.setFromEuler(_e);
  _p.set(p[0], p[1], p[2]);
  if (typeof s === 'number') _s.set(s, s, s); else _s.set(s[0], s[1], s[2]);
  _m.compose(_p, _q, _s);
  g.applyMatrix4(_m);
  return g;
}

export function merge(list) {
  const arr = list.filter(Boolean).map(clean);
  if (arr.length === 0) return null;
  if (arr.length === 1) return arr[0];
  return mergeGeometries(arr, false);
}

export const G = {
  box: (w, h, d) => clean(new THREE.BoxGeometry(w, h, d)),
  cyl: (rt, rb, h, seg = 8, open = false) => clean(new THREE.CylinderGeometry(rt, rb, h, seg, 1, open)),
  cone: (r, h, seg = 8) => clean(new THREE.ConeGeometry(r, h, seg)),
  sphere: (r, ws = 10, hs = 8, phiStart, phiLen, thStart, thLen) =>
    clean(new THREE.SphereGeometry(r, ws, hs, phiStart, phiLen, thStart, thLen)),
  capsule: (r, len, cap = 4, rad = 8) => clean(new THREE.CapsuleGeometry(r, len, cap, rad)),
  torus: (r, tube, rs = 6, ts = 12, arc = Math.PI * 2) => clean(new THREE.TorusGeometry(r, tube, rs, ts, arc)),
  lathe: (pts, seg = 12) => clean(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg)),
  oct: (r) => clean(new THREE.OctahedronGeometry(r, 0)),
  ico: (r, d = 0) => clean(new THREE.IcosahedronGeometry(r, d)),
  dodeca: (r) => clean(new THREE.DodecahedronGeometry(r, 0)),
  tetra: (r) => clean(new THREE.TetrahedronGeometry(r, 0)),
  plane: (w, h) => clean(new THREE.PlaneGeometry(w, h)),
  extrude: (shape, depth, bevel = false) =>
    clean(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 1 })),
};

/** 骨頭：中段圓柱 + 兩端關節球 */
export function boneSeg(len, r = 0.04, knob = 1.7) {
  return merge([
    G.cyl(r, r * 0.85, len, 6),
    T(G.sphere(r * knob, 6, 5), [0, len / 2, 0]),
    T(G.sphere(r * knob, 6, 5), [0, -len / 2, 0]),
  ]);
}

/** 頭骨：顱骨 + 下顎 + 眼窩（眼窩另以 eye 材質加入） */
export function skullGeo(s = 1) {
  return merge([
    T(G.sphere(0.16 * s, 10, 8), [0, 0.03 * s, 0], [0, 0, 0], [1, 1.05, 1.1]),
    T(G.box(0.2 * s, 0.08 * s, 0.17 * s), [0, -0.09 * s, 0.04 * s]),
    T(G.box(0.17 * s, 0.04 * s, 0.14 * s), [0, -0.15 * s, 0.05 * s]),
  ]);
}

export function eyePair(s = 1, y = 0.02, z = 0.13, sep = 0.06, r = 0.035) {
  return merge([
    T(G.sphere(r * s, 6, 5), [sep * s, y * s, z * s]),
    T(G.sphere(r * s, 6, 5), [-sep * s, y * s, z * s]),
  ]);
}

/** 肋骨籠 */
export function ribCage(w = 0.22, h = 0.34, n = 4) {
  const arr = [G.cyl(0.035, 0.035, h + 0.05, 6)]; // 脊椎
  arr[0] = T(arr[0], [0, 0, -0.08]);
  for (let i = 0; i < n; i++) {
    const y = h / 2 - 0.04 - i * (h / n);
    const r = w * (1 - Math.abs(i - n * 0.35) * 0.12);
    arr.push(T(G.torus(r, 0.018, 4, 10, Math.PI * 1.55), [0, y, 0.0], [Math.PI / 2, 0, Math.PI * 0.72], [1, 0.75, 1]));
  }
  arr.push(T(G.box(0.04, h * 0.7, 0.03), [0, 0, w * 0.72])); // 胸骨
  return merge(arr);
}

/** 骨盆 */
export function pelvisGeo(s = 1) {
  return merge([
    T(G.torus(0.13 * s, 0.035 * s, 5, 10), [0, 0, 0], [Math.PI / 2, 0, 0], [1, 0.8, 1]),
    T(G.box(0.22 * s, 0.06 * s, 0.08 * s), [0, -0.04 * s, 0]),
  ]);
}

/** 刀刃（彎曲），回傳 Shape 擠出 */
export function curvedBlade(len, width, curve = 0.5, thick = 0.03) {
  const sh = new THREE.Shape();
  sh.moveTo(0, 0);
  sh.quadraticCurveTo(len * 0.5, width * 1.2 + curve * 0.3, len, -curve);
  sh.quadraticCurveTo(len * 0.55, width * 0.2, 0, -width * 0.6);
  sh.lineTo(0, 0);
  const g = G.extrude(sh, thick);
  return T(g, [0, 0, -thick / 2]);
}

export function straightBlade(len, width, thick = 0.03) {
  const sh = new THREE.Shape();
  sh.moveTo(-width / 2, 0);
  sh.lineTo(width / 2, 0);
  sh.lineTo(width * 0.42, len * 0.85);
  sh.lineTo(0, len);
  sh.lineTo(-width * 0.42, len * 0.85);
  sh.lineTo(-width / 2, 0);
  return T(G.extrude(sh, thick), [0, 0, -thick / 2]);
}

/** 羽翼片：多片長菱形羽毛 */
export function featherFan(n, len, spread, w = 0.12) {
  const arr = [];
  for (let i = 0; i < n; i++) {
    const a = -spread / 2 + (spread * i) / Math.max(1, n - 1);
    const l = len * (0.65 + 0.35 * Math.sin((i / Math.max(1, n - 1)) * Math.PI));
    arr.push(T(G.box(w, l, 0.02), [Math.sin(a) * l / 2, -Math.cos(a) * l / 2, 0], [0, 0, a]));
  }
  return merge(arr);
}

/** 骨翼的膜（三角片） */
export function membrane(pts) {
  const g = new THREE.BufferGeometry();
  const pos = [];
  for (let i = 1; i < pts.length - 1; i++) {
    pos.push(...pts[0], ...pts[i], ...pts[i + 1]);
    pos.push(...pts[0], ...pts[i + 1], ...pts[i]); // 雙面
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return clean(g);
}
