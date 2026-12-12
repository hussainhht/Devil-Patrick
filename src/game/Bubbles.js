// Hard-mode stylized police patrol-bubble hazard: readable locked-path world telegraph,
// slow bright jumpable/sidesteppable bubble, solid-cover blocking, and bounded recovery + cooldown.
// Uses pure procedural Three.js geometry (no DOM/canvas dependencies) so it is Node-testable too.
import * as THREE from 'three';
import { toonMat, addOutline } from '../render/toon.js';
import { RNG, clamp } from '../core/rng.js';

export const BUBBLE_CONFIG = Object.freeze({
  initialCooldown: 1.05,
  cooldownMin: 2.2,
  cooldownMax: 3.6,
  recoveryTime: 1.5,
  hitRecoveryTime: 1.85,
  retryDelay: 0.15,
  telegraphTime: 1.02,
  bubbleSpeed: 8.4,
  maxFlightTime: 3.8,
  bubbleRadius: 0.46,
  bubbleHeight: 0.48,        // waist-low skim above terrain so standard jumps clear cleanly
  bubbleHalfY: 0.34,         // top at ground + 0.82 m; Patrick's jump peaks at ground + 1.60 m
  playerHitRadius: 0.38,     // combined XZ lane half-width = 0.84 m (~0.19 s walk / ~0.10 s sprint sidestep)
  playerFootClearance: 0.08,
  playerHeadOffset: 1.85,
  coverPad: 0.34,
  coverHalfY: 0.28,
  minCastDist: 2.6,
  maxCastDist: 22.0,
  pathOvershoot: 4.5,
  minPathLen: 2.2,
  maxPathLen: 22.0,
  startOffset: 0.75,
  cliffRiseMax: 1.55,
  damage: 14,
  popDuration: 0.28,
});

const TELEGRAPH_WARNING = 'BUBBLE PATH! SIDESTEP OR JUMP';
const ACTIVE_WARNING = 'POLICE BUBBLE! SIDESTEP OR JUMP';

const MAX_SUBSTEP = 0.05;
const MAX_DT = 30;
const RIBBON_SEGS = 24;
const RIPPLE_COUNT = 6;
const TRAIL_COUNT = 3;
const POP_DROP_COUNT = 6;
const DISALLOWED_CASTER_STATES = new Set(['dead', 'down', 'sinking', 'stagger', 'windup', 'strike']);

function buildRibbonGeometry(segments) {
  const vertCount = (segments + 1) * 2;
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  for (let i = 0; i < vertCount; i++) normals[i * 3 + 1] = 1;
  const indices = [];
  for (let i = 0; i < segments; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    indices.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setIndex(indices);
  return geo;
}

function buildDualRailGeometry(segments) {
  const perRailVerts = (segments + 1) * 2;
  const positions = new Float32Array(perRailVerts * 2 * 3);
  const normals = new Float32Array(perRailVerts * 2 * 3);
  for (let i = 0; i < perRailVerts * 2; i++) normals[i * 3 + 1] = 1;
  const indices = [];
  for (let rail = 0; rail < 2; rail++) {
    const base = rail * perRailVerts;
    for (let i = 0; i < segments; i++) {
      const a = base + i * 2, b = a + 1, c = a + 2, d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setIndex(indices);
  return geo;
}

export class Bubbles {
  constructor(game) {
    this.game = game;
    this.rng = new RNG(5150);

    this.phase = 'cooldown';
    this.timer = BUBBLE_CONFIG.initialCooldown;
    this.cooldown = BUBBLE_CONFIG.initialCooldown;
    this.recovery = 0;
    this.animT = 0;
    this.flightT = 0;
    this.popT = 0;

    this.casterId = null;
    this.lastCasterId = null;
    this.origin = new THREE.Vector3();
    this.pos = new THREE.Vector3();
    this.popPos = new THREE.Vector3();
    this.dir = { x: 0, z: 1 };
    this.right = { x: -1, z: 0 };
    this.pathLen = 0;
    this.travel = 0;
    this.radius = BUBBLE_CONFIG.bubbleRadius;

    this._pathHeights = new Float32Array(RIBBON_SEGS + 1);
    this._hitFrom = { x: 0, y: 0, z: 0 };
    this._sfxPos = { x: 0, y: 0, z: 0 };
    this._dustPos = { x: 0, y: 0, z: 0 };

    this.root = null;
    this._visuals = null;
    if (typeof game?.scene?.add === 'function') {
      this._buildVisuals(game.scene);
    }

    this.reset();
  }

  get active() {
    if (this._isHardDisabled()) return false;
    return this.phase === 'telegraph' || this.phase === 'active';
  }

  get warning() {
    if (this._isHardDisabled()) {
      if (this.phase !== 'cooldown' || this.popT > 0 || this.root?.visible) this.reset();
      return '';
    }
    if (this.phase === 'telegraph') return TELEGRAPH_WARNING;
    if (this.phase === 'active') return ACTIVE_WARNING;
    return '';
  }

  reset() {
    this.rng = new RNG(5150);
    this.phase = 'cooldown';
    this.timer = BUBBLE_CONFIG.initialCooldown;
    this.cooldown = BUBBLE_CONFIG.initialCooldown;
    this.recovery = 0;
    this.animT = 0;
    this.flightT = 0;
    this.popT = 0;
    this.casterId = null;
    this.lastCasterId = null;
    this.pathLen = 0;
    this.travel = 0;
    this.origin.set(0, 0, 0);
    this.pos.set(0, 0, 0);
    this.popPos.set(0, 0, 0);
    this.dir.x = 0;
    this.dir.z = 1;
    this.right.x = -1;
    this.right.z = 0;
    this._hideVisuals();
  }

  update(dt) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    if (this._isHardDisabled()) {
      if (this.phase !== 'cooldown' || this.popT > 0 || this.root?.visible) this.reset();
      return;
    }

    let remaining = Math.min(dt, MAX_DT);
    while (remaining > 1e-7) {
      const step = remaining > MAX_SUBSTEP ? MAX_SUBSTEP : remaining;
      remaining -= step;
      this._step(step);
    }

    this._syncTimers();
    this._updateVisuals();
  }

  // ------------------------------------------------------------------ simulation

  _isHardDisabled() {
    const s = this.game?.settings;
    return Boolean(s && 'hard' in s && !s.hard);
  }

  _syncTimers() {
    this.cooldown = this.phase === 'cooldown' ? clamp(this.timer, 0, BUBBLE_CONFIG.cooldownMax) : 0;
    this.recovery = this.phase === 'recovery' ? clamp(this.timer, 0, BUBBLE_CONFIG.hitRecoveryTime) : 0;
  }

  _nextCooldown() {
    const heat = clamp(this.game?.rules?.heatLevel ?? 1, 1, 5);
    const base = BUBBLE_CONFIG.cooldownMax - (heat - 1) * 0.38;
    const jitter = this.rng.float(-0.22, 0.22);
    return clamp(base + jitter, BUBBLE_CONFIG.cooldownMin, BUBBLE_CONFIG.cooldownMax);
  }

  _step(dt) {
    this.animT += dt;
    if (this.popT > 0) this.popT = Math.max(0, this.popT - dt);

    const player = this.game?.player;
    const playerAlive = Boolean(player && !player.dead && player.alive !== false);

    switch (this.phase) {
      case 'cooldown': {
        this.timer = clamp(this.timer - dt, 0, BUBBLE_CONFIG.cooldownMax);
        if (this.timer > 0) break;
        if (!playerAlive) {
          this.timer = BUBBLE_CONFIG.retryDelay;
          break;
        }
        const caster = this._findEligibleCaster(player);
        if (caster && this._beginTelegraph(caster, player)) {
          break;
        }
        this.timer = BUBBLE_CONFIG.retryDelay;
        break;
      }

      case 'telegraph': {
        if (!playerAlive) {
          this._enterRecovery(BUBBLE_CONFIG.recoveryTime, false);
          break;
        }
        const caster = this._getCasterById(this.casterId);
        if (caster && !caster.alive) {
          this._triggerPop(this.origin.x, this.origin.y, this.origin.z, false);
          this._enterRecovery(BUBBLE_CONFIG.recoveryTime, false);
          break;
        }
        this.timer = clamp(this.timer - dt, 0, BUBBLE_CONFIG.telegraphTime);
        if (this.timer <= 0) {
          this._launchBubble();
        }
        break;
      }

      case 'active': {
        if (!playerAlive) {
          this._triggerPop(this.pos.x, this.pos.y, this.pos.z, false);
          this._enterRecovery(BUBBLE_CONFIG.recoveryTime, false);
          break;
        }

        const prevX = this.pos.x;
        const prevY = this.pos.y;
        const prevZ = this.pos.z;
        const prevTravel = this.travel;

        const nextTravel = Math.min(this.pathLen, prevTravel + BUBBLE_CONFIG.bubbleSpeed * dt);
        const candX = this.origin.x + this.dir.x * nextTravel;
        const candZ = this.origin.z + this.dir.z * nextTravel;

        const coverT = this._segmentCoverT(prevX, prevZ, candX, candZ, BUBBLE_CONFIG.coverPad);
        const hitCover = coverT < 1;
        const t = hitCover ? coverT : 1;

        const curX = prevX + (candX - prevX) * t;
        const curZ = prevZ + (candZ - prevZ) * t;
        const curY = this._groundAt(curX, curZ) + BUBBLE_CONFIG.bubbleHeight;

        this.travel = prevTravel + (nextTravel - prevTravel) * t;
        this.pos.set(curX, curY, curZ);
        this.flightT += dt;

        if (this._checkPlayerHit(player, prevX, prevY, prevZ, curX, curY, curZ)) {
          const dx = player.pos.x - curX;
          const dz = player.pos.z - curZ;
          if (dx * dx + dz * dz > 0.0625) {
            this._hitFrom.x = curX;
            this._hitFrom.y = curY;
            this._hitFrom.z = curZ;
          } else {
            this._hitFrom.x = curX - this.dir.x * 0.65;
            this._hitFrom.y = curY;
            this._hitFrom.z = curZ - this.dir.z * 0.65;
          }
          player.takeDamage?.(BUBBLE_CONFIG.damage, this._hitFrom);
          this._triggerPop(curX, curY, curZ, true);
          this._enterRecovery(BUBBLE_CONFIG.hitRecoveryTime, true);
          break;
        }

        if (hitCover || this.travel >= this.pathLen - 1e-4 || this.flightT >= BUBBLE_CONFIG.maxFlightTime) {
          this._triggerPop(curX, curY, curZ, false);
          this._enterRecovery(BUBBLE_CONFIG.recoveryTime, false);
        }
        break;
      }

      case 'recovery': {
        this.timer = clamp(this.timer - dt, 0, BUBBLE_CONFIG.hitRecoveryTime);
        if (this.timer <= 0) {
          this.phase = 'cooldown';
          this.timer = this._nextCooldown();
        }
        break;
      }
    }
  }

  _getCasterById(id) {
    if (id == null) return null;
    const list = this.game?.npcs?.list;
    if (!Array.isArray(list)) return null;
    for (let i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  _findEligibleCaster(player) {
    const list = this.game?.npcs?.list;
    if (!Array.isArray(list) || list.length === 0) return null;

    const px = player.pos.x;
    const pz = player.pos.z;
    let best = null;
    let bestScore = Infinity;

    for (let i = 0; i < list.length; i++) {
      const n = list[i];
      if (!n || !n.alive || n.type !== 'police') continue;
      if (n.aggro === false) continue;
      if (n.state && DISALLOWED_CASTER_STATES.has(n.state)) continue;
      if (n.airborne) continue;

      const dx = px - n.pos.x;
      const dz = pz - n.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < BUBBLE_CONFIG.minCastDist || dist > BUBBLE_CONFIG.maxCastDist) continue;

      // Require clear line of sight without solid cover between officer and Patrick.
      const losT = this._segmentCoverT(n.pos.x, n.pos.z, px, pz, BUBBLE_CONFIG.coverPad * 0.85);
      if (losT * dist < dist - 0.35) continue;

      const repeatPenalty = n.id !== undefined && n.id === this.lastCasterId ? 3.5 : 0;
      const score = Math.abs(dist - 9.0) + repeatPenalty;
      if (score < bestScore) {
        bestScore = score;
        best = n;
      }
    }
    return best;
  }

  _beginTelegraph(caster, player) {
    const rawDx = player.pos.x - caster.pos.x;
    const rawDz = player.pos.z - caster.pos.z;
    const dist = Math.hypot(rawDx, rawDz);
    if (dist < 1e-4) return false;

    const dx = rawDx / dist;
    const dz = rawDz / dist;
    const lead = Math.min(BUBBLE_CONFIG.startOffset, dist * 0.35);
    const ox = caster.pos.x + dx * lead;
    const oz = caster.pos.z + dz * lead;

    // Ensure the launch point in front of the officer is not embedded in cover.
    if (this._segmentCoverT(caster.pos.x, caster.pos.z, ox, oz, BUBBLE_CONFIG.coverPad) < 1) {
      return false;
    }

    const desiredLen = clamp(
      (dist - lead) + BUBBLE_CONFIG.pathOvershoot,
      BUBBLE_CONFIG.minPathLen,
      BUBBLE_CONFIG.maxPathLen,
    );
    const endX = ox + dx * desiredLen;
    const endZ = oz + dz * desiredLen;
    const coverT = this._segmentCoverT(ox, oz, endX, endZ, BUBBLE_CONFIG.coverPad);
    const lockedLen = desiredLen * coverT;
    if (lockedLen < BUBBLE_CONFIG.minPathLen) return false;

    const oy = this._groundAt(ox, oz) + BUBBLE_CONFIG.bubbleHeight;
    this.casterId = caster.id ?? null;
    this.lastCasterId = this.casterId;
    this.origin.set(ox, oy, oz);
    this.pos.set(ox, oy, oz);
    this.dir.x = dx;
    this.dir.z = dz;
    this.right.x = -dz;
    this.right.z = dx;
    this.pathLen = lockedLen;
    this.travel = 0;
    this.flightT = 0;
    this.phase = 'telegraph';
    this.timer = BUBBLE_CONFIG.telegraphTime;

    for (let i = 0; i <= RIBBON_SEGS; i++) {
      const s = (i / RIBBON_SEGS) * lockedLen;
      this._pathHeights[i] = this._groundAt(ox + dx * s, oz + dz * s);
    }
    this._rebuildLockedLaneGeometry();

    this._playSfx('police_whistle', ox, oy + 0.6, oz, 0.52, 1.16);
    this._playSfx('bubble', ox, oy, oz, 0.65, 0.85);
    return true;
  }

  _launchBubble() {
    this.phase = 'active';
    this.timer = 0;
    this.travel = 0;
    this.flightT = 0;
    const oy = this._groundAt(this.origin.x, this.origin.z) + BUBBLE_CONFIG.bubbleHeight;
    this.origin.y = oy;
    this.pos.set(this.origin.x, oy, this.origin.z);
    this._playSfx('bubble', this.origin.x, oy, this.origin.z, 0.9, 0.72);
    this._playSfx('whoosh', this.origin.x, oy, this.origin.z, 0.38, 1.22);
  }

  _enterRecovery(duration, wasHit) {
    this.phase = 'recovery';
    this.timer = clamp(duration, 0.5, BUBBLE_CONFIG.hitRecoveryTime);
    this.casterId = null;
    this.travel = 0;
    this.flightT = 0;
    void wasHit;
  }

  _triggerPop(x, y, z, hitPlayer) {
    this.popPos.set(x, y, z);
    this.popT = BUBBLE_CONFIG.popDuration;
    this._playSfx('bubble', x, y, z, hitPlayer ? 1.0 : 0.78, hitPlayer ? 1.32 : 1.45);
    const fx = this.game?.fx;
    if (fx) {
      this._dustPos.x = x;
      this._dustPos.y = y - 0.15;
      this._dustPos.z = z;
      fx.sparks?.(this.popPos, hitPlayer ? 14 : 9, hitPlayer ? 0xfff066 : 0x8efbff);
      fx.dust?.(this._dustPos, hitPlayer ? 8 : 5, 0xd8ffff, hitPlayer ? 2.2 : 1.5);
    }
  }

  _playSfx(name, x, y, z, volume = 0.8, rate = 1) {
    const audio = this.game?.audio;
    if (!audio || typeof audio.play !== 'function') return;
    this._sfxPos.x = x;
    this._sfxPos.y = y;
    this._sfxPos.z = z;
    audio.play(name, { pos: this._sfxPos, volume, rate });
  }

  // ------------------------------------------------------------------ cover & collision

  _groundAt(x, z) {
    const fn = this.game?.world?.heightAt;
    return typeof fn === 'function' ? fn(x, z) : 0;
  }

  _checkPlayerHit(player, prevX, prevY, prevZ, curX, curY, curZ) {
    if (!player || player.dead || player.alive === false) return false;
    if ((player.invulnT ?? 0) > 0) return false;

    const px = player.pos.x;
    const py = player.pos.y ?? 0;
    const pz = player.pos.z;

    const sdx = curX - prevX;
    const sdz = curZ - prevZ;
    const len2 = sdx * sdx + sdz * sdz;
    const u = len2 > 1e-8 ? clamp(((px - prevX) * sdx + (pz - prevZ) * sdz) / len2, 0, 1) : 0;

    const bx = prevX + sdx * u;
    const by = prevY + (curY - prevY) * u;
    const bz = prevZ + sdz * u;

    const hitR = BUBBLE_CONFIG.bubbleRadius + BUBBLE_CONFIG.playerHitRadius;
    const dx = px - bx;
    const dz = pz - bz;
    if (dx * dx + dz * dz > hitR * hitR) return false;

    // Vertical envelope: jumping lifts Patrick's feet above by + bubbleHalfY.
    const playerBottom = py + BUBBLE_CONFIG.playerFootClearance;
    const playerTop = py + BUBBLE_CONFIG.playerHeadOffset;
    if (playerBottom > by + BUBBLE_CONFIG.bubbleHalfY) return false;
    if (playerTop < by - BUBBLE_CONFIG.bubbleHalfY) return false;

    // Never hit across solid cover (e.g., thin fence or building corner).
    if (this._segmentCoverT(bx, bz, px, pz, 0.03, by) < 1) return false;

    return true;
  }

  /**
   * Returns smallest t in [0, 1] where XZ segment (ax, az) -> (bx, bz) hits ANY solid collider
   * (both camera and non-camera colliders: buildings, rocks, coral trunks, fences, benches, mailboxes),
   * map boundary, or steep cliff wall; returns 1 when clear.
   */
  _segmentCoverT(ax, az, bx, bz, pad = BUBBLE_CONFIG.coverPad, fixedY = null) {
    const colliders = this.game?.world?.colliders;
    const dx = bx - ax;
    const dz = bz - az;
    const segLen = Math.hypot(dx, dz);
    let bestT = 1;

    if (colliders && Array.isArray(colliders.list)) {
      const list = colliders.list;
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        if (!c) continue;
        let tmin = 0;
        let tmax = 1;

        if (c.type === 'circle') {
          const fx = ax - c.x;
          const fz = az - c.z;
          const rr = c.r + pad;
          const qa = dx * dx + dz * dz;
          if (qa < 1e-10) {
            if (fx * fx + fz * fz >= rr * rr) continue;
          } else {
            const qb = 2 * (fx * dx + fz * dz);
            const qc = fx * fx + fz * fz - rr * rr;
            const disc = qb * qb - 4 * qa * qc;
            if (disc < 0) continue;
            const sq = Math.sqrt(disc);
            const t1 = (-qb - sq) / (2 * qa);
            const t2 = (-qb + sq) / (2 * qa);
            if (t2 < 0 || t1 > 1) continue;
            tmin = Math.max(0, t1);
            tmax = Math.min(1, t2);
            if (tmin > tmax) continue;
          }
        } else if (c.type === 'box') {
          const cos = c.cos ?? Math.cos(c.rot || 0);
          const sin = c.sin ?? Math.sin(c.rot || 0);
          const ox = ax - c.x;
          const oz = az - c.z;
          const lox = ox * cos - oz * sin;
          const loz = ox * sin + oz * cos;
          const ldx = dx * cos - dz * sin;
          const ldz = dx * sin + dz * cos;
          const hx = c.hw + pad;
          const hz = c.hd + pad;

          if (Math.abs(ldx) < 1e-10) {
            if (lox < -hx || lox > hx) continue;
          } else {
            let t1 = (-hx - lox) / ldx;
            let t2 = (hx - lox) / ldx;
            if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
            tmin = Math.max(tmin, t1);
            tmax = Math.min(tmax, t2);
            if (tmin > tmax) continue;
          }

          if (Math.abs(ldz) < 1e-10) {
            if (loz < -hz || loz > hz) continue;
          } else {
            let t1 = (-hz - loz) / ldz;
            let t2 = (hz - loz) / ldz;
            if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
            tmin = Math.max(tmin, t1);
            tmax = Math.min(tmax, t2);
            if (tmin > tmax) continue;
          }
        } else {
          continue;
        }

        if (tmin >= bestT) continue;
        const hx = ax + dx * tmin;
        const hz = az + dz * tmin;
        const sampleY = fixedY !== null ? fixedY : (this._groundAt(hx, hz) + BUBBLE_CONFIG.bubbleHeight);
        const yMin = c.yMin ?? -5;
        const yMax = c.yMax ?? 50;
        if (yMax < sampleY - BUBBLE_CONFIG.coverHalfY || yMin > sampleY + BUBBLE_CONFIG.coverHalfY) {
          continue;
        }
        bestT = tmin;
      }

      if (colliders.boundary) {
        const b = colliders.boundary;
        const maxR = Math.max(0.1, b.r - pad);
        const fx = ax - b.x;
        const fz = az - b.z;
        const startD2 = fx * fx + fz * fz;
        if (startD2 >= maxR * maxR) {
          bestT = 0;
        } else if (segLen > 1e-6) {
          const qa = dx * dx + dz * dz;
          const qb = 2 * (fx * dx + fz * dz);
          const qc = startD2 - maxR * maxR;
          const disc = qb * qb - 4 * qa * qc;
          if (disc >= 0) {
            const tExit = (-qb + Math.sqrt(disc)) / (2 * qa);
            if (tExit >= 0 && tExit < bestT) bestT = tExit;
          }
        }
      }
    } else if (typeof colliders?.blocked === 'function') {
      const steps = Math.max(1, Math.ceil(segLen / 0.35));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        if (t >= bestT) break;
        if (colliders.blocked(ax + dx * t, az + dz * t, pad)) {
          bestT = t;
          break;
        }
      }
    } else if (typeof colliders?.segmentT === 'function') {
      const ay = fixedY !== null ? fixedY : (this._groundAt(ax, az) + BUBBLE_CONFIG.bubbleHeight);
      const by = fixedY !== null ? fixedY : (this._groundAt(bx, bz) + BUBBLE_CONFIG.bubbleHeight);
      const st = colliders.segmentT({ x: ax, y: ay, z: az }, { x: bx, y: by, z: bz }, pad);
      if (st < bestT) bestT = st;
    }

    // Steep outer-ridge berm cutoff so bubbles do not climb vertical terrain cliffs.
    if (segLen > 1.0 && typeof this.game?.world?.heightAt === 'function') {
      const startGround = this._groundAt(ax, az);
      const steps = Math.max(2, Math.ceil(segLen / 1.0));
      let prevGround = startGround;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        if (t >= bestT) break;
        const g = this._groundAt(ax + dx * t, az + dz * t);
        if (g - startGround > 2.2 || (g - prevGround) / (segLen / steps) > BUBBLE_CONFIG.cliffRiseMax) {
          bestT = Math.min(bestT, (i - 0.5) / steps);
          break;
        }
        prevGround = g;
      }
    }

    return clamp(bestT, 0, 1);
  }

  // ------------------------------------------------------------------ 3D visuals (pooled, zero runtime allocs)

  _buildVisuals(scene) {
    const root = new THREE.Group();
    root.name = 'PoliceBubbles';
    root.visible = false;

    // ---- 1. Locked-path terrain-conforming lane + rails + ripple hoops ----
    const laneGroup = new THREE.Group();
    laneGroup.name = 'BubbleTelegraphLane';

    const outerGeo = buildRibbonGeometry(RIBBON_SEGS);
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0x0d3b7a,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
      fog: false,
    });
    const outerMesh = new THREE.Mesh(outerGeo, outerMat);
    outerMesh.frustumCulled = false;
    outerMesh.renderOrder = 2;

    const fillGeo = buildRibbonGeometry(RIBBON_SEGS);
    const fillMat = new THREE.MeshBasicMaterial({
      color: 0x7efbff,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
      fog: false,
    });
    const fillMesh = new THREE.Mesh(fillGeo, fillMat);
    fillMesh.frustumCulled = false;
    fillMesh.renderOrder = 2;

    const railsGeo = buildDualRailGeometry(RIBBON_SEGS);
    const railsMat = new THREE.MeshBasicMaterial({
      color: 0xffe45c,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -5,
      polygonOffsetUnits: -5,
      fog: false,
    });
    const railsMesh = new THREE.Mesh(railsGeo, railsMat);
    railsMesh.frustumCulled = false;
    railsMesh.renderOrder = 3;

    const rippleGeo = new THREE.RingGeometry(0.24, 0.36, 24);
    rippleGeo.rotateX(-Math.PI / 2);
    const ripples = [];
    for (let i = 0; i < RIPPLE_COUNT; i++) {
      const rm = new THREE.MeshBasicMaterial({
        color: 0xb8ffff,
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      });
      const mesh = new THREE.Mesh(rippleGeo, rm);
      mesh.visible = false;
      mesh.renderOrder = 3;
      laneGroup.add(mesh);
      ripples.push(mesh);
    }

    const endRingGeo = new THREE.RingGeometry(0.50, 0.68, 28);
    endRingGeo.rotateX(-Math.PI / 2);
    const endRingMat = new THREE.MeshBasicMaterial({
      color: 0xffe45c,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    const endRing = new THREE.Mesh(endRingGeo, endRingMat);
    endRing.renderOrder = 3;

    laneGroup.add(outerMesh, fillMesh, railsMesh, endRing);

    // ---- 2. Cartoon soap-bubble wand hoop at telegraph origin (no weapons!) ----
    const wandGroup = new THREE.Group();
    wandGroup.name = 'BubbleWandHoop';

    const hoopMesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.055, 10, 28),
      toonMat(0xffd43b),
    );
    addOutline(hoopMesh, 0.02, 0x1b1030);

    const stemMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.055, 0.28, 10),
      toonMat(0x20478a),
    );
    stemMesh.position.y = -0.53;
    addOutline(stemMesh, 0.02, 0x1b1030);

    const inflateMat = new THREE.MeshBasicMaterial({
      color: 0x8efcff,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      fog: false,
    });
    const inflateMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 14), inflateMat);
    inflateMesh.renderOrder = 4;

    wandGroup.add(hoopMesh, stemMesh, inflateMesh);

    // ---- 3. Slow bright patrol bubble + ground jump-shadow ring ----
    const bubbleGroup = new THREE.Group();
    bubbleGroup.name = 'PatrolBubble';

    const bodyGroup = new THREE.Group();
    const sphereGeo = new THREE.SphereGeometry(1, 22, 16);

    const inkRim = new THREE.Mesh(
      sphereGeo,
      new THREE.MeshBasicMaterial({
        color: 0x132b63,
        side: THREE.BackSide,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
        fog: false,
      }),
    );
    inkRim.scale.setScalar(1.1);
    inkRim.renderOrder = 3;

    const brightRim = new THREE.Mesh(
      sphereGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        side: THREE.BackSide,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        fog: false,
      }),
    );
    brightRim.scale.setScalar(1.045);
    brightRim.renderOrder = 4;

    const shellMat = new THREE.MeshBasicMaterial({
      color: 0x62f6ff,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      fog: false,
    });
    const shellMesh = new THREE.Mesh(sphereGeo, shellMat);
    shellMesh.renderOrder = 4;

    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xfff8b0,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      fog: false,
    });
    const coreMesh = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10), coreMat);
    coreMesh.renderOrder = 5;

    const swirlGroup = new THREE.Group();
    const torusGeo = new THREE.TorusGeometry(0.74, 0.075, 8, 24);
    const goldBand = new THREE.Mesh(torusGeo, new THREE.MeshBasicMaterial({ color: 0xffdf4a, fog: false }));
    goldBand.rotation.x = Math.PI * 0.32;
    const cyanBand = new THREE.Mesh(torusGeo, new THREE.MeshBasicMaterial({ color: 0x26ecff, fog: false }));
    cyanBand.rotation.y = Math.PI * 0.38;
    cyanBand.rotation.x = -Math.PI * 0.22;
    swirlGroup.add(goldBand, cyanBand);

    const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
    const glintGeo = new THREE.SphereGeometry(0.2, 10, 8);
    const glintA = new THREE.Mesh(glintGeo, glintMat);
    glintA.position.set(-0.34, 0.48, 0.56);
    glintA.scale.set(1.25, 0.7, 0.45);
    glintA.rotation.set(-0.4, -0.4, 0.5);
    glintA.renderOrder = 6;

    const glintB = new THREE.Mesh(glintGeo, glintMat);
    glintB.position.set(0.26, -0.36, 0.62);
    glintB.scale.set(0.6, 0.42, 0.3);
    glintB.renderOrder = 6;

    bodyGroup.add(inkRim, brightRim, shellMesh, coreMesh, swirlGroup, glintA, glintB);
    bubbleGroup.add(bodyGroup);

    const trails = [];
    const trailMat = new THREE.MeshBasicMaterial({
      color: 0xbaffff,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      fog: false,
    });
    for (let i = 0; i < TRAIL_COUNT; i++) {
      const tm = new THREE.Mesh(sphereGeo, trailMat);
      tm.renderOrder = 4;
      bubbleGroup.add(tm);
      trails.push(tm);
    }

    const footprintGroup = new THREE.Group();
    const fpRingGeo = new THREE.RingGeometry(0.68, 0.84, 32);
    fpRingGeo.rotateX(-Math.PI / 2);
    const fpRingMat = new THREE.MeshBasicMaterial({
      color: 0xffe45c,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    const fpRing = new THREE.Mesh(fpRingGeo, fpRingMat);
    fpRing.renderOrder = 3;

    const fpDiscGeo = new THREE.CircleGeometry(0.68, 24);
    fpDiscGeo.rotateX(-Math.PI / 2);
    const fpDiscMat = new THREE.MeshBasicMaterial({
      color: 0x67f6ff,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    const fpDisc = new THREE.Mesh(fpDiscGeo, fpDiscMat);
    fpDisc.renderOrder = 2;
    footprintGroup.add(fpDisc, fpRing);

    // ---- 4. Bubble pop burst ring ----
    const popGroup = new THREE.Group();
    popGroup.name = 'BubblePop';
    popGroup.visible = false;

    const popRingMat = new THREE.MeshBasicMaterial({
      color: 0xb8ffff,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      fog: false,
    });
    const popRing = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.05, 8, 24), popRingMat);
    popRing.rotation.x = Math.PI / 2;
    popRing.renderOrder = 5;
    popGroup.add(popRing);

    const popDrops = [];
    const dropMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
    for (let i = 0; i < POP_DROP_COUNT; i++) {
      const dm = new THREE.Mesh(glintGeo, dropMat);
      dm.renderOrder = 5;
      popGroup.add(dm);
      popDrops.push(dm);
    }

    root.add(laneGroup, wandGroup, bubbleGroup, footprintGroup, popGroup);
    root.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = false;
        o.receiveShadow = false;
      }
    });
    scene.add(root);

    this.root = root;
    this._visuals = {
      laneGroup, outerGeo, outerMat, fillGeo, fillMat, railsGeo, railsMat, ripples, endRing, endRingMat,
      wandGroup, inflateMesh, inflateMat,
      bubbleGroup, bodyGroup, shellMat, coreMesh, coreMat, swirlGroup, trails,
      footprintGroup, fpRing, fpRingMat,
      popGroup, popRing, popRingMat, popDrops,
    };
  }

  _hideVisuals() {
    if (!this.root || !this._visuals) return;
    this.root.visible = false;
    this._visuals.laneGroup.visible = false;
    this._visuals.wandGroup.visible = false;
    this._visuals.bubbleGroup.visible = false;
    this._visuals.footprintGroup.visible = false;
    this._visuals.popGroup.visible = false;
    for (const r of this._visuals.ripples) r.visible = false;
  }

  _writeRibbon(geo, maxDist, halfWidth, yLift) {
    const arr = geo.attributes.position.array;
    const ox = this.origin.x;
    const oz = this.origin.z;
    const dx = this.dir.x;
    const dz = this.dir.z;
    const rx = this.right.x * halfWidth;
    const rz = this.right.z * halfWidth;
    const totalLen = Math.max(this.pathLen, 1e-4);

    for (let i = 0; i <= RIBBON_SEGS; i++) {
      const frac = i / RIBBON_SEGS;
      const s = maxDist * frac;
      const hIdx = clamp((s / totalLen) * RIBBON_SEGS, 0, RIBBON_SEGS);
      const i0 = Math.floor(hIdx);
      const i1 = Math.min(RIBBON_SEGS, i0 + 1);
      const gy = this._pathHeights[i0] + (this._pathHeights[i1] - this._pathHeights[i0]) * (hIdx - i0) + yLift;
      const cx = ox + dx * s;
      const cz = oz + dz * s;
      const v0 = i * 6;
      arr[v0] = cx - rx;
      arr[v0 + 1] = gy;
      arr[v0 + 2] = cz - rz;
      arr[v0 + 3] = cx + rx;
      arr[v0 + 4] = gy;
      arr[v0 + 5] = cz + rz;
    }
    geo.attributes.position.needsUpdate = true;
  }

  _rebuildLockedLaneGeometry() {
    const v = this._visuals;
    if (!v) return;
    const laneHalfW = BUBBLE_CONFIG.bubbleRadius + BUBBLE_CONFIG.playerHitRadius;
    this._writeRibbon(v.outerGeo, this.pathLen, laneHalfW, 0.052);

    // Dual crisp edge rails marking the exact sidestep boundary
    const arr = v.railsGeo.attributes.position.array;
    const ox = this.origin.x;
    const oz = this.origin.z;
    const dx = this.dir.x;
    const dz = this.dir.z;
    const railInner = laneHalfW - 0.10;
    const railOuter = laneHalfW + 0.02;
    const perRailFloats = (RIBBON_SEGS + 1) * 6;

    for (let rail = 0; rail < 2; rail++) {
      const sign = rail === 0 ? -1 : 1;
      const rInX = this.right.x * railInner * sign;
      const rInZ = this.right.z * railInner * sign;
      const rOutX = this.right.x * railOuter * sign;
      const rOutZ = this.right.z * railOuter * sign;
      const base = rail * perRailFloats;

      for (let i = 0; i <= RIBBON_SEGS; i++) {
        const s = (i / RIBBON_SEGS) * this.pathLen;
        const gy = this._pathHeights[i] + 0.068;
        const cx = ox + dx * s;
        const cz = oz + dz * s;
        const idx = base + i * 6;
        arr[idx] = cx + rInX;
        arr[idx + 1] = gy;
        arr[idx + 2] = cz + rInZ;
        arr[idx + 3] = cx + rOutX;
        arr[idx + 4] = gy;
        arr[idx + 5] = cz + rOutZ;
      }
    }
    v.railsGeo.attributes.position.needsUpdate = true;

    const endX = ox + dx * this.pathLen;
    const endZ = oz + dz * this.pathLen;
    const endY = this._pathHeights[RIBBON_SEGS] + 0.072;
    v.endRing.position.set(endX, endY, endZ);
  }

  _updateVisuals() {
    const v = this._visuals;
    if (!this.root || !v) return;

    const showTelegraph = this.phase === 'telegraph';
    const showActive = this.phase === 'active';
    const showPop = this.popT > 0;

    if (!showTelegraph && !showActive && !showPop) {
      this._hideVisuals();
      return;
    }

    this.root.visible = true;
    const t = this.animT;
    const laneHalfW = BUBBLE_CONFIG.bubbleRadius + BUBBLE_CONFIG.playerHitRadius;

    // Locked-path ground lane (vivid full-corridor telegraph from frame 1, subtle guide while bubble glides)
    v.laneGroup.visible = showTelegraph || showActive;
    if (showTelegraph) {
      const prog = clamp(1 - this.timer / BUBBLE_CONFIG.telegraphTime, 0, 1);
      const pulse = 0.5 + 0.5 * Math.sin(t * 18);
      this._writeRibbon(v.fillGeo, Math.max(this.pathLen * (0.35 + 0.65 * prog), 1.2), laneHalfW * 0.8, 0.06);
      v.outerMat.opacity = 0.42 + 0.1 * pulse;
      v.fillMat.opacity = 0.48 + 0.22 * prog;
      v.fillMat.color.setHex(prog > 0.7 && pulse > 0.45 ? 0xffe869 : 0x78fbff);
      v.railsMat.opacity = 0.88 + 0.12 * pulse;
      v.railsMat.color.setHex(pulse > 0.5 ? 0xffe45c : 0x8efcff);
      v.endRingMat.opacity = 0.65 + 0.3 * pulse;
      v.endRing.scale.setScalar(0.95 + 0.14 * pulse);

      for (let i = 0; i < RIPPLE_COUNT; i++) {
        const mesh = v.ripples[i];
        const frac = ((i + 0.45 + (t * 2.1) % 1) / RIPPLE_COUNT);
        if (frac > 0.98) { mesh.visible = false; continue; }
        const s = frac * this.pathLen;
        if (s < 0.7) { mesh.visible = false; continue; }
        const hIdx = clamp(frac * RIBBON_SEGS, 0, RIBBON_SEGS);
        const i0 = Math.floor(hIdx);
        const i1 = Math.min(RIBBON_SEGS, i0 + 1);
        const gy = this._pathHeights[i0] + (this._pathHeights[i1] - this._pathHeights[i0]) * (hIdx - i0) + 0.075;
        mesh.visible = true;
        mesh.position.set(this.origin.x + this.dir.x * s, gy, this.origin.z + this.dir.z * s);
        const sc = 0.95 + 0.3 * Math.sin(t * 10 - i * 0.9);
        mesh.scale.setScalar(sc);
        mesh.material.opacity = 0.78 * (1 - frac * 0.4);
      }
    } else if (showActive) {
      // Keep remaining forward locked path legible while the slow bubble travels down it
      v.outerMat.opacity = 0.16;
      v.fillMat.opacity = 0.12;
      v.fillMat.color.setHex(0x6cf6ff);
      v.railsMat.opacity = 0.44;
      v.railsMat.color.setHex(0x8efcff);
      v.endRingMat.opacity = 0.4;
      v.endRing.scale.setScalar(1);
      for (const r of v.ripples) r.visible = false;
    }

    // Wand hoop + inflating bubble at locked origin during telegraph
    v.wandGroup.visible = showTelegraph;
    if (showTelegraph) {
      const prog = clamp(1 - this.timer / BUBBLE_CONFIG.telegraphTime, 0, 1);
      const yaw = Math.atan2(this.dir.x, this.dir.z);
      v.wandGroup.position.set(this.origin.x, this.origin.y + 0.18, this.origin.z);
      v.wandGroup.rotation.set(0, yaw, Math.sin(t * 14) * 0.06);
      const rScale = BUBBLE_CONFIG.bubbleRadius * (0.45 + 0.65 * prog);
      const wobble = 1 + 0.07 * Math.sin(t * 20);
      v.inflateMesh.scale.set(rScale * wobble, rScale / wobble, rScale * wobble);
      v.inflateMat.opacity = 0.58 + 0.3 * prog;
    }

    // Active slow bright patrol bubble + ground shadow ring
    v.bubbleGroup.visible = showActive;
    v.footprintGroup.visible = showActive;
    if (showActive) {
      const bx = this.pos.x;
      const by = this.pos.y + Math.sin(t * 7.5) * 0.045;
      const bz = this.pos.z;
      const yaw = Math.atan2(this.dir.x, this.dir.z);
      v.bubbleGroup.position.set(bx, by, bz);
      v.bubbleGroup.rotation.set(0, yaw, 0);

      const r = BUBBLE_CONFIG.bubbleRadius * 1.14;
      const wx = 1 + 0.075 * Math.sin(t * 11.5);
      const wy = 1 - 0.075 * Math.sin(t * 11.5);
      const wz = 1 + 0.055 * Math.cos(t * 11.5);
      v.bodyGroup.scale.set(r * wx, r * wy, r * wz);

      v.swirlGroup.rotation.y = t * 4.2;
      v.swirlGroup.rotation.z = t * 2.7;
      const glowPulse = 0.5 + 0.5 * Math.sin(t * 13);
      v.coreMesh.scale.setScalar(0.88 + 0.18 * glowPulse);
      v.coreMat.color.setHex(glowPulse > 0.5 ? 0xfff699 : 0xd4ffff);
      v.shellMat.color.setHex(glowPulse > 0.5 ? 0x62f6ff : 0x8affff);

      for (let i = 0; i < TRAIL_COUNT; i++) {
        const tm = v.trails[i];
        const back = 0.42 + i * 0.34;
        if (this.travel < back * 0.5) {
          tm.visible = false;
          continue;
        }
        tm.visible = true;
        const sway = (i % 2 === 0 ? 1 : -1) * (0.48 + 0.12 * Math.sin(t * 9 + i * 2.1));
        const lift = 0.28 + i * 0.16 + Math.cos(t * 8 + i * 1.7) * 0.08;
        tm.position.set(sway, lift, -back * 0.45);
        tm.scale.setScalar(0.16 - i * 0.03);
      }

      const gy = this._groundAt(bx, bz) + 0.058;
      v.footprintGroup.position.set(bx, gy, bz);
      const fpScale = 0.94 + 0.1 * glowPulse;
      v.fpRing.scale.setScalar(fpScale);
      v.fpRingMat.opacity = 0.72 + 0.2 * glowPulse;
    }

    // Pop burst visual
    v.popGroup.visible = showPop;
    if (showPop) {
      const k = clamp(1 - this.popT / BUBBLE_CONFIG.popDuration, 0, 1);
      v.popGroup.position.copy(this.popPos);
      v.popRing.scale.setScalar(0.65 + k * 1.45);
      v.popRingMat.opacity = 0.9 * (1 - k);
      for (let i = 0; i < POP_DROP_COUNT; i++) {
        const a = (i / POP_DROP_COUNT) * Math.PI * 2 + 0.35;
        const rad = 0.25 + k * 0.95;
        const dm = v.popDrops[i];
        dm.position.set(Math.cos(a) * rad, Math.sin(k * Math.PI) * 0.28, Math.sin(a) * rad);
        dm.scale.setScalar(Math.max(0.001, 0.48 * (1 - k)));
      }
    }
  }
}
