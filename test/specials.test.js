import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DOWN, HP, LEFT, LP, RIGHT, SP, UP, clean, direction } from '../src/sim/input.js';
import { stepMatch } from '../src/sim/match.js';
import { fightAt, of, run } from './helpers.js';

test('directions read as number-pad digits relative to facing', () => {
  assert.equal(direction(DOWN | RIGHT, 1), 3);
  assert.equal(direction(DOWN | RIGHT, -1), 1);
  assert.equal(direction(UP, 1), 8);
  assert.equal(direction(0, -1), 5);
  assert.equal(clean(LEFT | RIGHT | UP), UP);
});

test('down, down-forward, forward and punch gives the special move on both sides', () => {
  const m = fightAt(200);
  run(m, 3, DOWN, DOWN);
  run(m, 3, DOWN | RIGHT, DOWN | LEFT);
  run(m, 2, RIGHT, LEFT);
  run(m, 1, RIGHT | LP, LEFT | HP);
  assert.deepEqual(m.fighters.map(f => f.move), ['special', 'special']);
});

test('a motion that is too slow or incomplete gives the normal punch', () => {
  const slow = fightAt(200);
  run(slow, 3, DOWN);
  run(slow, 20, DOWN | RIGHT);
  run(slow, 2, RIGHT);
  run(slow, 1, RIGHT | LP);
  assert.equal(slow.fighters[0].move, 'standLP');
  const incomplete = fightAt(200);
  run(incomplete, 3, DOWN);
  run(incomplete, 3, RIGHT);
  run(incomplete, 1, RIGHT | LP);
  assert.equal(incomplete.fighters[0].move, 'standLP');
});

test('Toll crosses the screen, hits once and disappears', () => {
  const m = fightAt(250);
  const events = run(m, 110, SP);
  assert.equal(of(events, 'shot').length, 1);
  assert.equal(of(events, 'hit').length, 1);
  assert.equal(m.shots.length, 0);
});

test('only one Toll can be on the screen', () => {
  const m = fightAt(330);
  run(m, 46, SP);
  assert.equal(m.shots.length, 1);
  run(m, 2);
  run(m, 3, SP);
  assert.equal(m.fighters[0].state, 'idle');
  assert.equal(m.shots.length, 1);
});

test('a jump clears Toll', () => {
  const m = fightAt(200);
  run(m, 32, SP);
  const events = run(m, 6, 0, UP);
  events.push(...run(m, 90));
  assert.equal(of(events, 'hit').length, 0);
});

test('Cinder Rush passes through Toll and knocks the saint down', () => {
  const m = fightAt(130);
  run(m, 14, SP);
  const events = run(m, 40, SP, SP);
  assert.deepEqual(of(events, 'hit').map(e => e.target), [0]);
  assert.ok(['launched', 'down'].includes(m.fighters[0].state));
  assert.equal(m.fighters[1].hp, 1000);
});

test('a button pressed just before a move ends still counts', () => {
  const m = fightAt(200);
  run(m, 10, LP);
  run(m, 3, HP);
  run(m, 3);
  assert.equal(m.fighters[0].move, 'standHP');
});

test('fighters turn around after a jump over the opponent', () => {
  const m = fightAt(60);
  run(m, 6, UP | RIGHT);
  for (let i = 0; i < 60; i++) stepMatch(m, [0, 0]);
  const [a, b] = m.fighters;
  assert.ok(a.x > b.x);
  assert.deepEqual([a.facing, b.facing], [-1, 1]);
});
