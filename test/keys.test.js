import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Keyboard, KEYS } from '../src/keys.js';
import { DOWN, LP, RIGHT, SP } from '../src/sim/input.js';

test('a tap between two steps counts for exactly one step', () => {
  const k = new Keyboard();
  k.down('KeyF');
  k.up('KeyF');
  assert.deepEqual(k.take(), [LP, 0]);
  assert.deepEqual(k.take(), [0, 0]);
});

test('both players can hold keys at the same time', () => {
  const k = new Keyboard();
  for (const code of ['KeyD', 'KeyS', 'ArrowRight', 'Semicolon']) k.down(code);
  k.up('KeyS');
  k.take();
  assert.deepEqual(k.take(), [RIGHT, RIGHT | SP]);
  assert.equal(k.down('KeyQ'), false);
});

test('the two players share no keys and each has every control', () => {
  const [a, b] = KEYS;
  assert.equal(Object.keys(a).filter(k => k in b).length, 0);
  for (const map of KEYS) assert.equal(Object.values(map).reduce((x, y) => x | y, 0), 511);
  assert.ok(Object.values(a).includes(DOWN));
});
