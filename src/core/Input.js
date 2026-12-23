// Keyboard, mouse and touch feed the same gameplay actions. Virtual input is for tests.
const desktopKeys = /^(Key[WASDEFQJLKRCTV]|Arrow(Up|Down|Left|Right)|Space|Shift(Left|Right))$/;

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();   // keys pressed this frame (edge)
    this.mouseButtons = new Set();
    this.mousePressed = new Set();
    this.mouseDX = 0; this.mouseDY = 0; this.wheel = 0;
    this.locked = false;
    this.touchDevice = (navigator.maxTouchPoints > 0 || matchMedia('(any-pointer: coarse)').matches)
      && (matchMedia('(pointer: coarse)').matches || !matchMedia('(any-pointer: fine)').matches);
    this.lastMethod = this.touchDevice ? 'touch' : 'desktop';
    this.preference = 'auto';
    this.touch = { forward: 0, right: 0, run: false, dx: 0, dy: 0, pressed: new Set() };
    this.virtual = null; // { forward, right, run, jump, attack, spin, slam, devil }

    this._onKeyDown = (e) => {
      if (e.repeat) return;
      this.keys.add(e.code); this.pressed.add(e.code);
      // Keep Tab / Space / arrows for keyboard navigation of menus; only swallow them during play
      // (pointer locked) or when focus is not on a form control (AC-02 condition 2).
      const t = e.target;
      const onControl = t && t !== document.body && /^(BUTTON|INPUT|SELECT|TEXTAREA|A)$/.test(t.tagName || '');
      if (!onControl && desktopKeys.test(e.code)) this.use('desktop');
      if (this.locked ? ['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.code)
        : (!onControl && ['Space', 'ArrowUp', 'ArrowDown'].includes(e.code))) e.preventDefault();
    };
    this._onKeyUp = (e) => this.keys.delete(e.code);
    this._onPointerDown = (e) => {
      if (e.pointerType) this.use(e.pointerType === 'mouse' ? 'desktop' : 'touch');
    };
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
      if (!this.locked) { this.mouseButtons.clear(); this.mousePressed.clear(); }
      this.onLockChange?.(this.locked);
    };
    this._onBlur = () => this.clear();
    this._onVisibility = () => { if (document.hidden) this.clear(); };
    this._onContext = (e) => e.preventDefault();

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('pointerdown', this._onPointerDown, true);
    window.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    window.addEventListener('mousemove', this._onMouseMove);
    window.addEventListener('wheel', this._onWheel, { passive: true });
    window.addEventListener('blur', this._onBlur);
    window.addEventListener('pagehide', this._onBlur);
    document.addEventListener('visibilitychange', this._onVisibility);
    document.addEventListener('pointerlockchange', this._onLockChange);
    canvas.addEventListener('contextmenu', this._onContext);
  }

  get usingTouch() { return (this.preference === 'auto' ? this.lastMethod : this.preference) === 'touch'; }

  use(method) {
    const wasTouch = this.usingTouch;
    this.lastMethod = method;
    if (wasTouch !== this.usingTouch) this.onMethodChange?.();
  }

  setPreference(preference) {
    const wasTouch = this.usingTouch;
    this.preference = preference;
    if (wasTouch !== this.usingTouch) this.onMethodChange?.();
  }

  clear() {
    this.keys.clear(); this.mouseButtons.clear();
    this.endFrame();
    this.onInterrupt?.();
  }

  requestLock() {
    if (this.locked || this.usingTouch) return;
    try {
      const p = this.canvas.requestPointerLock?.({ unadjustedMovement: true });
      // Older Chrome rejects the unadjustedMovement option; retry without it. Both calls return
      // promises in current browsers, so the retry's rejection is caught too (BUG-105).
      if (p && p.catch) p.catch(() => {
        if (this.usingTouch || !this.canLock?.()) return;
        try { this.canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* ignore */ }
      });
    } catch { /* pointer lock unavailable (e.g. headless) */ }
  }
  exitLock() { if (document.pointerLockElement) document.exitPointerLock(); }

  down(code) { return this.keys.has(code); }
  hit(code) { return this.pressed.has(code); }
  get lookX() { return this.mouseDX + this.touch.dx; }
  get lookY() { return this.mouseDY + this.touch.dy; }

  /** Logical actions, merged from keyboard/mouse and the virtual (test) input. */
  get state() {
    const v = this.virtual || {};
    const t = this.touch;
    const f = (this.down('KeyW') || this.down('ArrowUp') ? 1 : 0) - (this.down('KeyS') || this.down('ArrowDown') ? 1 : 0);
    const r = (this.down('KeyD') || this.down('ArrowRight') ? 1 : 0) - (this.down('KeyA') || this.down('ArrowLeft') ? 1 : 0);
    return {
      forward: v.forward ?? (t.forward || f),
      right: v.right ?? (t.right || r),
      run: v.run ?? (t.run || this.down('ShiftLeft') || this.down('ShiftRight')),
      dash: t.pressed.has('dash') || this.hit('KeyC'),
      dodge: t.pressed.has('dodge') || this.hit('KeyR'),
      jump: !!v.jump || t.pressed.has('jump') || this.hit('Space'),
      attack: !!v.attack || t.pressed.has('attack') || this.mousePressed.has(0) || this.hit('KeyJ'),
      spin: !!v.spin || t.pressed.has('spin') || this.mousePressed.has(2) || this.hit('KeyE'),
      slam: !!v.slam || t.pressed.has('slam') || this.hit('KeyF'),
      devil: !!v.devil || t.pressed.has('devil') || this.hit('KeyQ'),
      interact: !!v.interact || t.pressed.has('interact') || this.hit('KeyT') || this.hit('KeyV'),
    };
  }

  /** Called at the end of each frame. */
  endFrame() {
    this.pressed.clear(); this.mousePressed.clear();
    this.mouseDX = 0; this.mouseDY = 0; this.wheel = 0;
    this.touch.dx = 0; this.touch.dy = 0; this.touch.pressed.clear();
    if (this.virtual) { this.virtual.jump = false; this.virtual.attack = false; this.virtual.spin = false; this.virtual.slam = false; this.virtual.devil = false; this.virtual.interact = false; }
  }

  setVirtual(v) { this.virtual = v ? { ...(this.virtual || {}), ...v } : null; }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('pointerdown', this._onPointerDown, true);
    window.removeEventListener('mousedown', this._onMouseDown);
    window.removeEventListener('mouseup', this._onMouseUp);
    window.removeEventListener('mousemove', this._onMouseMove);
    window.removeEventListener('wheel', this._onWheel);
    window.removeEventListener('blur', this._onBlur);
    window.removeEventListener('pagehide', this._onBlur);
    document.removeEventListener('visibilitychange', this._onVisibility);
    document.removeEventListener('pointerlockchange', this._onLockChange);
    this.canvas.removeEventListener('contextmenu', this._onContext);
  }
}
