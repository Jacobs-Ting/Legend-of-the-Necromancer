// 第七章 Boss：千年前的魔皇 —— 尚未成為不死者的血之死靈法師。
// 沿用第五章魔皇的劍技（皇家斬擊、血月審判、帝王衝鋒），但「永夜降臨」換成「血之復甦」：
// 在自己周圍立起 4 座血之祭壇（血月結晶），期間不斷從戰場上的屍骸喚起血之軍團。
import { EmperorBoss } from './EmperorBoss.js';

export class PastEmperorBoss extends EmperorBoss {
  init(type, data, opts = {}) {
    super.init(type, data, opts);
    this.renderFaction = 'living';
    this.scale = 2.1;
    return this;
  }
  setVariant() { this.renderFaction = 'living'; }
  summonList(second) {
    return second
      ? ['imperialGuard@blood', 'skeleton@blood', 'bloodArbalest@blood', 'ghoul@blood', 'imperialGuard@blood', 'lich@blood']
      : ['skeleton@blood', 'skeleton@blood', 'bloodArbalest@blood', 'ghoul@blood', 'imperialGuard@blood'];
  }
  summonToast(second) { return second ? '血之死靈術：戰場上的屍骸接連站了起來！' : '魔皇以鮮血為契約，喚起了血之軍團！'; }
  nightCenter() { return { x: this.pos.x, z: this.pos.z, ax: this.pos.x, az: this.pos.z }; }
  nightText() { return { banner: '血之復甦', toast: '魔皇立起血之祭壇並展開護盾！30 秒內摧毀 4 座祭壇，否則血潮將吞沒戰場' }; }
  _eternalNight() {
    super._eternalNight();
    if (this.night) this.night.raiseT = 3;
    this.ctx.hud.say('永夜魔皇', '那時的我……真的以為，這樣就能讓所有人不再死去。', 5);
  }
  _nightTick(dt) {
    const n = this.night;
    if (n) {
      n.raiseT -= dt;
      if (n.raiseT <= 0) {
        n.raiseT = 6;
        const ctx = this.ctx;
        const alive = n.shards.filter((s) => s.alive && !s.dying);
        for (const s of alive.slice(0, 2)) {
          ctx.spawn.spawnEnemy(Math.random() < 0.5 ? 'skeleton@blood' : 'ghoul@blood', s.pos.x + (Math.random() - 0.5) * 3, s.pos.z + (Math.random() - 0.5) * 3, { aggro: true });
          ctx.particles.emit({ x: s.pos.x, y: 0.5, z: s.pos.z, count: 16, radius: 1, speed: 2, up: 3, color: 0xff2030, size: 0.4, life: 0.7 });
        }
      }
    }
    super._nightTick(dt);
  }
}
