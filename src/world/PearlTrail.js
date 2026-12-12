import * as THREE from 'three';

// Stay on the open road between the three landmark houses.
export class PearlTrail {
  constructor(game) {
    this.game = game;
    const ring = new THREE.TorusGeometry(0.62, 0.065, 8, 32);
    const pearl = new THREE.SphereGeometry(0.34, 18, 12);
    const amber = new THREE.MeshBasicMaterial({ color: 0xffbd29 });
    const shine = new THREE.MeshStandardMaterial({ color: 0xffeaf6, emissive: 0x87567e, roughness: 0.18 });
    this.items = [0, -10, 10, -20, 20].map(x => {
      const group = new THREE.Group();
      group.add(new THREE.Mesh(ring, amber), new THREE.Mesh(pearl, shine));
      group.position.set(x, 1, 0);
      game.scene.add(group);
      return group;
    });
    this.reset();
  }

  reset() {
    this.count = 0;
    for (const item of this.items) item.visible = true;
  }

  update(dt) {
    const { player, time, audio, fx, ui } = this.game;
    for (const item of this.items) {
      if (!item.visible) continue;
      item.rotation.y += dt * 1.6;
      item.position.y = 1.1 + Math.sin(time * 3 + item.position.x) * 0.16;
      if (Math.hypot(player.pos.x - item.position.x, player.pos.z) > 1.35 || player.pos.y > 2) continue;
      item.visible = false;
      this.count++;
      player.hp = Math.min(player.maxHp, player.hp + 12);
      fx.sparks(item.position, 16, 0xffdd55);
      audio.play('combo', { rate: 1 + this.count / 10 });
      const xp = this.count === this.items.length ? 30 : 5;
      this.game.award(xp);
      ui.toast(this.count === 5 ? 'TRAIL COMPLETE' : 'PEARL ' + this.count + '/5', '+' + xp + ' XP');
    }
  }
}
