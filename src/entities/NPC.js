// Fish citizen / tough / police NPC: AI state machine, health, procedural animation, ragdoll-lite defeat.
import * as THREE from 'three';
import { createFish } from '../characters/FishModel.js';
import { emoteTexture } from '../render/textures.js';
import { clamp, dampAngle, RNG } from '../core/rng.js';
import { wrapAngle } from '../combat/Combat.js';

const STEER_OFFSETS = [0, 0.5, -0.5, 1.0, -1.0, 1.6, -1.6, 2.4, -2.4]; // probe angles for _steer (hoisted, CR-012)

const TYPES = {
  citizen: { hp: [30, 55], walk: [1.3, 2.0], run: [4.6, 5.6], aggressive: false },
  tough:   { hp: [90, 90], walk: [1.2, 1.5], run: [5.4, 5.4], aggressive: true, damage: 10, range: 1.7, cooldown: 1.25, windup: 0.38 },
  police:  { hp: [60, 60], walk: [1.6, 1.8], run: [6.3, 6.3], aggressive: true, damage: 8, range: 1.85, cooldown: 1.0, windup: 0.3 },
};

const emoteMats = new Map();
function emoteMat(text, bg) {
  const key = text + bg;
  if (!emoteMats.has(key)) emoteMats.set(key, new THREE.SpriteMaterial({ map: emoteTexture(text, bg), depthTest: true, transparent: true, fog: false }));
  return emoteMats.get(key);
}
const hbMats = {
  bg: new THREE.SpriteMaterial({ color: 0x1a0a14, depthTest: true, fog: false }),
  hi: new THREE.SpriteMaterial({ color: 0x4ee06a, depthTest: true, fog: false }),
  mid: new THREE.SpriteMaterial({ color: 0xffd23f, depthTest: true, fog: false }),
  lo: new THREE.SpriteMaterial({ color: 0xff3b3b, depthTest: true, fog: false }),
};

let NEXT_ID = 1;

export class NPC {
  constructor(manager, { type = 'citizen', seed = 1, x = 0, z = 0 }) {
    this.id = NEXT_ID++;
    this.manager = manager;
    this.game = manager.game;
    this.type = type;
    this.def = TYPES[type];
    this.rng = new RNG(seed * 7919 + this.id);
    this.rig = createFish({ seed, archetype: type });
    this.root = this.rig.root;
    this.pos = this.root.position;
    this.radius = this.rig.radius || 0.55;
    this.height = this.rig.height || 2;
    this.pos.set(x, this.game.world.heightAt(x, z), z);
    this.vel = new THREE.Vector3();
    this.yaw = this.rng.float(0, Math.PI * 2);
    this.root.rotation.y = this.yaw;
    this.maxHp = Math.round(this.rng.float(...this.def.hp));
    this.hp = this.maxHp;
    this.walkSpeed = this.rng.float(...this.def.walk);
    this.runSpeed = this.rng.float(...this.def.run);
    this.alive = true;
    this.state = 'idle'; this.stateT = 0; this.stateDur = this.rng.float(0.5, 3);
    this.target = null;
    this.stuckT = 0;
    this.phase = this.rng.float(0, 6);
    this.flash = 0;
    this.aggro = this.type === 'police';
    this.attackCD = 0; this.windupT = 0;
    this.screamCD = 0;
    this.lastHitT = 99;
    this.lastHitBy = null;
    this.airborne = false;
    this.tumble = new THREE.Vector3();
    this.lieAngle = 0;
    this.downT = 0;
    this.sinkT = 0;
    this.removed = false;
    this.headLook = 0;
    this.countedDefeat = false;

    // emote bubble + health bar
    this.emote = new THREE.Sprite(emoteMat('!', '#ffffff'));
    this.emote.scale.set(1.0, 0.5, 1); this.emote.visible = false; this.emote.position.y = this.height + 0.55;
    this.root.add(this.emote);
    this.emoteT = 0;
    this.hbBg = new THREE.Sprite(hbMats.bg); this.hbFill = new THREE.Sprite(hbMats.hi);
    this.hbBg.center.set(0.5, 0.5); this.hbFill.center.set(0, 0.5);
    this.hbBg.scale.set(1.0, 0.13, 1); this.hbFill.scale.set(0.94, 0.08, 1);
    this.hbBg.position.y = this.hbFill.position.y = this.height + 0.25;
    this.hbFill.position.x = -0.47;
    this.hbBg.visible = this.hbFill.visible = false;
    this.hbBg.renderOrder = 5; this.hbFill.renderOrder = 6;
    this.root.add(this.hbBg, this.hbFill);
    this.hbT = 0;
  }

  setState(s, dur = 0) { this.state = s; this.stateT = 0; this.stateDur = dur; }

  showEmote(text, bg = '#ffffff', dur = 1.3) {
    this.emote.material = emoteMat(text, bg);
    this.emote.visible = true; this.emoteT = dur;
  }

  /** React to violence seen at `pos`. */
  alarm(pos, severity = 1) {
    if (!this.alive) return;
    if (this.type === 'citizen') {
      if (this.state !== 'flee' && this.state !== 'stagger') {
        this.setState('flee', this.rng.float(7, 11));
        this.target = null;
        this.rig.setExpression?.('scared'); // CR-014
        if (this.rng.chance(0.75)) this.showEmote(this.rng.pick(['AAH!', 'HELP!', 'EEK!', '!!']), '#ffe3e3', 1.4);
        if (this.screamCD <= 0 && this.rng.chance(0.6 * severity)) { this.game.events.emit('npc:scream', { npc: this }); this.screamCD = this.rng.float(2, 4); }
      } else this.stateDur = Math.max(this.stateDur, this.stateT + 6);
    } else if (!this.aggro) {
      this.aggro = true;
      this.showEmote(this.type === 'police' ? 'STOP!' : 'HEY!', '#fff2a8', 1.4);
      if (this.type === 'police') this.game.events.emit('npc:whistle', { npc: this });
    }
  }

  takeHit({ damage, knock, attack, from }) {
    if (!this.alive) return { killed: false, ignored: true };
    this.hp -= damage;
    this.flash = 1;
    this.lastHitT = 0;
    this.hbT = 3.5;
    this.lastHitBy = attack?.name;
    this.vel.set(knock.x, 0, knock.z);
    if (knock.y > 3.2) { this.vel.y = knock.y; this.airborne = true; }
    this.aggro = this.type !== 'citizen' ? true : this.aggro;
    if (this.hp <= 0) {
      this.hp = 0;
      this.die(knock, from);
      return { killed: true };
    }
    this.setState('stagger', attack?.name === 'haymaker' ? 0.7 : 0.45);
    this.rig.setExpression?.('hurt');
    if (this.rng.chance(0.7)) this.game.events.emit('npc:yelp', { npc: this });
    return { killed: false };
  }

  die(knock, from) {
    this.alive = false;
    this.phys = this.pos.clone();
    this.setState('dead');
    this.airborne = true;
    this.vel.set(knock.x * 1.15, Math.max(knock.y, 3.5) + 1.5, knock.z * 1.15);
    // fall over away from the attacker: tumble axis perpendicular to knock direction
    const kd = Math.hypot(knock.x, knock.z) || 1;
    this.fallDir = { x: knock.x / kd, z: knock.z / kd };
    this.spin = this.rng.float(5, 10) * (this.rng.chance(0.5) ? 1 : -1);
    this.rig.setExpression?.('dead');
    this.emote.visible = false; this.hbBg.visible = this.hbFill.visible = false;
    this.game.events.emit('npc:defeated', { npc: this, from });
  }

  update(dt, ctx) {
    const { player, world } = ctx;
    this.stateT += dt;
    this.screamCD -= dt; this.attackCD -= dt; this.lastHitT += dt;
    this.flash = Math.max(0, this.flash - dt * 5);
    this.rig.setFlash?.(this.flash);

    if (!this.alive) { this._updateDead(dt, world); this.rig.update?.(dt, this.game.time); return; }

    const toP = this._toP || (this._toP = { x: 0, z: 0 }); // scratch objects: no per-frame allocation (CR-012)
    toP.x = player.pos.x - this.pos.x; toP.z = player.pos.z - this.pos.z;
    const dP = Math.hypot(toP.x, toP.z);
    let desiredSpeed = 0, faceYaw = null, moveDir = null;
    const heat = this.game.rules.heatLevel;

    // ---------------- decide ----------------
    switch (this.state) {
      case 'idle': {
        if (this.stateT > this.stateDur) this._pickWander(world);
        this.headLook = Math.sin(this.stateT * 1.3 + this.phase) * 0.6;
        break;
      }
      case 'wander': {
        if (!this.target || this.stateT > 18) { this.setState('idle', this.rng.float(1, 3)); break; }
        const dx = this.target.x - this.pos.x, dz = this.target.y - this.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.8) { this.setState('idle', this.rng.float(1.5, 4.5)); this.target = null; break; }
        moveDir = this._dirOut(dx / d, dz / d); desiredSpeed = this.walkSpeed;
        break;
      }
      case 'notice': {
        faceYaw = Math.atan2(toP.x, toP.z); this.headLook = 0;
        if (this.stateT > this.stateDur) this.setState('idle', this.rng.float(0.5, 2));
        break;
      }
      case 'flee': {
        let ax = -toP.x, az = -toP.z; const al = Math.hypot(ax, az) || 1; ax /= al; az /= al;
        // steer around obstacles by sampling directions near "away"
        moveDir = this._steer(world, ax, az);
        desiredSpeed = this.runSpeed * (dP < 10 ? 1 : 0.8);
        if (this.stateT > this.stateDur && dP > 18) { this.setState('idle', this.rng.float(1, 3)); this.rig.setExpression?.('normal'); }
        if (this.screamCD <= 0 && dP < 9 && this.rng.chance(dt * 0.6)) { this.game.events.emit('npc:scream', { npc: this }); this.screamCD = this.rng.float(2.5, 5); }
        break;
      }
      case 'chase': {
        if (!player.alive) { this.setState('idle', 2); break; }
        if (dP > 34 && this.type === 'tough') { this.aggro = false; this.setState('idle', 2); this.rig.setExpression?.('normal'); break; }
        if (this.type === 'police' && heat === 0 && this.stateT > 4) { this.aggro = false; this.setState('idle', 2); this.rig.setExpression?.('normal'); break; }
        faceYaw = Math.atan2(toP.x, toP.z);
        if (dP > this.def.range * 0.85) { moveDir = this._steer(world, toP.x / dP, toP.z / dP); desiredSpeed = this.runSpeed; }
        if (dP < this.def.range && this.attackCD <= 0) { this.setState('windup', this.def.windup); this.rig.setExpression?.('angry'); }
        break;
      }
      case 'windup': {
        faceYaw = Math.atan2(toP.x, toP.z);
        if (this.stateT >= this.stateDur) {
          this.setState('strike', 0.3);
          this.game.events.emit('npc:strike', { npc: this });
          // resolve the hit now: in range + roughly in front
          const ang = Math.abs(wrapAngle(Math.atan2(toP.x, toP.z) - this.yaw)); // CR-003: yaw is unbounded
          if (dP < this.def.range + 0.45 && ang < 1.1 && player.alive) player.takeDamage(this.def.damage, this.pos);
          this.attackCD = this.def.cooldown;
        }
        break;
      }
      case 'strike': {
        if (this.stateT >= this.stateDur) this.setState('chase');
        break;
      }
      case 'stagger': {
        if (this.stateT >= this.stateDur && !this.airborne) {
          this.rig.setExpression?.(this.type === 'citizen' ? 'scared' : 'angry');
          if (this.type === 'citizen') { this.setState('flee', this.rng.float(8, 12)); if (this.rng.chance(0.6)) this.showEmote('OW!', '#ffe3e3'); }
          else this.setState('chase');
        }
        break;
      }
    }

    // aggressive NPCs that are aggro chase; citizens notice Patrick
    if (this.aggro && this.def.aggressive && ['idle', 'wander', 'notice'].includes(this.state)) this.setState('chase');
    if (this.type === 'citizen' && ['idle', 'wander'].includes(this.state) && player.alive) {
      const close = dP < (player.devil ? 11 : 5.5);
      if (close) {
        if (heat >= 2 || player.devil) this.alarm(player.pos, 0.8);
        else if (this.lastNoticeT === undefined || this.game.time - this.lastNoticeT > 12) {
          this.lastNoticeT = this.game.time;
          this.setState('notice', this.rng.float(1.2, 2.2));
          this.showEmote(this.rng.pick(['?', 'Hi!', '?!', 'Uh...']), '#ffffff', 1.4);
          this.game.events.emit('npc:notice', { npc: this });
        }
      }
    }

    // ---------------- move ----------------
    const accel = this.airborne ? 2 : 14;
    const tvx = moveDir ? moveDir.x * desiredSpeed : 0, tvz = moveDir ? moveDir.z * desiredSpeed : 0;
    if (this.state !== 'stagger' || this.stateT > 0.25) {
      this.vel.x += (tvx - this.vel.x) * Math.min(1, accel * dt);
      this.vel.z += (tvz - this.vel.z) * Math.min(1, accel * dt);
    } else { this.vel.x *= Math.exp(-3 * dt); this.vel.z *= Math.exp(-3 * dt); }
    const ox = this.pos.x, oz = this.pos.z;
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
    const contact = world.colliders.resolve(this.pos, this.radius, this.height);
    this._vertical(dt, world);
    const moved = Math.hypot(this.pos.x - ox, this.pos.z - oz);
    const speed = moved / Math.max(dt, 1e-4);
    if (moveDir && desiredSpeed > 0.5 && speed < desiredSpeed * 0.25) {
      this.stuckT += dt;
      if (this.stuckT > 0.8) { this.stuckT = 0; if (this.state === 'wander') this.setState('idle', 0.4); else this.fleeBias = this.rng.sign(); }
    } else this.stuckT = 0;
    void contact;

    // facing
    if (faceYaw !== null) this.yaw = dampAngle(this.yaw, faceYaw, 10, dt);
    else if (speed > 0.4) this.yaw = dampAngle(this.yaw, Math.atan2(this.vel.x, this.vel.z), 8, dt);
    this.root.rotation.set(0, this.yaw, 0);

    this._animate(dt, speed);
    this._updateUi(dt, player);
  }

  _pickWander(world) {
    const t = world.randomNavTarget(this.pos.x, this.pos.z, 5, 22, () => this.rng.next());
    if (t) { this.target = t; this.setState('wander'); } else this.setState('idle', 1.5);
  }

  /** Pick a free direction close to (dx,dz) using short probes against static colliders. */
  _steer(world, dx, dz) {
    const bias = this.fleeBias || 1;
    const a0 = Math.atan2(dx, dz);
    const probe = 2.2;
    for (const off of STEER_OFFSETS) {
      const a = a0 + off * bias;
      const x = this.pos.x + Math.sin(a) * probe, z = this.pos.z + Math.cos(a) * probe;
      if (!world.colliders.blocked(x, z, this.radius * 0.9)) return this._dirOut(Math.sin(a), Math.cos(a));
    }
    return this._dirOut(dx, dz);
  }

  /** Per-NPC scratch direction (valid until the next call; consumed within the same update). */
  _dirOut(x, z) { const o = this._mv || (this._mv = { x: 0, z: 0 }); o.x = x; o.z = z; return o; }

  _vertical(dt, world) {
    const g = world.heightAt(this.pos.x, this.pos.z);
    if (this.airborne) {
      this.vel.y -= 14 * dt;
      this.pos.y += this.vel.y * dt;
      if (this.pos.y <= g && this.vel.y < 0) { this.pos.y = g; this.vel.y = 0; this.airborne = false; this.vel.x *= 0.4; this.vel.z *= 0.4; this.game.events.emit('npc:land', { npc: this }); }
    } else this.pos.y = g;
  }

  _updateDead(dt, world) {
    // Corpse physics run on this.phys; the visual root = phys + lying lift (BUG-003 fix: never accumulate into root).
    const ph = this.phys;
    let lift = 0;
    // face toward the attacker, so falling "backwards" sends the head along the knock direction, face up
    const fy = Math.atan2(-this.fallDir.x, -this.fallDir.z);
    if (this.state === 'dead') {
      this.vel.y -= 13 * dt;
      const drag = Math.exp(-0.9 * dt);
      this.vel.x *= drag; this.vel.z *= drag;
      ph.addScaledVector(this.vel, dt);
      world.colliders.resolve(ph, this.radius * 0.7, 0.6);
      const g = world.heightAt(ph.x, ph.z);
      this.lieAngle += this.spin * dt;
      if (ph.y <= g && this.vel.y < 0) {
        ph.y = g;
        if (this.vel.y < -4 && !this.bounced) { this.vel.y *= -0.3; this.bounced = true; this.game.events.emit('npc:bodyfall', { npc: this }); }
        else { this.vel.set(0, 0, 0); this.setState('down'); this.game.events.emit('npc:settled', { npc: this }); }
      }
      const k = Math.min(1, this.stateT * 2.2);
      this.root.rotation.set(0, fy, 0, 'YXZ');
      this.root.rotateX(-(Math.PI / 2) * k - Math.sin(this.lieAngle) * 0.35 * (1 - k * 0.5));
      lift = this.radius * 0.85 * k;
    } else if (this.state === 'down') {
      this.downT += dt;
      const settle = Math.min(1, this.downT * 4);
      this.root.rotation.set(0, fy, 0, 'YXZ');
      this.root.rotateX(-Math.PI / 2);
      ph.y = world.heightAt(ph.x, ph.z);
      lift = this.radius * 0.85;
      const p = this.rig.pivots;
      if (p) {
        p.armL.rotation.set(0, 0, 1.3 * settle); p.armR.rotation.set(0, 0, -1.3 * settle);
        p.legL.rotation.set(0.25 * settle, 0, 0.15); p.legR.rotation.set(-0.15 * settle, 0, -0.15);
        if (p.tail) p.tail.rotation.y = Math.sin(this.downT * 18) * 0.5 * Math.max(0, 1 - this.downT / 1.2); // death twitch
      }
    } else if (this.state === 'sinking') {
      this.sinkT += dt;
      lift = this.radius * 0.85 - this.sinkT * 0.45;
      if (this.sinkT > 3) this.removed = true;
    }
    this.root.position.set(ph.x, ph.y + lift, ph.z);
  }

  _animate(dt, speed) {
    const p = this.rig.pivots;
    if (!p) return;
    const run = speed > 3;
    this.phase += dt * (3 + speed * 2.4);
    const s = Math.sin(this.phase), c = Math.cos(this.phase);
    const walkAmp = clamp(speed / 2.2, 0, 1) * (run ? 0.85 : 0.55);
    p.legL.rotation.set(s * walkAmp, 0, 0); p.legR.rotation.set(-s * walkAmp, 0, 0);
    p.hips.position.y = (p.hips.userData.baseY ??= p.hips.position.y) + Math.abs(c) * walkAmp * 0.08;
    let aLx = -s * walkAmp * 0.9, aRx = s * walkAmp * 0.9, aLz = 0.08, aRz = -0.08;
    let torsoX = run ? 0.18 : 0.03, torsoY = 0;
    const scared = this.state === 'flee';
    if (scared) { aLz = 2.5 + Math.sin(this.phase * 2.1) * 0.35; aRz = -2.5 - Math.cos(this.phase * 2.3) * 0.35; aLx = 0; aRx = 0; torsoX = 0.05; }
    if (this.state === 'windup') { aRx = -2.4; aRz = -0.3; torsoY = 0.45; torsoX = -0.1; }
    if (this.state === 'strike') { aRx = -1.55; aRz = 0.1; torsoY = -0.5; torsoX = 0.25; }
    if (this.state === 'stagger') { torsoX = -0.45; aLz = 1.0; aRz = -1.0; aLx = -0.4; aRx = -0.4; }
    if (this.state === 'notice') { aLx = -0.2; aRx = -0.2; aLz = 0.35; aRz = -0.35; }
    const k = 1 - Math.exp(-14 * dt);
    p.armL.rotation.x += (aLx - p.armL.rotation.x) * k; p.armR.rotation.x += (aRx - p.armR.rotation.x) * k;
    p.armL.rotation.z += (aLz - p.armL.rotation.z) * k; p.armR.rotation.z += (aRz - p.armR.rotation.z) * k;
    p.torso.rotation.x += (torsoX - p.torso.rotation.x) * k; p.torso.rotation.y += (torsoY - p.torso.rotation.y) * k;
    if (p.head && p.head !== p.torso) p.head.rotation.y += ((this.state === 'idle' ? this.headLook : 0) - p.head.rotation.y) * k;
    if (p.tail) p.tail.rotation.y = Math.sin(this.phase * 1.5) * (0.25 + walkAmp * 0.4);
    this.rig.update?.(dt, this.game.time);
  }

  _updateUi(dt, player) {
    if (this.emoteT > 0) { this.emoteT -= dt; if (this.emoteT <= 0) this.emote.visible = false; }
    this.hbT -= dt;
    const show = this.hbT > 0 && this.alive;
    this.hbBg.visible = this.hbFill.visible = show;
    if (show) {
      const f = clamp(this.hp / this.maxHp, 0, 1);
      this.hbFill.scale.x = 0.94 * Math.max(0.001, f);
      this.hbFill.material = f > 0.6 ? hbMats.hi : f > 0.3 ? hbMats.mid : hbMats.lo;
    }
    void player;
  }

  dispose() {
    this.root.parent?.remove(this.root);
    this.rig.dispose?.();
  }
}
