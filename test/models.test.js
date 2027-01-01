import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ball, pack, Sculpture } from '../tools/sculpt/engine.mjs';
import { LINKS, REST } from '../tools/sculpt/rest.mjs';
import { pieces as skarn, rest as skarnRest } from '../tools/sculpt/skarn.mjs';
import { pieces as tolliver, rest as tolliverRest } from '../tools/sculpt/tolliver.mjs';
import { BONES } from '../src/render/poses.js';

const apart = (a, b) => Math.hypot(...REST[a].origin.map((v, i) => v - REST[b].origin[i]));

test('the sculpted skeleton has the bone lengths that the poses use', () => {
  for (const s of ['F', 'B']) {
    assert.ok(Math.abs(apart('arm' + s, 'fore' + s) - BONES.arm) < 1e-6);
    assert.ok(Math.abs(apart('thigh' + s, 'shin' + s) - BONES.thigh) < 1e-6);
    assert.ok(Math.abs(apart('shin' + s, 'foot' + s) - BONES.shin) < 1e-6);
  }
});

test('a sculpted ball is a closed surface that faces outward', () => {
  const m = new Sculpture(REST).add('torso', ball([0, 10, 0], 8), { color: [1, 0, 0] }).mesh(1.2, LINKS), edges = new Map();
  for (let i = 0; i < m.index.length; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
    const key = [m.index[i + a], m.index[i + b]];
    edges.set(key.join(), true);
  }
  for (const key of edges.keys()) assert.ok(edges.has(key.split(',').reverse().join()), 'every edge has a triangle on both sides');
  for (let i = 0; i < m.position.length; i += 3) assert.ok(m.normal[i] * m.position[i] + m.normal[i + 1] * (m.position[i + 1] - 53) + m.normal[i + 2] * m.position[i + 2] > 0);
});

for (const [id, pieces, rest] of [['tolliver', tolliver, tolliverRest], ['skarn', skarn, skarnRest]]) {
  test(`${id}'s cloth is finite and moves with bones that exist`, () => {
    for (const make of pieces.cloth) {
      const m = make();
      assert.ok([...m.position, ...m.normal, ...m.color].every(Number.isFinite));
      for (const w of m.weights) {
        assert.ok(w.length <= 4 && w.every(([bone, v]) => rest[bone] && v >= 0));
        assert.ok(Math.abs(w.reduce((s, [, v]) => s + v, 0) - 1) < 1e-6);
      }
      assert.ok(pack({ cloth: m }, rest).length > 1000);
    }
  });
}
