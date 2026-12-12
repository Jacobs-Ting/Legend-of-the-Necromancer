// 程序化骨架（Rig）：以關節階層 + 合併部件描述模型。
// 同一份定義可輸出：(1) 一般 Object3D 階層（主角、圖鑑展示） (2) InstancedMesh 批次（大量敵人/友軍）
import * as THREE from 'three';
import { merge } from './geo.js';

export class RigDef {
  constructor(name) {
    this.name = name;
    this.joints = []; // {name, parent, pos:[x,y,z]}
    this.index = {};
    this.parts = []; // {joint, mat, geo, detail}
    this.batches = null;
    this.animator = null;
    this.radius = 1;
    this.height = 2;
  }
  joint(name, parent, pos) {
    this.index[name] = this.joints.length;
    this.joints.push({ name, parent: parent == null ? -1 : this.index[parent], pos: pos.slice() });
    return this;
  }
  add(joint, mat, geo, detail = false) {
    if (!geo) return this;
    this.parts.push({ joint: this.index[joint], mat, geo, detail });
    return this;
  }
  /** 依 (關節, 材質, 細節) 合併幾何 */
  finalize() {
    const map = new Map();
    for (const p of this.parts) {
      const key = `${p.joint}|${p.mat}|${p.detail ? 1 : 0}`;
      if (!map.has(key)) map.set(key, { joint: p.joint, mat: p.mat, detail: p.detail, geos: [] });
      map.get(key).geos.push(p.geo);
    }
    this.batches = [...map.values()].map((b) => ({ joint: b.joint, mat: b.mat, detail: b.detail, geometry: merge(b.geos) }));
    for (const b of this.batches) b.geometry.computeBoundingSphere();
    this.parts = null;
    return this;
  }
  createPose() {
    return new Pose(this.joints.length);
  }
  /** 建立一般 Object3D 階層 */
  buildGroup(materials, { castShadow = true } = {}) {
    const root = new THREE.Group();
    const objs = this.joints.map((j) => {
      const o = new THREE.Group();
      o.position.fromArray(j.pos);
      return o;
    });
    this.joints.forEach((j, i) => (j.parent < 0 ? root : objs[j.parent]).add(objs[i]));
    for (const b of this.batches) {
      const m = new THREE.Mesh(b.geometry, materials[b.mat] || materials.bone);
      m.castShadow = castShadow;
      m.userData.mat = b.mat;
      objs[b.joint].add(m);
    }
    return { root, joints: objs };
  }
  /** 套用姿勢到 Object3D 階層 */
  applyPose(joints, pose) {
    for (let i = 0; i < joints.length; i++) {
      const o = joints[i];
      const jp = this.joints[i].pos;
      o.position.set(jp[0] + pose.off[i * 3], jp[1] + pose.off[i * 3 + 1], jp[2] + pose.off[i * 3 + 2]);
      o.rotation.set(pose.rot[i * 3], pose.rot[i * 3 + 1], pose.rot[i * 3 + 2]);
      const s = pose.scl[i];
      o.scale.set(s, s, s);
    }
  }
}

export class Pose {
  constructor(n) {
    this.n = n;
    this.rot = new Float32Array(n * 3);
    this.off = new Float32Array(n * 3);
    this.scl = new Float32Array(n).fill(1);
  }
  reset() {
    this.rot.fill(0);
    this.off.fill(0);
    this.scl.fill(1);
  }
  r(i, x, y = 0, z = 0) {
    this.rot[i * 3] += x; this.rot[i * 3 + 1] += y; this.rot[i * 3 + 2] += z;
  }
  o(i, x, y, z) {
    this.off[i * 3] += x; this.off[i * 3 + 1] += y; this.off[i * 3 + 2] += z;
  }
  s(i, v) { this.scl[i] *= v; }
}

const _local = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const _sv = new THREE.Vector3();
const _zero = new THREE.Matrix4().makeScale(0, 0, 0);
const _white = new THREE.Color(1, 1, 1);

/** 某一種 Rig 的 InstancedMesh 批次渲染器 */
export class RigInstancer {
  constructor(def, materials, capacity, scene, { castShadow = false } = {}) {
    this.def = def;
    this.capacity = capacity;
    this.count = 0;
    this.meshes = def.batches.map((b) => {
      const mesh = new THREE.InstancedMesh(b.geometry, materials[b.mat] || materials.bone, capacity);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false; // 以實體為單位做視錐剔除
      mesh.castShadow = castShadow;
      mesh.count = 0;
      for (let i = 0; i < capacity; i++) mesh.setColorAt(i, _white);
      mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      scene.add(mesh);
      return mesh;
    });
    this.world = Array.from({ length: def.joints.length }, () => new THREE.Matrix4());
  }
  begin() {
    this.count = 0;
  }
  /** 加入一個實體 */
  push(rootMatrix, pose, color, lowDetail = false) {
    if (this.count >= this.capacity) return;
    const def = this.def;
    const J = def.joints;
    for (let i = 0; i < J.length; i++) {
      const jp = J[i].pos;
      _v.set(jp[0] + pose.off[i * 3], jp[1] + pose.off[i * 3 + 1], jp[2] + pose.off[i * 3 + 2]);
      _e.set(pose.rot[i * 3], pose.rot[i * 3 + 1], pose.rot[i * 3 + 2]);
      _q.setFromEuler(_e);
      const s = pose.scl[i];
      _sv.set(s, s, s);
      _local.compose(_v, _q, _sv);
      const parent = J[i].parent;
      this.world[i].multiplyMatrices(parent < 0 ? rootMatrix : this.world[parent], _local);
    }
    const idx = this.count++;
    const batches = def.batches;
    for (let b = 0; b < batches.length; b++) {
      const mesh = this.meshes[b];
      if (lowDetail && batches[b].detail) mesh.setMatrixAt(idx, _zero);
      else mesh.setMatrixAt(idx, this.world[batches[b].joint]);
      mesh.setColorAt(idx, color || _white);
    }
  }
  end() {
    for (const m of this.meshes) {
      m.count = this.count;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }
  dispose(scene) {
    for (const m of this.meshes) {
      scene.remove(m);
      m.dispose();
    }
  }
}
