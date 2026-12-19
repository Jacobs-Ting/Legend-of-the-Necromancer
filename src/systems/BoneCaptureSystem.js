// 核心系統：骸骨轉化儀式（漂浮 → 舉鐮 → 法陣 → 幽冥包覆 → 重組 → 成功收伏 → 加入圖鑑 → 立即召喚）
export class BoneCaptureSystem {
  constructor(ctx) {
    this.ctx = ctx;
    this.rituals = [];
    this.promptPile = null;
  }
  tryCapture() {
    const ctx = this.ctx;
    const p = ctx.player;
    const pile = ctx.loot.nearest(p.pos.x, p.pos.z, 3.4);
    if (!pile) { ctx.hud.toast('附近沒有可收伏的骸骨', 'warn'); return false; }
    if (p.isBusy()) return false;
    this.begin(pile);
    return true;
  }
  begin(pile) {
    const ctx = this.ctx;
    const p = ctx.player;
    pile.capturing = true;
    p.setState('collect');
    p.lockT = 1.75;
    p.yaw = Math.atan2(pile.x - p.pos.x, pile.z - p.pos.z);
    const color = ctx.data.monsters.rarities[pile.rarity].color;
    ctx.audio.play('ritual');
    ctx.magic.circle({ x: pile.x, z: pile.z, radius: 2.6, duration: 2.0, spin: 2.5, color: pile.rarity === 'legendary' ? 'gold' : 'purple' });
    ctx.magic.circle({ x: p.pos.x, z: p.pos.z, radius: 1.3, duration: 1.8, spin: -3 });
    this.rituals.push({ pile, t: 0, color, done: false });
  }
  update(dt) {
    const ctx = this.ctx;
    for (let i = this.rituals.length - 1; i >= 0; i--) {
      const r = this.rituals[i];
      r.t += dt;
      const pile = r.pile;
      const t = r.t;
      // 1. 骸骨漂浮旋轉
      const lift = Math.min(1, t / 0.6);
      pile.bones.position.y = 0.05 + lift * 1.3 + Math.sin(t * 6) * 0.08;
      pile.bones.rotation.y += dt * (2 + t * 8);
      pile.bones.rotation.x = Math.sin(t * 5) * 0.4;
      pile.beam.scale.y += dt * 8;
      // 3-4. 幽冥魔力包覆
      if (t > 0.35 && t < 1.35) {
        ctx.particles.emit({ x: pile.x, y: 1.3, z: pile.z, count: 4, radius: 2.4, inward: 5, up: 0.4, color: 0xa050ff, size: 0.35, life: 0.45, drag: 0 });
        const pl = ctx.player;
        if (Math.random() < 0.5) ctx.particles.emit({ x: pl.pos.x, y: 2.6, z: pl.pos.z, count: 1, speed: 0.5, up: 0, dir: [(pile.x - pl.pos.x) * 1.5, -0.6, (pile.z - pl.pos.z) * 1.5], color: 0xd090ff, size: 0.4, life: 0.6, drag: 0 });
      }
      // 5. 重組為亡靈形態
      if (t >= 1.4 && !r.done) {
        r.done = true;
        this.complete(r);
      }
      if (t >= 1.8) this.rituals.splice(i, 1);
    }
    // F 提示
    const p = ctx.player;
    this.promptPile = p.alive ? ctx.loot.nearest(p.pos.x, p.pos.z, 3.4) : null;
  }
  complete(r) {
    const ctx = this.ctx;
    const pile = r.pile;
    const type = pile.type;
    const m = ctx.data.monsters.monsters[type];
    const prog = ctx.progression;
    const res = prog.captureBone(type);
    ctx.loot.remove(pile);
    ctx.loot.bonesGained++;
    ctx.battle.stageCaptures++;
    ctx.particles.emit({ x: pile.x, y: 1.3, z: pile.z, count: 70, speed: 8, up: 2, color: r.color, size: 0.45, life: 0.8 });
    ctx.slashes.spawn({ x: pile.x, y: 0.2, z: pile.z, radius: 1, ring: true, grow: 4, color: 0xb060ff, duration: 0.5 });
    ctx.magic.beam({ x: pile.x, z: pile.z, radius: 1.2, height: 14, duration: 1.2, color: 0xb060ff });
    ctx.cameraCtl.shake(0.3);
    ctx.audio.play('captured', { rarity: pile.rarity });
    ctx.player.energy = Math.min(100, ctx.player.energy + ctx.data.skills.ultimate.energyPerCapture * ctx.player.stats.energyGain);
    ctx.progression.addExp(m.rarity === 'common' ? 15 : 60);
    const rc = ctx.data.monsters.rarities[m.rarity];
    // 6. 成功收伏提示 / 7. 加入圖鑑
    if (res.first) {
      ctx.hud.captureBanner(m.name, rc.name, rc.color, '新魔物已加入亡靈圖鑑');
    } else if (res.levelUp) {
      ctx.hud.captureBanner(m.name, rc.name, rc.color, `魔物等級提升至 Lv.${res.entry.level}！`);
    } else {
      const need = prog.monsterExpToNext(type);
      ctx.hud.notify(`收伏 ${m.name}：養成經驗 +1${need ? `（${res.entry.exp}/${need}）` : ''}`, 'bone', rc.color);
    }
    // 8. 有空餘召喚位置時立即召喚
    const chk = prog.canSummonType(type);
    if (ctx.legion === 'cyber') {
      if (res.first) ctx.hud.toast(`${m.name} 已加入圖鑑（本關出戰的是賽博軍團）`, 'info');
    } else if (chk.ok) {
      const added = ctx.summon.autoAddToArmy(type);
      const s = ctx.summon.summon(type, pile.x, pile.z, { free: true, silent: !added });
      if (!s && res.first) ctx.hud.toast(`召喚位置已滿：可按 Tab 調整軍團配置`, 'info');
    } else if (res.first) {
      ctx.hud.toast(`${m.name}：${chk.reason} 才能召喚`, 'info');
    }
    ctx.hud.refreshArmy();
    ctx.game.autosave();
    if (ctx.battle.onCapture) ctx.battle.onCapture(type);
  }
  clear() { this.rituals.length = 0; this.promptPile = null; }
}
