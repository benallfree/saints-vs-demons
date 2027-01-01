import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIGHTERS } from '../src/sim/fighters.js';
import { DOWN, HK, HP, LEFT, LK, LP, RIGHT, SP, UP } from '../src/sim/input.js';
import { cameraX, stepMatch, STAGE_W } from '../src/sim/match.js';
import { fightAt, of, run } from './helpers.js';

const saint = FIGHTERS.tolliver, demon = FIGHTERS.skarn;

test('a light punch hits on its first active step and not before', () => {
  const m = fightAt(50);
  assert.equal(of(run(m, saint.moves.standLP.startup, LP), 'hit').length, 0);
  assert.equal(of(run(m, 1, LP), 'hit').length, 1);
  assert.equal(m.fighters[1].hp, 1000 - saint.moves.standLP.damage);
});

test('one attack hits once', () => {
  const m = fightAt(50);
  assert.equal(of(run(m, 60, HP), 'hit').length, 1);
});

test('an attack out of reach misses', () => {
  const m = fightAt(120);
  assert.equal(of(run(m, 60, HK), 'hit').length, 0);
  assert.equal(m.fighters[1].hp, 1000);
});

test('every ground attack of both fighters connects at close range', () => {
  for (const side of [0, 1]) {
    for (const [stance, held] of [['stand', 0], ['crouch', DOWN]]) {
      for (const [name, button] of Object.entries({ LP, HP, LK, HK })) {
        const m = fightAt(44);
        const input = [0, 0];
        input[side] = held | button;
        const events = run(m, 50, ...input);
        const expected = (side ? demon : saint).moves[stance + name].damage;
        assert.deepEqual(of(events, 'hit').map(e => e.damage), [expected], `${side} ${stance}${name}`);
      }
    }
  }
});

test('the opponent cannot act during hit stun, then can', () => {
  const m = fightAt(50);
  run(m, saint.moves.standHP.startup + 1, HP);
  const victim = m.fighters[1];
  assert.equal(victim.state, 'hit');
  const frozen = saint.moves.standHP.stop;
  run(m, frozen + saint.moves.standHP.stun - 1, 0, LEFT);
  assert.equal(victim.state, 'hit');
  run(m, 1, 0, LEFT);
  assert.equal(victim.state, 'walkF');
});

test('both fighters are hit when two attacks land on the same step', () => {
  const m = fightAt(50);
  const wait = demon.moves.standLP.startup - saint.moves.standLP.startup;
  run(m, wait, 0, LP);
  run(m, 20, LP, LP);
  assert.ok(m.fighters[0].hp < 1000 && m.fighters[1].hp < 1000);
});

test('the sweep knocks down, and a downed fighter cannot be hit until it is up', () => {
  const m = fightAt(60);
  run(m, 20, DOWN | HK);
  const victim = m.fighters[1];
  assert.equal(victim.state, 'launched');
  while (victim.state !== 'down') stepMatch(m, [0, 0]);
  const hp = victim.hp;
  m.fighters[0].x = victim.x - 40;
  run(m, 20, DOWN | LK);
  assert.equal(victim.hp, hp);
  run(m, 60);
  assert.equal(victim.state, 'idle');
});

test('a crouching heavy punch hits a jumping opponent', () => {
  const m = fightAt(110);
  run(m, 20, 0, UP | LEFT);
  const events = run(m, 40, DOWN | HP);
  assert.equal(of(events, 'hit').length, 1);
  assert.equal(m.fighters[1].hp, 1000 - saint.moves.crouchHP.damage);
});

test('a light punch can be interrupted by the special move only after it touches', () => {
  for (const [distance, expected] of [[50, 'special'], [140, 'standLP']]) {
    const m = fightAt(distance);
    run(m, 6, LP);
    run(m, 7, SP);
    assert.equal(m.fighters[0].move, expected);
  }
});

test('damage drops after the first hit of a combo', () => {
  const m = fightAt(50);
  run(m, 6, LP);
  const hits = of(run(m, 60, SP), 'hit');
  assert.equal(hits.length, 1);
  assert.equal(m.fighters[1].combo, 2);
  assert.equal(hits[0].damage, Math.round(saint.moves.special.shot.damage * 0.9));
});

test('an opponent against the wall pushes the attacker back', () => {
  const m = fightAt(50, STAGE_W - 45);
  run(m, 60);
  const before = m.fighters[0].x;
  run(m, 40, HP);
  assert.ok(m.fighters[0].x < before - 10);
  assert.equal(m.fighters[1].x, STAGE_W - 20);
});

test('fighters never overlap on the ground or leave the stage or the picture', () => {
  const m = fightAt(200);
  for (let i = 0; i < 1500; i++) {
    const phase = Math.floor(i / 250) % 3;
    stepMatch(m, [[RIGHT, LEFT, UP | RIGHT][phase], [LEFT, RIGHT, LEFT][phase]]);
    const [a, b] = m.fighters, cam = cameraX(m);
    for (const f of [a, b]) assert.ok(f.x >= 20 && f.x <= STAGE_W - 20 && f.x >= cam + 10 && f.x <= cam + 374);
    if (!a.y && !b.y && phase === 0 && i > 100) assert.ok(Math.abs(a.x - b.x) > 29);
  }
});
