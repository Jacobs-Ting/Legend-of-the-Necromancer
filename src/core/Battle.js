// 戰鬥場景：整合所有系統的關卡實例
import { AlertSystem } from '../systems/AlertSystem.js';
import { DefenseSystem } from '../systems/DefenseSystem.js';
import * as THREE from 'three';
import { Player } from '../entities/Player.js';
import { WorldManager } from '../worlds/WorldManager.js';
import { CollisionSystem, SpatialHash } from '../systems/CollisionSystem.js';
import { CombatSystem } from '../systems/CombatSystem.js';
import { SkillSystem } from '../systems/SkillSystem.js';
import { SummonSystem } from '../systems/SummonSystem.js';
import { ArmyAISystem } from '../systems/ArmyAISystem.js';
import { LootSystem } from '../systems/LootSystem.js';
import { BoneCaptureSystem } from '../systems/BoneCaptureSystem.js';
import { SpawnSystem } from '../systems/SpawnSystem.js';
import { ItemSystem } from '../systems/ItemSystem.js';
import { SchoolSystem } from '../systems/SchoolSystem.js';
import { ParticleSystem, BoneShards } from '../effects/ParticleSystem.js';
import { SlashEffects, WeaponTrail } from '../effects/SlashEffect.js';
import { MagicEffects } from '../effects/SummonEffect.js';
import { UnitRenderer } from '../models/UnitRenderer.js';
import { Unit } from '../entities/Unit.js';
import { factionMaterials } from '../models/Materials.js';

const _ray = new THREE.Raycaster();
const _plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _hit = new THREE.Vector3();

export class Battle {
  constructor(game, chapter, opts = {}) {
    this.game = game;
    this.chapter = chapter;
    // 永夜模式（第四章通關後開放的高難度）
    const nt = game.data.gems.nightmare.tiers;
    this.nightmare = opts.nightmare ? nt[Math.max(1, Math.min(nt.length, opts.nightmare)) - 1] : null;
    this.gemsGained = [];
    this.nightDark = 0; // 永夜魔皇「永夜降臨」時的全場黑暗
    this.scene = new THREE.Scene();
    this.ended = false;
    this.bossActive = false;
    this.bossDefeated = false;
    this.bossCaptured = false;
    this.stageCaptures = 0;
    this.elapsed = 0;
    this.altar = null;
    const q = game.quality;
    const ctx = {
      game, data: game.data, input: game.input, audio: game.audio, hud: game.hud, loop: game.loop,
      progression: game.progression, quality: q, scene: this.scene, camera: game.camera, cameraCtl: game.cameraCtl,
      enemies: [], summons: [], structures: [], battle: this, time: 0, mouseGround: null, uiBlocking: false,
    };
    ctx.nightmare = this.nightmare;
    // 出戰軍團：白骨亡靈（祭壇）或賽博亡靈（伺服器），兩者互斥
    ctx.legion = game.progression.activeLegion(chapter);
    this.ctx = ctx;
    ctx.collision = new CollisionSystem();
    ctx.grid = new SpatialHash(4);
    this.world = WorldManager.build(chapter.world, this.scene, ctx.collision, q);
    ctx.world = this.world;
    ctx.particles = new ParticleSystem(this.scene, 5000);
    ctx.particles.limit = q.particles;
    ctx.bones = new BoneShards(this.scene, 700, factionMaterials('enemy').bone);
    ctx.slashes = new SlashEffects(this.scene);
    ctx.magic = new MagicEffects(this.scene);
    ctx.trail = new WeaponTrail(this.scene, 18);
    ctx.combat = new CombatSystem(ctx);
    ctx.skills = new SkillSystem(ctx, this.scene);
    ctx.summon = new SummonSystem(ctx);
    ctx.army = new ArmyAISystem(ctx);
    ctx.loot = new LootSystem(ctx, this.scene);
    ctx.capture = new BoneCaptureSystem(ctx);
    ctx.spawn = new SpawnSystem(ctx, this.scene);
    // 第十章：警戒等級
    ctx.alert = chapter.alert ? new AlertSystem(ctx, this.scene) : null;
    // 第十一章：屏蔽塔與編譯進度
    ctx.defense = chapter.defense ? new DefenseSystem(ctx, chapter.defense) : null;
    ctx.items = new ItemSystem(ctx, this.scene);
    ctx.school = new SchoolSystem(ctx, this.scene);
    ctx.player = new Player(ctx, this.scene);
    ctx.trail.setColor(ctx.player.weaponColor);
    const st = chapter.start || [this.world.start.x, this.world.start.z];
    ctx.player.pos.set(st[0], 0, st[1]);
    ctx.player.yaw = Math.PI;
    this.renderer = new UnitRenderer(this.scene, { shadows: q.shadows });
    // 預先編譯此章節所有會出現的敵人（含精英與事件專屬魔物），避免首次出現時卡頓
    const warmTypes = new Set(chapter.enemyTypes || ['skeleton', 'hound', 'ghoul']);
    for (const ev of chapter.events || []) {
      for (const s of ev.spawn || []) warmTypes.add(s.type);
      for (const s of ev.elites || []) warmTypes.add(s.type);
      for (const t of (ev.surround && ev.surround.types) || []) warmTypes.add(t);
      for (const t of (ev.ambient && ev.ambient.types) || []) warmTypes.add(t);
    }
    // 賽博亡靈出戰時預先編譯友軍版本
    if (ctx.legion === 'cyber') this.renderer.warm([...new Set(game.progression.profile.cyberArmy)].map((t) => game.data.monsters.monsters[t].model), ['friendly']);
    this.renderer.warm([...warmTypes].filter((t) => game.data.monsters.monsters[t]).map((t) => game.data.monsters.monsters[t].model), ['enemy']);
    game.cameraCtl.yaw = 0;
    game.cameraCtl.extraTarget = 0;
    game.cameraCtl.extraDist = 0;
    game.cameraCtl.snap(ctx.player.pos);
    game.cameraCtl.setOccluders(this.world.occluders);
    this._levelListener = (ev, pl) => { if (ev === 'levelUp' && this.game.mode === this) this.onLevelUp(pl.level); };
    game.progression.on(this._levelListener);
    this.frame = 0;
    // 開場
    ctx.player.setState('victory');
    ctx.player.stateT = 0;
    this.introT = 2.2;
    game.hud.showBattle(this);
    game.hud.chapterTitle(this.nightmare ? `${chapter.subtitle}・${this.nightmare.name}` : chapter.subtitle, chapter.name);
    game.audio.playMusic('battle');
    ctx.particles.emit({ x: st[0], y: 0.5, z: st[1] - 2, count: 60, radius: 1.5, speed: 2, up: 3, color: 0xa050ff, size: 0.5, life: 1.4 });
    // 若已有軍團配置，開場自動召喚（首次遊玩時軍團為空，必須親手建立）
    setTimeout(() => { if (!this.ended && this.game.mode === this) ctx.summon.summonLoadout(false); }, 2400);
    // 選了賽博軍團、但這張地圖還不能帶賽博亡靈：明確告知改由白骨軍團出戰
    const pr = game.progression;
    if (pr.hasServer() && pr.profile.legion === 'cyber' && ctx.legion !== 'cyber') {
      const why = !pr.profile.cyberArmy.length ? '賽博編組是空的' : '第一部的地圖要在第二部全破後才能帶賽博亡靈';
      setTimeout(() => { if (this.game.mode === this) game.hud.toast(`${why}：本關改由白骨軍團出戰`, 'warn'); }, 2600);
    }
  }

  // ================================================================ 事件回呼
  onEnemyKilled(u) {
    const ctx = this.ctx;
    const prog = ctx.progression;
    prog.profile.stats.kills++;
    prog.addExp(u.data.exp * (u.isElite ? 3 : 1) * (this.nightmare ? this.nightmare.reward : 1));
    ctx.loot.rollBone(u);
    ctx.items.rollDrop(u);
    ctx.spawn.onEnemyKilled(u);
    this._dataNecromancy(u);
    // 無貌者：被斬殺時分裂
    const sp = u.data.splitInto;
    if (sp && !u.phantom) for (let i = 0; i < sp.count; i++) { const a = Math.random() * Math.PI * 2; ctx.spawn.enqueue(sp.type, u.pos.x + Math.cos(a) * 0.8, u.pos.z + Math.sin(a) * 0.8, { aggro: true }); }
    ctx.hud.ko();
    if (u.isBoss) this.onBossKilled(u);
  }
  finishDeath(u) {
    const ctx = this.ctx;
    u.active = false;
    if (u.faction === 'enemy' && u.data.noBones) {
      // 千年前的瑟蕾娜／魔皇：被擊敗後化為光點，被時間送回原處（他們沒有死）
      const col = u.type === 'pastSelena' ? 0xffe090 : 0xff4030;
      ctx.particles.emit({ x: u.pos.x, y: 1.5, z: u.pos.z, count: 90, radius: 1, speed: 2, up: 3, color: col, size: 0.5, size1: 0.05, life: 1.6, drag: 0.4 });
      ctx.magic.beam({ x: u.pos.x, z: u.pos.z, radius: 1.4, height: 18, duration: 1.4, color: col });
    } else if (u.faction === 'enemy' && u.data.cyber) {
      // 賽博機械：火花、金屬碎片，被拘禁的靈魂殘響化為青色光點飄散
      ctx.particles.emit({ x: u.pos.x, y: 0.8 + u.y + (u.fly || 0), z: u.pos.z, count: u.isBoss ? 120 : 18, radius: 0.5 * u.scale * (u.isBoss ? 3 : 1), speed: 6, up: 3, color: 0xffb040, size: 0.22, size1: 0.02, life: 0.6, gravity: 9, colorJitter: 0.2 });
      ctx.particles.emit({ x: u.pos.x, y: 0.6 + (u.fly || 0), z: u.pos.z, count: u.isBoss ? 50 : 8, radius: 0.5 * u.scale, speed: 3, up: 2, color: 0x2a2c34, size: 0.5, life: 0.9, gravity: 6 });
      ctx.particles.emit({ x: u.pos.x, y: 1 + (u.fly || 0), z: u.pos.z, count: u.isBoss ? 80 : 8, radius: 0.5 * u.scale, speed: 0.6, up: 2.6, color: 0x38d8ff, size: 0.35, size1: 0.05, life: 1.4, drag: 0.6 });
      if (Math.random() < 0.4 || u.isBoss) ctx.audio.play('explode');
    } else if (u.faction === 'enemy' && (u.data.soulless || u.phantom)) {
      // 混沌生物／幻影：化為黑綠色的混沌霧氣，沒有骸骨也沒有靈魂
      ctx.particles.emit({ x: u.pos.x, y: 1 + u.y + (u.fly || 0), z: u.pos.z, count: u.isBoss ? 120 : 16, radius: 0.6 * u.scale * (u.isBoss ? 3 : 1), speed: 1.2, up: 1.6, color: u.phantom ? 0x8a40ff : 0x30ffc8, size: 0.5, size1: 0.1, life: 1.1, drag: 0.6, colorJitter: 0.3 });
      ctx.particles.emit({ x: u.pos.x, y: 0.4, z: u.pos.z, count: u.isBoss ? 40 : 6, radius: 0.5 * u.scale, speed: 2, up: 0.4, color: 0x101018, size: 0.6, life: 0.9 });
    } else if (u.faction === 'enemy') {
      // 骨骼散落 + 幽紫色靈魂消散
      ctx.bones.burst(u.pos.x, u.y + 0.4, u.pos.z, u.isBoss ? 30 : u.model === 'hound' ? 5 : 7, u.scale, u.isBoss ? 1.6 : 1);
      ctx.particles.emit({ x: u.pos.x, y: 1 + u.y, z: u.pos.z, count: u.isBoss ? 60 : 10, radius: 0.5 * u.scale, speed: 0.6, up: 2.8, color: 0x9a50ff, size: 0.45, size1: 0.1, life: 1.3, drag: 0.6 });
      if (Math.random() < 0.3) ctx.audio.play('boneBreak');
    } else if (u.data.cyber) {
      // 賽博亡靈倒下：資料化為青紫色光點，回到伺服器
      ctx.particles.emit({ x: u.pos.x, y: 1 + (u.fly || 0), z: u.pos.z, count: 22, radius: 0.5, speed: 1, up: 3, color: 0x38d8ff, size: 0.3, life: 1, colorJitter: 0.2 });
      ctx.particles.emit({ x: u.pos.x, y: 0.6, z: u.pos.z, count: 10, speed: 5, up: 3, color: 0xffb040, size: 0.18, life: 0.5, gravity: 8 });
    } else {
      ctx.particles.emit({ x: u.pos.x, y: 1, z: u.pos.z, count: 18, speed: 1, up: 2, color: 0xa050ff, size: 0.4, life: 1 });
      ctx.bones.burst(u.pos.x, u.y + 0.4, u.pos.z, 4, u.scale, 0.8);
    }
  }
  onSummonKilled(u) {
    this.ctx.summon.onDeath(u);
    this.ctx.hud.refreshArmy();
  }
  /** 撒拉弗（友軍）：在它附近倒下的敵人，會被複製成短暫的友方資料分身 */
  _dataNecromancy(u) {
    const ctx = this.ctx;
    if (u.isBoss || u.structure || u.mirror || u.phantom) return;
    const m = ctx.data.monsters.monsters[u.type];
    if (!m || !m.summon || !m.model) return;
    const sr = ctx.summons.find((s) => s.alive && !s.dying && s.type === 'seraph' && (s.pos.x - u.pos.x) ** 2 + (s.pos.z - u.pos.z) ** 2 < 81);
    if (!sr) return;
    if (ctx.summons.filter((s) => s.clone && s.alive).length >= 4) return;
    const c = ctx.summon.summon(u.type, u.pos.x, u.pos.z, { force: true, free: true, silent: true });
    if (!c) return;
    c.clone = true;
    c.expireT = 10;
    c.renderFaction = 'holoFriend';
    c.maxHp = c.hp = Math.max(40, Math.round(u.maxHp * 0.5));
    c.atk = Math.max(8, Math.round(sr.atk * 0.35));
    ctx.particles.emit({ x: sr.pos.x, y: 2.5, z: sr.pos.z, count: 1, speed: 0, up: 0, dir: [(u.pos.x - sr.pos.x) * 2, 0, (u.pos.z - sr.pos.z) * 2], color: 0xc8a0ff, size: 0.5, life: 0.5, drag: 0 });
  }
  onStructureDestroyed(u) {
    const ctx = this.ctx;
    u.alive = false;
    if (u.onDestroyed) u.onDestroyed(u);
    if (u.type === 'portal') {
      ctx.spawn.onPortalDestroyed(u);
      this.scene.remove(u.group);
      const ud = u.group.userData;
      const col = ud.cyber ? 0x40e8ff : ud.cauldron ? 0x7dff3a : ud.crystal || ud.soul ? 0xc060ff : ud.chaos ? 0x30ffc8 : ud.ancient ? 0xffd870 : 0xff4020;
      ctx.particles.emit({ x: u.pos.x, y: 2, z: u.pos.z, count: 80, speed: 9, up: 3, color: col, size: 0.6, life: 0.8 });
      if (ud.crystal) {
        for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; ctx.skills.spike(u.pos.x + Math.cos(a) * 2.2, u.pos.z + Math.sin(a) * 2.2, { scale: 0.6 + Math.random() * 0.4, dur: 1.2 }); }
        ctx.audio.play('crystal');
      }
      ctx.slashes.spawn({ x: u.pos.x, y: 0.3, z: u.pos.z, radius: 1, ring: true, grow: 8, color: col, duration: 0.6 });
      ctx.cameraCtl.shake(0.6);
      ctx.audio.play('explode');
      ctx.hud.toast(`${u.data.name}已摧毀！`, 'good');
      ctx.items.drop(Math.random() < 0.5 ? 'healthPotion' : 'soulChalice', u.pos.x, u.pos.z + 2.5);
      ctx.progression.addExp(60);
      ctx.player.energy = Math.min(100, ctx.player.energy + 15);
    } else if (u.type === 'altar') {
      ctx.hud.banner(`${u.data.name}遭到破壞！重新守護`, 'boss');
      ctx.audio.play('roar', { big: true });
      u.alive = true; u.hp = u.maxHp; u.dying = false;
      ctx.spawn.ev.remain = Math.min(ctx.spawn.event.duration, ctx.spawn.ev.remain + 15);
    }
    const i = ctx.structures.indexOf(u);
    if (i >= 0 && !u.alive) ctx.structures.splice(i, 1);
  }
  activateAltar(x, z, hp, name = '亡靈祭壇') {
    if (this.nightmare) hp = Math.round(hp * this.nightmare.atk); // 永夜模式：祭壇耐久跟著敵人攻擊倍率提高
    const u = new Unit();
    u.init('altar', { name, model: null, radius: 3, scale: 1, hp, atk: 0, speed: 0 }, 'friendly', { x, z });
    u.structure = true;
    u.state = 'idle';
    u.stateT = 1;
    u.superArmor = true;
    u.armor = 0.5; // 祭壇受到的傷害減半
    this.altar = u;
    this.ctx.structures.push(u);
    this.ctx.magic.circle({ x, z, radius: 6, duration: 40, spin: 0.5 });
    this.ctx.hud.setAltar(u);
  }
  altarSurvived() {
    const ctx = this.ctx;
    ctx.hud.banner(`${this.altar ? this.altar.data.name : '祭壇'}守護成功`, 'good');
    ctx.progression.addExp(150);
    ctx.loot.crystalsGained += 40; ctx.progression.profile.boneCrystals += 40;
    ctx.hud.notify('骨晶 +40', 'loot');
    if (this.altar) {
      ctx.particles.emit({ x: this.altar.pos.x, y: 3, z: this.altar.pos.z, count: 120, speed: 10, up: 4, color: 0xc080ff, size: 0.6, life: 1 });
      const i = ctx.structures.indexOf(this.altar); if (i >= 0) ctx.structures.splice(i, 1);
    }
    this.altar = null;
    ctx.hud.setAltar(null);
    // 祭壇賜福：恢復與能量
    ctx.player.hp = ctx.player.maxHp; ctx.player.mp = ctx.player.maxMp;
    ctx.player.energy = Math.min(100, ctx.player.energy + 40);
    const ap = ctx.spawn.event && ctx.spawn.event.altar;
    if (ap) ctx.items.drop('soulChalice', ap[0], ap[1] + 4);
  }
  purgeSuccess(bonus) {
    const ctx = this.ctx;
    ctx.hud.banner('限時殲滅成功！', 'good');
    if (bonus && bonus.boneCrystals) { ctx.progression.profile.boneCrystals += bonus.boneCrystals; ctx.loot.crystalsGained += bonus.boneCrystals; ctx.hud.notify(`骨晶 +${bonus.boneCrystals}`, 'loot'); }
    ctx.progression.addExp(120);
  }
  /** 第七章：拾取記憶碎片（記錄在白骨王座的「亡靈大戰戰史」） */
  onFragment(i, x, z) {
    const ctx = this.ctx;
    const f = ctx.data.story.warFragments[i];
    if (!f) return;
    const p = ctx.progression.profile;
    if (!Array.isArray(p.warChronicle)) p.warChronicle = [];
    const isNew = !p.warChronicle.includes(f.id);
    if (isNew) p.warChronicle.push(f.id);
    ctx.hud.say(`記憶碎片・${f.title}`, f.text, 7, 'memory');
    ctx.hud.notify(`記憶碎片 ${p.warChronicle.length}/${ctx.data.story.warFragments.length}${isNew ? '' : '（已收錄）'}`, 'loot');
    ctx.particles.emit({ x, y: 1.3, z, count: 30, radius: 0.5, speed: 3, up: 2, color: 0xffe090, size: 0.4, life: 1 });
    ctx.audio.play('crystal');
  }
  setBoss(boss, name) {
    this.boss = boss;
    this.bossDefeated = false; // 第七章一關有多個 Boss
    this.bossActive = true;
    this.ctx.hud.setBoss(boss, name);
    this.game.cameraCtl.setExtra(boss.cameraExtra || 5);
    this.game.cameraCtl.shake(0.8);
    this.ctx.audio.play('bossAppear');
    this.game.audio.playMusic('boss');
    this.bossName = name;
    this.renderer.warm([boss.model], ['enemy']);
  }
  onBossKilled(u) {
    this.bossDefeated = true;
    // 伏筆：前五章的 Boss 倒下時，一縷紫黑色的混沌之絲從體內抽離、飄向天空
    if (!u.data.soulless && !u.data.cyber) {
      const x = u.pos.x, z = u.pos.z, ctx = this.ctx;
      for (let i = 0; i < 26; i++) ctx.skills.after(0.6 + i * 0.09, () => {
        const w = Math.sin(i * 0.7) * 0.6;
        ctx.particles.emit({ x: x + w, y: 1.5 + i * 0.25, z: z + Math.cos(i * 0.5) * 0.4, count: 2, speed: 0.2, up: 7, color: i % 3 ? 0x5a20a0 : 0x30ffc8, size: 0.35, size1: 0.05, life: 1.6, drag: 0 });
      });
    }
    // 千年前的瑟蕾娜／魔皇被擊敗時的對白
    if (u.data.defeatLines) for (const l of u.data.defeatLines) this.ctx.hud.say(l[0], l[1], l[2] || 4);
    this.bossActive = false;
    this.ctx.hud.setBoss(null);
    this.game.cameraCtl.setExtra(0);
    this.ctx.hud.banner(`${this.bossName || u.data.name} 已被擊敗`, 'good');
    this.game.loop.hitStop(0.35, 0.1);
    this.game.cameraCtl.shake(1);
    this.game.audio.playMusic('battle');
  }
  onCapture(type) {
    if (this.bossDefeated && this.chapter.boss === type) this.bossCaptured = true;
  }
  onLevelUp(level) {
    const ctx = this.ctx;
    const prevCap = ctx.player.stats.summonCap, prevSoul = ctx.player.stats.soulCap;
    ctx.player.applyStats(ctx.progression.stats());
    ctx.player.hp = ctx.player.maxHp;
    ctx.player.mp = ctx.player.maxMp;
    const st = ctx.player.stats;
    let extra = '';
    if (st.summonCap > prevCap || st.soulCap > prevSoul) extra = `召喚上限 ${st.summonCap}・靈魂容量 ${st.soulCap}`;
    ctx.hud.levelUp(level, extra, ctx.progression.title());
    ctx.audio.play('levelUp');
    ctx.particles.emit({ x: ctx.player.pos.x, y: 0.2, z: ctx.player.pos.z, count: 80, radius: 1, speed: 3, up: 6, color: 0xffd070, size: 0.4, life: 1.2 });
    ctx.magic.beam({ x: ctx.player.pos.x, z: ctx.player.pos.z, radius: 1.4, height: 12, duration: 1.2, color: 0xffc860, follow: ctx.player.pos });
    this.game.autosave();
  }
  onPlayerDeath() {
    if (this.ended) return;
    this.ended = true;
    this.ctx.audio.play('death');
    this.game.audio.playMusic(null);
    this.game.autosave();
    setTimeout(() => { if (this.game.mode === this) { this.game.hud.clearSay(); this.game.hud.showDefeat(this); } }, 2200); // 已離開此關卡時不再彈出
  }
  victory() {
    if (this.ended) return;
    this.ended = true;
    const ctx = this.ctx;
    const prof = ctx.progression.profile;
    ctx.player.setState('victory');
    ctx.player.invulnT = 999;
    const baseReward = this.chapter.reward || { exp: 0, boneCrystals: 0 };
    const nm = this.nightmare;
    const reward = nm ? { exp: Math.round(baseReward.exp * nm.reward), boneCrystals: Math.round(baseReward.boneCrystals * nm.reward) } : baseReward;
    const prev = prof.stages[this.chapter.id];
    const first = !prev || !prev.cleared;
    const time = this.elapsed;
    if (!nm) prof.stages[this.chapter.id] = { cleared: true, bestTime: prev && prev.bestTime ? Math.min(prev.bestTime, time) : time, clears: (prev?.clears || 0) + 1 };
    let nightmareUp = 0;
    let runeGained = null;
    if (nm) {
      ctx.items.collectGems();
      // 永夜模式：通關獎勵寶石，並開放下一階
      ctx.items.rollGem(nm, true);
      // 永夜模式通關：取得流派符文（優先目前流派，全部取得後不再掉落）
      runeGained = ctx.progression.grantSchoolRune();
      const tiers = this.game.data.gems.nightmare.tiers.length;
      if (nm.tier >= ctx.progression.nightmareUnlocked() && nm.tier < tiers) { prof.nightmareMax = nm.tier + 1; nightmareUp = nm.tier + 1; }
      prof.nightmareBest = prof.nightmareBest || {};
      prof.nightmareBest[this.chapter.id] = Math.max(prof.nightmareBest[this.chapter.id] || 0, nm.tier);
    }
    ctx.loot.collectAllChips();
    const gemFirst = !nm && first && this.chapter.id === this.game.data.gems.unlockChapter;
    // 第八章：取得地堡的亡靈伺服器
    const serverFirst = !nm && !!this.chapter.grantsServer && !ctx.progression.hasServer();
    if (serverFirst) ctx.progression.grantServer();
    prof.castleStage = Math.max(prof.castleStage, this.chapter.index);
    prof.boneCrystals += reward.boneCrystals;
    if (ctx.combat.maxCombo > prof.stats.maxCombo) prof.stats.maxCombo = ctx.combat.maxCombo;
    ctx.progression.addExp(reward.exp);
    this.game.audio.playMusic(null);
    ctx.audio.play('victory');
    ctx.hud.banner(`${this.chapter.name} 解放`, 'victory');
    this.game.autosave();
    const result = { time, kos: ctx.combat.kos, maxCombo: ctx.combat.maxCombo, captures: this.stageCaptures, crystals: ctx.loot.crystalsGained + reward.boneCrystals, exp: reward.exp, first: first && !nm, level: prof.level, nightmare: nm, gems: this.gemsGained.slice(), nightmareUp, rune: runeGained, gemFirst, serverFirst, chips: ctx.loot.chipsGained || 0, finale: !nm && first && !!this.chapter.final, endingSlides: !nm && first ? this.chapter.endingSlides || null : null, endingNote: this.chapter.endingNote || '' };
    setTimeout(() => { if (this.game.mode === this) { this.game.hud.clearSay(); this.game.hud.showResults(this, result); } }, 2600); // 已離開此關卡時不再彈出
  }

  // ================================================================ 主更新
  update(dt, rawDt) {
    const ctx = this.ctx;
    const game = this.game;
    const inp = game.input;
    this.frame++;
    ctx.time += dt;
    if (!this.ended) this.elapsed += rawDt;
    ctx.progression.profile.stats.playTime += rawDt;
    ctx.uiBlocking = game.hud.isBlocking();

    // 滑鼠地面座標
    _ray.setFromCamera(inp.mouse, game.camera);
    ctx.mouseGround = _ray.ray.intersectPlane(_plane, _hit) ? _hit : null;

    // 指令鍵
    if (!ctx.uiBlocking && ctx.player.alive && !this.ended) {
      if (inp.wasPressed('KeyQ')) ctx.army.commandFocus();
      if (inp.wasPressed('KeyE')) ctx.army.commandReturn();
      if (inp.wasPressed('KeyR')) ctx.army.cycleMode();
      if (inp.wasPressed('Digit1') || inp.wasPressed('Numpad1')) ctx.items.use('healthPotion');
      if (inp.wasPressed('Digit2') || inp.wasPressed('Numpad2')) ctx.items.use('soulChalice');
    }
    if (inp.wasPressed('Tab')) game.hud.toggleBestiary(this);
    if (inp.wasPressed('KeyM')) game.hud.toggleMap();
    if (inp.wasPressed('Escape')) game.hud.togglePause(this);
    if (inp.wasPressed('Backquote') || inp.wasPressed('F3')) game.togglePerf();
    if (!ctx.uiBlocking) {
      if (inp.wheel) game.cameraCtl.zoom(inp.wheel);
      if (inp.dragDX) game.cameraCtl.rotate(-inp.dragDX * 0.006);
      if (inp.isDown('KeyZ')) game.cameraCtl.rotate(rawDt * 1.6);
      if (inp.isDown('KeyX')) game.cameraCtl.rotate(-rawDt * 1.6);
    }
    if (game.paused) { this.render(); return; }

    // 開場甦醒
    if (this.introT > 0) {
      this.introT -= dt;
      if (this.introT <= 0) { ctx.player.setState('idle'); ctx.spawn.start(this.chapter); ctx.hud.tip('WASD 移動・J/左鍵 攻擊・K/右鍵 蓄力・F 收伏骸骨'); }
    }

    // 空間網格重建
    const grid = ctx.grid;
    grid.clear();
    for (const e of ctx.enemies) if (e.active && !e.dying) grid.insert(e);
    for (const s of ctx.summons) if (s.active && !s.dying) grid.insert(s);
    for (const s of ctx.structures) if (s.alive) grid.insert(s);

    ctx.player.update(dt);
    ctx.army.update(dt);
    // AI：依距離決定思考頻率，分批處理
    const pp = ctx.player.pos;
    const f = this.frame;
    for (let i = 0; i < ctx.enemies.length; i++) {
      const e = ctx.enemies[i];
      if (!e.active) continue;
      const d2 = (e.pos.x - pp.x) ** 2 + (e.pos.z - pp.z) ** 2;
      const every = d2 < 625 ? 2 : d2 < 2500 ? 4 : 8;
      e.time = ctx.time;
      e.update(dt, ctx, (f + e.aiTick) % every === 0);
    }
    for (let i = 0; i < ctx.summons.length; i++) {
      const s = ctx.summons[i];
      if (!s.active) continue;
      // 撒拉弗的資料分身：時間到就消散
      if (s.expireT !== undefined && (s.expireT -= dt) <= 0 && s.alive) {
        ctx.particles.emit({ x: s.pos.x, y: 1 + (s.fly || 0), z: s.pos.z, count: 18, radius: 0.5 * s.scale, speed: 1, up: 2.5, color: 0xb070ff, size: 0.3, life: 0.8 });
        s.alive = false; s.active = false;
        continue;
      }
      s.time = ctx.time;
      s.update(dt, ctx, (f + s.aiTick) % 3 === 0);
    }
    // 移除已結束的單位（回收至物件池）
    let w = 0;
    for (let i = 0; i < ctx.enemies.length; i++) { const e = ctx.enemies[i]; if (e.active) ctx.enemies[w++] = e; else ctx.spawn.release(e); }
    ctx.enemies.length = w;
    w = 0;
    for (let i = 0; i < ctx.summons.length; i++) { const s = ctx.summons[i]; if (s.active) ctx.summons[w++] = s; else ctx.summon.release(s); }
    ctx.summons.length = w;

    ctx.combat.update(dt);
    ctx.skills.update(dt);
    ctx.school.update(dt);
    ctx.summon.update(dt);
    ctx.loot.update(dt);
    ctx.items.update(dt);
    ctx.capture.update(dt);
    ctx.spawn.update(dt);
    if (ctx.alert && !this.ended) ctx.alert.update(dt);
    if (ctx.defense && !this.ended) ctx.defense.update(dt);
    ctx.particles.update(dt);
    ctx.bones.update(dt);
    ctx.slashes.update(dt);
    ctx.magic.update(dt);
    this.world.update(dt, ctx, ctx.time);
    game.cameraCtl.update(rawDt, ctx.player.pos);
    if (this.altar && this.altar.flash > 0) this.altar.flash -= dt * 4;
    game.hud.updateBattle(this, rawDt);
    this.render();
  }
  render() {
    const all = this._units || (this._units = []);
    all.length = 0;
    for (const e of this.ctx.enemies) all.push(e);
    for (const s of this.ctx.summons) all.push(s);
    this.renderer.render(all, this.game.camera, this.ctx.time);
    this.game.renderScene(this.scene);
  }
  get enemyCount() { let n = 0; for (const e of this.ctx.enemies) if (!e.dying) n++; return n; }

  dispose() {
    if (this.ctx.alert) { this.ctx.alert.dispose(); this.ctx.alert = null; }
    this.ctx.defense = null;
    const ctx = this.ctx;
    const pl = this.game.progression.listeners;
    const i = pl.indexOf(this._levelListener);
    if (i >= 0) pl.splice(i, 1);
    ctx.skills.clear();
    ctx.school.dispose();
    ctx.spawn.clear();
    ctx.loot.clear();
    ctx.items.clear();
    ctx.magic.clear();
    ctx.slashes.clear();
    this.renderer.dispose();
    ctx.player.dispose();
    this.world.dispose();
    ctx.particles.dispose(this.scene);
    this.game.cameraCtl.setOccluders([]);
    this.scene.clear();
  }
}
