import { resonanceDesc } from './Menus.js';
// 軍團配置：增加、減少、替換召喚魔物；不得超出等級、召喚數量與靈魂容量限制
export class ArmyEditor {
  constructor(game) {
    this.game = game;
    this.replaceIdx = -1;
  }
  render(container, opts = {}) {
    const g = this.game;
    const prog = g.progression;
    const data = g.data.monsters;
    const army = prog.profile.army;
    const cap = prog.armyCap();
    const use = prog.armyUsage();
    const owned = Object.keys(data.monsters).filter((t) => prog.owned(t) && !data.monsters[t].cyber);
    // 第二部：出戰軍團為賽博時，白骨軍團顯示「禁止」
    const bLeg = opts.battle ? opts.battle.ctx.legion : (prog.hasServer() && prog.profile.legion === 'cyber' ? 'cyber' : 'bone');
    const banned = bLeg === 'cyber';
    const inBattle = opts.mode === 'battle';
    // 寶石流派共鳴
    const si = prog.schoolInfo();
    const resTag = (t) => (si && prog.resonant(t) ? `<span class="res-tag" style="--gc:${si.color}" title="與${si.schoolName}流共鳴">共鳴</span>` : '');
    const resN = si ? army.filter((t) => prog.resonant(t)).length : 0;
    const row = (t) => {
      const m = data.monsters[t], r = data.rarities[m.rarity], st = prog.summonStats(t), own = prog.owned(t);
      const need = prog.monsterExpToNext(t);
      let chk;
      if (this.replaceIdx >= 0) {
        const tmp = army.slice(); tmp.splice(this.replaceIdx, 1);
        chk = prog.canAddToArmy(t, tmp);
      } else chk = prog.canAddToArmy(t);
      return `<tr>
        <td><span class="gem" style="background:${r.color}"></span>${m.name}${resTag(t)}</td>
        <td style="color:${r.color}">${r.name}</td><td>Lv.${st.level}</td><td>${m.role}</td>
        <td>${st.atk}</td><td>${st.hp}</td><td>${m.soulCost}</td>
        <td class="sk">${m.skills[0].name}${st.skillUnlocked && m.skills.length > 1 ? '＋' : ''}</td>
        <td>${own.bones}</td><td>${need ? `${own.exp}/${need}` : 'MAX'}</td>
        <td><button class="btn small ${chk.ok ? 'primary' : ''}" data-add="${t}" ${chk.ok ? '' : `disabled title="${chk.reason}"`}>${this.replaceIdx >= 0 ? '替換' : '＋'}</button>
        ${chk.ok ? '' : `<div class="why">${chk.reason}</div>`}</td></tr>`;
    };
    container.innerHTML = `
      <div class="army-editor ${banned ? 'banned' : ''}">
        ${banned ? `<div class="ae-ban">⌬ ${opts.battle ? '本關' : '目前'}出戰的是賽博軍團（${prog.profile.cyberArmy.map((t) => data.monsters[t].name).join('、')}）——白骨軍團禁止出戰。${opts.battle ? '' : '<button class="btn small" data-a="toBone">改由白骨軍團出戰</button>'}</div>` : ''}
        <div class="ae-head">
          <div class="ae-stat"><div>召喚數量</div><b>${use.count} / ${cap.summonCap}</b></div>
          <div class="ae-stat"><div>已消耗靈魂</div><b>${use.souls}</b></div>
          <div class="ae-stat"><div>剩餘靈魂容量</div><b>${cap.soulCap - use.souls} / ${cap.soulCap}</b></div>
          <div class="ae-stat"><div>女主角等級</div><b>Lv.${prog.profile.level}</b></div>
          ${si ? `<div class="ae-stat res" style="--gc:${si.color}"><div>${si.schoolName}流共鳴</div><b>${resN} / ${army.length}</b></div>` : ''}
        </div>
        ${si ? `<div class="ae-res" style="--gc:${si.color}">◆ ${resonanceDesc(g.data.gems, si.type)}</div>` : ''}
        <div class="ae-h">出戰配置 ${this.replaceIdx >= 0 ? '<span class="warn">— 選擇要替換成的魔物（再點一次取消）</span>' : ''}</div>
        <div class="ae-slots">
          ${army.map((t, i) => {
            const m = data.monsters[t], r = data.rarities[m.rarity];
            return `<div class="slot ${i === this.replaceIdx ? 'sel' : ''}" style="border-color:${r.color}">
              <div class="sn">${m.name}${resTag(t)}</div><div class="ss">靈魂 ${m.soulCost}・Lv.${prog.owned(t).level}</div>
              <div class="sb"><button class="btn small" data-rep="${i}">替換</button><button class="btn small" data-del="${i}">移除</button></div></div>`;
          }).join('')}
          ${Array.from({ length: Math.max(0, cap.summonCap - army.length) }).map(() => '<div class="slot empty">空位</div>').join('')}
        </div>
        <div class="ae-h">已收伏魔物</div>
        ${owned.length ? `<table class="ae-table"><thead><tr><th>魔物</th><th>稀有度</th><th>等級</th><th>定位</th><th>攻擊</th><th>生命</th><th>靈魂</th><th>特殊技能</th><th>骸骨</th><th>升級</th><th></th></tr></thead>
        <tbody>${owned.map(row).join('')}</tbody></table>` : '<div class="army-empty">尚未收伏任何魔物。前往戰場擊殺魔物並收伏其骸骨。</div>'}
        <div class="ae-foot">
          <button class="btn" data-a="clear">清空配置</button>
          ${inBattle && !banned ? '<button class="btn primary" data-a="apply">套用並召喚（U）</button>' : ''}
        </div>
      </div>`;
    const rerender = () => { g.autosave(); this.render(container, opts); };
    container.querySelectorAll('[data-add]').forEach((b) => b.onclick = () => {
      const t = b.dataset.add;
      if (this.replaceIdx >= 0) { army.splice(this.replaceIdx, 1, t); this.replaceIdx = -1; }
      else army.push(t);
      g.audio.play('ui');
      rerender();
    });
    container.querySelectorAll('[data-del]').forEach((b) => b.onclick = () => { army.splice(+b.dataset.del, 1); this.replaceIdx = -1; g.audio.play('ui'); rerender(); });
    container.querySelectorAll('[data-rep]').forEach((b) => b.onclick = () => { const i = +b.dataset.rep; this.replaceIdx = this.replaceIdx === i ? -1 : i; this.render(container, opts); });
    const tb = container.querySelector('[data-a="toBone"]');
    if (tb) tb.onclick = () => { prog.profile.legion = 'bone'; g.audio.play('ui'); rerender(); };
    const clr = container.querySelector('[data-a="clear"]');
    if (clr) clr.onclick = () => { army.length = 0; this.replaceIdx = -1; rerender(); };
    const ap = container.querySelector('[data-a="apply"]');
    if (ap) ap.onclick = () => {
      const ctx = opts.battle.ctx;
      // 解散配置外的召喚魔物
      const want = {};
      for (const t of army) want[t] = (want[t] || 0) + 1;
      for (const u of ctx.summons) {
        if (!u.alive || u.dying) continue;
        if ((want[u.type] || 0) > 0) want[u.type]--;
        else ctx.summon.dismiss(u);
      }
      g.menus.closePanel();
      ctx.summon.summonLoadout(true);
    };
  }
}
