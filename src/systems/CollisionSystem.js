// Spatial Hash Grid：避免每個單位每幀搜尋所有其他單位；靜態障礙物碰撞
export class SpatialHash {
  constructor(cell = 4) {
    this.cell = cell;
    this.inv = 1 / cell;
    this.map = new Map();
    this.pool = [];
  }
  _key(cx, cz) { return (cx + 4096) * 8192 + (cz + 4096); }
  clear() {
    for (const arr of this.map.values()) { arr.length = 0; this.pool.push(arr); }
    this.map.clear();
  }
  insert(u) {
    const k = this._key(Math.floor(u.pos.x * this.inv), Math.floor(u.pos.z * this.inv));
    let a = this.map.get(k);
    if (!a) { a = this.pool.pop() || []; this.map.set(k, a); }
    a.push(u);
  }
  /** 查詢圓形範圍內的單位，寫入 out 陣列（預先篩選，不做精確距離檢查以外的工作） */
  query(x, z, r, out, filter) {
    out.length = 0;
    const x0 = Math.floor((x - r) * this.inv), x1 = Math.floor((x + r) * this.inv);
    const z0 = Math.floor((z - r) * this.inv), z1 = Math.floor((z + r) * this.inv);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const a = this.map.get(this._key(cx, cz));
        if (!a) continue;
        for (let i = 0; i < a.length; i++) {
          const u = a[i];
          if (filter && !filter(u)) continue;
          const dx = u.pos.x - x, dz = u.pos.z - z;
          const rr = r + u.radius;
          if (dx * dx + dz * dz <= rr * rr) out.push(u);
        }
      }
    }
    return out;
  }
}

export class CollisionSystem {
  constructor() {
    this.circles = []; // {x,z,r}
    this.boxes = []; // {x,z,hw,hd}
    this.bounds = { minX: -60, maxX: 60, minZ: -70, maxZ: 70 };
    this.staticGrid = new Map();
    this.cell = 8;
    this.gates = []; // 可開關的阻擋（第十章：防火牆門）{x,z,hw,hd,on}
  }
  clear() { this.circles.length = 0; this.boxes.length = 0; this.staticGrid.clear(); this.gates = []; }
  addCircle(x, z, r) { this._index({ type: 0, x, z, r }); }
  addBox(x, z, hw, hd) { this._index({ type: 1, x, z, hw, hd }); }
  _index(c) {
    (c.type ? this.boxes : this.circles).push(c);
    const ext = (c.type ? Math.max(c.hw, c.hd) : c.r) + 1.5;
    const x0 = Math.floor((c.x - ext) / this.cell), x1 = Math.floor((c.x + ext) / this.cell);
    const z0 = Math.floor((c.z - ext) / this.cell), z1 = Math.floor((c.z + ext) / this.cell);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
      const k = i * 10007 + j;
      if (!this.staticGrid.has(k)) this.staticGrid.set(k, []);
      this.staticGrid.get(k).push(c);
    }
  }
  /** 將位置推出靜態障礙物，並限制在場景邊界內 */
  resolve(pos, radius) {
    const b = this.bounds;
    if (pos.x < b.minX + radius) pos.x = b.minX + radius;
    if (pos.x > b.maxX - radius) pos.x = b.maxX - radius;
    if (pos.z < b.minZ + radius) pos.z = b.minZ + radius;
    if (pos.z > b.maxZ - radius) pos.z = b.maxZ - radius;
    let hit = false;
    for (let i = 0; i < this.gates.length; i++) {
      const c = this.gates[i];
      if (!c.on) continue;
      const dx = pos.x - c.x, dz = pos.z - c.z;
      const ox = c.hw + radius - Math.abs(dx), oz = c.hd + radius - Math.abs(dz);
      if (ox > 0 && oz > 0) { if (ox < oz) pos.x += Math.sign(dx || 1) * ox; else pos.z += Math.sign(dz || 1) * oz; hit = true; }
    }
    const list = this.staticGrid.get(Math.floor(pos.x / this.cell) * 10007 + Math.floor(pos.z / this.cell));
    if (!list) return hit;
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (c.type === 0) {
        const dx = pos.x - c.x, dz = pos.z - c.z;
        const rr = c.r + radius;
        const d2 = dx * dx + dz * dz;
        if (d2 < rr * rr && d2 > 1e-6) {
          const d = Math.sqrt(d2);
          pos.x = c.x + (dx / d) * rr;
          pos.z = c.z + (dz / d) * rr;
          hit = true;
        }
      } else {
        const dx = pos.x - c.x, dz = pos.z - c.z;
        const ox = c.hw + radius - Math.abs(dx), oz = c.hd + radius - Math.abs(dz);
        if (ox > 0 && oz > 0) {
          if (ox < oz) pos.x += Math.sign(dx || 1) * ox;
          else pos.z += Math.sign(dz || 1) * oz;
          hit = true;
        }
      }
    }
    return hit;
  }
}
