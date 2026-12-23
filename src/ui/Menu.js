import { DARK_XP } from '../game/Profile.js';
import { getDifficultyConfig, normalizeDifficulty } from '../game/Difficulty.js';

const options = {
  mode: [['mission', 'Mission Mode'], ['infinite', 'Infinite Play']],
  map: [['coral', 'Coral Row'], ['dark', 'The Dark'], ['frozen', 'The Frozen Night']],
  time: [['morning', 'Morning'], ['afternoon', 'Afternoon'], ['dusk', 'Dusk'], ['night', 'Night']],
  // Keep data-value="false" (Normal) and data-value="true" (Hard) for 100% E2E compatibility!
  difficulty: [['easy', 'Easy'], ['false', 'Normal'], ['true', 'Hard'], ['nightmare', 'Nightmare']],
};
const labels = { mode: 'Mode', map: 'Map', time: 'Light', difficulty: 'Difficulty' };

function choiceToDifficulty(val) {
  if (val === 'false') return 'normal';
  if (val === 'true') return 'hard';
  return normalizeDifficulty(val);
}

function difficultyToChoice(diff) {
  const d = normalizeDifficulty(diff);
  if (d === 'normal') return 'false';
  if (d === 'hard') return 'true';
  return d;
}

export function buildMenu(ui, h) {
  const { screens, game: g } = ui;
  screens.menu = h(`<div class="screen menu">
    <main class="dock">
      <div class="eyebrow"><span class="spark">✦</span> THE CHRISTMAS NIGHTMARE · EVOLUTION</div>
      <h1 data-testid="title">Devil <span>Patrick</span></h1>
      <div class="menu-currencies">
        <span class="coin-pill" data-ref="menuCoins" data-testid="menu-coins">🪙 0 Coins</span>
        <span class="level-pill" data-ref="menuLevel">Lv 1</span>
      </div>
      <button class="primary" data-act="play" data-testid="btn-play">Play <span>➜</span></button>
      <div class="shortcuts-row">
        <button class="shop-btn" data-act="shop" data-testid="btn-shop">🛍️ Item Shop</button>
        <button data-act="inventory" data-testid="btn-inventory">Inventory</button>
        <button data-act="skins" data-testid="btn-skins">Quick Skins</button>
        <button data-act="reef" data-testid="btn-reef">Progression</button>
        <button data-act="achievements" data-testid="btn-achievements">Achievements</button>
        <button data-act="stats" data-testid="btn-stats">Statistics</button>
      </div>
      <div class="meta">
        <button data-act="settings" data-testid="btn-settings">Settings</button>
        <button data-act="controls" data-testid="btn-controls">Controls</button>
        <button data-act="credits" data-testid="btn-credits">Credits</button>
        <span data-ref="pass"></span>
      </div>
      <div data-ref="best"></div>
    </main>
    <div class="rating">Cartoon violence &amp; blood · M to mute</div>
  </div>`);

  screens.setup = h(`<div class="screen setup">
    <section class="dock">
      <div class="page-head"><h2>Play</h2><button data-act="back">Back</button></div>
      ${Object.entries(options).map(([key, entries]) => `<fieldset><legend>${labels[key]}</legend><div>
        ${entries.map(([value, label]) => `<button data-choice="${key}" data-value="${value}">${label}</button>`).join('')}
      </div></fieldset>`).join('')}
      <div class="brief" data-ref="brief" aria-live="polite"></div>
      <button class="primary" data-act="start" data-ref="start">Start</button>
    </section>
  </div>`);

  const refresh = () => {
    const { mode, map, time, difficulty } = ui.plan;
    const diffCfg = getDifficultyConfig(difficulty);
    const hardFlag = diffCfg.hardFlag;
    ui.plan.hard = hardFlag;
    const locked = map === 'dark' && !g.profile.dark;
    const setup = screens.setup;
    for (const b of setup.querySelectorAll('[data-choice]')) {
      const k = b.dataset.choice;
      const cur = k === 'difficulty' ? difficultyToChoice(difficulty) : String(ui.plan[k]);
      b.setAttribute('aria-pressed', String(cur === b.dataset.value));
    }
    setup.querySelector('[data-value=dark]').textContent = 'The Dark' + (g.profile.dark ? '' : ' · ' + DARK_XP + ' XP');
    setup.querySelector('[data-value=frozen]').textContent = 'The Frozen Night ❄';
    ui.refs.start.disabled = locked;
    ui.refs.start.textContent = locked ? 'Preview only' : mode === 'mission' ? 'Start mission' : 'Start waves';

    const bestWave = g.profile.best(map, diffCfg.id);
    const mapDesc = map === 'frozen'
      ? (mode === 'mission' ? 'Restore 3 festive beacons across the haunted snow town, then face the Frost Regent.' : `Survive winter monster raids. Best wave (${diffCfg.label}) · ${bestWave}.`)
      : (mode === 'mission' ? 'Light three beacons, then face the Tide Regent.' : `Survive rotating raids. Best cleared wave · ${bestWave}.`);

    ui.refs.brief.classList.toggle('nightmare-warn', diffCfg.id === 'nightmare');
    ui.refs.brief.textContent = locked
      ? `The Dark unlocks at ${DARK_XP} XP · ${DARK_XP - g.profile.xp} to go. Reach a beacon or clear wave 1.`
      : `${mapDesc} ${diffCfg.warning || diffCfg.shortDesc}`;

    if (g.world.map !== map || g.world.time !== time) {
      g.world.configure(map, time, diffCfg.id);
      g.visitor?.syncMap?.();
      g.secrets?.syncMap?.();
    }
  };

  ui.openSetup = () => {
    ui.plan = {
      ...g.settings,
      difficulty: normalizeDifficulty(g.settings.difficulty, !!g.settings.hard),
    };
    refresh();
  };

  screens.setup.addEventListener('click', (e) => {
    const b = e.target.closest('[data-choice]');
    if (!b) return;
    const { choice, value } = b.dataset;
    if (choice === 'difficulty') {
      ui.plan.difficulty = choiceToDifficulty(value);
      ui.plan.hard = getDifficultyConfig(ui.plan.difficulty).hardFlag;
    } else {
      ui.plan[choice] = value;
    }
    if (choice === 'map') {
      ui.plan.time = (value === 'dark' || value === 'frozen') ? 'night' : 'afternoon';
    }
    g.audio.play('ui_click');
    refresh();
  });
}
