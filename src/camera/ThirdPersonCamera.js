// Third-person orbit camera with collision pull-in, zoom, shake and a menu "orbit" mode.
import * as THREE from 'three';
import { clamp, damp } from '../core/rng.js';

// Over-the-head "boom" used when walls squeeze the camera (see _place).
const BOOM_START = 2.6;  // effective distance (m) below which the boom starts to rise
const BOOM_LIFT = 2.4;   // extra height (m) at full squeeze
const BOOM_AHEAD = 1.6;  // look-at point moves this far ahead of the player at full boom
const BOOM_DROP = 1.2;   // ... and this far down

const FOLLOW_XZ = 26, FOLLOW_Y = 9; // follow stiffness (1/s)

/**
 * Exact exponential follow of a target that moves linearly from p0 to p1 during dt. Plain damp()
 * treats the target as standing still, so its lag depends on dt and Patrick wobbles against the
 * camera whenever a frame is late. This keeps the lag at speed / lambda for any frame time.
 */
function follow(cur, p0, p1, lambda, dt) {
  if (dt <= 1e-6) return cur;
  const lag = (p1 - p0) / dt / lambda;
  return p1 - lag + (cur - p0 + lag) * Math.exp(-lambda * dt);
}

export class ThirdPersonCamera {
  constructor(camera, colliders, heightAt) {
    this.camera = camera;
    this.colliders = colliders;
    this.heightAt = heightAt;
    this.yaw = 0;          // camera sits at +Z of the target when yaw = 0
    this.pitch = 0.3;
    this.dist = 6.8; this.targetDist = 6.8;
    this.minDist = 3.2; this.maxDist = 11;
    this.effDist = 6.8;
    this.target = new THREE.Vector3();
    this._focus = new THREE.Vector3();
    this.trauma = 0;
    this.time = 0;
    this.sensitivity = 1;
    this.invertY = false;
    this.reducedShake = false;
    this._desired = new THREE.Vector3();
    this._look = new THREE.Vector3();
    this._pos = new THREE.Vector3();
    this._up = new THREE.Vector3();
    this.boom = 0;
    this.fovBase = 62; this.fovKick = 0; this.punchV = 0;
  }

  reset(focus, yaw = 0) {
    this.yaw = yaw; this.pitch = 0.3; this.targetDist = this.dist = this.effDist = 6.8; this.boom = 0;
    this.target.set(focus.x, focus.y + 1.55, focus.z);
    this._focus.copy(this.target);
    this.trauma = 0; this.punchV = 0;
  }

  /** Snap the lens in by `deg` and ease back out (final blows). */
  punch(deg) { if (!this.reducedShake) this.punchV = Math.max(this.punchV, deg); }

  addTrauma(x) {
    const mult = this.reducedShake ? 0.2 : 1;
    this.trauma = clamp(this.trauma + x * mult, 0, 1);
  }

  /** Forward/right vectors on the ground plane (for camera-relative movement). */
  get forward() { return { x: -Math.sin(this.yaw), z: -Math.cos(this.yaw) }; }
  get right() { return { x: Math.cos(this.yaw), z: -Math.sin(this.yaw) }; }

  /** Apply look input. Runs before the player moves, so movement follows this frame's view direction. */
  look(dt, input) {
    const s = 0.0023 * this.sensitivity;
    this.yaw -= input.lookX * s + (Number(input.down('KeyL')) - Number(input.down('KeyK'))) * dt * 2.4;
    this.pitch = clamp(this.pitch + input.lookY * s * (this.invertY ? -1 : 1), -0.35, 1.2);
    if (input.wheel) this.targetDist = clamp(this.targetDist + input.wheel * 0.8, this.minDist, this.maxDist);
  }

  /** `followDt` is the player's own frame time, so hit-stop and slow motion do not pull the camera ahead. */
  update(dt, focus, { speed = 0, devil = false, followDt = dt } = {}) {
    this.time += dt;
    this.dist = damp(this.dist, this.targetDist, 8, dt);
    // smooth follow (vertical smoothing hides jump jitter)
    const last = this._focus, fy = focus.y + 1.55;
    this.target.x = follow(this.target.x, last.x, focus.x, FOLLOW_XZ, followDt);
    this.target.z = follow(this.target.z, last.z, focus.z, FOLLOW_XZ, followDt);
    this.target.y = follow(this.target.y, last.y, fy, FOLLOW_Y, followDt);
    last.set(focus.x, fy, focus.z);
    this._place(dt);
    // fov kick when running / devil
    this.fovKick = damp(this.fovKick, clamp((speed - 4.5) / 4, 0, 1) * 6 + (devil ? 4 : 0), 4, dt);
    this.punchV = damp(this.punchV, 0, 2.6, dt);
    const fov = this.fovBase + this.fovKick - this.punchV;
    if (Math.abs(this.camera.fov - fov) > 0.002) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
  }

  _place(dt) {
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const off = this._desired.set(Math.sin(this.yaw) * cp, sp, Math.cos(this.yaw) * cp);
    const desiredPos = this._pos.copy(off).multiplyScalar(this.dist).add(this.target);
    // collision pull-in against camera-blocking prisms. The floor is small (0.35 m) so the camera
    // never ends up inside a wall when the player hugs one (AC-02 blackout).
    const t = this.colliders.segmentT(this.target, desiredPos, 0.35);
    const want = Math.max(0.35, this.dist * t - 0.2);
    // Pull in at once, ease back out slowly. A smoothed pull-in left the first frames after a fast
    // orbit inside the wall (AC-FINAL condition 1); easing out stays inside the free segment.
    this.effDist = want < this.effDist ? want : damp(this.effDist, want, 3.5, dt);
    const pos = this._pos.copy(off).multiplyScalar(this.effDist).add(this.target);
    // Boom: when a wall leaves little room behind the player, rise over the player's head and look
    // down and ahead, so the avatar and the open side of the scene stay in view (AC-FINAL cond. 1).
    // The lift is vertical from a free point and limited by the clearance above it, so it cannot
    // enter a prism either. It rises at once and settles back slowly.
    const squeeze = clamp((BOOM_START - this.effDist) / (BOOM_START - 0.35), 0, 1);
    this.boom = squeeze > this.boom ? squeeze : damp(this.boom, squeeze, 3.5, dt);
    if (this.boom > 0.001) {
      const lift = this.boom * BOOM_LIFT;
      const up = this._up.copy(pos); up.y += lift + 0.25;
      // tiny pad: the lift keeps the camera's footprint, so only overhangs (prisms with a raised yMin) can stop it
      const ut = this.colliders.segmentT(pos, up, 0.02);
      pos.y += Math.max(0, (lift + 0.25) * ut - 0.25);
    }
    const g = this.heightAt(pos.x, pos.z) + 0.45;
    if (pos.y < g) pos.y = g;
    // shake
    this.trauma = Math.max(0, this.trauma - dt * 1.6);
    const sh = this.trauma * this.trauma;
    const tt = this.time * 38;
    // positional shake shrinks near walls so it cannot push the camera into one (rotation shake stays)
    const room = clamp((this.effDist - 0.35) / 2, 0, 1);
    // (amplitude 0.3 m stays inside the 0.35 m clearance that segmentT keeps around the camera path)
    pos.x += sh * room * 0.3 * Math.sin(tt * 1.13);
    pos.y += sh * room * 0.3 * Math.sin(tt * 1.71 + 1.3);
    pos.z += sh * room * 0.3 * Math.sin(tt * 0.87 + 2.1);
    this.camera.position.copy(pos);
    // with the boom raised, aim ahead of and below the target so the player sits low in the frame
    this._look.set(
      this.target.x - Math.sin(this.yaw) * BOOM_AHEAD * this.boom,
      this.target.y - BOOM_DROP * this.boom,
      this.target.z - Math.cos(this.yaw) * BOOM_AHEAD * this.boom);
    this.camera.lookAt(this._look);
    this.camera.rotation.z += sh * 0.05 * Math.sin(tt * 1.37);
  }

  /** Cinematic orbit used behind the main menu. */
  orbit(dt, center, radius = 34, height = 12) {
    this.time += dt;
    const a = this.time * 0.06;
    this.camera.position.set(center.x + Math.sin(a) * radius, height + Math.sin(this.time * 0.2) * 1.5, center.z + Math.cos(a) * radius);
    this.camera.lookAt(center.x, 3.5, center.z);
    if (this.camera.fov !== this.fovBase) { this.camera.fov = this.fovBase; this.camera.updateProjectionMatrix(); }
  }
}
