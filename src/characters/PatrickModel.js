// Player character: an ORIGINAL masked sea-star wrestler ("Patrick" is only the project's working name).
// Design: tangerine sea star with a V-shaped torso, crimson luchador-style mask, purple flame trunks,
// red boxing gloves and red boots. Built from primitives at runtime. Faces +Z, feet at y = 0.
import * as THREE from 'three';
import { toonMat, addOutline, mergeColored, limbGeometry } from '../render/toon.js';
import { trunksTexture } from '../render/textures.js';
import { damp, clamp } from '../core/rng.js';

const BODY = 0xff8a3d;
const BODY_DEVIL = 0xd8203a;
const MASK = 0xc8102e;
const TRIM = 0xfff4e0;
const GLOVE = 0xe8232f;
const OUTLINE = 0x3a1030;
const HIP_Y = 0.5;
const Z_SQUASH = 0.86;

// Body profile relative to the hips pivot: [radius, y]. Broad chest, narrow waist (wrestler V-shape).
const PROFILE = [[0.0, -0.1], [0.3, -0.085], [0.44, -0.02], [0.49, 0.12], [0.48, 0.28], [0.54, 0.46], [0.6, 0.62],
  [0.56, 0.78], [0.45, 0.95], [0.34, 1.1], [0.235, 1.25], [0.135, 1.39], [0.055, 1.5], [0.0, 1.55]];

function profileCurve() {
  return new THREE.SplineCurve(PROFILE.map(([r, y]) => new THREE.Vector2(r, y)));
}
const _curvePts = profileCurve().getPoints(80);
/** Body radius at local height y (hips space). */
function radiusAt(y) {
  for (let i = 0; i < _curvePts.length - 1; i++) {
    const a = _curvePts[i], b = _curvePts[i + 1];
    if ((y >= a.y && y <= b.y) || (y <= a.y && y >= b.y)) {
      const t = (y - a.y) / ((b.y - a.y) || 1e-6);
      return a.x + (b.x - a.x) * t;
    }
  }
  return 0;
}
/** Point on the surface at height y and horizontal angle `ang` (0 = straight ahead, +ang toward +X). */
function surfacePoint(y, ang = 0, inset = 0) {
  const r = radiusAt(y) - inset;
  return new THREE.Vector3(Math.sin(ang) * r, y, Math.cos(ang) * r * Z_SQUASH);
}
/** Lathe band hugging the body between y0 and y1 with an offset. */
function bandGeometry(y0, y1, offset, steps = 16, closeBottom = false) {
  const prof = [];
  for (let i = 0; i <= steps; i++) {
    const y = y0 + (i / steps) * (y1 - y0);
    prof.push(new THREE.Vector2(Math.max(0.001, radiusAt(y) + offset), y));
  }
  if (closeBottom) { prof[0].x = 0.06; prof[0].y = y0 - 0.015; }
  const g = new THREE.LatheGeometry(prof, 40);
  g.scale(1, 1, Z_SQUASH); g.computeVertexNormals();
  return g;
}

let cachedGeo = null;
function buildGeometries() {
  if (cachedGeo) return cachedGeo;
  const bodyPts = profileCurve().getPoints(40).map((v) => new THREE.Vector2(Math.max(0, v.x), v.y));
  const body = new THREE.LatheGeometry(bodyPts, 40);
  body.scale(1, 1, Z_SQUASH); body.computeVertexNormals();

  const trunks = bandGeometry(-0.1, 0.24, 0.028, 14, true);
  // Mask: covers the upper star point down to just below the eyes, open at the very tip.
  const mask = bandGeometry(0.86, 1.47, 0.018, 18);

  const arm = limbGeometry(0.22, 0.12, 0.6, 16);
  arm.translate(0, -0.06, 0);
  const leg = limbGeometry(0.22, 0.15, 0.42, 16);

  // Boot (built along +Y like the leg, then shares the leg mesh rotation).
  const boot = mergeColored([
    { geo: new THREE.CylinderGeometry(0.175, 0.19, 0.26, 18), color: GLOVE, pos: [0, 0.33, 0] },
    { geo: new THREE.CylinderGeometry(0.215, 0.215, 0.07, 18), color: 0x2a1a24, pos: [0, 0.465, 0] },
    { geo: new THREE.TorusGeometry(0.182, 0.022, 6, 20), color: TRIM, pos: [0, 0.23, 0], rot: [Math.PI / 2, 0, 0] },
  ]);
  // Boxing glove (child of the arm pivot at the arm tip).
  const glove = mergeColored([
    { geo: new THREE.SphereGeometry(0.175, 18, 14), color: GLOVE, scale: [1, 1.12, 1.05] },
    { geo: new THREE.SphereGeometry(0.075, 10, 8), color: GLOVE, pos: [0.12, -0.04, 0.07] },
    { geo: new THREE.CylinderGeometry(0.13, 0.15, 0.1, 16), color: TRIM, pos: [0, -0.17, 0] },
  ]);

  // Eyes (whites + gold irises + pupils), trimmed by white flame-shaped mask outlines.
  const eyeY = 1.05;
  const eyeParts = [];
  for (const s of [-1, 1]) {
    const p = surfacePoint(eyeY, s * 0.27, 0.0);
    eyeParts.push({ geo: new THREE.SphereGeometry(1, 18, 14), color: 0xffffff, pos: [p.x, p.y, p.z], scale: [0.09, 0.115, 0.05], rot: [0, s * 0.27, 0] });
    const ip = surfacePoint(eyeY - 0.015, s * 0.245, -0.035);
    eyeParts.push({ geo: new THREE.SphereGeometry(1, 12, 10), color: 0xf2b630, pos: [ip.x, ip.y, ip.z], scale: [0.042, 0.05, 0.02] });
    const pp = surfacePoint(eyeY - 0.015, s * 0.245, -0.048);
    eyeParts.push({ geo: new THREE.SphereGeometry(1, 10, 8), color: 0x111111, pos: [pp.x, pp.y, pp.z], scale: [0.022, 0.028, 0.012] });
  }
  const eyes = mergeColored(eyeParts);
  const trimParts = [];
  for (const s of [-1, 1]) {
    const p = surfacePoint(eyeY, s * 0.27, -0.012);
    trimParts.push({ geo: new THREE.TorusGeometry(1, 0.16, 6, 24), color: TRIM, pos: [p.x, p.y, p.z], rot: [0, s * 0.27, 0], scale: [0.115, 0.14, 0.12] });
  }
  // centre stripe running from the brow line up to the tip of the mask
  const stripePts = [];
  for (let i = 0; i <= 12; i++) { const y = 1.24 + (i / 12) * 0.22; stripePts.push(surfacePoint(y, 0, -0.026)); }
  trimParts.push({ geo: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(stripePts), 20, 0.028, 6, false), color: TRIM });
  // lower trim line of the mask
  const lowPts = [];
  for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI * 2; lowPts.push(surfacePoint(0.875, a, -0.024)); }
  trimParts.push({ geo: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lowPts, true), 60, 0.018, 5, true), color: TRIM });
  const trim = mergeColored(trimParts);

  // Dead eyes: two X marks.
  const xParts = [];
  for (const s of [-1, 1]) {
    const p = surfacePoint(eyeY, s * 0.27, -0.04);
    for (const r of [0.75, -0.75]) xParts.push({ geo: new THREE.BoxGeometry(0.15, 0.03, 0.02), color: 0x111111, pos: [p.x, p.y, p.z], rot: [0, s * 0.27, r] });
  }
  const xeyes = mergeColored(xParts);

  // Flame-shaped brow ridges of the mask (rotate for expressions).
  const brow = new THREE.CapsuleGeometry(0.03, 0.11, 4, 8);
  brow.rotateZ(Math.PI / 2);

  // Mouth: toothy grin (always shows teeth; scales open for shouting).
  const mouth = mergeColored([
    { geo: new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), color: 0x4a0d1c, scale: [0.17, 0.12, 0.06] },
    { geo: new THREE.SphereGeometry(1, 14, 8), color: 0xff7a8a, pos: [0, -0.075, 0.012], scale: [0.08, 0.03, 0.03] },
    { geo: new THREE.BoxGeometry(0.25, 0.034, 0.024), color: 0xffffff, pos: [0, -0.012, 0.032] },
    { geo: new THREE.BoxGeometry(0.008, 0.034, 0.03), color: 0xd9d2c8, pos: [-0.05, -0.012, 0.034] },
    { geo: new THREE.BoxGeometry(0.008, 0.034, 0.03), color: 0xd9d2c8, pos: [0.05, -0.012, 0.034] },
  ]);

  // Speckles: tube-foot bumps scattered over the torso (real sea stars are bumpy).
  const spots = [];
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 46; i++) {
    const y = 0.3 + rnd() * 0.52;
    const a = rnd() * Math.PI * 2;
    if (Math.abs(((a + Math.PI) % (Math.PI * 2)) - Math.PI) < 0.32 && y > 0.6) continue; // keep the mouth area clear
    const p = surfacePoint(y, a, 0.004);
    const r = 0.022 + rnd() * 0.018;
    spots.push({ geo: new THREE.SphereGeometry(r, 7, 5), color: 0xffc46b, pos: [p.x, p.y, p.z] });
  }
  const speckles = mergeColored(spots);

  const horn = limbGeometry(0.06, 0.006, 0.26, 10);
  horn.rotateZ(-0.35);
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.05, -0.25), new THREE.Vector3(0, 0.15, -0.5), new THREE.Vector3(0, 0.45, -0.58)]);
  const tail = mergeColored([
    { geo: new THREE.TubeGeometry(tailCurve, 20, 0.03, 8, false), color: 0xc4102c },
    { geo: new THREE.ConeGeometry(0.09, 0.18, 4), color: 0xc4102c, pos: [0, 0.52, -0.58], rot: [0, Math.PI / 4, 0], scale: [1, 1, 0.4] },
  ]);
  cachedGeo = { body, trunks, mask, arm, leg, boot, glove, eyes, trim, xeyes, brow, mouth, speckles, horn, tail };
  return cachedGeo;
}

const REST_L = new THREE.Vector3(0.8, -0.6, 0.02).normalize();
const REST_R = new THREE.Vector3(-0.8, -0.6, 0.02).normalize();
const _up = new THREE.Vector3(0, 1, 0);

export function createPatrick() {
  const g = buildGeometries();
  const bodyMat = toonMat(BODY, { unique: true });
  const trunksMat = toonMat(0xffffff, { map: trunksTexture(), unique: true });
  const maskMat = toonMat(MASK, { unique: true });
  const detailMat = toonMat(0xffffff, { vertexColors: true });
  const browMat = toonMat(TRIM);
  const devilMat = toonMat(0xffffff, { vertexColors: true, emissive: 0x550000, emissiveIntensity: 0.6, tag: 'devil' });

  const root = new THREE.Group(); root.name = 'PlayerSeaStar';
  const hips = new THREE.Object3D(); hips.position.y = HIP_Y; root.add(hips);
  const bodyMesh = new THREE.Mesh(g.body, bodyMat); hips.add(bodyMesh); addOutline(bodyMesh, 0.022, OUTLINE);
  const trunksMesh = new THREE.Mesh(g.trunks, trunksMat); hips.add(trunksMesh); addOutline(trunksMesh, 0.02, OUTLINE);
  const maskMesh = new THREE.Mesh(g.mask, maskMat); hips.add(maskMesh);
  const speckles = new THREE.Mesh(g.speckles, detailMat); hips.add(speckles);
  const face = new THREE.Group(); hips.add(face);
  const trim = new THREE.Mesh(g.trim, detailMat); face.add(trim);
  const eyes = new THREE.Mesh(g.eyes, detailMat); face.add(eyes);
  const eyePivot = surfacePoint(1.05, 0);
  const xeyes = new THREE.Mesh(g.xeyes, detailMat); xeyes.visible = false; face.add(xeyes);
  const browL = new THREE.Mesh(g.brow, browMat), browR = new THREE.Mesh(g.brow, browMat);
  const bl = surfacePoint(1.205, 0.28, -0.02), br = surfacePoint(1.205, -0.28, -0.02);
  browL.position.copy(bl); browR.position.copy(br);
  browL.rotation.set(0, 0.25, -0.1); browR.rotation.set(0, -0.25, 0.1);
  face.add(browL, browR);
  const mp = surfacePoint(0.74, 0, 0.0);
  const mouth = new THREE.Mesh(g.mouth, detailMat); mouth.position.copy(mp); mouth.position.z -= 0.035; face.add(mouth);

  const mkLimb = (geo, pos, mat, outlineW) => {
    const pivot = new THREE.Object3D(); pivot.position.copy(pos); hips.add(pivot);
    const m = new THREE.Mesh(geo, mat); pivot.add(m); addOutline(m, outlineW, OUTLINE);
    return { pivot, mesh: m };
  };
  const armL = mkLimb(g.arm, new THREE.Vector3(0.4, 0.64, 0), bodyMat, 0.02);
  const armR = mkLimb(g.arm, new THREE.Vector3(-0.4, 0.64, 0), bodyMat, 0.02);
  for (const arm of [armL, armR]) {
    const gl = new THREE.Mesh(g.glove, detailMat); gl.position.y = 0.6; arm.pivot.add(gl); addOutline(gl, 0.018, OUTLINE);
  }
  const legL = mkLimb(g.leg, new THREE.Vector3(0.24, 0.0, 0), bodyMat, 0.02);
  const legR = mkLimb(g.leg, new THREE.Vector3(-0.24, 0.0, 0), bodyMat, 0.02);
  // Legs hang down: geometry grows +Y, so flip the mesh.
  legL.mesh.rotation.z = Math.PI + 0.22; legR.mesh.rotation.z = Math.PI - 0.22;
  for (const leg of [legL, legR]) {
    const boot = new THREE.Mesh(g.boot, detailMat); boot.rotation.copy(leg.mesh.rotation); leg.pivot.add(boot);
    addOutline(boot, 0.015, OUTLINE);
  }
  const hornL = new THREE.Mesh(g.horn, devilMat), hornR = new THREE.Mesh(g.horn, devilMat);
  hornL.position.set(0.1, 1.33, 0.02); hornR.position.set(-0.1, 1.33, 0.02); hornR.scale.x = -1;
  hornL.visible = hornR.visible = false; hips.add(hornL, hornR);
  const tail = new THREE.Mesh(g.tail, devilMat); tail.position.set(0, 0.05, -0.42); tail.visible = false; hips.add(tail);

  root.traverse((o) => { if (o.isMesh && !o.userData.isOutline) { o.castShadow = true; o.receiveShadow = true; } });

  // ---------------- animation state ----------------
  const st = {
    phase: 0, t: 0, blinkT: 2, squash: 0, devilAmt: 0, expression: 'happy', flash: 0,
    armL: REST_L.clone(), armR: REST_R.clone(),
    legLx: 0, legRx: 0, hipY: 0, hipRX: 0, hipRZ: 0, spinY: 0, lean: 0,
  };
  const bodyC = new THREE.Color(BODY), devilC = new THREE.Color(BODY_DEVIL);
  const maskC = new THREE.Color(MASK), maskDevilC = new THREE.Color(0x1a0408);

  function setExpression(name) {
    if (st.expression === name) return;
    st.expression = name;
    const angry = name === 'angry' || name === 'devil';
    browL.rotation.set(0, 0.25, angry ? 0.42 : name === 'hurt' ? -0.42 : -0.1);
    browR.rotation.set(0, -0.25, angry ? -0.42 : name === 'hurt' ? 0.42 : 0.1);
    browL.position.y = bl.y - (angry ? 0.025 : 0); browR.position.y = br.y - (angry ? 0.025 : 0);
    const open = name === 'angry' || name === 'devil' || name === 'shout';
    mouth.scale.set(name === 'hurt' ? 0.55 : 1, open ? 1.25 : name === 'hurt' ? 0.9 : name === 'dead' ? 0.5 : 0.62, 1);
    xeyes.visible = name === 'dead'; eyes.visible = name !== 'dead';
  }

  function setDevil(on) {
    hornL.visible = hornR.visible = tail.visible = on;
  }

  /**
   * s: { speed, maxSpeed, grounded, vy, action, actionT, devil, dead, hurtT }
   * action: null | 'punchL' | 'punchR' | 'haymaker' | 'spin' | 'slam' | 'slamLand' | 'transform'
   */
  function animate(dt, s) {
    st.t += dt;
    const k = 1 - Math.exp(-20 * dt);
    const speedN = clamp(s.speed / 8, 0, 1.2);
    st.phase += dt * (4 + s.speed * 1.55);
    const ph = st.phase;
    const moving = s.grounded && s.speed > 0.3;

    // ---- targets ----
    const aL = _tmpL.copy(REST_L), aR = _tmpR.copy(REST_R);
    let tLegL = 0, tLegR = 0, hipY = 0, hipRX = 0, hipRZ = 0, lean = 0;
    const breathe = Math.sin(st.t * 2.2) * 0.012;

    if (moving) {
      const amp = 0.35 + speedN * 0.45;
      tLegL = Math.sin(ph) * amp; tLegR = -Math.sin(ph) * amp;
      hipY = Math.abs(Math.cos(ph)) * (0.035 + speedN * 0.06);
      hipRZ = Math.sin(ph) * (0.06 + speedN * 0.05);
      lean = speedN * 0.22;
      rotX(aL, Math.sin(ph) * (0.5 + speedN * 0.6)); rotX(aR, -Math.sin(ph) * (0.5 + speedN * 0.6));
    } else if (s.grounded) {
      // boxer's idle: gloves up a little, gentle bounce
      aL.set(0.62, -0.35, 0.7).normalize(); aR.set(-0.62, -0.35, 0.7).normalize();
      rotX(aL, Math.sin(st.t * 3.2) * 0.08); rotX(aR, Math.sin(st.t * 3.2 + 1.2) * 0.08);
      hipY = Math.abs(Math.sin(st.t * 3.2)) * 0.02;
      hipRZ = Math.sin(st.t * 1.1) * 0.025;
    } else {
      // airborne
      const up = s.vy > 0;
      aL.set(0.75, up ? 0.62 : 0.25, 0.1).normalize(); aR.set(-0.75, up ? 0.62 : 0.25, 0.1).normalize();
      if (!up) { aL.y += Math.sin(st.t * 30) * 0.15; aR.y -= Math.sin(st.t * 30) * 0.15; aL.normalize(); aR.normalize(); }
      tLegL = up ? -0.5 : 0.25; tLegR = up ? 0.3 : -0.25;
    }

    const a = s.action, at = s.actionT || 0;
    if (a === 'punchL' || a === 'punchR') {
      const fwd = at < 0.25 ? -0.2 : 1;
      const dir = _tmpP.set(a === 'punchL' ? 0.18 : -0.18, 0.08, fwd).normalize();
      if (a === 'punchL') aL.copy(dir); else aR.copy(dir);
      lean += 0.12;
      st.spinY = damp(st.spinY, a === 'punchL' ? -0.35 : 0.35, 25, dt);
    } else if (a === 'haymaker') {
      if (at < 0.35) { aR.set(-0.6, 0.55, -0.6).normalize(); aL.set(0.7, 0.1, 0.6).normalize(); st.spinY = damp(st.spinY, 0.7, 18, dt); }
      else { aR.set(0.15, 0.15, 1).normalize(); aL.set(0.8, -0.3, -0.4).normalize(); st.spinY = damp(st.spinY, -0.6, 30, dt); lean += 0.3; }
    } else if (a === 'spin') {
      aL.set(1, 0.12, 0).normalize(); aR.set(-1, 0.12, 0).normalize();
      st.spinY = at * Math.PI * 4;
    } else if (a === 'slam') {
      hipRX = 1.35; aL.set(0.5, 0.1, 0.85).normalize(); aR.set(-0.5, 0.1, 0.85).normalize(); tLegL = -0.6; tLegR = -0.6;
    } else if (a === 'slamLand') {
      hipRX = 1.42 * (1 - at); hipY = -0.15 * (1 - at); aL.set(1, -0.1, 0.3).normalize(); aR.set(-1, -0.1, 0.3).normalize();
    } else if (a === 'transform') {
      aL.set(0.55, 0.8, 0.1).normalize(); aR.set(-0.55, 0.8, 0.1).normalize(); hipY = Math.sin(at * Math.PI) * 0.25;
    } else {
      st.spinY = damp(st.spinY, 0, 14, dt);
    }
    if (s.hurtT > 0) { lean -= 0.35 * s.hurtT; hipRX -= 0.2 * s.hurtT; }
    if (s.dead) {
      hipRX = -1.5; hipY = -0.18; aL.set(1, 0.2, 0).normalize(); aR.set(-1, 0.2, 0).normalize(); tLegL = -0.4; tLegR = 0.3;
    }

    // ---- blend ----
    st.armL.lerp(aL, k).normalize(); st.armR.lerp(aR, k).normalize();
    armL.pivot.quaternion.setFromUnitVectors(_up, st.armL);
    armR.pivot.quaternion.setFromUnitVectors(_up, st.armR);
    st.legLx += (tLegL - st.legLx) * k; st.legRx += (tLegR - st.legRx) * k;
    legL.pivot.rotation.x = st.legLx; legR.pivot.rotation.x = st.legRx;
    st.hipY += (hipY - st.hipY) * k; st.hipRX += (hipRX + lean - st.hipRX) * (s.dead ? k * 0.35 : k); st.hipRZ += (hipRZ - st.hipRZ) * k;
    hips.position.y = HIP_Y + st.hipY + (s.dead ? -0.1 : 0);
    hips.rotation.set(st.hipRX, st.spinY, st.hipRZ, 'YXZ');

    // squash & stretch
    st.squash = damp(st.squash, 0, 9, dt);
    const sq = st.squash;
    hips.scale.set(1 + sq * 0.25, 1 - sq * 0.3 + breathe, 1 + sq * 0.25);

    // blink
    st.blinkT -= dt;
    if (st.blinkT < 0) { st.blinkT = 2 + Math.random() * 3; }
    eyes.scale.y = st.blinkT < 0.11 ? 0.15 : 1;
    eyes.position.y = st.blinkT < 0.11 ? eyePivot.y * 0.85 : 0;

    // devil tint + flash
    st.devilAmt = damp(st.devilAmt, s.devil ? 1 : 0, 4, dt);
    bodyMat.color.copy(bodyC).lerp(devilC, st.devilAmt * 0.75);
    maskMat.color.copy(maskC).lerp(maskDevilC, st.devilAmt * 0.8);
    st.flash = Math.max(0, st.flash - dt * 6);
    bodyMat.emissive.setRGB(st.flash + st.devilAmt * 0.18, st.flash * 0.9, st.flash * 0.9);
    setDevil(st.devilAmt > 0.5);
    let expr = 'happy';
    if (s.dead) expr = 'dead';
    else if (s.hurtT > 0.3) expr = 'hurt';
    else if (s.devil) expr = 'devil';
    else if (a) expr = 'angry';
    setExpression(expr);
  }

  return {
    root, hips, height: 2.05, radius: 0.62,
    pivots: { hips, armL: armL.pivot, armR: armR.pivot, legL: legL.pivot, legR: legR.pivot },
    animate,
    impulse(name) { if (name === 'land') st.squash = 0.55; if (name === 'jump') st.squash = -0.35; if (name === 'hit') st.flash = 0.8; },
    setExpression, setDevil,
    /** Used by the model viewer: idle pose. */
    update(dt) { animate(dt, { speed: 0, grounded: true, vy: 0 }); },
    dispose() { bodyMat.dispose(); trunksMat.dispose(); maskMat.dispose(); },
  };
}

const _tmpL = new THREE.Vector3(), _tmpR = new THREE.Vector3(), _tmpP = new THREE.Vector3();
function rotX(v, a) {
  const c = Math.cos(a), s = Math.sin(a);
  const y = v.y * c - v.z * s, z = v.y * s + v.z * c;
  v.y = y; v.z = z;
  return v;
}
