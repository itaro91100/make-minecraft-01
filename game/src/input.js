// Keyboard, mouse and pointer-lock input, collapsing held keys into movement axes and
// accumulating mouse look for one frame at a time.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressedKeys = new Set();
    this.buttons = new Set();
    this.pressedButtons = new Set();
    this.look = { x: 0, y: 0 };
    this.wheel = 0;
    this.locked = false;
    this.sensitivity = 1;

    window.addEventListener('keydown', (event) => {
      if (['Tab', 'Space', 'ArrowUp', 'ArrowDown'].includes(event.code)) event.preventDefault();
      if (!this.keys.has(event.code)) this.pressedKeys.add(event.code);
      this.keys.add(event.code);
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
    });
    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('mousedown', (event) => {
      if (!this.buttons.has(event.button)) this.pressedButtons.add(event.button);
      this.buttons.add(event.button);
    });
    window.addEventListener('mouseup', (event) => {
      this.buttons.delete(event.button);
    });
    window.addEventListener('contextmenu', (event) => event.preventDefault());
    window.addEventListener('mousemove', (event) => {
      if (!this.locked) return;
      this.look.x += event.movementX * this.sensitivity;
      this.look.y += event.movementY * this.sensitivity;
    });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      if (!this.locked) {
        this.keys.clear();
        this.buttons.clear();
      }
    });
    canvas.addEventListener('wheel', (event) => {
      event.preventDefault();
      this.wheel += Math.sign(event.deltaY);
    }, { passive: false });
  }

  /** Ask for pointer lock; browsers only allow it from a user gesture. */
  requestLock() {
    if (this.locked) return;
    try {
      this.canvas.requestPointerLock?.();
    } catch {
      /* a refused lock still leaves keyboard play possible */
    }
  }

  releaseLock() {
    if (document.pointerLockElement) document.exitPointerLock();
  }

  down(code) {
    return this.keys.has(code);
  }

  wasPressed(code) {
    return this.pressedKeys.has(code);
  }

  mouseDown(button = 0) {
    return this.buttons.has(button);
  }

  mousePressed(button = 0) {
    return this.pressedButtons.has(button);
  }

  /** -1..1 movement axes from WASD and the arrow keys. */
  axis(which) {
    if (which === 'forward') {
      return (this.down('KeyW') || this.down('ArrowUp') ? 1 : 0) - (this.down('KeyS') || this.down('ArrowDown') ? 1 : 0);
    }
    return (this.down('KeyD') || this.down('ArrowRight') ? 1 : 0) - (this.down('KeyA') || this.down('ArrowLeft') ? 1 : 0);
  }

  /** Mouse look accumulated since the last call. */
  consumeLook() {
    const delta = { x: this.look.x, y: this.look.y };
    this.look.x = 0;
    this.look.y = 0;
    return delta;
  }

  consumeWheel() {
    const n = this.wheel;
    this.wheel = 0;
    return n;
  }

  endFrame() {
    this.pressedKeys.clear();
    this.pressedButtons.clear();
  }
}
