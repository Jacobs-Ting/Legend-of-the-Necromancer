// LocalStorage 存檔
const KEY = 'eternal-night-queen-of-bones.save.v1';

export class SaveSystem {
  hasSave() {
    try { return !!localStorage.getItem(KEY); } catch { return false; }
  }
  load() {
    try {
      const s = localStorage.getItem(KEY);
      return s ? JSON.parse(s) : null;
    } catch (e) {
      console.warn('讀取存檔失敗', e);
      return null;
    }
  }
  save(profile) {
    try {
      profile.savedAt = Date.now();
      localStorage.setItem(KEY, JSON.stringify(profile));
      return true;
    } catch (e) {
      console.warn('存檔失敗', e);
      return false;
    }
  }
  /** 匯出存檔為 JSON 檔案（瀏覽器下載） */
  exportFile(profile, data) {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
    const payload = { game: 'eternal-night-queen-of-bones', format: 1, exportedAt: now.toISOString(), profile };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `永夜輓歌存檔_Lv${profile.level}_${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    void data;
    return a.download;
  }
  /** 解析匯入的存檔文字，回傳 profile；格式錯誤時丟出中文錯誤訊息 */
  parseImport(text) {
    let obj;
    try { obj = JSON.parse(text); } catch { throw new Error('檔案不是有效的 JSON 格式'); }
    const profile = obj && obj.game === 'eternal-night-queen-of-bones' ? obj.profile : obj; // 也接受直接的 profile
    if (!profile || typeof profile !== 'object') throw new Error('找不到存檔內容');
    if (!Number.isFinite(profile.level) || profile.level < 1 || profile.level > 999) throw new Error('存檔的等級資料不正確');
    if (typeof profile.collection !== 'object' || !Array.isArray(profile.army)) throw new Error('存檔缺少魔物收藏或軍團資料');
    return profile;
  }
  /** 開啟檔案選擇器並讀取存檔 */
  pickFile() {
    return new Promise((resolve, reject) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json,application/json';
      input.style.display = 'none';
      input.onchange = () => {
        const f = input.files && input.files[0];
        input.remove();
        if (!f) { reject(new Error('未選擇檔案')); return; }
        const rd = new FileReader();
        rd.onload = () => { try { resolve(this.parseImport(String(rd.result))); } catch (e) { reject(e); } };
        rd.onerror = () => reject(new Error('讀取檔案失敗'));
        rd.readAsText(f);
      };
      document.body.appendChild(input);
      input.click();
    });
  }
  clear() {
    try { localStorage.removeItem(KEY); } catch { /* ignore */ }
  }
}
