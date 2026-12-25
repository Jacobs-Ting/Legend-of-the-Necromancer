// 第十九章 Boss：宣告者——混沌大帝的宣傳官。牠不擅長打仗，牠擅長讓別人去恨。
// 招式：怨聲衝擊（前方扇形音波）、號角震波（以自己為中心擴散的環）、喚來仇恨傳令、閃現。
// 「宣告」：每隔一段時間開始長達 2.4 秒的宣告。宣告完成時，戰場上所有混沌亡靈侵蝕 +18，敵人攻擊提升；
// 宣告期間受到足夠的傷害（最大生命的 3.5%）就會被打斷。生命 50% 起宣告更頻繁。
// 牠也帶著仇恨光環（data.hateAura）：靠近牠的混沌亡靈侵蝕加快。被擊敗後留下維度印記（可收服）。
import { Boss } from './Boss.js';

const TEAL = 0x30ffc8;
const RED = 0xff3050;
const PROCLAIMS = [
  '聽著！千年前，白骨女王殺了混沌領主——我們的家，就是從那天開始燒起來的！',
  '你們的父母、你們的孩子，死在內戰裡的每一個——都是她害的！',
  '大帝給了我們一個方向！殺了她，混沌界就會再有和平！',
  '看看她身邊那些混沌亡靈——牠們是我們的同胞！她把我們的同胞變成了奴隸！',
];

export class ChaosHeraldBoss extends Boss {
  init(type, data, opts = {}) {
    super.init(type, data, opts);
    this.radius = data.radius;
    this.cameraExtra = 4;
    this.sonicCd = 3; this.hornCd = 7; this.callCd = 6; this.blinkCd = 8; this.procCd = 9;
    this.enraged = false;
    this.procI = 0;
    this.nearT = 0;
    this.stunT = 0;
    return this;
  }
  setVariant() {}

  update(dt, ctx) {
    this.ctx = ctx;
    if (this.dying) { this.deathT += dt; if (this.deathT > 1.6) ctx.battle.finishDeath(this); return; }
    this.t += dt; this.stateT += dt;
    this.flash = Math.max(0, this.flash - dt * 6);
    this.slowT -= dt; this.gripT -= dt; this.curseT -= dt; this.rootT -= dt;
    this.sonicCd -= dt; this.hornCd -= dt; this.callCd -= dt; this.blinkCd -= dt; this.procCd -= dt;
    this.move.set(0, 0, 0);
    const p = ctx.player;
    const hpK = this.hp / this.maxHp;
    if (!this.enraged && hpK <= 0.5) {
      this.enraged = true;
      ctx.hud.banner('仇恨的合唱', 'boss');
      ctx.hud.say('宣告者', '你們聽見了嗎？牠們在哭！白骨女王的奴隸在哭！', 4.2);
      ctx.audio.play('roar');
    }
    if (this.stunT > 0) { this.stunT -= dt; this.setAnim('idle'); this.physics(dt, ctx.collision); return; }
    const fr = this.enraged ? 0.7 : 1;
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
        this.nearT = d < 5 ? this.nearT + dt : Math.max(0, this.nearT - dt);
        if (this.procCd <= 0) { this._proclaim(); this.procCd = 16 * fr; break; }
        if (this.nearT > 3 && this.blinkCd <= 0) { this._blink(); this.blinkCd = 9 * fr; this.nearT = 0; break; }
        if (this.callCd <= 0) { this._call(); this.callCd = 18 * fr; break; }
        if (d < 5 && this.hornCd <= 0) { this._horn(); this.hornCd = 6 * fr; break; }
        if (d < 11 && this.sonicCd <= 0) { this._sonic(); this.sonicCd = 3.6 * fr; break; }
        // 保持距離：太近就後退，太遠才靠近
        const s = this.speed * (this.slowT > 0 ? ctx.data.skills.grip.bossSlow : 1);
        if (d > 9) this.move.set((dx / d) * s, 0, (dz / d) * s);
        else if (d < 5) this.move.set((-dx / d) * s * 0.6, 0, (-dz / d) * s * 0.6);
        this.setAnim(this.move.lengthSq() > 0.1 ? 'walk' : 'idle');
        const A = ctx.world && ctx.world.bossArea;
        if (A) { const ax = this.pos.x - A.x, az = this.pos.z - A.z, ad = Math.hypot(ax, az); if (ad > A.r) this.move.set((-ax / ad) * s, 0, (-az / ad) * s); }
        break;
      }
      case 'act': {
        const k = Math.min(1, this.stateT / this.actDur);
        this.at = k;
        if (this.actTick) { this.actTick(k, !this.actStarted, dt); this.actStarted = true; }
        if (this.state !== 'act') break; // 被打斷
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

  _proclaim() {
    const ctx = this.ctx;
    const hp0 = this.hp;
    const need = this.maxHp * 0.035;
    const line = PROCLAIMS[this.procI++ % PROCLAIMS.length];
    ctx.hud.banner('宣告——打斷牠！', 'boss');
    ctx.magic.circle({ x: this.pos.x, z: this.pos.z, radius: 6, duration: 2.4, color: 'red', spin: 3 });
    ctx.audio.play('cackle');
    this._beginAct('proclaim', 2.4, 'cast', (k, first) => {
      if (Math.random() < 0.5) ctx.particles.emit({ x: this.pos.x, y: 2.6, z: this.pos.z, count: 2, radius: 1.2, speed: 3, up: 1, color: RED, size: 0.35, life: 0.5 });
      if (hp0 - this.hp >= need) {
        // 被打斷
        this.setState('chase'); this.setAnim('idle');
        this.stunT = 1.2;
        ctx.hud.toast('宣告被打斷了！', 'good');
        ctx.particles.emit({ x: this.pos.x, y: 2.6, z: this.pos.z, count: 30, radius: 0.6, speed: 6, up: 2, color: TEAL, size: 0.4, life: 0.5 });
        ctx.audio.play('boneBreak');
      }
    }, () => {
      ctx.hud.say('宣告者', line, 5);
      let n = 0;
      for (const s of ctx.summons) if (s.alive && !s.dying && s.data.chaosLegion && !s.ally) { s.erosion = (s.erosion || 0) + 18; n++; }
      for (const e of ctx.enemies) if (e.alive && !e.dying && !e.structure && e !== this) e.buffT = Math.max(e.buffT || 0, 8);
      ctx.slashes.spawn({ x: this.pos.x, y: 0.4, z: this.pos.z, radius: 1, ring: true, grow: 34, color: RED, duration: 0.9 });
      ctx.cameraCtl.shake(0.5);
      ctx.audio.play('roar');
      if (n) ctx.hud.toast(`宣告傳遍戰場——${n} 隻混沌亡靈的侵蝕 +18`, 'warn');
    }, 0.98);
  }
  _sonic() {
    const ctx = this.ctx;
    const yaw = this.yaw;
    const fx = this.pos.x + Math.sin(yaw) * 5, fz = this.pos.z + Math.cos(yaw) * 5;
    ctx.magic.telegraph({ x: fx, z: fz, radius: 4.6, duration: 0.7, color: TEAL });
    this._beginAct('sonic', 1.0, 'cast', null, () => {
      ctx.combat.area(fx, fz, 4.6, this.atk * 1.2, { targetFaction: 'friendly', source: this, knock: 9, stagger: true });
      for (let i = 0; i < 3; i++) ctx.slashes.spawn({ x: this.pos.x + Math.sin(yaw) * (1 + i * 2), y: 2.4, z: this.pos.z + Math.cos(yaw) * (1 + i * 2), yaw, radius: 2 + i * 1.6, arc: 90, color: TEAL, duration: 0.3 + i * 0.08 });
      ctx.audio.play('wave');
    }, 0.65);
  }
  _horn() {
    const ctx = this.ctx;
    ctx.magic.telegraph({ x: this.pos.x, z: this.pos.z, radius: 6, duration: 0.8, color: TEAL });
    this._beginAct('horn', 1.1, 'cast', null, () => {
      ctx.combat.area(this.pos.x, this.pos.z, 6, this.atk * 1.0, { targetFaction: 'friendly', source: this, knock: 12, stagger: true, shake: 0.4 });
      ctx.slashes.spawn({ x: this.pos.x, y: 0.5, z: this.pos.z, radius: 1, ring: true, grow: 7, color: TEAL, duration: 0.45 });
      ctx.audio.play('slam');
    }, 0.7);
  }
  _call() {
    const ctx = this.ctx;
    this._beginAct('call', 1.2, 'cast', (k, first) => { if (first) ctx.hud.toast('宣告者喚來了仇恨傳令', 'warn'); }, () => {
      const n = this.enraged ? 3 : 2;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, x = this.pos.x + Math.cos(a) * 6, z = this.pos.z + Math.sin(a) * 6;
        ctx.magic.circle({ x, z, radius: 1.4, duration: 0.8, color: 'green', spin: 4 });
        ctx.skills.after(0.3, () => { if (!this.dying) ctx.spawn.spawnEnemy('hateHerald', x, z, { aggro: true }); });
      }
      for (let i = 0; i < 3; i++) { const a = Math.random() * Math.PI * 2; ctx.skills.after(0.4, () => { if (!this.dying) ctx.spawn.spawnEnemy('grudgeFiend', this.pos.x + Math.cos(a) * 5, this.pos.z + Math.sin(a) * 5, { aggro: true }); }); }
    }, 0.6);
  }
  _blink() {
    const ctx = this.ctx;
    const A = ctx.world.bossArea || { x: this.pos.x, z: this.pos.z, r: 10 };
    const a = Math.random() * Math.PI * 2, d = A.r * (0.4 + Math.random() * 0.4);
    ctx.particles.emit({ x: this.pos.x, y: 1.6, z: this.pos.z, count: 30, radius: 0.8, speed: 3, up: 2, color: TEAL, size: 0.4, life: 0.5 });
    this.pos.x = A.x + Math.cos(a) * d; this.pos.z = A.z + Math.sin(a) * d;
    ctx.particles.emit({ x: this.pos.x, y: 1.6, z: this.pos.z, count: 30, radius: 0.8, speed: 3, up: 2, color: TEAL, size: 0.4, life: 0.5 });
    ctx.audio.play('magic', { pitch: 0.7 });
  }
}
