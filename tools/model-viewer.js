// Dev tool: renders character models in a lineup with game-like lighting.
// Query params: what=fish|patrick|all  count=10  seed=1  archetype=citizen|tough|police|mixed  pose=rest|walk|attack|scared|dead
//               cam=front|side|top|close  yaw=0 (degrees, rotates every model)
import * as THREE from 'three';
import { toonMat } from '../src/render/toon.js';

const q = new URLSearchParams(location.search);
const what = q.get('what') || 'all';
const count = +(q.get('count') || 10);
const seed0 = +(q.get('seed') || 1);
const pose = q.get('pose') || 'rest';
const camMode = q.get('cam') || 'front';
const yaw = THREE.MathUtils.degToRad(+(q.get('yaw') || 0));

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x5fc7e8);
scene.fog = new THREE.Fog(0x5fc7e8, 40, 120);
scene.add(new THREE.HemisphereLight(0xcff6ff, 0xf3dca6, 1.7));
const sun = new THREE.DirectionalLight(0xfff3dd, 2.4);
sun.position.set(6, 14, 9); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 60 });
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
scene.add(sun);
const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 48), toonMat(0xefd9a0));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

const camera = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, 0.1, 300);
const rigs = [];
const labels = [];

function applyPose(rig, t) {
  const p = rig.pivots; if (!p) return;
  const s = Math.sin(t * 8);
  if (pose === 'walk') { p.legL.rotation.x = s * 0.6; p.legR.rotation.x = -s * 0.6; p.armL.rotation.x = -s * 0.5; p.armR.rotation.x = s * 0.5; }
  if (pose === 'attack') { p.armR.rotation.x = -1.5; p.torso.rotation.y = -0.4; }
  if (pose === 'scared') { p.armL.rotation.z = 2.4; p.armR.rotation.z = -2.4; rig.setExpression?.('scared'); }
  if (pose === 'dead') { rig.root.rotation.x = -Math.PI / 2; rig.root.position.y = 0.35; rig.setExpression?.('dead'); }
}

async function build() {
  let x = 0;
  const add = (rig, name) => {
    rig.root.position.x = x; rig.root.rotation.y = yaw;
    scene.add(rig.root); rigs.push(rig); labels.push(`${name} h=${rig.height?.toFixed(2)} r=${rig.radius?.toFixed(2)}`);
    x += Math.max(2.2, (rig.radius || 0.6) * 2 + 1.2);
  };
  if (what === 'patrick' || what === 'all') {
    try { const { createPatrick } = await import(/* @vite-ignore */ ['/src/characters', 'PatrickModel.js'].join('/')); add(createPatrick(), 'patrick'); }
    catch (e) { console.warn('PatrickModel unavailable:', e.message); }
  }
  if (what === 'fish' || what === 'all') {
    try {
      const { createFish } = await import(/* @vite-ignore */ ['/src/characters', 'FishModel.js'].join('/'));
      const arch = q.get('archetype') || 'mixed';
      for (let i = 0; i < count; i++) {
        const a = arch === 'mixed' ? (i === count - 1 ? 'police' : i === count - 2 ? 'tough' : 'citizen') : arch;
        add(createFish({ seed: seed0 + i, archetype: a }), `${a}#${seed0 + i}`);
      }
    } catch (e) { console.warn('FishModel unavailable:', e.message); }
  }
  for (const r of rigs) r.root.position.x -= (x - 2.2) / 2;
  const span = Math.max(4, x);
  const cy = 1.1;
  if (camMode === 'front') camera.position.set(0, 2.2, span * 0.95 + 3);
  if (camMode === 'side') camera.position.set(span * 0.7 + 4, 2.0, 3);
  if (camMode === 'top') camera.position.set(0, span + 4, 4);
  if (camMode === 'close') camera.position.set(0, 1.6, 4.2);
  camera.lookAt(0, cy, 0);
  sun.target.position.set(0, 0, 0); scene.add(sun.target);
  document.getElementById('lbl').textContent = labels.join('\n');
  let t = 0;
  renderer.setAnimationLoop(() => {
    t += 1 / 60;
    for (const r of rigs) { r.update?.(1 / 60, t); applyPose(r, t); }
    renderer.render(scene, camera);
    if (!window.__READY__) { window.__READY__ = true; }
  });
}
build();
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
