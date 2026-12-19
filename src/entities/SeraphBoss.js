// 第十章 Boss：守護程序・撒拉弗（可收伏：擊敗後掉落晶片）
// 資料光刃（扇形光刃）、審判光柱（標記落下）、六翼橫掃（近身）；
// 數位死靈術：複製女主角出戰的賽博亡靈，變成與她為敵的鏡像部隊（一段時間後消散）。
// 50% 起：鏡像部隊存在時，撒拉弗幾乎不受傷害（必須先擊破鏡像）；25%：全面演算（招式更頻繁）。
import { Boss } from './Boss.js';

export class SeraphBoss extends Boss {
  init(type, data, opts = {}) {
    super.init(type, data, opts);
    this.radius = data.radius;
    this.cameraExtra = 6;
    this.bladeCd = 2.5; this.judgeCd = 5; this.sweepCd = 3; this.mirrorCd = 5;
    this.mirrors = [];
    this.linked = false;
    this.fullCalc = false;
    this.armor = 1;
    this._onActEnd = null;
    return this;
  }
  setVariant() {}

  update(dt, ctx, think) {
    this.ctx = ctx;
    if (this.dying) {
      this.deathT += dt;
      this._clearMirrors();
      if (Math.random() < dt * 25) ctx.particles.emit({ x: this.pos.x + (Math.random() - 0.5) * 3, y: 2 + Math.random() * 4, z: this.pos.z + (Math.random() - 0.5) * 3, count: 2, speed: 1, up: 3, color: Math.random() < 0.5 ? 0x9ff0ff : 0xffffff, size: 0.3, life: 1 });
      if (this.deathT > 2.4) ctx.battle.finishDeath(this);
      return;
    }
    this.t += dt;
    this.stateT += dt;
    this.flash = Math.max(0, this.flash - dt * 6);
    this.slowT -= dt; this.gripT -= dt; this.curseT -= dt; this.rootT -= dt;
    this.bladeCd -= dt; this.judgeCd -= dt; this.sweepCd -= dt; this.mirrorCd -= dt;
    this.move.set(0, 0, 0);
    const p = ctx.player;
    const hpK = this.hp / this.maxHp;
    // 鏡像部隊：到時消散
    for (const m of this.mirrors) {
      if (!m.alive || m.dying) continue;
      m.expireT -= dt;
      if (m.expireT <= 0) ctx.combat.damage(m, m.hp + 99999, { source: this, noNumber: true });
    }
    this.mirrors = this.mirrors.filter((m) => m.active && m.alive && !m.dying);
    // 50%：鏡像連結護盾
    if (!this.linked && hpK < 0.5) {
      this.linked = true;
      ctx.hud.banner('鏡像連結：先擊破鏡像部隊！', 'boss');
      ctx.hud.say('啟示錄', '妳的軍團，現在也是我的了。', 3.5);
      this.mirrorCd = Math.min(this.mirrorCd, 0.5);
    }
    if (!this.fullCalc && hpK < 0.25) {
      this.fullCalc = true;
      ctx.hud.banner('全面演算', 'boss');
      ctx.audio.play('roar', { big: true });
    }
    const shielded = this.linked && this.mirrors.length > 0;
    this.armor = shielded ? 0.15 : 1;
    if (shielded && Math.random() < dt * 12) {
      const m = this.mirrors[Math.floor(Math.random() * this.mirrors.length)];
      ctx.particles.emit({ x: m.pos.x, y: 1.4, z: m.pos.z, count: 1, speed: 0, up: 0, dir: [(this.pos.x - m.pos.x) * 1.4, 3, (this.pos.z - m.pos.z) * 1.4], color: 0x9ff0ff, size: 0.3, life: 0.7, drag: 0 });
    }
    if (shielded && Math.random() < dt * 4) ctx.slashes.spawn({ x: this.pos.x, y: 2.6, z: this.pos.z, radius: 2.2, ring: true, grow: 0.4, color: 0x9ff0ff, duration: 0.3 });

    switch (this.state) {
      case 'intro':
        this.setAnim('spawn');
        if (!this._roared && this.stateT > 0.5) { this._roared = true; ctx.audio.play('magic'); ctx.cameraCtl.shake(0.4); }
        if (this.stateT > 1.8) { this.setState('chase'); this.setAnim('idle'); }
        break;
      case 'chase': {
        const tg = p.alive ? p : ctx.combat.friendliesIn(this.pos.x, this.pos.z, 24)[0];
        if (!tg) { this.setAnim('idle'); break; }
        const dx = tg.pos.x - this.pos.x, dz = tg.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01;
        this.faceTo(tg.pos.x, tg.pos.z, dt, 3);
        const fr = this.fullCalc ? 0.65 : 1;
        if (this.mirrorCd <= 0) { this._digitalNecro(); this.mirrorCd = (this.linked ? 15 : 18) * fr; break; }
        if (d < 5.5 && this.sweepCd <= 0) { this._wingSweep(); this.sweepCd = 5 * fr; break; }
        if (this.judgeCd <= 0) { this._judgment(tg); this.judgeCd = 9.5 * fr; break; }
        if (d < 18 && this.bladeCd <= 0) { this._blades(tg); this.bladeCd = 4.5 * fr; break; }
        // 保持中距離盤旋
        const want = 6;
        const s = this.speed * (this.slowT > 0 ? ctx.data.skills.grip.bossSlow : 1);
        if (d > want + 2) this.move.set((dx / d) * s, 0, (dz / d) * s);
        else if (d > 3) this.move.set((dz / d) * s * 0.35, 0, (-dx / d) * s * 0.35);
        this.setAnim(this.move.lengthSq() > 0.1 ? 'walk' : 'idle');
        break;
      }
      case 'act': {
        const k = Math.min(1, this.stateT / this.actDur);
        this.at = k;
        if (this.actTick) { this.actTick(k, !this.actStarted, dt); this.actStarted = true; }
        if (!this.hitDone && k >= this.actHitAt) { this.hitDone = true; if (this.actHit) this.actHit(); }
        if (this.stateT >= this.actDur) {
          this.setState('chase'); this.setAnim('idle');
          if (this._onActEnd) { const f = this._onActEnd; this._onActEnd = null; f(); }
        }
        break;
      }
      default:
        if (this.stateT > 0.2) { this.setState('chase'); this.setAnim('idle'); }
    }
    this.curSpeed = Math.hypot(this.move.x, this.move.z);
    this.phase += dt * this.curSpeed;
    this.physics(dt, ctx.collision);
    // 限制在核心大廳
    const A = ctx.world && ctx.world.arena;
    if (A) { const ax = this.pos.x - A.x, az = this.pos.z - A.z, ad = Math.hypot(ax, az); if (ad > A.r - 2) { this.pos.x = A.x + (ax / ad) * (A.r - 2); this.pos.z = A.z + (az / ad) * (A.r - 2); } }
  }

  _mult(k) { return { blades: 0.7, judge: 1.2, sweep: 1.3 }[k]; }
  _blades(tg) {
    const ctx = this.ctx;
    const n = this.fullCalc ? 9 : 7;
    this._beginAct('blades', 1.0, 'attack', null, () => {
      const base = Math.atan2(tg.pos.x - this.pos.x, tg.pos.z - this.pos.z);
      for (let i = 0; i < n; i++) {
        const a = base + (i - (n - 1) / 2) * 0.16;
        ctx.skills.projectile(this, this.pos.x + Math.sin(a) * 1.2, 2.2, this.pos.z + Math.cos(a) * 1.2, Math.sin(a) * 17, Math.cos(a) * 17, this.atk * this._mult('blades'), null, 1.4, { color: '#9ff0ff' });
      }
      ctx.audio.play('magic');
    }, 0.5);
  }
  _judgment(tg) {
    const ctx = this.ctx;
    const pts = [[tg.pos.x, tg.pos.z]];
    const n = this.fullCalc ? 7 : 5;
    for (let i = 1; i < n; i++) { const a = Math.random() * Math.PI * 2, r = 2.5 + Math.random() * 5; pts.push([tg.pos.x + Math.cos(a) * r, tg.pos.z + Math.sin(a) * r]); }
    for (const [x, z] of pts) ctx.magic.telegraph({ x, z, radius: 2.1, duration: 1.3, color: 0x9ff0ff });
    this._beginAct('judge', 1.7, 'cast', (k, first) => { if (first) ctx.audio.play('magic'); }, () => {
      for (const [x, z] of pts) {
        ctx.combat.area(x, z, 2.1, this.atk * this._mult('judge'), { targetFaction: 'friendly', source: this, knock: 3, stagger: true });
        ctx.magic.beam({ x, z, radius: 1.2, height: 14, duration: 0.6, color: 0x9ff0ff });
        ctx.particles.emit({ x, y: 0.4, z, count: 18, radius: 1, speed: 4, up: 2, color: 0xffffff, size: 0.35, life: 0.4 });
      }
      ctx.cameraCtl.shake(0.4);
      ctx.audio.play('explode');
    }, 0.78);
  }
  _wingSweep() {
    const ctx = this.ctx;
    const R = 6.5;
    ctx.magic.telegraph({ x: this.pos.x, z: this.pos.z, radius: R, duration: 0.85, color: 0x9ff0ff });
    this._beginAct('sweep', 1.3, 'attack', null, () => {
      ctx.combat.area(this.pos.x, this.pos.z, R, this.atk * this._mult('sweep'), { targetFaction: 'friendly', source: this, knock: 9, stagger: true, shake: 0.4 });
      ctx.slashes.spawn({ x: this.pos.x, y: 2, z: this.pos.z, yaw: this.yaw, radius: R, arc: 360, color: 0x9ff0ff, duration: 0.35 });
      ctx.audio.play('heavySwing');
    }, 0.65);
  }
  /** 數位死靈術：把女主角的賽博軍團複製成鏡像部隊 */
  _digitalNecro() {
    const ctx = this.ctx;
    const prof = ctx.progression.profile;
    let types = (ctx.legion === 'cyber' ? prof.cyberArmy : []).filter((t) => t !== 'seraph');
    if (!types.length) types = ['synthSoldier', 'cyberHound', 'reaperDrone'];
    const n = Math.min(this.linked ? 5 : 3, Math.max(3, types.length));
    const p = ctx.player;
    this._beginAct('necro', 1.8, 'cast', (k, first) => {
      if (first) {
        ctx.audio.play('magic');
        ctx.hud.toast('撒拉弗發動數位死靈術：複製了你的軍團！', 'warn');
      }
      if (Math.random() < 0.6) ctx.particles.emit({ x: this.pos.x, y: 3, z: this.pos.z, count: 2, radius: 2, inward: 3, up: 0, color: 0x9ff0ff, size: 0.3, life: 0.4, drag: 0 });
    }, () => {
      for (let i = 0; i < n; i++) {
        const t = types[i % types.length];
        const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
        const x = p.pos.x + Math.sin(a) * 7, z = p.pos.z + Math.cos(a) * 7;
        const e = ctx.spawn.spawnEnemy(t, x, z, { aggro: true, hpMult: 1.4, atkMult: 0.8 });
        e.renderFaction = 'holo'; e.phantom = true; e.mirror = true; e.expireT = this.linked ? 24 : 20;
        this.mirrors.push(e);
        ctx.magic.beam({ x, z, radius: 0.8, height: 8, duration: 0.8, color: 0x9ff0ff });
      }
    }, 0.6);
  }
  _clearMirrors() {
    for (const m of this.mirrors) if (m.alive && !m.dying) this.ctx.combat.damage(m, m.hp + 99999, { source: this, noNumber: true });
    this.mirrors = [];
  }
}
