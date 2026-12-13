// 骸骨掉落（依稀有度光效）與戰利品（骨晶）
import * as THREE from 'three';
import { G, T, merge, boneSeg, skullGeo } from '../models/geo.js';

const PILE_GEO = merge([
  T(skullGeo(0.9), [0, 0.12, 0], [-0.3, 0.4, 0]),
  T(boneSeg(0.45, 0.04), [0.25, 0.05, 0.1], [0, 0.3, Math.PI / 2]),
  T(boneSeg(0.4, 0.035), [-0.2, 0.05, -0.15], [0, -0.8, Math.PI / 2]),
  T(boneSeg(0.35, 0.035), [0.05, 0.06, -0.3], [0, 1.2, Math.PI / 2]),
  T(G.torus(0.14, 0.02, 4, 10, Math.PI * 1.3), [-0.15, 0.06, 0.25], [Math.PI / 2, 0, 0]),
]);
const RING_GEO = new THREE.RingGeometry(0.55, 0.75, 32).rotateX(-Math.PI / 2);
const BEAM_GEO = new THREE.CylinderGeometry(0.18, 0.32, 1, 12, 1, true).translate(0, 0.5, 0);

export class LootSystem {
  constructor(ctx, scene) {
    this.ctx = ctx;
    this.scene = scene;
    this.piles = [];
    this.mats = {};
    this.crystalsGained = 0;
    this.bonesGained = 0;
    this._crystalNotify = 0;
  }
  _mats(rarity) {
    if (this.mats[rarity]) return this.mats[rarity];
    const color = new THREE.Color(this.ctx.data.monsters.rarities[rarity].color);
    this.mats[rarity] = {
      bone: new THREE.MeshStandardMaterial({ color: 0xd8d0bc, emissive: color, emissiveIntensity: rarity === 'common' ? 0.12 : 0.45, roughness: 0.6 }),
      ring: new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }),
      beam: new THREE.ShaderMaterial({
        vertexShader: 'varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
        fragmentShader: 'uniform vec3 c; uniform float a; varying vec2 vUv; void main(){ float f=(1.0-vUv.y); gl_FragColor=vec4(c*0.9, f*f*f*0.38*a);}',
        uniforms: { c: { value: color }, a: { value: 1 } },
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      }),
      color,
    };
    return this.mats[rarity];
  }
  /** 魔物死亡時判定骸骨掉落 */
  rollBone(u) {
    const ctx = this.ctx;
    const prof = ctx.progression.profile;
    const owned = !!prof.collection[u.type];
    let chance = u.data.boneDropRate;
    if (u.isElite) chance = Math.max(chance, 0.75);
    // 首次遭遇的魔物：提高首次骸骨掉落機率（場上沒有同種骸骨時必定掉落）
    if (!owned && !this.piles.some((p) => p.type === u.type)) chance = 1;
    else if (!owned) chance = Math.max(chance, 0.4);
    // Boss 首次擊殺必定掉落專屬骸骨
    if (u.isBoss) chance = 1;
    // 需要收伏才能推進的事件（如開場）：場上沒有骸骨時必定掉落，避免關卡卡住
    const ev = ctx.spawn && ctx.spawn.event;
    if (ev && ev.complete && ev.complete.captures && !this.piles.length && !ctx.capture.rituals.length) chance = 1;
    // 混沌生物與幻影沒有靈魂：不會留下可收伏的骸骨
    if (!u.data.soulless && !u.data.noBones && !u.phantom && Math.random() < chance) this.drop(u.type, u.pos.x, u.pos.z, u.isBoss);
    // 骨晶（鍛造材料）
    const cr = u.isBoss ? 120 : u.isElite ? 12 : 1 + (Math.random() < 0.35 ? 1 : 0);
    this.crystalsGained += cr;
    prof.boneCrystals += cr;
    this._crystalNotify += cr;
    if (this._crystalNotify >= 25 || u.isBoss || u.isElite) {
      ctx.hud.notify(`骨晶 +${this._crystalNotify}`, 'loot');
      this._crystalNotify = 0;
    }
  }
  drop(type, x, z, permanent = false) {
    const ctx = this.ctx;
    const m = ctx.data.monsters.monsters[type];
    const rarity = m.rarity;
    const mats = this._mats(rarity);
    const g = new THREE.Group();
    const bones = new THREE.Mesh(PILE_GEO, mats.bone);
    bones.scale.setScalar(m.scale > 1.5 ? 2 : 1.2);
    g.add(bones);
    const ring = new THREE.Mesh(RING_GEO, mats.ring);
    ring.position.y = 0.03;
    g.add(ring);
    const beam = new THREE.Mesh(BEAM_GEO, mats.beam);
    beam.scale.set(1, rarity === 'common' ? 3 : 6, 1);
    g.add(beam);
    g.position.set(x, 0, z);
    this.scene.add(g);
    const pile = { type, rarity, x, z, g, bones, ring, beam, t: 0, life: permanent ? Infinity : 50, capturing: false };
    this.piles.push(pile);
    ctx.hud.notify(`${m.name} 的骸骨掉落了`, 'bone', ctx.data.monsters.rarities[rarity].color);
    ctx.audio.play('boneDrop', { rarity });
    ctx.particles.emit({ x, y: 0.5, z, count: 20, speed: 3, up: 3, color: mats.color.getHex(), size: 0.35, life: 0.8 });
    return pile;
  }
  nearest(x, z, r) {
    let best = null, bd = r * r;
    for (const p of this.piles) {
      if (p.capturing) continue;
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }
  remove(p) {
    this.scene.remove(p.g);
    const i = this.piles.indexOf(p);
    if (i >= 0) this.piles.splice(i, 1);
  }
  update(dt) {
    for (let i = this.piles.length - 1; i >= 0; i--) {
      const p = this.piles[i];
      p.t += dt;
      if (!p.capturing) {
        p.ring.rotation.y += dt;
        p.ring.scale.setScalar(1 + Math.sin(p.t * 4) * 0.1);
        p.bones.position.y = 0.05 + Math.sin(p.t * 2) * 0.03;
        if (Math.random() < dt * 3) this.ctx.particles.emit({ x: p.x, y: 0.3, z: p.z, count: 1, radius: 0.4, up: 1.5, speed: 0.2, color: this._mats(p.rarity).color.getHex(), size: 0.25, life: 1 });
      }
      if (p.life - p.t < 5) { p.g.visible = Math.floor(p.t * 6) % 2 === 0; }
      if (p.t > p.life) this.remove(p);
    }
  }
  clear() {
    for (const p of this.piles) this.scene.remove(p.g);
    this.piles.length = 0;
  }
}
