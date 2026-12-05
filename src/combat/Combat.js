// Combat rules: attack definitions, deterministic damage and hit-detection helpers.
// Pure functions on plain {x,y,z} objects so they can be unit-tested in Node without three.js.

const DEG = Math.PI / 180;

export const ATTACKS = Object.freeze({
  jab:      { name: 'jab',      damage: 12, range: 2.0, arc: 110 * DEG, knock: 3.5, up: 1.2, hitTimes: [0.09], duration: 0.26, move: 0.35, sfx: 'whoosh', hitSfx: 'punch', comic: ['POW!', 'BAM!', 'BOP!'] },
  jab2:     { name: 'jab2',     damage: 12, range: 2.0, arc: 110 * DEG, knock: 3.5, up: 1.2, hitTimes: [0.09], duration: 0.26, move: 0.35, sfx: 'whoosh', hitSfx: 'punch', comic: ['WHAM!', 'SMACK!', 'POW!'] },
  haymaker: { name: 'haymaker', damage: 28, range: 2.3, arc: 125 * DEG, knock: 10, up: 4.5, hitTimes: [0.2], duration: 0.5, move: 0.15, sfx: 'whoosh_heavy', hitSfx: 'punch_heavy', comic: ['KA-POW!', 'WHAMMO!', 'KRAKK!'] },
  spin:     { name: 'spin',     damage: 18, range: 2.75, arc: 360 * DEG, knock: 7, up: 2.5, hitTimes: [0.14, 0.34], duration: 0.55, move: 0.6, cooldown: 1.4, sfx: 'spin', hitSfx: 'punch', comic: ['SPIN!', 'WHIRL!'] },
  slam:     { name: 'slam',     damage: 30, range: 4.2, arc: 360 * DEG, knock: 8, up: 7.5, hitTimes: [], duration: 0.4, move: 0, sfx: 'slam', hitSfx: 'punch_heavy', comic: ['KA-BOOM!', 'SPLOOSH!', 'FLOP!'] },
});

export const COMBO_SEQUENCE = ['jab', 'jab2', 'haymaker'];
export const COMBO_WINDOW = 0.55;   // seconds after an attack ends in which the next combo step can be queued
export const DEVIL_DAMAGE_MULT = 2;
export const SLAM_HEIGHT_BONUS_PER_M = 6; // extra damage per metre fallen
export const SLAM_HEIGHT_BONUS_MAX = 20;

/**
 * Deterministic damage.
 * @param {object} attack ATTACKS entry
 * @param {{devil?:boolean, fallHeight?:number, distance?:number}} ctx
 */
export function computeDamage(attack, ctx = {}) {
  let dmg = attack.damage;
  if (attack.name === 'slam') {
    dmg += Math.min(SLAM_HEIGHT_BONUS_MAX, Math.max(0, ctx.fallHeight || 0) * SLAM_HEIGHT_BONUS_PER_M);
    // shockwave falls off to 60 % at the edge
    if (ctx.distance !== undefined) dmg *= 1 - 0.4 * Math.min(1, Math.max(0, ctx.distance / attack.range));
  }
  if (ctx.devil) dmg *= DEVIL_DAMAGE_MULT;
  return Math.round(dmg);
}

/** Wrap an angle to (-PI, PI]. */
export function wrapAngle(a) {
  a = (a + Math.PI) % (Math.PI * 2);
  if (a < 0) a += Math.PI * 2;
  const r = a - Math.PI;
  return r <= -Math.PI ? Math.PI : r; // half-open (-PI, PI]: both seams map to +PI (BUG-103)
}

/**
 * Is `target` (with radius) inside the attack sector of an attacker at `origin` facing `yaw`?
 * yaw convention: facing direction = (sin(yaw), cos(yaw)) on XZ (three.js rotation.y of a +Z-facing model).
 */
export function inAttackArc(origin, yaw, target, range, arc, targetRadius = 0.5, maxDy = 2.2) {
  const dx = target.x - origin.x, dz = target.z - origin.z;
  const dy = (target.y ?? 0) - (origin.y ?? 0);
  if (Math.abs(dy) > maxDy) return false;
  const d = Math.hypot(dx, dz);
  if (d > range + targetRadius) return false;
  if (arc >= Math.PI * 2 - 1e-6) return true;
  if (d < 0.35) return true; // overlapping: always hit
  const ang = Math.atan2(dx, dz);
  const diff = Math.abs(wrapAngle(ang - yaw));
  // widen the half-arc by the angular size of the target's radius
  const slack = Math.atan2(targetRadius, d);
  return diff <= arc / 2 + slack;
}

/** All alive targets hit by an attack, sorted by distance. targets: [{pos:{x,y,z}, radius, alive}] */
export function findTargets(targets, origin, yaw, attack, rangeOverride) {
  const range = rangeOverride ?? attack.range;
  const out = [];
  for (const t of targets) {
    if (!t.alive) continue;
    if (inAttackArc(origin, yaw, t.pos, range, attack.arc, t.radius ?? 0.5)) {
      out.push({ target: t, distance: Math.hypot(t.pos.x - origin.x, t.pos.z - origin.z) });
    }
  }
  out.sort((a, b) => a.distance - b.distance);
  return out;
}

/** Knockback velocity vector for a hit. */
export function knockback(origin, target, attack, devil = false) {
  let dx = target.x - origin.x, dz = target.z - origin.z;
  const d = Math.hypot(dx, dz) || 1;
  dx /= d; dz /= d;
  const k = attack.knock * (devil ? 1.35 : 1);
  return { x: dx * k, y: attack.up * (devil ? 1.2 : 1), z: dz * k };
}
