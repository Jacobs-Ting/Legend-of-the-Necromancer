// 第十七章 Boss：至高尊者——最後的考驗。
// 沿用努-艾爾決鬥的骨架（不會被一擊打死、降到 8% 收手），招式換成至高尊者自己的：
// 星辰審判（連續落下的星光）、維度折疊（把周圍的一切拉向他再炸開）、環刃、相位斬、典籍重擊。
// 生命 80%／60%／40%／20%：「四軍之試」——依序召來白骨、賽博、努阿、混沌四種死靈術的幻影軍團，
// 看瑟蕾娜如何面對她自己走過的每一條路。
import { NuElDuelBoss } from './NuElDuelBoss.js';

const GOLD = 0xffdc90;
const WAVES = [
  { at: 0.8, name: '白骨', color: 0xd8c8ff, types: ['skeleton', 'skeleton', 'ghoul', 'lich'], line: '千年前，我教妳的第一頁。' },
  { at: 0.6, name: '賽博', color: 0x38d8ff, types: ['cyberHound', 'synthSoldier', 'synthSoldier', 'reaperDrone'], line: '人類把我給的東西，做成了這個。' },
  { at: 0.4, name: '努阿', color: GOLD, types: ['nuahStriker', 'nuahSentinel', 'nuahWarden'], line: '我族的戒律。' },
  { at: 0.2, name: '混沌', color: 0x30ffc8, types: ['dimRaider', 'dimRaider', 'faceless', 'gazer'], line: '還有妳剛學會的、最危險的那一種。' },
];

export class SupremeBoss extends NuElDuelBoss {
  init(type, data, opts = {}) {
    super.init(type, data, opts);
    this.seizeMarks = [];
    this.waves = WAVES.slice();
    this.starCd = 4; this.foldCd = 10;
    this.cameraExtra = 4;
    this.raiseMsg = '';
    this.yieldLines = [
      ['至高尊者', '……夠了。', 2.4],
      ['至高尊者', '四種死靈術，妳每一種都用過了。', 3.4],
      ['至高尊者', '而妳召喚的死者，始終站在生者的前面。', 3.8],
      ['瑟蕾娜', '……師父。', 2.4],
      ['至高尊者', '這就是我想知道的。', 3],
    ];
    return this;
  }
  update(dt, ctx) {
    this.ctx = ctx;
    if (this.yieldT < 0 && !this.dying && this.waves.length && this.hp / this.maxHp <= this.waves[0].at) this._phantoms(this.waves.shift());
    this.starCd -= dt; this.foldCd -= dt;
    super.update(dt, ctx);
  }
  /** 招式選擇（覆寫努-艾爾的 _base 中的 chase 段落：以 act 的方式插入至高尊者的招式） */
  _base(dt, ctx) {
    if (this.state === 'chase' && this.yieldT < 0) {
      const p = ctx.player;
      const tg = p.alive ? p : null;
      if (tg) {
        const d = Math.hypot(tg.pos.x - this.pos.x, tg.pos.z - this.pos.z);
        if (this.foldCd <= 0 && d < 12) { this.foldCd = 13; this._fold(); }
        else if (this.starCd <= 0) { this.starCd = this.hp / this.maxHp < 0.5 ? 6 : 8; this._starfall(tg); }
      }
    }
    // 不使用努-艾爾的高階喚起
    this.raiseCd = 999;
    super._base(dt, ctx);
  }
  _starfall(tg) {
    const ctx = this.ctx;
    this._beginAct('starfall', 1.1, 'cast', (k, first) => { if (first) { ctx.audio.play('magic'); ctx.hud.toast('星辰審判', 'warn'); } }, () => {
      const n = this.hp / this.maxHp < 0.5 ? 5 : 4;
      for (let i = 0; i < n; i++) ctx.skills.after(i * 0.35, () => {
        if (this.yieldT >= 0) return;
        const lead = i === 0 ? 0 : 3.5;
        const x = tg.pos.x + (Math.random() - 0.5) * lead * 2, z = tg.pos.z + (Math.random() - 0.5) * lead * 2, R = 2.4;
        ctx.magic.telegraph({ x, z, radius: R, duration: 1.0, color: GOLD });
        ctx.skills.after(1.0, () => {
          if (this.yieldT >= 0) return;
          ctx.combat.area(x, z, R, this.atk * 1.1, { targetFaction: 'friendly', source: this, stagger: true });
          ctx.magic.beam({ x, z, radius: R * 0.5, height: 40, duration: 0.5, color: 0xfff0d0 });
          ctx.particles.emit({ x, y: 0.4, z, count: 26, radius: R * 0.6, speed: 5, up: 3, color: GOLD, size: 0.4, life: 0.6 });
          ctx.audio.play('explode', { soft: true });
        });
      });
    }, 0.7);
  }
  _fold() {
    const ctx = this.ctx;
    const R = 11;
    ctx.magic.circle({ x: this.pos.x, z: this.pos.z, radius: R, duration: 1.6, color: 'gold', spin: -3 });
    ctx.magic.telegraph({ x: this.pos.x, z: this.pos.z, radius: 4, duration: 1.6, color: GOLD });
    ctx.hud.toast('維度折疊——離開金色圓圈！', 'warn');
    this._beginAct('fold', 1.6, 'cast', (k, first, dt) => {
      // 吸引：把圈內的一切拉向至高尊者
      const pull = (u, f) => { const dx = this.pos.x - u.pos.x, dz = this.pos.z - u.pos.z, d = Math.hypot(dx, dz); if (d < R && d > 1) { const s = f * (1 - d / R) * 9 * (dt || 0.016); u.pos.x += (dx / d) * s; u.pos.z += (dz / d) * s; } };
      if (ctx.player.alive) pull(ctx.player, 1);
      for (const s of ctx.summons) if (s.alive && !s.dying && !s.structure) pull(s, 1.2);
      if (Math.random() < 0.9) ctx.particles.emit({ x: this.pos.x, y: 1, z: this.pos.z, count: 3, radius: R, inward: 6, up: 0, color: GOLD, size: 0.3, life: 0.5, drag: 0 });
    }, () => {
      ctx.combat.area(this.pos.x, this.pos.z, 4, this.atk * 1.5, { targetFaction: 'friendly', source: this, knock: 8, stagger: true, shake: 0.6 });
      ctx.slashes.spawn({ x: this.pos.x, y: 0.4, z: this.pos.z, radius: 1, ring: true, grow: 5, color: GOLD, duration: 0.45 });
      ctx.particles.emit({ x: this.pos.x, y: 1, z: this.pos.z, count: 60, radius: 1, speed: 10, up: 2, color: 0xfff0d0, size: 0.45, life: 0.6 });
      ctx.audio.play('slam');
    }, 0.95);
  }
  /** 四軍之試：召來一支死靈術的幻影軍團 */
  _phantoms(w) {
    const ctx = this.ctx;
    ctx.hud.banner(`四軍之試・${w.name}`, 'boss');
    ctx.hud.say('至高尊者', w.line, 3.6);
    ctx.audio.play('ritual');
    ctx.cameraCtl.shake(0.4);
    const A = ctx.world.bossArea || { x: this.pos.x, z: this.pos.z };
    const atkK = ctx.battle.chapter.phantomAtk || 0.3;
    w.types.forEach((t, i) => {
      const a = (i / w.types.length) * Math.PI * 2 + Math.random();
      const x = A.x + Math.cos(a) * 9, z = A.z + Math.sin(a) * 9;
      ctx.magic.beam({ x, z, radius: 1, height: 14, duration: 0.9, color: w.color });
      ctx.skills.after(0.5, () => {
        if (this.yieldT >= 0) return;
        const e = ctx.spawn.spawnEnemy(`${t}@holo`, x, z, { aggro: true });
        if (e) { e.atk = Math.round(e.atk * atkK); e.phantom = true; }
      });
    });
  }
}
