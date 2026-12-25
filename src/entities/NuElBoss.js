// 第十三章 Boss：努阿指揮官・努-艾爾（劇情安排的敗北）
// 第一階段（生命 100%→70%）：正常交戰——戒律光柱、環刃、高階喚起、相位斬、杖擊。
// 生命降到 70%：發動「高階死靈術・奪權」——瑟蕾娜場上的亡靈全部被奪去控制權，轉而攻擊她；
// 努-艾爾張開無法擊破的金色護盾，召喚被封鎖。撐過一段時間（或軍團全滅、或瑟蕾娜倒下）後進入劇情：
// 她被俘虜，關卡以「敗北：被俘」結算（照樣記為通關並給予獎勵）。
import { Boss } from './Boss.js';

const GOLD = 0xffdc90;

export class NuElBoss extends Boss {
  init(type, data, opts = {}) {
    super.init(type, data, opts);
    this.radius = data.radius;
    this.cameraExtra = 3;
    this.judgeCd = 3; this.ringCd = 7; this.raiseCd = 9; this.stepCd = 5; this.meleeCd = 1.5;
    this.phase2 = false; this.phase2T = 0;
    this.finaleT = -1;
    this.rings = [];
    this.dominated = [];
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
    this.judgeCd -= dt; this.ringCd -= dt; this.raiseCd -= dt; this.stepCd -= dt; this.meleeCd -= dt;
    this.move.set(0, 0, 0);
    const p = ctx.player;
    const hpK = this.hp / this.maxHp;
    this._ringTick(dt);
    if (this.finaleT >= 0) { this._finale(dt); this.physics(dt, ctx.collision); return; }
    // 劇情戰：與努-艾爾交手時瑟蕾娜不會真正陣亡（倒下即進入被俘劇情）
    if (!p.deathGuard && this.finaleT < 0) { p.deathGuard = true; p.guardHit = false; }
    let early = false;
    if (!this.phase2 && p.guardHit) { early = true; p.guardHit = false; }
    // 生命降到 70%（或瑟蕾娜先撐不住）：奪權
    if (!this.phase2 && (hpK <= 0.7 || early)) {
      if (early) this.phase2T = 14;
      this.hp = Math.max(this.hp, this.maxHp * 0.7);
      this.phase2 = true;
      this.invuln = true;
      this._dominate();
    }
    if (this.phase2) {
      this.phase2T += dt;
      this.hp = Math.max(this.hp, this.maxHp * 0.7);
      if (Math.random() < dt * 5) ctx.slashes.spawn({ x: this.pos.x, y: 1.6, z: this.pos.z, radius: 2.2, ring: true, grow: 0.3, color: GOLD, duration: 0.45 });
      // 被奪去的亡靈：限時存在
      for (const m of this.dominated) if (m.alive && !m.dying && (m.expireT -= dt) <= 0) ctx.combat.damage(m, m.hp + 99999, { source: this, noNumber: true });
      this.dominated = this.dominated.filter((m) => m.active && m.alive && !m.dying);
      const own = ctx.summons.filter((s) => s.alive && !s.dying && !s.clone).length;
      const routed = this.phase2T > 9 && !this.dominated.length && !own;
      if (this.phase2T > 22 || p.guardHit || routed) { this._beginFinale(); return; }
    }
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
        const fr = this.phase2 ? 0.65 : 1;
        // 留在登陸平台：離開太遠就以相位斬回到女主角身邊（若她也在平台上）或走回平台中央
        const A = ctx.world && ctx.world.bossArea;
        if (A) {
          const ax = this.pos.x - A.x, az = this.pos.z - A.z, ad = Math.hypot(ax, az);
          const tIn = Math.hypot(tg.pos.x - A.x, tg.pos.z - A.z) < A.r + 4;
          this.tIn = tIn;
          if (ad > A.r + 3 && !tIn) { const s = this.speed * 1.2; this.move.set((-ax / ad) * s, 0, (-az / ad) * s); this.setAnim('walk'); this.faceTo(A.x, A.z, dt, 5); break; }
        }
        if (!this.phase2 && this.raiseCd <= 0) { this._raise(); this.raiseCd = 15; break; }
        if (d > 9 && this.stepCd <= 0 && this.tIn !== false) { this._step(tg); this.stepCd = 7 * fr; break; }
        if (this.ringCd <= 0) { this._ring(); this.ringCd = 9 * fr; break; }
        if (this.judgeCd <= 0) { this._judgment(tg); this.judgeCd = 6 * fr; break; }
        if (d < 3.6 && this.meleeCd <= 0) { this._staff(tg); this.meleeCd = 2.4 * fr; break; }
        const s = this.speed * (this.slowT > 0 ? ctx.data.skills.grip.bossSlow : 1) * (this.phase2 ? 0.6 : 1);
        if (d > 3) this.move.set((dx / d) * s, 0, (dz / d) * s);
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

  // ------------------------------------------------------------ 招式
  _judgment(tg) {
    const ctx = this.ctx;
    this._beginAct('judgment', 1.0, 'cast', (k, first) => { if (first) ctx.audio.play('magic'); }, () => {
      for (let i = 0; i < 3; i++) ctx.skills.after(i * 0.5, () => {
        if (this.finaleT >= 0) return;
        const x = tg.pos.x + (Math.random() - 0.5) * 1.5, z = tg.pos.z + (Math.random() - 0.5) * 1.5, R = 2.6;
        ctx.magic.telegraph({ x, z, radius: R, duration: 0.9, color: GOLD });
        ctx.skills.after(0.9, () => {
          if (this.finaleT >= 0) return;
          ctx.combat.area(x, z, R, this.atk * 1.2, { targetFaction: 'friendly', source: this, stagger: true });
          ctx.magic.beam({ x, z, radius: R * 0.6, height: 22, duration: 0.6, color: GOLD });
          ctx.particles.emit({ x, y: 0.4, z, count: 24, radius: R * 0.6, speed: 4, up: 3, color: GOLD, size: 0.4, life: 0.6 });
          ctx.audio.play('wave');
        });
      });
    }, 0.6);
  }
  _ring() {
    const ctx = this.ctx;
    ctx.magic.circle({ x: this.pos.x, z: this.pos.z, radius: 3, duration: 1.1, color: 'gold', spin: 3 });
    this._beginAct('ring', 1.1, 'cast', null, () => {
      this.rings.push({ x: this.pos.x, z: this.pos.z, r: 1, hit: new Set() });
      ctx.audio.play('wave');
    }, 0.75);
  }
  _ringTick(dt) {
    const ctx = this.ctx;
    for (const w of this.rings) {
      const r0 = w.r;
      w.r += dt * 8;
      if (Math.random() < 0.9) for (let i = 0; i < 6; i++) { const a = Math.random() * Math.PI * 2; ctx.particles.emit({ x: w.x + Math.cos(a) * w.r, y: 0.8, z: w.z + Math.sin(a) * w.r, count: 1, speed: 0, up: 0.4, color: GOLD, size: 0.45, life: 0.25 }); }
      const chk = (u, isP) => {
        if (w.hit.has(u)) return;
        const d = Math.hypot(u.pos.x - w.x, u.pos.z - w.z);
        if (d >= r0 - 0.8 && d <= w.r + 0.8) {
          w.hit.add(u);
          if (isP) ctx.combat.damagePlayer(this.atk * 1.1, this, { stagger: true, knock: 5 });
          else ctx.combat.damage(u, this.atk * 1.1, { source: this, knock: 5, stagger: true });
        }
      };
      if (ctx.player.alive) chk(ctx.player, true);
      for (const s of ctx.combat.friendliesIn(w.x, w.z, w.r + 1, [])) if (!s.structure && s !== ctx.player) chk(s, false);
    }
    this.rings = this.rings.filter((w) => w.r < 20);
  }
  _raise() {
    const ctx = this.ctx;
    this._beginAct('raise', 1.5, 'cast', (k, first) => { if (first) ctx.hud.toast(this.raiseMsg || '努-艾爾喚起了墓園的骸骨——比妳的更強', 'warn'); }, () => {
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.random();
        const x = this.pos.x + Math.cos(a) * 5, z = this.pos.z + Math.sin(a) * 5;
        ctx.spawn.spawnEnemy('nuahThrall', x, z, { aggro: true });
        ctx.magic.beam({ x, z, radius: 0.8, height: 8, duration: 0.7, color: GOLD });
      }
    }, 0.6);
  }
  _step(tg) {
    const ctx = this.ctx;
    this._beginAct('step', 1.2, 'attack', (k, first) => {
      if (first) {
        ctx.particles.emit({ x: this.pos.x, y: 1.4, z: this.pos.z, count: 30, radius: 0.6, speed: 2, up: 1, color: GOLD, size: 0.4, life: 0.4 });
        const a = Math.atan2(this.pos.x - tg.pos.x, this.pos.z - tg.pos.z);
        this.pos.x = tg.pos.x + Math.sin(a) * 2.4; this.pos.z = tg.pos.z + Math.cos(a) * 2.4;
        ctx.collision.resolve(this.pos, this.radius);
        this.yaw = Math.atan2(tg.pos.x - this.pos.x, tg.pos.z - this.pos.z);
        ctx.particles.emit({ x: this.pos.x, y: 1.4, z: this.pos.z, count: 30, radius: 0.6, speed: 2, up: 1, color: GOLD, size: 0.4, life: 0.4 });
        ctx.magic.telegraph({ x: this.pos.x + Math.sin(this.yaw) * 1.6, z: this.pos.z + Math.cos(this.yaw) * 1.6, radius: 3, duration: 0.6, color: GOLD });
      }
    }, () => {
      const x = this.pos.x + Math.sin(this.yaw) * 1.6, z = this.pos.z + Math.cos(this.yaw) * 1.6;
      ctx.combat.area(x, z, 3, this.atk * 1.5, { targetFaction: 'friendly', source: this, knock: 7, stagger: true, shake: 0.4 });
      ctx.slashes.spawn({ x, y: 0.3, z, radius: 3, ring: true, grow: 0.3, color: GOLD, duration: 0.4 });
      ctx.audio.play('heavySwing');
    }, 0.55);
  }
  _staff(tg) {
    const ctx = this.ctx;
    this._beginAct('staff', 0.9, 'attack', null, () => {
      ctx.combat.area(this.pos.x + Math.sin(this.yaw) * 1.8, this.pos.z + Math.cos(this.yaw) * 1.8, 2.4, this.atk, { targetFaction: 'friendly', source: this, knock: 5, stagger: true });
      ctx.slashes.spawn({ x: this.pos.x, y: 1.4, z: this.pos.z, yaw: this.yaw, radius: 3, arc: 140, color: GOLD, duration: 0.3 });
      ctx.audio.play('swing');
    }, 0.5);
  }

  // ------------------------------------------------------------ 奪權
  _dominate() {
    const ctx = this.ctx;
    const p = ctx.player;
    p.guardHit = false;
    ctx.summon.locked = '努-艾爾的高階死靈術壓制了妳的召喚';
    ctx.hud.banner('高階死靈術・奪權', 'boss');
    ctx.cameraCtl.shake(0.8);
    ctx.audio.play('roar', { big: true });
    ctx.hud.say('努-艾爾', '妳召喚的亡靈，從來就不屬於妳。', 4);
    this.rings.length = 0;
    this._beginAct('dominate', 2.6, 'cast', (k, first) => {
      if (first) ctx.magic.circle({ x: this.pos.x, z: this.pos.z, radius: 9, duration: 2.6, color: 'gold', spin: 2 });
      if (Math.random() < 0.8) ctx.particles.emit({ x: this.pos.x, y: 3.5, z: this.pos.z, count: 2, radius: 3, inward: 3, up: 0, color: GOLD, size: 0.3, life: 0.4, drag: 0 });
    }, () => {
      let n = 0;
      for (const s of ctx.summons.slice()) {
        if (!s.alive || s.dying) continue;
        const x = s.pos.x, z = s.pos.z, hp = s.maxHp, atk = s.atk, type = s.type;
        ctx.summon.dismiss(s);
        if (s.clone) continue;
        const e = ctx.spawn.spawnEnemy(type, x, z, { aggro: true, tint: 'dominated' });
        e.maxHp = Math.max(e.maxHp, Math.round(hp * 0.45)); e.hp = e.maxHp;
        e.atk = Math.max(e.atk, Math.round(atk * 0.35));
        e.phantom = true; e.dominatedFrom = true; e.expireT = 18;
        this.dominated.push(e);
        ctx.magic.beam({ x, z, radius: 0.9, height: 10, duration: 0.8, color: GOLD });
        n++;
      }
      ctx.hud.refreshArmy();
      ctx.hud.toast(n ? `妳的 ${n} 隻亡靈被奪去了控制權！` : '努-艾爾張開了無法擊破的戒律護盾', 'warn');
      ctx.hud.say('瑟蕾娜', '……我的軍團……！？', 3.5);
    }, 0.85);
  }

  // ------------------------------------------------------------ 劇情：被俘
  _beginFinale() {
    const ctx = this.ctx;
    const p = ctx.player;
    this.finaleT = 0;
    this.setState('finale'); this.setAnim('idle');
    p.invulnT = 999;
    p.setState('dead');
    // 戰場靜止：其他敵人停下，被奪去的亡靈化為光塵
    for (const m of this.dominated) if (m.alive && !m.dying) ctx.combat.damage(m, m.hp + 99999, { source: this, noNumber: true });
    for (const e of ctx.enemies) if (e !== this && e.alive && !e.dying) { e.rootT = 99; e.attackCd = 99; e.skillCd = 99; }
    for (const s of ctx.summons) if (s.alive && !s.dying) ctx.summon.dismiss(s);
    ctx.spawn.queue.length = 0;
    ctx.hud.setBoss(null);
    ctx.battle.game.audio.playMusic(null);
    ctx.cameraCtl.setExtra(0);
    const lines = [
      ['努-艾爾', '這就是至高尊者親傳的弟子？', 3.6],
      ['努-艾爾', '妳學到的，只是最粗淺的一頁。', 3.8],
      ['瑟蕾娜', '……你認識……我的師父……？', 3.4],
      ['努-艾爾', '帶走她。審判，在母艦上進行。', 3.6],
    ];
    let t = 0.8;
    for (const l of lines) { ctx.skills.after(t, () => ctx.hud.say(...l)); t += l[2] + 0.3; }
    this.finaleEnd = t + 1.2;
    ctx.skills.after(t - 0.4, () => {
      ctx.magic.beam({ x: p.pos.x, z: p.pos.z, radius: 1.6, height: 40, duration: 2.4, color: GOLD });
      ctx.particles.emit({ x: p.pos.x, y: 1, z: p.pos.z, count: 80, radius: 1, speed: 1, up: 6, color: GOLD, size: 0.4, life: 1.6 });
      ctx.audio.play('magic');
    });
  }
  _finale(dt) {
    const ctx = this.ctx;
    const p = ctx.player;
    this.finaleT += dt;
    const dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01;
    this.faceTo(p.pos.x, p.pos.z, dt, 4);
    if (d > 2.6 && this.finaleT < 6) { this.move.set((dx / d) * 2.2, 0, (dz / d) * 2.2); this.setAnim('walk'); }
    else this.setAnim('idle');
    this.phase += dt * Math.hypot(this.move.x, this.move.z);
    if (this.finaleT >= this.finaleEnd && !this.done) {
      this.done = true;
      p.deathGuard = false;
      ctx.battle.victory({ captured: true });
    }
  }
}
