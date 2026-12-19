// 第八章 Boss：收割巨像（六足步行的靈魂石信標，無法收伏）
// 機腳踐踏（近身範圍）、收割光束（橫掃的直線光束）、飛彈齊射（標記區域落彈）；
// 60% 起每隔一段時間展開「量子場」——範圍內的一切持續被抽取靈魂，巨像同時回復，必須離開範圍；
// 50% 放出增援、25% 過載（攻擊更頻繁）。
import * as THREE from 'three';
import { Boss } from './Boss.js';

const _arr = [];

export class HarvesterBoss extends Boss {
  init(type, data, opts = {}) {
    super.init(type, data, opts);
    this.radius = data.radius;
    this.cameraExtra = 9;
    this.summonMarks = [0.5];
    this.stompCd = 3; this.beamCd = 6; this.missileCd = 9; this.siphonCd = 4;
    this.siphon = null;
    this.overload = false;
    this._onActEnd = null;
    return this;
  }
  setVariant() {}
  /** 光束與量子場的特效網格（首次使用時建立，之後重複使用） */
  _fx() {
    if (this.fx) return this.fx;
    const scene = this.ctx.scene;
    const add = (c, op) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const beam = new THREE.Group();
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 1).translate(0, 0, 0.5), add(0xffffff, 0.9));
    const glow = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.0, 1).translate(0, 0, 0.5), add(0x40e8ff, 0.25));
    beam.add(core, glow);
    beam.visible = false;
    scene.add(beam);
    const field = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 64).rotateX(-Math.PI / 2), add(0x40e8ff, 0.8));
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), add(0x2080c0, 0.12));
    const grid = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.95, 48, 6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x40e8ff, wireframe: true, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false }));
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 64, 1, true).translate(0, 0.5, 0), add(0x40e8ff, 0.12));
    field.add(ring, disc, grid, wall);
    field.position.y = 0.06;
    field.visible = false;
    scene.add(field);
    this.fx = { beam, field, ring, disc, grid, wall };
    return this.fx;
  }

  update(dt, ctx, think) {
    this.ctx = ctx;
    if (this.dying) {
      this.deathT += dt;
      this.siphon = null;
      if (this.fx) { this.fx.beam.visible = false; this.fx.field.visible = false; }
      if (Math.random() < dt * 14) {
        const x = this.pos.x + (Math.random() - 0.5) * 6, z = this.pos.z + (Math.random() - 0.5) * 6;
        ctx.particles.emit({ x, y: 1 + Math.random() * 4, z, count: 14, radius: 0.6, speed: 6, up: 3, color: 0xffa040, size: 0.4, life: 0.5, gravity: 6 });
        if (Math.random() < 0.4) ctx.audio.play('explode');
      }
      if (this.deathT > 2.6) ctx.battle.finishDeath(this);
      return;
    }
    this.t += dt;
    this.stateT += dt;
    this.flash = Math.max(0, this.flash - dt * 6);
    this.slowT -= dt; this.gripT -= dt; this.curseT -= dt; this.rootT -= dt;
    this.stompCd -= dt; this.beamCd -= dt; this.missileCd -= dt; this.siphonCd -= dt; this.attackCd -= dt;
    this.move.set(0, 0, 0);
    const p = ctx.player;
    const hpK = this.hp / this.maxHp;
    this._siphonTick(dt);
    // 靈魂石的光點不斷被吸進胸口
    if (Math.random() < dt * 10) {
      const a = Math.random() * Math.PI * 2, r = 3 + Math.random() * 4;
      ctx.particles.emit({ x: this.pos.x + Math.cos(a) * r, y: 1 + Math.random() * 4, z: this.pos.z + Math.sin(a) * r, count: 1, speed: 0.2, up: 0, dir: [-Math.cos(a) * 3, 1.2, -Math.sin(a) * 3], color: 0x40e8ff, size: 0.3, life: 1, drag: 0 });
    }
    // 過載
    if (!this.overload && hpK < 0.25) {
      this.overload = true;
      this.speed *= 1.25;
      ctx.hud.banner('收割巨像 核心過載！', 'boss');
      ctx.audio.play('roar', { big: true });
      ctx.cameraCtl.shake(0.8);
    }
    if (this.overload && Math.random() < dt * 20) ctx.particles.emit({ x: this.pos.x + (Math.random() - 0.5) * 3, y: 3 + Math.random() * 2, z: this.pos.z + (Math.random() - 0.5) * 3, count: 1, speed: 3, up: 2, color: 0xff3a5a, size: 0.3, life: 0.5 });
    // 增援
    if (this.summonMarks.length && hpK < this.summonMarks[0] && this.state === 'chase') {
      this.summonMarks.shift();
      this._beginAct('call', 1.6, 'cast', (k, first) => {
        if (first) { ctx.audio.play('roar', { big: true }); ctx.magic.circle({ x: this.pos.x, z: this.pos.z, radius: 7, duration: 1.6, color: 'red', spin: 2 }); }
      }, () => {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          ctx.spawn.spawnEnemy(i % 2 ? 'reaperDrone' : 'cyberHound', this.pos.x + Math.cos(a) * 8, this.pos.z + Math.sin(a) * 8, { aggro: true });
        }
        ctx.hud.toast('收割巨像呼叫了增援部隊！', 'warn');
      }, 0.7);
    }
    const spdMul = this.slowT > 0 ? ctx.data.skills.grip.bossSlow : 1;
    switch (this.state) {
      case 'intro':
        this.setAnim('spawn');
        if (!this._roared && this.stateT > 0.6) { this._roared = true; ctx.audio.play('roar', { big: true }); ctx.cameraCtl.shake(1); }
        if (this.stateT > 2.2) { this.setState('chase'); this.setAnim('walk'); }
        break;
      case 'chase': {
        const tg = p.alive ? p : ctx.combat.friendliesIn(this.pos.x, this.pos.z, 24)[0];
        this.target = tg || null;
        if (!tg) { this.setAnim('idle'); break; }
        const dx = tg.pos.x - this.pos.x, dz = tg.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01;
        this.faceTo(tg.pos.x, tg.pos.z, dt, 1.6);
        const od = this.overload ? 0.7 : 1;
        // 收割節點不會離開十字路口：目標跑出戰場時退回中央，只用飛彈追擊
        const A = (ctx.world && ctx.world.arena) || { x: this.pos.x, z: this.pos.z, r: 99 };
        if ((tg.pos.x - A.x) ** 2 + (tg.pos.z - A.z) ** 2 > (A.r + 4) ** 2) {
          if (d < 28 && this.missileCd <= 0) { this._castMissiles(tg); this.missileCd = 8 * od; break; }
          const hx = A.x - this.pos.x, hz = A.z - this.pos.z, hd = Math.hypot(hx, hz);
          if (hd > 3) { const s = this.speed * spdMul; this.move.set((hx / hd) * s, 0, (hz / hd) * s); this.setAnim('walk'); }
          else this.setAnim('idle');
          break;
        }
        // 量子場（60% 起）
        if (hpK < 0.6 && this.siphonCd <= 0 && !this.siphon) { this._castSiphon(); this.siphonCd = 20 * od; break; }
        if (d < 7 && this.stompCd <= 0) { this._castStomp(); this.stompCd = 6 * od; break; }
        if (d < 18 && this.beamCd <= 0) { this._castBeam(tg); this.beamCd = 9 * od; break; }
        if (d < 20 && this.missileCd <= 0) { this._castMissiles(tg); this.missileCd = 11 * od; break; }
        if (d > 4.5) {
          const s = this.speed * spdMul;
          this.move.set((dx / d) * s, 0, (dz / d) * s);
          this.setAnim('walk');
        } else this.setAnim('idle');
        break;
      }
      case 'act': {
        const k = Math.min(1, this.stateT / this.actDur);
        this.at = k;
        if (this.actTick) { this.actTick(k, !this.actStarted, dt); this.actStarted = true; }
        if (!this.hitDone && k >= this.actHitAt) { this.hitDone = true; if (this.actHit) this.actHit(); }
        if (this.stateT >= this.actDur) {
          this.setState('chase'); this.setAnim('walk');
          if (this._onActEnd) { const f = this._onActEnd; this._onActEnd = null; f(); }
        }
        break;
      }
      default:
        if (this.state !== 'hit') { this.setState('chase'); this.setAnim('walk'); }
        else if (this.stateT > 0.2) { this.setState('chase'); this.setAnim('walk'); }
    }
    this.curSpeed = Math.hypot(this.move.x, this.move.z);
    this.phase += dt * this.curSpeed * 1.1;
    this.physics(dt, ctx.collision);
  }

  // ---------------------------------------------------------------- 技能
  _mult(id) { const s = this.data.skills.find((x) => x.id === id); return s ? s.mult : 1; }
  _castStomp() {
    const ctx = this.ctx;
    const cx = this.pos.x, cz = this.pos.z, r = 7;
    ctx.magic.telegraph({ x: cx, z: cz, radius: r, duration: 1.05, color: 0xff3a5a });
    this._beginAct('stomp', 1.5, 'attack', null, () => {
      ctx.combat.area(cx, cz, r, this.atk * this._mult('legStomp'), { targetFaction: 'friendly', source: this, knock: 10, lift: 5, stagger: true, shake: 0.9 });
      ctx.audio.play('slam');
      ctx.slashes.spawn({ x: cx, y: 0.2, z: cz, radius: r * 0.5, ring: true, grow: r * 0.6, color: 0xff5a40, duration: 0.45 });
      ctx.particles.emit({ x: cx, y: 0.3, z: cz, count: 60, radius: r * 0.8, speed: 5, up: 3, color: 0x6a6a72, size: 0.9, size1: 1.8, life: 0.9, gravity: 4, colorJitter: 0.2 });
    }, 0.7);
  }
  /** 收割光束：先鎖定方向，再從左到右橫掃 */
  _castBeam(tg) {
    const ctx = this.ctx;
    const base = Math.atan2(tg.pos.x - this.pos.x, tg.pos.z - this.pos.z);
    const sweep = 0.75, L = 20;
    const dir = Math.random() < 0.5 ? 1 : -1;
    const a0 = base - sweep * dir;
    for (let i = 2; i <= 9; i++) ctx.magic.telegraph({ x: this.pos.x + Math.sin(a0) * i * 2.1, z: this.pos.z + Math.cos(a0) * i * 2.1, radius: 0.9, duration: 1.0, color: 0x40e8ff });
    const hit = new Set();
    this._beginAct('beam', 2.4, 'cast', (k, first) => {
      this.yaw = base;
      if (k < 0.42) {
        if (Math.random() < 0.6) ctx.particles.emit({ x: this.pos.x + Math.sin(base) * 1.8, y: 4, z: this.pos.z + Math.cos(base) * 1.8, count: 2, radius: 1, inward: 3, up: 0, color: 0x40e8ff, size: 0.35, life: 0.35, drag: 0 });
        return;
      }
      const fx = this._fx();
      if (k > 0.88) { fx.beam.visible = false; return; }
      const m = (k - 0.42) / 0.46;
      const a = a0 + dir * sweep * 2 * m;
      const sx = Math.sin(a), sz = Math.cos(a);
      // 從胸口的靈魂石射出、斜落到地面的光束
      fx.beam.visible = true;
      fx.beam.position.set(this.pos.x + sx * 1.8, 4.0, this.pos.z + sz * 1.8);
      fx.beam.lookAt(this.pos.x + sx * (L + 1.5), 0.3, this.pos.z + sz * (L + 1.5));
      fx.beam.scale.set(1 + Math.sin(this.t * 40) * 0.15, 1 + Math.sin(this.t * 40) * 0.15, Math.hypot(L, 3.7));
      for (let i = 1; i <= 16; i++) {
        const x = this.pos.x + sx * (1.5 + i * (L / 16)), z = this.pos.z + sz * (1.5 + i * (L / 16));
        const list = ctx.combat.friendliesIn(x, z, 1.1, _arr);
        for (const e of list) if (!hit.has(e)) { hit.add(e); ctx.combat.damage(e, this.atk * this._mult('harvestBeam'), { source: this, kx: sx, kz: sz, knock: 4, stagger: true }); }
        const pp = ctx.player;
        if (!hit.has(pp) && pp.alive && (pp.pos.x - x) ** 2 + (pp.pos.z - z) ** 2 < 1.3 * 1.3) { hit.add(pp); ctx.combat.damagePlayer(this.atk * this._mult('harvestBeam'), this, { stagger: true, knock: 4 }); }
        if (i % 2 === 0) ctx.particles.emit({ x, y: 0.6 + 3.4 * (1 - i / 16), z, count: 1, speed: 0.3, up: 0.3, color: i % 4 ? 0x40e8ff : 0xffffff, size: 0.6, life: 0.18 });
      }
      if (first || Math.random() < 0.1) ctx.audio.play('wave');
    }, null, 1);
    this._onActEnd = () => { if (this.fx) this.fx.beam.visible = false; };
  }
  _castMissiles(tg) {
    const ctx = this.ctx;
    const n = this.overload ? 10 : 7;
    const pts = [];
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, r = i === 0 ? 0 : 2 + Math.random() * 6; pts.push([tg.pos.x + Math.cos(a) * r, tg.pos.z + Math.sin(a) * r]); }
    for (const [x, z] of pts) ctx.magic.telegraph({ x, z, radius: 2.3, duration: 1.4, color: 0xff3a5a });
    this._beginAct('missiles', 1.9, 'cast', (k, first) => {
      if (first) { ctx.audio.play('magic'); for (let i = 0; i < 12; i++) ctx.particles.emit({ x: this.pos.x, y: 5.6, z: this.pos.z - 1, count: 2, speed: 2, up: 14, color: 0xffb060, size: 0.4, life: 0.4, drag: 0 }); }
      pts.forEach(([x, z], i) => {
        const at = 0.72 + i * 0.03;
        if (k >= at && !this['_m' + i]) {
          this['_m' + i] = true;
          ctx.combat.area(x, z, 2.3, this.atk * this._mult('missileStorm'), { targetFaction: 'friendly', source: this, knock: 4, stagger: true });
          ctx.particles.emit({ x, y: 0.4, z, count: 22, radius: 0.8, speed: 6, up: 3, color: 0xff8030, size: 0.5, life: 0.5, colorJitter: 0.2 });
          ctx.slashes.spawn({ x, y: 0.2, z, radius: 0.6, ring: true, grow: 1.8, color: 0xff3a5a, duration: 0.3 });
          if (i % 2 === 0) ctx.audio.play('explode');
        }
      });
    }, null, 1);
    for (let i = 0; i < 12; i++) this['_m' + i] = false;
  }
  /** 量子場：以巨像為中心展開，抽取範圍內一切生命的靈魂（巨像同時回復） */
  _castSiphon() {
    const ctx = this.ctx;
    const R = 12;
    ctx.hud.banner('量子場展開：離開範圍！', 'boss');
    ctx.magic.telegraph({ x: this.pos.x, z: this.pos.z, radius: R, duration: 1.4, color: 0x40e8ff });
    this._beginAct('siphon', 1.6, 'cast', (k, first) => {
      if (first) ctx.audio.play('magic');
    }, () => {
      this.siphon = { x: this.pos.x, z: this.pos.z, r: R, t: 0, dur: 7, tick: 0 };
      const fx = this._fx();
      fx.field.visible = true;
      fx.field.position.set(this.pos.x, 0.06, this.pos.z);
      fx.field.scale.set(R, 2.6, R);
      ctx.cameraCtl.shake(0.5);
    }, 0.9);
  }
  _siphonTick(dt) {
    const f = this.siphon;
    if (!f) { if (this.fx && this.fx.field.visible) this.fx.field.visible = false; return; }
    const ctx = this.ctx;
    f.t += dt; f.tick -= dt;
    const fx = this._fx();
    const fade = Math.min(1, f.t * 3, (f.dur - f.t) * 2);
    fx.ring.material.opacity = 0.8 * fade;
    fx.disc.material.opacity = (0.1 + Math.sin(f.t * 6) * 0.04) * fade;
    fx.wall.material.opacity = 0.12 * fade;
    fx.grid.material.opacity = 0.18 * fade;
    fx.grid.rotation.y -= dt * 0.8;
    fx.field.scale.y = 2.6 + Math.sin(f.t * 3) * 0.4;
    // 邊界與往中心吸的光點
    if (Math.random() < dt * 30) {
      const a = Math.random() * Math.PI * 2;
      ctx.particles.emit({ x: f.x + Math.cos(a) * f.r, y: 0.3, z: f.z + Math.sin(a) * f.r, count: 1, speed: 0.1, up: 0.6, color: 0x40e8ff, size: 0.4, life: 0.8 });
    }
    if (f.tick <= 0) {
      f.tick = 0.5;
      let drained = 0;
      const dmg = this.atk * this._mult('soulSiphon');
      for (const e of ctx.combat.friendliesIn(f.x, f.z, f.r, _arr)) {
        ctx.combat.damage(e, dmg, { source: this });
        drained++;
        ctx.particles.emit({ x: e.pos.x, y: 1.2, z: e.pos.z, count: 3, speed: 0.2, up: 0, dir: [(this.pos.x - e.pos.x) * 1.2, 2, (this.pos.z - e.pos.z) * 1.2], color: 0xb060ff, size: 0.35, life: 0.7, drag: 0 });
      }
      const pp = ctx.player;
      if (pp.alive && (pp.pos.x - f.x) ** 2 + (pp.pos.z - f.z) ** 2 < f.r * f.r) {
        ctx.combat.damagePlayer(dmg * 1.4, this, {});
        drained += 2;
        ctx.particles.emit({ x: pp.pos.x, y: 1.4, z: pp.pos.z, count: 4, speed: 0.2, up: 0, dir: [(this.pos.x - pp.pos.x) * 1.2, 2, (this.pos.z - pp.pos.z) * 1.2], color: 0x40e8ff, size: 0.4, life: 0.7, drag: 0 });
      }
      if (drained) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.0025 * drained);
    }
    if (f.t >= f.dur) { this.siphon = null; fx.field.visible = false; }
  }
}
