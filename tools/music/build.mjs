// Makes the game's sample file from the VSCO 2 recordings. Usage: npm run music (needs ffmpeg).
// Every recording is mixed to mono, trimmed to its first sound, tuned, levelled, and joined into assets/music/samples.mp3.
// src/music/samples.js says where each one starts.
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { LIBRARY } from './library.mjs';
import { recordings } from './fetch.mjs';
import { tuning } from './tuning.mjs';

const RATE = 44100, GAP = 0.12;
/** Instruments whose pitch isn't steady enough to measure, or has none. */
const UNPITCHED = new Set(['drums', 'cymbals', 'timpani', 'timpaniRoll', 'bell', 'swell']);
const SHORT = new Set(['bassShort', 'celloShort', 'violaShort', 'violinShort', 'tromboneShort']);
const path = url => fileURLToPath(url);

function decode(file) {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-nostdin', '-i', path(new URL(encodeURIComponent(file).replaceAll('%2F', '/'), recordings)), '-af', 'pan=mono|c0=0.5*c0+0.5*c1', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
  return new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
}

/** Cuts the silence before the first sound, keeps `seconds`, and fades the cut end. */
function trim(all, seconds) {
  const top = all.reduce((a, x) => Math.max(a, Math.abs(x)), 0);
  let first = all.findIndex(x => Math.abs(x) > top * 0.04);
  first = Math.max(0, first - Math.round(RATE * 0.004));
  const out = all.slice(first, first + Math.round(seconds * RATE));
  const fadeIn = Math.round(RATE * 0.002), fadeOut = Math.round(RATE * Math.min(0.25, seconds / 4));
  for (let i = 0; i < fadeIn; i++) out[i] *= i / fadeIn;
  for (let i = 0; i < fadeOut; i++) out[out.length - 1 - i] *= i / fadeOut;
  return out;
}

/** The loudest 0.2 seconds decides the level, so every note of an instrument is equally loud. */
function level(x, peakOnly) {
  const size = Math.round(RATE * 0.2);
  let sum = 0, best = 0, peak = 0;
  for (let i = 0; i < x.length; i++) {
    sum += x[i] * x[i] - (i >= size ? x[i - size] * x[i - size] : 0);
    best = Math.max(best, sum / size);
    peak = Math.max(peak, Math.abs(x[i]));
  }
  const gain = peakOnly ? 0.8 / peak : Math.min(0.16 / Math.sqrt(best), 0.9 / peak);
  return x.map(v => v * gain);
}

/** Seconds until a note can be heard to begin: a quarter of its loudest, or the loudest moment of a swell. Players start notes at different speeds. */
function attack(x, swell) {
  const size = Math.round(RATE * 0.005), loud = [];
  const upTo = swell ? x.length : Math.min(x.length, RATE);
  for (let i = 0; i + size <= upTo; i += size) loud.push(Math.sqrt(x.subarray(i, i + size).reduce((a, v) => a + v * v, 0) / size));
  const top = Math.max(...loud);
  return swell ? loud.indexOf(top) * 0.005 : Math.min(0.1, loud.findIndex(v => v >= top * 0.25) * 0.005);
}

const index = {}, parts = [], problems = [];
let at = 0;
const add = x => {
  const start = at;
  parts.push(x, new Float32Array(Math.round(RATE * GAP)));
  at += x.length + Math.round(RATE * GAP);
  return start / RATE;
};
// A click at a known time. MP3 decoders add a short delay that differs between browsers, and the game measures it here.
const click = new Float32Array(Math.round(RATE * 0.3));
click.fill(0.9, Math.round(RATE * 0.1), Math.round(RATE * 0.1) + 12);
add(click);

for (const [id, { folder, notes, seconds, cents: known = {} }] of Object.entries(LIBRARY)) {
  index[id] = notes.map(([note, ...takes]) => [note, ...takes.map(take => {
    const all = decode(`${folder}/${take}.wav`), x = trim(all, seconds);
    let cents = known[note] ?? 0;
    if (!UNPITCHED.has(id)) {
      const t = tuning(x, RATE, note);
      console.log(`${id.padEnd(14)} ${String(note).padStart(3)} ${String(t.cents).padStart(4)} cents, fit ${t.fit.toFixed(2)}${t.octave ? ` OCTAVE ${t.octave}` : ''}`);
      // The organ's lower pipes sound one or two octaves below the key.
      if (t.octave && id !== 'organ' && id !== 'pedal') problems.push(`${take} sounds ${t.octave} semitones away from ${note}`);
      // A few cents of drift is how players sound, and short notes can't be measured that finely.
      if (!SHORT.has(id) && Math.abs(t.cents) >= 4) cents = t.cents;
    }
    const y = level(x, UNPITCHED.has(id));
    return [+add(y).toFixed(4), +(y.length / RATE).toFixed(3), cents, +attack(y, id === 'swell').toFixed(3)];
  })]);
}
if (problems.length) console.warn(problems.join('\n'));

const all = new Float32Array(at);
let o = 0;
for (const p of parts) { all.set(p, o); o += p.length; }
const assets = new URL('../../assets/music/', import.meta.url);
mkdirSync(assets, { recursive: true });
const mp3 = path(new URL('samples.mp3', assets));
rmSync(mp3, { force: true });
execFileSync('ffmpeg', ['-v', 'error', '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '96k', '-map_metadata', '-1', mp3], { input: Buffer.from(all.buffer) });
const rows = Object.entries(index).map(([id, notes]) => `  ${id}: ${JSON.stringify(notes)},`).join('\n');
writeFileSync(path(new URL('../../src/music/samples.js', import.meta.url)), `// Made by tools/music/build.mjs. Each instrument lists [MIDI note, ...takes], and a take is [start second, length, cents off pitch, seconds until it is heard].
export const CLICK = 0.1;
export const SAMPLES = {\n${rows}\n};\n`);
console.log(`${(at / RATE).toFixed(0)} seconds, ${(statSync(mp3).size / 1e6).toFixed(2)} MB`);
