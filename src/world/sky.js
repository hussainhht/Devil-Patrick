// Sky dome (water surface seen from below), time-of-day & map atmosphere presets, god rays, and rising bubbles.
import * as THREE from 'three';
import { skySurfaceTexture, rayTexture, bubbleTexture } from '../render/textures.js';
import { globalUniforms } from '../render/toon.js';
import { RNG } from '../core/rng.js';

export const FOG_COLOR = 0x4fb9dc;

export const ATMOSPHERE_PRESETS = {
  coral: {
    morning: {
      fogColor: 0x64c6d6, fogNear: 34, fogFar: 205,
      skyTop: 0x2686c7, skyMid: 0x5dc4d8, skyHorizon: 0x82d4cc,
      sunGlow: [0.38, 0.27, 0.20], surfaceAlpha: 0.56, stars: 0.0, abyss: 0.0,
      hemiSky: 0xdffaff, hemiGround: 0xf0c9a4, hemiIntensity: 1.08,
      sunColor: 0xffe0c2, sunIntensity: 1.78, sunOffset: [44, 35, 16],
      fillColor: 0x7ee6ff, fillIntensity: 0.22, fillOffset: [-28, 18, -22],
      caustics: 0.36,
      rayColor: 0xfff0d6, rayOpacity: 0.18,
      bubbleColor: 0xffffff, bubbleOpacity: 0.85,
      lampGlow: 0.45,
    },
    afternoon: {
      fogColor: FOG_COLOR, fogNear: 34, fogFar: 210,
      skyTop: 0x1f8fd6, skyMid: 0x46b3e6, skyHorizon: FOG_COLOR,
      sunGlow: [0.25, 0.30, 0.25], surfaceAlpha: 0.60, stars: 0.0, abyss: 0.0,
      hemiSky: 0xc9f3ff, hemiGround: 0xe0c48a, hemiIntensity: 1.10,
      sunColor: 0xfff2da, sunIntensity: 1.95, sunOffset: [26, 55, 22],
      fillColor: 0x8be4ff, fillIntensity: 0.18, fillOffset: [-26, 18, -20],
      caustics: 0.42,
      rayColor: 0xd8fbff, rayOpacity: 0.16,
      bubbleColor: 0xffffff, bubbleOpacity: 0.85,
      lampGlow: 0.35,
    },
    dusk: {
      fogColor: 0x3b4d82, fogNear: 32, fogFar: 196,
      skyTop: 0x181c4b, skyMid: 0x4b4286, skyHorizon: 0x6e5488,
      sunGlow: [0.42, 0.17, 0.24], surfaceAlpha: 0.42, stars: 0.32, abyss: 0.0,
      hemiSky: 0xa496ff, hemiGround: 0xd48e6a, hemiIntensity: 0.98,
      sunColor: 0xffae78, sunIntensity: 1.56, sunOffset: [-42, 29, 24],
      fillColor: 0x5cd4ff, fillIntensity: 0.34, fillOffset: [28, 18, -22],
      caustics: 0.26,
      rayColor: 0xffb899, rayOpacity: 0.14,
      bubbleColor: 0xffe6d8, bubbleOpacity: 0.80,
      lampGlow: 0.88,
    },
    night: {
      fogColor: 0x142c52, fogNear: 30, fogFar: 188,
      skyTop: 0x071126, skyMid: 0x0f2547, skyHorizon: 0x142c52,
      sunGlow: [0.10, 0.18, 0.28], surfaceAlpha: 0.26, stars: 0.82, abyss: 0.15,
      hemiSky: 0x72aceb, hemiGround: 0x3d486b, hemiIntensity: 0.96,
      sunColor: 0xa4d8ff, sunIntensity: 1.28, sunOffset: [-24, 50, -20],
      fillColor: 0xffcb8c, fillIntensity: 0.38, fillOffset: [26, 16, 24],
      caustics: 0.18,
      rayColor: 0x88ccff, rayOpacity: 0.10,
      bubbleColor: 0xbff2ff, bubbleOpacity: 0.78,
      lampGlow: 1.05,
    },
  },
  dark: {
    morning: {
      fogColor: 0x15374d, fogNear: 30, fogFar: 192,
      skyTop: 0x091d34, skyMid: 0x16425c, skyHorizon: 0x1c4b62,
      sunGlow: [0.14, 0.28, 0.26], surfaceAlpha: 0.32, stars: 0.35, abyss: 0.65,
      hemiSky: 0x7ae8ee, hemiGround: 0x2c3258, hemiIntensity: 1.02,
      sunColor: 0xb6f5f0, sunIntensity: 1.36, sunOffset: [42, 36, 18],
      fillColor: 0x78a8ff, fillIntensity: 0.44, fillOffset: [-28, 16, -24],
      caustics: 0.22,
      rayColor: 0x7fffe8, rayOpacity: 0.13,
      bubbleColor: 0x8afff2, bubbleOpacity: 0.86,
      lampGlow: 0.92,
    },
    afternoon: {
      fogColor: 0x133c5e, fogNear: 32, fogFar: 198,
      skyTop: 0x0a2340, skyMid: 0x154a70, skyHorizon: 0x133c5e,
      sunGlow: [0.14, 0.26, 0.32], surfaceAlpha: 0.38, stars: 0.22, abyss: 0.55,
      hemiSky: 0x74dcff, hemiGround: 0x2d355e, hemiIntensity: 1.06,
      sunColor: 0xa6ecff, sunIntensity: 1.48, sunOffset: [24, 54, 22],
      fillColor: 0x62f5e4, fillIntensity: 0.42, fillOffset: [-26, 18, -22],
      caustics: 0.25,
      rayColor: 0x66e8ff, rayOpacity: 0.14,
      bubbleColor: 0x94fff8, bubbleOpacity: 0.88,
      lampGlow: 0.85,
    },
    dusk: {
      fogColor: 0x131738, fogNear: 29, fogFar: 186,
      skyTop: 0x07081c, skyMid: 0x1d1748, skyHorizon: 0x221b4a,
      sunGlow: [0.24, 0.12, 0.32], surfaceAlpha: 0.24, stars: 0.72, abyss: 0.85,
      hemiSky: 0x7c74db, hemiGround: 0x282952, hemiIntensity: 0.98,
      sunColor: 0xc29eff, sunIntensity: 1.26, sunOffset: [-38, 32, 22],
      fillColor: 0x46f5e6, fillIntensity: 0.50, fillOffset: [28, 16, -24],
      caustics: 0.16,
      rayColor: 0xb078ff, rayOpacity: 0.11,
      bubbleColor: 0x8ef5ff, bubbleOpacity: 0.86,
      lampGlow: 1.08,
    },
    night: {
      fogColor: 0x091226, fogNear: 28, fogFar: 184,
      skyTop: 0x030712, skyMid: 0x08152e, skyHorizon: 0x091226,
      sunGlow: [0.06, 0.20, 0.26], surfaceAlpha: 0.18, stars: 1.0, abyss: 1.0,
      hemiSky: 0x68cef5, hemiGround: 0x312650, hemiIntensity: 1.00,
      sunColor: 0xa2ecff, sunIntensity: 1.30, sunOffset: [-22, 52, 24],
      fillColor: 0x76f7e8, fillIntensity: 0.52, fillOffset: [28, 16, -26],
      caustics: 0.15,
      rayColor: 0x3cffd8, rayOpacity: 0.10,
      bubbleColor: 0x7afff5, bubbleOpacity: 0.90,
      lampGlow: 1.18,
    },
  },
  frozen: {
    morning: {
      fogColor: 0x486e96, fogNear: 28, fogFar: 178,
      skyTop: 0x1a3860, skyMid: 0x44709c, skyHorizon: 0x769ec4,
      sunGlow: [0.28, 0.32, 0.42], surfaceAlpha: 0.38, stars: 0.28, abyss: 0.25,
      hemiSky: 0xd0eeff, hemiGround: 0x526b8c, hemiIntensity: 1.02,
      sunColor: 0xe6f4ff, sunIntensity: 1.48, sunOffset: [40, 34, 20],
      fillColor: 0x8be2ff, fillIntensity: 0.36, fillOffset: [-26, 18, -22],
      caustics: 0.20,
      rayColor: 0xd0f4ff, rayOpacity: 0.14,
      bubbleColor: 0xeaf8ff, bubbleOpacity: 0.85,
      lampGlow: 0.88,
    },
    afternoon: {
      fogColor: 0x2f5378, fogNear: 26, fogFar: 172,
      skyTop: 0x112a4a, skyMid: 0x2b5078, skyHorizon: 0x456e94,
      sunGlow: [0.18, 0.28, 0.38], surfaceAlpha: 0.34, stars: 0.36, abyss: 0.35,
      hemiSky: 0xbadfff, hemiGround: 0x3e5576, hemiIntensity: 1.00,
      sunColor: 0xcce8ff, sunIntensity: 1.40, sunOffset: [26, 48, 20],
      fillColor: 0x72e6e0, fillIntensity: 0.40, fillOffset: [-26, 18, -20],
      caustics: 0.18,
      rayColor: 0xa8e8ff, rayOpacity: 0.12,
      bubbleColor: 0xdcf6ff, bubbleOpacity: 0.86,
      lampGlow: 0.98,
    },
    dusk: {
      fogColor: 0x24264e, fogNear: 24, fogFar: 162,
      skyTop: 0x0b0f2a, skyMid: 0x262254, skyHorizon: 0x463062,
      sunGlow: [0.36, 0.18, 0.30], surfaceAlpha: 0.24, stars: 0.78, abyss: 0.75,
      hemiSky: 0x99a4f0, hemiGround: 0x343458, hemiIntensity: 0.96,
      sunColor: 0xdcb8ff, sunIntensity: 1.24, sunOffset: [-38, 30, 22],
      fillColor: 0xff9478, fillIntensity: 0.44, fillOffset: [26, 16, -24],
      caustics: 0.14,
      rayColor: 0xd8a8ff, rayOpacity: 0.11,
      bubbleColor: 0xe0e8ff, bubbleOpacity: 0.84,
      lampGlow: 1.15,
    },
    night: {
      fogColor: 0x0e1c36, fogNear: 22, fogFar: 154,
      skyTop: 0x050b1c, skyMid: 0x0d2140, skyHorizon: 0x142c4c,
      sunGlow: [0.10, 0.26, 0.34], surfaceAlpha: 0.18, stars: 1.0, abyss: 0.92,
      hemiSky: 0x8ad8ff, hemiGround: 0x263858, hemiIntensity: 0.98,
      sunColor: 0xbce8ff, sunIntensity: 1.28, sunOffset: [-22, 48, 24],
      fillColor: 0xffb380, fillIntensity: 0.48, fillOffset: [26, 16, -24],
      caustics: 0.12,
      rayColor: 0x6effd8, rayOpacity: 0.11,
      bubbleColor: 0xd4f6ff, bubbleOpacity: 0.88,
      lampGlow: 1.32,
    },
  },
};

export function getAtmospherePreset(map = 'coral', time = 'afternoon') {
  const m = ATMOSPHERE_PRESETS[map] || ATMOSPHERE_PRESETS.coral;
  return m[time] || m.afternoon;
}

function safeSkySurface() {
  if (typeof document === 'undefined') {
    const t = new THREE.DataTexture(new Uint8Array([220, 250, 255, 90]), 1, 1);
    t.needsUpdate = true;
    return t;
  }
  return skySurfaceTexture();
}

function safeRayTex() {
  if (typeof document === 'undefined') {
    const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 180]), 1, 1);
    t.needsUpdate = true;
    return t;
  }
  return rayTexture();
}

function safeBubbleTex() {
  if (typeof document === 'undefined') {
    const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 220]), 1, 1);
    t.needsUpdate = true;
    return t;
  }
  return bubbleTexture();
}

export function buildSky(scene) {
  const geo = new THREE.SphereGeometry(460, 48, 24);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uSurface: { value: safeSkySurface() },
      uTime: globalUniforms.uTime,
      uTop: { value: new THREE.Color(0x1f8fd6) },
      uMid: { value: new THREE.Color(0x46b3e6) },
      uHorizon: { value: new THREE.Color(FOG_COLOR) },
      uSunGlow: { value: new THREE.Vector3(0.25, 0.30, 0.25) },
      uSunDir: { value: new THREE.Vector3(26, 55, 22).normalize() },
      uSurfaceAlpha: { value: 0.6 },
      uStars: { value: 0.0 },
      uAbyss: { value: 0.0 },
      uDevil: { value: 0 },
      uDim: { value: 1 }, // lowered by the Blackout wave twist
    },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uSurface;
      uniform float uTime;
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSunGlow;
      uniform vec3 uSunDir;
      uniform float uSurfaceAlpha;
      uniform float uStars;
      uniform float uAbyss;
      uniform float uDevil;
      uniform float uDim;
      varying vec3 vDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        float e = vDir.y;
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.25, e));
        col = mix(col, uTop, smoothstep(0.25, 0.85, e));

        // caustic light network of the water surface on the upper hemisphere, slowly drifting
        float ang = atan(vDir.z, vDir.x);
        float u = ang / 6.28318 + 0.5 + uTime * 0.0015;
        float v = clamp(1.0 - (e - 0.08) / 0.9, 0.0, 1.0);
        vec4 f = texture2D(uSurface, vec2(u * 3.0, v));
        float fade = smoothstep(0.08, 0.3, e);
        col = mix(col, f.rgb, f.a * uSurfaceAlpha * fade);

        // sun / moon directional + zenith glow
        float sunAlign = max(dot(vDir, normalize(uSunDir)), 0.0);
        col += uSunGlow * (0.45 * pow(max(e, 0.0), 6.0) + 0.75 * pow(sunAlign, 10.0));

        // abyssal bioluminescent current ribbons overhead in The Dark / night
        if (uAbyss > 0.01 && e > 0.02) {
          float wave = sin(ang * 5.0 + uTime * 0.22 + e * 6.0) * 0.5 + 0.5;
          float wave2 = sin(ang * 9.0 - uTime * 0.17 + e * 10.0) * 0.5 + 0.5;
          float band = smoothstep(0.05, 0.45, e) * (1.0 - smoothstep(0.55, 0.95, e));
          vec3 bio = mix(vec3(0.04, 0.36, 0.44), vec3(0.26, 0.08, 0.42), wave2);
          col += bio * pow(wave, 2.4) * band * uAbyss * 0.42;
        }

        // twinkling night stars / deep-sea bioluminescent plankton glints
        if (uStars > 0.01 && e > 0.06) {
          vec2 cell = floor(vec2((ang / 6.28318 + 0.5) * 140.0, e * 64.0));
          float rnd = hash21(cell);
          if (rnd > 0.965) {
            float tw = 0.55 + 0.45 * sin(uTime * (1.8 + rnd * 3.0) + rnd * 60.0);
            vec3 tint = mix(vec3(0.65, 0.96, 1.0), vec3(1.0, 0.85, 0.95), fract(rnd * 31.7));
            col += tint * tw * uStars * smoothstep(0.06, 0.25, e) * 0.65;
          }
        }

        col = mix(col, vec3(0.55, 0.08, 0.12) * (0.6 + 0.4 * e), uDevil * 0.55);
        gl_FragColor = vec4(col * uDim, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(geo, mat);
  sky.renderOrder = -10; sky.frustumCulled = false; sky.name = 'sky';
  scene.add(sky);
  return sky;
}

export function buildGodRays(scene) {
  const group = new THREE.Group(); group.name = 'godrays';
  const mat = new THREE.MeshBasicMaterial({
    map: safeRayTex(), transparent: true, opacity: 0.16, depthWrite: false,
    blending: THREE.AdditiveBlending, fog: false, color: 0xd8fbff, side: THREE.DoubleSide,
  });
  const rng = new RNG(31);
  for (let i = 0; i < 20; i++) {
    const w = rng.float(3.4, 8.2), h = rng.float(42, 64);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    const a = rng.float(0, Math.PI * 2), d = rng.float(7, 84);
    m.position.set(Math.cos(a) * d, h / 2 - 2, Math.sin(a) * d);
    m.rotation.z = rng.float(-0.25, 0.25);
    m.userData.phase = rng.float(0, 6);
    group.add(m);
  }
  scene.add(group);
  const api = {
    group,
    mat,
    baseOpacity: 0.16,
    setStyle({ color, opacity } = {}) {
      if (color !== undefined) mat.color.set(color);
      if (opacity !== undefined) { api.baseOpacity = opacity; mat.opacity = opacity; }
    },
    update(t, camera) {
      mat.opacity = api.baseOpacity;
      for (const m of group.children) {
        m.rotation.y = Math.atan2(camera.position.x - m.position.x, camera.position.z - m.position.z);
        m.scale.x = 1 + 0.15 * Math.sin(t * 0.4 + m.userData.phase);
      }
    },
  };
  return api;
}

export function buildBubbles(scene, count = 420) {
  const rng = new RNG(8);
  const pos = new Float32Array(count * 3);
  const data = [];
  const ventSlots = 8;
  for (let i = 0; i < count; i++) {
    const vent = i < count * 0.34;
    const x = vent ? 0 : rng.float(-86, 86), z = vent ? 0 : rng.float(-86, 86);
    data.push({ x, z, y: rng.float(0, 32), speed: rng.float(0.8, 2.25), phase: rng.float(0, 6), vent, ventIdx: i % ventSlots });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    map: safeBubbleTex(), size: 0.46, transparent: true, depthWrite: false,
    opacity: 0.85, sizeAttenuation: true, fog: true, color: 0xffffff,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false; points.name = 'bubbles';
  scene.add(points);
  const vents = [];
  for (let i = 0; i < ventSlots; i++) {
    const a = rng.float(0, 6.28), d = rng.float(18, 80);
    vents.push({ x: Math.cos(a) * d, z: Math.sin(a) * d });
  }
  return {
    points,
    vents,
    mat,
    setVents(nextVents) {
      if (!Array.isArray(nextVents) || !nextVents.length) return;
      for (let i = 0; i < ventSlots; i++) {
        const src = nextVents[i % nextVents.length];
        vents[i] = { x: src.x, z: src.z };
      }
    },
    setStyle({ color, opacity } = {}) {
      if (color !== undefined) mat.color.set(color);
      if (opacity !== undefined) mat.opacity = opacity;
    },
    update(dt, t, center) {
      const arr = geo.attributes.position.array;
      for (let i = 0; i < count; i++) {
        const b = data[i];
        b.y += b.speed * dt;
        if (b.y > 33) {
          b.y = 0;
          if (!b.vent) { b.x = center.x + rng.float(-72, 72); b.z = center.z + rng.float(-72, 72); }
        }
        let x = b.x, z = b.z;
        if (b.vent) { const v = vents[b.ventIdx]; x = v.x; z = v.z; }
        arr[i * 3] = x + Math.sin(t * 2 + b.phase + b.y) * 0.25;
        arr[i * 3 + 1] = b.y;
        arr[i * 3 + 2] = z + Math.cos(t * 1.7 + b.phase + b.y) * 0.25;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}
