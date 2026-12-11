// 聲音管理：Web Audio 原創合成音效、背景音樂（Empire of Perpetual Night）、風聲
// 背景音樂檔若無法播放，會自動退回程序化的哥德式管風琴音樂。
import bgmTrack from '../assets/bgm_empire_of_perpetual_night.mp3';

const TRACK_LEVEL = 0.9; // 背景音樂相對音量（× 設定中的「背景音樂」）
const FADE_IN = 1.6, FADE_OUT = 1.2;

export class AudioManager {
  constructor(settings) {
    this.settings = settings;
    this.ctx = null;
    this.voices = 0;
    this.maxVoices = 28;
    this.last = {};
    this.musicMode = null;
    this._nextBar = 0;
    this._bar = 0;
  }
  /** 需在使用者互動後呼叫 */
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = new AC();
    this.ctx = c;
    this.master = c.createGain();
    this.master.connect(c.destination);
    this.comp = c.createDynamicsCompressor();
    this.comp.threshold.value = -14; this.comp.ratio.value = 4;
    this.comp.connect(this.master);
    this.sfxGain = c.createGain(); this.sfxGain.connect(this.comp);
    this.musicGain = c.createGain(); this.musicGain.connect(this.comp);
    // 程序化殘響
    this.reverb = c.createConvolver();
    const len = c.sampleRate * 3.2, ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    this.reverb.buffer = ir;
    this.revGain = c.createGain(); this.revGain.gain.value = 0.35;
    this.reverb.connect(this.revGain); this.revGain.connect(this.comp);
    // 噪音緩衝
    const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.noiseBuf = nb;
    this._initTrack();
    this.applyVolume();
    this._startAmbience();
    this._tick = setInterval(() => this._schedule(), 120);
  }
  applyVolume() {
    if (!this.ctx) return;
    const s = this.settings;
    this.master.gain.value = s.mute ? 0 : 1;
    this.sfxGain.gain.value = s.sfx;
    this.musicGain.gain.value = s.bgm * 0.55;
    if (this.trackVol) this.trackVol.gain.value = s.bgm * TRACK_LEVEL;
    if (this.windGain) this.windGain.gain.value = 0.05 * s.bgm + 0.02;
  }
  // ---------------------------------------------------------------- 基礎合成
  _env(g, t, a, d, peak = 1, sustain = 0) {
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, sustain || 0.0001), t + a + d);
  }
  _osc(type, f0, f1, t, dur, peak, dest, a = 0.005) {
    const c = this.ctx;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    this._env(g, t, a, dur, peak);
    o.connect(g); g.connect(dest || this.sfxGain);
    o.start(t); o.stop(t + a + dur + 0.05);
    this._voice(a + dur);
    return { o, g };
  }
  _noise(t, dur, peak, type, f0, f1, q = 1, dest, a = 0.005) {
    const c = this.ctx;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf;
    s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = c.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain();
    this._env(g, t, a, dur, peak);
    s.connect(f); f.connect(g); g.connect(dest || this.sfxGain);
    s.start(t, Math.random()); s.stop(t + a + dur + 0.05);
    this._voice(a + dur);
    return g;
  }
  _voice(d) { this.voices++; setTimeout(() => this.voices--, (d + 0.1) * 1000); }
  _wet(node) { node.connect(this.reverb); }

  /** 播放音效（具同時播放數量限制與節流） */
  play(name, o = {}) {
    const c = this.ctx;
    if (!c || this.settings.mute) return;
    const now = c.currentTime;
    const thr = { hit: 0.045, boneHit: 0.06, enemyHit: 0.08, boneBreak: 0.05, growl: 0.5, magic: 0.12, swing: 0.03, hurt: 0.15, boneDrop: 0.15 }[name] ?? 0.02;
    if (this.last[name] && now - this.last[name] < thr) return;
    if (this.voices > this.maxVoices && !['ultimate', 'bossAppear', 'captured', 'levelUp', 'victory'].includes(name)) return;
    this.last[name] = now;
    const t = now + 0.005;
    const p = o.pitch || 1;
    switch (name) {
      case 'swing': this._noise(t, 0.16, 0.5, 'bandpass', 700 * p, 3200 * p, 1.5); this._osc('sine', 300 * p, 120, t, 0.12, 0.1); break;
      case 'heavySwing': this._noise(t, 0.3, 0.6, 'bandpass', 300, 1400, 1.2); break;
      case 'wave': { const g = this._noise(t, 0.45, 0.5, 'bandpass', 2000, 400, 2); this._wet(g); this._osc('sawtooth', 220, 110, t, 0.4, 0.06); break; }
      case 'hit': {
        const k = o.soft ? 0.5 : 1;
        this._osc('sine', 160 + Math.random() * 30, 45, t, 0.14, 0.55 * k);
        this._noise(t, 0.06, 0.35 * k, 'highpass', 2500, null, 0.7);
        this._noise(t, 0.1, 0.25 * k, 'bandpass', 1200 + Math.random() * 600, 500, 3);
        break;
      }
      case 'enemyHit': this._osc('triangle', 200, 80, t, 0.1, 0.25); this._noise(t, 0.05, 0.15, 'bandpass', 1500, null, 2); break;
      case 'boneHit': case 'command':
        for (let i = 0; i < 3; i++) this._noise(t + i * 0.025, 0.03, 0.18, 'bandpass', 2500 + Math.random() * 1500, null, 8);
        break;
      case 'boneBreak':
        for (let i = 0; i < 5; i++) this._noise(t + i * 0.03 + Math.random() * 0.02, 0.04, 0.16, 'bandpass', 1800 + Math.random() * 2500, null, 6);
        break;
      case 'hurt': this._osc('sawtooth', 300, 90, t, 0.18, 0.18); this._noise(t, 0.12, 0.3, 'lowpass', 3000, 400, 1); break;
      case 'dodge': this._noise(t, 0.3, 0.45, 'lowpass', 4000, 300, 1); this._osc('sine', 600, 200, t, 0.25, 0.08); break;
      case 'growl': case 'roar': {
        const big = o.big ? 1 : 0;
        const dur = big ? 1.3 : 0.5;
        const { o: osc, g } = this._osc('sawtooth', big ? 70 : 110 + Math.random() * 40, big ? 45 : 70, t, dur, big ? 0.35 : 0.08, null, 0.08);
        const lfo = c.createOscillator(), lg = c.createGain();
        lfo.frequency.value = big ? 18 : 25; lg.gain.value = big ? 25 : 15;
        lfo.connect(lg); lg.connect(osc.frequency); lfo.start(t); lfo.stop(t + dur + 0.1);
        void g;
        this._noise(t, dur, big ? 0.3 : 0.08, 'bandpass', 500, 200, 2, null, 0.05);
        break;
      }
      case 'magic': { const g = this._osc('sine', 500, 1400, t, 0.3, o.soft ? 0.08 : 0.15).g; this._wet(g); break; }
      case 'grip': {
        this._osc('sawtooth', 55, 40, t, 1.2, 0.25, null, 0.1);
        for (let i = 0; i < 10; i++) this._noise(t + i * 0.06, 0.04, 0.15, 'bandpass', 1500 + Math.random() * 2000, null, 7);
        break;
      }
      case 'vortex': { const g = this._noise(t, 1.2, 0.5, 'bandpass', 300, 2600, 2, null, 0.2); this._wet(g); this._osc('sine', 90, 180, t, 1.1, 0.2, null, 0.2); break; }
      case 'explode': case 'slam':
        this._osc('sine', 110, 30, t, 0.6, 0.8);
        this._noise(t, 0.7, 0.6, 'lowpass', 1800, 120, 0.7);
        break;
      case 'chargeFull': { const g = this._osc('triangle', 880, 1320, t, 0.25, 0.15).g; this._wet(g); break; }
      case 'ritual': {
        const notes = [293.7, 349.2, 440, 523.3, 587.3, 698.5];
        notes.forEach((f, i) => { const g = this._osc('sine', f, f, t + i * 0.18, 0.7, 0.12, null, 0.02).g; this._wet(g); });
        this._pad([146.8, 174.6, 220], t, 1.6, 0.08);
        break;
      }
      case 'captured': {
        const base = { common: 1, rare: 1.12, elite: 1.25, legendary: 1.5, mythic: 1.68 }[o.rarity] || 1;
        [587.3, 740, 880, 1174.7].forEach((f, i) => { const g = this._osc('triangle', f * base, f * base, t + i * 0.06, 1.0, 0.13, null, 0.01).g; this._wet(g); });
        this._osc('sine', 80, 40, t, 0.5, 0.5);
        break;
      }
      case 'summon': { const g = this._noise(t, 0.6, 0.35, 'bandpass', 200, 1800, 3, null, 0.3); this._wet(g); this._osc('sine', 70, 140, t, 0.7, 0.25, null, 0.3); break; }
      case 'boneDrop': {
        const f = { common: 880, rare: 1046.5, elite: 1174.7, legendary: 1318.5, mythic: 1568 }[o.rarity] || 880;
        const g = this._osc('sine', f, f, t, 0.5, 0.18).g; this._wet(g);
        this._osc('sine', f * 1.5, f * 1.5, t + 0.08, 0.4, 0.1);
        break;
      }
      case 'levelUp': [293.7, 370, 440, 554.4, 587.3, 740].forEach((f, i) => { const g = this._osc('triangle', f, f, t + i * 0.07, 0.6, 0.12).g; this._wet(g); }); break;
      case 'ultimate': {
        this._bell(73.4, t, 4, 0.5);
        this._pad([73.4, 110, 146.8, 174.6], t, 3.2, 0.12);
        this._osc('sine', 60, 25, t + 0.2, 1.5, 0.7);
        break;
      }
      case 'ultSlash': this._noise(t, 0.4, 0.7, 'bandpass', 300, 3000, 1.3); this._osc('sine', 90, 30, t, 0.5, 0.6); break;
      case 'bossAppear': {
        this._bell(55, t, 5, 0.5);
        this._pad([55, 65.4, 82.4, 110], t, 3, 0.18, 'sawtooth');
        this._osc('sine', 50, 25, t, 2.5, 0.6, null, 0.4);
        break;
      }
      case 'eventHorn': this._pad([110, 164.8], t, 1.4, 0.12, 'sawtooth'); break;
      case 'potion': {
        for (let i = 0; i < 4; i++) this._osc('sine', 300 + i * 90, 500 + i * 120, t + i * 0.07, 0.08, 0.12);
        const g = this._osc('triangle', 660, 990, t + 0.3, 0.4, 0.12).g; this._wet(g);
        break;
      }
      case 'chalice': {
        this._pad([293.7, 370, 440, 587.3], t, 1.6, 0.1, 'triangle');
        [587.3, 740, 880].forEach((f, i) => { const g = this._osc('sine', f, f, t + 0.1 + i * 0.12, 0.8, 0.1).g; this._wet(g); });
        break;
      }
      case 'pickup': { const g = this._osc('triangle', 880, 1320, t, 0.12, 0.12).g; this._wet(g); break; }
      case 'smite': {
        this._bell(440, t, 1.2, 0.18);
        this._noise(t, 0.5, 0.45, 'lowpass', 3000, 200, 0.8);
        this._osc('sine', 120, 40, t, 0.5, 0.5);
        break;
      }
      case 'fireBreath': { // 龍息：低頻轟鳴＋嘶嘶火焰
        const g = this._noise(t, 1.6, 0.55, 'lowpass', 1400, 500, 0.9, null, 0.15); this._wet(g);
        this._osc('sawtooth', 60, 38, t, 1.4, 0.18, null, 0.2);
        break;
      }
      case 'crystal': { // 魔晶碎裂：清脆高頻
        [1760, 2349, 2960].forEach((f, i) => { const g = this._osc('triangle', f, f * 0.7, t + i * 0.03, 0.35, 0.06).g; this._wet(g); });
        this._noise(t, 0.25, 0.35, 'highpass', 4000, 2000, 1);
        break;
      }
      case 'choir': this._pad([220, 277.2, 329.6, 440], t, 2.4, 0.12, 'triangle'); break;
      case 'cackle': {
        // 女巫尖笑：一串音高下滑的短促「哈」
        for (let i = 0; i < 6; i++) {
          const f = 900 - i * 70 + Math.random() * 40;
          const { g } = this._osc('sawtooth', f, f * 0.75, t + i * 0.13, 0.1, 0.09, null, 0.01);
          this._wet(g);
          this._noise(t + i * 0.13, 0.08, 0.06, 'bandpass', 2500, null, 3);
        }
        break;
      }
      case 'poison': this._noise(t, 0.6, 0.2, 'highpass', 3000, 1500, 0.5, null, 0.1); break;
      case 'victory': [293.7, 370, 440, 587.3].forEach((f, i) => this._pad([f, f * 1.5], t + i * 0.25, 2.5 - i * 0.3, 0.08)); break;
      case 'death': [440, 392, 349.2, 293.7].forEach((f, i) => this._pad([f, f * 1.2], t + i * 0.35, 1.2, 0.08)); break;
      case 'ui': this._osc('triangle', 660, 660, t, 0.08, 0.08); break;
      case 'uiOpen': { const g = this._osc('sine', 330, 660, t, 0.18, 0.1).g; this._wet(g); break; }
      case 'forge': for (let i = 0; i < 3; i++) { this._osc('square', 900 + i * 40, 600, t + i * 0.22, 0.25, 0.08); this._noise(t + i * 0.22, 0.15, 0.3, 'bandpass', 3000, null, 4); } break;
      default: this._osc('sine', 440, 440, t, 0.05, 0.05);
    }
  }
  _bell(f, t, dur, peak) {
    const c = this.ctx;
    const out = c.createGain(); out.gain.value = 1; out.connect(this.sfxGain); this._wet(out);
    [1, 2.0, 2.76, 5.4, 8.9].forEach((h, i) => this._osc('sine', f * h, f * h, t, dur / (1 + i * 0.6), peak / (1 + i), out, 0.003));
  }
  _pad(freqs, t, dur, peak, type = 'sawtooth', dest) {
    const c = this.ctx;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + Math.min(0.4, dur * 0.3));
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    f.connect(g); g.connect(dest || this.sfxGain); this._wet(g);
    for (const fr of freqs) for (const det of [-6, 6]) {
      const o = c.createOscillator(); o.type = type; o.frequency.value = fr; o.detune.value = det;
      o.connect(f); o.start(t); o.stop(t + dur + 0.05);
    }
    this._voice(dur);
  }
  // ---------------------------------------------------------------- 環境音
  _startAmbience() {
    const c = this.ctx;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 400; f.Q.value = 0.6;
    const lfo = c.createOscillator(); lfo.frequency.value = 0.08;
    const lg = c.createGain(); lg.gain.value = 250;
    lfo.connect(lg); lg.connect(f.frequency); lfo.start();
    this.windGain = c.createGain();
    s.connect(f); f.connect(this.windGain); this.windGain.connect(this.comp);
    s.start();
    this.applyVolume();
    this._bellT = 8;
  }
  // ---------------------------------------------------------------- 背景音樂
  _initTrack() {
    const c = this.ctx;
    try {
      const el = new Audio();
      el.src = bgmTrack;
      el.loop = true;
      el.preload = 'auto';
      this.trackEl = el;
      const src = c.createMediaElementSource(el);
      this.trackFade = c.createGain(); this.trackFade.gain.value = 0.0001;
      this.trackVol = c.createGain();
      // 不經過音效壓縮器，避免戰鬥音效讓音樂忽大忽小
      src.connect(this.trackFade); this.trackFade.connect(this.trackVol); this.trackVol.connect(this.master);
      this.trackOk = true;
      el.addEventListener('error', () => { this.trackOk = false; this._fallback(); });
    } catch (e) {
      this.trackOk = false;
    }
    if (this.musicMode) this.playMusic(this.musicMode, true);
  }
  _fallback() {
    if (this.ctx) this._nextBar = this.ctx.currentTime + 0.2;
  }
  /** mode：'title' | 'castle' | 'battle' | 'boss' | null（停止） */
  playMusic(mode, force = false) {
    const prev = this.musicMode;
    this.musicMode = mode;
    const c = this.ctx;
    if (!c) return;
    if (!this.trackOk) { this._fallback(); return; }
    const g = this.trackFade.gain, t = c.currentTime, el = this.trackEl;
    clearTimeout(this._stopT);
    g.cancelScheduledValues(t);
    g.setValueAtTime(Math.max(0.0001, g.value), t);
    if (!mode) {
      g.exponentialRampToValueAtTime(0.0001, t + FADE_OUT);
      this._stopT = setTimeout(() => { if (!this.musicMode) el.pause(); }, FADE_OUT * 1000 + 50);
      return;
    }
    // 戰鬥 ↔ Boss 之間不中斷；換場景（標題／城堡／進入戰鬥）從頭播放
    const sameScene = !force && prev && ((prev === 'battle' && mode === 'boss') || (prev === 'boss' && mode === 'battle') || prev === mode);
    if (!sameScene && !el.paused && prev) {
      g.exponentialRampToValueAtTime(0.0001, t + 0.5);
      this._stopT = setTimeout(() => { el.currentTime = 0; this._resume(); }, 520);
      return;
    }
    if (!sameScene || el.paused) { if (el.paused && !sameScene) el.currentTime = 0; this._resume(); return; }
    g.exponentialRampToValueAtTime(1, t + FADE_IN);
  }
  _resume() {
    const c = this.ctx, el = this.trackEl, g = this.trackFade.gain, t = c.currentTime;
    g.cancelScheduledValues(t);
    g.setValueAtTime(0.0001, t);
    g.exponentialRampToValueAtTime(1, t + FADE_IN);
    const p = el.play();
    if (p && p.catch) p.catch(() => {});
  }
  _organ(freq, t, dur, vel) {
    const c = this.ctx;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vel, t + 0.06);
    g.gain.setValueAtTime(vel, t + dur - 0.12);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2200;
    g.connect(f); f.connect(this.musicGain); f.connect(this.reverb);
    // 管風琴音栓：基音 + 八度 + 五度
    for (const [h, a, type] of [[1, 1, 'sine'], [2, 0.5, 'sine'], [3, 0.22, 'triangle'], [4, 0.15, 'sine'], [0.5, 0.35, 'sine']]) {
      const o = c.createOscillator(); o.type = type; o.frequency.value = freq * h;
      const og = c.createGain(); og.gain.value = a * 0.22;
      o.connect(og); og.connect(g);
      o.start(t); o.stop(t + dur + 0.02);
    }
  }
  _schedule() {
    const c = this.ctx;
    if (!c) return;
    // 遠方鐘聲
    this._bellT -= 0.12;
    if (this._bellT <= 0 && !this.trackOk) {
      this._bellT = 22 + Math.random() * 20;
      if (!this.settings.mute) {
        const out = c.createGain(); out.gain.value = 0.25 * this.settings.bgm; out.connect(this.comp); this._wet(out);
        const t = c.currentTime + 0.05;
        [1, 2.0, 2.76, 5.4].forEach((h, i) => this._osc('sine', 98 * h, 98 * h, t, 5 / (1 + i * 0.6), 0.3 / (1 + i), out, 0.003));
      }
    }
    if (!this.musicMode || this.trackOk) return;
    while (this._nextBar < c.currentTime + 0.6) {
      const t = Math.max(this._nextBar, c.currentTime + 0.02);
      const mode = this.musicMode;
      const tempo = mode === 'boss' ? 1.6 : mode === 'battle' ? 2.4 : 4.0; // 每小節秒數
      // D 小調：Dm – B♭ – Gm – A（和聲小調）
      const prog = mode === 'boss'
        ? [[73.4, 110, 146.8, 174.6], [69.3, 103.8, 138.6, 164.8], [73.4, 110, 146.8, 174.6], [58.3, 87.3, 116.5, 146.8]]
        : [[73.4, 110, 146.8, 174.6], [58.3, 87.3, 116.5, 146.8], [49, 98, 116.5, 146.8], [55, 82.4, 110, 138.6]];
      const chord = prog[this._bar % prog.length];
      const vel = mode === 'castle' || mode === 'title' ? 0.32 : 0.4;
      for (const f of chord) this._organ(f * 2, t, tempo * 0.98, vel * 0.5);
      this._organ(chord[0], t, tempo * 0.98, vel * 0.6);
      // 旋律
      const scale = [293.7, 329.6, 349.2, 392, 440, 466.2, 554.4, 587.3];
      const steps = mode === 'boss' ? 8 : mode === 'battle' ? 4 : 2;
      for (let i = 0; i < steps; i++) {
        if (Math.random() < (mode === 'title' ? 0.5 : 0.25)) continue;
        const n = scale[(this._bar * 3 + i * 2 + (Math.random() < 0.5 ? 0 : 2)) % scale.length];
        this._organ(n, t + (i * tempo) / steps, (tempo / steps) * 0.95, vel * 0.35);
      }
      // 戰鬥鼓點
      if (mode === 'battle' || mode === 'boss') {
        const beats = mode === 'boss' ? 8 : 4;
        for (let i = 0; i < beats; i++) {
          const bt = t + (i * tempo) / beats;
          if (i % 2 === 0 || mode === 'boss') this._osc('sine', 90, 40, bt, 0.3, mode === 'boss' ? 0.4 : 0.25, this.musicGain, 0.003);
        }
      }
      this._nextBar = t + tempo;
      this._bar++;
    }
  }
}
