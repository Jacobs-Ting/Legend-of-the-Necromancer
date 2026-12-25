// 第二十二章 Boss：混沌大帝（最終戰）
// 第一階段（100%～70%）：裂空爪、裂隙長槍、吞噬部下、召來掠奪者（沿用第十五章）。
// 第二階段（70%～40%）：「核心殘光」——吸收動力核心最後的能量：裂隙流星（在目標周圍連續落下）、
//   每隔一段時間撕開裂隙召來精英掠奪者。
// 第三階段（40%～12%）：「仇恨的王座」——全場仇恨光環（混沌亡靈侵蝕加速）、定期的「王座宣告」
//   （全場混沌亡靈侵蝕 +15）、鏡像幻影加入戰場。
// 生命 12%：大帝跪下——瑟蕾娜「看見」了他。鏡像之手從裂縫伸出、又縮回。混沌大帝被收服（維度印記）。
import { ChaosEmperorBoss } from './ChaosEmperorBoss.js';

const TEAL = 0x30ffc8;
const RED = 0xff3050;

export class EmperorFinalBoss extends ChaosEmperorBoss {
  init(type, data, opts = {}) {
    super.init(type, data, opts);
    this.cameraExtra = 6;
    this.stage = 1;
    this.meteorCd = 6; this.eliteCd = 10; this.decreeCd = 12;
    this.endT = -1;
    this.hpFloor = 1;
    // 每一擊最多造成最大生命 2.5% 的傷害；每個階段的門檻先鎖住，轉換演出結束才解鎖
    this.maxHitFrac = 0.025;
    this.hpMin = this.maxHp * 0.7;
    this.shiftT = 0;
    this.baseAura = data.hateAura || null;
    return this;
  }
  update(dt, ctx) {
    this.ctx = ctx;
    if (this.endT >= 0) { this._ending(dt); return; }
    if (this.dying) { this.deathT += dt; if (this.deathT > 1.6) ctx.battle.finishDeath(this); return; }
    const hpK = this.hp / this.maxHp;
    if (this.stage === 1 && hpK <= 0.7001) this._stage2();
    if (this.stage === 2 && hpK <= 0.4001) this._stage3();
    if (this.stage === 3 && hpK <= 0.1201) { this._beginEnd(); return; }
    // 階段轉換：短暫無敵，結束後解鎖下一段血量
    if (this.shiftT > 0) {
      this.shiftT -= dt;
      if (this.shiftT <= 0) { this.invuln = false; this.hpMin = this.maxHp * (this.stage === 2 ? 0.4 : 0.12); }
    }
    this.meteorCd -= dt; this.eliteCd -= dt; this.decreeCd -= dt;
    if (this.state === 'chase') {
      const p = ctx.player;
      if (this.stage >= 2 && this.meteorCd <= 0 && p.alive) { this.meteorCd = this.stage === 3 ? 7 : 9; this._meteors(p); return this._tickAct(dt); }
      if (this.stage >= 2 && this.eliteCd <= 0) { this.eliteCd = 20; this._elites(); }
      if (this.stage === 3 && this.decreeCd <= 0) { this.decreeCd = 16; this._decree(); return this._tickAct(dt); }
    }
    this._base(dt, ctx);
  }
  /** 第十五章的戰鬥 AI（不含 40% 撤退） */
  _base(dt, ctx) {
    this.t += dt; this.stateT += dt;
    this.flash = Math.max(0, this.flash - dt * 6);
    this.slowT -= dt; this.gripT -= dt; this.curseT -= dt; this.rootT -= dt;
    this.rendCd -= dt; this.lanceCd -= dt; this.devourCd -= dt; this.callCd -= dt;
    this.move.set(0, 0, 0);
    const p = ctx.player;
    const fr = this.stage === 3 ? 0.65 : this.stage === 2 ? 0.8 : 1;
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
        if (this.hp < this.maxHp * 0.95 && this.devourCd <= 0 && this._devourTarget()) { this._devour(); this.devourCd = 15 * fr; break; }
        if (this.callCd <= 0) { this._call(); this.callCd = 16 * fr; break; }
        if (d < 6 && this.rendCd <= 0) { this._rend(); this.rendCd = 3.2 * fr; break; }
        if (this.lanceCd <= 0) { this._lance(tg); this.lanceCd = 7 * fr; break; }
        const s = this.speed * (this.slowT > 0 ? ctx.data.skills.grip.bossSlow : 1);
        if (d > 4.5) this.move.set((dx / d) * s, 0, (dz / d) * s);
        this.setAnim(this.move.lengthSq() > 0.1 ? 'walk' : 'idle');
        const A = ctx.world && ctx.world.bossArea;
        if (A) { const ax = this.pos.x - A.x, az = this.pos.z - A.z, ad = Math.hypot(ax, az); if (ad > A.r + 2) this.move.set((-ax / ad) * s, 0, (-az / ad) * s); }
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
  _tickAct(dt) { this._base(dt, this.ctx); }

  _stage2() {
    const ctx = this.ctx;
    this.stage = 2;
    this.invuln = true; this.shiftT = 2.5;
    ctx.hud.banner('核心殘光', 'boss');
    ctx.hud.say('混沌大帝', '妳毀了我的核心——但它們最後的光，還在我身上。', 4.2);
    ctx.magic.beam({ x: this.pos.x, z: this.pos.z, radius: 3, height: 40, duration: 1.4, color: 0xfff0c0 });
    ctx.audio.play('roar', { big: true });
    ctx.cameraCtl.shake(0.8);
    this.speed *= 1.15;
  }
  _stage3() {
    const ctx = this.ctx;
    this.stage = 3;
    this.invuln = true; this.shiftT = 2.5;
    ctx.hud.banner('仇恨的王座', 'boss');
    ctx.hud.say('混沌大帝', '聽見了嗎，白骨女王？整個混沌界都在恨妳。而我，只是把它們的恨借來用。', 5);
    ctx.audio.play('ritual');
    this.data = { ...this.data, hateAura: { radius: 30, rate: 2.2 } };
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4, x = this.pos.x + Math.cos(a) * 9, z = this.pos.z + Math.sin(a) * 9;
      ctx.magic.circle({ x, z, radius: 1.4, duration: 0.9, color: 'red', spin: 4 });
      ctx.skills.after(0.4, () => { if (this.endT < 0) ctx.spawn.spawnEnemy('$mirror', x, z, { aggro: true }); });
    }
    ctx.hud.crack && ctx.hud.crack();
  }
  _meteors(tg) {
    const ctx = this.ctx;
    this._beginAct('meteor', 1.0, 'cast', null, null, 1);
    ctx.hud.toast('裂隙流星', 'warn');
    const n = this.stage === 3 ? 7 : 5;
    for (let i = 0; i < n; i++) ctx.skills.after(0.3 + i * 0.28, () => {
      if (this.endT >= 0 || this.dying) return;
      const x = tg.pos.x + (i ? (Math.random() - 0.5) * 10 : 0), z = tg.pos.z + (i ? (Math.random() - 0.5) * 10 : 0), R = 2.6;
      ctx.magic.telegraph({ x, z, radius: R, duration: 1.0, color: TEAL });
      ctx.skills.after(1.0, () => {
        if (this.endT >= 0 || this.dying) return;
        ctx.combat.area(x, z, R, this.atk * 1.15, { targetFaction: 'friendly', source: this, stagger: true, knock: 5 });
        ctx.magic.beam({ x, z, radius: R * 0.5, height: 50, duration: 0.5, color: TEAL });
        ctx.particles.emit({ x, y: 0.5, z, count: 24, radius: 1, speed: 5, up: 4, color: TEAL, size: 0.45, life: 0.6 });
        ctx.audio.play('explode', { soft: true });
      });
    });
  }
  _elites() {
    const ctx = this.ctx;
    ctx.hud.toast('混沌大帝撕開裂隙，召來了精英掠奪者', 'warn');
    for (const s of [-1, 1]) {
      const x = this.pos.x + s * 10, z = this.pos.z + 4;
      ctx.magic.circle({ x, z, radius: 2, duration: 1, color: 'green', spin: 4 });
      ctx.skills.after(0.4, () => { if (this.endT < 0) ctx.spawn.spawnEnemy('dimRaider', x, z, { aggro: true, elite: true }); });
    }
  }
  _decree() {
    const ctx = this.ctx;
    this._beginAct('decree', 1.6, 'cast', null, null, 1);
    ctx.magic.circle({ x: this.pos.x, z: this.pos.z, radius: 8, duration: 1.6, color: 'red', spin: 3 });
    ctx.skills.after(1.5, () => {
      if (this.endT >= 0 || this.dying) return;
      let n = 0;
      for (const s of ctx.summons) if (s.alive && !s.dying && s.data.chaosLegion && !s.ally) { s.erosion = (s.erosion || 0) + 15; n++; }
      ctx.slashes.spawn({ x: this.pos.x, y: 0.4, z: this.pos.z, radius: 1, ring: true, grow: 36, color: RED, duration: 0.9 });
      ctx.hud.say('混沌大帝', ['同胞們，記住你們為什麼恨！', '她身邊那些——是你們被奪走的兄弟！', '恨吧！這是你們唯一還擁有的東西！'][Math.floor(Math.random() * 3)], 3.6);
      if (n) ctx.hud.toast(`王座宣告——${n} 隻混沌亡靈的侵蝕 +15`, 'warn');
      ctx.audio.play('roar');
    });
  }

  // ------------------------------------------------------------ 終局：跪下、鏡像之手、收服
  _beginEnd() {
    const ctx = this.ctx;
    this.endT = 0;
    this.invuln = true;
    this.setState('yield'); this.setAnim('idle');
    this.data = { ...this.data, hateAura: null };
    for (const e of ctx.enemies) if (e !== this && e.alive && !e.dying) { e.phantom = true; ctx.combat.damage(e, e.hp + 99999, { source: ctx.player, noNumber: true }); }
    ctx.spawn.queue.length = 0;
    ctx.hud.setBoss(null);
    ctx.battle.bossActive = false;
    ctx.battle.game.audio.playMusic(null);
    ctx.cameraCtl.setExtra(3);
    ctx.player.invulnT = 999;
    const L = [
      [0.6, ['混沌大帝', '……哈。哈哈。', 2.6]],
      [3.4, ['混沌大帝', '殺了我吧。混沌界會有下一個大帝，下一場戰爭。恨不會停。', 5]],
      [8.8, ['瑟蕾娜', '我不殺你。', 2.4]],
      [11.4, ['瑟蕾娜', '你說混沌族什麼都沒有，所以只能恨、只能搶。', 4.2]],
      [15.8, ['瑟蕾娜', '可是我看得見你們。每一個維度裡，都有你們存在過的痕跡。', 4.8]],
      [20.8, ['混沌大帝', '……', 2]],
      [23.0, ['瑟蕾娜', '跟我走。恨了一千年，夠了。', 3.6]],
    ];
    for (const [t, l] of L) ctx.skills.after(t, () => ctx.hud.say(...l));
    // 鏡像之手
    ctx.skills.after(27, () => {
      ctx.hud.crack && ctx.hud.crack();
      ctx.audio.play('crystal', { pitch: 0.5 });
      if (ctx.world.reachHand) ctx.world.reachHand();
      ctx.hud.banner('裂縫在動', 'boss');
      ctx.cameraCtl.shake(0.6);
    });
    ctx.skills.after(28.5, () => ctx.hud.say('？？？', '……找到妳了。', 3));
    ctx.skills.after(31.8, () => { ctx.hud.crack && ctx.hud.crack(); ctx.hud.say('瑟蕾娜', '……那是我的聲音。', 3); });
    this.endAt = 35.5;
    ctx.particles.emit({ x: this.pos.x, y: 2, z: this.pos.z, count: 50, radius: 2, speed: 2, up: 2, color: TEAL, size: 0.5, life: 1 });
  }
  _ending(dt) {
    const ctx = this.ctx;
    this.endT += dt;
    this.move.set(0, 0, 0);
    this.faceTo(ctx.player.pos.x, ctx.player.pos.z, dt, 2);
    this.setAnim('idle');
    this.physics(dt, ctx.collision);
    if (this.endT > 33.5 && !this._captured) {
      this._captured = true;
      const res = ctx.progression.addDimSeal(this.type);
      ctx.magic.circle({ x: this.pos.x, z: this.pos.z, radius: 4, duration: 2, color: 'green', spin: -3 });
      ctx.particles.emit({ x: this.pos.x, y: 3, z: this.pos.z, count: 120, radius: 3, inward: 6, up: 1, color: TEAL, size: 0.6, life: 1.2 });
      ctx.audio.play('captured');
      if (res && res.first) ctx.hud.captureBanner(this.data.name, '傳說・混沌亡靈', '#30ffc8', '維度印記落入培養皿——混沌大帝成為瑟蕾娜的軍團');
      this.done = true;
      this.alive = false; this.active = false;
      ctx.skills.after(2, () => ctx.battle.victory());
    }
  }
}
