// 第二章 Boss：瘟疫女巫。保持距離施法、詛咒毒彈、瘟疫之雨（預警）、腐霧瞬移、喚醒屍群、狂暴
import { Boss } from './Boss.js';

export class WitchBoss extends Boss {
  init(type, data, opts = {}) {
    super.init(type, data, opts);
    this.summonMarks = [0.7, 0.4];
    this.boltCd = 2.5;
    this.rainCd = 6;
    this.blinkCd = 3;
    return this;
  }
  update(dt, ctx, think) {
    this.ctx = ctx;
    if (this.dying) return super.update(dt, ctx, think);
    this.t += dt;
    this.stateT += dt;
    this.flash = Math.max(0, this.flash - dt * 6);
    this.slowT -= dt; this.gripT -= dt; this.curseT -= dt; this.rootT -= dt;
    this.boltCd -= dt; this.rainCd -= dt; this.blinkCd -= dt;
    this.move.set(0, 0, 0);
    const p = ctx.player;
    const sk = ctx.skills;
    const hpK = this.hp / this.maxHp;
    if (!this.enraged && hpK < 0.35) {
      this.enraged = true;
      this.speed *= 1.25;
      ctx.hud.banner('瘟疫女巫 陷入瘋狂！', 'boss');
      ctx.audio.play('cackle');
      ctx.cameraCtl.shake(0.5);
    }
    if (Math.random() < dt * (this.enraged ? 25 : 10)) ctx.particles.emit({ x: this.pos.x, y: 0.6 + Math.random() * 2.5, z: this.pos.z, count: 1, radius: 1, up: 1, color: 0x7dff3a, size: 0.45, life: 0.8 });
    // 血量門檻：喚醒屍群
    if (this.summonMarks.length && hpK < this.summonMarks[0] && this.state === 'chase') {
      this.summonMarks.shift();
      this._beginAct('summon', 1.6, 'cast', (k, first) => {
        if (first) {
          ctx.audio.play('cackle');
          ctx.magic.circle({ x: this.pos.x, z: this.pos.z, radius: 7, duration: 1.6, color: 'red', spin: -2 });
        }
      }, () => {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          ctx.spawn.spawnEnemy(i % 3 === 2 ? 'plagueDoctor' : 'ghoul', this.pos.x + Math.cos(a) * 6, this.pos.z + Math.sin(a) * 6, { aggro: true });
        }
        ctx.hud.toast('瘟疫女巫喚醒了村民的屍骸！', 'warn');
      }, 0.7);
    }
    const spdMul = this.slowT > 0 ? ctx.data.skills.grip.bossSlow : 1;
    switch (this.state) {
      case 'intro':
        if (!this._cackled) { this._cackled = true; ctx.audio.play('cackle'); }
        if (this.stateT > 2.2) { this.setState('chase'); this.setAnim('walk'); }
        break;
      case 'chase': {
        const tg = p.alive ? p : ctx.combat.friendliesIn(this.pos.x, this.pos.z, 20)[0];
        this.target = tg || null;
        if (!tg) { this.setAnim('idle'); break; }
        const dx = tg.pos.x - this.pos.x, dz = tg.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01;
        this.faceTo(tg.pos.x, tg.pos.z, dt, 4);
        const skills = this.data.skills;
        // 被貼近：腐霧瞬移
        if (d < 4 && this.blinkCd <= 0) {
          this._skill(skills[2], tg, d);
          this.blinkCd = this.enraged ? 4 : 6.5;
          break;
        }
        if (this.rainCd <= 0 && d < 14) {
          this._skill(skills[1], tg, d);
          this.rainCd = this.enraged ? 5 : 8;
          break;
        }
        if (this.boltCd <= 0 && d < 13) {
          this._skill(skills[0], tg, d);
          this.boltCd = this.enraged ? 2.2 : 3.2;
          break;
        }
        // 保持 7～10 的距離並繞行
        let mx, mz;
        if (d > 10) { mx = dx / d; mz = dz / d; }
        else if (d < 6.5) { mx = -dx / d; mz = -dz / d; }
        else { mx = -dz / d * 0.7; mz = dx / d * 0.7; }
        const s = this.speed * spdMul;
        this.move.set(mx * s, 0, mz * s);
        this.setAnim('walk');
        break;
      }
      case 'skill': {
        if (this.pending) this.pending(dt);
        this.at = this.stateT / (this.skillDur || 1);
        if (this.stateT >= this.skillDur) { this.pending = null; this.setState('chase'); this.setAnim('walk'); }
        break;
      }
      case 'act': {
        const k = this.stateT / this.actDur;
        this.at = k;
        if (this.actTick) { this.actTick(k, !this.actStarted); this.actStarted = true; }
        if (!this.hitDone && k >= this.actHitAt) { this.hitDone = true; if (this.actHit) this.actHit(); }
        if (this.stateT >= this.actDur) { this.setState('chase'); this.setAnim('walk'); }
        break;
      }
    }
    void sk;
    this.curSpeed = Math.hypot(this.move.x, this.move.z);
    this.phase += dt * this.curSpeed * 1.2;
    this.physics(dt, ctx.collision);
  }
  _skill(s, tg, d) {
    // 直接使用技能系統的實作（敵方版本會自動顯示預警範圍）
    this.ctx.skills._cast(this, s, tg, d, 'friendly');
  }
}
