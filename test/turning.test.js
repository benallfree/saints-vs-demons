import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FIGHTERS, SAINTS } from '../src/sim/fighters.js';
import { aiInput, createAI } from '../src/sim/ai.js';
import { createMatch, isActive, stepMatch } from '../src/sim/match.js';
import { Model } from '../src/render/models.js';
import { solve, targetPose } from '../src/render/poses.js';
import { Follower, HURRIED_STEPS, TURN_STEPS } from '../src/render/turning.js';

const ids = Object.keys(FIGHTERS);
/** A model without a surface. Tolliver's halo needs a browser. */
async function skeleton(id) {
  const { rest } = await import(`../tools/sculpt/${id}.mjs`);
  return new Model(id, Object.entries(rest).map(([name, b]) => ({ name, ...b })), []);
}
/** Where a bone, or a point along it, is on the stage. */
function onStage(model, name, along = 0) {
  model.group.updateMatrixWorld(true);
  return new THREE.Vector3(0, along, 0).applyMatrix4(model.bones[name].matrixWorld);
}
const states = id => [['idle', { state: 'idle' }], ['block', { state: 'block' }], ['win', { state: 'win' }],
  ...Object.entries(FIGHTERS[id].moves).map(([move, mv]) => [move, { state: 'attack', move, t: mv.startup, y: mv.air ? 40 : 0 }])]
  .map(([name, f]) => [name, { id, t: 5, y: 0, vy: 0, ...f }]);

test('a fighter who faces left is turned around and not mirrored, with each weapon in the same hand', async () => {
  for (const id of ids.filter(i => i !== 'tolliver')) {
    const model = await skeleton(id);
    for (const [name, f] of states(id)) for (const facing of [1, -1]) {
      const body = new Follower({ ...f, facing });
      model.place(body.pose, { x: 0, y: 0, yaw: body.yaw, time: 0 });
      const at = bone => onStage(model, bone), say = `${id} ${name} facing ${facing}`;
      for (const b of Object.values(model.bones)) assert.ok(b.matrixWorld.determinant() > 0, `${say}: a bone is mirrored`);
      if (model.bones.sword) assert.ok(at('sword').distanceTo(onStage(model, 'handB', 14.6)) < 6 && at('sword').distanceTo(onStage(model, 'handF', 14.6)) > 6, `${say}: the sword is in the right hand`);
      if (model.bones.staff) {
        const [foot, top, hand] = [at('staff'), onStage(model, 'staff', 80), onStage(model, 'handF', 14.6)];
        assert.ok(new THREE.Line3(foot, top).closestPointToPoint(hand, true, new THREE.Vector3()).distanceTo(hand) < 7, `${say}: the staff is in the left hand`);
      }
      // The right shoulder is on the fighter's own right.
      const right = at('armB').sub(at('armF'));
      assert.ok(right.z * facing > 0, `${say}: the right shoulder is on the wrong side`);
    }
  }
});

test('the striking sword reaches equally far on both sides', async () => {
  for (const id of ['joan', 'michael']) {
    const model = await skeleton(id);
    for (const move of ['standHP', 'crouchHP', 'airHP', 'special']) {
      const [a, b] = [1, -1].map(facing => {
        const body = new Follower({ id, state: 'attack', move, t: FIGHTERS[id].moves[move].startup, y: 0, facing });
        model.place(body.pose, { x: 0, y: 0, yaw: body.yaw, time: 0 });
        const tip = onStage(model, 'sword', 40);
        return [tip.x * facing, tip.y];
      });
      assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 5, `${id} ${move}: ${a} and ${b}`);
    }
  }
});

test('the chest and the face of a fighter who stands are toward the camera on both sides', async () => {
  for (const id of ids.filter(i => i !== 'tolliver')) for (const facing of [1, -1]) {
    const model = await skeleton(id), body = new Follower({ id, state: 'idle', t: 0, y: 0, facing });
    model.place(body.pose, { x: 0, y: 0, yaw: body.yaw, time: 0 });
    model.group.updateMatrixWorld(true);
    for (const bone of ['torso', 'head']) {
      const ahead = new THREE.Vector3(1, 0, 0).transformDirection(model.bones[bone].matrixWorld);
      assert.ok(ahead.z > 0.1 && ahead.x * facing > 0.4, `${id} ${bone} facing ${facing} points at ${ahead.toArray()}`);
    }
  }
});

test('a turn takes ten steps with the chest toward the camera, and a hurried one is over before an attack can hit', () => {
  const f = { id: 'michael', state: 'idle', t: 0, y: 0, vy: 0, facing: 1 }, body = new Follower(f), yaws = [];
  f.facing = -1;
  for (let i = 0; i < TURN_STEPS; i++) {
    body.step(f, i);
    yaws.push(body.yaw);
  }
  assert.ok(Math.abs(yaws.at(-1) - Math.PI) < 1e-9 && yaws.at(-2) < Math.PI);
  for (let i = 1; i < yaws.length; i++) assert.ok(yaws[i] > yaws[i - 1] && yaws[i] - yaws[i - 1] < 0.6);
  for (const d of Object.values(FIGHTERS)) for (const [name, mv] of Object.entries(d.moves)) assert.ok(mv.startup + 1 > HURRIED_STEPS, `${d.id} ${name}`);
});

test('in whole matches every strike lands with the body turned all the way, and no joint jumps', () => {
  let turns = 0;
  for (const saint of SAINTS) {
    const m = createMatch({ saint }), ais = [createAI('hard', 21), createAI('hard', 22)];
    let bodies = m.fighters.map(f => new Follower(f)), round = 1;
    for (let i = 0; m.phase !== 'matchEnd' && i < 40000; i++) {
      stepMatch(m, ais.map((ai, k) => aiInput(ai, m, k)));
      if (m.round !== round) {
        round = m.round;
        bodies = m.fighters.map(f => new Follower(f));
      }
      if (m.stop) continue;
      m.fighters.forEach((f, k) => {
        const body = bodies[k], before = body.turn;
        body.step(f, i);
        if (body.turn !== before && body.turn === (f.facing < 0 ? 1 : 0)) turns++;
        if (isActive(f)) assert.equal(body.turn, f.facing < 0 ? 1 : 0, `${f.id} ${f.move} strikes during a turn`);
        for (const [joint, p] of Object.entries(solve(body.pose, f.id))) assert.ok(p.every(Number.isFinite) && p[1] > -3 && Math.hypot(p[0], p[2]) < 85, `${f.id} ${f.state} ${joint} ${p}`);
      });
    }
  }
  assert.ok(turns > 20, `${turns} turns`);
});
