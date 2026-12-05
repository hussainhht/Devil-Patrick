// Sky dome (water surface seen from below), god rays and ambient rising bubbles.
import * as THREE from 'three';
import { skySurfaceTexture, rayTexture, bubbleTexture } from '../render/textures.js';
import { globalUniforms } from '../render/toon.js';
import { RNG } from '../core/rng.js';

export const FOG_COLOR = 0x4fb9dc;

export function buildSky(scene) {
  const geo = new THREE.SphereGeometry(420, 48, 24);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uSurface: { value: skySurfaceTexture() },
      uTime: globalUniforms.uTime,
      uTop: { value: new THREE.Color(0x1f8fd6) },
      uMid: { value: new THREE.Color(0x46b3e6) },
      uHorizon: { value: new THREE.Color(FOG_COLOR) },
      uDevil: { value: 0 },
    },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uSurface; uniform float uTime; uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHorizon; uniform float uDevil;
      varying vec3 vDir;
      void main() {
        float e = vDir.y;
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.25, e));
        col = mix(col, uTop, smoothstep(0.25, 0.85, e));
        // caustic light network of the water surface on the upper hemisphere, slowly drifting
        float u = atan(vDir.z, vDir.x) / 6.28318 + 0.5 + uTime * 0.0015;
        float v = clamp(1.0 - (e - 0.08) / 0.9, 0.0, 1.0);
        vec4 f = texture2D(uSurface, vec2(u * 3.0, v));
        float fade = smoothstep(0.08, 0.3, e);
        col = mix(col, f.rgb, f.a * 0.6 * fade);
        // sun glow near zenith
        col += vec3(0.25, 0.3, 0.25) * pow(max(e, 0.0), 6.0);
        col = mix(col, vec3(0.55, 0.08, 0.12) * (0.6 + 0.4 * e), uDevil * 0.55);
        gl_FragColor = vec4(col, 1.0);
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
  const mat = new THREE.MeshBasicMaterial({ map: rayTexture(), transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, color: 0xd8fbff, side: THREE.DoubleSide });
  const rng = new RNG(31);
  for (let i = 0; i < 14; i++) {
    const w = rng.float(3, 7), h = rng.float(40, 60);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    const a = rng.float(0, Math.PI * 2), d = rng.float(5, 60);
    m.position.set(Math.cos(a) * d, h / 2 - 2, Math.sin(a) * d);
    m.rotation.z = rng.float(-0.25, 0.25);
    m.userData.phase = rng.float(0, 6);
    group.add(m);
  }
  scene.add(group);
  return {
    group,
    update(t, camera) {
      for (const m of group.children) {
        m.rotation.y = Math.atan2(camera.position.x - m.position.x, camera.position.z - m.position.z);
        m.material.opacity = 0.16;
        m.scale.x = 1 + 0.15 * Math.sin(t * 0.4 + m.userData.phase);
      }
    },
  };
}

export function buildBubbles(scene, count = 360) {
  const rng = new RNG(8);
  const pos = new Float32Array(count * 3);
  const data = [];
  for (let i = 0; i < count; i++) {
    const vent = i < count * 0.35;
    const x = vent ? 0 : rng.float(-70, 70), z = vent ? 0 : rng.float(-70, 70);
    data.push({ x, z, y: rng.float(0, 30), speed: rng.float(0.8, 2.2), phase: rng.float(0, 6), vent, ventIdx: i % 6 });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ map: bubbleTexture(), size: 0.45, transparent: true, depthWrite: false, opacity: 0.85, sizeAttenuation: true, fog: true });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false; points.name = 'bubbles';
  scene.add(points);
  const vents = [];
  for (let i = 0; i < 6; i++) { const a = rng.float(0, 6.28), d = rng.float(15, 60); vents.push({ x: Math.cos(a) * d, z: Math.sin(a) * d }); }
  return {
    points, vents,
    update(dt, t, center) {
      const arr = geo.attributes.position.array;
      for (let i = 0; i < count; i++) {
        const b = data[i];
        b.y += b.speed * dt;
        if (b.y > 32) {
          b.y = 0;
          if (!b.vent) { b.x = center.x + rng.float(-60, 60); b.z = center.z + rng.float(-60, 60); }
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
