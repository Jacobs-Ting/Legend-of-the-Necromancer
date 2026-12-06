// 斬擊特效：扇形斬擊弧光、武器揮舞軌跡、衝擊波環
import * as THREE from 'three';

const arcVert = /* glsl */`
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const arcFrag = /* glsl */`
uniform vec3 uColor; uniform float uProg; uniform float uFade; uniform float uMode; uniform float uGain;
varying vec2 vUv;
void main(){
  float a = vUv.x; float r = vUv.y;
  float alpha;
  if (uMode < 0.5) {
    // 弧形掃過：前緣亮、後段漸隱
    float head = uProg;
    float tail = head - 0.75;
    alpha = smoothstep(tail, head, a) * step(a, head);
  } else {
    alpha = 1.0; // 環狀衝擊波
  }
  float radial = pow(r, 3.0) * smoothstep(1.0, 0.9, r) * 0.9 + pow(r, 12.0) * 0.6;
  alpha *= radial * uFade * uGain;
  vec3 col = mix(uColor, vec3(1.0), pow(r, 14.0) * 0.6);
  gl_FragColor = vec4(col * 1.15, alpha);
}`;

function arcGeometry(arcDeg, inner = 0.4, segs = 40) {
  const g = new THREE.BufferGeometry();
  const pos = [], uv = [], idx = [];
  const arc = (arcDeg * Math.PI) / 180;
  for (let i = 0; i <= segs; i++) {
    const f = i / segs;
    const a = -arc / 2 + arc * f; // 以 +Z 為中心
    for (let j = 0; j <= 1; j++) {
      const r = j ? 1 : inner;
      pos.push(Math.sin(a) * r, 0, Math.cos(a) * r);
      uv.push(f, j ? 1 : 0);
    }
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    idx.push(a, c, b, b, c, d);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

export class SlashEffects {
  constructor(scene) {
    this.scene = scene;
    this.geos = { 120: arcGeometry(120), 150: arcGeometry(150), 200: arcGeometry(200), 360: arcGeometry(360, 0.4, 64), ring: arcGeometry(360, 0.88, 64) };
    this.pool = [];
    this.active = [];
  }
  _get(key) {
    let o = this.pool.find((p) => p.key === key);
    if (o) this.pool.splice(this.pool.indexOf(o), 1);
    else {
      const mat = new THREE.ShaderMaterial({
        vertexShader: arcVert, fragmentShader: arcFrag,
        uniforms: { uColor: { value: new THREE.Color() }, uProg: { value: 0 }, uFade: { value: 1 }, uMode: { value: 0 }, uGain: { value: 1 } },
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.geos[key], mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 5;
      o = { key, mesh, mat };
    }
    this.scene.add(o.mesh);
    return o;
  }
  /**
   * 弧形斬擊
   * o: {x,y,z,yaw, radius, arc:120|150|200|360, color, duration, tilt, flip, vx,vz, ring, grow}
   */
  spawn(o) {
    const key = o.ring ? 'ring' : (o.arc >= 300 ? 360 : o.arc >= 180 ? 200 : o.arc >= 140 ? 150 : 120);
    const e = this._get(key);
    e.mesh.position.set(o.x, o.y ?? 1, o.z);
    e.mesh.rotation.set(o.tilt ?? 0, o.yaw ?? 0, 0, 'YXZ');
    e.mesh.scale.set(o.flip ? -o.radius : o.radius, 1, o.radius);
    e.mat.uniforms.uColor.value.set(o.color ?? 0xb060ff);
    e.mat.uniforms.uMode.value = o.ring ? 1 : 0;
    e.mat.uniforms.uGain.value = o.gain ?? (key === 360 ? 0.55 : key === 200 ? 0.8 : 1);
    e.t = 0;
    e.dur = o.duration ?? 0.25;
    e.vx = o.vx || 0; e.vz = o.vz || 0;
    e.grow = o.grow || 0;
    e.r0 = o.radius;
    e.flip = o.flip;
    e.ring = !!o.ring;
    this.active.push(e);
    return e;
  }
  update(dt) {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const e = this.active[i];
      e.t += dt;
      const k = e.t / e.dur;
      if (k >= 1) {
        this.scene.remove(e.mesh);
        this.active.splice(i, 1);
        this.pool.push(e);
        continue;
      }
      if (e.ring) {
        e.mat.uniforms.uFade.value = 1 - k;
        const r = e.r0 + e.grow * k;
        e.mesh.scale.set(r, 1, r);
      } else {
        e.mat.uniforms.uProg.value = Math.min(1.0, k * 2.2) + Math.max(0, k * 2.2 - 1) * 0.8;
        e.mat.uniforms.uFade.value = k < 0.5 ? 1 : 1 - (k - 0.5) * 2;
        if (e.grow) { const r = e.r0 + e.grow * k; e.mesh.scale.set(e.flip ? -r : r, 1, r); }
      }
      e.mesh.position.x += e.vx * dt;
      e.mesh.position.z += e.vz * dt;
    }
  }
  clear() {
    for (const e of this.active) { this.scene.remove(e.mesh); this.pool.push(e); }
    this.active.length = 0;
  }
}

/** 武器揮舞軌跡（彩帶） */
export class WeaponTrail {
  constructor(scene, segments = 16) {
    this.n = segments;
    this.tips = Array.from({ length: segments }, () => new THREE.Vector3());
    this.bases = Array.from({ length: segments }, () => new THREE.Vector3());
    this.count = 0;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(segments * 2 * 3);
    this.alpha = new Float32Array(segments * 2);
    const idx = [];
    for (let i = 0; i < segments - 1; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    g.setIndex(idx);
    this.posAttr = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.alphaAttr = new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.posAttr);
    g.setAttribute('aAlpha', this.alphaAttr);
    this.mat = new THREE.ShaderMaterial({
      vertexShader: `attribute float aAlpha; varying float vA; void main(){ vA=aAlpha; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
      fragmentShader: `uniform vec3 uColor; uniform float uOn; varying float vA; void main(){ gl_FragColor=vec4(mix(uColor,vec3(1.0),vA*vA*0.3), vA*vA*uOn*0.75); }`,
      uniforms: { uColor: { value: new THREE.Color(0xb060ff) }, uOn: { value: 0 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    scene.add(this.mesh);
    this.on = 0;
  }
  setColor(c) { this.mat.uniforms.uColor.value.set(c); }
  push(tip, base, active) {
    for (let i = this.n - 1; i > 0; i--) { this.tips[i].copy(this.tips[i - 1]); this.bases[i].copy(this.bases[i - 1]); }
    this.tips[0].copy(tip); this.bases[0].copy(base);
    this.count = Math.min(this.n, this.count + 1);
    this.on += ((active ? 1 : 0) - this.on) * (active ? 0.6 : 0.25);
    for (let i = 0; i < this.n; i++) {
      const t = this.tips[Math.min(i, this.count - 1)], b = this.bases[Math.min(i, this.count - 1)];
      this.pos.set([t.x, t.y, t.z], i * 6);
      this.pos.set([b.x, b.y, b.z], i * 6 + 3);
      const a = 1 - i / (this.n - 1);
      this.alpha[i * 2] = a; this.alpha[i * 2 + 1] = a * 0.15;
    }
    this.mat.uniforms.uOn.value = this.on;
    this.posAttr.needsUpdate = true; this.alphaAttr.needsUpdate = true;
  }
}
