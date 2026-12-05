import { Colliders } from './node_modules/ac-final-candidate/src/world/Colliders.js';
import { wrapAngle } from './node_modules/ac-final-candidate/src/combat/Combat.js';

const world = new Colliders();
world.addCircle(3, 4, 2, { yMax: 3 });
const pos = { x: 3, y: 0, z: 4 };
world.resolve(pos, 0.5, 1.8);
const centerDistance = Math.hypot(pos.x - 3, pos.z - 4);

const circle = new Colliders();
circle.addCircle(0, 0, 2, { yMax: 3 });
const box = new Colliders();
box.addBox(0, 0, 2, 2, 0, { yMax: 3 });
const a = { x: -5, y: 8, z: 0 };
const b = { x: 0, y: 1, z: 0 };
const circleT = circle.segmentT(a, b, 0.25);
const boxT = box.segmentT(a, b, 0.25);
const seam = [wrapAngle(Math.PI), wrapAngle(-Math.PI)];
const pass = centerDistance >= 2.5 && Math.abs(circleT - 4.75 / 7) < 1e-6 &&
  Math.abs(boxT - 4.75 / 7) < 1e-6 && seam.every((angle) => angle === Math.PI);
console.log(JSON.stringify({ pos, centerDistance, a, b, circleT, boxT, seam, pass }, null, 2));
process.exitCode = pass ? 0 : 1;
