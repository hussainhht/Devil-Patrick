// Pure gameplay rules: score, combo multiplier, heat (wanted level), devil meter, challenges.
// No DOM / three.js dependencies so it is unit-testable in Node.

export const SCORE = Object.freeze({ citizen: 100, tough: 250, police: 300, tank: 400, flanker: 325, elite: 650 });
export const EXTRA_SCORE = Object.freeze({
  frost_brute: 450,
  jingle_stalker: 350,
  haunted_snowman: 320,
  gift_mimic: 375,
  frost_regent: 900,
});
export const CHALLENGE_BONUS = 500;
export const MAX_MULT = 5;
export const COMBO_TIMEOUT = 3.0;
export const HEAT_DECAY_DELAY = 15;   // seconds without violence before heat drops one level
export const DEVIL_DURATION = 12;
export const MAX_HEAT = 5;

export const CHALLENGES = Object.freeze([
  { id: 'defeat5', text: 'Defeat 5 fish' },
  { id: 'combo3', text: 'Land a 3-hit combo finisher' },
  { id: 'slam3', text: 'Belly-slam 3 fish at once' },
  { id: 'heat3', text: 'Reach Heat level 3' },
  { id: 'police', text: 'Defeat a police fish' },
  { id: 'devil', text: 'Activate Devil Mode' },
  { id: 'defeat30', text: 'Defeat 30 fish' },
]);

export class GameRules {
  constructor(emit = () => {}) {
    this.emit = emit;
    this.reset();
  }

  reset() {
    this.score = 0;
    this.defeats = { citizen: 0, tough: 0, police: 0, total: 0 };
    this.hits = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.multiplier = 1;
    this.bestMultiplier = 1;
    this.heat = 0;
    this.sinceViolence = 999;
    this.devilMeter = 0;
    this.meterGain = 1; // tripled by the Feeding Frenzy twist
    this.devilActive = false;
    this.devilTimer = 0;
    this.devilCount = 0;
    this.time = 0;
    this.challenges = CHALLENGES.map((c) => ({ ...c, done: false }));
  }

  get heatLevel() { return Math.max(0, Math.min(MAX_HEAT, Math.floor(this.heat))); }

  update(dt) {
    this.time += dt;
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) { this.combo = 0; this._setMult(1); }
    }
    this.sinceViolence += dt;
    if (this.heat > 0 && this.sinceViolence > HEAT_DECAY_DELAY) {
      const before = this.heatLevel;
      this.heat = Math.max(0, Math.floor(this.heat) - 1e-9); // drop exactly one level
      if (this.heat < 1e-6) this.heat = 0;
      this.sinceViolence = HEAT_DECAY_DELAY - 5; // next level drops 5 s later
      if (this.heatLevel !== before) this.emit('heat', { level: this.heatLevel, rising: false });
    }
    if (this.devilActive) {
      this.devilTimer -= dt;
      this.devilMeter = Math.max(0, (this.devilTimer / DEVIL_DURATION) * 100);
      if (this.devilTimer <= 0) { this.devilActive = false; this.devilMeter = 0; this.emit('devil', { active: false }); }
    }
  }

  _setMult(m) {
    if (m !== this.multiplier) { this.multiplier = m; this.bestMultiplier = Math.max(this.bestMultiplier, m); this.emit('multiplier', { multiplier: m }); }
  }

  _addHeat(x) {
    const before = this.heatLevel;
    this.heat = Math.min(MAX_HEAT + 0.99, this.heat + x);
    this.sinceViolence = 0;
    if (this.heatLevel !== before) {
      this.emit('heat', { level: this.heatLevel, rising: true });
      if (this.heatLevel >= 3) this.complete('heat3');
    }
  }

  /** A successful hit on an NPC. */
  onHit({ damage = 10, finisher = false } = {}) {
    this.hits++;
    this.combo++;
    this.comboTimer = COMBO_TIMEOUT;
    this._setMult(Math.min(MAX_MULT, 1 + Math.floor(this.combo / 3)));
    if (!this.devilActive) this.devilMeter = Math.min(100, this.devilMeter + (5 + damage * 0.25) * this.meterGain);
    this._addHeat(0.1);
    if (finisher) this.complete('combo3');
    this.emit('combo', { combo: this.combo, multiplier: this.multiplier });
  }

  /** An NPC was defeated. Returns points awarded. */
  onDefeat(type = 'citizen') {
    const base = SCORE[type] ?? EXTRA_SCORE[type] ?? SCORE.citizen;
    const pts = base * this.multiplier;
    this.score += pts;
    if (!(type in this.defeats)) this.defeats[type] = 0;
    this.defeats[type]++;
    this.defeats.total++;
    if (!this.devilActive) this.devilMeter = Math.min(100, this.devilMeter + 10);
    this._addHeat(type === 'police' ? 0.8 : type === 'tough' ? 0.55 : 0.4);
    if (this.defeats.total >= 5) this.complete('defeat5');
    if (this.defeats.total >= 30) this.complete('defeat30');
    if (type === 'police') this.complete('police');
    this.emit('score', { score: this.score, points: pts, type });
    return pts;
  }

  onSlam(hitCount) { if (hitCount >= 3) this.complete('slam3'); }

  get devilReady() { return !this.devilActive && this.devilMeter >= 100; }

  tryActivateDevil() {
    if (!this.devilReady) return false;
    this.devilActive = true; this.devilTimer = DEVIL_DURATION; this.devilCount++;
    this.complete('devil');
    this.emit('devil', { active: true });
    return true;
  }

  complete(id) {
    const c = this.challenges.find((x) => x.id === id);
    if (!c || c.done) return false;
    c.done = true;
    this.score += CHALLENGE_BONUS;
    this.emit('challenge', { id, text: c.text, bonus: CHALLENGE_BONUS, completed: this.challenges.filter((x) => x.done).length, total: this.challenges.length });
    return true;
  }

  summary() {
    return {
      score: this.score, defeats: { ...this.defeats }, time: this.time, bestMultiplier: this.bestMultiplier,
      challenges: this.challenges.filter((c) => c.done).length, challengesTotal: this.challenges.length, hits: this.hits, devilCount: this.devilCount,
    };
  }
}
