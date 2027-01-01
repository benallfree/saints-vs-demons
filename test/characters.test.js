import { test } from 'node:test';
import assert from 'node:assert/strict';
import { axes, sideView, orbit, pan, presetView, readAddress, VIEWS, writeAddress, zoom } from '../src/characters/camera.js';
import { CHARACTERS, describe, moveList, Playback, record } from '../src/characters/moves.js';
import { isHidden } from '../src/render/turning.js';
import { FIGHTERS } from '../src/sim/fighters.js';

const fighters = Object.keys(FIGHTERS);
const states = clip => new Set(clip.frames.map(c => c.f.state));
/** Stands in for a model and remembers where it was last placed. */
const fake = () => ({ place(...args) { this.last = structuredClone(args); } });

test('the character browser has every fighter and the wolf', () => {
  assert.deepEqual([...CHARACTERS].sort(), [...fighters, 'wolf'].sort());
});

test('every attack of every fighter is recorded in full, from its first step to its last', () => {
  for (const id of fighters) {
    for (const [name, mv] of Object.entries(FIGHTERS[id].moves)) {
      const { frames } = record(id, name), at = frames.filter(c => c.f.move === name);
      assert.ok(at.length > mv.startup + 2, `${id} ${name} ${at.length}`);
      assert.deepEqual(at.map(c => c.f.t), at.map((_, i) => i), `${id} ${name}`);
      if (!mv.air && !mv.rise) assert.equal(at.length, mv.startup + mv.active + mv.recovery, `${id} ${name}`);
      assert.equal(frames.at(-1).f.state, 'idle', `${id} ${name}`);
      assert.ok(frames.length < 200, `${id} ${name} ${frames.length}`);
    }
  }
});

test('the other moves reach the state they are named after', () => {
  const wanted = { idle: 'idle', walkF: 'walkF', walkB: 'walkB', crouch: 'crouch', jump: 'air', jumpF: 'air', jumpB: 'air', block: 'block', blockLow: 'block', hit: 'hit', hitLow: 'hit', knockdown: 'getup', ko: 'down', win: 'win' };
  for (const id of fighters) {
    for (const [move, state] of Object.entries(wanted)) {
      const clip = record(id, move);
      assert.ok(states(clip).has(state), `${id} ${move}: ${[...states(clip)]}`);
      if (move.startsWith('block')) assert.ok(!states(clip).has('hit'), `${id} ${move}`);
      if (move.endsWith('Low')) assert.ok(clip.frames.some(c => c.f.state === state && c.f.crouching), `${id} ${move}`);
      if (clip.loop) assert.equal(states(clip).size, 1, `${id} ${move}`);
    }
    assert.ok(record(id, 'jumpF').travel > 50 && record(id, 'jumpB').travel < -50, id);
    assert.ok(record(id, 'walkF').travel > 0 && record(id, 'walkB').travel < 0, id);
    assert.ok(!states(record(id, 'ko')).has('getup'), id);
  }
  assert.ok(record('pio', 'special').frames.some(c => isHidden(c.f) && describe(c).endsWith('hidden')));
});

test('a step looks the same whether it was played to, stepped to or jumped to', () => {
  for (const id of CHARACTERS) {
    for (const [move] of moveList(id)) {
      const played = new Playback(id, move), a = fake(), jumped = new Playback(id, move), b = fake();
      played.seek(0, a);
      const steps = played.length + 20;
      for (let i = 0; i < steps; i++) played.next(a);
      jumped.seek(steps, b);
      assert.equal(played.index, 20 % played.length);
      const flat = ([pose, at]) => Object.values({ ...pose, ...at });
      flat(a.last).forEach((v, i) => assert.ok(Math.abs(v - flat(b.last)[i]) < 1e-3, `${id} ${move} ${v} ${flat(b.last)[i]}`));
      jumped.seek(-1, b);
      assert.equal(jumped.index, jumped.length - 1);
    }
  }
});

test('the preset views look from the side they are named after', () => {
  const out = (name, facing) => axes(presetView(name, 'joan', facing)).out.map(Math.round).map(v => v + 0);
  assert.deepEqual(out('front'), [1, 0, 0]);
  assert.deepEqual(out('near'), [0, 0, 1]);
  assert.deepEqual(out('back'), [-1, 0, 0]);
  assert.deepEqual(out('far'), [0, 0, -1]);
  assert.deepEqual(out('top'), [0, 1, 0]);
  assert.deepEqual(out('below'), [0, -1, 0]);
  assert.deepEqual(out('front', -1), [-1, 0, 0]);
  assert.deepEqual(out('near', -1), [0, 0, 1]);
  for (const name of Object.keys(VIEWS)) {
    const flipped = axes(sideView(presetView(name, 'joan'))).out, turned = axes(presetView(name, 'joan', -1)).out;
    flipped.forEach((v, i) => assert.ok(Math.abs(v - turned[i]) < 1e-9, name));
  }
});

test('the camera goes all the way around, stops above and below, and pans with the pointer', () => {
  const start = presetView('near', 'joan');
  const { out } = axes(orbit(start, 360, 0));
  axes(start).out.forEach((v, i) => assert.ok(Math.abs(v - out[i]) < 1e-9));
  assert.ok(orbit(start, 0, 500).pitch < 90 && orbit(start, 0, -500).pitch > -90);
  assert.ok(zoom(start, 0).distance > 0 && zoom(start, 1e9).distance < 1e4);
  // Dragging right moves the middle of the picture left. From the game's side, left is away from the opponent.
  const moved = pan(start, 100, 0, 800).offset;
  assert.ok(moved[0] < 0 && Math.abs(moved[1] - start.offset[1]) < 1e-9);
  assert.ok(pan(start, 0, 100, 800).offset[1] > start.offset[1]);
});

test('the address brings back the same character, move, step and view', () => {
  const shown = { id: 'joan', move: 'standHP', facing: -1, view: { yaw: 33.3, pitch: -12.5, distance: 140, offset: [1, 50.5, -3], head: true }, step: 17, surface: 'gray', skeleton: true };
  assert.deepEqual(readAddress(writeAddress(shown)), shown);
  assert.equal(readAddress('?characters=joan&view=back').view.yaw, 180);
  assert.equal(readAddress('?characters').id, CHARACTERS[0]);
  const odd = readAddress('?characters=toString&move=constructor&view=1,2,x&step=1e99&surface=valueOf');
  assert.deepEqual(odd, readAddress('?characters=' + CHARACTERS[0]));
  assert.equal(readAddress('?characters=wolf&move=standHP').move, 'idle');
});
