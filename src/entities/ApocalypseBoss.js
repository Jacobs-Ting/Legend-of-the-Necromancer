// 第十二章 最終 Boss：啟示錄・終焉形態
// 一開始處於「防火牆護盾」中無法受傷。戰場上會出現上傳節點：女主角或亡靈站在節點範圍內上傳反向程式碼（範圍內有敵人會暫停）。
// 每完成一次上傳，護盾瓦解；生命降到 66%／33% 時護盾重新展開，需要再上傳一次。共三次上傳。
// 招式：資料之雨（標記落下）、四手重擊、刪除波（擴散的圓環）、數位死靈術（鏡像部隊）。
import { Boss } from './Boss.js';
import { CaptureZone } from '../systems/AlertSystem.js';

export class ApocalypseBoss extends Boss {
  init(type, data, opts = {}) {
    super.init(type, data, opts);
    this.radius = data.radius;
    this.cameraExtra = 10;
    this.rainCd = 3; this.slamCd = 5; this.waveCd = 9; this.mirrorCd = 12;
    this.uploads = 0;
    this.gates = [0.66, 0.33];
    this.shield = true;
    this.invuln = true;
    this.openT = 0;
    this.zone = null;
    this.mirrors = [];
    this.waves = [];
    this._onActEnd = null;
    return this;
  }
  setVariant() {}
  _arena() { return (this.ctx.world && this.ctx.world.arena) || { x: this.pos.x, z: this.pos.z, r: 18 }; }

  _newZone() {
    const ctx = this.ctx;
    const A = this._arena();
    const a = Math.random() * Math.PI * 2, rr = A.r * (0.45 + Math.random() * 0.35);
    const x = A.x + Math.cos(a) * rr, z = A.z + Math.sin(a) * rr;
    this.zone = new CaptureZone(ctx, ctx.battle.scene, x, z, 4.5, 13 + this.uploads * 2, `反向程式碼上傳 ${this.uploads + 1}/3`);
    ctx.spawn.zone = this.zone; // 讓目標欄顯示上傳進度
    ctx.hud.toast(`上傳節點已開啟（${this.uploads + 1}/3）：站上去上傳反向程式碼！`, 'good');
    ctx.magic.beam({ x, z, radius: 2.5, height: 14, duration: 1.2, color: 0x9a60ff });
  }
  _shieldUp() {
    const ctx = this.ctx;
    this.shield = true; this.invuln = true;
    ctx.hud.banner('防火牆護盾重新展開', 'boss');
    this._newZone();
  }

  update(dt, ctx) {
    this.ctx = ctx;
    if (this.dying) {
      this.deathT += dt;
      this._clearMirrors();
      if (this.zone) { this.zone.dispose(); this.zone = null; ctx.spawn.zone = null; }
      if (Math.random() < dt * 30) ctx.particles.emit({ x: this.pos.x + (Math.random() - 0.5) * 5, y: 2 + Math.random() * 8, z: this.pos.z + (Math.random() - 0.5) * 5, count: 2, speed: 1, up: 3, color: Math.random() < 0.5 ? 0x9ff0ff : 0xffffff, size: 0.4, life: 1.2 });
      if (this.deathT > 3.2) ctx.battle.finishDeath(this);
      return;
    }
    this.t += dt; this.stateT += dt;
    this.flash = Math.max(0, this.flash - dt * 6);
    this.slowT -= dt; this.gripT -= dt; this.curseT -= dt; this.rootT -= dt;
    this.rainCd -= dt; this.slamCd -= dt; this.waveCd -= dt; this.mirrorCd -= dt;
    this.move.set(0, 0, 0);
    const p = ctx.player;
    const hpK = this.hp / this.maxHp;
    this._waveTick(dt);
    // 鏡像部隊到期
    for (const m of this.mirrors) { if (m.alive && !m.dying && (m.expireT -= dt) <= 0) ctx.combat.damage(m, m.hp + 99999, { source: this, noNumber: true }); }
    this.mirrors = this.mirrors.filter((m) => m.active && m.alive && !m.dying);
    // 護盾與上傳
    if (this.state !== 'intro') {
      if (this.shield) {
        if (!this.zone) this._newZone();
        if (this.zone.update(dt)) {
          this.uploads++;
          this.zone.dispose(); this.zone = null; ctx.spawn.zone = null;
          this.shield = false; this.invuln = false; this.openT = 20;
          const lines = [['啟示錄', '……不可能。我的核心正在被改寫。', 4], ['啟示錄', '停下來。妳不知道妳在毀掉什麼。', 4], ['啟示錄', '如果死亡是答案……那我——', 4]];
          ctx.hud.say(...lines[Math.min(2, this.uploads - 1)]);
          ctx.hud.banner(`上傳 ${this.uploads}/3 完成：護盾瓦解！`, 'good');
          ctx.audio.play('levelUp');
          ctx.cameraCtl.shake(0.6);
          ctx.particles.emit({ x: this.pos.x, y: 4, z: this.pos.z, count: 120, radius: 3, speed: 10, up: 3, color: 0x9a60ff, size: 0.5, life: 0.9 });
        }
        if (Math.random() < dt * 6) ctx.slashes.spawn({ x: this.pos.x, y: 3.5, z: this.pos.z, radius: 4.4, ring: true, grow: 0.5, color: 0x40e8ff, duration: 0.4 });
      } else {
        // 生命降到門檻 → 護盾重新展開，需要再上傳一次
        if (this.gates.length && hpK <= this.gates[0]) { this.gates.shift(); this.hp = Math.max(this.hp, 1); this._shieldUp(); }
      }
    }
    switch (this.state) {
      case 'intro':
        this.setAnim('spawn');
        if (this.stateT > 2.2) { this.setState('chase'); this.setAnim('idle'); }
        break;
      case 'chase': {
        const tg = p.alive ? p : ctx.combat.friendliesIn(this.pos.x, this.pos.z, 26)[0];
        if (!tg) { this.setAnim('idle'); break; }
        this.faceTo(tg.pos.x, tg.pos.z, dt, 1.5);
        const d = Math.hypot(tg.pos.x - this.pos.x, tg.pos.z - this.pos.z);
        const fr = this.uploads >= 2 ? 0.7 : 1;
        if (this.mirrorCd <= 0) { this._mirror(); this.mirrorCd = 20 * fr; break; }
        if (this.waveCd <= 0) { this._deleteWave(); this.waveCd = 11 * fr; break; }
        if (d < 10 && this.slamCd <= 0) { this._slam(tg); this.slamCd = 6 * fr; break; }
        if (this.rainCd <= 0) { this._rain(tg); this.rainCd = 5 * fr; break; }
        // 緩緩飄向戰場中央
        const A = this._arena();
        const hx = A.x - this.pos.x, hz = A.z - 4 - this.pos.z, hd = Math.hypot(hx, hz);
        if (hd > 2) this.move.set((hx / hd) * this.speed, 0, (hz / hd) * this.speed);
        this.setAnim('idle');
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
        if (this.stateT > 0.2) { this.setState('chase'); this.setAnim('idle'); }
    }
    this.curSpeed = Math.hypot(this.move.x, this.move.z);
    this.physics(dt, ctx.collision);
  }

  _rain(tg) {
    const ctx = this.ctx;
    const pts = [[tg.pos.x, tg.pos.z]];
    const n = this.uploads >= 2 ? 8 : 6;
    for (let i = 1; i < n; i++) { const a = Math.random() * Math.PI * 2, r = 2 + Math.random() * 7; pts.push([tg.pos.x + Math.cos(a) * r, tg.pos.z + Math.sin(a) * r]); }
    for (const [x, z] of pts) ctx.magic.telegraph({ x, z, radius: 2, duration: 1.2, color: 0x9ff0ff });
    this._beginAct('rain', 1.6, 'cast', null, () => {
      for (const [x, z] of pts) {
        ctx.combat.area(x, z, 2, this.atk * 1.0, { targetFaction: 'friendly', source: this, knock: 3, stagger: true });
        ctx.magic.beam({ x, z, radius: 1, height: 16, duration: 0.5, color: 0x9ff0ff });
      }
      ctx.audio.play('explode');
    }, 0.75);
  }
  _slam(tg) {
    const ctx = this.ctx;
    const x = tg.pos.x, z = tg.pos.z;
    const pts = [[x, z], [x + 3, z + 1], [x - 3, z - 1], [x + 1, z - 3]];
    for (const [px, pz] of pts) ctx.magic.telegraph({ x: px, z: pz, radius: 2.4, duration: 1.0, color: 0xff3a5a });
    this._beginAct('slam', 1.5, 'attack', null, () => {
      for (const [px, pz] of pts) {
        ctx.combat.area(px, pz, 2.4, this.atk * 1.3, { targetFaction: 'friendly', source: this, knock: 7, lift: 3, stagger: true });
        ctx.particles.emit({ x: px, y: 0.3, z: pz, count: 16, radius: 1, speed: 5, up: 3, color: 0x9ff0ff, size: 0.5, life: 0.5 });
      }
      ctx.cameraCtl.shake(0.8); ctx.audio.play('slam');
    }, 0.66);
  }
  /** 刪除波：以啟示錄為中心擴散的圓環，碰到就受傷 */
  _deleteWave() {
    const ctx = this.ctx;
    ctx.hud.toast('刪除波：注意擴散的光環！', 'warn');
    this._beginAct('wave', 1.2, 'cast', (k, first) => { if (first) ctx.audio.play('magic'); }, () => {
      this.waves.push({ x: this.pos.x, z: this.pos.z, r: 1, hit: new Set() });
      ctx.audio.play('wave');
    }, 0.8);
  }
  _waveTick(dt) {
    const ctx = this.ctx;
    for (const w of this.waves) {
      const r0 = w.r;
      w.r += dt * 9;
      if (Math.random() < 0.9) for (let i = 0; i < 6; i++) { const a = Math.random() * Math.PI * 2; ctx.particles.emit({ x: w.x + Math.cos(a) * w.r, y: 0.6, z: w.z + Math.sin(a) * w.r, count: 1, speed: 0, up: 0.5, color: 0x9ff0ff, size: 0.5, life: 0.25 }); }
      const chk = (u, isP) => {
        if (w.hit.has(u)) return;
        const d = Math.hypot(u.pos.x - w.x, u.pos.z - w.z);
        if (d >= r0 - 0.8 && d <= w.r + 0.8) {
          w.hit.add(u);
          if (isP) ctx.combat.damagePlayer(this.atk * 1.2, this, { stagger: true, knock: 5 });
          else ctx.combat.damage(u, this.atk * 1.2, { source: this, knock: 5, stagger: true });
        }
      };
      if (ctx.player.alive) chk(ctx.player, true);
      for (const s of ctx.combat.friendliesIn(w.x, w.z, w.r + 1, [])) if (!s.structure && s !== ctx.player) chk(s, false);
    }
    this.waves = this.waves.filter((w) => w.r < 26);
  }
  _mirror() {
    const ctx = this.ctx;
    const prof = ctx.progression.profile;
    let types = (ctx.legion === 'cyber' ? prof.cyberArmy : []).filter((t) => t !== 'seraph');
    if (!types.length) types = ['synthSoldier', 'cyberHound'];
    const p = ctx.player;
    this._beginAct('mirror', 1.6, 'cast', (k, first) => { if (first) ctx.hud.toast('啟示錄複製了你的軍團！', 'warn'); }, () => {
      const n = Math.min(5, Math.max(3, types.length));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const x = p.pos.x + Math.sin(a) * 7, z = p.pos.z + Math.cos(a) * 7;
        const e = ctx.spawn.spawnEnemy(types[i % types.length], x, z, { aggro: true, hpMult: 1.4, atkMult: 0.8 });
        e.renderFaction = 'holo'; e.phantom = true; e.mirror = true; e.expireT = 20;
        this.mirrors.push(e);
      }
    }, 0.6);
  }
  _clearMirrors() {
    for (const m of this.mirrors) if (m.alive && !m.dying) this.ctx.combat.damage(m, m.hp + 99999, { source: this, noNumber: true });
    this.mirrors = [];
  }
}
