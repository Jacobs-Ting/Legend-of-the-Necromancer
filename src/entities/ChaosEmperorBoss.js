// 第十五章 Boss：混沌大帝（劇情撤退）
// 他來這裡只為了一件事：艦橋後方那顆最大的跨次元動力核心。瑟蕾娜只是擋路的人。
// 招式：裂空爪（前方扇形）、裂隙長槍（一排從地面刺出的長槍）、吞噬（抓起身旁的部下吞下，恢復生命）、
// 召來掠奪者（撕開小裂隙）。生命 70% 起招式加快；生命降到 40%：拿到動力核心，退入北方的大裂隙——關卡勝利。
import { Boss } from './Boss.js';

const TEAL = 0x30ffc8;

export class ChaosEmperorBoss extends Boss {
  init(type, data, opts = {}) {
    super.init(type, data, opts);
    this.radius = data.radius;
    this.cameraExtra = 5;
    this.rendCd = 2; this.lanceCd = 5; this.devourCd = 10; this.callCd = 7;
    this.retreatT = -1;
    this.enraged = false;
    this._onActEnd = null;
    return this;
  }
  setVariant() {}

  update(dt, ctx) {
    this.ctx = ctx;
    if (this.dying) { this.deathT += dt; if (this.deathT > 1.6) ctx.battle.finishDeath(this); return; }
    this.t += dt; this.stateT += dt;
    this.flash = Math.max(0, this.flash - dt * 6);
    this.slowT -= dt; this.gripT -= dt; this.curseT -= dt; this.rootT -= dt;
    this.rendCd -= dt; this.lanceCd -= dt; this.devourCd -= dt; this.callCd -= dt;
    this.move.set(0, 0, 0);
    const p = ctx.player;
    const hpK = this.hp / this.maxHp;
    if (this.retreatT >= 0) { this._retreat(dt); this.physics(dt, ctx.collision); return; }
    if (!this.enraged && hpK <= 0.7) {
      this.enraged = true;
      ctx.hud.say('混沌大帝', '……嘖。努阿人什麼時候養了一條這麼會咬人的狗？', 4.5);
    }
    if (hpK <= 0.4) { this.hp = Math.max(this.hp, this.maxHp * 0.4); this._beginRetreat(); return; }
    const fr = this.enraged ? 0.7 : 1;
    switch (this.state) {
      case 'intro':
        this.setAnim('idle');
        if (this.stateT > 1.6) this.setState('chase');
        break;
      case 'chase': {
        const tg = p.alive ? p : ctx.combat.friendliesIn(this.pos.x, this.pos.z, 24)[0];
        if (!tg) { this.setAnim('idle'); break; }
        const dx = tg.pos.x - this.pos.x, dz = tg.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01;
        this.faceTo(tg.pos.x, tg.pos.z, dt, 4);
        if (this.hp < this.maxHp * 0.95 && this.devourCd <= 0 && this._devourTarget()) { this._devour(); this.devourCd = 13 * fr; break; }
        if (this.callCd <= 0) { this._call(); this.callCd = 16 * fr; break; }
        if (d < 6 && this.rendCd <= 0) { this._rend(); this.rendCd = 3.2 * fr; break; }
        if (this.lanceCd <= 0) { this._lance(tg); this.lanceCd = 7 * fr; break; }
        const s = this.speed * (this.slowT > 0 ? ctx.data.skills.grip.bossSlow : 1);
        if (d > 4.5) this.move.set((dx / d) * s, 0, (dz / d) * s);
        this.setAnim(this.move.lengthSq() > 0.1 ? 'walk' : 'idle');
        const A = ctx.world && ctx.world.bossArea;
        if (A) { const ax = this.pos.x - A.x, az = this.pos.z - A.z, ad = Math.hypot(ax, az); if (ad > A.r + 2) this.move.set((-ax / ad) * s, 0, (-az / ad) * s); }
        break;
      }
      case 'act': {
        const k = Math.min(1, this.stateT / this.actDur);
        this.at = k;
        if (this.actTick) { this.actTick(k, !this.actStarted, dt); this.actStarted = true; }
        if (!this.hitDone && k >= this.actHitAt) { this.hitDone = true; if (this.actHit) this.actHit(); }
        if (this.stateT >= this.actDur) { this.setState('chase'); this.setAnim('idle'); if (this._onActEnd) { const f = this._onActEnd; this._onActEnd = null; f(); } }
        break;
      }
      default:
        if (this.stateT > 0.25) { this.setState('chase'); this.setAnim('idle'); }
    }
    this.curSpeed = Math.hypot(this.move.x, this.move.z);
    this.phase += dt * this.curSpeed;
    this.physics(dt, ctx.collision);
  }

  // ------------------------------------------------------------ 招式
  _rend() {
    const ctx = this.ctx;
    const yaw = this.yaw;
    const fx = this.pos.x + Math.sin(yaw) * 3, fz = this.pos.z + Math.cos(yaw) * 3;
    ctx.magic.telegraph({ x: fx, z: fz, radius: 4.2, duration: 0.65, color: TEAL });
    this._beginAct('rend', 1.1, 'attack', null, () => {
      ctx.combat.area(fx, fz, 4.2, this.atk * 1.4, { targetFaction: 'friendly', source: this, knock: 8, stagger: true, shake: 0.5 });
      ctx.slashes.spawn({ x: this.pos.x, y: 2, z: this.pos.z, yaw, radius: 6.5, arc: 150, color: TEAL, duration: 0.35 });
      ctx.audio.play('heavySwing');
    }, 0.6);
  }
  _lance(tg) {
    const ctx = this.ctx;
    const ax = this.pos.x, az = this.pos.z;
    const a = Math.atan2(tg.pos.x - ax, tg.pos.z - az);
    this._beginAct('lance', 1.0, 'cast', null, () => {
      for (let i = 1; i <= 7; i++) {
        const d = i * 2.4, x = ax + Math.sin(a) * d, z = az + Math.cos(a) * d;
        ctx.skills.after(i * 0.08, () => {
          ctx.magic.telegraph({ x, z, radius: 1.5, duration: 0.6, color: TEAL });
          ctx.skills.after(0.6, () => {
            if (this.dying) return;
            ctx.combat.area(x, z, 1.5, this.atk * 1.2, { targetFaction: 'friendly', source: this, stagger: true });
            ctx.skills.spike(x, z, { scale: 1.6 });
            ctx.particles.emit({ x, y: 0.4, z, count: 14, radius: 0.6, speed: 3, up: 5, color: TEAL, size: 0.35, life: 0.5 });
          });
        });
      }
      ctx.audio.play('slam');
    }, 0.5);
  }
  _devourTarget() {
    let best = null, bd = 64;
    for (const e of this.ctx.enemies) if (e !== this && e.alive && !e.dying && e.data.dimension && !e.isBoss) { const d = (e.pos.x - this.pos.x) ** 2 + (e.pos.z - this.pos.z) ** 2; if (d < bd) { bd = d; best = e; } }
    return best;
  }
  _devour() {
    const ctx = this.ctx;
    const prey = this._devourTarget();
    if (!prey) return;
    this._beginAct('devour', 1.4, 'cast', (k, first) => {
      if (first) ctx.hud.toast('混沌大帝吞噬了自己的部下！', 'warn');
      if (prey.alive && !prey.dying) {
        prey.pos.x += (this.pos.x - prey.pos.x) * 0.12; prey.pos.z += (this.pos.z - prey.pos.z) * 0.12;
        if (Math.random() < 0.6) ctx.particles.emit({ x: prey.pos.x, y: 1.4, z: prey.pos.z, count: 2, speed: 0.4, up: 1, color: TEAL, size: 0.4, life: 0.4 });
      }
    }, () => {
      if (prey.alive && !prey.dying) {
        prey.phantom = true;
        ctx.combat.damage(prey, prey.hp + 99999, { source: this, noNumber: true });
      }
      const heal = Math.round(this.maxHp * 0.04);
      this.hp = Math.min(this.maxHp, this.hp + heal);
      ctx.particles.emit({ x: this.pos.x, y: 4, z: this.pos.z, count: 40, radius: 1.5, speed: 1, up: 2, color: TEAL, size: 0.5, life: 0.7 });
      ctx.audio.play('roar', { big: true });
    }, 0.75);
  }
  _call() {
    const ctx = this.ctx;
    this._beginAct('call', 1.3, 'cast', null, () => {
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + Math.random();
        const x = this.pos.x + Math.cos(a) * 6, z = this.pos.z + Math.sin(a) * 6;
        ctx.magic.circle({ x, z, radius: 1.6, duration: 1, color: 'green', spin: 4 });
        ctx.spawn.spawnEnemy('dimRaider', x, z, { aggro: true });
      }
      ctx.audio.play('vortex');
    }, 0.55);
  }

  // ------------------------------------------------------------ 撤退
  _beginRetreat() {
    const ctx = this.ctx;
    this.retreatT = 0;
    this.invuln = true;
    this.setState('retreat');
    ctx.hud.banner('混沌大帝取走了動力核心', 'boss');
    ctx.hud.setBoss(null);
    const lines = [
      ['混沌大帝', '夠了。我要的東西已經到手了。', 3.6],
      ['瑟蕾娜', '你……把它們帶去哪裡？', 3],
      ['混沌大帝', '靈魂、動力……這樣就夠了。替我謝謝努阿人。', 4.4],
      ['混沌大帝', '至於妳，死靈法師——我今天不是為妳來的。', 4],
    ];
    let t = 0.4;
    for (const l of lines) { ctx.skills.after(t, () => ctx.hud.say(...l)); t += l[2] + 0.2; }
    this.retreatEnd = t + 0.6;
    if (ctx.world.onEvent) ctx.world.onEvent('emperorRetreat');
    ctx.audio.play('roar', { big: true });
    ctx.cameraCtl.shake(0.8);
  }
  _retreat(dt) {
    const ctx = this.ctx;
    this.retreatT += dt;
    const R = ctx.world.riftExit || { x: this.pos.x, z: this.pos.z - 20 };
    const dx = R.x - this.pos.x, dz = R.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01;
    if (d > 1.5) { this.move.set((dx / d) * 3.2, 0, (dz / d) * 3.2); this.faceTo(R.x, R.z, dt, 3); this.setAnim('walk'); }
    else this.setAnim('idle');
    this.curSpeed = Math.hypot(this.move.x, this.move.z);
    this.phase += dt * this.curSpeed;
    if (Math.random() < 0.5) ctx.particles.emit({ x: this.pos.x, y: 3, z: this.pos.z, count: 3, radius: 2, speed: 0.5, up: 1, color: TEAL, size: 0.5, life: 0.6 });
    // 其他混沌單位跟著撤退
    if (this.retreatT > 1 && !this._others) {
      this._others = true;
      for (const e of ctx.enemies) if (e !== this && e.alive && !e.dying && e.data.dimension) { e.escapeTo = { x: R.x + (Math.random() - 0.5) * 4, z: R.z }; }
    }
    if (this.retreatT >= this.retreatEnd && !this.done) {
      this.done = true;
      this.active = false; this.alive = false;
      ctx.particles.emit({ x: R.x, y: 3, z: R.z, count: 120, radius: 3, speed: 3, up: 3, color: TEAL, size: 0.6, life: 1 });
      ctx.battle.victory();
    }
  }
}
