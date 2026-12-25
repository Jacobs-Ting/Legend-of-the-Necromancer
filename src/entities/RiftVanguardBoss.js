// 第十八章 Boss：裂隙先鋒——混沌大帝麾下的軍閥，第一個踏上地球的惡魔將領。
// 招式：裂刃橫掃（前方扇形）、裂隙衝鋒（直線衝刺，沿途撞飛）、裂隙雨（在目標周圍落下結晶碎片）、
// 喚出怨魔（從左臂的裂隙裡）。他是「軍閥」：靠近他的混沌亡靈侵蝕會加速（SummonSystem 依 data.warlord 判斷）。
// 生命 50%：「為了混沌！」——招式加快，並在廣場上撕開兩道小裂隙持續湧出怨魔。被擊敗後留下維度印記（可收服）。
import { Boss } from './Boss.js';

const TEAL = 0x30ffc8;
const TAUNTS = ['白骨女王！妳毀了我們的家，今天就用妳的骨頭來賠！', '妳殺死混沌領主的那一天，混沌界就再也沒有和平了。', '看看妳的召喚物——牠們也恨妳。'];

export class RiftVanguardBoss extends Boss {
  init(type, data, opts = {}) {
    super.init(type, data, opts);
    this.radius = data.radius;
    this.cameraExtra = 4;
    this.sweepCd = 2; this.chargeCd = 6; this.rainCd = 8; this.callCd = 5;
    this.enraged = false;
    this.tauntT = 9;
    this.tauntI = 0;
    this.rifts = [];
    return this;
  }
  setVariant() {}

  update(dt, ctx) {
    this.ctx = ctx;
    if (this.dying) { this.deathT += dt; if (this.deathT > 1.6) ctx.battle.finishDeath(this); this._closeRifts(); return; }
    this.t += dt; this.stateT += dt;
    this.flash = Math.max(0, this.flash - dt * 6);
    this.slowT -= dt; this.gripT -= dt; this.curseT -= dt; this.rootT -= dt;
    this.sweepCd -= dt; this.chargeCd -= dt; this.rainCd -= dt; this.callCd -= dt;
    this.move.set(0, 0, 0);
    const p = ctx.player;
    const hpK = this.hp / this.maxHp;
    if (!this.enraged && hpK <= 0.5) this._enrage();
    this._riftTick(dt);
    this.tauntT -= dt;
    if (this.tauntT <= 0 && this.state === 'chase') { this.tauntT = 18; ctx.hud.say('裂隙先鋒', TAUNTS[this.tauntI++ % TAUNTS.length], 4); }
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
        if (this.callCd <= 0) { this._call(); this.callCd = 15 * fr; break; }
        if (d < 5.5 && this.sweepCd <= 0) { this._sweep(); this.sweepCd = 3 * fr; break; }
        if (d > 7 && this.chargeCd <= 0) { this._charge(tg); this.chargeCd = 8 * fr; break; }
        if (this.rainCd <= 0) { this._rain(tg); this.rainCd = 9 * fr; break; }
        const s = this.speed * (this.slowT > 0 ? ctx.data.skills.grip.bossSlow : 1);
        if (d > 4) this.move.set((dx / d) * s, 0, (dz / d) * s);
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
        if (this.stateT >= this.actDur) { this.setState('chase'); this.setAnim('idle'); }
        break;
      }
      default:
        if (this.stateT > 0.25) { this.setState('chase'); this.setAnim('idle'); }
    }
    this.curSpeed = Math.hypot(this.move.x, this.move.z);
    this.phase += dt * this.curSpeed;
    this.physics(dt, ctx.collision);
  }

  _sweep() {
    const ctx = this.ctx;
    const yaw = this.yaw;
    const fx = this.pos.x + Math.sin(yaw) * 2.6, fz = this.pos.z + Math.cos(yaw) * 2.6;
    ctx.magic.telegraph({ x: fx, z: fz, radius: 4, duration: 0.6, color: TEAL });
    this._beginAct('sweep', 1.0, 'attack', null, () => {
      ctx.combat.area(fx, fz, 4, this.atk * 1.3, { targetFaction: 'friendly', source: this, knock: 7, stagger: true, shake: 0.4 });
      ctx.slashes.spawn({ x: this.pos.x, y: 1.8, z: this.pos.z, yaw, radius: 6, arc: 160, color: TEAL, duration: 0.35 });
      ctx.audio.play('heavySwing');
    }, 0.6);
  }
  _charge(tg) {
    const ctx = this.ctx;
    const a = Math.atan2(tg.pos.x - this.pos.x, tg.pos.z - this.pos.z);
    const len = Math.min(18, Math.hypot(tg.pos.x - this.pos.x, tg.pos.z - this.pos.z) + 3);
    const sx = this.pos.x, sz = this.pos.z;
    for (let i = 1; i <= 5; i++) ctx.magic.telegraph({ x: sx + Math.sin(a) * len * (i / 5), z: sz + Math.cos(a) * len * (i / 5), radius: 1.8, duration: 0.7, color: TEAL });
    this.yaw = a;
    const hit = new Set();
    this._beginAct('charge', 1.4, 'walk', (k) => {
      if (k < 0.5) return;
      const q = (k - 0.5) / 0.5;
      const x = sx + Math.sin(a) * len * q, z = sz + Math.cos(a) * len * q;
      this.pos.x = x; this.pos.z = z;
      for (const u of ctx.combat.friendliesIn(x, z, 2.2)) {
        if (hit.has(u)) continue; hit.add(u);
        ctx.combat.damage(u, this.atk * 1.5, { source: this, knock: 10, stagger: true });
      }
      if (Math.random() < 0.6) ctx.particles.emit({ x, y: 0.5, z, count: 4, radius: 0.8, speed: 2, up: 2, color: TEAL, size: 0.4, life: 0.4 });
    }, () => { ctx.audio.play('roar'); ctx.cameraCtl.shake(0.3); }, 0.5);
  }
  _rain(tg) {
    const ctx = this.ctx;
    const n = this.enraged ? 7 : 5;
    this._beginAct('rain', 1.0, 'cast', (k, first) => { if (first) ctx.audio.play('magic'); }, () => {
      for (let i = 0; i < n; i++) ctx.skills.after(i * 0.18, () => {
        if (this.dying) return;
        const x = tg.pos.x + (i === 0 ? 0 : (Math.random() - 0.5) * 9), z = tg.pos.z + (i === 0 ? 0 : (Math.random() - 0.5) * 9);
        ctx.magic.telegraph({ x, z, radius: 1.8, duration: 0.9, color: TEAL });
        ctx.skills.after(0.9, () => {
          if (this.dying) return;
          ctx.combat.area(x, z, 1.8, this.atk * 1.0, { targetFaction: 'friendly', source: this, stagger: true });
          ctx.skills.spike(x, z, { scale: 1.2 });
          ctx.particles.emit({ x, y: 0.5, z, count: 16, radius: 0.6, speed: 4, up: 4, color: TEAL, size: 0.35, life: 0.5 });
        });
      });
    }, 0.6);
  }
  _call() {
    const ctx = this.ctx;
    this._beginAct('call', 1.2, 'cast', (k, first) => { if (first) { ctx.audio.play('growl'); ctx.hud.toast('裂隙先鋒從臂上的裂隙喚出怨魔', 'warn'); } }, () => {
      const n = this.enraged ? 5 : 4;
      for (let i = 0; i < n; i++) {
        const a = this.yaw + (i - (n - 1) / 2) * 0.6, x = this.pos.x + Math.sin(a) * 4, z = this.pos.z + Math.cos(a) * 4;
        ctx.magic.circle({ x, z, radius: 1.2, duration: 0.8, color: 'green', spin: 4 });
        ctx.skills.after(0.3, () => { if (!this.dying) ctx.spawn.spawnEnemy(i % 3 === 2 ? 'grudgeSpitter' : 'grudgeFiend', x, z, { aggro: true }); });
      }
    }, 0.6);
  }
  _enrage() {
    const ctx = this.ctx;
    this.enraged = true;
    ctx.hud.banner('為了混沌！', 'boss');
    ctx.hud.say('裂隙先鋒', '大帝說過——殺了白骨女王，混沌界就會再有一個家！', 4.5);
    ctx.audio.play('roar');
    ctx.cameraCtl.shake(0.6);
    const A = ctx.world.bossArea || { x: this.pos.x, z: this.pos.z };
    for (const s of [-1, 1]) {
      const x = A.x + s * 13, z = A.z - 6;
      const ring = ctx.magic.circle({ x, z, radius: 2.4, duration: 999, color: 'green', spin: 2 });
      this.rifts.push({ x, z, t: 2, ring });
    }
  }
  _riftTick(dt) {
    const ctx = this.ctx;
    for (const r of this.rifts) {
      r.t -= dt;
      if (Math.random() < dt * 6) ctx.particles.emit({ x: r.x, y: 0.6, z: r.z, count: 2, radius: 1.4, speed: 0.6, up: 2.5, color: TEAL, size: 0.35, life: 0.6 });
      if (r.t <= 0) {
        r.t = 7;
        const live = ctx.enemies.filter((e) => e.alive && !e.dying && !e.structure).length;
        if (live < 26) ctx.spawn.spawnEnemy('grudgeFiend', r.x + (Math.random() - 0.5) * 2, r.z + (Math.random() - 0.5) * 2, { aggro: true });
      }
    }
  }
  _closeRifts() {
    for (const r of this.rifts) if (r.ring) r.ring.dur = Math.min(r.ring.dur, r.ring.t + 0.6);
    this.rifts.length = 0;
  }
}
