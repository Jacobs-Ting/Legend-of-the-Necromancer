// 第十一章：方舟保衛戰——三座屏蔽塔＋反向程式碼編譯進度
// 編譯進度只要還有屏蔽塔運作就會前進，速度與運作中的塔數成正比；
// 屏蔽塔被摧毀後離線，20 秒後由工程師重新啟動（剩 35% 耐久）；女主角站在受損的塔旁會慢慢修復它。
import { Unit } from '../entities/Unit.js';

export class DefenseSystem {
  constructor(ctx, cfg) {
    this.ctx = ctx;
    this.cfg = cfg;
    this.compile = 0;
    this.towers = [];
    const w = ctx.world;
    let hp = cfg.towerHp || 3200;
    if (ctx.nightmare) hp = Math.round(hp * ctx.nightmare.atk);
    (w.towers || []).forEach((t, i) => {
      const u = new Unit();
      u.init('defense', { name: t.name, model: null, radius: 2.2, scale: 1, hp, atk: 0, speed: 0 }, 'friendly', { x: t.x, z: t.z });
      u.structure = true; u.state = 'idle'; u.stateT = 1; u.superArmor = true; u.armor = 0.6;
      u.tower = t; u.idx = i; u.offT = 0;
      u.onDestroyed = () => this._down(u);
      this.towers.push(u);
      ctx.structures.push(u);
    });
    this.done = false;
  }
  alive() { return this.towers.filter((t) => t.alive && !t.dying); }
  nearestTower(x, z) {
    let best = null, bd = Infinity;
    for (const t of this.towers) if (t.alive && !t.dying) { const d = (t.pos.x - x) ** 2 + (t.pos.z - z) ** 2; if (d < bd) { bd = d; best = t; } }
    return best;
  }
  _down(u) {
    const ctx = this.ctx;
    u.offT = 20;
    this.downs = (this.downs || 0) + 1;
    ctx.hud.banner(`${u.data.name} 被摧毀了！`, 'boss');
    ctx.hud.say('諾亞（通訊）', `${u.data.name}離線！編譯速度下降——我們會在二十秒內重新啟動它！`, 4);
    ctx.particles.emit({ x: u.pos.x, y: 4, z: u.pos.z, count: 80, speed: 8, up: 4, color: 0xffa040, size: 0.6, life: 0.8 });
    ctx.cameraCtl.shake(0.6);
    ctx.audio.play('explode');
    if (u.tower.setState) u.tower.setState('off');
  }
  update(dt) {
    const ctx = this.ctx;
    if (!ctx.spawn.event) return;
    const on = this.alive().length;
    // 編譯進度
    if (!this.done) {
      const rate = (this.cfg.rate || 0.5) * (on / Math.max(1, this.towers.length));
      const before = this.compile;
      this.compile = Math.min(100, this.compile + rate * dt);
      for (const m of [25, 50, 75]) if (before < m && this.compile >= m) ctx.hud.toast(`反向程式碼編譯 ${m}%`, 'good');
      if (this.compile >= 100) { this.done = true; ctx.hud.banner('反向程式碼編譯完成', 'good'); ctx.audio.play('levelUp'); }
    }
    const p = ctx.player;
    for (const t of this.towers) {
      if (!t.alive) {
        t.offT -= dt;
        if (t.offT <= 0) {
          t.alive = true; t.dying = false; t.hp = Math.round(t.maxHp * 0.35);
          if (!ctx.structures.includes(t)) ctx.structures.push(t);
          if (t.tower.setState) t.tower.setState('on');
          ctx.hud.toast(`${t.data.name} 重新啟動`, 'good');
          ctx.magic.beam({ x: t.pos.x, z: t.pos.z, radius: 1.5, height: 12, duration: 1, color: 0x9a60ff });
        }
        continue;
      }
      if (t.flash > 0) t.flash -= dt * 4;
      // 修復：女主角站在受損的塔旁
      if (p.alive && t.hp < t.maxHp && (p.pos.x - t.pos.x) ** 2 + (p.pos.z - t.pos.z) ** 2 < 25) {
        t.hp = Math.min(t.maxHp, t.hp + t.maxHp * 0.02 * dt);
        if (Math.random() < dt * 8) ctx.particles.emit({ x: t.pos.x + (Math.random() - 0.5) * 2, y: 1 + Math.random() * 3, z: t.pos.z + (Math.random() - 0.5) * 2, count: 1, speed: 0.4, up: 1.2, color: 0x80ffb0, size: 0.25, life: 0.8 });
      }
      if (t.tower.setHp) t.tower.setHp(t.hp / t.maxHp, t.flash > 0);
    }
    ctx.hud.setDefense(this.compile, this.towers.map((t) => ({ name: t.data.name, k: t.alive ? t.hp / t.maxHp : 0, off: !t.alive, offT: t.offT })));
  }
}
