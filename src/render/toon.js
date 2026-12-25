// Toon-shading helpers: gradient maps, cached materials, inverted-hull outlines,
// merged vertex-coloured geometry, and small shader injections (caustics, sway).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Uniforms shared by every injected shader (updated once per frame by Game). */
export const globalUniforms = {
  uTime: { value: 0 },
  uCausticStrength: { value: 0.42 },
};

const gradientCache = new Map();
export function getGradient(steps = 3) {
  if (gradientCache.has(steps)) return gradientCache.get(steps);
  // Brightness bands. Lowest band is kept fairly light so the scene stays cheerful.
  const presets = { 2: [140, 255], 3: [110, 190, 255], 4: [95, 160, 215, 255], 5: [90, 140, 185, 225, 255] };
  const data = new Uint8Array(presets[steps] || presets[3]);
  const tex = new THREE.DataTexture(data, data.length, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter; tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false;
  tex.needsUpdate = true;
  gradientCache.set(steps, tex);
  return tex;
}

const matCache = new Map();
/** Cached MeshToonMaterial. `opts` may include map, vertexColors, emissive, transparent, opacity, side, steps. */
export function toonMat(color = 0xffffff, opts = {}) {
  const key = JSON.stringify([color, opts.vertexColors || false, opts.map?.uuid || null, opts.emissive ?? null,
    opts.emissiveIntensity ?? null, opts.transparent || false, opts.opacity ?? 1, opts.side ?? 0, opts.steps ?? 3, opts.fog ?? true, opts.tag || '']);
  if (!opts.unique && matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshToonMaterial({
    color, gradientMap: getGradient(opts.steps ?? 3),
    vertexColors: !!opts.vertexColors, map: opts.map || null,
    transparent: !!opts.transparent, opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide, fog: opts.fog ?? true,
  });
  if (opts.emissive !== undefined) { m.emissive = new THREE.Color(opts.emissive); m.emissiveIntensity = opts.emissiveIntensity ?? 1; }
  if (!opts.unique) matCache.set(key, m);
  return m;
}

// ---------------------------------------------------------------------------
// Outlines (inverted hull, extruded along normals in the vertex shader)
// ---------------------------------------------------------------------------
const outlineCache = new Map();
export function outlineMaterial(width = 0.03, color = 0x1b1030) {
  const key = `${width}|${color}`;
  if (outlineCache.has(key)) return outlineCache.get(key);
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide, fog: true });
  m.userData.outlineWidth = width;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uOutline = { value: width };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uOutline;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normalize(normal) * uOutline;');
  };
  m.customProgramCacheKey = () => 'outline'; // the width is a uniform, so every width shares one program
  outlineCache.set(key, m);
  return m;
}

/** Adds an outline child mesh to `mesh` sharing its geometry. Returns the outline mesh. */
export function addOutline(mesh, width = 0.03, color = 0x1b1030) {
  const isInst = mesh.isInstancedMesh;
  const o = isInst
    ? new THREE.InstancedMesh(mesh.geometry, outlineMaterial(width, color), mesh.count)
    : new THREE.Mesh(mesh.geometry, outlineMaterial(width, color));
  if (isInst) { o.instanceMatrix = mesh.instanceMatrix; o.count = mesh.count; o.frustumCulled = mesh.frustumCulled; }
  o.castShadow = false; o.receiveShadow = false;
  o.userData.isOutline = true;
  o.raycast = () => {};
  mesh.add(o);
  return o;
}

// ---------------------------------------------------------------------------
// Merged vertex-coloured geometry
// ---------------------------------------------------------------------------
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
/**
 * parts: [{ geo, color, pos:[x,y,z], rot:[x,y,z], scale:[x,y,z] | number }]
 * Returns a single non-indexed-safe BufferGeometry with position/normal/color.
 */
export function mergeColored(parts) {
  const geos = parts.map((p) => {
    let g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    const sc = p.scale === undefined ? [1, 1, 1] : (typeof p.scale === 'number' ? [p.scale, p.scale, p.scale] : p.scale);
    _e.set(...(p.rot || [0, 0, 0]));
    _q.setFromEuler(_e);
    _m.compose(_p.set(...(p.pos || [0, 0, 0])), _q, _s.set(...sc));
    g.applyMatrix4(_m);
    const c = new THREE.Color(p.color ?? 0xffffff);
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return g;
  });
  const merged = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  merged.computeBoundingSphere();
  return merged;
}

/** Lathe geometry from a smooth profile [[r,y],...] (Catmull-Rom smoothed). */
export function smoothLathe(points, segments = 20, divisions = 24) {
  const curve = new THREE.SplineCurve(points.map(([r, y]) => new THREE.Vector2(r, y)));
  const pts = curve.getPoints(divisions).map((v) => new THREE.Vector2(Math.max(0, v.x), v.y));
  const g = new THREE.LatheGeometry(pts, segments);
  g.computeVertexNormals();
  return g;
}

/** Tapered limb (capsule-like) from base radius r0 to tip radius r1, length L, along +Y. */
export function limbGeometry(r0, r1, L, segments = 14) {
  const pts = [];
  const steps = 10;
  // rounded base cap
  for (let i = 0; i <= 4; i++) { const a = -Math.PI / 2 + (i / 4) * (Math.PI / 2); pts.push([Math.cos(a) * r0, Math.sin(a) * r0 * 0.6]); }
  for (let i = 1; i < steps; i++) { const t = i / steps; pts.push([r0 + (r1 - r0) * t, t * L]); }
  // rounded tip cap
  for (let i = 0; i <= 5; i++) { const a = (i / 5) * (Math.PI / 2); pts.push([Math.cos(a) * r1, L + Math.sin(a) * r1]); }
  const g = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(Math.max(0.0001, x), y)), segments);
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------------------
// Shader injections
// ---------------------------------------------------------------------------
const CAUSTIC_GLSL = /* glsl */`
uniform float uTime;
uniform float uCausticStrength;
varying vec3 vCWorld;
varying float vCUp;
float causticAt(vec2 p, float t) {
  vec2 i = p;
  float c = 1.0;
  float inten = 0.005;
  for (int n = 0; n < 3; n++) {
    float tt = t * (1.0 - (3.5 / float(n + 1)));
    i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
    float sx = sin(i.x + tt), cy = cos(i.y + tt);
    sx = abs(sx) < 1e-4 ? 1e-4 : sx; cy = abs(cy) < 1e-4 ? 1e-4 : cy; // CR-018: avoid 0/0 -> NaN
    c += 1.0 / max(length(vec2(p.x * inten / sx, p.y * inten / cy)), 1e-4);
  }
  c /= 3.0;
  c = 1.17 - pow(c, 1.4);
  return clamp(pow(abs(c), 8.0), 0.0, 1.0);
}`;

/** Adds animated caustic light to a (toon/standard/basic) material, in world XZ space. */
export function applyCaustics(material, scale = 0.32, tint = [0.75, 0.95, 1.0], gain = 1) {
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (shader, r) => {
    prev?.(shader, r);
    shader.uniforms.uTime = globalUniforms.uTime;
    shader.uniforms.uCausticStrength = globalUniforms.uCausticStrength;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCWorld;\nvarying float vCUp;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvCUp = normalize(mat3(modelMatrix) * objectNormal).y;\nvCWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#ifdef USE_INSTANCING\nvCWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;\n#endif');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + CAUSTIC_GLSL)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float cst = causticAt(vCWorld.xz * ${scale.toFixed(3)} + vec2(3.1, 7.3), uTime * 0.55);
        float up = clamp(vCUp * 0.6 + 0.4, 0.0, 1.0);
        totalEmissiveRadiance += vec3(${tint.map((v) => (v * gain).toFixed(3)).join(',')}) * cst * uCausticStrength * up;`);
  };
  material.customProgramCacheKey = () => `caustic-${scale}-${gain}-${material.type}-${material.vertexColors}`;
  material.needsUpdate = true;
  return material;
}

/**
 * Sway for plants: displaces vertices along X/Z with height (local y), phase from instance position.
 * amount = metres at height 1 (scaled by y^1.4).
 */
export function applySway(material, amount = 0.08, speed = 1.3) {
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (shader, r) => {
    prev?.(shader, r);
    shader.uniforms.uTime = globalUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 swayBase = vec3(0.0);
        #ifdef USE_INSTANCING
          swayBase = instanceMatrix[3].xyz;
        #endif
        float sh = max(transformed.y, 0.0);
        float ph = swayBase.x * 0.37 + swayBase.z * 0.21;
        float k = pow(sh, 1.4) * ${amount.toFixed(4)};
        transformed.x += sin(uTime * ${speed.toFixed(3)} + ph + sh * 0.6) * k;
        transformed.z += cos(uTime * ${(speed * 0.8).toFixed(3)} + ph * 1.3 + sh * 0.4) * k * 0.6;`);
  };
  material.customProgramCacheKey = () => `sway-${amount}-${speed}-${material.type}`;
  material.needsUpdate = true;
  return material;
}

/** Utility: enable shadows on every mesh in a subtree (outline meshes excluded). */
/** A flat panel (sign) built from two back-to-back front-facing copies, so its texture reads
 *  left-to-right from both sides instead of appearing mirrored from behind (AC-02 condition 3). */
export function twoSidedPanel(geometry, material) {
  const g = new THREE.Group();
  const front = new THREE.Mesh(geometry, material);
  const back = new THREE.Mesh(geometry, material);
  back.rotation.y = Math.PI; back.position.z = -0.01;
  g.add(front, back);
  g.userData.signPanel = true;
  return g;
}

export function setShadows(obj, cast = true, receive = true) {
  obj.traverse((o) => {
    if (o.isMesh && !o.userData.isOutline) { o.castShadow = cast; o.receiveShadow = receive; }
  });
}
