// 第四章 Boss：深淵骨龍。幽冥龍息（扇形預警＋燃燒地面）、尾部橫掃、隕晶墜落、空中俯衝、撕咬；
// 72% 召喚熔岩魔裔與晶蛛；50% 進入「深淵之翼」：升空無敵，三次低空掠襲沿直線噴火；
// 36% 召喚牛頭魔；25% 狂暴
import { Boss } from './Boss.js';

const BASE_FLY = 0.15;

export class DragonBoss extends Boss {
  init(type, data, opts = {}) {
    super.init(type, data, opts);
    // Boss 版骨龍體型更大
    this.scale = 2.7;
    this.radius = data.radius * (2.7 / data.scale);
    this.fly = BASE_FLY;
    this.cameraExtra = 9; // 巨龍體型龐大，拉遠鏡頭
    this.summonMarks = [0.72, 0.36];
    this.breathCd = 3.5;
    this.sweepCd = 2;
    this.rainCd = 6;
    this.diveCd = 9;
    this.biteCd = 1;
    this.skyDone = false;
    this.enraged = false;
    this._onActEnd = null;
    return this;
  }
  update(dt, ctx, think) {
    this.ctx = ctx;
    if (this.dying) { this.fly = Math.max(0, this.fly - dt * 3); this.y = Math.max(0, this.y - dt * 6); return super.update(dt, ctx, think); }
    this.t += dt;
    this.stateT += dt;
    this.flash = Math.max(0, this.flash - dt * 6);
    this.slowT -= dt; this.gripT -= dt; this.curseT -= dt; this.rootT -= dt;
    this.breathCd -= dt; this.sweepCd -= dt; this.rainCd -= dt; this.diveCd -= dt; this.biteCd -= dt;
    this.move.set(0, 0, 0);
    const p = ctx.player;
    const hpK = this.hp / this.maxHp;
    const sk = this.data.skills;
    // 胸口的冥火與餘燼
    if (Math.random() < dt * (this.enraged ? 22 : 10)) ctx.particles.emit({ x: this.pos.x + (Math.random() - 0.5) * 2, y: this.fly + 2 + Math.random() * 2, z: this.pos.z + (Math.random() - 0.5) * 2, count: 1, radius: 1.2, up: 1.5, color: this.enraged ? 0xff3010 : (Math.random() < 0.5 ? 0xff6a20 : 0xb050ff), size: 0.45, life: 0.9 });

    if (this.state === 'chase') {
      // 召喚援軍
      if (this.summonMarks.length && hpK < this.summonMarks[0]) {
        const second = this.summonMarks.length === 1;
        this.summonMarks.shift();
        this._beginAct('summon', 1.6, 'cast', (k, first) => {
          if (first) { ctx.audio.play('roar', { big: true }); ctx.cameraCtl.shake(0.5); ctx.magic.circle({ x: this.pos.x, z: this.pos.z, radius: 8, duration: 1.6, color: 'red', spin: 2 }); }
        }, () => {
          const list = second ? ['minotaur', 'hound', 'hound', 'minotaur', 'hound', 'hound'] : ['lavaFiend', 'crystalSpider', 'lavaFiend', 'lavaFiend', 'crystalSpider', 'lavaFiend'];
          list.forEach((t, i) => {
            const a = (i / list.length) * Math.PI * 2;
            const o = t === 'minotaur' ? { aggro: true, hpMult: 0.7, atkMult: 0.5 } : { aggro: true };
            ctx.spawn.spawnEnemy(t, this.pos.x + Math.cos(a) * 8, this.pos.z + Math.sin(a) * 8, o);
          });
          ctx.hud.toast(second ? '深淵骨龍的咆哮喚來了牛頭魔！' : '深淵骨龍喚醒了熔岩中的魔物！', 'warn');
        }, 0.7);
      } else if (!this.skyDone && hpK < 0.5) {
        this._skyPhase();
      } else if (!this.enraged && hpK < 0.25) {
        this.enraged = true;
        this.speed *= 1.25;
        ctx.hud.banner('深淵骨龍 狂暴化！', 'boss');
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
        this.faceTo(tg.pos.x, tg.pos.z, dt, 2.5);
        const cdK = this.enraged ? 0.65 : 1;
        if (d < 6.5 && this.sweepCd <= 0) { this._tailSweep(sk[1]); this.sweepCd = 6.5 * cdK; break; }
        if (d < 12 && this.breathCd <= 0 && Math.abs(this._angleTo(tg)) < 0.5) { this._breath(sk[0]); this.breathCd = 8 * cdK; break; }
        if (this.rainCd <= 0 && d < 16) { ctx.skills._cast(this, sk[3], tg, d, 'friendly'); this.rainCd = 10 * cdK; break; }
        if (this.diveCd <= 0 && d > 9 && d < 20) { this._skyDive(sk[2], tg); this.diveCd = 13 * cdK; break; }
        if (d < 5.5 && this.biteCd <= 0 && Math.abs(this._angleTo(tg)) < 0.6) { this._bite(); this.biteCd = this.enraged ? 1.4 : 2.2; break; }
        if (d > 4.5) {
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
    }
    this.curSpeed = Math.hypot(this.move.x, this.move.z);
    this.phase += dt * this.curSpeed * 1.1;
    if (this.state === 'act' && (this.actName === 'sky' || this.actName === 'dive')) ctx.collision.resolve(this.pos, this.radius);
    else this.physics(dt, ctx.collision);
  }
  _angleTo(tg) {
    let a = Math.atan2(tg.pos.x - this.pos.x, tg.pos.z - this.pos.z) - this.yaw;
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }
  /** 撕咬：前方短扇形 */
  _bite() {
    const ctx = this.ctx, yaw = this.yaw;
    ctx.magic.telegraph({ x: this.pos.x, z: this.pos.z, yaw, radius: 6, arcDeg: 80, duration: 0.55 });
    this._beginAct('bite', 1.0, 'attack', null, () => {
      ctx.combat.area(this.pos.x, this.pos.z, 6, this.atk * 1.0, { targetFaction: 'friendly', source: this, yaw, halfArc: 0.7, knock: 5, stagger: true, shake: 0.35 });
      ctx.slashes.spawn({ x: this.pos.x, y: 1.6, z: this.pos.z, yaw, radius: 6, arc: 90, color: 0xff5030, duration: 0.25 });
      ctx.audio.play('heavySwing');
    }, 0.6);
  }
  /** 尾部橫掃：環形預警 */
  _tailSweep(s) {
    const ctx = this.ctx;
    const r = this.enraged ? 8.5 : 7.5;
    ctx.magic.telegraph({ x: this.pos.x, z: this.pos.z, radius: r, duration: 0.85 });
    this._beginAct('sweep', 1.35, 'attack', (k) => { if (k > 0.55 && k < 0.85) this.yaw += 0.35; }, () => {
      ctx.combat.area(this.pos.x, this.pos.z, r, this.atk * s.mult, { targetFaction: 'friendly', source: this, knock: 10, lift: 4, stagger: true, shake: 0.6 });
      ctx.slashes.spawn({ x: this.pos.x, y: 0.8, z: this.pos.z, yaw: this.yaw, radius: r, arc: 360, color: 0xff4020, duration: 0.4 });
      ctx.particles.emit({ x: this.pos.x, y: 0.3, z: this.pos.z, count: 40, radius: r * 0.8, speed: 4, up: 2, color: 0x6a5a5a, size: 0.8, life: 0.7, gravity: 4 });
      ctx.audio.play('heavySwing'); ctx.audio.play('slam');
    }, 0.66);
  }
  /** 幽冥龍息：扇形預警後持續噴火，並留下燃燒地面 */
  _breath(s) {
    const ctx = this.ctx, yaw = this.yaw;
    const R = 13, half = 0.56;
    ctx.magic.telegraph({ x: this.pos.x, z: this.pos.z, yaw, radius: R, arcDeg: (half * 2 * 180) / Math.PI, duration: 0.95, color: 0xff6a20 });
    let lastTick = -1;
    this._beginAct('breath', 2.5, 'cast', (k, first) => {
      const T = k * 2.5;
      if (T > 0.95 && T < 2.25) {
        if (lastTick < 0) ctx.audio.play('fireBreath');
        const step = Math.floor((T - 0.95) / 0.22);
        if (step !== lastTick) {
          lastTick = step;
          ctx.combat.area(this.pos.x, this.pos.z, R, this.atk * s.mult, { targetFaction: 'friendly', source: this, yaw, halfArc: half, knock: 1.5 });
        }
        const hx = this.pos.x + Math.sin(yaw) * 3.2, hz = this.pos.z + Math.cos(yaw) * 3.2, hy = this.fly + 2.6;
        for (let i = 0; i < 4; i++) {
          const a = yaw + (Math.random() - 0.5) * half * 1.7, sp = 11 + Math.random() * 6;
          ctx.particles.emit({ x: hx, y: hy, z: hz, count: 1, speed: 0.4, up: 0, dir: [Math.sin(a) * sp, -hy * 0.9, Math.cos(a) * sp], color: Math.random() < 0.35 ? 0xb050ff : (Math.random() < 0.5 ? 0xff5010 : 0xffa030), size: 1.0, size1: 2.2, life: 0.75, drag: 0.4 });
        }
        if (Math.random() < 0.3) ctx.cameraCtl.shake(0.12);
      }
    }, () => {}, 0.99);
    this._onActEnd = () => {
      for (const dist of [5, 9]) ctx.skills.firePool(this, this.pos.x + Math.sin(yaw) * dist, this.pos.z + Math.cos(yaw) * dist, 2.6, 5, this.atk * 0.18, 'friendly');
    };
  }
  /** 空中俯衝：升空後砸向目標 */
  _skyDive(s, tg) {
    const ctx = this.ctx;
    const tx = tg.pos.x, tz = tg.pos.z, sx = this.pos.x, sz = this.pos.z;
    const r = 6;
    ctx.magic.telegraph({ x: tx, z: tz, radius: r, duration: 1.45 });
    ctx.audio.play('roar', { big: true });
    this._beginAct('dive', 1.9, 'skill', (k) => {
      if (k < 0.4) { this.fly = BASE_FLY + (k / 0.4) * 7; }
      else if (k < 0.76) {
        const m = (k - 0.4) / 0.36;
        this.pos.x = sx + (tx - sx) * m; this.pos.z = sz + (tz - sz) * m;
        this.fly = BASE_FLY + 7 * (1 - m * m);
      } else this.fly = BASE_FLY;
    }, () => {
      this.fly = BASE_FLY;
      ctx.combat.area(tx, tz, r, this.atk * s.mult * 0.55, { targetFaction: 'friendly', source: this, knock: 11, lift: 6, stagger: true, shake: 1.0 });
      this._impact(tx, tz, r);
      ctx.skills.firePool(this, tx, tz, 3.2, 4, this.atk * 0.18, 'friendly');
    }, 0.77);
    this._onActEnd = () => { this.fly = BASE_FLY; };
  }
  /** 深淵之翼：升空無敵，沿直線低空掠襲三次 */
  _skyPhase() {
    const ctx = this.ctx;
    this.skyDone = true;
    this.invuln = true;
    ctx.hud.banner('深淵之翼', 'boss');
    ctx.hud.toast('骨龍升空掠襲！注意地面的火線預警', 'warn');
    ctx.audio.play('roar', { big: true });
    ctx.cameraCtl.shake(0.8);
    const ASC = 1.2, PASS = 2.6, NP = 3, DESC = 1.3;
    const DUR = ASC + PASS * NP + DESC;
    const b = ctx.collision.bounds;
    const clampX = (x) => Math.max(b.minX + 3, Math.min(b.maxX - 3, x));
    const clampZ = (z) => Math.max(b.minZ + 3, Math.min(b.maxZ - 3, z));
    let pass = -1, line = null, landed = false;
    this._beginAct('sky', DUR, 'cast', (k) => {
      const T = k * DUR;
      const pl = ctx.player;
      if (T < ASC) { this.fly = BASE_FLY + (T / ASC) * 5.5; return; }
      const pi = Math.floor((T - ASC) / PASS);
      if (pi < NP) {
        const pt = T - ASC - pi * PASS;
        if (pi !== pass) {
          pass = pi;
          const a = Math.random() * Math.PI * 2;
          const dx = Math.sin(a), dz = Math.cos(a);
          const L = 15;
          const sx = clampX(pl.pos.x - dx * L), sz = clampZ(pl.pos.z - dz * L);
          const ex = clampX(pl.pos.x + dx * L), ez = clampZ(pl.pos.z + dz * L);
          const len = Math.hypot(ex - sx, ez - sz) || 1;
          const n = Math.max(3, Math.round(len / 3));
          const pts = [];
          for (let i = 0; i <= n; i++) {
            const f = i / n;
            const x = sx + (ex - sx) * f, z = sz + (ez - sz) * f;
            pts.push({ x, z, f, hit: false });
            ctx.magic.telegraph({ x, z, radius: 2.6, duration: 1.0 + f * 1.3, color: 0xff6a20 });
          }
          line = { sx, sz, ex, ez, pts, ox: this.pos.x, oz: this.pos.z };
          ctx.audio.play('roar');
        }
        if (pt < 0.9) {
          // 飛往起點
          const m = pt / 0.9;
          this.pos.x = line.ox + (line.sx - line.ox) * m; this.pos.z = line.oz + (line.sz - line.oz) * m;
          this.yaw = Math.atan2(line.ex - line.sx, line.ez - line.sz);
          this.fly = BASE_FLY + 5.5 - m * 2.5;
        } else if (pt < 2.2) {
          // 低空掠襲並沿線噴火
          const m = (pt - 0.9) / 1.3;
          this.pos.x = line.sx + (line.ex - line.sx) * m; this.pos.z = line.sz + (line.ez - line.sz) * m;
          this.fly = BASE_FLY + 3 - Math.sin(m * Math.PI) * 0.8;
          if (!line.snd) { line.snd = true; ctx.audio.play('fireBreath'); }
          for (const q of line.pts) if (!q.hit && q.f <= m) {
            q.hit = true;
            ctx.combat.area(q.x, q.z, 2.6, this.atk * 0.75, { targetFaction: 'friendly', source: this, stagger: true, knock: 4 });
            ctx.skills.firePool(this, q.x, q.z, 2.2, 4.5, this.atk * 0.15, 'friendly');
            ctx.particles.emit({ x: q.x, y: 0.4, z: q.z, count: 18, radius: 1.4, speed: 4, up: 4, color: 0xff6a20, size: 0.6, life: 0.6 });
          }
          const hy = this.fly + 2;
          ctx.particles.emit({ x: this.pos.x, y: hy, z: this.pos.z, count: 3, speed: 1, up: -6, color: Math.random() < 0.5 ? 0xff5010 : 0xffa030, size: 1.0, size1: 2, life: 0.5, drag: 0.3 });
        } else {
          line.ox = this.pos.x; line.oz = this.pos.z;
          this.fly = Math.min(BASE_FLY + 5.5, this.fly + 0.15);
        }
        return;
      }
      // 降落：落點預警
      const dt0 = T - ASC - PASS * NP;
      if (!landed) {
        landed = true;
        line = { lx: clampX((this.pos.x + pl.pos.x) / 2), lz: clampZ((this.pos.z + pl.pos.z) / 2), ox: this.pos.x, oz: this.pos.z };
        ctx.magic.telegraph({ x: line.lx, z: line.lz, radius: 6.5, duration: DESC * 0.9 });
      }
      const m = Math.min(1, dt0 / (DESC * 0.9));
      this.pos.x = line.ox + (line.lx - line.ox) * m; this.pos.z = line.oz + (line.lz - line.oz) * m;
      this.fly = BASE_FLY + 5.5 * (1 - m * m);
      if (m >= 1 && !line.boom) {
        line.boom = true;
        this.fly = BASE_FLY;
        ctx.combat.area(line.lx, line.lz, 6.5, this.atk * 1.3, { targetFaction: 'friendly', source: this, knock: 11, lift: 6, stagger: true, shake: 1.0 });
        this._impact(line.lx, line.lz, 6.5);
      }
    }, () => {}, 0.999);
    this._onActEnd = () => {
      this.invuln = false;
      this.fly = BASE_FLY;
      ctx.hud.toast('骨龍落地了，趁現在反擊！', 'good');
    };
  }
}

