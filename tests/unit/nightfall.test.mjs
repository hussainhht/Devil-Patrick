import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Profile } from '../../src/game/Profile.js';
import { raid, MAX_RAID } from '../../src/game/Director.js';

test('old save keeps earned perks and skins, all new claims and records survive reload', () => {
  const store = { raw: JSON.stringify({xp:400,skin:'gold',skills:['speed','jump','health','regen']}),
    getItem(){return this.raw;}, setItem(k,v){this.raw=v;} };
  const p = new Profile(store);
  assert.equal(p.skin,'gold');
  assert.equal(p.points,0);
  assert(p.has('regen') && p.has('jump') && p.dark);
  assert(!p.claim('squirrel'));
  assert(p.claim('crab') && !p.claim('crab') && p.equip('crab'));
  p.record('dark',true,4);
  p.record('dark',true,2);
  p.earn(500);
  assert(!p.buy('spin') && p.buy('punch') && p.buy('spin') && p.buy('slam'));
  assert(p.buy('guard') && p.buy('flow') && !p.points);
  const restored = new Profile(store);
  assert.equal(restored.skin,'crab');
  assert.equal(restored.best('dark',true),4);
  assert.equal(restored.best('dark',false),0);
  assert(restored.has('slam') && restored.has('guard') && !restored.points);
});

test('map unlocks at 40 and new skin claims require their XP', () => {
  const p = new Profile(null);
  p.earn(39);
  assert(!p.dark);
  p.earn(1);
  assert(p.dark && !p.claim('star'));
  p.earn(35);
  assert(!p.unlocked('star') && p.claim('star') && p.equip('star'));
});

test('raids rotate roles, scale and stay bounded', () => {
  assert(raid(3,false).roles.includes('elite'));
  assert(raid(2,false).roles.includes('tank'));
  assert(raid(1,true).roles.length > raid(1,false).roles.length);
  for(let n=1;n<1000;n++) {
    const r = raid(n,true);
    assert(r.hp <= 1.8 && r.speed <= 1.22 && r.roles.length <= MAX_RAID);
    assert.equal(r.roles.includes('elite'), n%3===0);
  }
});
