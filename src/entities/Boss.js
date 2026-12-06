// Boss：墓園守護者。預警範圍攻擊、地面重擊、扇形斬擊、跳躍重擊、召喚骸骨、狂暴
import { Enemy } from './Enemy.js';

export class Boss extends Enemy {
  init(type, data, opts = {}) {
    super.init(type, data, { ...opts, boss: true, aggro: true });
    this.isBoss = true;
    this.superArmor = true;
    this.summonMarks = [0.66, 0.33];
    this.enraged = false;
    this.leapCd = 8;
    this.slamCd = 4;
    this.fanCd = 2;
    this.atkDur = 1.0;
    this.setState('intro');
    this.setAnim('spawn');
    return this;
  }
  update(dt, ctx, think) {
    this.ctx = ctx;
    if (this.dying || this.state === 'hit') return super.update(dt, ctx, think);
    this.t += dt;
    this.stateT += dt;
    this.flash = Math.max(0, this.flash - dt * 6);
    this.slowT -= dt; this.gripT -= dt; this.curseT -= dt; this.rootT -= dt;
    this.leapCd -= dt; this.slamCd -= dt; this.fanCd -= dt; this.attackCd -= dt;
    this.move.set(0, 0, 0);
    const p = ctx.player;
    const sk = this.data.skills;
    const hpK = this.hp / this.maxHp;
    // 狂暴
    if (!this.enraged && hpK < 0.5) {
      this.enraged = true;
      this.speed *= 1.35;
      ctx.hud.banner('墓園守護者 狂暴化！', 'boss');
      ctx.audio.play('roar', { big: true });
      ctx.cameraCtl.shake(0.6);
    }
    if (this.enraged && Math.random() < dt * 20) ctx.particles.emit({ x: this.pos.x, y: 1 + Math.random() * 3, z: this.pos.z, count: 1, radius: 1.2, up: 2, color: 0xff3010, size: 0.5, life: 0.7 });
    // 血量門檻召喚骸骨
    if (this.summonMarks.length && hpK < this.summonMarks[0] && this.state === 'chase') {
      this.summonMarks.shift();
      this._beginAct('summon', 1.4, 'cast', (k, first) => {
        if (first) {
          ctx.audio.play('roar', { big: true });
          ctx.magic.circle({ x: this.pos.x, z: this.pos.z, radius: 6, duration: 1.4, color: 'red', spin: 2 });
        }
      }, () => {
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2;
          ctx.spawn.spawnEnemy('skeleton', this.pos.x + Math.cos(a) * 5, this.pos.z + Math.sin(a) * 5, { aggro: true });
        }
        ctx.hud.toast('墓園守護者喚醒了守墓骸骨！', 'warn');
      });
    }
    const spdMul = this.slowT > 0 ? ctx.data.skills.grip.bossSlow : 1;

    switch (this.state) {
      case 'intro':
        if (this.stateT > 2.2) { this.setState('chase'); this.setAnim('walk'); }
        break;
      case 'chase': {
        this.target = p.alive ? p : null;
        if (think) {
          const list = ctx.combat.friendliesIn(this.pos.x, this.pos.z, 3.5);
          if (list.length && (!p.alive || this.dist2To(p) > 36)) this.target = list[0];
        }
        const tg = this.target;
        if (!tg) { this.setAnim('idle'); break; }
        const dx = tg.pos.x - this.pos.x, dz = tg.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01;
        this.faceTo(tg.pos.x, tg.pos.z, dt, 3);
        const fwdX = Math.sin(this.yaw), fwdZ = Math.cos(this.yaw);
        // 遠距離：跳躍重擊
        if (d > 11 && this.leapCd <= 0) {
          const lx = tg.pos.x, lz = tg.pos.z;
          ctx.magic.telegraph({ x: lx, z: lz, radius: 4.5, duration: 1.25 });
          const sx = this.pos.x, sz = this.pos.z;
          this._beginAct('leap', 1.6, 'skill', (k) => {
            const m = Math.min(1, Math.max(0, (k - 0.2) / 0.6));
            this.pos.x = sx + (lx - sx) * m; this.pos.z = sz + (lz - sz) * m;
            this.y = Math.sin(m * Math.PI) * 5;
          }, () => {
            this.y = 0;
            ctx.combat.area(lx, lz, 4.5, this.atk * 1.5, { targetFaction: 'friendly', source: this, knock: 9, stagger: true, shake: 0.8 });
            this._impact(lx, lz, 4.5);
          }, 0.78);
          this.leapCd = this.enraged ? 7 : 11;
          break;
        }
        if (d < 5.5) {
          if (this.slamCd <= 0) {
            const cx = this.pos.x + fwdX * 2, cz = this.pos.z + fwdZ * 2, r = this.enraged ? 6 : 5;
            ctx.magic.telegraph({ x: cx, z: cz, radius: r, duration: 1.0 });
            this._beginAct('slam', 1.5, 'skill', null, () => {
              ctx.combat.area(cx, cz, r, this.atk * sk[0].mult, { targetFaction: 'friendly', source: this, knock: 10, lift: 6, stagger: true, shake: 0.9 });
              this._impact(cx, cz, r);
            }, 0.68);
            this.slamCd = this.enraged ? 5 : 7.5;
            break;
          }
          if (this.fanCd <= 0) {
            const yaw = this.yaw;
            ctx.magic.telegraph({ x: this.pos.x, z: this.pos.z, yaw, radius: 6.5, arcDeg: 140, duration: 0.75 });
            this._beginAct('fan', 1.2, 'attack', null, () => {
              ctx.combat.area(this.pos.x, this.pos.z, 6.5, this.atk * sk[1].mult, { targetFaction: 'friendly', source: this, yaw, halfArc: 1.22, knock: 7, stagger: true, shake: 0.5 });
              ctx.slashes.spawn({ x: this.pos.x, y: 1.6, z: this.pos.z, yaw, radius: 6.5, arc: 150, color: 0xff3a20, duration: 0.35 });
              ctx.audio.play('heavySwing');
            }, 0.62);
            this.fanCd = this.enraged ? 3.5 : 5;
            break;
          }
          if (this.attackCd <= 0 && d < 4.4) {
            const yaw = this.yaw;
            ctx.magic.telegraph({ x: this.pos.x, z: this.pos.z, yaw, radius: 4.6, arcDeg: 90, duration: 0.5 });
            this._beginAct('cleave', 0.95, 'attack', null, () => {
              ctx.combat.area(this.pos.x, this.pos.z, 4.6, this.atk, { targetFaction: 'friendly', source: this, yaw, halfArc: 0.8, knock: 4, shake: 0.3 });
              ctx.slashes.spawn({ x: this.pos.x, y: 1.4, z: this.pos.z, yaw, radius: 4.6, arc: 120, color: 0xff5030, duration: 0.25 });
              ctx.audio.play('heavySwing');
            }, 0.55);
            this.attackCd = this.enraged ? 1.2 : 1.8;
            break;
          }
        }
        const s = this.speed * spdMul;
        this.move.set((dx / d) * s, 0, (dz / d) * s);
        this.setAnim('walk');
        break;
      }
      case 'act': {
        const k = this.stateT / this.actDur;
        this.at = this.stateT / this.actDur;
        if (this.actTick) { this.actTick(k, !this.actStarted); this.actStarted = true; }
        if (!this.hitDone && k >= this.actHitAt) { this.hitDone = true; if (this.actHit) this.actHit(); }
        if (this.stateT >= this.actDur) { this.setState('chase'); this.setAnim('walk'); this.y = 0; }
        break;
      }
    }
    this.curSpeed = Math.hypot(this.move.x, this.move.z);
    this.phase += dt * this.curSpeed * 1.4;
    if (this.state !== 'act' || this.actName !== 'leap') this.physics(dt, ctx.collision);
    else ctx.collision.resolve(this.pos, this.radius);
  }
  _beginAct(name, dur, anim, tick, hit, hitAt = 0.6) {
    this.setState('act');
    this.actName = name;
    this.actDur = dur;
    this.actTick = tick;
    this.actHit = hit;
    this.actHitAt = hitAt;
    this.actStarted = false;
    this.atkDur = dur;
    this.setAnim(anim);
    this.t = 0;
  }
  _impact(x, z, r) {
    const ctx = this.ctx;
    ctx.audio.play('slam');
    ctx.slashes.spawn({ x, y: 0.15, z, radius: r * 0.6, ring: true, grow: r * 0.6, color: 0xff4020, duration: 0.45 });
    ctx.particles.emit({ x, y: 0.3, z, count: 50, radius: r * 0.8, speed: 5, up: 3, color: 0x8a7a6a, size: 0.9, size1: 1.8, life: 0.9, gravity: 4, colorJitter: 0.3 });
    ctx.particles.emit({ x, y: 0.3, z, count: 25, radius: r * 0.5, speed: 8, up: 5, color: 0xff5020, size: 0.35, life: 0.5 });
    ctx.bones.burst(x, 0.2, z, 6, 1.2, 1.4);
  }
}
