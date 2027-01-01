import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIGHTERS, SAINTS } from '../src/sim/fighters.js';
import { aiInput, createAI } from '../src/sim/ai.js';
import { createMatch, stepMatch } from '../src/sim/match.js';
import { solve, strikingJoint, targetPose } from '../src/render/poses.js';

test('every drawn punch and kick reaches its hit box while it is active', () => {
  for (const d of Object.values(FIGHTERS)) {
    for (const [name, mv] of Object.entries(d.moves)) {
      if (name === 'special') continue;
      const f = { id: d.id, state: 'attack', move: name, t: mv.startup, y: mv.air ? 40 : 0, touched: false };
      const pose = targetPose(f);
      let [x, y] = solve(pose, d.id)[strikingJoint(name)];
      if (d.blade && name.endsWith('HP')) {
        // With a sword, its point is what strikes.
        x += Math.cos(pose.weapon) * d.blade;
        y += Math.sin(pose.weapon) * d.blade;
      }
      const { hit } = mv;
      assert.ok(x > hit.x + hit.w * 0.6 && x <= hit.x + hit.w, `${d.id} ${name} x ${x.toFixed(1)} in ${hit.x}..${hit.x + hit.w}`);
      assert.ok(y >= hit.y - 3 && y <= hit.y + hit.h + 3, `${d.id} ${name} y ${y.toFixed(1)} in ${hit.y}..${hit.y + hit.h}`);
    }
  }
});

test('poses stay finite, above the floor and near the body through whole matches', () => {
  const states = new Set();
  for (const saint of SAINTS) {
    const m = createMatch({ saint }), ais = [createAI('hard', 8), createAI('hard', 9)];
    for (let i = 0; m.phase !== 'matchEnd' && i < 40000; i++) {
      stepMatch(m, ais.map((ai, k) => aiInput(ai, m, k)));
      for (const f of m.fighters) {
        states.add(f.state);
        for (const [joint, p] of Object.entries(solve(targetPose(f, i), f.id))) {
          assert.ok(p.every(Number.isFinite) && p[1] > -3 && p[1] < 130 && Math.abs(p[0]) < 80, `${f.id} ${f.state} ${f.move} ${joint} ${p}`);
        }
      }
    }
  }
  for (const s of ['walkF', 'air', 'attack', 'hit', 'block', 'launched', 'down', 'getup', 'win']) assert.ok(states.has(s), s);
});
