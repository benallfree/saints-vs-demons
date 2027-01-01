import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIGHTERS, SAINTS } from '../src/sim/fighters.js';
import { aiInput, createAI } from '../src/sim/ai.js';
import { createMatch, stepMatch } from '../src/sim/match.js';
import { HANDS, SIZE, solve, solveHands, strikingJoint, targetPose } from '../src/render/poses.js';

test('every drawn punch and kick reaches its hit box while it is active', () => {
  for (const d of Object.values(FIGHTERS)) for (const facing of [1, -1]) {
    for (const [name, mv] of Object.entries(d.moves)) {
      if (name === 'special') continue;
      const f = { id: d.id, facing, state: 'attack', move: name, t: mv.startup, y: mv.air ? 40 : 0, touched: false };
      const pose = targetPose(f);
      let [x, y] = solve(pose, d.id)[strikingJoint(name)];
      if (d.blade && name.endsWith('HP')) {
        // With a sword, its point is what strikes.
        x += Math.cos(pose.weapon) * d.blade;
        y += Math.sin(pose.weapon) * d.blade;
      }
      const { hit } = mv;
      assert.ok(x > hit.x + hit.w * 0.6 && x <= hit.x + hit.w, `${d.id} ${name} facing ${facing} x ${x.toFixed(1)} in ${hit.x}..${hit.x + hit.w}`);
      assert.ok(y >= hit.y - 3 && y <= hit.y + hit.h + 3, `${d.id} ${name} facing ${facing} y ${y.toFixed(1)} in ${hit.y}..${hit.y + hit.h}`);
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

// Hands and weapons

const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const along = (a, d, k) => a.map((v, i) => v + d[i] * k), unit = a => a.map(v => v / Math.hypot(...a));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const degrees = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(unit(a), unit(b))))) * 180 / Math.PI;
/** The shortest distance between the lines a to b and c to d. */
function gap(a, b, c, d) {
  let least = Infinity;
  for (let i = 0; i <= 24; i++) {
    const p = along(a, sub(b, a), i / 24), e = sub(d, c), t = Math.max(0, Math.min(1, dot(sub(p, c), e) / dot(e, e)));
    least = Math.min(least, Math.hypot(...sub(p, along(c, e, t))));
  }
  return least;
}

/** Every state, and every move at its windup, its strike and halfway through its recovery. */
function* drawn(id) {
  for (const state of ['idle', 'walkF', 'walkB', 'crouch', 'prejump', 'air', 'block', 'hit', 'launched', 'down', 'getup', 'win']) yield [state, { state, t: 5, y: state === 'air' ? 40 : 0 }];
  for (const state of ['block', 'hit']) yield [state + ' low', { state, t: 5, y: 0, crouching: true }];
  for (const [move, mv] of Object.entries(FIGHTERS[id].moves)) {
    for (const t of [Math.floor(mv.startup * 0.55) - 1, mv.startup, mv.startup + mv.active + Math.floor(mv.recovery / 2)]) yield [`${move} at ${t}`, { state: 'attack', move, t, y: mv.air ? 40 : 0, crouching: move.startsWith('crouch') }];
  }
}
function* hands() {
  for (const id of Object.keys(FIGHTERS)) for (const facing of [1, -1]) for (const [name, f] of drawn(id)) {
    const p = targetPose({ id, facing, vy: 0, ...f }, 0), j = solve(p, id), both = solveHands(p, j, id);
    for (const [i, b] of [[0, 'F'], [1, 'B']]) yield { id, f, j, b, h: both[b], kind: HANDS[id][i], name: `${id} ${name} facing ${facing > 0 ? 'right' : 'left'}, hand ${b}` };
  }
}

test('hands are true left and right hands, on wrists and forearms that bend and turn no further than a person can', () => {
  for (const { j, b, h, name } of hands()) {
    for (const v of [h.palm, h.fingers, h.thumb]) assert.ok(Math.abs(Math.hypot(...v) - 1) < 1e-6, name);
    const thumb = b === 'B' ? cross(h.fingers, h.palm) : cross(h.palm, h.fingers);
    assert.ok(dot(thumb, h.thumb) > 0.999, `${name} has its thumb on the wrong side`);
    assert.ok(degrees(h.arm, h.fingers) <= 75, `${name} bends ${degrees(h.arm, h.fingers).toFixed(0)}`);
    // With a straight arm the shoulder adds to the turn.
    const flex = degrees(h.arm, sub(j['elbow' + b], j['shoulder' + b])), turn = degrees(along(h.thumb, h.arm, -dot(h.thumb, h.arm)), h.rest);
    assert.ok(turn <= 126 + Math.max(0, 50 - flex) * 2, `${name} turns ${turn.toFixed(0)}`);
  }
});

test('swords and poles stay out of the body and above the floor', () => {
  for (const { id, f, j, b, h, kind, name } of hands()) {
    if (!h.way) continue;
    const s = SIZE[id], other = b === 'F' ? 'B' : 'F', from = along(h.grip, h.way, 4), tip = along(h.grip, h.way, (kind === 'sword' ? 43 : 45) * s);
    const body = {
      torso: [j.hip, j.chest, 8.5], head: [j.chest, along(j.head, sub(j.head, j.chest), 0.5), 5],
      'far thigh': [j.pelvisF, j.kneeF, 5], 'near thigh': [j.pelvisB, j.kneeB, 5], 'far shin': [j.kneeF, j.ankleF, 3.5], 'near shin': [j.kneeB, j.ankleB, 3.5],
      'other arm': [j['shoulder' + other], j['elbow' + other], 4], 'other forearm': [j['elbow' + other], j['hand' + other], 3], 'own arm': [j['shoulder' + b], j['elbow' + b], 4],
    };
    for (const [part, [c, d, r]] of Object.entries(body)) assert.ok(gap(from, tip, c, d) > r * s - 2, `${name}: the ${kind} cuts the ${part}`);
    assert.ok(tip[1] + f.y > 0, `${name}: the ${kind} is in the floor`);
  }
});

test('open hands strike with the palm, and fists and claws with the palm down', () => {
  for (const id of Object.keys(FIGHTERS)) for (const [move, b] of [['standLP', 'F'], ['standHP', 'B'], ['crouchLP', 'F']]) {
    const kind = HANDS[id][b === 'F' ? 0 : 1], p = targetPose({ id, state: 'attack', move, t: FIGHTERS[id].moves[move].startup, y: 0 }), h = solveHands(p, solve(p, id), id)[b];
    if (kind === 'open') assert.ok(h.palm[0] > 0.8 && h.fingers[1] > 0.8, `${id} ${move} palm ${h.palm}`);
    if (kind === 'fist' || kind === 'claw') assert.ok(h.palm[1] < -0.7, `${id} ${move} palm ${h.palm}`);
  }
});

test('Teresa prays with her palms together and Pio, Patrick and Michael raise an open palm to the opponent', () => {
  const idle = id => { const p = targetPose({ id, state: 'idle', t: 0, y: 0 }); return solveHands(p, solve(p, id), id); };
  const { F, B } = idle('teresa');
  assert.ok(dot(F.palm, B.palm) < -0.9 && dot(F.palm, sub(B.wrist, F.wrist)) > 0, 'palms face each other');
  assert.ok(F.fingers[1] > 0.8 && B.fingers[1] > 0.8, 'fingers point up');
  for (const [id, b] of [['pio', 'F'], ['patrick', 'B'], ['michael', 'F']]) { const h = idle(id)[b]; assert.ok(h.palm[0] > 0.7 && h.fingers[1] > 0.7, `${id} palm ${h.palm}`); }
});
