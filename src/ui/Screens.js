// Phases 1, 10, 13: Dialogue UI, Subtitles, Interaction Prompt, Achievements & Statistics Screens.
import { ACHIEVEMENTS, getAchievementProgress } from '../game/Achievements.js';
import { CATALOG } from '../game/Catalog.js';
import { SECRETS, CHRISTMAS_PRESENTS } from '../game/Secrets.js';

const fmtDur = (sec) => {
  const s = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return h > 0 ? `${h}h ${m}m ${r}s` : `${m}m ${String(r).padStart(2, '0')}s`;
};

export function buildExtraScreens(ui, h) {
  const { game: g, screens } = ui;
  const { profile: p } = g;

  // ---------------- Achievements Screen ----------------
  screens.achievements = h(`
    <div class="screen progress" data-testid="screen-achievements">
      <section>
        <header class="page-head">
          <nav>
            <button data-act="achievements" aria-pressed="true">Achievements</button>
            <button data-act="stats" aria-pressed="false">Statistics</button>
          </nav>
          <button data-act="back" data-testid="btn-back">Back</button>
        </header>
        <div class="pass-summary" data-ref="achSummary"></div>
        <div class="ach-grid" data-ref="achGrid"></div>
      </section>
    </div>`);

  // ---------------- Statistics Screen ----------------
  screens.stats = h(`
    <div class="screen progress" data-testid="screen-stats">
      <section>
        <header class="page-head">
          <nav>
            <button data-act="achievements" aria-pressed="false">Achievements</button>
            <button data-act="stats" aria-pressed="true">Statistics</button>
          </nav>
          <button data-act="back" data-testid="btn-back">Back</button>
        </header>
        <div class="stats-board" data-ref="statsBoard"></div>
      </section>
    </div>`);

  // ---------------- HUD Additions: Interaction Prompt, Subtitles, Dialogue Box ----------------
  const hudExtra = h(`
    <div class="hud-story-layer">
      <button type="button" class="interact-prompt" data-ref="interactPrompt" data-act="interact" hidden></button>
      <div class="subtitle-bar" data-ref="subtitleBar" role="status" aria-live="polite" hidden></div>
      <div class="dialogue-box" data-ref="dialogueBox" hidden>
        <div class="dialogue-head">
          <strong data-ref="dialogueSpeaker">The Lost Visitor</strong>
          <span class="dialogue-counter" data-ref="dialogueCounter">1/1</span>
        </div>
        <p class="dialogue-text" data-ref="dialogueText"></p>
        <div class="dialogue-actions">
          <button type="button" data-dlg="next" data-testid="btn-dlg-next">Next [Space]</button>
          <button type="button" data-dlg="skip" data-testid="btn-dlg-skip">Skip</button>
          <button type="button" data-dlg="close" data-testid="btn-dlg-close">Close</button>
        </div>
      </div>
    </div>`);
  screens.hud.append(hudExtra);

  // Dialogue state machine (non-blocking — enemies remain live to prevent exploits!)
  const dlg = {
    open: false,
    speaker: '',
    lines: [],
    index: 0,
    charPos: 0,
    typeTimer: 0,
  };
  ui.dialogue = dlg;

  function renderDialogueLine() {
    const line = dlg.lines[dlg.index] || '';
    const reduced = !!g.settings.reducedMotion;
    if (reduced) dlg.charPos = line.length;
    ui.refs.dialogueSpeaker.textContent = dlg.speaker;
    ui.refs.dialogueCounter.textContent = `${dlg.index + 1} / ${dlg.lines.length}`;
    ui.refs.dialogueText.textContent = line.slice(0, Math.floor(dlg.charPos));
    const nextBtn = screens.hud.querySelector('[data-dlg=next]');
    if (nextBtn) nextBtn.textContent = dlg.index >= dlg.lines.length - 1 ? 'Done [Space]' : 'Next [Space]';
  }

  ui.openDialogue = ({ speaker, lines }) => {
    if (!Array.isArray(lines) || !lines.length) return;
    dlg.open = true;
    dlg.speaker = speaker || 'Visitor';
    dlg.lines = lines;
    dlg.index = 0;
    dlg.charPos = 0;
    ui.refs.dialogueBox.hidden = false;
    ui.root.toggleAttribute('data-dialogue', true);
    renderDialogueLine();
  };

  ui.advanceDialogue = () => {
    if (!dlg.open) return false;
    const line = dlg.lines[dlg.index] || '';
    if (dlg.charPos < line.length) {
      dlg.charPos = line.length;
      renderDialogueLine();
      return true;
    }
    if (dlg.index < dlg.lines.length - 1) {
      dlg.index++;
      dlg.charPos = 0;
      g.audio?.playExtra?.('npc_talk', { rate: 0.92 + Math.random() * 0.16, volume: 0.7 });
      renderDialogueLine();
      return true;
    }
    ui.closeDialogue();
    return true;
  };

  ui.closeDialogue = () => {
    if (!dlg.open) return;
    dlg.open = false;
    ui.refs.dialogueBox.hidden = true;
    ui.root.toggleAttribute('data-dialogue', false);
    g.visitor?.endConversation?.();
  };

  screens.hud.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-dlg]');
    if (!btn) return;
    const act = btn.dataset.dlg;
    if (act === 'next') ui.advanceDialogue();
    else if (act === 'skip' || act === 'close') ui.closeDialogue();
  });

  // Subtitles helper
  let subTimer = null;
  ui.showSubtitle = (text, duration = 3.5) => {
    if (g.settings.subtitles === false) return;
    const bar = ui.refs.subtitleBar;
    if (!bar) return;
    bar.textContent = text;
    bar.hidden = false;
    clearTimeout(subTimer);
    subTimer = setTimeout(() => { bar.hidden = true; }, Math.max(1200, duration * 1000));
  };

  ui.updateDialogue = (dt) => {
    if (!dlg.open) return;
    const line = dlg.lines[dlg.index] || '';
    if (dlg.charPos < line.length) {
      dlg.charPos = Math.min(line.length, dlg.charPos + dt * 44);
      ui.refs.dialogueText.textContent = line.slice(0, Math.floor(dlg.charPos));
    }
  };

  ui.refreshExtraScreens = (name) => {
    if (name === 'achievements') {
      const doneCount = p.achievements.size;
      ui.refs.achSummary.innerHTML = `<strong>${doneCount} / ${ACHIEVEMENTS.length} Unlocked</strong>
        <progress value="${doneCount}" max="${ACHIEVEMENTS.length}"></progress>
        <span>🪙 ${p.coins.toLocaleString()} Coins · Lv ${p.level}</span>`;
      ui.refs.achGrid.innerHTML = ACHIEVEMENTS.map((a) => {
        const pr = getAchievementProgress(a, p);
        const masked = a.hidden && !pr.done;
        const pct = Math.min(100, Math.round((pr.current / Math.max(1, pr.target)) * 100));
        const rewardBits = [];
        if (a.coinReward) rewardBits.push(`🪙 ${a.coinReward}`);
        if (a.xpReward) rewardBits.push(`${a.xpReward} XP`);
        if (a.unlockSkin) rewardBits.push(`Exclusive Skin`);
        return `<article class="ach-card ${pr.done ? 'done' : ''}">
          <div class="ach-icon">${masked ? '❓' : a.icon}</div>
          <div class="ach-info">
            <b>${masked ? 'Hidden Achievement' : a.name}</b>
            <p>${masked ? 'Discover this mystery while exploring the corrupted worlds.' : a.description}</p>
            <div class="ach-meta">
              <span>${pr.done ? '✔ Completed' : `${pr.current} / ${pr.target}`}</span>
              <span class="ach-reward">${rewardBits.join(' · ')}</span>
            </div>
            <div class="ach-bar"><i style="width:${pct}%"></i></div>
          </div>
        </article>`;
      }).join('');
    } else if (name === 'stats') {
      const s = p.stats;
      const maps = [
        ['coral', 'Coral Row'],
        ['dark', 'The Dark'],
        ['frozen', 'The Frozen Night'],
      ];
      ui.refs.statsBoard.innerHTML = `
        <div class="stats-grid">
          <div class="stat-tile"><small>Total Playtime</small><strong>${fmtDur(s.playtime)}</strong></div>
          <div class="stat-tile"><small>Player Level / XP</small><strong>Lv ${p.level} · ${p.xp} XP</strong></div>
          <div class="stat-tile"><small>Matches Played</small><strong>${s.matches}</strong></div>
          <div class="stat-tile"><small>Victories / KOs</small><strong>${s.victories} W · ${s.deaths} KO</strong></div>
          <div class="stat-tile"><small>Longest Survival</small><strong>${fmtDur(s.longestSurvival)}</strong></div>
          <div class="stat-tile"><small>Enemies Defeated</small><strong>${s.defeats.toLocaleString()}</strong></div>
          <div class="stat-tile"><small>Beacons / Waves</small><strong>${s.tasksCompleted} · ${s.wavesCleared}</strong></div>
          <div class="stat-tile"><small>Secrets Discovered</small><strong>${p.secrets.size} / ${SECRETS.length}</strong></div>
          <div class="stat-tile"><small>Christmas Presents</small><strong>${p.presents.size} / ${CHRISTMAS_PRESENTS.length}</strong></div>
          <div class="stat-tile"><small>Achievements</small><strong>${p.achievements.size} / ${ACHIEVEMENTS.length}</strong></div>
          <div class="stat-tile"><small>Coins Earned / Spent</small><strong>🪙 ${s.coinsEarned.toLocaleString()} / ${s.coinsSpent.toLocaleString()}</strong></div>
          <div class="stat-tile"><small>Cosmetics Owned</small><strong>${p.ownsCount()} / ${CATALOG.length}</strong></div>
          <div class="stat-tile"><small>Nightmare Victories</small><strong>${s.nightmareVictories}</strong></div>
          <div class="stat-tile"><small>Secret Endings</small><strong>${s.secretEndings}</strong></div>
        </div>
        <h3 class="map-stats-head">Per-Map Records</h3>
        <table class="map-stats-table">
          <thead><tr><th>Map</th><th>Matches</th><th>Victories</th><th>Enemies KO'd</th><th>Best Wave</th><th>Best Score</th><th>Playtime</th></tr></thead>
          <tbody>
            ${maps.map(([id, label]) => {
              const m = s.perMap[id];
              return `<tr><td><b>${label}</b></td><td>${m.matches}</td><td>${m.victories}</td><td>${m.defeats}</td><td>${m.bestWave}</td><td>${m.bestScore.toLocaleString()}</td><td>${fmtDur(m.playtime)}</td></tr>`;
            }).join('')}
          </tbody>
        </table>`;
    }
  };
}
