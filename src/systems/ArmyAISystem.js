// 軍團 AI：四種戰鬥模式、集中攻擊指令、返回指令、依戰鬥定位的陣型站位
const _list = [];
const isEnemy = (u) => u.faction === 'enemy' && u.alive && !u.dying;

export const ARMY_MODES = [
  { id: 'free', name: '自由戰鬥', desc: '自行尋找附近敵人並攻擊' },
  { id: 'focus', name: '集中攻擊', desc: '優先攻擊指定的敵人' },
  { id: 'defend', name: '防禦模式', desc: '圍繞女主角，攻擊接近的敵人' },
  { id: 'follow', name: '跟隨模式', desc: '停止尋敵，返回女主角身邊' },
];

export class ArmyAISystem {
  constructor(ctx) {
    this.ctx = ctx;
    this.mode = 'free';
    this.focusTarget = null;
    this.returnT = 0;
  }
  get modeInfo() { return ARMY_MODES.find((m) => m.id === this.mode); }
  cycleMode() {
    const i = ARMY_MODES.findIndex((m) => m.id === this.mode);
    this.setMode(ARMY_MODES[(i + 1) % ARMY_MODES.length].id);
  }
  setMode(id) {
    this.mode = id;
    if (id !== 'focus') this.focusTarget = null;
    this.ctx.hud.toast(`軍團模式：${this.modeInfo.name}`, 'army');
    for (const u of this.ctx.summons) if (u.alive && !u.dying && u.state !== 'Spawn') { u.target = null; u.setState('SearchTarget'); }
  }
  /** Q：命令軍團集中攻擊游標附近的敵人 */
  commandFocus() {
    const ctx = this.ctx;
    const mg = ctx.mouseGround;
    let t = null;
    if (mg && performance.now() / 1000 - ctx.input.lastMouseMove < 4) t = ctx.combat.nearestEnemy(mg.x, mg.z, 6);
    if (!t) t = ctx.combat.nearestEnemy(ctx.player.pos.x, ctx.player.pos.z, 22, ctx.player.yaw, 1.0) || ctx.combat.nearestEnemy(ctx.player.pos.x, ctx.player.pos.z, 26);
    if (!t) { ctx.hud.toast('附近沒有可攻擊的目標', 'warn'); return; }
    // Boss / 精英優先
    if (!t.isBoss && !t.isElite) {
      const list = ctx.combat.enemiesIn(t.pos.x, t.pos.z, 6, []);
      for (const u of list) if (u.isBoss || u.isElite) { t = u; break; }
    }
    this.mode = 'focus';
    this.focusTarget = t;
    for (const u of ctx.summons) if (u.alive && !u.dying && u.state !== 'Spawn') { u.target = t; u.setState('MoveToTarget'); }
    ctx.hud.toast(`集中攻擊：${t.data.name}`, 'army');
    ctx.audio.play('command');
    ctx.magic.circle({ x: t.pos.x, z: t.pos.z, radius: 1.6, duration: 1.2, color: 'purple', spin: 4, follow: t.pos });
  }
  /** E：命令軍團返回 */
  commandReturn() {
    this.returnT = 3.5;
    for (const u of this.ctx.summons) if (u.alive && !u.dying && u.state !== 'Spawn') { u.target = null; u.setState('ReturnToPlayer'); }
    this.ctx.hud.toast('軍團返回女主角身邊', 'army');
    this.ctx.audio.play('command');
  }
  arrived(u) { if (this.returnT <= 0) u.setState('Idle'); }

  /** 依戰鬥定位計算陣型位置 */
  update(dt) {
    const ctx = this.ctx;
    const p = ctx.player;
    this.returnT -= dt;
    if (this.focusTarget && (!this.focusTarget.alive || this.focusTarget.dying)) {
      this.focusTarget = null;
    }
    const groups = { front: [], back: [], air: [] };
    for (const u of ctx.summons) {
      if (!u.alive || u.dying) continue;
      if (u.fly) groups.air.push(u);
      else if (u.role === 'ranged') groups.back.push(u);
      else groups.front.push(u);
    }
    const fy = p.yaw;
    const defend = this.mode === 'defend';
    const place = (arr, radius, center, spread) => {
      const n = arr.length;
      for (let i = 0; i < n; i++) {
        const u = arr[i];
        let a;
        if (defend) a = fy + (i / Math.max(1, n)) * Math.PI * 2 + (center === Math.PI ? Math.PI / n : 0);
        else a = fy + center + (n === 1 ? 0 : (i / (n - 1) - 0.5) * spread);
        const r = radius + (defend ? 0 : Math.floor(i / 6) * 1.3);
        u.slotX = p.pos.x + Math.sin(a) * r;
        u.slotZ = p.pos.z + Math.cos(a) * r;
      }
    };
    place(groups.front, defend ? 2.6 : 2.6, 0, Math.min(Math.PI * 1.2, groups.front.length * 0.45));
    place(groups.back, defend ? 3.6 : 3.2, Math.PI, Math.min(Math.PI, groups.back.length * 0.6));
    const t = ctx.time;
    groups.air.forEach((u, i) => {
      const a = t * 0.5 + (i / Math.max(1, groups.air.length)) * Math.PI * 2;
      u.slotX = p.pos.x + Math.sin(a) * 3.5; u.slotZ = p.pos.z + Math.cos(a) * 3.5;
    });
  }

  /** 單位決策（分批呼叫） */
  think(u) {
    const ctx = this.ctx;
    const p = ctx.player;
    if (this.returnT > 0 && u.state === 'ReturnToPlayer') return;
    const leash = 24;
    const dP2 = u.dist2To(p);
    if (this.mode === 'follow') { u.target = null; if (u.state !== 'Idle') u.state = 'FollowPlayer'; return; }
    if (dP2 > leash * leash) { u.target = null; u.state = 'FollowPlayer'; return; }
    if (this.mode === 'focus' && this.focusTarget) {
      u.target = this.focusTarget;
      u.state = 'MoveToTarget';
      return;
    }
    // 流派共鳴：弓手攔截／狂戰士護衛（優先攻擊靠近女主角的敵人）
    if (ctx.school && this.mode !== 'focus') {
      const it = ctx.school.pickTarget(u);
      if (it) { u.target = it; u.state = 'MoveToTarget'; return; }
    }
    // 目標仍有效則維持（咒師：目前目標沒被詛咒時重新搜尋）
    const hexRetarget = ctx.school && ctx.school.id === 'hexer' && u.target && !(u.target.hexBleedT > 0 || u.target.hexSlowT > 0) && !u.target.isBoss && !u.target.structure;
    if (!hexRetarget && u.target && u.target.alive && !u.target.dying) {
      const d2 = u.dist2To(u.target);
      const okDefend = this.mode !== 'defend' || p.pos.distanceToSquared(u.target.pos) < 64;
      if (d2 < 18 * 18 && okDefend) { u.state = 'MoveToTarget'; return; }
    }
    u.state = 'SearchTarget';
    let cx = u.pos.x, cz = u.pos.z, r = 14;
    if (this.mode === 'defend') { cx = p.pos.x; cz = p.pos.z; r = 7; }
    const list = ctx.grid.query(cx, cz, r, _list, isEnemy);
    let best = null, bd = Infinity;
    const preferRanged = u.model === 'hound';
    const hexer = ctx.school && ctx.school.id === 'hexer';
    for (const e of list) {
      let d = (e.pos.x - u.pos.x) ** 2 + (e.pos.z - u.pos.z) ** 2;
      if (preferRanged) { // 骸犬：優先遠程與低血量目標
        if (e.ranged) d *= 0.3;
        d *= 0.5 + e.hp / e.maxHp;
      }
      if (e.gripT > 0) d *= 0.7;
      if (hexer && (e.hexBleedT > 0 || e.hexSlowT > 0)) d *= 0.25; // 咒師：優先攻擊被詛咒的敵人
      if (d < bd) { bd = d; best = e; }
    }
    u.target = best;
    u.state = best ? 'MoveToTarget' : 'FollowPlayer';
  }
}
