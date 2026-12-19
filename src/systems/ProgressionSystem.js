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
    // 寶石系統（第四章通關後開放）
    gems: [], // 寶石背包：{ uid, type, q }
    weaponGem: null, // 鑲嵌中的寶石 { uid, type, q }
    gemIntroDone: false,
    gemSeq: 1,
    nightmareMax: 0, // 已開放的最高永夜階級（0 = 尚未開放）
    schoolRunes: [], // 已取得的流派符文（永夜模式通關獲得）
    schoolRuneSlot: {}, // 各流派在第 3 符文槽鐫刻的流派符文：{ berserker, archer, hexer }
    secrets: {}, // 解鎖的秘密劇情（第十章：低警戒竊聽）
    // 第二部：賽博亡靈（第八章通關後取得亡靈伺服器）
    serverLevel: 0, // 0 = 尚未取得伺服器
    chips: {}, // 撿到但尚未匯入伺服器的晶片：type -> 數量
    cyberArmy: [], // 賽博亡靈出戰編組
    legion: 'bone', // 玩家選擇的出戰軍團：'bone' | 'cyber'（兩者互斥）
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
    if (!Array.isArray(this.profile.gems)) this.profile.gems = [];
    if (!this.profile.chips || typeof this.profile.chips !== 'object') this.profile.chips = {};
    if (!this.profile.secrets || typeof this.profile.secrets !== 'object') this.profile.secrets = {};
    if (!Array.isArray(this.profile.cyberArmy)) this.profile.cyberArmy = [];
    this._migrateRunes();
    this.listeners = [];
  }
  on(fn) { this.listeners.push(fn); }
  emit(ev, payload) { for (const f of this.listeners) f(ev, payload); }

  // ---------------- 寶石與流派
  get gd() { return this.data.gems; }
  gemUnlocked() { return !!this.profile.stages[this.gd.unlockChapter]?.cleared; }
  gemType(type) { return this.gd.types[type]; }
  gemLabel(g) { return g ? `${this.gd.qualities[g.q].name}${this.gemType(g.type).name}` : '（無）'; }
  /** 目前流派：'berserker' | 'archer' | 'hexer' | null */
  school() {
    const g = this.profile.weaponGem;
    return g && this.gemUnlocked() ? this.gemType(g.type).school : null;
  }
  schoolInfo() {
    const g = this.profile.weaponGem;
    if (!g || !this.gemUnlocked()) return null;
    const t = this.gemType(g.type);
    return { ...t, type: g.type, q: g.q, qName: this.gd.qualities[g.q].name };
  }
  /** 依鑲嵌寶石品質取值（陣列）或直接回傳數值 */
  gemVal(v) { return Array.isArray(v) ? v[Math.max(0, Math.min(v.length - 1, this.profile.weaponGem ? this.profile.weaponGem.q : 0))] : v; }
  addGem(type, q) {
    const g = { uid: this.profile.gemSeq++, type, q: Math.max(0, Math.min(4, q)) };
    this.profile.gems.push(g);
    this.emit('gem', g);
    return g;
  }
  socketGem(uid) {
    const p = this.profile;
    const i = p.gems.findIndex((g) => g.uid === uid);
    if (i < 0) return { ok: false, reason: '找不到寶石' };
    const [g] = p.gems.splice(i, 1);
    if (p.weaponGem) p.gems.push(p.weaponGem);
    p.weaponGem = g;
    return { ok: true, gem: g };
  }
  unsocketGem() {
    const p = this.profile;
    if (!p.weaponGem) return { ok: false, reason: '武器上沒有寶石' };
    p.gems.push(p.weaponGem);
    p.weaponGem = null;
    return { ok: true };
  }
  gemCount(type, q) { return this.profile.gems.filter((g) => g.type === type && g.q === q).length; }
  synthCost(q) { return q < 4 ? this.gd.synthCost[q] : null; }
  canSynth(type, q) {
    if (q >= 4) return { ok: false, reason: '已是最高品質' };
    if (this.gemCount(type, q) < this.gd.synthNeed) return { ok: false, reason: `需要 ${this.gd.synthNeed} 顆` };
    if (this.profile.boneCrystals < this.synthCost(q)) return { ok: false, reason: '骨晶不足' };
    return { ok: true };
  }
  synthGem(type, q) {
    const c = this.canSynth(type, q);
    if (!c.ok) return c;
    const p = this.profile;
    let n = this.gd.synthNeed;
    p.gems = p.gems.filter((g) => !(n > 0 && g.type === type && g.q === q && n--));
    p.boneCrystals -= this.synthCost(q);
    return { ok: true, gem: this.addGem(type, q + 1) };
  }
  /** 永夜模式：最高可挑戰階級 */
  nightmareUnlocked() { return this.gemUnlocked() ? Math.max(1, this.profile.nightmareMax || 0) : 0; }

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
  // 第 1、2 槽：通用符文（骨晶鐫刻，不可重複）；第 3 槽：流派符文槽（依目前寶石流派切換）
  runeSlots() { return this.wu.runeSlotsByTier[this.profile.weaponTier - 1] || 1; }
  genericSlots() { return Math.min(2, this.runeSlots()); }
  schoolSlotOpen() { return this.runeSlots() >= 3; }
  rune(id) { return this.wu.runes.find((r) => r.id === id) || this.schoolRuneDef(id); }
  schoolRuneDef(id) { return (this.wu.schoolRunes || []).find((r) => r.id === id) || null; }
  schoolRunesOf(school) { return (this.wu.schoolRunes || []).filter((r) => r.school === school); }
  ownsSchoolRune(id) { return (this.profile.schoolRunes || []).includes(id); }
  /** 目前生效的流派符文（需：第 3 槽已開、已鑲嵌寶石、該流派已鐫刻） */
  activeSchoolRune() {
    const sc = this.school();
    if (!sc || !this.schoolSlotOpen()) return null;
    const id = (this.profile.schoolRuneSlot || {})[sc];
    const r = id && this.schoolRuneDef(id);
    return r && r.school === sc && this.ownsSchoolRune(id) ? r : null;
  }
  engraveSchoolRune(id) {
    const r = this.schoolRuneDef(id);
    const sc = this.school();
    if (!r) return { ok: false, reason: '未知的符文' };
    if (!sc) return { ok: false, reason: '需先鑲嵌寶石' };
    if (!this.schoolSlotOpen()) return { ok: false, reason: `武器第 ${this.wu.schoolRuneTier} 階才會開啟流派符文槽` };
    if (r.school !== sc) return { ok: false, reason: '流派不符' };
    if (!this.ownsSchoolRune(id)) return { ok: false, reason: '尚未取得此符文（永夜模式通關獲得）' };
    if (this.profile.schoolRuneSlot[sc] === id) return { ok: false, reason: '已鐫刻相同符文' };
    if (this.profile.boneCrystals < this.wu.schoolRuneCost) return { ok: false, reason: `骨晶不足（需要 ${this.wu.schoolRuneCost}）` };
    this.profile.boneCrystals -= this.wu.schoolRuneCost;
    this.profile.schoolRuneSlot[sc] = id;
    return { ok: true };
  }
  /** 永夜模式通關：取得一個尚未擁有的流派符文（優先目前流派）；全部取得後回傳 null */
  grantSchoolRune() {
    const all = this.wu.schoolRunes || [];
    const owned = this.profile.schoolRunes;
    const sc = this.school();
    let pool = all.filter((r) => r.school === sc && !owned.includes(r.id));
    if (!pool.length) pool = all.filter((r) => !owned.includes(r.id));
    if (!pool.length) return null;
    const r = pool[Math.floor(Math.random() * pool.length)];
    owned.push(r.id);
    return r;
  }
  _migrateRunes() {
    const p = this.profile;
    if (!Array.isArray(p.schoolRunes)) p.schoolRunes = [];
    if (!p.schoolRuneSlot || typeof p.schoolRuneSlot !== 'object') p.schoolRuneSlot = {};
    const wr = p.weaponRunes;
    // 舊存檔：第 3 槽改為流派槽、通用符文不可重複 → 退還骨晶
    let refund = 0;
    if (wr[2]) { wr[2] = null; refund += this.data.skills.weaponUpgrade.runeCost; }
    if (wr[0] && wr[0] === wr[1]) { wr[1] = null; refund += this.data.skills.weaponUpgrade.runeCost; }
    if (refund) p.boneCrystals += refund;
  }
  engraveRune(slot, id) {
    if (slot >= this.genericSlots()) return { ok: false, reason: '符文槽尚未解鎖' };
    if (!this.wu.runes.find((r) => r.id === id)) return { ok: false, reason: '未知的符文' };
    if (this.profile.weaponRunes[slot] === id) return { ok: false, reason: '已鐫刻相同符文' };
    if (this.profile.weaponRunes.some((x, i) => i !== slot && i < 2 && x === id)) return { ok: false, reason: '同一種通用符文只能鐫刻一個' };
    if (this.profile.boneCrystals < this.wu.runeCost) return { ok: false, reason: `骨晶不足（需要 ${this.wu.runeCost}）` };
    this.profile.boneCrystals -= this.wu.runeCost;
    this.profile.weaponRunes[slot] = id;
    return { ok: true };
  }
  runeStat(stat) {
    let v = 0;
    const slots = this.genericSlots();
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
      crit: Math.min(0.75, L.base.crit + w.critBonus + this.talentStat('crit') + this.runeStat('crit') + (this.school() === 'archer' ? this.gemVal(this.gd.types.emerald.critBonus) : 0)),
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
    const res = this.resonant(type);
    const resHp = res ? (this.gd.resonance[this.school()].hpBonus || 0) : 0;
    const resAtk = res ? (this.gd.resonance[this.school()].atkBonus || 0) : 0;
    const sb = m.cyber ? this.serverBonus() : 0; // 伺服器等級加成
    return {
      resonant: res,
      hp: Math.round(m.hp * m.summon.hpMult * grow * st.summonHp * (1 + resHp) * (1 + sb)),
      atk: Math.round(m.atk * m.summon.atkMult * grow * st.summonPower * (1 + resAtk) * (1 + sb)),
      speed: m.speed,
      level: c.level,
      skillUnlocked: c.level >= ml.skillUnlockLevel,
      advanced: c.level >= ml.advancedLookLevel,
      scale: (m.summon.scale ?? m.scale) * (c.level >= ml.advancedLookLevel ? 1.1 : 1),
    };
  }
  /** 魔物是否與目前流派共鳴 */
  resonant(type) {
    const info = this.schoolInfo();
    return !!info && info.resonanceRoles.includes(this.monster(type).roleKey);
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
    if (this.isCyber(type)) return { ok: false, reason: '賽博亡靈由亡靈伺服器編組' };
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
    const cy = [];
    for (const t of this.profile.cyberArmy) if (this.monster(t) && this.canAddToCyberArmy(t, cy).ok) cy.push(t);
    this.profile.cyberArmy = cy;
  }

  // ---------------- 第二部：賽博亡靈與亡靈伺服器
  get sv() { return this.data.levels.cyberServer; }
  isCyber(type) { const m = this.monster(type); return !!(m && m.cyber); }
  hasServer() { return (this.profile.serverLevel || 0) > 0; }
  serverSlots(lv = this.profile.serverLevel || 0) { return this.sv.slots[Math.min(lv, this.sv.maxLevel)] || 0; }
  serverBonus() { return this.sv.statBonus[Math.min(this.profile.serverLevel || 0, this.sv.maxLevel)] || 0; }
  serverUpgradeCost() { const lv = this.profile.serverLevel || 0; return lv > 0 && lv < this.sv.maxLevel ? this.sv.upgradeCost[lv + 1] : null; }
  upgradeServer() {
    const cost = this.serverUpgradeCost();
    if (cost === null) return { ok: false, reason: this.hasServer() ? '伺服器已是最高等級' : '尚未取得伺服器' };
    if (this.profile.boneCrystals < cost) return { ok: false, reason: `骨晶不足（需要 ${cost}）` };
    this.profile.boneCrystals -= cost;
    this.profile.serverLevel++;
    return { ok: true, level: this.profile.serverLevel };
  }
  grantServer() { if (!this.hasServer()) this.profile.serverLevel = 1; }
  addChip(type) { const c = this.profile.chips; c[type] = (c[type] || 0) + 1; return c[type]; }
  pendingChips() { return Object.values(this.profile.chips).reduce((a, b) => a + b, 0); }
  /** 工程師：把撿到的晶片匯入伺服器 → 首次生成賽博亡靈，之後每片晶片提升等級 */
  importChips() {
    if (!this.hasServer()) return [];
    const out = [];
    for (const [type, n] of Object.entries(this.profile.chips)) {
      if (!this.monster(type) || n <= 0) continue;
      const before = this.owned(type) ? this.owned(type).level : 0;
      let first = false;
      for (let i = 0; i < n; i++) { const r = this.captureBone(type); if (r.first) first = true; }
      this.profile.stats.captures -= n; // 匯入晶片不算收伏次數
      out.push({ type, n, first, before, level: this.owned(type).level });
    }
    this.profile.chips = {};
    return out;
  }
  /** 賽博亡靈佔用的編組位（撒拉弗佔 2 位） */
  slotCost(type) { const m = this.monster(type); return (m && m.slots) || 1; }
  cyberLoad(list = this.profile.cyberArmy) { return list.reduce((a, t) => a + this.slotCost(t), 0); }
  canAddToCyberArmy(type, list = this.profile.cyberArmy) {
    if (!this.isCyber(type)) return { ok: false, reason: '只能編入賽博亡靈' };
    if (!this.hasServer()) return { ok: false, reason: '尚未取得亡靈伺服器' };
    if (!this.owned(type)) return { ok: false, reason: '尚未生成（把晶片交給工程師）' };
    if (this.cyberLoad(list) + this.slotCost(type) > this.serverSlots()) return { ok: false, reason: `伺服器編組已滿（${this.slotCost(type) > 1 ? `需要 ${this.slotCost(type)} 格，` : ''}升級伺服器可增加）` };
    return { ok: true };
  }
  /** 第二部全破後，賽博亡靈也能帶回第一部的地圖 */
  part2Cleared() { return !!this.profile.stages[this.sv.part2Final]?.cleared; }
  cyberAllowed(ch) { return this.hasServer() && (!ch || ch.era === 'cyber' || this.part2Cleared()); }
  /** 本關實際出戰的軍團 */
  activeLegion(ch) {
    if (ch && ch.legion === 'cyber' && this.hasServer()) return 'cyber';
    return this.profile.legion === 'cyber' && this.cyberAllowed(ch) && this.profile.cyberArmy.length ? 'cyber' : 'bone';
  }
  armyOf(legion) { return legion === 'cyber' ? this.profile.cyberArmy : this.profile.army; }
}
