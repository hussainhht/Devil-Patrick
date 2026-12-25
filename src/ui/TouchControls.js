import './touch.css';

const icons = {
  dash: '<path d="m4 5 7 7-7 7m9-14 7 7-7 7"/>',
  dodge: '<path d="M20 17C18 4 7 4 4 12m0-7v7h7"/>',
  attack: '<path d="M4 12a2 2 0 0 1 4 0V9a2 2 0 0 1 4 0V7a2 2 0 0 1 4 0v2a2 2 0 0 1 4 0v5l-3 5H8l-4-4z"/><path d="M8 12v2m4-5v4m4-4v4"/>',
  jump: '<path d="M12 18V5m-5 5 5-5 5 5M6 21h12"/>',
  spin: '<path d="M20 9a8 8 0 1 0 0 6M20 4v5h-5"/><circle cx="12" cy="12" r="1"/>',
  slam: '<path d="M12 3v11m-5-5 5 5 5-5m-13 9 4-1m12 1-4-1m-8 4 2-3m6 3-2-3"/>',
  devil: '<path d="M4 4c2 4 4 4 4 4a9 9 0 0 1 8 0s2 0 4-4v7a8 8 0 1 1-16 0zM8 13l2 1m6-1-2 1m-4 3h4"/>',
  sprint: '<path d="m12 5 6 7-6 7M5 5l6 7-6 7"/>',
  pause: '<path d="M9 5v14m6-14v14" stroke-width="3"/>',
};

function button(action, label, caption = label) {
  return `<button type="button" class="touch-button touch-${action}" data-touch-action="${action}" aria-label="${label}"${action === 'sprint' ? ' aria-pressed="false"' : ''}>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[action]}</svg>
    ${caption ? `<span>${caption}</span>` : ''}</button>`;
}

export class TouchControls {
  constructor(hud, game) {
    this.state = game.input.touch;
    this.pointers = new Map();
    this.element = document.createElement('div');
    this.element.className = 'touch-controls';
    this.element.hidden = true;
    this.element.innerHTML = `
      <div class="touch-movement">
        <div class="mobility">${button('sprint', 'Sprint')}${button('dash', 'Dash')}${button('dodge', 'Dodge')}</div>
        <div class="touch-stick" role="img" aria-label="Movement joystick"><div class="touch-knob"></div></div>
      </div>
      <div class="touch-combat">
        ${button('devil', 'Devil Mode', 'Devil')}
        ${button('spin', 'Star Spin', 'Spin')}
        ${button('slam', 'Belly Slam', 'Slam')}
        ${button('jump', 'Jump')}
        ${button('attack', 'Attack')}
      </div>
      ${button('pause', 'Pause', '')}`;
    hud.append(this.element);
    this.stick = this.element.querySelector('.touch-stick');
    this.sprint = this.element.querySelector('.touch-sprint');
    this.devil = this.element.querySelector('.touch-devil');

    this.bind(this.stick, 'move');
    this.bind(game.canvas, 'look');
    for (const el of this.element.querySelectorAll('button')) {
      const action = el.dataset.touchAction;
      if (action !== 'pause' && action !== 'sprint') this.bind(el, action);
      el.addEventListener('click', (e) => {
        if (this.element.hidden) return;
        if (action === 'pause') game.pause();
        else if (action === 'sprint') this.setSprint(!this.state.run);
        else if (e.detail === 0) this.state.pressed.add(action);
      });
    }
    this.element.addEventListener('contextmenu', (e) => e.preventDefault());
    game.input.onInterrupt = () => this.reset();
    matchMedia('(orientation: portrait)').addEventListener('change', () => this.reset());
  }

  show(active) {
    if (!active) this.reset();
    this.element.hidden = !active;
  }

  bind(el, action) {
    el.addEventListener('pointerdown', (e) => {
      if (this.element.hidden || e.pointerType === 'mouse' || el.disabled || el.dataset.active) return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      el.dataset.active = 'true';
      this.pointers.set(e.pointerId, { el, action, x: e.clientX, y: e.clientY });
      if (action === 'move') this.move(e);
      else if (action !== 'look') this.state.pressed.add(action);
    });
    el.addEventListener('pointermove', (e) => {
      const p = this.pointers.get(e.pointerId);
      if (p?.el !== el) return;
      if (action === 'move') this.move(e);
      if (action === 'look') {
        this.state.dx += (e.clientX - p.x) * 2.4;
        this.state.dy += (e.clientY - p.y) * 2.4;
        p.x = e.clientX; p.y = e.clientY;
      }
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      el.addEventListener(type, (e) => this.release(e.pointerId, type !== 'pointerup'));
    }
  }

  move(e) {
    const rect = this.stick.getBoundingClientRect();
    const radius = Math.max(1, rect.width * 0.32);
    const x = e.clientX - rect.left - rect.width / 2;
    const y = e.clientY - rect.top - rect.height / 2;
    const distance = Math.hypot(x, y);
    const limit = Math.max(1, distance / radius);
    const strength = Math.min(1, Math.max(0, (distance / radius - 0.12) / 0.88));
    this.state.right = x / (distance || 1) * strength;
    this.state.forward = -y / (distance || 1) * strength;
    this.positionKnob(x / limit, y / limit);
  }

  positionKnob(x, y) {
    this.stick.style.setProperty('--stick-x', `${x}px`);
    this.stick.style.setProperty('--stick-y', `${y}px`);
  }

  release(id, cancelled) {
    const p = this.pointers.get(id);
    if (!p) return;
    this.pointers.delete(id);
    delete p.el.dataset.active;
    if (p.el.hasPointerCapture(id)) p.el.releasePointerCapture(id);
    if (p.action === 'move') {
      this.state.forward = 0; this.state.right = 0;
      this.positionKnob(0, 0);
    } else if (cancelled && p.action === 'look') {
      this.state.dx = 0; this.state.dy = 0;
    } else if (cancelled) this.state.pressed.delete(p.action);
  }

  /** Disable a button. A disabled button never sees its pointerup, so let go of any finger on it first. */
  setDisabled(el, disabled) {
    if (disabled) for (const [id, p] of this.pointers) if (p.el === el) this.release(id, false);
    el.disabled = disabled;
  }

  setSprint(active) {
    this.state.run = active;
    this.sprint.setAttribute('aria-pressed', String(active));
  }

  reset() {
    for (const id of this.pointers.keys()) this.release(id, true);
    this.state.pressed.clear();
    this.state.dx = 0; this.state.dy = 0;
    this.setSprint(false);
  }
}
