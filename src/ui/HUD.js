// 戰鬥 HUD 與共用 UI 元件（傷害數字、提示、橫幅、通知、小地圖、Boss 血條）
import * as THREE from 'three';

const _v = new THREE.Vector3();
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export class HUD {
  constructor(game, root) {
    this.game = game;
    this.root = root;
    this.layer = el('div', 'hud-layer');
    root.appendChild(this.layer);
    this.dmgLayer = el('div', 'dmg-layer');
    root.appendChild(this.dmgLayer);
    this.overlay = el('div', 'overlay-layer');
    root.appendChild(this.overlay);
    this.dmgPool = [];
    this.dmgActive = [];
    for (let i = 0; i < 70; i++) { const d = el('div', 'dmg'); d.style.display = 'none'; this.dmgLayer.appendChild(d); this.dmgPool.push(d); }
    this.toastBox = el('div', 'toast-box'); root.appendChild(this.toastBox);
    this.bannerBox = el('div', 'banner-box'); root.appendChild(this.bannerBox);
    this.hurtEl = el('div', 'hurt-vignette'); root.appendChild(this.hurtEl);
    this.panel = null; // 目前開啟的阻擋式面板
    this.mapOpen = false;
    this._t = 0;
    this._cache = {};
  }
  isBlocking() { return !!this.panel; }
  clear() {
    this.layer.innerHTML = '';
    this.overlay.innerHTML = '';
    this._sayQ = []; this._saying = null;
    this.bannerBox.innerHTML = '';
    this.toastBox.innerHTML = '';
    for (const d of this.dmgActive) d.el.style.display = 'none';
    this.dmgPool.push(...this.dmgActive.map((d) => d.el));
    this.dmgActive = [];
    this.panel = null;
    this.mapOpen = false;
    this._cache = {};
    this.hurtEl.style.opacity = 0;
  }
  // ================================================================ 戰鬥 HUD
  showBattle(battle) {
    this.clear();
    this.battle = battle;
    const L = this.layer;
    // 寶石流派：技能名稱與流派標記
    const si = battle.ctx.school && battle.ctx.school.info;
    const sn = (si && si.skillNames) || {};
    const schoolBadge = si ? `<div class="school-badge" style="--gc:${si.color}">◆ ${si.schoolName}流・${si.qName}${si.name}${battle.nightmare ? `　☾ ${battle.nightmare.name}` : ''}</div>` : battle.nightmare ? `<div class="school-badge" style="--gc:#8a6aff">☾ ${battle.nightmare.name}</div>` : '';
    L.innerHTML = `
    <div class="hud-tl gothic-frame">
      <div class="portrait"><img class="portrait-img" alt=""/><div class="lv">Lv.<b data-k="lv">1</b></div></div>
      <div class="bars">
        <div class="name">瑟蕾娜 <span class="title-txt" data-k="title"></span></div>
        <div class="bar hp"><i data-k="hpf"></i><span data-k="hpt"></span></div>
        <div class="bar mp"><i data-k="mpf"></i><span data-k="mpt"></span></div>
        <div class="bar exp"><i data-k="expf"></i><span data-k="expt"></span></div>
      </div>
    </div>
    <div class="hud-tr">
      <canvas class="minimap gothic-frame" width="176" height="176"></canvas>
      <div class="quest gothic-frame">
        <div class="quest-h">✠ 當前任務</div>
        <div class="quest-t" data-k="obj">—</div>
        <div class="quest-s"><span>敵人 <b data-k="enemies">0</b></span><span>K.O. <b data-k="ko">0</b></span><span>⏱ <b data-k="time">0:00</b></span></div>
      </div>
    </div>
    <div class="boss-bar" style="display:none"><div class="boss-name" data-k="bossname"></div><div class="bar boss"><i data-k="bossf"></i></div></div>
    ${battle.chapter.defense ? '<div class="def-panel"><div class="dp-h">反向程式碼編譯 <b data-k="defPc">0%</b></div><div class="dp-bar"><i data-k="defF"></i></div><div class="dp-towers" data-k="defT"></div></div>' : ''}
    ${battle.chapter.alert ? '<div class="alert-meter"><div class="am-h">警戒等級 <b data-k="alertLv">低</b></div><div class="am-bar"><i data-k="alertF"></i><span style="left:34%"></span><span style="left:67%"></span></div></div>' : ''}
    <div class="altar-bar" style="display:none"><div class="boss-name" data-k="altarName">亡靈祭壇</div><div class="bar altar"><i data-k="altarf"></i></div></div>
    <div class="hud-bl gothic-frame">
      <div class="army-h"><span>${battle.ctx.legion === 'cyber' ? '<span class="cy">⌬ 賽博軍團</span>' : '亡靈軍團'}</span><span class="mode" data-k="mode">自由戰鬥</span></div>
      <div class="army-cap">${battle.ctx.legion === 'cyber' ? '<span class="cy">賽博編組 <b data-k="cnt">0/4</b></span><span>白骨 <b data-k="soul">禁止</b></span>' : '<span>召喚 <b data-k="cnt">0/3</b></span><span>靈魂 <b data-k="soul">0/3</b></span>'}</div>
      <div class="army-list" data-k="armylist"></div>
      <div class="army-keys">Q 集中・E 返回・R 切換模式・U 召喚</div>
    </div>
    <div class="hud-bc">
      ${schoolBadge}
      <div class="skills">
        ${this._skill('J', sn.combo || '白骨之舞', 'combo')}
        ${this._skill('K', sn.charge || '死亡漩渦', 'charge')}
        ${this._skill('L', '亡者之握', 'grip')}
        ${this._skill('␣', sn.dodge || '暗影步', 'dodge')}
        ${this._skill('U', '召喚軍團', 'summon')}
        ${this._skill('I', sn.ult || '死神降臨', 'ult')}
        <div class="skill-sep"></div>
        ${this._item('1', '生命藥水', 'healthPotion')}
        ${this._item('2', '亡魂聖杯', 'soulChalice')}
      </div>
      <div class="energy"><div class="energy-label">無雙能量</div><div class="bar en"><i data-k="enf"></i></div></div>
    </div>
    <div class="hud-br" data-k="feed"></div>
    <div class="combo" data-k="combo"><b data-k="combon">0</b><span>HITS</span></div>
    <div class="prompt" data-k="prompt"></div>
    <div class="tip" data-k="tip"></div>
    <div class="perf gothic-frame" data-k="perf" style="display:none"></div>
    <div class="map-overlay" style="display:none"><canvas width="640" height="740"></canvas><div class="map-legend"><span style="color:#fff">▲ 女主角</span>　<span style="color:#c080ff">● 亡靈軍團</span>　<span style="color:#d03020">■ 敵人</span>　<span style="color:#ff8040">■ 精英/Boss</span>　<span style="color:#e8e0cc">◆ 骸骨</span>　<span style="color:#ff5030">✠ 傳送門</span>　<span style="color:#ff3a4a">● 藥水</span>　<span style="color:#b060ff">● 聖杯</span>　（M 關閉）</div></div>
    `;
    this.k = {};
    L.querySelectorAll('[data-k]').forEach((e) => (this.k[e.dataset.k] = e));
    this.k.portrait = L.querySelector('.portrait-img');
    if (this.game.portraitURL) this.k.portrait.src = this.game.portraitURL;
    this.minimap = L.querySelector('.minimap');
    this.mm = this.minimap.getContext('2d');
    this.bossBar = L.querySelector('.boss-bar');
    this.altarBar = L.querySelector('.altar-bar');
    this.mapEl = L.querySelector('.map-overlay');
    this.mapCtx = this.mapEl.querySelector('canvas').getContext('2d');
    this.skillEls = {};
    L.querySelectorAll('.skill[data-s]').forEach((s) => (this.skillEls[s.dataset.s] = { root: s, cd: s.querySelector('.cd'), txt: s.querySelector('.cdt') }));
    this.itemEls = {};
    L.querySelectorAll('.skill[data-i]').forEach((s) => (this.itemEls[s.dataset.i] = { root: s, cnt: s.querySelector('.cnt') }));
    this.refreshArmy();
    this.setPerfVisible(this.game.progression.profile.settings.perf);
  }
  _item(key, name, id) {
    return `<div class="skill item" data-i="${id}"><div class="ico ico-${id}"></div><div class="cnt"></div><div class="key">${key}</div><div class="sname">${name}</div></div>`;
  }
  _skill(key, name, id) {
    return `<div class="skill" data-s="${id}"><div class="ico ico-${id}"></div><div class="cd"></div><div class="cdt"></div><div class="key">${key}</div><div class="sname">${name}</div></div>`;
  }
  _set(k, v) {
    if (this._cache[k] === v) return;
    this._cache[k] = v;
    if (this.k[k]) this.k[k].textContent = v;
  }
  _w(k, frac) {
    const v = Math.max(0, Math.min(1, frac));
    const r = Math.round(v * 1000) / 10;
    if (this._cache[k] === r) return;
    this._cache[k] = r;
    if (this.k[k]) this.k[k].style.width = r + '%';
  }
  setPerfVisible(on) { if (this.k && this.k.perf) this.k.perf.style.display = on ? 'block' : 'none'; }
  setObjective(t) { this._set('obj', t); }
  ko() { this._koDirty = true; }
  tip(t) {
    if (!this.k || !this.k.tip) return;
    this.k.tip.textContent = t;
    this.k.tip.classList.remove('show'); void this.k.tip.offsetWidth; this.k.tip.classList.add('show');
  }
  setBoss(boss, name) {
    this.bossUnit = boss;
    if (!this.bossBar) return;
    this.bossBar.style.display = boss ? 'block' : 'none';
    if (boss) this._set('bossname', `✠ ${name} ✠`);
  }
  setAltar(u) {
    this.altarUnit = u;
    if (this.altarBar) this.altarBar.style.display = u ? 'block' : 'none';
    if (u && this.k && this.k.altarName) this.k.altarName.textContent = u.data.name;
  }
  refreshArmy() { this._armyDirty = true; }

  updateBattle(battle, dt) {
    const ctx = battle.ctx;
    const p = ctx.player;
    const prog = ctx.progression;
    const prof = prog.profile;
    this._t += dt;
    // 左上
    this._set('lv', String(prof.level));
    this._set('title', prog.title());
    this._w('hpf', p.hp / p.maxHp); this._set('hpt', `${Math.ceil(p.hp)} / ${p.maxHp}`);
    this._w('mpf', p.mp / p.maxMp); this._set('mpt', `${Math.floor(p.mp)} / ${p.maxMp}`);
    const need = prog.expToNext();
    this._w('expf', prof.exp / need); this._set('expt', `EXP ${prof.exp} / ${need}`);
    // 右上
    this._set('enemies', String(battle.enemyCount));
    this._set('ko', String(ctx.combat.kos));
    this._set('time', fmtTime(battle.elapsed));
    if (this.bossUnit) this._w('bossf', this.bossUnit.hp / this.bossUnit.maxHp);
    if (this.altarUnit) this._w('altarf', this.altarUnit.hp / this.altarUnit.maxHp);
    // 連擊
    const c = ctx.combat.combo;
    if (c >= 3) {
      this.k.combo.classList.add('on');
      if (this._cache.combon !== String(c)) { this._set('combon', String(c)); this.k.combo.classList.remove('pop'); void this.k.combo.offsetWidth; this.k.combo.classList.add('pop'); }
    } else this.k.combo.classList.remove('on');
    // 下方中央：技能冷卻
    const sk = ctx.data.skills;
    const cds = {
      combo: [0, 1], charge: [p.mp < sk.charge.mpCost ? 1 : 0, 1, p.mp < sk.charge.mpCost],
      grip: [Math.max(0, p.gripCd), sk.grip.cooldown, p.mp < sk.grip.mpCost],
      dodge: [Math.max(0, p.dodgeCd), sk.dodge.cooldown], summon: [0, 1, !battle.ctx.summon.army().length], ult: [100 - p.energy, 100],
    };
    for (const [id, [v, max, dim]] of Object.entries(cds)) {
      const s = this.skillEls[id];
      if (!s) continue;
      const f = id === 'ult' ? v / max : v / max;
      const key = id + 'cd';
      const r = Math.round(f * 100);
      if (this._cache[key] !== r) { this._cache[key] = r; s.cd.style.height = r + '%'; s.txt.textContent = v > 0.05 && id !== 'ult' && id !== 'charge' ? v.toFixed(1) : ''; }
      s.root.classList.toggle('dim', !!dim);
      if (id === 'ult') s.root.classList.toggle('ready', p.energy >= 100);
    }
    // 道具隨身袋
    if (ctx.items) for (const [id, e] of Object.entries(this.itemEls)) {
      const n = ctx.items.pouch[id] || 0, max = ctx.data.skills.items[id].carryMax;
      const txt = `${n}/${max}`;
      if (this._cache['it' + id] !== txt) { this._cache['it' + id] = txt; e.cnt.textContent = txt; e.root.classList.remove('got'); void e.root.offsetWidth; if (n) e.root.classList.add('got'); }
      e.root.classList.toggle('dim', n === 0);
    }
    this._w('enf', p.energy / 100);
    this.k.enf.parentElement.classList.toggle('full', p.energy >= 100);
    // 左下：軍團
    const u = ctx.summon.usage();
    const st = p.stats;
    if (ctx.legion === 'cyber') {
      // 賽博軍團：顯示伺服器編組數量（白骨亡靈禁止）
      this._set('cnt', `${u.cyber}/${ctx.progression.serverSlots()}`);
    } else {
      this._set('cnt', `${u.count}/${st.summonCap}`);
      this._set('soul', `${u.souls}/${st.soulCap}`);
    }
    this._set('mode', ctx.army.modeInfo.name);
    if (this._armyDirty || Math.floor(this._t * 4) !== this._armyTick) {
      this._armyTick = Math.floor(this._t * 4);
      this._armyDirty = false;
      this._renderArmyList(ctx);
    }
    // 收伏提示（投影至骸骨上方）
    const pile = ctx.capture.promptPile;
    if (pile && p.state !== 'collect') {
      _v.set(pile.x, 1.6, pile.z).project(this.game.camera);
      const x = (_v.x * 0.5 + 0.5) * window.innerWidth, y = (-_v.y * 0.5 + 0.5) * window.innerHeight;
      const m = ctx.data.monsters.monsters[pile.type];
      const rc = ctx.data.monsters.rarities[pile.rarity];
      this.k.prompt.style.display = 'block';
      this.k.prompt.style.transform = `translate(${x}px, ${y}px)`;
      const html = `<kbd>F</kbd> 收伏 <b style="color:${rc.color}">${m.name}</b>`;
      if (this._cache.prompt !== html) { this._cache.prompt = html; this.k.prompt.innerHTML = html; }
    } else this.k.prompt.style.display = 'none';
    // 傷害數字
    this._updateDamage(dt);
    // 小地圖（每 3 幀）
    if (battle.frame % 3 === 0) this._drawMap(this.mm, battle, 176, 176, 0.9, true);
    if (this.mapOpen && battle.frame % 6 === 0) this._drawMap(this.mapCtx, battle, 640, 740, 0, false);
    // 效能監控
    if (prof.settings.perf && (battle.frame % 10 === 0 || !this.k.perf.innerHTML)) {
      const info = this.game.renderer.info;
      this.k.perf.innerHTML = `FPS <b>${this.game.loop.fps.toFixed(0)}</b><br>Frame <b>${this.game.loop.frameTime.toFixed(1)} ms</b><br>敵人 <b>${battle.enemyCount}</b>　友軍 <b>${ctx.summons.length}</b><br>Draw Calls <b>${info.render.calls}</b><br>Triangles <b>${(info.render.triangles / 1000).toFixed(0)}k</b><br>粒子 <b>${ctx.particles.n}</b>　可見單位 <b>${battle.renderer.visibleCount}</b><br>畫質 <b>${this.game.quality.name}</b>`;
    }
    this.hurtEl.style.opacity = Math.max(0, (this._hurt = Math.max(0, (this._hurt || 0) - dt * 2)));
  }
  _renderArmyList(ctx) {
    const list = this.k.armylist;
    if (!list) return;
    const rows = ctx.summons.filter((s) => s.alive && !s.dying && !s.clone).map((s) => {
      const r = ctx.data.monsters.rarities[s.data.rarity];
      return `<div class="army-row"><span class="dot" style="background:${r.color}"></span><span class="an">${s.data.name}</span><span class="al">Lv.${s.level}</span><div class="bar mini"><i style="width:${Math.round((s.hp / s.maxHp) * 100)}%"></i></div></div>`;
    });
    const cds = Object.entries(ctx.summon.cooldowns).filter(([, v]) => v > 0).map(([t, v]) => `<div class="army-row cd"><span class="an">${ctx.data.monsters.monsters[t].name}</span><span class="al">冷卻 ${Math.ceil(v)}s</span></div>`);
    const html = rows.join('') + cds.join('') || (ctx.legion === 'cyber' ? '<div class="army-empty">按 U 召喚出戰前編組的賽博亡靈</div>' : '<div class="army-empty">尚無亡靈。擊殺魔物並收伏骸骨（F）</div>');
    if (this._cache.army !== html) { this._cache.army = html; list.innerHTML = html; }
  }
  _drawMap(g, battle, W, H, zoomR, local) {
    const ctx = battle.ctx;
    const B = battle.world.minimapBounds;
    const p = ctx.player.pos;
    g.clearRect(0, 0, W, H);
    let sx, sz, ox, oz;
    if (local) { // 以女主角為中心，半徑 40
      const R = 40;
      sx = W / (R * 2); sz = H / (R * 2); ox = p.x - R; oz = p.z - R;
      g.save(); g.beginPath(); g.arc(W / 2, H / 2, W / 2 - 2, 0, Math.PI * 2); g.clip();
      g.fillStyle = 'rgba(12,8,20,0.85)'; g.fillRect(0, 0, W, H);
    } else {
      sx = W / (B.maxX - B.minX); sz = H / (B.maxZ - B.minZ); ox = B.minX; oz = B.minZ;
      g.fillStyle = 'rgba(10,6,16,0.92)'; g.fillRect(0, 0, W, H);
    }
    const X = (x) => (x - ox) * sx, Z = (z) => (z - oz) * sz;
    // 邊界與道路
    g.strokeStyle = 'rgba(160,140,110,0.5)'; g.lineWidth = 1.5;
    g.strokeRect(X(B.minX), Z(B.minZ), (B.maxX - B.minX) * sx, (B.maxZ - B.minZ) * sz);
    g.fillStyle = 'rgba(120,110,140,0.25)';
    for (const r of battle.world.mapPaths || []) g.fillRect(X(r[0]), Z(r[1]), (r[2] - r[0]) * sx, (r[3] - r[1]) * sz);
    if (battle.world.mapBlocks) { g.fillStyle = 'rgba(90,80,70,0.45)'; for (const r of battle.world.mapBlocks) g.fillRect(X(r[0]), Z(r[1]), (r[2] - r[0]) * sx, (r[3] - r[1]) * sz); }
    if (!local) {
      g.font = '14px serif'; g.fillStyle = 'rgba(220,200,160,0.8)'; g.textAlign = 'center';
      for (const lm of battle.world.landmarks) g.fillText(lm.label, X(lm.x), Z(lm.z) - 10);
    }
    // 骸骨
    for (const pile of ctx.loot.piles) {
      g.fillStyle = ctx.data.monsters.rarities[pile.rarity].color;
      const x = X(pile.x), y = Z(pile.z);
      g.beginPath(); g.moveTo(x, y - 4); g.lineTo(x + 4, y); g.lineTo(x, y + 4); g.lineTo(x - 4, y); g.fill();
    }
    // 道具
    if (ctx.items) for (const it of ctx.items.items) { g.fillStyle = it.type === 'gem' ? ctx.data.gems.types[it.gem.type].color : ctx.data.skills.items[it.type].color; g.beginPath(); g.arc(X(it.x), Z(it.z), 3, 0, Math.PI * 2); g.fill(); }
    // 結構物（傳送門 / 祭壇）
    for (const s of ctx.structures) {
      g.fillStyle = s.faction === 'enemy' ? '#ff5030' : '#c080ff';
      g.font = 'bold 14px serif'; g.textAlign = 'center';
      g.fillText('✠', X(s.pos.x), Z(s.pos.z) + 5);
    }
    // 敵人
    g.fillStyle = '#d03020';
    for (const e of ctx.enemies) {
      if (e.dying) continue;
      const r = e.isBoss ? 6 : e.isElite ? 3.5 : 2;
      if (e.isBoss || e.isElite) g.fillStyle = '#ff8040';
      g.fillRect(X(e.pos.x) - r / 2, Z(e.pos.z) - r / 2, r, r);
      if (e.isBoss || e.isElite) g.fillStyle = '#d03020';
    }
    g.fillStyle = '#c080ff';
    for (const s of ctx.summons) { if (s.dying) continue; g.beginPath(); g.arc(X(s.pos.x), Z(s.pos.z), 2.6, 0, Math.PI * 2); g.fill(); }
    // 女主角（含朝向）
    const px = X(p.x), pz = Z(p.z), yaw = ctx.player.yaw;
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(px + Math.sin(yaw) * 7, pz + Math.cos(yaw) * 7);
    g.lineTo(px + Math.sin(yaw + 2.5) * 5, pz + Math.cos(yaw + 2.5) * 5);
    g.lineTo(px + Math.sin(yaw - 2.5) * 5, pz + Math.cos(yaw - 2.5) * 5);
    g.fill();
    if (local) {
      g.restore();
      g.strokeStyle = 'rgba(180,150,100,0.9)'; g.lineWidth = 3;
      g.beginPath(); g.arc(W / 2, H / 2, W / 2 - 2, 0, Math.PI * 2); g.stroke();
      // 攝影機朝北標示
      g.fillStyle = '#d8c090'; g.font = 'bold 12px serif'; g.textAlign = 'center'; g.fillText('N', W / 2, 14);
    }
  }
  toggleMap() {
    if (!this.mapEl) return;
    this.mapOpen = !this.mapOpen;
    this.mapEl.style.display = this.mapOpen ? 'flex' : 'none';
    this.game.audio.play('uiOpen');
  }
  // ================================================================ 傷害數字
  damageNumber(x, y, z, n, kind) {
    let d = this.dmgPool.pop();
    if (!d) { const o = this.dmgActive.shift(); d = o.el; }
    d.className = 'dmg ' + kind;
    d.textContent = kind === 'crit' ? `${n}!` : String(n);
    d.style.display = 'block';
    this.dmgActive.push({ el: d, x: x + (Math.random() - 0.5) * 0.6, y, z: z + (Math.random() - 0.5) * 0.6, t: 0, life: kind === 'crit' ? 0.9 : 0.7 });
  }
  _updateDamage(dt) {
    const cam = this.game.camera;
    const W = window.innerWidth, H = window.innerHeight;
    for (let i = this.dmgActive.length - 1; i >= 0; i--) {
      const d = this.dmgActive[i];
      d.t += dt;
      if (d.t >= d.life) { d.el.style.display = 'none'; this.dmgPool.push(d.el); this.dmgActive.splice(i, 1); continue; }
      _v.set(d.x, d.y + d.t * 1.6, d.z).project(cam);
      if (_v.z > 1) { d.el.style.opacity = 0; continue; }
      const k = d.t / d.life;
      const s = k < 0.12 ? 0.6 + k * 5 : 1.2 - k * 0.3;
      d.el.style.transform = `translate(${(_v.x * 0.5 + 0.5) * W}px, ${(-_v.y * 0.5 + 0.5) * H}px) translate(-50%,-50%) scale(${s.toFixed(2)})`;
      d.el.style.opacity = k > 0.7 ? (1 - k) / 0.3 : 1;
    }
  }
  hurtFlash() { this._hurt = 0.6; }
  // ================================================================ 訊息
  /** 劇情字幕：角色台詞或記憶碎片（同時只顯示一條，新的會排隊） */
  /** 第十一章：編譯進度與屏蔽塔 */
  setDefense(pc, towers) {
    const k = this.k;
    if (!k || !k.defF) return;
    k.defF.style.width = `${pc}%`;
    k.defPc.textContent = `${Math.floor(pc)}%`;
    const html = towers.map((t) => `<div class="dt ${t.off ? 'off' : t.k < 0.35 ? 'low' : ''}"><span>${t.name}</span><div class="dt-bar"><i style="width:${t.k * 100}%"></i></div>${t.off ? `<small>重啟 ${Math.ceil(t.offT)}s</small>` : ''}</div>`).join('');
    if (html !== this._defHtml) { this._defHtml = html; k.defT.innerHTML = html; }
  }
  /** 第十章：警戒等級表 */
  setAlert(v, lv, lock, seen) {
    const k = this.k;
    if (!k || !k.alertF) return;
    k.alertF.style.width = `${v}%`;
    const txt = lock ? '高・封鎖中' : ['低', '中', '高'][lv];
    if (k.alertLv.textContent !== txt) k.alertLv.textContent = txt;
    const m = k.alertF.parentNode.parentNode;
    m.className = `alert-meter lv${lv}${lock ? ' lock' : ''}${seen ? ' seen' : ''}`;
  }
  say(name, text, dur = 5.5, kind = 'line') {
    this._sayQ = this._sayQ || [];
    this._sayQ.push({ name, text, dur, kind });
    if (!this._saying) this._nextSay();
  }
  clearSay() {
    this._sayQ = [];
    if (this._saying) { this._saying.remove(); this._saying = null; }
  }
  _nextSay() {
    const it = this._sayQ.shift();
    if (!it) { this._saying = null; return; }
    const b = el('div', 'say-box ' + it.kind);
    b.innerHTML = `${it.name ? `<div class="say-name">${it.name}</div>` : ''}<div class="say-text">${it.text}</div>`;
    this.overlay.appendChild(b);
    this._saying = b;
    setTimeout(() => b.classList.add('out'), it.dur * 1000);
    setTimeout(() => { b.remove(); if (this._saying === b) this._nextSay(); }, it.dur * 1000 + 450);
  }
  toast(text, type = 'info') {
    const now = performance.now();
    if (this._lastToast === text && now - this._lastToastT < 900) return;
    this._lastToast = text; this._lastToastT = now;
    const t = el('div', 'toast ' + type, text);
    this.toastBox.appendChild(t);
    while (this.toastBox.children.length > 4) this.toastBox.firstChild.remove();
    setTimeout(() => t.classList.add('out'), 1800);
    setTimeout(() => t.remove(), 2300);
  }
  notify(text, type = 'info', color) {
    const feed = this.k && this.k.feed;
    if (!feed) return;
    const n = el('div', 'feed-item ' + type, text);
    if (color) n.style.borderLeftColor = color;
    feed.appendChild(n);
    while (feed.children.length > 6) feed.firstChild.remove();
    setTimeout(() => n.classList.add('out'), 3500);
    setTimeout(() => n.remove(), 4000);
  }
  banner(text, type = 'event') {
    const b = el('div', 'banner ' + type, `<span>${text}</span>`);
    this.bannerBox.innerHTML = '';
    this.bannerBox.appendChild(b);
    setTimeout(() => b.classList.add('out'), 2300);
    setTimeout(() => b.remove(), 2900);
  }
  chapterTitle(sub, name) {
    const b = el('div', 'chapter-title', `<div class="ct-sub">${sub}</div><div class="ct-name">${name}</div><div class="ct-line"></div>`);
    this.overlay.appendChild(b);
    setTimeout(() => b.classList.add('out'), 2600);
    setTimeout(() => b.remove(), 3400);
  }
  captureBanner(name, rarityName, color, sub) {
    const b = el('div', 'capture-banner', `<div class="cb-top">成功收伏</div><div class="cb-name" style="color:${color};text-shadow:0 0 18px ${color}">${name}</div><div class="cb-r" style="color:${color}">【${rarityName}】</div><div class="cb-sub">${sub}</div>`);
    this.overlay.appendChild(b);
    setTimeout(() => b.classList.add('out'), 2400);
    setTimeout(() => b.remove(), 3000);
  }
  levelUp(level, extra, title) {
    const b = el('div', 'levelup', `<div class="lu-t">LEVEL UP</div><div class="lu-l">Lv.${level}</div><div class="lu-s">${title}</div>${extra ? `<div class="lu-x">${extra}</div>` : ''}`);
    this.overlay.appendChild(b);
    setTimeout(() => b.classList.add('out'), 2400);
    setTimeout(() => b.remove(), 3000);
  }
  // ================================================================ 面板（由 Menus 實作）
  toggleBestiary(mode) { this.game.menus.toggleBestiary(mode); }
  togglePause(mode) { this.game.menus.togglePause(mode); }
  showResults(battle, r) { this.game.menus.showResults(battle, r); }
  showDefeat(battle) { this.game.menus.showDefeat(battle); }
}
