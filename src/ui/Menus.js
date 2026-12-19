// 選單與面板：標題、暫停、圖鑑/軍團/天賦、結算、失敗、城堡設施（王座、鍛造、傳送門）
import { Bestiary } from './Bestiary.js';
import titleArt from '../assets/title_art.webp'; // 標題主視覺（建置時內嵌）
import { ArmyEditor } from './ArmyEditor.js';
import { Settings } from './Settings.js';
import { WeaponViewer } from './WeaponViewer.js';

const fmtTime = (s) => `${Math.floor(s / 60)} 分 ${String(Math.floor(s % 60)).padStart(2, '0')} 秒`;

const _pct = (v) => `${Math.round(v * 1000) / 10}%`;
/** 寶石流派效果說明（依品質帶入數值） */
export function schoolEffects(gd, type, q) {
  const t = gd.types[type];
  const v = (a) => (Array.isArray(a) ? a[q] : a);
  if (t.school === 'berserker') return [
    `J ${t.skillNames.combo}：連段加快，第 5 段為半徑 ${t.finisher.range} 的範圍劈砍（${Math.round(t.finisher.mult * 100)}%）`,
    `K ${t.skillNames.charge}：最長 ${t.whirl.maxDur} 秒，可邊轉邊移動，每 ${t.whirl.interval} 秒 ${Math.round(t.whirl.mult * 100)}% 傷害`,
    `血怒：生命越低攻擊越高，最高 +${_pct(v(t.rageMax))}`,
    `嗜殺：每次擊殺回復 ${_pct(v(t.killHeal))} 最大生命`,
    `閃避：${t.skillNames.dodge}，路徑上的敵人受到 ${Math.round(t.dashMult * 100)}% 傷害`,
    `I ${t.skillNames.ult}：${t.bloodMoon.duration} 秒內攻速 +${_pct(t.bloodMoon.attackSpeed)}、吸血 ${_pct(t.bloodMoon.lifesteal)}`,
    `代價：受到的傷害 +${_pct(t.damageTaken)}`,
  ];
  if (t.school === 'archer') return [
    `J ${t.skillNames.combo}：射出骨箭（射程 ${t.arrow.range}），每 ${t.arrow.pierceEvery} 箭穿透一次`,
    `K ${t.skillNames.charge}：最多 ${t.volley.maxCount} 支扇形穿透骨箭（每支 ${Math.round(t.volley.mult * 100)}%）`,
    `遠射：距離敵人 ≥${t.farDist} 時傷害 +${_pct(v(t.farBonus))}`,
    `鷹眼：暴擊率 +${_pct(v(t.critBonus))}`,
    `閃避：${t.skillNames.dodge}，之後 ${t.empowerTime} 秒內下一箭必定暴擊`,
    `I ${t.skillNames.ult}：半徑 ${t.rain.radius} 的箭雨，持續 ${t.rain.duration} 秒`,
    `代價：敵人近身（${t.closeDist} 以內）時受到的傷害 +${_pct(t.closeDamageTaken)}`,
  ];
  return [
    `J ${t.skillNames.combo}：每秒損失 ${_pct(v(t.bleed.pct))} 攻擊力 × 層數的生命（${t.bleed.duration} 秒，最多 ${t.bleed.maxStacks} 層）；第 5 段射出詛咒波`,
    `K ${t.skillNames.charge}：半徑 ${t.slow.radiusMin}～${t.slow.radiusMax} 的敵人減速 ${t.slow.durMin}～${t.slow.durMax} 秒（攻擊也變慢）`,
    `冥咒印記：被詛咒的敵人受到召喚物攻擊時傷害 ×${t.summonMult}`,
    `閃避：留下 ${t.field.duration} 秒的${t.skillNames.dodge}，經過的敵人中損血咒`,
    `I ${t.skillNames.ult}：全場敵人中兩種詛咒，軍團強化 ${t.nova.summonBuffTime} 秒`,
    `代價：女主角本身不造成物理傷害（仍可破壞傳送門等結構）`,
  ];
}
export function resonanceDesc(gd, type) {
  const t = gd.types[type], r = gd.resonance[t.school];
  if (t.school === 'berserker') return `${t.resonanceName}：女主角戰鬥中傷害 +${_pct(r.summonDmg)}，優先攻擊女主角身邊的敵人`;
  if (t.school === 'archer') return `${t.resonanceName}：生命 +${_pct(r.hpBonus)}，主動攔截靠近女主角的敵人`;
  return `${t.resonanceName}：生命 +${_pct(r.hpBonus)}、攻擊 +${_pct(r.atkBonus || 0)}，每 ${r.tauntEvery} 秒嘲諷周圍敵人`;
}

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
      <div class="t-art-wrap"><img class="t-art" src="${titleArt}" alt="白骨女王與她的亡靈軍團"/></div>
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
        <div class="res-title">${battle.chapter.name}　${r.nightmare ? `${r.nightmare.name} 突破` : '解放'}</div>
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
        ${r.gems && r.gems.length ? `<div class="res-gems">獲得寶石：${r.gems.map((x) => `<span style="color:${g.data.gems.types[x.type].color}">◆ ${g.progression.gemLabel(x)}</span>`).join('')}</div>` : ''}
        ${r.rune ? `<div class="res-gems res-rune" style="--rc:${r.rune.color}">獲得流派符文：<b>◈ ${r.rune.name}</b><small>（${g.data.gems.types[Object.keys(g.data.gems.types).find((k) => g.data.gems.types[k].school === r.rune.school)].schoolName}・${r.rune.desc}）</small></div>` : ''}
        ${r.nightmareUp ? `<div class="res-note">已開放「${g.data.gems.nightmare.tiers[r.nightmareUp - 1].name}」！</div>` : ''}
        ${r.gemFirst ? '<div class="res-note gemnote">✦ 寶石系統已開放：返回亡靈城堡領取「永夜之石」，深淵傳送門也開放了永夜模式。</div>' : ''}
        ${r.chips ? `<div class="res-gems" style="color:#38d8ff">取得晶片 ×${r.chips}<small>（待匯入 ${g.progression.pendingChips()} 片${g.progression.hasServer() ? '：回城交給工程師' : ''}）</small></div>` : ''}
        ${r.serverFirst ? '<div class="res-note gemnote" style="--gc:#38d8ff">✦ 取得「亡靈伺服器」：亡靈城堡東南方出現了伺服器與地堡工程師。把晶片交給他，就能生成賽博亡靈。</div>' : ''}
        ${r.first ? '<div class="res-note">亡靈城堡開始恢復……新的區域已在城堡中甦醒。</div>' : ''}
        ${r.endingSlides ? `<div class="res-note gemnote">✦ ${r.endingNote}</div><button class="btn primary finale-btn" data-a="endingSlides">觀看結局</button>` : ''}
        ${r.finale ? '<div class="res-note gemnote">✦ 詛咒從未發生。千年的亡靈大戰，在這一夜畫下句點——</div><button class="btn primary finale-btn" data-a="finale">觀看終章</button>' : ''}
        <div class="res-btns"><button class="btn big primary" data-a="castle">返回亡靈城堡</button><button class="btn big" data-a="again">再次挑戰</button></div>
      </div>`;
      b.querySelector('[data-a="castle"]').onclick = () => { this.closePanel(true); g.enterCastle(); };
      b.querySelector('[data-a="again"]').onclick = () => { this.closePanel(true); g.startStage(battle.chapter.id, { nightmare: battle.nightmare ? battle.nightmare.tier : 0 }); };
      const fb = b.querySelector('[data-a="finale"]');
      if (fb) fb.onclick = () => { this.closePanel(true); this.epilogue(); };
      const fe = b.querySelector('[data-a="endingSlides"]');
      if (fe) fe.onclick = () => { this.closePanel(true); this.storySlides(r.endingSlides, () => g.enterCastle()); };
    }, { noClose: true, id: 'results' });
  }
  /** 序章：女主角的背景故事（新遊戲開始時播放，也可在白骨王座重看） */
  /** 第五章結局（偽結局）：魔皇的遺言與裂開的天空 */
  /** 劇情過場：第五章偽結局（falseEnding）、第六章結局（ch6Ending）、第七章開場（ch7Intro） */
  storySlides(key, onDone) {
    const g = this.game;
    const p = g.progression.profile;
    if (!p.endingsSeen) p.endingsSeen = {};
    p.endingsSeen[key] = true;
    if (key === 'falseEnding') p.falseEndingSeen = true;
    g.autosave();
    g.audio.playMusic('castle');
    this.prologue(onDone, g.data.story[key], { art: false });
  }
  falseEnding(onDone) { this.storySlides('falseEnding', onDone); }
  prologue(onDone, slidesIn = null, opt = {}) {
    const g = this.game;
    const slides = slidesIn || g.data.story.prologue;
    const el = document.createElement('div');
    el.className = 'prologue';
    el.innerHTML = `<img class="pl-art" src="${titleArt}" alt=""/><div class="pl-box"><div class="pl-title"></div><div class="pl-lines"></div></div>
      <div class="pl-nav"><span class="pl-dots"></span><button class="btn small" data-a="skip">跳過</button><button class="btn primary" data-a="next">繼續 ▶</button></div>`;
    this.hud.overlay.appendChild(el);
    let i = -1, done = false;
    const finish = () => {
      if (done) return;
      done = true;
      window.removeEventListener('keydown', onKey, true);
      el.classList.add('out');
      setTimeout(() => { el.remove(); if (onDone) onDone(); }, 600);
    };
    const show = () => {
      i++;
      if (i >= slides.length) { finish(); return; }
      const s = slides[i];
      const box = el.querySelector('.pl-box');
      box.classList.remove('in'); void box.offsetWidth;
      el.querySelector('.pl-title').textContent = s.title;
      el.querySelector('.pl-lines').innerHTML = s.lines.map((l, k) => `<p style="animation-delay:${0.4 + k * 0.9}s">${l}</p>`).join('');
      box.classList.toggle('final', !!s.final);
      box.classList.add('in');
      el.querySelector('.pl-dots').innerHTML = slides.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('');
      el.querySelector('[data-a="next"]').textContent = s.button || (s.final ? '甦醒 ▶' : '繼續 ▶');
      el.classList.toggle('show-art', !!s.final && opt.art !== false);
      g.audio.play(s.final ? 'choir' : 'ui');
    };
    const onKey = (e) => {
      if (['Space', 'Enter', 'KeyJ'].includes(e.code)) { e.preventDefault(); e.stopPropagation(); show(); }
      else if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(); }
    };
    window.addEventListener('keydown', onKey, true);
    el.querySelector('[data-a="next"]').onclick = show;
    el.querySelector('[data-a="skip"]').onclick = finish;
    show();
  }
  /** 終章：擊敗永夜魔皇後的結局 */
  epilogue() {
    const g = this.game;
    g.audio.play('choir');
    this.openPanel('終章・閉環', (b) => {
      b.innerHTML = `<div class="epilogue">
        ${g.data.story.epilogue.map((l) => `<p>${l}</p>`).join('')}
        <div class="ep-end">— 永夜輓歌：白骨女王・完 —</div>
        <p class="ep-small">永夜的力量仍殘留在世界各處：在深淵傳送門挑戰「永夜模式」，收集寶石、磨練流派，繼續你的征途。</p>
        <div class="row"><button class="btn primary" data-a="castle">返回亡靈城堡</button></div>
      </div>`;
      b.querySelector('[data-a="castle"]').onclick = () => { this.closePanel(true); g.enterCastle(); };
    }, { noClose: true, id: 'epilogue' });
  }
  showDefeat(battle) {
    const g = this.game;
    this.openPanel('你已倒下', (b) => {
      b.innerHTML = `<div class="results defeat">
        <div class="res-title">永夜吞噬了你……</div>
        <p class="res-note">已獲得的經驗、骨晶與收伏的魔物都已保留。強化軍團後再次挑戰吧。</p>
        <div class="res-btns"><button class="btn big primary" data-a="again">重新挑戰</button><button class="btn big" data-a="castle">返回亡靈城堡</button></div></div>`;
      b.querySelector('[data-a="castle"]').onclick = () => { this.closePanel(true); g.enterCastle(); };
      b.querySelector('[data-a="again"]').onclick = () => { this.closePanel(true); g.startStage(battle.chapter.id, { nightmare: battle.nightmare ? battle.nightmare.tier : 0 }); };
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
        <div class="th-left"><img class="th-portrait" src="${g.portraitURL || ''}"/><div class="th-name">瑟蕾娜</div><div class="th-epi">${g.data.story.heroine.epithet}</div><div class="th-title">「${prog.title()}」</div><div class="th-lv">Lv.${p.level}</div>
          <div class="bar exp"><i style="width:${(p.exp / prog.expToNext()) * 100}%"></i><span>EXP ${p.exp}/${prog.expToNext()}</span></div></div>
        <div class="th-right">
          <div class="th-stats">
            <span>生命 HP <b>${st.maxHp}</b></span><span>魔力 MP <b>${st.maxMp}</b></span><span>攻擊 ATK <b>${st.atk}</b></span><span>防禦 DEF <b>${st.def}</b></span>
            <span>暴擊率 <b>${(st.crit * 100).toFixed(0)}%</b></span><span>暴擊傷害 <b>${(st.critDmg * 100).toFixed(0)}%</b></span><span>移動速度 <b>${st.speed}</b></span><span>召喚數量 <b>${st.summonCap}</b></span>
            <span>靈魂容量 <b>${st.soulCap}</b></span><span>亡靈強化 <b>×${st.summonPower.toFixed(2)}</b></span><span>武器 <b>${prog.weaponLabel()}</b></span><span>流派 <b>${prog.schoolInfo() ? `${prog.schoolInfo().schoolName}（${prog.gemLabel(p.weaponGem)}）` : prog.gemUnlocked() ? '未鑲嵌寶石' : '未開放'}</b></span><span>骨晶 <b>${p.boneCrystals}</b></span>
          </div>
          <div class="th-h">征服進度</div>
          <div class="th-chap">${chapters.map((c) => `<div class="${p.stages[c.id]?.cleared ? 'done' : c.implemented ? '' : 'locked'}">${c.subtitle}・${c.name} ${p.stages[c.id]?.cleared ? '✔ 已解放' : c.implemented ? '未解放' : '（尚未實作）'}</div>`).join('')}</div>
          <div class="th-h">紀錄</div>
          <div class="th-stats"><span>總擊殺 <b>${p.stats.kills}</b></span><span>總收伏 <b>${p.stats.captures}</b></span><span>最大連擊 <b>${p.stats.maxCombo}</b></span><span>遊玩時間 <b>${Math.floor(p.stats.playTime / 60)} 分</b></span></div>
          <div class="th-h">女主角檔案 <button class="btn small th-replay" data-a="prologue">重看序章</button></div>
          <div class="th-story">${g.data.story.heroine.sections.filter((x) => (!x.after || p.stages[x.after]?.cleared) && (!x.secret || (p.secrets && p.secrets[x.secret]))).map((x) => `<div class="ts-h">${x.h}</div><p>${x.p}</p>`).join('')}</div>
          ${(() => {
            const frs = g.data.story.warFragments || [];
            const got = p.warChronicle || [];
            if (!got.length && !p.stages.ch6?.cleared) return '';
            return `<div class="th-h">亡靈大戰戰史 <small>（記憶碎片 ${got.length}/${frs.length}・於第七章「亡靈戰場」收集）</small></div>
              <div class="th-story th-chron">${frs.map((f) => got.includes(f.id) ? `<div class="tc-item"><b>${f.title}</b><p>${f.text}</p></div>` : '').join('') || '<div class="tc-miss">尚未收集任何記憶碎片。</div>'}${got.length < frs.length ? `<div class="tc-miss">還有 ${frs.length - got.length} 枚記憶碎片散落在亡靈戰場上……</div>` : ''}</div>`;
          })()}
        </div></div>`;
      b.querySelector('[data-a="prologue"]').onclick = () => { this.closePanel(true); this.prologue(null); };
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
      const asr = prog.activeSchoolRune();
      const runeColors = p.weaponRunes.slice(0, prog.genericSlots()).map((id) => (id ? prog.rune(id).color : null));
      if (prog.schoolSlotOpen()) runeColors.push(asr ? asr.color : null);
      const gi = prog.schoolInfo();
      viewer.show(cur, gi ? gi.color : w.color, enh, runeColors, gi ? { color: gi.color, q: gi.q } : null);
      const gd = g.data.gems;
      const gemSec = !prog.gemUnlocked() ? `<section class="fg-sec gem-sec locked"><h4>✦ 寶石鑲嵌・流派</h4><div class="fg-max">解放第四章「${g.data.stages.chapters.find((c) => c.id === gd.unlockChapter).name}」後開放</div></section>` : (() => {
        const wg = p.weaponGem;
        const rows = [];
        for (const [type, t] of Object.entries(gd.types)) for (let q = 0; q < gd.qualities.length; q++) {
          const n = prog.gemCount(type, q);
          if (!n) continue;
          const syn = prog.canSynth(type, q);
          rows.push(`<div class="gem-row" style="--gc:${t.color};--qc:${gd.qualities[q].color}">
            <span class="gem-dot"></span><span class="gem-nm"><b>${gd.qualities[q].name}${t.name}</b><small>${t.schoolName}</small></span><span class="gem-n">×${n}</span>
            <button class="btn small primary" data-socket="${type}:${q}">鑲嵌</button>
            ${q < 4 ? `<button class="btn small" data-synth="${type}:${q}" ${syn.ok ? '' : `disabled title="${syn.reason}"`}>合成（${gd.synthNeed}→1・${prog.synthCost(q)} 骨晶）</button>` : '<span class="gem-maxq">最高品質</span>'}
          </div>`);
        }
        const cur = wg ? `<div class="gem-cur" style="--gc:${gd.types[wg.type].color}">
            <div class="gc-h"><span class="gem-dot big"></span><b>${prog.gemLabel(wg)}</b><span class="gc-school">${gd.types[wg.type].schoolName}流</span><button class="btn small" data-a="unsocket">拆下</button></div>
            <div class="gc-desc">${gd.types[wg.type].desc}</div>
            <ul class="gc-eff">${schoolEffects(gd, wg.type, wg.q).map((x) => `<li>${x}</li>`).join('')}</ul>
            <div class="gc-res">◆ 流派共鳴｜${resonanceDesc(gd, wg.type)}</div>
          </div>` : '<div class="gem-cur empty">尚未鑲嵌寶石：鐮刀維持原本的死靈戰鬥方式。鑲嵌一顆寶石即可切換流派，隨時可免費拆裝。</div>';
        return `<section class="fg-sec gem-sec"><h4>✦ 寶石鑲嵌・流派 <small>（單孔：鑲嵌的寶石決定流派；${gd.synthNeed} 顆同種同品質可合成高一級）</small></h4>
          ${cur}
          <div class="gem-inv">${rows.length ? rows.join('') : '<div class="gem-empty">背包裡沒有寶石。永夜模式的精英、Boss 與通關獎勵會掉落寶石。</div>'}</div>
        </section>`;
      })();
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
          ${gemSec}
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
            <h4>✦ 符文鐫刻 <small>（第 ${cur} 階：${slots} 個符文槽；第 1、2 槽為通用符文（${wu.runeCost} 骨晶，不可重複），第 3 槽為流派符文槽（${wu.schoolRuneCost} 骨晶）；進化後保留）</small></h4>
            <div class="fg-runes">${[0, 1].map((i) => {
              const id = p.weaponRunes[i];
              const r = id ? prog.rune(id) : null;
              const locked = i >= slots;
              const needTier = wu.runeSlotsByTier.findIndex((n) => n > i) + 1;
              const other = p.weaponRunes[1 - i];
              return `<div class="rune-slot ${locked ? 'locked' : ''}" style="${r ? `--rc:${r.color}` : ''}">
                <div class="rs-h">符文槽 ${i + 1}・通用</div>
                ${locked ? `<div class="rs-lock">第 ${needTier} 階解鎖</div>` : `
                <div class="rs-cur">${r ? `<b>${r.name}</b><small>${r.desc}</small>` : '<span class="rs-empty">（空）</span>'}</div>
                <select data-slot="${i}">${wu.runes.map((x) => `<option value="${x.id}" ${x.id === id ? 'selected' : ''} ${x.id === other && i < slots ? 'disabled' : ''}>${x.name}：${x.desc}${x.id === other ? '（另一槽已鐫刻）' : ''}</option>`).join('')}</select>
                <button class="btn small" data-engrave="${i}" ${p.boneCrystals >= wu.runeCost ? '' : 'disabled'}>${r ? '重新鐫刻' : '鐫刻'}</button>`}
              </div>`;
            }).join('')}${(() => {
              const sc = prog.school();
              const head = '<div class="rs-h">符文槽 3・流派</div>';
              if (!prog.gemUnlocked()) return `<div class="rune-slot school locked">${head}<div class="rs-lock">寶石系統開放後使用</div></div>`;
              if (!prog.schoolSlotOpen()) return `<div class="rune-slot school locked">${head}<div class="rs-lock">第 ${wu.schoolRuneTier} 階解鎖</div></div>`;
              if (!sc) return `<div class="rune-slot school locked">${head}<div class="rs-lock">鑲嵌寶石後，依流派鐫刻流派符文</div></div>`;
              const list = prog.schoolRunesOf(sc);
              const curId = (p.schoolRuneSlot || {})[sc];
              const rr = asr;
              const owned = list.filter((x) => prog.ownsSchoolRune(x.id));
              return `<div class="rune-slot school" style="${rr ? `--rc:${rr.color}` : ''}">${head}
                <div class="rs-cur">${rr ? `<b>${rr.name}</b><small>${rr.desc}</small>` : '<span class="rs-empty">（空）</span>'}</div>
                <div class="rs-list">${list.map((x) => `<div class="rs-opt ${prog.ownsSchoolRune(x.id) ? '' : 'missing'} ${x.id === curId ? 'on' : ''}" style="--rc:${x.color}"><i></i><b>${x.name}</b><em>${x.role}</em>${prog.ownsSchoolRune(x.id) ? '' : '<small>未取得</small>'}</div>`).join('')}</div>
                ${owned.length ? `<select data-sslot>${owned.map((x) => `<option value="${x.id}" ${x.id === curId ? 'selected' : ''}>${x.name}：${x.desc}</option>`).join('')}</select>
                <button class="btn small" data-sengrave ${p.boneCrystals >= wu.schoolRuneCost ? '' : 'disabled'}>${rr ? '重新鐫刻' : '鐫刻'}</button>` : '<div class="rs-lock small">永夜模式通關可獲得流派符文</div>'}
                <div class="rs-note">換寶石時自動切換成該流派鐫刻的符文</div>
              </div>`;
            })()}</div>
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
      const se = b.querySelector('[data-sengrave]');
      if (se) se.onclick = () => {
        const id = b.querySelector('select[data-sslot]').value;
        const res = prog.engraveSchoolRune(id);
        if (!res.ok) { this.flash(res.reason, true); return; }
        g.audio.play('ritual'); g.audio.play('crystal');
        lastResult = `<span class="ok">已鐫刻流派符文 ${prog.rune(id).name}</span>`;
        viewer.flash(true);
        after();
      };
      b.querySelectorAll('[data-socket]').forEach((x) => x.onclick = () => {
        const [type, q] = x.dataset.socket.split(':');
        const gem = p.gems.find((gg) => gg.type === type && gg.q === +q);
        if (!gem) return;
        prog.socketGem(gem.uid);
        g.audio.play('crystal'); g.audio.play('ritual');
        lastResult = `<span class="ok">已鑲嵌 ${prog.gemLabel(gem)}：切換為${g.data.gems.types[type].schoolName}流</span>`;
        viewer.flash(true);
        prog.sanitizeArmy();
        after();
      });
      b.querySelectorAll('[data-synth]').forEach((x) => x.onclick = () => {
        const [type, q] = x.dataset.synth.split(':');
        const res = prog.synthGem(type, +q);
        if (!res.ok) { this.flash(res.reason, true); return; }
        g.audio.play('forge'); g.audio.play('crystal');
        lastResult = `<span class="ok">合成成功：${prog.gemLabel(res.gem)}</span>`;
        after();
      });
      const us = b.querySelector('[data-a="unsocket"]');
      if (us) us.onclick = () => { prog.unsocketGem(); g.audio.play('ui'); lastResult = '<span class="ok">已拆下寶石，恢復原本的戰鬥方式</span>'; after(); };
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
  /** 第四章通關後首次回城：領取永夜之石（三選一） */
  gemIntro() {
    const g = this.game;
    const prog = g.progression;
    const gd = g.data.gems;
    this.openPanel('永夜之石', (b) => {
      b.innerHTML = `<div class="gem-intro">
        <p class="res-note">深淵魔窟崩塌時，三顆吸飽了永夜之力的寶石落入你的手中。<br>鑲嵌在鐮刀上的寶石會改變你的戰鬥方式——選擇一顆作為你的第一個流派（之後可在白骨鍛造工坊隨時更換）。</p>
        <div class="gi-cards">${Object.entries(gd.types).map(([type, t]) => `<div class="gi-card" style="--gc:${t.color}">
          <div class="gi-gem"></div><div class="gi-name">${gd.qualities[gd.introQuality].name}${t.name}</div><div class="gi-school">${t.schoolName}流</div>
          <div class="gi-desc">${t.desc}</div>
          <ul>${schoolEffects(gd, type, gd.introQuality).map((x) => `<li>${x}</li>`).join('')}</ul>
          <div class="gc-res">◆ 共鳴｜${resonanceDesc(gd, type)}</div>
          <button class="btn primary" data-pick="${type}">選擇${t.name}</button></div>`).join('')}</div>
        <p class="res-note small">深淵傳送門已開放「永夜模式」：在已解放的章節挑戰更強的敵人，取得更多寶石。</p></div>`;
      b.querySelectorAll('[data-pick]').forEach((x) => x.onclick = () => {
        const type = x.dataset.pick;
        const gem = prog.addGem(type, gd.introQuality);
        prog.socketGem(gem.uid);
        prog.profile.gemIntroDone = true;
        prog.profile.nightmareMax = Math.max(1, prog.profile.nightmareMax || 0);
        prog.sanitizeArmy();
        this.closePanel(true);
        g.onStatsChanged();
        g.autosave();
        g.audio.play('ultimate');
        g.hud.banner(`${gd.types[type].schoolName}流 覺醒`, 'victory');
        g.hud.toast(`已鑲嵌 ${prog.gemLabel(gem)}。深淵傳送門已開放永夜模式`, 'good');
      });
    }, { wide: true, noClose: true, id: 'gemIntro' });
  }
  portal() {
    const g = this.game;
    const p = g.progression.profile;
    this.openPanel('深淵傳送門', (b) => {
      const chs = g.data.stages.chapters;
      const nt = g.data.gems.nightmare.tiers;
      const nmMax = g.progression.nightmareUnlocked();
      const unlocked = (c) => c.implemented && (c.index === 1 || p.stages[chs[c.index - 2].id]?.cleared);
      b.innerHTML = `<div class="stage-select">${chs.map((c) => `
        <div class="stage ${unlocked(c) ? '' : 'locked'}">
          <div class="st-sub">${c.subtitle}</div><div class="st-name">${c.name}</div>
          <div class="st-desc">${c.desc}</div><div class="st-boss">Boss：${c.bossName}</div>
          ${g.progression.hasServer() ? `<div class="st-legion ${g.progression.activeLegion(c) === 'cyber' ? 'cy' : ''}">出戰：${g.progression.activeLegion(c) === 'cyber' ? '⌬ 賽博軍團' : '☠ 白骨軍團'}${p.legion === 'cyber' && g.progression.activeLegion(c) !== 'cyber' ? '<small>（賽博需第二部全破）</small>' : ''}</div>` : ''}
          ${p.stages[c.id]?.cleared ? `<div class="st-clear">✔ 已解放　最佳 ${Math.floor(p.stages[c.id].bestTime / 60)}:${String(Math.floor(p.stages[c.id].bestTime % 60)).padStart(2, '0')}</div>` : ''}
          ${unlocked(c) ? `<button class="btn primary" data-go="${c.id}">進入戰場</button>` : c.implemented ? `<div class="st-lock">解放「${chs[c.index - 2].name}」後開啟</div>` : '<div class="st-lock">尚未實作（已建立資料結構與擴充介面）</div>'}
          ${nmMax && p.stages[c.id]?.cleared ? `<div class="st-nm">
            <div class="nm-h">☾ 永夜模式${p.nightmareBest?.[c.id] ? `<small>（最高突破 ${nt[p.nightmareBest[c.id] - 1].name}）</small>` : ''}</div>
            <select data-nmsel="${c.id}">${nt.slice(0, nmMax).map((t) => `<option value="${t.tier}" ${t.tier === nmMax ? 'selected' : ''}>${t.name}：敵人生命 ×${t.hp}・攻擊 ×${t.atk}・詞綴 ${t.affixes}</option>`).join('')}</select>
            <button class="btn nm" data-nmgo="${c.id}">永夜挑戰</button></div>` : ''}
        </div>`).join('')}</div>
        ${this._legionBar()}`;
      this._bindLegion(b, () => this.portal());
      b.querySelectorAll('[data-go]').forEach((x) => x.onclick = () => { this.closePanel(true); g.startStage(x.dataset.go); });
      b.querySelectorAll('[data-nmgo]').forEach((x) => x.onclick = () => {
        const id = x.dataset.nmgo;
        const tier = +b.querySelector(`select[data-nmsel="${id}"]`).value;
        this.closePanel(true);
        g.startStage(id, { nightmare: tier });
      });
      if (nmMax) {
        const info = document.createElement('div');
        info.className = 'ss-nm';
        info.innerHTML = `☾ 永夜模式：精英有 ${Math.round(g.data.gems.nightmare.eliteGemChance * 100)}% 機率、Boss 一定會掉落寶石，通關另得 1 顆；突破目前最高階會開放下一階（最高 ${nt[nt.length - 1].name}）。`;
        b.appendChild(info);
      }
    }, { wide: true });
  }
  // ================================================================ 第二部：雙軍團
  /** 出戰軍團切換列（白骨／賽博互斥） */
  _legionBar() {
    const g = this.game;
    const prog = g.progression;
    const p = prog.profile;
    const names = (list) => list.length ? list.map((t) => g.data.monsters.monsters[t].name).join('、') : '（空）';
    if (!prog.hasServer()) return `<div class="ss-army">出戰軍團：${p.army.length ? names(p.army) : '（空）— 可在召喚祭壇或 Tab 配置'}</div>`;
    const cy = p.legion === 'cyber';
    return `<div class="legion-bar">
      <div class="lg-h">出戰軍團（擇一）</div>
      <button class="lg ${cy ? 'off' : 'on'}" data-legion="bone"><b>☠ 白骨軍團</b><small>${cy ? '禁止出戰' : names(p.army)}</small></button>
      <button class="lg cyber ${cy ? 'on' : 'off'}" data-legion="cyber"><b>⌬ 賽博軍團</b><small>${!cy ? '未出戰' : names(p.cyberArmy)}</small></button>
      <div class="lg-note">賽博軍團可在第二部的關卡出戰${prog.part2Cleared() ? '，也能帶回第一部的地圖' : '（第二部全破後，也能帶回第一部的地圖）'}；第九章起只能由賽博軍團出戰。不適用的關卡會自動改由白骨軍團出戰。</div>
    </div>`;
  }
  _bindLegion(b, rerender) {
    const g = this.game;
    b.querySelectorAll('[data-legion]').forEach((x) => x.onclick = () => {
      const v = x.dataset.legion;
      const p = g.progression.profile;
      if (v === 'cyber' && !p.cyberArmy.length) { this.flash('尚未編組賽博亡靈：先到亡靈伺服器編組', true); return; }
      p.legion = v;
      g.autosave(); g.audio.play('ui');
      rerender();
    });
  }
  /** 亡靈伺服器（第八章通關後）：工程師匯入晶片、伺服器升級、賽博亡靈編組 */
  server(said = null) {
    const g = this.game;
    const prog = g.progression;
    const p = prog.profile;
    const data = g.data.monsters;
    const cyberTypes = Object.keys(data.monsters).filter((t) => data.monsters[t].cyber && !data.monsters[t].uncapturable);
    const pending = prog.pendingChips();
    const lines = pending ? [`帶了 ${pending} 片晶片回來？交給我吧，反組譯只要幾秒鐘。`, '晶片裡的殘響越多，生成的亡靈就越穩定……雖然我到現在還是不太懂「穩定的亡靈」是什麼意思。']
      : p.cyberArmy.length ? ['伺服器運作正常。妳的……呃，賽博亡靈們，狀態都很好。', '它們偶爾會在半夜自己開機，然後站在伺服器前面發呆。是正常的嗎？']
        : ['靈魂石的晶片可以從機械的殘骸上撿到。越多，生成的亡靈就越強。', '我以前在超級智能的外包廠寫韌體。沒想到有一天會幫死靈法師寫……這個。'];
    const say = said || lines[Math.floor(Math.random() * lines.length)];
    this.openPanel('亡靈伺服器', (b) => {
      const slots = prog.serverSlots();
      const cost = prog.serverUpgradeCost();
      const row = (t) => {
        const m = data.monsters[t], own = prog.owned(t), st = own ? prog.summonStats(t) : null, need = prog.monsterExpToNext(t);
        const chk = prog.canAddToCyberArmy(t);
        const inN = p.cyberArmy.filter((x) => x === t).length;
        return `<tr class="${own ? '' : 'dim'}"><td><span class="gem" style="background:${own ? '#38d8ff' : '#222'}"></span>${own ? m.name : (p.seen[t] ? m.name : '？？？')}${inN ? ` <small class="cy-in">×${inN}</small>` : ''}</td>
          <td>${m.role}</td><td>${own ? `Lv.${own.level}` : '—'}</td><td>${st ? st.atk : '—'}</td><td>${st ? st.hp : '—'}</td>
          <td>${own ? own.bones : 0}${p.chips[t] ? `<small class="cy-pend">＋${p.chips[t]}</small>` : ''}</td><td>${own ? (need ? `${own.exp}/${need}` : 'MAX') : '—'}</td>
          <td>${own ? `<button class="btn small ${chk.ok ? 'primary' : ''}" data-cadd="${t}" ${chk.ok ? '' : `disabled title="${chk.reason}"`}>編入</button>` : '<small class="why">尚未生成</small>'}</td></tr>`;
      };
      b.innerHTML = `<div class="server-panel army-editor">
        <div class="sv-eng"><div class="sv-av">⌬</div><div><div class="sv-name">工程師・諾亞</div><div class="sv-say">「${say}」</div></div></div>
        <div class="ae-head">
          <div class="ae-stat cy"><div>伺服器等級</div><b>Lv.${p.serverLevel}</b></div>
          <div class="ae-stat cy"><div>賽博編組</div><b>${prog.cyberLoad()} / ${slots}</b></div>
          <div class="ae-stat cy"><div>運算加成</div><b>+${Math.round(prog.serverBonus() * 100)}%</b></div>
          <div class="ae-stat"><div>骨晶</div><b>${p.boneCrystals}</b></div>
          <div class="ae-stat cy"><div>待匯入晶片</div><b>${pending}</b></div>
        </div>
        <div class="sv-acts">
          <button class="btn primary" data-a="import" ${pending ? '' : 'disabled'}>⇪ 交給諾亞匯入晶片${pending ? `（${pending}）` : ''}</button>
          ${cost !== null ? `<button class="btn" data-a="upgrade" ${p.boneCrystals >= cost ? '' : 'disabled'}>升級伺服器 → Lv.${p.serverLevel + 1}（編組 ${prog.serverSlots(p.serverLevel + 1)}・骨晶 ${cost}）</button>` : '<span class="sv-max">伺服器已是最高等級</span>'}
        </div>
        <div class="ae-h">賽博編組</div>
        <div class="ae-slots">${p.cyberArmy.map((t, i) => `<div class="slot cyber ${prog.slotCost(t) > 1 ? 'wide' : ''}"><div class="sn">${data.monsters[t].name}</div><div class="ss">Lv.${prog.owned(t).level}</div><div class="sb"><button class="btn small" data-cdel="${i}">移除</button></div></div>`).join('')}
          ${Array.from({ length: Math.max(0, slots - prog.cyberLoad()) }).map(() => '<div class="slot empty">空位</div>').join('')}</div>
        <div class="ae-h">賽博亡靈</div>
        <table class="ae-table"><thead><tr><th>名稱</th><th>定位</th><th>等級</th><th>攻擊</th><th>生命</th><th>晶片</th><th>升級</th><th></th></tr></thead><tbody>${cyberTypes.map(row).join('')}</tbody></table>
        ${this._legionBar()}
        <div class="lg-note">賽博亡靈的等級隨匯入的晶片數量提升；升級伺服器可增加編組數量並提高屬性。賽博亡靈只能召喚出戰前編組的隊伍，戰場上撿到的晶片要回城才能匯入。</div>
      </div>`;
      const re = (msg) => { g.autosave(); this.server(msg); };
      b.querySelector('[data-a="import"]').onclick = () => {
        const res = prog.importChips();
        g.audio.play('captured', { rarity: 'rare' });
        const news = res.filter((x) => x.first).map((x) => data.monsters[x.type].name);
        const ups = res.filter((x) => !x.first && x.level > x.before).map((x) => `${data.monsters[x.type].name} Lv.${x.level}`);
        // 首次生成的種類自動編入
        for (const x of res) if (x.first && prog.canAddToCyberArmy(x.type).ok) p.cyberArmy.push(x.type);
        if (news.length) this.flash(`生成新的賽博亡靈：${news.join('、')}`);
        else if (ups.length) this.flash(`等級提升：${ups.join('、')}`);
        if (g.mode && g.mode.refreshServer) g.mode.refreshServer();
        re(news.length ? `……成功了。${news.join('、')}的殘響重新組成了形體。它們在等妳的命令。` : ups.length ? '晶片匯入完成，殘響變得更清晰了。' : '匯入完成。');
      };
      const up = b.querySelector('[data-a="upgrade"]');
      if (up) up.onclick = () => { const r = prog.upgradeServer(); if (r.ok) { g.audio.play('levelUp'); re(`伺服器升級到 Lv.${r.level}。散熱風扇的聲音……好像變成了某種低語。`); } else this.flash(r.reason, true); };
      b.querySelectorAll('[data-cadd]').forEach((x) => x.onclick = () => { const t = x.dataset.cadd; if (prog.canAddToCyberArmy(t).ok) { p.cyberArmy.push(t); g.audio.play('ui'); re(say); } });
      b.querySelectorAll('[data-cdel]').forEach((x) => x.onclick = () => { p.cyberArmy.splice(+x.dataset.cdel, 1); if (!p.cyberArmy.length && p.legion === 'cyber') p.legion = 'bone'; g.audio.play('ui'); re(say); });
      this._bindLegion(b, () => re(say));
    }, { id: 'server', wide: true });
  }
  training() {
    this.openPanel('軍團訓練場', (b) => {
      b.innerHTML = `<div class="results"><p class="res-note">此設施尚未實作（規劃於後續版本）：將可對木樁與模擬敵軍測試不同軍團配置的戰鬥能力。</p>
      <p class="res-note">目前可直接進入「永夜墓園」實戰測試軍團，或在召喚祭壇調整配置。</p></div>`;
    });
  }
}
