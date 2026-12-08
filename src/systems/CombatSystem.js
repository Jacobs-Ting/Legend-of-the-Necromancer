// 戰鬥判定：範圍查詢、傷害、暴擊、擊退擊飛、Hit Stop、連擊與 K.O. 計數
import * as THREE from 'three';

const _list = [];
const _list2 = [];
const isEnemy = (u) => u.faction === 'enemy' && u.alive && !u.dying;
const isFriendly = (u) => u.faction === 'friendly' && u.alive && !u.dying;

export class CombatSystem {
  constructor(ctx) {
    this.ctx = ctx;
    this.combo = 0;
    this.comboT = 0;
    this.maxCombo = 0;
    this.kos = 0;
    this.lastHitStop = 0;
  }
  get grid() { return this.ctx.grid; }

  update(dt) {
    this.comboT -= dt;
    if (this.comboT <= 0 && this.combo > 0) this.combo = 0;
    this.lastHitStop -= dt;
  }
  addCombo(n = 1) {
    this.combo += n;
    this.comboT = 2.2;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
  }

  enemiesIn(x, z, r, out = _list) { return this.grid.query(x, z, r, out, isEnemy); }
  friendliesIn(x, z, r, out = _list2) { return this.grid.query(x, z, r, out, isFriendly); }

  nearestEnemy(x, z, r, yaw = null, halfArc = Math.PI) {
    const list = this.enemiesIn(x, z, r);
    let best = null, bd = Infinity;
    for (const u of list) {
      const dx = u.pos.x - x, dz = u.pos.z - z;
      if (yaw !== null) {
        const a = Math.atan2(dx, dz);
        let d = a - yaw;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        if (Math.abs(d) > halfArc) continue;
      }
      const dd = dx * dx + dz * dz;
      if (dd < bd) { bd = dd; best = u; }
    }
    return best;
  }

  inArc(src, u, yaw, halfArc) {
    if (halfArc >= Math.PI) return true;
    const a = Math.atan2(u.pos.x - src.x, u.pos.z - src.z);
    let d = a - yaw;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return Math.abs(d) <= halfArc + Math.atan2(u.radius, Math.max(0.5, Math.hypot(u.pos.x - src.x, u.pos.z - src.z)));
  }

  /** 女主角揮鐮判定（含特效） */
  playerSlash(p, idx, range, st) {
    const ctx = this.ctx;
    if (ctx.school && ctx.school.onSlash(p, idx, range, st)) return 0;
    const stats = p.stats;
    const half = (st.arc * Math.PI) / 360;
    const list = this.enemiesIn(p.pos.x, p.pos.z, range + 0.5);
    const color = p.weaponColor;
    // 斬擊特效
    const flip = idx === 1;
    ctx.slashes.spawn({ x: p.pos.x, y: 1.0 + (idx === 3 ? 0.3 : 0), z: p.pos.z, yaw: p.yaw, radius: range, arc: st.arc, color, duration: idx >= 2 ? 0.32 : 0.22, flip, tilt: idx === 0 ? 0.12 : idx === 1 ? -0.12 : 0 });
    if (idx >= 2) ctx.slashes.spawn({ x: p.pos.x, y: 0.2, z: p.pos.z, radius: range * 0.8, ring: true, grow: range * 0.4, color, duration: 0.35 });
    let hits = 0;
    for (const u of list) {
      if (!this.inArc(p.pos, u, p.yaw, half)) continue;
      const dx = u.pos.x - p.pos.x, dz = u.pos.z - p.pos.z;
      const d = Math.hypot(dx, dz) || 1;
      this.damage(u, stats.atk * st.mult, {
        source: p, crit: stats.crit, critDmg: stats.critDmg,
        kx: dx / d, kz: dz / d, knock: st.knock, lift: st.lift, stagger: true,
      });
      hits++;
    }
    if (st.wave) ctx.skills.spawnWave(p, st.wave, stats.atk);
    if (hits) {
      ctx.audio.play('hit', { count: hits });
      this.hitStop(idx >= 3 ? 0.07 : 0.045);
      ctx.cameraCtl.shake(idx >= 3 ? 0.35 : 0.15);
    }
    if (idx >= 3) ctx.cameraCtl.shake(0.2);
    return hits;
  }

  hitStop(t) {
    if (this.lastHitStop > 0) return;
    this.ctx.loop.hitStop(t);
    this.lastHitStop = 0.12;
  }

  /**
   * 對單位造成傷害
   * opts: { source, crit, critDmg, kx, kz, knock, lift, stagger, color, noNumber, magic }
   */
  damage(u, base, opts = {}) {
    if (!u.alive || u.dying) return 0;
    if (u.invuln) { if (Math.random() < 0.2) this.ctx.hud.damageNumber(u.pos.x, u.y + 2.5 * u.scale, u.pos.z, '無敵', 'enemy'); return 0; }
    if (u.state === 'spawn' && u.stateT < 0.5 && !u.structure) return 0;
    const ctx = this.ctx;
    const src = opts.source;
    const sc = ctx.school;
    // 咒師：女主角本身不造成物理傷害（只有詛咒的持續傷害）
    if (sc && sc.blocksPlayerDamage(u, src, opts)) return 0;
    let dmg = base * (opts.dot ? 1 : 0.9 + Math.random() * 0.2);
    let crit = false;
    if (opts.crit && Math.random() < opts.crit) { crit = true; dmg *= opts.critDmg || 1.5; }
    if (u.curseT > 0) dmg *= 1.25;
    if (u.vulnT > 0) dmg *= 1.5; // 魔皇護盾破碎後的暈眩
    if (sc && sc.active) dmg *= sc.outgoing(u, src, opts);
    if (src && src.faction === 'friendly') {
      if (u.gripT > 0) dmg *= 1 + ctx.data.skills.grip.summonBonus;
      if (src.buffT > 0) dmg *= 1 + ctx.data.skills.ultimate.summonBuff;
    }
    if (u.armor) dmg *= u.armor;
    dmg = Math.max(1, Math.round(dmg));
    u.hp -= dmg;
    u.flash = 1;
    u.lastHitBy = src;
    // 永夜詞綴：復仇（生命低於 30% 狂暴）
    if (u.affixes && !u.affixRaged && u.affixes.includes('vengeful') && u.hp > 0 && u.hp < u.maxHp * 0.3) {
      u.affixRaged = true; u.atk = Math.round(u.atk * 1.5); u.speed *= 1.2;
      ctx.particles.emit({ x: u.pos.x, y: 1.5, z: u.pos.z, count: 30, speed: 5, up: 3, color: 0xff2020, size: 0.5, life: 0.6 });
      ctx.hud.damageNumber(u.pos.x, u.y + 2.4 * u.scale, u.pos.z, '狂暴', 'enemy');
    }
    // 擊退 / 擊飛
    if (opts.knock && !u.structure) {
      const res = u.isBoss ? 0.08 : u.superArmor ? 0.4 : 1;
      u.vel.x += (opts.kx || 0) * opts.knock * res;
      u.vel.z += (opts.kz || 0) * opts.knock * res;
      if (opts.lift && !u.isBoss && !u.fly) { u.vy = Math.max(u.vy, opts.lift * res); u.y = Math.max(u.y, 0.01); }
    }
    if (opts.stagger && !u.superArmor && !u.structure && u.state !== 'spawn') {
      if (u.state !== 'hit') u.prevState = u.state;
      u.setState('hit');
      u.setAnim('hit');
    }
    // 傷害數字
    if (!opts.noNumber) {
      const kind = opts.dot ? 'curse' : opts._hex ? 'hex' : src && src.isPlayer ? (crit ? 'crit' : 'player') : src && src.faction === 'friendly' ? 'summon' : 'enemy';
      ctx.hud.damageNumber(u.pos.x, u.y + 1.6 * u.scale + u.fly, u.pos.z, dmg, kind);
    }
    if (crit) {
      ctx.particles.emit({ x: u.pos.x, y: 1.2 + u.fly, z: u.pos.z, count: 14, speed: 7, up: 2, color: 0xffd060, size: 0.35, life: 0.35 });
      ctx.slashes.spawn({ x: u.pos.x, y: 1.0 + u.fly, z: u.pos.z, radius: 1.2, ring: true, grow: 1.2, color: 0xffcc55, duration: 0.25 });
    }
    // 受擊火花
    if (!opts.dot) ctx.particles.emit({ x: u.pos.x, y: 1.0 * u.scale + u.fly, z: u.pos.z, count: crit ? 10 : 5, speed: 5, up: 1.5, color: src && src.faction === 'friendly' ? 0xc080ff : 0xeeddff, size: 0.25, life: 0.3 });
    // 無雙能量與連擊
    if (src && (src.isPlayer || opts.fromPlayer) && !opts.dot) {
      const ls = ctx.player.stats.lifesteal + (sc ? sc.bonusLifesteal() : 0);
      if (ls > 0 && ctx.player.alive) ctx.player.hp = Math.min(ctx.player.maxHp, ctx.player.hp + dmg * ls);
      this.addCombo(1);
      ctx.player.energy = Math.min(100, ctx.player.energy + ctx.data.skills.ultimate.energyPerHit * ctx.player.stats.energyGain);
    }
    if (u.hp <= 0) this.kill(u, src);
    return dmg;
  }

  kill(u, src) {
    const ctx = this.ctx;
    u.hp = 0;
    if (u.structure) { ctx.battle.onStructureDestroyed(u); return; }
    u.dying = true;
    u.deathT = 0;
    u.setState('dying');
    u.setAnim('death');
    u.move.set(0, 0, 0);
    if (u.faction === 'enemy') {
      this.kos++;
      if (ctx.school) ctx.school.onKill(u, src);
      // 永夜詞綴：熔火（死亡留下火池）
      if (u.affixes && u.affixes.includes('molten')) ctx.skills.firePool(u, u.pos.x, u.pos.z, 2.6, 4, u.atk * 0.3, 'friendly');
      ctx.player.energy = Math.min(100, ctx.player.energy + ctx.data.skills.ultimate.energyPerKill * ctx.player.stats.energyGain);
      ctx.battle.onEnemyKilled(u, src);
    } else {
      ctx.battle.onSummonKilled(u);
    }
  }

  /** 敵人對女主角造成傷害 */
  damagePlayer(base, src, opts = {}) {
    const ctx = this.ctx;
    const p = ctx.player;
    if (!p.alive || p.invulnT > 0 || p.state === 'ultimate' || p.state === 'collect' || ctx.battle.ended) return 0;
    let dmg = base * (0.9 + Math.random() * 0.2);
    if (src && src.curseT > 0) dmg *= 0.75;
    if (ctx.school && ctx.school.active) dmg *= ctx.school.incoming(src);
    dmg = Math.max(1, Math.round(dmg - p.stats.def * 0.5));
    p.hp -= dmg;
    p.takeHit(opts.stagger);
    ctx.hud.damageNumber(p.pos.x, 2.0, p.pos.z, dmg, 'hurt');
    ctx.hud.hurtFlash();
    ctx.audio.play('hurt');
    if (opts.knock && src) {
      const dx = p.pos.x - src.pos.x, dz = p.pos.z - src.pos.z, d = Math.hypot(dx, dz) || 1;
      p.vel.x += (dx / d) * opts.knock; p.vel.z += (dz / d) * opts.knock;
    }
    if (opts.shake) ctx.cameraCtl.shake(opts.shake);
    if (p.hp <= 0) { p.hp = 0; p.die(); ctx.battle.onPlayerDeath(); }
    return dmg;
  }

  /** 範圍傷害（技能用），回傳命中數 */
  area(x, z, r, base, opts = {}) {
    const targetFaction = opts.targetFaction || 'enemy';
    const list = targetFaction === 'enemy' ? this.enemiesIn(x, z, r, []) : this.friendliesIn(x, z, r, []);
    let n = 0;
    for (const u of list) {
      if (opts.yaw !== undefined && !this.inArc({ x, z }, u, opts.yaw, opts.halfArc ?? Math.PI)) continue;
      const dx = u.pos.x - x, dz = u.pos.z - z, d = Math.hypot(dx, dz) || 1;
      this.damage(u, base, { ...opts, kx: opts.pull ? -dx / d : dx / d, kz: opts.pull ? -dz / d : dz / d });
      n++;
    }
    // 敵方技能波及女主角
    if (targetFaction === 'friendly' && opts.hitPlayer !== false) {
      const p = this.ctx.player;
      const dx = p.pos.x - x, dz = p.pos.z - z;
      if (dx * dx + dz * dz <= (r + p.radius) * (r + p.radius) && (opts.yaw === undefined || this.inArc({ x, z }, p, opts.yaw, opts.halfArc ?? Math.PI))) {
        this.damagePlayer(base, opts.source, { stagger: opts.stagger, knock: opts.knock, shake: opts.shake });
        n++;
      }
    }
    return n;
  }
}

export const tmpVec = new THREE.Vector3();
