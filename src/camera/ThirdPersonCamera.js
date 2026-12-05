// Third-person orbit camera with collision pull-in, zoom, shake and a menu "orbit" mode.
import * as THREE from 'three';
import { clamp, damp } from '../core/rng.js';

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
    this.trauma = 0;
    this.time = 0;
    this.sensitivity = 1;
    this.invertY = false;
    this._desired = new THREE.Vector3();
    this._look = new THREE.Vector3();
    this._pos = new THREE.Vector3();
    this.fovBase = 62; this.fovKick = 0;
  }

  reset(focus, yaw = 0) {
    this.yaw = yaw; this.pitch = 0.3; this.targetDist = this.dist = this.effDist = 6.8;
    this.target.set(focus.x, focus.y + 1.55, focus.z);
    this.trauma = 0;
  }

  addTrauma(x) { this.trauma = clamp(this.trauma + x, 0, 1); }

  /** Forward/right vectors on the ground plane (for camera-relative movement). */
  get forward() { return { x: -Math.sin(this.yaw), z: -Math.cos(this.yaw) }; }
  get right() { return { x: Math.cos(this.yaw), z: -Math.sin(this.yaw) }; }

  update(dt, input, focus, { speed = 0, devil = false } = {}) {
    this.time += dt;
    if (input) {
      const s = 0.0023 * this.sensitivity;
      this.yaw -= input.mouseDX * s;
      this.pitch = clamp(this.pitch + input.mouseDY * s * (this.invertY ? -1 : 1), -0.35, 1.2);
      if (input.wheel) this.targetDist = clamp(this.targetDist + input.wheel * 0.8, this.minDist, this.maxDist);
    }
    this.dist = damp(this.dist, this.targetDist, 8, dt);
    // smooth follow (vertical smoothing hides jump jitter)
    this.target.x = damp(this.target.x, focus.x, 22, dt);
    this.target.z = damp(this.target.z, focus.z, 22, dt);
    this.target.y = damp(this.target.y, focus.y + 1.55, 9, dt);
    this._place(dt);
    // fov kick when running / devil
    this.fovKick = damp(this.fovKick, clamp((speed - 4.5) / 4, 0, 1) * 6 + (devil ? 4 : 0), 4, dt);
    const fov = this.fovBase + this.fovKick;
    if (Math.abs(this.camera.fov - fov) > 0.05) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
  }

  _place(dt) {
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const off = this._desired.set(Math.sin(this.yaw) * cp, sp, Math.cos(this.yaw) * cp);
    const desiredPos = this._pos.copy(off).multiplyScalar(this.dist).add(this.target);
    // collision pull-in against camera-blocking prisms. The floor is small (0.35 m) so the camera
    // never ends up inside a wall when the player hugs one (AC-02 blackout); Game hides the player
    // model when the camera is this close.
    const t = this.colliders.segmentT(this.target, desiredPos, 0.35);
    const want = Math.max(0.35, this.dist * t - 0.2);
    // snap in fast, ease out slowly
    this.effDist = want < this.effDist ? damp(this.effDist, want, 30, dt) : damp(this.effDist, want, 3.5, dt);
    const pos = this._pos.copy(off).multiplyScalar(this.effDist).add(this.target);
    // when squeezed against a wall, rise a little so the view looks down over the player
    if (this.effDist < 1.6) pos.y += (1.6 - this.effDist) * 0.35;
    const g = this.heightAt(pos.x, pos.z) + 0.45;
    if (pos.y < g) pos.y = g;
    // shake
    this.trauma = Math.max(0, this.trauma - dt * 1.6);
    const sh = this.trauma * this.trauma;
    const tt = this.time * 38;
    pos.x += sh * 0.45 * Math.sin(tt * 1.13);
    pos.y += sh * 0.35 * Math.sin(tt * 1.71 + 1.3);
    pos.z += sh * 0.45 * Math.sin(tt * 0.87 + 2.1);
    this.camera.position.copy(pos);
    this._look.copy(this.target);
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
