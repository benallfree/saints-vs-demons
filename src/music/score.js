// The music: an original score in D minor for a small orchestra, organ and bells. Every bar has 16 steps.
//
// A bar is a list of notes written as name/steps, for example 'D4/8 A4/8'. '-' is a rest, '+' joins notes into a chord,
// '!' after a note makes it louder and '?' makes it softer. Drums use letters instead of note names.

const SEMITONE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const DRUMS = { K: ['drums', 36], S: ['drums', 38], T: ['drums', 54], A: ['drums', 67], R: ['cymbals', 39], G: ['cymbals', 46], W: ['swell', 48], X: ['cymbals', 49] };

/** 'Bb3' to its MIDI number. C4 is 60. */
export function midi(name) {
  const m = /^([A-G])([b#]?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`Not a note: ${name}`);
  return 12 * (+m[3] + 1) + SEMITONE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}

const drum = letter => { if (!DRUMS[letter]) throw new Error(`Not a drum: ${letter}`); return letter; };

/** One written bar as [{ step, steps, notes, loud }], where a drum's notes are its letters. */
export function readBar(text, drums = false) {
  const out = [];
  let step = 0;
  for (const token of text.trim().split(/\s+/)) {
    const m = /^(.+?)([!?]?)\/(\d+)$/.exec(token);
    if (!m) throw new Error(`Can't read "${token}" in "${text}"`);
    const steps = +m[3];
    if (m[1] !== '-') out.push({ step, steps, notes: m[1].split('+').map(n => (drums ? drum(n) : midi(n))), loud: m[2] === '!' ? 1.25 : m[2] === '?' ? 0.6 : 1 });
    step += steps;
  }
  if (step !== 16) throw new Error(`"${text}" has ${step} steps, not 16`);
  return out;
}

// Chords, as the notes the short strings and the held chords use.
const CHORDS = {
  Dm: ['D', 'F', 'A'], D: ['D', 'F#', 'A'], Eb: ['Eb', 'G', 'Bb'], F: ['F', 'A', 'C'], Gm: ['G', 'Bb', 'D'], G: ['G', 'B', 'D'],
  A: ['A', 'C#', 'E'], Bb: ['Bb', 'D', 'F'], C: ['C', 'E', 'G'], Edim: ['E', 'G', 'Bb'], Bbm: ['Bb', 'Db', 'F'],
};
const low = (pitch, from) => { let n = midi(pitch + '0'); while (n < from) n += 12; return n; };
/** The chord's root, third and fifth, with the root the lowest one from `from` up. */
const stack = (chord, from) => { const r = low(CHORDS[chord][0], from); return [r, ...CHORDS[chord].slice(1).map(p => low(p, r))]; };
/** The chord's three notes packed into the octave above `from`, so held chords move little from one to the next. */
const close = (chord, from) => CHORDS[chord].map(p => low(p, from)).sort((a, b) => a - b);

/**
 * A repeated figure that follows the chords: each character is a step, '.' is a rest, 1 is the root, 3 the third, 5 the
 * fifth and 8 the octave. ' after a digit accents it.
 */
function figure(chords, pattern, from, top = 127) {
  const marks = [...pattern.replaceAll(' ', '').matchAll(/([.1358])('?)/g)];
  if (marks.length !== 16) throw new Error(`"${pattern}" has ${marks.length} steps, not 16`);
  return chords.map(c => {
    const [r, t, f] = stack(c, from), at = { 1: r, 3: t, 5: f, 8: r + 12 > top ? r : r + 12 };
    return marks.flatMap(([, d, accent], step) => (d === '.' ? [] : [{ step, steps: 1, notes: [at[d]], loud: accent ? 1.3 : 0.85 }]));
  });
}
/** Each chord held for its whole bar, or for as many steps as given. */
const held = (chords, from, steps = 16) => chords.map(c => [{ step: 0, steps, notes: close(c, from), loud: 1 }]);
const roots = (chords, from, steps = 16) => chords.map(c => [{ step: 0, steps, notes: [low(CHORDS[c][0], from)], loud: 1 }]);
/** Chords struck in a rhythm written like a figure, with x for a hit. */
const struck = (chords, rhythm, from) => chords.map(c => [...rhythm.replaceAll(' ', '')].flatMap((x, step) => (x === '.' ? [] : [{ step, steps: 2, notes: close(c, from), loud: 1 }])));

const bars = (...texts) => texts.map(t => readBar(t));
const beat = (...texts) => texts.map(t => readBar(t, true));
const times = (n, list) => Array.from({ length: n }, () => list).flat();
const rest = n => Array.from({ length: n }, () => []);
const words = s => s.split(' ');

/** Joins sections, filling instruments a section leaves out with rests. */
function join(sections) {
  const ids = new Set(sections.flatMap(s => Object.keys(s.parts))), parts = {};
  for (const id of ids) parts[id] = sections.flatMap(s => {
    const p = s.parts[id] ?? rest(s.bars);
    if (p.length !== s.bars) throw new Error(`${id} has ${p.length} bars in a section of ${s.bars}`);
    return p;
  });
  return { bars: sections.reduce((n, s) => n + s.bars, 0), parts };
}

// Fight theme

const MARCH = words('Dm Dm Bb C Dm Dm Gm A'), HYMN = words('Bb F C Dm Bb F Gm A'), ANSWER = words('Dm Dm Bb C Dm Bb Gm A');
const PIT = words('Dm Eb Dm Edim Dm Eb Gm A'), VIGIL = words('Gm Dm Eb Bb Gm Dm A A'), RETURN = words('Bb F C Dm Bb C Dm A');

const RUN = "1'1 5 1 3'1 5 1 1'1 5 1 3 1 5'1", DRIVE = "1'.. 1'.. 1 . 1'.. 1'.. 1 .";
const KICKS = 'K/6 K?/4 K/6', HITS = 'K/4 S/4 K?/2 K/2 S/4', FILL = 'K/4 S/4 S?/1 S?/1 S/1 S/1 S!/2 S!/2';

const march = {
  bars: 8,
  parts: {
    bassShort: figure(MARCH, DRIVE, 27), celloShort: figure(MARCH, RUN, 43, 61),
    horn: bars('D3/6 A3/2 G3/4 F3/4', 'E3/4 F3/2 E3/2 D3/8', 'D3/6 F3/2 Bb3/4 A3/4', 'G3/8 E3/4 C3/4', 'D3/6 A3/2 C4/4 Bb3/4', 'A3/6 G3/2 F3/8', 'G3/4 A3/4 Bb3/4 D4/4', 'C#4/12 A3/4'),
    tuba: roots(MARCH, 33, 8),
    timpani: bars('D3!/6 D3/6 D3/4', 'D3!/12 A2/2 A2/2', 'Bb2!/6 Bb2/10', 'C3!/12 C3/2 C3/2', 'D3!/6 D3/6 D3/4', 'D3!/12 A2/2 A2/2', 'G2!/6 G2/10', 'A2!/4 A2/4 A2/2 A2/2 A2/2 A2!/2'),
    drums: beat('K+X/6 K?/4 K/6', KICKS, KICKS, HITS, HITS, HITS, HITS, FILL),
  },
};
const hymn = {
  bars: 8,
  parts: {
    bassShort: figure(HYMN, DRIVE, 27), celloShort: figure(HYMN, RUN, 43, 61),
    organ: held(HYMN, 57, 15), pedal: roots(HYMN, 34, 15),
    trumpet: bars('D5/8 C5/4 Bb4/4', 'A4/6 Bb4/2 C5/8', 'C5/4 D5/4 E5/8', 'F5/6 E5/2 D5/8', 'F5/8 D5/4 F5/4', 'A5/8 G5/4 F5/4', 'G5/6 F5/2 D5/4 Bb4/4', 'E5/8 C#5/8'),
    trombone: held(HYMN, 50, 14),
    timpani: bars('Bb2!/8 Bb2/8', '-/16', 'C3!/8 C3/8', 'D3/8 D3/4 A2/2 A2/2', 'Bb2!/8 Bb2/8', '-/16', 'G2!/8 G2/8', 'A2!/4 A2/4 A2/2 A2/2 A2/2 A2!/2'),
    drums: beat('K+X/4 S/4 K?/2 K/2 S/4', HITS, HITS, HITS, HITS, HITS, HITS, FILL),
    bell: bars('D5/16', '-/16', '-/16', '-/16', 'F5/16', '-/16', '-/16', '-/16'),
  },
};
const answer = {
  bars: 8,
  parts: {
    bassShort: figure(ANSWER, DRIVE, 27), celloShort: figure(ANSWER, RUN, 43, 61),
    violaShort: figure(ANSWER, ". . 1' . . . 3' . . . 5' . . 3 5' .", 57),
    horn: bars('D3/6 A3/2 G3/4 F3/4', 'E3/4 F3/2 E3/2 D3/8', 'D3/6 F3/2 Bb3/4 A3/4', 'G3/8 E3/4 C3/4', 'D3/6 A3/2 C4/4 Bb3/4', 'D4/6 C4/2 Bb3/8', 'Bb3/4 A3/4 G3/4 Bb3/4', 'A3/8 C#4/8'),
    violin: bars('A5/8 F5/8', 'D5/16', 'F5/8 D5/8', 'E5/8 G5/8', 'A5/8 F5/8', 'D5/8 F5/8', 'G5/8 Bb5/8', 'A5/8 E5/8'),
    tuba: roots(ANSWER, 33, 8),
    timpani: bars('D3!/6 D3/6 D3/4', 'D3!/12 A2/2 A2/2', 'Bb2!/6 Bb2/10', 'C3!/12 C3/2 C3/2', 'D3!/6 D3/6 D3/4', 'Bb2!/12 Bb2/2 Bb2/2', 'G2!/6 G2/10', 'A2!/16'),
    drums: beat('K+X/4 S/4 K?/2 K/2 S/4', HITS, HITS, HITS, HITS, HITS, HITS, 'K/4 S/4 R/8'),
  },
};
const pit = {
  bars: 8,
  parts: {
    bassShort: figure(PIT, "1'.. 1'.. 1'. . . 1 . 1'. 1 1", 27), celloShort: figure(PIT, "1'.. 1'.. 1'. . . 3 . 5'. 3 1", 43, 61),
    trombone: bars('D3!/3 D3!/3 Eb3/2 D3/8', 'Eb3!/3 Eb3!/3 G3/2 Bb3/8', 'A3/6 Ab3/2 F3/8', 'E3/6 G3/2 C#3/8', 'D3!/3 D3!/3 F3/2 A3/8', 'Bb3/6 G3/2 Eb3/8', 'D3/4 G3/4 Bb3/8', 'A3/8 C#3/4 E3/4'),
    tuba: roots(PIT, 33, 6),
    bell: bars('D4/16', '-/16', '-/16', '-/16', 'D4/16', '-/16', '-/16', '-/16'),
    timpani: bars('D3!/3 D3!/3 D3!/10', 'Eb3!/3 Eb3!/3 Eb3!/10', 'D3!/3 D3!/3 D3!/10', 'E3!/3 E3!/3 E3!/10', 'D3!/3 D3!/3 D3!/10', 'Eb3!/3 Eb3!/3 Eb3!/10', 'G2!/3 G2!/3 G2!/10', 'A2!/3 A2!/3 A2/2 A2/2 A2/2 A2/2 A2!/2'),
    drums: beat('K+G/3 K/7 A?/6', 'K/3 K/7 A?/6', 'K/3 K/7 A?/6', 'K/3 K/7 A?/6', 'K/3 K/7 A?/6', 'K/3 K/7 A?/6', 'K/3 K/7 A?/6', 'K/3 K/5 W/8'),
  },
};
const vigil = {
  bars: 8,
  parts: {
    organ: held(VIGIL, 57, 15), pedal: roots(VIGIL, 34, 15), cello: held(VIGIL, 43, 15),
    viola: bars('D4/8 Bb3/8', 'A3/12 D4/4', 'G4/8 Eb4/8', 'F4/12 D4/4', 'Bb4/8 A4/4 G4/4', 'F4/8 A4/8', 'E4/8 G4/8', 'A4/16'),
    horn: [...rest(4), ...bars('G3/8 Bb3/8', 'A3/8 F3/8', 'E3/8 C#3/8', 'E3/16')],
    bassShort: [...rest(4), ...figure(VIGIL.slice(4, 6), "1'... 1... 1... 1...", 27), ...figure(VIGIL.slice(6), "1'. 1. 1. 1. 1'. 1. 1. 1.", 27)],
    celloShort: [...rest(6), ...figure(VIGIL.slice(6), "1'1 1 1 3'1 1 1 5'1 1 1 3'1 1 1", 43, 61)],
    bell: bars('D5/16', '-/16', 'G4/16', '-/16', 'D5/16', '-/16', 'A4/16', '-/16'),
    timpaniRoll: [...rest(6), ...bars('A2?/16', 'A2/16')],
    drums: beat('K+X?/16', 'K?/16', 'K?/16', 'K?/16', 'K/8 K?/8', 'K/8 K?/8', 'K/4 K/4 K/4 K/4', 'K/4 K/4 W/8'),
  },
};
const comeback = {
  bars: 8,
  parts: {
    bassShort: figure(RETURN, DRIVE, 27), celloShort: figure(RETURN, RUN, 43, 61),
    organ: held(RETURN, 57, 15), pedal: roots(RETURN, 34, 15),
    trumpet: bars('D5/8 C5/4 Bb4/4', 'A4/6 Bb4/2 C5/8', 'C5/4 D5/4 E5/8', 'F5/6 E5/2 D5/8', 'F5/8 D5/4 F5/4', 'G5/8 E5/4 G5/4', 'A5/12 F5/4', 'E5/8 -/8'),
    violin: bars('D5/8 C5/4 Bb4/4', 'A4/6 Bb4/2 C5/8', 'C5/4 D5/4 E5/8', 'F5/6 E5/2 D5/8', 'F5/8 D5/4 F5/4', 'G5/8 E5/4 G5/4', 'A5/12 F5/4', 'E5/8 C#5/8'),
    horn: bars('Bb3/8 D4/8', 'C4/16', 'C4/8 G3/8', 'A3/16', 'Bb3/8 D4/8', 'C4/8 E4/8', 'D4/16', 'C#4/8 A3/8'),
    trombone: held(RETURN, 50, 14),
    timpani: bars('Bb2!/8 Bb2/8', 'F2/8 F2/8', 'C3!/8 C3/8', 'D3/8 D3/4 A2/2 A2/2', 'Bb2!/8 Bb2/8', 'C3!/8 C3/8', 'D3!/6 D3/6 D3/4', 'A2!/4 A2/4 A2/2 A2/2 A2/2 A2!/2'),
    drums: beat('K+X/4 S/4 K?/2 K/2 S/4', HITS, HITS, HITS, 'K+X/4 S/4 K?/2 K/2 S/4', HITS, HITS, FILL),
    bell: bars('D5/16', '-/16', '-/16', '-/16', 'D5/16', '-/16', 'A4/16', '-/16'),
  },
};
const ORDER = [march, hymn, answer, pit, vigil, comeback], ALL = [MARCH, HYMN, ANSWER, PIT, VIGIL, RETURN].flat();

// What the final round, or a fighter low on health, adds on top.
const extra = {
  violinShort: figure(ALL, "1'3 5 3 8'5 3 5 1'3 5 3 8'5 3 5", 72, 88),
  violaShort: [...figure([...MARCH, ...HYMN], "1'. 1 1 . 1 1'. 1'. 1 1 . 1 1'.", 57), ...rest(8), ...figure([...PIT, ...VIGIL, ...RETURN], "1'. 1 1 . 1 1'. 1'. 1 1 . 1 1'.", 57)],
  tromboneShort: struck(ALL, 'x..x..x. ........', 48),
  drums: ALL.map((_, i) => readBar(i % 8 === 7 ? 'T/2 T/2 T/2 T/2 S/2 S/2 S!/2 S!/2' : 'T/2 T?/2 T+A?/2 T?/2 T/2 T?/2 T+A?/2 K+T?/2', true)),
  bell: roots(ALL, 67).map((bar, i) => (i % 4 === 2 ? bar : [])),
};

/** One bar before the fight theme, so that its first beat lands as the round begins. */
const pickup = { timpaniRoll: bars('A2/16'), drums: beat('-/4 W/12'), celloShort: bars('A2/2 A2/2 A2/2 A2/2 A2!/2 A2!/2 A2!/2 A2!/2'), bassShort: bars('A1/4 A1/4 A1/2 A1/2 A1!/2 A1!/2') };

// Title theme

const TITLE = words('Dm Bb Gm A Dm F C A Bb C Dm Bb Gm Eb A A');
const title = {
  bars: 16,
  parts: {
    pedal: roots(TITLE, 34, 15), organ: [...held(TITLE.slice(0, 8), 57, 15), ...held(TITLE.slice(8), 60, 15)],
    cello: [...roots(TITLE.slice(0, 8), 40, 15), ...rest(8)],
    celloShort: [...rest(8), ...figure(TITLE.slice(8, 14), '1. 5. 3. 5. 1. 5. 3. 5.', 43, 61), ...figure(TITLE.slice(14), '1. 1. 3. 1. 5. 3. 1. 1.', 43, 61)],
    horn: [...bars('D3/8 A3/8', 'F3/12 G3/4', 'Bb3/8 G3/8', 'E3/8 C#3/4 E3/4', 'F3/8 A3/8', 'C4/12 A3/4', 'G3/8 E3/8', 'A3/12 -/4'), ...bars('D3/16', 'E3/16', 'F3/16', 'D3/16', 'Bb3/16', 'Bb3/16', 'A3/16', 'A3/12 -/4')],
    viola: [...rest(4), ...bars('A3/16', 'C4/16', 'E4/16', 'E4/12 -/4'), ...bars('F4/16', 'G4/16', 'A4/16', 'F4/16', 'D4/16', 'G4/16', 'E4/16', 'E4/12 -/4')],
    violin: [...rest(8), ...bars('D5/8 F5/8', 'E5/12 G5/4', 'A5/8 F5/4 D5/4', 'Bb5/8 A5/4 F5/4', 'G5/8 Bb5/8', 'G5/12 Eb5/4', 'E5/8 C#5/8', 'E5/12 -/4')],
    bell: bars('D5/16', '-/16', '-/8 D5?/8', '-/16', 'D5/16', '-/16', '-/8 G4?/8', 'A4/16', 'D5/16', '-/16', 'D5/16', '-/16', 'G4/16', '-/16', 'A4/16', 'A4?/16'),
    timpani: [...rest(8), ...bars('Bb2/16', 'C3/16', 'D3/16', 'Bb2/16', 'G2/16', 'Eb3/16', 'A2/16', '-/8 A2/4 A2/4')],
    drums: beat('K+G?/16', '-/16', '-/16', '-/16', 'K?/16', '-/16', '-/16', '-/8 W?/8', 'K+X?/16', '-/16', 'K/16', '-/16', 'K/16', '-/16', 'K/16', '-/16'),
  },
};

// Endings. The ones for the match open with a 2-second bar under the last announcement of the round.

const round = {
  bars: 2,
  parts: {
    trumpet: bars('G4/2 A4/2 D5/12', '-/16'), horn: bars('Bb3/2 C4/2 D4/12', '-/16'), trombone: bars('G3+D4/2 A3+E4/2 D3+A3/12', '-/16'),
    tuba: bars('G2/2 A2/2 D2/12', '-/16'), timpani: bars('G2/2 A2/2 D3!/12', '-/16'), bell: bars('-/4 D5/12', '-/16'), drums: beat('S/2 S/2 K+X/12', '-/16'),
  },
};
const leadIn = {
  bars: 1,
  parts: { timpaniRoll: bars('A2/16'), drums: beat('K/8 W/8'), organ: bars('A3+E4/15 -/1'), pedal: bars('A2/15 -/1'), celloShort: bars('A2/2 A2/2 C#3/2 C#3/2 E3/2 E3/2 A3!/2 A3!/2'), horn: bars('E3/8 A3/8') },
};
const SAINT = words('D G A D D'), DEMON = words('Dm Eb Bbm Dm Dm');
const saint = {
  bars: 5,
  parts: {
    organ: [...held(SAINT.slice(0, 4), 57, 15), []], pedal: [...roots(SAINT.slice(0, 4), 34, 15), []], trombone: [...held(SAINT.slice(0, 4), 50, 15), []],
    trumpet: bars('F#5/8 E5/4 D5/4', 'B4/8 D5/8', 'C#5/4 D5/4 E5/8', 'F#5/16', '-/16'),
    violin: bars('A5/8 A5/4 F#5/4', 'G5/8 B5/8', 'A5/8 C#6/8', 'D6/16', '-/16'),
    horn: bars('D4/8 A3/8', 'B3/8 D4/8', 'E4/8 C#4/8', 'D4/16', '-/16'),
    bell: bars('D5/8 A4/8', 'D5/8 G4/8', 'E5/8 A4/8', 'D5/16', 'D5?/16'),
    timpani: bars('D3!/16', 'G2/16', 'A2/8 A2/4 A2/4', 'D3!/16', '-/16'), drums: beat('K+X/16', 'K/16', 'K/8 W/8', 'K+X/16', '-/16'),
  },
};
const demon = {
  bars: 5,
  parts: {
    pedal: [...roots(DEMON.slice(0, 4), 34, 15), []], organ: [...held(DEMON.slice(0, 4), 46, 15), []], tuba: [...roots(DEMON.slice(0, 4), 33, 14), []],
    trombone: bars('D3/6 D3/2 F3/4 D3/4', 'Eb3/8 Bb3/8', 'Bb3/8 Ab3/4 F3/4', 'D3/16', '-/16'),
    horn: bars('A3/8 F3/8', 'G3/16', 'F3/8 Db4/8', 'A3/16', '-/16'),
    celloShort: [...figure(DEMON.slice(0, 3), "1'. 1. 1. 1. 1'. 1. 3. 1.", 43, 61), ...bars('D3!/16', '-/16')],
    bell: bars('D4/16', '-/16', '-/16', 'D4/16', 'D4?/16'),
    timpani: bars('D3!/6 D3/2 D3/8', 'Eb3!/6 Eb3/2 Eb3/8', 'Bb2!/6 Bb2/2 Bb2/8', 'D3!/16', '-/16'), drums: beat('K+G/16', 'K/16', 'K/8 K/8', 'K+X/16', '-/16'),
  },
};

/**
 * `loop` themes repeat all their bars without a gap. `extra` can be faded in over a theme. `pickup` is a bar played once
 * before it, and `starts` are the bars a round may begin at.
 */
export const THEMES = {
  title: { bpm: 72, loop: true, ...title },
  fight: { bpm: 140, loop: true, ...join(ORDER), extra, pickup, starts: [0, 8, 16] },
  round: { bpm: 120, ...round },
  saint: { bpm: 120, ...join([leadIn, saint]) },
  demon: { bpm: 120, ...join([leadIn, demon]) },
  draw: { bpm: 120, ...join([leadIn, round]) },
};

/** A theme's notes as [{ at, length, instrument, note, loud, extra }] in seconds from its first bar, in time order.
 * A chord's notes are softer, so that a chord is about as loud as a single note. */
export function notes(theme) {
  const step = 60 / theme.bpm / 4, out = [];
  const read = (parts, offset, more) => {
    for (const [id, list] of Object.entries(parts)) list.forEach((bar, b) => {
      for (const n of bar) for (const pitch of n.notes) {
        const [instrument, note] = id === 'drums' ? DRUMS[pitch] : [id, pitch];
        out.push({ at: (b * 16 + n.step) * step + offset, length: n.steps * step, instrument, note, loud: n.loud / Math.sqrt(id === 'drums' ? 1 : n.notes.length), extra: more });
      }
    });
  };
  read(theme.parts, 0, false);
  if (theme.extra) read(theme.extra, 0, true);
  return out.sort((a, b) => a.at - b.at);
}
/** The same for the pickup bar. */
export const pickupNotes = theme => (theme.pickup ? notes({ bpm: theme.bpm, parts: theme.pickup }) : []);
export const barSeconds = theme => 240 / theme.bpm;
