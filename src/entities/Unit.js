// 單位基底：敵人、召喚魔物、Boss 共用的狀態、物理與動畫參數
import * as THREE from 'three';

let _id = 1;

export class Unit {
  constructor() {
    this.id = _id++;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3(); // 擊退速度
    this.move = new THREE.Vector3(); // AI 期望移動
    this.matrix = new THREE.Matrix4();
    this.active = false;
  }
  /** 依魔物資料初始化 */
  init(type, data, faction, opts = {}) {
    this.type = type;
    this.data = data;
    this.model = data.model;
    this.faction = faction; // 'enemy' | 'friendly'
    this.active = true;
    this.alive = true;
    this.dying = false;
    this.deathT = 0;
    this.radius = data.radius * (opts.scale ? opts.scale / data.scale : 1);
    this.scale = opts.scale ?? data.scale;
    this.maxHp = opts.hp ?? data.hp;
    this.hp = this.maxHp;
    this.atk = opts.atk ?? data.atk;
    this.speed = opts.speed ?? data.speed;
    this.level = opts.level ?? 1;
    this.pos.set(opts.x ?? 0, 0, opts.z ?? 0);
    this.vel.set(0, 0, 0);
    this.move.set(0, 0, 0);
    this.y = 0;
    this.vy = 0;
    this.fly = data.flying || 0;
    this.immobile = !!data.immobile;
    this.yaw = opts.yaw ?? Math.random() * Math.PI * 2;
    this.anim = 'spawn';
    this.t = 0;
    this.at = 0;
    this.time = 0;
    this.phase = Math.random() * 6;
    this.curSpeed = 0;
    this.speedVal = 0;
    this.seed = Math.random() * 10;
    this.flash = 0;
    this.state = 'spawn';
    this.stateT = 0;
    this.attackCd = 0.5 + Math.random();
    this.skillCd = 2 + Math.random() * 3;
    this.target = null;
    this.rootT = 0; // 亡者之握束縛
    this.slowT = 0;
    this.gripT = 0;
    this.curseT = 0;
    this.poisonT = 0;
    this.tauntT = 0;
    // 寶石流派／永夜模式狀態
    this.hexBleedT = 0; this.hexSlowT = 0; this.hexStacks = 0; this.hexTick = 0;
    this.affixes = null; this.affixRaged = false; this.resonant = false;
    this.invuln = false; this.hpFloor = 0; this.hpMin = 0; this.maxHitFrac = 0; this.hateAura = null; this.y = this.y || 0;
    this.frenzy = 0; this.frenzyT = 0; this.frenzyAspd = 0; this.berserkT = 0; this.boneArmorT = 0; this.boneArmorK = 1; this.erosion = 0;
    this.tauntBy = null;
    this.buffT = 0;
    this.isBoss = !!opts.boss;
    this.isElite = !!opts.elite;
    this.superArmor = this.isBoss || this.isElite;
    this.aiTick = Math.floor(Math.random() * 6);
    this.hitDone = false;
    this.slot = Math.random() * Math.PI * 2;
    this.lastHitBy = null;
    this.color = new THREE.Color(1, 1, 1);
    this.lowDetail = false;
    this.skillIdx = 0;
    this.pending = null;
    return this;
  }
  setAnim(a) {
    if (this.anim !== a) { this.anim = a; this.t = 0; this.at = 0; }
  }
  setState(s) { this.state = s; this.stateT = 0; this.hitDone = false; }
  dist2To(o) { const dx = o.pos.x - this.pos.x, dz = o.pos.z - this.pos.z; return dx * dx + dz * dz; }
  faceTo(x, z, dt, rate = 10) {
    const want = Math.atan2(x - this.pos.x, z - this.pos.z);
    let d = want - this.yaw;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    this.yaw += d * Math.min(1, dt * rate);
  }
  /** 共用物理：擊退衰減、擊飛、浮空 */
  physics(dt, collision) {
    if (this.immobile) { this.vel.x = this.vel.z = 0; this.move.set(0, 0, 0); this.vy = 0; this.y = 0; return; }
    this.pos.x += (this.move.x + this.vel.x) * dt;
    this.pos.z += (this.move.z + this.vel.z) * dt;
    const damp = Math.exp(-dt * (this.y > 0.05 ? 1.5 : 7));
    this.vel.x *= damp; this.vel.z *= damp;
    if (this.y > 0 || this.vy !== 0) {
      this.vy -= 22 * dt;
      this.y += this.vy * dt;
      if (this.y <= 0) { this.y = 0; this.vy = 0; }
    }
    if (!this.fly || this.faction === 'enemy') collision.resolve(this.pos, this.radius);
    else collision.resolve(this.pos, 0.1);
  }
  updateMatrix(rootQuat, tmpPos, tmpScale) {
    tmpPos.set(this.pos.x, this.y + (this.fly ? this.fly + Math.sin(this.time * 1.5 + this.seed) * 0.3 : 0), this.pos.z);
    rootQuat.setFromAxisAngle(_up, this.yaw);
    tmpScale.setScalar(this.scale);
    this.matrix.compose(tmpPos, rootQuat, tmpScale);
  }
}
const _up = new THREE.Vector3(0, 1, 0);
