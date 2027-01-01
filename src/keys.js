// Keyboard to input masks. A key tapped between two simulation steps still counts for one step.
import { DOWN, HK, HP, LEFT, LK, LP, RIGHT, SP, UP } from './sim/input.js';

export const KEYS = [
  { KeyA: LEFT, KeyD: RIGHT, KeyW: UP, KeyS: DOWN, KeyF: LP, KeyG: HP, KeyV: LK, KeyB: HK, KeyH: SP },
  { ArrowLeft: LEFT, ArrowRight: RIGHT, ArrowUp: UP, ArrowDown: DOWN, KeyK: LP, KeyL: HP, Comma: LK, Period: HK, Semicolon: SP },
];

export class Keyboard {
  constructor() {
    this.held = [0, 0];
    this.tapped = [0, 0];
    this.touch = 0;
  }

  down(code) {
    let used = false;
    KEYS.forEach((map, i) => {
      if (!(code in map)) return;
      this.held[i] |= map[code];
      this.tapped[i] |= map[code];
      used = true;
    });
    return used;
  }

  up(code) {
    KEYS.forEach((map, i) => { if (code in map) this.held[i] &= ~map[code]; });
  }

  /** A button held by the on-screen controls. */
  press(bits) {
    this.touch |= bits;
    this.tapped[0] |= bits;
  }

  release(bits) {
    this.touch &= ~bits;
  }

  /** The masks for one step. */
  take() {
    const out = this.held.map((h, i) => h | this.tapped[i] | (i ? 0 : this.touch));
    this.tapped = [0, 0];
    return out;
  }

  clear() {
    this.held = [0, 0];
    this.tapped = [0, 0];
    this.touch = 0;
  }
}
