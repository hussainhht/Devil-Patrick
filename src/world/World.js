// Builds the whole Coral Row neighbourhood (original designs) and owns static collision + navigation data.
import * as THREE from 'three';
import { Colliders } from './Colliders.js';
import { heightAt, buildTerrain, flatZones, MAP_RADIUS, ROAD, CROSS_ROAD } from './terrain.js';
import { buildShellHouse, buildBuoyHouse, buildUrchinHouse, buildTower, buildBarrelHouse, buildDiner, buildTiki } from './houses.js';
import { buildProps, buildStreetFurniture } from './props.js';
import { buildSky, buildGodRays, buildBubbles, FOG_COLOR } from './sky.js';
import { toonMat, applyCaustics } from '../render/toon.js';
import { roadTexture } from '../render/textures.js';
import { RNG } from '../core/rng.js';

export const HOUSES = {
  urchin: { x: -20, z: -17, name: 'Urchin Dome (home)' },
  buoy: { x: 0, z: -17, name: 'Buoy Lighthouse' },
  shell: { x: 20, z: -17, name: 'Conch Shell House' },
};
export const PLAYER_START = { x: 0, z: 7, yaw: Math.PI };

function textTexture(lines, { w = 512, h = 128, bg = '#2f8f4e', fg = '#fff', border = '#f3f3f3', font = 'Luckiest Guy', circle = false } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (circle) { g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 6, 0, Math.PI * 2); g.fillStyle = bg; g.fill(); g.lineWidth = 10; g.strokeStyle = border; g.stroke(); }
  else { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.lineWidth = 12; g.strokeStyle = border; g.strokeRect(6, 6, w - 12, h - 12); }
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = Math.floor((h * 0.62) / lines.length);
  g.font = `${size}px "${font}", Impact, sans-serif`;
  // shrink the font until the widest line fits inside the border (AC-02 condition 3)
  const maxW = (circle ? 0.72 : 0.86) * w;
  const widest = Math.max(...lines.map((l) => g.measureText(l).width));
  if (widest > maxW) { size = Math.floor(size * maxW / widest); g.font = `${size}px "${font}", Impact, sans-serif`; }
  lines.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * size * 1.05 + size * 0.06));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.userData.textFit = { lines, maxW, widest: Math.max(...lines.map((l) => g.measureText(l).width)) }; // checked by e2e
  return t;
}

export class World {
  constructor(scene) {
    this.scene = scene;
    this.rng = new RNG(2026);
    this.colliders = new Colliders(heightAt);
    this.colliders.setBoundary(0, 0, MAP_RADIUS);
    this.heightAt = heightAt;
    this.animated = [];
  }

  build() {
    const scene = this.scene;
    scene.fog = new THREE.Fog(FOG_COLOR, 28, 165);
    scene.background = new THREE.Color(FOG_COLOR);

    // ---- lights ----
    this.hemi = new THREE.HemisphereLight(0xc9f3ff, 0xe0c48a, 1.1);
    scene.add(this.hemi);
    const sun = new THREE.DirectionalLight(0xfff2da, 1.95);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const S = 34;
    Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 140 });
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
    scene.add(sun); scene.add(sun.target);
    this.sun = sun;
    this.sunOffset = new THREE.Vector3(26, 55, 22);

    // ---- lots (flat zones must exist before terrain) ----
    const lots = [[HOUSES.urchin, 9], [HOUSES.buoy, 8], [HOUSES.shell, 9],
      [{ x: 6, z: 22 }, 8], [{ x: -22, z: 21 }, 5], [{ x: -8, z: 25 }, 5], [{ x: 25, z: 22 }, 5], [{ x: 41, z: 21 }, 5],
      [{ x: -57, z: -15 }, 5], [{ x: -57, z: 16 }, 5], [{ x: 50, z: -14 }, 6], [{ x: 30, z: 33 }, 7]];
    flatZones.length = 0; // CR-015: module-level list; a rebuilt world must not inherit stale zones
    for (const [p, r] of lots) flatZones.push({ x: p.x, z: p.z, r });

    this.terrain = buildTerrain();
    scene.add(this.terrain);

    // ---- roads ----
    const roadMat = (len) => {
      const t = roadTexture().clone(); t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, len / 9);
      const m = toonMat(0xffffff, { map: t, unique: true, steps: 4 });
      m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2;
      return applyCaustics(m, 0.18);
    };
    const mainLen = ROAD.xMax - ROAD.xMin;
    const main = new THREE.Mesh(new THREE.PlaneGeometry(ROAD.halfWidth * 2, mainLen), roadMat(mainLen));
    main.rotation.set(-Math.PI / 2, 0, Math.PI / 2); main.position.set(0, 0.03, ROAD.z); main.receiveShadow = true;
    scene.add(main);
    const crossLen = CROSS_ROAD.zMax - CROSS_ROAD.zMin;
    const cross = new THREE.Mesh(new THREE.PlaneGeometry(CROSS_ROAD.halfWidth * 2, crossLen), roadMat(crossLen));
    cross.rotation.x = -Math.PI / 2; cross.position.set(CROSS_ROAD.x, 0.02, 0); cross.receiveShadow = true;
    scene.add(cross);

    // ---- hero houses (front faces +Z, towards the road) ----
    const c = this.colliders;
    this.urchinHouse = buildUrchinHouse(c, HOUSES.urchin.x, HOUSES.urchin.z, 0);
    this.buoyHouse = buildBuoyHouse(c, HOUSES.buoy.x, HOUSES.buoy.z, 0);
    this.shellHouse = buildShellHouse(c, HOUSES.shell.x, HOUSES.shell.z, 0);
    scene.add(this.urchinHouse, this.buoyHouse, this.shellHouse);

    // ---- other buildings (south side and edges) ----
    const diner = buildDiner(c, 6, 22, Math.PI, textTexture(['BARNACLE BURGERS'], { w: 1024, h: 256, bg: '#d8443a', border: '#ffe9a8' }));
    scene.add(diner);
    scene.add(buildTower(c, -22, 21, Math.PI, { color: 0x9fb4c2, band: 0x6f8695, height: 9 }));
    scene.add(buildBarrelHouse(c, -8, 25, Math.PI, { wood: 0xb07a45, roof: 0x4a8fc4 }));
    scene.add(buildTiki(c, 25, 22, Math.PI));
    scene.add(buildTower(c, 41, 21, Math.PI, { color: 0xf0a8c8, band: 0xb0607e, height: 7, radius: 2.1 }));
    scene.add(buildBarrelHouse(c, -57, -15, Math.PI / 2, { wood: 0x9a6a3c, roof: 0x7a5ab0 }));
    scene.add(buildTower(c, -57, 16, Math.PI / 2, { color: 0xb4e0a8, band: 0x5e9a60, height: 11, radius: 2.6 }));
    scene.add(buildTiki(c, 50, -14, -Math.PI / 2));

    buildStreetFurniture(scene, c, {
      signTex: textTexture(['CORAL ROW'], { w: 512, h: 128, bg: '#2f8f4e' }),
      busTex: textTexture(['BUS'], { w: 256, h: 256, bg: '#3a6ea5', circle: true }),
    });

    // ---- natural props (avoid roads, lots, colliders, spawn) ----
    const avoid = (x, z, margin) => {
      if (Math.abs(z - ROAD.z) < ROAD.halfWidth + 2 + margin) return true;
      if (Math.abs(x - CROSS_ROAD.x) < CROSS_ROAD.halfWidth + 2 + margin) return true;
      for (const f of flatZones) if (Math.hypot(x - f.x, z - f.z) < f.r + margin) return true;
      if (Math.hypot(x - PLAYER_START.x, z - PLAYER_START.z) < 6) return true;
      return c.blocked(x, z, margin);
    };
    buildProps(scene, c, heightAt, this.rng, { avoid });

    // ---- sky & atmosphere ----
    this.sky = buildSky(scene);
    this.godRays = buildGodRays(scene);
    this.bubbles = buildBubbles(scene);

    this.buildNavPoints();
    return this;
  }

  buildNavPoints() {
    const pts = [];
    for (let x = -66; x <= 66; x += 3.2) {
      for (let z = -66; z <= 66; z += 3.2) {
        if (Math.hypot(x, z) > MAP_RADIUS - 6) continue;
        if (heightAt(x, z) > 1.4) continue;
        if (this.colliders.blocked(x, z, 1.1)) continue;
        pts.push(new THREE.Vector2(x, z));
      }
    }
    this.navPoints = pts;
  }

  /** Random reachable-ish nav point within [minD, maxD] of (x,z) with a clear straight line. */
  randomNavTarget(x, z, minD = 6, maxD = 24, rng = Math.random) {
    const a = new THREE.Vector3(x, 1, z), b = new THREE.Vector3();
    for (let i = 0; i < 24; i++) {
      const p = this.navPoints[Math.floor(rng() * this.navPoints.length)];
      const d = Math.hypot(p.x - x, p.y - z);
      if (d < minD || d > maxD) continue;
      b.set(p.x, 1, p.y);
      if (this.colliders.segmentT(a, b, 0.6) < 1) continue;
      return p.clone();
    }
    return null;
  }

  update(dt, t, focus, camera) {
    // shadow camera follows the focus, snapped to texels to avoid shimmering
    const sun = this.sun;
    const sc = sun.shadow.camera;
    const texel = (sc.right - sc.left) / sun.shadow.mapSize.x; // CR-016: derived, not hard-coded
    const fx = Math.round(focus.x / texel) * texel, fz = Math.round(focus.z / texel) * texel;
    sun.position.set(fx + this.sunOffset.x, this.sunOffset.y, fz + this.sunOffset.z);
    sun.target.position.set(fx, 0, fz);
    this.sky.position.copy(camera.position);
    this.godRays.update(t, camera);
    this.bubbles.update(dt, t, focus);
    const lamp = this.buoyHouse.userData.spinner;
    if (lamp) lamp.rotation.y = t * 0.6;
  }
}
