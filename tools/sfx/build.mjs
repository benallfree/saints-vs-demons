// Makes the game's sound effect file from the recordings in library.mjs. Usage: npm run sfx (needs ffmpeg).
// Every take is mixed to mono, trimmed, levelled and joined into assets/sfx/effects.mp3.
// src/sfx/samples.js says where each one starts.
import { execFile, execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { folder } from './fetch.mjs';
import { locate, SOUNDS, takes } from './library.mjs';

const RATE = 44100, GAP = 0.09, PEAK = 0.89, LOUD = -14;
const path = url => fileURLToPath(new URL(url, import.meta.url));
const run = promisify(execFile);

async function decode(id, { from = 0, filter }, seconds) {
  const cut = from ? ['-ss', String(from), '-t', String(seconds)] : [];
  const { stdout: raw } = await run('ffmpeg', ['-v', 'error', '-nostdin', ...cut, '-i', folder + locate(id).file, '-ac', '1', '-ar', String(RATE), ...(filter ? ['-af', filter] : []), '-f', 'f32le', '-'], { encoding: 'buffer', maxBuffer: 1 << 28 });
  return new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
}

const top = x => x.reduce((a, v) => Math.max(a, Math.abs(v)), 0);

/** Cuts the silence at both ends, keeps at most `seconds`, and fades the cut ends. */
function trim(all, { seconds, sharp }, { from, reverse }) {
  const peak = top(all), first = from === undefined ? Math.max(0, all.findIndex(v => Math.abs(v) > peak * (sharp ? 0.12 : 0.03)) - Math.round(RATE * 0.001)) : 0;
  const last = Math.min(all.findLastIndex(v => Math.abs(v) > peak * 0.006) + 1, first + Math.round(seconds * RATE));
  const out = all.slice(first, last), length = out.length / RATE;
  if (reverse) out.reverse();
  // A sound cut out of the middle of a recording needs longer fades than one that begins by itself.
  const fadeIn = Math.round(RATE * (from ? 0.02 : 0.001)), fadeOut = Math.round(RATE * (reverse ? 0.02 : Math.min(length * 0.5, length < seconds * 0.98 ? 0.02 : 0.6)));
  for (let i = 0; i < fadeIn; i++) out[i] *= i / fadeIn;
  for (let i = 0; i < fadeOut; i++) out[out.length - 1 - i] *= (i / fadeOut) ** 1.5;
  return out;
}

/** The loudest 50 ms in decibels, with low notes counted less, as the ear does. */
function loudness(x) {
  const k = Math.exp((-2 * Math.PI * 110) / RATE), size = Math.round(RATE * 0.05), squares = new Float64Array(x.length + 1);
  let low = 0;
  for (let i = 0; i < x.length; i++) {
    low = x[i] * (1 - k) + low * k;
    squares[i + 1] = squares[i] + (x[i] - low) ** 2;
  }
  let most = 0;
  for (let i = 0; i + size <= x.length || i === 0; i += size >> 2) most = Math.max(most, (squares[Math.min(x.length, i + size)] - squares[i]) / size);
  return 10 * Math.log10(most + 1e-12);
}

function level(x) {
  const gain = Math.min(10 ** ((LOUD - loudness(x)) / 20), PEAK / top(x));
  return x.map(v => v * gain);
}

/** Seconds from the start to the loudest 10 ms. */
function peakAt(x) {
  const size = Math.round(RATE * 0.01);
  let most = -1, at = 0;
  for (let i = 0; i < x.length; i += size) {
    const e = x.subarray(i, i + size).reduce((a, v) => a + v * v, 0);
    if (e > most) [most, at] = [e, i / RATE];
  }
  return at;
}

const jobs = Object.entries(SOUNDS).flatMap(([name, sound]) => takes(sound).map(([id, options]) => ({ name, sound, id, options, key: JSON.stringify([id, options, sound.seconds, !!sound.sharp]) })));
const queue = [...jobs];
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let j; (j = queue.shift());) j.x = level(trim(await decode(j.id, j.options, j.sound.seconds), j.sound, j.options));
}));

const index = {}, parts = [], placed = {};
let at = 0;
const add = x => {
  const start = at, gap = new Float32Array(Math.round(RATE * GAP));
  parts.push(x, gap);
  at += x.length + gap.length;
  return start / RATE;
};
// A click at a known time. MP3 decoders add a short delay that differs between browsers, and the game measures it here.
const click = new Float32Array(Math.round(RATE * 0.3));
click.fill(0.9, Math.round(RATE * 0.1), Math.round(RATE * 0.1) + 12);
add(click);
for (const { name, x, key } of jobs) {
  placed[key] ??= [+add(x).toFixed(4), +(x.length / RATE).toFixed(3), +peakAt(x).toFixed(2)];
  (index[name] ??= []).push(placed[key]);
}

const all = new Float32Array(at);
let o = 0;
for (const p of parts) { all.set(p, o); o += p.length; }
mkdirSync(path('../../assets/sfx/'), { recursive: true });
const mp3 = path('../../assets/sfx/effects.mp3');
rmSync(mp3, { force: true });
execFileSync('ffmpeg', ['-v', 'error', '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '96k', '-map_metadata', '-1', mp3], { input: Buffer.from(all.buffer) });
const rows = Object.entries(index).map(([name, list]) => `  ${name}: ${JSON.stringify(list)},`).join('\n');
writeFileSync(path('../../src/sfx/samples.js'), `// Made by tools/sfx/build.mjs. Each sound lists its takes, and a take is [start second, length, seconds until it is loudest].
export const CLICK = 0.1;
export const SAMPLES = {\n${rows}\n};\n`);
console.log(`${Object.keys(index).length} sounds, ${Object.keys(placed).length} takes, ${(at / RATE).toFixed(0)} seconds, ${(statSync(mp3).size / 1e6).toFixed(2)} MB`);
