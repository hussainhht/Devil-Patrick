import { SKINS } from '../characters/skins.js';
import { SKILLS, TRACK } from '../game/Profile.js';

export function buildReef(ui, h) {
  const { game, screens } = ui;
  const { profile, player } = game;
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
    const equip = screens.skins.querySelector('[data-equip]');
    equip.disabled = !profile.unlocked(id) || profile.skin === id;
    equip.textContent = profile.skin === id ? 'Equipped' : profile.unlocked(id) ? 'Equip' : (id === 'tide' ? '100' : '300') + ' XP';
  };
  screens.skins.addEventListener('click', e => {
    if (e.target.hasAttribute('data-step')) index = (index + Number(e.target.dataset.step) + SKINS.length) % SKINS.length;
    else if (e.target.hasAttribute('data-equip')) profile.equip(SKINS[index].id);
    else return;
    game.audio.play('ui_click');
    showSkin();
  });

  screens.reef = h(`<div class="screen panel-screen"><div class="panel reef">
    <h2>Reef Pass</h2>
    <strong aria-live="polite"></strong>
    <div class="track"></div>
    <div>Free · <span data-save></span> · No expiry</div>
    <div>KO 10 XP (Hard 15) · Challenge 20 XP · Pearl trail 50 XP</div>
    <h3>Skill tree · 1 point each</h3>
    <div class="skills"></div>
    <button class="btn" data-act="back">Back</button>
  </div></div>`);
  const refresh = () => {
    const panel = screens.reef;
    panel.querySelector('[data-save]').textContent = profile.sessionOnly ? 'Storage blocked — session only' : 'Saved in this browser';
    panel.querySelector('strong').textContent = profile.xp + ' XP · ' + profile.points + ' skill points available';
    panel.querySelector('.track').innerHTML = TRACK.map(t =>
      `<span class="${profile.xp >= t.xp ? 'earned' : ''}">${profile.xp >= t.xp ? '✓ ' : ''}${t.xp} XP<br>${t.label}</span>`).join('');
    panel.querySelector('.skills').innerHTML = SKILLS.map(s => {
      const parent = SKILLS.find(p => p.id === s.requires);
      const locked = parent && !profile.has(parent.id);
      const owned = profile.has(s.id);
      return `<button data-buy="${s.id}" ${owned || locked || !profile.points ? 'disabled' : ''}>
        <b>${s.name}</b> · ${s.description}<br>${owned ? '✓ Active' : locked ? 'Requires ' + parent.name : 'Unlock · 1 point'}</button>`;
    }).join('');
  };
  screens.reef.addEventListener('click', e => {
    const id = e.target.closest('[data-buy]')?.dataset.buy;
    if (id && profile.buy(id)) {
      game.audio.play('challenge');
      refresh();
      screens.reef.querySelector('button:enabled')?.focus();
    }
  });
  ui.refreshReef = name => {
    if (name === 'reef') refresh();
    if (name === 'skins') {
      index = SKINS.findIndex(s => s.id === profile.skin);
      showSkin();
    }
    if (name === 'menu') {
      player.model.setSkin(profile.skin);
      ui.refs.difficulty.textContent = game.settings.hard ? 'Hard · Dodge police bubbles' : 'Normal · Melee only';
      ui.refs.difficulty.setAttribute('aria-pressed', String(!!game.settings.hard));
      ui.refs.pass.textContent = 'Reef Pass · ' + profile.xp + ' XP';
    }
  };
}
