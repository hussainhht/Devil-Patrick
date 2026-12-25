import {playSegment} from './routes.mjs';
import assert from 'node:assert/strict';

export async function campaign(page, shot) {
  const run = fn => page.evaluate(fn);
  const click = act => page.locator('[data-act="'+act+'"]:visible').click();
  const choose = value => page.locator('[data-value="'+value+'"]').click();
  const start = async () => {
    await click('start');
    await run(()=>{__GAME__.setManual(true);__GAME__.advance(.1);});
  };
  const menu = async () => {
    await page.keyboard.press('p');
    await click('menu');
    await run(()=>__GAME__.setManual(false));
  };
  await click('reef');
  await shot('pass');
  await click('tree');
  await shot('tree');
  await click('back');
  await click('play');
  await choose('false');
  await choose('mission');
  await choose('coral');
  const presets = new Set();
  for (const time of ['morning','dusk','night','afternoon']) {
    await choose(time);
    await page.waitForTimeout(220);
    presets.add(await run(()=> {
      const {sun,scene,hemi}=__GAME__.game.world;
      return [sun.intensity,sun.color.getHex(),hemi.intensity,scene.fog.color.getHex()].join('/');
    }));
  }
  assert.equal(presets.size,4);
  await shot('setup');
  await start();
  const routes = [];
  for (const map of ['coral','dark']) {
    if (map === 'dark') {
      await click('play');
      await choose('dark');
      assert.equal(await page.getAttribute('[data-value=night]','aria-pressed'),'true');
      await start();
      await shot('dark');
    }
    routes.push(await run(()=>__GAME__.game.world.objectives.map(o=>o.name).join('/')));
    let cleared = false;
    for(let i=0;i<12;i++) {
      const r=await run(playSegment);
      console.log(map,r.start,r.phase,r.hp,r.xp,r.remaining);
      assert(!r.dead,'KO on '+map+' in '+r.start);
      if (r.phase === 'boss' && r.second) {
        await run(()=>{__GAME__.setCamera(.8,.35,9); __GAME__.advance(.4);});
        await page.waitForTimeout(3100);
        await shot('regent');
      }
      if (r.phase === 'won') { cleared=true; break; }
    }
    assert(cleared);
    assert.match(await page.innerText('.go-title'),/Mission clear/);
    await shot('ending');
    await click('restart');
    assert.equal(await run(()=>__GAME__.game.director.index),0);
    await menu();
  }
  assert.notEqual(routes[0],routes[1]);
  await click('play');
  await choose('infinite');
  await choose('dark');
  await start();
  for(let i=0;i<8;i++){
    const r=await run(playSegment);
    console.log('Infinite',r.wave,r.phase,r.cleared,r.hp);
    assert(!r.dead);
    if (r.wave===2 && r.phase==='raid') {
      await run(()=>__GAME__.advance(1.1));
      await shot('raid');
    }
  }
  assert.equal(await run(()=>__GAME__.game.director.cleared),4);
  await menu();
  await page.reload();
  await page.waitForFunction(()=>window.__READY__);
  assert.equal(await run(()=>__GAME__.game.profile.best('dark',false)),4);
  await click('reef');
  await shot('pass');
  for(const id of ['crab','sponge','squirrel']){
    const xp = {crab:200,sponge:350,squirrel:550}[id];
    await page.getByText(xp+' XP',{exact:true}).click();
    await page.click('[data-redeem]');
    await page.click('[data-redeem]');
    assert.equal(await run(()=>__GAME__.game.profile.skin),id);
  }
  await click('tree');
  for(const skill of ['speed','jump','flow','punch','spin','slam','health','regen','guard']) {
    await page.click('[data-buy="'+skill+'"]');
  }
  await shot('tree');
  await click('back');
  await page.reload();
  await page.waitForFunction(()=>window.__READY__);
  assert.deepEqual(await run(()=>{const p=__GAME__.game.profile;return [p.skin,p.points,p.has('guard'),p.has('slam'),p.has('flow')];}),['squirrel',0,true,true,true]);
  await click('skins');
  for (let i=0;i<8;i++){
    const skin = await run(()=>__GAME__.game.player.model.getSkin());
    if (['star','crab','sponge','squirrel'].includes(skin)) await shot(skin);
    await page.click('[data-step="1"]');
  }
  await click('back');
  await click('play');
  await choose('true');
  await start();
  // the opening mutation offer delays the first wave
  await run(()=>{const d=__GAME__.game.director;for(let i=0;i<30&&!d.enemies.length;i++)__GAME__.advance(.5);});
  assert(await run(()=>__GAME__.game.director.enemies.length===3 && __GAME__.game.director.enemies.every(n=>n.hardScaled)));
  await menu();
}

export async function mobile(browser,url) {
  const page = await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:390,height:844}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);
  await page.waitForFunction(()=>window.__READY__);
  const tap = act=>page.locator('[data-act="'+act+'"]:visible').tap();
  for (const [width,height] of [[390,844],[844,390]]) {
    await page.setViewportSize({width,height});
    for (const act of ['reef','tree','back','play']) {
      await tap(act);
      assert(await page.evaluate(()=>{const s=__GAME__.game.ui;const el=s.screens[s.current];return el.scrollWidth<=innerWidth+1;}),act+' overflow '+width);
    }
    await page.screenshot({path:'dist/setup-'+width+'.png'});
    await tap('back');
  }
  await tap('play');
  await tap('start');
  await page.evaluate(()=>__GAME__.setManual(true));
  await page.screenshot({path:'dist/mobile-hud.png'});
  for(const action of ['dash','dodge']) {
    await page.locator('.touch-'+action).tap();
    assert(await page.evaluate(k=>{const p=__GAME__.game.player;const v=p.pos.clone();__GAME__.advance(.17);return p[k+'CD']>0 && v.distanceTo(p.pos)>2;},action));
    await page.evaluate(()=>__GAME__.advance(.5));
  }
  await page.locator('.touch-pause').tap();
  assert.equal(await page.evaluate(()=>__GAME__.state),'paused');
  assert.deepEqual(errors,[]);
  await page.close();
}
