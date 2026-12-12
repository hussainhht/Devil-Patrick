// Procedural BufferGeometry builders & singleton cache for the 4 extra player skin silhouettes:
// - starKnight ("star"): five-ray flat celestial rose star knight in midnight-navy armor
// - crab ("crab"): wide-carapace wealthy merchant crab with top hat, monocle, velvet coat & pincers
// - sponge ("sponge"): organic barrel sea-sponge diver with 3D pores, brass yoke, twin tanks & goggles
// - squirrel ("squirrel"): sleek space-diver suit, glass astro-dome helmet, tufted fox-squirrel head & bushy tail
// All geometries are original procedural Three.js art with smooth welded normals for clean toon outlines.
import * as THREE from 'three';
import { mergeColored, limbGeometry } from '../render/toon.js';

function makeProfileHelper(profile, zSquash, xScale = 1) {
  const curve = new THREE.SplineCurve(profile.map(([r, y]) => new THREE.Vector2(r, y)));
  const pts = curve.getPoints(80);
  function radiusAt(y) {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      if ((y >= a.y && y <= b.y) || (y <= a.y && y >= b.y)) {
        const t = (y - a.y) / ((b.y - a.y) || 1e-6);
        return a.x + (b.x - a.x) * t;
      }
    }
    return 0;
  }
  function surfacePoint(y, ang = 0, inset = 0) {
    const r = radiusAt(y) - inset;
    return new THREE.Vector3(Math.sin(ang) * r * xScale, y, Math.cos(ang) * r * zSquash);
  }
  function bandGeometry(y0, y1, offset, steps = 14, closeBottom = false) {
    const prof = [];
    for (let i = 0; i <= steps; i++) {
      const y = y0 + (i / steps) * (y1 - y0);
      prof.push(new THREE.Vector2(Math.max(0.001, radiusAt(y) + offset), y));
    }
    if (closeBottom) { prof[0].x = 0.06; prof[0].y = y0 - 0.015; }
    const g = new THREE.LatheGeometry(prof, 40);
    g.scale(xScale, 1, zSquash);
    g.computeVertexNormals();
    return g;
  }
  function bodyGeometry(segs = 40, divs = 40) {
    const bodyPts = curve.getPoints(divs).map((v) => new THREE.Vector2(Math.max(0, v.x), v.y));
    const g = new THREE.LatheGeometry(bodyPts, segs);
    g.scale(xScale, 1, zSquash);
    g.computeVertexNormals();
    return g;
  }
  return { radiusAt, surfacePoint, bandGeometry, bodyGeometry };
}

/**
 * Smooth biconvex 5-ray celestial star pillow geometry with continuous outward normals
 * so toon shading and inverted-hull outlines stay crisp around every star point.
 */
function buildFiveRayStarBody(cx, cy, rInner, rOuter, halfDepth) {
  const rings = 22;
  const segs = 80;
  const stride = segs + 1;
  const vertCount = (rings + 1) * stride;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);

  for (let r = 0; r <= rings; r++) {
    const phi = (r / rings) * Math.PI;
    const sinP = Math.max(1e-4, Math.sin(phi));
    const cosP = Math.cos(phi);
    const u = Math.pow(sinP, 0.72);
    const z = Math.sign(cosP) * Math.pow(Math.abs(cosP), 0.52) * halfDepth;

    for (let s = 0; s <= segs; s++) {
      const theta = (s / segs) * Math.PI * 2;
      const wave = 0.5 + 0.5 * Math.cos(5 * (theta - Math.PI / 2));
      const starFactor = Math.pow(wave, 1.55);
      const rMax = rInner + (rOuter - rInner) * starFactor;
      const idx = r * stride + s;
      positions[idx * 3] = cx + Math.cos(theta) * rMax * u;
      positions[idx * 3 + 1] = cy + Math.sin(theta) * rMax * u;
      positions[idx * 3 + 2] = z;
      uvs[idx * 2] = s / segs;
      uvs[idx * 2 + 1] = r / rings;
    }
  }

  const indices = [];
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < segs; s++) {
      const a = r * stride + s;
      const b = (r + 1) * stride + s;
      const c = (r + 1) * stride + (s + 1);
      const d = r * stride + (s + 1);
      indices.push(a, b, c, a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Enforce clean front/back pole normals to prevent pinch artifacts at center.
  const nAttr = geo.attributes.normal;
  for (let s = 0; s <= segs; s++) {
    nAttr.setXYZ(s, 0, 0, 1);
    nAttr.setXYZ(rings * stride + s, 0, 0, -1);
  }
  nAttr.needsUpdate = true;
  geo.computeBoundingSphere();
  return geo;
}

/** Organic natural sea-sponge barrel with gentle multi-lobed living-sponge undulation. */
function buildOrganicSpongeBody(helper) {
  const geo = helper.bodyGeometry(44, 38);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.01) continue;
    const ang = Math.atan2(x, z);
    const yNorm = Math.max(0, Math.min(1, (y + 0.08) / 1.42));
    const envelope = Math.sin(yNorm * Math.PI);
    const wobble = 1 + (0.036 * Math.sin(ang * 5 + y * 2.8) + 0.02 * Math.cos(ang * 3 - y * 4.2)) * envelope;
    pos.setXYZ(i, x * wobble, y, z * wobble);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/** Helper to build a pair of toon eyes + X-eyes on explicit front-facing positions. */
function buildEyePair(leftPos, rightPos, opts = {}) {
  const {
    eyeScale = [0.086, 0.10, 0.044],
    irisColor = 0x2a45a8,
    irisScale = [0.048, 0.056, 0.024],
    pupilScale = [0.024, 0.030, 0.014],
    yaw = 0.22,
    zOff = 0.032,
  } = opts;
  const eyeParts = [];
  const xParts = [];
  for (const [s, p] of [[1, leftPos], [-1, rightPos]]) {
    const rY = s * yaw;
    eyeParts.push({
      geo: new THREE.SphereGeometry(1, 16, 12), color: 0xffffff,
      pos: [p[0], p[1], p[2]], scale: eyeScale, rot: [0, rY, 0],
    });
    eyeParts.push({
      geo: new THREE.SphereGeometry(1, 12, 10), color: irisColor,
      pos: [p[0] - s * 0.006, p[1] - 0.008, p[2] + zOff], scale: irisScale, rot: [0, rY, 0],
    });
    eyeParts.push({
      geo: new THREE.SphereGeometry(1, 10, 8), color: 0x111118,
      pos: [p[0] - s * 0.006, p[1] - 0.008, p[2] + zOff + 0.014], scale: pupilScale, rot: [0, rY, 0],
    });
    eyeParts.push({
      geo: new THREE.SphereGeometry(1, 8, 6), color: 0xffffff,
      pos: [p[0] - s * 0.022, p[1] + 0.024, p[2] + zOff + 0.018], scale: [0.019, 0.019, 0.011],
    });
    for (const rotZ of [0.75, -0.75]) {
      xParts.push({
        geo: new THREE.BoxGeometry(0.135, 0.028, 0.02), color: 0x111111,
        pos: [p[0], p[1], p[2] + zOff + 0.012], rot: [0, rY, rotZ],
      });
    }
  }
  return { eyes: mergeColored(eyeParts), xeyes: mergeColored(xParts) };
}

/** Placement metadata for each of the 4 extra silhouettes (relative to hips). */
export const EXTRA_SKIN_META = Object.freeze({
  starKnight: Object.freeze({
    eyeY: 0.94,
    browL: [0.16, 1.07, 0.255],
    browR: [-0.16, 1.07, 0.255],
    browYaw: 0.16,
    mouthPos: [0, 0.76, 0.255],
    mouthScale: 0.88,
    hornL: [0.11, 1.38, 0.05],
    hornR: [-0.11, 1.38, 0.05],
    tailZ: -0.44,
    armPos: [0.43, 0.62, 0.0],
    legX: 0.23,
    handStyle: 'gauntlet',
  }),
  crab: Object.freeze({
    eyeY: 1.13,
    browL: [0.25, 1.24, 0.22],
    browR: [-0.25, 1.24, 0.22],
    browYaw: 0.18,
    mouthPos: [0, 0.665, 0.43],
    mouthScale: 0.88,
    hornL: [0.24, 1.34, 0.02],
    hornR: [-0.24, 1.34, 0.02],
    tailZ: -0.44,
    armPos: [0.54, 0.54, 0.03],
    legX: 0.26,
    handStyle: 'claw',
  }),
  sponge: Object.freeze({
    eyeY: 0.94,
    browL: [0.16, 1.06, 0.45],
    browR: [-0.16, 1.06, 0.45],
    browYaw: 0.24,
    mouthPos: [0, 0.74, 0.46],
    mouthScale: 0.94,
    hornL: [0.21, 1.28, 0.04],
    hornR: [-0.21, 1.28, 0.04],
    tailZ: -0.48,
    armPos: [0.48, 0.58, 0.0],
    legX: 0.24,
    handStyle: 'glove',
  }),
  squirrel: Object.freeze({
    eyeY: 1.09,
    browL: [0.105, 1.185, 0.245],
    browR: [-0.105, 1.185, 0.245],
    browYaw: 0.22,
    mouthPos: [0, 0.94, 0.25],
    mouthScale: 0.72,
    hornL: [0.22, 1.46, 0.04],
    hornR: [-0.22, 1.46, 0.04],
    tailZ: -0.40,
    armPos: [0.37, 0.60, 0.0],
    legX: 0.21,
    handStyle: 'glove',
  }),
});

let cachedExtra = null;

export function buildExtraSkinGeometries() {
  if (cachedExtra) return cachedExtra;

  // =========================================================================
  // 1. STAR KNIGHT ("star") — five-ray flat celestial rose star in navy armor
  // =========================================================================
  const knightBody = buildFiveRayStarBody(0, 0.76, 0.40, 0.77, 0.25);

  const knightWaistProfile = [
    [0.0, -0.09], [0.29, -0.075], [0.41, 0.0], [0.43, 0.14], [0.40, 0.30], [0.36, 0.42],
  ];
  const knightWaistHelper = makeProfileHelper(knightWaistProfile, 0.72);
  const knightTrunks = knightWaistHelper.bandGeometry(-0.08, 0.38, 0.022, 14, true);

  // Midnight-navy cuirass breastplate, flared star-shoulder pauldrons, and waist gorget
  const knightArmor = mergeColored([
    // Sculpted front + back chestplate hugging the star core
    { geo: new THREE.CylinderGeometry(0.37, 0.35, 0.38, 22), color: 0xffffff, pos: [0, 0.50, 0], scale: [1.08, 1, 0.82] },
    // Rounded chestplate pectoral dome
    { geo: new THREE.SphereGeometry(0.30, 18, 12), color: 0xffffff, pos: [0, 0.53, 0.14], scale: [1.20, 0.72, 0.70] },
    // Armored collar gorget
    { geo: new THREE.TorusGeometry(0.31, 0.054, 8, 24), color: 0xffffff, pos: [0, 0.67, 0.02], rot: [Math.PI / 2, 0, 0], scale: [1.08, 0.84, 1] },
    // Flared navy shoulder pauldrons capping the upper side star-rays
    { geo: new THREE.SphereGeometry(0.22, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), color: 0xffffff, pos: [0.44, 0.76, 0], rot: [0, 0, -0.42], scale: [1.2, 0.85, 0.92] },
    { geo: new THREE.SphereGeometry(0.22, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), color: 0xffffff, pos: [-0.44, 0.76, 0], rot: [0, 0, 0.42], scale: [1.2, 0.85, 0.92] },
    // Side hip fauld plates
    { geo: new THREE.BoxGeometry(0.16, 0.24, 0.28), color: 0xffffff, pos: [0.42, 0.20, 0], rot: [0, 0, 0.24] },
    { geo: new THREE.BoxGeometry(0.16, 0.24, 0.28), color: 0xffffff, pos: [-0.42, 0.20, 0], rot: [0, 0, -0.24] },
  ]);

  // Flowing notched navy knight capelet (pivoted at upper back for subtle flutter)
  const capeShape = new THREE.Shape();
  capeShape.moveTo(-0.30, 0);
  capeShape.lineTo(0.30, 0);
  capeShape.lineTo(0.42, -0.64);
  capeShape.lineTo(0.16, -0.52);
  capeShape.lineTo(0, -0.68);
  capeShape.lineTo(-0.16, -0.52);
  capeShape.lineTo(-0.42, -0.64);
  capeShape.closePath();
  const capeGeo = new THREE.ExtrudeGeometry(capeShape, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 });
  capeGeo.translate(0, 0, -0.02);
  capeGeo.computeVertexNormals();
  const knightCape = capeGeo;

  // Celestial silver-gold circlet, chest star emblem, pauldron piping & waist clasp
  const knightTrim = mergeColored([
    // Celestial knight circlet band hugging the upper star ray
    { geo: new THREE.TorusGeometry(0.25, 0.025, 8, 24), color: 0xffffff, pos: [0, 1.15, 0.02], rot: [Math.PI / 2 + 0.10, 0, 0], scale: [1.04, 0.92, 1] },
    // Four-point star crest on the circlet brow (protruding cleanly in front of the top star ray)
    { geo: new THREE.OctahedronGeometry(0.072, 0), color: 0xffffff, pos: [0, 1.19, 0.245], scale: [0.75, 1.38, 0.38] },
    { geo: new THREE.OctahedronGeometry(0.060, 0), color: 0xffffff, pos: [0, 1.185, 0.245], scale: [1.38, 0.68, 0.38] },
    // Chest celestial star emblem
    { geo: new THREE.OctahedronGeometry(0.098, 0), color: 0xffffff, pos: [0, 0.52, 0.35], scale: [0.78, 1.28, 0.32] },
    { geo: new THREE.OctahedronGeometry(0.084, 0), color: 0xffffff, pos: [0, 0.52, 0.35], scale: [1.28, 0.68, 0.32] },
    // Cape shoulder clasps
    { geo: new THREE.SphereGeometry(0.048, 10, 8), color: 0xffffff, pos: [0.25, 0.69, 0.21] },
    { geo: new THREE.SphereGeometry(0.048, 10, 8), color: 0xffffff, pos: [-0.25, 0.69, 0.21] },
    // Belt center buckle
    { geo: new THREE.BoxGeometry(0.15, 0.11, 0.06), color: 0xffffff, pos: [0, 0.34, 0.31] },
    // Pauldron rim arcs
    { geo: new THREE.TorusGeometry(0.215, 0.022, 6, 20), color: 0xffffff, pos: [0.46, 0.73, 0], rot: [Math.PI / 2, 0.42, 0], scale: [1.15, 0.9, 1] },
    { geo: new THREE.TorusGeometry(0.215, 0.022, 6, 20), color: 0xffffff, pos: [-0.46, 0.73, 0], rot: [Math.PI / 2, -0.42, 0], scale: [1.15, 0.9, 1] },
  ]);

  // Rosy celestial cheek highlights for Star Knight
  const knightCheeks = mergeColored([
    { geo: new THREE.SphereGeometry(1, 12, 8), color: 0xffffff, pos: [0.23, 0.82, 0.23], scale: [0.068, 0.036, 0.02] },
    { geo: new THREE.SphereGeometry(1, 12, 8), color: 0xffffff, pos: [-0.23, 0.82, 0.23], scale: [0.068, 0.036, 0.02] },
  ]);

  const { eyes: knightEyes, xeyes: knightXeyes } = buildEyePair(
    [0.145, 0.94, 0.235],
    [-0.145, 0.94, 0.235],
    { eyeScale: [0.082, 0.102, 0.04], irisColor: 0x3b48c4, yaw: 0.14, zOff: 0.03 },
  );

  // Armored knight gauntlets (replaces boxing gloves for Star Knight)
  const knightGauntletMain = mergeColored([
    { geo: new THREE.CylinderGeometry(0.145, 0.165, 0.19, 6), color: 0xffffff, pos: [0, 0.02, 0] },
    { geo: new THREE.SphereGeometry(0.155, 12, 10), color: 0xffffff, pos: [0, 0.10, 0], scale: [1.0, 0.85, 1.0] },
    { geo: new THREE.BoxGeometry(0.09, 0.10, 0.09), color: 0xffffff, pos: [0.13, -0.02, 0.06] },
    { geo: new THREE.CylinderGeometry(0.16, 0.125, 0.16, 6), color: 0xffffff, pos: [0, -0.15, 0] },
  ]);
  const knightGauntletTrim = mergeColored([
    { geo: new THREE.TorusGeometry(0.155, 0.022, 6, 12), color: 0xffffff, pos: [0, -0.07, 0], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.BoxGeometry(0.22, 0.045, 0.18), color: 0xffffff, pos: [0, 0.11, 0.04] },
    { geo: new THREE.OctahedronGeometry(0.052, 0), color: 0xffffff, pos: [0, -0.13, 0.14], scale: [0.8, 1.15, 0.45] },
  ]);

  // =========================================================================
  // 2. BARON CRAB ("crab") — wide carapace wealthy crab with top hat & claws
  // =========================================================================
  const crabProfile = [
    [0.0, -0.08], [0.30, -0.06], [0.44, 0.02], [0.51, 0.18], [0.55, 0.40],
    [0.56, 0.58], [0.52, 0.76], [0.40, 0.90], [0.22, 0.97], [0.0, 0.99],
  ];
  const crabHelper = makeProfileHelper(crabProfile, 0.78, 1.18);
  const crabShellBase = crabHelper.bodyGeometry(40, 36);
  const crabTrunks = crabHelper.bandGeometry(-0.08, 0.24, 0.028, 14, true);

  // Merge wide carapace + lateral armored crustacean spines + dorsal ridges + angled eyestalks
  const crabBodyParts = [{ geo: crabShellBase, color: 0xffffff }];
  for (const s of [-1, 1]) {
    // 3 sculpted lateral shell spines on each side of the wide carapace
    crabBodyParts.push({ geo: new THREE.ConeGeometry(0.085, 0.22, 7), color: 0xffffff, pos: [s * 0.65, 0.66, 0.02], rot: [0, 0, -s * 1.18] });
    crabBodyParts.push({ geo: new THREE.ConeGeometry(0.075, 0.20, 7), color: 0xffffff, pos: [s * 0.66, 0.52, -0.04], rot: [0, 0, -s * 1.38] });
    crabBodyParts.push({ geo: new THREE.ConeGeometry(0.062, 0.16, 7), color: 0xffffff, pos: [s * 0.60, 0.78, 0.06], rot: [0, 0, -s * 0.95] });
    // Angled crustacean eyestalks rising from the upper carapace brow
    crabBodyParts.push({ geo: limbGeometry(0.062, 0.052, 0.24, 12), color: 0xffffff, pos: [s * 0.21, 0.88, 0.17], rot: [0.16, 0, -s * 0.16] });
    crabBodyParts.push({ geo: new THREE.SphereGeometry(0.105, 14, 12), color: 0xffffff, pos: [s * 0.25, 1.13, 0.20], scale: [1.05, 1.0, 0.96] });
  }
  // Dorsal carapace shell ridges along the upper back (cleanly above the emerald coat)
  for (const [ry, rz, sx] of [[0.82, -0.25, 0.30], [0.70, -0.34, 0.38]]) {
    crabBodyParts.push({ geo: new THREE.CapsuleGeometry(0.042, sx, 4, 8), color: 0xffffff, pos: [0, ry, rz], rot: [0, 0, Math.PI / 2] });
  }
  const crabBody = mergeColored(crabBodyParts);

  // Emerald velvet double-breasted aristocrat coat + flared coattails + jaunty Top Hat
  const crabCoat = mergeColored([
    // Velvet waistcoat hugging the lower-mid shell
    { geo: crabHelper.bandGeometry(0.18, 0.60, 0.036, 12, false), color: 0xffffff },
    // Peaked left/right velvet coat lapels framing the ivory cravat
    { geo: new THREE.BoxGeometry(0.18, 0.24, 0.08), color: 0xffffff, pos: [0.22, 0.54, 0.38], rot: [0.14, 0.36, 0.22] },
    { geo: new THREE.BoxGeometry(0.18, 0.24, 0.08), color: 0xffffff, pos: [-0.22, 0.54, 0.38], rot: [0.14, -0.36, -0.22] },
    // Flared twin coattails at the back
    { geo: new THREE.BoxGeometry(0.24, 0.34, 0.07), color: 0xffffff, pos: [0.16, 0.12, -0.40], rot: [0.22, 0.14, -0.08] },
    { geo: new THREE.BoxGeometry(0.24, 0.34, 0.07), color: 0xffffff, pos: [-0.16, 0.12, -0.40], rot: [0.22, -0.14, 0.08] },
    // Dapper Baron Top Hat (tilted slightly on the carapace crown)
    { geo: new THREE.CylinderGeometry(0.32, 0.32, 0.045, 22), color: 0xffffff, pos: [-0.02, 0.99, -0.02], rot: [0.04, 0, 0.07], scale: [1.06, 1, 0.96] },
    { geo: new THREE.CylinderGeometry(0.235, 0.195, 0.44, 22), color: 0xffffff, pos: [-0.035, 1.22, -0.02], rot: [0.04, 0, 0.07] },
  ]);

  // Gilded wealth trim: hatband + buckle, monocle + chain, watch-chain & coat buttons
  const watchCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.24, 0.44, 0.43),
    new THREE.Vector3(-0.08, 0.33, 0.46),
    new THREE.Vector3(0.08, 0.33, 0.46),
    new THREE.Vector3(0.24, 0.44, 0.43),
  ]);
  const monocleChain = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.34, 1.11, 0.25),
    new THREE.Vector3(-0.42, 0.92, 0.32),
    new THREE.Vector3(-0.32, 0.64, 0.40),
  ]);
  const crabTrim = mergeColored([
    // Gold hatband & front buckle
    { geo: new THREE.CylinderGeometry(0.206, 0.202, 0.085, 22), color: 0xffffff, pos: [-0.022, 1.055, -0.02], rot: [0.04, 0, 0.07] },
    { geo: new THREE.BoxGeometry(0.11, 0.095, 0.05), color: 0xffffff, pos: [-0.02, 1.06, 0.18], rot: [0.04, 0, 0.07] },
    // Gleaming gold monocle around the right eyestalk + fine chain
    { geo: new THREE.TorusGeometry(0.095, 0.016, 8, 22), color: 0xffffff, pos: [-0.25, 1.13, 0.275], rot: [0, -0.18, 0] },
    { geo: new THREE.TubeGeometry(monocleChain, 14, 0.011, 6, false), color: 0xffffff },
    // Gold pocket-watch chain swagged across the waistcoat
    { geo: new THREE.TubeGeometry(watchCurve, 18, 0.016, 6, false), color: 0xffffff },
    // 6 gleaming double-breasted gold waistcoat buttons
    { geo: new THREE.SphereGeometry(0.028, 10, 8), color: 0xffffff, pos: [0.13, 0.48, 0.445] },
    { geo: new THREE.SphereGeometry(0.028, 10, 8), color: 0xffffff, pos: [-0.13, 0.48, 0.445] },
    { geo: new THREE.SphereGeometry(0.028, 10, 8), color: 0xffffff, pos: [0.13, 0.36, 0.46] },
    { geo: new THREE.SphereGeometry(0.028, 10, 8), color: 0xffffff, pos: [-0.13, 0.36, 0.46] },
    { geo: new THREE.SphereGeometry(0.028, 10, 8), color: 0xffffff, pos: [0.13, 0.25, 0.45] },
    { geo: new THREE.SphereGeometry(0.028, 10, 8), color: 0xffffff, pos: [-0.13, 0.25, 0.45] },
  ]);

  // Crisp ivory cravat with ruby stickpin + magnificent curled aristocrat mustache
  const stacheL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.01, 0.76, 0.415),
    new THREE.Vector3(0.13, 0.77, 0.435),
    new THREE.Vector3(0.24, 0.73, 0.395),
    new THREE.Vector3(0.29, 0.79, 0.355),
  ]);
  const stacheR = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.01, 0.76, 0.415),
    new THREE.Vector3(-0.13, 0.77, 0.435),
    new THREE.Vector3(-0.24, 0.73, 0.395),
    new THREE.Vector3(-0.29, 0.79, 0.355),
  ]);
  const crabDetail = mergeColored([
    // Ivory ruffled cravat / ascot
    { geo: new THREE.ConeGeometry(0.13, 0.24, 8), color: 0xfff5e4, pos: [0, 0.50, 0.42], rot: [Math.PI, 0, 0], scale: [1.0, 1, 0.45] },
    { geo: new THREE.SphereGeometry(0.08, 12, 10), color: 0xfff5e4, pos: [0, 0.60, 0.42], scale: [1.2, 0.72, 0.6] },
    // Ruby cravat stickpin
    { geo: new THREE.OctahedronGeometry(0.036, 0), color: 0xd9183b, pos: [0, 0.57, 0.47], scale: [0.85, 1.15, 0.55] },
    // Curled ivory baron mustache
    { geo: new THREE.TubeGeometry(stacheL, 14, 0.034, 8, false), color: 0xfff7e8 },
    { geo: new THREE.TubeGeometry(stacheR, 14, 0.034, 8, false), color: 0xfff7e8 },
    // Monocle cyan glass tint sheen dot
    { geo: new THREE.CylinderGeometry(0.082, 0.082, 0.01, 18), color: 0x9ef5ff, pos: [-0.25, 1.13, 0.272], rot: [Math.PI / 2, 0, -0.18], scale: [0.55, 1, 0.22] },
  ]);

  const { eyes: crabEyes, xeyes: crabXeyes } = buildEyePair(
    [0.25, 1.13, 0.265],
    [-0.25, 1.13, 0.265],
    { eyeScale: [0.082, 0.088, 0.042], irisColor: 0x1b6e4b, yaw: 0.18, zOff: 0.03 },
  );

  // Oversized snapping crab pincer claws (replaces gloves on Baron Crab!)
  function buildCrabClaw(side) {
    const outerPinch = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-side * 0.04, 0.08, 0),
      new THREE.Vector3(-side * 0.16, 0.24, 0.02),
      new THREE.Vector3(-side * 0.06, 0.40, 0.03),
      new THREE.Vector3(side * 0.06, 0.44, 0.02),
    ]);
    const innerPinch = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.09, 0.06, 0.02),
      new THREE.Vector3(side * 0.17, 0.20, 0.03),
      new THREE.Vector3(side * 0.11, 0.32, 0.02),
    ]);
    return mergeColored([
      // Chunky crustacean claw palm
      { geo: new THREE.SphereGeometry(0.185, 16, 12), color: 0xffffff, pos: [0, 0.02, 0], scale: [1.05, 1.15, 0.85] },
      // Curved main upper pincer blade
      { geo: new THREE.TubeGeometry(outerPinch, 16, 0.072, 10, false), color: 0xffffff },
      { geo: new THREE.ConeGeometry(0.066, 0.14, 8), color: 0xffffff, pos: [side * 0.09, 0.44, 0.02], rot: [0, 0, -side * 1.4] },
      // Movable thumb pincer
      { geo: new THREE.TubeGeometry(innerPinch, 12, 0.056, 8, false), color: 0xffffff },
      { geo: new THREE.ConeGeometry(0.052, 0.11, 8), color: 0xffffff, pos: [side * 0.08, 0.34, 0.02], rot: [0, 0, side * 0.6] },
    ]);
  }
  const crabClawL = buildCrabClaw(1);
  const crabClawR = buildCrabClaw(-1);
  const crabCuff = mergeColored([
    { geo: new THREE.CylinderGeometry(0.145, 0.155, 0.11, 16), color: 0xffffff, pos: [0, -0.15, 0] },
    { geo: new THREE.TorusGeometry(0.155, 0.024, 6, 18), color: 0xffffff, pos: [0, -0.10, 0], rot: [Math.PI / 2, 0, 0] },
  ]);

  // =========================================================================
  // 3. SPONGE DIVER ("sponge") — organic sea-sponge diver in brass & teal gear
  // =========================================================================
  const spongeProfile = [
    [0.0, -0.09], [0.30, -0.07], [0.46, 0.04], [0.53, 0.24], [0.56, 0.48],
    [0.54, 0.72], [0.52, 0.94], [0.48, 1.14], [0.36, 1.28], [0.18, 1.35], [0.0, 1.37],
  ];
  const spongeHelper = makeProfileHelper(spongeProfile, 0.88);
  const spongeBody = buildOrganicSpongeBody(spongeHelper);
  const spongeTrunks = spongeHelper.bandGeometry(-0.09, 0.29, 0.028, 14, true);

  // Sculpted 3D sea-sponge pores / oscula rims scattered over crown, sides & back
  const poreParts = [];
  let pSeed = 53;
  const pRnd = () => { pSeed = (pSeed * 16807) % 2147483647; return pSeed / 2147483647; };
  for (let i = 0; i < 34; i++) {
    const y = 0.36 + pRnd() * 0.92;
    const a = pRnd() * Math.PI * 2;
    const frontDiff = Math.abs(((a + Math.PI) % (Math.PI * 2)) - Math.PI);
    // Keep front face, forehead goggles, and chest gauge zone clean
    if (frontDiff < 0.85 && y > 0.34 && y < 1.24) continue;
    const p = spongeHelper.surfacePoint(y, a, -0.008);
    const r = 0.032 + pRnd() * 0.028;
    const rotY = a;
    const rotX = y > 1.1 ? -0.55 : 0;
    poreParts.push({
      geo: new THREE.TorusGeometry(r, r * 0.34, 6, 12), color: 0xffffff,
      pos: [p.x, p.y, p.z], rot: [rotX, rotY, 0],
    });
    poreParts.push({
      geo: new THREE.SphereGeometry(r * 0.78, 8, 6), color: 0x7d4008,
      pos: [p.x * 0.97, p.y, p.z * 0.97], scale: [1, 1, 0.4],
    });
  }
  const spongePores = mergeColored(poreParts);

  // Deep-teal neoprene diving harness straps + goggle rubber band
  const spongeGear = mergeColored([
    // Crisscross front harness straps
    { geo: new THREE.BoxGeometry(0.085, 0.42, 0.045), color: 0xffffff, pos: [0.22, 0.46, 0.46], rot: [0.12, 0.34, 0.14] },
    { geo: new THREE.BoxGeometry(0.085, 0.42, 0.045), color: 0xffffff, pos: [-0.22, 0.46, 0.46], rot: [0.12, -0.34, -0.14] },
    // Back harness straps supporting twin tanks
    { geo: new THREE.BoxGeometry(0.09, 0.46, 0.05), color: 0xffffff, pos: [0.20, 0.48, -0.45], rot: [-0.08, -0.25, -0.10] },
    { geo: new THREE.BoxGeometry(0.09, 0.46, 0.05), color: 0xffffff, pos: [-0.20, 0.48, -0.45], rot: [-0.08, 0.25, 0.10] },
    // Rubber goggle head-strap wrapping around the sponge forehead
    { geo: new THREE.TorusGeometry(0.47, 0.032, 6, 28), color: 0xffffff, pos: [0, 1.15, -0.02], rot: [Math.PI / 2 - 0.12, 0, 0], scale: [1.0, 0.90, 1] },
  ]);

  // Antique brass diving breastplate yoke + forehead brass diving goggles
  const spongeBrassParts = [
    // Riveted brass diving shoulder yoke collar wrapping boldly around the sponge torso
    { geo: new THREE.TorusGeometry(0.54, 0.068, 10, 28), color: 0xffffff, pos: [0, 0.61, 0], rot: [Math.PI / 2, 0, 0], scale: [1.04, 0.92, 1] },
    // Forehead vintage brass diving goggles barrels + nose bridge
    { geo: new THREE.CylinderGeometry(0.115, 0.12, 0.09, 18), color: 0xffffff, pos: [0.16, 1.16, 0.39], rot: [Math.PI / 2 - 0.18, 0.24, 0] },
    { geo: new THREE.CylinderGeometry(0.115, 0.12, 0.09, 18), color: 0xffffff, pos: [-0.16, 1.16, 0.39], rot: [Math.PI / 2 - 0.18, -0.24, 0] },
    { geo: new THREE.BoxGeometry(0.12, 0.038, 0.045), color: 0xffffff, pos: [0, 1.17, 0.44] },
  ];
  // Rivets around the brass diving yoke
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    spongeBrassParts.push({
      geo: new THREE.SphereGeometry(0.028, 8, 6), color: 0xffffff,
      pos: [Math.sin(a) * 0.58, 0.65, Math.cos(a) * 0.52],
    });
  }
  const spongeBrass = mergeColored(spongeBrassParts);

  // Glossy seafoam goggle lenses + coral chest depth-gauge (vertex-colored detailMat)
  const spongeDetail = mergeColored([
    { geo: new THREE.CylinderGeometry(0.092, 0.092, 0.03, 16), color: 0x8ff2ff, pos: [0.16, 1.165, 0.43], rot: [Math.PI / 2 - 0.18, 0.24, 0] },
    { geo: new THREE.CylinderGeometry(0.092, 0.092, 0.03, 16), color: 0x8ff2ff, pos: [-0.16, 1.165, 0.43], rot: [Math.PI / 2 - 0.18, -0.24, 0] },
    // Specular white cartoon lens glints
    { geo: new THREE.BoxGeometry(0.06, 0.018, 0.015), color: 0xffffff, pos: [0.13, 1.19, 0.452], rot: [-0.18, 0.24, 0.55] },
    { geo: new THREE.BoxGeometry(0.06, 0.018, 0.015), color: 0xffffff, pos: [-0.19, 1.19, 0.452], rot: [-0.18, -0.24, 0.55] },
    // Chest depth-gauge medallion
    { geo: new THREE.CylinderGeometry(0.08, 0.08, 0.04, 16), color: 0xdba43b, pos: [0, 0.46, 0.50], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.058, 0.058, 0.044, 14), color: 0xfff7e6, pos: [0, 0.46, 0.504], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.BoxGeometry(0.05, 0.012, 0.014), color: 0xef5b3c, pos: [0.012, 0.47, 0.528], rot: [0, 0, 0.5] },
  ]);

  // Twin vintage brass back scuba tanks + valve manifold + looping air hose (separate sub-mesh for bouncy bob!)
  const hoseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.15, 0.52, -0.02),
    new THREE.Vector3(-0.34, 0.58, 0.06),
    new THREE.Vector3(-0.44, 0.36, 0.28),
    new THREE.Vector3(-0.32, 0.14, 0.42),
  ]);
  const spongeTanks = mergeColored([
    // Left & right brass air cylinders (relative to tank pivot at (0, 0.50, -0.49))
    { geo: new THREE.CapsuleGeometry(0.115, 0.36, 8, 16), color: 0xdba43b, pos: [0.15, 0.18, 0] },
    { geo: new THREE.CapsuleGeometry(0.115, 0.36, 8, 16), color: 0xdba43b, pos: [-0.15, 0.18, 0] },
    // Tank bands (deep teal)
    { geo: new THREE.CylinderGeometry(0.123, 0.123, 0.055, 16), color: 0x167a8a, pos: [0.15, 0.28, 0] },
    { geo: new THREE.CylinderGeometry(0.123, 0.123, 0.055, 16), color: 0x167a8a, pos: [-0.15, 0.28, 0] },
    { geo: new THREE.CylinderGeometry(0.123, 0.123, 0.055, 16), color: 0x167a8a, pos: [0.15, 0.04, 0] },
    { geo: new THREE.CylinderGeometry(0.123, 0.123, 0.055, 16), color: 0x167a8a, pos: [-0.15, 0.04, 0] },
    // Top manifold bar & coral-orange valve knobs
    { geo: new THREE.CylinderGeometry(0.032, 0.032, 0.32, 10), color: 0xffe29c, pos: [0, 0.50, 0], rot: [0, 0, Math.PI / 2] },
    { geo: new THREE.TorusGeometry(0.052, 0.015, 6, 12), color: 0xef5b3c, pos: [0.15, 0.53, 0], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.TorusGeometry(0.052, 0.015, 6, 12), color: 0xef5b3c, pos: [-0.15, 0.53, 0], rot: [Math.PI / 2, 0, 0] },
    // Curved breathing air-hose arching over the shoulder
    { geo: new THREE.TubeGeometry(hoseCurve, 18, 0.028, 8, false), color: 0x1f3640 },
  ]);

  const spongeCheeks = mergeColored([
    { geo: new THREE.SphereGeometry(1, 12, 8), color: 0xffffff, pos: [0.24, 0.84, 0.42], rot: [0, 0.42, 0], scale: [0.072, 0.042, 0.024] },
    { geo: new THREE.SphereGeometry(1, 12, 8), color: 0xffffff, pos: [-0.24, 0.84, 0.42], rot: [0, -0.42, 0], scale: [0.072, 0.042, 0.024] },
  ]);

  const { eyes: spongeEyes, xeyes: spongeXeyes } = buildEyePair(
    [0.145, 0.94, 0.445],
    [-0.145, 0.94, 0.445],
    { eyeScale: [0.088, 0.104, 0.046], irisColor: 0x129eb5, yaw: 0.24, zOff: 0.032 },
  );

  // =========================================================================
  // 4. ASTRO SQUIRREL ("squirrel") — sleek space-diver suit, dome & bushy tail
  // =========================================================================
  const squirrelProfile = [
    [0.0, -0.09], [0.26, -0.07], [0.37, 0.02], [0.40, 0.20], [0.42, 0.44],
    [0.43, 0.64], [0.36, 0.78], [0.24, 0.84], [0.0, 0.86],
  ];
  const squirrelHelper = makeProfileHelper(squirrelProfile, 0.86);
  const squirrelBody = squirrelHelper.bodyGeometry(36, 30);
  const squirrelTrunks = squirrelHelper.bandGeometry(-0.09, 0.28, 0.026, 14, true);

  // Cobalt astro-suit locking collar, chest life-support housing, shoulder pads & oxygen thruster pack
  const squirrelSuit = mergeColored([
    // Heavy circular astro-helmet locking collar ring
    { geo: new THREE.TorusGeometry(0.37, 0.062, 10, 28), color: 0xffffff, pos: [0, 0.79, 0.02], rot: [Math.PI / 2, 0, 0] },
    // Front chest life-support control module
    { geo: new THREE.BoxGeometry(0.32, 0.26, 0.12), color: 0xffffff, pos: [0, 0.51, 0.34] },
    // Sleek cobalt shoulder armor caps
    { geo: new THREE.SphereGeometry(0.16, 12, 10), color: 0xffffff, pos: [0.39, 0.64, 0], scale: [1.0, 0.82, 0.95] },
    { geo: new THREE.SphereGeometry(0.16, 12, 10), color: 0xffffff, pos: [-0.39, 0.64, 0], scale: [1.0, 0.82, 0.95] },
    // Compact upper-back oxygen thruster pack (sits neatly above the squirrel tail pivot)
    { geo: new THREE.BoxGeometry(0.34, 0.34, 0.16), color: 0xffffff, pos: [0, 0.56, -0.35] },
    { geo: new THREE.CylinderGeometry(0.055, 0.075, 0.12, 12), color: 0xffffff, pos: [0.11, 0.36, -0.37] },
    { geo: new THREE.CylinderGeometry(0.055, 0.075, 0.12, 12), color: 0xffffff, pos: [-0.11, 0.36, -0.37] },
  ]);

  // Chest telemetry dials, thruster cyan glow & cream muzzle/ears/nose inside the dome
  const squirrelDetail = mergeColored([
    // Chest telemetry screen & amber indicator bars
    { geo: new THREE.BoxGeometry(0.22, 0.10, 0.03), color: 0x162447, pos: [0, 0.55, 0.40] },
    { geo: new THREE.BoxGeometry(0.07, 0.04, 0.036), color: 0x2be0d8, pos: [-0.055, 0.55, 0.402] },
    { geo: new THREE.BoxGeometry(0.07, 0.04, 0.036), color: 0xffb533, pos: [0.055, 0.55, 0.402] },
    { geo: new THREE.CylinderGeometry(0.036, 0.036, 0.03, 12), color: 0xffb533, pos: [0, 0.44, 0.40], rot: [Math.PI / 2, 0, 0] },
    // Back thruster nozzle glow cores
    { geo: new THREE.CylinderGeometry(0.042, 0.042, 0.03, 10), color: 0x2be0d8, pos: [0.11, 0.30, -0.37] },
    { geo: new THREE.CylinderGeometry(0.042, 0.042, 0.03, 10), color: 0x2be0d8, pos: [-0.11, 0.30, -0.37] },
    // Cream-ivory squirrel muzzle & inner ear patches (inside helmet)
    { geo: new THREE.SphereGeometry(0.115, 14, 10), color: 0xfbe5c8, pos: [0, 0.97, 0.19], scale: [1.18, 0.80, 0.72] },
    { geo: new THREE.SphereGeometry(0.036, 10, 8), color: 0x2b1410, pos: [0, 1.015, 0.268], scale: [1.15, 0.78, 0.8] },
    { geo: new THREE.ConeGeometry(0.048, 0.13, 6), color: 0xfbe5c8, pos: [0.145, 1.29, 0.055], rot: [0.12, 0, -0.26], scale: [0.85, 1, 0.42] },
    { geo: new THREE.ConeGeometry(0.048, 0.13, 6), color: 0xfbe5c8, pos: [-0.145, 1.29, 0.055], rot: [0.12, 0, 0.26], scale: [0.85, 1, 0.42] },
    // Dark russet ear-tip tufts
    { geo: new THREE.ConeGeometry(0.034, 0.08, 6), color: 0x6e250e, pos: [0.175, 1.40, 0.03], rot: [0.05, 0, -0.30] },
    { geo: new THREE.ConeGeometry(0.034, 0.08, 6), color: 0x6e250e, pos: [-0.175, 1.40, 0.03], rot: [0.05, 0, 0.30] },
  ]);

  // Stylized tufted fox-squirrel head (tinted by furMat, turns crimson in Devil Mode!)
  const squirrelHead = mergeColored([
    // Sculpted squirrel cranium
    { geo: new THREE.SphereGeometry(0.24, 18, 14), color: 0xffffff, pos: [0, 1.07, 0.02], scale: [1.02, 0.96, 0.98] },
    // Fluffy pointed cheek tufts on both sides
    { geo: new THREE.ConeGeometry(0.085, 0.16, 7), color: 0xffffff, pos: [0.22, 1.00, 0.05], rot: [0.1, 0, -1.35] },
    { geo: new THREE.ConeGeometry(0.085, 0.16, 7), color: 0xffffff, pos: [-0.22, 1.00, 0.05], rot: [0.1, 0, 1.35] },
    // Tall pointed squirrel ears tucked inside the dome
    { geo: new THREE.ConeGeometry(0.078, 0.22, 7), color: 0xffffff, pos: [0.15, 1.29, 0.03], rot: [0.08, 0, -0.26], scale: [0.95, 1, 0.62] },
    { geo: new THREE.ConeGeometry(0.078, 0.22, 7), color: 0xffffff, pos: [-0.15, 1.29, 0.03], rot: [0.08, 0, 0.26], scale: [0.95, 1, 0.62] },
  ]);

  // Translucent cyan astro-dome glass helmet sphere
  const squirrelDome = new THREE.SphereGeometry(0.42, 26, 20);
  squirrelDome.translate(0, 1.12, 0.02);

  // Glossy white glass-glint crescent & external cyan/gold helmet visor arch + twin comms antennas
  const squirrelDomeRim = mergeColored([
    // Symmetric over-the-top structural visor arch rib spanning cleanly from ear-pod to ear-pod
    { geo: new THREE.TorusGeometry(0.43, 0.028, 8, 28, Math.PI), color: 0xffffff, pos: [0, 1.12, 0.02], rot: [0.16, 0, 0] },
    // Side comms ear-pods on the outside of the helmet
    { geo: new THREE.CylinderGeometry(0.075, 0.075, 0.065, 14), color: 0xffffff, pos: [0.42, 1.10, 0.02], rot: [0, 0, Math.PI / 2] },
    { geo: new THREE.CylinderGeometry(0.075, 0.075, 0.065, 14), color: 0xffffff, pos: [-0.42, 1.10, 0.02], rot: [0, 0, Math.PI / 2] },
    // Twin vertical space-diver comms antennas with glowing beacon tips
    { geo: new THREE.CylinderGeometry(0.012, 0.016, 0.28, 8), color: 0xffffff, pos: [0.44, 1.27, 0.0], rot: [0, 0, -0.10] },
    { geo: new THREE.CylinderGeometry(0.012, 0.016, 0.28, 8), color: 0xffffff, pos: [-0.44, 1.27, 0.0], rot: [0, 0, 0.10] },
    { geo: new THREE.SphereGeometry(0.032, 10, 8), color: 0xffffff, pos: [0.455, 1.42, 0.0] },
    { geo: new THREE.SphereGeometry(0.032, 10, 8), color: 0xffffff, pos: [-0.455, 1.42, 0.0] },
    // Collar docking clasps
    { geo: new THREE.BoxGeometry(0.11, 0.065, 0.07), color: 0xffffff, pos: [0, 0.79, 0.42] },
    { geo: new THREE.BoxGeometry(0.09, 0.06, 0.06), color: 0xffffff, pos: [0.35, 0.79, 0.20], rot: [0, 0.9, 0] },
    { geo: new THREE.BoxGeometry(0.09, 0.06, 0.06), color: 0xffffff, pos: [-0.35, 0.79, 0.20], rot: [0, -0.9, 0] },
  ]);

  // Curved glossy white highlight streak on the upper-left glass dome
  const glintCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.26, 1.24, 0.29),
    new THREE.Vector3(-0.18, 1.37, 0.26),
    new THREE.Vector3(-0.04, 1.45, 0.20),
  ]);
  const squirrelDomeGlint = mergeColored([
    { geo: new THREE.TubeGeometry(glintCurve, 12, 0.022, 6, false), color: 0xffffff },
    { geo: new THREE.SphereGeometry(0.024, 8, 6), color: 0xffffff, pos: [-0.29, 1.15, 0.31] },
  ]);

  // Giant sweeping S-curved bushy squirrel tail (relative to tail pivot at (0, 0.16, -0.34))
  const sqTailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.0, 0.0),
    new THREE.Vector3(0, 0.04, -0.24),
    new THREE.Vector3(0, 0.34, -0.46),
    new THREE.Vector3(0, 0.72, -0.44),
    new THREE.Vector3(0, 0.94, -0.24),
    new THREE.Vector3(0, 0.88, -0.10),
  ]);
  const sqTailParts = [
    { geo: new THREE.TubeGeometry(sqTailCurve, 24, 0.115, 12, false), color: 0xffffff },
  ];
  // Layered fluffy fur puffs along the upper sweep for a lush tapered bushy silhouette
  const puffStops = [
    [0.30, 0.125], [0.46, 0.16], [0.62, 0.185], [0.78, 0.175], [0.92, 0.14], [1.0, 0.095],
  ];
  for (const [t, r] of puffStops) {
    const pt = sqTailCurve.getPoint(t);
    sqTailParts.push({
      geo: new THREE.SphereGeometry(r, 12, 10), color: 0xffffff,
      pos: [pt.x, pt.y, pt.z], scale: [0.92, 1.05, 1.08],
    });
  }
  const squirrelTail = mergeColored(sqTailParts);

  // Cream-ivory fluffy underside highlight stripe along the tail
  const sqStripeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.02, -0.16),
    new THREE.Vector3(0, 0.30, -0.36),
    new THREE.Vector3(0, 0.66, -0.33),
    new THREE.Vector3(0, 0.83, -0.18),
  ]);
  const squirrelTailStripe = mergeColored([
    { geo: new THREE.TubeGeometry(sqStripeCurve, 18, 0.068, 8, false), color: 0xfbe5c8 },
  ]);

  // Orbital thruster-stabilizer ring encircling the mid-tail (centered at its own sub-pivot!)
  const squirrelTailRing = mergeColored([
    { geo: new THREE.TorusGeometry(0.24, 0.024, 8, 24), color: 0x2be0d8 },
    { geo: new THREE.BoxGeometry(0.06, 0.06, 0.05), color: 0xffb533, pos: [0.24, 0, 0] },
    { geo: new THREE.BoxGeometry(0.06, 0.06, 0.05), color: 0xffb533, pos: [-0.24, 0, 0] },
    { geo: new THREE.BoxGeometry(0.06, 0.06, 0.05), color: 0xffb533, pos: [0, 0.24, 0] },
  ]);

  const { eyes: squirrelEyes, xeyes: squirrelXeyes } = buildEyePair(
    [0.095, 1.09, 0.228],
    [-0.095, 1.09, 0.228],
    { eyeScale: [0.066, 0.078, 0.036], irisColor: 0xd97b18, pupilScale: [0.021, 0.026, 0.013], yaw: 0.24, zOff: 0.026 },
  );

  cachedExtra = {
    knightBody, knightTrunks, knightArmor, knightCape, knightTrim, knightCheeks,
    knightEyes, knightXeyes, knightGauntletMain, knightGauntletTrim,
    crabBody, crabTrunks, crabCoat, crabTrim, crabDetail, crabEyes, crabXeyes,
    crabClawL, crabClawR, crabCuff,
    spongeBody, spongeTrunks, spongePores, spongeGear, spongeBrass, spongeDetail,
    spongeTanks, spongeCheeks, spongeEyes, spongeXeyes,
    squirrelBody, squirrelTrunks, squirrelSuit, squirrelDetail, squirrelHead,
    squirrelDome, squirrelDomeRim, squirrelDomeGlint, squirrelTail, squirrelTailStripe,
    squirrelTailRing, squirrelEyes, squirrelXeyes,
  };
  return cachedExtra;
}
