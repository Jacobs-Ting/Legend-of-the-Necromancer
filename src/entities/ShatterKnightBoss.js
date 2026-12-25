// 第二十三章 Boss：碎鏡騎士——亡靈大帝的先鋒，第一個從血紅裂縫走出來的鏡像將領。
// 招式：碎鏡大劍（前方扇形）、鏡面衝鋒（直線衝刺）、碎鏡雨（目標周圍落下鏡片）、喚出鏡影劍士與鏡蛛。
// 生命 50%：「萬鏡崩落」——鎧甲碎裂（短暫無敵），之後招式加快、改用萬鏡崩落（由內向外擴散的兩圈碎鏡），
//   並讓兩面「鏡門殘片」插在廣場上，持續湧出鏡蛛。
// 每一擊最多造成最大生命 3% 的傷害（避免血條瞬間歸零）；被擊敗後留下鏡像碎片（可收服）。
import { Boss } from './Boss.js';
import { shatterFx } from '../systems/SummonSystem.js';

const RED = 0xff2040;
const SILVER = 0xdce4f0;
const TAUNTS = ['陛下要的不是妳的命，是妳的宇宙。', '妳的軍團有魂火？真是浪費。', '在我們的宇宙裡，白骨女王從來不會手下留情。'];

export class ShatterKnightBoss extends Boss {
  init(type, data, opts = {}) {
    super.init(type, data, opts);
    this.radius = data.radius;
    this.cameraExtra = 4;
    this.sweepCd = 2; this.chargeCd = 6; this.rainCd = 8; this.callCd = 6; this.burstCd = 10;
    this.enraged = false;
    this.tauntT = 10; this.tauntI = 0;
    this.gates = [];
    this.maxHitFrac = 0.03;
    this.hpMin = this.maxHp * 0.5;
    this.shiftT = 0;
    return this;
  }
  setVariant() {}

  update(dt, ctx) {
    this.ctx = ctx;
    if (this.dying) { this.deathT += dt; if (this.deathT > 1.6) ctx.battle.finishDeath(this); this._closeGates(); return; }
    this.t += dt; this.stateT += dt;
    this.flash = Math.max(0, this.flash - dt * 6);
    this.slowT -= dt; this.gripT -= dt; this.curseT -= dt; this.rootT -= dt;
    this.sweepCd -= dt; this.chargeCd -= dt; this.rainCd -= dt; this.callCd -= dt; this.burstCd -= dt;
    this.move.set(0, 0, 0);
    const p = ctx.player;
    if (!this.enraged && this.hp / this.maxHp <= 0.5001) this._enrage();
    if (this.shiftT > 0) { this.shiftT -= dt; if (this.shiftT <= 0) { this.invuln = false; this.hpMin = 0; } }
    this._gateTick(dt);
    this.tauntT -= dt;
    if (this.tauntT <= 0 && this.state === 'chase') { this.tauntT = 18; ctx.hud.say('碎鏡騎士', TAUNTS[this.tauntI++ % TAUNTS.length], 4); }
    const fr = this.enraged ? 0.7 : 1;
    switch (this.state) {
      case 'intro':
        this.setAnim('idle');
        if (this.stateT > 1.6) this.setState('chase');
        break;
      case 'chase': {
        if (this.shiftT > 0) { this.setAnim('idle'); break; }
        const tg = p.alive ? p : ctx.combat.friendliesIn(this.pos.x, this.pos.z, 24)[0];
        if (!tg) { this.setAnim('idle'); break; }
        const dx = tg.pos.x - this.pos.x, dz = tg.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01;
        this.faceTo(tg.pos.x, tg.pos.z, dt, 4);
        if (this.callCd <= 0) { this._call(); this.callCd = 16 * fr; break; }
        if (this.enraged && this.burstCd <= 0 && d < 12) { this._burst(); this.burstCd = 12; break; }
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
    ctx.magic.telegraph({ x: fx, z: fz, radius: 4, duration: 0.6, color: RED });
    this._beginAct('sweep', 1.0, 'attack', null, () => {
      ctx.combat.area(fx, fz, 4, this.atk * 1.3, { targetFaction: 'friendly', source: this, knock: 7, stagger: true, shake: 0.4 });
      ctx.slashes.spawn({ x: this.pos.x, y: 1.8, z: this.pos.z, yaw, radius: 6, arc: 160, color: SILVER, duration: 0.35 });
      ctx.particles.emit({ x: fx, y: 1.2, z: fz, count: 16, radius: 2, speed: 4, up: 2, color: SILVER, size: 0.2, life: 0.4 });
      ctx.audio.play('heavySwing');
    }, 0.6);
  }
  _charge(tg) {
    const ctx = this.ctx;
    const a = Math.atan2(tg.pos.x - this.pos.x, tg.pos.z - this.pos.z);
    const len = Math.min(18, Math.hypot(tg.pos.x - this.pos.x, tg.pos.z - this.pos.z) + 3);
    const sx = this.pos.x, sz = this.pos.z;
    for (let i = 1; i <= 5; i++) ctx.magic.telegraph({ x: sx + Math.sin(a) * len * (i / 5), z: sz + Math.cos(a) * len * (i / 5), radius: 1.8, duration: 0.7, color: RED });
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
      if (Math.random() < 0.6) ctx.particles.emit({ x, y: 0.6, z, count: 4, radius: 0.8, speed: 3, up: 2, color: SILVER, size: 0.22, life: 0.4 });
    }, () => { ctx.audio.play('roar'); ctx.cameraCtl.shake(0.3); }, 0.5);
  }
  _rain(tg) {
    const ctx = this.ctx;
    const n = this.enraged ? 7 : 5;
    this._beginAct('rain', 1.0, 'cast', (k, first) => { if (first) ctx.audio.play('magic'); }, () => {
      for (let i = 0; i < n; i++) ctx.skills.after(i * 0.18, () => {
        if (this.dying) return;
        const x = tg.pos.x + (i === 0 ? 0 : (Math.random() - 0.5) * 9), z = tg.pos.z + (i === 0 ? 0 : (Math.random() - 0.5) * 9);
        ctx.magic.telegraph({ x, z, radius: 1.8, duration: 0.9, color: RED });
        ctx.skills.after(0.9, () => {
          if (this.dying) return;
          ctx.combat.area(x, z, 1.8, this.atk * 1.0, { targetFaction: 'friendly', source: this, stagger: true });
          ctx.skills.spike(x, z, { scale: 1.1 });
          ctx.particles.emit({ x, y: 0.6, z, count: 18, radius: 0.6, speed: 5, up: 4, color: SILVER, size: 0.22, life: 0.5 });
        });
      });
    }, 0.6);
  }
  /** 萬鏡崩落（第二階段）：大劍插進地面，兩圈碎鏡由內向外擴散——站在兩圈之間的縫隙裡就能躲開 */
  _burst() {
    const ctx = this.ctx;
    const x = this.pos.x, z = this.pos.z;
    ctx.magic.telegraph({ x, z, radius: 4.5, duration: 0.9, color: RED });
    this._beginAct('burst', 1.6, 'cast', (k, first) => { if (first) { ctx.audio.play('magic'); ctx.hud.toast('萬鏡崩落——兩圈碎鏡會向外擴散', 'warn'); } }, () => {
      ctx.combat.area(x, z, 4.5, this.atk * 1.2, { targetFaction: 'friendly', source: this, knock: 8, stagger: true, shake: 0.5 });
      shatterFx(ctx, x, z, 2.2, RED);
      // 外圈：0.8 秒後在 9～12 的環上落下
      ctx.skills.after(0.15, () => { for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; ctx.magic.telegraph({ x: x + Math.cos(a) * 10.5, z: z + Math.sin(a) * 10.5, radius: 1.8, duration: 0.8, color: RED }); } });
      ctx.skills.after(0.95, () => {
        if (this.dying) return;
        for (const u of ctx.combat.friendliesIn(x, z, 12.3)) { const dd = Math.hypot(u.pos.x - x, u.pos.z - z); if (dd > 8.7) ctx.combat.damage(u, this.atk * 1.1, { source: this, stagger: true, knock: 5 }); }
        for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; ctx.skills.spike(x + Math.cos(a) * 10.5, z + Math.sin(a) * 10.5, { scale: 0.9, dur: 1 }); }
        ctx.audio.play('crystal');
      });
    }, 0.55);
  }
  _call() {
    const ctx = this.ctx;
    this._beginAct('call', 1.2, 'cast', (k, first) => { if (first) { ctx.audio.play('growl'); ctx.hud.toast('碎鏡騎士從鎧甲的鏡面裡喚出鏡像士兵', 'warn'); } }, () => {
      const n = this.enraged ? 5 : 4;
      for (let i = 0; i < n; i++) {
        const a = this.yaw + (i - (n - 1) / 2) * 0.6, x = this.pos.x + Math.sin(a) * 4, z = this.pos.z + Math.cos(a) * 4;
        ctx.magic.circle({ x, z, radius: 1.2, duration: 0.8, color: 'crimson', spin: 4 });
        ctx.skills.after(0.3, () => { if (!this.dying) ctx.spawn.spawnEnemy(i % 2 ? 'mirrorSpider' : 'mirrorBlade', x, z, { aggro: true }); });
      }
    }, 0.6);
  }
  _enrage() {
    const ctx = this.ctx;
    this.enraged = true;
    // 鎧甲碎裂：短暫無敵，結束後解鎖剩下的血量
    this.invuln = true; this.shiftT = 2.5;
    this.setState('chase');
    ctx.hud.banner('萬鏡崩落', 'boss');
    ctx.hud.say('碎鏡騎士', '……碎了也無所謂。鏡子碎了，就變成更多面鏡子。', 4.5);
    shatterFx(ctx, this.pos.x, this.pos.z, 2.6, RED);
    ctx.audio.play('roar');
    ctx.cameraCtl.shake(0.6);
    const A = ctx.world.bossArea || { x: this.pos.x, z: this.pos.z };
    for (const s of [-1, 1]) {
      const x = A.x + s * 13, z = A.z - 5;
      const ring = ctx.magic.circle({ x, z, radius: 2.4, duration: 999, color: 'crimson', spin: 2 });
      this.gates.push({ x, z, t: 2, ring });
    }
  }
  _gateTick(dt) {
    const ctx = this.ctx;
    for (const r of this.gates) {
      r.t -= dt;
      if (Math.random() < dt * 6) ctx.particles.emit({ x: r.x, y: 0.6, z: r.z, count: 2, radius: 1.4, speed: 0.6, up: 2.5, color: RED, size: 0.3, life: 0.6 });
      if (r.t <= 0) {
        r.t = 7;
        const live = ctx.enemies.filter((e) => e.alive && !e.dying && !e.structure).length;
        if (live < 24) ctx.spawn.spawnEnemy('mirrorSpider', r.x + (Math.random() - 0.5) * 2, r.z + (Math.random() - 0.5) * 2, { aggro: true });
      }
    }
  }
  _closeGates() {
    for (const r of this.gates) if (r.ring) r.ring.dur = Math.min(r.ring.dur, r.ring.t + 0.6);
    this.gates.length = 0;
  }
}
