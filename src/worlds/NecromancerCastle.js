// 專屬基地：亡靈城堡 — 白骨王座、召喚祭壇、魔物收藏大廳、白骨鍛造工坊、軍團訓練場、深淵傳送門
import * as THREE from 'three';
import { Player } from '../entities/Player.js';
import { Unit } from '../entities/Unit.js';
import { CollisionSystem, SpatialHash } from '../systems/CollisionSystem.js';
import { GothicBuildingFactory as GB, envMaterials } from '../models/GothicBuildingFactory.js';
import { MonsterFactory, animateGroup } from '../models/MonsterFactory.js';
import { factionMaterials, stoneTexture, softDotTexture } from '../models/Materials.js';
import { UnitRenderer } from '../models/UnitRenderer.js';
import { ParticleSystem } from '../effects/ParticleSystem.js';
import { SlashEffects, WeaponTrail } from '../effects/SlashEffect.js';
import { MagicEffects } from '../effects/SummonEffect.js';
import { G, T, merge, skullGeo, boneSeg } from '../models/geo.js';

const _ray = new THREE.Raycaster();
const _plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _hit = new THREE.Vector3();

export class NecromancerCastle {
  constructor(game) {
    this.game = game;
    this.scene = new THREE.Scene();
    this.isCastle = true;
    const q = game.quality;
    const prof = game.progression.profile;
    const ctx = {
      game, data: game.data, input: game.input, audio: game.audio, hud: game.hud, loop: game.loop,
      progression: game.progression, quality: q, cameraCtl: game.cameraCtl, camera: game.camera,
      enemies: [], summons: [], structures: [], time: 0, mouseGround: null, uiBlocking: false,
    };
    this.ctx = ctx;
    ctx.collision = new CollisionSystem();
    ctx.collision.bounds = { minX: -26, maxX: 26, minZ: -34, maxZ: 30 };
    ctx.grid = new SpatialHash(4);
    ctx.particles = new ParticleSystem(this.scene, 2500);
    ctx.particles.limit = Math.min(2500, q.particles);
    ctx.slashes = new SlashEffects(this.scene);
    ctx.magic = new MagicEffects(this.scene);
    ctx.trail = new WeaponTrail(this.scene, 18);
    // 城堡內的簡化系統介面（攻擊只播放特效）
    ctx.combat = {
      nearestEnemy: () => null,
      playerSlash: (p, idx, range, st) => {
        ctx.slashes.spawn({ x: p.pos.x, y: 1, z: p.pos.z, yaw: p.yaw, radius: range, arc: st.arc, color: p.weaponColor, duration: 0.25, flip: idx === 1 });
        if (st.wave) ctx.slashes.spawn({ x: p.pos.x, y: 0.9, z: p.pos.z, yaw: p.yaw, radius: 3, arc: 120, color: p.weaponColor, duration: 0.5, vx: Math.sin(p.yaw) * 20, vz: Math.cos(p.yaw) * 20 });
      },
    };
    ctx.skills = {
      tryUltimate: () => game.hud.toast('城堡中無法使用無雙技能', 'warn'),
      tryGrip: () => game.hud.toast('城堡中無法使用亡者之握', 'warn'),
      startVortex: (p) => { ctx.slashes.spawn({ x: p.pos.x, y: 1, z: p.pos.z, radius: 6, arc: 360, color: p.weaponColor, duration: 0.5 }); ctx.audio.play('vortex'); },
    };
    ctx.summon = { summonLoadout: () => game.hud.toast('在召喚祭壇（F）配置軍團，出戰時自動召喚', 'info') };
    ctx.capture = { tryCapture: () => this.interact() };
    this.build(prof.castleStage);
    ctx.player = new Player(ctx, this.scene);
    ctx.player.pos.set(0, 0, 20);
    ctx.player.yaw = Math.PI;
    this.renderer = new UnitRenderer(this.scene, { shadows: false });
    this.spawnResidents();
    game.cameraCtl.yaw = 0;
    game.cameraCtl.setExtra(0);
    game.cameraCtl.snap(ctx.player.pos);
    game.cameraCtl.setOccluders(this.occluders);
    this.showHUD();
    game.audio.playMusic('castle');
    this.frame = 0;
    this.near = null;
  }

  build(stage) {
    const s = this.scene;
    const M = envMaterials();
    const col = this.ctx.collision;
    this.occluders = [];
    s.background = new THREE.Color(0x0e0a18);
    s.fog = new THREE.FogExp2(0x140f22, 0.012);
    s.add(new THREE.HemisphereLight(0xa8a0e0, 0x3a3048, 1.9));
    s.add(new THREE.AmbientLight(0x544a78, 1.5));
    const moon = new THREE.DirectionalLight(0xc8ccff, 1.8);
    moon.position.set(30, 50, 20);
    s.add(moon);
    // 地板
    const ft = stoneTexture(41, [66, 62, 72]); ft.repeat.set(10, 12);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 72), new THREE.MeshStandardMaterial({ map: ft, color: 0xa09cb0, roughness: 0.9 }));
    floor.rotation.x = -Math.PI / 2; floor.position.z = -2;
    s.add(floor);
    const outer = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.MeshStandardMaterial({ color: 0x15121c, roughness: 1 }));
    outer.rotation.x = -Math.PI / 2; outer.position.y = -0.02;
    s.add(outer);
    // 紅毯通道
    const carpet = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 52), new THREE.MeshStandardMaterial({ color: 0x3a1030, roughness: 0.9 }));
    carpet.rotation.x = -Math.PI / 2; carpet.position.set(0, 0.015, -4);
    s.add(carpet);
    // 外牆 + 扶壁 + 彩繪玻璃
    const wallMat = M.stone;
    const wall = (x, z, w, d, h = 9) => {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(G.box(w, h, d), wallMat));
      g.children[0].position.y = h / 2;
      g.position.set(x, 0, z);
      g.userData.occluder = true;
      s.add(g);
      this.occluders.push(g);
      col.addBox(x, z, w / 2, d / 2);
      return g;
    };
    wall(0, -35, 54, 1.5, 12); // 北牆
    wall(-27, -2, 1.5, 66); wall(27, -2, 1.5, 66);
    wall(-16, 31, 22, 1.5, 7); wall(16, 31, 22, 1.5, 7); // 南牆（中央大門）
    for (let i = 0; i < 6; i++) {
      const z = -28 + i * 10;
      for (const sx of [-1, 1]) {
        const b = new THREE.Mesh(G.box(1.6, 11, 1.6), M.darkStone); b.position.set(sx * 28.3, 5.5, z); s.add(b);
        const sp = new THREE.Mesh(G.cone(0.9, 3, 4), M.roof); sp.position.set(sx * 28.3, 12.5, z); sp.rotation.y = Math.PI / 4; s.add(sp);
        const win = new THREE.Mesh(T(G.extrude((() => { const sh = new THREE.Shape(); sh.moveTo(-0.9, 0); sh.lineTo(-0.9, 3); sh.absarc(0, 3, 0.9, Math.PI, 0, true); sh.lineTo(0.9, 0); return sh; })(), 0.2), [0, 0, 0], [0, sx * Math.PI / 2, 0]), M.glass);
        win.position.set(sx * 26.15, 3, z + 5); s.add(win);
      }
    }
    // 四角塔樓
    for (const [x, z] of [[-27, -35], [27, -35], [-27, 31], [27, 31]]) {
      const t = new THREE.Mesh(G.cyl(3.2, 3.6, 18, 10), M.stone); t.position.set(x, 9, z); s.add(t);
      const r = new THREE.Mesh(G.cone(4, 10, 10), M.roof); r.position.set(x, 23, z); s.add(r);
      col.addCircle(x, z, 3.4);
    }
    // 北側大廳：王座高台
    const dais = new THREE.Mesh(G.cyl(6, 6.5, 0.6, 24, false), M.darkStone); dais.position.set(0, 0.3, -28); s.add(dais);
    const dais2 = new THREE.Mesh(G.cyl(4, 4.4, 0.6, 24, false), M.stone); dais2.position.set(0, 0.8, -29); s.add(dais2);
    const throne = new THREE.Group();
    const bone = factionMaterials('friendly').bone;
    throne.add(new THREE.Mesh(merge([T(G.box(2.4, 1.0, 1.8), [0, 0.5, 0]), T(G.box(2.6, 4.5, 0.4), [0, 2.6, -0.8])]), M.darkStone));
    throne.add(new THREE.Mesh(merge([T(G.box(2.0, 0.25, 1.4), [0, 1.1, 0.1]), T(G.box(2.0, 3.0, 0.15), [0, 2.6, -0.55])]), new THREE.MeshStandardMaterial({ color: 0x4a1a5a, roughness: 0.9 })));
    const boneParts = [T(skullGeo(2.2), [0, 5.1, -0.75])];
    for (let i = 0; i < 9; i++) { const a = -1.2 + (i / 8) * 2.4; boneParts.push(T(boneSeg(1.6, 0.06), [Math.sin(a) * 1.6, 4.2 + Math.cos(a) * 1.4, -0.8], [0, 0, -a])); }
    for (const sx of [-1, 1]) boneParts.push(T(boneSeg(1.2, 0.08), [sx * 1.25, 1.4, 0.1], [Math.PI / 2, 0, 0]), T(skullGeo(0.9), [sx * 1.25, 1.55, 0.75]));
    throne.add(new THREE.Mesh(merge(boneParts), bone));
    throne.position.set(0, 1.1, -30);
    s.add(throne);
    col.addCircle(0, -30, 2);
    // 燭台與點光源
    const lights = [];
    const addLight = (x, y, z, c, i, d) => { const l = new THREE.PointLight(c, i, d, 1.6); l.position.set(x, y, z); s.add(l); lights.push({ l, base: i, ph: Math.random() * 9 }); };
    const candles = stage >= 1 ? [[-5, -26], [5, -26], [-9, -22], [9, -22], [-4, 22], [4, 22], [-20, -6], [20, -6], [-20, 8], [20, 8]] : [[-5, -26], [5, -26], [-4, 22], [4, 22]];
    for (const [x, z] of candles) { const l = GB.lampPost(); l.position.set(x, 0, z); s.add(l); col.addCircle(x, z, 0.3); }
    addLight(0, 5, -26, 0xffa050, 26, 22);
    addLight(0, 4, 0, 0xa050ff, 26, 22);
    addLight(-18, 4, -4, 0xa070ff, 18, 18);
    addLight(18, 3, -4, 0xff7020, 26, 16);
    addLight(0, 4, 24, 0xa050ff, 22, 18);
    this.lights = lights;
    // 中央：亡靈召喚祭壇
    const altar = GB.altar();
    altar.position.set(0, 0, 0);
    s.add(altar);
    col.addCircle(0, 0, 1.3);
    this.altar = altar;
    // 西側：魔物收藏大廳（台座）
    const types = Object.keys(this.game.data.monsters.monsters).filter((t) => { const d = this.game.data.monsters.monsters[t]; return !d.soulless && !d.uncapturable && !d.cyber && !d.nuah && !d.human && !d.noCapture && !d.mirrorLegion; });
    this.pedestals = [];
    const pedMat = M.darkStone;
    types.forEach((t, i) => {
      const x = -20, z = -24 + i * (50 / Math.max(1, types.length - 1));
      const ped = new THREE.Mesh(G.cyl(1.4, 1.6, 0.8, 16, false), pedMat);
      ped.position.set(x, 0.4, z);
      s.add(ped);
      col.addCircle(x, z, 1.5);
      const plate = new THREE.Mesh(G.box(1.2, 0.3, 0.1), M.gold); plate.position.set(x + 1.5, 0.5, z); plate.rotation.y = Math.PI / 2; s.add(plate);
      this.pedestals.push({ type: t, x, z, group: null });
    });
    const hallSign = this._label('魔物收藏大廳', -20, 3.6, -26);
    s.add(hallSign);
    // 東側：白骨鍛造工坊
    const forge = new THREE.Group();
    forge.add(new THREE.Mesh(merge([T(G.box(4, 3, 3), [0, 1.5, 0]), T(G.cyl(0.6, 0.8, 4, 8), [1.2, 4.5, -0.8])]), M.darkStone));
    const fire = new THREE.Mesh(T(G.box(2.2, 1.2, 0.2), [0, 1.0, 1.52]), new THREE.MeshStandardMaterial({ color: 0x401000, emissive: 0xff6010, emissiveIntensity: 3 }));
    forge.add(fire);
    forge.add(new THREE.Mesh(merge([T(G.box(1.4, 0.3, 0.6), [-2.6, 1.0, 1.5]), T(G.box(0.6, 0.8, 0.5), [-2.6, 0.5, 1.5]), T(G.cone(0.3, 0.6, 4), [-3.4, 1.0, 1.5], [0, 0, Math.PI / 2])]), M.iron));
    forge.position.set(20, 0, -6);
    forge.rotation.y = -Math.PI / 2;
    s.add(forge);
    col.addBox(20, -6, 1.6, 2.2); col.addCircle(18.5, -3.4, 0.8);
    this.forgeFire = fire;
    s.add(this._label('白骨鍛造工坊', 20, 5.5, -6));
    // 東南：軍團訓練場（尚未實作）→ 第八章通關後改為亡靈伺服器
    const hasServer = this.game.progression.hasServer();
    this.hasServer = hasServer;
    if (hasServer) {
      const sv = GB.undeadServer();
      sv.position.set(19, 0, 14);
      sv.rotation.y = -Math.PI / 2;
      s.add(sv);
      col.addBox(19.5, 14, 1.6, 3.8);
      this.server = sv;
      s.add(this._label('亡靈伺服器', 19, 4.4, 14));
      // 地堡工程師諾亞
      const eng = MonsterFactory.buildGroup('engineer', factionMaterials('friendly'));
      eng.root.position.set(16.2, 0, 16.6);
      eng.root.rotation.y = -Math.PI * 0.62;
      s.add(eng.root);
      this.engineer = eng;
      col.addCircle(16.2, 16.6, 0.5);
      const el = this._label('工程師・諾亞', 16.2, 2.5, 16.6);
      el.scale.set(3.6, 0.66, 1);
      s.add(el);
    }
    if (!hasServer) for (let i = 0; i < 3; i++) {
      const d = new THREE.Mesh(merge([T(G.cyl(0.25, 0.3, 1.6, 8), [0, 0.8, 0]), T(G.box(1.2, 0.2, 0.2), [0, 1.3, 0]), T(G.sphere(0.3, 8, 6), [0, 1.8, 0])]), M.wood);
      d.position.set(15 + i * 2.5, 0, 16);
      s.add(d);
      col.addCircle(15 + i * 2.5, 16, 0.4);
    }
    if (!hasServer) s.add(this._label('軍團訓練場（未開放）', 17.5, 3, 16));
    // 西南：高維井（第十四章通關後）——至高尊者留在城堡地底的井，井中是一處微型蟲洞
    const hasWell = this.game.progression.hasWell();
    if (hasWell) {
      const w = new THREE.Group();
      const ring = new THREE.Mesh(merge([T(G.cyl(2.3, 2.5, 0.9, 6, false), [0, 0.45, 0]), T(G.cyl(2.6, 2.6, 0.15, 6, false), [0, 0.95, 0])]), M.darkStone);
      w.add(ring);
      const pearl = new THREE.MeshStandardMaterial({ color: 0xd8dae6, roughness: 0.25, metalness: 0.4 });
      w.add(new THREE.Mesh(merge([0, 1, 2, 3, 4, 5].map((i) => { const a = (i / 6) * Math.PI * 2 + Math.PI / 6; return T(G.box(0.3, 2.6, 0.3), [Math.cos(a) * 2.45, 1.3, Math.sin(a) * 2.45]); })), pearl));
      const tc = document.createElement('canvas'); tc.width = tc.height = 256;
      const tg = tc.getContext('2d');
      const grd = tg.createRadialGradient(128, 128, 4, 128, 128, 128);
      grd.addColorStop(0, '#fff6d8'); grd.addColorStop(0.25, '#ffcc70'); grd.addColorStop(0.6, '#6a2880'); grd.addColorStop(1, '#05030a');
      tg.fillStyle = grd; tg.fillRect(0, 0, 256, 256);
      tg.strokeStyle = 'rgba(255,230,170,0.55)'; tg.lineWidth = 3;
      for (let k = 0; k < 5; k++) { tg.beginPath(); for (let a = 0; a < 7; a += 0.05) { const rr = 10 + a * 16; const x = 128 + Math.cos(a + k * 1.25) * rr, y = 128 + Math.sin(a + k * 1.25) * rr; a === 0 ? tg.moveTo(x, y) : tg.lineTo(x, y); } tg.stroke(); }
      const tex = new THREE.CanvasTexture(tc); tex.colorSpace = THREE.SRGBColorSpace;
      const swirl = new THREE.Mesh(new THREE.CircleGeometry(2.15, 40), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
      swirl.rotation.x = -Math.PI / 2; swirl.position.y = 0.92; w.add(swirl);
      const rings = new THREE.Group();
      const rm = new THREE.MeshBasicMaterial({ color: 0xffdc90, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false });
      for (const [rr, y] of [[1.6, 2.6], [2.0, 3.3], [1.2, 4.0]]) { const t = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.03, 4, 48), rm); t.position.y = y; t.rotation.x = Math.PI / 2; rings.add(t); }
      w.add(rings);
      const wl = new THREE.PointLight(0xffd080, 14, 14, 1.6); wl.position.y = 2.5; w.add(wl);
      w.position.set(-9, 0, 12);
      s.add(w);
      col.addCircle(-9, 12, 2.6);
      s.add(this._label('高維井', -9, 5.2, 12));
      this.well = { group: w, swirl, rings, light: wl };
    }
    // 東南：異次元培養皿（第十五章通關後）——努阿人封存混沌樣本的容器
    const hasDish = this.game.progression.hasDish();
    if (hasDish) {
      const d = new THREE.Group();
      const pearl = new THREE.MeshStandardMaterial({ color: 0xb8bac8, roughness: 0.25, metalness: 0.45 });
      d.add(new THREE.Mesh(merge([T(G.cyl(1.8, 2.1, 0.6, 6), [0, 0.3, 0]), T(G.cyl(1.9, 1.9, 0.12, 6), [0, 3.5, 0]), T(G.cone(0.7, 0.9, 6), [0, 4.0, 0])]), pearl));
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 2.9, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0x40ffd0, transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0.2, side: THREE.DoubleSide, depthWrite: false }));
      glass.position.y = 2.05; d.add(glass);
      const fluid = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 2.2, 24), new THREE.MeshStandardMaterial({ color: 0x043028, emissive: 0x20c8a0, emissiveIntensity: 0.6, transparent: true, opacity: 0.55 }));
      fluid.position.y = 1.75; d.add(fluid);
      // 浸泡其中、灰暗沉睡的異形輪廓
      const blob = new THREE.Mesh(merge([T(G.sphere(0.5, 10, 8), [0, 1.9, 0], [0, 0, 0], [1, 1.4, 0.8]), T(G.cone(0.12, 0.8, 5), [0.4, 2.3, 0], [0, 0, -0.9]), T(G.cone(0.12, 0.8, 5), [-0.4, 2.3, 0], [0, 0, 0.9]), T(G.cone(0.1, 0.9, 5), [0, 1.2, 0.2], [2.6, 0, 0])]), new THREE.MeshStandardMaterial({ color: 0x2a3a36, roughness: 0.8 }));
      d.add(blob);
      // 第十六章後：甦醒——牠們睜開了眼睛
      const awake = !!this.game.progression.profile.highNecro;
      let eyes = null;
      if (awake) {
        blob.material.color.set(0x1a4a40); blob.material.emissive = new THREE.Color(0x0a3a30); blob.material.emissiveIntensity = 0.8;
        eyes = new THREE.Mesh(merge([[-0.16, 2.15], [0.16, 2.15], [0, 2.4], [-0.1, 1.85], [0.12, 1.8]].map(([x, y]) => T(G.sphere(0.06, 6, 4), [x, y, 0.42]))), new THREE.MeshBasicMaterial({ color: 0x80ffe0 }));
        blob.add(eyes);
        fluid.material.emissiveIntensity = 1.2;
      }
      const dl = new THREE.PointLight(0x30ffc8, awake ? 10 : 6, 10, 1.6); dl.position.y = 2.2; d.add(dl);
      d.position.set(9, 0, 9);
      s.add(d);
      col.addCircle(9, 9, 2.1);
      s.add(this._label(awake ? '異次元培養皿・混沌軍團' : '異次元培養皿', 9, 5.2, 9));
      this.dishObj = { blob, fluid, light: dl, eyes, awake };
    }
    // 東側：鏡廳的白骨之鏡（第二十二章後蒙著黑布出現；第二十三章後掀開）
    const prog5 = this.game.progression;
    const hasHall = prog5.hasHall();
    if (hasHall || prog5.profile.stages.ch22?.cleared) {
      const mg = new THREE.Group();
      const bone = factionMaterials('friendly').bone;
      const fr = [T(G.box(0.5, 7.2, 0.5), [0, 3.6, -1.9]), T(G.box(0.5, 7.2, 0.5), [0, 3.6, 1.9]), T(G.box(0.6, 0.5, 4.4), [0, 0.25, 0])];
      for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI; fr.push(T(G.box(0.5, 0.7, 0.5), [0, 7.2 + Math.sin(a) * 1.7, Math.cos(a) * 1.9], [a - Math.PI / 2, 0, 0])); }
      fr.push(T(skullGeo(2.2), [0.1, 9.2, 0], [0, -Math.PI / 2, 0]));
      for (let i = 0; i < 6; i++) fr.push(T(boneSeg(0.9, 0.06), [0.1, 1 + i * 1.1, (i % 2 ? 1 : -1) * 2.2], [0, 0, 0.4]));
      mg.add(new THREE.Mesh(merge(fr), bone));
      const glassMat = hasHall
        ? new THREE.MeshStandardMaterial({ color: 0x9aa4b8, metalness: 1, roughness: 0.04, emissive: 0x2a3a58, emissiveIntensity: 0.8 })
        : new THREE.MeshStandardMaterial({ color: 0x0c0a10, roughness: 1 });
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 7), glassMat);
      pane.rotation.y = -Math.PI / 2; pane.position.set(-0.05, 3.7, 0); mg.add(pane);
      const top = new THREE.Mesh(new THREE.CircleGeometry(1.8, 20, 0, Math.PI), glassMat);
      top.rotation.y = -Math.PI / 2; top.position.set(-0.05, 7.2, 0); mg.add(top);
      let glow = null, shards = null;
      if (hasHall) {
        glow = new THREE.PointLight(0xdcecff, 9, 14, 1.6); glow.position.set(-2, 4, 0); mg.add(glow);
        shards = new THREE.Mesh(merge(Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2; return T(G.tetra(0.16), [-1.2, 4 + Math.sin(a) * 2.6, Math.cos(a) * 2.6], [i, a, i]); })), new THREE.MeshStandardMaterial({ color: 0x202a38, emissive: 0xdcecff, emissiveIntensity: 2.2 }));
        mg.add(shards);
      } else {
        // 蒙著黑布：垂下的布褶
        const cloth = new THREE.Mesh(merge([0, 1, 2, 3, 4].map((i) => T(G.box(0.1, 6.6, 0.75), [-0.25 - (i % 2) * 0.08, 3.6, -1.5 + i * 0.75]))), new THREE.MeshStandardMaterial({ color: 0x120c18, roughness: 1 }));
        mg.add(cloth);
      }
      mg.position.set(25, 0, 3);
      s.add(mg);
      col.addBox(25, 3, 0.8, 2.4);
      s.add(this._label(hasHall ? '鏡廳・鏡像軍團' : '蒙著黑布的鏡子', 23, 10.4, 3));
      this.mirrorObj = { glow, shards, pane };
    }
    // 南側：深淵傳送門
    const portal = GB.portal();
    portal.position.set(0, 0, 27);
    portal.scale.setScalar(1.3);
    portal.traverse((o) => { if (o.material && o.material.color && o.material.blending === THREE.AdditiveBlending) o.material = new THREE.MeshBasicMaterial({ color: 0x8030ff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }); });
    s.add(portal);
    this.portal = portal;
    s.add(this._label('深淵傳送門', 0, 7, 27));
    s.add(this._label('白骨王座', 0, 7.5, -30));
    s.add(this._label('亡靈召喚祭壇', 0, 4.6, 0));
    // 城堡恢復程度
    if (stage < 1) {
      for (let i = 0; i < 14; i++) {
        const r = new THREE.Mesh(G.dodeca(0.4 + Math.random() * 0.6), M.darkStone);
        r.position.set((Math.random() < 0.5 ? -1 : 1) * (10 + Math.random() * 14), 0.2, -30 + Math.random() * 56);
        r.rotation.set(Math.random(), Math.random(), Math.random());
        s.add(r);
      }
    } else {
      // 紫色旗幟
      for (const [x, z] of [[-6, -33.8], [6, -33.8], [-14, -33.8], [14, -33.8]]) {
        const ban = new THREE.Mesh(merge([T(G.box(2, 4.5, 0.05), [0, -2.25, 0]), T(G.cone(1, 0.8, 3), [0, -4.8, 0], [Math.PI, 0, 0], [1, 1, 0.05])]), M.cloth);
        ban.position.set(x, 9.5, z);
        s.add(ban);
        const emb = new THREE.Mesh(T(skullGeo(2), [0, -2, 0.05]), factionMaterials('friendly').bone);
        emb.position.set(x, 9.5, z);
        s.add(emb);
      }
    }
    // 第二章戰利品：瘟疫煉鍋（解放瘟疫村莊後出現在城堡）
    if (stage >= 2) {
      const trophy = GB.plagueCauldron();
      trophy.scale.setScalar(0.8);
      trophy.position.set(-10, 0, 22);
      s.add(trophy);
      col.addCircle(-10, 22, 1.4);
      s.add(this._label('戰利品：瘟疫煉鍋', -10, 3.6, 22));
    }
    // 第三章戰利品：被淨化的黑暗聖像
    if (stage >= 3) {
      const idol = GB.darkIdol();
      idol.scale.setScalar(0.7);
      idol.position.set(10, 0, 22);
      s.add(idol);
      col.addCircle(10, 22, 1.4);
      s.add(this._label('戰利品：黑暗聖像', 10, 4.4, 22));
    }
    // 第四章戰利品：被馴服的深淵魔晶（晶核轉為幽紫）
    if (stage >= 4) {
      const cr = GB.abyssCrystal();
      cr.scale.setScalar(0.6);
      cr.position.set(16, 0, 25);
      s.add(cr);
      col.addCircle(16, 25, 1.4);
      s.add(this._label('戰利品：深淵魔晶', 16, 4.4, 25));
      this.trophyCore = cr.userData.core;
    }
    // 第五章戰利品：永夜魔皇的王座（終章）
    if (stage >= 5) {
      const th = GB.throne();
      th.scale.setScalar(0.55);
      th.position.set(-16, 0, 25);
      s.add(th);
      col.addCircle(-16, 25, 2);
      s.add(this._label('戰利品：永夜王座', -16, 4.6, 25));
    }
    this.interactables = [
      { id: 'throne', x: 0, z: -26, r: 4.2, label: '白骨王座：角色資訊與征服進度' },
      { id: 'altar', x: 0, z: 0, r: 4.2, label: '亡靈召喚祭壇：轉化骸骨・編成軍團' },
      { id: 'hall', x: -16, z: -2, r: 7, label: '魔物收藏大廳：查看收伏的魔物' },
      { id: 'forge', x: 17, z: -6, r: 4.2, label: '白骨鍛造工坊：升級白骨鐮刀' },
      hasServer ? { id: 'server', x: 17, z: 14.5, r: 4.4, label: '亡靈伺服器・工程師諾亞：匯入晶片・編組賽博亡靈' } : { id: 'training', x: 17.5, z: 14, r: 4, label: '軍團訓練場（尚未實作）' },
      { id: 'portal', x: 0, z: 24, r: 4.5, label: '深淵傳送門：選擇關卡' },
    ];
    if (hasDish) this.interactables.push({ id: 'dish', x: 9, z: 9, r: 3.6, label: this.game.progression.profile.highNecro ? '異次元培養皿：混沌亡靈・編組混沌軍團' : '異次元培養皿：封存的混沌生物' });
    if (this.game.progression.hasHall()) this.interactables.push({ id: 'mirrorHall', x: 22, z: 3, r: 3.6, label: '鏡廳・白骨之鏡：鏡像亡靈・編組鏡像軍團' });
    else if (this.mirrorObj) this.interactables.push({ id: 'veiled', x: 22, z: 3, r: 3.4, label: '蒙著黑布的鏡子' });
    if (hasWell) this.interactables.push({ id: 'well', x: -9, z: 12, r: 4.2, label: '高維井：努阿亡靈・編組努阿軍團' });
  }
  _label(text, x, y, z) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 96;
    const g = c.getContext('2d');
    g.font = 'bold 44px "Noto Serif TC", serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = '#a050ff'; g.shadowBlur = 16;
    g.fillStyle = '#e8d8b0';
    g.fillText(text, 256, 48);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    sp.scale.set(5.4, 1.0, 1);
    sp.position.set(x, y, z);
    return sp;
  }
  /** 收藏大廳展示模型 + 城堡中自由活動的已收伏魔物 */
  spawnResidents() {
    const g = this.game;
    const prog = g.progression;
    const data = g.data.monsters.monsters;
    for (const p of this.pedestals) {
      const own = prog.owned(p.type);
      const grp = MonsterFactory.buildGroup(data[p.type].model, factionMaterials(own ? 'friendly' : 'silhouette'));
      const s = { dragon: 0.45, guardian: 0.7, minotaur: 0.75, eternalEmperor: 0.5 }[p.type] || 1;
      grp.root.scale.setScalar(s);
      grp.root.position.set(p.x, 0.8, p.z);
      grp.root.rotation.y = Math.PI / 2;
      grp.root.traverse((o) => { if (o.isMesh) o.userData.pedestal = p.type; });
      this.scene.add(grp.root);
      p.group = grp;
      p.own = !!own;
    }
    this.residents = [];
    const own = Object.keys(data).filter((t) => prog.owned(t));
    own.forEach((t, i) => {
      const m = data[t];
      const u = new Unit();
      const st = prog.summonStats(t);
      let x = -8 + (i % 4) * 5, z = 8 + Math.floor(i / 4) * 4;
      let mode = 'wander';
      if (t === 'skeleton') { x = -4; z = 29; mode = 'guard'; }
      if (t === 'guardian') { x = 4; z = 29; mode = 'guard'; }
      if (t === 'dragon') { x = 27; z = -35; mode = 'perch'; }
      u.init(t, m, 'friendly', { x, z, scale: st.scale });
      u.setAnim('idle');
      u.mode = mode;
      u.wx = x; u.wz = z; u.wt = Math.random() * 3;
      if (mode === 'guard') u.yaw = 0;
      if (mode === 'perch') { u.fly = 0; u.y = 28; u.yaw = Math.PI * 0.75; }
      this.residents.push(u);
    });
    // 額外：骸犬四處走動（若已收伏）
    if (prog.owned('hound')) for (let i = 0; i < 2; i++) {
      const u = new Unit(); u.init('hound', data.hound, 'friendly', { x: 10 - i * 20, z: 10 });
      u.setAnim('idle'); u.mode = 'wander'; u.wx = u.pos.x; u.wz = u.pos.z; u.wt = 0; this.residents.push(u);
    }
  }
  showHUD() {
    const h = this.game.hud;
    if (h.panel) { h.layer.innerHTML = ''; h._cache = {}; } else h.clear(); // 面板開啟時不要清掉面板
    const prog = this.game.progression;
    h.layer.innerHTML = `
      <div class="hud-tl gothic-frame castle-tl">
        <div class="portrait"><img class="portrait-img" src="${this.game.portraitURL || ''}"/><div class="lv">Lv.<b>${prog.profile.level}</b></div></div>
        <div class="bars"><div class="name">瑟蕾娜 <span class="title-txt">${prog.title()}</span></div>
        <div class="castle-info">亡靈城堡・骨晶 <b>${prog.profile.boneCrystals}</b>・天賦點 <b>${prog.profile.talentPoints}</b></div>
        <div class="castle-info">已收伏 <b>${Object.keys(prog.profile.collection).length}</b> 種・${prog.hasHall() && prog.profile.legion === 'mirror' && prog.profile.mirrorArmy.length ? `出戰：<b class="mi">鏡像軍團</b> <b>${prog.mirrorLoad()}</b>／${prog.hallSlots()}` : prog.profile.highNecro && prog.profile.legion === 'chaos' && prog.profile.chaosArmy.length ? `出戰：<b class="ch">混沌軍團</b> <b>${prog.chaosLoad()}</b>／${prog.dishSlots()}` : prog.hasWell() && prog.profile.legion === 'nuah' && prog.profile.nuahArmy.length ? `出戰：<b class="nu">努阿軍團</b> <b>${prog.nuahLoad()}</b>／${prog.wellSlots()}` : prog.hasServer() && prog.profile.legion === 'cyber' && prog.profile.cyberArmy.length ? `出戰：<b class="cy">賽博軍團</b> <b>${prog.cyberLoad()}</b>／${prog.serverSlots()}` : `出戰軍團 <b>${prog.profile.army.length}</b>／${prog.armyCap().summonCap}`}</div>
        ${prog.pendingChips() ? `<div class="castle-info cy">待匯入晶片 <b>${prog.pendingChips()}</b>${prog.hasServer() ? '：交給伺服器旁的工程師' : ''}</div>` : ''}</div>
      </div>
      <div class="castle-help gothic-frame">WASD 移動・F 互動・Tab 圖鑑／軍團／天賦・點擊台座上的魔物查看・Esc 選單</div>
      <div class="prompt" data-k="prompt"></div>`;
    h.k = {};
    h.layer.querySelectorAll('[data-k]').forEach((e) => (h.k[e.dataset.k] = e));
    this.promptEl = h.k.prompt;
  }
  interact() {
    const m = this.game.menus;
    const n = this.near;
    if (!n) { this.game.hud.toast('附近沒有可互動的設施', 'warn'); return; }
    this.game.audio.play('uiOpen');
    if (n.id === 'throne') m.throne();
    else if (n.id === 'altar') m.toggleBestiary(this, 'army');
    else if (n.id === 'hall') m.toggleBestiary(this, 'book');
    else if (n.id === 'forge') m.forge();
    else if (n.id === 'portal') m.portal();
    else if (n.id === 'training') m.training();
    else if (n.id === 'server') m.server();
    else if (n.id === 'well') m.well();
    else if (n.id === 'dish') m.dish();
    else if (n.id === 'mirrorHall') m.mirrorHall();
    else if (n.id === 'veiled') this.game.hud.say('瑟蕾娜', '……這面鏡子，我已經一千年沒有掀開過了。', 3.5);
  }
  onStatsChanged() {
    const p = this.ctx.player;
    p.applyStats(this.game.progression.stats(), true);
    if (p.weapon) p.setWeapon(this.game.progression.profile.weaponTier);
    this.showHUD();
  }
  update(dt, rawDt) {
    const ctx = this.ctx;
    const g = this.game;
    const inp = g.input;
    this.frame++;
    ctx.time += dt;
    ctx.uiBlocking = g.hud.isBlocking();
    // 第四章通關後首次回城：領取永夜之石
    if (!this._gemChecked && ctx.time > 1.2) {
      this._gemChecked = true;
      const pr = g.progression;
      if (pr.gemUnlocked() && !pr.profile.gemIntroDone && !g.hud.isBlocking()) g.menus.gemIntro();
    }
    _ray.setFromCamera(inp.mouse, g.camera);
    ctx.mouseGround = _ray.ray.intersectPlane(_plane, _hit) ? _hit : null;
    if (inp.wasPressed('Escape')) g.menus.togglePause(this);
    if (inp.wasPressed('Tab')) g.menus.toggleBestiary(this);
    if (inp.wasPressed('Backquote') || inp.wasPressed('F3')) g.togglePerf();
    if (!ctx.uiBlocking) {
      if (inp.wheel) g.cameraCtl.zoom(inp.wheel);
      if (inp.dragDX) g.cameraCtl.rotate(-inp.dragDX * 0.006);
      if (inp.isDown('KeyZ')) g.cameraCtl.rotate(rawDt * 1.6);
      if (inp.isDown('KeyX')) g.cameraCtl.rotate(-rawDt * 1.6);
      // 點擊台座魔物 → 開啟圖鑑
      if (inp.mousePressed[0]) {
        const objs = this.pedestals.filter((p) => p.group).map((p) => p.group.root);
        const hits = _ray.intersectObjects(objs, true);
        if (hits.length) {
          const t = hits[0].object.userData.pedestal;
          if (t) { inp.mousePressed[0] = false; g.menus.toggleBestiary(this, 'book', t); }
        }
      }
    }
    if (g.paused) { this.render(); return; }
    // 最近的互動點
    const p = ctx.player;
    let near = null;
    for (const it of this.interactables) if ((p.pos.x - it.x) ** 2 + (p.pos.z - it.z) ** 2 < it.r * it.r) near = it;
    this.near = near;
    if (this.promptEl) {
      if (near && !ctx.uiBlocking) {
        this.promptEl.style.display = 'block';
        this.promptEl.style.transform = `translate(${window.innerWidth / 2}px, ${window.innerHeight * 0.68}px)`;
        this.promptEl.innerHTML = `<kbd>F</kbd> ${near.label}`;
      } else this.promptEl.style.display = 'none';
    }
    p.update(dt);
    // 居民
    for (const u of this.residents) {
      u.time = ctx.time;
      u.t += dt;
      if (u.mode === 'wander') {
        u.wt -= dt;
        if (u.wt <= 0) { u.wt = 3 + Math.random() * 4; u.wx = (Math.random() - 0.5) * 30; u.wz = -10 + Math.random() * 30; }
        const dx = u.wx - u.pos.x, dz = u.wz - u.pos.z, d = Math.hypot(dx, dz);
        if (d > 0.8) {
          const sp = Math.min(u.speed, 3) * 0.6;
          u.move.set((dx / d) * sp, 0, (dz / d) * sp);
          u.faceTo(u.wx, u.wz, dt, 4);
          u.setAnim('walk');
        } else { u.move.set(0, 0, 0); u.setAnim('idle'); }
        u.curSpeed = Math.hypot(u.move.x, u.move.z);
        u.phase += dt * u.curSpeed * 1.8;
        u.physics(dt, ctx.collision);
      } else if (u.anim !== 'idle') u.setAnim('idle');
    }
    // 台座模型動畫
    for (const ped of this.pedestals) if (ped.group) animateGroup(ped.group, { anim: 'idle', t: ctx.time, at: 0, time: ctx.time + ped.z, phase: 0, speed: 0, seed: 0 });
    for (const l of this.lights) l.l.intensity = l.base * (0.88 + Math.sin(ctx.time * 8 + l.ph) * 0.08);
    this.altar.userData.crystal.rotation.y += dt;
    if (this.trophyCore) { this.trophyCore.rotation.y += dt * 0.8; this.trophyCore.position.y = 4.2 + Math.sin(ctx.time * 2) * 0.2; }
    this.portal.userData.swirl.rotation.z -= dt * 2;
    if (this.server) {
      const h = this.server.userData.holo;
      h.rotation.y += dt * 0.8;
      h.position.y = 1.9 + Math.sin(ctx.time * 1.6) * 0.06;
      h.visible = Math.sin(ctx.time * 31) > -0.92;
      this.server.userData.light.intensity = 12 + Math.sin(ctx.time * 3) * 2;
      if (Math.random() < dt * 5) ctx.particles.emit({ x: 19 + (Math.random() - 0.5) * 0.6, y: 1.2, z: 14 + (Math.random() - 0.5) * 0.6, count: 1, speed: 0.2, up: 1.4, color: Math.random() < 0.5 ? 0x38d8ff : 0xb060ff, size: 0.18, life: 1 });
    }
    if (this.mirrorObj && this.mirrorObj.shards) { const o = this.mirrorObj; o.shards.rotation.x += dt * 0.4; o.glow.intensity = 9 + Math.sin(ctx.time * 1.6) * 2; }
    if (this.dishObj) {
      const o = this.dishObj;
      o.blob.rotation.y += dt * 0.15;
      o.blob.position.y = Math.sin(ctx.time * 0.6) * 0.08;
      o.light.intensity = (o.awake ? 9 : 5) + Math.sin(ctx.time * 1.4) * 1.5;
      if (o.eyes) o.eyes.visible = (ctx.time % 5) > 0.15; // 偶爾眨眼
      if (Math.random() < dt * 4) ctx.particles.emit({ x: 9 + (Math.random() - 0.5) * 2, y: 0.8, z: 9 + (Math.random() - 0.5) * 2, count: 1, speed: 0, up: 1.2, color: 0x30ffc8, size: 0.15, life: 1.5 });
    }
    if (this.well) {
      const w = this.well;
      w.swirl.rotation.z -= dt * 0.9;
      w.rings.children.forEach((t, i) => { t.rotation.z += dt * (0.6 + i * 0.4) * (i % 2 ? -1 : 1); t.rotation.x = Math.PI / 2 + Math.sin(ctx.time * 0.7 + i) * 0.25; });
      w.light.intensity = 13 + Math.sin(ctx.time * 2.2) * 3;
      if (Math.random() < dt * 6) { const a = Math.random() * Math.PI * 2; ctx.particles.emit({ x: -9 + Math.cos(a) * 1.8, y: 1, z: 12 + Math.sin(a) * 1.8, count: 1, speed: 0.1, up: 1.6, color: Math.random() < 0.75 ? 0xffdc90 : 0xff70d0, size: 0.2, life: 1.6 }); }
    }
    if (this.engineer) animateGroup(this.engineer, { anim: 'idle', t: ctx.time, at: 0, time: ctx.time, phase: 0, speed: 0, seed: 1 });
    if (Math.random() < dt * 8) ctx.particles.emit({ x: 0, y: 3, z: 27, count: 1, radius: 2.4, speed: 0.5, up: 0.4, color: 0x9a40ff, size: 0.5, life: 1 });
    if (Math.random() < dt * 5) ctx.particles.emit({ x: 0, y: 3.2, z: 0, count: 1, radius: 0.6, speed: 0.3, up: 1, color: 0xc080ff, size: 0.35, life: 1.2 });
    if (Math.random() < dt * 6) ctx.particles.emit({ x: 19, y: 1, z: -6, count: 1, radius: 0.6, speed: 0.4, up: 2, color: 0xff7020, size: 0.3, life: 0.8 });
    ctx.particles.update(dt);
    ctx.slashes.update(dt);
    ctx.magic.update(dt);
    g.cameraCtl.update(rawDt, p.pos);
    this.render();
  }
  render() {
    this.renderer.render(this.residents, this.game.camera, this.ctx.time);
    this.game.renderScene(this.scene);
  }
  dispose() {
    this.renderer.dispose();
    this.ctx.player.dispose();
    this.ctx.particles.dispose(this.scene);
    this.game.cameraCtl.setOccluders([]);
    this.scene.clear();
  }
}
