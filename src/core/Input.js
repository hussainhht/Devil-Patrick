// Keyboard / mouse / pointer-lock input. Tests can inject state through setVirtual().
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();   // keys pressed this frame (edge)
    this.mouseButtons = new Set();
    this.mousePressed = new Set();
    this.mouseDX = 0; this.mouseDY = 0; this.wheel = 0;
    this.locked = false;
    this.enabled = true;
    this.virtual = null; // { forward, right, run, jump, attack, spin, slam, devil }

    this._onKeyDown = (e) => {
      if (e.repeat) return;
      this.keys.add(e.code); this.pressed.add(e.code);
      // Keep Tab / Space / arrows for keyboard navigation of menus; only swallow them during play
      // (pointer locked) or when focus is not on a form control (AC-02 condition 2).
      const t = e.target;
      const onControl = t && t !== document.body && /^(BUTTON|INPUT|SELECT|TEXTAREA|A)$/.test(t.tagName || '');
      if (this.locked ? ['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.code)
        : (!onControl && ['Space', 'ArrowUp', 'ArrowDown'].includes(e.code))) e.preventDefault();
    };
    this._onKeyUp = (e) => this.keys.delete(e.code);
    this._onMouseDown = (e) => {
      if (!this.locked) return;
      this.mouseButtons.add(e.button); this.mousePressed.add(e.button);
    };
    this._onMouseUp = (e) => this.mouseButtons.delete(e.button);
    this._onMouseMove = (e) => {
      if (!this.locked) return;
      // Guard against the large spurious jumps some browsers emit right after locking.
      if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
      this.mouseDX += e.movementX; this.mouseDY += e.movementY;
    };
    this._onWheel = (e) => { this.wheel += Math.sign(e.deltaY); };
    this._onLockChange = () => {
      this.locked = document.pointerLockElement === this.canvas;
      if (!this.locked) { this.mouseButtons.clear(); }
      this.onLockChange?.(this.locked);
    };
    this._onBlur = () => { this.keys.clear(); this.mouseButtons.clear(); };
    this._onContext = (e) => e.preventDefault();

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    window.addEventListener('mousemove', this._onMouseMove);
    window.addEventListener('wheel', this._onWheel, { passive: true });
    window.addEventListener('blur', this._onBlur);
    document.addEventListener('pointerlockchange', this._onLockChange);
    canvas.addEventListener('contextmenu', this._onContext);
  }

  requestLock() {
    if (this.locked) return;
    try {
      const p = this.canvas.requestPointerLock?.({ unadjustedMovement: true });
      // Older Chrome rejects the unadjustedMovement option; retry without it. Both calls return
      // promises in current browsers, so the retry's rejection is caught too (BUG-105).
      if (p && p.catch) p.catch(() => { try { this.canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* ignore */ } });
    } catch { /* pointer lock unavailable (e.g. headless) */ }
  }
  exitLock() { if (document.pointerLockElement) document.exitPointerLock(); }

  down(code) { return this.keys.has(code); }
  hit(code) { return this.pressed.has(code); }

  /** Logical actions, merged from keyboard/mouse and the virtual (test) input. */
  get state() {
    const v = this.virtual || {};
    const f = (this.down('KeyW') || this.down('ArrowUp') ? 1 : 0) - (this.down('KeyS') || this.down('ArrowDown') ? 1 : 0);
    const r = (this.down('KeyD') || this.down('ArrowRight') ? 1 : 0) - (this.down('KeyA') || this.down('ArrowLeft') ? 1 : 0);
    return {
      forward: v.forward ?? f,
      right: v.right ?? r,
      run: v.run ?? (this.down('ShiftLeft') || this.down('ShiftRight')),
      jump: !!v.jump || this.hit('Space'),
      attack: !!v.attack || this.mousePressed.has(0),
      spin: !!v.spin || this.mousePressed.has(2) || this.hit('KeyE'),
      slam: !!v.slam || this.hit('KeyF'),
      devil: !!v.devil || this.hit('KeyQ'),
    };
  }

  /** Called at the end of each frame. */
  endFrame() {
    this.pressed.clear(); this.mousePressed.clear();
    this.mouseDX = 0; this.mouseDY = 0; this.wheel = 0;
    if (this.virtual) { this.virtual.jump = false; this.virtual.attack = false; this.virtual.spin = false; this.virtual.slam = false; this.virtual.devil = false; }
  }

  setVirtual(v) { this.virtual = v ? { ...(this.virtual || {}), ...v } : null; }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('mousedown', this._onMouseDown);
    window.removeEventListener('mouseup', this._onMouseUp);
    window.removeEventListener('mousemove', this._onMouseMove);
    window.removeEventListener('wheel', this._onWheel);
    window.removeEventListener('blur', this._onBlur);
    document.removeEventListener('pointerlockchange', this._onLockChange);
    this.canvas.removeEventListener('contextmenu', this._onContext);
  }
}
