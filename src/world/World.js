// Builds and switches between expanded Coral Row and The Dark maps + time-of-day presets,
// preserving persistent collision, terrain-height, sky.uDevil, navigation, and objective APIs.
import * as THREE from 'three';
import { Colliders } from './Colliders.js';
import { heightAt, buildTerrain, setTerrainState, MAP_RADIUS, ROAD, CROSS_ROAD } from './terrain.js';
import { buildShellHouse, buildBuoyHouse, buildUrchinHouse, buildTower, buildBarrelHouse, buildDiner, buildTiki } from './houses.js';
import { buildProps, buildStreetFurniture } from './props.js';
import { buildSky, buildGodRays, buildBubbles, getAtmospherePreset, FOG_COLOR } from './sky.js';
import {
  textTexture, buildCoralExpansion,
  CORAL_EXTRA_CORRIDORS, CORAL_EXTRA_LOTS, CORAL_OBJECTIVES,
} from './landmarks.js';
import {
  buildDarkMap,
  DARK_CORRIDORS, DARK_LOTS, DARK_OBJECTIVES,
} from './darkMap.js';
import {
  buildFrozenMap,
  FROZEN_CORRIDORS, FROZEN_LOTS, FROZEN_OBJECTIVES,
} from './frozenMap.js';
import { getDifficultyConfig } from '../game/Difficulty.js';
import { toonMat, applyCaustics, globalUniforms } from '../render/toon.js';
import { roadTexture } from '../render/textures.js';
import { RNG } from '../core/rng.js';

export const HOUSES = {
  urchin: { x: -20, z: -17, name: 'Urchin Dome (home)' },
  buoy: { x: 0, z: -17, name: 'Buoy Lighthouse' },
  shell: { x: 20, z: -17, name: 'Conch Shell House' },
};
export const PLAYER_START = { x: 0, z: 7, yaw: Math.PI };
export const MAPS = Object.freeze(['coral', 'dark', 'frozen']);
export const TIMES = Object.freeze(['morning', 'afternoon', 'dusk', 'night']);

function normalizeMap(map, fallback = 'coral') {
  if (map == null || map === '') return fallback;
  const s = String(map).toLowerCase();
  if (s === 'dark' || s === 'thedark' || s === 'the-dark' || s === 'the_dark') return 'dark';
  if (s === 'frozen' || s === 'christmas' || s === 'frozen-night' || s === 'the_frozen_night') return 'frozen';
  if (s === 'coral' || s === 'coralrow' || s === 'coral-row' || s === 'coral_row') return 'coral';
  return fallback;
}

function defaultTimeForMap(map) {
  return (map === 'dark' || map === 'frozen') ? 'night' : 'afternoon';
}

function normalizeTime(time, map) {
  if (time == null || time === '' || time === 'default') return defaultTimeForMap(map);
  const s = String(time).toLowerCase();
  return TIMES.includes(s) ? s : defaultTimeForMap(map);
}

function safeRoadTexture() {
  if (typeof document === 'undefined') {
    const dt = new THREE.DataTexture(new Uint8Array([152, 148, 171, 255]), 1, 1);
    dt.needsUpdate = true;
    return dt;
  }
  return roadTexture();
}

function segDistXZ(px, pz, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz;
  let t = l2 > 1e-6 ? ((px - ax) * vx + (pz - az) * vz) / l2 : 0;
  if (t < 0) t = 0; else if (t > 1) t = 1;
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
}

const _back = new THREE.Vector3(), _right = new THREE.Vector3(), _up = new THREE.Vector3(), _focus = new THREE.Vector3();

export class World {
  constructor(scene) {
    this.scene = scene;
    this.rng = new RNG(2026);
    this.colliders = new Colliders(heightAt);
    this.colliders.setBoundary(0, 0, MAP_RADIUS);
    this.heightAt = heightAt;
    this.map = 'coral';
    this.time = 'afternoon';
    this.difficulty = 'normal';
    this.mapName = 'Coral Row';
    this.objectives = CORAL_OBJECTIVES.map((o) => ({ ...o }));
    this.navPoints = [];
    this.animated = [];
    this.snowfall = null;
    this._mapCache = new Map();
    this._activeColliderMap = null;
    this._built = false;
  }

  build() {
    if (this._built) {
      this.configure(this.map, this.time);
      return this;
    }
    const scene = this.scene;
    scene.fog = new THREE.Fog(FOG_COLOR, 34, 210);
    scene.background = new THREE.Color(FOG_COLOR);

    // ---- persistent scene lights (constant light count prevents shader recompilations on swap) ----
    this.hemi = new THREE.HemisphereLight(0xc9f3ff, 0xe0c48a, 1.1);
    scene.add(this.hemi);

    const sun = new THREE.DirectionalLight(0xfff2da, 1.95);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const S = 38;
    Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 150 });
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
    scene.add(sun); scene.add(sun.target);
    this.sun = sun;
    this.sunOffset = new THREE.Vector3(26, 55, 22);

    this.fill = new THREE.DirectionalLight(0x8be4ff, 0.18);
    this.fill.castShadow = false;
    this.fill.position.set(-26, 18, -20);
    scene.add(this.fill);

    // ---- persistent sky & atmosphere ----
    this.sky = buildSky(scene);
    this.godRays = buildGodRays(scene);
    this.bubbles = buildBubbles(scene);

    this._built = true;
    this.configure(this.map, this.time);
    return this;
  }

  configure(map, time, difficulty = this.difficulty) {
    if (map && typeof map === 'object') {
      difficulty = map.difficulty ?? difficulty;
      time = map.time;
      map = map.map;
    }
    const nextMap = normalizeMap(map, this.map || 'coral');
    const nextTime = normalizeTime(time, nextMap);

    this.map = nextMap;
    this.time = nextTime;
    this.difficulty = getDifficultyConfig(difficulty).id;
    this.mapName = nextMap === 'dark' ? 'The Dark' : nextMap === 'frozen' ? 'The Frozen Night' : 'Coral Row';

    if (!this._built) {
      return this.build();
    }

    const entry = this._getOrBuildMap(nextMap);

    // Activate terrain height function state for the selected map
    setTerrainState(nextMap, entry.flatZones, entry.roadCorridors);

    // Toggle map root visibility (cached in scene so GPU resources stay owned and swap in 0 ms)
    for (const [id, cached] of this._mapCache) {
      cached.group.visible = (id === nextMap);
    }

    // Swap colliders in place on the shared Colliders instance
    this._syncColliders(nextMap, entry.colliders);

    // Compute and cache nav points on first activation after colliders & terrain are synced
    if (!entry.navPoints) {
      entry.navPoints = this._computeNavPoints();
    }

    this.terrain = entry.terrain;
    this.navPoints = entry.navPoints;
    this.objectives = entry.objectives.map((o) => ({ x: o.x, z: o.z, name: o.name }));
    this.animated = entry.animated;
    this.snowfall = entry.snowfall || null;
    this.urchinHouse = entry.heroRefs.urchin;
    this.buoyHouse = entry.heroRefs.buoy;
    this.shellHouse = entry.heroRefs.shell;
    this.bubbles.setVents(entry.vents);

    this._applyAtmosphere(nextMap, nextTime, entry);
    return this;
  }

  _syncColliders(mapId, list) {
    if (this._activeColliderMap === mapId && this.colliders.list.length === list.length) return;
    this.colliders.list.length = 0;
    this.colliders.grid.clear();
    this.colliders.setBoundary(0, 0, MAP_RADIUS);
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      this.colliders.list.push(c);
      this.colliders._insert(c);
    }
    this._activeColliderMap = mapId;
  }

  _getOrBuildMap(mapId) {
    if (this._mapCache.has(mapId)) return this._mapCache.get(mapId);
    const entry = mapId === 'dark'
      ? this._buildDarkEntry()
      : mapId === 'frozen'
        ? this._buildFrozenEntry()
        : this._buildCoralEntry();
    this.scene.add(entry.group);
    this._mapCache.set(mapId, entry);
    return entry;
  }

  _buildCoralEntry() {
    const group = new THREE.Group();
    group.name = 'CoralRowMap';
    const c = new Colliders(heightAt);
    c.setBoundary(0, 0, MAP_RADIUS);
    const rng = new RNG(2026);
    const animated = [];
    const lampMaterials = [];

    const coreLots = [
      { x: HOUSES.urchin.x, z: HOUSES.urchin.z, r: 9 },
      { x: HOUSES.buoy.x, z: HOUSES.buoy.z, r: 8 },
      { x: HOUSES.shell.x, z: HOUSES.shell.z, r: 9 },
      { x: 0, z: 7, r: 8 },
      { x: 6, z: 22, r: 8 }, { x: -22, z: 21, r: 5 }, { x: -8, z: 25, r: 5 },
      { x: 25, z: 22, r: 5 }, { x: 41, z: 21, r: 5 },
      { x: -57, z: -15, r: 5 }, { x: -57, z: 16, r: 5 }, { x: 50, z: -14, r: 6 }, { x: 30, z: 33, r: 7 },
    ];
    const zones = [...coreLots, ...CORAL_EXTRA_LOTS];
    const corridors = [...CORAL_EXTRA_CORRIDORS];
    setTerrainState('coral', zones, corridors);

    const terrain = buildTerrain('coral');
    group.add(terrain);

    // ---- primary roads ----
    const roadMat = (len, y) => {
      const t = safeRoadTexture().clone();
      t.needsUpdate = true;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(1, len / 9);
      const m = toonMat(0xffffff, { map: t, unique: true, steps: 4 });
      m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2 + Math.round((0.03 - y) * 1000) * 2; // crossing roads are a few mm apart: push the lower one back
      return applyCaustics(m, 0.18);
    };
    const mainX0 = -78, mainX1 = 58, mainLen = mainX1 - mainX0;
    const main = new THREE.Mesh(new THREE.PlaneGeometry(ROAD.halfWidth * 2, mainLen), roadMat(mainLen, 0.03));
    main.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
    main.position.set((mainX0 + mainX1) / 2, 0.03, ROAD.z);
    main.receiveShadow = true;
    group.add(main);

    const crossZ0 = -82, crossZ1 = 82, crossLen = crossZ1 - crossZ0;
    const cross = new THREE.Mesh(new THREE.PlaneGeometry(CROSS_ROAD.halfWidth * 2, crossLen), roadMat(crossLen, 0.02));
    cross.rotation.x = -Math.PI / 2;
    cross.position.set(CROSS_ROAD.x, 0.02, (crossZ0 + crossZ1) / 2);
    cross.receiveShadow = true;
    group.add(cross);

    // ---- hero houses (front faces +Z, towards the road) ----
    const urchinHouse = buildUrchinHouse(c, HOUSES.urchin.x, HOUSES.urchin.z, 0);
    const buoyHouse = buildBuoyHouse(c, HOUSES.buoy.x, HOUSES.buoy.z, 0);
    const shellHouse = buildShellHouse(c, HOUSES.shell.x, HOUSES.shell.z, 0);
    group.add(urchinHouse, buoyHouse, shellHouse);

    // ---- core buildings (south side and mid-ring) ----
    const diner = buildDiner(c, 6, 22, Math.PI, textTexture(['BARNACLE BURGERS'], { w: 1024, h: 256, bg: '#d8443a', border: '#ffe9a8' }));
    group.add(diner);
    group.add(buildTower(c, -22, 21, Math.PI, { color: 0x9fb4c2, band: 0x6f8695, height: 9 }));
    group.add(buildBarrelHouse(c, -8, 25, Math.PI, { wood: 0xb07a45, roof: 0x4a8fc4 }));
    group.add(buildTiki(c, 25, 22, Math.PI));
    group.add(buildTower(c, 41, 21, Math.PI, { color: 0xf0a8c8, band: 0xb0607e, height: 7, radius: 2.1 }));
    group.add(buildBarrelHouse(c, -57, -15, Math.PI / 2, { wood: 0x9a6a3c, roof: 0x7a5ab0 }));
    group.add(buildTower(c, -57, 16, Math.PI / 2, { color: 0xb4e0a8, band: 0x5e9a60, height: 11, radius: 2.6 }));
    group.add(buildTiki(c, 50, -14, -Math.PI / 2));

    buildStreetFurniture(group, c, {
      signTex: textTexture(['CORAL ROW'], { w: 512, h: 128, bg: '#2f8f4e' }),
      busTex: textTexture(['BUS'], { w: 256, h: 256, bg: '#3a6ea5', circle: true }),
    });

    const avoid = (x, z, margin) => {
      if (Math.abs(z - ROAD.z) < ROAD.halfWidth + 2.2 + margin) return true;
      if (Math.abs(x - CROSS_ROAD.x) < CROSS_ROAD.halfWidth + 2.0 + margin) return true;
      for (const rc of corridors) {
        if (segDistXZ(x, z, rc.ax, rc.az, rc.bx, rc.bz) < rc.halfWidth + 2.0 + margin) return true;
      }
      for (const f of zones) if (Math.hypot(x - f.x, z - f.z) < f.r + margin) return true;
      if (Math.hypot(x - PLAYER_START.x, z - PLAYER_START.z) < 7.5 + margin) return true;
      return c.blocked(x, z, margin);
    };

    // Build expanded outer districts & landmarks first so natural props avoid them cleanly
    buildCoralExpansion({ parent: group, colliders: c, heightAt, roadMat, avoid, animated, lampMaterials });
    buildProps(group, c, heightAt, rng, { avoid });

    const ventRng = new RNG(8);
    const vents = [];
    for (let i = 0; i < 8; i++) {
      const a = ventRng.float(0, 6.28), d = ventRng.float(22, 82);
      vents.push({ x: Math.cos(a) * d, z: Math.sin(a) * d });
    }

    return {
      group,
      terrain,
      colliders: [...c.list],
      flatZones: zones,
      roadCorridors: corridors,
      navPoints: null,
      objectives: CORAL_OBJECTIVES,
      animated,
      lampMaterials,
      vents,
      heroRefs: { urchin: urchinHouse, buoy: buoyHouse, shell: shellHouse },
    };
  }

  _buildDarkEntry() {
    const c = new Colliders(heightAt);
    c.setBoundary(0, 0, MAP_RADIUS);
    const zones = [...DARK_LOTS];
    const corridors = [...DARK_CORRIDORS];
    setTerrainState('dark', zones, corridors);

    const built = buildDarkMap({ colliders: c, heightAt, playerStart: PLAYER_START });
    return {
      group: built.group,
      terrain: built.terrain,
      colliders: [...c.list],
      flatZones: zones,
      roadCorridors: corridors,
      navPoints: null,
      objectives: DARK_OBJECTIVES,
      animated: built.animated,
      lampMaterials: built.lampMaterials,
      vents: built.vents,
      heroRefs: built.heroRefs,
      snowfall: null,
    };
  }

  _buildFrozenEntry() {
    const c = new Colliders(heightAt);
    c.setBoundary(0, 0, MAP_RADIUS);
    const zones = [...FROZEN_LOTS];
    const corridors = [...FROZEN_CORRIDORS];
    setTerrainState('frozen', zones, corridors);

    const built = buildFrozenMap({ colliders: c, heightAt, playerStart: PLAYER_START });
    return {
      group: built.group,
      terrain: built.terrain,
      colliders: [...c.list],
      flatZones: zones,
      roadCorridors: corridors,
      navPoints: null,
      objectives: built.objectives || FROZEN_OBJECTIVES,
      animated: built.animated,
      lampMaterials: built.lampMaterials,
      vents: built.vents,
      heroRefs: built.heroRefs,
      snowfall: built.snowfall || null,
    };
  }

  _applyAtmosphere(map, time, entry) {
    const p = getAtmospherePreset(map, time);
    const diff = getDifficultyConfig(this.difficulty);
    const scene = this.scene;

    const fNear = p.fogNear * diff.fogNearMult;
    const fFar = p.fogFar * diff.fogFarMult;
    if (!scene.fog) scene.fog = new THREE.Fog(p.fogColor, fNear, fFar);
    else {
      scene.fog.color.set(p.fogColor);
      scene.fog.near = fNear;
      scene.fog.far = fFar;
    }
    if (!scene.background || !scene.background.isColor) scene.background = new THREE.Color(p.fogColor);
    else scene.background.set(p.fogColor);

    this.hemi.color.set(p.hemiSky);
    this.hemi.groundColor.set(p.hemiGround);
    this.hemi.intensity = p.hemiIntensity * diff.lightMult;

    this.sun.color.set(p.sunColor);
    this.sun.intensity = p.sunIntensity * diff.lightMult;
    this.sunOffset.set(p.sunOffset[0], p.sunOffset[1], p.sunOffset[2]);

    this.fill.color.set(p.fillColor);
    this.fill.intensity = p.fillIntensity;
    this.fill.position.set(p.fillOffset[0], p.fillOffset[1], p.fillOffset[2]);

    const u = this.sky.material.uniforms;
    u.uTop.value.set(p.skyTop);
    u.uMid.value.set(p.skyMid);
    u.uHorizon.value.set(p.skyHorizon);
    u.uSunGlow.value.set(p.sunGlow[0], p.sunGlow[1], p.sunGlow[2]);
    u.uSunDir.value.copy(this.sunOffset).normalize();
    u.uSurfaceAlpha.value = p.surfaceAlpha;
    u.uStars.value = p.stars;
    u.uAbyss.value = p.abyss;

    globalUniforms.uCausticStrength.value = p.caustics;
    this.godRays.setStyle({ color: p.rayColor, opacity: p.rayOpacity });
    this.bubbles.setStyle({ color: p.bubbleColor, opacity: p.bubbleOpacity });

    const glowFactor = Math.max(0, Math.min(1, (p.lampGlow - 0.35) / 0.8));
    for (const lm of entry.lampMaterials) {
      lm.mat.emissiveIntensity = lm.base + (lm.night - lm.base) * glowFactor;
    }
  }

  _computeNavPoints() {
    const pts = [];
    const lim = MAP_RADIUS - 6; // 90 m (covers edge-spawn band r >= MAP_RADIUS - 18 = 78 m)
    const step = 3.6;
    for (let x = -lim; x <= lim; x += step) {
      for (let z = -lim; z <= lim; z += step) {
        if (Math.hypot(x, z) > lim) continue;
        if (heightAt(x, z) > 1.6) continue;
        if (this.colliders.blocked(x, z, 1.1)) continue;
        pts.push(new THREE.Vector2(x, z));
      }
    }
    return pts;
  }

  buildNavPoints() {
    const pts = this._computeNavPoints();
    this.navPoints = pts;
    const entry = this._mapCache.get(this.map);
    if (entry) entry.navPoints = pts;
    return pts;
  }

  /** Random reachable-ish nav point within [minD, maxD] of (x,z) with a clear straight line. */
  randomNavTarget(x, z, minD = 6, maxD = 24, rng = Math.random) {
    if (!this.navPoints.length) return null;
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
    const texel = (sc.right - sc.left) / sun.shadow.mapSize.x;
    // Snap along the shadow map's own axes; a world-aligned grid does not match them and the edges crawl.
    _back.copy(this.sunOffset).normalize();
    _right.crossVectors(sc.up, _back).normalize();
    _up.crossVectors(_back, _right);
    _focus.set(focus?.x ?? 0, 0, focus?.z ?? 0);
    const r = _focus.dot(_right), u = _focus.dot(_up);
    _focus.addScaledVector(_right, Math.round(r / texel) * texel - r).addScaledVector(_up, Math.round(u / texel) * texel - u);
    sun.position.copy(_focus).add(this.sunOffset);
    sun.target.position.copy(_focus);

    if (camera?.position) this.sky.position.copy(camera.position);
    if (camera) this.godRays.update(t, camera);
    if (focus) this.bubbles.update(dt, t, focus);
    if (this.snowfall && focus) this.snowfall.update(dt, t, focus);

    const lamp = this.buoyHouse?.userData?.spinner;
    if (lamp) lamp.rotation.y = t * 0.6;

    for (let i = 0; i < this.animated.length; i++) {
      const a = this.animated[i];
      if (a.type === 'spin') {
        a.obj.rotation[a.axis] = t * a.speed;
      } else if (a.type === 'bob') {
        a.obj.position.y = a.baseY + Math.sin(t * a.speed) * a.amp;
        if (a.spinY) a.obj.rotation.y = t * a.spinY;
      } else if (a.type === 'blink') {
        const mat = a.mat || a.obj?.material;
        if (mat && 'emissiveIntensity' in mat) {
          const pulse = 0.5 + 0.5 * Math.sin(t * (a.speed || 3) + (a.phase || 0));
          mat.emissiveIntensity = (a.min ?? 0.35) + ((a.max ?? 1.4) - (a.min ?? 0.35)) * pulse;
        }
      }
    }
  }
}
