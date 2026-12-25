// 召喚魔物：具獨立狀態機的友軍單位
// 狀態：Idle / FollowPlayer / SearchTarget / MoveToTarget / Attack / CastSkill / ReturnToPlayer / Hit / Death
import { Unit } from './Unit.js';

const _n = [];
const notSelf = (self) => (u) => u !== self && u.alive && !u.dying && !u.structure;

export class SummonedMonster extends Unit {
  init(type, data, opts = {}) {
    super.init(type, data, 'friendly', opts);
    this.clone = false; this.shardGroup = null; this.expireT = undefined; this.renderFaction = null;
    this.erosion = 0; this.frenzy = 0; this.frenzyT = 0; this.rampageT = 0; this.guardUntil = 0;
    this.ally = false; this.dismissed = false; this.aegisCd = undefined; this.aegisT = 0; this._armor0 = undefined; this.armor = undefined;
    this.skillUnlocked = !!opts.skillUnlocked;
    this.advanced = !!opts.advanced;
    this.atkDur = data.roleKey === 'ranged' ? 0.9 : data.roleKey === 'tank' ? 1.0 : 0.7;
    this.ranged = data.roleKey === 'ranged';
    this.role = data.roleKey;
    this.slotX = this.pos.x; this.slotZ = this.pos.z;
    this.sepX = 0; this.sepZ = 0;
    this.skillCd = 1.5;
    this.setState('Spawn');
    this.setAnim('spawn');
    return this;
  }
  update(dt, ctx, think) {
    this.t += dt;
    this.at = this.t / (this.state === 'CastSkill' ? (this.skillDur || 1) : this.atkDur);
    this.stateT += dt;
    this.flash = Math.max(0, this.flash - dt * 6);
    this.attackCd -= dt; this.skillCd -= dt; this.buffT -= dt; this.slowT -= dt; this.curseT -= dt;
    if (this.dying) {
      this.deathT += dt;
      this.move.set(0, 0, 0);
      this.physics(dt, ctx.collision);
      if (this.deathT > 0.55) ctx.battle.finishDeath(this);
      return;
    }
    this.move.set(0, 0, 0);
    const army = ctx.army;
    const p = ctx.player;
    const spd = this.speed * (this.buffT > 0 ? 1.25 : 1) * (this.slowT > 0 ? 0.6 : 1);
    // 跟不上主角時加速
    const dP2 = this.dist2To(p);
    const catchup = dP2 > 18 * 18 ? 1.8 : 1;

    if (this.state === 'hit' || this.state === 'Hit') {
      if (this.stateT > 0.25) this.setState('SearchTarget');
    } else if (this.state === 'Spawn') {
      if (this.stateT > 0.9) this.setState('FollowPlayer');
    } else if (this.state === 'Attack') {
      const tg = this.target;
      if (tg) this.faceTo(tg.pos.x, tg.pos.z, dt, 8);
      const atkSpeed = this.skillUnlocked ? 1.2 : 1;
      if (!this.hitDone && this.stateT >= this.atkDur * 0.5 / atkSpeed) {
        this.hitDone = true;
        if (tg && tg.alive && !tg.dying) {
          if (this.ranged) ctx.skills.shadowBolt(this, tg);
          else {
            const reach = this.data.attackRange + tg.radius + this.radius * 0.5 + 0.6;
            if (this.dist2To(tg) <= reach * reach) {
              const dx = tg.pos.x - this.pos.x, dz = tg.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 1;
              ctx.combat.damage(tg, this.atk, { source: this, kx: dx / d, kz: dz / d, knock: this.role === 'tank' ? 3 : 1, stagger: this.role !== 'assault' || Math.random() < 0.5 });
              if (Math.random() < 0.4) ctx.audio.play('boneHit');
            }
          }
        }
      }
      if (this.stateT >= this.atkDur / atkSpeed) {
        this.attackCd = this.data.attackCooldown * (this.buffT > 0 ? 0.6 : 1) / (1 + (this.frenzyAspd || 0));
        this.setState('MoveToTarget');
      }
    } else if (this.state === 'CastSkill') {
      if (this.pending) this.pending(dt);
      if (this.stateT >= this.skillDur) { this.pending = null; this.setState('MoveToTarget'); }
    } else {
      if (think) army.think(this);
      const s = this.state;
      if (s === 'FollowPlayer' || s === 'ReturnToPlayer' || s === 'Idle') {
        const dx = this.slotX - this.pos.x, dz = this.slotZ - this.pos.z, d = Math.hypot(dx, dz);
        if (d > 0.7) {
          const k = Math.min(1, d / 2.5) * (s === 'ReturnToPlayer' ? 1.5 : 1) * catchup;
          this.move.set((dx / d) * spd * k, 0, (dz / d) * spd * k);
          this.faceTo(this.slotX, this.slotZ, dt, 8);
          this.setAnim('walk');
          if (s === 'Idle') this.state = 'FollowPlayer';
        } else {
          this.faceTo(this.pos.x + Math.sin(p.yaw), this.pos.z + Math.cos(p.yaw), dt, 3);
          this.setAnim('idle');
          if (s === 'ReturnToPlayer') army.arrived(this);
          this.state = s === 'ReturnToPlayer' ? 'ReturnToPlayer' : 'Idle';
        }
      } else if (s === 'MoveToTarget' || s === 'SearchTarget') {
        const tg = this.target;
        if (!tg || !tg.alive || tg.dying) { this.setState('SearchTarget'); army.think(this); }
        else {
          const dx = tg.pos.x - this.pos.x, dz = tg.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01;
          this.faceTo(tg.pos.x, tg.pos.z, dt, 8);
          if (this.skillCd <= 0 && ctx.skills.summonSkill(this, tg, d)) { /* 施放技能 */ }
          else if (this.ranged) {
            if (d > this.data.attackRange * 0.9) { this.move.set((dx / d) * spd, 0, (dz / d) * spd); this.setAnim('walk'); }
            else { this.setAnim('idle'); if (this.attackCd <= 0) { this.setState('Attack'); this.setAnim('cast'); } }
          } else {
            const reach = this.data.attackRange + tg.radius + this.radius * 0.5;
            if (d <= reach) { this.setAnim('idle'); if (this.attackCd <= 0) { this.setState('Attack'); this.setAnim('attack'); } }
            else {
              let gx = tg.pos.x + Math.sin(this.slot) * reach * 0.8, gz = tg.pos.z + Math.cos(this.slot) * reach * 0.8;
              const gdx = gx - this.pos.x, gdz = gz - this.pos.z, gd = Math.hypot(gdx, gdz) || 0.01;
              this.move.set((gdx / gd) * spd * catchup, 0, (gdz / gd) * spd * catchup);
              this.setAnim('walk');
            }
          }
        }
      }
    }
    // 分離力
    if (think) {
      const nb = ctx.grid.query(this.pos.x, this.pos.z, this.radius * 2.4, _n, notSelf(this));
      let sx = 0, sz = 0;
      for (const o of nb) {
        const dx = this.pos.x - o.pos.x, dz = this.pos.z - o.pos.z;
        const d2 = dx * dx + dz * dz + 0.01;
        const rr = (this.radius + o.radius) * (o.faction === this.faction ? 1.15 : 1);
        if (d2 < rr * rr) { const d = Math.sqrt(d2); sx += (dx / d) * (rr - d); sz += (dz / d) * (rr - d); }
      }
      // 避免與主角重疊
      const px = this.pos.x - p.pos.x, pz = this.pos.z - p.pos.z, pd2 = px * px + pz * pz + 0.01;
      const pr = this.radius + 0.8;
      if (pd2 < pr * pr) { const d = Math.sqrt(pd2); sx += (px / d) * (pr - d) * 1.5; sz += (pz / d) * (pr - d) * 1.5; }
      this.sepX = sx * 5; this.sepZ = sz * 5;
    }
    this.move.x += this.sepX; this.move.z += this.sepZ;
    this.curSpeed = Math.hypot(this.move.x, this.move.z);
    this.phase += dt * this.curSpeed * (this.model === 'hound' ? 1.2 : 1.9);
    // 進階外觀：靈魂光暈
    if (this.advanced && Math.random() < dt * 6) ctx.particles.emit({ x: this.pos.x, y: 0.5 + Math.random() * 1.5 * this.scale + this.fly, z: this.pos.z, count: 1, radius: 0.5, up: 0.8, color: 0xc080ff, size: 0.3, life: 0.8 });
    this.physics(dt, ctx.collision);
  }
}
