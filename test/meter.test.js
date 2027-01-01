import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aiInput, createAI } from '../src/sim/ai.js';
import { HP, LP, RIGHT, SP } from '../src/sim/input.js';
import { METER_HEAVY, METER_LIGHT, METER_MAX, stepMatch } from '../src/sim/match.js';
import { fightAt, of, run } from './helpers.js';

test('the meter starts empty and a special move needs a full one', () => {
  const m = fightAt(90, 320, { meter: 0 });
  run(m, 2, SP);
  assert.equal(m.fighters[0].move, null);
  assert.equal(m.fighters[0].state, 'idle');
  assert.equal(m.shots.length, 0);
});

test('a landed light hit fills less than a heavy one, and a blocked hit fills nothing', () => {
  const light = fightAt(50, 320, { meter: 0 });
  run(light, 8, LP);
  assert.equal(light.fighters[0].meter, METER_LIGHT);
  const heavy = fightAt(50, 320, { meter: 0 });
  run(heavy, 14, HP);
  assert.equal(heavy.fighters[0].meter, METER_HEAVY);
  assert.ok(METER_HEAVY > METER_LIGHT);
  const blocked = fightAt(50, 320, { meter: 0 });
  run(blocked, 14, HP, RIGHT);
  assert.equal(blocked.fighters[0].meter, 0);
});

test('the meter fills from a combination of light and heavy hits and never goes over the top', () => {
  const m = fightAt(50, 320, { meter: 0 });
  run(m, 8, LP);
  run(m, 20);
  run(m, 14, HP);
  assert.equal(m.fighters[0].meter, METER_LIGHT + METER_HEAVY);
  const full = fightAt(50, 320, { meter: METER_MAX - 1 });
  run(full, 8, LP);
  assert.equal(full.fighters[0].meter, METER_MAX);
});

test('a full meter pays for one special move and empties', () => {
  const m = fightAt(50, 320, { meter: METER_MAX - METER_LIGHT });
  run(m, 8, LP);
  assert.equal(m.fighters[0].meter, METER_MAX);
  run(m, 1, SP);
  run(m, 10);
  assert.equal(m.fighters[0].move, 'special');
  assert.equal(m.fighters[0].meter, 0);
});

test('a special move does not refill the meter it spent', () => {
  const m = fightAt(150, 320, { meter: METER_MAX });
  const events = run(m, 60, SP);
  assert.equal(of(events, 'hit').length, 1);
  assert.equal(m.fighters[0].meter, 0);
});

test('the meter carries over to the next round', () => {
  const m = fightAt(50, 320, { meter: 0 });
  m.fighters[0].meter = 42;
  m.fighters[1].hp = 1;
  run(m, 30, LP);
  assert.equal(m.phase, 'roundEnd');
  while (m.round === 1) stepMatch(m, [0, 0]);
  assert.equal(m.fighters[0].meter, 42 + METER_LIGHT);
});

test('the computer does not use its special move until its meter is full', () => {
  const m = fightAt(200, 320, { meter: 0 });
  const ai = createAI('hard', 7);
  let specials = 0;
  for (let i = 0; i < 20000 && m.phase !== 'matchEnd'; i++) {
    const before = m.fighters[1].meter;
    stepMatch(m, [0, aiInput(ai, m, 1)]);
    if (m.events.some(e => e.type === 'swing' && e.special)) {
      specials++;
      assert.ok(before >= METER_MAX, `special at meter ${before}`);
    }
  }
  assert.ok(specials > 0, 'the computer never used its special move');
});
