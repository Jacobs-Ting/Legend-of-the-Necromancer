// 法陣、預警範圍、光柱、白骨手臂、死神幻影等魔法特效
import * as THREE from 'three';
import { runeCircleTexture } from '../models/Materials.js';
import { G, T, merge, boneSeg, skullGeo, curvedBlade } from '../models/geo.js';

const PI = Math.PI;

const teleVert = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `;
const teleFrag = /* glsl */`
uniform vec3 uColor; uniform float uProg; uniform float uHalf; uniform float uFade;
varying vec2 vUv;
void main(){
  vec2 p = vUv*2.0-1.0;
  float r = length(p);
  if (r > 1.0) discard;
  float ang = abs(atan(p.x, -p.y));
  if (ang > uHalf) discard;
  float edge = smoothstep(0.93, 0.99, r) + (uHalf < 3.1 ? smoothstep(uHalf-0.04, uHalf, ang) : 0.0);
  float fill = step(r, uProg) * 0.32 + 0.12;
  float a = clamp(edge * 0.9 + fill, 0.0, 1.0) * uFade;
  gl_FragColor = vec4(uColor, a);
}`;

export class MagicEffects {
  constructor(scene) {
    this.scene = scene;
    this.active = [];
    this.texPurple = runeCircleTexture('#b060ff');
    this.texRed = runeCircleTexture('#ff3a2a');
    this.texGold = runeCircleTexture('#ffc850');
    this.texBlue = runeCircleTexture('#3a9aff');
    this.texGreen = runeCircleTexture('#30ff8a');
    this.circleGeo = new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2);
    this.beamGeo = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true).translate(0, 0.5, 0);
    this.beamMats = {};
    this.telePool = [];
    // 白骨手臂（亡者之握）
    const hand = merge([
      T(boneSeg(0.7, 0.05), [0, 0.35, 0]),
      T(G.box(0.16, 0.12, 0.08), [0, 0.78, 0]),
      ...[-0.06, -0.02, 0.02, 0.06].map((x, i) => T(G.cone(0.02, 0.22, 4), [x, 0.95, 0.03], [0.4 + i * 0.05, 0, x * 2])),
      T(G.cone(0.025, 0.16, 4), [0.1, 0.84, 0.03], [0.2, 0, -0.8]),
    ]);
    this.handMesh = new THREE.InstancedMesh(hand, new THREE.MeshStandardMaterial({ color: 0xd8d0e8, emissive: 0x4a1a7a, emissiveIntensity: 0.6, roughness: 0.6 }), 260);
    this.handMesh.frustumCulled = false;
    this.handMesh.count = 0;
    scene.add(this.handMesh);
    this.hands = [];
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3();
    this.reaper = null;
  }
  _beamMat(color) {
    const k = String(color);
    if (!this.beamMats[k]) {
      this.beamMats[k] = new THREE.ShaderMaterial({
        vertexShader: `varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
        fragmentShader: `uniform vec3 uColor; uniform float uFade; varying vec2 vUv; void main(){ float a=(1.0-vUv.y)*(1.0-vUv.y)*uFade; gl_FragColor=vec4(uColor*0.9,a*0.5);} `,
        uniforms: { uColor: { value: new THREE.Color(color) }, uFade: { value: 1 } },
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
    }
    return this.beamMats[k];
  }
  /** 地面法陣 */
  circle({ x, z, y = 0.06, radius = 2, duration = 1.5, color = 'purple', spin = 1, fadeIn = 0.2, follow = null }) {
    const tex = color === 'red' ? this.texRed : color === 'gold' ? this.texGold : color === 'blue' ? this.texBlue : color === 'green' ? this.texGreen : this.texPurple;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
    const m = new THREE.Mesh(this.circleGeo, mat);
    m.position.set(x, y, z);
    m.scale.setScalar(radius);
    m.renderOrder = 3;
    this.scene.add(m);
    const e = { kind: 'circle', mesh: m, t: 0, dur: duration, spin, fadeIn, follow, y };
    this.active.push(e);
    return e;
  }
  /** 光柱 */
  beam({ x, z, radius = 0.5, height = 8, duration = 1, color = 0xb060ff, follow = null }) {
    const mat = this._beamMat(color).clone();
    const m = new THREE.Mesh(this.beamGeo, mat);
    m.position.set(x, 0, z);
    m.scale.set(radius, height, radius);
    m.renderOrder = 4;
    this.scene.add(m);
    const e = { kind: 'beam', mesh: m, t: 0, dur: duration, follow };
    this.active.push(e);
    return e;
  }
  /** 預警範圍：圓形（arcDeg=360）或扇形 */
  telegraph({ x, z, yaw = 0, radius = 3, arcDeg = 360, duration = 0.8, color = 0xff3020 }) {
    let e = this.telePool.pop();
    if (!e) {
      const mat = new THREE.ShaderMaterial({
        vertexShader: teleVert, fragmentShader: teleFrag,
        uniforms: { uColor: { value: new THREE.Color() }, uProg: { value: 0 }, uHalf: { value: PI }, uFade: { value: 1 } },
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
      });
      e = { kind: 'tele', mesh: new THREE.Mesh(this.circleGeo, mat), mat };
      e.mesh.renderOrder = 2;
    }
    e.mesh.position.set(x, 0.07, z);
    e.mesh.rotation.set(0, yaw, 0);
    e.mesh.scale.setScalar(radius);
    e.mat.uniforms.uColor.value.set(color);
    e.mat.uniforms.uHalf.value = arcDeg >= 359 ? PI + 0.01 : (arcDeg * PI) / 360;
    e.t = 0; e.dur = duration;
    this.scene.add(e.mesh);
    this.active.push(e);
    return e;
  }
  /** 亡者之握：在區域生成白骨手臂 */
  gripHands(x, z, radius, duration) {
    const n = Math.round(radius * radius * 1.4);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * PI * 2, r = radius * Math.sqrt(Math.random());
      this.hands.push({ x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, t: -Math.random() * 0.3, dur: duration, yaw: Math.random() * PI * 2, s: 0.8 + Math.random() * 0.7, tilt: (Math.random() - 0.5) * 0.6 });
    }
    if (this.hands.length > 250) this.hands.splice(0, this.hands.length - 250);
  }
  /** 死神幻影（無雙技能） */
  getReaper() {
    if (this.reaper) return this.reaper;
    const mat = new THREE.MeshStandardMaterial({ color: 0x1a0a2a, emissive: 0x7a30ff, emissiveIntensity: 1.2, transparent: true, opacity: 0.0, depthWrite: false });
    const boneMat = new THREE.MeshStandardMaterial({ color: 0xeee6ff, emissive: 0x9a60ff, emissiveIntensity: 0.9, transparent: true, opacity: 0.0, depthWrite: false });
    const g = new THREE.Group();
    // 斗篷
    g.add(new THREE.Mesh(G.lathe([[0.0, 4.2], [1.0, 4.0], [1.3, 3.0], [1.8, 1.0], [2.4, -0.4], [0, -0.4]], 14), mat));
    const hood = new THREE.Mesh(T(G.sphere(0.9, 12, 10, 0, PI * 2, 0, PI * 0.6), [0, 4.3, -0.1], [-0.3, 0, 0], [1, 1.3, 1.2]), mat);
    g.add(hood);
    g.add(new THREE.Mesh(T(skullGeo(4), [0, 4.25, 0.25]), boneMat));
    const eyes = new THREE.Mesh(merge([T(G.sphere(0.12, 6, 5), [0.25, 4.35, 0.75]), T(G.sphere(0.12, 6, 5), [-0.25, 4.35, 0.75])]), new THREE.MeshBasicMaterial({ color: 0xff60ff, transparent: true, opacity: 0 }));
    g.add(eyes);
    // 手臂與巨鐮
    const arm = new THREE.Group();
    arm.position.set(-1.2, 3.4, 0.2);
    arm.add(new THREE.Mesh(T(boneSeg(1.8, 0.12), [0, -0.9, 0]), boneMat));
    const scythe = new THREE.Group();
    scythe.position.set(0, -1.9, 0);
    scythe.add(new THREE.Mesh(T(G.cyl(0.1, 0.1, 7, 6), [0, 0.5, 0]), boneMat));
    scythe.add(new THREE.Mesh(T(curvedBlade(4.5, 0.9, 1.6, 0.12), [0, 3.9, 0], [0, -PI / 2, 0]), boneMat));
    arm.add(scythe);
    g.add(arm);
    g.userData = { arm, scythe, mats: [mat, boneMat, eyes.material] };
    g.visible = false;
    this.scene.add(g);
    this.reaper = g;
    return g;
  }
  update(dt) {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const e = this.active[i];
      e.t += dt;
      const k = e.t / e.dur;
      if (k >= 1) {
        this.scene.remove(e.mesh);
        this.active.splice(i, 1);
        if (e.kind === 'tele') this.telePool.push(e);
        else e.mesh.material.dispose();
        continue;
      }
      if (e.follow) { e.mesh.position.x = e.follow.x; e.mesh.position.z = e.follow.z; }
      if (e.kind === 'circle') {
        const a = Math.min(1, e.t / e.fadeIn) * (k > 0.75 ? (1 - k) / 0.25 : 1);
        e.mesh.material.opacity = a * 0.8;
        e.mesh.rotation.y += dt * e.spin;
      } else if (e.kind === 'beam') {
        e.mesh.material.uniforms.uFade.value = k < 0.2 ? k / 0.2 : 1 - (k - 0.2) / 0.8;
      } else if (e.kind === 'tele') {
        e.mat.uniforms.uProg.value = k;
        e.mat.uniforms.uFade.value = k > 0.92 ? 1.6 : 1;
      }
    }
    // 白骨手臂
    let n = 0;
    for (let i = 0; i < this.hands.length; i++) {
      const h = this.hands[i];
      h.t += dt;
      if (h.t > h.dur) continue;
      this.hands[n++] = h;
      const rise = h.t < 0 ? 0 : Math.min(1, h.t / 0.25) * (h.t > h.dur - 0.3 ? (h.dur - h.t) / 0.3 : 1);
      const grab = Math.sin(h.t * 6 + h.yaw) * 0.15;
      this._e.set(h.tilt + grab, h.yaw, 0);
      this._q.setFromEuler(this._e);
      this._p.set(h.x, -1.1 * h.s + rise * 1.1 * h.s, h.z);
      this._s.set(h.s, h.s, h.s);
      this._m.compose(this._p, this._q, this._s);
      this.handMesh.setMatrixAt(n - 1, this._m);
    }
    this.hands.length = n;
    this.handMesh.count = n;
    this.handMesh.instanceMatrix.needsUpdate = true;
  }
  clear() {
    for (const e of this.active) { this.scene.remove(e.mesh); if (e.kind === 'tele') this.telePool.push(e); }
    this.active.length = 0;
    this.hands.length = 0;
    this.handMesh.count = 0;
    if (this.reaper) this.reaper.visible = false;
  }
}
