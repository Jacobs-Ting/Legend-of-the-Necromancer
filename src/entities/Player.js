// 女主角控制器：移動、五段連擊、蓄力、閃避、技能、動畫狀態機
import * as THREE from 'three';
import { CharacterFactory } from '../models/CharacterFactory.js';
import { WeaponFactory } from '../models/WeaponFactory.js';

const _v2 = new THREE.Vector2();
const _f = new THREE.Vector3();
const _r = new THREE.Vector3();
const _tip = new THREE.Vector3();
const _base = new THREE.Vector3();
const _st = { anim: 'idle', t: 0, at: 0, time: 0, phase: 0, speed: 0, seed: 0, chargeK: 0 };

export class Player {
  constructor(ctx, scene) {
    this.ctx = ctx;
    this.scene = scene;
    const c = CharacterFactory.createSelena();
    this.model = c;
    this.root = c.root;
    scene.add(this.root);
    this.weaponJoint = c.joints[c.def.index.weapon];
    this.handL = c.joints[c.def.index.handL];
    this.root.scale.setScalar(1.18); // 俯視鏡頭下放大一點，輪廓更清楚
    // 柔和的紫色靈光：讓深色禮服在暗色地面上也看得出輪廓
    this.aura = new THREE.PointLight(0xa070ff, 3.2, 5.5, 1.6);
    this.aura.position.set(0, 1.6, 0.6);
    this.root.add(this.aura);
    this.pos = this.root.position;
    this.radius = 0.45;
    this.yaw = Math.PI;
    this.y = 0;
    this.vel = new THREE.Vector3();
    this.faction = 'player';
    this.isPlayer = true;
    this.alive = true;
    this.active = true;
    this.state = 'idle';
    this.stateT = 0;
    this.anim = 'idle';
    this.animT = 0;
    this.phase = 0;
    this.curSpeed = 0;
    this.comboIdx = 0;
    this.comboQueued = false;
    this.comboWindow = 0;
    this.chargeT = 0;
    this.chargeK = 0;
    this.invulnT = 0;
    this.dodgeCd = 0;
    this.gripCd = 0;
    this.castT = 0;
    this.castDur = 0;
    this.castAnim = 'summon';
    this.castFn = null;
    this.hitsDone = 0;
    this.time = 0;
    this.particleT = 0;
    this.energy = 0;
    this.flash = 0;
    this.dodgeDir = new THREE.Vector3();
    this.lockT = 0;
    this.ghosts = [];
    this.ghostIdx = 0;
    this.setWeapon(ctx.progression.profile.weaponTier);
    this.applyStats(ctx.progression.stats(), true);
    this._initGhosts();
  }
  setWeapon(tier) {
    if (this.weapon) this.weaponJoint.remove(this.weapon.group);
    const w = this.ctx.data.skills.weapons[tier - 1];
    const prog = this.ctx.progression;
    const runeColors = (prog.profile.weaponRunes || []).slice(0, prog.runeSlots()).map((id) => (id ? prog.rune(id).color : null));
    this.enhance = prog.profile.weaponEnhance || 0;
    // 鑲嵌寶石時，刃光改為寶石顏色
    const gi = prog.schoolInfo();
    const color = gi ? gi.color : w.color;
    this.weapon = WeaponFactory.scythe(tier, color, { enhance: this.enhance, runeColors, gem: gi ? { color: gi.color, q: gi.q } : null });
    this.weaponJoint.add(this.weapon.group);
    this.weaponColor = color;
    if (this.ctx.trail) this.ctx.trail.setColor(color);
  }
  applyStats(st, full = false) {
    const prevMax = this.maxHp || st.maxHp;
    this.stats = st;
    this.maxHp = st.maxHp;
    this.maxMp = st.maxMp;
    if (full) { this.hp = st.maxHp; this.mp = st.maxMp; }
    else { this.hp = Math.min(st.maxHp, this.hp + Math.max(0, st.maxHp - prevMax)); }
  }
  _initGhosts() {
    const mat = new THREE.MeshBasicMaterial({ color: 0x5a20a0, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending });
    for (let i = 0; i < 4; i++) {
      const g = this.root.clone(true);
      const nodes = [];
      g.traverse((o) => { nodes.push(o); if (o.isMesh) { o.material = mat.clone(); o.castShadow = false; } });
      g.visible = false;
      this.scene.add(g);
      this.ghosts.push({ g, nodes, t: 0 });
    }
    this._liveNodes = [];
    this.root.traverse((o) => this._liveNodes.push(o));
  }
  _spawnGhost() {
    const gh = this.ghosts[this.ghostIdx++ % this.ghosts.length];
    for (let i = 0; i < gh.nodes.length && i < this._liveNodes.length; i++) {
      const a = gh.nodes[i], b = this._liveNodes[i];
      a.position.copy(b.position); a.quaternion.copy(b.quaternion); a.scale.copy(b.scale);
    }
    gh.g.visible = true;
    gh.t = 0.35;
  }
  isBusy() {
    return ['heavy', 'dodge', 'cast', 'collect', 'ultimate', 'dead', 'victory', 'hit'].includes(this.state);
  }
  setState(s) { this.state = s; this.stateT = 0; this.hitsDone = 0; }

  /** 計算攻擊朝向 */
  _aim(useMouse) {
    const ctx = this.ctx;
    const mg = ctx.mouseGround;
    if (useMouse && mg) {
      this.yaw = Math.atan2(mg.x - this.pos.x, mg.z - this.pos.z);
      return;
    }
    const mv = ctx.input.moveAxis(_v2);
    if (mv.lengthSq() > 0.01) {
      ctx.cameraCtl.forward(_f); ctx.cameraCtl.right(_r);
      const dx = _r.x * mv.x + _f.x * mv.y, dz = _r.z * mv.x + _f.z * mv.y;
      this.yaw = Math.atan2(dx, dz);
    }
    // 軟鎖定：前方最近敵人
    const t = ctx.combat.nearestEnemy(this.pos.x, this.pos.z, 6, this.yaw, 1.2);
    if (t) this.yaw = Math.atan2(t.pos.x - this.pos.x, t.pos.z - this.pos.z);
  }
  startCombo(useMouse) {
    const combo = this.ctx.data.skills.combo;
    if (this.comboWindow <= 0) this.comboIdx = 0;
    this._aim(useMouse);
    this.setState('attack');
    this.ctx.audio.play('swing', { pitch: 1 + this.comboIdx * 0.08 });
    this.curDur = this._step(this.comboIdx).duration;
    this.comboQueued = false;
  }
  /** 目前連段設定（含寶石流派調整） */
  _step(idx) {
    const base = this.ctx.data.skills.combo[idx];
    return this.ctx.school ? this.ctx.school.comboStep(idx, base) : base;
  }
  cast(anim, dur, fn, lock = true) {
    this.setState('cast');
    this.castAnim = anim;
    this.castDur = dur;
    this.castFn = fn;
    this.castLock = lock;
  }
  takeHit(stagger) {
    this.flash = 1;
    if (stagger && !this.isBusy() && this.state !== 'attack' && this.state !== 'charge') this.setState('hit');
  }
  die() {
    this.alive = false;
    this.setState('dead');
  }

  update(dt) {
    const ctx = this.ctx;
    const inp = ctx.input;
    const skills = ctx.data.skills;
    this.time += dt;
    this.stateT += dt;
    this.invulnT -= dt;
    this.dodgeCd -= dt;
    this.gripCd -= dt;
    this.comboWindow -= dt;
    this.flash = Math.max(0, this.flash - dt * 5);
    if (this.alive) this.mp = Math.min(this.maxMp, this.mp + this.stats.mpRegen * dt);

    const canAct = this.alive && !ctx.uiBlocking;
    const free = canAct && (this.state === 'idle' || this.state === 'move');
    const attackPressed = canAct && (inp.wasPressed('KeyJ') || inp.mousePressed[0]);
    const viaMouse = inp.mousePressed[0];
    const chargeDown = canAct && (inp.isDown('KeyK') || inp.mouseButtons[2]);
    const chargePressed = canAct && (inp.wasPressed('KeyK') || inp.mousePressed[2]);

    // ---- 全域技能輸入
    if (canAct && !this.isBusy() || (canAct && this.state === 'attack' && this.stateT > this.curDur * 0.5)) {
      if (inp.wasPressed('Space') && this.dodgeCd <= 0) this._dodge();
      else if (inp.wasPressed('KeyI')) ctx.skills.tryUltimate();
      else if (inp.wasPressed('KeyL')) ctx.skills.tryGrip();
      else if (inp.wasPressed('KeyU')) ctx.summon.summonLoadout(true);
      else if (inp.wasPressed('KeyF')) ctx.capture.tryCapture();
    }

    // ---- 狀態機
    let moveSpeed = 0;
    let wantMove = false;
    switch (this.state) {
      case 'idle': case 'move': {
        if (chargePressed) { this.setState('charge'); this.chargeT = 0; break; }
        if (attackPressed) { this.startCombo(viaMouse); break; }
        wantMove = true;
        moveSpeed = this.stats.speed * (inp.isDown('ShiftLeft') ? 0.45 : 1);
        break;
      }
      case 'attack': {
        const combo = skills.combo;
        const st = this._step(this.comboIdx);
        const range = st.range * this.stats.rangeMult;
        if (attackPressed && this.stateT > st.duration * 0.3) { this.comboQueued = true; if (viaMouse) this._queuedMouse = true; }
        const hits = st.hits || 1;
        while (this.hitsDone < hits && this.stateT >= st.hitTime + this.hitsDone * 0.16) {
          ctx.combat.playerSlash(this, this.comboIdx, range, st);
          this.hitsDone++;
        }
        // 前衝
        if (this.stateT < st.duration * 0.45) {
          const sp = (st.move / (st.duration * 0.45));
          this.pos.x += Math.sin(this.yaw) * sp * dt;
          this.pos.z += Math.cos(this.yaw) * sp * dt;
        }
        if (this.stateT >= st.duration) {
          if (this.comboQueued && this.comboIdx < combo.length - 1) {
            this.comboIdx++;
            this.comboWindow = 1;
            const m = this._queuedMouse; this._queuedMouse = false;
            this.startCombo(m);
          } else {
            this.comboWindow = this.comboIdx < combo.length - 1 ? st.window : 0;
            if (this.comboIdx < combo.length - 1) this.comboIdx++;
            else this.comboIdx = 0;
            this.setState('idle');
          }
        }
        if (chargePressed && this.stateT > st.hitTime) { this.setState('charge'); this.chargeT = 0; }
        break;
      }
      case 'charge': {
        const c = skills.charge;
        this.chargeT += dt;
        this.chargeK = Math.min(1, Math.max(0, (this.chargeT - c.minHold) / (c.maxHold - c.minHold)));
        wantMove = true;
        moveSpeed = this.stats.speed * 0.3;
        if (ctx.mouseGround && inp.mouseButtons[2]) this.yaw = Math.atan2(ctx.mouseGround.x - this.pos.x, ctx.mouseGround.z - this.pos.z);
        this.particleT -= dt;
        if (this.particleT <= 0 && this.chargeT > c.minHold) {
          this.particleT = 0.03;
          ctx.particles.emit({ x: this.pos.x, y: 1.0, z: this.pos.z, count: 3, radius: 2.5 + this.chargeK * 3, inward: 6, up: 0.3, color: this.chargeK >= 1 ? 0xff80ff : 0x9a50ff, size: 0.35, life: 0.45, drag: 0 });
          if (this.chargeK >= 1 && !this._fullCharged) { this._fullCharged = true; ctx.audio.play('chargeFull'); ctx.particles.emit({ x: this.pos.x, y: 1.2, z: this.pos.z, count: 30, speed: 6, up: 2, color: 0xff90ff, size: 0.4, life: 0.5 }); }
        }
        if (!chargeDown) {
          this._fullCharged = false;
          if (this.chargeT < c.minHold) { this.startCombo(false); break; }
          if (this.mp < c.mpCost) { ctx.hud.toast('魔力不足', 'warn'); this.setState('idle'); break; }
          this.mp -= c.mpCost;
          this.setState('heavy');
          const sd = ctx.school ? ctx.school.onChargeRelease(this, this.chargeK) : 0;
          if (sd) this.heavyDur = sd;
          else {
            this.heavyDur = c.ticks * c.tickInterval + 0.45;
            ctx.skills.startVortex(this, this.chargeK);
          }
        }
        break;
      }
      case 'heavy': {
        // 狂戰士旋風斬：可邊轉邊移動
        if (ctx.school && ctx.school.heavyMove) { wantMove = true; moveSpeed = this.stats.speed * ctx.school.heavyMove; }
        if (this.stateT >= this.heavyDur) this.setState('idle');
        break;
      }
      case 'dodge': {
        const d = skills.dodge;
        const sp = d.distance / d.duration;
        this.pos.x += this.dodgeDir.x * sp * dt;
        this.pos.z += this.dodgeDir.z * sp * dt;
        if (Math.floor(this.stateT / 0.07) > this.hitsDone) { this.hitsDone++; this._spawnGhost(); }
        if (ctx.school) ctx.school.dodgeTick(this, dt);
        ctx.particles.emit({ x: this.pos.x, y: 0.9, z: this.pos.z, count: 4, radius: 0.4, speed: 1, up: 0.8, color: 0x2a1040, size: 0.9, size1: 1.6, life: 0.6, colorJitter: 0.3 });
        if (this.stateT >= d.duration) { this.setState('idle'); this.root.visible = true; }
        break;
      }
      case 'cast': {
        if (this.castFn && this.stateT >= this.castDur * 0.4) { const f = this.castFn; this.castFn = null; f(); }
        if (!this.castLock) { wantMove = true; moveSpeed = this.stats.speed * 0.5; }
        if (this.stateT >= this.castDur) this.setState('idle');
        break;
      }
      case 'collect': case 'ultimate': {
        if (this.stateT >= this.lockT) this.setState('idle');
        break;
      }
      case 'hit': {
        if (this.stateT >= 0.3) this.setState('idle');
        break;
      }
      case 'victory': case 'dead': break;
    }

    // ---- 移動（與攝影機方向一致）
    let mx = 0, mz = 0;
    if (wantMove && canAct) {
      const mv = inp.moveAxis(_v2);
      if (mv.lengthSq() > 0.01) {
        ctx.cameraCtl.forward(_f); ctx.cameraCtl.right(_r);
        mx = (_r.x * mv.x + _f.x * mv.y) * moveSpeed;
        mz = (_r.z * mv.x + _f.z * mv.y) * moveSpeed;
        if (this.state !== 'charge' && this.state !== 'heavy') {
          const want = Math.atan2(mx, mz);
          let d = want - this.yaw;
          while (d > Math.PI) d -= Math.PI * 2;
          while (d < -Math.PI) d += Math.PI * 2;
          this.yaw += d * Math.min(1, dt * 14);
        }
        if (this.state === 'idle') this.setState('move');
      } else if (this.state === 'move') this.setState('idle');
    }
    this.pos.x += (mx + this.vel.x) * dt;
    this.pos.z += (mz + this.vel.z) * dt;
    this.vel.multiplyScalar(Math.exp(-dt * 8));
    ctx.collision.resolve(this.pos, this.radius);
    this.curSpeed = Math.hypot(mx, mz);
    this.phase += dt * this.curSpeed * 1.55;

    // ---- +10 武器光暈
    if (this.enhance >= 10 && Math.random() < dt * 14) {
      const t = this.weapon.group.matrixWorld;
      ctx.particles.emit({ x: t.elements[12], y: t.elements[13] + 1.0, z: t.elements[14], count: 1, radius: 0.5, speed: 0.4, up: 0.8, color: this.weaponColor, size: 0.3, life: 0.6 });
    }
    // ---- 左手掌心的紫色魂火（立繪中的魂火）
    this.flameT = (this.flameT || 0) - dt;
    if (this.flameT <= 0 && this.alive) {
      this.flameT = 0.06;
      this.handL.getWorldPosition(_tip);
      ctx.particles.emit({ x: _tip.x, y: _tip.y - 0.08, z: _tip.z, count: 1, radius: 0.04, speed: 0.15, up: 1.1, color: Math.random() < 0.7 ? 0xb060ff : 0xe0b0ff, size: 0.16, size1: 0.02, life: 0.45, drag: 0.3 });
    }
    // ---- 環繞魔法粒子
    this.particleT -= dt;
    if (this.particleT <= 0 && this.state !== 'charge') {
      this.particleT = 0.18;
      ctx.particles.emit({ x: this.pos.x, y: 0.6 + Math.random() * 1.2, z: this.pos.z, count: 1, radius: 0.7, speed: 0.3, up: 0.6, color: 0x9a50ff, size: 0.18, life: 1.2, drag: 0.5 });
    }
    // 殘影淡出
    for (const gh of this.ghosts) {
      if (!gh.g.visible) continue;
      gh.t -= dt;
      gh.g.traverse((o) => { if (o.isMesh) o.material.opacity = Math.max(0, gh.t) * 1.1; });
      if (gh.t <= 0) gh.g.visible = false;
    }
    this._animate(dt);
  }

  _dodge() {
    const ctx = this.ctx;
    const mv = ctx.input.moveAxis(_v2);
    if (mv.lengthSq() > 0.01) {
      ctx.cameraCtl.forward(_f); ctx.cameraCtl.right(_r);
      this.dodgeDir.set(_r.x * mv.x + _f.x * mv.y, 0, _r.z * mv.x + _f.z * mv.y).normalize();
    } else this.dodgeDir.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    this.yaw = Math.atan2(this.dodgeDir.x, this.dodgeDir.z);
    const d = ctx.data.skills.dodge;
    this.setState('dodge');
    this.invulnT = d.iframes;
    this.dodgeCd = d.cooldown;
    this.comboIdx = 0;
    if (ctx.school) ctx.school.onDodge(this);
    ctx.audio.play('dodge');
    ctx.particles.emit({ x: this.pos.x, y: 1, z: this.pos.z, count: 24, radius: 0.5, speed: 3, up: 1, color: 0x1a0828, size: 1.2, size1: 2.2, life: 0.7, colorJitter: 0.4 });
  }

  _animate(dt) {
    const m = this.model;
    let anim = 'idle', at = 0;
    switch (this.state) {
      case 'move': anim = this.curSpeed > 4 ? 'run' : 'walk'; break;
      case 'attack': anim = 'attack' + (this.comboIdx + 1); at = this.stateT / this.curDur; break;
      case 'charge': anim = 'charge'; break;
      case 'heavy':
        if (this.ctx.school && this.ctx.school.whirling) { anim = 'attack3'; at = (this.stateT % 0.42) / 0.48; }
        else { anim = 'heavy'; at = this.stateT / this.heavyDur; }
        break;
      case 'dodge': anim = 'dodge'; break;
      case 'cast': anim = this.castAnim; at = this.stateT / this.castDur; break;
      case 'collect': anim = 'collect'; at = this.stateT / this.lockT; break;
      case 'ultimate': anim = 'ultimate'; at = this.stateT / this.lockT; break;
      case 'hit': anim = 'hit'; break;
      case 'dead': anim = 'death'; break;
      case 'victory': anim = 'victory'; break;
    }
    _st.anim = anim; _st.at = at; _st.t = this.stateT; _st.time = this.time; _st.phase = this.phase; _st.speed = this.curSpeed; _st.chargeK = this.chargeK;
    m.pose.reset();
    m.animate(m.pose, m.def, _st);
    m.def.applyPose(m.joints, m.pose);
    this.root.rotation.y = this.yaw;
    this.root.position.y = this.y;
    this.root.updateMatrixWorld(true);
    // 武器軌跡
    if (this.ctx.trail) {
      _tip.copy(this.weapon.tipLocal).applyMatrix4(this.weapon.group.matrixWorld);
      _base.copy(this.weapon.baseLocal).applyMatrix4(this.weapon.group.matrixWorld);
      const active = this.state === 'attack' || this.state === 'heavy';
      this.ctx.trail.push(_tip, _base, active);
    }
    // 受擊閃光：調整主材質發光
    const em = this.flash;
    const gm = this.model.materials.gown;
    if (em > 0 || this._flashing) {
      // 受擊時禮服泛紅；結束後恢復原本的微光
      gm.emissive.setRGB(0.11 + em * 0.8, 0.04, 0.17 * (1 - em));
      gm.emissiveIntensity = em > 0 ? 1 : 0.6;
      this._flashing = em > 0;
      if (!this._flashing) gm.emissive.setHex(0x24103a);
    }
  }
  dispose() {
    this.scene.remove(this.root);
    for (const g of this.ghosts) this.scene.remove(g.g);
  }
}
