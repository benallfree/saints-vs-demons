import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { test } from 'node:test';
import { aiInput, createAI } from '../src/sim/ai.js';
import { FIGHTERS, SAINTS } from '../src/sim/fighters.js';
import { createMatch, stepMatch } from '../src/sim/match.js';
import { choose, VOICES } from '../src/sfx/choose.js';
import { panOf, pickTake } from '../src/sfx/player.js';
import { CLICK, SAMPLES } from '../src/sfx/samples.js';

const always = () => 0, never = () => 1;
const names = cues => cues.map(c => c.sound);
const inMatch = (saint, change = () => {}) => { const m = createMatch({ saint }); change(m); return m; };
const swing = (id, move) => ({ type: 'swing', x: 300, id, move, heavy: !!FIGHTERS[id].moves[move].heavy });
/** A hit or block by one fighter on the other. */
const contact = (type, id, move) => ({ type, x: 320, id, move, heavy: !!FIGHTERS[id].moves[move].heavy, target: id === 'skarn' ? 0 : 1 });
const check = (cues, say) => {
  assert.ok(cues.length, `${say} is silent`);
  for (const c of cues) {
    assert.ok(SAMPLES[c.sound], `${say} uses ${c.sound}`);
    assert.ok(c.take === undefined || SAMPLES[c.sound][c.take], `${say} uses take ${c.take} of ${c.sound}`);
    assert.ok(c.volume > 0 && c.volume <= 1, `${say} plays ${c.sound} at ${c.volume}`);
  }
};

test('every move of every fighter has sounds for its swing, its hit and its block', () => {
  for (const saint of SAINTS) for (const id of [saint, 'skarn']) for (const move of Object.keys(FIGHTERS[id].moves)) for (const random of [always, never]) {
    const m = inMatch(saint);
    check(choose(swing(id, move), m, random), `${id} ${move} swing`);
    check(choose(contact('hit', id, move), m, random), `${id} ${move} hit`);
    check(choose(contact('block', id, move), m, random), `${id} ${move} block`);
  }
});

test('whole matches send only events that have sounds', () => {
  for (const saint of SAINTS) {
    const m = createMatch({ saint }), ais = [createAI('normal', 5), createAI('normal', 6)], seen = new Set();
    for (let i = 0; i < 12000 && m.phase !== 'matchEnd'; i++) {
      stepMatch(m, ais.map((ai, k) => aiInput(ai, m, k)));
      for (const e of m.events) { check(choose(e, m), `${saint} ${e.type}`); seen.add(e.type); }
    }
    for (const type of ['round', 'fight', 'swing', 'hit', 'thud', 'land', 'jump']) assert.ok(seen.has(type), `${saint} had no ${type}`);
  }
  check(choose({ type: 'menu' }), 'menu');
  check(choose({ type: 'choose' }), 'choose');
  check(choose({ type: 'time', x: 0 }, inMatch('pio')), 'time');
});

test('each special move has its own sound', () => {
  const sounds = Object.keys(FIGHTERS).map(id => {
    const m = inMatch(id === 'skarn' ? 'tolliver' : id), special = FIGHTERS[id].moves.special;
    const events = [swing(id, 'special'), ...(special.shot ? [{ type: 'shot', x: 300, id }] : []), ...(special.teleport ? [{ type: 'vanish', x: 300, id }] : [])];
    return [id, new Set(events.flatMap(e => names(choose(e, m, never))))];
  });
  const own = { tolliver: 'toll', teresa: 'chimes', joan: 'gear', michael: 'wings', pio: 'vanish', patrick: 'rattle', francis: 'bark', skarn: 'flames' };
  for (const [id, set] of sounds) for (const [other, sound] of Object.entries(own)) assert.equal(set.has(sound), id === other, `${id} and ${sound}`);
});

test('swords, fists, armour and cloth sound different', () => {
  const joan = inMatch('joan'), teresa = inMatch('teresa');
  assert.ok(names(choose(contact('hit', 'joan', 'standHP'), joan)).includes('slice'));
  assert.ok(!names(choose(contact('hit', 'joan', 'standLP'), joan)).includes('slice'));
  assert.ok(!names(choose(contact('hit', 'teresa', 'standHP'), teresa)).includes('slice'));
  assert.ok(names(choose(contact('block', 'skarn', 'standHP'), joan)).includes('plate'));
  assert.ok(names(choose(contact('block', 'skarn', 'standHP'), teresa)).includes('dull'));
  const layers = move => choose(contact('hit', 'teresa', move), teresa, never).length;
  assert.ok(layers('standHP') > layers('standLP'));
});

test('a fighter cries out with their own voice, and differently when knocked out', () => {
  for (const saint of SAINTS) {
    const e = contact('hit', 'skarn', 'standHP'), voice = VOICES[saint][0];
    assert.ok(names(choose(e, inMatch(saint), always)).includes(`${voice}Pain`));
    const last = names(choose(e, inMatch(saint, m => { m.fighters[0].ko = true; }), always));
    assert.ok(last.includes(`${voice}Death`) && !last.includes(`${voice}Pain`));
  }
});

test('landings follow the ground of the stage', () => {
  const ground = saint => choose({ type: 'land', x: 300, id: saint }, inMatch(saint))[0].sound;
  assert.deepEqual(SAINTS.map(ground), SAINTS.map(s => ({ joan: 'mud', patrick: 'grass', francis: 'grass' })[s] ?? 'stone'));
});

test('a take never plays twice in a row', () => {
  const last = {};
  for (const sound of ['punch', 'whooshLight', 'demonDeep']) {
    let before = -1;
    for (let i = 0; i < 200; i++) {
      const take = pickTake(sound, last);
      assert.ok(take !== before && SAMPLES[sound][take], `${sound} ${take}`);
      before = take;
    }
  }
});

test('sounds come from the side where they happen', () => {
  const m = inMatch('joan'), [a, b] = m.fighters;
  assert.ok(panOf({ type: 'hit', x: a.x }, m) < 0 && panOf({ type: 'hit', x: b.x }, m) > 0);
  assert.equal(panOf({ type: 'ko', x: 0 }, m), 0);
  assert.equal(panOf({ type: 'menu' }), 0);
});

test('effects follow each other in the file, and contact sounds begin at once', () => {
  const spans = [...new Map(Object.values(SAMPLES).flat().map(t => [t[0], t])).values()].sort((a, b) => a[0] - b[0]);
  let end = CLICK + 0.1;
  for (const [start, length] of spans) {
    assert.ok(start >= end, `${start}`);
    end = start + length;
  }
  const bytes = statSync(new URL('../assets/sfx/effects.mp3', import.meta.url)).size;
  // 96 kilobits a second.
  assert.ok(Math.abs(bytes / 12000 - end) < 1, `${bytes} bytes for ${end.toFixed(1)} s`);
  assert.ok(bytes < 2.1e6);
  for (const sound of ['smack', 'crack', 'plate', 'clank', 'clash', 'dull', 'horn']) for (const t of SAMPLES[sound]) assert.ok(t[2] <= 0.07, `${sound} is loudest after ${t[2]} s`);
});
