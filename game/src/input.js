// Keyboard, mouse and pointer lock. The game asks for a held key, a key pressed this frame, the
// accumulated mouse look, the wheel tick and the mouse buttons; nothing here knows about the world.
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressedQueue = [];
    this.lookX = 0;
    this.lookY = 0;
    this.wheel = 0;
    this.left = false;
    this.right = false;
    this.leftPressed = false;
    this.rightPressed = false;
    this.locked = false;
    this.sensitivity = 0.0022;

    window.addEventListener('keydown', (event) => {
      if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'F1'].includes(event.code)) event.preventDefault();
      if (!this.keys.has(event.code)) this.pressedQueue.push(event.code);
      this.keys.add(event.code);
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.left = false;
      this.right = false;
    });

    document.addEventListener('mousemove', (event) => {
      const dx = event.movementX || 0;
      const dy = event.movementY || 0;
      // Ignore the huge spikes some drivers emit after focus changes; they throw the camera.
      if (Math.abs(dx) > 240 || Math.abs(dy) > 240) return;
      if (this.locked || this.dragging) {
        this.lookX += dx;
        this.lookY += dy;
      }
    });
    canvas.addEventListener('mousedown', (event) => {
      this.dragging = true;
      if (event.button === 0) {
        this.left = true;
        this.leftPressed = true;
      }
      if (event.button === 2) {
        this.right = true;
        this.rightPressed = true;
      }
    });
    window.addEventListener('mouseup', (event) => {
      this.dragging = false;
      if (event.button === 0) this.left = false;
      if (event.button === 2) this.right = false;
    });
    window.addEventListener('contextmenu', (event) => event.preventDefault());
    window.addEventListener('wheel', (event) => {
      this.wheel += Math.sign(event.deltaY);
    }, { passive: true });

    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      if (!this.locked) {
        this.left = false;
        this.right = false;
      }
    });
  }

  requestLock() {
    if (!this.locked && this.canvas.requestPointerLock) {
      const result = this.canvas.requestPointerLock();
      if (result && result.catch) result.catch(() => {});
    }
  }

  releaseLock() {
    if (document.pointerLockElement === this.canvas && document.exitPointerLock) document.exitPointerLock();
  }

  /** Look sensitivity in radians per pixel, adjustable from the pause screen later. */
  setSensitivity(value) {
    this.sensitivity = Math.min(0.006, Math.max(0.0008, value));
  }

  isDown(code) {
    return this.keys.has(code);
  }

  wasPressed(code) {
    return this.pressedQueue.includes(code);
  }

  /** True once per press of any of the given codes. */
  pressedAny(...codes) {
    return codes.some((code) => this.pressedQueue.includes(code));
  }

  takeLook() {
    const look = { x: this.lookX, y: this.lookY };
    this.lookX = 0;
    this.lookY = 0;
    return look;
  }

  takeWheel() {
    const value = this.wheel;
    this.wheel = 0;
    return value;
  }

  takeLeftPress() {
    const v = this.leftPressed;
    this.leftPressed = false;
    return v;
  }

  takeRightPress() {
    const v = this.rightPressed;
    this.rightPressed = false;
    return v;
  }

  endFrame() {
    this.pressedQueue.length = 0;
    this.leftPressed = false;
    this.rightPressed = false;
  }

  /** Movement intent, in the camera's frame. */
  intent() {
    const forward = (this.isDown('KeyW') || this.isDown('ArrowUp') ? 1 : 0) - (this.isDown('KeyS') || this.isDown('ArrowDown') ? 1 : 0);
    const strafe = (this.isDown('KeyD') || this.isDown('ArrowRight') ? 1 : 0) - (this.isDown('KeyA') || this.isDown('ArrowLeft') ? 1 : 0);
    return {
      forward,
      strafe,
      jump: this.isDown('Space'),
      sprint: this.isDown('ShiftLeft') || this.isDown('ShiftRight'),
    };
  }
}
