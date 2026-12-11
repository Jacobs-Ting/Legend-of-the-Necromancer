// 寶石流派（戰鬥端）：紅寶石・狂戰士、綠寶石・弓手、藍寶石・咒師；以及流派共鳴與詛咒狀態
// 女主角與戰鬥系統透過以下掛鉤呼叫：comboStep / onSlash / onChargeRelease / onDodge / dodgeTick / ultimate /
// outgoing / incoming / onKill / blocksPlayerDamage / bonusLifesteal
import * as THREE from 'three';

const isEnemy = (u) => u.faction === 'enemy' && u.alive && !u.dying;
const _list = [];

export class SchoolSystem {
  constructor(ctx, scene) {
    this.ctx = ctx;
    this.scene = scene;
    const prog = ctx.progression;
    this.info = prog.schoolInfo();
    this.id = this.info ? this.info.school : null;
    this.res = this.id ? ctx.data.gems.resonance[this.id] : null;
    this.color = this.info ? this.info.color : null;
    this.hex = this.info ? new THREE.Color(this.info.color).getHex() : 0x9a50ff;
    this.cursed = new Set();
    this.zones = [];
    this.arrows = [];
    this.arrowPool = [];
    this.empowerT = 0;
    this.bloodMoonT = 0;
    this.rain = null;
    this.whirl = null;
    this.combatT = 0;
    this.tauntT = 0;
    this.fxT = 0;
    this.arrowCount = 0;
    this.dashHit = new Set();
    // 流派符文（第 3 符文槽）
    this.rune = this.id ? prog.activeSchoolRune() : null;
    this.rp = this.rune ? this.rune.params : null;
    this.fissures = [];
    this.frenzy = 0;
    this.moonExt = 0;
    this.marked = new Set();
    if (this.id === 'archer') {
      const shaft = new THREE.CylinderGeometry(0.035, 0.035, 1.3, 5).rotateX(Math.PI / 2);
      const head = new THREE.ConeGeometry(0.12, 0.38, 5).rotateX(Math.PI / 2).translate(0, 0, 0.82);
      this.arrowGeo = [shaft, head];
      this.arrowMat = new THREE.MeshBasicMaterial({ color: 0xc8ffe0 });
      this.arrowGlow = new THREE.MeshBasicMaterial({ color: 0x30ff8a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    }
  }
  val(v) { return this.ctx.progression.gemVal(v); }
  has(id) { return !!this.rune && this.rune.id === id; }
  get cfg() { return this.info; }
  get active() { return !!this.id; }

  // ================================================================ 女主角掛鉤
  /** 依流派調整連段（狂戰士加速＋終結技；弓手不前衝） */
  comboStep(idx, base) {
    if (!this.id) return base;
    if (this.id === 'berserker') {
      let f = this.cfg.comboSpeed;
      if (this.bloodMoonT > 0) f /= 1 + this.cfg.bloodMoon.attackSpeed;
      const st = { ...base, duration: base.duration * f, hitTime: base.hitTime * f };
      if (idx === 4) Object.assign(st, this.cfg.finisher, { wave: null, hits: 1 });
      return st;
    }
    if (this.id === 'archer') return { ...base, move: -0.4, hits: 1, wave: null, duration: base.duration * 0.9, hitTime: Math.min(base.hitTime, 0.16) };
    if (this.id === 'hexer') return { ...base, wave: null, hits: 1 };
    return base;
  }
  /** 揮鐮判定；回傳 true 表示由流派處理（不進行一般近戰判定） */
  onSlash(p, idx, range, st) {
    if (this.id === 'archer') { this._shoot(p, idx); return true; }
    if (this.id === 'hexer') { this._curseSlash(p, idx, range, st); return true; }
    if (this.id === 'berserker') this.combatT = this.res.combatWindow;
    return false;
  }
  /** 蓄力放開；回傳技能持續時間（秒），或 0 表示使用預設死亡漩渦 */
  onChargeRelease(p, k) {
    if (this.id === 'berserker') return this._startWhirl(p, k);
    if (this.id === 'archer') { this._volley(p, k); return 0.45; }
    if (this.id === 'hexer') { this._slowCurse(p, k); return 0.55; }
    return 0;
  }
  /** 狂戰士旋風斬時可移動 */
  get heavyMove() { return this.whirl ? this.cfg.whirl.moveMult : 0; }
  get whirling() { return !!this.whirl; }
  onDodge(p) {
    if (this.id === 'berserker') this.dashHit.clear();
    else if (this.id === 'archer') { this.empowerT = this.cfg.empowerTime; this.ctx.particles.emit({ x: p.pos.x, y: 1.2, z: p.pos.z, count: 18, radius: 0.6, speed: 3, up: 1, color: 0x30ff8a, size: 0.35, life: 0.5 }); }
    else if (this.id === 'hexer') {
      const f = this.cfg.field;
      this.zones.push({ x: p.pos.x, z: p.pos.z, r: f.radius, t: 0, dur: f.duration, tick: 0 });
      this.ctx.magic.circle({ x: p.pos.x, z: p.pos.z, radius: f.radius, duration: f.duration, color: 'blue', spin: 1.5 });
    }
  }
  dodgeTick(p) {
    if (this.id !== 'berserker') return;
    const ctx = this.ctx, st = p.stats;
    const list = ctx.combat.enemiesIn(p.pos.x, p.pos.z, 1.9, _list);
    for (const u of list) {
      if (this.dashHit.has(u)) continue;
      this.dashHit.add(u);
      ctx.combat.damage(u, st.atk * this.cfg.dashMult, { source: p, crit: st.crit, critDmg: st.critDmg, kx: Math.sin(p.yaw), kz: Math.cos(p.yaw), knock: 3, stagger: true });
      ctx.particles.emit({ x: u.pos.x, y: 1, z: u.pos.z, count: 10, speed: 4, up: 1.5, color: 0xff2a3a, size: 0.35, life: 0.4 });
    }
  }
  /** I：流派無雙；回傳 true 表示已處理 */
  ultimate() {
    if (!this.id) return false;
    const ctx = this.ctx, p = ctx.player;
    p.energy = 0;
    ctx.cameraCtl.shake(0.8);
    ctx.audio.play('ultimate');
    if (this.id === 'berserker') this._bloodMoon(p);
    else if (this.id === 'archer') this._rainOfArrows(p);
    else this._nova(p);
    return true;
  }

  // ================================================================ 戰鬥掛鉤
  /** 咒師：女主角自身不造成物理傷害 */
  blocksPlayerDamage(u, src, opts) { return this.id === 'hexer' && !opts.dot && !u.structure && src && (src.isPlayer || opts.fromPlayer); }
  /** 造成傷害的倍率 */
  outgoing(u, src, opts) {
    if (!this.id || !src) return 1;
    const ctx = this.ctx, p = ctx.player;
    const fromP = src.isPlayer || opts.fromPlayer;
    if (this.id === 'hexer') {
      if (src.faction === 'friendly' && this.isCursed(u)) {
        opts._hex = true;
        // 血契：召喚魔物攻擊被詛咒的敵人時回血
        if (this.has('bloodpact') && src.alive && !src.dying && src.maxHp) src.hp = Math.min(src.maxHp, src.hp + src.maxHp * this.rp.heal);
        return this.cfg.summonMult;
      }
      return 1;
    }
    if (this.id === 'berserker') {
      if (fromP) {
        this.combatT = this.res.combatWindow;
        return 1 + this.rage();
      }
      if (src.faction === 'friendly' && src.resonant && this.combatT > 0) return 1 + this.res.summonDmg;
      return 1;
    }
    if (this.id === 'archer' && src.faction === 'friendly' && !fromP && this.has('huntmark') && u.huntMarkT > ctx.time) return 1 + this.rp.bonus;
    if (this.id === 'archer' && fromP) {
      const d = Math.hypot(u.pos.x - p.pos.x, u.pos.z - p.pos.z);
      if (d >= this.cfg.farDist) return 1 + this.val(this.cfg.farBonus);
    }
    return 1;
  }
  /** 女主角受到傷害的倍率 */
  incoming(src) {
    if (this.id === 'berserker') { this.combatT = this.res.combatWindow; return 1 + this.cfg.damageTaken; }
    if (this.id === 'archer' && src && src.pos) {
      const p = this.ctx.player;
      if (Math.hypot(src.pos.x - p.pos.x, src.pos.z - p.pos.z) <= this.cfg.closeDist + (src.radius || 0.5)) return 1 + this.cfg.closeDamageTaken;
    }
    return 1;
  }
  bonusLifesteal() { return this.id === 'berserker' && this.bloodMoonT > 0 ? this.cfg.bloodMoon.lifesteal : 0; }
  /** 血怒：生命越低攻擊越高 */
  rage() {
    if (this.id !== 'berserker') return 0;
    const p = this.ctx.player;
    const hpK = p.hp / p.maxHp;
    const f = Math.max(0, Math.min(1, (1 - hpK) / (1 - this.cfg.rageFullAt)));
    return this.val(this.cfg.rageMax) * f;
  }
  onKill(u, src) {
    // 瘟疫：被詛咒的敵人死亡時擴散
    if (this.id === 'hexer' && this.has('plague') && this.isCursed(u) && !u.structure) {
      const ctx = this.ctx;
      let n = 0;
      for (const e of ctx.combat.enemiesIn(u.pos.x, u.pos.z, this.rp.radius, [])) {
        if (e === u || e.structure) continue;
        this.applyBleed(e, this.rp.stacks);
        n++;
      }
      if (n) {
        ctx.slashes.spawn({ x: u.pos.x, y: 0.3, z: u.pos.z, radius: 0.6, ring: true, grow: this.rp.radius, color: 0x6a70ff, duration: 0.4 });
        ctx.particles.emit({ x: u.pos.x, y: 1, z: u.pos.z, count: 14, radius: 0.6, speed: 4, up: 1.5, color: 0x6a70ff, size: 0.35, life: 0.5 });
      }
    }
    if (this.id === 'berserker' && src && src.isPlayer) {
      // 血湧：血月期間擊殺延長
      if (this.has('bloodtide') && this.bloodMoonT > 0 && this.moonExt < this.rp.maxExtend) { this.bloodMoonT += this.rp.perKill; this.moonExt += this.rp.perKill; }
      // 戰吼：累積狂熱
      if (this.has('warcry') && ++this.frenzy >= this.rp.stacks) { this.frenzy = 0; this._warcry(); }
    }
    if (this.id === 'berserker' && src && src.isPlayer) {
      const p = this.ctx.player;
      if (!p.alive) return;
      const heal = p.maxHp * this.val(this.cfg.killHeal);
      p.hp = Math.min(p.maxHp, p.hp + heal);
      if (Math.random() < 0.35) this.ctx.particles.emit({ x: p.pos.x, y: 1, z: p.pos.z, count: 6, radius: 0.5, up: 2, speed: 0.6, color: 0xff3040, size: 0.3, life: 0.6 });
    }
  }

  // ================================================================ 咒師：詛咒
  isCursed(u) { return (u.hexBleedT > 0) || (u.hexSlowT > 0); }
  _curseScale(u) {
    let k = 1;
    if (u.affixes && u.affixes.includes('hexward')) k *= 0.5;
    return k;
  }
  applyBleed(u, stacks = 1) {
    if (!u.alive || u.dying || u.structure) return;
    const b = this.cfg.bleed;
    const maxS = b.maxStacks + (this.has('wither') ? this.rp.maxStacks : 0);
    u.hexStacks = Math.min(maxS, (u.hexBleedT > 0 ? u.hexStacks || 0 : 0) + stacks);
    u.hexBleedT = b.duration * this._curseScale(u);
    if (u.hexTick === undefined || u.hexTick <= 0) u.hexTick = b.tick;
    this.cursed.add(u);
  }
  applySlow(u, dur) {
    if (!u.alive || u.dying || u.structure) return;
    let d = dur * this._curseScale(u);
    if (u.affixes && u.affixes.includes('stalwart')) d *= 0.5;
    if (u.isBoss) d *= this.cfg.slow.bossSlowScale;
    u.hexSlowT = Math.max(u.hexSlowT || 0, d);
    u.slowT = Math.max(u.slowT || 0, d);
    this.cursed.add(u);
  }
  _curseSlash(p, idx, range, st) {
    const ctx = this.ctx;
    const b = this.cfg.bleed;
    const r = Math.max(range, b.range) * (idx >= 4 ? 1.35 : 1);
    const arc = idx >= 4 ? 220 : st.arc;
    const half = (arc * Math.PI) / 360;
    ctx.slashes.spawn({ x: p.pos.x, y: 1.0, z: p.pos.z, yaw: p.yaw, radius: r, arc, color: 0x3a9aff, duration: 0.3, flip: idx === 1 });
    if (idx >= 2) ctx.slashes.spawn({ x: p.pos.x, y: 0.2, z: p.pos.z, radius: r * 0.7, ring: true, grow: r * 0.5, color: 0x5ab0ff, duration: 0.35 });
    const list = ctx.combat.enemiesIn(p.pos.x, p.pos.z, r + 0.5, []);
    let n = 0;
    for (const u of list) {
      if (!ctx.combat.inArc(p.pos, u, p.yaw, half)) continue;
      if (u.structure) continue;
      this.applyBleed(u, idx >= 4 ? 2 : 1);
      ctx.particles.emit({ x: u.pos.x, y: 1.2 + (u.fly || 0), z: u.pos.z, count: 8, radius: 0.5, speed: 2, up: 1.5, color: 0x5ab0ff, size: 0.35, life: 0.5 });
      n++;
    }
    // 第 5 段：向前飛行的詛咒波
    if (idx >= 4) {
      const w = this.cfg.wave, dx = Math.sin(p.yaw), dz = Math.cos(p.yaw);
      ctx.slashes.spawn({ x: p.pos.x + dx * 1.2, y: 0.9, z: p.pos.z + dz * 1.2, yaw: p.yaw, radius: w.width / 2, arc: 120, color: 0x3a9aff, duration: w.life, vx: dx * w.speed, vz: dz * w.speed });
      this.waves = this.waves || [];
      this.waves.push({ x: p.pos.x, z: p.pos.z, dx, dz, life: w.life, hit: new Set(list) });
      ctx.audio.play('wave');
    }
    // 結構物（傳送門等）無法詛咒：仍可由軍團摧毀
    if (n) {
      ctx.combat.addCombo(n);
      p.energy = Math.min(100, p.energy + ctx.data.skills.ultimate.energyPerHit * p.stats.energyGain * n);
      ctx.audio.play('magic');
      ctx.combat.hitStop(0.02);
    }
  }
  _slowCurse(p, k) {
    const ctx = this.ctx, s = this.cfg.slow;
    const r = s.radiusMin + (s.radiusMax - s.radiusMin) * k;
    const dur = s.durMin + (s.durMax - s.durMin) * k;
    ctx.magic.circle({ x: p.pos.x, z: p.pos.z, radius: r, duration: 1.2, color: 'blue', spin: -2 });
    ctx.slashes.spawn({ x: p.pos.x, y: 0.3, z: p.pos.z, radius: 1, ring: true, grow: r, color: 0x3a9aff, duration: 0.5 });
    ctx.particles.emit({ x: p.pos.x, y: 0.6, z: p.pos.z, count: 50, radius: r, speed: 1, up: 1, color: 0x6ab8ff, size: 0.5, life: 0.9 });
    const list = ctx.combat.enemiesIn(p.pos.x, p.pos.z, r + 0.5, []);
    for (const u of list) this.applySlow(u, dur);
    if (list.length) ctx.hud.toast(`遲緩咒：${list.length} 個敵人減速 ${dur.toFixed(1)} 秒`, 'army');
    ctx.audio.play('grip');
    ctx.cameraCtl.shake(0.3);
  }
  _nova(p) {
    const ctx = this.ctx, n = this.cfg.nova;
    p.setState('ultimate'); p.lockT = 1.1; p.invulnT = 1.4;
    ctx.hud.banner('冥咒新星', 'ultimate');
    ctx.magic.circle({ x: p.pos.x, z: p.pos.z, radius: 9, duration: 1.6, color: 'blue', spin: 2, fadeIn: 0.2 });
    ctx.cameraCtl.setExtra(5);
    ctx.skills.after(0.5, () => {
      ctx.slashes.spawn({ x: p.pos.x, y: 0.4, z: p.pos.z, radius: 2, ring: true, grow: n.radius, color: 0x3a9aff, duration: 0.9 });
      ctx.slashes.spawn({ x: p.pos.x, y: 1.2, z: p.pos.z, radius: 2, ring: true, grow: n.radius * 0.8, color: 0x8ac8ff, duration: 0.7 });
      ctx.particles.emit({ x: p.pos.x, y: 1, z: p.pos.z, count: 120, radius: 1, speed: 18, up: 2, color: 0x5ab0ff, size: 0.5, life: 0.9 });
      const list = ctx.combat.enemiesIn(p.pos.x, p.pos.z, n.radius, []);
      for (const u of list) { this.applyBleed(u, n.stacks); this.applySlow(u, n.slowDur); }
      for (const s of ctx.summons) if (s.alive && !s.dying) {
        s.buffT = Math.max(s.buffT, n.summonBuffTime);
        ctx.particles.emit({ x: s.pos.x, y: 1, z: s.pos.z, count: 14, radius: 0.6, up: 3, speed: 1, color: 0x6ab8ff, size: 0.4, life: 1 });
      }
      ctx.audio.play('explode');
      ctx.cameraCtl.shake(0.8);
      ctx.hud.toast(`冥咒新星：詛咒 ${list.length} 個敵人，軍團強化 ${n.summonBuffTime} 秒`, 'army');
    });
    ctx.skills.after(1.4, () => ctx.cameraCtl.setExtra(ctx.battle.bossActive ? (ctx.battle.boss?.cameraExtra || 5) : 0));
  }

  // ================================================================ 狂戰士
  _startWhirl(p, k) {
    const w = this.cfg.whirl;
    const dur = w.minDur + (w.maxDur - w.minDur) * k;
    this.whirl = { t: 0, dur, next: 0 };
    this.ctx.audio.play('vortex');
    return dur;
  }
  _bloodMoon(p) {
    const ctx = this.ctx, b = this.cfg.bloodMoon, st = p.stats;
    p.setState('ultimate'); p.lockT = 0.8; p.invulnT = 1.1;
    this.bloodMoonT = b.duration * (this.has('bloodtide') ? 1 + this.rp.durPct : 1);
    this.moonExt = 0;
    ctx.hud.banner('血月狂宴', 'ultimate');
    ctx.magic.circle({ x: p.pos.x, z: p.pos.z, radius: b.blastRadius, duration: 1.2, color: 'red', spin: 3 });
    ctx.skills.after(0.45, () => {
      ctx.combat.area(p.pos.x, p.pos.z, b.blastRadius, st.atk * b.blastMult * st.magicPct, { source: p, crit: st.crit, critDmg: st.critDmg, knock: 9, lift: 5, stagger: true, fromPlayer: true });
      ctx.slashes.spawn({ x: p.pos.x, y: 1.1, z: p.pos.z, radius: b.blastRadius, arc: 360, color: 0xff2a3a, duration: 0.45 });
      ctx.slashes.spawn({ x: p.pos.x, y: 0.3, z: p.pos.z, radius: 2, ring: true, grow: b.blastRadius, color: 0xff4050, duration: 0.5 });
      ctx.particles.emit({ x: p.pos.x, y: 1, z: p.pos.z, count: 90, radius: 1, speed: 13, up: 3, color: 0xff2030, size: 0.5, life: 0.7 });
      ctx.combat.hitStop(0.08);
      ctx.audio.play('explode');
    });
  }

  /** 戰吼符文：震退周圍敵人＋全軍團強化 */
  _warcry() {
    const ctx = this.ctx, p = ctx.player, rp = this.rp, st = p.stats;
    ctx.combat.area(p.pos.x, p.pos.z, rp.radius, st.atk * rp.mult, { source: p, crit: st.crit, critDmg: st.critDmg, knock: 8, lift: 3, stagger: true });
    ctx.slashes.spawn({ x: p.pos.x, y: 0.4, z: p.pos.z, radius: 1, ring: true, grow: rp.radius, color: 0xff9a30, duration: 0.5 });
    ctx.particles.emit({ x: p.pos.x, y: 1.2, z: p.pos.z, count: 40, radius: 0.8, speed: 9, up: 2, color: 0xff9a30, size: 0.45, life: 0.6 });
    for (const s of ctx.summons) if (s.alive && !s.dying) s.buffT = Math.max(s.buffT, rp.buff);
    ctx.hud.banner('戰吼', 'ultimate');
    ctx.audio.play('ultimate');
    ctx.cameraCtl.shake(0.4);
  }

  // ================================================================ 弓手
  _aimTarget(p, range) {
    const ctx = this.ctx;
    let t = ctx.combat.nearestEnemy(p.pos.x, p.pos.z, range, p.yaw, 0.9);
    if (!t) t = ctx.combat.nearestEnemy(p.pos.x, p.pos.z, Math.min(range, 10));
    if (t) p.yaw = Math.atan2(t.pos.x - p.pos.x, t.pos.z - p.pos.z);
    return t;
  }
  _arrow(p, yaw, dmg, { pierce = false, crit = null, scale = 1, from = null, child = false } = {}) {
    if (!child && this.has('pierce')) pierce = true;
    const a = this.cfg.arrow;
    let m = this.arrowPool.pop();
    if (!m) {
      m = new THREE.Group();
      m.add(new THREE.Mesh(this.arrowGeo[0], this.arrowMat), new THREE.Mesh(this.arrowGeo[1], this.arrowGlow));
    }
    m.scale.setScalar(scale * (pierce ? 1.35 : 1));
    m.rotation.set(0, yaw, 0);
    const dx = Math.sin(yaw), dz = Math.cos(yaw);
    const ox = from ? from.x : p.pos.x + dx * 0.8, oz = from ? from.z : p.pos.z + dz * 0.8;
    m.position.set(ox, 1.15, oz);
    this.scene.add(m);
    const st = p.stats;
    this.arrows.push({ m, x: m.position.x, z: m.position.z, dx, dz, life: (child ? 0.45 : 1) * a.range / a.speed, speed: a.speed, dmg, pierce, child, hit: new Set(), crit: crit ?? st.crit, critDmg: st.critDmg });
    return this.arrows[this.arrows.length - 1];
  }
  _shoot(p, idx) {
    const ctx = this.ctx, a = this.cfg.arrow, st = p.stats;
    this._aimTarget(p, a.aimRange);
    const emp = this.empowerT > 0;
    if (emp) this.empowerT = 0;
    if (idx === 4) {
      for (let i = 0; i < a.finisherCount; i++) {
        const off = (i - (a.finisherCount - 1) / 2) * a.finisherSpread;
        this._arrow(p, p.yaw + off, st.atk * a.mult * 1.1, { pierce: true, crit: emp ? 1 : null });
      }
    } else {
      this.arrowCount++;
      const pierce = this.arrowCount % a.pierceEvery === 0;
      this._arrow(p, p.yaw, st.atk * a.mult, { pierce, crit: emp ? 1 : null });
    }
    ctx.particles.emit({ x: p.pos.x + Math.sin(p.yaw) * 0.9, y: 1.2, z: p.pos.z + Math.cos(p.yaw) * 0.9, count: 6, radius: 0.2, speed: 2, up: 0.5, color: 0x30ff8a, size: 0.3, life: 0.3 });
    ctx.audio.play('swing', { pitch: 1.6 });
  }
  _volley(p, k) {
    const ctx = this.ctx, v = this.cfg.volley, st = p.stats;
    this._aimTarget(p, this.cfg.arrow.aimRange);
    const n = Math.round(v.minCount + (v.maxCount - v.minCount) * k);
    const emp = this.empowerT > 0;
    if (emp) this.empowerT = 0;
    for (let i = 0; i < n; i++) {
      const off = n === 1 ? 0 : (i / (n - 1) - 0.5) * v.spread * 2;
      this._arrow(p, p.yaw + off, st.atk * v.mult * st.chargePct, { pierce: true, crit: emp ? 1 : null, scale: 1.3 });
    }
    ctx.slashes.spawn({ x: p.pos.x, y: 1.1, z: p.pos.z, yaw: p.yaw, radius: 2.5, arc: 70, color: 0x30ff8a, duration: 0.25 });
    ctx.audio.play('wave');
    ctx.cameraCtl.shake(0.2);
  }
  _rainOfArrows(p) {
    const ctx = this.ctx, r = this.cfg.rain;
    p.setState('ultimate'); p.lockT = 0.6; p.invulnT = 1.0;
    ctx.hud.banner('骨箭暴雨', 'ultimate');
    this.rain = { t: 0, dur: r.duration, next: 0.4 };
    ctx.magic.circle({ x: p.pos.x, z: p.pos.z, radius: r.radius, duration: r.duration + 0.4, color: 'green', spin: 0.6, follow: p.pos });
  }

  // ================================================================ 每幀更新
  update(dt) {
    if (!this.id) return;
    const ctx = this.ctx, p = ctx.player;
    this.empowerT -= dt; this.bloodMoonT -= dt; this.combatT -= dt; this.fxT -= dt;
    // 狂戰士：旋風斬
    if (this.whirl) {
      const w = this.cfg.whirl, st = p.stats;
      this.whirl.t += dt;
      if (this.whirl.t >= this.whirl.next && this.whirl.t < this.whirl.dur) {
        this.whirl.next += w.interval;
        const r = w.radius * st.rangeMult;
        const hits = ctx.combat.area(p.pos.x, p.pos.z, r, st.atk * w.mult * st.chargePct, { source: p, crit: st.crit, critDmg: st.critDmg, knock: 2.5, stagger: true });
        // 裂地：每兩圈留下一道血裂痕
        if (this.has('fissure') && (this._fisN = (this._fisN || 0) + 1) % 2 === 1) {
          this.fissures.push({ x: p.pos.x, z: p.pos.z, t: 0, tick: 0 });
          ctx.magic.circle({ x: p.pos.x, z: p.pos.z, radius: this.rp.radius, duration: this.rp.dur, color: 'red', spin: 0.4 });
        }
        ctx.slashes.spawn({ x: p.pos.x, y: 0.9, z: p.pos.z, yaw: this.whirl.t * 9, radius: r, arc: 240, color: 0xff2a3a, duration: 0.22, flip: Math.floor(this.whirl.t * 4) % 2 === 0 });
        if (hits) { ctx.audio.play('hit', { count: 1, soft: true }); ctx.combat.hitStop(0.02); }
        ctx.audio.play('swing', { pitch: 0.8 });
      }
      if (this.whirl.t >= this.whirl.dur || p.state !== 'heavy') this.whirl = null;
    }
    // 血月：紅色光點
    if (this.bloodMoonT > 0 && Math.random() < dt * 30) ctx.particles.emit({ x: p.pos.x, y: 0.4 + Math.random() * 1.6, z: p.pos.z, count: 1, radius: 0.8, up: 1.5, speed: 0.3, color: 0xff2030, size: 0.3, life: 0.8 });
    // 血怒：低血時紅色氣焰
    if (this.id === 'berserker' && p.alive && p.hp < p.maxHp * 0.5 && Math.random() < dt * 14) ctx.particles.emit({ x: p.pos.x, y: 0.3, z: p.pos.z, count: 1, radius: 0.5, up: 2.5, speed: 0.2, color: 0xff2a2a, size: 0.4, size1: 0.1, life: 0.7 });
    // 弓手：強化箭光
    if (this.empowerT > 0 && Math.random() < dt * 20) ctx.particles.emit({ x: p.pos.x, y: 1.2, z: p.pos.z, count: 1, radius: 0.5, up: 0.5, speed: 0.3, color: 0x30ff8a, size: 0.3, life: 0.5 });
    // 骨箭飛行
    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const ar = this.arrows[i];
      if (ar.base0 === undefined) ar.base0 = ar.dmg;
      const step = ar.speed * dt;
      ar.x += ar.dx * step; ar.z += ar.dz * step;
      ar.life -= dt;
      ar.m.position.set(ar.x, 1.15, ar.z);
      const bb = ctx.collision.bounds;
      let done = ar.life <= 0 || ar.x < bb.minX - 2 || ar.x > bb.maxX + 2 || ar.z < bb.minZ - 2 || ar.z > bb.maxZ + 2;
      if (!done) {
        const list = ctx.combat.enemiesIn(ar.x, ar.z, 4.2, _list); // 大型目標的中心可能離箭較遠，之後再以半徑精確判定
        for (const u of list) {
          if (ar.hit.has(u)) continue;
          if ((u.pos.x - ar.x) ** 2 + (u.pos.z - ar.z) ** 2 > (u.radius + 0.6) ** 2) continue;
          ar.hit.add(u);
          ctx.combat.damage(u, ar.dmg, { source: p, crit: ar.crit, critDmg: ar.critDmg, kx: ar.dx, kz: ar.dz, knock: ar.pierce ? 2.5 : 1.2, stagger: true });
          ctx.particles.emit({ x: u.pos.x, y: 1.1 + (u.fly || 0), z: u.pos.z, count: 6, speed: 3, up: 1, color: 0x6aff9a, size: 0.25, life: 0.3 });
          // 獵印：標記命中的敵人
          if (this.has('huntmark') && !u.structure) { u.huntMarkT = ctx.time + this.rp.dur; this.marked.add(u); }
          // 穿心：每貫穿一個敵人傷害遞減
          if (this.has('pierce') && !ar.child) ar.dmg = Math.max(ar.dmg * (1 - this.rp.falloff), ar.base0 * this.rp.minMult);
          if (!ar.pierce) {
            // 分裂：一般骨箭命中後分裂成小箭
            if (this.has('split') && !ar.child) {
              const yaw0 = Math.atan2(ar.dx, ar.dz), n = this.rp.count;
              for (let k = 0; k < n; k++) {
                const off = n === 1 ? 0 : (k / (n - 1) - 0.5) * this.rp.spread * 2;
                const c = this._arrow(p, yaw0 + off, ar.dmg * this.rp.mult, { child: true, scale: 0.65, from: { x: u.pos.x, z: u.pos.z }, crit: ar.crit });
                c.hit.add(u);
              }
            }
            done = true; break;
          }
        }
        if (Math.random() < 0.6) ctx.particles.emit({ x: ar.x, y: 1.15, z: ar.z, count: 1, speed: 0.1, up: 0, color: 0x30ff8a, size: 0.22, size1: 0.05, life: 0.25, drag: 0 });
      }
      if (done) { this.scene.remove(ar.m); this.arrowPool.push(ar.m); this.arrows.splice(i, 1); }
    }
    // 骨箭暴雨
    if (this.rain) {
      const r = this.cfg.rain, st = p.stats;
      this.rain.t += dt;
      while (this.rain.t >= this.rain.next && this.rain.next < this.rain.dur) {
        this.rain.next += r.interval;
        // 偏向敵人：一半落在範圍內的隨機敵人身上
        let x, z;
        const tg = Math.random() < 0.55 ? ctx.combat.enemiesIn(p.pos.x, p.pos.z, r.radius, _list) : null;
        if (tg && tg.length) { const u = tg[Math.floor(Math.random() * tg.length)]; x = u.pos.x; z = u.pos.z; }
        else { const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * r.radius; x = p.pos.x + Math.sin(a) * d; z = p.pos.z + Math.cos(a) * d; }
        ctx.combat.area(x, z, r.hitRadius, st.atk * r.mult * st.magicPct, { source: p, crit: st.crit, critDmg: st.critDmg, stagger: true, fromPlayer: true, noNumber: Math.random() < 0.5 });
        ctx.particles.emit({ x, y: 7, z, count: 2, speed: 0.2, up: -24, color: 0xb8ffd0, size: 0.25, size1: 0.1, life: 0.28, drag: 0 });
        ctx.particles.emit({ x, y: 0.3, z, count: 5, radius: 0.4, speed: 3, up: 1.5, color: 0x30ff8a, size: 0.3, life: 0.35 });
      }
      if (this.rain.t > this.rain.next - r.interval && Math.random() < dt * 10) ctx.audio.play('hit', { count: 1, soft: true });
      if (this.rain.t >= r.duration) this.rain = null;
    }
    // 咒師：損血與詛咒狀態
    if (this.id === 'hexer') {
      const b = this.cfg.bleed, atk = p.stats.atk;
      const pct = this.val(b.pct) * (this.has('wither') ? 1 + this.rp.pct : 1);
      for (const u of this.cursed) {
        if (!u.alive || u.dying) { this.cursed.delete(u); u.hexBleedT = 0; u.hexSlowT = 0; continue; }
        if (u.hexSlowT > 0) u.hexSlowT -= dt;
        if (u.hexBleedT > 0) {
          u.hexBleedT -= dt;
          u.hexTick -= dt;
          if (u.hexTick <= 0) {
            u.hexTick += b.tick;
            ctx.combat.damage(u, atk * pct * u.hexStacks * b.tick, { source: p, dot: true });
            if (!u.alive || u.dying) { this.cursed.delete(u); continue; }
          }
        }
        if (this.fxT <= 0) {
          const y = 0.4 + (u.fly || 0);
          ctx.particles.emit({ x: u.pos.x, y: y + Math.random() * 1.4 * u.scale, z: u.pos.z, count: u.hexBleedT > 0 ? 1 + (u.hexStacks || 1) : 1, radius: u.radius + 0.3, speed: 0.4, up: 0.9, color: u.hexSlowT > 0 && !(u.hexBleedT > 0) ? 0x8ac8ff : 0x3a9aff, size: 0.28, life: 0.7, drag: 0.5 });
        }
        if (!(u.hexBleedT > 0) && !(u.hexSlowT > 0)) this.cursed.delete(u);
      }
      // 詛咒波
      if (this.waves) for (let i = this.waves.length - 1; i >= 0; i--) {
        const w = this.waves[i], cw = this.cfg.wave;
        w.x += w.dx * cw.speed * dt; w.z += w.dz * cw.speed * dt; w.life -= dt;
        for (const u of ctx.combat.enemiesIn(w.x, w.z, cw.width / 2 + 2, _list)) {
          if (w.hit.has(u) || u.structure) continue;
          if ((u.pos.x - w.x) ** 2 + (u.pos.z - w.z) ** 2 > (cw.width / 2 + u.radius) ** 2) continue;
          w.hit.add(u);
          this.applyBleed(u, cw.stacks);
          ctx.particles.emit({ x: u.pos.x, y: 1.2 + (u.fly || 0), z: u.pos.z, count: 8, radius: 0.5, speed: 2, up: 1.5, color: 0x5ab0ff, size: 0.35, life: 0.5 });
        }
        if (w.life <= 0) this.waves.splice(i, 1);
      }
      // 詛咒陣
      for (let i = this.zones.length - 1; i >= 0; i--) {
        const z = this.zones[i];
        z.t += dt; z.tick -= dt;
        if (z.tick <= 0) {
          z.tick = this.cfg.field.interval;
          for (const u of ctx.combat.enemiesIn(z.x, z.z, z.r, _list)) this.applyBleed(u, 1);
        }
        if (z.t >= z.dur) this.zones.splice(i, 1);
      }
    }
    // 裂地：血裂痕持續傷害
    if (this.fissures.length) {
      const rp = this.rp, st = p.stats;
      for (let i = this.fissures.length - 1; i >= 0; i--) {
        const f = this.fissures[i];
        f.t += dt; f.tick -= dt;
        if (f.tick <= 0) {
          f.tick = rp.tick;
          ctx.combat.area(f.x, f.z, rp.radius, st.atk * rp.mult, { source: p, crit: st.crit, critDmg: st.critDmg, knock: 0.3, noNumber: Math.random() < 0.5 });
          ctx.particles.emit({ x: f.x, y: 0.2, z: f.z, count: 6, radius: rp.radius * 0.8, speed: 0.5, up: 2, color: 0xff3020, size: 0.35, life: 0.5 });
        }
        if (f.t >= rp.dur) this.fissures.splice(i, 1);
      }
    }
    // 獵印：標記光點
    if (this.marked.size && this.fxT <= 0) {
      for (const u of this.marked) {
        if (!u.alive || u.dying || !(u.huntMarkT > ctx.time)) { this.marked.delete(u); continue; }
        ctx.particles.emit({ x: u.pos.x, y: 1.9 * u.scale + (u.fly || 0) + 0.4, z: u.pos.z, count: 1, speed: 0.1, up: 0.3, color: 0x30e8b0, size: 0.4, life: 0.3, drag: 0 });
      }
    }
    // 流派共鳴
    this._resonance(dt);
    if (this.fxT <= 0) this.fxT = 0.2;
  }
  _resonance(dt) {
    const ctx = this.ctx;
    if (this.fxT <= 0) {
      for (const s of ctx.summons) if (s.resonant && s.alive && !s.dying) ctx.particles.emit({ x: s.pos.x, y: 0.15, z: s.pos.z, count: 1, radius: s.radius + 0.2, speed: 0.1, up: 0.6, color: this.hex, size: 0.22, life: 0.8 });
    }
    if (this.id === 'hexer') {
      this.tauntT -= dt;
      if (this.tauntT <= 0) {
        this.tauntT = this.res.tauntEvery;
        for (const s of ctx.summons) {
          if (!s.resonant || !s.alive || s.dying) continue;
          const list = ctx.combat.enemiesIn(s.pos.x, s.pos.z, this.res.tauntRadius, _list);
          let n = 0;
          for (const e of list) if (!e.isBoss && !e.structure) { e.tauntT = this.res.tauntTime; e.tauntBy = s; e.target = s; n++; }
          if (n) ctx.slashes.spawn({ x: s.pos.x, y: 0.2, z: s.pos.z, radius: 0.6, ring: true, grow: this.res.tauntRadius, color: 0x3a9aff, duration: 0.45 });
        }
      }
    }
  }
  /** 軍團 AI：共鳴魔物優先攻擊靠近女主角的敵人（弓手攔截／狂戰士護衛） */
  pickTarget(u) {
    if (!u.resonant || (this.id !== 'archer' && this.id !== 'berserker')) return null;
    const ctx = this.ctx, p = ctx.player;
    const r = this.id === 'archer' ? this.res.interceptRadius : this.res.guardRadius;
    const list = ctx.grid.query(p.pos.x, p.pos.z, r, _list, isEnemy);
    let best = null, bd = Infinity;
    for (const e of list) {
      if (e.structure) continue;
      const d = (e.pos.x - p.pos.x) ** 2 + (e.pos.z - p.pos.z) ** 2;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  dispose() {
    for (const a of this.arrows) this.scene.remove(a.m);
    this.arrows.length = 0;
    for (const u of this.cursed) { u.hexBleedT = 0; u.hexSlowT = 0; }
    this.cursed.clear();
    this.marked.clear();
    this.fissures.length = 0;
  }
}
