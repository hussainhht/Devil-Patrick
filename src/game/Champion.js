// Champion waves: every fifth raid in Infinite Play is led by a huge captain who calls down anchors.
// Anchors are telegraphed and hit everyone, so a careful player can drop them on the captain's own crew.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toonMat, addOutline } from '../render/toon.js';

export const CHAMPION_EVERY = 5;
export const isChampionWave = (wave) => wave > 0 && wave % CHAMPION_EVERY === 0;
const FALL = 1.15, RADIUS = 2.3, POOL = 8;

function anchorGeometry() {
  const part = (g, x, y, z, rz = 0) => { g.rotateZ(rz); g.translate(x, y, z); return g; };
  return mergeGeometries([
    part(new THREE.TorusGeometry(0.34, 0.1, 8, 18), 0, 3.35, 0),
    part(new THREE.CylinderGeometry(0.15, 0.19, 2.9, 10), 0, 1.6, 0),
    part(new THREE.CylinderGeometry(0.11, 0.11, 1.5, 8), 0, 2.65, 0, Math.PI / 2),
    part(new THREE.TorusGeometry(1.15, 0.17, 8, 24, Math.PI), 0, 1.3, 0, Math.PI),
    part(new THREE.ConeGeometry(0.33, 0.7, 8), -1.15, 1.5, 0), part(new THREE.ConeGeometry(0.33, 0.7, 8), 1.15, 1.5, 0),
  ]);
}

export class Champion {
  constructor(game) {
    this.g = game;
    const geo = anchorGeometry(), mat = toonMat(0x4a5a7a, { emissive: 0x16203a, emissiveIntensity: 0.6, tag: 'anchor' });
    const ring = new THREE.RingGeometry(0.9, 1, 40).rotateX(-Math.PI / 2), disc = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
    const mark = (opacity) => new THREE.MeshBasicMaterial({ color: 0xff3b4e, transparent: true, opacity, depthWrite: false, fog: false });
    this.anchors = Array.from({ length: POOL }, () => {
      const mesh = new THREE.Mesh(geo, mat); addOutline(mesh, 0.05); mesh.castShadow = true;
      const edge = new THREE.Mesh(ring, mark(0.95)), fill = new THREE.Mesh(disc, mark(0.3));
      mesh.visible = edge.visible = fill.visible = false; edge.scale.setScalar(RADIUS);
      game.scene.add(mesh, edge, fill);
      return { mesh, edge, fill, t: -1, landed: false, x: 0, y: 0, z: 0 };
    });
    this.reset();
  }

  reset() {
    this.npc = null; this.timer = 0;
    for (const a of this.anchors) { a.t = -1; a.mesh.visible = a.edge.visible = a.fill.visible = false; }
  }

  begin(wave, frozen) {
    this.reset();
    const g = this.g, d = g.director;
    const n = this.npc = d.spawn(frozen ? 'frost_regent' : 'elite', { hp: 2.6 + wave * 0.12, speed: 0.92 });
    n.root.scale.multiplyScalar(1.65); n.radius *= 1.45;
    this.name = frozen ? 'Captain Krampus' : 'Captain Barnacle';
    this.timer = 3.5;
    g.ui.toast(this.name.toUpperCase(), 'Lure his crew under the anchors', '#ff6a5e');
    g.audio.playExtra('fusion', { rate: 0.6 }); g.camCtl.addTrauma(0.5); g.post?.pulse(0.7);
    return n;
  }

  drop(x, z, delay = 0) {
    const a = this.anchors.find((k) => k.t < 0); if (!a) return;
    a.x = x; a.z = z; a.y = this.g.world.heightAt(x, z); a.t = 0; a.delay = delay; a.landed = false;
    a.edge.position.set(x, a.y + 0.1, z); a.fill.position.set(x, a.y + 0.08, z);
  }

  update(dt) {
    const g = this.g, n = this.npc, p = g.player;
    if (n?.alive) {
      this.timer -= dt;
      if (this.timer <= 0) {
        const rage = n.hp < n.maxHp / 2;
        this.timer = rage ? 4.2 : 6;
        // first anchor leads the player, the rest bracket them
        this.drop(p.pos.x + p.vel.x * 0.5, p.pos.z + p.vel.z * 0.5);
        for (let i = 1; i < (rage ? 6 : 4); i++) { const a = i * 2.1 + g.time, r = 2.6 + i * 0.9; this.drop(p.pos.x + Math.cos(a) * r, p.pos.z + Math.sin(a) * r, i * 0.16); }
        g.audio.playExtra('slowmo', { rate: 1.6, volume: 0.6 });
      }
    }
    for (const a of this.anchors) {
      if (a.t < 0) continue;
      a.t += dt; const t = a.t - a.delay;
      if (t < 0) continue;
      if (t < FALL) {
        const k = t / FALL, fall = Math.max(0, (k - 0.55) / 0.45);
        a.edge.visible = a.fill.visible = true; a.fill.scale.setScalar(Math.max(0.01, RADIUS * k));
        a.mesh.visible = fall > 0; a.mesh.position.set(a.x, a.y + 26 * (1 - fall * fall), a.z);
      } else if (!a.landed) {
        a.landed = true; a.edge.visible = a.fill.visible = false; a.mesh.visible = true;
        a.mesh.position.set(a.x, a.y - 0.45, a.z); a.mesh.rotation.set(0, a.x, 0.22);
        const at = { x: a.x, y: a.y, z: a.z };
        g.fx.shockwave(at, RADIUS + 1); g.fx.dust(at, 18, 0xf1dfb0, 4); g.audio.playExtra('boom', { pos: at, rate: 0.8 }); g.camCtl.addTrauma(0.3);
        for (const f of g.evo.foes(at, RADIUS, n)) g.evo.strike(f, 40, at, { knock: 6, up: 6, color: '#ff8a7a' });
        if (Math.hypot(p.pos.x - a.x, p.pos.z - a.z) < RADIUS && p.pos.y - a.y < 1.4) p.takeDamage(16, at);
      } else if (t > FALL + 1.6) {
        a.mesh.position.y -= dt * 3;
        if (t > FALL + 2.8) { a.t = -1; a.mesh.visible = false; a.mesh.rotation.set(0, 0, 0); }
      }
    }
  }

  /** Rewards once the raid is over. Returns extra mutation picks earned. */
  finish() {
    if (!this.npc) return 0;
    const g = this.g; this.npc = null;
    g.player.hp = g.player.maxHp;
    const coins = g.awardCoins?.(40) || 0;
    g.ui.toast('CAPTAIN SUNK', `Full heal · 2 mutations${coins ? ` · +🪙 ${coins}` : ''}`, '#ffd84a');
    return 1;
  }
}
