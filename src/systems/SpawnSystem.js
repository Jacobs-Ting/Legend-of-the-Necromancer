// 敵人分批生成（物件池）＋ 關卡事件導演（伏擊、包圍、精英、傳送門、守護祭壇、限時殲滅、Boss）
import { Enemy } from '../entities/Enemy.js';
import { Boss } from '../entities/Boss.js';
import { WitchBoss } from '../entities/WitchBoss.js';
import { ArchangelBoss } from '../entities/ArchangelBoss.js';
import { DragonBoss } from '../entities/DragonBoss.js';
import { EmperorBoss } from '../entities/EmperorBoss.js';
import { ChaosLordBoss } from '../entities/ChaosLordBoss.js';
import { PastSerenaBoss } from '../entities/PastSerenaBoss.js';
import { PastEmperorBoss } from '../entities/PastEmperorBoss.js';
import { HarvesterBoss } from '../entities/HarvesterBoss.js';
import { BorerBoss } from '../entities/BorerBoss.js';
import { SeraphBoss } from '../entities/SeraphBoss.js';
import { GoliathBoss } from '../entities/GoliathBoss.js';
import { RichardBoss } from '../entities/RichardBoss.js';
import { ApocalypseBoss } from '../entities/ApocalypseBoss.js';
import { CaptureZone } from './AlertSystem.js';

// Boss 種類對應的 AI 類別（新 Boss 在此註冊）
const BOSS_CLASSES = { guardian: Boss, plagueWitch: WitchBoss, fallenArchangel: ArchangelBoss, dragon: DragonBoss, eternalEmperor: EmperorBoss, chaosLord: ChaosLordBoss, pastSelena: PastSerenaBoss, pastEmperor: PastEmperorBoss, harvester: HarvesterBoss, borer: BorerBoss, seraph: SeraphBoss, goliath: GoliathBoss, richard: RichardBoss, apocalypse: ApocalypseBoss };
// 可破壞結構外觀（傳送門類事件）
const PORTAL_STYLES = {
  cauldron: { name: '瘟疫煉鍋', build: () => GothicBuildingFactory.plagueCauldron() },
  idol: { name: '黑暗聖像', build: () => GothicBuildingFactory.darkIdol() },
  crystal: { name: '深淵魔晶', build: () => GothicBuildingFactory.abyssCrystal() },
  obelisk: { name: '血月方尖碑', build: () => GothicBuildingFactory.bloodObelisk() },
  bloodCrystal: { name: '血月結晶', build: () => GothicBuildingFactory.bloodCrystal() },
  hive: { name: '混沌孵化囊', build: () => GothicBuildingFactory.chaosHive() },
  anchor: { name: '混沌錨點', build: () => GothicBuildingFactory.chaosAnchor() },
  cocoon: { name: '靈魂繭', build: () => GothicBuildingFactory.soulCocoon() },
  boneTotem: { name: '白骨圖騰', build: () => GothicBuildingFactory.boneTotem() },
  timeRift: { name: '時間裂隙', build: () => GothicBuildingFactory.timeRift() },
  soulPylon: { name: '靈魂石信標', build: () => GothicBuildingFactory.soulPylon() },
  soulRelay: { name: '靈魂石中繼器', build: () => GothicBuildingFactory.soulRelay() },
};
import { Unit } from '../entities/Unit.js';
import { GothicBuildingFactory } from '../models/GothicBuildingFactory.js';

export class SpawnSystem {
  constructor(ctx, scene) {
    this.ctx = ctx;
    this.scene = scene;
    this.pool = [];
    this.queue = []; // 分批生成佇列
    this.ambientT = 0;
    this.eventIdx = -1;
    this.event = null;
    this.ev = {};
    this.portals = [];
    this.done = false;
  }
  get maxEnemies() { return this.ctx.quality.maxEnemies; }
  aliveCount() { let n = 0; for (const e of this.ctx.enemies) if (!e.dying) n++; return n; }

  spawnEnemy(type, x, z, opts = {}) {
    const ctx = this.ctx;
    // 「類型@色調」：第七章的骨之軍團（ancient）與血之軍團（blood）共用既有模型，只換陣營材質
    let tint = opts.tint || null;
    if (type.includes('@')) { const sp = type.split('@'); type = sp[0]; tint = sp[1]; }
    const data = ctx.data.monsters.monsters[type];
    const e = opts.boss ? new (BOSS_CLASSES[type] || Boss)() : (this.pool.pop() || new Enemy());
    // 敵人強度隨女主角等級成長，避免後期毫無威脅
    const sc = ctx.data.levels.player.enemyScalePerLevel || { hp: 0, atk: 0 };
    const lv = ctx.progression.profile.level - 1;
    const hpMult = (opts.hpMult || 1) * (1 + sc.hp * lv);
    const atkMult = (opts.atkMult || 1) * (1 + sc.atk * lv);
    // 永夜模式倍率
    const nm = ctx.nightmare;
    const nmHp = nm ? nm.hp : 1, nmAtk = nm ? nm.atk : 1;
    e.init(type, data, { x, z, aggro: opts.aggro ?? true, elite: opts.elite, targetAltar: opts.targetAltar, targetDefense: opts.targetDefense, hp: Math.round(data.hp * hpMult * nmHp), atk: Math.round(data.atk * atkMult * nmAtk), boss: opts.boss });
    if (nm && (opts.elite || opts.boss)) this._affix(e, nm.affixes);
    if (tint) { e.renderFaction = tint; e.tint = tint; }
    if (opts.boss && e.setVariant) e.setVariant(opts.variant || null, opts);
    ctx.collision.resolve(e.pos, e.radius);
    ctx.enemies.push(e);
    const s = ctx.progression.profile.seen;
    if (!s[type]) s[type] = 1;
    return e;
  }
  /** 永夜詞綴：精英與 Boss 隨機獲得 n 個 */
  _affix(e, n) {
    const all = this.ctx.data.gems.nightmare.affixes.slice();
    const pick = [];
    while (pick.length < n && all.length) pick.push(all.splice(Math.floor(Math.random() * all.length), 1)[0]);
    e.affixes = pick.map((a) => a.id);
    if (e.affixes.includes('swift')) e.speed *= 1.4;
    this.ctx.hud.toast(`${e.data.name}（${e.isBoss ? 'Boss' : '精英'}）詞綴：${pick.map((a) => a.name).join('、')}`, 'warn');
  }
  /** 分批：每幀最多生成數隻，避免單幀卡頓 */
  enqueue(type, x, z, opts) { this.queue.push({ type, x, z, opts }); }
  release(e) { if (!(e instanceof Boss)) this.pool.push(e); }

  /** 在女主角周圍畫面外的位置找生成點 */
  ringPoint(minR, maxR, bias = null) {
    const p = this.ctx.player.pos;
    const b = this.ctx.collision.bounds;
    for (let k = 0; k < 8; k++) {
      let a = Math.random() * Math.PI * 2;
      if (bias && Math.random() < 0.6) a = Math.atan2(bias.x - p.x, bias.z - p.z) + (Math.random() - 0.5) * 1.6;
      const r = minR + Math.random() * (maxR - minR);
      const x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r;
      const w = this.ctx.world;
      if (w && w.isBlocked && w.isBlocked(x, z)) continue;
      if (x > b.minX + 2 && x < b.maxX - 2 && z > b.minZ + 2 && z < b.maxZ - 2) return { x, z };
    }
    const fx = Math.max(b.minX + 3, Math.min(b.maxX - 3, p.x + 20));
    const w = this.ctx.world;
    if (w && w.isBlocked && w.isBlocked(fx, p.z)) return { x: p.x, z: Math.max(b.minZ + 3, p.z - 20) };
    return { x: fx, z: p.z };
  }

  // ================================================================ 關卡事件
  start(chapter) {
    this.chapter = chapter;
    this.events = chapter.events;
    this.eventIdx = -1;
    this.done = false;
    this.next();
  }
  next() {
    const ctx = this.ctx;
    this.eventIdx++;
    if (this.eventIdx >= this.events.length) { this.done = true; this.event = null; ctx.battle.victory(); return; }
    const ev = this.events[this.eventIdx];
    // 條件事件（第十章：全程未觸發封鎖才會出現的竊聽劇情）
    if (ev.requires === 'lowAlert' && (!ctx.alert || ctx.alert.peak >= 2 || ctx.nightmare)) { this.next(); return; }
    this.event = ev;
    if (this.zone) { this.zone.dispose(); this.zone = null; }
    this.ev = { t: 0, kills0: ctx.combat.kos, portalsLeft: 0, elitesLeft: 0, captures0: ctx.battle.stageCaptures };
    if (ctx.world && ctx.world.onEvent) ctx.world.onEvent(ev.id, ev);
    if (ev.alert && ctx.alert) ctx.alert.add(ev.alert);
    if (ev.capture) this.zone = new CaptureZone(ctx, this.scene, ev.capture.at[0], ev.capture.at[1], ev.capture.r || 5, ev.capture.time || 20, ev.capture.name);
    if (ev.banner) ctx.hud.banner(ev.banner, ev.boss ? 'boss' : 'event');
    // 劇情旁白（第七章：魔皇回憶亡靈大戰）
    if (ev.narration && !ctx.nightmare) for (const n of ev.narration) ctx.hud.say(n[0], n[1], n[2] || 5);
    if (ev.id !== 'awaken') ctx.audio.play('eventHorn');
    for (const s of ev.spawn || []) {
      for (let i = 0; i < s.count; i++) {
        const a = Math.random() * Math.PI * 2, r = Math.random() * (s.spread || 3);
        this.enqueue(s.type, s.at[0] + Math.cos(a) * r, s.at[1] + Math.sin(a) * r, { aggro: ev.id !== 'awaken' });
      }
    }
    if (ev.surround) {
      const p = ctx.player.pos;
      for (let i = 0; i < ev.surround.count; i++) {
        const a = (i / ev.surround.count) * Math.PI * 2;
        const r = ev.surround.radius + (i % 3) * 1.6;
        const t = ev.surround.types[i % ev.surround.types.length];
        this.enqueue(t, p.x + Math.sin(a) * r, p.z + Math.cos(a) * r, { aggro: true });
      }
      ctx.magic.circle({ x: p.x, z: p.z, radius: ev.surround.radius, duration: 2, color: 'red', spin: 1 });
      ctx.cameraCtl.shake(0.4);
    }
    if (ev.portals) {
      for (const [x, z] of ev.portals) this.makePortal(x, z, ev.portalHp, ev.portalStyle);
      this.ev.portalsLeft = ev.portals.length;
      this.ev.portalsTotal = ev.portals.length;
    }
    if (ev.altar) {
      ctx.battle.activateAltar(ev.altar[0], ev.altar[1], ev.altarHp, ev.altarName);
      this.ev.remain = ev.duration;
    }
    if (ev.elites) {
      for (const el of ev.elites) {
        // rel：以女主角目前位置為基準（固定不動的精英，例如深淵觸手，必須出現在附近）
        let ex = el.at[0], ez = el.at[1];
        if (el.rel) {
          const pp = ctx.player.pos, bb = ctx.collision.bounds;
          ex = Math.max(bb.minX + 4, Math.min(bb.maxX - 4, pp.x + el.at[0]));
          ez = Math.max(bb.minZ + 4, Math.min(bb.maxZ - 4, pp.z + el.at[1]));
        }
        const e = this.spawnEnemy(el.type, ex, ez, { elite: true, hpMult: el.hpMult ?? 2.6, atkMult: el.atkMult ?? 1.1, aggro: true, targetDefense: !!ctx.defense });
        // 前代 Boss 的混沌幻影：半透明紫黑外觀、不掉落骸骨
        if (el.phantom) { e.phantom = true; e.renderFaction = 'phantom'; ctx.magic.circle({ x: e.pos.x, z: e.pos.z, radius: 3, duration: 1.6, color: 'purple', spin: -2 }); }
      }
      this.ev.elitesLeft = ev.elites.length;
      this.ev.elitesTotal = ev.elites.length;
    }
    if (ev.duration && ev.kills) { this.ev.remain = ev.duration; this.ev.purge = true; }
    if (ev.boss) {
      const m = ctx.data.monsters.monsters[ev.boss.type];
      const boss = this.spawnEnemy(ev.boss.type, ev.boss.at[0], ev.boss.at[1], { boss: true, hpMult: ev.boss.hpMult ?? 3.6, atkMult: ev.boss.atkMult ?? 1.0, variant: ev.boss.variant, tint: ev.boss.tint });
      boss.yaw = 0;
      ctx.battle.setBoss(boss, m.name);
    }
    ctx.hud.setObjective(this.objectiveText());
  }
  objectiveText() {
    const ev = this.event;
    if (!ev) return '';
    const ctx = this.ctx;
    const e = this.ev;
    return ev.objective
      .replace('{a}', String(Math.min(3, this.ctx.summon.usage().count)))
      .replace('{k}', String(ev.complete.timedKills ? ctx.combat.kos - e.kills0 : Math.min(ev.complete.kills || 0, ctx.combat.kos - e.kills0)))
      .replace('{p}', String((e.portalsTotal || 0) - e.portalsLeft))
      .replace('{e}', String((e.elitesTotal || 0) - e.elitesLeft))
      .replace('{t}', String(Math.max(0, Math.ceil(e.remain || 0))))
      .replace('{pc}', ctx.defense ? String(Math.floor(ctx.defense.compile)) : '')
      .replace('{c}', this.zone ? `${Math.floor(this.zone.progress * 100)}%${this.zone.contested ? '・敵人干擾中' : !this.zone.occupied ? '・進入範圍' : ''}` : '');
  }
  makePortal(x, z, hp, style) {
    const ctx = this.ctx;
    const st = PORTAL_STYLES[style];
    const g = st ? st.build() : GothicBuildingFactory.portal();
    g.position.set(x, 0, z);
    this.scene.add(g);
    const u = new Unit();
    if (ctx.nightmare) hp = Math.round(hp * Math.max(1, ctx.nightmare.hp * ctx.data.gems.nightmare.portalHpScale));
    u.init('portal', { name: st ? st.name : '魔物傳送門', model: null, radius: 2, scale: 1, hp, atk: 0, speed: 0 }, 'enemy', { x, z });
    u.structure = true;
    u.state = 'idle';
    u.stateT = 1;
    u.superArmor = true;
    u.group = g;
    u.spawnT = 1.5;
    ctx.collision.addCircle(x, z, 1.6);
    this.portals.push(u);
    ctx.structures.push(u);
    ctx.magic.circle({ x, z, radius: 4, duration: 1.5, color: 'red', spin: 2 });
  }
  onEnemyKilled(u) {
    const e = this.ev;
    if (u.isElite && this.event && this.event.elites) e.elitesLeft = Math.max(0, e.elitesLeft - 1);
  }
  onPortalDestroyed(u) {
    this.ev.portalsLeft = Math.max(0, this.ev.portalsLeft - 1);
    const i = this.portals.indexOf(u);
    if (i >= 0) this.portals.splice(i, 1);
  }

  update(dt) {
    const ctx = this.ctx;
    // 分批生成：依 spawnPacing 間隔逐隻出現，避免瞬間湧出大量敵人
    const pace = ctx.data.levels.spawnPacing;
    this.queueT = (this.queueT || 0) - dt;
    if (this.queue.length && this.queueT <= 0 && this.aliveCount() < this.maxEnemies) {
      const q = this.queue.shift();
      this.spawnEnemy(q.type, q.x, q.z, q.opts);
      this.queueT = pace.queueInterval;
    }
    const ev = this.event;
    if (!ev || ctx.battle.ended) return;
    const e = this.ev;
    e.t += dt;
    // 背景持續生成，維持戰場密度
    if (ev.ambient && !ctx.battle.noAmbient) {
      this.ambientT -= dt;
      const target = Math.floor(this.maxEnemies * ev.ambient.density * (ctx.alert ? ctx.alert.densityMult() : 1));
      if (this.ambientT <= 0 && this.aliveCount() + this.queue.length < target) {
        this.ambientT = pace.ambientInterval * (0.8 + Math.random() * 0.4);
        const bias = ev.portals ? null : (ev.boss ? { x: ev.boss.at[0], z: ev.boss.at[1] } : null);
        let pt = this.ringPoint(20, 30, bias);
        // 第十一章：從地圖邊緣湧入
        if (ev.ambient.edge && ctx.world && ctx.world.edgePoint) pt = ctx.world.edgePoint();
        const grp = pace.ambientGroupMin + Math.floor(Math.random() * (pace.ambientGroupMax - pace.ambientGroupMin + 1));
        const type = ev.ambient.types[Math.floor(Math.random() * ev.ambient.types.length)];
        for (let i = 0; i < grp; i++) {
          const altar = ev.ambient.targetAltar && Math.random() < ev.ambient.targetAltar;
          let x = pt.x + (Math.random() - 0.5) * 3, z = pt.z + (Math.random() - 0.5) * 3;
          if (altar && ctx.battle.altar) { const a = Math.random() * Math.PI * 2; x = ctx.battle.altar.pos.x + Math.cos(a) * 24; z = ctx.battle.altar.pos.z + Math.sin(a) * 24; }
          const tdef = !!ctx.defense && Math.random() < (ev.ambient.targetDefense || 0);
          this.enqueue(type, x, z, { aggro: true, targetAltar: altar, targetDefense: tdef });
        }
      }
    }
    // 傳送門持續吐出魔物
    for (const p of this.portals) {
      p.spawnT -= dt;
      if (p.group.userData.swirl) p.group.userData.swirl.rotation.z += dt * 3;
      const ud = p.group.userData;
      if (ud.core) { ud.core.rotation.y += dt * 1.5; ud.core.position.y = ud.coreY + Math.sin(ctx.time * 2.5) * 0.25; }
      const pc = ud.cyber ? 0x40e8ff : ud.cauldron ? 0x7dff3a : ud.crystal || ud.soul ? 0xc060ff : ud.chaos ? 0x30ffc8 : ud.ancient ? 0xffd870 : 0xff3020;
      if (ud.pulse) { const k = 1 + Math.sin(ctx.time * 4 + p.pos.x) * 0.06; ud.pulse.scale.set(k, 1 / k, k); }
      if (ud.lookAt) ud.lookAt.lookAt(ctx.player.pos.x, ud.coreY, ctx.player.pos.z);
      if (Math.random() < dt * 10) ctx.particles.emit({ x: p.pos.x, y: p.group.userData.cauldron ? 1.6 : 2.4, z: p.pos.z, count: 1, radius: 1.5, up: p.group.userData.cauldron ? 2 : 0.5, speed: 1, color: pc, size: 0.5, life: 0.8 });
      if (p.spawnT <= 0 && this.aliveCount() < this.maxEnemies) {
        p.spawnT = pace.portalInterval;
        const types = (this.event && this.event.portalTypes) || this.chapter.enemyTypes;
        for (let i = 0; i < pace.portalCount; i++) this.enqueue(types[Math.floor(Math.random() * types.length)], p.pos.x + (Math.random() - 0.5) * 3, p.pos.z + 2 + Math.random() * 2, { aggro: true });
        ctx.particles.emit({ x: p.pos.x, y: 2.4, z: p.pos.z, count: 25, speed: 5, up: 1, color: pc, size: 0.6, life: 0.6 });
      }
    }
    // 計時
    if (e.remain !== undefined) e.remain -= dt;
    // 完成條件
    const c = ev.complete || {};
    let done = false;
    if (c.captures && ctx.battle.stageCaptures - e.captures0 >= c.captures) done = true;
    // 保險機制：沒有背景生成的事件，若敵人全滅、場上無骸骨且無進行中的儀式超過 4 秒，直接推進
    if (!ev.ambient && !ev.boss && !c.talk && !c.capture && !this.queue.length && this.aliveCount() === 0 && !ctx.loot.piles.length && !ctx.capture.rituals.length) {
      e.idleT = (e.idleT || 0) + dt;
      if (e.idleT > 4) done = true;
    } else e.idleT = 0;
    if (c.activeSummons && ctx.summon.usage().count >= c.activeSummons) done = true;
    if (c.orTime && e.t >= c.orTime) done = true;
    if (c.kills && ctx.combat.kos - e.kills0 >= c.kills) done = true;
    if (c.portals && e.portalsLeft <= 0 && e.t > 1) done = true;
    if (c.elites && e.elitesLeft <= 0 && e.t > 1) done = true;
    if (c.survive && e.remain <= 0) { done = true; ctx.battle.altarSurvived(); }
    if (c.timedKills) {
      const k = ctx.combat.kos - e.kills0;
      if (k >= ev.kills) { done = true; ctx.battle.purgeSuccess(ev.bonus); }
      else if (e.remain <= 0) { done = true; ctx.hud.toast('限時殲滅未達成，繼續前進', 'warn'); }
    }
    if (c.boss && ctx.battle.bossDefeated) done = true;
    if (c.compile !== undefined) {
      // 編譯進度門檻：與其他條件同時成立才算完成（例如 Boss 必須擊敗且編譯完成）
      const ok = ctx.defense && ctx.defense.compile >= c.compile;
      done = c.boss ? done && ok : ok;
    }
    if (c.capture && this.zone && this.zone.update(dt)) {
      done = true;
      ctx.hud.toast(`${this.zone.name || '下載'}完成`, 'good');
      ctx.particles.emit({ x: this.zone.x, y: 1, z: this.zone.z, count: 60, radius: this.zone.r * 0.6, speed: 3, up: 5, color: 0x9ff0ff, size: 0.35, life: 1 });
      ctx.audio.play('levelUp');
    }
    if (c.talk) {
      // 對白事件：依台詞總長度計時（以遊戲時間計，不受畫面字幕計時影響）
      if (e.talkT === undefined) e.talkT = (ev.narration || []).reduce((a, n) => a + (n[2] || 5) + 0.45, 0) + 0.5;
      if (e.t >= e.talkT) done = true;
    }
    if (done && ev.unlockSecret) {
      const sec = ctx.progression.profile.secrets;
      if (!sec[ev.unlockSecret]) { sec[ev.unlockSecret] = true; ctx.hud.banner('解鎖秘密檔案', 'good'); ctx.hud.toast('秘密檔案已收錄於王座的「瑟蕾娜」頁面', 'good'); }
    }
    if (c.bossCaptured && ctx.battle.bossCaptured) done = true;
    if (this._objT === undefined || (this._objT -= dt) <= 0) { this._objT = 0.25; ctx.hud.setObjective(this.objectiveText()); }
    if (done) this.next();
  }
  clear() {
    if (this.zone) { this.zone.dispose(); this.zone = null; }
    this.queue.length = 0;
    for (const p of this.portals) this.scene.remove(p.group);
    this.portals.length = 0;
    this.event = null;
  }
}
