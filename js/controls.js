// Touch joystick, camera drag, action buttons, and keyboard fallback for desktop testing.

const JOY_RADIUS = 55;
const JOY_DEADZONE = 0.12;

export class Controls {
  constructor() {
    this.move = { x: 0, y: 0 };
    this.run = false;
    this.pressed = { jump: false, punch: false, sit: false, lie: false };
    this.look = { dx: 0, dy: 0 };
    this.keys = new Set();
    this._bindJoystick();
    this._bindLook();
    this._bindButtons();
    this._bindKeyboard();
  }

  // Called once per frame. One-shot presses are consumed here.
  read() {
    const k = this.keys;
    const kx = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    const ky = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
    let mx = this.move.x + kx, my = this.move.y + ky;
    const m = Math.hypot(mx, my);
    if (m > 1) { mx /= m; my /= m; }

    const out = {
      mx, my,
      run: this.run || k.has('ShiftLeft') || k.has('ShiftRight'),
      jump: this.pressed.jump,
      punch: this.pressed.punch,
      sit: this.pressed.sit,
      lie: this.pressed.lie,
    };
    for (const key in this.pressed) this.pressed[key] = false;
    return out;
  }

  consumeLook() {
    if (this.keys.has('KeyQ')) this.look.dx -= 7;
    if (this.keys.has('KeyE')) this.look.dx += 7;
    const out = { dx: this.look.dx, dy: this.look.dy };
    this.look.dx = 0;
    this.look.dy = 0;
    return out;
  }

  _bindJoystick() {
    const zone = document.getElementById('joy-zone');
    const knob = document.getElementById('joy-knob');
    let id = null;
    const update = (e) => {
      const r = zone.getBoundingClientRect();
      let dx = e.clientX - (r.left + r.width / 2);
      let dy = e.clientY - (r.top + r.height / 2);
      const d = Math.hypot(dx, dy);
      if (d > JOY_RADIUS) { dx *= JOY_RADIUS / d; dy *= JOY_RADIUS / d; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      let x = dx / JOY_RADIUS, y = -dy / JOY_RADIUS;
      if (Math.hypot(x, y) < JOY_DEADZONE) { x = 0; y = 0; }
      this.move.x = x;
      this.move.y = y;
    };
    const end = () => {
      id = null;
      this.move.x = 0;
      this.move.y = 0;
      knob.style.transform = 'translate(0px, 0px)';
    };
    zone.addEventListener('pointerdown', (e) => {
      id = e.pointerId;
      zone.setPointerCapture(e.pointerId);
      update(e);
      e.preventDefault();
    });
    zone.addEventListener('pointermove', (e) => { if (e.pointerId === id) update(e); });
    zone.addEventListener('pointerup', (e) => { if (e.pointerId === id) end(); });
    zone.addEventListener('pointercancel', end);
  }

  _bindLook() {
    const zone = document.getElementById('look-zone');
    let id = null, lx = 0, ly = 0;
    zone.addEventListener('pointerdown', (e) => {
      id = e.pointerId;
      lx = e.clientX;
      ly = e.clientY;
      zone.setPointerCapture(e.pointerId);
    });
    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      this.look.dx += e.clientX - lx;
      this.look.dy += e.clientY - ly;
      lx = e.clientX;
      ly = e.clientY;
    });
    const end = (e) => { if (e.pointerId === id) id = null; };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
  }

  _bindButtons() {
    document.querySelectorAll('[data-btn]').forEach((btn) => {
      const name = btn.dataset.btn;
      if (name === 'run') {
        // Hold to run
        btn.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          btn.setPointerCapture(e.pointerId);
          this.run = true;
          btn.classList.add('on');
        });
        const off = () => { this.run = false; btn.classList.remove('on'); };
        btn.addEventListener('pointerup', off);
        btn.addEventListener('pointercancel', off);
        btn.addEventListener('lostpointercapture', off);
      } else {
        // Tap for one-shot or toggle actions
        btn.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          this.pressed[name] = true;
          btn.classList.add('flash');
          setTimeout(() => btn.classList.remove('flash'), 120);
        });
      }
    });
  }

  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (!e.repeat) {
        if (e.code === 'Space') this.pressed.jump = true;
        if (e.code === 'KeyF') this.pressed.punch = true;
        if (e.code === 'KeyC') this.pressed.sit = true;
        if (e.code === 'KeyL') this.pressed.lie = true;
      }
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }
}
