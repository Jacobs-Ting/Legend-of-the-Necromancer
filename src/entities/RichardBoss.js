// 第十二章 Boss（前段）：死靈博士・理查・蘭德爾
// 靈魂石義肢射出的靈魂光束（直線）、量子牢籠（標記在女主角腳下的圓）、以賽博亡靈術喚起屍傀；
// 會短距離瞬移拉開距離。50%：維生裝置過載——喚來相位刺客，招式加快，但每次施法都會咳血（自身受損）。
import { Boss } from './Boss.js';

export class RichardBoss extends Boss {
  init(type, data, opts = {}) {
    super.init(type, data, opts);
    this.radius = data.radius;
    this.cameraExtra = 2;
    this.beamCd = 2.5; this.cageCd = 5; this.raiseCd = 4; this.blinkCd = 3;
    this.overload = false;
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
    this.beamCd -= dt; this.cageCd -= dt; this.raiseCd -= dt; this.blinkCd -= dt;
    this.move.set(0, 0, 0);
    const p = ctx.player;
    const hpK = this.hp / this.maxHp;
    if (!this.overload && hpK < 0.5 && this.state === 'chase') {
      this.overload = true;
      ctx.hud.banner('維生裝置過載', 'boss');
      ctx.hud.say('理查・蘭德爾', '咳……還不夠……我還不能停下來！', 4);
      for (let i = 0; i < 2; i++) ctx.spawn.spawnEnemy('phaseStalker', this.pos.x + (i ? 5 : -5), this.pos.z + 3, { aggro: true });
    }
    switch (this.state) {
      case 'intro':
        this.setAnim('idle');
        if (this.stateT > 1.2) this.setState('chase');
        break;
      case 'chase': {
        const tg = p.alive ? p : ctx.combat.friendliesIn(this.pos.x, this.pos.z, 20)[0];
        if (!tg) { this.setAnim('idle'); break; }
        const dx = tg.pos.x - this.pos.x, dz = tg.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01;
        this.faceTo(tg.pos.x, tg.pos.z, dt, 4);
        const fr = this.overload ? 0.7 : 1;
        if (d < 4 && this.blinkCd <= 0) { this._blink(tg); this.blinkCd = 6 * fr; break; }
        if (this.raiseCd <= 0) { this._raise(); this.raiseCd = 14 * fr; break; }
        if (this.cageCd <= 0) { this._cage(tg); this.cageCd = 7 * fr; break; }
        if (d < 18 && this.beamCd <= 0) { this._beam(tg); this.beamCd = 4.2 * fr; break; }
        const s = this.speed * (this.slowT > 0 ? ctx.data.skills.grip.bossSlow : 1);
        if (d > 9) this.move.set((dx / d) * s, 0, (dz / d) * s);
        else if (d < 5) this.move.set((-dx / d) * s, 0, (-dz / d) * s);
        this.setAnim(this.move.lengthSq() > 0.1 ? 'walk' : 'idle');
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
  _cough() {
    if (!this.overload) return;
    const ctx = this.ctx;
    this.hp = Math.max(1, this.hp - this.maxHp * 0.01);
    ctx.particles.emit({ x: this.pos.x, y: 1.5, z: this.pos.z, count: 6, speed: 1.5, up: 1, color: 0xa01010, size: 0.15, life: 0.5, gravity: 6 });
  }
  _beam(tg) {
    const ctx = this.ctx;
    const a = Math.atan2(tg.pos.x - this.pos.x, tg.pos.z - this.pos.z);
    this.yaw = a;
    const sx = Math.sin(a), sz = Math.cos(a);
    for (let i = 1; i <= 7; i++) ctx.magic.telegraph({ x: this.pos.x + sx * i * 2.2, z: this.pos.z + sz * i * 2.2, radius: 1.1, duration: 0.8, color: 0x40e8ff });
    this._beginAct('beam', 1.2, 'cast', null, () => {
      for (let i = 1; i <= 7; i++) {
        const x = this.pos.x + sx * i * 2.2, z = this.pos.z + sz * i * 2.2;
        ctx.combat.area(x, z, 1.1, this.atk * 1.1, { targetFaction: 'friendly', source: this, knock: 4, stagger: true });
        ctx.particles.emit({ x, y: 1.2, z, count: 5, speed: 1, up: 0.5, color: i % 2 ? 0x40e8ff : 0xffffff, size: 0.5, life: 0.3 });
      }
      ctx.audio.play('wave');
      this._cough();
    }, 0.68);
  }
  _cage(tg) {
    const ctx = this.ctx;
    const x = tg.pos.x, z = tg.pos.z, R = 3.6;
    ctx.magic.telegraph({ x, z, radius: R, duration: 1.2, color: 0x40e8ff });
    this._beginAct('cage', 1.5, 'cast', null, () => {
      ctx.combat.area(x, z, R, this.atk * 1.3, { targetFaction: 'friendly', source: this, stagger: true });
      ctx.slashes.spawn({ x, y: 0.3, z, radius: R, ring: true, grow: 0.2, color: 0x40e8ff, duration: 0.5 });
      ctx.magic.beam({ x, z, radius: R * 0.7, height: 6, duration: 0.5, color: 0x40e8ff });
      ctx.audio.play('magic');
      this._cough();
    }, 0.8);
  }
  _raise() {
    const ctx = this.ctx;
    this._beginAct('raise', 1.6, 'cast', (k, first) => {
      if (first) ctx.hud.toast('理查喚起了靈石屍傀！', 'warn');
    }, () => {
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.random();
        const x = this.pos.x + Math.cos(a) * 5, z = this.pos.z + Math.sin(a) * 5;
        ctx.spawn.spawnEnemy('soulHusk', x, z, { aggro: true });
        ctx.magic.beam({ x, z, radius: 0.8, height: 6, duration: 0.7, color: 0x40e8ff });
      }
      this._cough();
    }, 0.6);
  }
  _blink(tg) {
    const ctx = this.ctx;
    this._beginAct('blink', 0.6, 'cast', null, () => {
      ctx.particles.emit({ x: this.pos.x, y: 1, z: this.pos.z, count: 20, radius: 0.5, speed: 2, up: 1, color: 0x40e8ff, size: 0.35, life: 0.4 });
      const a = Math.atan2(this.pos.x - tg.pos.x, this.pos.z - tg.pos.z) + (Math.random() - 0.5);
      this.pos.x += Math.sin(a) * 8; this.pos.z += Math.cos(a) * 8;
      const A = ctx.world && ctx.world.bossArea;
      if (A) { const ax = this.pos.x - A.x, az = this.pos.z - A.z, ad = Math.hypot(ax, az); if (ad > A.r) { this.pos.x = A.x + (ax / ad) * A.r; this.pos.z = A.z + (az / ad) * A.r; } }
      ctx.collision.resolve(this.pos, this.radius);
      ctx.particles.emit({ x: this.pos.x, y: 1, z: this.pos.z, count: 20, radius: 0.5, speed: 2, up: 1, color: 0x40e8ff, size: 0.35, life: 0.4 });
    }, 0.4);
  }
}
