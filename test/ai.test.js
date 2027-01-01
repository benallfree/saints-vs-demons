import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aiInput, createAI, LEVELS } from '../src/sim/ai.js';
import { createMatch, stepMatch } from '../src/sim/match.js';

function play(left, right, seed) {
  const m = createMatch();
  const ais = [createAI(left, seed), createAI(right, seed * 7919)];
  const stats = { hit: 0, block: 0, shot: 0, moves: new Set(), steps: 0 };
  while (m.phase !== 'matchEnd') {
    assert.ok(stats.steps++ < 40000, 'the match never ended');
    stepMatch(m, ais.map((ai, i) => aiInput(ai, m, i)));
    for (const e of m.events) if (e.type in stats) stats[e.type]++;
    for (const f of m.fighters) if (f.move) stats.moves.add(f.id + ' ' + f.move);
  }
  return { m, stats };
}

test('the computer plays whole matches at every level', () => {
  for (const level of Object.keys(LEVELS)) {
    const { stats } = play(level, level, 11);
    assert.ok(stats.hit > 5 && stats.block > 0 && stats.shot > 0, level + ' ' + JSON.stringify(stats));
    assert.ok(stats.moves.size > 8, level);
  }
});

test('the same seeds give the same match', () => {
  assert.deepEqual(play('normal', 'hard', 5).m, play('normal', 'hard', 5).m);
});

test('a match survives a trip through JSON', () => {
  const a = createMatch(), ai = [createAI('hard', 3), createAI('hard', 4)];
  const input = m => ai.map((x, i) => aiInput(x, m, i));
  for (let i = 0; i < 900; i++) stepMatch(a, input(a));
  const b = JSON.parse(JSON.stringify(a));
  for (let i = 0; i < 600; i++) {
    const bits = input(a);
    stepMatch(a, bits);
    stepMatch(b, bits);
  }
  assert.deepEqual(JSON.parse(JSON.stringify(a)), b);
});

test('hard beats easy with either fighter', () => {
  const wins = [0, 0];
  for (let seed = 1; seed <= 12; seed++) {
    if (play('hard', 'easy', seed).m.matchWinner === 0) wins[0]++;
    if (play('easy', 'hard', seed).m.matchWinner === 1) wins[1]++;
  }
  assert.ok(wins[0] >= 9 && wins[1] >= 9, `saint ${wins[0]} of 12, demon ${wins[1]} of 12`);
});
