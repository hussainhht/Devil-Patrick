import * as THREE from 'three';
import { SKINS } from '../characters/skins.js';
import { SKILLS, TRACK, SKIN_COSTS } from '../game/Profile.js';

// Capture each live rig once with the same renderer. No separate WebGL contexts.
export function portraitFactory(game) {
  const cards = new Map();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(37,1,.1,12);
  const key = new THREE.DirectionalLight(0xfff3dc,2.2);
  key.position.set(3,5,4);
  scene.add(key,new THREE.HemisphereLight(0xe3ffff,0xffc4aa,1.4));
  const box = new THREE.Box3(), part = new THREE.Box3();
  // Fit the visible parts, so tall hats and horns stay inside the card.
  const frame = root => {
    box.makeEmpty();
    root.updateMatrixWorld(true);
    root.traverseVisible(o => {
      if (!o.isMesh || o.userData.isOutline) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      box.union(part.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld));
    });
    const mid = (box.min.y + box.max.y) / 2;
    const half = Math.max(box.max.y - box.min.y, box.max.x - box.min.x, 2.1) / 2 * 1.13;
    camera.position.set(.65,mid + .3,3.85);
    camera.lookAt(0,mid,0);
    camera.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(half / 3.7));
    camera.updateProjectionMatrix();
  };
  return id => {
    if (cards.has(id)) return cards.get(id);
    const {player,renderer,canvas} = game;
    const root = player.root;
    const pos = root.position.clone(), rot = root.rotation.clone(), scale = root.scale.clone(), visible = root.visible, old = player.model.getSkin();
    const size = Math.min(canvas.width,canvas.height,400);
    const img = document.createElement('canvas');
    img.width = img.height = 320;
    const color = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
    try {
      scene.add(root);
      root.position.set(0,0,0);
      root.rotation.set(0,-.12,0);
      root.scale.setScalar(1);
      root.visible = true;
      player.model.setSkin(id);
      renderer.setRenderTarget(null);
      renderer.setViewport(0,0,size/renderer.getPixelRatio(),size/renderer.getPixelRatio());
      renderer.setClearColor(0x193662,1);
      // Cards are cached, so never photograph a knocked-out, mid-punch or devil pose.
      player.model.withIdlePose(() => { frame(root); renderer.render(scene,camera); });
      img.getContext('2d').drawImage(canvas,0,canvas.height-size,size,size,0,0,320,320);
      cards.set(id,img);
    } finally {
      renderer.setClearColor(color,alpha);
      renderer.setViewport(0,0,canvas.width/renderer.getPixelRatio(),canvas.height/renderer.getPixelRatio());
      game.scene.add(root);
      root.position.copy(pos); root.rotation.copy(rot); root.scale.copy(scale); root.visible = visible;
      player.model.setSkin(old);
    }
    return img;
  };
}

export function buildReef(ui,h) {
  const { game: g, screens } = ui;
  const { profile: p, player } = g;
  const portrait = ui.portrait || (ui.portrait = portraitFactory(g));
  const skinName = id => SKINS.find(s => s.id === id)?.name || id;
  screens.skins = h(`<div class="screen wardrobe">
    <div class="skin-name" aria-live="polite"></div>
    <div class="picker">
      <button class="btn" data-step="-1" aria-label="Previous skin">‹</button>
      <button class="btn big" data-equip>Equip</button>
      <button class="btn" data-step="1" aria-label="Next skin">›</button>
      <button class="btn" data-act="back">Back</button>
    </div></div>`);
  let index;
  const showSkin = () => {
    const { id, name } = SKINS[index];
    player.model.setSkin(id);
    screens.skins.querySelector('.skin-name').textContent = name + ' · ' + (index + 1) + ' / ' + SKINS.length;
    const btn = screens.skins.querySelector('[data-equip]');
    const xpCost = SKIN_COSTS[id];
    const isOwned = p.unlocked(id);
    const canClaimXp = xpCost !== undefined && p.xp >= xpCost && !isOwned;
    btn.disabled = p.skin === id || (!isOwned && !canClaimXp);
    btn.textContent = p.skin === id ? 'Equipped' : isOwned ? 'Equip' :
      canClaimXp ? 'Claim & equip' : (xpCost !== undefined ? xpCost + ' XP' : 'Shop / Unlock');
  };
  screens.skins.addEventListener('click',e => {
    if (e.target.dataset.step) index = (index + Number(e.target.dataset.step) + SKINS.length) % SKINS.length;
    else if (e.target.hasAttribute('data-equip')) {
      p.claim(SKINS[index].id);
      p.equip(SKINS[index].id);
    } else return;
    g.audio.play('ui_click');
    showSkin();
  });
  const header = active => `<header class="page-head">
    <nav><button data-act="pass" aria-pressed="${active==='reef'}">Reef Pass</button>
    <button data-act="tree" aria-pressed="${active==='tree'}">Skill Tree</button></nav>
    <button data-act="back">Back</button></header>`;
  screens.reef = h(`<div class="screen progress"><section>${header('reef')}
    <div class="pass-summary"></div><div class="showcase">
    <div class="featured"></div><div class="track"></div></div>
    <footer>Free · No expiry · <span data-save></span> · Earn XP from pearls, KOs, challenges, beacons and waves.</footer>
    </section></div>`);
  screens.tree = h(`<div class="screen progress"><section>${header('tree')}
    <div class="tree-title"></div><div class="branches"></div>
    <footer>Each skill costs 1 point. Unlock the skill above it first. Upgrades apply on your next run.</footer>
    </section></div>`);
  let selected;
  const rewardName = t => t.skin ? skinName(t.skin) : t.label;
  const status = t => p.xp < t.xp ? 'Locked' : t.skin && !p.unlocked(t.skin) ? 'Claimable' : 'Claimed';
  function focusReward() {
    const tier = TRACK[selected];
    const state = status(tier);
    const feature = screens.reef.querySelector('.featured');
    feature.innerHTML = `<small>${tier.map ? 'MAP' : tier.skin ? 'SKIN' : 'UPGRADE'} · ${tier.xp} XP</small>
      <div class="reward-art"></div><h2>${rewardName(tier)}</h2>
      <button data-redeem ${state === 'Locked' || (!tier.skin && !tier.map) || p.skin === tier.skin ? 'disabled':''}>
      ${state === 'Locked' ? (tier.xp-p.xp)+' XP to unlock' : tier.map ? 'Choose map' : state === 'Claimable' ? 'Claim skin' :
        tier.skin ? p.skin === tier.skin ? 'Equipped' : 'Equip' : 'Claimed'}</button>`;
    const art = feature.querySelector('.reward-art');
    if (tier.skin) {
      const card = portrait(tier.skin);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 320;
      canvas.getContext('2d').drawImage(card,0,0);
      art.append(canvas);
    } else art.textContent = tier.map ? '☾' : '✦';
    for (const tile of screens.reef.querySelectorAll('[data-tier]')) tile.setAttribute('aria-pressed',String(+tile.dataset.tier === selected));
  }
  function refresh() {
    const panel = screens.reef;
    const next = TRACK.find(t => t.xp > p.xp);
    panel.querySelector('[data-save]').textContent = p.sessionOnly ? 'Session only' : 'Local save';
    const maxXp = TRACK[TRACK.length - 1]?.xp || 900;
    panel.querySelector('.pass-summary').innerHTML = `<strong>${p.xp} XP · Lv ${p.level}</strong>
      <progress aria-label="Reef Pass XP" value="${Math.min(p.xp, maxXp)}" max="${maxXp}"></progress>
      <span>${next ? (next.xp - p.xp) + ' XP to ' + rewardName(next) : 'All tiers reached'}</span>`;
    const track = panel.querySelector('.track');
    track.replaceChildren();
    TRACK.forEach((t,i)=>{
      const tile = h(`<button data-tier="${i}" data-status="${status(t)}">
        <small>${t.xp} XP</small><div>${t.map ? '☾' : t.skin ? '' : '✦'}</div>
        <b>${rewardName(t)}</b><span>${status(t)}</span></button>`);
      if (t.skin) tile.querySelector('div').append(portrait(t.skin));
      track.append(tile);
    });
    focusReward();
  }
  screens.reef.addEventListener('click',e=>{
    const tile = e.target.closest('[data-tier]');
    if (tile) { selected = +tile.dataset.tier; focusReward(); g.audio.play('ui_click'); }
    if (!e.target.closest('[data-redeem]')) return;
    const tier = TRACK[selected];
    if (tier.map) { ui.onAction('play'); screens.setup.querySelector('[data-value=dark]').click(); return; }
    if (p.claim(tier.skin)) g.audio.play('challenge');
    else p.equip(tier.skin);
    refresh();
    screens.reef.querySelector('[data-tier="'+selected+'"]').focus();
  });

  function tree() {
    const panel = screens.tree;
    const next = TRACK.find(t=>!t.skin && !t.map && t.xp>p.xp);
    panel.querySelector('.tree-title').textContent = p.points+' skill points available' + (next ? ' · '+(next.xp-p.xp)+' XP to next point' : '');
    panel.querySelector('.branches').innerHTML = ['Movement','Combat','Survival'].map(branch =>
      `<div><h3>${branch}</h3>`+SKILLS.filter(s=>s.branch===branch).map(s=>{
        const parent = SKILLS.find(a=>a.id===s.requires);
        const owned = p.has(s.id), locked = parent && !p.has(parent.id);
        return `<button data-buy="${s.id}" class="${owned?'owned':''}" ${owned || locked || !p.points ? 'disabled':''}>
          <b>${s.name}</b><span>${s.description}</span><small>${owned?'✓ Active':locked?'Needs '+parent.name:'1 point'}</small></button>`;
      }).join('')+'</div>').join('');
  }
  screens.tree.addEventListener('click',e=>{
    const id = e.target.closest('[data-buy]')?.dataset.buy;
    if (!id || !p.buy(id)) return;
    g.audio.play('challenge');
    tree();
    (screens.tree.querySelector('.branches button:enabled') || screens.tree.querySelector('[data-act=back]')).focus();
  });
  ui.refreshReef = name => {
    if (name === 'tree') tree();
    if (name === 'reef') {
      selected = TRACK.findIndex(t=>status(t)==='Claimable');
      if (selected < 0) selected = TRACK.findIndex(t=>t.skin && !p.unlocked(t.skin));
      if (selected < 0) selected = TRACK.length - 1;
      refresh();
      screens.reef.querySelector('[aria-pressed=true][data-tier]').scrollIntoView({block:'nearest'});
    }
    if (name === 'skins') { index = SKINS.findIndex(s=>s.id===p.skin); showSkin(); }
    if (name === 'menu') {
      player.model.setSkin(p.skin);
      ui.refs.pass.textContent = p.xp + ' XP · ' + p.points + ' SP';
      if (ui.refs.menuCoins) ui.refs.menuCoins.textContent = `🪙 ${p.coins.toLocaleString()} Coins`;
      if (ui.refs.menuLevel) ui.refs.menuLevel.textContent = `Lv ${p.level}`;
    }
  };
}
