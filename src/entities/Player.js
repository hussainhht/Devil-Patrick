// Patrick: kinematic character controller + action state machine. Communicates through game.events.
import * as THREE from 'three';
import { createPatrick } from '../characters/PatrickModel.js';
import { ATTACKS, COMBO_SEQUENCE, COMBO_WINDOW } from '../combat/Combat.js';
import { clamp, damp, dampAngle } from '../core/rng.js';

import { ROAD, CROSS_ROAD, roadCorridors } from '../world/terrain.js';

function segDistXZ(px, pz, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz;
  let t = l2 > 1e-6 ? ((px - ax) * vx + (pz - az) * vz) / l2 : 0;
  if (t < 0) t = 0; else if (t > 1) t = 1;
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
}

/** CR-013 + Audit AUD-02: detects primary roads and expanded district avenues for footsteps. */
function onRoadAt(x, z) {
  if (Math.abs(z - ROAD.z) < ROAD.halfWidth) return true;
  if (Math.abs(x - CROSS_ROAD.x) < CROSS_ROAD.halfWidth && z >= CROSS_ROAD.zMin && z <= CROSS_ROAD.zMax) return true;
  for (let i = 0; i < roadCorridors.length; i++) {
    const c = roadCorridors[i];
    if (segDistXZ(x, z, c.ax, c.az, c.bx, c.bz) < (c.halfWidth ?? 3.6)) return true;
  }
  return false;
}

export const PLAYER = Object.freeze({
  walk: 4.4, run: 8.2, devilSpeedMult: 1.25,
  accelGround: 42, accelAir: 11, decel: 30,
  jumpV: 7.6, gravity: 18, slamV: -24, coyote: 0.12, jumpBuffer: 0.14,
  radius: 0.58, height: 2.05, maxHp: 100, regenDelay: 6, regenRate: 4,
  turnRate: 13,
});

const BURST_SPEED = 17; // dash and dodge

export class Player {
  constructor(game) {
    this.game = game;
    this.model = createPatrick();
    this.root = this.model.root;
    this.pos = this.root.position;
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.reset({ x: 0, z: 0, yaw: 0 });
  }

  reset(start) {
    this.pos.set(start.x, this.game.world.heightAt(start.x, start.z), start.z);
    this.vel.set(0, 0, 0);
    this.yaw = start.yaw ?? 0;
    this.root.rotation.set(0, this.yaw, 0);
    this.maxHp = PLAYER.maxHp + (this.game.profile.has('health') ? 25 : 0);
    this.hp = this.maxHp;
    this.dead = false; this.deadT = 0;
    this.grounded = true; this.coyoteT = 0; this.jumpBufT = 0;
    this.action = null; this.comboStep = 0; this.comboT = 0; this.queued = null;
    this.spinCD = 0; this.hurtT = 0; this.sinceDamage = 99; this.invulnT = 0;
    this.slamStartY = 0; this.slamQueued = false;
    this.stepAcc = 0; this.airTime = 0; this.peakY = this.pos.y;
    this.speed = 0;
    this.distanceWalked = 0;
    this.dashCD = this.dodgeCD = this.burstT = this.perfectT = 0;
    this.stepY = 0; // visual lag that hides instant step-ups and step-downs
    this.model.resetPose();
  }

  get alive() { return !this.dead; }
  get devil() { return this.game.rules.devilActive; }

  startAction(type, extra = {}) {
    const atk = ATTACKS[type] || null;
    this.action = { type, t: 0, duration: atk ? atk.duration : (extra.duration || 0.4), attack: atk, hitsDone: 0, ...extra };
    if (atk && atk.sfx && type !== 'slam') this.game.events.emit('player:swing', { attack: atk, pos: this.pos });
  }

  update(dt, input, cam) {
    const ev = this.game.events;
    const world = this.game.world;
    if (this.dead) {
      this.deadT += dt;
      const fr = Math.pow(0.9, dt * 60); this.vel.x *= fr; this.vel.z *= fr; // CR-006: frame-rate independent
      this._integrateVertical(dt);
      this.model.animate(dt, { speed: 0, grounded: true, vy: 0, dead: true, hurtT: 0 });
      return;
    }
    const st = input ? input.state : { forward: 0, right: 0 };
    this.spinCD = Math.max(0, this.spinCD - dt);
    this.hurtT = Math.max(0, this.hurtT - dt * 2.5);
    this.invulnT = Math.max(0, this.invulnT - dt);
    this.sinceDamage += dt;
    if (this.sinceDamage > PLAYER.regenDelay && this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + PLAYER.regenRate * dt * (this.game.profile.has('regen') ? 2 : 1));

    // ---------------- input → intent ----------------
    const f = cam.forward, r = cam.right;
    let mx = f.x * st.forward + r.x * st.right, mz = f.z * st.forward + r.z * st.right;
    const ml = Math.hypot(mx, mz);
    if (ml > 1) { mx /= ml; mz /= ml; }
    this.dashCD = Math.max(0, this.dashCD - dt);
    this.dodgeCD = Math.max(0, this.dodgeCD - dt);
    this.perfectT = Math.max(0, this.perfectT - dt);
    const evade = st.dodge && !this.dodgeCD;
    if (!this.burstT && (evade || (st.dash && !this.dashCD)) && this.grounded && !this.slamQueued) {
      const dir = ml > .1 ? { x: mx / Math.min(1, ml), z: mz / Math.min(1, ml) } : (evade ? r : f);
      this.burstX = dir.x; this.burstZ = dir.z;
      this.burstT = evade ? .2 : .27;
      if (evade) {
        this.invulnT = .34;
        this.dodgeCD = 1.65;
        const perfect = !!this.game.evo?.threatened();
        this.perfectT = perfect ? 0 : .34;
        this.game.evo?.onDodge(perfect);
        this.action = this.queued = null;
      } else this.dashCD = this.game.profile.has('flow') ? 1.3 : 2;
      this.game.audio.play('whoosh', { rate: evade ? 1.45 : .9 });
      this.game.fx.dust(this.pos, 9, evade ? 0x81fff1 : 0xffdb65, 2);
    }
    const running = !!st.run;
    let maxSpeed = (running ? PLAYER.run * (this.game.profile.has('speed') ? 1.15 : 1) : PLAYER.walk) * (this.devil ? PLAYER.devilSpeedMult : 1) * (this.game.evo?.apex ? 1.1 : 1);

    if (st.jump) this.jumpBufT = PLAYER.jumpBuffer;
    else this.jumpBufT = Math.max(0, this.jumpBufT - dt);

    // ---------------- actions ----------------
    const a = this.action;
    if (st.devil && this.game.rules.tryActivateDevil()) {
      this.startAction('transform', { duration: 0.7 });
      ev.emit('player:devil', { pos: this.pos });
    }
    if (st.attack) {
      if (!this.grounded && !this.action) this._startSlam();
      else this.queued = 'attack';
    }
    if (st.slam) {
      if (!this.grounded) { if (!this.action || this.action.type !== 'slam') this._startSlam(); }
      else if (!this.action) { this.vel.y = PLAYER.jumpV * 0.95; this.grounded = false; this.coyoteT = 0; this.slamQueued = true; ev.emit('player:jump', { pos: this.pos }); this.model.impulse('jump'); }
    }
    if (st.spin && this.spinCD <= 0 && (!this.action || this.action.t > this.action.duration * 0.6) && this.grounded) {
      // Allow E to interact when directly facing a nearby NPC/secret without breaking Star Spin in combat
      if (this.game.tryContextInteract?.()) {
        this.queued = null;
      } else {
        this.startAction('spin'); this.spinCD = ATTACKS.spin.cooldown * (this.game.profile.has('spin') ? .7 : 1); this.queued = null;
      }
    }
    if (st.interact) {
      this.game.tryContextInteract?.(true);
    }
    if (this.queued === 'attack' && this.grounded) {
      const canChain = !this.action || (this.action.attack && ['jab', 'jab2'].includes(this.action.type) && this.action.t > this.action.duration * 0.55);
      if (canChain) {
        if (this.comboT <= 0 && !this.action) this.comboStep = 0;
        const type = COMBO_SEQUENCE[this.comboStep % COMBO_SEQUENCE.length];
        this.startAction(type, { comboIndex: this.comboStep });
        this.comboStep = (this.comboStep + 1) % COMBO_SEQUENCE.length;
        this.queued = null;
      }
    }
    if (this.slamQueued && !this.grounded && this.vel.y < 2.5) { this.slamQueued = false; this._startSlam(); }

    // advance current action
    if (this.action) {
      const act = this.action;
      const prevT = act.t;
      act.t += dt;
      if (act.attack && act.type !== 'slam') {
        act.attack.hitTimes.forEach((ht, i) => {
          if (prevT < ht && act.t >= ht && act.hitsDone <= i) {
            act.hitsDone = i + 1;
            ev.emit('player:hitframe', { attack: act.attack, origin: this.pos.clone(), yaw: this.yaw, finisher: act.type === 'haymaker' });
          }
        });
      }
      if (act.type !== 'slam' && act.t >= act.duration) {
        if (['jab', 'jab2', 'haymaker'].includes(act.type)) this.comboT = COMBO_WINDOW;
        if (act.type === 'haymaker') this.comboStep = 0;
        this.action = null;
      }
    } else {
      this.comboT = Math.max(0, this.comboT - dt);
      if (this.comboT <= 0) this.comboStep = 0;
    }
    if (this.queued && !this.action && !this.grounded) this.queued = null;

    // ---------------- horizontal movement ----------------
    const act = this.action;
    let moveMult = 1;
    if (act) {
      if (act.attack) moveMult = act.attack.move;
      if (act.type === 'transform' || act.type === 'slamLand') moveMult = 0;
      if (act.type === 'slam') moveMult = 0.25;
    }
    if (this.hurtT > 0.5) moveMult *= 0.3;
    const tx = mx * maxSpeed * moveMult, tz = mz * maxSpeed * moveMult;
    const accel = this.grounded ? (ml > 0.01 ? PLAYER.accelGround : PLAYER.decel) : PLAYER.accelAir;
    const dvx = tx - this.vel.x, dvz = tz - this.vel.z;
    const dl = Math.hypot(dvx, dvz), maxDv = accel * dt;
    if (dl > maxDv) { this.vel.x += (dvx / dl) * maxDv; this.vel.z += (dvz / dl) * maxDv; }
    else { this.vel.x = tx; this.vel.z = tz; }

    // facing: movement direction, or attack direction (camera forward when attacking without moving)
    if (ml > 0.05 && moveMult > 0.1) {
      this.yaw = dampAngle(this.yaw, Math.atan2(mx, mz), PLAYER.turnRate, dt);
    } else if (act && act.attack && !act.aimed && ml < 0.05) {
      act.aimed = true; // CR-006: once per action, independent of dt
      // snap to aim towards the nearest target in front of the camera, else camera forward
      const aim = this.game.npcs?.aimAssist?.(this.pos, Math.atan2(f.x, f.z));
      this.yaw = aim ?? Math.atan2(f.x, f.z);
    }
    this.root.rotation.y = this.yaw;

    let stepX = this.vel.x, stepZ = this.vel.z;
    if (this.burstT > 0 && dt > 0) {
      // The burst covers part of its last frame; the rest of that frame already uses the exit speed.
      // Running on out of a dash keeps the run going, and the distance is the same at any frame rate.
      const k = Math.min(1, this.burstT / dt);
      const exitX = ml > 0.1 ? tx : this.burstX * 3, exitZ = ml > 0.1 ? tz : this.burstZ * 3;
      stepX = this.burstX * BURST_SPEED * k + exitX * (1 - k); stepZ = this.burstZ * BURST_SPEED * k + exitZ * (1 - k);
      this.burstT -= dt;
      if (this.burstT > 1e-4) { this.vel.x = this.burstX * BURST_SPEED; this.vel.z = this.burstZ * BURST_SPEED; }
      else { this.burstT = 0; this.vel.x = exitX; this.vel.z = exitZ; }
    }
    const ox = this.pos.x, oz = this.pos.z;
    this.pos.x += stepX * dt; this.pos.z += stepZ * dt;
    const contact = world.colliders.resolve(this.pos, PLAYER.radius, PLAYER.height);
    if (contact) {
      // remove velocity into the wall
      const vn = this.vel.x * contact.nx + this.vel.z * contact.nz;
      if (vn < 0) { this.vel.x -= vn * contact.nx; this.vel.z -= vn * contact.nz; }
    }
    const moved = Math.hypot(this.pos.x - ox, this.pos.z - oz);
    this.speed = moved / Math.max(dt, 1e-4);
    this.distanceWalked += moved;

    // ---------------- vertical ----------------
    if (this.grounded) this.coyoteT = PLAYER.coyote; else this.coyoteT = Math.max(0, this.coyoteT - dt);
    if (this.jumpBufT > 0 && this.coyoteT > 0 && (!act || act.type === 'jab' || act.type === 'jab2')) {
      this.vel.y = PLAYER.jumpV * (this.game.profile.has('jump') ? Math.sqrt(1.15) : 1); this.grounded = false; this.coyoteT = 0; this.jumpBufT = 0;
      ev.emit('player:jump', { pos: this.pos }); this.model.impulse('jump');
    }
    const y0 = this.pos.y, wasGrounded = this.grounded;
    this._integrateVertical(dt);
    // The body snaps onto curbs and props; the model eases there instead of popping.
    const dy = this.pos.y - y0;
    if (wasGrounded && this.grounded && Math.abs(dy) > 0.08) this.stepY = clamp(this.stepY - dy, -0.5, 0.5);
    this.stepY = damp(this.stepY, 0, 14, dt);

    // footsteps + acoustic alert for Nightmare / smart enemy investigation
    if (this.grounded && this.speed > 0.5) {
      this.stepAcc += moved;
      const stride = running ? 1.35 : 0.95;
      if (this.stepAcc > stride) {
        this.stepAcc = 0;
        const onRoad = onRoadAt(this.pos.x, this.pos.z);
        const surface = world.map === 'frozen' && !onRoad ? 'snow' : onRoad ? 'road' : 'sand';
        ev.emit('player:footstep', { pos: this.pos, run: running, onRoad, surface });
        if (running) this.game.npcs?.emitNoise?.(this.pos, 14);
      }
    }

    // ---------------- animation ----------------
    let animAction = act ? act.type : null;
    if (animAction === 'jab') animAction = act.comboIndex % 2 === 0 ? 'punchL' : 'punchR';
    if (animAction === 'jab2') animAction = 'punchR';
    this.model.animate(dt, {
      speed: this.grounded ? Math.min(this.speed, Math.hypot(this.vel.x, this.vel.z)) : 0, // no running on the spot against a wall
      grounded: this.grounded, vy: this.vel.y,
      action: animAction, actionT: act ? clamp(act.t / act.duration, 0, 1) : 0,
      devil: this.devil, dead: false, hurtT: this.hurtT, stepY: this.stepY,
    });
  }

  _startSlam() {
    this.startAction('slam', { duration: 99 });
    this.vel.y = Math.min(this.vel.y, 2.5);
    this.slamStartY = this.pos.y;
    this.game.events.emit('player:slamstart', { pos: this.pos });
  }

  _integrateVertical(dt) {
    const world = this.game.world;
    const slamming = this.action && this.action.type === 'slam';
    const vy0 = this.vel.y;
    if (slamming) this.vel.y = Math.max(PLAYER.slamV, this.vel.y - PLAYER.gravity * 3.2 * dt);
    else this.vel.y -= PLAYER.gravity * (this.game.gravity ?? 1) * dt;
    this.pos.y += (vy0 + this.vel.y) / 2 * dt; // average speed over the frame: same jump height at any frame rate
    if (!this.grounded) { this.airTime += dt; this.peakY = Math.max(this.peakY, this.pos.y); }
    // CR-007: probe with the full body radius (same as resolve) and only land while falling
    const ground = world.colliders.groundAt(this.pos.x, this.pos.z, this.pos.y + 0.05, PLAYER.radius * 2);
    if (this.pos.y <= ground && (this.vel.y <= 0 || ground - this.pos.y > 0.3)) {
      const wasAir = !this.grounded;
      this.pos.y = ground;
      if (wasAir) {
        const fall = Math.max(0, this.peakY - ground);
        if (slamming) {
          this.game.events.emit('player:slam', { pos: this.pos.clone(), fallHeight: Math.max(fall, this.slamStartY - ground) });
          this.action = { type: 'slamLand', t: 0, duration: 0.38, attack: null, hitsDone: 0 };
          this.model.impulse('land');
        } else if (this.airTime > 0.15) {
          this.game.events.emit('player:land', { pos: this.pos, fall });
          this.model.impulse('land');
        }
      }
      this.vel.y = 0; this.slamQueued = false;
      this.grounded = true; this.airTime = 0; this.peakY = this.pos.y;
    } else if (this.grounded) {
      // walking down a slope: stick to the ground if the drop is small
      if (this.pos.y - ground < 0.35 && this.vel.y <= 0) { this.pos.y = ground; this.vel.y = 0; }
      else { this.grounded = false; this.peakY = this.pos.y; }
    }
    if (this.pos.y < -20) { this.pos.y = world.heightAt(this.pos.x, this.pos.z) + 2; this.vel.y = 0; } // safety net
  }

  takeDamage(amount, from) {
    if (this.dead) return false;
    if (this.invulnT > 0) {
      if (this.perfectT > 0) { this.perfectT = 0; this.game.events.emit('player:perfect', { pos: this.pos }); }
      return false;
    }
    if (this.game.jib?.absorb()) return false;
    const dmg = amount * (this.game.director?.threat ?? 1) * (this.devil ? .5 : 1) * (this.game.profile.has('guard') ? .8 : 1);
    this.hp = Math.max(0, this.hp - dmg);
    this.sinceDamage = 0; this.hurtT = 1; this.invulnT = 0.35;
    if (from) {
      const dx = this.pos.x - from.x, dz = this.pos.z - from.z; const d = Math.hypot(dx, dz) || 1;
      this.vel.x += (dx / d) * 5; this.vel.z += (dz / d) * 5;
    }
    this.model.impulse('hit');
    this.game.events.emit('player:hurt', { amount: dmg, hp: this.hp, pos: this.pos });
    if (this.hp <= 0) {
      this.dead = true; this.action = null;
      this.game.events.emit('player:dead', { pos: this.pos });
    }
    return true;
  }
}
