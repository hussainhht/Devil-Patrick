import { DARK_XP } from '../game/Profile.js';

const options = {
  mode: [['mission','Mission Mode'],['infinite','Infinite Play']],
  map: [['coral','Coral Row'],['dark','The Dark']],
  time: [['morning','Morning'],['afternoon','Afternoon'],['dusk','Dusk'],['night','Night']],
  hard: [['false','Normal'],['true','Hard']],
};
const labels = {mode:'Mode',map:'Map',time:'Light',hard:'Difficulty'};
export function buildMenu(ui,h) {
  const {screens,game:g} = ui;
  screens.menu = h(`<div class="screen menu">
    <main class="dock">
      <div class="eyebrow"><span class="spark">✦</span> UNDERWATER ARCADE</div>
      <h1 data-testid="title">Devil <span>Patrick</span></h1>
      <button class="primary" data-act="play" data-testid="btn-play">Play <span>➜</span></button>
      <div class="shortcuts">
        <button data-act="skins">Skins</button>
        <button data-act="reef">Progression</button>
        <button data-act="settings" data-testid="btn-settings">Settings</button>
      </div>
      <div class="meta"><button data-act="controls" data-testid="btn-controls">Controls</button>
        <button data-act="credits" data-testid="btn-credits">Credits</button>
        <span data-ref="pass"></span></div>
      <div data-ref="best"></div>
    </main>
    <div class="rating">Cartoon violence &amp; blood · M to mute</div>
  </div>`);
  screens.setup = h(`<div class="screen setup">
    <section class="dock">
      <div class="page-head"><h2>Play</h2><button data-act="back">Back</button></div>
      ${Object.entries(options).map(([key, entries]) => `<fieldset><legend>${labels[key]}</legend><div>
        ${entries.map(([value,label]) => `<button data-choice="${key}" data-value="${value}">${label}</button>`).join('')}
      </div></fieldset>`).join('')}
      <div class="brief" data-ref="brief" aria-live="polite"></div>
      <button class="primary" data-act="start" data-ref="start">Start</button>
    </section>
  </div>`);
  const refresh = () => {
    const {mode,map,time,hard} = ui.plan;
    const locked = map === 'dark' && !g.profile.dark;
    const setup = screens.setup;
    for (const b of setup.querySelectorAll('[data-choice]')) {
      b.setAttribute('aria-pressed',String(String(ui.plan[b.dataset.choice]) === b.dataset.value));
    }
    setup.querySelector('[data-value=dark]').textContent = 'The Dark' + (g.profile.dark ? '' : ' · ' + DARK_XP + ' XP');
    ui.refs.start.disabled = locked;
    ui.refs.start.textContent = locked ? 'Preview only' : mode === 'mission' ? 'Start mission' : 'Start waves';
    ui.refs.brief.textContent = locked ?
      `The Dark unlocks at ${DARK_XP} XP · ${DARK_XP-g.profile.xp} to go. Reach a beacon or clear wave 1.` :
      (mode === 'mission' ? 'Light three beacons, then face the Tide Regent.' :
        'Survive rotating raids. Best cleared wave · ' + g.profile.best(map,hard) + '.') +
      (hard ? ' Hard adds tougher foes and fast patrol bubbles.' : ' Dodge attacks and collect healing pearls.');
    if (g.world.map !== map || g.world.time !== time) {
      g.world.configure(map,time);
    }
  };
  ui.openSetup = () => { ui.plan = {...g.settings}; refresh(); };
  screens.setup.addEventListener('click', e => {
    const b = e.target.closest('[data-choice]');
    if (!b) return;
    const {choice,value} = b.dataset;
    ui.plan[choice] = choice === 'hard' ? value === 'true' : value;
    if (choice === 'map') ui.plan.time = value === 'dark' ? 'night' : 'afternoon';
    g.audio.play('ui_click');
    refresh();
  });
}
