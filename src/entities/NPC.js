// Fish citizen / tough / police / raid ('tank', 'flanker', 'elite') NPC:
// AI state machine, tactics, telegraphed attacks, hard scaling, health, procedural animation, ragdoll-lite defeat.
import * as THREE from 'three';
import { createFish } from '../characters/FishModel.js';
import { createRaidFish, attachHardPoliceGear } from '../characters/RaidModels.js';
import { createChristmasMonster, isChristmasType, attachFestiveGear } from '../characters/ChristmasModels.js';
import { createRaidTelegraph, TELEGRAPH_COLORS } from '../characters/RaidTelegraph.js';
import { getDifficultyConfig, normalizeDifficulty } from '../game/Difficulty.js';
import { emoteTexture } from '../render/textures.js';
import { clamp, dampAngle, RNG } from '../core/rng.js';
import { wrapAngle } from '../combat/Combat.js';

const STEER_OFFSETS = [0, 0.5, -0.5, 1.0, -1.0, 1.6, -1.6, 2.3, -2.3, 2.9, -2.9]; // probe angles for _steer (hoisted, CR-012)
const HELD_OFFSETS = [0, 0.5, 1.0, 1.6, 2.3, 2.9, -0.5, -1.0, -1.6, -2.3, -2.9]; // same, chosen side first
const AVOID_HOLD = 1.2;  // seconds a side is kept after the last blocked probe
const LUNGE_TIME = 0.24; // seconds a lunge travels
const _losA = new THREE.Vector3(), _losB = new THREE.Vector3();

export const RAID_TYPES = Object.freeze(['tank', 'flanker', 'elite']);

export function isRaidType(type) {
  return type === 'tank' || type === 'flanker' || type === 'elite' || isChristmasType(type);
}

export const NPC_TYPES = Object.freeze({
  citizen: { hp: [30, 55], walk: [1.3, 2.0], run: [4.6, 5.6], aggressive: false, alwaysHostile: false, knockResist: 1, poise: 0 },
  tough:   { hp: [90, 90], walk: [1.2, 1.5], run: [5.4, 5.4], aggressive: true, alwaysHostile: false, damage: 10, range: 1.7, cooldown: 1.25, windup: 0.38, knockResist: 1, poise: 0 },
  police:  { hp: [60, 60], walk: [1.6, 1.8], run: [6.3, 6.3], aggressive: true, alwaysHostile: false, damage: 8, range: 1.85, cooldown: 1.0, windup: 0.3, specialCooldown: 4.5, knockResist: 1, poise: 0 },
  tank:    { hp: [185, 205], walk: [1.25, 1.4], run: [4.35, 4.65], aggressive: true, alwaysHostile: true, damage: 18, slamDamage: 22, range: 2.25, slamRange: 3.8, cooldown: 1.75, windup: 0.66, slamWindup: 0.84, specialCooldown: 5.2, knockResist: 0.38, poise: 38 },
  flanker: { hp: [85, 95], walk: [2.0, 2.3], run: [6.85, 7.25], aggressive: true, alwaysHostile: true, damage: 11, lungeDamage: 16, range: 1.85, lungeTrigger: 5.8, lungeDist: 5.2, lungeHalfW: 0.85, cooldown: 1.15, windup: 0.46, lungeWindup: 0.56, specialCooldown: 4.2, knockResist: 0.95, poise: 0 },
  elite:   { hp: [155, 170], walk: [1.7, 1.9], run: [5.75, 6.1], aggressive: true, alwaysHostile: true, damage: 15, novaDamage: 22, range: 2.3, novaRange: 4.2, cooldown: 1.25, windup: 0.50, novaWindup: 0.78, specialCooldown: 5.5, rallyCooldown: 9.5, knockResist: 0.58, poise: 26 },
  frost_brute:     { hp: [200, 220], walk: [1.2, 1.35], run: [4.25, 4.55], aggressive: true, alwaysHostile: true, damage: 19, slamDamage: 24, range: 2.35, slamRange: 4.1, cooldown: 1.8, windup: 0.68, slamWindup: 0.88, specialCooldown: 5.0, knockResist: 0.34, poise: 42 },
  jingle_stalker:  { hp: [90, 100], walk: [2.1, 2.35], run: [7.0, 7.35], aggressive: true, alwaysHostile: true, damage: 11, lungeDamage: 17, range: 1.9, lungeTrigger: 6.2, lungeDist: 5.4, lungeHalfW: 0.85, cooldown: 1.1, windup: 0.44, lungeWindup: 0.56, specialCooldown: 4.0, knockResist: 0.92, poise: 0 },
  haunted_snowman: { hp: [115, 130], walk: [1.3, 1.5], run: [5.2, 5.5], aggressive: true, alwaysHostile: false, ambush: true, triggerDist: 9.5, damage: 13, slamDamage: 18, range: 2.0, slamRange: 3.5, cooldown: 1.35, windup: 0.52, slamWindup: 0.74, specialCooldown: 4.8, knockResist: 0.72, poise: 18 },
  gift_mimic:      { hp: [95, 110], walk: [1.6, 1.8], run: [6.4, 6.8], aggressive: true, alwaysHostile: false, ambush: true, triggerDist: 8.0, damage: 12, lungeDamage: 18, range: 1.9, lungeTrigger: 5.6, lungeDist: 5.0, lungeHalfW: 0.85, cooldown: 1.15, windup: 0.45, lungeWindup: 0.55, specialCooldown: 3.8, knockResist: 0.88, poise: 0 },
  frost_regent:    { hp: [185, 200], walk: [1.7, 1.9], run: [5.8, 6.15], aggressive: true, alwaysHostile: true, damage: 17, novaDamage: 24, range: 2.45, novaRange: 4.5, cooldown: 1.25, windup: 0.50, novaWindup: 0.80, specialCooldown: 5.2, rallyCooldown: 9.0, knockResist: 0.48, poise: 34 },
});

export const HARD_SCALING = Object.freeze({
  citizen: { hp: 1.0,  damage: 1.0,  speed: 1.0,  cooldown: 1.0,  windup: 1.0 },
  tough:   { hp: 1.25, damage: 1.25, speed: 1.08, cooldown: 0.88, windup: 0.94 },
  police:  { hp: 1.5,  damage: 1.5,  speed: 1.14, cooldown: 0.80, windup: 1.0 },
  tank:    { hp: 1.35, damage: 1.35, speed: 1.12, cooldown: 0.82, windup: 0.88 },
  flanker: { hp: 1.35, damage: 1.35, speed: 1.12, cooldown: 0.82, windup: 0.88 },
  elite:   { hp: 1.35, damage: 1.35, speed: 1.12, cooldown: 0.80, windup: 0.86 },
  frost_brute:     { hp: 1.35, damage: 1.35, speed: 1.10, cooldown: 0.82, windup: 0.88 },
  jingle_stalker:  { hp: 1.35, damage: 1.35, speed: 1.12, cooldown: 0.82, windup: 0.88 },
  haunted_snowman: { hp: 1.30, damage: 1.30, speed: 1.10, cooldown: 0.84, windup: 0.90 },
  gift_mimic:      { hp: 1.30, damage: 1.30, speed: 1.12, cooldown: 0.82, windup: 0.88 },
  frost_regent:    { hp: 1.35, damage: 1.35, speed: 1.12, cooldown: 0.80, windup: 0.86 },
});

/** Pure difficulty stat resolver for any NPC type ('easy' | 'normal' | 'hard' | 'nightmare' or boolean). */
export function getNpcStats(type, difficultyOrHard = false) {
  const base = NPC_TYPES[type] || NPC_TYPES.citizen;
  const diffId = normalizeDifficulty(difficultyOrHard);
  const diffCfg = getDifficultyConfig(diffId);
  const hardSc = HARD_SCALING[type] || HARD_SCALING.citizen;
  let sc;
  if (type === 'citizen') {
    sc = HARD_SCALING.citizen;
  } else if (diffId === 'hard') {
    sc = hardSc;
  } else if (diffId === 'nightmare') {
    sc = {
      hp: hardSc.hp * 1.14,
      damage: hardSc.damage * 1.15,
      speed: hardSc.speed * 1.06,
      cooldown: hardSc.cooldown * 0.90,
      windup: hardSc.windup * 0.93,
    };
  } else if (diffId === 'easy') {
    sc = {
      hp: diffCfg.enemyHp,
      damage: diffCfg.enemyDamage,
      speed: diffCfg.enemySpeed,
      cooldown: diffCfg.enemyCooldown,
      windup: diffCfg.enemyWindup,
    };
  } else {
    sc = HARD_SCALING.citizen;
  }
  return {
    type,
    hp: [Math.round(base.hp[0] * sc.hp), Math.round(base.hp[1] * sc.hp)],
    walk: [base.walk[0] * sc.speed, base.walk[1] * sc.speed],
    run: [base.run[0] * sc.speed, base.run[1] * sc.speed],
    aggressive: base.aggressive,
    alwaysHostile: base.alwaysHostile,
    damage: base.damage ? Math.round(base.damage * sc.damage) : 0,
    slamDamage: base.slamDamage ? Math.round(base.slamDamage * sc.damage) : 0,
    lungeDamage: base.lungeDamage ? Math.round(base.lungeDamage * sc.damage) : 0,
    novaDamage: base.novaDamage ? Math.round(base.novaDamage * sc.damage) : 0,
    range: base.range || 0,
    slamRange: base.slamRange || 0,
    lungeTrigger: base.lungeTrigger || 0,
    lungeDist: base.lungeDist || 0,
    lungeHalfW: base.lungeHalfW || 0.8,
    novaRange: base.novaRange || 0,
    cooldown: (base.cooldown || 1.0) * sc.cooldown,
    windup: (base.windup || 0.35) * sc.windup,
    slamWindup: base.slamWindup ? base.slamWindup * sc.windup : 0,
    lungeWindup: base.lungeWindup ? base.lungeWindup * sc.windup : 0,
    novaWindup: base.novaWindup ? base.novaWindup * sc.windup : 0,
    specialCooldown: (base.specialCooldown || 5.0) * sc.cooldown,
    rallyCooldown: (base.rallyCooldown || 10.0) * sc.cooldown,
    knockResist: base.knockResist ?? 1,
    poise: base.poise ?? 0,
  };
}

const emoteMats = new Map();
function emoteMat(text, bg) {
  const key = text + bg;
  if (!emoteMats.has(key)) emoteMats.set(key, new THREE.SpriteMaterial({ map: emoteTexture(text, bg), depthTest: true, transparent: true, fog: false }));
  return emoteMats.get(key);
}
const hbMats = {
  bg: new THREE.SpriteMaterial({ color: 0x1a0a14, depthTest: true, fog: false }),
  hi: new THREE.SpriteMaterial({ color: 0x4ee06a, depthTest: true, fog: false }),
  mid: new THREE.SpriteMaterial({ color: 0xffd23f, depthTest: true, fog: false }),
  lo: new THREE.SpriteMaterial({ color: 0xff3b3b, depthTest: true, fog: false }),
};

let NEXT_ID = 1;

export class NPC {
  constructor(manager, { type = 'citizen', seed = 1, x = 0, z = 0 }) {
    this.id = NEXT_ID++;
    this.manager = manager;
    this.game = manager.game;
    this.type = type;
    this.isChristmas = isChristmasType(type);
    this.isRaid = isRaidType(type);
    this.def = NPC_TYPES[type] || NPC_TYPES.citizen;
    this.difficultyId = normalizeDifficulty(this.game?.settings?.difficulty, !!this.game?.settings?.hard);
    this.hardScaled = getDifficultyConfig(this.difficultyId).hardFlag;
    this.stats = getNpcStats(type, this.difficultyId);
    this.rng = new RNG(seed * 7919 + this.id);

    this.rig = this.isChristmas
      ? createChristmasMonster({ seed, archetype: type })
      : this.isRaid
        ? createRaidFish({ seed, archetype: type })
        : createFish({ seed, archetype: type });
    this.policeGear = (type === 'police' && this.hardScaled) ? attachHardPoliceGear(this.rig) : null;
    this.festiveGear = (!this.isChristmas && this.game?.world?.map === 'frozen' && (type === 'police' || type === 'tough'))
      ? attachFestiveGear(this.rig)
      : null;

    this.root = this.rig.root;
    this.pos = this.root.position;
    this.radius = this.rig.radius || 0.55;
    this.height = this.rig.height || 2;
    this.pos.set(x, this.game.world.heightAt(x, z), z);
    this.vel = new THREE.Vector3();
    this.yaw = this.rng.float(0, Math.PI * 2);
    this.root.rotation.y = this.yaw;

    this._hpRoll = this.rng.next();
    this._walkRoll = this.rng.next();
    this._runRoll = this.rng.next();
    this.maxHp = Math.round(this.stats.hp[0] + (this.stats.hp[1] - this.stats.hp[0]) * this._hpRoll);
    this.hp = this.maxHp;
    this.walkSpeed = this.stats.walk[0] + (this.stats.walk[1] - this.stats.walk[0]) * this._walkRoll;
    this.runSpeed = this.stats.run[0] + (this.stats.run[1] - this.stats.run[0]) * this._runRoll;

    this.alive = true;
    this.disguised = !!this.def.ambush;
    if (this.disguised) this.rig.setDisguised?.(true);
    this.state = this.disguised ? 'ambush' : (this.def.alwaysHostile ? 'chase' : 'idle');
    this.stateT = 0;
    this.stateDur = (this.disguised || this.def.alwaysHostile) ? 0 : this.rng.float(0.5, 3);
    this.target = null;
    this.stuckT = 0;
    this.phase = this.rng.float(0, 6);
    this.flash = 0;
    this.aggro = this.type === 'police' || !!this.def.alwaysHostile;
    this.attackCD = 0; this.windupT = 0;
    this.specialCD = this.isRaid ? this.rng.float(1.2, 2.8) : 2.5;
    this.rallyCD = (this.type === 'elite' || this.type === 'frost_regent') ? this.rng.float(2.0, 4.0) : 99;
    this.screamCD = 0;
    this.lastHitT = 99;
    this.lastHitBy = null;
    this.airborne = false;
    this.tumble = new THREE.Vector3();
    this.lieAngle = 0;
    this.downT = 0;
    this.sinkT = 0;
    this.removed = false;
    this.headLook = 0;
    this.countedDefeat = false;

    // Nightmare & Smart AI memory / investigation state
    this.lastKnownPos = null;
    this.memoryT = 0;
    this.investigatePos = null;
    this.detourTarget = null;
    this.detourT = 0;
    this.avoidSide = this.rng.sign(); this.avoidT = 0;
    this.hpFloor = 0; // a boss cannot be hit past this point until its next phase starts

    // tactical & telegraph state
    this.flankSign = (this.id % 2 === 0) ? 1 : -1;
    this.flankFlipT = this.rng.float(2.2, 4.0);
    this.poiseDmg = 0;
    this.activeAttack = null;
    this.lockedYaw = this.yaw;
    this.lungeDir = { x: 0, z: 1 };
    this.lungeActive = false;
    this._strikeHitDone = false;

    this.telegraph = (this.isRaid || type === 'police') ? createRaidTelegraph() : null;
    if (this.telegraph) {
      this.root.add(this.telegraph.root);
      const origOwned = this.rig.ownedGeometries;
      const tg = this.telegraph;
      this.rig.ownedGeometries = () => [...(origOwned ? origOwned() : []), ...tg.ownedGeometries()];
    }

    // emote bubble + health bar
    this.emote = new THREE.Sprite(emoteMat('!', '#ffffff'));
    this.emote.scale.set(1.0, 0.5, 1); this.emote.visible = false; this.emote.position.y = this.height + 0.55;
    this.root.add(this.emote);
    this.emoteT = 0;
    this.hbBg = new THREE.Sprite(hbMats.bg); this.hbFill = new THREE.Sprite(hbMats.hi);
    this.hbBg.center.set(0.5, 0.5); this.hbFill.center.set(0, 0.5);
    this.hbBg.scale.set(1.0, 0.13, 1); this.hbFill.scale.set(0.94, 0.08, 1);
    this.hbBg.position.y = this.hbFill.position.y = this.height + 0.25;
    this.hbFill.position.x = -0.47;
    this.hbBg.visible = this.hbFill.visible = false;
    this.hbBg.renderOrder = 5; this.hbFill.renderOrder = 6;
    this.root.add(this.hbBg, this.hbFill);
    this.hbT = 0;
  }

  /** Synchronize stats & hard-mode gear if difficulty changes after spawn. */
  syncDifficulty(difficultyOrHard = normalizeDifficulty(this.game?.settings?.difficulty, !!this.game?.settings?.hard)) {
    const dId = normalizeDifficulty(difficultyOrHard);
    const h = getDifficultyConfig(dId).hardFlag;
    if (dId === this.difficultyId && h === this.hardScaled) return;
    this.difficultyId = dId;
    this.hardScaled = h;
    const prevMax = Math.max(1, this.maxHp);
    this.stats = getNpcStats(this.type, dId);
    this.maxHp = Math.round(this.stats.hp[0] + (this.stats.hp[1] - this.stats.hp[0]) * this._hpRoll);
    if (this.alive) this.hp = Math.min(this.maxHp, Math.max(1, Math.round(this.hp * (this.maxHp / prevMax))));
    this.walkSpeed = this.stats.walk[0] + (this.stats.walk[1] - this.stats.walk[0]) * this._walkRoll;
    this.runSpeed = this.stats.run[0] + (this.stats.run[1] - this.stats.run[0]) * this._runRoll;
    if (this.type === 'police' && h && !this.policeGear) {
      this.policeGear = attachHardPoliceGear(this.rig);
      this._lodParts = null;
      this.lod = undefined; // Audit fix: force LOD cache rebuild on next updateLod()
    }
  }

  awakenAmbush(targetPos = null) {
    if (!this.disguised || !this.alive) return;
    this.disguised = false;
    this.aggro = true;
    this.rig.setDisguised?.(false);
    this.rig.setExpression?.('angry');
    if (targetPos) this.lastKnownPos = { x: targetPos.x, z: targetPos.z };
    this.showEmote(this.type === 'gift_mimic' ? 'SURPRISE!' : 'FROST!', '#a8f0ff', 1.2);
    this.game.audio?.playExtra?.(this.type === 'gift_mimic' ? 'frost_crack' : 'snowman_wake', { pos: this.pos });
    this.setState('awaken', 0.65);
  }

  hearNoise(pos, radius) {
    if (!this.alive || this.type === 'citizen') return;
    const d = Math.hypot(this.pos.x - pos.x, this.pos.z - pos.z);
    if (d > radius) return;
    if (this.disguised && d < (this.def.triggerDist || 9) * 1.15) {
      this.awakenAmbush(pos);
      return;
    }
    if (this.state === 'idle' || this.state === 'wander' || this.state === 'search') {
      this.investigatePos = { x: pos.x, z: pos.z };
      this.setState('investigate', 5.5);
      this.showEmote('?', '#ffe899', 1.1);
    } else if (this.state === 'chase') {
      this.lastKnownPos = { x: pos.x, z: pos.z };
      this.memoryT = Math.max(this.memoryT, 3.0);
    }
  }

  _hasLineOfSight(world, player) {
    _losA.set(this.pos.x, this.pos.y + 1.1, this.pos.z);
    _losB.set(player.pos.x, player.pos.y + 1.1, player.pos.z);
    return world.colliders.segmentT(_losA, _losB, 0.35) >= 0.99;
  }

  /** Read-only snapshot of current active telegraph for HUD/accessibility/tests. */
  getTelegraphState() {
    if (!this.activeAttack || this.state !== 'windup') return null;
    const progress = clamp(this.stateT / Math.max(0.05, this.stateDur), 0, 1);
    return {
      active: true,
      kind: this.activeAttack.kind,
      attack: this.activeAttack.name,
      progress,
      dangerPos: { x: this.pos.x, y: this.pos.y, z: this.pos.z },
      dir: { x: this.lungeDir.x, z: this.lungeDir.z },
      radius: this.activeAttack.radius || 0,
      length: this.activeAttack.length || 0,
      halfWidth: this.activeAttack.halfWidth || 0,
    };
  }

  setState(s, dur = 0) { this.state = s; this.stateT = 0; this.stateDur = dur; }

  showEmote(text, bg = '#ffffff', dur = 1.3) {
    this.emote.material = emoteMat(text, bg);
    this.emote.visible = true; this.emoteT = dur;
  }

  _clearTelegraph() {
    this.telegraph?.hide();
    this.rig.setTelegraph?.(false, 0);
    this.activeAttack = null;
    this.lungeActive = false;
  }

  /** React to violence seen at `pos`. */
  alarm(pos, severity = 1) {
    if (!this.alive) return;
    if (this.type === 'citizen') {
      if (this.state !== 'flee' && this.state !== 'stagger') {
        this.setState('flee', this.rng.float(7, 11));
        this.target = null;
        this.rig.setExpression?.('scared'); // CR-014
        if (this.rng.chance(0.75)) this.showEmote(this.rng.pick(['AAH!', 'HELP!', 'EEK!', '!!']), '#ffe3e3', 1.4);
        if (this.screamCD <= 0 && this.rng.chance(0.6 * severity)) { this.game.events.emit('npc:scream', { npc: this }); this.screamCD = this.rng.float(2, 4); }
      } else if (this.state === 'flee') this.stateDur = Math.max(this.stateDur, this.stateT + 6);
    } else if (!this.aggro) {
      this.aggro = true;
      this.showEmote(this.type === 'police' ? 'STOP!' : 'HEY!', '#fff2a8', 1.4);
      if (this.type === 'police') this.game.events.emit('npc:whistle', { npc: this });
    }
  }

  takeHit({ damage, knock, attack, from }) {
    if (!this.alive) return { killed: false, ignored: true };
    if (this.disguised) {
      this.disguised = false;
      this.rig.setDisguised?.(false);
    }
    this.hp -= damage;
    if (this.hpFloor && this.hp <= this.hpFloor) { this.hp = this.hpFloor; this.hpFloor = 0; this.shielded = true; }
    this.flash = 1;
    this.lastHitT = 0;
    this.hbT = 3.5;
    this.lastHitBy = attack?.name;
    const kr = this.stats.knockResist ?? 1;
    this.vel.set(knock.x * kr, 0, knock.z * kr);
    if (knock.y * kr > 3.2) { this.vel.y = knock.y * kr; this.airborne = true; }
    this.aggro = this.type !== 'citizen' ? true : this.aggro;
    if (this.hp <= 0) {
      this.hp = 0;
      this.die(knock, from);
      return { killed: true };
    }

    const poise = this.stats.poise || 0;
    this.poiseDmg += damage;
    const heavy = attack?.name === 'haymaker' || attack?.name === 'slam';
    const breakPoise = poise <= 0 || heavy || this.airborne || this.poiseDmg >= poise;
    if (breakPoise) {
      this.poiseDmg = 0;
      this._clearTelegraph();
      this.setState('stagger', attack?.name === 'haymaker' ? (poise > 0 ? 0.5 : 0.7) : (poise > 0 ? 0.25 : 0.45));
      this.rig.setExpression?.('hurt');
    }
    if (this.rng.chance(0.7)) this.game.events.emit('npc:yelp', { npc: this });
    return { killed: false };
  }

  die(knock, from) {
    this.alive = false;
    this._clearTelegraph();
    this.phys = this.pos.clone();
    this.setState('dead');
    this.airborne = true;
    const kr = 0.55 + 0.45 * (this.stats.knockResist ?? 1);
    this.vel.set(knock.x * 1.15 * kr, Math.max(knock.y * kr, 3.2) + 1.2, knock.z * 1.15 * kr);
    // fall over away from the attacker: tumble axis perpendicular to knock direction
    const kd = Math.hypot(knock.x, knock.z) || 1;
    this.fallDir = { x: knock.x / kd, z: knock.z / kd };
    this.spin = this.rng.float(5, 10) * (this.rng.chance(0.5) ? 1 : -1);
    this.rig.setExpression?.('dead');
    this.emote.visible = false; this.hbBg.visible = this.hbFill.visible = false;
    this.game.events.emit('npc:defeated', { npc: this, from });
  }

  _startTelegraphAttack(spec, toP) {
    this.activeAttack = spec;
    this.lockedYaw = Math.atan2(toP.x, toP.z);
    this.lungeDir.x = Math.sin(this.lockedYaw);
    this.lungeDir.z = Math.cos(this.lockedYaw);
    this.lungeActive = false;
    this._strikeHitDone = false;

    const pal = TELEGRAPH_COLORS[this.type] || (this.isChristmas ? TELEGRAPH_COLORS.flanker : TELEGRAPH_COLORS.police);
    if (this.telegraph && spec.showTelegraph !== false) {
      const invScale = 1 / Math.max(0.1, this.root.scale.x || 1);
      this.telegraph.root.scale.setScalar(invScale);
      this.telegraph.show({
        kind: spec.kind,
        radius: spec.radius || 2.2,
        length: spec.length || 4.0,
        halfWidth: spec.halfWidth || 0.8,
        color: pal.main,
        accentColor: pal.accent,
        darkColor: pal.dark,
      });
    }
    if (spec.emote) this.showEmote(spec.emote, spec.emoteBg || '#fff2a8', Math.max(0.7, spec.windup));
    this.rig.setExpression?.('angry');
    this.rig.setTelegraph?.(true, 0, spec.pose);
    this.setState('windup', spec.windup);
    this.game.events.emit('npc:telegraph', {
      npc: this,
      kind: spec.kind,
      attack: spec.name,
      duration: spec.windup,
      range: spec.radius || spec.length || this.stats.range,
      pos: this.pos,
      dir: this.lungeDir,
    });
  }

  _tryEliteRally() {
    const list = this.manager?.list;
    if (!list) return;
    let rallied = 0;
    for (let i = 0; i < list.length; i++) {
      const other = list[i];
      if (!other || other === this || !other.alive || other.type === 'citizen') continue;
      const d = Math.hypot(other.pos.x - this.pos.x, other.pos.z - this.pos.z);
      if (d <= 13) {
        other.aggro = true;
        other.attackCD = Math.max(0, other.attackCD - 0.45);
        rallied++;
      }
    }
    this.rallyCD = this.stats.rallyCooldown;
    if (rallied > 0) {
      this.showEmote('RALLY!', '#ffd6ef', 1.2);
      this.game.events.emit('npc:rally', { npc: this, allies: rallied });
    }
  }

  _pickChaseAttack(dP, toP) {
    const st = this.stats;
    if (this.type === 'tank' || this.type === 'frost_brute' || this.type === 'haunted_snowman') {
      if (dP < st.slamRange * 0.90 && this.specialCD <= 0) {
        this._startTelegraphAttack({
          name: `${this.type}_slam`, kind: 'ring', pose: 'slam',
          radius: st.slamRange, damage: st.slamDamage, windup: st.slamWindup,
          strikeDur: 0.40, emote: this.type === 'tank' ? 'SLAM!' : 'FROST SLAM!', emoteBg: this.isChristmas ? '#ccf4ff' : '#ffe2a8',
        }, toP);
        return true;
      }
      if (dP < st.range) {
        this._startTelegraphAttack({
          name: `${this.type}_smash`, kind: 'arc', pose: 'cleave',
          radius: st.range + 0.35, damage: st.damage, windup: st.windup,
          strikeDur: 0.34, emote: this.isChristmas ? 'CRUSH!' : 'SMASH!', emoteBg: this.isChristmas ? '#ccf4ff' : '#ffe2a8',
        }, toP);
        return true;
      }
    } else if (this.type === 'flanker' || this.type === 'jingle_stalker' || this.type === 'gift_mimic') {
      if (dP >= 2.1 && dP <= st.lungeTrigger && this.specialCD <= 0) {
        if (this.type === 'jingle_stalker') this.game.audio?.playExtra?.('bell_distant', { pos: this.pos, rate: 1.85, volume: 0.5 });
        this._startTelegraphAttack({
          name: `${this.type}_lunge`, kind: 'lane', pose: 'lunge',
          length: st.lungeDist, halfWidth: st.lungeHalfW,
          damage: st.lungeDamage, windup: st.lungeWindup,
          strikeDur: 0.36, emote: this.type === 'gift_mimic' ? 'SNAP!' : 'DASH!', emoteBg: '#ccfbf1',
        }, toP);
        return true;
      }
      if (dP < st.range) {
        this._startTelegraphAttack({
          name: `${this.type}_slash`, kind: 'arc', pose: 'cleave',
          radius: st.range + 0.30, damage: st.damage, windup: st.windup,
          strikeDur: 0.28, emote: 'SLASH!', emoteBg: '#ccfbf1',
        }, toP);
        return true;
      }
    } else if (this.type === 'elite' || this.type === 'frost_regent') {
      if (dP < st.novaRange * 0.88 && this.specialCD <= 0) {
        this._startTelegraphAttack({
          name: `${this.type}_nova`, kind: 'ring', pose: 'slam',
          radius: st.novaRange, damage: st.novaDamage, windup: st.novaWindup,
          strikeDur: 0.38, emote: this.type === 'frost_regent' ? 'BLIZZARD!' : 'NOVA!', emoteBg: this.type === 'frost_regent' ? '#ccf4ff' : '#ffd6ef',
        }, toP);
        return true;
      }
      if (dP < st.range) {
        this._startTelegraphAttack({
          name: `${this.type}_cleave`, kind: 'arc', pose: 'cleave',
          radius: st.range + 0.35, damage: st.damage, windup: st.windup,
          strikeDur: 0.32, emote: 'STRIKE!', emoteBg: this.type === 'frost_regent' ? '#ccf4ff' : '#ffd6ef',
        }, toP);
        return true;
      }
    } else if (this.type === 'police') {
      if (this.hardScaled && dP >= 2.1 && dP <= 4.2 && this.specialCD <= 0) {
        this._startTelegraphAttack({
          name: 'police_lunge', kind: 'lane', pose: 'lunge',
          length: 3.8, halfWidth: 0.72,
          damage: Math.round(st.damage * 1.25), windup: 0.42,
          strikeDur: 0.34, emote: 'HALT!', emoteBg: '#dbeafe',
        }, toP);
        return true;
      }
      if (dP < st.range) {
        if (this.hardScaled) {
          this._startTelegraphAttack({
            name: 'police_baton', kind: 'arc', pose: 'cleave',
            radius: st.range + 0.30, damage: st.damage, windup: st.windup,
            strikeDur: 0.30,
          }, toP);
        } else {
          this.activeAttack = null;
          this.setState('windup', st.windup);
          this.rig.setExpression?.('angry');
        }
        return true;
      }
    } else if (dP < st.range) {
      this.activeAttack = null;
      this.setState('windup', st.windup);
      this.rig.setExpression?.('angry');
      return true;
    }
    return false;
  }

  _computeChaseMove(world, player, toP, dP) {
    const rx = toP.x / (dP || 1), rz = toP.z / (dP || 1);
    const tx = -rz * this.flankSign, tz = rx * this.flankSign;

    if (this.type === 'flanker' || this.type === 'jingle_stalker' || this.type === 'gift_mimic') {
      if (dP > 2.4 && dP < 11.5) {
        const pFwdX = Math.sin(player.yaw || 0), pFwdZ = Math.cos(player.yaw || 0);
        const facingFlanker = -(rx * pFwdX + rz * pFwdZ);
        const tWeight = facingFlanker > 0.45 ? 0.80 : 0.56;
        const rWeight = 0.52;
        const bx = rx * rWeight + tx * tWeight, bz = rz * rWeight + tz * tWeight;
        const bl = Math.hypot(bx, bz) || 1;
        return { dir: this._steer(world, bx / bl, bz / bl), speed: this.runSpeed };
      }
      if (dP > this.stats.range * 0.85) return { dir: this._steer(world, rx, rz), speed: this.runSpeed };
      return { dir: null, speed: 0 };
    }

    if (this.type === 'elite' || this.type === 'frost_regent') {
      if (this.attackCD > 0.25 && dP < 4.8) {
        const bx = tx * 0.85 + rx * (dP > 3.2 ? 0.3 : -0.15);
        const bz = tz * 0.85 + rz * (dP > 3.2 ? 0.3 : -0.15);
        const bl = Math.hypot(bx, bz) || 1;
        return { dir: this._steer(world, bx / bl, bz / bl), speed: this.runSpeed * 0.64 };
      }
      if (dP > this.stats.range * 0.85) return { dir: this._steer(world, rx, rz), speed: this.runSpeed };
      return { dir: null, speed: 0 };
    }

    if (this.type === 'police' && this.hardScaled && dP > 2.3 && dP < 9.5) {
      // Fan police officers into surround slots instead of stacking onto one line
      const slotAng = ((this.id % 4) - 1.5) * 0.42;
      const c = Math.cos(slotAng), s = Math.sin(slotAng);
      const fx = rx * c - rz * s, fz = rx * s + rz * c;
      return { dir: this._steer(world, fx, fz), speed: this.runSpeed };
    }

    if (dP > this.stats.range * 0.85) return { dir: this._steer(world, rx, rz), speed: this.runSpeed };
    return { dir: null, speed: 0 };
  }

  update(dt, ctx) {
    const { player, world } = ctx;
    const diffId = normalizeDifficulty(this.game?.settings?.difficulty, !!this.game?.settings?.hard);
    if (diffId !== this.difficultyId) this.syncDifficulty(diffId);
    const diffCfg = getDifficultyConfig(diffId);

    this.stateT += dt;
    this.screamCD -= dt;
    this.attackCD = Math.max(0, this.attackCD - dt);
    this.specialCD = Math.max(0, this.specialCD - dt);
    this.rallyCD = Math.max(0, this.rallyCD - dt);
    this.detourT = Math.max(0, this.detourT - dt);
    this.avoidT = Math.max(0, this.avoidT - dt);
    this.lastHitT += dt;
    this.flash = Math.max(0, this.flash - dt * 5);
    this.rig.setFlash?.(this.flash);
    if (this.policeGear) this.policeGear.setSiren(this.aggro || this.state === 'windup' || this.state === 'strike', this.game.time);
    if (this.festiveGear) this.festiveGear.update?.(this.game.time);

    if (!this.alive) { this._updateDead(dt, world); this.rig.update?.(dt, this.game.time); return; }

    this.flankFlipT -= dt;
    if (this.flankFlipT <= 0) {
      this.flankSign = -this.flankSign;
      this.flankFlipT = this.rng.float(2.4, 4.4);
    }

    const toP = this._toP || (this._toP = { x: 0, z: 0 }); // scratch objects: no per-frame allocation (CR-012)
    toP.x = player.pos.x - this.pos.x; toP.z = player.pos.z - this.pos.z;
    const dP = Math.hypot(toP.x, toP.z);
    let desiredSpeed = 0, faceYaw = null, moveDir = null, lungeSpeed = null;
    const heat = this.game.rules.heatLevel;

    // Raid types (non-ambush) are ALWAYS hostile & chasing the player
    if (this.def.alwaysHostile) {
      this.aggro = true;
      if (player.alive && (this.state === 'idle' || this.state === 'wander' || this.state === 'notice')) {
        this.setState('chase');
      }
    }

    // ---------------- decide ----------------
    switch (this.state) {
      case 'ambush': {
        // Motionless Christmas disguise (Haunted Snowman / Gift Mimic) until approached with clear telegraph
        desiredSpeed = 0;
        if (player.alive && dP < (this.def.triggerDist || 9.0) * (diffId === 'nightmare' ? 1.25 : 1.0)) {
          if (dP < 4.5 || this._hasLineOfSight(world, player)) {
            this.awakenAmbush(player.pos);
          }
        }
        break;
      }
      case 'awaken': {
        faceYaw = Math.atan2(toP.x, toP.z);
        desiredSpeed = 0;
        if (this.stateT >= this.stateDur) {
          this.setState('chase');
          this.attackCD = 0.35;
        }
        break;
      }
      case 'investigate': {
        // Move to a heard sound or last-known position; switch to chase immediately on LOS!
        if (player.alive && dP < diffCfg.sightRange && this._hasLineOfSight(world, player)) {
          this.aggro = true;
          this.lastKnownPos = { x: player.pos.x, z: player.pos.z };
          this.memoryT = diffCfg.memorySec;
          this.setState('chase');
          this.showEmote('!', '#ff9b85', 1.0);
          break;
        }
        if (!this.investigatePos || this.stateT > this.stateDur) {
          this.investigatePos = null;
          this.setState('search', diffCfg.searchSec);
          break;
        }
        const ix = this.investigatePos.x - this.pos.x, iz = this.investigatePos.z - this.pos.z;
        const id = Math.hypot(ix, iz);
        if (id < 1.5) {
          this.investigatePos = null;
          this.setState('search', diffCfg.searchSec);
          break;
        }
        moveDir = this._steer(world, ix / id, iz / id);
        desiredSpeed = this.runSpeed * 0.82;
        break;
      }
      case 'search': {
        // Actively scan left/right after losing the player around cover
        this.headLook = Math.sin(this.stateT * 3.0) * 0.95;
        faceYaw = this.yaw + Math.sin(this.stateT * 2.1) * 0.08;
        if (player.alive && dP < diffCfg.sightRange && this._hasLineOfSight(world, player)) {
          this.aggro = true;
          this.lastKnownPos = { x: player.pos.x, z: player.pos.z };
          this.memoryT = diffCfg.memorySec;
          this.setState('chase');
          this.showEmote('FOUND YOU!', '#ff9b85', 1.0);
          break;
        }
        if (this.stateT >= this.stateDur) {
          if (this.def.alwaysHostile && this.game.director?.managed) this.setState('chase');
          else this.setState('idle', 1.5);
        }
        break;
      }
      case 'idle': {
        if (this.stateT > this.stateDur) this._pickWander(world);
        this.headLook = Math.sin(this.stateT * 1.3 + this.phase) * 0.6;
        break;
      }
      case 'wander': {
        if (!this.target || this.stateT > 18) { this.setState('idle', this.rng.float(1, 3)); break; }
        const dx = this.target.x - this.pos.x, dz = this.target.y - this.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.8) { this.setState('idle', this.rng.float(1.5, 4.5)); this.target = null; break; }
        moveDir = this._dirOut(dx / d, dz / d); desiredSpeed = this.walkSpeed;
        break;
      }
      case 'notice': {
        faceYaw = Math.atan2(toP.x, toP.z); this.headLook = 0;
        if (this.stateT > this.stateDur) this.setState('idle', this.rng.float(0.5, 2));
        break;
      }
      case 'flee': {
        let ax = -toP.x, az = -toP.z; const al = Math.hypot(ax, az) || 1; ax /= al; az /= al;
        moveDir = this._steer(world, ax, az);
        desiredSpeed = this.runSpeed * (dP < 10 ? 1 : 0.8);
        if (this.stateT > this.stateDur && dP > 18) { this.setState('idle', this.rng.float(1, 3)); this.rig.setExpression?.('normal'); }
        if (this.screamCD <= 0 && dP < 9 && this.rng.chance(dt * 0.6)) { this.game.events.emit('npc:scream', { npc: this }); this.screamCD = this.rng.float(2.5, 5); }
        break;
      }
      case 'chase': {
        if (!player.alive) { this.setState('idle', 2); break; }
        if (!this.isRaid) {
          if (dP > 34 && this.type === 'tough') { this.aggro = false; this.setState('idle', 2); this.rig.setExpression?.('normal'); break; }
          if (this.type === 'police' && heat === 0 && this.stateT > 4) { this.aggro = false; this.setState('idle', 2); this.rig.setExpression?.('normal'); break; }
        }
        // Smart AI LOS + Last-Known-Position memory (non-omniscient chase around cover outside Director wave lock!)
        const hasLos = dP < 6.0 || this._hasLineOfSight(world, player);
        if (hasLos) {
          this.lastKnownPos = { x: player.pos.x, z: player.pos.z };
          this.memoryT = diffCfg.memorySec;
        } else {
          this.memoryT = Math.max(0, this.memoryT - dt);
        }

        if (diffCfg.smartAI && !hasLos && !this.game.director?.managed && this.lastKnownPos && this.memoryT > 0 && dP > 8) {
          const lx = this.lastKnownPos.x - this.pos.x, lz = this.lastKnownPos.z - this.pos.z;
          const ld = Math.hypot(lx, lz);
          if (ld < 1.8) {
            this.lastKnownPos = null;
            this.setState('search', diffCfg.searchSec);
            this.showEmote('?', '#ffe899', 1.2);
            break;
          }
          faceYaw = Math.atan2(lx, lz);
          moveDir = this._steer(world, lx / ld, lz / ld);
          desiredSpeed = this.runSpeed;
          break;
        }

        if ((this.type === 'elite' || this.type === 'frost_regent') && this.rallyCD <= 0 && dP < 20) this._tryEliteRally();
        if (this.detourT > 0 && this.detourTarget) {
          const dtx = this.detourTarget.x - this.pos.x, dtz = this.detourTarget.y - this.pos.z;
          const dtd = Math.hypot(dtx, dtz);
          if (dtd < 1.4) this.detourT = 0;
          else {
            faceYaw = Math.atan2(dtx, dtz);
            moveDir = this._steer(world, dtx / dtd, dtz / dtd);
            desiredSpeed = this.runSpeed;
            break;
          }
        }
        faceYaw = Math.atan2(toP.x, toP.z);
        const mv = this._computeChaseMove(world, player, toP, dP);
        moveDir = mv.dir; desiredSpeed = mv.speed;
        if (this.attackCD <= 0) this._pickChaseAttack(dP, toP);
        break;
      }
      case 'windup': {
        const atk = this.activeAttack;
        const progress = clamp(this.stateT / Math.max(0.05, this.stateDur), 0, 1);
        if (atk) {
          // Track early in windup, then lock direction so the player can cleanly sidestep
          if (progress < 0.28 && atk.kind !== 'ring') {
            this.lockedYaw = Math.atan2(toP.x, toP.z);
            this.lungeDir.x = Math.sin(this.lockedYaw);
            this.lungeDir.z = Math.cos(this.lockedYaw);
          }
          faceYaw = this.lockedYaw;
          // Audit fix: align telegraph directly with lockedYaw regardless of yaw damping!
          if (this.telegraph) this.telegraph.root.rotation.y = this.lockedYaw - this.yaw;
          this.telegraph?.update(progress, dt);
          this.rig.setTelegraph?.(true, progress, atk.pose);
        } else {
          faceYaw = Math.atan2(toP.x, toP.z);
        }

        if (this.stateT >= this.stateDur) {
          this.telegraph?.hide();
          this.rig.setTelegraph?.(false, 0);
          this._strikeHitDone = false;
          this.setState('strike', atk?.strikeDur || 0.3);
          this.game.events.emit('npc:strike', { npc: this, attack: atk });

          if (!atk) {
            const ang = Math.abs(wrapAngle(Math.atan2(toP.x, toP.z) - this.yaw)); // CR-003: yaw is unbounded
            if (dP < this.stats.range + 0.45 && ang < 1.1 && player.alive) player.takeDamage(this.stats.damage, this.pos);
          } else if (atk.kind === 'ring') {
            this.specialCD = this.stats.specialCooldown;
            const playerGround = world.heightAt(player.pos.x, player.pos.z);
            const playerAir = player.pos.y - playerGround;
            let hit = false;
            if (dP <= atk.radius + 0.35 && playerAir < 0.75 && player.alive) {
              hit = player.takeDamage(atk.damage, this.pos);
            }
            this.game.fx?.shockwave?.(this.pos, atk.radius);
            this.game.fx?.dust?.(this.pos, 14, 0xf1dfb0, 3.2);
            this.game.events.emit('npc:attack_impact', { npc: this, kind: 'ring', attack: atk.name, pos: this.pos, radius: atk.radius, hit });
          } else if (atk.kind === 'arc') {
            const ang = Math.abs(wrapAngle(Math.atan2(toP.x, toP.z) - this.lockedYaw));
            const dy = Math.abs(player.pos.y - this.pos.y);
            let hit = false;
            if (dP <= atk.radius + 0.35 && ang < 1.15 && dy < 1.8 && player.alive) {
              hit = player.takeDamage(atk.damage, this.pos);
            }
            this.game.events.emit('npc:attack_impact', { npc: this, kind: 'arc', attack: atk.name, pos: this.pos, radius: atk.radius, hit });
          } else if (atk.kind === 'lane') {
            this.specialCD = this.stats.specialCooldown;
            this.lungeActive = true;
          }
          this.attackCD = this.stats.cooldown;
        }
        break;
      }
      case 'strike': {
        const atk = this.activeAttack;
        if (this.lungeActive && atk?.kind === 'lane') {
          faceYaw = this.lockedYaw;
          // Distance comes from the lunge's own clock, so it is the same at any frame rate.
          const reach = (t) => 1 - Math.pow(1 - clamp(t / LUNGE_TIME, 0, 1), 1.25);
          moveDir = this.lungeDir;
          desiredSpeed = lungeSpeed = atk.length * 0.92 * (reach(this.stateT) - reach(this.stateT - dt)) / Math.max(dt, 1e-4);
          if (!this._strikeHitDone && player.alive) {
            const hitR = Math.max(this.radius + 0.65, atk.halfWidth + 0.35);
            const dy = Math.abs(player.pos.y - this.pos.y);
            if (dP <= hitR && dy < 1.7) {
              this._strikeHitDone = true;
              const hit = player.takeDamage(atk.damage, this.pos);
              this.game.events.emit('npc:attack_impact', { npc: this, kind: 'lane', attack: atk.name, pos: this.pos, radius: hitR, hit });
            }
          }
        }
        if (this.stateT >= this.stateDur) {
          this.lungeActive = false;
          this.activeAttack = null;
          this.setState('chase');
        }
        break;
      }
      case 'stagger': {
        if (this.stateT >= this.stateDur && !this.airborne) {
          this.rig.setExpression?.(this.type === 'citizen' ? 'scared' : 'angry');
          if (this.type === 'citizen') { this.setState('flee', this.rng.float(8, 12)); if (this.rng.chance(0.6)) this.showEmote('OW!', '#ffe3e3'); }
          else this.setState('chase');
        }
        break;
      }
    }

    // aggressive NPCs that are aggro chase; citizens notice Patrick
    if (this.aggro && this.def.aggressive && (this.state === 'idle' || this.state === 'wander' || this.state === 'notice') && player.alive) this.setState('chase');
    if (this.type === 'citizen' && (this.state === 'idle' || this.state === 'wander') && player.alive) {
      const close = dP < (player.devil ? 11 : 5.5);
      if (close) {
        if (heat >= 2 || player.devil) this.alarm(player.pos, 0.8);
        else if (this.lastNoticeT === undefined || this.game.time - this.lastNoticeT > 12) {
          this.lastNoticeT = this.game.time;
          this.setState('notice', this.rng.float(1.2, 2.2));
          this.showEmote(this.rng.pick(['?', 'Hi!', '?!', 'Uh...']), '#ffffff', 1.4);
          this.game.events.emit('npc:notice', { npc: this });
        }
      }
    }

    // ---------------- move ----------------
    const accel = this.airborne ? 2 : 14;
    const tvx = moveDir ? moveDir.x * desiredSpeed : 0, tvz = moveDir ? moveDir.z * desiredSpeed : 0;
    if (lungeSpeed !== null) { this.vel.x = tvx; this.vel.z = tvz; }
    else if (this.state !== 'stagger' || this.stateT > 0.25) {
      this.vel.x += (tvx - this.vel.x) * Math.min(1, accel * dt);
      this.vel.z += (tvz - this.vel.z) * Math.min(1, accel * dt);
    } else { this.vel.x *= Math.exp(-3 * dt); this.vel.z *= Math.exp(-3 * dt); }
    const ox = this.pos.x, oz = this.pos.z;
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
    const contact = world.colliders.resolve(this.pos, this.radius, this.height);
    this._vertical(dt, world);
    // Audit fix: swept segment check during high-speed lunge prevents tunneling past player at low FPS!
    if (this.state === 'strike' && this.lungeActive && this.activeAttack?.kind === 'lane' && !this._strikeHitDone && player.alive) {
      const svx = this.pos.x - ox, svz = this.pos.z - oz, l2 = svx * svx + svz * svz;
      const t = l2 > 1e-6 ? clamp(((player.pos.x - ox) * svx + (player.pos.z - oz) * svz) / l2, 0, 1) : 0;
      const sweptD = Math.hypot(player.pos.x - (ox + svx * t), player.pos.z - (oz + svz * t));
      const hitR = Math.max(this.radius + 0.65, (this.activeAttack.halfWidth || 0.8) + 0.35);
      if (sweptD <= hitR && Math.abs(player.pos.y - this.pos.y) < 1.7) {
        this._strikeHitDone = true;
        const hit = player.takeDamage(this.activeAttack.damage, this.pos);
        this.game.events.emit('npc:attack_impact', { npc: this, kind: 'lane', attack: this.activeAttack.name, pos: this.pos, radius: hitR, hit });
      }
    }
    const moved = Math.hypot(this.pos.x - ox, this.pos.z - oz);
    const speed = moved / Math.max(dt, 1e-4);
    if (moveDir && lungeSpeed === null && desiredSpeed > 0.5 && speed < desiredSpeed * 0.25) {
      this.stuckT += dt;
      if (this.stuckT > 0.7) {
        this.stuckT = 0;
        if (this.state === 'wander') this.setState('idle', 0.4);
        else {
          this.avoidSide = -this.avoidSide; this.avoidT = AVOID_HOLD;
          this.flankSign = -this.flankSign;
          const nav = world.randomNavTarget(this.pos.x, this.pos.z, 4, 14, () => this.rng.next());
          if (nav) { this.detourTarget = nav; this.detourT = 1.6; }
        }
      }
    } else this.stuckT = 0;
    void contact;

    // facing
    if (faceYaw !== null) this.yaw = dampAngle(this.yaw, faceYaw, this.state === 'windup' ? 14 : 10, dt);
    else if (speed > 0.4) this.yaw = dampAngle(this.yaw, Math.atan2(this.vel.x, this.vel.z), 8, dt);
    this.root.rotation.set(0, this.yaw, 0);

    this._animate(dt, speed);
    this._updateUi(dt, player);
  }

  _pickWander(world) {
    const t = world.randomNavTarget(this.pos.x, this.pos.z, 5, 22, () => this.rng.next());
    if (t) { this.target = t; this.setState('wander'); } else this.setState('idle', 1.5);
  }

  /** Pick a free direction close to (dx,dz) using short probes against static colliders. */
  _steer(world, dx, dz) {
    const a0 = Math.atan2(dx, dz);
    const probe = 2.2;
    // Going around something: keep to the side chosen first. Picking the nearest free angle afresh
    // every frame flips between left and right in front of a wide wall, and the fish shakes on the spot.
    const held = this.avoidT > 0;
    for (const off of held ? HELD_OFFSETS : STEER_OFFSETS) {
      const a = a0 + off * this.avoidSide;
      const x = this.pos.x + Math.sin(a) * probe, z = this.pos.z + Math.cos(a) * probe;
      if (world.colliders.blocked(x, z, this.radius * 0.9)) continue;
      if (off) { if (off < 0) this.avoidSide = -this.avoidSide; this.avoidT = AVOID_HOLD; }
      return this._dirOut(Math.sin(a), Math.cos(a));
    }
    return this._dirOut(dx, dz);
  }

  /** Forget everything tied to the old position before the Director moves this fish. */
  relocate(x, y, z) {
    this._clearTelegraph();
    this.pos.set(x, y, z); this.vel.set(0, 0, 0);
    this.airborne = false; this.detourT = this.avoidT = this.stuckT = 0; this.detourTarget = null;
    if (this.disguised) { this.disguised = false; this.rig.setDisguised?.(false); }
    this.setState('chase'); this.aggro = true; this.attackCD = 1;
    this.stalled = 0;
  }

  /** Per-NPC scratch direction (valid until the next call; consumed within the same update). */
  _dirOut(x, z) { const o = this._mv || (this._mv = { x: 0, z: 0 }); o.x = x; o.z = z; return o; }

  _vertical(dt, world) {
    const g = world.heightAt(this.pos.x, this.pos.z);
    if (this.airborne) {
      this.vel.y -= 14 * (this.game.gravity ?? 1) * dt;
      this.pos.y += this.vel.y * dt;
      if (this.pos.y <= g && this.vel.y < 0) { this.pos.y = g; this.vel.y = 0; this.airborne = false; this.vel.x *= 0.4; this.vel.z *= 0.4; this.game.events.emit('npc:land', { npc: this }); }
    } else this.pos.y = g;
  }

  _updateDead(dt, world) {
    // Corpse physics run on this.phys; the visual root = phys + lying lift (BUG-003 fix: never accumulate into root).
    const ph = this.phys;
    let lift = 0;
    // face toward the attacker, so falling "backwards" sends the head along the knock direction, face up
    const fy = Math.atan2(-this.fallDir.x, -this.fallDir.z);
    if (this.state === 'dead') {
      this.vel.y -= 13 * (this.game.gravity ?? 1) * dt;
      const drag = Math.exp(-0.9 * dt);
      this.vel.x *= drag; this.vel.z *= drag;
      ph.addScaledVector(this.vel, dt);
      world.colliders.resolve(ph, this.radius * 0.7, 0.6);
      const g = world.heightAt(ph.x, ph.z);
      this.lieAngle += this.spin * dt;
      if (ph.y <= g && this.vel.y < 0) {
        ph.y = g;
        if (this.vel.y < -4 && !this.bounced) { this.vel.y *= -0.3; this.bounced = true; this.game.events.emit('npc:bodyfall', { npc: this }); }
        else { this.vel.set(0, 0, 0); this.setState('down'); this.game.events.emit('npc:settled', { npc: this }); }
      }
      const k = Math.min(1, this.stateT * 2.2);
      this.root.rotation.set(0, fy, 0, 'YXZ');
      this.root.rotateX(-(Math.PI / 2) * k - Math.sin(this.lieAngle) * 0.35 * (1 - k * 0.5));
      lift = this.radius * 0.85 * k;
    } else if (this.state === 'down') {
      this.downT += dt;
      const settle = Math.min(1, this.downT * 4);
      this.root.rotation.set(0, fy, 0, 'YXZ');
      this.root.rotateX(-Math.PI / 2);
      ph.y = world.heightAt(ph.x, ph.z);
      lift = this.radius * 0.85;
      const p = this.rig.pivots;
      if (p) {
        p.armL.rotation.set(0, 0, 1.3 * settle); p.armR.rotation.set(0, 0, -1.3 * settle);
        p.legL.rotation.set(0.25 * settle, 0, 0.15); p.legR.rotation.set(-0.15 * settle, 0, -0.15);
        if (p.tail) p.tail.rotation.y = Math.sin(this.downT * 18) * 0.5 * Math.max(0, 1 - this.downT / 1.2); // death twitch
      }
    } else if (this.state === 'sinking') {
      this.sinkT += dt;
      lift = this.radius * 0.85 - this.sinkT * 0.45;
      if (this.sinkT > 3) this.removed = true;
    }
    this.root.position.set(ph.x, ph.y + lift, ph.z);
  }

  _animate(dt, speed) {
    const p = this.rig.pivots;
    if (!p) return;
    const run = speed > 3;
    this.phase += dt * (3 + speed * 2.4);
    const s = Math.sin(this.phase), c = Math.cos(this.phase);
    const walkAmp = clamp(speed / 2.2, 0, 1) * (run ? 0.85 : 0.55);
    p.legL.rotation.set(s * walkAmp, 0, 0); p.legR.rotation.set(-s * walkAmp, 0, 0);
    const baseHipY = (p.hips.userData.baseY ??= p.hips.position.y);
    let hipDrop = 0;
    let aLx = -s * walkAmp * 0.9, aRx = s * walkAmp * 0.9, aLz = 0.08, aRz = -0.08;
    let torsoX = run ? 0.18 : 0.03, torsoY = 0;
    const scared = this.state === 'flee';
    if (scared) { aLz = 2.5 + Math.sin(this.phase * 2.1) * 0.35; aRz = -2.5 - Math.cos(this.phase * 2.3) * 0.35; aLx = 0; aRx = 0; torsoX = 0.05; }
    if (this.state === 'windup') {
      const pose = this.activeAttack?.pose;
      if (pose === 'slam') {
        aLx = -2.65; aRx = -2.65; aLz = 0.28; aRz = -0.28; torsoX = -0.30; hipDrop = -0.06;
      } else if (pose === 'lunge') {
        aLx = 1.15; aRx = 1.15; aLz = 0.42; aRz = -0.42; torsoX = 0.48; hipDrop = -0.14;
      } else if (pose === 'cleave') {
        aRx = -1.25; aRz = -1.15; aLx = 0.35; aLz = 0.40; torsoY = 0.78; torsoX = -0.12;
      } else {
        aRx = -2.4; aRz = -0.3; torsoY = 0.45; torsoX = -0.1;
      }
    }
    if (this.state === 'strike') {
      const pose = this.activeAttack?.pose;
      if (pose === 'slam') {
        aLx = 0.65; aRx = 0.65; aLz = 0.15; aRz = -0.15; torsoX = 0.52;
      } else if (pose === 'lunge') {
        aLx = -1.45; aRx = -1.45; aLz = 0.18; aRz = -0.18; torsoX = 0.38;
      } else if (pose === 'cleave') {
        aRx = -1.45; aRz = 0.45; aLx = 0.25; torsoY = -0.82; torsoX = 0.28;
      } else {
        aRx = -1.55; aRz = 0.1; torsoY = -0.5; torsoX = 0.25;
      }
    }
    if (this.state === 'stagger') { torsoX = -0.45; aLz = 1.0; aRz = -1.0; aLx = -0.4; aRx = -0.4; }
    if (this.state === 'notice') { aLx = -0.2; aRx = -0.2; aLz = 0.35; aRz = -0.35; }
    p.hips.position.y = baseHipY + Math.abs(c) * walkAmp * 0.08 + hipDrop;
    const k = 1 - Math.exp(-14 * dt);
    p.armL.rotation.x += (aLx - p.armL.rotation.x) * k; p.armR.rotation.x += (aRx - p.armR.rotation.x) * k;
    p.armL.rotation.z += (aLz - p.armL.rotation.z) * k; p.armR.rotation.z += (aRz - p.armR.rotation.z) * k;
    p.torso.rotation.x += (torsoX - p.torso.rotation.x) * k; p.torso.rotation.y += (torsoY - p.torso.rotation.y) * k;
    if (p.head && p.head !== p.torso) p.head.rotation.y += (((this.state === 'idle' || this.state === 'search') ? this.headLook : 0) - p.head.rotation.y) * k;
    this.rig.update?.(dt, this.game.time);
    // Audit fix: apply stride tail sway AFTER rig.update so idle sway doesn't overwrite it!
    if (p.tail) p.tail.rotation.y = Math.sin(this.phase * 1.5) * (0.25 + walkAmp * 0.4);
  }

  _updateUi(dt, player) {
    if (this.emoteT > 0) { this.emoteT -= dt; if (this.emoteT <= 0) this.emote.visible = false; }
    this.hbT -= dt;
    const show = this.hbT > 0 && this.alive;
    this.hbBg.visible = this.hbFill.visible = show;
    if (show) {
      const f = clamp(this.hp / this.maxHp, 0, 1);
      this.hbFill.scale.x = 0.94 * Math.max(0.001, f);
      this.hbFill.material = f > 0.6 ? hbMats.hi : f > 0.3 ? hbMats.mid : hbMats.lo;
    }
    void player;
  }

  dispose() {
    this.alive = false; // delayed effects may still hold this fish
    this.telegraph?.dispose?.();
    this.root.parent?.remove(this.root);
    this.rig.dispose?.();
  }
}
