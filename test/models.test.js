import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ball, join, pack, Sculpture } from '../tools/sculpt/engine.mjs';
import { LINKS, REST } from '../tools/sculpt/rest.mjs';
import { gunzipSync } from 'node:zlib';
import { unpack } from '../src/render/unpack.js';
import { BONES } from '../src/render/poses.js';
import { FIGHTERS } from '../src/sim/fighters.js';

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

for (const id of Object.keys(FIGHTERS)) {
  const { pieces, rest } = await import(`../tools/sculpt/${id}.mjs`);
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

test('a packed fighter comes back the same, with positions within a hundredth of a unit', async () => {
  const { pieces, rest } = await import('../tools/sculpt/wolf.mjs'), made = Object.fromEntries(Object.entries(pieces).map(([name, list]) => [name, join(list.map(f => f()))]));
  const file = gunzipSync(pack(made, rest)), { bones, parts } = unpack(file.buffer.slice(file.byteOffset, file.byteOffset + file.length));
  assert.deepEqual(bones.map(b => b.name), Object.keys(rest));
  assert.deepEqual(parts.map(p => p.name), Object.keys(made));
  for (const p of parts) {
    const m = made[p.name], n = m.position.length / 3;
    assert.deepEqual(p.index, Uint32Array.from(m.index));
    assert.ok(p.position.every((v, i) => Math.abs(v - m.position[i]) < 0.01));
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) {
        assert.ok(Math.abs(p.normal[i * 4 + k] / 127 - m.normal[i * 3 + k]) < 0.005);
        assert.ok(Math.abs(p.tint[i * 4 + k] / 255 - Math.min(1, Math.max(0, m.color[i * 3 + k]))) < 0.003);
      }
      assert.equal(p.surface[i * 4 + 3], m.kind[i]);
      m.weights[i].forEach(([bone], k) => assert.equal(bones[p.skinIndex[i * 4 + k]].name, bone));
      assert.equal(p.skinWeight[i * 4] + p.skinWeight[i * 4 + 1] + p.skinWeight[i * 4 + 2] + p.skinWeight[i * 4 + 3], 255);
    }
  }
});
