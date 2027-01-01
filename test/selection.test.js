import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ROSTER, PROFILES, randomOpponent, matchStage, playerInputs } from '../src/selection.js';
import { FIGHTERS } from '../src/sim/fighters.js';
import { createMatch, stepMatch } from '../src/sim/match.js';
import { createAI, aiInput } from '../src/sim/ai.js';
import { cue } from '../src/music/cue.js';
import { LEFT, SP } from '../src/sim/input.js';
import { Effects } from '../src/render/effects.js';

test('all eight fighters have complete, nonempty selection profiles', () => {
  assert.equal(ROSTER.length, 8);
  assert.deepEqual([...ROSTER].sort(), Object.keys(FIGHTERS).sort());
  for (const id of ROSTER) for (const key of ['origin', 'role', 'bio', 'style', 'special']) assert.ok(PROFILES[id][key]?.length > 3, `${id}: ${key}`);
  assert.deepEqual(ROSTER.filter(id => PROFILES[id].rotate), ['tolliver', 'michael', 'skarn']);
});

test('each of the other seven owns exactly one equal-width random interval', () => {
  for (const player of ROSTER) {
    const eligible = ROSTER.filter(id => id !== player);
    for (let i = 0; i < 7; i++) for (const fraction of [0.001, 0.5, 0.999]) {
      assert.equal(randomOpponent(player, () => (i + fraction) / 7), eligible[i]);
    }
    assert.equal(randomOpponent(player, () => 0), eligible[0]);
    assert.equal(randomOpponent(player, () => 1 - Number.EPSILON), eligible[6]);
    assert.equal(matchStage(player), FIGHTERS[player].stage);
  }
  for (const value of [-1, 1, NaN]) assert.throws(() => randomOpponent('joan', () => value), RangeError);
  assert.throws(() => randomOpponent('unknown'), RangeError);
});

test('both keyboard layouts control only player one', () => {
  assert.deepEqual(playerInputs([LEFT, SP]), [LEFT | SP, 0]);
  assert.deepEqual(playerInputs([0, 0]), [0, 0]);
});

for (const player of ROSTER) for (const opponent of ROSTER.filter(id => id !== player)) {
  test(`${player} vs ${opponent}: complete distinct matchup, rounds and result`, () => {
    const m = createMatch({ saint: player, demon: opponent });
    const ais = [createAI('normal', 13), createAI('normal', 47)];
    for (let i = 0; i < 13000 && m.phase !== 'matchEnd'; i++) stepMatch(m, ais.map((ai, side) => aiInput(ai, m, side)));
    assert.equal(m.phase, 'matchEnd');
    assert.deepEqual(m.fighters.map(f => f.id), [player, opponent]);
    assert.ok(m.fighters.every(f => Number.isFinite(f.x) && f.hp >= 0 && f.hp <= FIGHTERS[f.id].health));
    const reset = createMatch({ saint: player, demon: opponent });
    assert.equal(reset.round, 1);
    assert.ok(reset.fighters.every(f => f.wins === 0 && f.hp === FIGHTERS[f.id].health));
  });
}

test('victory music follows the winner identity, not its player slot', () => {
  for (const [a, b, winner, theme] of [['skarn', 'joan', 0, 'demon'], ['skarn', 'joan', 1, 'saint'], ['teresa', 'patrick', 1, 'saint']]) {
    const m = createMatch({ saint: a, demon: b });
    m.phase = 'matchEnd'; m.fighters[winner].wins = 2;
    assert.equal(cue(m, false).theme, theme);
  }
});

test('effects route simultaneous shots and saint mist independently by owner', () => {
  const calls = [], fake = {
    lamp: { intensity: 0 }, shine: () => {}, embers: false,
    saints: [0, 1].map(i => ({ step: (f, body, shot) => calls.push(['saint', i, f.id, shot?.owner]) })),
    shots: [0, 1].map(i => ({ step: shot => calls.push(['shot', i, shot?.owner]) })),
    particles: { step: () => {} },
  };
  const m = createMatch({ saint: 'teresa', demon: 'patrick' });
  m.shots = [{ owner: 1 }, { owner: 0 }];
  Effects.prototype.step.call(fake, m, [{}, {}]);
  assert.deepEqual(calls, [['saint', 0, 'teresa', 0], ['saint', 1, 'patrick', 1], ['shot', 0, 0], ['shot', 1, 1]]);
});
