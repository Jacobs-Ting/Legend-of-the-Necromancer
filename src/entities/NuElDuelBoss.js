// 第十六章 Boss：努-艾爾（戒律決鬥）——這一次是真正能贏的戰鬥。
// 招式沿用第十三章（戒律光柱、環刃、高階喚起、相位斬、杖擊）。
// 生命降到 65% 與 35%：「奪權」——但只奪走離他最近的兩隻亡靈，十秒後控制權回到瑟蕾娜手上
//（瑟蕾娜已經看穿了這一招的節奏）。生命剩下 8%：努-艾爾收起戒律之杖，承認敗北（關卡結束）。
import { NuElBoss } from './NuElBoss.js';

const GOLD = 0xffdc90;

export class NuElDuelBoss extends NuElBoss {
  init(type, data, opts = {}) {
    super.init(type, data, opts);
    this.seizeMarks = [0.65, 0.35];
    this.seized = [];
    this.yieldT = -1;
    this.hpFloor = 1;
    this.raiseMsg = '努-艾爾從戒律法陣中喚起了努阿骸骨';
    return this;
  }
  update(dt, ctx) {
    this.ctx = ctx;
    if (this.dying) { this.deathT += dt; if (this.deathT > 1.6) ctx.battle.finishDeath(this); return; }
    const hpK = this.hp / this.maxHp;
    this._seizeTick(dt);
    if (this.yieldT >= 0) { this._yield(dt); return; }
    if (hpK <= 0.08) { this._beginYield(); return; }
    if (this.seizeMarks.length && hpK <= this.seizeMarks[0]) { this.seizeMarks.shift(); this._seize(); }
    // 不設保命：與第十三章不同，這是一場公平的決鬥。直接沿用基礎 AI（關閉第十三章的奪權與劇情敗北）
    this.phase2 = false;
    const p = ctx.player;
    p.deathGuard = false;
    this._base(dt, ctx);
    this.hp = Math.max(this.hp, 1);
  }
  /** 第十三章的戰鬥 AI，不含保命與奪權劇情 */
  _base(dt, ctx) {
    this.t += dt; this.stateT += dt;
    this.flash = Math.max(0, this.flash - dt * 6);
    this.slowT -= dt; this.gripT -= dt; this.curseT -= dt; this.rootT -= dt;
    this.judgeCd -= dt; this.ringCd -= dt; this.raiseCd -= dt; this.stepCd -= dt; this.meleeCd -= dt;
    this.move.set(0, 0, 0);
    this._ringTick(dt);
    const p = ctx.player;
    const enraged = this.hp / this.maxHp < 0.35;
    const fr = enraged ? 0.75 : 1;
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
        const A = ctx.world && ctx.world.bossArea;
        if (A) {
          const ax = this.pos.x - A.x, az = this.pos.z - A.z, ad = Math.hypot(ax, az);
          const tIn = Math.hypot(tg.pos.x - A.x, tg.pos.z - A.z) < A.r + 4;
          this.tIn = tIn;
          if (ad > A.r + 3 && !tIn) { const s = this.speed * 1.2; this.move.set((-ax / ad) * s, 0, (-az / ad) * s); this.setAnim('walk'); this.faceTo(A.x, A.z, dt, 5); break; }
        }
        if (this.raiseCd <= 0) { this._raise(); this.raiseCd = 18; break; }
        if (d > 9 && this.stepCd <= 0 && this.tIn !== false) { this._step(tg); this.stepCd = 7 * fr; break; }
        if (this.ringCd <= 0) { this._ring(); this.ringCd = 9 * fr; break; }
        if (this.judgeCd <= 0) { this._judgment(tg); this.judgeCd = 6 * fr; break; }
        if (d < 3.6 && this.meleeCd <= 0) { this._staff(tg); this.meleeCd = 2.4 * fr; break; }
        const s = this.speed * (this.slowT > 0 ? ctx.data.skills.grip.bossSlow : 1);
        if (d > 3) this.move.set((dx / d) * s, 0, (dz / d) * s);
        this.setAnim(this.move.lengthSq() > 0.1 ? 'walk' : 'idle');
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
  // ------------------------------------------------------------ 局部奪權
  _seize() {
    const ctx = this.ctx;
    const near = ctx.summons.filter((s) => s.alive && !s.dying && !s.clone && !s.structure)
      .sort((a, b) => ((a.pos.x - this.pos.x) ** 2 + (a.pos.z - this.pos.z) ** 2) - ((b.pos.x - this.pos.x) ** 2 + (b.pos.z - this.pos.z) ** 2))
      .slice(0, 2);
    ctx.hud.banner('奪權', 'boss');
    ctx.magic.circle({ x: this.pos.x, z: this.pos.z, radius: 9, duration: 1.6, color: 'gold', spin: 2 });
    ctx.audio.play('roar');
    ctx.cameraCtl.shake(0.5);
    if (!near.length) { ctx.hud.say('努-艾爾', '……妳沒有留下任何能被我奪走的東西。很好。', 3.5); return; }
    for (const s of near) {
      const x = s.pos.x, z = s.pos.z, type = s.type, hp = s.maxHp, atk = s.atk, hpK = s.hp / s.maxHp, erosion = s.erosion || 0;
      ctx.summon.dismiss(s);
      const e = ctx.spawn.spawnEnemy(type, x, z, { aggro: true, tint: 'dominated' });
      e.maxHp = Math.max(e.maxHp, Math.round(hp * 0.5)); e.hp = Math.max(1, Math.round(e.maxHp * hpK));
      e.atk = Math.max(e.atk, Math.round(atk * 0.35));
      e.phantom = true; e.dominatedFrom = true;
      this.seized.push({ e, type, t: 10, erosion });
      ctx.magic.beam({ x, z, radius: 0.9, height: 10, duration: 0.8, color: GOLD });
    }
    ctx.hud.refreshArmy();
    ctx.hud.say('努-艾爾', '妳召喚的亡靈，從來就不屬於妳。', 3.5);
    ctx.skills.after(3.8, () => ctx.hud.say('瑟蕾娜', '同一招對我用兩次？……撐住，十秒後牠們就回來。', 4));
  }
  _seizeTick(dt) {
    const ctx = this.ctx;
    for (const s of this.seized) {
      if (s.done) continue;
      if (!s.e.alive || s.e.dying) { s.done = true; continue; }
      s.t -= dt;
      if (s.t <= 0) {
        s.done = true;
        const x = s.e.pos.x, z = s.e.pos.z, hpK = s.e.hp / s.e.maxHp;
        s.e.alive = false; s.e.active = false;
        const u = ctx.summon.summon(s.type, x, z, { force: true, free: true, silent: true });
        if (u) { u.hp = Math.max(1, Math.round(u.maxHp * Math.max(0.3, hpK))); u.erosion = s.erosion; }
        ctx.particles.emit({ x, y: 1.2, z, count: 30, radius: 0.8, speed: 3, up: 2, color: 0x9a50ff, size: 0.4, life: 0.6 });
        ctx.hud.refreshArmy();
      }
    }
    this.seized = this.seized.filter((s) => !s.done);
  }
  // ------------------------------------------------------------ 承認敗北
  _beginYield() {
    const ctx = this.ctx;
    this.yieldT = 0;
    this.invuln = true;
    this.setState('yield'); this.setAnim('idle');
    this.rings.length = 0;
    for (const s of this.seized) if (s.e.alive) s.t = 0;
    this._seizeTick(0);
    for (const e of ctx.enemies) if (e !== this && e.alive && !e.dying) ctx.combat.damage(e, e.hp + 99999, { source: ctx.player, noNumber: true });
    ctx.spawn.queue.length = 0;
    ctx.hud.setBoss(null);
    ctx.battle.bossActive = false;
    ctx.battle.game.audio.playMusic(null);
    ctx.cameraCtl.setExtra(2);
    ctx.player.invulnT = 999;
    if (ctx.world.setCouncil) ctx.world.setCouncil(true);
    const lines = this.yieldLines || [
      ['努-艾爾', '……夠了。', 2.4],
      ['努-艾爾', '戒律之杖，收起。', 2.8],
      ['議長', '記錄：受審者瑟蕾娜，於戒律決鬥中勝過努-艾爾。', 4.4],
      ['議長', '評議會將就此進行表決。', 3.2],
    ];
    let t = 0.6;
    for (const l of lines) { ctx.skills.after(t, () => ctx.hud.say(...l)); t += l[2] + 0.3; }
    this.yieldEnd = t + 0.8;
    ctx.particles.emit({ x: this.pos.x, y: 1.4, z: this.pos.z, count: 60, radius: 0.8, speed: 2, up: 2, color: GOLD, size: 0.4, life: 1 });
  }
  _yield(dt) {
    const ctx = this.ctx;
    this.yieldT += dt;
    this.move.set(0, 0, 0);
    this.faceTo(ctx.player.pos.x, ctx.player.pos.z, dt, 3);
    this.setAnim('idle');
    if (this.yieldT >= this.yieldEnd && !this.done) {
      this.done = true;
      ctx.battle.victory();
    }
    this.physics(dt, ctx.collision);
  }
}
