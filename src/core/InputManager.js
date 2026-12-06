// 鍵盤與滑鼠輸入：持續按住、單次按下、滑鼠地面座標
import * as THREE from 'three';

export class InputManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.down = new Set();
    this.pressed = new Set();
    this.released = new Set();
    this.mouse = new THREE.Vector2(); // NDC
    this.mouseButtons = [false, false, false];
    this.mousePressed = [false, false, false];
    this.mouseReleased = [false, false, false];
    this.wheel = 0;
    this.dragDX = 0;
    this.lastMouseMove = -99;
    this.enabled = true;
    this.uiOpen = false;

    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
      if (e.code === 'Tab' || e.code === 'Space') e.preventDefault();
      if (!this.down.has(e.code)) this.pressed.add(e.code);
      this.down.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this.down.delete(e.code);
      this.released.add(e.code);
    });
    window.addEventListener('blur', () => {
      this.down.clear();
      this.mouseButtons = [false, false, false];
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('mousedown', (e) => {
      if (e.button > 2) return;
      this.mouseButtons[e.button] = true;
      this.mousePressed[e.button] = true;
      if (e.button === 1) e.preventDefault();
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button > 2) return;
      if (this.mouseButtons[e.button]) this.mouseReleased[e.button] = true;
      this.mouseButtons[e.button] = false;
    });
    window.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      this.mouse.y = -((e.clientY - r.top) / r.height) * 2 + 1;
      if (this.mouseButtons[1]) this.dragDX += e.movementX;
      this.lastMouseMove = performance.now() / 1000;
    });
    canvas.addEventListener('wheel', (e) => {
      this.wheel += Math.sign(e.deltaY);
      e.preventDefault();
    }, { passive: false });
  }
  isDown(code) { return this.enabled && this.down.has(code); }
  wasPressed(code) { return this.enabled && this.pressed.has(code); }
  wasReleased(code) { return this.released.has(code); }
  /** 每幀結束時清除單次事件 */
  endFrame() {
    this.pressed.clear();
    this.released.clear();
    this.mousePressed = [false, false, false];
    this.mouseReleased = [false, false, false];
    this.wheel = 0;
    this.dragDX = 0;
  }
  /** 回傳以攝影機為基準的 WASD 輸入（x 右、y 前） */
  moveAxis(out) {
    out.set(0, 0);
    if (!this.enabled) return out;
    if (this.down.has('KeyW') || this.down.has('ArrowUp')) out.y += 1;
    if (this.down.has('KeyS') || this.down.has('ArrowDown')) out.y -= 1;
    if (this.down.has('KeyA') || this.down.has('ArrowLeft')) out.x -= 1;
    if (this.down.has('KeyD') || this.down.has('ArrowRight')) out.x += 1;
    if (out.lengthSq() > 1) out.normalize();
    return out;
  }
}
