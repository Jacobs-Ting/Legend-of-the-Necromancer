// 第六章最終 Boss：混沌領主（克蘇魯風格的異次元存在，無法收伏）
// 一、門扉：本體沉在裂隙中（無敵），觸手從地面竄出、巨眼掃射；摧毀 4 個「混沌錨點」把牠拉進世界。
// 二、降臨：深淵重砸、終焉凝視（三道橫掃光束）、空間撕裂（吸引並持續傷害）、觸手橫掃；75%／55% 喚出混沌生物。
// 三、吞魂（40%）：吞下最多 4 隻召喚魔物封入「靈魂繭」並展開護盾；打破繭可解放靈魂（召喚物歸來、女主角攻擊提升），
//     25 秒後未打破的繭會被消化並為牠回血。
// 終幕（8%）：魔皇以亡者之身擋下致命一擊，瑟蕾娜施放「萬魂歸葬」。
import { Boss } from './Boss.js';

const ARENA = { x: 0, z: -78 };
const SINK = -6.5;

export class ChaosLordBoss extends Boss {
  init(type, data, opts = {}) {
    super.init(type, data, opts);
    this.scale = 1;
    this.radius = data.radius;
    this.cameraExtra = 11;
    this.summonMarks = [0.75, 0.55];
    this.phaseId = 'gate';
    this.invuln = true;
    this.y = SINK;
    this.slamCd = 2.5; this.gazeCd = 7; this.tearCd = 10; this.sweepCd = 3; this.tentCd = 6;
    this.anchors = []; this.cocoons = []; this.tears = [];
    this.devourDone = false; this.finaleDone = false;
    this.souls = 0;
    this.enraged = false;
    this._onActEnd = null;
    this.variant = null;
    this.A = ARENA;
    return this;
  }
  /** 'past'：第七章「詛咒之夜」——千年前的混沌領主，終幕為閉環結局 */
  setVariant(v) { this.variant = v; }
  get world() { return this.ctx.world || {}; }

  update(dt, ctx, think) {
    this.ctx = ctx;
    this.A = (ctx.world && ctx.world.arena) || ARENA;
    if (this.dying) {
      // 混沌領主沉回裂隙：死亡動畫較長
      this.deathT += dt;
      if (Math.random() < dt * 40) ctx.particles.emit({ x: this.pos.x + (Math.random() - 0.5) * 6, y: Math.random() * 6, z: this.pos.z + (Math.random() - 0.5) * 6, count: 1, radius: 1, speed: 2, up: 3, color: Math.random() < 0.5 ? 0x30ffc8 : 0x101018, size: 0.7, life: 1.2 });
      if (this.deathT > 2.6) ctx.battle.finishDeath(this);
      return;
    }
    this.t += dt;
    this.stateT += dt;
    this.flash = Math.max(0, this.flash - dt * 6);
    this.slowT -= dt; this.gripT -= dt; this.curseT -= dt; this.rootT -= dt; this.vulnT -= dt;
    this.slamCd -= dt; this.gazeCd -= dt; this.tearCd -= dt; this.sweepCd -= dt; this.tentCd -= dt;
    this.move.set(0, 0, 0);
    const p = ctx.player;
    const hpK = this.hp / this.maxHp;
    this._tearsTick(dt);
    // 混沌霧氣
    if (Math.random() < dt * 16) ctx.particles.emit({ x: this.pos.x + (Math.random() - 0.5) * 5, y: Math.max(0.3, this.y + 1 + Math.random() * 5), z: this.pos.z + (Math.random() - 0.5) * 5, count: 1, radius: 1, up: 1.2, color: Math.random() < 0.6 ? 0x30ffc8 : 0x8a40ff, size: 0.55, life: 1.2 });
    if (p.alive) this.faceTo(p.pos.x, p.pos.z, dt, 0.8);

    switch (this.state) {
      case 'intro':
        this.setAnim('idle');
        if (!this._roared && this.stateT > 0.5) { this._roared = true; ctx.audio.play('roar', { big: true }); ctx.cameraCtl.shake(1.0); this.world.setEyeOpen && this.world.setEyeOpen(0.55); }
        if (this.stateT > 2.6) { this._beginGate(); this.setState('chase'); }
        break;
      case 'chase':
        this._phaseLogic(dt, hpK);
        if (this.state === 'chase') this._attackAI(dt, hpK);
        break;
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
      case 'stunned':
        this.setAnim('hit');
        this.at = (this.stateT % 0.6) / 0.6;
        if (Math.random() < dt * 12) ctx.particles.emit({ x: this.pos.x, y: 7, z: this.pos.z, count: 1, radius: 2, up: 0.3, speed: 1, color: 0xd8ff40, size: 0.45, life: 0.6 });
        if (this.stateT >= 5) { this.setState('chase'); this.setAnim('idle'); }
        break;
      case 'finale': this._finaleTick(dt); break;
    }
    // 升降：門扉時沉在裂隙中，降臨後浮出
    const ty = this.phaseId === 'gate' ? SINK : 0;
    this.y += (ty - this.y) * Math.min(1, dt * 0.9);
    ctx.collision.resolve(this.pos, 0.1);
    this.pos.x = this.A.x; this.pos.z = this.A.z - 4;
  }

  // ================================================================ 階段
  _phaseLogic(dt, hpK) {
    const ctx = this.ctx;
    if (this.phaseId === 'gate') {
      const left = this.anchors.filter((a) => a.alive && !a.dying).length;
      if (left === 0 && this.anchors.length) this._descend();
      return;
    }
    if (this.phaseId === 'devour') { this._devourTick(dt); return; }
    if (this.summonMarks.length && hpK < this.summonMarks[0]) {
      const second = this.summonMarks.length === 1;
      this.summonMarks.shift();
      this._beginAct('summon', 1.6, 'cast', (k, first) => {
        if (first) { ctx.audio.play('roar', { big: true }); ctx.cameraCtl.shake(0.6); ctx.magic.circle({ x: this.pos.x, z: this.pos.z, radius: 10, duration: 1.6, color: 'purple', spin: -2 }); }
      }, () => {
        const list = second ? ['faceless', 'gazer', 'cultist', 'faceless', 'gazer', 'faceless'] : ['faceless', 'faceless', 'gazer', 'cultist'];
        list.forEach((t, i) => {
          const a = (i / list.length) * Math.PI * 2;
          ctx.spawn.spawnEnemy(t, this.A.x + Math.cos(a) * 12, this.A.z + Math.sin(a) * 10, { aggro: true });
        });
        ctx.hud.toast(second ? '混沌領主撕開了更多的血肉碎片！' : '混沌領主的血肉化為無貌者！', 'warn');
      }, 0.7);
      return;
    }
    if (!this.devourDone && hpK < 0.4) { this._devour(); return; }
    if (!this.enraged && this.devourDone && hpK < 0.25) {
      this.enraged = true;
      ctx.hud.banner('混沌領主 瘋狂', 'boss');
      ctx.audio.play('roar', { big: true });
      ctx.cameraCtl.shake(0.8);
    }
    if (!this.finaleDone && hpK < 0.08) this._finale();
  }
  _attackAI(dt, hpK) {
    const ctx = this.ctx, p = ctx.player;
    if (!p.alive || this.phaseId === 'devour' || this.phaseId === 'finale') return;
    const d = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
    const cdK = this.enraged ? 0.65 : 1;
    if (this.phaseId === 'gate') {
      // 門扉：只用觸手竄出與巨眼光束，並偶爾從地面喚出深淵觸手
      if (this.slamCd <= 0) { this._slam(2); this.slamCd = 4.2; return; }
      if (this.gazeCd <= 0) { this._gaze(); this.gazeCd = 11; return; }
      if (this.tentCd <= 0) {
        this.tentCd = 16;
        const alive = ctx.enemies.filter((e) => e.type === 'abyssTentacle' && !e.dying).length;
        if (alive < 2) {
          const a = Math.random() * Math.PI * 2;
          ctx.spawn.spawnEnemy('abyssTentacle', p.pos.x + Math.cos(a) * 7, p.pos.z + Math.sin(a) * 7, { aggro: true });
          ctx.hud.toast('深淵觸手從地底竄出！', 'warn');
        }
      }
      return;
    }
    if (d < 9.5 && this.sweepCd <= 0) { this._sweep(); this.sweepCd = 3.4 * cdK; return; }
    if (this.tearCd <= 0) { this._tear(this.enraged ? 4 : 3); this.tearCd = 15 * cdK; return; }
    if (this.gazeCd <= 0) { this._gaze(); this.gazeCd = 9 * cdK; return; }
    if (this.slamCd <= 0) { this._slam(this.enraged ? 4 : 3); this.slamCd = 4.8 * cdK; return; }
    this.setAnim('idle');
  }

  // ---------------------------------------------------------------- 一、門扉
  _beginGate() {
    const ctx = this.ctx;
    ctx.collision.addCircle(this.A.x, this.A.z - 4, 2.6);
    ctx.hud.banner('門扉：混沌領主', 'boss');
    ctx.hud.toast('混沌領主仍被束縛在裂隙中——摧毀 4 個混沌錨點，把牠拉進這個世界！', 'warn');
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i / 4) * Math.PI * 2;
      const x = this.A.x + Math.cos(a) * 14, z = this.A.z + Math.sin(a) * 12;
      ctx.spawn.makePortal(x, z, 620, 'anchor');
      const u = ctx.spawn.portals[ctx.spawn.portals.length - 1];
      u.spawnT = Infinity; u.bossShard = true;
      u.onDestroyed = () => {
        const left = this.anchors.filter((x2) => x2.alive && !x2.dying).length;
        ctx.hud.toast(left ? `混沌錨點已摧毀（剩餘 ${left}）` : '最後的錨點崩解了！', 'good');
      };
      this.anchors.push(u);
    }
  }
  _descend() {
    const ctx = this.ctx;
    this.phaseId = 'descent';
    this.invuln = false;
    this.vulnT = 5;
    this.setState('stunned');
    this.world.setEyeOpen && this.world.setEyeOpen(0.85);
    ctx.hud.banner('降臨', 'boss');
    ctx.hud.toast('混沌領主被拉進了這個世界！5 秒內受到的傷害 +50%', 'good');
    ctx.audio.play('roar', { big: true }); ctx.audio.play('explode');
    ctx.cameraCtl.shake(1.2);
    ctx.slashes.spawn({ x: this.pos.x, y: 0.5, z: this.pos.z, radius: 2, ring: true, grow: 22, color: 0x30ffc8, duration: 1 });
    ctx.particles.emit({ x: this.pos.x, y: 1, z: this.pos.z, count: 120, radius: 4, speed: 10, up: 6, color: 0x30ffc8, size: 0.7, life: 1.2 });
  }

  // ---------------------------------------------------------------- 招式
  /** 深淵重砸：觸手從天而降，重砸標記區域 */
  _slam(n) {
    const ctx = this.ctx, p = ctx.player;
    const spots = [[p.pos.x + p.vel.x * 0.3, p.pos.z + p.vel.z * 0.3]];
    for (let i = 1; i < n; i++) { const a = Math.random() * Math.PI * 2, r = 3 + Math.random() * 6; spots.push([p.pos.x + Math.sin(a) * r, p.pos.z + Math.cos(a) * r]); }
    for (const [x, z] of spots) ctx.magic.telegraph({ x, z, radius: 3.2, duration: 1.15, color: 0x30ffc8 });
    this._beginAct('slam', 1.4, 'attack', null, () => {
      for (const [x, z] of spots) {
        ctx.combat.area(x, z, 3.2, this.atk * 1.0, { targetFaction: 'friendly', source: this, knock: 6, lift: 4, stagger: true });
        ctx.slashes.spawn({ x, y: 0.3, z, radius: 0.8, ring: true, grow: 3.4, color: 0x30ffc8, duration: 0.5 });
        ctx.particles.emit({ x, y: 0.5, z, count: 26, radius: 1.5, speed: 6, up: 6, color: 0x1e2a2a, size: 0.6, life: 0.8 });
        ctx.particles.emit({ x, y: 0.5, z, count: 14, radius: 1.2, speed: 3, up: 8, color: 0x30ffc8, size: 0.4, life: 0.6 });
      }
      ctx.audio.play('slam');
      ctx.cameraCtl.shake(0.6);
    }, 0.82);
  }
  /** 終焉凝視：巨眼射出三道依序橫掃的光束 */
  _gaze() {
    const ctx = this.ctx, p = ctx.player;
    const base = Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
    const dirs = [base - 0.42, base, base + 0.42];
    if (Math.random() < 0.5) dirs.reverse();
    const L = 30;
    dirs.forEach((a, k) => {
      for (let i = 2; i <= 14; i++) ctx.magic.telegraph({ x: this.pos.x + Math.sin(a) * i * 2.1, z: this.pos.z + Math.cos(a) * i * 2.1, radius: 1.2, duration: 1.1 + k * 0.35, color: 0xd8ff40 });
    });
    ctx.hud.toast('終焉凝視！', 'warn');
    this._beginAct('gaze', 2.3, 'cast', (k, first, dt) => {
      const t = k * 2.3;
      dirs.forEach((a, i) => {
        const at = 1.1 + i * 0.35;
        if (t >= at && !this['_g' + i]) {
          this['_g' + i] = true;
          const sx = Math.sin(a), sz = Math.cos(a);
          const hit = new Set();
          for (let j = 2; j <= 30; j++) {
            const x = this.pos.x + sx * j, z = this.pos.z + sz * j;
            for (const e of ctx.combat.friendliesIn(x, z, 1.3, [])) if (!hit.has(e)) { hit.add(e); ctx.combat.damage(e, this.atk * 0.9, { source: this, kx: sx, kz: sz, knock: 5, stagger: true }); }
            if (j % 2 === 0) ctx.particles.emit({ x, y: 1.2 + (30 - j) * 0.12, z, count: 2, speed: 0.4, up: 0.2, color: 0xd8ff40, size: 0.6, life: 0.4 });
          }
          ctx.magic.beam({ x: this.pos.x + sx * L * 0.5, z: this.pos.z + sz * L * 0.5, radius: 0.6, height: 3, duration: 0.4, color: 0xd8ff40 });
          ctx.audio.play('wave');
        }
      });
    }, null, 1);
    this._g0 = this._g1 = this._g2 = false;
  }
  /** 觸手橫掃：前方大範圍扇形 */
  _sweep() {
    const ctx = this.ctx, yaw = this.yaw;
    ctx.magic.telegraph({ x: this.pos.x, z: this.pos.z, yaw, radius: 10, arcDeg: 200, duration: 0.8, color: 0x30ffc8 });
    this._beginAct('sweep', 1.3, 'attack', null, () => {
      ctx.combat.area(this.pos.x, this.pos.z, 10, this.atk * 0.9, { targetFaction: 'friendly', source: this, yaw, halfArc: 1.75, knock: 9, stagger: true, shake: 0.5 });
      ctx.slashes.spawn({ x: this.pos.x, y: 1.4, z: this.pos.z, yaw, radius: 9.5, arc: 200, color: 0x30ffc8, duration: 0.35 });
      ctx.audio.play('heavySwing');
    }, 0.62);
  }
  /** 空間撕裂：數道裂縫吸引並持續傷害 */
  _tear(n) {
    const ctx = this.ctx, p = ctx.player;
    this._beginAct('tear', 1.2, 'cast', (k, first) => {
      if (first) { ctx.hud.toast('空間被撕裂了！遠離裂縫', 'warn'); ctx.audio.play('vortex'); }
    }, () => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, r = i === 0 ? 2 : 4 + Math.random() * 7;
        const x = p.pos.x + Math.sin(a) * r, z = p.pos.z + Math.cos(a) * r;
        this.tears.push({ x, z, t: 0, dur: 5.5, tick: 0.6 });
        ctx.magic.circle({ x, z, radius: 3.6, duration: 5.5, color: 'purple', spin: 4 });
      }
    }, 0.8);
  }
  _tearsTick(dt) {
    const ctx = this.ctx;
    for (let i = this.tears.length - 1; i >= 0; i--) {
      const T = this.tears[i];
      T.t += dt; T.tick -= dt;
      const R = 3.6;
      for (const e of ctx.combat.friendliesIn(T.x, T.z, R + 2.5, [])) {
        const dx = T.x - e.pos.x, dz = T.z - e.pos.z, d = Math.hypot(dx, dz) || 1;
        const pull = e.isPlayer ? 5.5 : 7;
        if (e.vel && d > 0.6) { e.vel.x += (dx / d) * pull * dt * 3; e.vel.z += (dz / d) * pull * dt * 3; }
      }
      if (T.tick <= 0) {
        T.tick = 0.5;
        ctx.combat.area(T.x, T.z, R, this.atk * this.data.skills[2].mult * 0.6, { targetFaction: 'friendly', source: this, noStagger: true });
      }
      if (Math.random() < dt * 30) { const a = Math.random() * Math.PI * 2; ctx.particles.emit({ x: T.x + Math.cos(a) * R, y: 0.4, z: T.z + Math.sin(a) * R, count: 1, speed: 0.1, up: 0.5, color: Math.random() < 0.5 ? 0x8a40ff : 0x050208, size: 0.45, life: 0.5, vx: -Math.cos(a) * 6, vz: -Math.sin(a) * 6 }); }
      if (T.t >= T.dur) this.tears.splice(i, 1);
    }
  }

  // ---------------------------------------------------------------- 三、吞魂
  _devour() {
    const ctx = this.ctx;
    this.devourDone = true;
    this.phaseId = 'devour';
    this.invuln = true;
    this.setAnim('cast');
    ctx.battle.nightDark = 0.6;
    this.world.setEyeOpen && this.world.setEyeOpen(1);
    ctx.hud.banner('吞魂', 'boss');
    ctx.audio.play('roar', { big: true });
    ctx.cameraCtl.shake(1.0);
    // 吞下最多 4 隻召喚魔物，其餘以「被吞噬的世界亡魂」補足
    const victims = ctx.summons.filter((s) => s.alive && !s.dying && s.type !== 'eternalEmperor')
      .sort((a, b) => b.maxHp - a.maxHp).slice(0, 4);
    const spots = [];
    for (const s of victims) {
      spots.push({ x: s.pos.x, z: s.pos.z, type: s.type });
      ctx.particles.emit({ x: s.pos.x, y: 1.5, z: s.pos.z, count: 30, radius: 1, speed: 3, up: 2, color: 0xb060ff, size: 0.5, life: 0.8 });
      s.hp = 0; ctx.combat.kill(s, this);
    }
    for (let i = spots.length; i < 4; i++) {
      const a = Math.PI / 4 + (i / 4) * Math.PI * 2;
      spots.push({ x: this.A.x + Math.cos(a) * 11, z: this.A.z + Math.sin(a) * 9, type: null });
    }
    this.cocoons = spots.map((sp) => {
      const x = Math.max(this.A.x - 18, Math.min(this.A.x + 18, sp.x)), z = Math.max(this.A.z - 16, Math.min(this.A.z + 16, sp.z));
      ctx.spawn.makePortal(x, z, 340, 'cocoon');
      const u = ctx.spawn.portals[ctx.spawn.portals.length - 1];
      u.spawnT = Infinity; u.bossShard = true; u.soulType = sp.type;
      u.onDestroyed = (c) => this._releaseSoul(c);
      return u;
    });
    ctx.hud.toast(victims.length ? `混沌領主吞下了 ${victims.length} 隻召喚魔物的靈魂！打破靈魂繭解放牠們（25 秒）` : '混沌領主吞下了世界的亡魂！打破靈魂繭解放它們（25 秒）', 'warn');
    this.devourT = 0;
    this.setState('chase');
  }
  _devourTick(dt) {
    const ctx = this.ctx;
    this.devourT += dt;
    this.setAnim('cast');
    this.at = (this.devourT % 1.6) / 1.6;
    // 靈魂繭與本體之間的吸取光流
    for (const c of this.cocoons) if (c.alive && Math.random() < dt * 10) {
      const f = Math.random();
      ctx.particles.emit({ x: c.pos.x + (this.pos.x - c.pos.x) * f, y: 1.6 + f * 3, z: c.pos.z + (this.pos.z - c.pos.z) * f, count: 1, speed: 0.1, up: 0.1, color: 0xb060ff, size: 0.4, life: 0.4 });
    }
    // 吞魂期間仍持續重砸
    if (this.slamCd <= 0) { this.slamCd = 5; this._slamQuick(); }
    const left = this.cocoons.filter((c) => c.alive && !c.dying);
    if (!left.length || this.devourT >= 25) {
      if (left.length) {
        // 消化：剩餘的繭化為牠的養分
        const heal = Math.round(this.maxHp * 0.06 * left.length);
        this.hp = Math.min(this.maxHp, this.hp + heal);
        for (const c of left) { c.digested = true; c.hp = 0; ctx.combat.kill(c, null); }
        ctx.hud.toast(`${left.length} 個靈魂被消化了……混沌領主回復了生命`, 'warn');
      } else ctx.hud.toast('所有靈魂都被解放了！', 'good');
      this.phaseId = 'rage';
      this.invuln = false;
      this.vulnT = left.length ? 0 : 4;
      ctx.battle.nightDark = 0;
      if (!left.length) { this.setState('stunned'); ctx.hud.banner('靈魂歸來', 'victory'); }
    }
  }
  /** 吞魂時的單發重砸（不中斷施法動作） */
  _slamQuick() {
    const ctx = this.ctx, p = ctx.player;
    const x = p.pos.x, z = p.pos.z;
    ctx.magic.telegraph({ x, z, radius: 3, duration: 1.2, color: 0x30ffc8 });
    ctx.skills.after(1.2, () => {
      ctx.combat.area(x, z, 3, this.atk * 0.8, { targetFaction: 'friendly', source: this, knock: 6, stagger: true });
      ctx.slashes.spawn({ x, y: 0.3, z, radius: 0.8, ring: true, grow: 3.2, color: 0x30ffc8, duration: 0.5 });
      ctx.particles.emit({ x, y: 0.5, z, count: 20, radius: 1.4, speed: 5, up: 6, color: 0x1e2a2a, size: 0.6, life: 0.7 });
      ctx.audio.play('slam');
    });
  }
  /** 打破靈魂繭：靈魂回到瑟蕾娜身邊 */
  _releaseSoul(c) {
    const ctx = this.ctx, p = ctx.player;
    if (c.digested) return;
    this.souls++;
    // 每個靈魂讓女主角攻擊 +12%（本場戰鬥有效）
    p.stats.atk = Math.round(p.stats.atk * 1.12);
    ctx.magic.beam({ x: c.pos.x, z: c.pos.z, radius: 1.2, height: 16, duration: 1.2, color: 0xb060ff });
    for (let i = 0; i < 10; i++) { const f = i / 10; ctx.particles.emit({ x: c.pos.x + (p.pos.x - c.pos.x) * f, y: 1.5 + Math.sin(f * Math.PI) * 3, z: c.pos.z + (p.pos.z - c.pos.z) * f, count: 2, speed: 0.4, up: 0.3, color: 0xd090ff, size: 0.45, life: 0.8 }); }
    if (c.soulType) {
      const s = ctx.summon.summon(c.soulType, c.pos.x, c.pos.z, { free: true, silent: true, force: true });
      if (s) ctx.hud.toast(`${ctx.data.monsters.monsters[c.soulType].name} 的靈魂回來了！女主角攻擊提升`, 'good');
    } else ctx.hud.toast('被吞噬的亡魂獲得解放！女主角攻擊提升', 'good');
    ctx.audio.play('choir');
  }

  // ---------------------------------------------------------------- 終幕
  _finale() {
    const ctx = this.ctx, p = ctx.player;
    this.finaleDone = true;
    this.phaseId = 'finale';
    this.invuln = true;
    this.tears.length = 0;
    this.setState('finale');
    this.fin = { t: 0, step: 0 };
    p.invulnT = 30;
    ctx.battle.noAmbient = true;
    ctx.spawn.queue.length = 0;
    for (const e of ctx.enemies) if (e !== this && !e.dying && e.alive) { e.hp = 0; ctx.combat.kill(e, null); }
    ctx.battle.nightDark = 0.5;
    if (this.variant === 'past') {
      ctx.hud.banner('混沌領主：「沒有詛咒……那就由我親手刻下！」', 'boss');
      ctx.hud.say('混沌領主', '兩個死靈法師的靈魂……今晚，我一定要得到！', 4);
    } else ctx.hud.banner('混沌領主：「靈魂……全部……都是我的！」', 'boss');
  }
  _finaleTick(dt) {
    const ctx = this.ctx, p = ctx.player, F = this.fin;
    F.t += dt;
    this.setAnim('cast');
    this.at = Math.min(1, F.t / 2);
    const step = (n, at, fn) => { if (F.step === n && F.t >= at) { F.step++; fn(); } };
    step(0, 0.6, () => {
      // 巨口張開，吞噬之影籠罩瑟蕾娜
      ctx.magic.telegraph({ x: p.pos.x, z: p.pos.z, radius: 4.5, duration: 2.2, color: 0x30ffc8 });
      ctx.hud.toast('混沌領主張開巨口，伸向瑟蕾娜——', 'warn');
      ctx.audio.play('roar', { big: true });
    });
    step(1, 2.2, () => {
      // 魔皇現身：以亡者之身擋下致命一擊
      let em = ctx.summons.find((s) => s.type === 'eternalEmperor' && s.alive && !s.dying);
      const mx = (p.pos.x + this.pos.x) / 2, mz = (p.pos.z + this.pos.z) / 2;
      const dx = this.pos.x - p.pos.x, dz = this.pos.z - p.pos.z, d = Math.hypot(dx, dz) || 1;
      const ex = p.pos.x + (dx / d) * Math.min(4, d * 0.4), ez = p.pos.z + (dz / d) * Math.min(4, d * 0.4);
      if (!em) em = ctx.summon.summon('eternalEmperor', ex, ez, { free: true, silent: true, force: true });
      else { em.pos.x = ex; em.pos.z = ez; }
      this.emperor = em;
      if (em) { em.invuln = true; em.yaw = Math.atan2(dx, dz); em.setAnim('skill'); }
      ctx.magic.circle({ x: ex, z: ez, radius: 3, duration: 2, color: 'red', spin: 2 });
      ctx.particles.emit({ x: ex, y: 1.5, z: ez, count: 60, radius: 1.5, speed: 5, up: 3, color: 0xff2040, size: 0.6, life: 0.9 });
      ctx.hud.banner('永夜魔皇：「這一次，換我守護妳。」', 'event');
      ctx.audio.play('heavySwing');
      ctx.cameraCtl.shake(0.8);
      void mx; void mz;
    });
    step(2, 4.2, () => {
      const em = this.emperor;
      const x = em ? em.pos.x : p.pos.x, z = em ? em.pos.z : p.pos.z;
      ctx.slashes.spawn({ x, y: 1.5, z, radius: 1, ring: true, grow: 6, color: 0xff2040, duration: 0.5 });
      ctx.particles.emit({ x, y: 2, z, count: 50, radius: 1, speed: 8, up: 4, color: 0x30ffc8, size: 0.6, life: 0.7 });
      ctx.hud.toast('魔皇以血月魔劍斬斷了伸來的觸手！', 'good');
      ctx.audio.play('ultSlash');
      ctx.cameraCtl.shake(1.0);
    });
    step(3, 5.8, () => {
      if (this.variant === 'past') {
        ctx.hud.banner('瑟蕾娜：「這一次，由我來當鎖。」', 'ultimate');
        ctx.hud.say('瑟蕾娜', '鎖住的不是你，也不是我——是牠。', 4);
        ctx.audio.play('choir');
        ctx.battle.nightDark = 0.85;
        return;
      }
      ctx.hud.banner('瑟蕾娜：「萬魂歸葬。」', 'ultimate');
      ctx.audio.play('choir');
      ctx.battle.nightDark = 0.85;
    });
    // 萬魂歸葬：四面八方的亡魂匯聚成光柱貫穿巨眼
    if (F.step >= 4 && F.t < 9.5 && this.variant !== 'past') {
      if (Math.random() < dt * 30) {
        const a = Math.random() * Math.PI * 2, r = 18 + Math.random() * 10;
        const sx = this.pos.x + Math.cos(a) * r, sz = this.pos.z + Math.sin(a) * r;
        for (let i = 0; i < 6; i++) { const f = i / 6; ctx.particles.emit({ x: sx + (this.pos.x - sx) * f, y: 1 + f * 4, z: sz + (this.pos.z - sz) * f, count: 1, speed: 0.3, up: 0.2, color: Math.random() < 0.7 ? 0xb060ff : 0xffffff, size: 0.5, life: 0.5 }); }
      }
    }
    step(4, 7.2, () => {
      if (this.variant === 'past') {
        // 閉環：白金色的鎖鏈從誓約之丘的立石射向混沌領主
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2, R = this.A.r || 20;
          const sx = this.A.x + Math.cos(a) * R, sz = this.A.z + Math.sin(a) * R;
          for (let j = 0; j < 14; j++) { const f = j / 14; ctx.particles.emit({ x: sx + (this.pos.x - sx) * f, y: 2 + f * 3, z: sz + (this.pos.z - sz) * f, count: 2, speed: 0.2, up: 0.1, color: j % 2 ? 0xfff0c0 : 0xffd870, size: 0.5, life: 1.6, drag: 0 }); }
          ctx.magic.beam({ x: sx, z: sz, radius: 0.7, height: 14, duration: 2.2, color: 0xffe8a0 });
        }
        ctx.magic.beam({ x: this.pos.x, z: this.pos.z, radius: 4, height: 40, duration: 2.4, color: 0xffe8a0 });
        ctx.slashes.spawn({ x: this.pos.x, y: 0.5, z: this.pos.z, radius: 2, ring: true, grow: 24, color: 0xffe8a0, duration: 1.2 });
        ctx.audio.play('ultimate'); ctx.audio.play('explode');
        ctx.cameraCtl.shake(1.6);
        return;
      }
      ctx.magic.beam({ x: this.pos.x, z: this.pos.z, radius: 4, height: 40, duration: 2.4, color: 0xb060ff });
      ctx.slashes.spawn({ x: this.pos.x, y: 0.5, z: this.pos.z, radius: 2, ring: true, grow: 30, color: 0xb060ff, duration: 1.2 });
      ctx.particles.emit({ x: this.pos.x, y: 4, z: this.pos.z, count: 200, radius: 3, speed: 16, up: 6, color: 0xd090ff, size: 0.8, life: 1.4 });
      ctx.audio.play('ultimate'); ctx.audio.play('explode');
      ctx.cameraCtl.shake(1.6);
    });
    step(5, 9.0, () => {
      ctx.battle.nightDark = 0;
      this.invuln = false;
      if (this.emperor) this.emperor.invuln = false;
      this.hp = 0;
      ctx.combat.kill(this, p);
      this.world.setEyeOpen && this.world.setEyeOpen(0);
    });
  }
}
