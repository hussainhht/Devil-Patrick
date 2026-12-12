// Procedural, zero-allocation-per-frame ground attack telegraphs for raid enemies and hard-mode police.
// Uses pure Three.js BufferGeometry + MeshBasicMaterial (fog: false) for strong night contrast & colorblind readability.
import * as THREE from 'three';

export const TELEGRAPH_COLORS = Object.freeze({
  tank:   { main: 0xffb703, accent: 0xffe066, dark: 0x160f05 },
  flanker:{ main: 0x00f5d4, accent: 0x9bf6ff, dark: 0x04181a },
  elite:  { main: 0xff2e93, accent: 0xffe066, dark: 0x1c0618 },
  police: { main: 0x38bdf8, accent: 0xffd60a, dark: 0x071324 },
});

const _col = new THREE.Color();

// ---------------------------------------------------------------------------
// Template Builders (cached CPU geometry buffers; instantiated per telegraph)
// ---------------------------------------------------------------------------
const tplCache = new Map();

function buildTemplate(key, fn) {
  let t = tplCache.get(key);
  if (!t) {
    const g = fn();
    const pos = new Float32Array(g.attributes.position.array);
    const idx = g.index ? new Uint16Array(g.index.array) : null;
    g.dispose();
    t = { pos, idx };
    tplCache.set(key, t);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(new Float32Array(t.pos), 3));
  if (t.idx) out.setIndex(new THREE.BufferAttribute(new Uint16Array(t.idx), 1));
  out.computeBoundingSphere();
  return out;
}

function createDiskGeo() {
  return buildTemplate('disk', () => {
    const g = new THREE.CircleGeometry(1, 32);
    g.rotateX(-Math.PI / 2);
    return g;
  });
}

function createRingGeo() {
  return buildTemplate('ring', () => {
    const g = new THREE.RingGeometry(0.88, 1.0, 32);
    g.rotateX(-Math.PI / 2);
    return g;
  });
}

function createRingTicksGeo() {
  return buildTemplate('ringTicks', () => {
    // 8 crisp inward perimeter ticks around radius 1 so AoE circles read in grayscale/night
    const verts = [];
    const idx = [];
    const count = 8;
    const hw = 0.045;
    const rOut = 1.04;
    const rIn = 0.78;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const sx = Math.sin(a), cz = Math.cos(a);
      const px = cz, pz = -sx;
      const b = i * 4;
      verts.push(
        sx * rIn - px * hw, 0, cz * rIn - pz * hw,
        sx * rIn + px * hw, 0, cz * rIn + pz * hw,
        sx * rOut + px * hw, 0, cz * rOut + pz * hw,
        sx * rOut - px * hw, 0, cz * rOut - pz * hw
      );
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setIndex(idx);
    return g;
  });
}

function createUnitLaneGeo() {
  return buildTemplate('laneQuad', () => {
    // [-1..1] in X, [0..1] in Z
    const verts = new Float32Array([
      -1, 0, 0,
       1, 0, 0,
       1, 0, 1,
      -1, 0, 1,
    ]);
    const idx = [0, 2, 1, 0, 3, 2];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    g.setIndex(idx);
    return g;
  });
}

function createLaneRailsGeo() {
  return buildTemplate('laneRails', () => {
    // Left rail, right rail, and front chevron arrowhead in normalized [-1..1] x [0..1] space
    const verts = [];
    const idx = [];
    const addQuad = (x0, z0, x1, z1, x2, z2, x3, z3) => {
      const b = verts.length / 3;
      verts.push(x0, 0, z0, x1, 0, z1, x2, 0, z2, x3, 0, z3);
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    };
    const w = 0.14;
    addQuad(-1.0, 0, -1.0 + w, 0, -1.0 + w, 1.0, -1.0, 1.0);
    addQuad(1.0 - w, 0, 1.0, 0, 1.0, 1.0, 1.0 - w, 1.0);
    // Chevron tip at z=1
    addQuad(-0.95, 0.86, 0, 1.04, 0, 1.12, -0.95, 0.94);
    addQuad(0, 1.04, 0.95, 0.86, 0.95, 0.94, 0, 1.12);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setIndex(idx);
    return g;
  });
}

function createArcWedgeGeo(halfAngle = 1.05, segs = 16) {
  return buildTemplate(`arcWedge:${halfAngle.toFixed(2)}`, () => {
    const verts = [0, 0, 0];
    const idx = [];
    for (let i = 0; i <= segs; i++) {
      const a = -halfAngle + (i / segs) * (halfAngle * 2);
      verts.push(Math.sin(a), 0, Math.cos(a));
      if (i > 0) idx.push(0, i + 1, i);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setIndex(idx);
    return g;
  });
}

function createArcRimGeo(halfAngle = 1.05, segs = 16) {
  return buildTemplate(`arcRim:${halfAngle.toFixed(2)}`, () => {
    const verts = [];
    const idx = [];
    const rIn = 0.86, rOut = 1.0;
    for (let i = 0; i <= segs; i++) {
      const a = -halfAngle + (i / segs) * (halfAngle * 2);
      const sx = Math.sin(a), cz = Math.cos(a);
      verts.push(sx * rIn, 0, cz * rIn, sx * rOut, 0, cz * rOut);
      if (i > 0) {
        const b = (i - 1) * 2;
        idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
      }
    }
    // Side edge bars from origin to outer rim for crisp sector readability
    const addSide = (a) => {
      const sx = Math.sin(a), cz = Math.cos(a);
      const px = cz * 0.04, pz = -sx * 0.04;
      const b = verts.length / 3;
      verts.push(-px, 0, -pz, px, 0, pz, sx + px, 0, cz + pz, sx - px, 0, cz - pz);
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    };
    addSide(-halfAngle);
    addSide(halfAngle);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setIndex(idx);
    return g;
  });
}

function makeTelegraphMat(opacity, colorHex, offsetFactor = -3) {
  return new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    polygonOffset: true,
    polygonOffsetFactor: offsetFactor,
    polygonOffsetUnits: offsetFactor,
  });
}

function prepMesh(mesh, renderOrder) {
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = renderOrder;
  mesh.userData.isTelegraph = true;
  mesh.frustumCulled = false;
  return mesh;
}

/**
 * Creates a reusable, self-contained ground telegraph controller to attach to `npc.root`.
 */
export function createRaidTelegraph() {
  const root = new THREE.Group();
  root.name = 'raid_telegraph';
  root.position.y = 0.06;
  root.visible = false;

  const ownedGeos = [];
  const ownedMats = [];
  const trackGeo = (g) => { ownedGeos.push(g); return g; };
  const trackMat = (m) => { ownedMats.push(m); return m; };

  const darkMat = trackMat(makeTelegraphMat(0.42, 0x0b0e18, -2));
  const rimMat = trackMat(makeTelegraphMat(0.92, 0xffb703, -4));
  const fillMat = trackMat(makeTelegraphMat(0.45, 0xffb703, -3));

  // Ring group
  const ringGroup = new THREE.Group();
  const ringBase = prepMesh(new THREE.Mesh(trackGeo(createDiskGeo()), darkMat), 2);
  const ringFill = prepMesh(new THREE.Mesh(trackGeo(createDiskGeo()), fillMat), 3);
  const ringRim = prepMesh(new THREE.Mesh(trackGeo(createRingGeo()), rimMat), 4);
  const ringTicks = prepMesh(new THREE.Mesh(trackGeo(createRingTicksGeo()), rimMat), 4);
  ringGroup.add(ringBase, ringFill, ringRim, ringTicks);
  ringGroup.visible = false;

  // Lane group
  const laneGroup = new THREE.Group();
  const laneBase = prepMesh(new THREE.Mesh(trackGeo(createUnitLaneGeo()), darkMat), 2);
  const laneFill = prepMesh(new THREE.Mesh(trackGeo(createUnitLaneGeo()), fillMat), 3);
  const laneRails = prepMesh(new THREE.Mesh(trackGeo(createLaneRailsGeo()), rimMat), 4);
  laneGroup.add(laneBase, laneFill, laneRails);
  laneGroup.visible = false;

  // Arc group
  const arcGroup = new THREE.Group();
  const arcBase = prepMesh(new THREE.Mesh(trackGeo(createArcWedgeGeo(1.05, 16)), darkMat), 2);
  const arcFill = prepMesh(new THREE.Mesh(trackGeo(createArcWedgeGeo(1.05, 16)), fillMat), 3);
  const arcRim = prepMesh(new THREE.Mesh(trackGeo(createArcRimGeo(1.05, 16)), rimMat), 4);
  arcGroup.add(arcBase, arcFill, arcRim);
  arcGroup.visible = false;

  root.add(ringGroup, laneGroup, arcGroup);

  const state = {
    active: false,
    kind: null,
    progress: 0,
    mainColor: 0xffb703,
    accentColor: 0xffe066,
    radius: 2,
    length: 4,
    halfWidth: 0.8,
    pulseT: 0,
  };

  function show({ kind = 'ring', radius = 2.5, length = 4.5, halfWidth = 0.8, color = 0xffb703, accentColor = 0xffe066, darkColor = 0x0b0e18 } = {}) {
    state.active = true;
    state.kind = kind;
    state.progress = 0;
    state.pulseT = 0;
    state.mainColor = color;
    state.accentColor = accentColor;
    state.radius = radius;
    state.length = length;
    state.halfWidth = halfWidth;

    darkMat.color.setHex(darkColor);
    rimMat.color.setHex(color);
    fillMat.color.setHex(color);

    ringGroup.visible = kind === 'ring';
    laneGroup.visible = kind === 'lane';
    arcGroup.visible = kind === 'arc';

    if (kind === 'ring') {
      ringGroup.scale.set(radius, 1, radius);
      ringFill.scale.set(0.05, 1, 0.05);
    } else if (kind === 'lane') {
      laneGroup.scale.set(halfWidth, 1, length);
      laneFill.scale.set(1, 1, 0.05);
    } else if (kind === 'arc') {
      arcGroup.scale.set(radius, 1, radius);
      arcFill.scale.set(0.05, 1, 0.05);
    }
    root.visible = true;
  }

  function update(progress, dt = 0.016) {
    if (!state.active) return;
    const p = Math.max(0.02, Math.min(1, progress));
    state.progress = p;
    state.pulseT += dt;

    // Flash high-contrast accent during final 22% before strike for clear timing
    if (p >= 0.78) {
      const blink = Math.sin(state.pulseT * 38) > 0;
      _col.setHex(blink ? 0xffffff : state.accentColor);
      rimMat.color.copy(_col);
      fillMat.color.setHex(state.accentColor);
      fillMat.opacity = 0.56 + (blink ? 0.16 : 0);
      rimMat.opacity = 0.98;
    } else {
      rimMat.color.setHex(state.mainColor);
      fillMat.color.setHex(state.mainColor);
      fillMat.opacity = 0.28 + p * 0.34;
      rimMat.opacity = 0.88;
    }

    if (state.kind === 'ring') {
      ringFill.scale.set(p, 1, p);
    } else if (state.kind === 'lane') {
      laneFill.scale.set(1, 1, p);
    } else if (state.kind === 'arc') {
      arcFill.scale.set(p, 1, p);
    }
  }

  function hide() {
    state.active = false;
    state.kind = null;
    state.progress = 0;
    root.visible = false;
    ringGroup.visible = false;
    laneGroup.visible = false;
    arcGroup.visible = false;
  }

  function dispose() {
    hide();
    root.parent?.remove(root);
    for (let i = 0; i < ownedGeos.length; i++) ownedGeos[i].dispose();
    for (let i = 0; i < ownedMats.length; i++) ownedMats[i].dispose();
    ownedGeos.length = 0;
    ownedMats.length = 0;
  }

  return {
    root,
    get active() { return state.active; },
    get kind() { return state.kind; },
    get progress() { return state.progress; },
    show,
    update,
    hide,
    dispose,
    ownedGeometries: () => ownedGeos,
  };
}
