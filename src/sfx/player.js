// Plays the recorded sound effects in assets/sfx/effects.mp3.
import { clickAt, room } from '../music/player.js';
import { cameraX, VIEW_W } from '../sim/match.js';
import { choose, echo } from './choose.js';
import { CLICK, SAMPLES } from './samples.js';

/** The most recordings that sound at once. Beyond it the quietest stops. */
export const MOST = 28;
/** The volume of all effects together. */
const LEVEL = 1.45;
/** How far apart a fighter at each edge of the picture sounds, from 0 to 1. */
const WIDTH = 0.6;
/** Bells and chimes keep their pitch. Everything else varies a little each time. */
const STEADY = new Set(['toll', 'clapper', 'chimes', 'shimmer', 'vanish', 'gong', 'gongSoft', 'handbell']);
const MENU = new Set(['menu', 'choose']);

/** Where an event sounds, from left (-1) to right (1). */
export const panOf = (e, m) => (e.x === undefined || !m || e.type === 'ko' || e.type === 'time' ? 0 : Math.max(-1, Math.min(1, ((e.x - cameraX(m)) / VIEW_W) * 2 - 1)) * WIDTH);

/** A take of a sound that isn't the one played last. `last` remembers it for each sound. */
export function pickTake(sound, last, random = Math.random) {
  const count = SAMPLES[sound].length, before = last[sound];
  if (count === 1) return 0;
  const take = before === undefined ? Math.floor(random() * count) : (before + 1 + Math.floor(random() * (count - 1))) % count;
  return (last[sound] = take);
}

export class Effects {
  /** `file` is a promise of the sample file's bytes. `ready` stays false if it doesn't load. */
  constructor(ctx, out, file) {
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.value = LEVEL;
    this.out.connect(out);
    this.ready = false;
    this.voices = new Set();
    this.last = {};
    const reverb = ctx.createConvolver();
    reverb.buffer = room(ctx);
    this.wet = ctx.createGain();
    this.wet.gain.value = 0;
    this.wet.connect(reverb).connect(this.out);
    this.loaded = file.then(bytes => ctx.decodeAudioData(bytes)).then(buffer => {
      this.delay = clickAt(buffer) - CLICK;
      this.buffer = buffer;
      this.ready = true;
    }).catch(e => console.warn(`The game uses its simple sound effects: ${e.message}`));
  }

  /** Plays the sounds of an event and returns them. */
  event(e, m) {
    const cues = choose(e, m);
    this.wet.gain.value = echo(m);
    this.play(cues, panOf(e, m), MENU.has(e.type));
    return cues;
  }

  /** Plays cues from choose.js. Menu sounds go on when a match ends or pauses. */
  play(cues, pan = 0, menu = false) {
    const { ctx } = this, now = ctx.currentTime, panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    panner.connect(this.out);
    panner.connect(this.wet);
    for (const c of cues) {
      const [start, length, loudest] = SAMPLES[c.sound][c.take ?? pickTake(c.sound, this.last)];
      const vary = STEADY.has(c.sound) ? 0 : c.voice ? 0.03 : 0.05;
      const speed = (c.speed ?? 1) * (1 + (Math.random() * 2 - 1) * vary), volume = c.volume * (0.9 + Math.random() * 0.2);
      const at = now + (c.peak === undefined ? c.after ?? 0 : Math.max(0, c.peak - loudest / speed));
      if (c.voice) for (const v of this.voices) if (v.voice === c.voice) this.stop(v, at);
      if (this.voices.size >= MOST) this.stop([...this.voices].reduce((a, b) => (b.volume < a.volume ? b : a)), now);
      const source = ctx.createBufferSource(), gain = ctx.createGain();
      source.buffer = this.buffer;
      source.playbackRate.value = speed;
      gain.gain.value = volume;
      source.connect(gain).connect(panner);
      source.start(at, start + this.delay, length);
      const v = { source, gain, volume, voice: c.voice, menu };
      this.voices.add(v);
      source.onended = () => { this.voices.delete(v); gain.disconnect(); };
    }
  }

  stop(v, at) {
    this.voices.delete(v);
    v.gain.gain.setTargetAtTime(0, at, 0.015);
    v.source.stop(at + 0.1);
  }

  /** Ends the sounds of the match, also those that haven't begun. */
  hush() {
    for (const v of this.voices) if (!v.menu) this.stop(v, this.ctx.currentTime);
  }
}
