import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aiInput, createAI } from '../src/sim/ai.js';
import { DOWN, RIGHT, SP } from '../src/sim/input.js';
import { createMatch, hurtBoxes, METER_MAX, stepMatch } from '../src/sim/match.js';
import { FIGHTERS, SAINTS } from '../src/sim/fighters.js';
import { of, run } from './helpers.js';

function fight(saint, distance, center = 320) {
  const m = createMatch({ saint });
  while (m.phase !== 'fight') stepMatch(m, [0, 0]);
  m.fighters[0].x = center - distance / 2;
  m.fighters[1].x = center + distance / 2;
  m.fighters[0].meter = METER_MAX;
  return m;
}
const special = (m, steps = 70, held = 0) => [...run(m, 1, SP, held), ...run(m, steps, 0, held)];

test('every saint can hit with the special move', () => {
  for (const id of SAINTS) {
    const m = fight(id, FIGHTERS[id].moves.special.rise ? 40 : 90);
    assert.ok(of(special(m, 90), 'hit').length === 1, id);
    assert.ok(m.fighters[1].hp < 1000, id);
  }
});

test('Mercy heals when it lands and not when it is blocked', () => {
  for (const [held, gain] of [[0, 60], [RIGHT, 0]]) {
    const m = fight('teresa', 90);
    m.fighters[0].hp = 500;
    special(m, 90, held);
    assert.equal(m.fighters[0].hp, 500 + gain);
  }
  const full = fight('teresa', 90);
  special(full, 90);
  assert.equal(full.fighters[0].hp, 1000);
});

test('Bilocation ends behind the opponent and cannot be hit while hidden', () => {
  const m = fight('pio', 120);
  run(m, 1, SP);
  run(m, 9);
  assert.deepEqual(hurtBoxes(m.fighters[0]), []);
  run(m, 6);
  assert.ok(m.fighters[0].x > m.fighters[1].x && m.fighters[0].facing === -1);
  assert.ok(hurtBoxes(m.fighters[0]).length > 0);
});

test('Bilocation stays on the stage when the opponent is at the wall', () => {
  const m = fight('pio', 80, 578);
  special(m, 20);
  assert.ok(m.fighters[0].x >= 20 && m.fighters[0].x <= 620);
});

test('Ascension leaves the floor, and a miss takes long to recover from', () => {
  const m = fight('michael', 200);
  run(m, 1, SP);
  run(m, 14);
  assert.ok(m.fighters[0].y > 20);
  let landing = 0;
  for (let i = 0; i < 120; i++) {
    run(m, 1);
    if (m.fighters[0].state === 'landing') landing++;
  }
  assert.ok(landing > 18, String(landing));
  assert.equal(m.fighters[0].state, 'idle');
});

test('Serpent Bane is only blocked crouching', () => {
  for (const [held, type] of [[RIGHT, 'hit'], [RIGHT | DOWN, 'block']]) {
    assert.equal(of(special(fight('patrick', 100), 90, held), type).length, 1, type);
  }
});

test('the computer finishes matches with every saint and uses the special move', () => {
  for (const saint of SAINTS) {
    const m = createMatch({ saint }), ais = [createAI('normal', 21), createAI('normal', 34)];
    let used = 0;
    for (let i = 0; m.phase !== 'matchEnd'; i++) {
      assert.ok(i < 40000, saint);
      stepMatch(m, ais.map((ai, k) => aiInput(ai, m, k)));
      used += m.events.filter(e => e.type === 'swing' && e.special && e.id === saint).length;
    }
    assert.ok(used > 0, saint);
  }
});

test('every fighter has the texts that the selection screen shows', () => {
  for (const f of Object.values(FIGHTERS)) for (const key of ['name', 'title', 'specialName', 'about', 'stage']) assert.equal(typeof f[key], 'string', `${f.id} ${key}`);
});
