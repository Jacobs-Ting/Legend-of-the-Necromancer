// 鍛造工坊的 3D 鐮刀預覽（可拖曳旋轉，隨強化等級與符文即時更新）
import * as THREE from 'three';
import { WeaponFactory } from '../models/WeaponFactory.js';

export class WeaponViewer {
  constructor() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    this.renderer.setSize(300, 340);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.canvas = this.renderer.domElement;
    this.canvas.className = 'viewer-canvas weapon-canvas';
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.HemisphereLight(0xd0c8ff, 0x302030, 1.6));
    const d = new THREE.DirectionalLight(0xffffff, 2.4); d.position.set(3, 4, 5); this.scene.add(d);
    this.rim = new THREE.DirectionalLight(0xa060ff, 3); this.rim.position.set(-4, 2, -3); this.scene.add(this.rim);
    this.camera = new THREE.PerspectiveCamera(32, 300 / 340, 0.1, 50);
    this.camera.position.set(0, 0.4, 5.4);
    this.camera.lookAt(0, 0.35, 0);
    this.pivot = new THREE.Group();
    this.scene.add(this.pivot);
    this.yaw = 0.6;
    this.auto = true;
    let drag = false, lx = 0;
    this.canvas.addEventListener('pointerdown', (e) => { drag = true; this.auto = false; lx = e.clientX; this.canvas.setPointerCapture(e.pointerId); });
    this.canvas.addEventListener('pointermove', (e) => { if (drag) { this.yaw += (e.clientX - lx) * 0.012; lx = e.clientX; } });
    this.canvas.addEventListener('pointerup', () => { drag = false; });
    this._loop = this._loop.bind(this);
    this.flashT = 0;
  }
  show(tier, color, enhance, runeColors, gem = null) {
    if (this.weapon) this.pivot.remove(this.weapon.group);
    this.weapon = WeaponFactory.scythe(tier, color, { enhance, runeColors, gem });
    this.weapon.group.rotation.z = -0.35;
    this.weapon.group.position.y = 0.05;
    this.pivot.add(this.weapon.group);
    this.rim.color.set(color);
    this.enhance = enhance;
    this.baseI = this.weapon.coreMat.emissiveIntensity;
  }
  /** 強化成功 / 失敗的閃光 */
  flash(success) { this.flashT = 0.6; this.flashOk = success; }
  start() { if (!this.running) { this.running = true; this._last = performance.now(); requestAnimationFrame(this._loop); } }
  stop() { this.running = false; }
  _loop(now) {
    if (!this.running) return;
    requestAnimationFrame(this._loop);
    const dt = Math.min(0.05, (now - this._last) / 1000);
    this._last = now;
    if (this.auto) this.yaw += dt * 0.6;
    this.pivot.rotation.y = this.yaw;
    if (this.weapon) {
      const pulse = 1 + Math.sin(now / 300) * 0.15 * Math.min(1, (this.enhance || 0) / 5);
      let k = pulse;
      if (this.flashT > 0) { this.flashT -= dt; k += (this.flashOk ? 3 : -0.7) * (this.flashT / 0.6); }
      this.weapon.coreMat.emissiveIntensity = Math.max(0.2, Math.min(5, this.baseI * k));
      this.pivot.position.x = this.flashT > 0 && !this.flashOk ? Math.sin(now / 20) * 0.04 : 0;
    }
    this.renderer.render(this.scene, this.camera);
  }
}
