// Jib, the baby jellyfish. Hatches early in a run, floats at Patrick's shoulder and grows three times:
//   1 zaps the nearest fish   2 also heals over time   3 also pops a bubble shield that eats one hit
import * as THREE from 'three';
import { toonMat, addOutline } from '../render/toon.js';
import { glowTexture } from '../render/textures.js';

const COLORS = [0xff9ad5, 0xff9ad5, 0x7df0ff, 0xffd86b];
const SHIELD_CD = 14;
const _t = new THREE.Vector3();

export class Companion {
  constructor(game) {
    this.g = game;
    const root = this.root = new THREE.Group();
    this.skin = toonMat(COLORS[1], { unique: true, emissive: COLORS[1], emissiveIntensity: 0.35 });
    const bell = this.bell = new THREE.Mesh(new THREE.SphereGeometry(0.34, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.6), this.skin);
    bell.material.side = THREE.DoubleSide; addOutline(bell, 0.022); bell.castShadow = true;
    const white = new THREE.MeshBasicMaterial({ color: 0xffffff }), black = new THREE.MeshBasicMaterial({ color: 0x1b1030 }), blush = new THREE.MeshBasicMaterial({ color: 0xff5f9e });
    const ball = new THREE.SphereGeometry(1, 12, 10);
    const dot = (mat, x, y, z, s) => { const m = new THREE.Mesh(ball, mat); m.position.set(x, y, z); m.scale.setScalar(s); bell.add(m); };
    for (const s of [-1, 1]) { dot(white, s * 0.12, 0.04, 0.285, 0.085); dot(black, s * 0.115, 0.04, 0.345, 0.05); dot(blush, s * 0.215, -0.045, 0.25, 0.034); }
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 6, 12, Math.PI), black); smile.rotation.z = Math.PI; smile.position.set(0, -0.03, 0.335); bell.add(smile);
    const leg = new THREE.CapsuleGeometry(0.032, 0.3, 4, 8); leg.translate(0, -0.18, 0);
    this.legs = Array.from({ length: 6 }, (_, i) => { const m = new THREE.Mesh(leg, this.skin), a = i / 6 * Math.PI * 2; m.position.set(Math.cos(a) * 0.19, -0.07, Math.sin(a) * 0.19); root.add(m); return m; });
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: COLORS[1], transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.glow.scale.setScalar(1.5);
    root.add(bell, this.glow); root.visible = false; game.scene.add(root);
    this.bubble = new THREE.Mesh(new THREE.SphereGeometry(1.45, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.bubble.visible = false; game.scene.add(this.bubble);
    this.reset();
  }

  reset() {
    this.level = 0; this.zapT = 1; this.healT = 8; this.shieldT = 0; this.t = 0; this.squash = 0; this.zaps = 0; this.blocks = 0;
    this.root.visible = this.bubble.visible = false;
  }

  /** Hatch, or grow one step. */
  grow() {
    if (this.level >= 3) return false;
    const g = this.g, p = g.player.pos, lv = ++this.level;
    if (lv === 1) this.root.position.set(p.x, p.y + 0.6, p.z);
    this.root.visible = true; this.squash = 1; this.shieldT = 0;
    this.skin.color.set(COLORS[lv]); this.skin.emissive.set(COLORS[lv]); this.glow.material.color.set(COLORS[lv]);
    g.evo.blast(this.root.position, 1.6 + lv * 0.4, COLORS[lv], 0.5); g.fx.sparks(this.root.position, 20, COLORS[lv]);
    g.audio.playExtra('unlock');
    g.ui?.toast(['', '🪼 JIB HATCHED!', '🪼 JIB GREW UP', '🪼 JIB IS MIGHTY'][lv], ['', 'A baby jellyfish zaps for you', 'Now heals you as you fight', 'Now shields you from a hit'][lv], '#' + COLORS[lv].toString(16));
    return true;
  }

  /** Called before a hit lands. True when the bubble shield eats it. */
  absorb() {
    if (this.level < 3 || this.shieldT > 0) return false;
    const g = this.g, p = g.player; this.shieldT = SHIELD_CD; this.blocks++; p.invulnT = 0.5;
    g.evo.blast({ x: p.pos.x, y: p.pos.y + 1.1, z: p.pos.z }, 2.4, 0xffe08a, 0.4);
    g.audio.playExtra('gift_open'); g.camCtl.addTrauma(0.2);
    g.fx.comic('BLOCKED!', { x: p.pos.x, y: p.pos.y + 1.9, z: p.pos.z }, 1.5, '#ffffff', '#e0a100');
    return true;
  }

  update(dt, playing) {
    if (!this.level) return;
    const g = this.g, p = g.player, now = (this.t += dt), s = 0.85 + this.level * 0.2;
    // float behind the right shoulder, facing the way Patrick looks (or the current target)
    const side = p.yaw - 2.2, r = 1.35 * (g.evo.growth || 1);
    _t.set(p.pos.x + Math.sin(side) * r, p.pos.y + 1.95 + Math.sin(now * 2.4) * 0.16, p.pos.z + Math.cos(side) * r);
    this.root.position.lerp(_t, 1 - Math.exp(-5 * dt));
    const foe = playing ? g.evo.foes(this.root.position, 9).sort((a, b) => Math.hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z) - Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z)).find((n) => n.type !== 'citizen') : null;
    const face = foe ? Math.atan2(foe.pos.x - this.root.position.x, foe.pos.z - this.root.position.z) : p.yaw;
    this.root.rotation.y += Math.atan2(Math.sin(face - this.root.rotation.y), Math.cos(face - this.root.rotation.y)) * Math.min(1, dt * 8);
    this.squash = Math.max(0, this.squash - dt * 2.4);
    const pump = Math.sin(now * 4.8) * 0.07 + Math.sin(this.squash * 9) * this.squash * 0.35;
    this.bell.scale.set(1 + pump, 1 - pump, 1 + pump); this.root.scale.setScalar(s);
    this.legs.forEach((l, i) => { l.rotation.x = Math.sin(now * 4.8 + i) * 0.32; l.rotation.z = Math.cos(now * 3.7 + i * 1.3) * 0.26; });
    this.root.visible = p.root.visible && !p.dead;
    this.bubble.visible = this.root.visible && this.level >= 3 && this.shieldT <= 0;
    this.bubble.position.set(p.pos.x, p.pos.y + 1.1, p.pos.z); this.bubble.scale.setScalar((g.evo.growth || 1) * (1 + Math.sin(now * 3) * 0.025));
    if (!playing) return;
    this.shieldT = Math.max(0, this.shieldT - dt);
    if (this.level >= 2 && (this.healT -= dt) <= 0) { this.healT = 6; g.evo.heal(4); }
    if ((this.zapT -= dt) > 0 || !foe) return;
    this.zapT = 1.75 - this.level * 0.25; this.squash = 1; this.zaps++;
    g.evo.bolt(this.root.position, { x: foe.pos.x, y: foe.pos.y + 1.1, z: foe.pos.z }, COLORS[this.level], 0.24, 0.08);
    g.audio.playExtra('zap', { pos: this.root.position, rate: 1.5, volume: 0.5 });
    g.evo.strike(foe, 5 + this.level * 5, this.root.position, { knock: 1.6, up: 0.4, color: '#ffc4e8' });
  }
}
