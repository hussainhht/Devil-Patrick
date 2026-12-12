import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene } from 'three';
import { PearlTrail } from '../../src/world/PearlTrail.js';

test('road pearls heal once per run, cap HP and pay the completion bonus once', () => {
  let xp = 0;
  const game = {
    scene: new Scene(), time: 0,
    player: { hp: 100, maxHp: 125, pos: { x: 0, y: 3, z: 0 } },
    award(amount) { xp += amount; },
    audio: { play() {} }, fx: { sparks() {} }, ui: { toast() {} },
  };
  const trail = new PearlTrail(game);
  trail.update(.1);
  assert.equal(xp, 0);
  game.player.pos.y = 0;
  for (const x of [0, 0, -10, -20, 10, 20, 20]) {
    game.player.pos.x = x;
    trail.update(.1);
    if (!x) assert.equal(game.player.hp, 112);
  }
  assert.equal(game.player.hp, 125);
  assert.equal(xp, 50);
  assert.equal(trail.count, 5);
  trail.reset();
  trail.update(.1);
  assert.equal(trail.count, 1);
  assert.equal(xp, 55);
  assert.equal(game.scene.children.length, 5);
});
