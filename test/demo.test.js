import { test } from 'node:test';
import assert from 'node:assert/strict';
import { demoOver, demoPlayers, demoSaint, demoSeed, LONGEST, rehearse, SHORTEST } from '../src/demo.js';
import { aiInput } from '../src/sim/ai.js';
import { SAINTS } from '../src/sim/fighters.js';
import { createMatch, ROUND_END_STEPS, stepMatch } from '../src/sim/match.js';

test('the demo shows every saint once before it starts again', () => {
  const turns = SAINTS.map((_, i) => demoSaint(i));
  assert.deepEqual([...turns].sort(), [...SAINTS].sort());
  assert.equal(demoSaint(SAINTS.length), turns[0]);
});

test('every saint lands the special move in a demo round that ends in a knockout', () => {
  for (const saint of SAINTS) {
    for (const from of [1, 5000, 987654321]) {
      const r = rehearse(saint, demoSeed(saint, from));
      assert.ok(r.specialHits > 0 && r.endedBy === 'ko', `${saint} ${JSON.stringify(r)}`);
      assert.ok(r.steps >= SHORTEST && r.steps <= LONGEST, `${saint} ${r.steps}`);
    }
  }
});

test('a demo round plays as rehearsed and is over after its result, before another round starts', () => {
  const seed = demoSeed('pio', 42), m = createMatch({ saint: 'pio' }), ais = demoPlayers(seed);
  let fighting = 0, hits = 0;
  while (!demoOver(m)) {
    stepMatch(m, ais.map((ai, i) => aiInput(ai, m, i)));
    if (m.phase === 'fight') fighting++;
    hits += m.events.filter(e => e.type === 'hit').length;
    assert.equal(m.round, 1);
    assert.ok(fighting <= LONGEST && m.phaseT <= Math.max(ROUND_END_STEPS, LONGEST));
  }
  assert.equal(fighting + 1, rehearse('pio', seed).steps);
  assert.ok(hits > 0);
});
