// 設定：畫質（低/中/高）、背景音樂、音效音量、靜音、效能監控面板
export class Settings {
  constructor(game) { this.game = game; }
  render(container) {
    const g = this.game;
    const s = g.progression.profile.settings;
    const Q = g.data.levels.quality;
    container.innerHTML = `
      <div class="settings">
        <div class="set-row"><label>畫質</label><div class="seg">${Object.entries(Q).map(([k, q]) => `<button class="btn small ${s.quality === k ? 'primary' : ''}" data-q="${k}">${q.name}</button>`).join('')}</div></div>
        <div class="set-desc">${(() => { const q = Q[s.quality]; return `解析度 ×${q.pixelRatio}・陰影 ${q.shadows ? '開' : '關'}・Bloom ${q.bloom ? '開' : '關'}・敵人上限 ${q.maxEnemies}・粒子 ${q.particles}`; })()}<br><small>變更敵人上限、陰影與薄霧於下一場戰鬥完整生效。</small></div>
        <div class="set-row"><label>背景音樂</label><input type="range" min="0" max="1" step="0.05" value="${s.bgm}" data-v="bgm"><span>${Math.round(s.bgm * 100)}</span></div>
        <div class="set-row"><label>音效</label><input type="range" min="0" max="1" step="0.05" value="${s.sfx}" data-v="sfx"><span>${Math.round(s.sfx * 100)}</span></div>
        <div class="set-row"><label>靜音</label><button class="btn small ${s.mute ? 'primary' : ''}" data-a="mute">${s.mute ? '已靜音' : '關閉'}</button></div>
        <div class="set-row"><label>效能監控</label><button class="btn small ${s.perf ? 'primary' : ''}" data-a="perf">${s.perf ? '顯示中' : '隱藏'}</button><small>（快捷鍵 ` + '`' + ` 或 F3）</small></div>
        <div class="set-row"><label>存檔檔案</label><button class="btn small primary" data-a="export">匯出存檔</button><button class="btn small" data-a="import">匯入存檔</button></div>
        <div class="set-desc">匯出會下載一個 .json 檔，可用來備份、換電腦，或在移動資料夾後還原進度。</div>
        <div class="set-row"><label>存檔</label><button class="btn small danger" data-a="wipe">刪除存檔並重新開始</button></div>
      </div>`;
    container.querySelectorAll('[data-q]').forEach((b) => b.onclick = () => { s.quality = b.dataset.q; g.applyQuality(); g.autosave(); this.render(container); });
    container.querySelectorAll('[data-v]').forEach((r) => r.oninput = () => { s[r.dataset.v] = parseFloat(r.value); r.nextElementSibling.textContent = Math.round(s[r.dataset.v] * 100); g.audio.applyVolume(); });
    container.querySelectorAll('[data-v]').forEach((r) => r.onchange = () => g.autosave());
    container.querySelector('[data-a="mute"]').onclick = () => { s.mute = !s.mute; g.audio.applyVolume(); g.autosave(); this.render(container); };
    container.querySelector('[data-a="perf"]').onclick = () => { g.togglePerf(); this.render(container); };
    container.querySelector('[data-a="export"]').onclick = () => g.exportSave();
    container.querySelector('[data-a="import"]').onclick = () => g.importSave();
    container.querySelector('[data-a="wipe"]').onclick = () => {
      if (confirm('確定要刪除所有遊戲進度嗎？此動作無法復原。')) { g.save.clear(); location.reload(); }
    };
  }
}
