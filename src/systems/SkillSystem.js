// 技能系統：女主角技能（斬擊波、死亡漩渦、亡者之握、死神降臨）＋ 魔物技能、投射物、持續區域
import * as THREE from 'three';

const _arr = [];

export class SkillSystem {
  constructor(ctx, scene) {
    this.ctx = ctx;
    this.scene = scene;
    this.timers = [];
    this.projectiles = [];
    this.zones = [];
    this.waves = [];
    this.gripCdMax = ctx.data.skills.grip.cooldown;
    const geo = new THREE.SphereGeometry(0.22, 10, 8);
    this.projMats = {
      enemy: new THREE.MeshBasicMaterial({ color: 0xff4030 }),
      friendly: new THREE.MeshBasicMaterial({ color: 0xd090ff }),
    };
    this.projPool = [];
    this.projGeo = geo;
    this.darken = 0;
    this.ultimateActive = false;
    // 紫晶尖柱（晶簇穿刺 / 隕晶墜落）
    this.spikes = [];
    this.spikePool = [];
    this.spikeGeo = (() => { const g = new THREE.ConeGeometry(0.42, 2.4, 5); g.translate(0, 1.2, 0); return g; })();
    this.spikeMats = {
      enemy: new THREE.MeshStandardMaterial({ color: 0x2a0a40, emissive: 0xc050ff, emissiveIntensity: 1.6, roughness: 0.2, transparent: true }),
      friendly: new THREE.MeshStandardMaterial({ color: 0x24083a, emissive: 0x9a50ff, emissiveIntensity: 1.8, roughness: 0.2, transparent: true }),
    };
  }
  /** 從地面刺出的紫晶尖柱（純視覺）；fall=true 時由上方墜落 */
  spike(x, z, { scale = 1, dur = 0.9, faction = 'enemy', fall = false } = {}) {
    let m = this.spikePool.pop();
    if (!m) { m = new THREE.Mesh(this.spikeGeo, this.spikeMats.enemy.clone()); m.frustumCulled = false; }
    const base = this.spikeMats[faction] || this.spikeMats.enemy;
    m.material.color.copy(base.color); m.material.emissive.copy(base.emissive); m.material.opacity = 1;
    m.position.set(x, fall ? 14 : 0, z);
    m.rotation.set((Math.random() - 0.5) * 0.4, Math.random() * 6, (Math.random() - 0.5) * 0.4);
    if (fall) m.rotation.x += Math.PI;
    m.scale.set(scale, fall ? scale : 0.01, scale);
    this.scene.add(m);
    this.spikes.push({ m, t: 0, dur, scale, fall });
  }
  after(t, fn) { this.timers.push({ t, fn }); }

  // ================================================================ 女主角
  /** 第五段：扇形幽冥斬擊波 */
  spawnWave(p, w, atk) {
    const dx = Math.sin(p.yaw), dz = Math.cos(p.yaw);
    const fx = this.ctx.slashes.spawn({ x: p.pos.x + dx * 1.2, y: 0.9, z: p.pos.z + dz * 1.2, yaw: p.yaw, radius: w.width / 2, arc: 120, color: p.weaponColor, duration: w.life, vx: dx * w.speed, vz: dz * w.speed });
    void fx;
    this.waves.push({ x: p.pos.x, z: p.pos.z, dx, dz, speed: w.speed, life: w.life, r: w.width / 2, dmg: atk * w.mult, hit: new Set(), src: p });
    this.ctx.audio.play('wave');
  }
  /** 蓄力：死亡漩渦 */
  startVortex(p, k) {
    const ctx = this.ctx;
    const c = ctx.data.skills.charge;
    const st = p.stats;
    const r = c.radiusMin + (c.radiusMax - c.radiusMin) * k;
    const mult = st.chargePct * (1 + k * 0.6);
    ctx.audio.play('vortex');
    ctx.magic.circle({ x: p.pos.x, z: p.pos.z, radius: r, duration: c.ticks * c.tickInterval + 0.6, spin: 5, follow: p.pos });
    for (let i = 0; i < c.ticks; i++) {
      this.after(i * c.tickInterval, () => {
        const cx = p.pos.x, cz = p.pos.z;
        // 吸引
        const list = ctx.combat.enemiesIn(cx, cz, r, []);
        for (const u of list) {
          const dx = cx - u.pos.x, dz = cz - u.pos.z, d = Math.hypot(dx, dz) || 1;
          if (d > 1.2) { const res = u.isBoss ? 0.1 : 1; u.vel.x += (dx / d) * c.pull * res; u.vel.z += (dz / d) * c.pull * res; }
          ctx.combat.damage(u, st.atk * c.tickMult * mult, { source: p, crit: st.crit, critDmg: st.critDmg, stagger: true });
        }
        ctx.slashes.spawn({ x: cx, y: 0.6 + (i % 3) * 0.4, z: cz, yaw: i * 2.1, radius: r * 0.85, arc: 200, color: p.weaponColor, duration: 0.25, flip: i % 2 === 1 });
        ctx.particles.emit({ x: cx, y: 0.8, z: cz, count: 18, radius: r, inward: 9, up: 1.2, color: 0x9a50ff, size: 0.45, life: 0.5, drag: 0.5 });
        if (list.length) { ctx.audio.play('hit', { count: 1, soft: true }); ctx.combat.hitStop(0.025); }
      });
    }
    this.after(c.ticks * c.tickInterval + 0.05, () => {
      const cx = p.pos.x, cz = p.pos.z;
      ctx.combat.area(cx, cz, r + 0.8, st.atk * c.explodeMult * mult, { source: p, crit: st.crit, critDmg: st.critDmg, knock: c.explodeKnock, lift: c.explodeLift, stagger: true, fromPlayer: true });
      ctx.slashes.spawn({ x: cx, y: 0.3, z: cz, radius: r * 0.5, ring: true, grow: r * 0.9, color: 0xd070ff, duration: 0.5 });
      ctx.slashes.spawn({ x: cx, y: 1.2, z: cz, radius: r, arc: 360, color: p.weaponColor, duration: 0.35 });
      ctx.particles.emit({ x: cx, y: 1, z: cz, count: 80, radius: 1, speed: 14, up: 3, color: 0xc070ff, size: 0.5, life: 0.6 });
      ctx.cameraCtl.shake(0.7);
      ctx.combat.hitStop(0.09);
      ctx.audio.play('explode');
    });
  }
  /** L：亡者之握 */
  tryGrip() {
    const ctx = this.ctx;
    const p = ctx.player;
    const g = ctx.data.skills.grip;
    if (p.gripCd > 0) { ctx.hud.toast(`亡者之握冷卻中（${p.gripCd.toFixed(1)} 秒）`, 'warn'); return; }
    if (p.mp < g.mpCost) { ctx.hud.toast('魔力不足', 'warn'); return; }
    let tx = p.pos.x + Math.sin(p.yaw) * 6, tz = p.pos.z + Math.cos(p.yaw) * 6;
    const mg = ctx.mouseGround;
    if (mg && performance.now() / 1000 - ctx.input.lastMouseMove < 4) {
      const dx = mg.x - p.pos.x, dz = mg.z - p.pos.z, d = Math.hypot(dx, dz);
      const k = d > g.range ? g.range / d : 1;
      tx = p.pos.x + dx * k; tz = p.pos.z + dz * k;
    }
    p.mp -= g.mpCost;
    p.gripCd = g.cooldown;
    p.yaw = Math.atan2(tx - p.pos.x, tz - p.pos.z);
    p.cast('summon', 0.45, () => {
      const st = p.stats;
      const dur = g.duration + st.gripTime;
      ctx.magic.circle({ x: tx, z: tz, radius: g.radius, duration: dur, spin: 0.6 });
      ctx.magic.gripHands(tx, tz, g.radius, dur);
      ctx.audio.play('grip');
      this.zones.push({ kind: 'grip', x: tx, z: tz, r: g.radius, t: 0, dur, tick: 0, interval: g.tickInterval, dmg: st.atk * g.tickMult * st.magicPct, src: p, targetFaction: 'enemy' });
    }, false);
  }
  /** I：死神降臨 */
  tryUltimate() {
    const ctx = this.ctx;
    const p = ctx.player;
    const u = ctx.data.skills.ultimate;
    if (p.energy < u.energyMax) { ctx.hud.toast('無雙能量不足', 'warn'); return; }
    if (ctx.school && ctx.school.ultimate()) return; // 寶石流派的無雙技
    p.energy = 0;
    p.setState('ultimate');
    p.lockT = u.duration;
    p.invulnT = u.duration + 0.3;
    this.ultimateActive = true;
    const reaper = ctx.magic.getReaper();
    reaper.visible = true;
    reaper.userData.t = 0;
    ctx.cameraCtl.setExtra(7);
    ctx.cameraCtl.shake(0.8);
    ctx.audio.play('ultimate');
    ctx.hud.banner('死神降臨', 'ultimate');
    ctx.magic.circle({ x: p.pos.x, z: p.pos.z, radius: u.radius, duration: u.duration + 0.4, color: 'purple', spin: 0.8, fadeIn: 0.4 });
    ctx.magic.circle({ x: p.pos.x, z: p.pos.z, radius: u.radius * 0.55, y: 0.08, duration: u.duration + 0.4, color: 'gold', spin: -1.4, fadeIn: 0.6 });
    // 強化並治療召喚魔物
    for (const s of ctx.summons) if (s.alive && !s.dying) {
      s.buffT = u.summonBuffTime;
      s.hp = Math.min(s.maxHp, s.hp + s.maxHp * u.summonHeal);
      ctx.particles.emit({ x: s.pos.x, y: 1, z: s.pos.z, count: 16, radius: 0.6, up: 3, speed: 1, color: 0xd090ff, size: 0.4, life: 1 });
    }
    const st = p.stats;
    for (let i = 0; i < u.slashes; i++) {
      this.after(0.6 + i * 0.52, () => {
        const yaw = Math.random() * Math.PI * 2;
        const cx = p.pos.x, cz = p.pos.z;
        ctx.combat.area(cx, cz, u.radius, st.atk * u.mult * st.magicPct, { source: p, crit: st.crit, critDmg: st.critDmg, knock: 6, lift: i === u.slashes - 1 ? 8 : 3, stagger: true, fromPlayer: true });
        ctx.slashes.spawn({ x: cx, y: 1.5 + i * 0.4, z: cz, yaw, radius: u.radius, arc: 200, color: i % 2 ? 0xd060ff : 0x8a50ff, duration: 0.42, flip: i % 2 === 0, tilt: (Math.random() - 0.5) * 0.4 });
        ctx.slashes.spawn({ x: cx, y: 0.3, z: cz, radius: 3, ring: true, grow: u.radius, color: 0xb070ff, duration: 0.5 });
        for (let k = 0; k < 4; k++) ctx.particles.emit({ x: cx + (Math.random() - 0.5) * u.radius * 1.4, y: 1, z: cz + (Math.random() - 0.5) * u.radius * 1.4, count: 14, speed: 6, up: 3, color: 0xb060ff, size: 0.5, life: 0.7 });
        ctx.cameraCtl.shake(0.6);
        ctx.combat.hitStop(0.06);
        ctx.audio.play('ultSlash');
        reaper.userData.swing = 0;
      });
    }
    this.after(u.duration, () => {
      this.ultimateActive = false;
      ctx.cameraCtl.setExtra(ctx.battle.bossActive ? (ctx.battle.boss?.cameraExtra || 5) : 0);
    });
  }

  // ================================================================ 魔物技能
  enemySkill(u, tg, d) { return this._unitSkill(u, tg, d, 'friendly'); }
  summonSkill(u, tg, d) { return this._unitSkill(u, tg, d, 'enemy'); }

  _unitSkill(u, tg, d, targetFaction) {
    const skills = u.data.skills;
    if (!skills || !skills.length) return false;
    // 召喚魔物：主技能永遠可用，其餘技能在魔物升級後解鎖
    const avail = u.faction === 'friendly' && !u.skillUnlocked ? 1 : skills.length;
    const idx = u.skillIdx % avail;
    const s = skills[idx];
    if (s.id === 'shadowBolt') { u.skillIdx++; return false; }
    const ok = this._cast(u, s, tg, d, targetFaction);
    if (ok) {
      u.skillIdx++;
      u.skillCd = s.cooldown * (u.faction === 'enemy' ? 1.3 : 1) * (0.8 + Math.random() * 0.4);
    } else u.skillCd = 0.6;
    return ok;
  }
  _begin(u, dur, anim, pending) {
    u.setState(u.faction === 'friendly' ? 'CastSkill' : 'skill');
    u.skillDur = dur;
    u.setAnim(anim);
    let t = 0;
    const fired = new Set();
    u.pending = (dt) => { t += dt; pending(t, fired); };
  }
  _hitArea(u, x, z, r, mult, targetFaction, extra = {}) {
    return this.ctx.combat.area(x, z, r, u.atk * mult, { source: u, targetFaction, ...extra });
  }
  _cast(u, s, tg, d, tf) {
    const ctx = this.ctx;
    const reach = u.data.attackRange + tg.radius + u.radius + 0.4;
    const fx = () => Math.sin(u.yaw), fz = () => Math.cos(u.yaw);
    const enemy = u.faction === 'enemy';
    const col = enemy ? 0xff4030 : 0xb060ff;
    switch (s.id) {
      case 'comboSlash': {
        if (d > reach) return false;
        this._begin(u, 1.0, 'skill', (t, f) => {
          for (const [i, at] of [0.35, 0.55, 0.78].entries()) if (t >= at && !f.has(i)) {
            f.add(i);
            const m = i === 2 ? s.mult : 0.7;
            this._hitArea(u, u.pos.x + fx() * 1.0, u.pos.z + fz() * 1.0, 1.4, m, tf, { knock: i === 2 ? 4 : 1, stagger: true });
            ctx.slashes.spawn({ x: u.pos.x, y: 1, z: u.pos.z, yaw: u.yaw, radius: 2, arc: 120, color: col, duration: 0.18, flip: i % 2 === 1 });
          }
        });
        return true;
      }
      case 'pounce': {
        if (d < 2.5 || d > 10) return false;
        const sx = u.pos.x, sz = u.pos.z, tx = tg.pos.x, tz = tg.pos.z;
        u.yaw = Math.atan2(tx - sx, tz - sz);
        this._begin(u, 0.65, 'skill', (t, f) => {
          const k = Math.min(1, t / 0.45);
          u.pos.x = sx + (tx - sx) * k * 0.92; u.pos.z = sz + (tz - sz) * k * 0.92;
          u.y = Math.sin(k * Math.PI) * 1.4;
          if (k >= 1 && !f.has(0)) {
            f.add(0); u.y = 0;
            this._hitArea(u, u.pos.x, u.pos.z, 1.8, s.mult, tf, { knock: 5, stagger: true });
            ctx.particles.emit({ x: u.pos.x, y: 0.3, z: u.pos.z, count: 12, speed: 4, up: 1, color: 0x8a7a6a, size: 0.6, life: 0.5 });
          }
        });
        return true;
      }
      case 'poisonCloud': {
        if (d > 5) return false;
        this._begin(u, 0.8, 'cast', (t, f) => {
          if (t > 0.45 && !f.has(0)) {
            f.add(0);
            this.zones.push({ kind: 'poison', x: tg.pos.x, z: tg.pos.z, r: 2.6, t: 0, dur: 4, tick: 0, interval: 0.5, dmg: u.atk * s.mult, src: u, targetFaction: tf });
            ctx.audio.play('poison');
          }
        });
        return true;
      }
      case 'curse': {
        if (d > 12) return false;
        this._begin(u, 1.0, 'cast', (t, f) => {
          if (t > 0.6 && !f.has(0)) {
            f.add(0);
            ctx.magic.circle({ x: tg.pos.x, z: tg.pos.z, radius: 3.5, duration: 5, color: enemy ? 'red' : 'purple', spin: 1.5 });
            this.zones.push({ kind: 'curse', x: tg.pos.x, z: tg.pos.z, r: 3.5, t: 0, dur: 5, tick: 0, interval: 0.5, dmg: u.atk * s.mult * 0.3, src: u, targetFaction: tf });
            ctx.audio.play('magic');
          }
        });
        return true;
      }
      case 'groundSlam': case 'quake': {
        if (d > reach + 1) return false;
        const r = s.id === 'quake' ? 5 : 4;
        const cx = u.pos.x + fx() * 1.5, cz = u.pos.z + fz() * 1.5;
        if (enemy) ctx.magic.telegraph({ x: cx, z: cz, radius: r, duration: 0.8 });
        this._begin(u, 1.2, 'skill', (t, f) => {
          if (t > 0.7 && !f.has(0)) {
            f.add(0);
            this._hitArea(u, cx, cz, r, s.mult, tf, { knock: 7, lift: 4, stagger: true, shake: 0.4 });
            ctx.slashes.spawn({ x: cx, y: 0.2, z: cz, radius: r * 0.5, ring: true, grow: r * 0.6, color: col, duration: 0.4 });
            ctx.particles.emit({ x: cx, y: 0.3, z: cz, count: 30, radius: r * 0.6, speed: 4, up: 3, color: 0x8a7a6a, size: 0.8, life: 0.7, gravity: 3 });
            ctx.audio.play('slam');
            if (!enemy) ctx.cameraCtl.shake(0.2);
          }
        });
        return true;
      }
      case 'fanSlash': {
        if (d > 5) return false;
        const yaw = u.yaw;
        if (enemy) ctx.magic.telegraph({ x: u.pos.x, z: u.pos.z, yaw, radius: 5, arcDeg: 120, duration: 0.6 });
        this._begin(u, 1.0, 'attack', (t, f) => {
          if (t > 0.55 && !f.has(0)) {
            f.add(0);
            this._hitArea(u, u.pos.x, u.pos.z, 5, s.mult, tf, { yaw, halfArc: 1.05, knock: 5, stagger: true });
            ctx.slashes.spawn({ x: u.pos.x, y: 1.4, z: u.pos.z, yaw, radius: 5, arc: 120, color: col, duration: 0.3 });
          }
        });
        return true;
      }
      case 'charge': {
        if (d < 3 || d > 11) return false;
        const sx = u.pos.x, sz = u.pos.z;
        const yaw = Math.atan2(tg.pos.x - sx, tg.pos.z - sz);
        u.yaw = yaw;
        const hit = new Set();
        this._begin(u, 0.9, 'walk', (t) => {
          if (t < 0.15) return;
          const k = Math.min(1, (t - 0.15) / 0.6);
          u.pos.x = sx + Math.sin(yaw) * 8 * k; u.pos.z = sz + Math.cos(yaw) * 8 * k;
          u.phase += 0.5;
          const list = tf === 'enemy' ? ctx.combat.enemiesIn(u.pos.x, u.pos.z, 1.8, _arr) : ctx.combat.friendliesIn(u.pos.x, u.pos.z, 1.8, _arr);
          for (const e of list) if (!hit.has(e)) { hit.add(e); ctx.combat.damage(e, u.atk * s.mult, { source: u, kx: Math.sin(yaw), kz: Math.cos(yaw), knock: 9, lift: 4, stagger: true }); }
          ctx.particles.emit({ x: u.pos.x, y: 0.3, z: u.pos.z, count: 2, speed: 2, up: 1, color: 0x8a7a6a, size: 0.7, life: 0.5 });
        });
        return true;
      }
      case 'taunt': {
        const list = tf === 'enemy' ? ctx.combat.enemiesIn(u.pos.x, u.pos.z, 8, []) : [];
        if (list.length < 3) return false;
        this._begin(u, 0.9, 'cast', (t, f) => {
          if (t > 0.3 && !f.has(0)) {
            f.add(0);
            for (const e of list) { e.tauntT = 4; e.tauntBy = u; }
            ctx.slashes.spawn({ x: u.pos.x, y: 0.3, z: u.pos.z, radius: 1, ring: true, grow: 7, color: 0xffa040, duration: 0.5 });
            ctx.audio.play('roar');
          }
        });
        return true;
      }
      case 'dive': case 'skyDive': {
        if (d > 12 || d < 2) return false;
        const tx = tg.pos.x, tz = tg.pos.z, sx = u.pos.x, sz = u.pos.z;
        const r = s.id === 'skyDive' ? 6 : 2.8;
        if (enemy) ctx.magic.telegraph({ x: tx, z: tz, radius: r, duration: 0.7 });
        this._begin(u, 1.0, 'skill', (t, f) => {
          const k = Math.min(1, t / 0.7);
          u.pos.x = sx + (tx - sx) * k; u.pos.z = sz + (tz - sz) * k;
          u.y = Math.sin(k * Math.PI) * 3 - k * u.fly;
          if (k >= 1 && !f.has(0)) {
            f.add(0); u.y = 0;
            this._hitArea(u, tx, tz, r, s.mult, tf, { knock: 7, lift: 4, stagger: true });
            ctx.slashes.spawn({ x: tx, y: 0.2, z: tz, radius: r * 0.5, ring: true, grow: r * 0.6, color: col, duration: 0.4 });
            ctx.audio.play('slam');
          }
        });
        return true;
      }
      case 'featherBlades': {
        if (d > 10) return false;
        this._begin(u, 0.8, 'cast', (t, f) => {
          if (t > 0.4 && !f.has(0)) {
            f.add(0);
            for (let i = 0; i < 10; i++) {
              const a = u.yaw + (i / 10) * Math.PI * 2;
              this.projectile(u, u.pos.x, 1.5 + u.fly, u.pos.z, Math.sin(a) * 14, Math.cos(a) * 14, u.atk * s.mult, null, 0.9);
            }
          }
        });
        return true;
      }
      case 'swordWave': case 'tailSweep': {
        if (d > 5) return false;
        this._begin(u, 0.9, 'attack', (t, f) => {
          if (t > 0.5 && !f.has(0)) {
            f.add(0);
            this._hitArea(u, u.pos.x, u.pos.z, 5, s.mult, tf, { knock: 6, stagger: true });
            ctx.slashes.spawn({ x: u.pos.x, y: 1.0, z: u.pos.z, yaw: u.yaw, radius: 5, arc: 360, color: col, duration: 0.35 });
          }
        });
        return true;
      }
      case 'toxicFlask': {
        if (d > 11 || d < 2) return false;
        const tx = tg.pos.x, tz = tg.pos.z;
        if (enemy) ctx.magic.telegraph({ x: tx, z: tz, radius: 2.4, duration: 1.1, color: 0x7dff3a });
        this._begin(u, 0.9, 'cast', (t, f) => {
          if (t > 0.45 && !f.has(0)) {
            f.add(0);
            const dx = tx - u.pos.x, dz = tz - u.pos.z, dd = Math.hypot(dx, dz) || 1, sp = 10;
            this.projectile(u, u.pos.x, 1.6 * u.scale + u.fly, u.pos.z, (dx / dd) * sp, (dz / dd) * sp, u.atk * 0.6, null, dd / sp, {
              onHit: (x, z) => this.poisonPool(u, x, z, 2.4, 4, u.atk * s.mult, tf),
            });
          }
        });
        return true;
      }
      case 'cursedBolts': {
        if (d > 13) return false;
        this._begin(u, 0.9, 'cast', (t, f) => {
          if (t > 0.45 && !f.has(0)) {
            f.add(0);
            const base = Math.atan2(tg.pos.x - u.pos.x, tg.pos.z - u.pos.z);
            for (let i = -2; i <= 2; i++) {
              const a = base + i * 0.22;
              this.projectile(u, u.pos.x, 1.8 * u.scale + u.fly, u.pos.z, Math.sin(a) * 12, Math.cos(a) * 12, u.atk * s.mult, i === 0 ? tg : null, 1.6);
            }
            ctx.audio.play('magic');
          }
        });
        return true;
      }
      case 'plagueRain': {
        if (d > 14) return false;
        const list = (tf === 'enemy' ? ctx.combat.enemiesIn(tg.pos.x, tg.pos.z, 8, []) : ctx.combat.friendliesIn(tg.pos.x, tg.pos.z, 8, [])).slice(0, 3);
        if (!list.includes(tg)) list.unshift(tg);
        const spots = list.slice(0, 3).map((e) => [e.pos.x, e.pos.z]);
        if (enemy) for (const [x, z] of spots) ctx.magic.telegraph({ x, z, radius: 2.6, duration: 1.2, color: 0x7dff3a });
        this._begin(u, 1.3, 'cast', (t, f) => {
          if (t > 1.15 && !f.has(0)) {
            f.add(0);
            for (const [x, z] of spots) {
              this._hitArea(u, x, z, 2.6, s.mult * 2, tf, { stagger: true });
              this.poisonPool(u, x, z, 2.6, 4.5, u.atk * s.mult * 0.5, tf);
            }
          }
          if (t < 1.15 && Math.random() < 0.6) for (const [x, z] of spots) ctx.particles.emit({ x, y: 7, z, count: 1, radius: 2.4, speed: 0.2, up: -9, color: 0x7dff3a, size: 0.4, life: 0.8, drag: 0 });
        });
        return true;
      }
      case 'blink': {
        if (d > 4) return false;
        const ox = u.pos.x, oz = u.pos.z;
        this._begin(u, 0.6, 'cast', (t, f) => {
          if (t > 0.3 && !f.has(0)) {
            f.add(0);
            this.poisonPool(u, ox, oz, 2.8, 4, u.atk * s.mult, tf);
            const a = Math.atan2(u.pos.x - tg.pos.x, u.pos.z - tg.pos.z) + (Math.random() - 0.5) * 1.2;
            u.pos.x += Math.sin(a) * 9; u.pos.z += Math.cos(a) * 9;
            ctx.collision.resolve(u.pos, u.radius);
            ctx.particles.emit({ x: u.pos.x, y: 1.2, z: u.pos.z, count: 30, radius: 1, speed: 3, up: 1.5, color: 0x6aff40, size: 0.9, life: 0.7 });
          }
        });
        return true;
      }
      case 'holySmite': {
        if (d > 16) return false;
        const col2 = enemy ? 0xffb040 : 0xc080ff;
        this._begin(u, 1.5, 'cast', (t, f) => {
          for (const [i, at] of [0.2, 0.6, 1.0].entries()) if (t >= at && !f.has(i)) {
            f.add(i);
            if (!tg.alive || tg.dying) continue;
            const x = tg.pos.x + (Math.random() - 0.5) * 1.2, z = tg.pos.z + (Math.random() - 0.5) * 1.2;
            if (enemy) ctx.magic.telegraph({ x, z, radius: 3, duration: 0.85, color: 0xffb040 });
            this.after(0.85, () => {
              this._hitArea(u, x, z, 3, s.mult, tf, { stagger: true, knock: 4, shake: 0.35 });
              ctx.magic.beam({ x, z, radius: 1.6, height: 18, duration: 0.7, color: col2 });
              ctx.slashes.spawn({ x, y: 0.2, z, radius: 1.2, ring: true, grow: 2.5, color: col2, duration: 0.4 });
              ctx.particles.emit({ x, y: 0.5, z, count: 30, radius: 1.5, speed: 4, up: 4, color: col2, size: 0.45, life: 0.7 });
              ctx.audio.play('smite');
            });
          }
        });
        return true;
      }
      // ============ 第五章：永夜皇城
      case 'piercingBolt': {
        if (d > 13) return false;
        const a = Math.atan2(tg.pos.x - u.pos.x, tg.pos.z - u.pos.z);
        const sx = Math.sin(a), sz = Math.cos(a), L = 15;
        u.yaw = a;
        if (enemy) for (let i = 1; i <= 7; i++) ctx.magic.telegraph({ x: u.pos.x + sx * i * 2.1, z: u.pos.z + sz * i * 2.1, radius: 0.95, duration: 0.8, color: 0xff3040 });
        const hit = new Set();
        this._begin(u, 1.2, 'attack', (t, f) => {
          if (t > 0.8 && !f.has(0)) {
            f.add(0);
            const col = enemy ? 0xff3040 : 0xc050ff;
            for (let i = 0; i <= 14; i++) {
              const x = u.pos.x + sx * i * (L / 14), z = u.pos.z + sz * i * (L / 14);
              const list = tf === 'enemy' ? ctx.combat.enemiesIn(x, z, 1.1, _arr) : ctx.combat.friendliesIn(x, z, 1.1, _arr);
              for (const e of list) if (!hit.has(e)) { hit.add(e); ctx.combat.damage(e, u.atk * s.mult, { source: u, kx: sx, kz: sz, knock: 4, stagger: true }); }
              if (i % 2 === 0) ctx.particles.emit({ x, y: 1.2, z, count: 2, speed: 0.5, up: 0.2, color: col, size: 0.35, life: 0.35 });
            }
            ctx.slashes.spawn({ x: u.pos.x + sx, y: 1.2, z: u.pos.z + sz, yaw: a, radius: 1.2, arc: 40, color: col, duration: 0.35, vx: sx * 40, vz: sz * 40 });
            ctx.audio.play('wave');
          }
        });
        return true;
      }
      case 'gazeBeam': {
        // 凝視之眼：鎖定後沿直線射出貫穿光束（黃綠色）
        if (d > 14) return false;
        const a = Math.atan2(tg.pos.x - u.pos.x, tg.pos.z - u.pos.z);
        const sx = Math.sin(a), sz = Math.cos(a), L = 16;
        u.yaw = a;
        const bc = enemy ? 0xd8ff40 : 0xc050ff;
        if (enemy) for (let i = 1; i <= 8; i++) ctx.magic.telegraph({ x: u.pos.x + sx * i * 2, z: u.pos.z + sz * i * 2, radius: 0.9, duration: 0.9, color: bc });
        const hit = new Set();
        this._begin(u, 1.3, 'cast', (t, f) => {
          if (t > 0.9 && !f.has(0)) {
            f.add(0);
            for (let i = 0; i <= 16; i++) {
              const x = u.pos.x + sx * i * (L / 16), z = u.pos.z + sz * i * (L / 16);
              const list = tf === 'enemy' ? ctx.combat.enemiesIn(x, z, 1.0, _arr) : ctx.combat.friendliesIn(x, z, 1.0, _arr);
              for (const e of list) if (!hit.has(e)) { hit.add(e); ctx.combat.damage(e, u.atk * s.mult, { source: u, kx: sx, kz: sz, knock: 3, stagger: true }); }
              ctx.particles.emit({ x, y: 1.4 + (u.fly || 0) * (1 - i / 16), z, count: 2, speed: 0.4, up: 0.2, color: bc, size: 0.45, life: 0.4 });
            }
            ctx.audio.play('wave');
          }
        });
        return true;
      }
      case 'whisper': {
        // 低語祭司：強化並治療周圍的混沌生物（每隻只會被強化一次）
        const allies = (tf === 'friendly' ? ctx.combat.enemiesIn(u.pos.x, u.pos.z, 9, []) : ctx.combat.friendliesIn(u.pos.x, u.pos.z, 9, [])).filter((e) => e !== u && !e.structure && !e.isBoss);
        if (!allies.length) return false;
        this._begin(u, 1.4, 'cast', (t, f) => {
          if (t > 0.3 && !f.has('fx')) { f.add('fx'); ctx.magic.circle({ x: u.pos.x, z: u.pos.z, radius: 9, duration: 1.2, color: 'red', spin: -2 }); }
          if (t > 1.0 && !f.has(0)) {
            f.add(0);
            for (const e of allies) {
              if (!e.alive || e.dying) continue;
              e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.2);
              if (!e.whispered) { e.whispered = true; e.atk = Math.round(e.atk * 1.15); e.speed *= 1.1; }
              ctx.particles.emit({ x: e.pos.x, y: 1.4, z: e.pos.z, count: 8, radius: 0.5, speed: 1, up: 2, color: 0x30ffc8, size: 0.35, life: 0.7 });
            }
            if (enemy) ctx.hud.toast('低語祭司強化了周圍的混沌生物', 'warn');
            ctx.audio.play('magic');
          }
        });
        return true;
      }
      case 'tentacleLash': {
        // 深淵觸手：捲住遠處目標並拖到身邊
        if (d < 3 || d > 11) return false;
        const tx = tg.pos.x, tz = tg.pos.z;
        u.yaw = Math.atan2(tx - u.pos.x, tz - u.pos.z);
        ctx.magic.telegraph({ x: tx, z: tz, radius: 1.8, duration: 0.8, color: 0x30ffc8 });
        this._begin(u, 1.3, 'skill', (t, f) => {
          if (t > 0.8 && !f.has(0)) {
            f.add(0);
            const list = tf === 'enemy' ? ctx.combat.enemiesIn(tx, tz, 1.8, _arr) : ctx.combat.friendliesIn(tx, tz, 1.8, _arr);
            for (const e of list) {
              const dx = u.pos.x - e.pos.x, dz = u.pos.z - e.pos.z, dd = Math.hypot(dx, dz) || 1;
              ctx.combat.damage(e, u.atk * s.mult, { source: u, stagger: true });
              if (e.vel) { e.vel.x += (dx / dd) * Math.min(14, dd * 2.2); e.vel.z += (dz / dd) * Math.min(14, dd * 2.2); }
            }
            for (let i = 0; i <= 8; i++) { const k = i / 8; ctx.particles.emit({ x: u.pos.x + (tx - u.pos.x) * k, y: 1 + Math.sin(k * Math.PI) * 1.5, z: u.pos.z + (tz - u.pos.z) * k, count: 2, speed: 0.3, up: 0.2, color: 0x30ffc8, size: 0.4, life: 0.4 }); }
            ctx.audio.play('heavySwing');
          }
        });
        return true;
      }
      case 'missileVolley': {
        // 收割無人機：標記目標周圍數點，一輪微型飛彈從空中落下
        if (d > 13) return false;
        const pts = [];
        for (let i = 0; i < 4; i++) { const a = Math.random() * Math.PI * 2, rr = i === 0 ? 0 : 1.5 + Math.random() * 2; pts.push([tg.pos.x + Math.cos(a) * rr, tg.pos.z + Math.sin(a) * rr]); }
        const mc = enemy ? 0xff3a5a : 0x38d8ff;
        for (const [x, z] of pts) ctx.magic.telegraph({ x, z, radius: 1.6, duration: 1.0, color: mc });
        this._begin(u, 1.1, 'cast', (t, f) => {
          pts.forEach(([x, z], i) => {
            const at = 0.75 + i * 0.08;
            if (t > at - 0.3 && !f.has('m' + i)) { f.add('m' + i); ctx.particles.emit({ x, y: 7, z, count: 6, speed: 0.5, up: -14, color: 0xffb060, size: 0.35, life: 0.35, drag: 0 }); }
            if (t > at && !f.has(i)) {
              f.add(i);
              this._hitArea(u, x, z, 1.6, s.mult, tf, { knock: 3, stagger: true });
              ctx.particles.emit({ x, y: 0.4, z, count: 18, radius: 0.6, speed: 5, up: 3, color: 0xff8030, size: 0.45, life: 0.45, colorJitter: 0.2 });
              ctx.slashes.spawn({ x, y: 0.2, z, radius: 0.5, ring: true, grow: 1.2, color: mc, duration: 0.3 });
            }
          });
          if (t > 0.8 && !f.has('snd')) { f.add('snd'); ctx.audio.play('explode'); }
        });
        return true;
      }
      case 'empPulse': {
        // 重裝執行者：向外擴散的電磁脈衝
        if (d > 6) return false;
        const cx = u.pos.x, cz = u.pos.z, r = 6;
        const ec = enemy ? 0xff3a5a : 0x38d8ff;
        if (enemy) ctx.magic.telegraph({ x: cx, z: cz, radius: r, duration: 1.0, color: ec });
        this._begin(u, 1.3, 'cast', (t, f) => {
          if (t < 0.9 && Math.random() < 0.5) ctx.particles.emit({ x: cx, y: 1.6, z: cz, count: 2, radius: 1.2, inward: 3, up: 0.3, color: ec, size: 0.3, life: 0.4, drag: 0 });
          if (t > 0.95 && !f.has(0)) {
            f.add(0);
            this._hitArea(u, cx, cz, r, s.mult, tf, { knock: 8, stagger: true, shake: 0.3 });
            ctx.slashes.spawn({ x: cx, y: 0.5, z: cz, radius: 1, ring: true, grow: r, color: ec, duration: 0.45 });
            ctx.slashes.spawn({ x: cx, y: 1.5, z: cz, radius: 1, ring: true, grow: r * 0.8, color: 0xffffff, duration: 0.3 });
            ctx.audio.play('wave');
          }
        });
        return true;
      }
      case 'phaseStrike': {
        // 相位刺客：化為殘影瞬移到目標身後斬擊
        if (d < 2.5 || d > 12) return false;
        const pc = enemy ? 0xff3a5a : 0x38d8ff;
        if (enemy) ctx.magic.telegraph({ x: tg.pos.x, z: tg.pos.z, radius: 2.4, duration: 0.6, color: pc });
        this._begin(u, 0.95, 'attack', (t, f) => {
          if (t > 0.3 && !f.has('tp')) {
            f.add('tp');
            ctx.particles.emit({ x: u.pos.x, y: 1.1, z: u.pos.z, count: 20, radius: 0.5, speed: 1, up: 1, color: pc, size: 0.4, life: 0.4 });
            const a = Math.atan2(tg.pos.x - u.pos.x, tg.pos.z - u.pos.z);
            u.pos.x = tg.pos.x + Math.sin(a) * 1.4; u.pos.z = tg.pos.z + Math.cos(a) * 1.4;
            ctx.collision.resolve(u.pos, u.radius);
            u.yaw = a + Math.PI;
            ctx.particles.emit({ x: u.pos.x, y: 1.1, z: u.pos.z, count: 20, radius: 0.5, speed: 2, up: 1, color: pc, size: 0.4, life: 0.4 });
          }
          if (t > 0.55 && !f.has(0)) {
            f.add(0);
            this._hitArea(u, u.pos.x + Math.sin(u.yaw) * 0.8, u.pos.z + Math.cos(u.yaw) * 0.8, 2.2, s.mult, tf, { knock: 4, stagger: true });
            ctx.slashes.spawn({ x: u.pos.x, y: 1.1, z: u.pos.z, yaw: u.yaw, radius: 2.2, arc: 160, color: pc, duration: 0.22 });
            ctx.slashes.spawn({ x: u.pos.x, y: 1.3, z: u.pos.z, yaw: u.yaw, radius: 2.0, arc: 140, color: 0xffffff, duration: 0.18, flip: true });
            ctx.audio.play('heavySwing');
          }
        });
        return true;
      }
      case 'selfDestruct': {
        // 自爆蛛雷：核心過載後爆炸（自身毀滅）
        if (d > 2.6) return false;
        const r = 3.4;
        const ec = enemy ? 0xff6a20 : 0x38d8ff;
        if (enemy) ctx.magic.telegraph({ x: u.pos.x, z: u.pos.z, radius: r, duration: 0.75, color: 0xff3a5a });
        u.superArmor = true;
        this._begin(u, 0.85, 'skill', (t, f) => {
          u.flash = Math.sin(t * 40) > 0 ? 0.6 : 0;
          if (t > 0.75 && !f.has(0)) {
            f.add(0);
            const cx = u.pos.x, cz = u.pos.z;
            this._hitArea(u, cx, cz, r, s.mult, tf, { knock: 7, lift: 3, stagger: true, shake: 0.25 });
            ctx.particles.emit({ x: cx, y: 0.6, z: cz, count: 40, radius: 0.6, speed: 7, up: 4, color: ec, size: 0.5, life: 0.5, colorJitter: 0.2 });
            ctx.particles.emit({ x: cx, y: 0.6, z: cz, count: 14, radius: 0.8, speed: 2, up: 2, color: 0x2a2c34, size: 1.0, size1: 2, life: 0.9 });
            ctx.slashes.spawn({ x: cx, y: 0.3, z: cz, radius: 0.6, ring: true, grow: r, color: ec, duration: 0.35 });
            ctx.audio.play('explode');
            u.superArmor = false;
            ctx.combat.damage(u, u.hp + 99999, { source: u, noNumber: true });
          }
        });
        return true;
      }
      case 'shieldCharge': {
        if (d < 3 || d > 10) return false;
        const sx = u.pos.x, sz = u.pos.z;
        const yaw = Math.atan2(tg.pos.x - sx, tg.pos.z - sz);
        u.yaw = yaw;
        const D = 7.5;
        if (enemy) for (let i = 1; i <= 4; i++) ctx.magic.telegraph({ x: sx + Math.sin(yaw) * i * 2, z: sz + Math.cos(yaw) * i * 2, radius: 1.5, duration: 0.6, color: 0xff4050 });
        const hit = new Set();
        this._begin(u, 1.15, 'walk', (t) => {
          if (t < 0.6) return;
          const k = Math.min(1, (t - 0.6) / 0.45);
          u.pos.x = sx + Math.sin(yaw) * D * k; u.pos.z = sz + Math.cos(yaw) * D * k;
          u.phase += 0.6;
          const list = tf === 'enemy' ? ctx.combat.enemiesIn(u.pos.x, u.pos.z, 1.7, _arr) : ctx.combat.friendliesIn(u.pos.x, u.pos.z, 1.7, _arr);
          for (const e of list) if (!hit.has(e)) { hit.add(e); ctx.combat.damage(e, u.atk * s.mult, { source: u, kx: Math.sin(yaw), kz: Math.cos(yaw), knock: 8, stagger: true }); ctx.audio.play('hit', { count: 1 }); }
          ctx.particles.emit({ x: u.pos.x, y: 0.3, z: u.pos.z, count: 2, speed: 2, up: 1, color: 0x7a6a7a, size: 0.6, life: 0.5 });
        });
        return true;
      }
      case 'royalCleave': {
        if (d > reach + 2.5) return false;
        const col = enemy ? 0xff2040 : 0xc050ff;
        const R = 4.6 * (u.scale / 2);
        this._begin(u, 1.6, 'attack', (t, f) => {
          [0.35, 0.8, 1.25].forEach((at, i) => {
            if (t >= at - 0.35 && !f.has('t' + i)) {
              f.add('t' + i);
              if (tg.alive) u.yaw = Math.atan2(tg.pos.x - u.pos.x, tg.pos.z - u.pos.z);
              if (enemy) ctx.magic.telegraph({ x: u.pos.x, z: u.pos.z, yaw: u.yaw, radius: R + 1, arcDeg: 120, duration: 0.35, color: col });
            }
            if (t >= at && !f.has(i)) {
              f.add(i);
              this._hitArea(u, u.pos.x, u.pos.z, R + 1, s.mult, tf, { yaw: u.yaw, halfArc: 1.05, knock: i === 2 ? 8 : 3, stagger: true });
              ctx.slashes.spawn({ x: u.pos.x, y: 1.4, z: u.pos.z, yaw: u.yaw, radius: R + 1, arc: 130, color: col, duration: 0.28, flip: i === 1 });
              ctx.audio.play('heavySwing');
            }
          });
        });
        return true;
      }
      case 'crimsonJudgment': {
        if (d > 18) return false;
        const n = u.isBoss ? (u.enraged ? 8 : 6) : 3;
        const col = enemy ? 0xff2040 : 0xc050ff;
        const spots = [[tg.pos.x, tg.pos.z]];
        for (let i = 1; i < n; i++) { const a = Math.random() * Math.PI * 2, r = 3 + Math.random() * 6; spots.push([tg.pos.x + Math.sin(a) * r, tg.pos.z + Math.cos(a) * r]); }
        if (enemy) for (const [x, z] of spots) ctx.magic.telegraph({ x, z, radius: 2.6, duration: 1.2, color: col });
        this._begin(u, 1.3, 'cast', (t, f) => {
          if (t > 1.2 && !f.has(0)) {
            f.add(0);
            for (const [x, z] of spots) {
              this._hitArea(u, x, z, 2.6, s.mult, tf, { stagger: true, knock: 4, shake: 0.2 });
              ctx.magic.beam({ x, z, radius: 1.4, height: 22, duration: 0.8, color: col });
              ctx.particles.emit({ x, y: 0.5, z, count: 22, radius: 1.3, speed: 4, up: 4, color: col, size: 0.45, life: 0.7 });
            }
            ctx.audio.play('smite');
          }
        });
        return true;
      }
      case 'imperialCharge': {
        if (d < 5 || d > 20) return false;
        const sx = u.pos.x, sz = u.pos.z;
        const yaw = Math.atan2(tg.pos.x - sx, tg.pos.z - sz);
        const D = Math.min(18, d + 3);
        u.yaw = yaw;
        const col = enemy ? 0xff2040 : 0xc050ff;
        if (enemy) for (let i = 1; i * 2.2 <= D; i++) ctx.magic.telegraph({ x: sx + Math.sin(yaw) * i * 2.2, z: sz + Math.cos(yaw) * i * 2.2, radius: 2.0, duration: 0.95, color: col });
        const hit = new Set();
        this._begin(u, 1.6, 'skill', (t, f) => {
          if (t < 0.95) return;
          const k = Math.min(1, (t - 0.95) / 0.35);
          u.pos.x = sx + Math.sin(yaw) * D * k; u.pos.z = sz + Math.cos(yaw) * D * k;
          const list = tf === 'enemy' ? ctx.combat.enemiesIn(u.pos.x, u.pos.z, 2.2, _arr) : ctx.combat.friendliesIn(u.pos.x, u.pos.z, 2.2, _arr);
          for (const e of list) if (!hit.has(e)) { hit.add(e); ctx.combat.damage(e, u.atk * s.mult, { source: u, kx: Math.sin(yaw), kz: Math.cos(yaw), knock: 10, lift: 5, stagger: true }); }
          ctx.particles.emit({ x: u.pos.x, y: 1, z: u.pos.z, count: 3, speed: 2, up: 1, color: col, size: 0.6, life: 0.5 });
          if (k >= 1 && !f.has(0)) {
            f.add(0);
            this._hitArea(u, u.pos.x, u.pos.z, 4.2, s.mult * 0.6, tf, { knock: 7, stagger: true, shake: 0.5 });
            ctx.slashes.spawn({ x: u.pos.x, y: 0.3, z: u.pos.z, radius: 1, ring: true, grow: 4, color: col, duration: 0.4 });
            ctx.audio.play('slam');
          }
        });
        return true;
      }
      case 'eternalNight': {
        const list = tf === 'enemy' ? ctx.combat.enemiesIn(u.pos.x, u.pos.z, 9, []) : ctx.combat.friendliesIn(u.pos.x, u.pos.z, 9, []);
        if (list.length < 2) return false;
        const col = enemy ? 0xff2040 : 0x9a50ff;
        this._begin(u, 1.2, 'cast', (t, f) => {
          if (t > 0.5 && !f.has(0)) {
            f.add(0);
            ctx.magic.circle({ x: u.pos.x, z: u.pos.z, radius: 9, duration: 3, color: enemy ? 'red' : 'purple', spin: 1 });
            for (const e of list) { ctx.combat.damage(e, u.atk * s.mult, { source: u, stagger: true }); e.slowT = Math.max(e.slowT || 0, 3); }
            ctx.slashes.spawn({ x: u.pos.x, y: 0.4, z: u.pos.z, radius: 1, ring: true, grow: 9, color: col, duration: 0.6 });
            ctx.audio.play('ritual');
          }
        });
        return true;
      }
      case 'magmaBurst': {
        if (d > reach + 1.0) return false;
        const cx = u.pos.x + fx() * 1.4, cz = u.pos.z + fz() * 1.4;
        if (enemy) ctx.magic.telegraph({ x: cx, z: cz, radius: 2.4, duration: 0.6, color: 0xff6a20 });
        this._begin(u, 1.05, 'attack', (t, f) => {
          if (t > 0.6 && !f.has(0)) {
            f.add(0);
            this._hitArea(u, cx, cz, 2.4, s.mult, tf, { knock: 4, stagger: true });
            this.firePool(u, cx, cz, 2.1, 3.5, u.atk * 0.25, tf);
            ctx.slashes.spawn({ x: cx, y: 0.2, z: cz, radius: 0.8, ring: true, grow: 1.8, color: enemy ? 0xff6a20 : 0xb060ff, duration: 0.35 });
            ctx.particles.emit({ x: cx, y: 0.3, z: cz, count: 26, radius: 1, speed: 5, up: 4, color: enemy ? 0xff7020 : 0xb060ff, size: 0.45, life: 0.6, gravity: 6 });
            ctx.audio.play('slam');
          }
        });
        return true;
      }
      case 'crystalSpikes': {
        if (d > 10) return false;
        const a = Math.atan2(tg.pos.x - u.pos.x, tg.pos.z - u.pos.z);
        const sx = Math.sin(a), sz = Math.cos(a);
        const pts = [];
        for (let i = 0; i < 6; i++) pts.push([u.pos.x + sx * (1.6 + i * 1.7), u.pos.z + sz * (1.6 + i * 1.7)]);
        if (enemy) for (const [x, z] of pts) ctx.magic.telegraph({ x, z, radius: 1.3, duration: 0.75, color: 0xc050ff });
        u.yaw = a;
        this._begin(u, 1.3, 'cast', (t, f) => {
          pts.forEach(([x, z], i) => {
            if (t > 0.75 + i * 0.07 && !f.has(i)) {
              f.add(i);
              this._hitArea(u, x, z, 1.3, s.mult, tf, { lift: 5, knock: 2, stagger: true });
              this.spike(x, z, { scale: 0.7 + Math.random() * 0.35, faction: u.faction });
              ctx.particles.emit({ x, y: 0.4, z, count: 8, radius: 0.6, speed: 4, up: 4, color: 0xc070ff, size: 0.3, life: 0.5, gravity: 8 });
              if (i === 0) ctx.audio.play('crystal');
            }
          });
        });
        return true;
      }
      case 'crystalRain': {
        if (d > 16) return false;
        const n = u.isBoss ? 6 : 3;
        const spots = [[tg.pos.x, tg.pos.z]];
        for (let i = 1; i < n; i++) { const a = Math.random() * Math.PI * 2, r = 3 + Math.random() * 5; spots.push([tg.pos.x + Math.sin(a) * r, tg.pos.z + Math.cos(a) * r]); }
        if (enemy) for (const [x, z] of spots) ctx.magic.telegraph({ x, z, radius: 2.4, duration: 1.15, color: 0xc050ff });
        ctx.cameraCtl.shake(0.25);
        this._begin(u, 1.2, 'cast', (t, f) => {
          if (t < 1.0 && Math.random() < 0.5) for (const [x, z] of spots) ctx.particles.emit({ x, y: 12, z, count: 1, radius: 1.5, speed: 0.2, up: -6, color: 0xb060ff, size: 0.25, life: 1.2, drag: 0 });
          if (t > 0.9 && !f.has(0)) {
            f.add(0);
            for (const [x, z] of spots) this.spike(x, z, { scale: 1.1, dur: 1.4, faction: u.faction, fall: true });
          }
          if (t > 1.12 && !f.has(1)) {
            f.add(1);
            for (const [x, z] of spots) {
              this._hitArea(u, x, z, 2.4, s.mult, tf, { stagger: true, knock: 5, shake: 0.2 });
              ctx.particles.emit({ x, y: 0.5, z, count: 22, radius: 1.2, speed: 6, up: 4, color: 0xc070ff, size: 0.4, life: 0.7, gravity: 9 });
              ctx.slashes.spawn({ x, y: 0.2, z, radius: 1, ring: true, grow: 2, color: 0xb050ff, duration: 0.35 });
            }
            ctx.audio.play('crystal'); ctx.audio.play('slam');
          }
        });
        return true;
      }
      case 'breath': {
        if (d > 10) return false;
        const yaw = u.yaw;
        this._begin(u, 1.8, 'cast', (t, f) => {
          const step = Math.floor((t - 0.3) / 0.25);
          if (t > 0.3 && step < 6 && !f.has(step)) {
            f.add(step);
            this._hitArea(u, u.pos.x, u.pos.z, 10, s.mult, tf, { yaw, halfArc: 0.5 });
          }
          if (t > 0.3 && t < 1.8) {
            const a = yaw + (Math.random() - 0.5) * 0.8;
            ctx.particles.emit({ x: u.pos.x + Math.sin(yaw) * 2, y: u.fly + 2, z: u.pos.z + Math.cos(yaw) * 2, count: 3, speed: 0.5, up: -1, dir: [Math.sin(a) * 12, -2, Math.cos(a) * 12], color: col, size: 0.9, size1: 1.8, life: 0.7, drag: 0.3 });
          }
        });
        return true;
      }
    }
    return false;
  }
  /** 暗影魔彈（巫妖普攻） */
  shadowBolt(u, tg) {
    const dx = tg.pos.x - u.pos.x, dz = tg.pos.z - u.pos.z, d = Math.hypot(dx, dz) || 1;
    const sp = 11;
    this.projectile(u, u.pos.x + (dx / d) * 0.5, 1.8 * u.scale + u.fly, u.pos.z + (dz / d) * 0.5, (dx / d) * sp, (dz / d) * sp, u.atk, tg, 2.0);
    this.ctx.audio.play('magic', { soft: true });
  }
  projectile(src, x, y, z, vx, vz, dmg, target, life, opts = {}) {
    let m = this.projPool.pop();
    if (!m) { m = new THREE.Mesh(this.projGeo); m.frustumCulled = false; }
    const color = opts.color || (src.data && src.data.projColor) || null;
    if (color) {
      if (!this.projMats[color]) this.projMats[color] = new THREE.MeshBasicMaterial({ color });
      m.material = this.projMats[color];
    } else m.material = this.projMats[src.faction === 'enemy' ? 'enemy' : 'friendly'];
    m.position.set(x, y, z);
    this.scene.add(m);
    this.projectiles.push({ m, x, y, z, vx, vz, dmg, target, life, src, faction: src.faction, color: color ? new THREE.Color(color).getHex() : null, onHit: opts.onHit });
  }
  /** 在指定位置建立毒池（敵我通用） */
  poisonPool(src, x, z, r, dur, dmg, targetFaction, kind = 'poison') {
    this.zones.push({ kind, x, z, r, t: 0, dur, tick: 0.3, interval: 0.5, dmg, src, targetFaction });
    const fire = kind === 'fire';
    const col = fire ? (src && src.faction === 'friendly' ? 0xb060ff : 0xff6a20) : 0x7dff3a;
    this.ctx.particles.emit({ x, y: 0.4, z, count: 24, radius: r * 0.8, speed: 2, up: fire ? 3 : 2, color: col, size: 0.6, life: 0.7 });
    if (!fire) this.ctx.audio.play('poison');
  }
  /** 燃燒的熔岩／冥火地面 */
  firePool(src, x, z, r, dur, dmg, targetFaction) { this.poisonPool(src, x, z, r, dur, dmg, targetFaction, 'fire'); }

  update(dt) {
    const ctx = this.ctx;
    // 計時事件
    for (let i = this.timers.length - 1; i >= 0; i--) {
      const t = this.timers[i];
      t.t -= dt;
      if (t.t <= 0) { this.timers.splice(i, 1); t.fn(); }
    }
    // 斬擊波
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i];
      w.life -= dt;
      w.x += w.dx * w.speed * dt; w.z += w.dz * w.speed * dt;
      const list = ctx.combat.enemiesIn(w.x, w.z, w.r, _arr);
      for (const u of list) if (!w.hit.has(u)) {
        w.hit.add(u);
        ctx.combat.damage(u, w.dmg, { source: w.src, crit: w.src.stats.crit, critDmg: w.src.stats.critDmg, kx: w.dx, kz: w.dz, knock: 9, lift: 4, stagger: true });
      }
      ctx.particles.emit({ x: w.x, y: 0.8, z: w.z, count: 3, radius: w.r * 0.7, speed: 1, up: 1, color: 0xb070ff, size: 0.4, life: 0.4 });
      if (w.life <= 0) this.waves.splice(i, 1);
    }
    // 投射物
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      if (p.target && p.target.alive && !p.target.dying) { // 輕度追蹤
        const dx = p.target.pos.x - p.x, dz = p.target.pos.z - p.z, d = Math.hypot(dx, dz) || 1;
        const sp = Math.hypot(p.vx, p.vz);
        p.vx += ((dx / d) * sp - p.vx) * Math.min(1, dt * 3);
        p.vz += ((dz / d) * sp - p.vz) * Math.min(1, dt * 3);
        p.y += ((1.1 + (p.target.fly || 0)) - p.y) * Math.min(1, dt * 2);
      }
      p.x += p.vx * dt; p.z += p.vz * dt;
      p.m.position.set(p.x, p.y, p.z);
      ctx.particles.emit({ x: p.x, y: p.y, z: p.z, count: 1, speed: 0.3, up: 0, color: p.color ?? (p.faction === 'enemy' ? 0xff3020 : 0xb060ff), size: 0.5, life: 0.3 });
      let hit = false;
      if (p.faction === 'enemy') {
        const pl = ctx.player;
        if (pl.alive && (pl.pos.x - p.x) ** 2 + (pl.pos.z - p.z) ** 2 < 0.8) { ctx.combat.damagePlayer(p.dmg, p.src, {}); hit = true; }
        else {
          const list = ctx.combat.friendliesIn(p.x, p.z, 0.5, _arr);
          if (list.length) { ctx.combat.damage(list[0], p.dmg, { source: p.src }); hit = true; }
        }
      } else {
        const list = ctx.combat.enemiesIn(p.x, p.z, 0.5, _arr);
        if (list.length) { ctx.combat.damage(list[0], p.dmg, { source: p.src, stagger: true, knock: 1.5, kx: p.vx / 11, kz: p.vz / 11 }); hit = true; }
      }
      if ((hit || p.life <= 0) && p.onHit) p.onHit(p.x, p.z);
      if (hit || p.life <= 0) {
        if (hit) ctx.particles.emit({ x: p.x, y: p.y, z: p.z, count: 10, speed: 4, up: 1, color: p.faction === 'enemy' ? 0xff4030 : 0xc080ff, size: 0.35, life: 0.35 });
        this.scene.remove(p.m);
        this.projPool.push(p.m);
        this.projectiles.splice(i, 1);
      }
    }
    // 持續區域
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      z.t += dt;
      z.tick -= dt;
      if (z.kind === 'poison' && Math.random() < dt * 25) ctx.particles.emit({ x: z.x, y: 0.3, z: z.z, count: 1, radius: z.r, speed: 0.3, up: 0.6, color: 0x60d040, size: 1.0, size1: 1.6, life: 1.2, drag: 1 });
      if (z.kind === 'fire' && Math.random() < dt * 30) {
        const fr = z.src && z.src.faction === 'friendly';
        ctx.particles.emit({ x: z.x, y: 0.2, z: z.z, count: 1, radius: z.r * 0.9, speed: 0.4, up: 2.2, color: fr ? 0x9a40ff : (Math.random() < 0.5 ? 0xff5010 : 0xffa030), size: 0.7, size1: 0.2, life: 0.8, drag: 0.5 });
      }
      if (z.tick <= 0) {
        z.tick = z.interval;
        const list = z.targetFaction === 'enemy' ? ctx.combat.enemiesIn(z.x, z.z, z.r, []) : ctx.combat.friendliesIn(z.x, z.z, z.r, []);
        for (const u of list) {
          if (z.kind === 'grip') {
            if (u.isBoss) u.slowT = Math.max(u.slowT, 0.7);
            else u.rootT = Math.max(u.rootT, 0.7);
            u.gripT = 0.7;
            ctx.combat.damage(u, z.dmg, { source: z.src, fromPlayer: true });
          } else if (z.kind === 'poison' || z.kind === 'fire') {
            ctx.combat.damage(u, z.dmg, { source: z.src });
          } else if (z.kind === 'curse') {
            u.curseT = 0.8;
          }
        }
        if (z.targetFaction === 'friendly' && z.kind !== 'curse') {
          const pl = ctx.player;
          if ((pl.pos.x - z.x) ** 2 + (pl.pos.z - z.z) ** 2 < z.r * z.r) ctx.combat.damagePlayer(z.dmg, z.src, {});
        }
      }
      if (z.t >= z.dur) this.zones.splice(i, 1);
    }
    // 紫晶尖柱
    for (let i = this.spikes.length - 1; i >= 0; i--) {
      const sp = this.spikes[i];
      sp.t += dt;
      const k = sp.t / sp.dur;
      if (sp.fall) {
        const f = Math.min(1, sp.t / 0.22);
        sp.m.position.y = 14 * (1 - f) + 2.4 * sp.scale * f;
        if (f >= 1) { sp.fall = false; sp.t = 0.1; sp.m.rotation.x -= Math.PI; sp.m.position.y = 0; }
      } else {
        const grow = Math.min(1, sp.t / 0.12);
        sp.m.scale.y = sp.scale * (0.05 + grow * 0.95) * (k > 0.7 ? 1 - (k - 0.7) / 0.3 * 0.6 : 1);
        sp.m.material.opacity = k > 0.7 ? Math.max(0, 1 - (k - 0.7) / 0.3) : 1;
      }
      if (!sp.fall && sp.t >= sp.dur) { this.scene.remove(sp.m); this.spikePool.push(sp.m); this.spikes.splice(i, 1); }
    }
    // 死神幻影
    const reaper = ctx.magic.reaper;
    if (reaper && reaper.visible) {
      const ud = reaper.userData;
      ud.t += dt;
      const dur = ctx.data.skills.ultimate.duration;
      const p = ctx.player;
      const a = ud.t < 0.5 ? ud.t / 0.5 : ud.t > dur - 0.4 ? Math.max(0, (dur - ud.t) / 0.4) : 1;
      reaper.position.set(p.pos.x - Math.sin(p.yaw) * 3.2, 0.5 + Math.sin(ud.t * 2) * 0.2, p.pos.z - Math.cos(p.yaw) * 3.2);
      reaper.rotation.y = p.yaw;
      reaper.scale.setScalar(1.25 + a * 0.35);
      ud.mats[0].opacity = a * 0.38; ud.mats[1].opacity = a * 0.6; ud.mats[2].opacity = a;
      ud.swing = (ud.swing ?? 1) + dt * 3;
      const sw = Math.min(1, ud.swing);
      ud.arm.rotation.set(-1.4 + Math.sin(sw * Math.PI) * 0.5, 0, -0.5 + sw * 2.0);
      if (ud.t >= dur) reaper.visible = false;
    }
    // 無雙時環境變暗
    const target = Math.max(this.ultimateActive ? 1 : 0, (this.ctx.battle && this.ctx.battle.nightDark) || 0);
    this.darken += (target - this.darken) * Math.min(1, dt * 4);
  }
  clear() {
    this.timers.length = 0;
    for (const p of this.projectiles) { this.scene.remove(p.m); this.projPool.push(p.m); }
    this.projectiles.length = 0;
    this.zones.length = 0;
    for (const sp of this.spikes) { this.scene.remove(sp.m); this.spikePool.push(sp.m); }
    this.spikes.length = 0;
    this.waves.length = 0;
    this.ultimateActive = false;
  }
}
