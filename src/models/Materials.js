// 共用材質與程序化貼圖（避免每幀/每實體建立新材質）
import * as THREE from 'three';

function std(color, o = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.05, ...o });
}

let _cache = null;

/** 基礎材質（不含陣營差異） */
export function baseMaterials() {
  if (_cache) return _cache;
  _cache = {
    bone: std(0xe6dcc4, { roughness: 0.65 }),
    boneDark: std(0xa89a80, { roughness: 0.8 }),
    metal: std(0x55565e, { metalness: 0.75, roughness: 0.45 }),
    darkMetal: std(0x2c2c34, { metalness: 0.8, roughness: 0.4 }),
    rust: std(0x6b4a3a, { metalness: 0.4, roughness: 0.8 }),
    cloth: std(0x221c28, { roughness: 0.95, side: THREE.DoubleSide }),
    clothPurple: std(0x45285e, { roughness: 0.85, side: THREE.DoubleSide }),
    leather: std(0x1a1512, { roughness: 0.7 }),
    silver: std(0xcfd0dc, { metalness: 0.9, roughness: 0.28 }),
    gold: std(0xb8902a, { metalness: 0.85, roughness: 0.35 }),
    hair: std(0xeceef6, { roughness: 0.55, side: THREE.DoubleSide }),
    skin: std(0xeadcd8, { roughness: 0.6 }),
    flesh: std(0x5f6b55, { roughness: 0.9 }),
    wood: std(0x2e2018, { roughness: 0.9 }),
    feather: std(0x16121c, { roughness: 0.6, side: THREE.DoubleSide }),
    membrane: new THREE.MeshStandardMaterial({ color: 0x3a2050, roughness: 0.8, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false }),
    lips: std(0x5a2848, { roughness: 0.5 }),
    // 女主角專用（依 Higgsfield 立繪重新設計）：深紫黑禮服帶微光，在暗色地面上仍看得出輪廓
    gown: std(0x2e2040, { roughness: 0.75, side: THREE.DoubleSide, emissive: 0x24103a, emissiveIntensity: 0.6 }),
    gownSheen: std(0x6a34a0, { roughness: 0.55, side: THREE.DoubleSide, emissive: 0x4a1a78, emissiveIntensity: 0.8 }),
    hairS: std(0xf0f0fa, { roughness: 0.5, side: THREE.DoubleSide, emissive: 0x404058, emissiveIntensity: 0.45 }),
    crownBone: std(0xc8b48a, { roughness: 0.45, metalness: 0.35, emissive: 0x2a2010, emissiveIntensity: 0.4 }),
    toxic: new THREE.MeshStandardMaterial({ color: 0x1a3008, emissive: 0x7dff3a, emissiveIntensity: 2.0, roughness: 0.4 }),
    plagueCloth: std(0x2c3328, { roughness: 0.95, side: THREE.DoubleSide }),
    oldLeather: std(0x3a2a1e, { roughness: 0.75 }),
    mask: std(0xbfae8a, { roughness: 0.55 }),
    witchSkin: std(0x8a9a78, { roughness: 0.8 }),
    gargoyleStone: std(0x6a6872, { roughness: 0.95 }),
    blackGold: std(0x3a3442, { metalness: 0.8, roughness: 0.32 }),
    holyFire: new THREE.MeshStandardMaterial({ color: 0x301000, emissive: 0xffa030, emissiveIntensity: 2.4 }),
    // 第四章：深淵魔窟
    obsidian: std(0x3a3442, { metalness: 0.3, roughness: 0.3, emissive: 0x200604, emissiveIntensity: 0.5 }),
    lava: new THREE.MeshStandardMaterial({ color: 0x3a0c00, emissive: 0xff5a10, emissiveIntensity: 2.6, roughness: 0.5 }),
    abyssCrystal: new THREE.MeshStandardMaterial({ color: 0x3a1050, emissive: 0xb050ff, emissiveIntensity: 1.3, roughness: 0.15, metalness: 0.3 }),
    chitin: std(0x2a2430, { roughness: 0.55, metalness: 0.2 }),
    // 第五章：永夜皇城
    crimson: new THREE.MeshStandardMaterial({ color: 0x6a0e1a, roughness: 0.85, side: THREE.DoubleSide }),
    bloodGlow: new THREE.MeshStandardMaterial({ color: 0x300008, emissive: 0xff2038, emissiveIntensity: 2.2 }),
    royalPlate: std(0x2c2834, { metalness: 0.75, roughness: 0.35 }),
    // 第六章：終結之地（混沌生物：沒有靈魂，不受陣營材質影響）
    chaosFlesh: std(0x1e2a2a, { roughness: 0.55, metalness: 0.1, emissive: 0x0a1a18, emissiveIntensity: 0.6 }),
    chaosHide: std(0x2a1f34, { roughness: 0.4, metalness: 0.25, emissive: 0x12061e, emissiveIntensity: 0.6 }),
    chaosEye: new THREE.MeshStandardMaterial({ color: 0x404000, emissive: 0xd8ff40, emissiveIntensity: 2.4, roughness: 0.2 }),
    chaosPupil: new THREE.MeshBasicMaterial({ color: 0x050208 }),
    voidGlow: new THREE.MeshStandardMaterial({ color: 0x062420, emissive: 0x30ffc8, emissiveIntensity: 2.0 }),
    voidRobe: std(0x14101c, { roughness: 0.95, side: THREE.DoubleSide }),
    // 第二部：賽博亡靈時代（敵方：白色陶瓷裝甲＋紅色警示燈；靈魂石為青色）
    cyberShell: std(0xd8dce4, { roughness: 0.35, metalness: 0.2 }),
    cyberDark: std(0x1c1e26, { roughness: 0.45, metalness: 0.6 }),
    cyberMetal: std(0x5a5e6a, { roughness: 0.35, metalness: 0.85 }),
    visor: std(0x050608, { roughness: 0.1, metalness: 0.9 }),
    neon: new THREE.MeshStandardMaterial({ color: 0x300008, emissive: 0xff2a48, emissiveIntensity: 2.6 }),
    soulStone: new THREE.MeshStandardMaterial({ color: 0x043040, emissive: 0x40e8ff, emissiveIntensity: 2.2, roughness: 0.15, metalness: 0.2 }),
    hoodie: std(0x3a4a3c, { roughness: 0.95, side: THREE.DoubleSide }),
    // 第十章：啟示錄的全息造物（撒拉弗）
    holoBody: new THREE.MeshStandardMaterial({ color: 0x0a2830, emissive: 0x9ff0ff, emissiveIntensity: 1.1, roughness: 0.3, transparent: true, opacity: 0.78, depthWrite: false }),
    holoWing: new THREE.MeshBasicMaterial({ color: 0x40e8ff, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    denim: std(0x2a3448, { roughness: 0.9 }),
  };
  return _cache;
}

const variants = {};
/** 陣營材質：enemy（暗紅）/ friendly（幽紫）/ player */
export function factionMaterials(faction) {
  if (variants[faction]) return variants[faction];
  const b = baseMaterials();
  const v = { ...b };
  if (faction === 'enemy') {
    v.eye = new THREE.MeshBasicMaterial({ color: 0xff2a1a });
    v.glow = new THREE.MeshStandardMaterial({ color: 0x400808, emissive: 0xff3010, emissiveIntensity: 2.2 });
  } else {
    v.eye = new THREE.MeshBasicMaterial({ color: 0xd890ff });
    v.glow = new THREE.MeshStandardMaterial({ color: 0x200830, emissive: 0xa040ff, emissiveIntensity: 2.4 });
    // 友軍骨骼帶淡紫冷光，與敵人區分
    v.bone = std(0xd8cfe8, { roughness: 0.6, emissive: 0x3a1a5a, emissiveIntensity: 0.35 });
    v.boneDark = std(0x9c90b0, { roughness: 0.8, emissive: 0x24103a, emissiveIntensity: 0.3 });
    v.flesh = std(0x5a5068, { roughness: 0.9, emissive: 0x1a0a2a, emissiveIntensity: 0.4 });
    v.rust = std(0x4a3a58, { metalness: 0.5, roughness: 0.7 });
    v.metal = std(0x4c4a60, { metalness: 0.8, roughness: 0.4, emissive: 0x120620, emissiveIntensity: 0.4 });
    // 收伏後的熔岩魔物：地火轉為冥紫色
    v.lava = new THREE.MeshStandardMaterial({ color: 0x240830, emissive: 0xb048ff, emissiveIntensity: 2.4, roughness: 0.5 });
    v.bloodGlow = new THREE.MeshStandardMaterial({ color: 0x200830, emissive: 0xc050ff, emissiveIntensity: 2.2 });
    v.crimson = new THREE.MeshStandardMaterial({ color: 0x3a1450, roughness: 0.85, side: THREE.DoubleSide });
    // 反組譯後的賽博亡靈：裝甲染成暗紫、警示燈轉為青色、靈魂石轉為冥紫
    v.cyberShell = std(0x6a5a88, { roughness: 0.35, metalness: 0.3, emissive: 0x1a0a30, emissiveIntensity: 0.5 });
    v.cyberDark = std(0x16121e, { roughness: 0.45, metalness: 0.6, emissive: 0x0a0414, emissiveIntensity: 0.4 });
    v.neon = new THREE.MeshStandardMaterial({ color: 0x042030, emissive: 0x38d8ff, emissiveIntensity: 2.6 });
    v.soulStone = new THREE.MeshStandardMaterial({ color: 0x200830, emissive: 0xb060ff, emissiveIntensity: 2.4, roughness: 0.15 });
    v.holoBody = new THREE.MeshStandardMaterial({ color: 0x1a0a30, emissive: 0xc8a0ff, emissiveIntensity: 1.1, roughness: 0.3, transparent: true, opacity: 0.78, depthWrite: false });
    v.holoWing = new THREE.MeshBasicMaterial({ color: 0xa060ff, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  }
  if (faction === 'ancient' || faction === 'blood' || faction === 'living' || faction === 'pastSelena') {
    // 第七章：千年前的兩大死靈軍團
    const tint = (m, color, em, ei) => { const c = m.clone(); if (color != null) c.color = new THREE.Color(color); if (em != null) { c.emissive = new THREE.Color(em); c.emissiveIntensity = ei; } return c; };
    if (faction === 'ancient') {
      // 骨之軍團（千年前瑟蕾娜）：象牙金白的古代骸骨，金色魂火
      for (const k of ['bone', 'boneDark', 'boneOld']) if (v[k]) v[k] = tint(v[k], 0xf0e4c0, 0x806020, 0.35);
      for (const k of ['armor', 'iron', 'rust', 'plate', 'royalPlate']) if (v[k]) v[k] = tint(v[k], 0xb89850, 0x402800, 0.3);
      for (const k of ['cloth', 'robe', 'cape']) if (v[k]) v[k] = tint(v[k], 0xe8e0d0, 0x403010, 0.2);
      const g = new THREE.MeshStandardMaterial({ color: 0x302000, emissive: 0xffd870, emissiveIntensity: 2.4 });
      v.eye = g; v.glow = g; v.soul = g;
    } else if (faction === 'blood') {
      // 血之軍團（千年前魔皇）：被血月浸染的亡者
      for (const k of ['bone', 'boneDark', 'boneOld']) if (v[k]) v[k] = tint(v[k], 0xb07068, 0x400008, 0.4);
      for (const k of ['armor', 'iron', 'rust', 'plate', 'royalPlate']) if (v[k]) v[k] = tint(v[k], 0x501018, 0x300004, 0.4);
      for (const k of ['cloth', 'robe', 'cape']) if (v[k]) v[k] = tint(v[k], 0x6a0c14, 0x200002, 0.3);
      const g = new THREE.MeshStandardMaterial({ color: 0x300000, emissive: 0xff2030, emissiveIntensity: 2.4 });
      v.eye = g; v.glow = g; v.soul = g;
    } else if (faction === 'living') {
      // 千年前的魔皇：尚未成為不死者的血之死靈法師
      for (const k of ['armor', 'iron', 'plate', 'royalPlate']) if (v[k]) v[k] = tint(v[k], 0x8a6a2a, 0x301800, 0.35);
      for (const k of ['bone', 'boneDark']) if (v[k]) v[k] = tint(v[k], 0xd8b8a0, null, 0);
      const g = new THREE.MeshStandardMaterial({ color: 0x300000, emissive: 0xff4030, emissiveIntensity: 2.6 });
      v.eye = g; v.glow = g; v.bloodGlow = g;
    } else {
      // 千年前的瑟蕾娜：全盛時期的白骨女王（象牙白金禮服＋金色魂光）
      v.clothPurple = tint(v.clothPurple, 0x3a2a50, 0x201030, 0.3);
      v.gown = tint(v.gown, 0xd8ccb0, 0x302410, 0.35);
      v.gownSheen = tint(v.gownSheen, 0xb8903a, 0x403008, 0.5);
      v.crownBone = tint(v.crownBone, 0xf0d890, 0x604010, 0.6);
      const g = new THREE.MeshStandardMaterial({ color: 0x302000, emissive: 0xffe090, emissiveIntensity: 2.6 });
      v.eye = g; v.glow = g;
    }
  }
  if (faction === 'phantom') {
    // 前代 Boss 的混沌幻影：半透明紫黑，雙眼泛著混沌黃綠光
    const ph = new THREE.MeshStandardMaterial({ color: 0x140a24, emissive: 0x6a28c0, emissiveIntensity: 0.9, roughness: 0.5, transparent: true, opacity: 0.72, depthWrite: false });
    const glow = new THREE.MeshStandardMaterial({ color: 0x202000, emissive: 0xd8ff40, emissiveIntensity: 2.4 });
    for (const k of Object.keys(v)) v[k] = ph;
    v.eye = glow; v.glow = glow; v.bloodGlow = glow; v.lava = glow; v.holyFire = glow; v.toxic = glow;
  }
  if (faction === 'holo' || faction === 'holoFriend') {
    // 數位死靈術的資料複製體：半透明全息（敵方青白、友方冥紫）
    const enemyH = faction === 'holo';
    const hb = new THREE.MeshStandardMaterial({ color: enemyH ? 0x062028 : 0x140828, emissive: enemyH ? 0x60e8ff : 0xb070ff, emissiveIntensity: 1.0, roughness: 0.4, transparent: true, opacity: 0.55, depthWrite: false });
    const hg = new THREE.MeshStandardMaterial({ color: 0x101010, emissive: enemyH ? 0xffffff : 0xe0c0ff, emissiveIntensity: 2.2 });
    for (const k of Object.keys(v)) v[k] = hb;
    v.neon = hg; v.soulStone = hg; v.eye = hg; v.glow = hg;
  }
  if (faction === 'silhouette') {
    const black = new THREE.MeshBasicMaterial({ color: 0x08060c });
    for (const k of Object.keys(v)) v[k] = black;
  }
  variants[faction] = v;
  return v;
}

// ---------- 程序化貼圖 ----------
function canvasTex(w, h, draw, repeat = 1) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  return t;
}

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

export function stoneTexture(seed = 1, base = [70, 68, 74]) {
  return canvasTex(256, 256, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = `rgb(${base})`; g.fillRect(0, 0, w, h);
    // 石磚
    const bh = 32;
    for (let y = 0; y < h; y += bh) {
      const off = (y / bh) % 2 ? 32 : 0;
      for (let x = -off; x < w; x += 64) {
        const v = (r() - 0.5) * 26;
        g.fillStyle = `rgb(${base[0] + v},${base[1] + v},${base[2] + v})`;
        g.fillRect(x + 2, y + 2, 60, bh - 4);
      }
    }
    for (let i = 0; i < 1600; i++) {
      const v = r() * 40 - 20;
      g.fillStyle = `rgba(${120 + v},${118 + v},${124 + v},0.12)`;
      g.fillRect(r() * w, r() * h, 2, 2);
    }
    g.strokeStyle = 'rgba(10,10,14,0.5)';
    for (let i = 0; i < 14; i++) {
      g.beginPath();
      let x = r() * w, y = r() * h;
      g.moveTo(x, y);
      for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 30; y += r() * 20; g.lineTo(x, y); }
      g.stroke();
    }
  });
}

export function groundTexture(seed = 7) {
  return canvasTex(512, 512, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = '#2a2a26'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) {
      const v = r();
      const c = v < 0.5 ? `rgba(60,64,48,${0.25 * r()})` : v < 0.8 ? `rgba(40,36,34,${0.3 * r()})` : `rgba(80,84,70,${0.2 * r()})`;
      g.fillStyle = c;
      const s = 2 + r() * 6;
      g.fillRect(r() * w, r() * h, s, s);
    }
    // 枯草
    g.strokeStyle = 'rgba(90,92,62,0.35)';
    for (let i = 0; i < 1400; i++) {
      const x = r() * w, y = r() * h;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 4, y - 3 - r() * 5); g.stroke();
    }
  }, 14);
}

export function runeCircleTexture(color = '#b060ff') {
  return canvasTex(512, 512, (g, w, h) => {
    const cx = w / 2, cy = h / 2;
    g.clearRect(0, 0, w, h);
    g.strokeStyle = color; g.fillStyle = color;
    g.shadowColor = color; g.shadowBlur = 14;
    g.lineWidth = 6;
    g.beginPath(); g.arc(cx, cy, 240, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 3;
    g.beginPath(); g.arc(cx, cy, 214, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(cx, cy, 120, 0, Math.PI * 2); g.stroke();
    // 五芒星
    g.lineWidth = 4; g.beginPath();
    for (let i = 0; i <= 5; i++) {
      const a = -Math.PI / 2 + (i * 4 * Math.PI) / 5;
      const x = cx + Math.cos(a) * 210, y = cy + Math.sin(a) * 210;
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.stroke();
    // 符文
    g.font = 'bold 26px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const runes = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ';
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      g.save(); g.translate(cx + Math.cos(a) * 227, cy + Math.sin(a) * 227); g.rotate(a + Math.PI / 2);
      g.fillText(runes[i % runes.length], 0, 0); g.restore();
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.beginPath(); g.arc(cx + Math.cos(a) * 120, cy + Math.sin(a) * 120, 12, 0, Math.PI * 2); g.stroke();
    }
  });
}

export function softDotTexture() {
  return canvasTex(64, 64, (g, w, h) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
}

export function fogTexture(seed = 3) {
  return canvasTex(256, 256, (g, w, h) => {
    const r = rng(seed);
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      const x = 40 + r() * 176, y = 40 + r() * 176, rad = 30 + r() * 60;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(200,190,230,0.10)');
      gr.addColorStop(1, 'rgba(200,190,230,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }
  });
}

export function stainedGlassTexture(seed = 11) {
  return canvasTex(128, 256, (g, w, h) => {
    const r = rng(seed);
    const cols = ['#6a1a8a', '#2a3aa0', '#a01a3a', '#c08a20', '#1a7a6a', '#5a2ab0'];
    g.fillStyle = '#0a0a10'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16) {
      g.fillStyle = cols[Math.floor(r() * cols.length)];
      g.fillRect(x + 1, y + 1, 14, 14);
    }
    g.strokeStyle = '#050508'; g.lineWidth = 3;
    g.beginPath(); g.arc(w / 2, h * 0.3, 40, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke();
  }, 1);
}
