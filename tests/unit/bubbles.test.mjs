import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Bubbles } from '../../src/game/Bubbles.js';
import { Colliders } from '../../src/world/Colliders.js';

function fixture() {
  const colliders = new Colliders();
  const game = {
    world: { colliders, heightAt: () => 0 },
    player: { pos: { x: 0, y: 0, z: 8 }, takeDamage() { this.hit = true; } },
    settings: { hard: true },
    npcs: { list: [{ type: 'police', alive: true, id: 7, pos: { x: 0, z: -2 } }] },
  };
  return { game, colliders, bubbles: new Bubbles(game) };
}

test('solid cover blocks patrol bubbles, including scenery ignored by the camera', () => {
  for (const shape of ['circle', 'box']) {
    const { game, colliders, bubbles } = fixture();
    if (shape === 'circle') colliders.addCircle(0, 2, 1, { camera: false });
    else colliders.addBox(0, 2, 2, .5, .65);
    bubbles.update(5);
    assert.equal(bubbles.phase, 'cooldown');
    assert(!game.player.hit);
  }
});

test('patrol bubble stays on its original path when the player and patrol move', () => {
  const { game, bubbles } = fixture();
  bubbles.update(1.25);
  assert.equal(bubbles.phase, 'telegraph');
  game.player.pos.x = 3;
  game.npcs.list[0].pos.x = 2;
  bubbles.update(1);
  assert.equal(bubbles.phase, 'active');
  assert.equal(bubbles.pos.x, 0);
  bubbles.update(2.5);
  assert(!game.player.hit);
  assert.equal(bubbles.phase, 'recovery');
  bubbles.reset();
  assert.equal(bubbles.warning, '');
});
