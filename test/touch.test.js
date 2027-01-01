import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Keyboard } from '../src/keys.js';
import { DOWN, HK, HP, LEFT, LK, LP, RIGHT, SP, UP } from '../src/sim/input.js';
import { TouchControls } from '../src/touch.js';

class FakeClassList {
  constructor() { this.set = new Set(); }
  add(c) { this.set.add(c); }
  remove(c) { this.set.delete(c); }
  contains(c) { return this.set.has(c); }
}

class FakeEl {
  constructor() {
    this.listeners = {};
    this.style = {};
    this.classList = new FakeClassList();
    this.dataset = {};
    this.hidden = false;
    this.offsetWidth = 100;
    this.captured = [];
  }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  dispatch(type, e) { for (const fn of this.listeners[type] || []) fn(e); }
  setPointerCapture(id) { this.captured.push(id); }
  getBoundingClientRect() { return { left: 0, top: 0, width: 400, height: 300 }; }
}

function makeRoot() {
  const knob = new FakeEl(), stick = new FakeEl(), zone = new FakeEl(), pad = new FakeEl(), root = new FakeEl();
  const buttons = ['lp', 'hp', 'lk', 'hk', 'sp'].map(bit => { const b = new FakeEl(); b.dataset.bit = bit; return b; });
  root.querySelector = sel => ({ '.stick-zone': zone, '.stick': stick, '.pad': pad })[sel];
  stick.querySelector = () => knob;
  pad.querySelectorAll = () => buttons;
  return { root, zone, stick, knob, pad, buttons };
}

const pointer = (type, x, y, id = 1) => ({ type, pointerId: id, clientX: x, clientY: y, preventDefault() {} });

function setup() {
  globalThis.matchMedia = () => ({ matches: true });
  globalThis.addEventListener = () => {};
  const parts = makeRoot(), keys = new Keyboard(), touch = new TouchControls(parts.root, keys);
  return { ...parts, keys, touch };
}

test('the controls show during a fight and let go of everything when hidden', () => {
  const { root, zone, keys, touch } = setup();
  assert.equal(root.hidden, false);
  touch.show(true);
  assert.equal(root.hidden, false);
  zone.dispatch('pointerdown', pointer('pointerdown', 100, 100));
  zone.dispatch('pointermove', pointer('pointermove', 160, 100));
  assert.equal(keys.take()[0], RIGHT);
  touch.show(false);
  assert.equal(root.hidden, true);
  assert.equal(keys.take()[0], 0);
});

test('the joystick turns a drag into direction bits and lets go on release', () => {
  const { zone, keys, touch } = setup();
  touch.show(true);
  zone.dispatch('pointerdown', pointer('pointerdown', 100, 100));
  zone.dispatch('pointermove', pointer('pointermove', 160, 100));
  assert.equal(keys.take()[0], RIGHT);
  zone.dispatch('pointermove', pointer('pointermove', 40, 100));
  assert.equal(keys.take()[0], LEFT);
  zone.dispatch('pointermove', pointer('pointermove', 100, 40));
  assert.equal(keys.take()[0], UP);
  zone.dispatch('pointermove', pointer('pointermove', 100, 160));
  assert.equal(keys.take()[0], DOWN);
  zone.dispatch('pointermove', pointer('pointermove', 160, 40));
  assert.equal(keys.take()[0], RIGHT | UP);
  zone.dispatch('pointerup', pointer('pointerup', 160, 40));
  assert.equal(keys.take()[0], 0);
});

test('a small wobble of the stick counts as no direction', () => {
  const { zone, keys, touch } = setup();
  touch.show(true);
  zone.dispatch('pointerdown', pointer('pointerdown', 100, 100));
  zone.dispatch('pointermove', pointer('pointermove', 105, 103));
  assert.equal(keys.take()[0], 0);
});

test('the buttons send their own attack, and the joystick and a button work together', () => {
  const { zone, buttons, keys, touch } = setup();
  touch.show(true);
  const [lp, hp, lk, hk, sp] = buttons;
  for (const [b, bit] of [[lp, LP], [hp, HP], [lk, LK], [hk, HK], [sp, SP]]) {
    b.dispatch('pointerdown', pointer('pointerdown', 0, 0, 7));
    assert.equal(keys.take()[0], bit);
    b.dispatch('pointerup', pointer('pointerup', 0, 0, 7));
    assert.equal(keys.take()[0], 0);
  }
  zone.dispatch('pointerdown', pointer('pointerdown', 100, 100, 1));
  zone.dispatch('pointermove', pointer('pointermove', 160, 100, 1));
  hp.dispatch('pointerdown', pointer('pointerdown', 0, 0, 2));
  assert.equal(keys.take()[0], RIGHT | HP);
  hp.dispatch('pointerup', pointer('pointerup', 0, 0, 2));
  assert.equal(keys.take()[0], RIGHT);
  zone.dispatch('pointerup', pointer('pointerup', 160, 100, 1));
  assert.equal(keys.take()[0], 0);
});

test('a second finger on the stick does not steal the first one', () => {
  const { zone, keys, touch } = setup();
  touch.show(true);
  zone.dispatch('pointerdown', pointer('pointerdown', 100, 100, 1));
  zone.dispatch('pointermove', pointer('pointermove', 160, 100, 1));
  zone.dispatch('pointerdown', pointer('pointerdown', 100, 100, 2));
  zone.dispatch('pointermove', pointer('pointermove', 40, 100, 2));
  assert.equal(keys.take()[0], RIGHT);
  zone.dispatch('pointerup', pointer('pointerup', 40, 100, 2));
  assert.equal(keys.take()[0], RIGHT);
  zone.dispatch('pointerup', pointer('pointerup', 160, 100, 1));
  assert.equal(keys.take()[0], 0);
});
