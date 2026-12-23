// Tide twists: some Infinite waves bend one rule. Pure schedule plus a small apply / restore controller.
export const TWISTS = Object.freeze([
  { id: 'moon', icon: '🌙', name: 'LOW GRAVITY', text: 'Jump higher, slam harder, launch everyone', color: '#b9c8ff' },
  { id: 'gold', icon: '🪙', name: 'GOLD RUSH', text: 'Every KO bursts into Shell Coins', color: '#ffd84a' },
  { id: 'abyss', icon: '🌑', name: 'BLACKOUT', text: 'The lights are gone. Watch for the glow', color: '#8f7dff' },
  { id: 'frenzy', icon: '🔥', name: 'FEEDING FRENZY', text: 'Faster fish, triple Devil Meter', color: '#ff6a4d' },
].map(Object.freeze));

/** Waves 2, 4, 7, 9, 12, 14... carry a twist. Captain waves (every fifth) never do. */
export function twistFor(wave) {
  const slot = wave % 5;
  if (slot !== 2 && slot !== 4) return null;
  return TWISTS[(Math.floor(wave / 5) * 2 + (slot === 4 ? 1 : 0)) % TWISTS.length];
}

export class TwistController {
  constructor(game) { this.g = game; this.active = null; this.saved = null; }

  begin(wave) {
    this.end();
    const g = this.g, t = twistFor(wave);
    if (!t) return null;
    this.active = t;
    if (t.id === 'moon') g.gravity = 0.42;
    if (t.id === 'frenzy') g.rules.meterGain = 3;
    if (t.id === 'frenzy') for (const n of g.director.enemies) n.runSpeed *= 1.22;
    if (t.id === 'abyss') {
      g.randomEvents?.suspend(60); // its fog and sun edits must not overlap ours
      const { sun, hemi } = g.world, fog = g.scene.fog;
      this.saved = { sun: sun.intensity, hemi: hemi.intensity, near: fog.near, far: fog.far, color: fog.color.getHex() };
      sun.intensity *= 0.12; hemi.intensity *= 0.2; fog.near = 7; fog.far = 34; fog.color.multiplyScalar(0.07);
      g.world.sky.material.uniforms.uDim.value = 0.07;
    }
    g.ui?.toast(`${t.icon} ${t.name}`, t.text, t.color);
    return t;
  }

  onKill(npc) {
    if (this.active?.id !== 'gold') return;
    const g = this.g, coins = g.awardCoins(4, { silent: false });
    if (!coins) return;
    const at = { x: npc.pos.x, y: npc.pos.y + 1.4, z: npc.pos.z };
    g.fx.sparks(at, 22, 0xffd23f); g.fx.number('+' + coins, at, '#ffd84a', 1.3);
  }

  end() {
    const g = this.g, s = this.saved;
    g.gravity = 1; if (g.rules) g.rules.meterGain = 1;
    this.active = null; this.saved = null;
    if (!s) return;
    g.world.sky.material.uniforms.uDim.value = 1;
    g.world.sun.intensity = s.sun; g.world.hemi.intensity = s.hemi;
    g.scene.fog.near = s.near; g.scene.fog.far = s.far; g.scene.fog.color.setHex(s.color);
  }
}
