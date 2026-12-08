// 道具系統：生命藥水（補血）、亡魂聖杯（補充召喚術）。敵人掉落 → 自動拾取至隨身袋 → 按 1 / 2 使用
import * as THREE from 'three';
import { G, T, merge, skullGeo } from '../models/geo.js';

let GEO = null;
function geos() {
  if (GEO) return GEO;
  GEO = {
    flask: G.lathe([[0.0, 0], [0.2, 0.02], [0.26, 0.18], [0.24, 0.34], [0.1, 0.46], [0.08, 0.62], [0.0, 0.62]], 14),
    liquid: T(G.sphere(0.21, 12, 10, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.65), [0, 0.22, 0]),
    cork: T(G.cyl(0.075, 0.065, 0.1, 8), [0, 0.66, 0]),
    cup: G.lathe([[0.0, 0], [0.22, 0.0], [0.22, 0.05], [0.06, 0.1], [0.05, 0.32], [0.12, 0.36], [0.26, 0.5], [0.3, 0.68], [0.26, 0.68], [0.22, 0.52], [0.0, 0.46]], 16),
    gem: T(G.oct(0.09), [0, 0.42, 0.23]),
    skull: T(skullGeo(0.55), [0, 0.18, 0.08]),
    soul: T(G.sphere(0.16, 10, 8), [0, 0.74, 0]),
    ring: new THREE.RingGeometry(0.45, 0.62, 28).rotateX(-Math.PI / 2),
  };
  return GEO;
}

export class ItemSystem {
  constructor(ctx, scene) {
    this.ctx = ctx;
    this.scene = scene;
    this.cfg = ctx.data.skills.items;
    this.items = [];
    this.useCd = 0;
    // 每場戰鬥開始時的隨身袋
    this.pouch = {};
    for (const id of ['healthPotion', 'soulChalice']) this.pouch[id] = this.cfg[id].startCount;
    const g = geos();
    const glass = (c) => new THREE.MeshStandardMaterial({ color: c, transparent: true, opacity: 0.45, roughness: 0.1, metalness: 0.2, depthWrite: false });
    const glow = (c, i = 2.2) => new THREE.MeshStandardMaterial({ color: 0x100008, emissive: c, emissiveIntensity: i });
    this.mats = {
      healthPotion: { glass: glass(0xffd0d0), liquid: glow(0xff2a3a), cork: new THREE.MeshStandardMaterial({ color: 0x6a4a2a, roughness: 0.9 }), ring: new THREE.MeshBasicMaterial({ color: 0xff3a4a, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }) },
      soulChalice: { gold: new THREE.MeshStandardMaterial({ color: 0xc8a040, metalness: 0.85, roughness: 0.3 }), gem: glow(0xb060ff, 2.6), bone: new THREE.MeshStandardMaterial({ color: 0xe8e0cc, roughness: 0.6 }), soul: glow(0xc080ff, 2.4), ring: new THREE.MeshBasicMaterial({ color: 0xb060ff, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }) },
    };
    void g;
  }
  _model(type, gem) {
    const g = geos();
    const m = this.mats[type];
    const grp = new THREE.Group();
    const body = new THREE.Group();
    if (type === 'gem') {
      // 寶石：發光八面體＋品質色外環
      const info = this.ctx.data.gems.types[gem.type];
      const qc = this.ctx.data.gems.qualities[gem.q].color;
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.32 + gem.q * 0.04), new THREE.MeshStandardMaterial({ color: 0x100008, emissive: info.color, emissiveIntensity: 2.4 + gem.q * 0.3, roughness: 0.1, metalness: 0.3 }));
      core.scale.set(1, 1.4, 1);
      body.add(core);
      body.position.y = 0.6;
      grp.add(body);
      const ring = new THREE.Mesh(g.ring, new THREE.MeshBasicMaterial({ color: qc, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
      ring.scale.setScalar(1.3);
      ring.position.y = 0.04;
      grp.add(ring);
      const light = new THREE.PointLight(info.color, 6, 6, 1.5);
      light.position.y = 1;
      grp.add(light);
      grp.userData = { body, ring };
      return grp;
    }
    if (type === 'healthPotion') {
      body.add(new THREE.Mesh(g.liquid, m.liquid), new THREE.Mesh(g.flask, m.glass), new THREE.Mesh(g.cork, m.cork));
    } else {
      body.add(new THREE.Mesh(g.cup, m.gold), new THREE.Mesh(g.gem, m.gem), new THREE.Mesh(g.skull, m.bone), new THREE.Mesh(g.soul, m.soul));
    }
    body.scale.setScalar(1.25);
    grp.add(body);
    const ring = new THREE.Mesh(g.ring, m.ring);
    ring.position.y = 0.04;
    grp.add(ring);
    grp.userData = { body, ring };
    return grp;
  }
  drop(type, x, z) {
    const grp = this._model(type);
    grp.position.set(x, 0, z);
    this.scene.add(grp);
    // 拋出後落地
    const a = Math.random() * Math.PI * 2;
    this.items.push({ type, x, z, y: 1.2, vy: 4, vx: Math.cos(a) * 1.5, vz: Math.sin(a) * 1.5, t: 0, grp });
    const c = new THREE.Color(this.cfg[type].color).getHex();
    this.ctx.particles.emit({ x, y: 1, z, count: 14, speed: 3, up: 2, color: c, size: 0.35, life: 0.6 });
  }
  /** 永夜模式：依階級擲出一顆寶石；direct=true 直接放入背包，否則掉落在地上 */
  rollGem(nm, direct, x = 0, z = 0) {
    const gd = this.ctx.data.gems;
    const types = Object.keys(gd.types);
    const type = types[Math.floor(Math.random() * types.length)];
    let r = Math.random(), q = 0;
    const w = nm.gemWeights;
    for (let i = 0; i < w.length; i++) { if (r < w[i]) { q = i; break; } r -= w[i]; q = i; }
    while (q > 0 && !w[q]) q--;
    const gem = { type, q };
    if (direct) { this._giveGem(gem); return gem; }
    this.dropGem(gem, x, z);
    return gem;
  }
  dropGem(gem, x, z) {
    const grp = this._model('gem', gem);
    grp.position.set(x, 0, z);
    this.scene.add(grp);
    const a = Math.random() * Math.PI * 2;
    this.items.push({ type: 'gem', gem, x, z, y: 1.5, vy: 6, vx: Math.cos(a) * 1.2, vz: Math.sin(a) * 1.2, t: 0, grp });
    const c = this.ctx.data.gems.types[gem.type].color;
    this.ctx.particles.emit({ x, y: 1.5, z, count: 30, speed: 5, up: 3, color: new THREE.Color(c).getHex(), size: 0.4, life: 0.8 });
    this.ctx.magic.beam({ x, z, radius: 0.7, height: 7, duration: 1.4, color: new THREE.Color(c).getHex() });
  }
  _giveGem(gem) {
    const ctx = this.ctx;
    ctx.progression.addGem(gem.type, gem.q);
    ctx.battle.gemsGained.push(gem);
    const info = ctx.data.gems.types[gem.type];
    ctx.hud.notify(`獲得 ${ctx.progression.gemLabel(gem)}（${info.schoolName}）`, 'loot', info.color);
    ctx.audio.play('crystal');
  }
  /** 敵人死亡時判定掉落 */
  rollDrop(u) {
    const p = this.ctx.player;
    const nm = this.ctx.nightmare;
    if (nm && (u.isBoss || (u.isElite && Math.random() < this.ctx.data.gems.nightmare.eliteGemChance))) this.rollGem(nm, false, u.pos.x, u.pos.z + 1.5);
    const hc = this.cfg.healthPotion, sc = this.cfg.soulChalice;
    if (u.isBoss) { this.drop('healthPotion', u.pos.x + 1, u.pos.z); this.drop('soulChalice', u.pos.x - 1, u.pos.z); return; }
    if (u.isElite) { this.drop(Math.random() < 0.5 ? 'healthPotion' : 'soulChalice', u.pos.x, u.pos.z); return; }
    const low = p.hp < p.maxHp * 0.35 ? hc.lowHpDropMult : 1;
    if (Math.random() < hc.dropChance * low) this.drop('healthPotion', u.pos.x, u.pos.z);
    else if (Math.random() < sc.dropChance) this.drop('soulChalice', u.pos.x, u.pos.z);
  }
  /** 使用道具（1 = 生命藥水、2 = 亡魂聖杯） */
  use(type) {
    const ctx = this.ctx;
    const p = ctx.player;
    const cfg = this.cfg[type];
    if (!p.alive || ctx.battle.ended) return false;
    if (this.useCd > 0) return false;
    if (!this.pouch[type]) { ctx.hud.toast(`沒有${cfg.name}`, 'warn'); return false; }
    if (type === 'healthPotion') {
      if (p.hp >= p.maxHp) { ctx.hud.toast('生命已滿', 'warn'); return false; }
      const heal = Math.round(p.maxHp * cfg.heal);
      p.hp = Math.min(p.maxHp, p.hp + heal);
      ctx.hud.damageNumber(p.pos.x, 2.2, p.pos.z, `+${heal}`, 'heal');
      ctx.particles.emit({ x: p.pos.x, y: 0.3, z: p.pos.z, count: 40, radius: 0.8, speed: 1, up: 3.5, color: 0xff4a5a, size: 0.4, life: 1 });
      ctx.magic.beam({ x: p.pos.x, z: p.pos.z, radius: 0.9, height: 5, duration: 0.8, color: 0xff4050, follow: p.pos });
      ctx.audio.play('potion');
    } else {
      // 補充召喚術：魔力、冷卻、治療、免費補齊軍團
      p.mp = Math.min(p.maxMp, p.mp + p.maxMp * cfg.mpRestore);
      for (const k of Object.keys(ctx.summon.cooldowns)) ctx.summon.cooldowns[k] = 0;
      let healed = 0;
      for (const s of ctx.summons) if (s.alive && !s.dying) {
        s.hp = Math.min(s.maxHp, s.hp + s.maxHp * cfg.summonHeal);
        healed++;
        ctx.particles.emit({ x: s.pos.x, y: 0.5, z: s.pos.z, count: 14, radius: 0.5, up: 3, speed: 0.6, color: 0xc080ff, size: 0.35, life: 0.9 });
      }
      const made = ctx.summon.summonLoadoutFree();
      ctx.magic.circle({ x: p.pos.x, z: p.pos.z, radius: 4, duration: 1.4, spin: 2.5 });
      ctx.particles.emit({ x: p.pos.x, y: 1, z: p.pos.z, count: 50, radius: 1, speed: 4, up: 3, color: 0xb060ff, size: 0.45, life: 0.9 });
      ctx.hud.toast(`亡魂聖杯：魔力恢復、召喚冷卻清除${made ? `、補齊亡靈 ×${made}` : ''}${healed ? `、治療軍團 ×${healed}` : ''}`, 'army');
      ctx.audio.play('chalice');
    }
    this.pouch[type]--;
    this.useCd = this.cfg.useCooldown;
    return true;
  }
  update(dt) {
    const ctx = this.ctx;
    const p = ctx.player;
    this.useCd -= dt;
    const mr2 = this.cfg.magnetRadius ** 2, pr2 = this.cfg.pickupRadius ** 2;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.t += dt;
      // 拋物落地
      if (it.y > 0 || it.vy > 0) {
        it.vy -= 16 * dt;
        it.y = Math.max(0, it.y + it.vy * dt);
        it.x += it.vx * dt; it.z += it.vz * dt;
        if (it.y === 0) { it.vy = 0; it.vx = 0; it.vz = 0; }
      }
      const isGem = it.type === 'gem';
      const full = !isGem && this.pouch[it.type] >= this.cfg[it.type].carryMax;
      const dx = p.pos.x - it.x, dz = p.pos.z - it.z, d2 = dx * dx + dz * dz;
      // 磁吸（袋子已滿時不吸）
      if (p.alive && !full && (d2 < mr2 || (isGem && it.t > 1.5)) && it.y === 0) {
        const d = Math.sqrt(d2) || 1;
        const sp = 9 * dt;
        it.x += (dx / d) * Math.min(sp, d); it.z += (dz / d) * Math.min(sp, d);
      }
      if (p.alive && isGem && d2 < pr2) { this._giveGem(it.gem); this._remove(i); continue; }
      if (p.alive && !full && d2 < pr2) {
        this.pouch[it.type]++;
        const cfg = this.cfg[it.type];
        ctx.hud.notify(`拾取 ${cfg.name}（${this.pouch[it.type]}/${cfg.carryMax}）按 ${cfg.key} 使用`, 'loot', cfg.color);
        ctx.audio.play('pickup');
        this._remove(i);
        continue;
      }
      const b = it.grp.userData;
      it.grp.position.set(it.x, it.y, it.z);
      b.body.position.y = 0.35 + Math.sin(it.t * 3) * 0.12;
      b.body.rotation.y += dt * 1.8;
      b.ring.scale.setScalar(1 + Math.sin(it.t * 5) * 0.12);
      if (isGem) { b.body.position.y = 0.7 + Math.sin(it.t * 3) * 0.15; continue; } // 寶石不會消失
      if (Math.random() < dt * 4) ctx.particles.emit({ x: it.x, y: 0.5, z: it.z, count: 1, radius: 0.3, up: 1.2, speed: 0.2, color: new THREE.Color(this.cfg[it.type].color).getHex(), size: 0.25, life: 0.8 });
      // 消失前閃爍
      const left = this.cfg.lifetime - it.t;
      if (left < 5) it.grp.visible = Math.floor(it.t * 6) % 2 === 0;
      if (left <= 0) this._remove(i);
    }
  }
  _remove(i) {
    this.scene.remove(this.items[i].grp);
    this.items.splice(i, 1);
  }
  /** 關卡結束時自動收下地上的寶石 */
  collectGems() {
    for (let i = this.items.length - 1; i >= 0; i--) if (this.items[i].type === 'gem') { this._giveGem(this.items[i].gem); this._remove(i); }
  }
  clear() {
    for (const it of this.items) this.scene.remove(it.grp);
    this.items.length = 0;
  }
}
