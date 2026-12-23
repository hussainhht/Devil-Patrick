// Procedural 3D accessory geometries & leak-free attachment builder for the 18 unlockable/shop skins.
// Every geometry is built once in `hips` local space and cached in a singleton table so skin switches
// allocate ZERO new BufferGeometries.
import * as THREE from 'three';
import { mergeColored, toonMat, addOutline } from '../render/toon.js';

export const ACCESSORY_IDS = Object.freeze([
  'coral_punk',
  'lifeguard',
  'sailor',
  'gingerbread',
  'elf_scrapper',
  'deep_diver',
  'santa_devil',
  'frost_snowman',
  'phantom_reef',
  'cyber_star',
  'nutcracker',
  'magma_lord',
  'ice_monarch',
  'void_reaper',
  'celestial_star',
  'nightmare_king',
  'lost_relic',
  'holiday_spirit',
]);

/** Merge colored parts and dispose temporary source primitives immediately. */
function pack(parts) {
  const merged = mergeColored(parts);
  for (const p of parts) {
    if (p.geo && typeof p.geo.dispose === 'function') p.geo.dispose();
  }
  return merged;
}

/** Helper: LatheGeometry from [[r, y], ...] profile points. */
function latheFrom(profile, segs = 20) {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y));
  const g = new THREE.LatheGeometry(pts, segs);
  g.computeVertexNormals();
  return g;
}

/** Helper: 5-point star ornament built from radial cones/octahedra. */
function pushFiveStar(parts, cx, cy, cz, r, color, rotZ = 0) {
  parts.push({ geo: new THREE.OctahedronGeometry(r * 0.48, 0), color, pos: [cx, cy, cz], scale: [1, 1, 0.45] });
  for (let i = 0; i < 5; i++) {
    const a = rotZ + (i / 5) * Math.PI * 2;
    const dx = Math.sin(a) * r * 0.56;
    const dy = Math.cos(a) * r * 0.56;
    parts.push({
      geo: new THREE.ConeGeometry(r * 0.28, r * 0.85, 4),
      color,
      pos: [cx + dx, cy + dy, cz],
      rot: [0, 0, -a],
      scale: [1, 1, 0.42],
    });
  }
}

let cachedAccessories = null;

/**
 * Builds and caches all 18 procedural BufferGeometry bundles in `hips` local space:
 * - `star` body spans y = -0.1..1.55, eyes at y = 1.05, shoulders at x = ±0.40, y = 0.64
 * - `jelly` body spans y = -0.1..1.39, eyes at y = 1.02
 * - `starKnight` body spans y = -0.1..1.53, pauldrons at x = ±0.44, y = 0.76, cape at z = -0.25
 */
export function buildSkinAccessoryGeometries() {
  if (cachedAccessories) return cachedAccessories;

  const acc = {};

  // =========================================================================
  // 1. coral_punk — 5-spike sea-anemone mohawk ridge + spiked shoulder collar
  // =========================================================================
  {
    const main = [];
    const glow = [];
    // Dark leather ridge anchor running over crown to upper back
    const ridgeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.32, 0.17),
      new THREE.Vector3(0, 1.54, 0.02),
      new THREE.Vector3(0, 1.38, -0.18),
      new THREE.Vector3(0, 1.12, -0.34),
      new THREE.Vector3(0, 0.88, -0.44),
    ]);
    main.push({ geo: new THREE.TubeGeometry(ridgeCurve, 18, 0.045, 8, false), color: 0x1e132e });

    // 5 tall sea-anemone mohawk spikes along crown and back
    const spikes = [
      { pos: [0, 1.48, 0.13], rot: [0.46, 0, 0], r: 0.072, h: 0.28, tip: [0, 1.60, 0.20], col: 0xff2e88 },
      { pos: [0, 1.68, 0.01], rot: [-0.04, 0, 0], r: 0.086, h: 0.36, tip: [0, 1.86, 0.00], col: 0xff3b94 },
      { pos: [0, 1.50, -0.18], rot: [-0.66, 0, 0], r: 0.078, h: 0.33, tip: [0, 1.63, -0.29], col: 0xff2e88 },
      { pos: [0, 1.24, -0.34], rot: [-1.06, 0, 0], r: 0.070, h: 0.29, tip: [0, 1.31, -0.47], col: 0xe61f77 },
      { pos: [0, 0.96, -0.45], rot: [-1.34, 0, 0], r: 0.062, h: 0.24, tip: [0, 0.99, -0.57], col: 0xd4196b },
    ];
    for (const s of spikes) {
      main.push({ geo: new THREE.ConeGeometry(s.r, s.h, 7), color: s.col, pos: s.pos, rot: s.rot, scale: [0.78, 1, 1.12] });
      glow.push({ geo: new THREE.SphereGeometry(s.r * 0.56, 10, 8), color: 0x66ff66, pos: s.tip });
    }

    // Studded punk leather shoulder collar
    main.push({
      geo: new THREE.TorusGeometry(0.54, 0.048, 8, 28),
      color: 0x1a1126,
      pos: [0, 0.77, 0.0],
      rot: [Math.PI / 2, 0, 0],
      scale: [1.05, 0.90, 1],
    });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const sx = Math.sin(a) * 0.59;
      const sz = Math.cos(a) * 0.51;
      main.push({
        geo: new THREE.ConeGeometry(0.036, 0.11, 4),
        color: 0xdce6f2,
        pos: [sx, 0.78, sz],
        rot: [Math.cos(a) * 1.15, 0, -Math.sin(a) * 1.15],
      });
    }
    // Spiked shoulder pad straps
    for (const s of [-1, 1]) {
      main.push({
        geo: new THREE.SphereGeometry(0.16, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
        color: 0x221436,
        pos: [s * 0.50, 0.76, 0.0],
        rot: [0, 0, -s * 0.52],
        scale: [1.1, 0.75, 1.0],
      });
      main.push({
        geo: new THREE.ConeGeometry(0.042, 0.14, 4),
        color: 0xe6effa,
        pos: [s * 0.60, 0.85, 0.0],
        rot: [0, 0, -s * 0.65],
      });
    }

    acc.coral_punk = {
      main: pack(main),
      glow: pack(glow),
      orbit: null,
      orbitGlow: null,
      emissive: 0x66ff66,
      emissiveIntensity: 0.95,
      outlineWidth: 0.012,
    };
  }

  // =========================================================================
  // 2. lifeguard — bright curved sun-visor cap + red/gold rescue whistle lanyard
  // =========================================================================
  {
    const main = [];
    // Headband wrapping star forehead above brows (y = 1.24)
    main.push({
      geo: new THREE.TorusGeometry(0.245, 0.044, 10, 26),
      color: 0xe8252c,
      pos: [0, 1.25, 0.01],
      rot: [Math.PI / 2 - 0.10, 0, 0],
      scale: [1.06, 0.92, 1],
    });
    // White trim band stripe
    main.push({
      geo: new THREE.TorusGeometry(0.258, 0.018, 6, 26),
      color: 0xffffff,
      pos: [0, 1.275, 0.01],
      rot: [Math.PI / 2 - 0.10, 0, 0],
      scale: [1.06, 0.92, 1],
    });
    // Curved protruding sun-visor bill
    main.push({
      geo: new THREE.CylinderGeometry(0.32, 0.35, 0.036, 22, 1, false, -Math.PI * 0.42, Math.PI * 0.84),
      color: 0xe8252c,
      pos: [0, 1.23, 0.17],
      rot: [0.16, 0, 0],
      scale: [1.02, 1, 1.18],
    });
    // Crisp white edge piping along front visor lip
    main.push({
      geo: new THREE.TorusGeometry(0.34, 0.016, 6, 22, Math.PI * 0.84),
      color: 0xffffff,
      pos: [0, 1.23, 0.17],
      rot: [Math.PI / 2 + 0.16, 0, Math.PI * 0.08],
      scale: [1.02, 1.18, 1],
    });
    // Front brow rescue cross emblem
    main.push({ geo: new THREE.BoxGeometry(0.11, 0.036, 0.028), color: 0xffffff, pos: [0, 1.275, 0.245], rot: [-0.14, 0, 0] });
    main.push({ geo: new THREE.BoxGeometry(0.036, 0.10, 0.028), color: 0xffffff, pos: [0, 1.275, 0.245], rot: [-0.14, 0, 0] });

    // Red rescue whistle lanyard cord looping neck to chest
    const cordCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.34, 0.86, -0.26),
      new THREE.Vector3(-0.46, 0.82, 0.18),
      new THREE.Vector3(-0.22, 0.72, 0.49),
      new THREE.Vector3(0.0, 0.52, 0.545),
      new THREE.Vector3(0.22, 0.72, 0.49),
      new THREE.Vector3(0.46, 0.82, 0.18),
      new THREE.Vector3(0.34, 0.86, -0.26),
      new THREE.Vector3(0.0, 0.84, -0.45),
    ], true);
    main.push({ geo: new THREE.TubeGeometry(cordCurve, 34, 0.019, 6, true), color: 0xe8252c });

    // Golden rescue whistle dangling on chest
    main.push({ geo: new THREE.TorusGeometry(0.030, 0.009, 6, 12), color: 0xffd23d, pos: [0, 0.50, 0.555] });
    main.push({ geo: new THREE.CylinderGeometry(0.048, 0.048, 0.072, 14), color: 0xf7bf2a, pos: [0, 0.44, 0.56], rot: [0, 0, Math.PI / 2] });
    main.push({ geo: new THREE.BoxGeometry(0.056, 0.048, 0.092), color: 0xffd23d, pos: [0.025, 0.465, 0.59], rot: [0.22, 0.15, 0] });
    main.push({ geo: new THREE.CylinderGeometry(0.024, 0.024, 0.076, 10), color: 0xd92323, pos: [0, 0.44, 0.56], rot: [0, 0, Math.PI / 2] });

    acc.lifeguard = {
      main: pack(main),
      glow: null,
      orbit: null,
      orbitGlow: null,
      outlineWidth: 0.011,
    };
  }

  // =========================================================================
  // 3. sailor — tilted white sailor cap + striped maritime neckerchief collar
  // =========================================================================
  {
    const main = [];
    // Tilted Dixie-cup white sailor cap perched on star peak
    const capGeo = latheFrom([
      [0.14, 0.00], [0.22, 0.02], [0.28, 0.09], [0.26, 0.18], [0.21, 0.24], [0.11, 0.27], [0.01, 0.28],
    ], 22);
    main.push({ geo: capGeo, color: 0xf8fbff, pos: [0.04, 1.36, 0.01], rot: [-0.08, 0, -0.22] });
    // Navy cap ribbon band
    main.push({
      geo: new THREE.CylinderGeometry(0.245, 0.225, 0.068, 22),
      color: 0x163269,
      pos: [0.03, 1.41, 0.015],
      rot: [-0.08, 0, -0.22],
    });
    // Tiny golden anchor cap badge in front
    main.push({ geo: new THREE.OctahedronGeometry(0.036, 0), color: 0xf7c531, pos: [0.03, 1.44, 0.24], scale: [0.9, 1.3, 0.5] });
    // Twin navy sailor ribbon tails trailing at back of cap
    main.push({ geo: new THREE.BoxGeometry(0.046, 0.22, 0.016), color: 0x163269, pos: [0.02, 1.34, -0.22], rot: [0.38, 0.1, -0.28] });
    main.push({ geo: new THREE.BoxGeometry(0.046, 0.19, 0.016), color: 0x163269, pos: [0.09, 1.36, -0.20], rot: [0.44, -0.12, -0.45] });

    // Striped maritime sailor collar wrapping shoulders & square back flap (readable from behind!)
    main.push({
      geo: new THREE.TorusGeometry(0.53, 0.056, 8, 28),
      color: 0x173775,
      pos: [0, 0.79, 0.0],
      rot: [Math.PI / 2, 0, 0],
      scale: [1.05, 0.90, 1],
    });
    // Square naval back flap
    main.push({ geo: new THREE.BoxGeometry(0.62, 0.30, 0.055), color: 0x173775, pos: [0, 0.65, -0.50], rot: [0.16, 0, 0] });
    // Twin crisp white nautical trim stripes on back flap
    main.push({ geo: new THREE.BoxGeometry(0.56, 0.024, 0.062), color: 0xffffff, pos: [0, 0.55, -0.515], rot: [0.16, 0, 0] });
    main.push({ geo: new THREE.BoxGeometry(0.56, 0.024, 0.062), color: 0xffffff, pos: [0, 0.61, -0.506], rot: [0.16, 0, 0] });
    // Crisp white shoulder stripe piping
    main.push({
      geo: new THREE.TorusGeometry(0.555, 0.016, 6, 28),
      color: 0xffffff,
      pos: [0, 0.815, 0.0],
      rot: [Math.PI / 2, 0, 0],
      scale: [1.05, 0.90, 1],
    });

    // Front crimson-and-white maritime neckerchief knot & tails
    main.push({ geo: new THREE.SphereGeometry(0.068, 12, 10), color: 0xd92638, pos: [0, 0.72, 0.505], scale: [1.15, 0.92, 0.8] });
    main.push({ geo: new THREE.ConeGeometry(0.064, 0.24, 4), color: 0xd92638, pos: [-0.055, 0.57, 0.535], rot: [0.08, 0.2, 0.26], scale: [1, 1, 0.38] });
    main.push({ geo: new THREE.ConeGeometry(0.058, 0.22, 4), color: 0xffffff, pos: [0.055, 0.58, 0.535], rot: [0.08, -0.2, -0.26], scale: [1, 1, 0.38] });

    acc.sailor = {
      main: pack(main),
      glow: null,
      orbit: null,
      orbitGlow: null,
      outlineWidth: 0.011,
    };
  }

  // =========================================================================
  // 4. gingerbread — piped icing trim + gumdrop chest buttons + red festive bowtie
  // =========================================================================
  {
    const main = [];
    // Scalloped white piped icing collar around shoulders/chest
    const collarCount = 18;
    for (let i = 0; i < collarCount; i++) {
      const a = (i / collarCount) * Math.PI * 2;
      const waveY = (i % 2 === 0 ? 0.032 : -0.024);
      const rX = 0.555;
      const rZ = 0.485;
      main.push({
        geo: new THREE.SphereGeometry(0.058, 10, 8),
        color: 0xfffaf2,
        pos: [Math.sin(a) * rX, 0.76 + waveY, Math.cos(a) * rZ],
      });
    }
    // Scalloped white piped icing halo around upper star head + swirl peak
    const headCount = 12;
    for (let i = 0; i < headCount; i++) {
      const a = (i / headCount) * Math.PI * 2;
      const waveY = (i % 2 === 0 ? 0.025 : -0.018);
      main.push({
        geo: new THREE.SphereGeometry(0.044, 10, 8),
        color: 0xfffaf2,
        pos: [Math.sin(a) * 0.24, 1.27 + waveY, Math.cos(a) * 0.21],
      });
    }
    // Whipped icing rosette & cherry topper on star tip
    main.push({ geo: new THREE.TorusGeometry(0.075, 0.032, 8, 16), color: 0xfffaf2, pos: [0, 1.54, 0], rot: [Math.PI / 2, 0, 0] });
    main.push({ geo: new THREE.SphereGeometry(0.056, 12, 10), color: 0xe62038, pos: [0, 1.60, 0] });

    // Festive crimson satin bowtie under chin
    main.push({ geo: new THREE.SphereGeometry(0.054, 10, 8), color: 0xc9182c, pos: [0, 0.69, 0.525], scale: [1.05, 0.95, 0.75] });
    for (const s of [-1, 1]) {
      main.push({
        geo: new THREE.ConeGeometry(0.115, 0.20, 4),
        color: 0xe62038,
        pos: [s * 0.11, 0.69, 0.515],
        rot: [0, -s * 0.22, s * Math.PI / 2],
        scale: [0.9, 1, 0.45],
      });
      main.push({
        geo: new THREE.SphereGeometry(0.022, 8, 6),
        color: 0x26a64b,
        pos: [s * 0.045, 0.66, 0.55],
      });
    }

    // 3 colorful sugar-gumdrop chest buttons with white icing rings
    const gumdrops = [
      { y: 0.55, z: 0.525, col: 0x22b855 },
      { y: 0.42, z: 0.505, col: 0xffc82e },
      { y: 0.29, z: 0.468, col: 0xe82542 },
    ];
    for (const gd of gumdrops) {
      main.push({ geo: new THREE.TorusGeometry(0.062, 0.015, 6, 16), color: 0xfffaf2, pos: [0, gd.y, gd.z] });
      main.push({ geo: new THREE.SphereGeometry(0.058, 12, 10), color: gd.col, pos: [0, gd.y, gd.z + 0.012], scale: [1, 1, 0.72] });
    }

    acc.gingerbread = {
      main: pack(main),
      glow: null,
      orbit: null,
      orbitGlow: null,
      outlineWidth: 0.011,
    };
  }

  // =========================================================================
  // 5. elf_scrapper — crooked green workshop-elf hat w/ jingle bell + jagged elf collar
  // =========================================================================
  {
    const main = [];
    // Fluffy white fur hat brim around brow/crown
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      main.push({
        geo: new THREE.SphereGeometry(0.064, 10, 8),
        color: 0xfffaf5,
        pos: [Math.sin(a) * 0.26, 1.28, Math.cos(a) * 0.23],
      });
    }
    // Tall crooked green elf hat (lower cone + curved drooping tip)
    main.push({
      geo: new THREE.ConeGeometry(0.255, 0.48, 16),
      color: 0x1d8a3f,
      pos: [0.04, 1.54, 0.0],
      rot: [0.06, 0, -0.18],
    });
    main.push({
      geo: new THREE.ConeGeometry(0.135, 0.36, 14),
      color: 0x1d8a3f,
      pos: [0.22, 1.72, 0.05],
      rot: [0.25, 0, -1.08],
    });
    // Crimson hat band & holly garnish
    main.push({
      geo: new THREE.TorusGeometry(0.24, 0.028, 8, 22),
      color: 0xd92434,
      pos: [0.01, 1.34, 0.0],
      rot: [Math.PI / 2, 0, -0.10],
      scale: [1.05, 0.92, 1],
    });
    main.push({ geo: new THREE.SphereGeometry(0.032, 8, 6), color: 0xe62038, pos: [-0.17, 1.35, 0.18] });
    // Golden jingle bell dangling at hat tip
    main.push({ geo: new THREE.SphereGeometry(0.072, 12, 10), color: 0xffcc33, pos: [0.39, 1.62, 0.10] });
    main.push({ geo: new THREE.TorusGeometry(0.068, 0.012, 6, 14), color: 0xb87b08, pos: [0.39, 1.62, 0.10], rot: [Math.PI / 2, 0, 0] });

    // Scalloped jagged crimson-and-green elf collar with golden bell tips
    const petals = 10;
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * Math.PI * 2 + 0.15;
      const col = i % 2 === 0 ? 0xd92434 : 0x1d8a3f;
      const px = Math.sin(a) * 0.62;
      const pz = Math.cos(a) * 0.54;
      main.push({
        geo: new THREE.ConeGeometry(0.135, 0.28, 4),
        color: col,
        pos: [px, 0.72, pz],
        rot: [Math.cos(a) * 1.18, 0, -Math.sin(a) * 1.18],
        scale: [1.05, 1, 0.36],
      });
      main.push({
        geo: new THREE.SphereGeometry(0.034, 8, 6),
        color: 0xffcc33,
        pos: [Math.sin(a) * 0.74, 0.66, Math.cos(a) * 0.64],
      });
    }
    main.push({
      geo: new THREE.TorusGeometry(0.51, 0.044, 8, 24),
      color: 0x166b30,
      pos: [0, 0.78, 0],
      rot: [Math.PI / 2, 0, 0],
      scale: [1.05, 0.90, 1],
    });

    acc.elf_scrapper = {
      main: pack(main),
      glow: null,
      orbit: null,
      orbitGlow: null,
      outlineWidth: 0.011,
    };
  }

  // =========================================================================
  // 6. deep_diver — riveted brass diving visor mask + twin glowing floodlight pods
  // =========================================================================
  {
    const main = [];
    const glow = [];
    // Heavy riveted brass visor housing across eyes (y = 1.05)
    main.push({
      geo: new THREE.TorusGeometry(0.245, 0.044, 10, 24),
      color: 0xd49c35,
      pos: [0, 1.05, 0.33],
      scale: [1.26, 0.86, 0.78],
    });
    // Protective brass grill bars across the visor
    main.push({ geo: new THREE.CylinderGeometry(0.016, 0.016, 0.58, 8), color: 0xb37c20, pos: [0, 1.05, 0.39], rot: [0, 0, Math.PI / 2] });
    main.push({ geo: new THREE.CylinderGeometry(0.016, 0.016, 0.38, 8), color: 0xb37c20, pos: [0, 1.05, 0.39] });
    // Rivets around brass flange
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      main.push({
        geo: new THREE.SphereGeometry(0.021, 8, 6),
        color: 0xffe08a,
        pos: [Math.cos(a) * 0.31, 1.05 + Math.sin(a) * 0.21, 0.365],
      });
    }
    // Glowing amber-cyan pressurized diving viewport glass
    glow.push({
      geo: new THREE.SphereGeometry(0.22, 16, 12),
      color: 0x7ef7ff,
      pos: [0, 1.05, 0.32],
      scale: [1.22, 0.80, 0.36],
    });
    // Heavy brass diving yoke collar & breather hoses
    main.push({
      geo: new THREE.TorusGeometry(0.54, 0.062, 10, 26),
      color: 0xc9922e,
      pos: [0, 0.77, 0.0],
      rot: [Math.PI / 2, 0, 0],
      scale: [1.06, 0.90, 1],
    });
    for (const s of [-1, 1]) {
      const hose = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.31, 1.02, 0.24),
        new THREE.Vector3(s * 0.44, 0.94, 0.04),
        new THREE.Vector3(s * 0.44, 0.82, -0.34),
        new THREE.Vector3(s * 0.22, 0.72, -0.50),
      ]);
      main.push({ geo: new THREE.TubeGeometry(hose, 16, 0.032, 8, false), color: 0x263240 });

      // Twin shoulder floodlight pods on angled brass mounts
      main.push({ geo: new THREE.CylinderGeometry(0.032, 0.038, 0.16, 8), color: 0x9c6e1c, pos: [s * 0.54, 0.84, -0.02], rot: [0, 0, -s * 0.42] });
      main.push({
        geo: new THREE.CylinderGeometry(0.115, 0.095, 0.19, 14),
        color: 0xd49c35,
        pos: [s * 0.62, 0.93, 0.04],
        rot: [Math.PI / 2 - 0.12, 0, 0],
      });
      main.push({
        geo: new THREE.TorusGeometry(0.112, 0.020, 8, 16),
        color: 0x2a3645,
        pos: [s * 0.62, 0.94, 0.13],
        rot: [-0.12, 0, 0],
      });
      glow.push({
        geo: new THREE.SphereGeometry(0.098, 12, 10),
        color: 0xfff08a,
        pos: [s * 0.62, 0.94, 0.13],
        scale: [1, 1, 0.42],
      });
    }
    // Back welding canister pack (gives great 3rd-person silhouette!)
    main.push({ geo: new THREE.CylinderGeometry(0.15, 0.15, 0.42, 14), color: 0x304559, pos: [0, 0.58, -0.54] });
    main.push({ geo: new THREE.SphereGeometry(0.15, 12, 8), color: 0xd49c35, pos: [0, 0.79, -0.54], scale: [1, 0.6, 1] });
    main.push({ geo: new THREE.BoxGeometry(0.32, 0.06, 0.08), color: 0xf2a71b, pos: [0, 0.58, -0.66] });

    acc.deep_diver = {
      main: pack(main),
      glow: pack(glow),
      orbit: null,
      orbitGlow: null,
      emissive: 0xffe875,
      emissiveIntensity: 1.05,
      outlineWidth: 0.012,
    };
  }

  // =========================================================================
  // 7. santa_devil — Santa hat pierced by twin curved Krampus horns + white beard
  // =========================================================================
  {
    const main = [];
    // Fluffy white Santa hat fur brim
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      main.push({
        geo: new THREE.SphereGeometry(0.072, 10, 8),
        color: 0xfffaf5,
        pos: [Math.sin(a) * 0.275, 1.27, Math.cos(a) * 0.24],
      });
    }
    // Plush crimson Santa hat cone + flopping rear tip + pom-pom
    main.push({
      geo: new THREE.ConeGeometry(0.27, 0.48, 16),
      color: 0xd4192c,
      pos: [0.02, 1.53, -0.02],
      rot: [-0.22, 0, -0.14],
    });
    main.push({
      geo: new THREE.ConeGeometry(0.14, 0.34, 12),
      color: 0xc21426,
      pos: [0.16, 1.62, -0.22],
      rot: [-1.18, 0, -0.55],
    });
    main.push({ geo: new THREE.SphereGeometry(0.105, 12, 10), color: 0xfffaf5, pos: [0.27, 1.48, -0.35] });

    // Twin dark curved Krampus horns piercing right through the Santa hat!
    for (const s of [-1, 1]) {
      const hornCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.14, 1.38, 0.03),
        new THREE.Vector3(s * 0.28, 1.56, 0.04),
        new THREE.Vector3(s * 0.36, 1.76, -0.04),
        new THREE.Vector3(s * 0.28, 1.90, -0.14),
      ]);
      main.push({ geo: new THREE.TubeGeometry(hornCurve, 16, 0.048, 9, false), color: 0x21141c });
      main.push({
        geo: new THREE.ConeGeometry(0.046, 0.16, 8),
        color: 0x170d14,
        pos: [s * 0.26, 1.96, -0.17],
        rot: [-0.42, 0, s * 0.42],
      });
      // Gold band where horn pierces the hat
      main.push({
        geo: new THREE.TorusGeometry(0.056, 0.015, 6, 12),
        color: 0xf7c531,
        pos: [s * 0.20, 1.47, 0.04],
        rot: [0.2, 0, -s * 0.55],
      });
    }

    // Fluffy white winter beard & handlebar mustache framing lower face/chest
    const beardPuffs = [
      [0, 0.54, 0.55, 0.125],
      [-0.12, 0.58, 0.52, 0.105],
      [0.12, 0.58, 0.52, 0.105],
      [-0.22, 0.65, 0.47, 0.088],
      [0.22, 0.65, 0.47, 0.088],
      [0, 0.45, 0.54, 0.095],
      [-0.08, 0.49, 0.54, 0.085],
      [0.08, 0.49, 0.54, 0.085],
    ];
    for (const [bx, by, bz, br] of beardPuffs) {
      main.push({ geo: new THREE.SphereGeometry(br, 10, 8), color: 0xfffaf5, pos: [bx, by, bz], scale: [1, 1.05, 0.72] });
    }
    // Mustache wings flanking below nose
    for (const s of [-1, 1]) {
      main.push({
        geo: new THREE.SphereGeometry(0.072, 10, 8),
        color: 0xffffff,
        pos: [s * 0.105, 0.78, 0.48],
        rot: [0, s * 0.22, -s * 0.28],
        scale: [1.55, 0.62, 0.68],
      });
    }

    acc.santa_devil = {
      main: pack(main),
      glow: null,
      orbit: null,
      orbitGlow: null,
      outlineWidth: 0.012,
    };
  }

  // =========================================================================
  // 8. frost_snowman — top hat w/ holly + coral-carrot nose + coal buttons + scarf
  // =========================================================================
  {
    const main = [];
    // Battered black stove-pipe top hat tilted jauntily atop head
    const hatGroupPos = [0.03, 1.35, 0.0];
    const hatRot = [-0.06, 0, -0.12];
    main.push({
      geo: new THREE.CylinderGeometry(0.36, 0.37, 0.045, 22),
      color: 0x1e202b,
      pos: hatGroupPos,
      rot: hatRot,
    });
    const crownGeo = latheFrom([
      [0.22, 0.02], [0.23, 0.16], [0.25, 0.32], [0.275, 0.46], [0.26, 0.50], [0.01, 0.50],
    ], 22);
    main.push({ geo: crownGeo, color: 0x252836, pos: hatGroupPos, rot: hatRot });
    // Crimson holly band + leaves + red berries
    main.push({
      geo: new THREE.CylinderGeometry(0.238, 0.232, 0.085, 22),
      color: 0xd9253b,
      pos: [0.04, 1.43, 0.005],
      rot: hatRot,
    });
    main.push({ geo: new THREE.ConeGeometry(0.052, 0.15, 4), color: 0x1e8f44, pos: [-0.19, 1.49, 0.16], rot: [0.2, 0.4, 0.9], scale: [1, 1, 0.32] });
    main.push({ geo: new THREE.ConeGeometry(0.052, 0.15, 4), color: 0x24a84f, pos: [-0.14, 1.44, 0.20], rot: [0.3, 0.2, 1.4], scale: [1, 1, 0.32] });
    main.push({ geo: new THREE.SphereGeometry(0.028, 8, 6), color: 0xff2644, pos: [-0.15, 1.45, 0.21] });
    main.push({ geo: new THREE.SphereGeometry(0.026, 8, 6), color: 0xff2644, pos: [-0.11, 1.43, 0.22] });

    // Protruding orange coral-carrot nose
    main.push({
      geo: new THREE.ConeGeometry(0.056, 0.28, 10),
      color: 0xff6e1f,
      pos: [0, 0.93, 0.50],
      rot: [Math.PI / 2 + 0.06, 0, 0],
    });
    main.push({ geo: new THREE.TorusGeometry(0.044, 0.010, 6, 12), color: 0xd94e0b, pos: [0, 0.935, 0.43] });

    // 3 chunky faceted coal chest buttons
    for (const [cy, cz] of [[0.58, 0.525], [0.45, 0.505], [0.32, 0.470]]) {
      main.push({
        geo: new THREE.OctahedronGeometry(0.055, 0),
        color: 0x1d2029,
        pos: [0, cy, cz],
        rot: [0.3, 0.6, 0.2],
        scale: [1.05, 0.95, 0.72],
      });
    }

    // Flowing crimson-and-white knitted scarf around neck/shoulders + front & back tails
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const col = i % 2 === 0 ? 0xd9253b : 0xf7fbff;
      main.push({
        geo: new THREE.SphereGeometry(0.078, 10, 8),
        color: col,
        pos: [Math.sin(a) * 0.54, 0.76, Math.cos(a) * 0.475],
        scale: [1.08, 0.92, 1.08],
      });
    }
    // Front scarf tail draping down chest-left
    const frontTail = [
      [0.24, 0.66, 0.49, 0xd9253b],
      [0.26, 0.56, 0.51, 0xf7fbff],
      [0.28, 0.46, 0.50, 0xd9253b],
      [0.29, 0.36, 0.48, 0xf7fbff],
    ];
    for (const [tx, ty, tz, col] of frontTail) {
      main.push({ geo: new THREE.BoxGeometry(0.145, 0.105, 0.055), color: col, pos: [tx, ty, tz], rot: [0.06, 0.32, -0.10] });
    }
    // Trailing scarf tail streaming behind back (super readable in 3rd-person!)
    const backTail = [
      [-0.14, 0.68, -0.52, 0xd9253b],
      [-0.18, 0.58, -0.57, 0xf7fbff],
      [-0.22, 0.48, -0.62, 0xd9253b],
      [-0.25, 0.39, -0.66, 0xf7fbff],
    ];
    for (const [tx, ty, tz, col] of backTail) {
      main.push({ geo: new THREE.BoxGeometry(0.15, 0.105, 0.05), color: col, pos: [tx, ty, tz], rot: [-0.36, -0.2, 0.12] });
    }

    acc.frost_snowman = {
      main: pack(main),
      glow: null,
      orbit: null,
      orbitGlow: null,
      outlineWidth: 0.011,
    };
  }

  // =========================================================================
  // 9. phantom_reef — floating spectral halo crown + wispy ghostly shoulder mantle (jelly)
  // =========================================================================
  {
    const main = [];
    const glow = [];
    const orbitGlow = [];

    // Floating tilted spectral halo crown (inside animatedPivot above jelly dome y=1.39)
    orbitGlow.push({
      geo: new THREE.TorusGeometry(0.35, 0.028, 10, 28),
      color: 0x6bffdf,
      rot: [Math.PI / 2, 0, 0],
    });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      orbitGlow.push({
        geo: new THREE.ConeGeometry(0.036, 0.14, 4),
        color: 0xb8fff2,
        pos: [Math.sin(a) * 0.35, 0.07, Math.cos(a) * 0.35],
      });
      orbitGlow.push({
        geo: new THREE.OctahedronGeometry(0.032, 0),
        color: 0x45f2d6,
        pos: [Math.sin(a + 0.52) * 0.46, -0.02, Math.cos(a + 0.52) * 0.46],
      });
    }

    // Wispy tattered ghostly shoulder mantle wrapping jelly shoulders & upper back
    main.push({
      geo: new THREE.TorusGeometry(0.51, 0.054, 8, 26),
      color: 0x164a56,
      pos: [0, 0.76, 0],
      rot: [Math.PI / 2, 0, 0],
      scale: [1.04, 0.95, 1],
    });
    // Tattered ghostly back drape ribbons
    const tatters = [
      [-0.36, 0.52, -0.48, 0.14, 0.46, 0.22],
      [-0.18, 0.46, -0.53, 0.15, 0.56, 0.10],
      [0.0, 0.42, -0.55, 0.16, 0.62, 0.0],
      [0.18, 0.46, -0.53, 0.15, 0.56, -0.10],
      [0.36, 0.52, -0.48, 0.14, 0.46, -0.22],
    ];
    for (const [tx, ty, tz, tw, th, rz] of tatters) {
      main.push({
        geo: new THREE.ConeGeometry(tw * 0.7, th, 4),
        color: 0x133f4a,
        pos: [tx, ty, tz],
        rot: [Math.PI - 0.18, 0, rz],
        scale: [1, 1, 0.28],
      });
      // Glowing ectoplasmic wisp tips
      glow.push({
        geo: new THREE.OctahedronGeometry(0.052, 0),
        color: 0x52ffda,
        pos: [tx * 1.05, ty - th * 0.46, tz - 0.05],
        scale: [0.65, 1.45, 0.5],
      });
    }
    // Floating ghostly shoulder flame wisps
    for (const s of [-1, 1]) {
      glow.push({
        geo: new THREE.ConeGeometry(0.075, 0.28, 6),
        color: 0x5effde,
        pos: [s * 0.56, 0.88, -0.06],
        rot: [-0.18, 0, -s * 0.34],
      });
      glow.push({
        geo: new THREE.SphereGeometry(0.055, 10, 8),
        color: 0xc2fff4,
        pos: [s * 0.62, 1.04, -0.08],
      });
    }

    acc.phantom_reef = {
      main: pack(main),
      glow: pack(glow),
      orbit: null,
      orbitGlow: pack(orbitGlow),
      orbitCenter: [0, 1.56, 0],
      orbitTilt: [0.22, 0, -0.16],
      emissive: 0x4af2c8,
      emissiveIntensity: 1.1,
      outlineWidth: 0.011,
    };
  }

  // =========================================================================
  // 10. cyber_star — glowing cyan wrap-around visor + twin swept dorsal thruster fins
  // =========================================================================
  {
    const main = [];
    const glow = [];

    // Carbon-black cyber visor frame & temple ear-pods across eyes (y = 1.05)
    main.push({
      geo: new THREE.CylinderGeometry(0.41, 0.41, 0.21, 24, 1, true, -Math.PI * 0.36, Math.PI * 0.72),
      color: 0x121829,
      pos: [0, 1.05, 0.0],
      scale: [1.0, 1, 0.90],
    });
    // Glowing cyan wrap-around telemetry visor band
    glow.push({
      geo: new THREE.CylinderGeometry(0.422, 0.422, 0.125, 24, 1, true, -Math.PI * 0.33, Math.PI * 0.66),
      color: 0x00f6ff,
      pos: [0, 1.05, 0.008],
      scale: [1.0, 1, 0.90],
    });
    // Temple side sensor pods & tiny dorsal comms antenna
    for (const s of [-1, 1]) {
      main.push({ geo: new THREE.BoxGeometry(0.09, 0.14, 0.14), color: 0x1e2845, pos: [s * 0.37, 1.05, 0.08], rot: [0, s * 0.4, 0] });
      glow.push({ geo: new THREE.BoxGeometry(0.025, 0.08, 0.08), color: 0xff3df2, pos: [s * 0.42, 1.05, 0.08], rot: [0, s * 0.4, 0] });
    }
    main.push({ geo: new THREE.CylinderGeometry(0.012, 0.018, 0.26, 6), color: 0x1e2845, pos: [-0.36, 1.24, 0.04], rot: [-0.12, 0, 0.18] });
    glow.push({ geo: new THREE.SphereGeometry(0.028, 8, 6), color: 0x00f6ff, pos: [-0.38, 1.37, 0.02] });

    // Dorsal cyber thruster backpack + twin swept thruster fins
    main.push({ geo: new THREE.BoxGeometry(0.44, 0.42, 0.18), color: 0x161e36, pos: [0, 0.64, -0.50] });
    glow.push({ geo: new THREE.BoxGeometry(0.14, 0.24, 0.04), color: 0x00f6ff, pos: [0, 0.66, -0.59] });

    for (const s of [-1, 1]) {
      // Swept aerodynamic fin wing
      main.push({
        geo: new THREE.BoxGeometry(0.56, 0.16, 0.06),
        color: 0x1c2747,
        pos: [s * 0.40, 0.90, -0.58],
        rot: [-0.26, s * 0.32, s * 0.72],
      });
      // Glowing cyan leading-edge energy strip
      glow.push({
        geo: new THREE.BoxGeometry(0.52, 0.036, 0.072),
        color: 0x00f6ff,
        pos: [s * 0.42, 0.96, -0.57],
        rot: [-0.26, s * 0.32, s * 0.72],
      });
      // Twin round thruster exhaust cones + glowing plasma cores
      main.push({
        geo: new THREE.CylinderGeometry(0.085, 0.11, 0.18, 14),
        color: 0x111728,
        pos: [s * 0.19, 0.48, -0.56],
        rot: [0.35, 0, -s * 0.12],
      });
      glow.push({
        geo: new THREE.SphereGeometry(0.078, 10, 8),
        color: 0x00f6ff,
        pos: [s * 0.20, 0.39, -0.60],
        scale: [0.95, 1.4, 0.95],
      });
    }

    acc.cyber_star = {
      main: pack(main),
      glow: pack(glow),
      orbit: null,
      orbitGlow: null,
      emissive: 0x00f6ff,
      emissiveIntensity: 1.2,
      outlineWidth: 0.012,
    };
  }

  // =========================================================================
  // 11. nutcracker — ornate shako hat w/ plume + gilded epaulettes + brass chest frogs
  // =========================================================================
  {
    const main = [];
    // Tall ornate crimson-and-gold shako drum-major hat
    const shakoGeo = latheFrom([
      [0.24, 0.0], [0.245, 0.18], [0.275, 0.42], [0.30, 0.54], [0.28, 0.56], [0.01, 0.56],
    ], 22);
    main.push({ geo: shakoGeo, color: 0xb8162c, pos: [0, 1.28, 0] });
    // Patent-black shako front visor bill
    main.push({
      geo: new THREE.CylinderGeometry(0.28, 0.31, 0.036, 18, 1, false, -Math.PI * 0.38, Math.PI * 0.76),
      color: 0x17141f,
      pos: [0, 1.285, 0.08],
      rot: [0.22, 0, 0],
    });
    // Gold shako top trim, chin-band & starburst badge
    main.push({ geo: new THREE.TorusGeometry(0.295, 0.024, 8, 22), color: 0xf7c531, pos: [0, 1.82, 0], rot: [Math.PI / 2, 0, 0] });
    main.push({ geo: new THREE.TorusGeometry(0.248, 0.020, 8, 22), color: 0xf7c531, pos: [0, 1.32, 0], rot: [Math.PI / 2, 0, 0] });
    pushFiveStar(main, 0, 1.56, 0.29, 0.11, 0xffd54a);
    // Crisscrossed gold front shako braids flush with front cylinder
    main.push({ geo: new THREE.TorusGeometry(0.268, 0.015, 6, 20, Math.PI), color: 0xffd54a, pos: [0, 1.52, 0.0], rot: [Math.PI / 2 + 0.42, 0, 0] });
    main.push({ geo: new THREE.TorusGeometry(0.268, 0.015, 6, 20, Math.PI), color: 0xffd54a, pos: [0, 1.52, 0.0], rot: [Math.PI / 2 - 0.42, 0, 0] });
    // Tall white feathered drum-major plume atop shako
    main.push({ geo: new THREE.CylinderGeometry(0.038, 0.028, 0.08, 10), color: 0xf7c531, pos: [0, 1.86, 0.10] });
    main.push({ geo: new THREE.SphereGeometry(0.082, 12, 10), color: 0xfffdf7, pos: [0, 1.98, 0.10], scale: [0.82, 1.65, 0.85] });

    // Upright royal crimson & gold collar
    main.push({
      geo: new THREE.CylinderGeometry(0.49, 0.53, 0.12, 24, 1, true),
      color: 0xb8162c,
      pos: [0, 0.79, 0],
      scale: [1.05, 1, 0.88],
    });
    main.push({
      geo: new THREE.TorusGeometry(0.50, 0.022, 6, 24),
      color: 0xf7c531,
      pos: [0, 0.85, 0],
      rot: [Math.PI / 2, 0, 0],
      scale: [1.05, 0.88, 1],
    });

    // Gilded tasseled epaulettes on both shoulders
    for (const s of [-1, 1]) {
      main.push({
        geo: new THREE.BoxGeometry(0.26, 0.065, 0.19),
        color: 0xf7c531,
        pos: [s * 0.54, 0.80, 0],
        rot: [0, 0, -s * 0.24],
      });
      main.push({
        geo: new THREE.BoxGeometry(0.18, 0.072, 0.12),
        color: 0xb8162c,
        pos: [s * 0.52, 0.81, 0],
        rot: [0, 0, -s * 0.24],
      });
      // Hanging golden fringe tassels
      for (let t = -2; t <= 2; t++) {
        main.push({
          geo: new THREE.CylinderGeometry(0.015, 0.018, 0.13, 6),
          color: 0xffd54a,
          pos: [s * 0.65, 0.71, t * 0.042],
        });
      }
    }

    // Braided brass chest frogs & central regimental placket
    main.push({ geo: new THREE.BoxGeometry(0.14, 0.42, 0.06), color: 0x16244d, pos: [0, 0.51, 0.515] });
    for (const [fy, fz, fw] of [[0.64, 0.528, 0.34], [0.54, 0.532, 0.38], [0.44, 0.518, 0.34], [0.34, 0.495, 0.28]]) {
      main.push({ geo: new THREE.BoxGeometry(fw, 0.032, 0.045), color: 0xf7c531, pos: [0, fy, fz] });
      for (const s of [-1, 1]) {
        main.push({ geo: new THREE.SphereGeometry(0.028, 8, 6), color: 0xffe478, pos: [s * (fw * 0.48), fy, fz + 0.015] });
      }
    }

    acc.nutcracker = {
      main: pack(main),
      glow: null,
      orbit: null,
      orbitGlow: null,
      outlineWidth: 0.011,
    };
  }

  // =========================================================================
  // 12. magma_lord — volcanic crown horns + lava shoulder vents + molten chest plate
  // =========================================================================
  {
    const main = [];
    const glow = [];

    // Jagged obsidian volcanic crown circlet & 5 jagged horn spires
    main.push({
      geo: new THREE.TorusGeometry(0.24, 0.045, 7, 16),
      color: 0x1c161f,
      pos: [0, 1.27, 0],
      rot: [Math.PI / 2, 0, 0],
      scale: [1.08, 0.92, 1],
    });
    const hornSpecs = [
      { pos: [0, 1.56, 0.16], rot: [0.32, 0, 0], r: 0.065, h: 0.34 },
      { pos: [0.22, 1.54, 0.06], rot: [0.12, 0, -0.48], r: 0.072, h: 0.42 },
      { pos: [-0.22, 1.54, 0.06], rot: [0.12, 0, 0.48], r: 0.072, h: 0.42 },
      { pos: [0.18, 1.46, -0.14], rot: [-0.42, 0, -0.35], r: 0.058, h: 0.30 },
      { pos: [-0.18, 1.46, -0.14], rot: [-0.42, 0, 0.35], r: 0.058, h: 0.30 },
    ];
    for (const h of hornSpecs) {
      main.push({ geo: new THREE.ConeGeometry(h.r, h.h, 5), color: 0x1b151e, pos: h.pos, rot: h.rot });
    }
    // Glowing lava crown veins
    glow.push({ geo: new THREE.OctahedronGeometry(0.068, 0), color: 0xff6a14, pos: [0, 1.38, 0.22], scale: [0.85, 1.25, 0.65] });
    glow.push({
      geo: new THREE.TorusGeometry(0.252, 0.015, 6, 18),
      color: 0xff7719,
      pos: [0, 1.28, 0],
      rot: [Math.PI / 2, 0, 0],
      scale: [1.08, 0.92, 1],
    });

    // Twin volcanic lava shoulder vents (obsidian chimneys + blazing molten cores)
    for (const s of [-1, 1]) {
      main.push({
        geo: new THREE.CylinderGeometry(0.11, 0.16, 0.26, 7),
        color: 0x1e1721,
        pos: [s * 0.56, 0.84, -0.02],
        rot: [-0.12, 0, -s * 0.46],
      });
      // Jagged basalt rim teeth
      main.push({ geo: new THREE.ConeGeometry(0.055, 0.14, 4), color: 0x261d29, pos: [s * 0.64, 0.98, 0.02], rot: [0, 0, -s * 0.55] });
      // Blazing lava chimney core & floating ember
      glow.push({
        geo: new THREE.SphereGeometry(0.088, 10, 8),
        color: 0xff6200,
        pos: [s * 0.61, 0.94, -0.03],
        scale: [1, 0.85, 1],
      });
      glow.push({
        geo: new THREE.OctahedronGeometry(0.042, 0),
        color: 0xffc838,
        pos: [s * 0.68, 1.09, -0.04],
      });
    }

    // Cracked molten obsidian chest plate + glowing hydrothermal lava fissures
    for (const s of [-1, 1]) {
      main.push({
        geo: new THREE.BoxGeometry(0.24, 0.30, 0.095),
        color: 0x1c1620,
        pos: [s * 0.16, 0.56, 0.51],
        rot: [0.06, s * 0.28, -s * 0.08],
      });
    }
    main.push({ geo: new THREE.BoxGeometry(0.32, 0.13, 0.09), color: 0x1c1620, pos: [0, 0.37, 0.49] });
    // Glowing lava core & fissure seams
    glow.push({ geo: new THREE.OctahedronGeometry(0.095, 0), color: 0xff6e14, pos: [0, 0.56, 0.545], scale: [0.9, 1.25, 0.55] });
    glow.push({ geo: new THREE.BoxGeometry(0.036, 0.36, 0.04), color: 0xff9b26, pos: [0, 0.53, 0.535] });
    glow.push({ geo: new THREE.BoxGeometry(0.38, 0.032, 0.04), color: 0xff6200, pos: [0, 0.44, 0.52] });
    // Back volcanic spine vents (readable from 3rd-person!)
    for (let i = 0; i < 3; i++) {
      main.push({ geo: new THREE.ConeGeometry(0.072, 0.19, 5), color: 0x1c1620, pos: [0, 0.78 - i * 0.16, -0.53], rot: [-1.15, 0, 0] });
      glow.push({ geo: new THREE.SphereGeometry(0.036, 8, 6), color: 0xff6a14, pos: [0, 0.74 - i * 0.16, -0.52] });
    }

    acc.magma_lord = {
      main: pack(main),
      glow: pack(glow),
      orbit: null,
      orbitGlow: null,
      emissive: 0xff5a00,
      emissiveIntensity: 1.25,
      outlineWidth: 0.012,
    };
  }

  // =========================================================================
  // 13. ice_monarch — crystalline glacier crown + icy pauldrons & royal collar (starKnight)
  // =========================================================================
  {
    const main = [];
    const glow = [];

    // Crystalline glacier crown around top starKnight ray (y = 1.28)
    main.push({
      geo: new THREE.TorusGeometry(0.24, 0.034, 6, 16),
      color: 0x3b86d9,
      pos: [0, 1.28, 0.01],
      rot: [Math.PI / 2, 0, 0],
      scale: [1.06, 0.88, 1],
    });
    const shards = [
      { pos: [0, 1.62, 0.10], rot: [0.16, 0, 0], r: 0.074, h: 0.44, glow: true },
      { pos: [0.16, 1.56, 0.06], rot: [0.12, 0, -0.32], r: 0.060, h: 0.36, glow: false },
      { pos: [-0.16, 1.56, 0.06], rot: [0.12, 0, 0.32], r: 0.060, h: 0.36, glow: false },
      { pos: [0.24, 1.46, -0.02], rot: [-0.08, 0, -0.58], r: 0.052, h: 0.30, glow: true },
      { pos: [-0.24, 1.46, -0.02], rot: [-0.08, 0, 0.58], r: 0.052, h: 0.30, glow: true },
      { pos: [0.12, 1.48, -0.14], rot: [-0.36, 0, -0.22], r: 0.050, h: 0.28, glow: false },
      { pos: [-0.12, 1.48, -0.14], rot: [-0.36, 0, 0.22], r: 0.050, h: 0.28, glow: false },
    ];
    for (const sh of shards) {
      const target = sh.glow ? glow : main;
      const col = sh.glow ? 0xaef6ff : 0x5cc4ff;
      target.push({ geo: new THREE.ConeGeometry(sh.r, sh.h, 5), color: col, pos: sh.pos, rot: sh.rot });
    }
    glow.push({ geo: new THREE.OctahedronGeometry(0.068, 0), color: 0xe3fcff, pos: [0, 1.36, 0.23], scale: [0.8, 1.3, 0.45] });

    // Jagged icy shoulder pauldron crystal bursts on top of starKnight pauldrons (x=±0.44, y=0.76)
    for (const s of [-1, 1]) {
      main.push({ geo: new THREE.ConeGeometry(0.085, 0.34, 5), color: 0x4fb5ff, pos: [s * 0.58, 0.96, 0.0], rot: [0, 0, -s * 0.55] });
      glow.push({ geo: new THREE.ConeGeometry(0.062, 0.28, 5), color: 0xbaf8ff, pos: [s * 0.66, 0.88, 0.08], rot: [0.22, 0, -s * 0.82] });
      main.push({ geo: new THREE.ConeGeometry(0.062, 0.26, 5), color: 0x3b86d9, pos: [s * 0.54, 0.90, -0.12], rot: [-0.32, 0, -s * 0.42] });
    }

    // Frosted royal high-collar ice spikes flaring behind neck (above starKnight cape pivot)
    for (let i = -3; i <= 3; i++) {
      const a = i * 0.36;
      const h = 0.34 - Math.abs(i) * 0.04;
      const target = i % 2 === 0 ? glow : main;
      const col = i % 2 === 0 ? 0xbef9ff : 0x4ca8f5;
      target.push({
        geo: new THREE.ConeGeometry(0.056, h, 4),
        color: col,
        pos: [Math.sin(a) * 0.38, 0.88 + (3 - Math.abs(i)) * 0.025, -Math.cos(a) * 0.30 - 0.04],
        rot: [-0.42, 0, -Math.sin(a) * 0.38],
        scale: [1, 1, 0.5],
      });
    }

    acc.ice_monarch = {
      main: pack(main),
      glow: pack(glow),
      orbit: null,
      orbitGlow: null,
      emissive: 0x7ce8ff,
      emissiveIntensity: 0.95,
      outlineWidth: 0.011,
    };
  }

  // =========================================================================
  // 14. void_reaper — orbiting dark-matter halo ring + twin-spire crown + violet rune mantle
  // =========================================================================
  {
    const main = [];
    const glow = [];
    const orbit = [];
    const orbitGlow = [];

    // Orbiting dark-matter halo ring & shards inside animatedPivot
    orbit.push({
      geo: new THREE.TorusGeometry(0.56, 0.024, 8, 32),
      color: 0x160b26,
      rot: [Math.PI / 2, 0, 0],
    });
    orbitGlow.push({
      geo: new THREE.TorusGeometry(0.51, 0.014, 6, 32),
      color: 0xc85cff,
      rot: [Math.PI / 2, 0, 0],
    });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      orbit.push({
        geo: new THREE.OctahedronGeometry(0.068, 0),
        color: 0x1d0e33,
        pos: [Math.cos(a) * 0.58, 0, Math.sin(a) * 0.58],
        scale: [0.7, 1.45, 0.7],
      });
      orbitGlow.push({
        geo: new THREE.OctahedronGeometry(0.036, 0),
        color: 0xe38aff,
        pos: [Math.cos(a + Math.PI / 4) * 0.51, 0.02, Math.sin(a + Math.PI / 4) * 0.51],
      });
    }

    // Tall obsidian twin-spire crown
    main.push({
      geo: new THREE.TorusGeometry(0.24, 0.042, 8, 20),
      color: 0x150a24,
      pos: [0, 1.26, 0],
      rot: [Math.PI / 2, 0, 0],
      scale: [1.08, 0.92, 1],
    });
    for (const s of [-1, 1]) {
      main.push({
        geo: new THREE.ConeGeometry(0.072, 0.54, 5),
        color: 0x170b29,
        pos: [s * 0.21, 1.56, 0.0],
        rot: [-0.08, 0, -s * 0.22],
      });
      main.push({
        geo: new THREE.ConeGeometry(0.048, 0.28, 5),
        color: 0x24123d,
        pos: [s * 0.30, 1.40, -0.06],
        rot: [-0.22, 0, -s * 0.65],
      });
    }
    // Floating violet abyssal core gem between the twin spires
    glow.push({ geo: new THREE.OctahedronGeometry(0.082, 0), color: 0xd46bff, pos: [0, 1.54, 0.08], scale: [0.78, 1.45, 0.78] });

    // Glowing violet rune mantle draping shoulders & upper back
    main.push({
      geo: new THREE.TorusGeometry(0.55, 0.068, 8, 26),
      color: 0x170b29,
      pos: [0, 0.77, 0],
      rot: [Math.PI / 2, 0, 0],
      scale: [1.06, 0.90, 1],
    });
    for (const s of [-1, 1]) {
      main.push({
        geo: new THREE.ConeGeometry(0.15, 0.36, 5),
        color: 0x1e0e36,
        pos: [s * 0.62, 0.85, -0.02],
        rot: [-0.10, 0, -s * 0.92],
        scale: [1, 1, 0.65],
      });
      glow.push({
        geo: new THREE.BoxGeometry(0.12, 0.036, 0.045),
        color: 0xc85cff,
        pos: [s * 0.56, 0.82, 0.08],
        rot: [0, s * 0.35, -s * 0.22],
      });
    }
    // Chest & back glowing rune emblems
    glow.push({ geo: new THREE.OctahedronGeometry(0.075, 0), color: 0xc85cff, pos: [0, 0.66, 0.525], scale: [0.75, 1.3, 0.35] });
    for (let i = 0; i < 3; i++) {
      glow.push({ geo: new THREE.OctahedronGeometry(0.052, 0), color: 0xb84dff, pos: [0, 0.72 - i * 0.15, -0.52], scale: [0.8, 1.25, 0.35] });
    }

    acc.void_reaper = {
      main: pack(main),
      glow: pack(glow),
      orbit: pack(orbit),
      orbitGlow: pack(orbitGlow),
      orbitCenter: [0, 1.56, 0],
      orbitTilt: [0.30, 0, -0.20],
      emissive: 0xb84dff,
      emissiveIntensity: 1.2,
      outlineWidth: 0.012,
    };
  }

  // =========================================================================
  // 15. celestial_star — golden starlight tiara + sculpted constellation wings (starKnight)
  // =========================================================================
  {
    const main = [];
    const glow = [];
    const orbitGlow = [];

    // Radiant golden starlight tiara atop starKnight head (y = 1.28..1.76)
    main.push({
      geo: new THREE.TorusGeometry(0.24, 0.028, 8, 22),
      color: 0xffcc33,
      pos: [0, 1.28, 0.02],
      rot: [Math.PI / 2, 0, 0],
      scale: [1.06, 0.88, 1],
    });
    const rays = [
      { pos: [0, 1.56, 0.15], rot: [0.22, 0, 0], h: 0.36, r: 0.048 },
      { pos: [0.13, 1.50, 0.13], rot: [0.18, 0, -0.34], h: 0.28, r: 0.038 },
      { pos: [-0.13, 1.50, 0.13], rot: [0.18, 0, 0.34], h: 0.28, r: 0.038 },
      { pos: [0.23, 1.40, 0.06], rot: [0.10, 0, -0.68], h: 0.22, r: 0.032 },
      { pos: [-0.23, 1.40, 0.06], rot: [0.10, 0, 0.68], h: 0.22, r: 0.032 },
    ];
    for (const r of rays) {
      main.push({ geo: new THREE.ConeGeometry(r.r, r.h, 4), color: 0xffd54a, pos: r.pos, rot: r.rot, scale: [1, 1, 0.45] });
    }
    pushFiveStar(glow, 0, 1.42, 0.23, 0.095, 0xfff3a8);

    // Twin sculpted golden constellation wings sweeping behind shoulders!
    for (const s of [-1, 1]) {
      // Central wing mount hub behind shoulder
      main.push({ geo: new THREE.SphereGeometry(0.085, 10, 8), color: 0xffcc33, pos: [s * 0.26, 0.78, -0.29] });

      // 4 tiered sculpted golden feather-blades fanning wide & upward
      const feathers = [
        { p: [s * 0.68, 1.18, -0.44], rot: [-0.18, -s * 0.34, -s * 0.88], len: 0.92, w: 0.072, node: [s * 1.06, 1.40, -0.56] },
        { p: [s * 0.70, 0.96, -0.46], rot: [-0.16, -s * 0.36, -s * 1.18], len: 0.84, w: 0.065, node: [s * 1.06, 1.08, -0.58] },
        { p: [s * 0.64, 0.74, -0.45], rot: [-0.14, -s * 0.34, -s * 1.48], len: 0.70, w: 0.058, node: [s * 0.96, 0.76, -0.55] },
        { p: [s * 0.54, 0.56, -0.43], rot: [-0.12, -s * 0.30, -s * 1.78], len: 0.54, w: 0.050, node: [s * 0.78, 0.48, -0.50] },
      ];
      for (const f of feathers) {
        main.push({
          geo: new THREE.ConeGeometry(f.w, f.len, 4),
          color: 0xffcf40,
          pos: f.p,
          rot: f.rot,
          scale: [1, 1, 0.32],
        });
        glow.push({
          geo: new THREE.OctahedronGeometry(0.056, 0),
          color: 0xfff7b8,
          pos: f.node,
        });
      }
      // Constellation energy arc connecting the star nodes
      const arcCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.26, 0.78, -0.29),
        new THREE.Vector3(s * 0.66, 1.12, -0.44),
        new THREE.Vector3(s * 1.06, 1.40, -0.56),
      ]);
      glow.push({ geo: new THREE.TubeGeometry(arcCurve, 12, 0.016, 6, false), color: 0xffe875 });
    }

    // Orbiting tiny golden starlight motes high around crown
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      orbitGlow.push({
        geo: new THREE.OctahedronGeometry(0.040, 0),
        color: 0xfff2a6,
        pos: [Math.cos(a) * 0.38, Math.sin(a * 2) * 0.05, Math.sin(a) * 0.38],
      });
    }

    acc.celestial_star = {
      main: pack(main),
      glow: pack(glow),
      orbit: null,
      orbitGlow: pack(orbitGlow),
      orbitCenter: [0, 1.66, 0],
      orbitTilt: [0.12, 0, 0.08],
      emissive: 0xffe26b,
      emissiveIntensity: 1.15,
      outlineWidth: 0.011,
    };
  }

  // =========================================================================
  // 16. nightmare_king — jagged crimson-obsidian crown w/ red gem + spiked shadow mantle
  // =========================================================================
  {
    const main = [];
    const glow = [];

    // Jagged crimson-obsidian nightmare crown
    main.push({
      geo: new THREE.TorusGeometry(0.245, 0.046, 8, 18),
      color: 0x16070d,
      pos: [0, 1.26, 0],
      rot: [Math.PI / 2, 0, 0],
      scale: [1.08, 0.92, 1],
    });
    const crownSpikes = [
      { pos: [0, 1.62, 0.16], rot: [0.24, 0, 0], r: 0.068, h: 0.44, col: 0x1a060d },
      { pos: [0.15, 1.56, 0.11], rot: [0.18, 0, -0.34], r: 0.062, h: 0.42, col: 0x3b0816 },
      { pos: [-0.15, 1.56, 0.11], rot: [0.18, 0, 0.34], r: 0.062, h: 0.42, col: 0x3b0816 },
      { pos: [0.28, 1.50, -0.02], rot: [-0.08, 0, -0.68], r: 0.064, h: 0.38, col: 0x1a060d },
      { pos: [-0.28, 1.50, -0.02], rot: [-0.08, 0, 0.68], r: 0.064, h: 0.38, col: 0x1a060d },
      { pos: [0.18, 1.46, -0.17], rot: [-0.46, 0, -0.32], r: 0.052, h: 0.32, col: 0x2b0711 },
      { pos: [-0.18, 1.46, -0.17], rot: [-0.46, 0, 0.32], r: 0.052, h: 0.32, col: 0x2b0711 },
    ];
    for (const sp of crownSpikes) {
      main.push({ geo: new THREE.ConeGeometry(sp.r, sp.h, 4), color: sp.col, pos: sp.pos, rot: sp.rot });
    }
    // Glowing crimson core ruby gem at crown brow
    glow.push({ geo: new THREE.OctahedronGeometry(0.086, 0), color: 0xff1e3c, pos: [0, 1.38, 0.265], scale: [0.85, 1.35, 0.52] });
    glow.push({
      geo: new THREE.TorusGeometry(0.258, 0.014, 6, 20),
      color: 0xff2644,
      pos: [0, 1.26, 0],
      rot: [Math.PI / 2, 0, 0],
      scale: [1.08, 0.92, 1],
    });

    // Spiked shadow mantle collar flaring dramatically behind shoulders & neck
    main.push({
      geo: new THREE.TorusGeometry(0.55, 0.065, 8, 26),
      color: 0x16060c,
      pos: [0, 0.77, 0],
      rot: [Math.PI / 2, 0, 0],
      scale: [1.06, 0.90, 1],
    });
    for (let i = -3; i <= 3; i++) {
      const a = i * 0.42;
      const h = 0.44 - Math.abs(i) * 0.04;
      main.push({
        geo: new THREE.ConeGeometry(0.082, h, 4),
        color: i % 2 === 0 ? 0x17060c : 0x3b0816,
        pos: [Math.sin(a) * 0.56, 0.92 + (3 - Math.abs(i)) * 0.025, -Math.cos(a) * 0.50 - 0.04],
        rot: [-0.52, 0, -Math.sin(a) * 0.52],
        scale: [1, 1, 0.48],
      });
    }
    for (const s of [-1, 1]) {
      main.push({
        geo: new THREE.ConeGeometry(0.11, 0.34, 4),
        color: 0x17060c,
        pos: [s * 0.64, 0.88, 0.02],
        rot: [0.06, 0, -s * 0.88],
      });
      glow.push({
        geo: new THREE.OctahedronGeometry(0.048, 0),
        color: 0xff1e3c,
        pos: [s * 0.56, 0.80, 0.14],
        scale: [0.75, 1.25, 0.5],
      });
    }
    // Glowing nightmare chest sigil
    glow.push({ geo: new THREE.OctahedronGeometry(0.085, 0), color: 0xff1e3c, pos: [0, 0.64, 0.53], scale: [0.78, 1.38, 0.36] });

    acc.nightmare_king = {
      main: pack(main),
      glow: pack(glow),
      orbit: null,
      orbitGlow: null,
      emissive: 0xff1e3c,
      emissiveIntensity: 1.3,
      outlineWidth: 0.012,
    };
  }

  // =========================================================================
  // 17. lost_relic — dimensional rift visor + orbiting dual-world prism shards + crooked red tie
  // =========================================================================
  {
    const main = [];
    const glow = [];
    const orbit = [];
    const orbitGlow = [];

    // Dimensional rift visor across eyes (split sunlit-gold left & rift-cyan right)
    main.push({
      geo: new THREE.CylinderGeometry(0.41, 0.41, 0.20, 20, 1, true, -Math.PI * 0.34, Math.PI * 0.68),
      color: 0x172b42,
      pos: [0, 1.05, 0.0],
      scale: [1.0, 1, 0.90],
    });
    glow.push({
      geo: new THREE.CylinderGeometry(0.422, 0.422, 0.115, 14, 1, true, 0.02, Math.PI * 0.31),
      color: 0xffd25a,
      pos: [0, 1.05, 0.008],
      scale: [1.0, 1, 0.90],
    });
    glow.push({
      geo: new THREE.CylinderGeometry(0.422, 0.422, 0.115, 14, 1, true, -Math.PI * 0.33, Math.PI * 0.31),
      color: 0x52f2ff,
      pos: [0, 1.05, 0.008],
      scale: [1.0, 1, 0.90],
    });
    // Vertical lightning rift seam down center of visor
    glow.push({ geo: new THREE.BoxGeometry(0.026, 0.22, 0.03), color: 0xffffff, pos: [0, 1.05, 0.385], rot: [0, 0, 0.12] });

    // Crooked red necktie emblem & crisp white collar V on chest
    main.push({ geo: new THREE.BoxGeometry(0.14, 0.075, 0.045), color: 0xffffff, pos: [-0.08, 0.74, 0.495], rot: [0.06, -0.22, -0.45] });
    main.push({ geo: new THREE.BoxGeometry(0.14, 0.075, 0.045), color: 0xffffff, pos: [0.08, 0.74, 0.495], rot: [0.06, 0.22, 0.45] });
    main.push({ geo: new THREE.BoxGeometry(0.095, 0.085, 0.055), color: 0xd91c2b, pos: [0.01, 0.71, 0.515], rot: [0.05, 0, 0.12] });
    main.push({
      geo: new THREE.ConeGeometry(0.082, 0.34, 4),
      color: 0xe62030,
      pos: [0.045, 0.52, 0.535],
      rot: [Math.PI + 0.04, 0, 0.16],
      scale: [1.0, 1, 0.34],
    });

    // Orbiting dual-world prism shards around shoulders (inside animatedPivot)
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const isSunny = i % 2 === 0;
      const r = 0.78;
      const yOff = (i % 2 === 0 ? 0.10 : -0.08);
      const px = Math.cos(a) * r;
      const pz = Math.sin(a) * r;
      orbit.push({
        geo: new THREE.OctahedronGeometry(0.095, 0),
        color: isSunny ? 0xf5a631 : 0x1d4d6e,
        pos: [px, yOff, pz],
        rot: [0.3, a, 0.2],
        scale: [0.68, 1.55, 0.68],
      });
      orbitGlow.push({
        geo: new THREE.OctahedronGeometry(0.055, 0),
        color: isSunny ? 0xffe478 : 0x52f2ff,
        pos: [px, yOff, pz],
        rot: [0.3, a, 0.2],
        scale: [0.9, 0.9, 0.9],
      });
    }
    orbitGlow.push({
      geo: new THREE.TorusGeometry(0.78, 0.012, 6, 36),
      color: 0x52f2ff,
      rot: [Math.PI / 2, 0, 0],
    });

    acc.lost_relic = {
      main: pack(main),
      glow: pack(glow),
      orbit: pack(orbit),
      orbitGlow: pack(orbitGlow),
      orbitCenter: [0, 0.86, 0],
      orbitTilt: [0.16, 0, 0.12],
      emissive: 0x52f2ff,
      emissiveIntensity: 1.15,
      outlineWidth: 0.011,
    };
  }

  // =========================================================================
  // 18. holiday_spirit — illuminated golden star-tree crown + golden sleigh-bell sash
  // =========================================================================
  {
    const main = [];
    const glow = [];
    const orbitGlow = [];

    // Gilded crown base circlet
    main.push({
      geo: new THREE.TorusGeometry(0.24, 0.036, 8, 22),
      color: 0xf7c531,
      pos: [0, 1.27, 0],
      rot: [Math.PI / 2, 0, 0],
      scale: [1.06, 0.92, 1],
    });
    // 3-tier stylized aurora-evergreen holiday star-tree crown
    main.push({ geo: new THREE.ConeGeometry(0.28, 0.26, 8), color: 0x167a48, pos: [0, 1.40, 0] });
    main.push({ geo: new THREE.ConeGeometry(0.22, 0.24, 8), color: 0x1d9658, pos: [0, 1.56, 0] });
    main.push({ geo: new THREE.ConeGeometry(0.15, 0.22, 8), color: 0x26b36a, pos: [0, 1.70, 0] });
    // Golden tinsel garland rings
    main.push({ geo: new THREE.TorusGeometry(0.22, 0.016, 6, 18), color: 0xffd54a, pos: [0, 1.38, 0], rot: [Math.PI / 2 + 0.14, 0, 0] });
    main.push({ geo: new THREE.TorusGeometry(0.16, 0.014, 6, 16), color: 0xffd54a, pos: [0, 1.54, 0], rot: [Math.PI / 2 - 0.14, 0, 0] });

    // Glowing colorful festive ornaments tucked onto tree crown
    const ornCols = [0xff2e4c, 0x52f2ff, 0xffe252, 0xff5ce1, 0x52f2ff, 0xff2e4c];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const tier = i % 2 === 0 ? 0 : 1;
      const r = tier === 0 ? 0.23 : 0.165;
      const y = tier === 0 ? 1.36 : 1.53;
      glow.push({
        geo: new THREE.SphereGeometry(0.038, 10, 8),
        color: ornCols[i],
        pos: [Math.sin(a) * r, y, Math.cos(a) * r],
      });
    }
    // Illuminated 5-point golden star topper at apex!
    pushFiveStar(glow, 0, 1.88, 0, 0.145, 0xfff07a);

    // Golden sleigh-bell sash draped diagonally across chest & back
    const sashCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.45, 0.80, 0.16),
      new THREE.Vector3(0.24, 0.68, 0.48),
      new THREE.Vector3(0.0, 0.52, 0.545),
      new THREE.Vector3(-0.24, 0.36, 0.46),
      new THREE.Vector3(-0.44, 0.26, 0.18),
      new THREE.Vector3(-0.44, 0.32, -0.22),
      new THREE.Vector3(-0.18, 0.48, -0.49),
      new THREE.Vector3(0.16, 0.66, -0.49),
      new THREE.Vector3(0.44, 0.78, -0.22),
    ], true);
    main.push({ geo: new THREE.TubeGeometry(sashCurve, 38, 0.044, 8, true), color: 0xc91e38 });
    // Gleaming golden sleigh bells lined along the sash
    for (let i = 0; i < 8; i++) {
      const pt = sashCurve.getPoint(i / 8);
      const outDir = new THREE.Vector3(pt.x, 0, pt.z).normalize();
      const bx = pt.x + outDir.x * 0.048;
      const by = pt.y;
      const bz = pt.z + outDir.z * 0.048;
      main.push({ geo: new THREE.SphereGeometry(0.056, 10, 8), color: 0xffcf38, pos: [bx, by, bz] });
      glow.push({ geo: new THREE.TorusGeometry(0.054, 0.011, 6, 12), color: 0xfff499, pos: [bx, by, bz], rot: [Math.PI / 2, 0, 0] });
    }

    // Orbiting aurora starlight sparkles around the festive crown
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      orbitGlow.push({
        geo: new THREE.OctahedronGeometry(0.036, 0),
        color: i % 2 === 0 ? 0xffe870 : 0x6bffea,
        pos: [Math.cos(a) * 0.38, Math.sin(a * 3) * 0.06, Math.sin(a) * 0.38],
      });
    }

    acc.holiday_spirit = {
      main: pack(main),
      glow: pack(glow),
      orbit: null,
      orbitGlow: pack(orbitGlow),
      orbitCenter: [0, 1.66, 0],
      orbitTilt: [0.10, 0, -0.08],
      emissive: 0xffe46b,
      emissiveIntensity: 1.15,
      outlineWidth: 0.011,
    };
  }

  cachedAccessories = acc;
  return cachedAccessories;
}

/**
 * Instantiates a lightweight Three.js attachment group for `id` using cached geometries
 * and shared/caller-provided materials (ZERO new BufferGeometries allocated on skin switch).
 *
 * `mats` (optional):
 *   { detailMat, glowMat, outline, outlineColor, emissiveColor }
 *
 * Returns `{ group, animatedPivot, glowMesh }`.
 */
export function createAccessoryAttachment(id, mats = {}) {
  const all = buildSkinAccessoryGeometries();
  const entry = typeof id === 'string' && Object.hasOwn(all, id) ? all[id] : null;
  const group = new THREE.Group();
  group.name = entry ? `Accessory_${id}` : 'Accessory_none';

  if (!entry) {
    return { group, animatedPivot: null, glowMesh: null };
  }

  const detailMat = mats?.detailMat || toonMat(0xffffff, { vertexColors: true });
  const emissiveHex = mats?.emissiveColor ?? entry.emissive ?? 0xffffff;
  const glowMat = mats?.glowMat || toonMat(0xffffff, {
    vertexColors: true,
    emissive: emissiveHex,
    emissiveIntensity: entry.emissiveIntensity ?? 1.0,
    tag: `acc-glow-${id}-${emissiveHex}`,
  });

  const applyOutline = (mesh, width) => {
    if (typeof mats?.outline === 'function') {
      mats.outline(mesh, width);
    } else {
      addOutline(mesh, width, mats?.outlineColor ?? 0x1b1030);
    }
  };

  let glowMesh = null;
  let animatedPivot = null;

  if (entry.main) {
    const mainMesh = new THREE.Mesh(entry.main, detailMat);
    mainMesh.name = `AccessoryMain_${id}`;
    mainMesh.castShadow = true;
    mainMesh.receiveShadow = true;
    group.add(mainMesh);
    applyOutline(mainMesh, entry.outlineWidth ?? 0.011);
  }

  if (entry.glow) {
    const gMesh = new THREE.Mesh(entry.glow, glowMat);
    gMesh.name = `AccessoryGlow_${id}`;
    gMesh.userData.noShadow = true;
    gMesh.castShadow = false;
    gMesh.receiveShadow = false;
    group.add(gMesh);
    glowMesh = gMesh;
  }

  if (entry.orbit || entry.orbitGlow) {
    // Outer tilt holder keeps the orbital plane angled while `animatedPivot.rotation.y` spins cleanly!
    const tiltHolder = new THREE.Group();
    tiltHolder.name = `AccessoryOrbitTilt_${id}`;
    const c = entry.orbitCenter || [0, 1.55, 0];
    const t = entry.orbitTilt || [0, 0, 0];
    tiltHolder.position.set(c[0], c[1], c[2]);
    tiltHolder.rotation.set(t[0], t[1], t[2]);
    group.add(tiltHolder);

    animatedPivot = new THREE.Object3D();
    animatedPivot.name = `AccessoryOrbitPivot_${id}`;
    tiltHolder.add(animatedPivot);

    if (entry.orbit) {
      const oMesh = new THREE.Mesh(entry.orbit, detailMat);
      oMesh.name = `AccessoryOrbitMain_${id}`;
      oMesh.castShadow = true;
      oMesh.receiveShadow = true;
      animatedPivot.add(oMesh);
      applyOutline(oMesh, (entry.outlineWidth ?? 0.011) * 0.9);
    }

    if (entry.orbitGlow) {
      const ogMesh = new THREE.Mesh(entry.orbitGlow, glowMat);
      ogMesh.name = `AccessoryOrbitGlow_${id}`;
      ogMesh.userData.noShadow = true;
      ogMesh.castShadow = false;
      ogMesh.receiveShadow = false;
      animatedPivot.add(ogMesh);
      if (!glowMesh) glowMesh = ogMesh;
    }
  }

  return { group, animatedPivot, glowMesh };
}
