// 第十四章 Boss：典獄長・努-卡塔（機庫）
// 招式：光鏈拘捕（直線，命中後把目標拉到身前）、囚禁光牢（在目標腳下展開光柵牢籠）、鎖鏈重擊（近身範圍）
// 生命 60%：呼叫獄卒與高維獵犬增援；生命 30%：「全區封鎖」——連續在女主角周圍落下多座光牢，招式加快。
// 擊敗後掉落靈魂印記（必定），之後可在高維井中成形、作為努阿亡靈召喚（佔 2 格）。
import { Boss } from './Boss.js';

const GOLD = 0xffdc90;
const ROSE = 0xff6ac8;

export class NuKataBoss extends Boss {
  init(type, data, opts = {}) {
    super.init(type, data, opts);
    this.radius = data.radius;
    this.cameraExtra = 3;
    this.chainCd = 3; this.cageCd = 6; this.slamCd = 2; this.lockCd = 4;
    this.called = false; this.lockdown = false;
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
    this.chainCd -= dt; this.cageCd -= dt; this.slamCd -= dt; this.lockCd -= dt;
    this.move.set(0, 0, 0);
    const p = ctx.player;
    const hpK = this.hp / this.maxHp;
    if (!this.called && hpK <= 0.6) { this.called = true; this._call(); }
    if (!this.lockdown && hpK <= 0.3) {
      this.lockdown = true;
      ctx.hud.banner('全區封鎖', 'boss');
      ctx.hud.say('典獄長・努-卡塔', '這艘船上，沒有人能逃出我的牢籠。', 4);
      ctx.audio.play('roar', { big: true });
    }
    const fr = this.lockdown ? 0.65 : 1;
    switch (this.state) {
      case 'intro':
        this.setAnim('idle');
        if (this.stateT > 1.4) this.setState('chase');
        break;
      case 'chase': {
        const tg = p.alive ? p : ctx.combat.friendliesIn(this.pos.x, this.pos.z, 20)[0];
        if (!tg) { this.setAnim('idle'); break; }
        const dx = tg.pos.x - this.pos.x, dz = tg.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01;
        this.faceTo(tg.pos.x, tg.pos.z, dt, 5);
        if (this.lockdown && this.lockCd <= 0) { this._lockdownCages(tg); this.lockCd = 11; break; }
        if (d < 4 && this.slamCd <= 0) { this._slam(); this.slamCd = 4 * fr; break; }
        if (d > 5 && d < 16 && this.chainCd <= 0) { this._chain(tg); this.chainCd = 7 * fr; break; }
        if (this.cageCd <= 0) { this._cage(tg.pos.x, tg.pos.z, true); this.cageCd = 8 * fr; break; }
        const s = this.speed * (this.slowT > 0 ? ctx.data.skills.grip.bossSlow : 1);
        if (d > 3) this.move.set((dx / d) * s, 0, (dz / d) * s);
        this.setAnim(this.move.lengthSq() > 0.1 ? 'walk' : 'idle');
        // 留在機庫裡
        const A = ctx.world && ctx.world.bossArea;
        if (A) { const ax = this.pos.x - A.x, az = this.pos.z - A.z, ad = Math.hypot(ax, az); if (ad > A.r + 2) this.move.set((-ax / ad) * s, 0, (-az / ad) * s); }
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

  // ------------------------------------------------------------ 招式
  /** 光鏈拘捕：沿直線甩出光之鎖鏈，命中女主角會把她拉到身前 */
  _chain(tg) {
    const ctx = this.ctx;
    const ax = this.pos.x, az = this.pos.z;
    const a = Math.atan2(tg.pos.x - ax, tg.pos.z - az);
    const L = 16;
    this._beginAct('chain', 1.2, 'attack', (k, first) => {
      if (first) {
        this.yaw = a;
        for (let i = 1; i <= 6; i++) { const d = (i / 6) * L; ctx.magic.telegraph({ x: ax + Math.sin(a) * d, z: az + Math.cos(a) * d, radius: 1.3, duration: 0.75, color: GOLD }); }
        ctx.audio.play('magic');
      }
    }, () => {
      const p = ctx.player;
      for (let i = 1; i <= 12; i++) { const d = (i / 12) * L; ctx.particles.emit({ x: ax + Math.sin(a) * d, y: 1.4, z: az + Math.cos(a) * d, count: 3, speed: 0.6, up: 0.4, color: GOLD, size: 0.4, life: 0.4 }); }
      const hit = (u) => {
        const rx = u.pos.x - ax, rz = u.pos.z - az;
        const along = rx * Math.sin(a) + rz * Math.cos(a);
        const perp = Math.abs(rx * Math.cos(a) - rz * Math.sin(a));
        return along > 0 && along < L && perp < 1.4;
      };
      if (p.alive && hit(p)) {
        ctx.combat.damagePlayer(this.atk * 1.1, this, { stagger: true });
        p.pos.x = ax + Math.sin(a) * 2.4; p.pos.z = az + Math.cos(a) * 2.4;
        ctx.collision.resolve(p.pos, 0.5);
        ctx.particles.emit({ x: p.pos.x, y: 1, z: p.pos.z, count: 24, radius: 0.6, speed: 2, up: 1, color: GOLD, size: 0.4, life: 0.5 });
        ctx.hud.toast('被光鏈拉了過去！', 'warn');
      }
      for (const s of ctx.combat.friendliesIn(ax + Math.sin(a) * L / 2, az + Math.cos(a) * L / 2, L / 2 + 1, [])) if (s !== p && !s.structure && hit(s)) ctx.combat.damage(s, this.atk * 1.1, { source: this, knock: 3, stagger: true });
      ctx.audio.play('swing');
    }, 0.62);
  }
  /** 囚禁光牢：在指定位置展開光柵牢籠，片刻後收緊 */
  _cage(x, z, act) {
    const ctx = this.ctx;
    const R = 3.2;
    const fire = () => {
      ctx.magic.telegraph({ x, z, radius: R, duration: 1.2, color: ROSE });
      ctx.skills.after(1.2, () => {
        if (this.dying) return;
        for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; ctx.magic.beam({ x: x + Math.cos(a) * R, z: z + Math.sin(a) * R, radius: 0.12, height: 4, duration: 0.8, color: GOLD }); }
        ctx.combat.area(x, z, R, this.atk * 1.3, { targetFaction: 'friendly', source: this, stagger: true });
        ctx.particles.emit({ x, y: 0.5, z, count: 30, radius: R * 0.8, speed: 1, up: 3, color: ROSE, size: 0.35, life: 0.6 });
        ctx.audio.play('wave');
      });
    };
    if (!act) { fire(); return; }
    this._beginAct('cage', 0.9, 'cast', null, fire, 0.5);
  }
  _slam() {
    const ctx = this.ctx;
    ctx.magic.telegraph({ x: this.pos.x, z: this.pos.z, radius: 4.2, duration: 0.7, color: GOLD });
    this._beginAct('slam', 1.1, 'attack', null, () => {
      ctx.combat.area(this.pos.x, this.pos.z, 4.2, this.atk * 1.4, { targetFaction: 'friendly', source: this, knock: 8, stagger: true, shake: 0.5 });
      ctx.slashes.spawn({ x: this.pos.x, y: 0.3, z: this.pos.z, radius: 4.2, ring: true, grow: 0.4, color: GOLD, duration: 0.45 });
      ctx.audio.play('heavySwing');
    }, 0.64);
  }
  _call() {
    const ctx = this.ctx;
    ctx.hud.say('典獄長・努-卡塔', '獄卒，獵犬——把囚犯押回去。', 3.5);
    ctx.hud.toast('典獄長呼叫了增援', 'warn');
    this._beginAct('call', 1.6, 'cast', null, () => {
      const pts = [[-10, -60], [10, -60], [-8, -74], [8, -74]];
      pts.forEach(([x, z], i) => {
        ctx.spawn.spawnEnemy(i < 2 ? 'nuahWarden' : 'voidHound', x, z, { aggro: true, elite: i === 0, hpMult: i === 0 ? 1.8 : 1 });
        ctx.magic.beam({ x, z, radius: 1, height: 10, duration: 0.8, color: GOLD });
      });
    }, 0.6);
  }
  _lockdownCages(tg) {
    const ctx = this.ctx;
    this._beginAct('lockdown', 1.4, 'cast', null, () => {
      this._cage(tg.pos.x, tg.pos.z, false);
      for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.random(); this._cage(tg.pos.x + Math.cos(a) * 5.5, tg.pos.z + Math.sin(a) * 5.5, false); }
    }, 0.6);
  }
}
