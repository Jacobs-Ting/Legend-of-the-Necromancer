// 單位批次渲染：每種魔物 × 陣營一組 InstancedMesh；視錐剔除、距離 LOD、陣營地面標記
import * as THREE from 'three';
import { RigInstancer } from './Rig.js';
import { MonsterFactory } from './MonsterFactory.js';
import { factionMaterials } from './Materials.js';

const _frustum = new THREE.Frustum();
const _pm = new THREE.Matrix4();
const _sphere = new THREE.Sphere();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _st = { anim: 'idle', t: 0, at: 0, time: 0, phase: 0, speed: 0, seed: 0 };
const BIG = ['skeleton', 'hound', 'ghoul', 'plagueDoctor', 'gargoyle', 'lavaFiend', 'crystalSpider', 'bloodArbalest', 'imperialGuard', 'cyberHound', 'synthSoldier', 'reaperDrone', 'soulHusk', 'spiderMine', 'phaseStalker'];

export class UnitRenderer {
  constructor(scene, { shadows = false } = {}) {
    this.scene = scene;
    this.shadows = shadows;
    this.instancers = new Map();
    this.frame = 0;
    this.visibleCount = 0;
    // 陣營地面標記
    const ringGeo = new THREE.RingGeometry(0.78, 1, 24).rotateX(-Math.PI / 2);
    const mk = (color, op) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending });
    this.rings = {
      friendly: new THREE.InstancedMesh(ringGeo, mk(0xa050ff, 0.75), 64),
      enemy: new THREE.InstancedMesh(ringGeo, mk(0xc01810, 0.35), 300),
      boss: new THREE.InstancedMesh(ringGeo, mk(0xff3010, 0.8), 8),
    };
    for (const r of Object.values(this.rings)) { r.frustumCulled = false; r.count = 0; r.renderOrder = 1; scene.add(r); }
    this.ringN = { friendly: 0, enemy: 0, boss: 0 };
  }
  _inst(model, faction) {
    const key = model + '|' + faction;
    let i = this.instancers.get(key);
    if (!i) {
      const def = MonsterFactory.get(model);
      const cap = faction === 'enemy' ? (BIG.includes(model) ? 260 : 24) : 48;
      i = new RigInstancer(def, factionMaterials(faction), cap, this.scene, { castShadow: this.shadows });
      this.instancers.set(key, i);
    }
    return i;
  }
  /** 預先建立常用批次，避免戰鬥中編譯著色器造成卡頓 */
  warm(models, factions = ['enemy', 'friendly']) {
    for (const m of models) for (const f of factions) this._inst(m, f);
  }
  render(units, camera, time) {
    this.frame++;
    _pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    _frustum.setFromProjectionMatrix(_pm);
    for (const i of this.instancers.values()) i.begin();
    this.ringN.friendly = this.ringN.enemy = this.ringN.boss = 0;
    let vis = 0;
    const cx = camera.position.x, cz = camera.position.z;
    for (let k = 0; k < units.length; k++) {
      const u = units[k];
      if (!u.active) continue;
      _sphere.center.set(u.pos.x, u.y + 1 + u.fly, u.pos.z);
      _sphere.radius = 2.2 * u.scale;
      if (!_frustum.intersectsSphere(_sphere)) continue;
      vis++;
      const inst = this._inst(u.model, u.renderFaction || u.faction);
      const def = inst.def;
      if (!u.pose || u.pose.n !== def.joints.length) u.pose = def.createPose();
      const dx = u.pos.x - cx, dz = u.pos.z - cz;
      const far = dx * dx + dz * dz > 55 * 55;
      // 遠距離 LOD：隔幀更新姿勢、隱藏細節部件
      if (!far || (this.frame + u.id) % 2 === 0 || u.anim === 'death') {
        _st.anim = u.anim; _st.t = u.t; _st.at = u.at; _st.time = time; _st.phase = u.phase; _st.speed = u.curSpeed; _st.seed = u.seed;
        u.pose.reset();
        def.animator(u.pose, def, _st);
      }
      u.updateMatrix(_q, _p, _s);
      // 受擊閃光與狀態色調
      const f = u.flash;
      if (f > 0) u.color.setRGB(1 + f * 4, 1 + f * 3.5, 1 + f * 3.5);
      else if (u.gripT > 0) u.color.setRGB(1.1, 0.8, 1.5);
      else if (u.poisonT > 0) u.color.setRGB(0.7, 1.3, 0.6);
      else if (u.buffT > 0) u.color.setRGB(1.3, 1.0, 1.6);
      else if (u.isElite && u.faction === 'enemy') u.color.setRGB(1.35, 0.85, 0.85);
      else u.color.setRGB(1, 1, 1);
      inst.push(u.matrix, u.pose, u.color, far);
      // 地面標記
      if (!u.dying) {
        const ringKey = u.faction === 'friendly' ? 'friendly' : (u.isBoss ? 'boss' : 'enemy');
        const ring = this.rings[ringKey];
        const n = this.ringN[ringKey];
        if (n < ring.count + 1000 && n < ring.instanceMatrix.count) {
          const rr = u.radius * 1.6 + 0.2;
          _p.set(u.pos.x, 0.04, u.pos.z);
          _s.set(rr, 1, rr);
          _m.compose(_p, _q.identity(), _s);
          ring.setMatrixAt(n, _m);
          this.ringN[ringKey]++;
        }
      }
    }
    for (const i of this.instancers.values()) i.end();
    for (const [k, r] of Object.entries(this.rings)) { r.count = this.ringN[k]; r.instanceMatrix.needsUpdate = true; }
    this.visibleCount = vis;
  }
  dispose() {
    for (const i of this.instancers.values()) i.dispose(this.scene);
    this.instancers.clear();
    for (const r of Object.values(this.rings)) { this.scene.remove(r); r.dispose(); }
  }
}
