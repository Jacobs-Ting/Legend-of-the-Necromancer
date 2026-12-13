// 第七章 Boss：千年前的瑟蕾娜 —— 全盛時期的白骨女王（骨之死靈法師）。
// 鏡像戰：使用女主角原本（尚未領悟寶石流派）的戰鬥方式：
//   白骨三連斬、魂步斬（突進）、死神迴旋（蓄力迴旋）、亡者之潮（三道擴散白骨潮）、號令古代骨之軍團。
// 50%：骨之壁壘 —— 立起 3 座白骨圖騰並展開護盾，28 秒內未摧毀則釋放「白骨崩潮」。
import { Boss } from './Boss.js';

const GOLD = 0xffe090;

export class PastSerenaBoss extends Boss {
  init(type, data, opts = {}) {
    super.init(type, data, opts);
    this.renderFaction = 'pastSelena';
    this.scale = data.scale || 1.35;
    this.cameraExtra = 4;
    this.summonMarks = [0.75, 0.3];
    this.comboCd = 1; this.dashCd = 4; this.spinCd = 6; this.tideCd = 10;
    this.bastionDone = false; this.bastion = null;
    this.enraged = false;
    this._onActEnd = null;
    this.legionCalled = false;
    return this;
  }
  setVariant() { this.renderFaction = 'pastSelena'; }

  update(dt, ctx, think) {
    this.ctx = ctx;
    if (this.dying) return super.update(dt, ctx, think);
    this.t += dt;
    this.stateT += dt;
    this.flash = Math.max(0, this.flash - dt * 6);
    this.slowT -= dt; this.gripT -= dt; this.curseT -= dt; this.rootT -= dt; this.vulnT -= dt;
    this.comboCd -= dt; this.dashCd -= dt; this.spinCd -= dt; this.tideCd -= dt;
    this.move.set(0, 0, 0);
    const p = ctx.player;
    const hpK = this.hp / this.maxHp;
    // 金白色魂光
    if (Math.random() < dt * (this.enraged ? 22 : 12)) ctx.particles.emit({ x: this.pos.x + (Math.random() - 0.5) * 1.2, y: 0.4 + Math.random() * 2.4, z: this.pos.z + (Math.random() - 0.5) * 1.2, count: 1, radius: 0.5, up: 1, color: GOLD, size: 0.3, life: 0.9 });

    if (this.state === 'chase') {
      if (!this.legionCalled) { this.legionCalled = true; this._callLegion(false); return; }
      if (this.summonMarks.length && hpK < this.summonMarks[0]) { this.summonMarks.shift(); this._callLegion(true); return; }
      if (!this.bastionDone && hpK < 0.5) { this._boneBastion(); return; }
      if (!this.enraged && hpK < 0.25) {
        this.enraged = true;
        this.speed *= 1.2;
        ctx.hud.banner('白骨女王 覺醒', 'boss');
        ctx.hud.say('千年前的瑟蕾娜', '我不能輸……我的軍團，還在等我帶他們回家。', 4.5);
        ctx.audio.play('roar', { big: true });
      }
    }
    const spdMul = this.slowT > 0 ? ctx.data.skills.grip.bossSlow : 1;
    switch (this.state) {
      case 'intro':
        this.setAnim('victory');
        if (this.stateT > 2.2) { this.setState('chase'); this.setAnim('run'); }
        break;
      case 'chase': {
        const tg = p.alive ? p : ctx.combat.friendliesIn(this.pos.x, this.pos.z, 24)[0];
        if (!tg) { this.setAnim('idle'); break; }
        const dx = tg.pos.x - this.pos.x, dz = tg.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01;
        this.faceTo(tg.pos.x, tg.pos.z, dt, 6);
        const cdK = this.enraged ? 0.65 : 1;
        if (this.tideCd <= 0 && d < 12) { this._tide(); this.tideCd = 14 * cdK; break; }
        if (this.spinCd <= 0 && d < 4.5) { this._spin(); this.spinCd = 8 * cdK; break; }
        if (this.dashCd <= 0 && d > 5 && d < 16) { this._dash(tg); this.dashCd = 6 * cdK; break; }
        if (this.comboCd <= 0 && d < 3.2) { this._combo(0); this.comboCd = (this.enraged ? 1.3 : 2.0); break; }
        if (d > 2.6) {
          const s = this.speed * spdMul;
          this.move.set((dx / d) * s, 0, (dz / d) * s);
          this.setAnim('run');
        } else this.setAnim('idle');
        break;
      }
      case 'act': {
        const k = Math.min(1, this.stateT / this.actDur);
        this.at = k;
        if (this.actTick) { this.actTick(k, !this.actStarted, dt); this.actStarted = true; }
        if (!this.hitDone && k >= this.actHitAt) { this.hitDone = true; if (this.actHit) this.actHit(); }
        if (this.stateT >= this.actDur) {
          this.setState('chase'); this.setAnim('run');
          if (this._onActEnd) { const f = this._onActEnd; this._onActEnd = null; f(); }
        }
        break;
      }
      case 'bastion': this._bastionTick(dt); break;
      case 'stunned':
        this.setAnim('hit');
        if (Math.random() < dt * 10) ctx.particles.emit({ x: this.pos.x, y: 2.6, z: this.pos.z, count: 1, radius: 0.6, up: 0.3, speed: 1, color: GOLD, size: 0.3, life: 0.6 });
        if (this.stateT >= 4.5) { this.setState('chase'); this.setAnim('run'); }
        break;
    }
    this.curSpeed = Math.hypot(this.move.x, this.move.z);
    this.phase += dt * this.curSpeed * 1.4;
    if (this.state === 'bastion' || this.state === 'stunned') ctx.collision.resolve(this.pos, this.radius);
    else this.physics(dt, ctx.collision);
  }

  // ---------------------------------------------------------------- 招式
  _slash(radius, mult, arc, knock) {
    const ctx = this.ctx, yaw = this.yaw;
    const x = this.pos.x + Math.sin(yaw) * 0.8, z = this.pos.z + Math.cos(yaw) * 0.8;
    ctx.combat.area(x, z, radius, this.atk * mult, { targetFaction: 'friendly', source: this, yaw, halfArc: (arc / 360) * Math.PI, knock, stagger: true });
    ctx.slashes.spawn({ x, y: 1.1, z, yaw, radius, arc, color: GOLD, duration: 0.25 });
    ctx.audio.play('swing');
  }
  /** 白骨三連斬 */
  _combo(i) {
    const anims = ['attack1', 'attack2', 'attack3'];
    const mult = this.data.skills[0].mult * (i === 2 ? 1.5 : 1);
    const ctx = this.ctx;
    if (i === 0) ctx.magic.telegraph({ x: this.pos.x, z: this.pos.z, yaw: this.yaw, radius: 3.4, arcDeg: 150, duration: 0.35, color: GOLD });
    this._beginAct('combo' + i, i === 2 ? 0.6 : 0.42, anims[i], (k, first, dt) => {
      if (k < 0.5 && ctx.player.alive) this.faceTo(ctx.player.pos.x, ctx.player.pos.z, dt, 8);
      if (k < 0.45) { this.move.set(Math.sin(this.yaw) * 4, 0, Math.cos(this.yaw) * 4); }
    }, () => this._slash(i === 2 ? 3.6 : 3.2, mult, i === 2 ? 200 : 150, i === 2 ? 6 : 2.5), 0.5);
    if (i < 2) this._onActEnd = () => { if (this.state === 'chase') this._combo(i + 1); };
  }
  /** 魂步斬：化為魂影突進 */
  _dash(tg) {
    const ctx = this.ctx;
    const a = Math.atan2(tg.pos.x - this.pos.x, tg.pos.z - this.pos.z);
    const L = Math.min(14, Math.hypot(tg.pos.x - this.pos.x, tg.pos.z - this.pos.z) + 3);
    const sx = Math.sin(a), sz = Math.cos(a);
    this.yaw = a;
    for (let i = 1; i <= 7; i++) ctx.magic.telegraph({ x: this.pos.x + sx * (i / 7) * L, z: this.pos.z + sz * (i / 7) * L, radius: 1.3, duration: 0.65, color: GOLD });
    const hit = new Set();
    let moved = 0;
    this._beginAct('dash', 1.05, 'charge', (k, first, dt) => {
      if (k > 0.62 && moved < L) {
        this.setAnim('dodge');
        const step = Math.min(L - moved, L * dt / 0.22);
        moved += step;
        this.pos.x += sx * step; this.pos.z += sz * step;
        for (const e of ctx.combat.friendliesIn(this.pos.x, this.pos.z, 1.6, [])) if (!hit.has(e)) { hit.add(e); ctx.combat.damage(e, this.atk * this.data.skills[1].mult, { source: this, kx: sx, kz: sz, knock: 5, stagger: true }); }
        ctx.particles.emit({ x: this.pos.x, y: 1, z: this.pos.z, count: 3, radius: 0.4, speed: 0.5, up: 0.5, color: 0x2a1838, size: 0.9, size1: 1.4, life: 0.5 });
      }
    }, () => ctx.audio.play('dodge'), 0.62);
  }
  /** 死神迴旋：蓄力後迴旋橫掃 */
  _spin() {
    const ctx = this.ctx, R = 4.8;
    ctx.magic.telegraph({ x: this.pos.x, z: this.pos.z, radius: R, duration: 0.9, color: GOLD });
    this._beginAct('spin', 1.4, 'charge', (k) => { if (k > 0.65) this.setAnim('heavy'); }, () => {
      ctx.combat.area(this.pos.x, this.pos.z, R, this.atk * this.data.skills[2].mult, { targetFaction: 'friendly', source: this, knock: 7, lift: 2, stagger: true });
      ctx.slashes.spawn({ x: this.pos.x, y: 1, z: this.pos.z, radius: R, arc: 360, color: GOLD, duration: 0.35 });
      ctx.slashes.spawn({ x: this.pos.x, y: 0.4, z: this.pos.z, radius: 0.6, ring: true, grow: R, color: GOLD, duration: 0.4 });
      ctx.audio.play('heavySwing'); ctx.cameraCtl.shake(0.4);
    }, 0.68);
  }
  /** 亡者之潮：三道向外擴散的白骨潮 */
  _tide() {
    const ctx = this.ctx;
    const cx = this.pos.x, cz = this.pos.z;
    const rings = [5, 9.5, 14];
    rings.forEach((R, i) => ctx.magic.telegraph({ x: cx, z: cz, radius: R, duration: 1.0 + i * 0.35, color: GOLD }));
    ctx.hud.toast('亡者之潮！注意擴散的白骨環', 'warn');
    const hitRing = (R) => {
      for (const e of ctx.combat.friendliesIn(cx, cz, R + 0.6, [])) {
        const d = Math.hypot(e.pos.x - cx, e.pos.z - cz);
        if (d > R - 3) ctx.combat.damage(e, this.atk * this.data.skills[3].mult, { source: this, kx: (e.pos.x - cx) / (d || 1), kz: (e.pos.z - cz) / (d || 1), knock: 5, lift: 3, stagger: true });
      }
      ctx.slashes.spawn({ x: cx, y: 0.3, z: cz, radius: Math.max(0.5, R - 3), ring: true, grow: 3, color: GOLD, duration: 0.45 });
      for (let j = 0; j < 18; j++) { const a = (j / 18) * Math.PI * 2; ctx.particles.emit({ x: cx + Math.cos(a) * R, y: 0.3, z: cz + Math.sin(a) * R, count: 2, radius: 0.4, speed: 1.5, up: 5, color: j % 2 ? 0xf0e4c0 : GOLD, size: 0.4, life: 0.7 }); }
      ctx.audio.play('slam');
    };
    let fired = 0;
    this._beginAct('tide', 2.0, 'ultimate', (k) => {
      const t = k * 2.0;
      while (fired < rings.length && t >= 1.0 + fired * 0.35) { hitRing(rings[fired]); fired++; }
    }, null, 1);
  }
  /** 號令古代骨之軍團 */
  _callLegion(second) {
    const ctx = this.ctx;
    this._beginAct('legion', 1.5, 'summon', (k, first) => {
      if (first) { ctx.magic.circle({ x: this.pos.x, z: this.pos.z, radius: 7, duration: 1.5, color: 'purple', spin: 2 }); ctx.audio.play('ritual'); }
    }, () => {
      const list = second ? ['skeleton@ancient', 'lich@ancient', 'hound@ancient', 'ghoul@ancient', 'skeleton@ancient', 'guardian@ancient'] : ['skeleton@ancient', 'skeleton@ancient', 'hound@ancient', 'lich@ancient'];
      list.forEach((t, i) => {
        const a = (i / list.length) * Math.PI * 2;
        const e = ctx.spawn.spawnEnemy(t, this.pos.x + Math.cos(a) * 6, this.pos.z + Math.sin(a) * 6, { aggro: true, hpMult: t.startsWith('guardian') ? 0.35 : 1, atkMult: t.startsWith('guardian') ? 0.5 : 1 });
        ctx.particles.emit({ x: e.pos.x, y: 0.5, z: e.pos.z, count: 14, radius: 0.8, speed: 2, up: 3, color: GOLD, size: 0.4, life: 0.7 });
      });
      ctx.hud.toast(second ? '千年前的瑟蕾娜號令了她最忠誠的骸骨！' : '千年前的瑟蕾娜喚來了古代骨之軍團！', 'warn');
    }, 0.7);
  }
  /** 骨之壁壘 */
  _boneBastion() {
    const ctx = this.ctx;
    this.bastionDone = true;
    this.invuln = true;
    this.setState('bastion');
    this.setAnim('summon');
    ctx.battle.nightDark = 0.5;
    ctx.hud.banner('骨之壁壘', 'boss');
    ctx.hud.toast('千年前的瑟蕾娜展開了骨之壁壘！28 秒內摧毀 3 座白骨圖騰', 'warn');
    ctx.hud.say('千年前的瑟蕾娜', '妳的骨鐮……為什麼和我的一模一樣？', 4.5);
    ctx.audio.play('ritual');
    const totems = [];
    for (let i = 0; i < 3; i++) {
      const a = Math.PI / 2 + (i / 3) * Math.PI * 2;
      ctx.spawn.makePortal(this.pos.x + Math.cos(a) * 9, this.pos.z + Math.sin(a) * 9, 460, 'boneTotem');
      const u = ctx.spawn.portals[ctx.spawn.portals.length - 1];
      u.spawnT = Infinity; u.bossShard = true;
      totems.push(u);
    }
    this.bastion = { t: 0, totems, waveT: 4, limit: 28, warned: false };
    this._shield = ctx.magic.circle({ x: this.pos.x, z: this.pos.z, radius: 3, duration: 40, color: 'purple', spin: 1.5 });
  }
  _bastionTick(dt) {
    const ctx = this.ctx, b = this.bastion, p = ctx.player;
    b.t += dt;
    this.setAnim('summon');
    this.at = (b.t % 1.4) / 1.4;
    for (const s of b.totems) if (s.alive && Math.random() < dt * 8) {
      const f = Math.random();
      ctx.particles.emit({ x: s.pos.x + (this.pos.x - s.pos.x) * f, y: 2.5, z: s.pos.z + (this.pos.z - s.pos.z) * f, count: 1, speed: 0.1, up: 0.1, color: GOLD, size: 0.35, life: 0.4 });
    }
    // 壁壘期間：白骨從地底竄出
    b.waveT -= dt;
    if (b.waveT <= 0 && p.alive) {
      b.waveT = this.enraged ? 2.6 : 3.4;
      const spots = [[p.pos.x, p.pos.z]];
      for (let i = 0; i < 2; i++) { const a = Math.random() * Math.PI * 2, r = 3 + Math.random() * 4; spots.push([p.pos.x + Math.sin(a) * r, p.pos.z + Math.cos(a) * r]); }
      for (const [x, z] of spots) ctx.magic.telegraph({ x, z, radius: 2.4, duration: 1.1, color: GOLD });
      ctx.skills.after(1.1, () => {
        for (const [x, z] of spots) {
          ctx.combat.area(x, z, 2.4, this.atk * 0.7, { targetFaction: 'friendly', source: this, stagger: true, knock: 3, lift: 3 });
          ctx.particles.emit({ x, y: 0.4, z, count: 18, radius: 1.1, speed: 2, up: 6, color: 0xf0e4c0, size: 0.4, life: 0.6 });
        }
        ctx.audio.play('slam');
      });
    }
    const left = b.totems.filter((s) => s.alive && !s.dying).length;
    if (left === 0) {
      this._endBastion();
      this.vulnT = 4.5;
      this.setState('stunned');
      ctx.hud.banner('壁壘崩解', 'victory');
      ctx.hud.toast('千年前的瑟蕾娜暈眩！4 秒內受到的傷害 +50%', 'good');
      ctx.audio.play('explode');
      return;
    }
    if (b.t >= b.limit - 2.2 && !b.warned) {
      b.warned = true;
      ctx.magic.telegraph({ x: this.pos.x, z: this.pos.z, radius: 26, duration: 2.2, color: GOLD });
      ctx.hud.toast('白骨崩潮即將爆發！', 'warn');
    }
    if (b.t >= b.limit) {
      ctx.combat.area(this.pos.x, this.pos.z, 26, this.atk * 1.5, { targetFaction: 'friendly', source: this, knock: 8, stagger: true, shake: 1.0 });
      ctx.slashes.spawn({ x: this.pos.x, y: 0.5, z: this.pos.z, radius: 2, ring: true, grow: 26, color: GOLD, duration: 0.9 });
      for (const s of b.totems) if (s.alive && !s.dying) { s.hp = 0; ctx.combat.kill(s, null); }
      this._endBastion();
      this.setState('chase');
    }
  }
  _endBastion() {
    const ctx = this.ctx;
    this.invuln = false;
    ctx.battle.nightDark = 0;
    if (this._shield && this._shield.t !== undefined) this._shield.t = this._shield.dur;
    this.bastion = null;
  }
}
