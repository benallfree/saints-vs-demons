// All sound is made here with Web Audio. Nothing is sampled.
const NOTE = n => 55 * 2 ** (n / 12);

// The tune is 4 bars in A minor, 16 steps a bar. Numbers are semitones above low A, and - is a rest.
const BASS = '0 - 0 0 - 0 12 - 0 - 0 0 - 7 10 - -4 - -4 -4 - -4 8 - -4 - -4 -4 - 3 7 - -7 - -7 -7 - -7 5 - -7 - -7 -7 - 0 3 - -5 - -5 -5 - -5 7 - -5 - -5 -5 - -1 2 -'.split(' ');
const LEAD = '24 - - 27 - - 31 - 32 - 31 - 27 - 26 - 27 - - 32 - - 36 - 34 - 32 - 31 - 27 - 29 - - 32 - - 36 - 39 - 36 - 32 - 29 - 31 - - 35 - - 38 - 41 - 38 - 35 - 31 -'.split(' ');
const CHORDS = [[24, 27, 31], [20, 24, 27], [17, 20, 24], [19, 23, 26]];
const STEP = 60 / 138 / 4;

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.position = 0;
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
      this.musicBus.gain.value = 0.45;
      this.musicBus.connect(this.out);
      const size = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, size, size);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < size; i++) data[i] = Math.random() * 2 - 1;
      this.next = this.ctx.currentTime + 0.1;
      setInterval(() => this.schedule(), 50);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  toggle() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.55;
  }

  quiet(on) {
    if (this.musicBus) this.musicBus.gain.setTargetAtTime(on ? 0.1 : 0.45, this.ctx.currentTime, 0.1);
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

  event(e) {
    if (!this.ctx) return;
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

  schedule() {
    const now = this.ctx.currentTime;
    if (this.next < now - 0.5) this.next = now + 0.05;
    while (this.next < now + 0.2) {
      const i = this.position % 128, bar = Math.floor(i / 16) % 4, s = i % 64, beat = i % 16;
      const o = { at: this.next, out: this.musicBus };
      if (BASS[s] !== '-') this.tone('sawtooth', NOTE(+BASS[s]), NOTE(+BASS[s]), STEP * 1.5, 0.42, o);
      // The lead rests the first time through.
      if (i >= 64 && LEAD[s] !== '-') this.tone('square', NOTE(+LEAD[s]), NOTE(+LEAD[s]), STEP * 2.6, 0.16, o);
      if (beat === 0) for (const n of CHORDS[bar]) this.tone('triangle', NOTE(n), NOTE(n), STEP * 15, 0.16, { ...o, attack: 0.08 });
      if (beat % 8 === 0 || beat === 10) this.tone('sine', 150, 42, 0.13, 0.9, o);
      if (beat % 8 === 4) this.hiss('bandpass', 1900, 1100, 0.13, 0.5, { ...o, q: 0.7 });
      if (beat % 2 === 0) this.hiss('highpass', 7500, 7000, 0.03, 0.14, o);
      this.next += STEP;
      this.position++;
    }
  }
}
