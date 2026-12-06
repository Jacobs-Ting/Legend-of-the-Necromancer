// 第三章 Boss：墮落大天使。褻瀆聖光（三連預警）、審判迴斬、黑羽風暴、墮天俯衝；
// 60% 召喚石像鬼；30% 進入「墮落之翼」：升空無敵並降下羽刃雨，之後狂暴
import { Boss } from './Boss.js';

export class ArchangelBoss extends Boss {
  init(type, data, opts = {}) {
    super.init(type, data, opts);
    this.summonMarks = [0.6];
    this.smiteCd = 4;
    this.featherCd = 6;
    this.sweepCd = 2;
    this.diveCd = 8;
    this.ascended = false;
    return this;
  }
  update(dt, ctx, think) {
    this.ctx = ctx;
    if (this.dying) return super.update(dt, ctx, think);
    this.t += dt;
    this.stateT += dt;
    this.flash = Math.max(0, this.flash - dt * 6);
    this.slowT -= dt; this.gripT -= dt; this.curseT -= dt; this.rootT -= dt;
    this.smiteCd -= dt; this.featherCd -= dt; this.sweepCd -= dt; this.diveCd -= dt;
    this.move.set(0, 0, 0);
    const p = ctx.player;
    const hpK = this.hp / this.maxHp;
    if (Math.random() < dt * (this.enraged ? 20 : 8)) ctx.particles.emit({ x: this.pos.x, y: 1 + Math.random() * 3, z: this.pos.z, count: 1, radius: 1.2, up: 1.2, color: this.enraged ? 0xff4020 : 0xffb040, size: 0.4, life: 0.8 });

    if (this.summonMarks.length && hpK < this.summonMarks[0] && this.state === 'chase') {
      this.summonMarks.shift();
      this._beginAct('summon', 1.5, 'cast', (k, first) => {
        if (first) { ctx.audio.play('choir'); ctx.magic.circle({ x: this.pos.x, z: this.pos.z, radius: 7, duration: 1.5, color: 'gold', spin: 2 }); }
      }, () => {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          ctx.spawn.spawnEnemy(i % 2 ? 'gargoyle' : 'skeleton', this.pos.x + Math.cos(a) * 7, this.pos.z + Math.sin(a) * 7, { aggro: true });
        }
        ctx.hud.toast('墮落大天使喚醒了大教堂的石像鬼！', 'warn');
      }, 0.7);
    }
    // 墮落之翼：升空無敵 + 羽刃雨
    if (!this.ascended && hpK < 0.3 && this.state === 'chase') {
      this.ascended = true;
      this.invuln = true;
      ctx.hud.banner('墮落之翼', 'boss');
      ctx.audio.play('choir');
      ctx.cameraCtl.shake(0.6);
      this._beginAct('ascend', 4.2, 'cast', (k) => {
        this.y = Math.min(1, k * 4) * 6 * (k > 0.85 ? (1 - k) / 0.15 : 1);
        // 每 0.35 秒在女主角附近降下羽刃
        const step = Math.floor(k * 4.2 / 0.35);
        if (step !== this._rainStep && k < 0.85) {
          this._rainStep = step;
          const tx = p.pos.x + (Math.random() - 0.5) * 6, tz = p.pos.z + (Math.random() - 0.5) * 6;
          ctx.magic.telegraph({ x: tx, z: tz, radius: 2.2, duration: 0.7, color: 0xffb040 });
          ctx.skills.after(0.7, () => {
            ctx.combat.area(tx, tz, 2.2, this.atk * 0.7, { targetFaction: 'friendly', source: this, stagger: true });
            ctx.particles.emit({ x: tx, y: 0.3, z: tz, count: 16, radius: 1.5, speed: 3, up: 2, color: 0x2a2030, size: 0.6, life: 0.6 });
            ctx.slashes.spawn({ x: tx, y: 0.2, z: tz, radius: 0.8, ring: true, grow: 1.6, color: 0xffb040, duration: 0.3 });
          });
        }
      }, () => {}, 0.99);
      this._onActEnd = () => {
        this.invuln = false; this.y = 0;
        this.enraged = true; this.speed *= 1.3;
        ctx.hud.banner('墮落大天使 狂暴化！', 'boss');
      };
    }
    const spdMul = this.slowT > 0 ? ctx.data.skills.grip.bossSlow : 1;
    const sk = this.data.skills;
    switch (this.state) {
      case 'intro':
        if (!this._sang) { this._sang = true; ctx.audio.play('choir'); }
        if (this.stateT > 2.2) { this.setState('chase'); this.setAnim('walk'); }
        break;
      case 'chase': {
        const tg = p.alive ? p : ctx.combat.friendliesIn(this.pos.x, this.pos.z, 20)[0];
        this.target = tg || null;
        if (!tg) { this.setAnim('idle'); break; }
        const dx = tg.pos.x - this.pos.x, dz = tg.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01;
        this.faceTo(tg.pos.x, tg.pos.z, dt, 4);
        const cdK = this.enraged ? 0.65 : 1;
        if (d < 5.5 && this.sweepCd <= 0) { this._skill(sk[2], tg, Math.min(d, 4.9)); this.sweepCd = 5 * cdK; break; }
        if (this.smiteCd <= 0 && d < 16) { this._skill(sk[0], tg, d); this.smiteCd = 7 * cdK; break; }
        if (this.diveCd <= 0 && d > 5 && d < 12) { this._skill(sk[3], tg, d); this.diveCd = 9 * cdK; break; }
        if (this.featherCd <= 0 && d < 9) { this._skill(sk[1], tg, d); this.featherCd = 6.5 * cdK; break; }
        if (d > 3.2) {
          const s = this.speed * spdMul;
          this.move.set((dx / d) * s, 0, (dz / d) * s);
          this.setAnim('walk');
        } else this.setAnim('idle');
        break;
      }
      case 'skill': {
        if (this.pending) this.pending(dt);
        this.at = this.stateT / (this.skillDur || 1);
        if (this.stateT >= this.skillDur) { this.pending = null; this.setState('chase'); this.setAnim('walk'); this.y = 0; }
        break;
      }
      case 'act': {
        const k = this.stateT / this.actDur;
        this.at = k;
        if (this.actTick) { this.actTick(k, !this.actStarted); this.actStarted = true; }
        if (!this.hitDone && k >= this.actHitAt) { this.hitDone = true; if (this.actHit) this.actHit(); }
        if (this.stateT >= this.actDur) {
          this.setState('chase'); this.setAnim('walk');
          if (this._onActEnd) { const f = this._onActEnd; this._onActEnd = null; f(); }
        }
        break;
      }
    }
    this.curSpeed = Math.hypot(this.move.x, this.move.z);
    this.phase += dt * this.curSpeed * 1.3;
    if (this.state === 'act' && this.actName === 'ascend') ctx.collision.resolve(this.pos, this.radius);
    else this.physics(dt, ctx.collision);
  }
  _skill(s, tg, d) { this.ctx.skills._cast(this, s, tg, d, 'friendly'); }
}
