// On-screen controls for phones: a transparent joystick on the left and transparent buttons on the right.
import { DOWN, HK, HP, LEFT, LK, LP, RIGHT, SP, UP } from './sim/input.js';

const BITS = { lp: LP, hp: HP, lk: LK, hk: HK, sp: SP };
/** How far the stick must move, as a share of its radius, before it counts as a direction. */
const DEAD = 0.3;

export class TouchControls {
  constructor(root, keys) {
    this.root = root;
    this.keys = keys;
    this.zone = root.querySelector('.stick-zone');
    this.stick = root.querySelector('.stick');
    this.knob = this.stick.querySelector('i');
    this.pad = root.querySelector('.pad');
    this.enabled = matchMedia('(pointer: coarse)').matches;
    this.stickPointer = null;
    this.base = { x: 0, y: 0 };
    this.dir = 0;
    this.buttons = new Map();
    this.zone.addEventListener('pointerdown', e => this.grab(e));
    this.zone.addEventListener('pointermove', e => this.move(e));
    this.zone.addEventListener('pointerup', e => this.release(e));
    this.zone.addEventListener('pointercancel', e => this.release(e));
    this.pad.querySelectorAll('button').forEach(b => {
      const bit = BITS[b.dataset.bit];
      b.addEventListener('pointerdown', e => {
        e.preventDefault();
        b.setPointerCapture(e.pointerId);
        this.buttons.set(e.pointerId, bit);
        b.classList.add('down');
        this.keys.press(bit);
      });
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(type, e => {
        if (!this.buttons.has(e.pointerId)) return;
        this.buttons.delete(e.pointerId);
        b.classList.remove('down');
        this.keys.release(bit);
      });
    });
    // A touch screen that does not say it is one still gets the controls on its first touch.
    addEventListener('touchstart', () => { this.enabled = true; }, { once: true, passive: true });
  }

  /** Shows the controls during a fight, and lets go of everything when they are hidden. */
  show(on) {
    const visible = on && this.enabled;
    if (this.root.hidden === !visible) return;
    this.root.hidden = !visible;
    if (!visible) this.reset();
  }

  reset() {
    this.stickPointer = null;
    this.stick.classList.remove('on');
    this.knob.style.transform = '';
    this.setDir(0);
    for (const bit of this.buttons.values()) this.keys.release(bit);
    this.buttons.clear();
    this.pad.querySelectorAll('button').forEach(b => b.classList.remove('down'));
  }

  grab(e) {
    if (this.stickPointer !== null) return;
    e.preventDefault();
    this.stickPointer = e.pointerId;
    this.zone.setPointerCapture(e.pointerId);
    const r = this.root.getBoundingClientRect();
    this.base = { x: e.clientX - r.left, y: e.clientY - r.top };
    this.stick.style.left = `${this.base.x}px`;
    this.stick.style.top = `${this.base.y}px`;
    this.stick.classList.add('on');
    this.move(e);
  }

  move(e) {
    if (e.pointerId !== this.stickPointer) return;
    const r = this.root.getBoundingClientRect();
    const radius = this.stick.offsetWidth / 2 || 1;
    let dx = e.clientX - r.left - this.base.x, dy = e.clientY - r.top - this.base.y;
    const len = Math.hypot(dx, dy);
    if (len > radius) { dx *= radius / len; dy *= radius / len; }
    this.knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    const nx = dx / radius, ny = dy / radius;
    this.setDir((nx < -DEAD ? LEFT : nx > DEAD ? RIGHT : 0) | (ny < -DEAD ? UP : ny > DEAD ? DOWN : 0));
  }

  setDir(bits) {
    const add = bits & ~this.dir, drop = this.dir & ~bits;
    if (add) this.keys.press(add);
    if (drop) this.keys.release(drop);
    this.dir = bits;
  }

  release(e) {
    if (e.pointerId !== this.stickPointer) return;
    this.stickPointer = null;
    this.stick.classList.remove('on');
    this.knob.style.transform = '';
    this.setDir(0);
  }
}
