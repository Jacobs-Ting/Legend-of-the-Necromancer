// ARPG 斜俯視角攝影機：平滑跟隨、滾輪縮放、旋轉、震動、建築遮擋透明化
import * as THREE from 'three';

const _v = new THREE.Vector3();
const _dir = new THREE.Vector3();

export class CameraController {
  constructor(camera) {
    this.camera = camera;
    this.target = new THREE.Vector3();
    this.focus = new THREE.Vector3();
    this.yaw = 0; // 0 = 攝影機在角色南方（+Z）看向北方
    this.pitch = 0.92; // 約 53°
    this.distance = 15;
    this.minDist = 9;
    this.maxDist = 34;
    this.extraDist = 0; // Boss / 無雙時的額外距離
    this.extraTarget = 0;
    this.shakeAmt = 0;
    this.occluders = [];
    this.raycaster = new THREE.Raycaster();
    this._fadeTimer = 0;
    this._faded = new Set();
  }
  snap(pos) {
    this.target.copy(pos);
    this.focus.copy(pos);
    this.update(0, null);
  }
  shake(a) { this.shakeAmt = Math.min(1.2, Math.max(this.shakeAmt, a)); }
  setExtra(d) { this.extraTarget = d; }
  rotate(a) { this.yaw += a; }
  zoom(steps) { this.distance = THREE.MathUtils.clamp(this.distance + steps * 1.6, this.minDist, this.maxDist); }
  setOccluders(list) {
    for (const o of this._faded) this._setFade(o, 1);
    this._faded.clear();
    this.occluders = list;
  }
  /** 回傳攝影機前方（水平）向量，用於 WASD */
  forward(out) { return out.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); }
  right(out) { return out.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)); }

  update(dt, followPos) {
    if (followPos) this.target.copy(followPos);
    const k = dt > 0 ? 1 - Math.exp(-dt * 8) : 1;
    this.focus.lerp(this.target, k);
    this.extraDist += (this.extraTarget - this.extraDist) * (dt > 0 ? 1 - Math.exp(-dt * 3) : 1);
    const d = this.distance + this.extraDist;
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    this.camera.position.set(
      this.focus.x + Math.sin(this.yaw) * cp * d,
      this.focus.y + sp * d,
      this.focus.z + Math.cos(this.yaw) * cp * d,
    );
    if (this.shakeAmt > 0.001) {
      const s = this.shakeAmt * 0.5;
      this.camera.position.x += (Math.random() - 0.5) * s;
      this.camera.position.y += (Math.random() - 0.5) * s;
      this.camera.position.z += (Math.random() - 0.5) * s;
      this.shakeAmt *= Math.exp(-dt * 9);
    }
    _v.copy(this.focus); _v.y += 1.0;
    this.camera.lookAt(_v);

    // 建築遮擋：每 0.12 秒檢查一次，被遮擋的建築淡化
    this._fadeTimer -= dt;
    if (this._fadeTimer <= 0 && this.occluders.length) {
      this._fadeTimer = 0.12;
      _v.copy(this.focus); _v.y += 1.2;
      _dir.subVectors(_v, this.camera.position);
      const len = _dir.length();
      _dir.normalize();
      this.raycaster.set(this.camera.position, _dir);
      this.raycaster.far = len - 0.5;
      const hits = this.raycaster.intersectObjects(this.occluders, true);
      const now = new Set();
      for (const h of hits) {
        let o = h.object;
        while (o && !o.userData.occluder) o = o.parent;
        if (o) now.add(o);
      }
      for (const o of this._faded) if (!now.has(o)) this._setFade(o, 1);
      for (const o of now) this._setFade(o, 0.22);
      this._faded = now;
    }
  }
  _setFade(root, opacity) {
    root.traverse((m) => {
      if (!m.isMesh) return;
      if (!m.userData._ownMat) {
        m.material = m.material.clone();
        m.userData._ownMat = true;
      }
      m.material.transparent = opacity < 1;
      m.material.opacity = opacity;
      m.material.depthWrite = opacity >= 1;
    });
  }
}
