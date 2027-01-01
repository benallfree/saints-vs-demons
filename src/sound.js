// Starts the music in src/music/ and the recorded sound effects in src/sfx/. If the effects don't load, it makes simple ones itself.
import { cue } from './music/cue.js';
import { Music } from './music/player.js';
import { Effects } from './sfx/player.js';

const MUSIC = 0.5, MUSIC_PAUSED = 0.12;
/** How far the music dips under an effect, as a share of its volume. */
const DUCK = { hit: 0.6, ko: 0.35, thud: 0.7, block: 0.75, shot: 0.75 };

/** The bytes of a file in assets/. They load while the menu is up, and nothing waits for them. */
function load(file) {
  const bytes = fetch(new URL(`../assets/${file}`, import.meta.url), { priority: 'low' }).then(r => {
    if (!r.ok) throw new Error(`${file} gave status ${r.status}`);
    return r.arrayBuffer();
  });
  bytes.catch(() => {});
  return bytes;
}

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.playing = {};
    this.samples = load('music/samples.mp3');
    this.recordings = load('sfx/effects.mp3');
  }

  /** Browsers only allow sound after a key press or click. */
  unlock() {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.out = this.ctx.createDynamicsCompressor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.55;
      this.out.connect(this.master).connect(this.ctx.destination);
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = MUSIC;
      this.musicBus.connect(this.master);
      this.music = new Music(this.ctx, this.musicBus, this.samples);
      this.effects = new Effects(this.ctx, this.out, this.recordings);
      const size = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, size, size);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < size; i++) data[i] = Math.random() * 2 - 1;
      setInterval(() => this.music.schedule(), 200);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  toggle() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.55;
  }

  /** Lowers the music for the pause menu, or raises it again. Both end the sounds of the match. */
  quiet(on) {
    this.effects?.hush();
    if (this.musicBus) this.musicBus.gain.setTargetAtTime(on ? MUSIC_PAUSED : MUSIC, this.ctx.currentTime, 0.1);
  }

  /** Plays the music that fits the match, or the title theme behind the menus. Call it every frame. */
  follow(match, title) {
    if (!this.music) return;
    const now = { ...cue(match, title), match, round: match.round }, was = this.playing;
    this.playing = now;
    if (now.theme !== was.theme || (now.theme === 'fight' && (now.match !== was.match || now.round !== was.round))) this.music.play(now.theme, now);
    else if (now.extra !== was.extra) this.music.extra(!!now.extra);
  }

  tone(type, from, to, length, volume, { at = this.ctx.currentTime, out = this.out, attack = 0.004 } = {}) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, at);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, to), at + length);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(volume, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0008, at + length);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + length + 0.02);
  }

  hiss(type, from, to, length, volume, { at = this.ctx.currentTime, out = this.out, q = 1 } = {}) {
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noise;
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(from, at);
    f.frequency.exponentialRampToValueAtTime(to, at + length);
    g.gain.setValueAtTime(volume, at);
    g.gain.exponentialRampToValueAtTime(0.0008, at + length);
    s.connect(f).connect(g).connect(this.out === out ? this.out : out);
    s.start(at, Math.random() * 0.5, length + 0.02);
  }

  bell(base, length, volume) {
    for (const [ratio, level] of [[0.5, 0.5], [1, 1], [1.19, 0.5], [1.5, 0.35], [2, 0.45], [2.74, 0.25], [3.76, 0.15]]) {
      this.tone('sine', base * ratio, base * ratio, length / Math.sqrt(ratio), volume * level);
    }
  }

  /** Plays the sound of an event. `m` is the match it belongs to, and menu sounds have none. */
  event(e, m) {
    if (!this.ctx) return;
    if (DUCK[e.type]) this.music.duck(DUCK[e.type]);
    if (this.effects.ready) this.effects.event(e, m);
    else this.simple(e);
  }

  /** The sounds made from tones and noise, for when the recordings haven't loaded. */
  simple(e) {
    switch (e.type) {
      case 'swing':
        if (e.special && e.id === 'skarn') {
          this.tone('sawtooth', 110, 55, 0.5, 0.35);
          this.hiss('lowpass', 300, 2600, 0.5, 0.5);
        } else if (!e.special) this.hiss('bandpass', e.heavy ? 500 : 900, e.heavy ? 1500 : 2200, e.heavy ? 0.16 : 0.09, 0.28, { q: 1.5 });
        break;
      case 'shot': this.bell(330, 1.5, 0.3); break;
      case 'hit':
        this.tone('sine', e.heavy ? 190 : 240, 45, e.heavy ? 0.26 : 0.14, e.heavy ? 0.95 : 0.7);
        this.hiss('lowpass', e.heavy ? 3200 : 4200, 300, e.heavy ? 0.2 : 0.11, 0.7);
        break;
      case 'block':
        this.tone('square', 340, 190, 0.07, 0.16);
        this.hiss('highpass', 2500, 1500, 0.07, 0.3);
        break;
      case 'thud':
        this.tone('sine', 95, 34, 0.3, 0.8);
        this.hiss('lowpass', 700, 90, 0.25, 0.5);
        break;
      case 'land': this.tone('sine', 110, 50, 0.08, 0.25); break;
      case 'round': this.bell(165, 1.8, 0.28); break;
      case 'fight':
        this.bell(220, 1.4, 0.35);
        this.tone('sawtooth', 110, 220, 0.3, 0.2);
        break;
      case 'ko':
        this.bell(82, 3.2, 0.6);
        this.tone('sine', 130, 28, 0.9, 0.9);
        break;
      case 'time': this.bell(247, 1.6, 0.35); break;
      case 'menu': this.tone('square', 440, 440, 0.05, 0.1); break;
      case 'choose': this.bell(440, 0.6, 0.2); break;
    }
  }
}
