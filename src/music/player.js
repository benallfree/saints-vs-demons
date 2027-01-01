// Plays the themes in score.js with the recordings in assets/music/samples.mp3.
import { CLICK, SAMPLES } from './samples.js';
import { barSeconds, notes, pickupNotes, THEMES } from './score.js';

/** Notes are handed to the browser this many seconds early, so a busy page or a hidden tab doesn't interrupt the music. */
const AHEAD = 1.6;
/** Recordings begin up to 0.1 seconds before their note, because strings and brass take that long to be heard. */
const EARLIEST = 0.12;

/** Volume, position from left (-1) to right (1), and seconds to fade after a note ends. Without a fade the recording rings out. */
export const MIX = {
  organ: [0.42, 0, 0.12], pedal: [0.34, 0, 0.12],
  bassShort: [0.42, 0.35], celloShort: [0.36, 0.25], violaShort: [0.28, 0.1], violinShort: [0.26, -0.35],
  cello: [0.42, 0.25, 0.1], viola: [0.58, 0.1, 0.1], violin: [0.64, -0.35, 0.1],
  horn: [0.68, -0.25, 0.08], trumpet: [0.64, 0.2, 0.06], trombone: [0.5, 0.35, 0.07], tromboneShort: [0.4, 0.35], tuba: [0.38, 0.3, 0.07],
  bell: [0.42, -0.45], timpani: [0.5, -0.1], timpaniRoll: [0.4, -0.1, 0.1], drums: [0.5, 0], cymbals: [0.32, 0.15], swell: [0.3, 0.15, 0.2],
};

/** The recording closest in pitch to a note, as its takes and the semitones to shift it. */
export function pick(instrument, note) {
  const [root, ...takes] = SAMPLES[instrument].reduce((a, b) => (Math.abs(b[0] - note) < Math.abs(a[0] - note) ? b : a));
  return { takes, shift: note - root };
}

/** The second at which a sample file's first click sounds. MP3 decoders differ, so the files begin with a click at a known time. */
export function clickAt(buffer) {
  const head = buffer.getChannelData(0).subarray(0, Math.round(buffer.sampleRate * 0.25));
  let top = 0;
  for (let i = 1; i < head.length; i++) if (Math.abs(head[i]) > Math.abs(head[top])) top = i;
  return top / buffer.sampleRate;
}

/** The sound of a large stone room: two seconds of fading noise that gets darker. */
export function room(ctx) {
  const length = Math.round(ctx.sampleRate * 2.2), buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buffer.getChannelData(c);
    let smooth = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      smooth += (Math.random() * 2 - 1 - smooth) * (0.5 - 0.42 * Math.sqrt(t));
      d[i] = smooth * (1 - t) ** 3 * Math.min(1, i / (ctx.sampleRate * 0.012));
    }
  }
  return buffer;
}

export class Music {
  /** `file` is a promise of the sample file's bytes. Without it there is no music, and nothing else changes. */
  constructor(ctx, out, file) {
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.connect(out);
    this.wet = ctx.createGain();
    this.wet.gain.value = 0.3;
    const reverb = ctx.createConvolver();
    reverb.buffer = room(ctx);
    this.wet.connect(reverb).connect(out);
    this.run = null;
    this.wanted = null;
    this.buffer = null;
    this.ready = file.then(bytes => ctx.decodeAudioData(bytes)).then(buffer => {
      this.delay = clickAt(buffer) - CLICK;
      this.buffer = buffer;
      if (this.wanted) this.play(...this.wanted);
    }).catch(e => console.warn(`The game has no music: ${e.message}`));
  }

  /** Changes to a theme, fading out the one that's playing. null stops the music. */
  play(name, { start = 0, extra = false, fade = 0.25 } = {}) {
    this.wanted = [name, { start, extra, fade }];
    if (!this.buffer) return;
    this.stop(fade);
    if (!name) return;
    const { ctx } = this, theme = THEMES[name], bar = barSeconds(theme);
    const main = ctx.createGain(), more = ctx.createGain();
    main.connect(this.out);
    main.connect(this.wet);
    more.gain.value = extra ? 1 : 0;
    more.connect(main);
    const from = theme.starts ? theme.starts[start % theme.starts.length] * bar : 0;
    const begin = ctx.currentTime + EARLIEST + (theme.pickup ? bar : 0);
    const run = this.run = { theme, main, more, strips: {}, voices: new Set(), takes: {}, list: notes(theme), length: theme.bars * bar, zero: begin - from, next: 0 };
    run.next = run.list.findIndex(n => n.at >= from - 1e-6);
    for (const n of pickupNotes(theme)) this.note(run, n, begin - bar + n.at);
    this.schedule();
  }

  /** Brings the extra parts of the theme in or out. */
  extra(on) {
    if (this.wanted) this.wanted[1].extra = on;
    this.run?.more.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.25);
  }

  stop(fade) {
    const run = this.run, now = this.ctx.currentTime;
    if (!run) return;
    this.run = null;
    run.main.gain.setValueAtTime(1, now);
    run.main.gain.linearRampToValueAtTime(0, now + fade);
    for (const v of run.voices) v.stop(now + fade + 0.01);
    setTimeout(() => run.main.disconnect(), (fade + 0.5) * 1000);
  }

  /** Call this several times a second. */
  schedule() {
    const run = this.run;
    if (!run) return;
    const now = this.ctx.currentTime, until = now + AHEAD;
    for (;;) {
      if (run.next === run.list.length) {
        if (!run.theme.loop) return;
        run.next = 0;
        run.zero += run.length;
      }
      const n = run.list[run.next], at = run.zero + n.at;
      if (at >= until) return;
      run.next++;
      // After a long stall, skip what should already have sounded.
      if (at > now - 0.05) this.note(run, n, Math.max(at, now));
    }
  }

  note(run, n, at) {
    const { ctx } = this, { takes, shift } = pick(n.instrument, n.note), [volume, pan, release] = MIX[n.instrument];
    const turn = (run.takes[n.instrument] = (run.takes[n.instrument] ?? -1) + 1);
    const [start, length, cents, attack] = takes[turn % takes.length];
    const key = n.instrument + (n.extra ? '+' : '');
    const strip = run.strips[key] ??= (() => {
      const g = ctx.createGain(), p = ctx.createStereoPanner();
      g.gain.value = volume;
      p.pan.value = pan;
      g.connect(p).connect(n.extra ? run.more : run.main);
      return g;
    })();
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = this.buffer;
    const rate = source.playbackRate.value = 2 ** ((shift - cents / 100) / 12);
    const swell = n.instrument === 'swell', skip = swell ? Math.max(0, attack - n.length) : 0;
    // Small differences in volume keep repeated notes from sounding mechanical.
    gain.gain.value = n.loud * (1 + 0.08 * Math.sin(turn * 2.4));
    if (release) {
      gain.gain.setValueAtTime(gain.gain.value, at + n.length);
      gain.gain.setTargetAtTime(0, at + n.length, release);
    }
    source.connect(gain).connect(strip);
    source.start(Math.max(ctx.currentTime, swell ? at : at - attack / rate), start + this.delay + skip, length - skip);
    if (release) source.stop(at + n.length + release * 6);
    run.voices.add(source);
    source.onended = () => { run.voices.delete(source); gain.disconnect(); };
  }

  /** Dips the music for a moment so that a hit stands out. */
  duck(depth) {
    const g = this.out.gain, now = this.ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setTargetAtTime(depth, now, 0.008);
    g.setTargetAtTime(1, now + 0.1, 0.12);
  }
}
