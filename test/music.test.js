import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { test } from 'node:test';
import { cue } from '../src/music/cue.js';
import { MIX, pick } from '../src/music/player.js';
import { CLICK, SAMPLES } from '../src/music/samples.js';
import { barSeconds, midi, notes, pickupNotes, readBar, THEMES } from '../src/music/score.js';
import { createMatch } from '../src/sim/match.js';

const everyNote = Object.entries(THEMES).flatMap(([name, t]) => [...notes(t), ...pickupNotes(t)].map(n => ({ ...n, name })));
const say = n => `${n.name} ${n.instrument} ${n.note} at ${n.at.toFixed(2)} s`;

test('notes and bars are read correctly', () => {
  assert.equal(midi('C4'), 60);
  assert.equal(midi('Bb3'), 58);
  assert.equal(midi('C#5'), 73);
  assert.deepEqual(readBar('D4!/4 -/4 F4+A4?/8'), [{ step: 0, steps: 4, notes: [62], loud: 1.25 }, { step: 8, steps: 8, notes: [65, 69], loud: 0.6 }]);
  assert.throws(() => readBar('D4/8'), /8 steps/);
  assert.throws(() => readBar('H4/16'), /Not a note/);
  assert.throws(() => readBar('Q/16', true), /Not a drum/);
});

test('every part of a theme has a bar for each bar of the theme', () => {
  for (const [name, t] of Object.entries(THEMES)) {
    for (const [id, list] of Object.entries({ ...t.parts })) assert.equal(list.length, t.bars, `${name} ${id}`);
    for (const [id, list] of Object.entries(t.extra ?? {})) assert.equal(list.length, t.bars, `${name} extra ${id}`);
    for (const s of t.starts ?? []) assert.ok(s < t.bars);
  }
});

test('notes are in order and begin inside their theme', () => {
  for (const [name, t] of Object.entries(THEMES)) {
    const list = notes(t);
    assert.ok(list.every((n, i) => !i || n.at >= list[i - 1].at), name);
    assert.ok(list[0].at >= 0 && list.at(-1).at < t.bars * barSeconds(t), name);
  }
});

test('every note has a recording close to its pitch', () => {
  for (const n of everyNote) {
    assert.ok(MIX[n.instrument], say(n));
    assert.ok(Math.abs(pick(n.instrument, n.note).shift) <= 5, `${say(n)} is ${pick(n.instrument, n.note).shift} semitones from its recording`);
  }
});

test('held notes end before their recording does', () => {
  for (const n of everyNote.filter(n => MIX[n.instrument][2])) {
    const { takes, shift } = pick(n.instrument, n.note);
    for (const [, length] of takes) assert.ok(n.length <= length / 2 ** (shift / 12), `${say(n)} lasts ${n.length.toFixed(2)} s`);
  }
});

test('recordings follow each other in the sample file without overlapping', () => {
  const takes = Object.values(SAMPLES).flatMap(i => i.flatMap(([, ...t]) => t));
  let end = CLICK + 0.1;
  for (const [start, length] of takes) {
    assert.ok(start >= end, `${start}`);
    end = start + length;
  }
  const bytes = statSync(new URL('../assets/music/samples.mp3', import.meta.url)).size;
  // 96 kilobits a second.
  assert.ok(Math.abs(bytes / 12000 - end) < 1, `${bytes} bytes for ${end.toFixed(1)} s`);
  assert.ok(bytes < 4e6);
});

test('the fight theme lasts longer than a round and every instrument is used', () => {
  assert.ok(THEMES.fight.bars * barSeconds(THEMES.fight) > 62);
  assert.deepEqual(Object.keys(SAMPLES).filter(id => !everyNote.some(n => n.instrument === id)), []);
  assert.deepEqual(Object.keys(SAMPLES).sort(), Object.keys(MIX).sort());
});

test('the music follows the match', () => {
  const m = createMatch(), at = (phase, phaseT = 0) => Object.assign(m, { phase, phaseT });
  assert.equal(cue(m, true).theme, 'title');
  assert.deepEqual(cue(m, false), { theme: 'fight', start: 0, extra: false });
  at('fight');
  m.fighters[1].hp *= 0.2;
  assert.equal(cue(m, false).extra, true);
  m.fighters[0].wins = 1;
  at('roundEnd');
  assert.equal(cue(m, false).theme, null);
  at('roundEnd', 70);
  assert.equal(cue(m, false).theme, 'round');
  Object.assign(m.fighters[1], { wins: 1, hp: 1000 });
  m.round = 3;
  at('intro');
  assert.deepEqual(cue(m, false), { theme: 'fight', start: 2, extra: true });
  m.fighters[1].wins = 2;
  at('roundEnd', 70);
  assert.equal(cue(m, false).theme, 'demon');
  at('matchEnd');
  assert.equal(cue(m, false).theme, 'demon');
  m.fighters[0].wins = 2;
  assert.equal(cue(m, false).theme, 'draw');
  m.fighters[1].wins = 1;
  assert.equal(cue(m, false).theme, 'saint');
  at('matchEnd', 700);
  assert.equal(cue(m, false).theme, 'title');
});

test('the longest ending is over before the title theme returns', () => {
  const m = Object.assign(createMatch(), { phase: 'matchEnd' });
  m.fighters[0].wins = 2;
  // The ending starts 120 steps before the match result.
  const steps = Math.max(...['saint', 'demon', 'draw'].map(n => THEMES[n].bars * barSeconds(THEMES[n]))) * 60 - 120;
  m.phaseT = Math.floor(steps);
  assert.notEqual(cue(m, false).theme, 'title');
});
