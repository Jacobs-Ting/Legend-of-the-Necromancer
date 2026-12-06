// 選單與面板：標題、暫停、圖鑑/軍團/天賦、結算、失敗、城堡設施（王座、鍛造、傳送門）
import { Bestiary } from './Bestiary.js';
import { ArmyEditor } from './ArmyEditor.js';
import { Settings } from './Settings.js';
import { WeaponViewer } from './WeaponViewer.js';

const fmtTime = (s) => `${Math.floor(s / 60)} 分 ${String(Math.floor(s % 60)).padStart(2, '0')} 秒`;

export class Menus {
  constructor(game, root) {
    this.game = game;
    this.root = root;
    this.bestiary = new Bestiary(game);
    this.army = new ArmyEditor(game);
    this.settings = new Settings(game);
    this.current = null;
  }
  get hud() { return this.game.hud; }
  flash(msg, warn) { this.hud.toast(msg, warn ? 'warn' : 'good'); }

  openPanel(title, render, opts = {}) {
    this.closePanel(true);
    const g = this.game;
    const wrap = document.createElement('div');
    wrap.className = 'panel-wrap';
    wrap.innerHTML = `<div class="panel gothic-frame ${opts.wide ? 'wide' : ''} ${opts.cls || ''}">
      <div class="panel-h"><span class="ph-orn">✠</span><span class="ph-t">${title}</span><span class="ph-orn">✠</span>
      ${opts.noClose ? '' : '<button class="btn close" title="關閉 (Esc)">✕</button>'}</div>
      ${opts.tabs ? `<div class="tabs">${opts.tabs.map((t) => `<button class="tab ${t.id === opts.tab ? 'on' : ''}" data-tab="${t.id}">${t.name}</button>`).join('')}</div>` : ''}
      <div class="panel-body"></div></div>`;
    this.hud.overlay.appendChild(wrap);
    const body = wrap.querySelector('.panel-body');
    this.current = { wrap, body, opts, render };
    this.hud.panel = wrap;
    if (opts.pause !== false) g.paused = true;
    g.input.down.clear();
    const close = wrap.querySelector('.close');
    if (close) close.onclick = () => this.closePanel();
    if (opts.tabs) wrap.querySelectorAll('[data-tab]').forEach((b) => b.onclick = () => {
      wrap.querySelectorAll('[data-tab]').forEach((x) => x.classList.toggle('on', x === b));
      this.bestiary.close();
      g.audio.play('ui');
      render(body, b.dataset.tab);
    });
    render(body, opts.tab);
    g.audio.play('uiOpen');
  }
  closePanel(silent) {
    if (!this.current) return;
    const c = this.current;
    this.current = null;
    c.wrap.remove();
    this.bestiary.close();
    this.hud.panel = null;
    this.game.paused = false;
    if (c.opts.onClose) c.opts.onClose();
    if (!silent) this.game.audio.play('ui');
  }
  isOpen(id) { return this.current && this.current.opts.id === id; }

  // ================================================================ 標題
  showTitle() {
    const g = this.game;
    const has = g.save.hasSave();
    const prof = has ? g.save.load() : null;
    const el = document.createElement('div');
    el.className = 'title-screen';
    el.innerHTML = `
      <div class="title-inner">
        <div class="t-sub">ETERNAL NIGHT</div>
        <h1 class="t-main">永夜輓歌</h1>
        <div class="t-sub2">— 白骨女王 —</div>
        <div class="t-quote">「今日被我斬殺的魔物，明日將成為我的軍團。」</div>
        <div class="t-btns">
          ${has ? `<button class="btn big primary" data-a="continue">繼續遊戲 <small>Lv.${prof.level}・收伏 ${Object.keys(prof.collection || {}).length} 種</small></button>` : ''}
          <button class="btn big ${has ? '' : 'primary'}" data-a="new">新的遊戲</button>
          <button class="btn big" data-a="import">匯入存檔檔案</button>
          <button class="btn big" data-a="settings">設定</button>
          <button class="btn big" data-a="help">操作說明</button>
        </div>
        <div class="t-foot">Three.js 程序化 3D・原創合成音效・進度自動儲存於瀏覽器</div>
      </div>`;
    this.hud.overlay.appendChild(el);
    this.titleEl = el;
    const start = (fn) => { g.audio.init(); el.remove(); this.titleEl = null; fn(); };
    const c = el.querySelector('[data-a="continue"]');
    if (c) c.onclick = () => start(() => g.continueGame());
    el.querySelector('[data-a="new"]').onclick = () => {
      if (has && !confirm('開始新遊戲將覆蓋目前存檔，確定嗎？')) return;
      start(() => g.newGame());
    };
    el.querySelector('[data-a="import"]').onclick = () => g.importSave();
    el.querySelector('[data-a="settings"]').onclick = () => { g.audio.init(); this.openPanel('設定', (b) => this.settings.render(b), { pause: false }); };
    el.querySelector('[data-a="help"]').onclick = () => this.showHelp();
  }
  showHelp() {
    this.openPanel('操作說明', (b) => {
      b.innerHTML = `<table class="help-table">
        ${[['WASD', '角色移動（Shift 慢走）'], ['J／滑鼠左鍵', '普通攻擊：白骨之舞（五段連擊）'], ['K／滑鼠右鍵（按住）', '蓄力攻擊：死亡漩渦'], ['L', '亡者之握（滑鼠指定區域）'], ['U', '召喚或補充亡靈軍團'], ['I', '無雙技能：死神降臨'], ['1', '使用生命藥水（恢復 35% 生命）'], ['2', '使用亡魂聖杯（補充召喚術）'], ['Space', '暗影閃避'], ['Q', '命令軍團集中攻擊（游標附近敵人）'], ['E', '命令軍團返回女主角身邊'], ['R', '切換軍團戰鬥模式'], ['F', '收伏附近的魔物骸骨／城堡互動'], ['Tab', '魔物圖鑑・軍團配置・天賦'], ['M', '地圖'], ['ESC', '暫停'], ['滾輪', '縮放視角'], ['滑鼠中鍵拖曳／Z X', '旋轉視角'], ['` 或 F3', '效能監控面板']].map(([k, v]) => `<tr><td><kbd>${k}</kbd></td><td>${v}</td></tr>`).join('')}
      </table>
      <p class="help-p">核心循環：親手擊殺魔物 → 靠近發光骸骨按 <kbd>F</kbd> 進行轉化儀式 → 魔物加入圖鑑並立即成為你的亡靈 → 與軍團一同作戰、升級、解鎖更多召喚容量。</p>`;
    }, { pause: false });
  }

  // ================================================================ 暫停
  togglePause(mode) {
    if (this.current) { this.closePanel(); return; }
    const g = this.game;
    const inBattle = mode && mode.ctx && mode.ctx.spawn;
    this.openPanel('暫停', (b) => {
      b.innerHTML = `<div class="pause-menu">
        <button class="btn big primary" data-a="resume">繼續</button>
        <button class="btn big" data-a="book">圖鑑與軍團（Tab）</button>
        <button class="btn big" data-a="settings">設定</button>
        <button class="btn big" data-a="save">儲存遊戲</button>
        <button class="btn big" data-a="export">匯出存檔檔案</button>
        <button class="btn big" data-a="help">操作說明</button>
        ${inBattle ? '<button class="btn big" data-a="castle">放棄關卡，返回亡靈城堡</button>' : ''}
        <button class="btn big" data-a="title">回到標題畫面</button>
      </div><div class="pause-note">${inBattle ? '放棄關卡時，已獲得的經驗、骸骨與收伏進度會保留。' : ''}</div>`;
      b.querySelector('[data-a="resume"]').onclick = () => this.closePanel();
      b.querySelector('[data-a="book"]').onclick = () => { this.closePanel(true); this.toggleBestiary(mode); };
      b.querySelector('[data-a="settings"]').onclick = () => this.openPanel('設定', (bb) => this.settings.render(bb), {});
      b.querySelector('[data-a="save"]').onclick = () => { const ok = g.autosave(); this.flash(ok ? '遊戲進度已儲存' : '儲存失敗', !ok); };
      b.querySelector('[data-a="help"]').onclick = () => this.showHelp();
      b.querySelector('[data-a="export"]').onclick = () => g.exportSave();
      const c = b.querySelector('[data-a="castle"]');
      if (c) c.onclick = () => { this.closePanel(true); g.autosave(); g.enterCastle(); };
      b.querySelector('[data-a="title"]').onclick = () => { this.closePanel(true); g.autosave(); g.toTitle(); };
    }, { id: 'pause' });
  }

  // ================================================================ 圖鑑 / 軍團 / 天賦
  toggleBestiary(mode, tab = 'book', focusType = null) {
    if (this.current) { if (this.isOpen('book')) this.closePanel(); return; }
    const inBattle = mode && mode.ctx && mode.ctx.spawn;
    const opts = { mode: inBattle ? 'battle' : 'castle', battle: inBattle ? mode : null, focusType };
    this.openPanel('亡靈之書', (b, t) => {
      b.className = 'panel-body';
      if (t === 'army') this.army.render(b, opts);
      else if (t === 'talent') this.renderTalents(b);
      else this.bestiary.render(b, opts);
    }, { id: 'book', wide: true, tabs: [{ id: 'book', name: '魔物圖鑑' }, { id: 'army', name: '軍團配置' }, { id: 'talent', name: '天賦' }], tab });
  }
  renderTalents(b) {
    const g = this.game;
    const prog = g.progression;
    const trees = g.data.skills.talents;
    b.innerHTML = `<div class="talents">
      <div class="tal-pts">可用天賦點數：<b>${prog.profile.talentPoints}</b>　<button class="btn small" data-a="reset">重置天賦</button></div>
      <div class="tal-trees">${Object.entries(trees).map(([id, tr]) => `
        <div class="tal-tree tree-${id}"><div class="tt-n">${tr.name}</div><div class="tt-d">${tr.desc}</div>
        ${tr.nodes.map((n) => { const r = prog.talentRank(n.id); return `<div class="tal-node ${r ? 'has' : ''}"><div><b>${n.name}</b> <span>${r}/${n.max}</span><br><small>${n.desc}</small></div>
          <button class="btn small primary" data-t="${n.id}" ${prog.profile.talentPoints > 0 && r < n.max ? '' : 'disabled'}>＋</button></div>`; }).join('')}
        </div>`).join('')}</div></div>`;
    const refresh = () => {
      g.onStatsChanged();
      g.autosave();
      this.renderTalents(b);
    };
    b.querySelectorAll('[data-t]').forEach((x) => x.onclick = () => { if (prog.learnTalent(x.dataset.t)) { g.audio.play('levelUp'); refresh(); } });
    b.querySelector('[data-a="reset"]').onclick = () => { prog.resetTalents(); prog.sanitizeArmy(); refresh(); };
  }

  // ================================================================ 結算 / 失敗
  showResults(battle, r) {
    const g = this.game;
    const prof = g.progression.profile;
    this.openPanel('關卡完成', (b) => {
      b.innerHTML = `<div class="results">
        <div class="res-title">${battle.chapter.name}　解放</div>
        <div class="res-grid">
          <div><span>通關時間</span><b>${fmtTime(r.time)}</b></div>
          <div><span>K.O. 擊殺</span><b>${r.kos}</b></div>
          <div><span>最大連擊</span><b>${r.maxCombo}</b></div>
          <div><span>收伏骸骨</span><b>${r.captures}</b></div>
          <div><span>戰利品：骨晶</span><b>+${r.crystals}</b></div>
          <div><span>通關經驗</span><b>+${r.exp}</b></div>
          <div><span>目前等級</span><b>Lv.${prof.level}</b></div>
          <div><span>已收伏魔物</span><b>${Object.keys(prof.collection).length} 種</b></div>
        </div>
        ${r.first ? '<div class="res-note">亡靈城堡開始恢復……新的區域已在城堡中甦醒。</div>' : ''}
        <div class="res-btns"><button class="btn big primary" data-a="castle">返回亡靈城堡</button><button class="btn big" data-a="again">再次挑戰</button></div>
      </div>`;
      b.querySelector('[data-a="castle"]').onclick = () => { this.closePanel(true); g.enterCastle(); };
      b.querySelector('[data-a="again"]').onclick = () => { this.closePanel(true); g.startStage(battle.chapter.id); };
    }, { noClose: true, id: 'results' });
  }
  showDefeat(battle) {
    const g = this.game;
    this.openPanel('你已倒下', (b) => {
      b.innerHTML = `<div class="results defeat">
        <div class="res-title">永夜吞噬了你……</div>
        <p class="res-note">已獲得的經驗、骨晶與收伏的魔物都已保留。強化軍團後再次挑戰吧。</p>
        <div class="res-btns"><button class="btn big primary" data-a="again">重新挑戰</button><button class="btn big" data-a="castle">返回亡靈城堡</button></div></div>`;
      b.querySelector('[data-a="castle"]').onclick = () => { this.closePanel(true); g.enterCastle(); };
      b.querySelector('[data-a="again"]').onclick = () => { this.closePanel(true); g.startStage(battle.chapter.id); };
    }, { noClose: true, id: 'defeat' });
  }

  // ================================================================ 城堡設施
  throne() {
    const g = this.game;
    const prog = g.progression;
    const p = prog.profile;
    const st = prog.stats();
    const chapters = g.data.stages.chapters;
    this.openPanel('白骨王座', (b) => {
      b.innerHTML = `<div class="throne">
        <div class="th-left"><img class="th-portrait" src="${g.portraitURL || ''}"/><div class="th-name">瑟蕾娜</div><div class="th-title">「${prog.title()}」</div><div class="th-lv">Lv.${p.level}</div>
          <div class="bar exp"><i style="width:${(p.exp / prog.expToNext()) * 100}%"></i><span>EXP ${p.exp}/${prog.expToNext()}</span></div></div>
        <div class="th-right">
          <div class="th-stats">
            <span>生命 HP <b>${st.maxHp}</b></span><span>魔力 MP <b>${st.maxMp}</b></span><span>攻擊 ATK <b>${st.atk}</b></span><span>防禦 DEF <b>${st.def}</b></span>
            <span>暴擊率 <b>${(st.crit * 100).toFixed(0)}%</b></span><span>暴擊傷害 <b>${(st.critDmg * 100).toFixed(0)}%</b></span><span>移動速度 <b>${st.speed}</b></span><span>召喚數量 <b>${st.summonCap}</b></span>
            <span>靈魂容量 <b>${st.soulCap}</b></span><span>亡靈強化 <b>×${st.summonPower.toFixed(2)}</b></span><span>武器 <b>${prog.weaponLabel()}</b></span><span>骨晶 <b>${p.boneCrystals}</b></span>
          </div>
          <div class="th-h">征服進度</div>
          <div class="th-chap">${chapters.map((c) => `<div class="${p.stages[c.id]?.cleared ? 'done' : c.implemented ? '' : 'locked'}">${c.subtitle}・${c.name} ${p.stages[c.id]?.cleared ? '✔ 已解放' : c.implemented ? '未解放' : '（尚未實作）'}</div>`).join('')}</div>
          <div class="th-h">紀錄</div>
          <div class="th-stats"><span>總擊殺 <b>${p.stats.kills}</b></span><span>總收伏 <b>${p.stats.captures}</b></span><span>最大連擊 <b>${p.stats.maxCombo}</b></span><span>遊玩時間 <b>${Math.floor(p.stats.playTime / 60)} 分</b></span></div>
        </div></div>`;
    }, { wide: true });
  }
  forge() {
    const g = this.game;
    const prog = g.progression;
    const wu = g.data.skills.weaponUpgrade;
    if (!this.weaponViewer) this.weaponViewer = new WeaponViewer();
    const viewer = this.weaponViewer;
    let lastResult = '';
    const render = (b) => {
      const p = prog.profile;
      const ws = g.data.skills.weapons;
      const w = prog.weapon();
      const cur = p.weaponTier;
      const enh = p.weaponEnhance || 0;
      const nx = prog.nextWeapon();
      const st = prog.stats();
      const cost = prog.enhanceCost();
      const rate = prog.enhanceRate();
      const slots = prog.runeSlots();
      const runeColors = p.weaponRunes.slice(0, slots).map((id) => (id ? prog.rune(id).color : null));
      viewer.show(cur, w.color, enh, runeColors);
      const evo = prog.canEvolve();
      const pips = Array.from({ length: wu.maxEnhance }, (_, i) => `<i class="${i < enh ? 'on' : ''}"></i>`).join('');
      b.innerHTML = `<div class="forge2" style="--wc:${w.color}">
        <div class="fg-left">
          <div class="fg-view"></div>
          <div class="fg-wname">${w.name}${enh ? ` <span>+${enh}</span>` : ''}</div>
          <div class="fg-tierline">第 ${cur} 階・強化 +${enh}/${wu.maxEnhance}</div>
          <div class="fg-pips">${pips}</div>
          <div class="fg-stats">
            <span>女主角攻擊 <b>${st.atk}</b></span><span>暴擊率 <b>${Math.round(st.crit * 100)}%</b></span>
            <span>暴擊傷害 <b>${Math.round(st.critDmg * 100)}%</b></span><span>攻擊範圍 <b>×${w.rangeMult}</b></span>
            ${st.lifesteal ? `<span>吸血 <b>${Math.round(st.lifesteal * 100)}%</b></span>` : ''}
          </div>
          <div class="fg-hint">拖曳可旋轉鐮刀</div>
        </div>
        <div class="fg-right">
          <div class="fg-cur">骨晶：<b>${p.boneCrystals}</b></div>
          <section class="fg-sec">
            <h4>✦ 強化</h4>
            ${cost === null ? '<div class="fg-max">已達最高強化 +10</div>' : `
            <div class="fg-row"><span>+${enh} → <b>+${enh + 1}</b></span><span>攻擊 +${Math.round(wu.atkPctPerLevel * 100)}%・暴擊傷害 +${Math.round(wu.critDmgPerLevel * 100)}%</span></div>
            <div class="fg-row"><span>成功率 <b class="${rate < 1 ? 'warn' : ''}">${Math.round(rate * 100)}%</b>${p.weaponFailStreak ? `<small>（連續失敗加成 +${Math.round(p.weaponFailStreak * wu.failBonus * 100)}%）</small>` : ''}</span><span>消耗骨晶 <b>${cost}</b></span></div>
            <button class="btn primary" data-a="enhance" ${p.boneCrystals >= cost ? '' : 'disabled'}>強化</button>
            <span class="fg-note">失敗不會降級，只會消耗骨晶；之後成功率會逐次提高。+4、+7、+10 時鐮刀外觀會改變。</span>`}
            <div class="fg-result">${lastResult}</div>
          </section>
          <section class="fg-sec">
            <h4>✦ 符文鐫刻 <small>（第 ${cur} 階：${slots} 個符文槽，每次鐫刻 ${wu.runeCost} 骨晶，符文進化後保留）</small></h4>
            <div class="fg-runes">${[0, 1, 2].map((i) => {
              const id = p.weaponRunes[i];
              const r = id ? prog.rune(id) : null;
              const locked = i >= slots;
              const needTier = wu.runeSlotsByTier.findIndex((n) => n > i) + 1;
              return `<div class="rune-slot ${locked ? 'locked' : ''}" style="${r ? `--rc:${r.color}` : ''}">
                <div class="rs-h">符文槽 ${i + 1}</div>
                ${locked ? `<div class="rs-lock">第 ${needTier} 階解鎖</div>` : `
                <div class="rs-cur">${r ? `<b>${r.name}</b><small>${r.desc}</small>` : '<span class="rs-empty">（空）</span>'}</div>
                <select data-slot="${i}">${wu.runes.map((x) => `<option value="${x.id}" ${x.id === id ? 'selected' : ''}>${x.name}：${x.desc}</option>`).join('')}</select>
                <button class="btn small" data-engrave="${i}" ${p.boneCrystals >= wu.runeCost ? '' : 'disabled'}>${r ? '重新鐫刻' : '鐫刻'}</button>`}
              </div>`;
            }).join('')}</div>
          </section>
          <section class="fg-sec">
            <h4>✦ 進化</h4>
            <div class="fg-list">${ws.map((x) => `<div class="fg-item ${x.tier < cur ? 'done' : x.tier === cur ? 'cur' : ''}" style="--wc:${x.color}">
              <div class="fg-tier">第 ${x.tier} 階</div><div class="fg-name">${x.name}</div>
              <div class="fg-st">攻擊 +${x.atkBonus}・暴擊 +${Math.round(x.critBonus * 100)}%・範圍 ×${x.rangeMult}</div>
              <div class="fg-cost">${x.tier <= cur ? (x.tier === cur ? '裝備中' : '已鍛造') : `骨晶 ${x.cost}`}</div></div>`).join('')}</div>
            ${nx ? `<button class="btn primary" data-a="evolve" ${evo.ok ? '' : 'disabled'}>進化為「${nx.name}」（骨晶 ${nx.cost}）</button>
              <span class="fg-note">${evo.ok ? `進化後強化等級保留一半（+${enh} → +${Math.floor(enh * wu.evolveKeepRatio)}），符文全部保留。` : `<span class="warn">${evo.reason}</span>`}</span>` : '<div class="fg-max">已達最高階：永夜王權</div>'}
          </section>
        </div>
      </div>`;
      b.querySelector('.fg-view').appendChild(viewer.canvas);
      viewer.start();
      const after = () => { g.onStatsChanged(); g.autosave(); render(b); };
      const en = b.querySelector('[data-a="enhance"]');
      if (en) en.onclick = () => {
        const res = prog.enhanceWeapon();
        if (!res.ok) { this.flash(res.reason, true); return; }
        if (res.success) {
          g.audio.play('forge'); g.audio.play('levelUp');
          lastResult = `<span class="ok">強化成功！${prog.weaponLabel()}</span>`;
          viewer.flash(true);
        } else {
          g.audio.play('boneBreak');
          lastResult = `<span class="ng">強化失敗……骨晶已消耗，下次成功率提高</span>`;
          viewer.flash(false);
        }
        after();
      };
      b.querySelectorAll('[data-engrave]').forEach((x) => x.onclick = () => {
        const i = +x.dataset.engrave;
        const id = b.querySelector(`select[data-slot="${i}"]`).value;
        const res = prog.engraveRune(i, id);
        if (!res.ok) { this.flash(res.reason, true); return; }
        g.audio.play('ritual');
        lastResult = `<span class="ok">已鐫刻 ${prog.rune(id).name}</span>`;
        after();
      });
      const ev = b.querySelector('[data-a="evolve"]');
      if (ev) ev.onclick = () => {
        if (prog.upgradeWeapon()) {
          g.audio.play('forge'); g.audio.play('ultimate');
          lastResult = `<span class="ok">進化完成：${prog.weaponLabel()}</span>`;
          viewer.flash(true);
          after();
        }
      };
    };
    this.openPanel('白骨鍛造工坊', render, { wide: true, onClose: () => viewer.stop() });
  }
  portal() {
    const g = this.game;
    const p = g.progression.profile;
    this.openPanel('深淵傳送門', (b) => {
      const chs = g.data.stages.chapters;
      const unlocked = (c) => c.implemented && (c.index === 1 || p.stages[chs[c.index - 2].id]?.cleared);
      b.innerHTML = `<div class="stage-select">${chs.map((c) => `
        <div class="stage ${unlocked(c) ? '' : 'locked'}">
          <div class="st-sub">${c.subtitle}</div><div class="st-name">${c.name}</div>
          <div class="st-desc">${c.desc}</div><div class="st-boss">Boss：${c.bossName}</div>
          ${p.stages[c.id]?.cleared ? `<div class="st-clear">✔ 已解放　最佳 ${Math.floor(p.stages[c.id].bestTime / 60)}:${String(Math.floor(p.stages[c.id].bestTime % 60)).padStart(2, '0')}</div>` : ''}
          ${unlocked(c) ? `<button class="btn primary" data-go="${c.id}">進入戰場</button>` : c.implemented ? `<div class="st-lock">解放「${chs[c.index - 2].name}」後開啟</div>` : '<div class="st-lock">尚未實作（已建立資料結構與擴充介面）</div>'}
        </div>`).join('')}</div>
        <div class="ss-army">出戰軍團：${p.army.length ? p.army.map((t) => g.data.monsters.monsters[t].name).join('、') : '（空）— 可在召喚祭壇或 Tab 配置'}</div>`;
      b.querySelectorAll('[data-go]').forEach((x) => x.onclick = () => { this.closePanel(true); g.startStage(x.dataset.go); });
    }, { wide: true });
  }
  training() {
    this.openPanel('軍團訓練場', (b) => {
      b.innerHTML = `<div class="results"><p class="res-note">此設施尚未實作（規劃於後續版本）：將可對木樁與模擬敵軍測試不同軍團配置的戰鬥能力。</p>
      <p class="res-note">目前可直接進入「永夜墓園」實戰測試軍團，或在召喚祭壇調整配置。</p></div>`;
    });
  }
}
