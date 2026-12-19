// 第十章：警戒等級＋下載據點
// 警戒：監視器的掃描光錐照到女主角時上升；開始下載也會提高警戒。
//   低（0～33）正常 → 中（34～66）援軍增加 → 高（67+）全面封鎖：防火牆門關閉，必須擊破防火牆節點才會重新開啟。
// 下載據點：女主角或亡靈站在範圍內才會累積進度；範圍內有敵人時暫停。
import * as THREE from 'three';
import { Unit } from '../entities/Unit.js';
import { GothicBuildingFactory } from '../models/GothicBuildingFactory.js';

const LV_NAME = ['低', '中', '高'];

export class AlertSystem {
  constructor(ctx, scene) {
    this.ctx = ctx;
    this.scene = scene;
    const w = ctx.world || {};
    this.cameras = w.cameras || [];
    this.gates = w.gates || [];
    this.value = 0;
    this.level = 0;
    this.peak = 0;
    this.lockdown = false;
    this.nodes = [];
    this.t = 0;
    this.seen = false;
    ctx.collision.gates = this.gates;
    for (const g of this.gates) { g.on = false; if (g.mesh) g.mesh.visible = false; }
  }
  levelOf(v) { return v >= 67 ? 2 : v >= 34 ? 1 : 0; }
  densityMult() { return [1, 1.3, 1.5][this.level]; }
  add(v) {
    if (this.lockdown || this.ctx.battle.ended) return;
    this.value = Math.min(100, Math.max(0, this.value + v));
    this._check();
  }
  _check() {
    const ctx = this.ctx;
    const lv = this.levelOf(this.value);
    if (lv === this.level) return;
    const up = lv > this.level;
    this.level = lv;
    this.peak = Math.max(this.peak, lv);
    if (lv === 2) this._lockdown();
    else if (up) {
      ctx.hud.banner('警戒等級：中', 'event');
      ctx.hud.toast('警戒上升：援軍增加', 'warn');
      ctx.audio.play('eventHorn');
    }
  }
  _lockdown() {
    const ctx = this.ctx;
    this.lockdown = true;
    this.value = 100;
    for (const g of this.gates) { g.on = true; if (g.mesh) g.mesh.visible = true; }
    ctx.hud.banner('警戒等級：高・全面封鎖', 'boss');
    ctx.hud.say('諾亞（通訊）', '防火牆封鎖了所有通道！把附近的防火牆節點打掉，門就會重新打開！', 4.5);
    ctx.audio.play('roar', { big: true });
    ctx.cameraCtl.shake(0.4);
    // 在女主角附近生成兩座防火牆節點
    const p = ctx.player.pos, b = ctx.collision.bounds, w = ctx.world;
    const spots = [];
    for (let tries = 0; tries < 30 && spots.length < 2; tries++) {
      const a = Math.random() * Math.PI * 2, r = 7 + Math.random() * 5;
      const x = Math.max(b.minX + 3, Math.min(b.maxX - 3, p.x + Math.cos(a) * r));
      const z = Math.max(b.minZ + 3, Math.min(b.maxZ - 3, p.z + Math.sin(a) * r));
      if (w && w.isBlocked && w.isBlocked(x, z)) continue;
      if (w && w.roomOf && w.roomOf(x, z) !== w.roomOf(p.x, p.z)) continue;
      if (spots.some((s) => Math.hypot(s[0] - x, s[1] - z) < 6)) continue;
      spots.push([x, z]);
    }
    while (spots.length < 2) spots.push([p.x + (spots.length ? -6 : 6), p.z]);
    for (const [x, z] of spots) this._makeNode(x, z);
  }
  _makeNode(x, z) {
    const ctx = this.ctx;
    const g = GothicBuildingFactory.firewallNode();
    g.position.set(x, 0, z);
    this.scene.add(g);
    const u = new Unit();
    let hp = 600;
    if (ctx.nightmare) hp = Math.round(hp * Math.max(1, ctx.nightmare.hp * ctx.data.gems.nightmare.portalHpScale));
    u.init('firewall', { name: '防火牆節點', model: null, radius: 1.2, scale: 1, hp, atk: 0, speed: 0 }, 'enemy', { x, z });
    u.structure = true; u.state = 'idle'; u.stateT = 1; u.superArmor = true; u.group = g;
    u.onDestroyed = () => this._nodeDown(u);
    this.nodes.push(u);
    ctx.structures.push(u);
    ctx.magic.circle({ x, z, radius: 3, duration: 1.2, color: 'red', spin: 2 });
  }
  _nodeDown(u) {
    const ctx = this.ctx;
    this.scene.remove(u.group);
    ctx.particles.emit({ x: u.pos.x, y: 1.8, z: u.pos.z, count: 50, speed: 7, up: 3, color: 0xff3a5a, size: 0.5, life: 0.7 });
    ctx.slashes.spawn({ x: u.pos.x, y: 0.3, z: u.pos.z, radius: 1, ring: true, grow: 5, color: 0xff3a5a, duration: 0.5 });
    ctx.audio.play('explode');
    ctx.progression.addExp(40);
    this.nodes = this.nodes.filter((n) => n !== u);
    if (this.nodes.length) { ctx.hud.toast(`防火牆節點已摧毀（剩 ${this.nodes.length}）`, 'good'); return; }
    this.lockdown = false;
    this.value = 45;
    this.level = 1;
    for (const g of this.gates) { g.on = false; if (g.mesh) g.mesh.visible = false; }
    ctx.hud.banner('封鎖解除', 'good');
    ctx.hud.toast('通道重新開啟（警戒降為：中）', 'good');
  }
  update(dt) {
    const ctx = this.ctx;
    this.t += dt;
    if (!ctx.spawn.event) { ctx.hud.setAlert(this.value, this.level, this.lockdown, false); return; } // 開場期間不偵測
    const p = ctx.player;
    let seen = false;
    for (const c of this.cameras) {
      c.cur = c.yaw + Math.sin(this.t * (c.speed || 0.5) + (c.ph || 0)) * (c.sweep ?? 0.6);
      if (c.head) c.head.rotation.y = c.cur;
      if (c.cone) c.cone.rotation.y = c.cur;
      let hit = false;
      if (p.alive && !this.lockdown) {
        const dx = p.pos.x - c.x, dz = p.pos.z - c.z, d = Math.hypot(dx, dz);
        if (d < c.range) {
          let da = Math.atan2(dx, dz) - c.cur;
          da = Math.atan2(Math.sin(da), Math.cos(da));
          if (Math.abs(da) < c.fov / 2) hit = true;
        }
      }
      if (c.coneMat) {
        c.coneMat.color.setHex(this.lockdown ? 0xff2040 : hit ? 0xffd040 : 0xff5050);
        c.coneMat.opacity = this.lockdown ? 0.05 : hit ? 0.32 + Math.sin(this.t * 20) * 0.08 : 0.13;
      }
      if (hit) seen = true;
    }
    if (seen && !this.seen) ctx.hud.toast('被監視器發現了！', 'warn');
    this.seen = seen;
    if (!this.lockdown) {
      if (seen) this.add(11 * dt);
      else { this.value = Math.max(0, this.value - 2.5 * dt); this.level = this.levelOf(this.value); }
    }
    // 防火牆門與節點的動畫
    for (const g of this.gates) if (g.on && g.mesh) g.mesh.children.forEach((m, i) => { if (m.material && m.material.opacity !== undefined) m.material.opacity = 0.35 + Math.sin(this.t * 12 + i) * 0.15; });
    for (const n of this.nodes) { const s = n.group.userData.shield; if (s) { s.rotation.y += dt * 1.5; } }
    ctx.hud.setAlert(this.value, this.level, this.lockdown, seen);
  }
  dispose() {
    this.ctx.collision.gates = [];
  }
}
export { LV_NAME };

/** 下載據點：地上的進度環 */
export class CaptureZone {
  constructor(ctx, scene, x, z, r, time, name) {
    this.ctx = ctx; this.scene = scene;
    this.x = x; this.z = z; this.r = r; this.time = time; this.name = name;
    this.progress = 0; this.contested = false; this.occupied = false;
    this.group = new THREE.Group();
    this.base = new THREE.Mesh(new THREE.RingGeometry(r - 0.25, r, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x40e8ff, transparent: true, opacity: 0.35, depthWrite: false }));
    this.disc = new THREE.Mesh(new THREE.CircleGeometry(r, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x40e8ff, transparent: true, opacity: 0.06, depthWrite: false }));
    this.arcMat = new THREE.MeshBasicMaterial({ color: 0x9ff0ff, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
    this.arc = null;
    this.group.add(this.base, this.disc);
    this.group.position.set(x, 0.05, z);
    scene.add(this.group);
    this._lastP = -1;
  }
  update(dt) {
    const ctx = this.ctx;
    const r2 = this.r * this.r;
    const inR = (u) => (u.pos.x - this.x) ** 2 + (u.pos.z - this.z) ** 2 < r2;
    let occ = ctx.player.alive && inR(ctx.player);
    if (!occ) for (const s of ctx.summons) if (s.alive && !s.dying && inR(s)) { occ = true; break; }
    let con = false;
    for (const e of ctx.enemies) if (e.alive && !e.dying && !e.structure && inR(e)) { con = true; break; }
    this.occupied = occ; this.contested = con;
    if (occ && !con) this.progress = Math.min(1, this.progress + dt / this.time);
    const col = con ? 0xff5050 : occ ? 0x9ff0ff : 0x40e8ff;
    this.base.material.color.setHex(col);
    this.disc.material.color.setHex(col);
    this.disc.material.opacity = occ && !con ? 0.1 + Math.sin(ctx.time * 6) * 0.03 : 0.05;
    this.arcMat.color.setHex(con ? 0xff8080 : 0x9ff0ff);
    const pp = Math.floor(this.progress * 100);
    if (pp !== this._lastP) {
      this._lastP = pp;
      if (this.arc) { this.group.remove(this.arc); this.arc.geometry.dispose(); }
      if (this.progress > 0.005) {
        this.arc = new THREE.Mesh(new THREE.RingGeometry(this.r - 0.9, this.r - 0.35, 64, 1, Math.PI / 2, -this.progress * Math.PI * 2).rotateX(-Math.PI / 2), this.arcMat);
        this.arc.position.y = 0.01;
        this.group.add(this.arc);
      } else this.arc = null;
    }
    if (occ && !con && Math.random() < dt * 14) {
      const a = Math.random() * Math.PI * 2;
      ctx.particles.emit({ x: this.x + Math.cos(a) * this.r, y: 0.2, z: this.z + Math.sin(a) * this.r, count: 1, speed: 0, up: 0, dir: [-Math.cos(a) * this.r * 0.9, 2.5, -Math.sin(a) * this.r * 0.9], color: 0x9ff0ff, size: 0.2, life: 1, drag: 0 });
    }
    return this.progress >= 1;
  }
  dispose() {
    this.scene.remove(this.group);
    if (this.arc) this.arc.geometry.dispose();
  }
}
