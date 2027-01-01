import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIGHTERS } from '../src/sim/fighters.js';
import { DOWN, HK, HP, LEFT, LK, RIGHT, SP, UP } from '../src/sim/input.js';
import { stepMatch } from '../src/sim/match.js';
import { fightAt, of, run } from './helpers.js';

const saint = FIGHTERS.tolliver, demon = FIGHTERS.skarn;

test('holding away blocks a punch without damage', () => {
  const m = fightAt(44);
  const events = run(m, 30, HP, RIGHT);
  assert.equal(of(events, 'block').length, 1);
  assert.equal(of(events, 'hit').length, 0);
  assert.equal(m.fighters[1].hp, 1000);
});

test('holding toward the opponent does not block', () => {
  assert.equal(of(run(fightAt(44), 30, HP, LEFT), 'hit').length, 1);
});

test('a low kick needs a crouching block', () => {
  assert.equal(of(run(fightAt(44), 30, DOWN | LK, RIGHT), 'hit').length, 1);
  assert.equal(of(run(fightAt(44), 30, DOWN | LK, RIGHT | DOWN), 'block').length, 1);
});

test('a jump attack needs a standing block', () => {
  const jumpIn = guard => {
    const m = fightAt(110);
    run(m, 6, UP | RIGHT, 0);
    run(m, 20, 0, 0);
    return run(m, 20, HK, guard);
  };
  assert.equal(of(jumpIn(RIGHT | DOWN), 'hit').length, 1);
  assert.equal(of(jumpIn(RIGHT), 'block').length, 1);
});

test('a fighter cannot block in the middle of its own attack', () => {
  const m = fightAt(44);
  run(m, 2, 0, HK);
  assert.equal(of(run(m, 20, HP, RIGHT), 'hit').length, 1);
});

test('blocking a special move costs a little health', () => {
  const m = fightAt(150);
  const events = run(m, 60, SP, RIGHT | DOWN);
  assert.equal(of(events, 'block').length, 1);
  assert.equal(m.fighters[1].hp, 1000 - saint.moves.special.shot.chip);
});

test('a blocked Cinder Rush leaves the demon open to a heavy punch', () => {
  const m = fightAt(70);
  while (m.fighters[0].state !== 'block') stepMatch(m, [LEFT, SP]);
  while (m.fighters[0].state === 'block') stepMatch(m, [0, 0]);
  m.fighters[0].x = m.fighters[1].x - 50;
  const spare = demon.moves.special.recovery - saint.moves.standHP.startup;
  assert.ok(spare > 0);
  assert.equal(of(run(m, 20, HP), 'hit').length, 1);
});
