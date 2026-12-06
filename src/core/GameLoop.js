// 主迴圈：固定上限 dt、Hit Stop（短暫時間減速）
export class GameLoop {
  constructor(update) {
    this.update = update;
    this.running = false;
    this.last = 0;
    this.hitStopT = 0;
    this.hitStopScale = 0.06;
    this.timeScale = 1;
    this.frameTime = 0;
    this.fps = 60;
    this._fpsAcc = 0;
    this._fpsN = 0;
    this._tick = this._tick.bind(this);
  }
  start() {
    this.running = true;
    this.last = performance.now();
    requestAnimationFrame(this._tick);
  }
  hitStop(sec, scale = 0.06) {
    if (sec > this.hitStopT) this.hitStopT = sec;
    this.hitStopScale = scale;
  }
  _tick(now) {
    if (!this.running) return;
    requestAnimationFrame(this._tick);
    let raw = (now - this.last) / 1000;
    this.last = now;
    if (raw > 0.1) raw = 0.1; // 分頁切換回來時避免大跳躍
    let scale = this.timeScale;
    if (this.hitStopT > 0) {
      this.hitStopT -= raw;
      scale *= this.hitStopScale;
    }
    const t0 = performance.now();
    this.update(raw * scale, raw);
    this.frameTime = performance.now() - t0;
    this._fpsAcc += raw;
    this._fpsN++;
    if (this._fpsAcc >= 0.5) {
      this.fps = this._fpsN / this._fpsAcc;
      this._fpsAcc = 0;
      this._fpsN = 0;
    }
  }
}
