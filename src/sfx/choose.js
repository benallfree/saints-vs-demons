// Chooses the recordings for each event of a match. This is the mix: change the numbers here to change what a move sounds like.
import { FIGHTERS } from '../sim/fighters.js';

/** The ground under the fighters on each stage, and how much the place echoes. */
const PLACES = {
  abbey: ['stone', 0.2], calcutta: ['stone', 0.07], battlefield: ['mud', 0.04], heaven: ['stone', 0.16],
  chapel: ['stone', 0.24], ireland: ['grass', 0.03], forest: ['grass', 0.05],
};
/** Each fighter's speaker, and how fast to play them: slower sounds deeper and older. */
export const VOICES = {
  bernard: ['man2', 0.94], pio: ['man2', 0.85], francis: ['man2', 1.04], patrick: ['man1', 0.94], michael: ['man1', 0.88],
  joan: ['woman1', 1.02], teresa: ['woman2', 0.9], skarn: ['demon', 0.95],
};
export const ARMORED = new Set(['joan', 'michael']);

const placeOf = m => PLACES[FIGHTERS[m.fighters[0].id].stage];
export const echo = m => (m ? placeOf(m)[1] : 0);
/** Whether a move strikes with the sword. Joan's special strikes with her banner instead. */
export const withSword = (id, move) => !!FIGHTERS[id].blade && (move.endsWith('HP') || (move === 'special' && id !== 'joan'));

/** One sound at a volume. `after` is the seconds to wait, `peak` the second at which it should be loudest. */
const cue = (sound, volume, more) => ({ sound, volume, ...more });
/** Three notes, one after the other. */
const chord = (volume, gap, speed = 1) => [0, 1, 2].map(take => cue('chimes', volume, { take, speed, after: take * gap }));

/** What a fighter's voice does: Effort, Pain or Death. A new one stops the last one of the same fighter. */
function voice(id, kind, volume) {
  const [speaker, speed] = VOICES[id];
  return cue(speaker + kind, volume, { speed, voice: id });
}
const death = id => [voice(id, 'Death', 0.8), ...(id === 'skarn' ? [cue('demonDeep', 0.5)] : [])];

/** Specials by fighter: the start of the move, the shot if there is one, the hit, and what a block adds. */
const SPECIALS = {
  bernard: {
    start: () => [cue('cloth', 0.3), voice('bernard', 'Effort', 0.4)],
    shot: () => [cue('toll', 0.65, { take: 1 }), cue('clapper', 0.3, { speed: 0.8 }), cue('low', 0.35)],
    hit: () => [cue('clapper', 0.5, { speed: 0.65 }), cue('punchHeavy', 0.65), cue('low', 0.55)],
    block: () => [cue('clapper', 0.3, { speed: 0.9 })],
  },
  teresa: {
    start: () => [cue('cloth', 0.25), cue('shimmer', 0.16)],
    shot: () => [...chord(0.3, 0.07), cue('air', 0.25)],
    hit: () => [...chord(0.34, 0.02, 2), cue('shimmer', 0.25), cue('dull', 0.5), cue('low', 0.25)],
    block: () => [cue('chimes', 0.25, { take: 2, speed: 2 })],
  },
  joan: {
    start: (time, floor) => [cue('ring', 0.4, { speed: 0.9 }), cue('gear', 0.4), voice('joan', 'Effort', 0.55), cue('whooshHeavy', 0.36, { peak: time }), cue('cloth', 0.3, { peak: time }),
      ...[0, 1, 2].map(i => cue(floor, 0.4, { after: time + i * 0.09 }))],
    hit: () => [cue('punchHeavy', 0.8), cue('smack', 0.45), cue('crack', 0.3), cue('cloth', 0.35), cue('low', 0.5)],
    block: () => [cue('dull', 0.45), cue('cloth', 0.25)],
  },
  michael: {
    start: time => [cue('wings', 0.7, { speed: 0.8 }), cue('wings', 0.6, { speed: 0.85, after: 0.3 }), cue('whooshSword', 0.38, { speed: 0.85, peak: time }),
      cue('shimmer', 0.14), voice('michael', 'Effort', 0.5)],
    hit: () => [cue('slice', 0.55), cue('clash', 0.3, { speed: 0.9 }), cue('punchHeavy', 0.8), cue('smack', 0.4), cue('low', 0.5)],
    block: () => [cue('clash', 0.45, { speed: 0.9 })],
  },
  pio: {
    start: time => [cue('cloth', 0.3), cue('whooshHeavy', 0.45, { peak: time })],
    hit: () => [cue('punchHeavy', 0.8), cue('smack', 0.5, { speed: 0.85 }), cue('crack', 0.25), cue('low', 0.4), cue('chimes', 0.14, { take: 0, speed: 0.5 })],
    block: () => [],
  },
  patrick: {
    start: () => [cue('cloth', 0.25), voice('patrick', 'Effort', 0.45)],
    shot: () => [cue('horn', 0.55, { speed: 0.7 }), cue('low', 0.45), cue('rattle', 0.45), cue('hiss', 0.35, { after: 0.08 }), cue('mud', 0.3, { after: 0.05 })],
    hit: () => [cue('bite', 0.6), cue('hiss', 0.35), cue('punchHeavy', 0.55), cue('low', 0.3)],
    block: () => [cue('hiss', 0.3)],
  },
  francis: {
    start: () => [cue('cloth', 0.25), cue('growl', 0.35, { speed: 1.05 })],
    shot: floor => [cue('bark', 0.6, { speed: 0.8 }), cue('growl', 0.45), ...[0, 1, 2].map(i => cue(floor, 0.25, { speed: 1.2, after: 0.1 + i * 0.13 }))],
    hit: () => [cue('bite', 0.65), cue('bark', 0.45, { speed: 0.75 }), cue('growl', 0.3), cue('punch', 0.6), cue('low', 0.3)],
    block: () => [cue('growl', 0.35)],
  },
  skarn: {
    start: time => [cue('demonRoar', 0.55, { speed: 0.92, voice: 'skarn' }), cue('burst', 0.4, { peak: time }), cue('flames', 0.5, { after: time }), cue('blaze', 0.3, { after: time * 0.5 })],
    hit: () => [cue('burst', 0.55), cue('punchHeavy', 0.8), cue('crack', 0.3), cue('low', 0.6)],
    block: () => [cue('burst', 0.35)],
  },
};

function swing(e, floor, random) {
  const time = FIGHTERS[e.id].moves[e.move].startup / 60;
  if (e.move === 'special') return SPECIALS[e.id].start(time, floor);
  const speed = (e.id === 'skarn' ? 0.88 : 1) * (e.move.endsWith('K') ? 0.9 : 1), out = [];
  if (withSword(e.id, e.move)) out.push(cue('whooshSword', 0.32, { peak: time }), cue('ring', 0.09, { peak: time }));
  else if (e.heavy) out.push(cue('whooshHeavy', 0.24, { speed, peak: time }), cue('cloth', 0.08));
  else out.push(cue('whooshLight', 0.18, { speed, peak: time }));
  if (random() < (e.heavy ? 0.6 : 0.12)) out.push(voice(e.id, 'Effort', e.heavy ? 0.34 : 0.24));
  return out;
}

/** The layers of a hit that isn't a special move: the body, the slap on the surface, and for heavy ones a crack and a low thump. */
function strike(e) {
  const kick = e.move.endsWith('K');
  if (withSword(e.id, e.move)) return [cue('slice', 0.6), cue('crack', 0.25), cue('punchHeavy', 0.6), cue('low', 0.3)];
  if (!e.heavy) return [cue(kick ? 'kick' : 'punch', 0.65), cue('smack', 0.6, { speed: kick ? 0.85 : 1.05 })];
  return [cue(kick ? 'kick' : 'punchHeavy', 0.85), cue('smack', 0.65, { speed: kick ? 0.72 : 0.85 }), cue('crack', 0.32), cue('low', 0.45),
    ...(e.id === 'skarn' && !kick ? [cue('slice', 0.35)] : [])];
}

function hit(e, victim, random) {
  const out = e.move === 'special' ? SPECIALS[e.id].hit() : strike(e);
  if (ARMORED.has(victim.id)) out.push(cue('plate', e.heavy ? 0.45 : 0.3), ...(e.heavy ? [cue('clank', 0.2)] : []));
  if (victim.ko) out.push(...death(victim.id));
  else if (random() < (e.heavy ? 0.9 : 0.45)) out.push(voice(victim.id, 'Pain', e.heavy ? 0.6 : 0.45));
  return out;
}

function block(e, victim) {
  const k = e.heavy ? 1 : 0.75, out = e.move === 'special' ? SPECIALS[e.id].block() : withSword(e.id, e.move) ? [cue('clash', 0.25)] : [];
  if (ARMORED.has(victim.id)) out.push(cue('plate', 0.75 * k), cue('clank', 0.5 * k), ...(e.heavy ? [cue('anvil', 0.25)] : []));
  else if (victim.id === 'skarn' || victim.id === 'patrick') out.push(cue('horn', 0.75 * k), cue('dull', 0.7 * k));
  else out.push(cue('dull', 0.65 * k), cue('smack', 0.2 * k, { speed: 0.7 }), cue('cloth', 0.3 * k));
  if (victim.ko) out.push(...death(victim.id));
  return out;
}

/** After a knockout Skarn laughs if he won, and the wolf howls if Francis did. */
function flourish(m) {
  const id = m.fighters[m.roundWinner]?.id;
  if (id === 'skarn') return [cue('demonLaugh', 0.6, { after: 1.5, voice: 'skarn' })];
  return id === 'francis' ? [cue('howl', 0.35, { after: 1.4 })] : [];
}

/** The sounds to play for an event, as a list of cues. `m` is the match, which the menu sounds don't need. */
export function choose(e, m, random = Math.random) {
  const floor = m && placeOf(m)[0], worn = ARMORED.has(e.id) ? 'gear' : 'cloth', big = e.id === 'skarn' ? 0.82 : 1;
  switch (e.type) {
    case 'swing': return swing(e, floor, random);
    case 'shot': return SPECIALS[e.id].shot(floor);
    case 'hit': return hit(e, m.fighters[e.target], random);
    case 'block': return block(e, m.fighters[e.target]);
    case 'vanish': return e.back ? [cue('chimes', 0.16, { take: 2, speed: 1.5, after: 0.12 }), cue(floor, 0.3, { after: 0.14 })] : [cue('vanish', 0.35), cue('air', 0.5)];
    case 'jump': return [cue(worn, 0.2), cue('whooshLight', 0.08, { speed: 0.8 }), ...(e.id === 'michael' ? [cue('wings', 0.35)] : []), ...(random() < 0.3 ? [voice(e.id, 'Effort', 0.2)] : [])];
    case 'land': return [cue(floor, 0.34, { speed: big }), cue(worn, 0.1)];
    case 'thud': return [cue('body', 0.85, { speed: big }), cue('low', 0.4), cue(floor, 0.4, { speed: 0.85 }), cue(worn === 'gear' ? 'clatter' : 'cloth', 0.35)];
    case 'round': return [cue('toll', 0.45, { take: 1, speed: 0.75 }), cue('gongSoft', 0.3)];
    case 'fight': return [cue('gong', 0.6), cue('low', 0.9), cue('anvil', 0.2)];
    case 'ko': return [cue('gong', 0.7, { speed: 0.8 }), cue('low', 0.85, { speed: 0.75 }), cue('thunder', 0.6), ...flourish(m)];
    case 'time': return [cue('toll', 0.5, { take: 1 }), cue('toll', 0.5, { take: 1, after: 1 })];
    case 'menu': return [cue('tick', 0.3)];
    case 'choose': return [cue('tick', 0.35), cue('handbell', 0.4)];
  }
  return [];
}
