import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HP, LP, RIGHT } from '../src/sim/input.js';
import { createMatch, INTRO_STEPS, ROUND_END_STEPS, ROUND_SECONDS, stepMatch } from '../src/sim/match.js';
import { fightAt, run } from './helpers.js';

const until = (m, done, limit = 20000) => {
  for (let i = 0; !done(m); i++) {
    assert.ok(i < limit, 'the match got stuck in ' + m.phase);
    stepMatch(m, [0, 0]);
  }
};
const setHealth = (m, a, b) => {
  m.fighters[0].hp = a;
  m.fighters[1].hp = b;
};

test('input does nothing during the intro', () => {
  const m = createMatch();
  const x = m.fighters[0].x;
  run(m, INTRO_STEPS - 1, RIGHT | HP);
  assert.equal(m.phase, 'intro');
  assert.equal(m.fighters[0].x, x);
});

test('a button held through the intro does not attack by itself', () => {
  const m = createMatch();
  run(m, INTRO_STEPS + 20, HP);
  assert.equal(m.fighters[0].state, 'idle');
});

test('a knockout ends the round and the next round starts fresh', () => {
  const m = fightAt(50);
  setHealth(m, 300, 10);
  run(m, 20, LP);
  assert.deepEqual([m.phase, m.endedBy, m.roundWinner], ['roundEnd', 'ko', 0]);
  until(m, s => s.phase === 'intro');
  assert.equal(m.round, 2);
  assert.deepEqual(m.fighters.map(f => [f.hp, f.wins]), [[1000, 1], [1000, 0]]);
});

test('the round timer lasts exactly its number of seconds', () => {
  const m = fightAt(200);
  run(m, ROUND_SECONDS * 60 - 1);
  assert.equal(m.phase, 'fight');
  run(m, 1);
  assert.deepEqual([m.phase, m.endedBy], ['roundEnd', 'time']);
});

test('when time runs out the healthier fighter wins, and equal health is a draw', () => {
  for (const [a, b, winner, wins] of [[500, 400, 0, [1, 0]], [100, 400, 1, [0, 1]], [400, 400, 'draw', [1, 1]]]) {
    const m = fightAt(200);
    setHealth(m, a, b);
    m.clock = 1;
    run(m, 1);
    assert.equal(m.roundWinner, winner);
    assert.deepEqual(m.fighters.map(f => f.wins), wins);
  }
});

test('a double knockout is a draw', () => {
  const m = fightAt(50);
  setHealth(m, 10, 10);
  run(m, 1, 0, LP);
  run(m, 20, LP, LP);
  assert.deepEqual([m.endedBy, m.roundWinner], ['ko', 'draw']);
});

test('the first fighter with two rounds wins the match', () => {
  const m = createMatch();
  const results = [0, 1, 1];
  for (const [n, winner] of results.entries()) {
    until(m, s => s.phase === 'fight');
    assert.equal(m.round, n + 1);
    m.fighters[1 - winner].hp = 500;
    m.clock = 1;
    run(m, 1);
    assert.equal(m.matchWinner, null);
    run(m, ROUND_END_STEPS);
  }
  assert.equal(m.phase, 'matchEnd');
  assert.equal(m.matchWinner, 1);
});

test('a drawn final round makes the match a draw', () => {
  const m = createMatch();
  for (let i = 0; i < 2; i++) {
    until(m, s => s.phase === 'fight');
    m.clock = 1;
    run(m, 1 + ROUND_END_STEPS);
  }
  assert.equal(m.matchWinner, 'draw');
});
