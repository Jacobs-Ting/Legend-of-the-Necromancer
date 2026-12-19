// 召喚系統：召喚數量上限、靈魂容量、魔力消耗、死亡後冷卻、依軍團配置補充
import { SummonedMonster } from '../entities/SummonedMonster.js';

export class SummonSystem {
  constructor(ctx) {
    this.ctx = ctx;
    this.pool = [];
    this.cooldowns = {}; // type -> 秒
  }
  usage() {
    let count = 0, souls = 0, cyber = 0;
    for (const u of this.ctx.summons) if (u.alive && !u.dying && !u.clone) { if (u.data.cyber) { cyber += u.data.slots || 1; continue; } count++; souls += u.data.soulCost; }
    return { count, souls, cyber };
  }
  get legion() { return this.ctx.legion || 'bone'; }
  /** 本關出戰的軍團配置（白骨或賽博，兩者互斥） */
  army() { return this.ctx.progression.armyOf(this.legion); }
  caps() { const s = this.ctx.player.stats; return { summonCap: s.summonCap, soulCap: s.soulCap }; }
  canSummon(type) {
    const ctx = this.ctx;
    const chk = ctx.progression.canSummonType(type);
    if (!chk.ok) return chk;
    const m = ctx.data.monsters.monsters[type];
    const u = this.usage(), c = this.caps();
    if (m.cyber) {
      if (this.legion !== 'cyber') return { ok: false, reason: '賽博亡靈沒有編入本關的出戰軍團' };
      if (u.cyber + (m.slots || 1) > ctx.progression.serverSlots()) return { ok: false, reason: '已達伺服器編組上限' };
      return { ok: true };
    }
    if (this.legion === 'cyber') return { ok: false, reason: '本關出戰的是賽博軍團：白骨亡靈禁止召喚' };
    if (u.count + 1 > c.summonCap) return { ok: false, reason: '已達召喚數量上限' };
    if (u.souls + m.soulCost > c.soulCap) return { ok: false, reason: '靈魂容量不足' };
    return { ok: true };
  }
  /** 召喚一隻魔物 */
  summon(type, x, z, opts = {}) {
    const ctx = this.ctx;
    const chk = opts.force ? { ok: true } : this.canSummon(type);
    if (!chk.ok) { if (!opts.silent) ctx.hud.toast(chk.reason, 'warn'); return null; }
    const m = ctx.data.monsters.monsters[type];
    if (!opts.free) {
      if ((this.cooldowns[type] || 0) > 0) { if (!opts.silent) ctx.hud.toast(`${m.name} 重新召喚冷卻中（${this.cooldowns[type].toFixed(0)} 秒）`, 'warn'); return null; }
      if (ctx.player.mp < m.summon.mpCost) { if (!opts.silent) ctx.hud.toast('魔力不足，無法召喚', 'warn'); return null; }
      ctx.player.mp -= m.summon.mpCost;
    }
    const st = ctx.progression.summonStats(type);
    const u = this.pool.pop() || new SummonedMonster();
    u.init(type, m, { x, z, hp: st.hp, atk: st.atk, speed: st.speed, level: st.level, scale: st.scale, skillUnlocked: st.skillUnlocked, advanced: st.advanced, yaw: ctx.player.yaw });
    u.resonant = !!st.resonant; // 與目前寶石流派共鳴
    // 召喚版可指定較低的飛行高度（體型由 summon.scale 決定，例如深淵骨龍）
    if (m.summon.flying !== undefined) u.fly = m.summon.flying;
    ctx.summons.push(u);
    if (m.cyber) {
      // 賽博亡靈：從資料流中重組（青紫色的數位光柱）
      ctx.magic.beam({ x, z, radius: 0.9 * Math.max(1, st.scale), height: 8, duration: 0.9, color: 0x38d8ff });
      ctx.particles.emit({ x, y: 0.3, z, count: 30, radius: 1, speed: 2, up: 4, color: 0x38d8ff, size: 0.3, life: 0.8, colorJitter: 0.2 });
      ctx.particles.emit({ x, y: 1, z, count: 14, radius: 0.8, speed: 1, up: 2, color: 0xb060ff, size: 0.35, life: 0.8 });
    } else {
      ctx.magic.circle({ x, z, radius: 1.6 * Math.max(1, st.scale), duration: 1.2, spin: 3 });
      ctx.particles.emit({ x, y: 0.3, z, count: 30, radius: 1, speed: 2, up: 3, color: 0xa050ff, size: 0.4, life: 0.9 });
    }
    ctx.audio.play('summon');
    ctx.hud.refreshArmy();
    return u;
  }
  /** 首次收伏時自動加入出戰配置 */
  autoAddToArmy(type) {
    if (this.legion === 'cyber') return false;
    const prog = this.ctx.progression;
    const army = prog.profile.army;
    const inArmy = army.filter((t) => t === type).length;
    const active = this.ctx.summons.filter((u) => u.alive && !u.dying && u.type === type).length;
    if (inArmy > active) return true; // 配置中已有空位給此種類
    if (prog.canAddToArmy(type).ok) { army.push(type); return true; }
    return false;
  }
  /** U：依軍團配置召喚或補充 */
  summonLoadout(manual = false) {
    const ctx = this.ctx;
    const p = ctx.player;
    const army = this.army();
    if (!army.length) { if (manual) ctx.hud.toast(this.legion === 'cyber' ? '尚未編組賽博亡靈：在城堡的亡靈伺服器編組' : '尚未配置亡靈軍團：先擊殺魔物並收伏骸骨（F）', 'warn'); return 0; }
    const want = {};
    for (const t of army) want[t] = (want[t] || 0) + 1;
    const have = {};
    for (const u of ctx.summons) if (u.alive && !u.dying && !u.clone) have[u.type] = (have[u.type] || 0) + 1;
    const list = [];
    for (const [t, n] of Object.entries(want)) for (let i = have[t] || 0; i < n; i++) list.push(t);
    if (!list.length) { if (manual) ctx.hud.toast('亡靈軍團已完整', 'info'); return 0; }
    let made = 0, reason = null;
    const doSummon = () => {
      list.forEach((t, i) => {
        const a = p.yaw + Math.PI + (i - (list.length - 1) / 2) * 0.7;
        const x = p.pos.x + Math.sin(a) * 2.5, z = p.pos.z + Math.cos(a) * 2.5;
        const chk = this.canSummon(t);
        if (!chk.ok) { reason = chk.reason; return; }
        if ((this.cooldowns[t] || 0) > 0) { reason = `${ctx.data.monsters.monsters[t].name} 冷卻中`; return; }
        if (p.mp < ctx.data.monsters.monsters[t].summon.mpCost) { reason = '魔力不足'; return; }
        if (this.summon(t, x, z, { silent: true })) made++;
      });
      if (!made && reason && manual) ctx.hud.toast(reason, 'warn');
      else if (made) ctx.hud.toast(`召喚亡靈 ×${made}${reason ? `（${reason}）` : ''}`, 'army');
    };
    if (manual) p.cast('summon', 0.8, doSummon, true);
    else doSummon();
    return list.length;
  }
  /** 免費補齊出戰軍團（亡魂聖杯）：不耗魔力、無視冷卻，但仍受數量與靈魂容量限制 */
  summonLoadoutFree() {
    const ctx = this.ctx;
    const p = ctx.player;
    const want = {};
    for (const t of this.army()) want[t] = (want[t] || 0) + 1;
    for (const u of ctx.summons) if (u.alive && !u.dying && !u.clone && want[u.type]) want[u.type]--;
    let made = 0, i = 0;
    for (const [t, n] of Object.entries(want)) for (let k = 0; k < n; k++) {
      const a = p.yaw + Math.PI + (i++ - 1) * 0.7;
      if (this.summon(t, p.pos.x + Math.sin(a) * 2.5, p.pos.z + Math.cos(a) * 2.5, { free: true, silent: true })) made++;
    }
    return made;
  }
  onDeath(u) {
    if (u.clone) return; // 資料分身倒下不影響冷卻
    this.cooldowns[u.type] = u.data.summon.cooldown;
    this.ctx.hud.notify(`${u.data.name} 已倒下（${u.data.summon.cooldown} 秒後可再召喚）`, 'info');
  }
  /** 解散多餘召喚（配置變更或等級限制） */
  dismiss(u) {
    u.alive = false; u.dying = true; u.deathT = 0.3; u.setAnim('death');
    this.ctx.particles.emit({ x: u.pos.x, y: 1, z: u.pos.z, count: 20, speed: 2, up: 2, color: 0xa050ff, size: 0.4, life: 0.7 });
  }
  update(dt) {
    for (const k of Object.keys(this.cooldowns)) this.cooldowns[k] = Math.max(0, this.cooldowns[k] - dt);
  }
  release(u) { this.pool.push(u); }
}
