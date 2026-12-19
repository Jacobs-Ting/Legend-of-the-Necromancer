// 遊戲主控：渲染器、後製 Bloom、模式切換（標題 / 戰場 / 城堡）、存檔、畫質
import * as THREE from 'three';
import selenaPortrait from '../assets/selena_portrait.webp'; // 女主角頭像（建置時內嵌為 data URL）
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { GameLoop } from './GameLoop.js';
import { InputManager } from './InputManager.js';
import { CameraController } from './CameraController.js';
import { Battle } from './Battle.js';
import { AudioManager } from '../audio/AudioManager.js';
import { SaveSystem } from '../systems/SaveSystem.js';
import { ProgressionSystem, defaultProfile } from '../systems/ProgressionSystem.js';
import { HUD } from '../ui/HUD.js';
import { Menus } from '../ui/Menus.js';
import { NecromancerCastle } from '../worlds/NecromancerCastle.js';
import { WorldManager } from '../worlds/WorldManager.js';
import { CollisionSystem } from '../systems/CollisionSystem.js';
import { CharacterFactory } from '../models/CharacterFactory.js';
import { WeaponFactory } from '../models/WeaponFactory.js';
import { ParticleSystem } from '../effects/ParticleSystem.js';

export class Game {
  constructor(data, canvas, uiRoot) {
    this.data = data;
    this.canvas = canvas;
    this.save = new SaveSystem();
    const saved = this.save.load();
    this.progression = new ProgressionSystem(data, saved || defaultProfile());
    const s = this.progression.profile.settings;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: s.quality !== 'low', powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.35;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 600);
    this.cameraCtl = new CameraController(this.camera);
    this.input = new InputManager(canvas);
    this.audio = new AudioManager(s);
    this.hud = new HUD(this, uiRoot);
    this.menus = new Menus(this, uiRoot);
    this.loop = new GameLoop((dt, raw) => this.update(dt, raw));
    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(new THREE.Scene(), this.camera);
    this.composer.addPass(this.renderPass);
    // 清除 NaN / Inf 並限制 HDR 亮度，避免單一異常像素經 Bloom 擴散成全黑畫面
    this.composer.addPass(new ShaderPass({
      uniforms: { tDiffuse: { value: null } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); if (any(isnan(c)) || any(isinf(c))) c = vec4(0.0, 0.0, 0.0, 1.0); gl_FragColor = clamp(c, 0.0, 8.0); }',
    }));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.55, 0.45, 0.82);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.mode = null;
    this.paused = false;
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('beforeunload', () => { if (!this._skipUnloadSave && this.mode && !(this.mode instanceof TitleScene)) this.autosave(); });
    this.applyQuality();
    this.resize();
    this.portraitURL = selenaPortrait; // 女主角頭像（原本以 3D 模型即時繪製，見 makePortrait()）
    window.__game = this; // 除錯與自動化測試用
  }
  get quality() { return this.data.levels.quality[this.progression.profile.settings.quality] || this.data.levels.quality.medium; }

  applyQuality() {
    const q = this.quality;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.pixelRatio));
    this.renderer.shadowMap.enabled = q.shadows;
    this.bloomOn = q.bloom;
    this.resize();
    if (this.mode && this.mode.ctx && this.mode.ctx.particles) this.mode.ctx.particles.limit = Math.min(this.mode.ctx.particles.cap, q.particles);
    if (this.mode && this.mode.world && this.mode.world.setShadows) this.mode.world.setShadows(q.shadows);
  }
  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.mode && this.mode.ctx && this.mode.ctx.particles) this.mode.ctx.particles.setViewportHeight(h * this.renderer.getPixelRatio());
  }
  renderScene(scene) {
    if (this.bloomOn) {
      this.renderPass.scene = scene;
      this.composer.render();
    } else this.renderer.render(scene, this.camera);
  }
  togglePerf() {
    const s = this.progression.profile.settings;
    s.perf = !s.perf;
    this.hud.setPerfVisible(s.perf);
  }
  autosave() { return this.save.save(this.progression.profile); }
  /** 匯出目前進度為檔案 */
  exportSave() {
    this.autosave();
    const name = this.save.exportFile(this.progression.profile, this.data);
    this.hud.toast(`已匯出存檔：${name}`, 'good');
  }
  /** 匯入存檔檔案：確認後寫入並重新載入遊戲 */
  async importSave() {
    let profile;
    try { profile = await this.save.pickFile(); } catch (e) { if (e.message !== '未選擇檔案') this.hud.toast(`匯入失敗：${e.message}`, 'warn'); return; }
    const chs = this.data.stages.chapters.filter((c) => profile.stages && profile.stages[c.id]?.cleared).map((c) => c.name);
    const msg = `要匯入這個存檔嗎？\n\n等級：Lv.${profile.level}\n已收伏魔物：${Object.keys(profile.collection).length} 種\n已解放：${chs.length ? chs.join('、') : '無'}\n\n目前的進度將被覆蓋（建議先匯出備份）。`;
    if (!confirm(msg)) return;
    // 保留本機的畫質與音量設定
    profile.settings = { ...profile.settings, ...this.progression.profile.settings };
    this._skipUnloadSave = true;
    if (!this.save.save(profile)) { this._skipUnloadSave = false; this.hud.toast('匯入失敗：無法寫入瀏覽器儲存空間', 'warn'); return; }
    location.reload();
  }

  /** 以主渲染器將女主角頭像繪製至 RenderTarget，產生 HUD 頭像 */
  makePortrait() {
    try {
      const scene = new THREE.Scene();
      scene.add(new THREE.HemisphereLight(0xd0c8ff, 0x302040, 2));
      const d = new THREE.DirectionalLight(0xffffff, 2.5); d.position.set(1, 2, 3); scene.add(d);
      const rim = new THREE.DirectionalLight(0xa060ff, 3); rim.position.set(-2, 1, -2); scene.add(rim);
      const sel = CharacterFactory.createSelena();
      sel.pose.reset();
      sel.animate(sel.pose, sel.def, { anim: 'idle', t: 0, at: 0, time: 0.3, phase: 0, speed: 0 });
      sel.def.applyPose(sel.joints, sel.pose);
      sel.root.rotation.y = 0.35;
      scene.add(sel.root);
      const w = WeaponFactory.scythe(1);
      sel.joints[sel.def.index.weapon].add(w.group);
      const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 20);
      cam.position.set(0.25, 1.68, 1.25);
      cam.lookAt(0, 1.6, 0);
      const S = 128;
      const rt = new THREE.WebGLRenderTarget(S, S, { colorSpace: THREE.SRGBColorSpace });
      scene.background = new THREE.Color(0x1a1028);
      this.renderer.setRenderTarget(rt);
      this.renderer.render(scene, cam);
      const buf = new Uint8Array(S * S * 4);
      this.renderer.readRenderTargetPixels(rt, 0, 0, S, S, buf);
      this.renderer.setRenderTarget(null);
      const c = document.createElement('canvas'); c.width = S; c.height = S;
      const g = c.getContext('2d');
      const img = g.createImageData(S, S);
      for (let y = 0; y < S; y++) img.data.set(buf.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), y * S * 4);
      g.putImageData(img, 0, 0);
      this.portraitURL = c.toDataURL();
      rt.dispose();
    } catch (e) { console.warn('頭像產生失敗', e); }
  }

  // ================================================================ 模式切換
  setMode(m) {
    if (this.mode && this.mode.dispose) this.mode.dispose();
    this.menus.closePanel(true);
    this.paused = false;
    this.mode = m;
    this.resize();
  }
  start() {
    this.toTitle();
    this.loop.start();
  }
  toTitle() {
    this.setMode(new TitleScene(this));
    this.hud.clear();
    this.menus.showTitle();
    this.audio.playMusic('title');
  }
  newGame() {
    const keepSettings = { ...this.progression.profile.settings };
    this.progression.profile = defaultProfile();
    this.progression.profile.settings = keepSettings;
    this.audio.settings = keepSettings;
    this.autosave();
    // 先播放序章（女主角的背景故事），再進入第一章
    this.menus.prologue(() => this.startStage('ch1'));
  }
  continueGame() {
    const p = this.progression.profile;
    if (!p.stages.ch1 && Object.keys(p.collection).length === 0) this.startStage('ch1');
    else this.enterCastle();
  }
  startStage(id, opts = {}) {
    const ch = this.data.stages.chapters.find((c) => c.id === id);
    if (!ch || !ch.implemented || !WorldManager.has(ch.world)) { this.hud.toast('此關卡尚未實作', 'warn'); return; }
    // 第九章以後：只能由賽博軍團出戰
    const pr = this.progression;
    if (ch.legion === 'cyber' && !pr.profile.cyberArmy.length) {
      const pend = pr.pendingChips();
      this.hud.toast(pend ? `這一關只能由賽博軍團出戰：先把 ${pend} 片晶片交給亡靈伺服器旁的工程師，再編組賽博亡靈` : '這一關只能由賽博軍團出戰：先到亡靈伺服器編組賽博亡靈', 'warn');
      return;
    }
    // 第七章：第一次進入時先播放開場過場（亡靈戰場）
    const seen = this.progression.profile.endingsSeen || {};
    if (ch.introSlides && !opts.nightmare && !opts._introDone && !seen[ch.introSlides]) {
      this.menus.closePanel(true);
      this.menus.storySlides(ch.introSlides, () => this.startStage(id, { ...opts, _introDone: true }));
      return;
    }
    this.progression.sanitizeArmy();
    this.setMode(new Battle(this, ch, opts));
  }
  enterCastle() {
    this.progression.sanitizeArmy();
    this.autosave();
    this.setMode(new NecromancerCastle(this));
    // 舊存檔：已通關某章但尚未看過該章的結局過場時，補播最新的一段（第五章偽結局／第六章結局）
    const p = this.progression.profile;
    const seen = p.endingsSeen || {};
    if (p.falseEndingSeen) seen.falseEnding = true;
    const pending = this.data.stages.chapters.filter((c) => c.endingSlides && p.stages[c.id]?.cleared && !seen[c.endingSlides]).pop();
    if (pending) setTimeout(() => { if (this.mode instanceof NecromancerCastle && !this.hud.isBlocking()) this.menus.storySlides(pending.endingSlides, null); }, 900);
  }
  onStatsChanged() {
    const m = this.mode;
    if (!m) return;
    if (m.onStatsChanged) m.onStatsChanged();
    else if (m.ctx && m.ctx.player && m.ctx.player.applyStats) {
      m.ctx.player.applyStats(this.progression.stats());
      if (m.ctx.player.weapon) m.ctx.player.setWeapon(this.progression.profile.weaponTier);
    }
  }
  update(dt, raw) {
    if (this.mode) this.mode.update(dt, raw);
    this.input.endFrame();
  }
}

/** 標題畫面背景：永夜墓園＋女主角環繞鏡頭 */
class TitleScene {
  constructor(game) {
    this.game = game;
    this.scene = new THREE.Scene();
    const col = new CollisionSystem();
    const q = { ...game.quality, shadows: false, fogParticles: Math.min(10, game.quality.fogParticles) };
    this.world = WorldManager.build('graveyard', this.scene, col, q);
    this.sel = CharacterFactory.createSelena();
    this.sel.root.position.set(0, 0, 44);
    this.sel.root.visible = false; // 標題畫面改用主視覺立繪，隱藏 3D 女主角避免重複
    const w = WeaponFactory.scythe(1);
    this.sel.joints[this.sel.def.index.weapon].add(w.group);
    this.particles = new ParticleSystem(this.scene, 1500);
    this.particles.setViewportHeight(window.innerHeight);
    this.ctx = { player: { pos: this.sel.root.position }, particles: this.particles, skills: null };
    this.t = 0;
  }
  update(dt) {
    this.t += dt;
    const s = this.sel;
    s.pose.reset();
    s.animate(s.pose, s.def, { anim: 'idle', t: this.t, at: 0, time: this.t, phase: 0, speed: 0 });
    s.def.applyPose(s.joints, s.pose);
    s.root.rotation.y = Math.PI + 0.3;
    const a = this.t * 0.06 + 0.3;
    const cam = this.game.camera;
    cam.position.set(Math.sin(a) * 6.5, 2.2, 44 - Math.cos(a) * 6.5);
    cam.lookAt(2.6 * Math.cos(a), 1.5, 44 + 2.6 * Math.sin(a));
    if (Math.random() < dt * 12) this.particles.emit({ x: (Math.random() - 0.5) * 6, y: 0.3, z: 44 + (Math.random() - 0.5) * 6, count: 1, up: 1, speed: 0.3, color: 0x9a50ff, size: 0.3, life: 2 });
    this.particles.update(dt);
    this.world.update(dt, this.ctx, this.t);
    this.game.renderScene(this.scene);
  }
  dispose() {
    this.world.dispose();
    this.particles.dispose(this.scene);
    this.scene.clear();
  }
}
