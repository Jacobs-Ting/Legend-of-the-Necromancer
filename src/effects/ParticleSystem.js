// GPU Points 粒子池 + 骨骼碎片（InstancedMesh 物理）
import * as THREE from 'three';
import { softDotTexture } from '../models/Materials.js';
import { G, T, merge } from '../models/geo.js';

const vert = /* glsl */`
attribute float aSize;
attribute float aAlpha;
attribute vec3 aColor;
varying float vAlpha;
varying vec3 vColor;
uniform float uScale;
void main() {
  vAlpha = aAlpha;
  vColor = aColor;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * uScale / max(0.1, -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const frag = /* glsl */`
uniform sampler2D uTex;
varying float vAlpha;
varying vec3 vColor;
void main() {
  vec4 t = texture2D(uTex, gl_PointCoord);
  gl_FragColor = vec4(vColor * t.rgb, t.a * vAlpha);
}`;

const _c = new THREE.Color();

export class ParticleSystem {
  constructor(scene, capacity = 5000) {
    this.cap = capacity;
    this.limit = capacity;
    this.n = 0;
    const N = capacity;
    this.p = new Float32Array(N * 3);
    this.v = new Float32Array(N * 3);
    this.col = new Float32Array(N * 3);
    this.size = new Float32Array(N);
    this.alpha = new Float32Array(N);
    this.life = new Float32Array(N);
    this.maxLife = new Float32Array(N);
    this.s0 = new Float32Array(N);
    this.s1 = new Float32Array(N);
    this.grav = new Float32Array(N);
    this.drag = new Float32Array(N);
    const g = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage);
    this.colAttr = new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage);
    this.sizeAttr = new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage);
    this.alphaAttr = new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.posAttr);
    g.setAttribute('aColor', this.colAttr);
    g.setAttribute('aSize', this.sizeAttr);
    g.setAttribute('aAlpha', this.alphaAttr);
    g.setDrawRange(0, 0);
    this.mat = new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag,
      uniforms: { uTex: { value: softDotTexture() }, uScale: { value: 400 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 10;
    scene.add(this.points);
  }
  setViewportHeight(h) { this.mat.uniforms.uScale.value = h * 0.6; }
  /**
   * 發射粒子
   * o: {x,y,z, count, speed, spread(水平擴散), up(向上速度), color, size, size1, life, gravity, drag, radius, dir:[x,y,z]}
   */
  emit(o) {
    const count = o.count ?? 1;
    _c.set(o.color ?? 0xb060ff);
    for (let k = 0; k < count; k++) {
      if (this.n >= this.limit) return;
      const i = this.n++;
      const a = Math.random() * Math.PI * 2;
      const rad = (o.radius ?? 0) * Math.sqrt(Math.random());
      this.p[i * 3] = o.x + Math.cos(a) * rad;
      this.p[i * 3 + 1] = o.y + (o.yJitter ? (Math.random() - 0.5) * o.yJitter : 0);
      this.p[i * 3 + 2] = o.z + Math.sin(a) * rad;
      const sp = (o.speed ?? 2) * (0.4 + Math.random() * 0.6);
      const b = Math.random() * Math.PI * 2;
      const spread = o.spread ?? 1;
      let vx = Math.cos(b) * sp * spread, vz = Math.sin(b) * sp * spread;
      let vy = (o.up ?? 1) * (0.5 + Math.random() * 0.8) + (Math.random() - 0.5) * sp * (o.vSpread ?? 0.5);
      if (o.dir) { vx += o.dir[0]; vy += o.dir[1]; vz += o.dir[2]; }
      if (o.inward) { vx = -Math.cos(a) * o.inward; vz = -Math.sin(a) * o.inward; }
      this.v[i * 3] = vx; this.v[i * 3 + 1] = vy; this.v[i * 3 + 2] = vz;
      const j = o.colorJitter ?? 0.15;
      this.col[i * 3] = _c.r * (1 - j + Math.random() * j * 2);
      this.col[i * 3 + 1] = _c.g * (1 - j + Math.random() * j * 2);
      this.col[i * 3 + 2] = _c.b * (1 - j + Math.random() * j * 2);
      const life = (o.life ?? 0.8) * (0.6 + Math.random() * 0.6);
      this.life[i] = life; this.maxLife[i] = life;
      this.s0[i] = o.size ?? 0.5; this.s1[i] = o.size1 ?? 0;
      this.grav[i] = o.gravity ?? 0;
      this.drag[i] = o.drag ?? 1.5;
      this.alpha[i] = 1;
      this.size[i] = this.s0[i];
    }
  }
  update(dt) {
    let n = this.n;
    for (let i = 0; i < n; i++) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        n--;
        this._copy(n, i);
        i--;
        continue;
      }
      const d = Math.exp(-this.drag[i] * dt);
      this.v[i * 3] *= d; this.v[i * 3 + 1] = this.v[i * 3 + 1] * d - this.grav[i] * dt; this.v[i * 3 + 2] *= d;
      this.p[i * 3] += this.v[i * 3] * dt;
      this.p[i * 3 + 1] += this.v[i * 3 + 1] * dt;
      this.p[i * 3 + 2] += this.v[i * 3 + 2] * dt;
      const k = this.life[i] / this.maxLife[i];
      this.size[i] = this.s1[i] + (this.s0[i] - this.s1[i]) * k;
      this.alpha[i] = Math.min(1, k * 2.2);
    }
    this.n = n;
    const g = this.points.geometry;
    g.setDrawRange(0, n);
    this.posAttr.needsUpdate = true; this.colAttr.needsUpdate = true;
    this.sizeAttr.needsUpdate = true; this.alphaAttr.needsUpdate = true;
    this.posAttr.clearUpdateRanges(); this.posAttr.addUpdateRange(0, n * 3);
    this.colAttr.clearUpdateRanges(); this.colAttr.addUpdateRange(0, n * 3);
    this.sizeAttr.clearUpdateRanges(); this.sizeAttr.addUpdateRange(0, n);
    this.alphaAttr.clearUpdateRanges(); this.alphaAttr.addUpdateRange(0, n);
  }
  _copy(from, to) {
    for (let k = 0; k < 3; k++) {
      this.p[to * 3 + k] = this.p[from * 3 + k];
      this.v[to * 3 + k] = this.v[from * 3 + k];
      this.col[to * 3 + k] = this.col[from * 3 + k];
    }
    this.size[to] = this.size[from]; this.alpha[to] = this.alpha[from];
    this.life[to] = this.life[from]; this.maxLife[to] = this.maxLife[from];
    this.s0[to] = this.s0[from]; this.s1[to] = this.s1[from];
    this.grav[to] = this.grav[from]; this.drag[to] = this.drag[from];
  }
  clear() { this.n = 0; }
  dispose(scene) { scene.remove(this.points); this.points.geometry.dispose(); this.mat.dispose(); }
}

/** 魔物死亡後的骨骼散落（InstancedMesh 物理碎片） */
export class BoneShards {
  constructor(scene, capacity = 700, material) {
    this.cap = capacity;
    const geo = merge([G.capsule(0.035, 0.22, 2, 5), T(G.sphere(0.05, 5, 4), [0, 0.13, 0]), T(G.sphere(0.05, 5, 4), [0, -0.13, 0])]);
    this.mesh = new THREE.InstancedMesh(geo, material, capacity);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    scene.add(this.mesh);
    this.items = [];
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3();
  }
  burst(x, y, z, count, scale = 1, force = 1) {
    for (let i = 0; i < count; i++) {
      if (this.items.length >= this.cap) this.items.shift();
      const a = Math.random() * Math.PI * 2;
      const sp = (1.5 + Math.random() * 3.5) * force;
      this.items.push({
        x, y: y + Math.random() * 0.8 * scale, z,
        vx: Math.cos(a) * sp, vy: 2 + Math.random() * 4 * force, vz: Math.sin(a) * sp,
        rx: Math.random() * 6, ry: Math.random() * 6, rz: Math.random() * 6,
        wx: (Math.random() - 0.5) * 14, wz: (Math.random() - 0.5) * 14,
        s: scale * (0.6 + Math.random() * 0.8), life: 2.4 + Math.random(),
      });
    }
  }
  update(dt) {
    const its = this.items;
    let n = 0;
    for (let i = 0; i < its.length; i++) {
      const b = its[i];
      b.life -= dt;
      if (b.life <= 0) continue;
      b.vy -= 18 * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (b.y < 0.05) { b.y = 0.05; b.vy *= -0.3; b.vx *= 0.6; b.vz *= 0.6; b.wx *= 0.5; b.wz *= 0.5; }
      b.rx += b.wx * dt; b.rz += b.wz * dt;
      const s = b.s * Math.min(1, b.life * 1.5);
      this._e.set(b.rx, b.ry, b.rz);
      this._q.setFromEuler(this._e);
      this._p.set(b.x, b.y, b.z);
      this._s.set(s, s, s);
      this._m.compose(this._p, this._q, this._s);
      this.mesh.setMatrixAt(n, this._m);
      its[n++] = b;
    }
    its.length = n;
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  clear() { this.items.length = 0; this.mesh.count = 0; }
}
