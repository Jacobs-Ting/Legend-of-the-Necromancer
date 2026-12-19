// 第九章 Boss：掘城巨蟲（攻城鑽地機，無法收伏）
// 循環：在地底移動（無敵，地面留下塵土軌跡）→ 標記破土點 → 破土突襲（掀飛）→ 露出地面數秒（鑽頭橫掃、電漿噴吐、鑽頭俯衝）→ 鑽回地底。
// 50%：從坑道放出自爆蛛雷；30%：狂暴（露出時間縮短、攻擊更頻繁、破土後追加一次突襲）。
import { Boss } from './Boss.js';

const SINK = -11;

export class BorerBoss extends Boss {
  init(type, data, opts = {}) {
    super.init(type, data, opts);
    this.radius = data.radius;
    this.cameraExtra = 9;
    this.summonMarks = [0.5];
    this.frenzy = false;
    this.phaseId = 'under';
    this.invuln = true;
    this.y = SINK;
    this.underT = 1.5;
    this.surfaceT = 0;
    this.sweepCd = 1.5; this.spitCd = 2.5; this.diveCd = 4;
    this.dest = null;
    this._onActEnd = null;
    return this;
  }
  setVariant() {}

  update(dt, ctx, think) {
    this.ctx = ctx;
    if (this.dying) {
      this.deathT += dt;
      this.y = Math.max(this.y, 0);
      if (Math.random() < dt * 12) {
        const a = Math.random() * Math.PI * 2;
        ctx.particles.emit({ x: this.pos.x + Math.cos(a) * 1.5, y: 1 + Math.random() * 7, z: this.pos.z + Math.sin(a) * 1.5, count: 12, radius: 0.5, speed: 6, up: 3, color: 0xffa040, size: 0.4, life: 0.5, gravity: 6 });
        if (Math.random() < 0.35) ctx.audio.play('explode');
      }
      if (this.deathT > 2.6) ctx.battle.finishDeath(this);
      return;
    }
    this.t += dt;
    this.stateT += dt;
    this.flash = Math.max(0, this.flash - dt * 6);
    this.slowT -= dt; this.gripT -= dt; this.curseT -= dt; this.rootT -= dt;
    this.sweepCd -= dt; this.spitCd -= dt; this.diveCd -= dt;
    this.move.set(0, 0, 0);
    const p = ctx.player;
    const hpK = this.hp / this.maxHp;
    if (!this.frenzy && hpK < 0.3) {
      this.frenzy = true;
      ctx.hud.banner('掘城巨蟲 鑽頭過熱！', 'boss');
      ctx.audio.play('roar', { big: true });
      ctx.cameraCtl.shake(0.8);
    }
    if (this.summonMarks.length && hpK < this.summonMarks[0] && this.phaseId === 'surface' && this.state === 'chase') {
      this.summonMarks.shift();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.spawn.spawnEnemy('spiderMine', this.pos.x + Math.cos(a) * 9, this.pos.z + Math.sin(a) * 9, { aggro: true });
        ctx.particles.emit({ x: this.pos.x + Math.cos(a) * 9, y: 0.4, z: this.pos.z + Math.sin(a) * 9, count: 14, radius: 0.6, speed: 3, up: 3, color: 0x6a6460, size: 0.6, life: 0.7 });
      }
      ctx.hud.toast('掘城巨蟲從坑道放出了自爆蛛雷！', 'warn');
    }
    if (this.frenzy && this.phaseId === 'surface' && Math.random() < dt * 18) ctx.particles.emit({ x: this.pos.x, y: 8, z: this.pos.z, count: 1, radius: 1, speed: 2, up: 2, color: 0xff5a20, size: 0.35, life: 0.5 });

    switch (this.state) {
      case 'intro':
        this.setAnim('idle');
        if (!this._roared && this.stateT > 0.4) { this._roared = true; ctx.audio.play('roar', { big: true }); ctx.cameraCtl.shake(1.0); }
        if (this.stateT > 1.6) this.setState('chase');
        break;
      case 'chase':
        if (this.phaseId === 'under') this._underTick(dt, p);
        else this._surfaceAI(dt, p);
        break;
      case 'act': {
        const k = Math.min(1, this.stateT / this.actDur);
        this.at = k;
        if (this.actTick) { this.actTick(k, !this.actStarted, dt); this.actStarted = true; }
        if (!this.hitDone && k >= this.actHitAt) { this.hitDone = true; if (this.actHit) this.actHit(); }
        if (this.stateT >= this.actDur) {
          this.setState('chase'); this.setAnim('idle');
          if (this._onActEnd) { const f = this._onActEnd; this._onActEnd = null; f(); }
        }
        break;
      }
      default:
        if (this.stateT > 0.2) this.setState('chase');
    }
    this.curSpeed = 0;
  }

  _arena() { const w = this.ctx.world; return (w && w.arena) || { x: this.pos.x, z: this.pos.z, r: 20 }; }

  /** 地底移動：朝女主角附近前進，留下塵土；抵達後標記破土點 */
  _underTick(dt, p) {
    const ctx = this.ctx;
    this.invuln = true;
    this.y = SINK;
    this.setAnim('idle');
    const A = this._arena();
    if (!this.dest) {
      // 目標：女主角的位置（限制在戰場內）
      let tx = p.alive ? p.pos.x : A.x, tz = p.alive ? p.pos.z : A.z;
      const dx = tx - A.x, dz = tz - A.z, dd = Math.hypot(dx, dz), lim = A.r - 3;
      if (dd > lim) { tx = A.x + (dx / dd) * lim; tz = A.z + (dz / dd) * lim; }
      this.dest = { x: tx, z: tz };
    }
    const dx = this.dest.x - this.pos.x, dz = this.dest.z - this.pos.z, d = Math.hypot(dx, dz);
    this.underT -= dt;
    const sp = this.frenzy ? 16 : 12;
    if (d > 0.5) {
      const st = Math.min(d, sp * dt);
      this.pos.x += (dx / d) * st; this.pos.z += (dz / d) * st;
      this.yaw = Math.atan2(dx, dz);
    }
    if (Math.random() < dt * 30) ctx.particles.emit({ x: this.pos.x + (Math.random() - 0.5) * 2, y: 0.2, z: this.pos.z + (Math.random() - 0.5) * 2, count: 2, radius: 0.5, speed: 2, up: 2.5, color: 0x6a6460, size: 0.7, size1: 1.2, life: 0.7, gravity: 4 });
    if (Math.random() < dt * 4) ctx.cameraCtl.shake(0.12);
    if (d <= 0.5 && this.underT <= 0) this._erupt();
  }

  _erupt() {
    const ctx = this.ctx;
    const x = this.pos.x, z = this.pos.z, r = 4.6;
    const p = ctx.player;
    if (p.alive) this.yaw = Math.atan2(p.pos.x - x, p.pos.z - z);
    ctx.magic.telegraph({ x, z, radius: r, duration: 1.3, color: 0xff7a30 });
    this._beginAct('erupt', 2.2, 'spawn', (k, first) => {
      this.y = k < 0.55 ? SINK : 0;
      if (k < 0.55 && Math.random() < 0.6) ctx.particles.emit({ x: x + (Math.random() - 0.5) * 4, y: 0.2, z: z + (Math.random() - 0.5) * 4, count: 2, radius: 0.5, speed: 3, up: 3, color: 0x6a6460, size: 0.6, life: 0.6, gravity: 5 });
      if (k >= 0.55 && !this._eruptFx) { this._eruptFx = true; this.t = 0; this.setAnim('spawn'); }
    }, () => {
      this.invuln = false;
      this.y = 0;
      ctx.combat.area(x, z, r, this.atk * this._mult('eruption'), { targetFaction: 'friendly', source: this, knock: 11, lift: 7, stagger: true, shake: 1.0 });
      ctx.audio.play('slam');
      ctx.slashes.spawn({ x, y: 0.2, z, radius: 1, ring: true, grow: r, color: 0xff7a30, duration: 0.45 });
      ctx.particles.emit({ x, y: 0.5, z, count: 70, radius: 2, speed: 9, up: 6, color: 0x6a6460, size: 0.8, size1: 1.4, life: 1.0, gravity: 8, colorJitter: 0.2 });
    }, 0.56);
    this._eruptFx = false;
    this._onActEnd = () => {
      this.phaseId = 'surface';
      this.surfaceT = this.frenzy ? 6 : 8;
      this.sweepCd = 1.0; this.spitCd = 2.0; this.diveCd = 3.5;
      this.setAnim('idle');
    };
  }

  _surfaceAI(dt, p) {
    const ctx = this.ctx;
    this.invuln = false;
    this.y = 0;
    this.surfaceT -= dt;
    const tg = p.alive ? p : ctx.combat.friendliesIn(this.pos.x, this.pos.z, 20)[0];
    if (tg) this.faceTo(tg.pos.x, tg.pos.z, dt, 1.4);
    this.setAnim('idle');
    if (this.surfaceT <= 0) { this._burrow(); return; }
    if (!tg) return;
    const d = Math.hypot(tg.pos.x - this.pos.x, tg.pos.z - this.pos.z);
    const fr = this.frenzy ? 0.7 : 1;
    if (d < 9 && this.sweepCd <= 0) { this._sweep(); this.sweepCd = 5 * fr; return; }
    if (d < 16 && this.diveCd <= 0) { this._dive(tg); this.diveCd = 8 * fr; return; }
    if (d < 22 && this.spitCd <= 0) { this._spit(tg); this.spitCd = 3.5 * fr; }
  }

  _mult(id) { const s = this.data.skills.find((x) => x.id === id); return s ? s.mult : 1; }
  _sweep() {
    const ctx = this.ctx;
    const yaw = this.yaw, R = 9;
    ctx.magic.telegraph({ x: this.pos.x, z: this.pos.z, yaw, radius: R, arcDeg: 160, duration: 0.95, color: 0xff7a30 });
    this._beginAct('sweep', 1.5, 'attack', null, () => {
      ctx.combat.area(this.pos.x, this.pos.z, R, this.atk * this._mult('drillSweep'), { targetFaction: 'friendly', source: this, yaw, halfArc: 1.4, knock: 9, stagger: true, shake: 0.6 });
      ctx.slashes.spawn({ x: this.pos.x, y: 2, z: this.pos.z, yaw, radius: R, arc: 160, color: 0xff7a30, duration: 0.35 });
      ctx.audio.play('heavySwing');
    }, 0.62);
  }
  _dive(tg) {
    const ctx = this.ctx;
    const a = Math.atan2(tg.pos.x - this.pos.x, tg.pos.z - this.pos.z);
    this.yaw = a;
    const sx = Math.sin(a), sz = Math.cos(a), L = 14;
    for (let i = 1; i <= 6; i++) ctx.magic.telegraph({ x: this.pos.x + sx * i * 2.3, z: this.pos.z + sz * i * 2.3, radius: 1.9, duration: 1.15, color: 0xff3a5a });
    this._beginAct('dive', 1.8, 'attack', null, () => {
      for (let i = 1; i <= 6; i++) {
        const x = this.pos.x + sx * i * 2.3, z = this.pos.z + sz * i * 2.3;
        ctx.combat.area(x, z, 1.9, this.atk * this._mult('drillDive'), { targetFaction: 'friendly', source: this, knock: 8, lift: 4, stagger: true });
        ctx.particles.emit({ x, y: 0.3, z, count: 14, radius: 1, speed: 4, up: 3, color: 0x6a6460, size: 0.8, life: 0.6, gravity: 5 });
      }
      ctx.cameraCtl.shake(0.9);
      ctx.audio.play('slam');
    }, 0.6);
  }
  _spit(tg) {
    const ctx = this.ctx;
    const n = this.frenzy ? 5 : 3;
    this._beginAct('spit', 1.1, 'cast', (k, first) => {
      if (first) ctx.audio.play('magic');
    }, () => {
      const base = Math.atan2(tg.pos.x - this.pos.x, tg.pos.z - this.pos.z);
      for (let i = 0; i < n; i++) {
        const a = base + (i - (n - 1) / 2) * 0.22;
        ctx.skills.projectile(this, this.pos.x + Math.sin(a) * 1.5, 3.0, this.pos.z + Math.cos(a) * 1.5, Math.sin(a) * 15, Math.cos(a) * 15, this.atk * this._mult('plasmaSpit'), null, 1.8, { color: '#ff7a30' });
      }
    }, 0.55);
  }
  _burrow() {
    const ctx = this.ctx;
    this._beginAct('burrow', 1.3, 'death', (k) => {
      if (Math.random() < 0.5) ctx.particles.emit({ x: this.pos.x + (Math.random() - 0.5) * 3, y: 0.3, z: this.pos.z + (Math.random() - 0.5) * 3, count: 2, radius: 0.5, speed: 3, up: 3, color: 0x6a6460, size: 0.7, life: 0.6, gravity: 5 });
      if (k > 0.7) this.invuln = true;
    }, null, 1);
    this._onActEnd = () => {
      this.phaseId = 'under';
      this.invuln = true;
      this.y = SINK;
      this.dest = null;
      this.underT = this.frenzy ? 1.4 : 2.2;
    };
  }
}
