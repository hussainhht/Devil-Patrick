// Phase 1: The Lost Visitor — mysterious friendly NPC on Coral Row.
// Original procedural 3D porous sea-sponge visitor who arrived in a corrupted version of their world.
// Stands near Conch Shell House (22.2, -10.8), reacts naturally, tracks player with head,
// supports multi-branch contextual dialogue without granting invincibility or breaking combat.
import * as THREE from 'three';
import { toonMat, addOutline, mergeColored, limbGeometry } from '../render/toon.js';
import { clamp, dampAngle } from '../core/rng.js';

export const VISITOR_POS = Object.freeze({ x: 22.2, z: -10.8, yaw: 0.25, radius: 0.62 });
export const VISITOR_INTERACT_RANGE = 3.4;

const DIALOGUE_ARCS = Object.freeze({
  first: Object.freeze([
    'Where am I?',
    'Wait... something is wrong.',
    'This looks familiar, but it isn\'t my world.',
    'The houses are all twisted... even my front yard feels off.',
    'Have you seen my friend?',
    'I mean my real friend.',
    'That thing walking around here...',
    'That\'s not him.',
    'Please... be careful out there.',
  ]),
  repeat: Object.freeze([
    [
      'You came back! Honestly, I\'m just glad someone down here isn\'t trying to clobber me.',
      'I keep looking up at the water surface, hoping the tide will pull me home.',
      'My real friend would never stare at people with eyes like that...',
      'If you find anything strange tucked behind the buildings, check it out. This whole reef feels stitched together.',
    ],
    [
      'Did you hear that? Sometimes a cold bell rings from nowhere... underwater!',
      'Back home, everyone just flips patties and blows bubbles.',
      'Here? Patrol sirens, glowing rifts, and... wait, is my tie crooked?',
      'Stay sharp. Whatever broke this place is still watching.',
    ],
    [
      'I tried knocking on that big spiral house behind me. Nobody answered.',
      'Well... something tapped back from the inside, so I stepped away real quick.',
      'Promise me if you see my real best buddy, tell him I\'m waiting by the road.',
    ],
  ]),
  secrets: Object.freeze([
    'Hold on — you found those hidden things around the reef?!',
    'I knew I wasn\'t imagining it! Pieces of another world are leaking straight through the seafloor.',
    'There\'s an old snowglobe echo humming somewhere cold... I can almost hear my friend laughing inside it.',
    'Keep digging. Whatever locked us in here left cracks behind.',
  ]),
  nightmare: Object.freeze([
    'Shhh! Keep your voice down!',
    'The air feels heavy... like the whole reef went hunting.',
    'They listen to footsteps now. If you sprint past a corner, they\'ll check where you went.',
    'Use the buildings to break their sightline—and don\'t stop moving!',
  ]),
  frozen: Object.freeze([
    'Wait... why is there frost on your shoulders?!',
    'Snow? Falling UNDERWATER?! That makes zero sense even for my neighborhood!',
    'If there\'s a frozen town out past the rift, be careful around the snowmen and gift boxes...',
    'Some of them aren\'t decorations.',
  ]),
  veteran: Object.freeze([
    'You actually took down that Regent thing?!',
    'When the beacons lit up, the sky blinked for half a second—and I swear I saw my real street.',
    'Maybe this corrupted reef isn\'t permanent after all. Thank you, truly.',
  ]),
});

export function pickVisitorDialogue(profile, settings, interactionIndex = 0) {
  const talks = profile?.visitorTalks ?? 0;
  if (talks <= 0) {
    return { branch: 'first', lines: DIALOGUE_ARCS.first };
  }
  const diff = settings?.difficulty || (settings?.hard ? 'hard' : 'normal');
  const pool = [];
  if (diff === 'nightmare') pool.push({ branch: 'nightmare', lines: DIALOGUE_ARCS.nightmare });
  if (profile?.stats?.perMap?.frozen?.matches > 0 || profile?.presents?.size > 0) {
    pool.push({ branch: 'frozen', lines: DIALOGUE_ARCS.frozen });
  }
  if ((profile?.secrets?.size ?? 0) >= 2) {
    pool.push({ branch: 'secrets', lines: DIALOGUE_ARCS.secrets });
  }
  if ((profile?.stats?.victories ?? 0) >= 1) {
    pool.push({ branch: 'veteran', lines: DIALOGUE_ARCS.veteran });
  }
  for (let i = 0; i < DIALOGUE_ARCS.repeat.length; i++) {
    pool.push({ branch: `repeat_${i}`, lines: DIALOGUE_ARCS.repeat[i] });
  }
  return pool[interactionIndex % pool.length];
}

let cachedGeos = null;
function getVisitorGeometries() {
  if (cachedGeos) return cachedGeos;
  // Slightly rounded organic golden sponge torso (square-ish cartoon visitor)
  const body = new THREE.BoxGeometry(0.76, 0.86, 0.44, 3, 3, 2);
  const pos = body.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const wave = 1 + 0.045 * Math.sin(x * 11 + y * 9) + 0.03 * Math.cos(y * 13 - z * 10);
    pos.setXYZ(i, x * wave, y, z * wave);
  }
  body.computeVertexNormals();

  // Pores scattered on the sponge body
  const poreParts = [];
  const spots = [
    [-0.24, 0.28, 0.22, 0.055], [0.27, 0.24, 0.22, 0.045], [-0.28, -0.10, 0.22, 0.05],
    [0.25, -0.06, 0.22, 0.06], [-0.18, 0.30, -0.22, 0.06], [0.20, 0.14, -0.22, 0.055],
    [0.0, -0.12, -0.22, 0.05], [-0.38, 0.12, 0.04, 0.05], [0.38, -0.04, -0.02, 0.05],
  ];
  for (const [px, py, pz, r] of spots) {
    poreParts.push({ geo: new THREE.SphereGeometry(r, 8, 6), color: 0xc29e20, pos: [px, py, pz], scale: [1, 1, 0.45] });
  }
  const pores = mergeColored(poreParts);

  // Shirt + trousers + crooked red tie + collar
  const outfit = mergeColored([
    { geo: new THREE.BoxGeometry(0.78, 0.18, 0.46), color: 0xf7f5ed, pos: [0, -0.35, 0] },
    { geo: new THREE.BoxGeometry(0.80, 0.24, 0.48), color: 0x6e4726, pos: [0, -0.54, 0] },
    { geo: new THREE.BoxGeometry(0.82, 0.05, 0.50), color: 0x1d161a, pos: [0, -0.46, 0] },
    // crooked worried red tie
    { geo: new THREE.BoxGeometry(0.11, 0.09, 0.06), color: 0xd92534, pos: [0.02, -0.34, 0.24], rot: [0, 0, -0.15] },
    { geo: new THREE.ConeGeometry(0.085, 0.22, 4), color: 0xd92534, pos: [0.05, -0.47, 0.25], rot: [0, Math.PI / 4, Math.PI + 0.14] },
  ]);

  // Wide worried eyes + small round nose + nervous wavy mouth + worried brows
  const faceParts = [];
  for (const s of [-1, 1]) {
    faceParts.push({ geo: new THREE.SphereGeometry(0.135, 14, 10), color: 0xffffff, pos: [s * 0.155, 0.13, 0.21], scale: [1, 1.12, 0.52] });
    faceParts.push({ geo: new THREE.SphereGeometry(0.062, 10, 8), color: 0x2694e8, pos: [s * 0.155, 0.125, 0.265], scale: [1, 1.05, 0.45] });
    faceParts.push({ geo: new THREE.SphereGeometry(0.032, 8, 6), color: 0x111118, pos: [s * 0.155, 0.125, 0.285], scale: [1, 1, 0.4] });
    faceParts.push({ geo: new THREE.BoxGeometry(0.14, 0.032, 0.03), color: 0x5c3c12, pos: [s * 0.165, 0.295, 0.24], rot: [0, 0, s * 0.26] });
  }
  // little protruding worried sponge nose
  faceParts.push({ geo: new THREE.CapsuleGeometry(0.038, 0.09, 4, 8), color: 0xf7df4d, pos: [0, 0.03, 0.27], rot: [Math.PI / 2 - 0.15, 0, 0] });
  // small worried "o" mouth
  faceParts.push({ geo: new THREE.TorusGeometry(0.055, 0.018, 6, 14), color: 0x5e1828, pos: [0, -0.10, 0.235], scale: [1.35, 0.72, 0.5] });
  const face = mergeColored(faceParts);

  const arm = limbGeometry(0.055, 0.042, 0.46, 10);
  arm.translate(0, -0.44, 0);
  const hand = new THREE.SphereGeometry(0.075, 10, 8);
  const leg = limbGeometry(0.05, 0.045, 0.44, 10);
  leg.translate(0, -0.44, 0);
  const shoe = mergeColored([
    { geo: new THREE.SphereGeometry(0.11, 10, 8), color: 0x1a151c, pos: [0, -0.46, 0.05], scale: [0.95, 0.72, 1.45] },
    { geo: new THREE.CylinderGeometry(0.055, 0.055, 0.12, 8), color: 0xf4f4f0, pos: [0, -0.35, 0] },
  ]);

  // Familiar-yet-wrong golden coral planter marker next to him (environmental storytelling)
  const planter = mergeColored([
    { geo: new THREE.CylinderGeometry(0.45, 0.36, 0.55, 12), color: 0xd98636, pos: [0, 0.275, 0] },
    { geo: new THREE.ConeGeometry(0.14, 0.55, 6), color: 0x2f9e52, pos: [0, 0.76, 0], rot: [0.15, 0, 0.1] },
    { geo: new THREE.ConeGeometry(0.12, 0.48, 6), color: 0x3db862, pos: [0.16, 0.72, 0.05], rot: [0.1, 0, -0.48] },
    { geo: new THREE.ConeGeometry(0.12, 0.48, 6), color: 0x3db862, pos: [-0.16, 0.72, -0.04], rot: [-0.1, 0, 0.48] },
  ]);

  // Subtle floating '?' beacon indicator over head when player is nearby
  const cueGeo = new THREE.OctahedronGeometry(0.16, 0);

  cachedGeos = { body, pores, outfit, face, arm, hand, leg, shoe, planter, cueGeo };
  return cachedGeos;
}

export class LostVisitor {
  constructor(game) {
    this.game = game;
    this.pos = new THREE.Vector3(VISITOR_POS.x, 0, VISITOR_POS.z);
    this.baseYaw = VISITOR_POS.yaw;
    this.yaw = VISITOR_POS.yaw;
    this.radius = VISITOR_POS.radius;
    this.t = 0;
    this.glanceT = 2.0;
    this.glanceTarget = 0;
    this.flinchT = 0;
    this.talking = false;
    this.interactionIndex = 0;
    this.visible = false;

    const g = getVisitorGeometries();
    this.root = new THREE.Group();
    this.root.name = 'LostVisitor';

    this.bodyMat = toonMat(0xf7df4d, { unique: true });
    const detailMat = toonMat(0xffffff, { vertexColors: true });

    this.hips = new THREE.Group();
    this.hips.position.y = 0.52;
    this.root.add(this.hips);

    this.torsoPivot = new THREE.Group();
    this.torsoPivot.position.y = 0.62;
    this.hips.add(this.torsoPivot);

    const bodyMesh = new THREE.Mesh(g.body, this.bodyMat);
    addOutline(bodyMesh, 0.025, 0x3b2a12);
    const poresMesh = new THREE.Mesh(g.pores, detailMat);
    const outfitMesh = new THREE.Mesh(g.outfit, detailMat);
    addOutline(outfitMesh, 0.02, 0x2a1830);
    this.faceGroup = new THREE.Group();
    const faceMesh = new THREE.Mesh(g.face, detailMat);
    this.faceGroup.add(faceMesh);
    this.torsoPivot.add(bodyMesh, poresMesh, outfitMesh, this.faceGroup);

    this.armL = new THREE.Group();
    this.armL.position.set(0.44, 0.02, 0);
    const armLM = new THREE.Mesh(g.arm, this.bodyMat);
    const handLM = new THREE.Mesh(g.hand, this.bodyMat);
    handLM.position.y = -0.45;
    addOutline(armLM, 0.015, 0x3b2a12);
    this.armL.add(armLM, handLM);

    this.armR = new THREE.Group();
    this.armR.position.set(-0.44, 0.02, 0);
    const armRM = new THREE.Mesh(g.arm, this.bodyMat);
    const handRM = new THREE.Mesh(g.hand, this.bodyMat);
    handRM.position.y = -0.45;
    addOutline(armRM, 0.015, 0x3b2a12);
    this.armR.add(armRM, handRM);
    this.torsoPivot.add(this.armL, this.armR);

    this.legL = new THREE.Group();
    this.legL.position.set(0.18, 0, 0);
    this.legL.add(new THREE.Mesh(g.leg, this.bodyMat), new THREE.Mesh(g.shoe, detailMat));
    this.legR = new THREE.Group();
    this.legR.position.set(-0.18, 0, 0);
    this.legR.add(new THREE.Mesh(g.leg, this.bodyMat), new THREE.Mesh(g.shoe, detailMat));
    this.hips.add(this.legL, this.legR);

    // Small familiar pineapple-leaf planter prop beside him (environmental storytelling)
    this.planter = new THREE.Mesh(g.planter, detailMat);
    this.planter.position.set(-1.35, 0, -0.45);
    addOutline(this.planter, 0.02, 0x2a1830);
    this.root.add(this.planter);

    // Subtle floating interaction diamond
    this.cueMat = new THREE.MeshBasicMaterial({ color: 0xffe46b, fog: false });
    this.cue = new THREE.Mesh(g.cueGeo, this.cueMat);
    this.cue.position.set(0, 2.05, 0);
    this.cue.userData.noShadow = true;
    this.root.add(this.cue);

    this.root.traverse((o) => {
      if (o.isMesh && !o.userData.isOutline && !o.userData.noShadow) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });

    game.scene.add(this.root);
    this.syncMap();
  }

  syncMap() {
    const onCoral = this.game.world?.map === 'coral';
    this.visible = onCoral;
    this.root.visible = onCoral;
    if (onCoral) {
      this.pos.set(VISITOR_POS.x, this.game.world.heightAt(VISITOR_POS.x, VISITOR_POS.z), VISITOR_POS.z);
      this.root.position.copy(this.pos);
    }
  }

  distanceToPlayer() {
    if (!this.visible) return Infinity;
    const p = this.game.player.pos;
    return Math.hypot(p.x - this.pos.x, p.z - this.pos.z);
  }

  canInteract() {
    if (!this.visible || this.game.state !== 'playing' || this.game.player.dead) return false;
    return this.distanceToPlayer() <= VISITOR_INTERACT_RANGE;
  }

  flinch() {
    if (!this.visible) return;
    this.flinchT = 0.7;
    this.game.audio?.playExtra?.('npc_talk', { pos: this.pos, rate: 1.35 });
    this.game.ui?.showSubtitle?.('The Lost Visitor: "Whoa! Easy! I\'m not one of them!"', 2.2);
  }

  startConversation() {
    if (!this.canInteract()) return null;
    const g = this.game;
    const arc = pickVisitorDialogue(g.profile, g.settings, this.interactionIndex);
    this.interactionIndex++;
    this.talking = true;

    const firstTime = g.profile.visitorTalks === 0;
    g.profile.recordVisitorTalk();
    if (firstTime) {
      g.secrets?.markVisitorMet?.();
    }
    g.audio?.playExtra?.('npc_talk', { pos: this.pos, rate: 1.0 });
    return { speaker: 'The Lost Visitor', branch: arc.branch, lines: [...arc.lines] };
  }

  endConversation() {
    this.talking = false;
  }

  update(dt) {
    if (!this.visible) return;
    this.t += dt;
    this.flinchT = Math.max(0, this.flinchT - dt);

    const p = this.game.player.pos;
    const dx = p.x - this.pos.x;
    const dz = p.z - this.pos.z;
    const dist = Math.hypot(dx, dz);

    // Push player gently out of the visitor's collision cylinder so there is no clipping
    if (this.game.state === 'playing' && dist < this.radius + 0.56 && dist > 1e-4 && Math.abs(p.y - this.pos.y) < 1.8) {
      const push = (this.radius + 0.56) - dist;
      p.x += (dx / dist) * push;
      p.z += (dz / dist) * push;
    }

    // Nervous looking around + head/body tracking toward player within 9 m
    let targetYaw = this.baseYaw;
    if (dist < 9.5) {
      targetYaw = Math.atan2(dx, dz);
    } else {
      this.glanceT -= dt;
      if (this.glanceT <= 0) {
        this.glanceT = 1.8 + Math.random() * 2.4;
        this.glanceTarget = (Math.random() - 0.5) * 1.1;
      }
      targetYaw = this.baseYaw + this.glanceTarget;
    }
    this.yaw = dampAngle(this.yaw, targetYaw, dist < 9.5 ? 6.5 : 3.2, dt);
    this.root.rotation.y = this.yaw;

    // Nervous trembling, breathing & fidgeting hands
    const tremble = (dist < 6 || this.flinchT > 0) ? Math.sin(this.t * 28) * (this.flinchT > 0 ? 0.06 : 0.015) : 0;
    const breath = Math.sin(this.t * 3.1) * 0.025;
    this.hips.position.y = 0.52 + breath;
    this.torsoPivot.rotation.z = tremble + Math.sin(this.t * 1.7) * 0.03;
    this.torsoPivot.rotation.x = this.flinchT > 0 ? -0.25 * (this.flinchT / 0.7) : (dist < 5 ? -0.05 : 0.04);

    // Arms: fidget clasped near chest, or wave nervously when player approaches
    if (this.talking) {
      this.armL.rotation.set(-0.55 + Math.sin(this.t * 6.5) * 0.18, 0, 0.35);
      this.armR.rotation.set(-0.65 + Math.cos(this.t * 5.8) * 0.22, 0, -0.35);
    } else if (dist < 6.5) {
      // Nervous small wave
      this.armL.rotation.set(-0.4, 0, 0.45);
      this.armR.rotation.set(-1.35, 0, -0.65 + Math.sin(this.t * 9.5) * 0.32);
    } else {
      this.armL.rotation.set(-0.32 + Math.sin(this.t * 2.4) * 0.06, 0, 0.25);
      this.armR.rotation.set(-0.32 + Math.cos(this.t * 2.4) * 0.06, 0, -0.25);
    }

    // Subtle cue gem bobbing
    this.cue.visible = dist < 14 && !this.talking;
    if (this.cue.visible) {
      this.cue.position.y = 2.02 + Math.sin(this.t * 3.4) * 0.1;
      this.cue.rotation.y = this.t * 2.1;
      this.cueMat.color.setHex(dist <= VISITOR_INTERACT_RANGE ? 0x7fffea : 0xffe46b);
    }

    // Auto-close dialogue if player walks far away
    if (this.talking && dist > VISITOR_INTERACT_RANGE + 2.2) {
      this.game.ui?.closeDialogue?.();
    }
  }

  dispose() {
    this.root.parent?.remove(this.root);
    this.bodyMat.dispose();
    this.cueMat.dispose();
  }
}
