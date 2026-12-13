// 第五章最終 Boss：永夜魔皇。皇權三連斬、血月審判、王權衝鋒、魔劍橫斬；
// 75% / 40% 召喚禁衛軍；50% 進入「永夜降臨」：退回王座並展開護盾（無敵），全場變暗，
// 場上出現 4 座血月結晶——全部摧毀即可打破護盾並讓魔皇暈眩（受到傷害 +50%）；
// 30 秒內未摧毀則釋放「永夜衝擊」。22% 以下狂暴。
import { Boss } from './Boss.js';

const THRONE = { x: 0, z: -80 };
const ARENA = { x: 0, z: -66 };

export class EmperorBoss extends Boss {
  init(type, data, opts = {}) {
    super.init(type, data, opts);
    this.scale = 2.3;
    this.radius = data.radius * (2.3 / data.scale);
    this.cameraExtra = 7;
    this.summonMarks = [0.75, 0.4];
    this.cleaveCd = 1.5;
    this.judgeCd = 5;
    this.chargeCd = 7;
    this.swingCd = 1;
    this.nightDone = false;
    this.night = null;
    this.enraged = false;
    this.vulnT = 0;
    this._onActEnd = null;
    return this;
  }
  update(dt, ctx, think) {
    this.ctx = ctx;
    if (this.dying) { if (ctx.battle) ctx.battle.nightDark = 0; return super.update(dt, ctx, think); }
    this.t += dt;
    this.stateT += dt;
    this.flash = Math.max(0, this.flash - dt * 6);
    this.slowT -= dt; this.gripT -= dt; this.curseT -= dt; this.rootT -= dt; this.vulnT -= dt;
    this.cleaveCd -= dt; this.judgeCd -= dt; this.chargeCd -= dt; this.swingCd -= dt;
    this.move.set(0, 0, 0);
    const p = ctx.player;
    const hpK = this.hp / this.maxHp;
    const sk = this.data.skills;
    // 血月魔氣
    if (Math.random() < dt * (this.enraged ? 24 : 12)) ctx.particles.emit({ x: this.pos.x + (Math.random() - 0.5) * 1.6, y: 0.5 + Math.random() * 4, z: this.pos.z + (Math.random() - 0.5) * 1.6, count: 1, radius: 0.8, up: 1.2, color: this.enraged ? 0xff1020 : 0xc01030, size: 0.45, life: 1 });

    if (this.state === 'chase') {
      if (this.summonMarks.length && hpK < this.summonMarks[0]) {
        const second = this.summonMarks.length === 1;
        this.summonMarks.shift();
        this._beginAct('summon', 1.5, 'cast', (k, first) => {
          if (first) { ctx.audio.play('roar', { big: true }); ctx.cameraCtl.shake(0.5); ctx.magic.circle({ x: this.pos.x, z: this.pos.z, radius: 8, duration: 1.5, color: 'red', spin: 2 }); }
        }, () => {
          const list = this.summonList(second);
          list.forEach((t, i) => {
            const a = (i / list.length) * Math.PI * 2;
            ctx.spawn.spawnEnemy(t, this.pos.x + Math.cos(a) * 8, this.pos.z + Math.sin(a) * 8, { aggro: true });
          });
          ctx.hud.toast(this.summonToast(second), 'warn');
        }, 0.7);
      } else if (!this.nightDone && hpK < 0.5) {
        this._eternalNight();
      } else if (!this.enraged && hpK < 0.22) {
        this.enraged = true;
        this.speed *= 1.25;
        ctx.hud.banner('永夜魔皇 狂怒', 'boss');
        ctx.audio.play('roar', { big: true });
        ctx.cameraCtl.shake(0.7);
      }
    }
    const spdMul = this.slowT > 0 ? ctx.data.skills.grip.bossSlow : 1;

    switch (this.state) {
      case 'intro':
        if (!this._roared && this.stateT > 0.6) { this._roared = true; ctx.audio.play('roar', { big: true }); ctx.cameraCtl.shake(0.8); }
        if (this.stateT > 2.4) { this.setState('chase'); this.setAnim('walk'); }
        break;
      case 'chase': {
        const tg = p.alive ? p : ctx.combat.friendliesIn(this.pos.x, this.pos.z, 24)[0];
        this.target = tg || null;
        if (!tg) { this.setAnim('idle'); break; }
        const dx = tg.pos.x - this.pos.x, dz = tg.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01;
        this.faceTo(tg.pos.x, tg.pos.z, dt, 3);
        const cdK = this.enraged ? 0.65 : 1;
        if (this.judgeCd <= 0 && d < 18 && ctx.skills._cast(this, sk[1], tg, d, 'friendly')) { this.judgeCd = 10 * cdK; break; }
        if (this.cleaveCd <= 0 && d < 6 && ctx.skills._cast(this, sk[0], tg, d, 'friendly')) { this.cleaveCd = 7 * cdK; break; }
        if (this.chargeCd <= 0 && d > 7 && d < 20 && ctx.skills._cast(this, sk[2], tg, d, 'friendly')) { this.chargeCd = 12 * cdK; break; }
        if (d < 5 && this.swingCd <= 0) { this._swing(); this.swingCd = this.enraged ? 1.6 : 2.4; break; }
        if (d > 3.8) {
          const s = this.speed * spdMul;
          this.move.set((dx / d) * s, 0, (dz / d) * s);
          this.setAnim('walk');
        } else this.setAnim('idle');
        break;
      }
      case 'skill': {
        if (this.pending) this.pending(dt);
        this.at = this.stateT / (this.skillDur || 1);
        if (this.stateT >= this.skillDur) { this.pending = null; this.setState('chase'); this.setAnim('walk'); }
        break;
      }
      case 'act': {
        const k = Math.min(1, this.stateT / this.actDur);
        this.at = k;
        if (this.actTick) { this.actTick(k, !this.actStarted, dt); this.actStarted = true; }
        if (!this.hitDone && k >= this.actHitAt) { this.hitDone = true; if (this.actHit) this.actHit(); }
        if (this.stateT >= this.actDur) {
          this.setState('chase'); this.setAnim('walk'); this.y = 0;
          if (this._onActEnd) { const f = this._onActEnd; this._onActEnd = null; f(); }
        }
        break;
      }
      case 'night': this._nightTick(dt); break;
      case 'stunned': {
        this.setAnim('hit');
        this.at = (this.stateT % 0.5) / 0.5;
        if (Math.random() < dt * 10) ctx.particles.emit({ x: this.pos.x, y: 4.6, z: this.pos.z, count: 1, radius: 0.8, up: 0.3, speed: 1, color: 0xffd060, size: 0.35, life: 0.6 });
        if (this.stateT >= 4.5) { this.setState('chase'); this.setAnim('walk'); }
        break;
      }
    }
    this.curSpeed = Math.hypot(this.move.x, this.move.z);
    this.phase += dt * this.curSpeed * 1.2;
    if (this.state === 'night' || this.state === 'stunned') ctx.collision.resolve(this.pos, this.radius);
    else this.physics(dt, ctx.collision);
  }
  // 可由子類別（第七章：千年前的魔皇）覆寫
  summonList(second) { return second ? ['imperialGuard', 'imperialGuard', 'bloodArbalest', 'lavaFiend', 'bloodArbalest', 'imperialGuard'] : ['imperialGuard', 'bloodArbalest', 'imperialGuard', 'bloodArbalest', 'skeleton', 'skeleton']; }
  summonToast(second) { return second ? '魔皇號令：禁衛軍，誓死護駕！' : '魔皇召來了皇家禁衛！'; }
  nightCenter() { return { x: THRONE.x, z: THRONE.z, ax: ARENA.x, az: ARENA.z }; }
  nightText() { return { banner: '永夜降臨', toast: '魔皇展開了永夜護盾！30 秒內摧毀 4 座血月結晶' }; }
  /** 魔劍橫斬：前方扇形 */
  _swing() {
    const ctx = this.ctx, yaw = this.yaw;
    ctx.magic.telegraph({ x: this.pos.x, z: this.pos.z, yaw, radius: 5.8, arcDeg: 150, duration: 0.55, color: 0xff2040 });
    this._beginAct('swing', 1.0, 'attack', null, () => {
      ctx.combat.area(this.pos.x, this.pos.z, 5.8, this.atk * 1.0, { targetFaction: 'friendly', source: this, yaw, halfArc: 1.3, knock: 6, stagger: true, shake: 0.35 });
      ctx.slashes.spawn({ x: this.pos.x, y: 1.6, z: this.pos.z, yaw, radius: 5.8, arc: 150, color: 0xff2040, duration: 0.28 });
      ctx.audio.play('heavySwing');
    }, 0.58);
  }
  /** 永夜降臨：退回王座、展開護盾、召喚 4 座血月結晶 */
  _eternalNight() {
    const ctx = this.ctx;
    this.nightDone = true;
    this.invuln = true;
    this.setState('night');
    this.setAnim('cast');
    ctx.particles.emit({ x: this.pos.x, y: 2, z: this.pos.z, count: 60, radius: 1.5, speed: 6, up: 2, color: 0xc01030, size: 0.6, life: 0.7 });
    const nc = this.nightCenter();
    this.pos.x = nc.x; this.pos.z = nc.z;
    this.yaw = 0;
    ctx.particles.emit({ x: this.pos.x, y: 2, z: this.pos.z, count: 60, radius: 1.5, speed: 6, up: 2, color: 0xc01030, size: 0.6, life: 0.7 });
    ctx.battle.nightDark = 0.8;
    const nt = this.nightText();
    ctx.hud.banner(nt.banner, 'boss');
    ctx.hud.toast(nt.toast, 'warn');
    ctx.audio.play('roar', { big: true });
    ctx.cameraCtl.shake(1.0);
    const shards = [];
    const hp = 500;
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i / 4) * Math.PI * 2;
      const x = nc.ax + Math.cos(a) * 12, z = nc.az + Math.sin(a) * 10;
      ctx.spawn.makePortal(x, z, hp, 'bloodCrystal');
      const u = ctx.spawn.portals[ctx.spawn.portals.length - 1];
      u.spawnT = Infinity; // 結晶不會生成魔物
      u.bossShard = true;
      shards.push(u);
    }
    this.night = { t: 0, shards, judgeT: 2.5, limit: 30, blast: false };
    this._shield = ctx.magic.circle({ x: this.pos.x, z: this.pos.z, radius: 4, duration: 40, color: 'red', spin: 1.2 });
  }
  _nightTick(dt) {
    const ctx = this.ctx, n = this.night, p = ctx.player;
    n.t += dt;
    this.setAnim('cast');
    this.at = (n.t % 1.2) / 1.2;
    if (Math.random() < dt * 30) ctx.particles.emit({ x: this.pos.x, y: 0.5 + Math.random() * 5, z: this.pos.z, count: 1, radius: 3.5, up: 0.4, speed: 0.5, color: 0xff2040, size: 0.4, life: 0.8 });
    // 結晶與魔皇之間的血色連線
    for (const s of n.shards) if (s.alive && Math.random() < dt * 8) {
      const f = Math.random();
      ctx.particles.emit({ x: s.pos.x + (this.pos.x - s.pos.x) * f, y: 2.5, z: s.pos.z + (this.pos.z - s.pos.z) * f, count: 1, speed: 0.1, up: 0.1, color: 0xff3050, size: 0.35, life: 0.4 });
    }
    // 持續降下血月審判
    n.judgeT -= dt;
    if (n.judgeT <= 0 && p.alive) {
      n.judgeT = this.enraged ? 2.5 : 3.4;
      const spots = [[p.pos.x, p.pos.z]];
      for (let i = 0; i < 3; i++) { const a = Math.random() * Math.PI * 2, r = 3 + Math.random() * 5; spots.push([p.pos.x + Math.sin(a) * r, p.pos.z + Math.cos(a) * r]); }
      for (const [x, z] of spots) ctx.magic.telegraph({ x, z, radius: 2.6, duration: 1.2, color: 0xff2040 });
      ctx.skills.after(1.2, () => {
        for (const [x, z] of spots) {
          ctx.combat.area(x, z, 2.6, this.atk * 0.8, { targetFaction: 'friendly', source: this, stagger: true, knock: 4 });
          ctx.magic.beam({ x, z, radius: 1.4, height: 22, duration: 0.8, color: 0xff2040 });
          ctx.particles.emit({ x, y: 0.5, z, count: 18, radius: 1.3, speed: 4, up: 4, color: 0xff2040, size: 0.45, life: 0.7 });
        }
        ctx.audio.play('smite');
      });
    }
    const left = n.shards.filter((s) => s.alive && !s.dying).length;
    if (left === 0) {
      // 護盾破碎：暈眩並受到額外傷害
      this._endNight();
      this.vulnT = 4.5;
      this.setState('stunned');
      ctx.hud.banner('護盾碎裂', 'victory');
      ctx.hud.toast('魔皇暈眩！4 秒內受到的傷害 +50%', 'good');
      ctx.audio.play('explode');
      ctx.cameraCtl.shake(0.8);
      return;
    }
    if (n.t >= n.limit - 2.2 && !n.warned) {
      n.warned = true;
      ctx.magic.telegraph({ x: this.pos.x, z: this.pos.z, radius: 34, duration: 2.2, color: 0xff1020 });
      ctx.hud.toast('永夜衝擊即將爆發！', 'warn');
    }
    if (n.t >= n.limit) {
      // 永夜衝擊：全場大範圍傷害，剩餘結晶崩解
      ctx.combat.area(this.pos.x, this.pos.z, 34, this.atk * 1.6, { targetFaction: 'friendly', source: this, knock: 8, stagger: true, shake: 1.2 });
      ctx.slashes.spawn({ x: this.pos.x, y: 0.5, z: this.pos.z, radius: 2, ring: true, grow: 34, color: 0xff1020, duration: 0.9 });
      ctx.particles.emit({ x: this.pos.x, y: 2, z: this.pos.z, count: 150, radius: 2, speed: 22, up: 3, color: 0xff2030, size: 0.6, life: 1 });
      ctx.audio.play('explode');
      for (const s of n.shards) if (s.alive && !s.dying) { s.hp = 0; ctx.combat.kill(s, null); }
      this._endNight();
      this.setState('chase');
      this.setAnim('walk');
    }
  }
  _endNight() {
    const ctx = this.ctx;
    this.invuln = false;
    ctx.battle.nightDark = 0;
    if (this._shield && this._shield.t !== undefined) this._shield.t = this._shield.dur;
    this.night = null;
  }
}
