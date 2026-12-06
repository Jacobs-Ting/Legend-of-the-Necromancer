// 角色養成：等級、經驗、屬性、軍團上限、魔物收藏與升級、天賦、武器
export function defaultProfile() {
  return {
    version: 1,
    level: 1,
    exp: 0,
    talentPoints: 0,
    talents: {},
    weaponTier: 1,
    weaponEnhance: 0, // 強化等級 +0～+10
    weaponRunes: [null, null, null], // 符文槽（符文 id）
    weaponFailStreak: 0, // 連續強化失敗次數（提高下次成功率）
    boneCrystals: 0,
    collection: {}, // type -> { level, exp, bones, firstAt }
    army: [], // 出戰配置（魔物種類陣列，可重複）
    seen: {}, // 曾遭遇的魔物（首次掉落加成用）
    stages: {},
    stats: { kills: 0, captures: 0, playTime: 0, maxCombo: 0 },
    settings: { quality: 'medium', bgm: 0.55, sfx: 0.8, mute: false, perf: false },
    castleStage: 0,
  };
}

export class ProgressionSystem {
  constructor(data, profile) {
    this.data = data;
    this.profile = profile || defaultProfile();
    // 舊存檔欄位補齊
    const d = defaultProfile();
    for (const k of Object.keys(d)) if (this.profile[k] === undefined) this.profile[k] = d[k];
    for (const k of Object.keys(d.settings)) if (this.profile.settings[k] === undefined) this.profile.settings[k] = d.settings[k];
    if (!Array.isArray(this.profile.weaponRunes)) this.profile.weaponRunes = [null, null, null];
    while (this.profile.weaponRunes.length < 3) this.profile.weaponRunes.push(null);
    this.listeners = [];
  }
  on(fn) { this.listeners.push(fn); }
  emit(ev, payload) { for (const f of this.listeners) f(ev, payload); }

  // ---------------- 等級與經驗
  expToNext(lv = this.profile.level) {
    const c = this.data.levels.player.expCurve;
    return Math.round(c.base * Math.pow(lv, c.pow));
  }
  addExp(n) {
    const p = this.profile;
    const max = this.data.levels.player.maxLevel;
    if (p.level >= max) return 0;
    p.exp += Math.round(n);
    let ups = 0;
    while (p.level < max && p.exp >= this.expToNext()) {
      p.exp -= this.expToNext();
      p.level++;
      p.talentPoints += this.data.levels.player.talentPointsPerLevel;
      ups++;
    }
    if (ups) this.emit('levelUp', { level: p.level });
    return ups;
  }
  title() {
    let t = '';
    for (const r of this.data.levels.titles) if (this.profile.level >= r.level) t = r.title;
    return t;
  }

  // ---------------- 天賦
  talentRank(id) { return this.profile.talents[id] || 0; }
  talentStat(stat) {
    let v = 0;
    for (const tree of Object.values(this.data.skills.talents)) {
      for (const n of tree.nodes) if (n.stat === stat) v += this.talentRank(n.id) * n.per;
    }
    return v;
  }
  learnTalent(id) {
    const p = this.profile;
    let node = null;
    for (const tree of Object.values(this.data.skills.talents)) for (const n of tree.nodes) if (n.id === id) node = n;
    if (!node || p.talentPoints <= 0 || this.talentRank(id) >= node.max) return false;
    p.talents[id] = this.talentRank(id) + 1;
    p.talentPoints--;
    return true;
  }
  resetTalents() {
    let spent = 0;
    for (const v of Object.values(this.profile.talents)) spent += v;
    this.profile.talents = {};
    this.profile.talentPoints += spent;
  }

  // ---------------- 武器
  weapon() { return this.data.skills.weapons[this.profile.weaponTier - 1]; }
  nextWeapon() { return this.data.skills.weapons[this.profile.weaponTier] || null; }
  get wu() { return this.data.skills.weaponUpgrade; }
  /** 進化條件：需要目前武器強化至指定等級 */
  canEvolve() {
    const nw = this.nextWeapon();
    if (!nw) return { ok: false, reason: '已達最高階' };
    if (this.profile.weaponEnhance < this.wu.evolveRequire) return { ok: false, reason: `需先強化至 +${this.wu.evolveRequire}` };
    if (this.profile.boneCrystals < nw.cost) return { ok: false, reason: `骨晶不足（需要 ${nw.cost}）` };
    return { ok: true };
  }
  upgradeWeapon() {
    if (!this.canEvolve().ok) return false;
    const nw = this.nextWeapon();
    this.profile.boneCrystals -= nw.cost;
    this.profile.weaponTier++;
    this.profile.weaponEnhance = Math.floor(this.profile.weaponEnhance * this.wu.evolveKeepRatio);
    this.profile.weaponFailStreak = 0;
    return true;
  }
  // ---------------- 強化
  enhanceCost() {
    const e = this.profile.weaponEnhance;
    if (e >= this.wu.maxEnhance) return null;
    return Math.round(this.wu.enhanceCost[e] * (1 + this.wu.costTierMult * (this.profile.weaponTier - 1)));
  }
  enhanceRate() {
    const e = this.profile.weaponEnhance;
    if (e >= this.wu.maxEnhance) return 0;
    return Math.min(1, this.wu.successRate[e] + this.wu.failBonus * (this.profile.weaponFailStreak || 0));
  }
  /** 執行強化：回傳 { ok, success, reason } */
  enhanceWeapon(roll = Math.random()) {
    const cost = this.enhanceCost();
    if (cost === null) return { ok: false, reason: '已達最高強化 +10' };
    if (this.profile.boneCrystals < cost) return { ok: false, reason: `骨晶不足（需要 ${cost}）` };
    this.profile.boneCrystals -= cost;
    const success = roll < this.enhanceRate();
    if (success) { this.profile.weaponEnhance++; this.profile.weaponFailStreak = 0; }
    else this.profile.weaponFailStreak = (this.profile.weaponFailStreak || 0) + 1;
    return { ok: true, success };
  }
  // ---------------- 符文
  runeSlots() { return this.wu.runeSlotsByTier[this.profile.weaponTier - 1] || 1; }
  rune(id) { return this.wu.runes.find((r) => r.id === id) || null; }
  engraveRune(slot, id) {
    if (slot >= this.runeSlots()) return { ok: false, reason: '符文槽尚未解鎖' };
    if (!this.rune(id)) return { ok: false, reason: '未知的符文' };
    if (this.profile.weaponRunes[slot] === id) return { ok: false, reason: '已鐫刻相同符文' };
    if (this.profile.boneCrystals < this.wu.runeCost) return { ok: false, reason: `骨晶不足（需要 ${this.wu.runeCost}）` };
    this.profile.boneCrystals -= this.wu.runeCost;
    this.profile.weaponRunes[slot] = id;
    return { ok: true };
  }
  runeStat(stat) {
    let v = 0;
    const slots = this.runeSlots();
    (this.profile.weaponRunes || []).forEach((id, i) => { const r = id && i < slots ? this.rune(id) : null; if (r && r.stat === stat) v += r.value; });
    return v;
  }
  weaponLabel() { const e = this.profile.weaponEnhance || 0; return `${this.weapon().name}${e ? ` +${e}` : ''}`; }

  // ---------------- 女主角最終屬性
  stats() {
    const L = this.data.levels.player;
    const lv = this.profile.level;
    const w = this.weapon();
    const atkPct = this.talentStat('atkPct');
    const cap = this.armyCap();
    const enh = this.profile.weaponEnhance || 0;
    const wu = this.wu;
    const skillPct = this.runeStat('skillPct');
    return {
      maxHp: Math.round(L.base.hp + L.perLevel.hp * (lv - 1)),
      maxMp: Math.round(L.base.mp + L.perLevel.mp * (lv - 1)),
      atk: Math.round((L.base.atk + L.perLevel.atk * (lv - 1) + w.atkBonus) * (1 + atkPct) * (1 + wu.atkPctPerLevel * enh)),
      def: Math.round(L.base.def + L.perLevel.def * (lv - 1)),
      crit: Math.min(0.75, L.base.crit + w.critBonus + this.talentStat('crit') + this.runeStat('crit')),
      critDmg: L.base.critDmg + this.talentStat('critDmg') + wu.critDmgPerLevel * enh,
      speed: L.base.speed,
      mpRegen: L.base.mpRegen * (1 + this.talentStat('mpRegen') + this.runeStat('mpRegen')),
      summonCap: cap.summonCap,
      soulCap: cap.soulCap,
      summonPower: 1 + this.talentStat('summonAtk') + this.runeStat('summonAtk'),
      summonHp: 1 + this.talentStat('summonHp'),
      chargePct: 1 + this.talentStat('chargePct') + skillPct,
      magicPct: 1 + this.talentStat('magicPct') + skillPct,
      lifesteal: this.runeStat('lifesteal'),
      enhance: enh,
      gripTime: this.talentStat('gripTime'),
      energyGain: 1 + this.talentStat('energyGain'),
      rangeMult: w.rangeMult,
    };
  }
  armyCap(lv = this.profile.level) {
    let row = this.data.levels.armyCaps[0];
    for (const r of this.data.levels.armyCaps) if (lv >= r.level) row = r;
    return {
      summonCap: row.summonCap + Math.round(this.talentStat('summonCap')),
      soulCap: row.soulCap + Math.round(this.talentStat('soulCap')),
    };
  }

  // ---------------- 魔物收藏
  monster(type) { return this.data.monsters.monsters[type]; }
  owned(type) { return this.profile.collection[type]; }
  /** 收伏骸骨：首次解鎖，重複取得增加養成經驗 */
  captureBone(type) {
    const p = this.profile;
    const ml = this.data.monsters.monsterLevel;
    p.stats.captures++;
    let c = p.collection[type];
    if (!c) {
      c = p.collection[type] = { level: 1, exp: 0, bones: 1, firstAt: Date.now() };
      return { first: true, levelUp: false, entry: c };
    }
    c.bones++;
    let levelUp = false;
    if (c.level < ml.maxLevel) {
      c.exp += ml.expPerBone;
      while (c.level < ml.maxLevel && c.exp >= ml.expToNext[c.level - 1]) {
        c.exp -= ml.expToNext[c.level - 1];
        c.level++;
        levelUp = true;
      }
    }
    return { first: false, levelUp, entry: c };
  }
  monsterExpToNext(type) {
    const c = this.owned(type);
    const ml = this.data.monsters.monsterLevel;
    if (!c || c.level >= ml.maxLevel) return null;
    return ml.expToNext[c.level - 1];
  }
  /** 召喚版本的屬性 */
  summonStats(type) {
    const m = this.monster(type);
    const c = this.owned(type) || { level: 1 };
    const ml = this.data.monsters.monsterLevel;
    const grow = 1 + ml.statGrowth * (c.level - 1);
    const st = this.stats();
    return {
      hp: Math.round(m.hp * m.summon.hpMult * grow * st.summonHp),
      atk: Math.round(m.atk * m.summon.atkMult * grow * st.summonPower),
      speed: m.speed,
      level: c.level,
      skillUnlocked: c.level >= ml.skillUnlockLevel,
      advanced: c.level >= ml.advancedLookLevel,
      scale: (m.summon.scale ?? m.scale) * (c.level >= ml.advancedLookLevel ? 1.1 : 1),
    };
  }
  canSummonType(type) {
    const m = this.monster(type);
    if (!this.owned(type)) return { ok: false, reason: '尚未收伏' };
    if (this.profile.level < m.unlockLevel) return { ok: false, reason: `需要等級 Lv.${m.unlockLevel}` };
    return { ok: true };
  }
  /** 驗證軍團配置是否符合召喚上限與靈魂容量 */
  armyUsage(list = this.profile.army) {
    let souls = 0;
    for (const t of list) souls += this.monster(t).soulCost;
    return { count: list.length, souls };
  }
  canAddToArmy(type, list = this.profile.army) {
    const chk = this.canSummonType(type);
    if (!chk.ok) return chk;
    const cap = this.armyCap();
    const u = this.armyUsage(list);
    if (u.count + 1 > cap.summonCap) return { ok: false, reason: '已達召喚數量上限' };
    if (u.souls + this.monster(type).soulCost > cap.soulCap) return { ok: false, reason: '靈魂容量不足' };
    return { ok: true };
  }
  /** 等級變動後修正超出限制的配置 */
  sanitizeArmy() {
    const out = [];
    for (const t of this.profile.army) if (this.monster(t) && this.canAddToArmy(t, out).ok) out.push(t);
    this.profile.army = out;
  }
}
