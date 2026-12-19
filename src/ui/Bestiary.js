// 魔物圖鑑：古老魔法書雙頁介面＋3D 魔物檢視器（旋轉、播放攻擊動畫）
import * as THREE from 'three';
import { MonsterFactory, animateGroup } from '../models/MonsterFactory.js';
import { factionMaterials } from '../models/Materials.js';

export class MonsterViewer {
  constructor() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    this.renderer.setSize(360, 300);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.canvas = this.renderer.domElement;
    this.canvas.className = 'viewer-canvas';
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.HemisphereLight(0xc8c0ff, 0x302030, 1.6));
    const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(3, 5, 4); this.scene.add(d);
    const rim = new THREE.DirectionalLight(0xa060ff, 2.5); rim.position.set(-4, 2, -4); this.scene.add(rim);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, 0.2, 32), new THREE.MeshStandardMaterial({ color: 0x2a2434, roughness: 0.8 }));
    base.position.y = -0.1;
    this.scene.add(base);
    this.camera = new THREE.PerspectiveCamera(35, 360 / 300, 0.1, 100);
    this.yaw = 0.5;
    this.group = null;
    this.anim = 'idle';
    this.t = 0;
    this.running = false;
    let drag = false, lx = 0;
    this.canvas.addEventListener('pointerdown', (e) => { drag = true; lx = e.clientX; this.canvas.setPointerCapture(e.pointerId); });
    this.canvas.addEventListener('pointermove', (e) => { if (drag) { this.yaw += (e.clientX - lx) * 0.012; lx = e.clientX; } });
    this.canvas.addEventListener('pointerup', () => (drag = false));
    this._loop = this._loop.bind(this);
  }
  show(type, data, known, advanced) {
    if (this.group) this.scene.remove(this.group.root);
    const mats = factionMaterials(known ? 'friendly' : 'silhouette');
    this.group = MonsterFactory.buildGroup(data.model, mats);
    const s = data.model === 'dragon' ? 0.55 : data.model === 'guardian' || data.model === 'minotaur' ? 0.85 : data.model === 'crystalSpider' ? 0.8 : data.model === 'eternalEmperor' ? 0.62 : data.model === 'chaosLord' ? 0.3 : data.model === 'abyssTentacle' ? 0.48 : 1;
    this.group.root.scale.setScalar(s * (advanced ? 1.08 : 1));
    this.scene.add(this.group.root);
    const h = this.group.def.height * s;
    this.fly = data.flying ? 0.4 : 0;
    this.camera.position.set(0, h * 0.7 + 0.6, h * 1.5 + 3.2);
    this.camTarget = new THREE.Vector3(0, h * 0.5 + this.fly * 0.5, 0);
    this.anim = 'idle';
    this.t = 0;
    this.data = data;
  }
  playAttack() { this.anim = 'attack'; this.t = 0; }
  start() { if (!this.running) { this.running = true; this._last = performance.now(); requestAnimationFrame(this._loop); } }
  stop() { this.running = false; }
  _loop(now) {
    if (!this.running) return;
    requestAnimationFrame(this._loop);
    const dt = Math.min(0.05, (now - this._last) / 1000);
    this._last = now;
    this.t += dt;
    if (!this.group) return;
    let st;
    if (this.anim === 'attack') {
      const dur = 1.1;
      st = { anim: this.t < dur ? 'skill' : 'idle', t: this.t, at: this.t / dur, time: now / 1000, phase: 0, speed: 0, seed: 0 };
      if (this.t > dur + 0.6) { this.anim = 'idle'; }
    } else if (this.anim === 'walk') {
      st = { anim: 'walk', t: this.t, at: 0, time: now / 1000, phase: this.t * 6, speed: 4, seed: 0 };
    } else st = { anim: 'idle', t: this.t, at: 0, time: now / 1000, phase: 0, speed: 0, seed: 0 };
    animateGroup(this.group, st);
    this.group.root.rotation.y = this.yaw;
    this.group.root.position.y = this.fly;
    this.camera.lookAt(this.camTarget);
    this.renderer.render(this.scene, this.camera);
  }
}

export class Bestiary {
  constructor(game) {
    this.game = game;
    this.viewer = null;
    this.selected = 'skeleton';
  }
  render(container, opts = {}) {
    const g = this.game;
    const data = g.data.monsters;
    const prog = g.progression;
    if (!this.viewer) this.viewer = new MonsterViewer();
    if (opts.focusType) this.selected = opts.focusType;
    const all = Object.keys(data.monsters).filter((t) => !data.monsters[t].hidden);
    const types = all.filter((t) => !data.monsters[t].soulless && !data.monsters[t].uncapturable && !data.monsters[t].cyber);
    // 第二部：賽博亡靈（伺服器生成，遭遇後顯示）
    const cyber = all.filter((t) => data.monsters[t].cyber && !data.monsters[t].uncapturable && (prog.owned(t) || prog.profile.seen[t]));
    // 混沌生物與千年前的兩大死靈法師：無法收伏，遭遇後才會出現在圖鑑末尾
    const chaos = all.filter((t) => (data.monsters[t].soulless || data.monsters[t].uncapturable) && prog.profile.seen[t]);
    container.innerHTML = `
      <div class="book">
        <div class="page left">
          <div class="page-h">✠ 亡靈圖鑑 ✠</div>
          <div class="collect-count">已收伏 ${types.filter((t) => prog.owned(t)).length} / ${types.length}</div>
          <div class="mon-list">${types.map((t) => {
            const m = data.monsters[t], own = prog.owned(t), r = data.rarities[m.rarity];
            return `<div class="mon-item ${own ? 'own' : 'unknown'} ${t === this.selected ? 'sel' : ''}" data-t="${t}">
              <span class="gem" style="background:${own ? r.color : '#222'}"></span>
              <span class="mn">${own ? m.name : '？？？'}</span>
              <span class="ml">${own ? `Lv.${own.level}` : (prog.profile.seen[t] ? '已遭遇' : '未知')}</span></div>`;
          }).join('')}${cyber.length ? `<div class="mon-sep cy">賽博亡靈（亡靈伺服器）</div>${cyber.map((t) => { const own = prog.owned(t); return `<div class="mon-item ${own ? 'own' : 'unknown'} ${t === this.selected ? 'sel' : ''}" data-t="${t}"><span class="gem" style="background:${own ? '#38d8ff' : '#222'}"></span><span class="mn">${data.monsters[t].name}</span><span class="ml">${own ? `Lv.${own.level}` : '已遭遇'}</span></div>`; }).join('')}` : ''}${chaos.length ? `<div class="mon-sep">無法收伏的存在</div>${chaos.map((t) => `<div class="mon-item chaos ${t === this.selected ? 'sel' : ''}" data-t="${t}"><span class="gem" style="background:${data.rarities[data.monsters[t].rarity].color}"></span><span class="mn">${data.monsters[t].name}</span><span class="ml">已遭遇</span></div>`).join('')}` : ''}</div>
        </div>
        <div class="page right"><div class="viewer-wrap"></div><div class="mon-detail"></div></div>
      </div>`;
    container.querySelector('.viewer-wrap').appendChild(this.viewer.canvas);
    container.querySelectorAll('.mon-item').forEach((e) => e.addEventListener('click', () => {
      this.selected = e.dataset.t;
      g.audio.play('ui');
      this.render(container, { ...opts, focusType: null });
    }));
    this._detail(container.querySelector('.mon-detail'), opts, container);
    this.viewer.start();
  }
  _detail(box, opts, container) {
    const g = this.game;
    const data = g.data.monsters;
    const prog = g.progression;
    const t = this.selected;
    const m = data.monsters[t];
    const own = prog.owned(t);
    const r = data.rarities[m.rarity];
    if (m.cyber && !m.uncapturable) {
      const st = own ? prog.summonStats(t) : null;
      this.viewer.show(t, m, true, false);
      const need = own ? prog.monsterExpToNext(t) : null;
      box.innerHTML = `<div class="md-name" style="color:${r.color}">${m.name}${own ? ` <small>Lv.${own.level}</small>` : ''}</div><div class="md-r" style="color:${r.color}">【賽博亡靈】 ${m.role}</div>
        ${st ? `<div class="md-stats"><span>生命 <b>${st.hp}</b></span><span>攻擊 <b>${st.atk}</b></span><span>速度 <b>${m.speed}</b></span><span>召喚魔力 <b>${m.summon.mpCost}</b></span></div>
        <div class="md-prog">已匯入晶片 <b>${own.bones}</b>　升級進度 ${need ? `<b>${own.exp}/${need}</b>` : '<b>MAX</b>'}<div class="bar exp small"><i style="width:${need ? (own.exp / need) * 100 : 100}%"></i></div></div>` : ''}
        <ul class="md-skills">${m.skills.map((s) => `<li><b>${s.name}</b><br><small>${s.desc}</small></li>`).join('')}</ul>
        <p class="lore">${m.lore}</p>
        <div class="md-hint">${own ? '賽博亡靈由城堡的亡靈伺服器編組，只能召喚出戰前編組的隊伍。' : `擊毀牠會掉落晶片${prog.profile.chips[t] ? `（已撿到 ${prog.profile.chips[t]} 片，待匯入）` : ''}。把晶片交給地堡工程師匯入伺服器，就能生成可召喚的賽博亡靈。`}</div>`;
      return;
    }
    if (m.soulless || m.uncapturable) {
      this.viewer.show(t, m, true, false);
      box.innerHTML = `<div class="md-name" style="color:${r.color}">${m.name}</div><div class="md-r">${m.soulless ? '混沌生物' : m.cyber ? '靈魂石網路' : '千年前・亡靈大戰'}・${m.role}</div>
        <p class="lore">${m.lore}</p>
        <ul class="md-skills">${m.skills.map((s) => `<li><b>${s.name}</b>：${s.desc}</li>`).join('')}</ul>
        <div class="md-hint">${m.soulless ? '混沌生物是混沌領主血肉的碎片，從來沒有靈魂——死靈法師無法收伏或召喚牠們。' : m.cyber ? '收割節點不會留下可用的晶片——它的晶片，早已和三百萬個靈魂一起燒毀了。' : '這是千年前的歷史本身。擊敗他們是為了改寫那一夜，而不是收伏——他們必須活下去。'}</div>`;
      return;
    }
    const st = own ? prog.summonStats(t) : null;
    this.viewer.show(t, m, !!own, st && st.advanced);
    if (!own) {
      box.innerHTML = `<div class="md-name">？？？</div><div class="md-r">神秘的黑色剪影</div>
        <p class="lore">${prog.profile.seen[t] ? `你曾遭遇此魔物。擊敗牠並收伏其骸骨，即可解鎖。` : '尚未遭遇此魔物。'}</p>
        <div class="md-hint">稀有度：${r.name}　需要等級：Lv.${m.unlockLevel}</div>`;
      return;
    }
    const ml = data.monsterLevel;
    const need = prog.monsterExpToNext(t);
    const chk = prog.canSummonType(t);
    const skills = m.skills.map((s, i) => {
      const locked = i > 0 && !st.skillUnlocked;
      return `<li class="${locked ? 'locked' : ''}"><b>${s.name}</b>${locked ? `（Lv.${ml.skillUnlockLevel} 解鎖）` : ''}<br><small>${s.desc}</small></li>`;
    }).join('') + `<li class="${st.skillUnlocked ? '' : 'locked'}"><b>亡靈狂怒</b>${st.skillUnlocked ? '' : `（Lv.${ml.skillUnlockLevel} 解鎖）`}<br><small>攻擊速度 +20%</small></li>`
      + `<li class="${st.advanced ? '' : 'locked'}"><b>進階外觀・靈魂光暈</b>${st.advanced ? '' : `（Lv.${ml.advancedLookLevel} 解鎖）`}<br><small>體型 +10%，散發幽紫靈光</small></li>`;
    const inBattle = opts.mode === 'battle';
    box.innerHTML = `
      <div class="md-name" style="color:${r.color}">${m.name} <small>Lv.${own.level}</small></div>
      <div class="md-r" style="color:${r.color}">【${r.name}】 ${m.role}</div>
      <div class="md-stats">
        <span>生命 <b>${st.hp}</b></span><span>攻擊 <b>${st.atk}</b></span><span>速度 <b>${m.speed}</b></span>
        <span>靈魂消耗 <b>${m.soulCost}</b></span><span>解鎖等級 <b>Lv.${m.unlockLevel}</b></span><span>召喚魔力 <b>${m.summon.mpCost}</b></span>
      </div>
      <div class="md-prog">已收集骸骨 <b>${own.bones}</b>　升級進度 ${need ? `<b>${own.exp}/${need}</b>` : '<b>MAX</b>'}
        <div class="bar exp small"><i style="width:${need ? (own.exp / need) * 100 : 100}%"></i></div></div>
      <ul class="md-skills">${skills}</ul>
      <p class="lore">${m.lore}</p>
      <div class="md-btns">
        <button class="btn" data-a="atk">▶ 播放攻擊動畫</button>
        <button class="btn" data-a="walk">▶ 行走</button>
        <button class="btn primary" data-a="summon" ${chk.ok ? '' : 'disabled'}>${inBattle ? '召喚' : '加入軍團'}</button>
      </div>
      ${chk.ok ? '' : `<div class="md-hint warn">${chk.reason}</div>`}
      <div class="md-hint">拖曳模型可旋轉視角</div>`;
    box.querySelector('[data-a="atk"]').onclick = () => this.viewer.playAttack();
    box.querySelector('[data-a="walk"]').onclick = () => { this.viewer.anim = 'walk'; this.viewer.t = 0; };
    box.querySelector('[data-a="summon"]').onclick = () => {
      if (inBattle) {
        const ctx = opts.battle.ctx;
        const p = ctx.player;
        const u = ctx.summon.summon(t, p.pos.x + Math.sin(p.yaw + Math.PI) * 2.5, p.pos.z + Math.cos(p.yaw + Math.PI) * 2.5, {});
        if (u) { ctx.summon.autoAddToArmy(t); g.menus.closePanel(); }
      } else {
        const res = prog.canAddToArmy(t);
        if (res.ok) { prog.profile.army.push(t); g.autosave(); g.audio.play('summon'); g.menus.flash(`${m.name} 已加入軍團配置`); }
        else g.menus.flash(res.reason, true);
        this.render(container, opts);
      }
    };
  }
  close() { if (this.viewer) this.viewer.stop(); }
}
