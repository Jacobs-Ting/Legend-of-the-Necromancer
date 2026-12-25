// 第二十一章 Boss：混沌親衛統帥——守在王座之門前的最後一道牆。
// 招式：長戟橫掃（前方扇形）、盾牌衝鋒（直線衝撞）、戟刺（三連直線突刺）、召來親衛（掠奪者與鏡像幻影）。
// 生命 60% 與 30%：「王座之盾」——兩名親衛旗手出現，旗手存活時統帥只承受 25% 的傷害。
// 他是「軍閥」（data.warlord）：靠近他的混沌亡靈侵蝕加速。被擊敗後留下維度印記（可收服，佔 3 格）。
import { Boss } from './Boss.js';

const TEAL = 0x30ffc8;

export class ChaosMarshalBoss extends Boss {
  init(type, data, opts = {}) {
    super.init(type, data, opts);
    this.radius = data.radius;
    this.cameraExtra = 4;
    this.sweepCd = 2; this.chargeCd = 6; this.thrustCd = 4; this.callCd = 8;
    this.shieldMarks = [0.6, 0.3];
    this.bearers = [];
    this.shieldFx = null;
    return this;
  }
  setVariant() {}

  update(dt, ctx) {
    this.ctx = ctx;
    if (this.dying) { this.deathT += dt; if (this.deathT > 1.6) ctx.battle.finishDeath(this); this._dropShield(); return; }
    this.t += dt; this.stateT += dt;
    this.flash = Math.max(0, this.flash - dt * 6);
    this.slowT -= dt; this.gripT -= dt; this.curseT -= dt; this.rootT -= dt;
    this.sweepCd -= dt; this.chargeCd -= dt; this.thrustCd -= dt; this.callCd -= dt;
    this.move.set(0, 0, 0);
    const p = ctx.player;
    const hpK = this.hp / this.maxHp;
    if (this.shieldMarks.length && hpK <= this.shieldMarks[0]) { this.shieldMarks.shift(); this._raiseShield(); }
    this._shieldTick();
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
        if (this.callCd <= 0) { this._call(); this.callCd = 17; break; }
        if (d < 5 && this.sweepCd <= 0) { this._sweep(); this.sweepCd = 3; break; }
        if (d > 8 && this.chargeCd <= 0) { this._charge(tg); this.chargeCd = 8; break; }
        if (d < 12 && this.thrustCd <= 0) { this._thrust(tg); this.thrustCd = 6; break; }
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
    const ctx = this.ctx, yaw = this.yaw;
    const fx = this.pos.x + Math.sin(yaw) * 3, fz = this.pos.z + Math.cos(yaw) * 3;
    ctx.magic.telegraph({ x: fx, z: fz, radius: 4.4, duration: 0.6, color: TEAL });
    this._beginAct('sweep', 1.0, 'attack', null, () => {
      ctx.combat.area(fx, fz, 4.4, this.atk * 1.3, { targetFaction: 'friendly', source: this, knock: 8, stagger: true, shake: 0.4 });
      ctx.slashes.spawn({ x: this.pos.x, y: 1.8, z: this.pos.z, yaw, radius: 6.5, arc: 170, color: TEAL, duration: 0.35 });
      ctx.audio.play('heavySwing');
    }, 0.6);
  }
  _charge(tg) {
    const ctx = this.ctx;
    const a = Math.atan2(tg.pos.x - this.pos.x, tg.pos.z - this.pos.z);
    const len = Math.min(18, Math.hypot(tg.pos.x - this.pos.x, tg.pos.z - this.pos.z) + 3);
    const sx = this.pos.x, sz = this.pos.z;
    for (let i = 1; i <= 5; i++) ctx.magic.telegraph({ x: sx + Math.sin(a) * len * (i / 5), z: sz + Math.cos(a) * len * (i / 5), radius: 1.8, duration: 0.8, color: TEAL });
    this.yaw = a;
    const hit = new Set();
    this._beginAct('charge', 1.4, 'walk', (k) => {
      if (k < 0.55) return;
      const q = (k - 0.55) / 0.45;
      this.pos.x = sx + Math.sin(a) * len * q; this.pos.z = sz + Math.cos(a) * len * q;
      for (const u of ctx.combat.friendliesIn(this.pos.x, this.pos.z, 2.2)) { if (hit.has(u)) continue; hit.add(u); ctx.combat.damage(u, this.atk * 1.5, { source: this, knock: 12, stagger: true }); }
    }, () => { ctx.audio.play('roar'); ctx.cameraCtl.shake(0.3); }, 0.55);
  }
  _thrust(tg) {
    const ctx = this.ctx;
    const a = Math.atan2(tg.pos.x - this.pos.x, tg.pos.z - this.pos.z);
    this.yaw = a;
    this._beginAct('thrust', 1.5, 'attack', (k, first) => {
      if (!first) return;
      for (let n = 0; n < 3; n++) ctx.skills.after(0.35 + n * 0.32, () => {
        if (this.dying) return;
        const aa = a + (n - 1) * 0.25;
        const pts = [1, 2, 3, 4].map((i) => ({ x: this.pos.x + Math.sin(aa) * i * 2, z: this.pos.z + Math.cos(aa) * i * 2 }));
        for (const q of pts) ctx.magic.telegraph({ x: q.x, z: q.z, radius: 1.1, duration: 0.35, color: TEAL });
        ctx.skills.after(0.35, () => {
          if (this.dying) return;
          const hit = new Set();
          for (const q of pts) for (const u of ctx.combat.friendliesIn(q.x, q.z, 1.2)) { if (hit.has(u)) continue; hit.add(u); ctx.combat.damage(u, this.atk * 0.9, { source: this, knock: 4 }); }
          ctx.slashes.spawn({ x: this.pos.x, y: 1.6, z: this.pos.z, yaw: aa, radius: 8, arc: 10, color: TEAL, duration: 0.2 });
          ctx.audio.play('swing', { pitch: 0.8 });
        });
      });
    }, null, 1);
  }
  _call() {
    const ctx = this.ctx;
    this._beginAct('call', 1.2, 'cast', (k, first) => { if (first) { ctx.hud.toast('混沌親衛統帥召來了親衛', 'warn'); ctx.audio.play('eventHorn'); } }, () => {
      const list = ['dimRaider', 'dimRaider', '$mirror', '$mirror'];
      list.forEach((t, i) => {
        const a = this.yaw + (i - 1.5) * 0.7, x = this.pos.x + Math.sin(a) * 5, z = this.pos.z + Math.cos(a) * 5;
        ctx.magic.circle({ x, z, radius: 1.3, duration: 0.8, color: t === '$mirror' ? 'red' : 'green', spin: 4 });
        ctx.skills.after(0.3, () => { if (!this.dying) ctx.spawn.spawnEnemy(t, x, z, { aggro: true }); });
      });
    }, 0.6);
  }
  _raiseShield() {
    const ctx = this.ctx;
    ctx.hud.banner('王座之盾', 'boss');
    ctx.hud.say('混沌親衛統帥', '旗手！為大帝築起盾牆！', 3.6);
    ctx.audio.play('ritual');
    for (const s of [-1, 1]) {
      const x = this.pos.x + s * 8, z = this.pos.z + 3;
      ctx.magic.circle({ x, z, radius: 1.6, duration: 1, color: 'green', spin: 4 });
      const e = ctx.spawn.spawnEnemy('hateHerald', x, z, { aggro: true, hpMult: 3.5 });
      if (e) { e.isElite = true; this.bearers.push(e); }
    }
    this.armor = 0.25;
    if (!this.shieldFx) this.shieldFx = ctx.magic.circle({ x: this.pos.x, z: this.pos.z, radius: 3.4, duration: 999, color: 'gold', spin: 1.5, follow: this });
    ctx.hud.toast('親衛旗手存活時，統帥只承受 25% 的傷害——先擊倒旗手！', 'warn');
  }
  _shieldTick() {
    if (!this.bearers.length) return;
    this.bearers = this.bearers.filter((e) => e.alive && !e.dying);
    if (!this.bearers.length) {
      this._dropShield();
      this.ctx.hud.toast('盾牆崩潰了！', 'good');
      this.ctx.audio.play('boneBreak');
    }
  }
  _dropShield() {
    this.armor = undefined;
    if (this.shieldFx) { this.shieldFx.dur = Math.min(this.shieldFx.dur, this.shieldFx.t + 0.5); this.shieldFx = null; }
  }
}
