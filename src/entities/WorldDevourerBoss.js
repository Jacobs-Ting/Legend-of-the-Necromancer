// 第二十章 Boss：吞界巨獸——混沌界外緣的掠食者，沒有主人，也沒有恨，只有餓。
// 招式：吞噬（把周圍的一切吸向大嘴，然後咬下前方；生命低的召喚物會被整隻吞掉，巨獸恢復生命）、
// 踐踏（以自己為中心的震波）、觸手鞭（朝三個目標抽出直線）、虛空吐息（朝目標周圍吐出三團虛空）。
// 生命 50%：腹部裂開，湧出無貌碎片；之後招式加快。被擊敗後留下維度印記（可收服，佔 3 格）。
import { Boss } from './Boss.js';

const TEAL = 0x30ffc8;

export class WorldDevourerBoss extends Boss {
  init(type, data, opts = {}) {
    super.init(type, data, opts);
    this.radius = data.radius;
    this.cameraExtra = 6;
    this.devourCd = 8; this.stompCd = 4; this.lashCd = 5; this.spitCd = 7;
    this.enraged = false;
    return this;
  }
  setVariant() {}

  update(dt, ctx) {
    this.ctx = ctx;
    if (this.dying) { this.deathT += dt; if (this.deathT > 2) ctx.battle.finishDeath(this); return; }
    this.t += dt; this.stateT += dt;
    this.flash = Math.max(0, this.flash - dt * 6);
    this.slowT -= dt; this.gripT -= dt; this.curseT -= dt; this.rootT -= dt;
    this.devourCd -= dt; this.stompCd -= dt; this.lashCd -= dt; this.spitCd -= dt;
    this.move.set(0, 0, 0);
    const p = ctx.player;
    if (!this.enraged && this.hp / this.maxHp <= 0.5) this._split();
    const fr = this.enraged ? 0.72 : 1;
    switch (this.state) {
      case 'intro':
        this.setAnim('idle');
        if (this.stateT > 1.8) this.setState('chase');
        break;
      case 'chase': {
        const tg = p.alive ? p : ctx.combat.friendliesIn(this.pos.x, this.pos.z, 24)[0];
        if (!tg) { this.setAnim('idle'); break; }
        const dx = tg.pos.x - this.pos.x, dz = tg.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01;
        this.faceTo(tg.pos.x, tg.pos.z, dt, 2.4);
        const near = ctx.combat.friendliesIn(this.pos.x, this.pos.z, 7).length;
        if (this.devourCd <= 0 && d < 14) { this._devour(); this.devourCd = 14 * fr; break; }
        if (near >= 2 && this.stompCd <= 0) { this._stomp(); this.stompCd = 6 * fr; break; }
        if (this.lashCd <= 0) { this._lash(); this.lashCd = 7 * fr; break; }
        if (d > 8 && this.spitCd <= 0) { this._spit(tg); this.spitCd = 8 * fr; break; }
        const s = this.speed * (this.slowT > 0 ? ctx.data.skills.grip.bossSlow : 1);
        if (d > 5.5) this.move.set((dx / d) * s, 0, (dz / d) * s);
        this.setAnim(this.move.lengthSq() > 0.1 ? 'walk' : 'idle');
        const A = ctx.world && ctx.world.bossArea;
        if (A) { const ax = this.pos.x - A.x, az = this.pos.z - A.z, ad = Math.hypot(ax, az); if (ad > A.r) this.move.set((-ax / ad) * s, 0, (-az / ad) * s); }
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

  _mouth() { return { x: this.pos.x + Math.sin(this.yaw) * 3.4 * this.scale / 1.6, z: this.pos.z + Math.cos(this.yaw) * 3.4 * this.scale / 1.6 }; }
  _devour() {
    const ctx = this.ctx;
    const R = 13;
    ctx.hud.toast('吞界巨獸張開了大嘴——快離開！', 'warn');
    ctx.magic.circle({ x: this.pos.x, z: this.pos.z, radius: R, duration: 2.2, color: 'green', spin: -4 });
    const m0 = this._mouth();
    ctx.magic.telegraph({ x: m0.x, z: m0.z, radius: 4, duration: 2.2, color: TEAL });
    ctx.audio.play('vortex');
    this._beginAct('devour', 2.6, 'cast', (k, first, dt) => {
      if (k > 0.85) return;
      const m = this._mouth();
      const pull = (u, f) => { const dx = m.x - u.pos.x, dz = m.z - u.pos.z, d = Math.hypot(dx, dz); if (d < R && d > 1.2) { const s = f * (1 - d / R) * 10 * (dt || 0.016); u.pos.x += (dx / d) * s; u.pos.z += (dz / d) * s; } };
      if (ctx.player.alive) pull(ctx.player, 1);
      for (const s of ctx.summons) if (s.alive && !s.dying && !s.structure) pull(s, 1.3);
      ctx.particles.emit({ x: m.x, y: 1.5, z: m.z, count: 3, radius: R * 0.8, inward: 9, up: 0, color: TEAL, size: 0.3, life: 0.5, drag: 0 });
    }, () => {
      const m = this._mouth();
      ctx.combat.area(m.x, m.z, 4, this.atk * 2.0, { targetFaction: 'friendly', source: this, knock: 10, stagger: true, shake: 0.7 });
      // 被吞掉的召喚物
      let eaten = 0;
      for (const s of ctx.combat.friendliesIn(m.x, m.z, 4)) {
        if (s === ctx.player || s.structure || s.isBoss || s.hp > s.maxHp * 0.35) continue;
        ctx.combat.damage(s, s.hp + 9999, { source: this, noNumber: true }); eaten++;
      }
      if (eaten) { this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.03 * eaten); ctx.hud.toast(`吞界巨獸吞下了 ${eaten} 隻召喚物，恢復了生命`, 'warn'); }
      ctx.slashes.spawn({ x: m.x, y: 1.5, z: m.z, radius: 4, ring: true, grow: 2, color: TEAL, duration: 0.3 });
      ctx.audio.play('slam');
    }, 0.88);
  }
  _stomp() {
    const ctx = this.ctx;
    ctx.magic.telegraph({ x: this.pos.x, z: this.pos.z, radius: 7.5, duration: 0.9, color: TEAL });
    this._beginAct('stomp', 1.3, 'attack', null, () => {
      ctx.combat.area(this.pos.x, this.pos.z, 7.5, this.atk * 1.3, { targetFaction: 'friendly', source: this, knock: 12, stagger: true, shake: 0.8 });
      ctx.slashes.spawn({ x: this.pos.x, y: 0.4, z: this.pos.z, radius: 2, ring: true, grow: 8, color: TEAL, duration: 0.5 });
      ctx.particles.emit({ x: this.pos.x, y: 0.4, z: this.pos.z, count: 50, radius: 3, speed: 7, up: 3, color: 0x6a4040, size: 0.5, life: 0.7, gravity: 8 });
      ctx.audio.play('explode');
    }, 0.7);
  }
  _lash() {
    const ctx = this.ctx;
    const tgs = ctx.combat.friendliesIn(this.pos.x, this.pos.z, 20).sort(() => Math.random() - 0.5).slice(0, 3);
    if (!tgs.length) return;
    const lines = tgs.map((t) => { const a = Math.atan2(t.pos.x - this.pos.x, t.pos.z - this.pos.z); return { a, pts: [1, 2, 3, 4, 5, 6].map((i) => ({ x: this.pos.x + Math.sin(a) * i * 2.4, z: this.pos.z + Math.cos(a) * i * 2.4 })) }; });
    for (const l of lines) for (const q of l.pts) ctx.magic.telegraph({ x: q.x, z: q.z, radius: 1.2, duration: 0.8, color: TEAL });
    this._beginAct('lash', 1.2, 'cast', null, () => {
      const hit = new Set();
      for (const l of lines) for (const q of l.pts) for (const u of ctx.combat.friendliesIn(q.x, q.z, 1.3)) { if (hit.has(u)) continue; hit.add(u); ctx.combat.damage(u, this.atk * 1.2, { source: this, knock: 6, stagger: true }); }
      for (const l of lines) ctx.slashes.spawn({ x: this.pos.x, y: 1.2, z: this.pos.z, yaw: l.a, radius: 14, arc: 8, color: TEAL, duration: 0.3 });
      ctx.audio.play('heavySwing');
    }, 0.7);
  }
  _spit(tg) {
    const ctx = this.ctx;
    this._beginAct('spit', 1.0, 'attack', null, () => {
      for (let i = 0; i < (this.enraged ? 5 : 3); i++) {
        const x = tg.pos.x + (i ? (Math.random() - 0.5) * 8 : 0), z = tg.pos.z + (i ? (Math.random() - 0.5) * 8 : 0);
        ctx.magic.telegraph({ x, z, radius: 2.4, duration: 1.0, color: TEAL });
        ctx.skills.after(1.0, () => {
          if (this.dying) return;
          ctx.combat.area(x, z, 2.4, this.atk * 1.1, { targetFaction: 'friendly', source: this, stagger: true });
          ctx.particles.emit({ x, y: 0.5, z, count: 24, radius: 1, speed: 4, up: 3, color: TEAL, size: 0.45, life: 0.6 });
          ctx.audio.play('poison', { soft: true });
        });
      }
    }, 0.6);
  }
  _split() {
    const ctx = this.ctx;
    this.enraged = true;
    ctx.hud.banner('腹部裂開了！', 'boss');
    ctx.audio.play('roar');
    ctx.cameraCtl.shake(0.8);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.skills.after(0.2 + i * 0.15, () => { if (!this.dying) ctx.spawn.spawnEnemy(i % 2 ? 'facelessSpawn' : 'grudgeFiend', this.pos.x + Math.cos(a) * 4, this.pos.z + Math.sin(a) * 4, { aggro: true }); });
    }
    ctx.particles.emit({ x: this.pos.x, y: 1, z: this.pos.z, count: 60, radius: 2, speed: 6, up: 3, color: TEAL, size: 0.5, life: 0.8 });
  }
}
