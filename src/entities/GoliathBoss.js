// 第十一章 Boss：攻城巨神・歌利亞（無法收伏）
// 它的目標不是女主角，而是屏蔽塔：緩慢走向最近的塔，靠近後以雙聯砲轟擊塔身。
// 女主角靠近時：重拳、踐踏；遠距離：肩砲齊射。50% 投下無人機，25% 反應爐過載（移動與攻擊加速）。
import { Boss } from './Boss.js';

export class GoliathBoss extends Boss {
  init(type, data, opts = {}) {
    super.init(type, data, opts);
    this.radius = data.radius;
    this.cameraExtra = 8;
    this.punchCd = 2; this.stompCd = 4; this.barrageCd = 5; this.siegeCd = 3;
    this.dropMarks = [0.5];
    this.overdrive = false;
    this._onActEnd = null;
    return this;
  }
  setVariant() {}

  update(dt, ctx) {
    this.ctx = ctx;
    if (this.dying) {
      this.deathT += dt;
      if (Math.random() < dt * 14) { ctx.particles.emit({ x: this.pos.x + (Math.random() - 0.5) * 5, y: 1 + Math.random() * 7, z: this.pos.z + (Math.random() - 0.5) * 5, count: 14, radius: 0.6, speed: 6, up: 3, color: 0xffa040, size: 0.45, life: 0.5, gravity: 6 }); if (Math.random() < 0.4) ctx.audio.play('explode'); }
      if (this.deathT > 2.6) ctx.battle.finishDeath(this);
      return;
    }
    this.t += dt; this.stateT += dt;
    this.flash = Math.max(0, this.flash - dt * 6);
    this.slowT -= dt; this.gripT -= dt; this.curseT -= dt; this.rootT -= dt;
    this.punchCd -= dt; this.stompCd -= dt; this.barrageCd -= dt; this.siegeCd -= dt;
    this.move.set(0, 0, 0);
    const p = ctx.player;
    const hpK = this.hp / this.maxHp;
    if (this.dropMarks.length && hpK < this.dropMarks[0] && this.state === 'chase') {
      this.dropMarks.shift();
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; ctx.spawn.spawnEnemy('reaperDrone', this.pos.x + Math.cos(a) * 6, this.pos.z + Math.sin(a) * 6, { aggro: true, targetDefense: true }); }
      ctx.hud.toast('歌利亞投下了收割無人機！', 'warn');
    }
    if (!this.overdrive && hpK < 0.25) {
      this.overdrive = true; this.speed *= 1.35;
      ctx.hud.banner('歌利亞 反應爐過載！', 'boss');
      ctx.audio.play('roar', { big: true });
    }
    if (this.overdrive && Math.random() < dt * 16) ctx.particles.emit({ x: this.pos.x, y: 7, z: this.pos.z - 1, count: 1, radius: 0.6, speed: 2, up: 3, color: 0x40e8ff, size: 0.4, life: 0.5 });
    switch (this.state) {
      case 'intro':
        this.setAnim('spawn');
        if (!this._roared && this.stateT > 0.6) { this._roared = true; ctx.audio.play('roar', { big: true }); ctx.cameraCtl.shake(1); }
        if (this.stateT > 2) { this.setState('chase'); this.setAnim('walk'); }
        break;
      case 'chase': {
        const od = this.overdrive ? 0.7 : 1;
        const pd = p.alive ? Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z) : Infinity;
        // 近身：女主角優先
        if (pd < 6.5) {
          this.faceTo(p.pos.x, p.pos.z, dt, 2);
          if (this.stompCd <= 0) { this._stomp(); this.stompCd = 7 * od; break; }
          if (this.punchCd <= 0) { this._punch(p); this.punchCd = 3 * od; break; }
        }
        if (pd < 22 && this.barrageCd <= 0) { this._barrage(p); this.barrageCd = 9 * od; break; }
        // 攻城：走向最近的屏蔽塔
        const tw = ctx.defense ? ctx.defense.nearestTower(this.pos.x, this.pos.z) : null;
        const tg = tw || (p.alive ? p : null);
        if (!tg) { this.setAnim('idle'); break; }
        const dx = tg.pos.x - this.pos.x, dz = tg.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01;
        this.faceTo(tg.pos.x, tg.pos.z, dt, 1.4);
        if (tw && d < 13 && this.siegeCd <= 0) { this._siege(tw); this.siegeCd = 8 * od; break; }
        if (d > (tw ? 9 : 4)) {
          const s = this.speed * (this.slowT > 0 ? ctx.data.skills.grip.bossSlow : 1);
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
        if (this.stateT >= this.actDur) { this.setState('chase'); this.setAnim('walk'); if (this._onActEnd) { const f = this._onActEnd; this._onActEnd = null; f(); } }
        break;
      }
      default:
        if (this.stateT > 0.2) { this.setState('chase'); this.setAnim('walk'); }
    }
    this.curSpeed = Math.hypot(this.move.x, this.move.z);
    this.phase += dt * this.curSpeed * 0.7;
    this.physics(dt, ctx.collision);
  }

  _punch(p) {
    const ctx = this.ctx;
    const yaw = this.yaw, R = 6;
    ctx.magic.telegraph({ x: this.pos.x, z: this.pos.z, yaw, radius: R, arcDeg: 100, duration: 0.7, color: 0xff3a5a });
    this._beginAct('punch', 1.2, 'attack', null, () => {
      ctx.combat.area(this.pos.x, this.pos.z, R, this.atk * 1.2, { targetFaction: 'friendly', source: this, yaw, halfArc: 0.9, knock: 9, stagger: true, shake: 0.5 });
      ctx.audio.play('slam');
    }, 0.55);
  }
  _stomp() {
    const ctx = this.ctx;
    const cx = this.pos.x, cz = this.pos.z, R = 8;
    ctx.magic.telegraph({ x: cx, z: cz, radius: R, duration: 1.1, color: 0xff3a5a });
    this._beginAct('stomp', 1.6, 'skill', null, () => {
      ctx.combat.area(cx, cz, R, this.atk * 1.4, { targetFaction: 'friendly', source: this, knock: 11, lift: 5, stagger: true, shake: 1 });
      ctx.slashes.spawn({ x: cx, y: 0.2, z: cz, radius: 1, ring: true, grow: R, color: 0xff7040, duration: 0.45 });
      ctx.particles.emit({ x: cx, y: 0.3, z: cz, count: 60, radius: R * 0.7, speed: 5, up: 3, color: 0x6a6a72, size: 0.9, size1: 1.6, life: 0.9, gravity: 4 });
      ctx.audio.play('slam');
    }, 0.7);
  }
  /** 肩砲齊射：朝女主角周圍落彈 */
  _barrage(p) {
    const ctx = this.ctx;
    const pts = [];
    const n = this.overdrive ? 9 : 6;
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, r = i === 0 ? 0 : 2 + Math.random() * 5; pts.push([p.pos.x + Math.cos(a) * r, p.pos.z + Math.sin(a) * r]); }
    for (const [x, z] of pts) ctx.magic.telegraph({ x, z, radius: 2.2, duration: 1.3, color: 0xff3a5a });
    this._beginAct('barrage', 1.8, 'cast', (k, first) => { if (first) ctx.audio.play('magic'); }, () => {
      for (const [x, z] of pts) {
        ctx.combat.area(x, z, 2.2, this.atk * 0.9, { targetFaction: 'friendly', source: this, knock: 4, stagger: true });
        ctx.particles.emit({ x, y: 0.4, z, count: 20, radius: 0.8, speed: 6, up: 3, color: 0xff8030, size: 0.5, life: 0.5 });
      }
      ctx.cameraCtl.shake(0.5); ctx.audio.play('explode');
    }, 0.72);
  }
  /** 攻城砲擊：鎖定屏蔽塔 */
  _siege(tw) {
    const ctx = this.ctx;
    const x = tw.pos.x, z = tw.pos.z;
    ctx.magic.telegraph({ x, z, radius: 4, duration: 1.6, color: 0xff3a5a });
    ctx.hud.toast(`歌利亞正在砲擊 ${tw.data.name}！`, 'warn');
    this._beginAct('siege', 2.1, 'cast', (k) => {
      if (k > 0.3 && k < 0.75 && Math.random() < 0.5) ctx.particles.emit({ x: this.pos.x, y: 7.5, z: this.pos.z, count: 1, speed: 0, up: 0, dir: [(x - this.pos.x) * 2.5, 2, (z - this.pos.z) * 2.5], color: 0xffb060, size: 0.4, life: 0.4, drag: 0 });
    }, () => {
      if (tw.alive) ctx.combat.damage(tw, this.atk * 3.2, { source: this });
      ctx.combat.area(x, z, 4, this.atk * 0.8, { targetFaction: 'friendly', source: this, knock: 6, stagger: true });
      ctx.particles.emit({ x, y: 2, z, count: 50, radius: 2, speed: 7, up: 4, color: 0xff8030, size: 0.6, life: 0.6 });
      ctx.cameraCtl.shake(0.6); ctx.audio.play('explode');
    }, 0.78);
  }
}
