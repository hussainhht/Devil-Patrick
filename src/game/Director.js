import * as THREE from 'three';
import { getDifficultyConfig, normalizeDifficulty } from './Difficulty.js';
import { raidTraits } from './Mutations.js';
import { Champion, isChampionWave } from './Champion.js';
import { TwistController } from './Twists.js';

export const MAX_RAID = 9;
const formations = [
  ['Pincer', ['flanker', 'police', 'flanker']],
  ['Breakwater', ['tank', 'flanker', 'police']],
  ['Crown guard', ['elite', 'police', 'flanker', 'tank']],
  ['Riptide', ['flanker', 'flanker', 'police', 'flanker']],
  ['Blockade', ['tank', 'police', 'tank', 'flanker']],
  ['Royal patrol', ['elite', 'tank', 'police', 'elite', 'flanker']],
];

const frozenFormations = [
  ['Jingle Ambush', ['jingle_stalker', 'haunted_snowman', 'jingle_stalker']],
  ['Toybox Terror', ['gift_mimic', 'frost_brute', 'jingle_stalker']],
  ['Frost Guard', ['frost_regent', 'police', 'jingle_stalker', 'frost_brute']],
  ['Silent Stalkers', ['haunted_snowman', 'gift_mimic', 'jingle_stalker', 'haunted_snowman']],
  ['Glacier Wall', ['frost_brute', 'police', 'frost_brute', 'gift_mimic']],
  ['Nightmare Noel', ['frost_regent', 'frost_brute', 'jingle_stalker', 'gift_mimic', 'haunted_snowman']],
];

export function raid(wave, hard, map = 'coral', difficulty = null) {
  const table = map === 'frozen' ? frozenFormations : formations;
  const [name, roles] = table[(wave - 1) % table.length];
  const extra = difficulty ? getDifficultyConfig(difficulty).extraWaveSize : Number(hard);
  const size = Math.min(MAX_RAID, 2 + Math.floor(wave / 2) + extra);
  return {
    name, roles: Array.from({ length: size }, (_, i) => roles[i % roles.length]),
    hp: 1 + Math.min(.8, (wave - 1) * .055),
    speed: 1 + Math.min(.22, (wave - 1) * .02),
  };
}

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Director {
  constructor(game) {
    this.g = game;
    const glow = color => new THREE.MeshBasicMaterial({ color, fog: false, side: THREE.DoubleSide });
    this.marker = new THREE.Group();
    const halo = new THREE.Mesh(new THREE.TorusGeometry(2.3, .11, 6, 36), glow(0x7affea));
    halo.rotation.x = Math.PI / 2;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(.85), glow(0xffd95b));
    gem.position.y = 4;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(.35,.15,14,10),
      new THREE.MeshBasicMaterial({color:0x51ffef, transparent:true, opacity:.42, depthWrite:false}));
    beam.position.y = 7;
    this.marker.add(halo, gem, beam);
    this.beacons = Array.from({length:3}, () => {
      const lamp = new THREE.Group();
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(.75), glow(0x7affea));
      gem.position.y = 3.4;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(.09,.22,2.6,8), glow(0x1a5785));
      post.position.y = 1.3;
      lamp.add(gem,post);
      game.scene.add(lamp);
      return lamp;
    });
    this.shield = new THREE.Mesh(new THREE.IcosahedronGeometry(2.6,1),
      new THREE.MeshBasicMaterial({color:0x6dfffb,wireframe:true, transparent:true,opacity:.52,depthWrite:false}));
    game.scene.add(this.shield);
    this.pulse = new THREE.Mesh(new THREE.RingGeometry(.91,1,64), glow(0xff4876));
    this.pulse.rotation.x = -Math.PI / 2;
    game.scene.add(this.marker, this.pulse);
    this.champion = new Champion(game);
    this.twist = new TwistController(game);
    this.reset();
  }

  reset() {
    this.beacons.forEach(lamp => { lamp.visible = false; });
    this.wave = this.cleared = this.index = 0;
    this.timer = 3;
    this.phase = 'idle';
    this.enemies = [];
    this.reserve = [];
    this.boss = this.target = null;
    this.champion.reset();
    this.twist.end();
    this.shield.visible = this.marker.visible = this.pulse.visible = false;
    this.warning = this.label = '';
    this.enraged = false;
    this.spawnAngle = 0;
  }

  /** Damage multiplier for raiders in late Infinite waves, so a growing build keeps meeting resistance. */
  get threat() { return this.phase === 'raid' ? 1 + Math.min(1.2, Math.max(0, this.wave - 5) * .08) : 1; }

  get managed() { return !['idle','route'].includes(this.phase); }

  begin() {
    if (this.g.settings.mode === 'infinite') {
      this.g.npcs.clear();
      this.phase = 'rest';
      if (this.g.evo?.offer()) this.timer = 12;
    } else this.route();
  }

  route() {
    this.phase = 'route';
    this.target = this.g.world.objectives[this.index] ?? {x:0, z:7, name:'Return to the plaza'};
    const {x,z} = this.target;
    this.marker.visible = true;
    this.marker.position.set(x, this.g.world.heightAt(x,z) + .24, z);
    this.label = this.index + '/3 · ' + this.target.name;
  }

  place(npc) {
    const {world, player} = this.g;
    const p = player.pos;
    for (let i = 0; i < 32; i++) {
      const a = this.spawnAngle += 2.4;
      const r = 10 + (i % 4) * 2;
      const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
      if (world.colliders.blocked(x,z,1.5)) continue;
      const to = new THREE.Vector3(x,world.heightAt(x,z)+1,z);
      if (i < 24 && world.colliders.segmentT(to, new THREE.Vector3(p.x,p.y+1,p.z), .55) < 1) continue;
      npc.pos.set(x,to.y-1,z);
      npc.vel.set(0,0,0);
      npc.setState('chase');
      npc.aggro = true;
      npc.attackCD = 1;
      npc.stalled = 0;
      return;
    }
    const spot = world.navPoints.find(v => Math.hypot(v.x - p.x, v.y - p.z) > 8 && !world.colliders.blocked(v.x, v.y, 1.3));
    if (spot) {
      npc.pos.set(spot.x, world.heightAt(spot.x, spot.y), spot.y);
      npc.vel.set(0, 0, 0);
      if (npc.disguised) { npc.disguised = false; npc.rig.setDisguised?.(false); }
      npc.setState('chase');
      npc.aggro = true;
      npc.attackCD = 1;
      npc.stalled = 0;
    }
  }

  spawn(type, stats = { hp: 1, speed: 1 }) {
    const n = this.g.npcs.spawn(type, 0, 0);
    if (n.disguised) { n.disguised = false; n.rig.setDisguised?.(false); }
    this.place(n);
    n.hp = n.maxHp = Math.round(n.maxHp * stats.hp);
    n.runSpeed *= stats.speed;
    this.enemies.push(n);
    return n;
  }

  fight(roles, phase, stats) {
    const g = this.g;
    g.evo?.settleOffer();
    g.npcs.clear();
    g.bubbles.reset();
    this.marker.visible = false;
    this.phase = phase;
    this.enemies = [];
    this.reserve = [];
    for (const type of roles) this.spawn(type, stats);
    g.rules.heat = Math.max(1, g.rules.heat);
    g.rules.sinceViolence = 0;
    g.audio.play('police_whistle');
  }

  startBoss() {
    const g = this.g;
    const isFrozen = g.world.map === 'frozen';
    const diffCfg = getDifficultyConfig(g.settings);
    this.bossName = isFrozen ? 'Frost Regent' : 'Tide Regent';
    this.fight([isFrozen ? 'frost_regent' : 'elite'], 'boss');
    const boss = this.boss = this.enemies[0];
    boss.hp = boss.maxHp = diffCfg.bossHp;
    boss.root.scale.multiplyScalar(isFrozen ? 1.25 : 1.35);
    boss.radius *= 1.2;
    this.enraged = false;
    this.pulseTime = -2;
    this.pulseHit = false;
    g.player.hp = g.player.maxHp;
    g.ui.toast(isFrozen ? 'THE FROST REGENT' : 'THE TIDE REGENT', 'Jump the expanding ring');
    g.audio.setMusicMood('danger');
  }

  bossFight(dt) {
    const { g, boss } = this;
    const isFrozen = g.world.map === 'frozen';
    const diffCfg = getDifficultyConfig(g.settings);
    if (!boss.alive) {
      this.pulse.visible = false;
      this.phase = 'won';
      g.award(100);
      g.awardCoins?.(diffCfg.id === 'nightmare' ? 100 : 50);
      const secretEnding = isFrozen && !!g.secrets?.secretEndingArmed;
      g.gameOver(true, { secretEnding });
      return;
    }
    if (boss.hp <= boss.maxHp / 2 && !this.enraged) {
      this.enraged = true;
      boss.runSpeed *= 1.18;
      this.spawn(isFrozen ? 'jingle_stalker' : 'flanker');
      this.spawn(isFrozen ? 'frost_brute' : 'tank');
      boss.shielded = true;
      this.pulseTime = -.4;
      this.pulseHit = this.pulse.visible = false;
      g.fx.sparks(boss.pos, 28, isFrozen ? 0x8ef5ff : 0xffcf62);
      if (diffCfg.hardFlag) this.spawn(isFrozen ? 'gift_mimic' : 'police');
      if (diffCfg.id === 'nightmare') this.spawn(isFrozen ? 'haunted_snowman' : 'flanker');
      g.ui.refs.toasts.replaceChildren();
      g.ui.toast(isFrozen ? 'MIDNIGHT BLIZZARD' : 'SECOND TIDE', 'Clear the guard to break the shield');
    }
    this.label = `${this.bossName || 'Tide Regent'} · ` + (this.enraged ? 'Phase II' : 'Phase I');
    this.target = boss.pos;
    if (boss.shielded && this.enemies.length === 1) {
      boss.shielded = false;
      g.ui.toast('SHIELD BROKEN', `Finish the ${this.bossName || 'Regent'}`);
      g.audio.play('challenge');
    }
    this.shield.visible = !!boss.shielded;
    if (boss.shielded) {
      this.shield.position.copy(boss.pos);
      this.shield.position.y += 2;
      this.shield.rotation.y += dt;
      this.label = 'Shield up · Defeat ' + (this.enemies.length - 1) + ' guards';
      this.target = this.enemies.find(n => n !== boss).pos;
    }
    const prev = this.pulseTime;
    this.pulseTime += dt;
    const t = this.pulseTime;
    if (t < 0) return;
    if (prev < 0) {
      this.pulse.position.copy(boss.pos);
      this.pulse.position.y = g.world.heightAt(boss.pos.x, boss.pos.z) + .15;
      this.pulse.visible = true;
      g.audio.play('whoosh_heavy');
    }
    const radius = t < 1 ? 1.4 + .2 * Math.sin(t * 19) : 1.4 + (t - 1) * 7;
    this.pulse.scale.setScalar(radius);
    const p = g.player;
    const d = distance(p.pos, this.pulse.position);
    this.warning = this.pulseHit || d < radius - 1.2 ? '' :
      t < .65 ? 'Pulse charging' : d > radius + 3 ? 'Ring approaching' : 'Jump or dodge!';
    if (t >= 1 && !this.pulseHit && d <= radius + .45 && (d >= radius - 1.1 || t < 1 + dt)) {
      this.pulseHit = true;
      // Audit fix: use colliders.groundAt so standing on a bench doesn't bypass jumping the boss ring!
      const surfaceY = g.world.colliders.groundAt(p.pos.x, p.pos.z, p.pos.y + 0.05, 1.16);
      if (p.pos.y < surfaceY + .55) p.takeDamage(diffCfg.bossPulseDmg, this.pulse.position);
    }
    if (t > 2.9) {
      this.warning = '';
      this.pulseTime = this.enraged ? -1.4 : -3;
      this.pulse.visible = this.pulseHit = false;
    }
  }

  update(dt) {
    const { g } = this;
    const p = g.player.pos;
    const isFrozen = g.world.map === 'frozen';
    const diffCfg = getDifficultyConfig(g.settings);
    if (this.phase === 'route') {
      this.marker.rotation.y += dt * 1.8;
      if (distance(p, this.target) > 2.7) return;
      if (this.index === 3) { this.startBoss(); return; }
      g.award(40);
      const groups = isFrozen
        ? [['jingle_stalker'], ['frost_brute', 'haunted_snowman'], ['gift_mimic', 'jingle_stalker', 'police']]
        : [['flanker'], ['tank', 'flanker'], ['elite', 'police']];
      const roles = [...groups[this.index]];
      if (diffCfg.hardFlag) roles.push(isFrozen ? 'gift_mimic' : (this.index === 1 ? 'flanker' : 'police'));
      if (diffCfg.id === 'nightmare') roles.push(isFrozen ? 'jingle_stalker' : 'flanker');
      this.fight(roles, 'defend');
      g.ui.toast('BEACON ' + (this.index + 1), isFrozen ? 'Clear the winter patrol' : 'Clear the patrol');
    }
    if (this.phase === 'rest') {
      this.timer -= dt;
      const next = raid(this.wave + 1, diffCfg.hardFlag, g.world.map, diffCfg.id);
      this.target = null;
      this.label = 'Wave ' + (this.wave + 1) + ' · ' + next.name + ' in ' + Math.ceil(this.timer) + 's';
      if (this.timer > 0) return;
      this.wave++;
      // the reef adapts too: tougher raids past wave 4, traits from wave 3, harder hits past wave 5 (see threat)
      const stats = { hp: next.hp * (1 + Math.max(0, this.wave - 4) * .14), speed: next.speed };
      this.fight(next.roles, 'raid', stats);
      // from wave 6 a second squad waits until the first one is nearly gone
      this.reserveStats = stats;
      this.reserve = this.wave < 6 ? [] : Array.from({ length: Math.min(6, Math.floor(this.wave / 3)) }, (_, i) => next.roles[(i + 1) % next.roles.length]);
      const traits = raidTraits(this.wave, this.enemies.length);
      this.enemies.forEach((n, i) => { if (traits[i]) g.evo?.adapt(n, traits[i]); });
      this.twist.begin(this.wave);
      if (isChampionWave(this.wave)) this.boss = this.champion.begin(this.wave, isFrozen);
      if (this.wave === 3) g.ui.toast('THE REEF ADAPTS', 'Raiders now carry traits', '#ffb02e');
      this.formation = next.name;
    }
    if (!this.managed) return;
    this.enemies = this.enemies.filter(n => n.alive);
    if (this.reserve.length && this.enemies.length <= 2) {
      const frenzy = this.twist.active?.id === 'frenzy' ? 1.22 : 1;
      for (const type of this.reserve.splice(0)) this.spawn(type, { ...this.reserveStats, speed: this.reserveStats.speed * frenzy });
      g.ui.toast('REINFORCEMENTS', 'A second squad swims in', '#7ec8ff');
      g.audio.play('police_whistle');
    }
    this.target = null;
    let near = Infinity;
    for (const n of this.enemies) {
      const d = distance(n.pos,p);
      if (d < near) { near = d; this.target = n.pos; }
      if (n.type === 'police') { n.aggro = true; g.rules.sinceViolence = 0; }
      // Re-enter away from the player if stranded behind scenery.
      n.stalled = d > 6 && d >= (n.closest ?? Infinity) - .5 ? (n.stalled || 0) + dt : 0;
      if (!n.stalled) n.closest = d;
      if (n.stalled > 9 || d > 42) { this.place(n); n.closest = Infinity; }
    }
    if (this.phase === 'boss') { this.bossFight(dt); return; }
    const raidMode = this.phase === 'raid';
    if (raidMode) this.champion.update(dt);
    this.label = (raidMode ? 'Wave ' + this.wave + ' · ' + (this.twist.active ? this.twist.active.icon + ' ' : '') + this.formation : 'Defend ' + (this.index + 1) + '/3') +
      ' · ' + this.enemies.length + ' left';
    if (this.enemies.length) return;
    g.bubbles.reset();
    g.player.hp = Math.min(g.player.maxHp, g.player.hp + 30);
    if (raidMode) {
      this.cleared = this.wave;
      g.profile.record(g.settings.map, diffCfg.id, this.wave);
      if (diffCfg.hardFlag) g.profile.record(g.settings.map, true, this.wave);
      g.award(25);
      const coins = g.awardCoins?.(15) || 0;
      g.checkAchievements?.();
      this.phase = 'rest';
      this.boss = null;
      this.twist.end();
      const sunk = this.champion.finish();
      if (g.evo) g.evo.bonusPicks = sunk;
      if (sunk || this.cleared === 2) g.jib?.grow();
      this.champion.reset();
      this.timer = g.evo?.offer() ? 14 : 6;
      g.ui.toast('WAVE CLEAR', `+25 XP${coins ? ` · +🪙 ${coins}` : ''} · recover`);
    } else {
      const lamp = this.beacons[this.index];
      lamp.position.copy(this.marker.position);
      lamp.visible = true;
      g.fx.sparks(lamp.position, 24, 0x7affea);
      this.index++;
      g.rules.heat = 0;
      g.audio.setMusicMood(g.rules.devilActive ? 'devil' : 'normal');
      g.award(20);
      g.awardCoins?.(15);
      this.route();
      g.jib?.grow();
      g.evo?.offer();
      g.ui.toast('BEACON ONLINE', this.index === 3 ? 'Return for the final fight' : 'Follow the compass');
    }
  }

  get guidance() {
    if (!this.target) return this.label;
    const {player, camCtl} = this.g;
    const dx = this.target.x - player.pos.x, dz = this.target.z - player.pos.z;
    const angle = Math.atan2(dx * camCtl.right.x + dz * camCtl.right.z, dx * camCtl.forward.x + dz * camCtl.forward.z);
    const arrow = '↑↗→↘↓↙←↖'[(Math.round(angle * 4 / Math.PI) + 8) % 8];
    return this.label + '  ' + arrow + ' ' + Math.round(Math.hypot(dx,dz)) + 'm';
  }
}
