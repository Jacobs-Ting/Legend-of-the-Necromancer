// 敵方魔物 AI：巡邏、發現、追擊、包圍站位、攻擊、遠程、特殊技能、受擊、死亡
import { Unit } from './Unit.js';

const _n = [];
const notSelf = (self) => (u) => u !== self && u.alive && !u.dying && !u.structure;

export class Enemy extends Unit {
  init(type, data, opts = {}) {
    super.init(type, data, 'enemy', opts);
    this.home = { x: this.pos.x, z: this.pos.z };
    this.aggro = opts.aggro ?? true;
    this.targetAltar = !!opts.targetAltar;
    this.targetDefense = !!opts.targetDefense; // 第十一章：以屏蔽塔為目標
    this.sepX = 0; this.sepZ = 0;
    this.wanderT = 0;
    this.wx = this.pos.x; this.wz = this.pos.z;
    this.atkDur = data.roleKey === 'ranged' ? 1.0 : 0.85;
    this.ranged = data.roleKey === 'ranged';
    this.escapeTo = opts.escapeTo || null; // 第十五章：搬運者——扛著物資逃向混沌裂隙
    this.betrayedFrom = null;
    this.isCarrier = false; this._resolved = false; this.dominatedFrom = false; this.isCarrierEscaped = false;
    this.phantom = false; this.renderFaction = null; this.whispered = false; this.invuln = false; this.mirror = false; this.shard = false; this.expireT = undefined; this.armor = undefined; // 物件池重用時重置
    if (data.immobile) this.superArmor = true; // 固定型（深淵觸手）：不會被擊退或硬直
    this.setState('spawn');
    this.setAnim('spawn');
    return this;
  }

  /** 選擇目標：女主角、召喚魔物或祭壇 */
  chooseTarget(ctx) {
    const p = ctx.player;
    if (this.tauntT > 0 && this.tauntBy && this.tauntBy.alive && !this.tauntBy.dying) { this.target = this.tauntBy; return; }
    if (this.targetAltar && ctx.battle.altar && ctx.battle.altar.alive) { this.target = ctx.battle.altar; return; }
    if (this.targetDefense && ctx.defense) {
      const t = ctx.defense.nearestTower(this.pos.x, this.pos.z);
      // 女主角或亡靈擋在路上時會先攻擊他們
      if (t) {
        const near = ctx.combat.friendliesIn(this.pos.x, this.pos.z, 5, _n).find((u) => !u.structure);
        const pd = ctx.player.alive ? this.dist2To(ctx.player) : Infinity;
        this.target = pd < 25 ? ctx.player : near || t;
        return;
      }
    }
    const det = this.data.detectRange * (this.aggro ? 2.5 : 1);
    let best = null, bd = Infinity;
    if (p.alive) {
      const d = this.dist2To(p);
      if (d < det * det) { best = p; bd = d; }
    }
    const list = ctx.combat.friendliesIn(this.pos.x, this.pos.z, Math.min(det, 14), _n);
    for (const u of list) {
      const d = this.dist2To(u) * 0.8;
      if (d < bd) { bd = d; best = u; }
    }
    this.target = best;
  }

  update(dt, ctx, think) {
    this.t += dt;
    this.at = this.t / (this.state === 'skill' ? (this.skillDur || 1) : this.atkDur);
    this.stateT += dt;
    this.flash = Math.max(0, this.flash - dt * 6);
    // 咒師遲緩咒：攻擊與技能冷卻變慢
    const hs = this.hexSlowT > 0 ? ctx.data.gems.types.sapphire.slow.attackSlow : 1;
    this.attackCd -= dt * hs; this.skillCd -= dt * hs;
    this.rootT -= dt; this.slowT -= dt; this.gripT -= dt; this.curseT -= dt; this.tauntT -= dt;
    if (this.poisonT > 0) {
      this.poisonT -= dt;
      this.poisonTick = (this.poisonTick || 0) - dt;
      if (this.poisonTick <= 0) { this.poisonTick = 0.5; ctx.combat.damage(this, this.poisonDmg || 3, { source: this.poisonSrc, noNumber: false }); if (!this.alive || this.dying) return; }
    }
    if (this.dying) {
      this.deathT += dt;
      this.move.set(0, 0, 0);
      this.physics(dt, ctx.collision);
      if (this.deathT > (this.data.human ? 2.4 : 0.55)) ctx.battle.finishDeath(this);
      return;
    }
    this.move.set(0, 0, 0);
    const rooted = this.rootT > 0;
    let spd = this.speed * (this.slowT > 0 ? 0.5 : 1);
    // 搬運者：不戰鬥，只管把物資扛進裂隙
    if (this.escapeTo && this.state !== 'spawn' && this.state !== 'hit') {
      const dx = this.escapeTo.x - this.pos.x, dz = this.escapeTo.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01;
      if (d < 1.6) { ctx.battle.enemyEscaped(this); return; }
      if (!rooted) { this.move.set((dx / d) * spd, 0, (dz / d) * spd); this.faceTo(this.escapeTo.x, this.escapeTo.z, dt, 6); }
      this.setAnim(rooted ? 'idle' : 'walk');
      this.curSpeed = Math.hypot(this.move.x, this.move.z);
      this.phase += dt * this.curSpeed;
      this.physics(dt, ctx.collision);
      return;
    }

    switch (this.state) {
      case 'spawn':
        if (this.stateT > 0.9) { this.setState(this.aggro ? 'chase' : 'patrol'); this.setAnim('idle'); }
        break;
      case 'hit':
        if (this.stateT > 0.28) { this.setState('chase'); this.setAnim('walk'); }
        break;
      case 'patrol': {
        this.wanderT -= dt;
        if (this.wanderT <= 0) {
          this.wanderT = 2 + Math.random() * 3;
          const a = Math.random() * Math.PI * 2;
          this.wx = this.home.x + Math.cos(a) * 5; this.wz = this.home.z + Math.sin(a) * 5;
        }
        const dx = this.wx - this.pos.x, dz = this.wz - this.pos.z, d = Math.hypot(dx, dz);
        if (d > 0.6 && !rooted) { this.move.set((dx / d) * spd * 0.35, 0, (dz / d) * spd * 0.35); this.faceTo(this.wx, this.wz, dt, 5); this.setAnim('walk'); }
        else this.setAnim('idle');
        if (think) {
          this.chooseTarget(ctx);
          if (this.target) { this.setState('chase'); this.aggro = true; ctx.audio.play('growl', { type: this.type }); }
        }
        break;
      }
      case 'chase': {
        if (think || !this.target || !this.target.alive || this.target.dying) this.chooseTarget(ctx);
        const tg = this.target;
        if (!tg) { this.setState('patrol'); break; }
        const dx = tg.pos.x - this.pos.x, dz = tg.pos.z - this.pos.z;
        const d = Math.hypot(dx, dz) || 0.001;
        const reach = this.data.attackRange + (tg.radius || 0.5) + this.radius * 0.5;
        this.faceTo(tg.pos.x, tg.pos.z, dt, 8);
        // 特殊技能
        if (this.skillCd <= 0 && ctx.skills.enemySkill(this, tg, d)) break;
        if (this.ranged) {
          // 保持距離施法
          const want = this.data.attackRange * 0.75;
          let mx = 0, mz = 0;
          if (d > this.data.attackRange) { mx = dx / d; mz = dz / d; }
          else if (d < want * 0.6) { mx = -dx / d; mz = -dz / d; }
          else { mx = (-dz / d) * 0.4; mz = (dx / d) * 0.4; }
          if (!rooted) this.move.set(mx * spd, 0, mz * spd);
          this.setAnim(mx || mz ? 'walk' : 'idle');
          if (d <= this.data.attackRange && this.attackCd <= 0) { this.setState('attack'); this.setAnim('cast'); }
          break;
        }
        if (d <= reach) {
          this.setAnim('idle');
          if (this.attackCd <= 0) { this.setState('attack'); this.setAnim('attack'); }
          break;
        }
        // 包圍：靠近時移動至以目標為圓心的分配角度，而非全部直線排隊
        let gx = tg.pos.x, gz = tg.pos.z;
        if (d < 7) {
          const ring = reach * 0.9;
          gx += Math.sin(this.slot) * ring; gz += Math.cos(this.slot) * ring;
          if (this.model === 'hound' && this.attackCd > 0.2) { // 骸犬繞圈游擊
            this.slot += dt * 1.2;
          }
        }
        const gdx = gx - this.pos.x, gdz = gz - this.pos.z, gd = Math.hypot(gdx, gdz) || 0.001;
        if (!rooted) this.move.set((gdx / gd) * spd, 0, (gdz / gd) * spd);
        this.setAnim('walk');
        break;
      }
      case 'attack': {
        const tg = this.target;
        if (tg) this.faceTo(tg.pos.x, tg.pos.z, dt, 4);
        if (!this.hitDone && this.stateT >= this.atkDur * 0.52) {
          this.hitDone = true;
          if (tg && tg.alive && !tg.dying) {
            if (this.ranged) ctx.skills.shadowBolt(this, tg);
            else {
              const reach = this.data.attackRange + (tg.radius || 0.5) + this.radius * 0.5 + 0.5;
              if (this.dist2To(tg) <= reach * reach) {
                ctx.audio.play('enemyHit');
                if (tg.isPlayer) ctx.combat.damagePlayer(this.atk, this, { knock: 1.5 });
                else ctx.combat.damage(tg, this.atk, { source: this, kx: 0, kz: 0 });
              }
            }
          }
        }
        if (this.stateT >= this.atkDur) {
          this.attackCd = this.data.attackCooldown * (0.8 + Math.random() * 0.5);
          this.setState('chase');
          this.setAnim('walk');
        }
        break;
      }
      case 'skill': {
        if (this.pending) this.pending(dt);
        if (this.stateT >= this.skillDur) { this.pending = null; this.setState('chase'); this.setAnim('walk'); }
        break;
      }
    }

    // 分離力：每次思考時更新（避免每幀搜尋）
    if (think) {
      const nb = ctx.grid.query(this.pos.x, this.pos.z, this.radius * 2.2, _n, notSelf(this));
      let sx = 0, sz = 0;
      for (const o of nb) {
        const dx = this.pos.x - o.pos.x, dz = this.pos.z - o.pos.z;
        const d2 = dx * dx + dz * dz + 0.01;
        const rr = this.radius + o.radius;
        if (d2 < rr * rr) { const d = Math.sqrt(d2); sx += (dx / d) * (rr - d); sz += (dz / d) * (rr - d); }
      }
      this.sepX = sx * 6; this.sepZ = sz * 6;
    }
    this.move.x += this.sepX; this.move.z += this.sepZ;
    this.curSpeed = Math.hypot(this.move.x, this.move.z);
    this.phase += dt * this.curSpeed * (this.model === 'hound' ? 1.2 : 1.9);
    this.physics(dt, ctx.collision);
  }
}
