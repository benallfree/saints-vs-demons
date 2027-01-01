// Measures how far a recording is from the pitch it should have.
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) [re[i], re[j]] = [re[j], re[i]];
  }
  for (let size = 2; size <= n; size <<= 1) {
    const a = (-2 * Math.PI) / size, half = size >> 1;
    for (let k = 0; k < half; k++) {
      const c = Math.cos(a * k), s = Math.sin(a * k);
      for (let i = k; i < n; i += size) {
        const j = i + half, r = re[j] * c - im[j] * s, m = re[j] * s + im[j] * c;
        re[j] = re[i] - r; im[j] = im[i] - m;
        re[i] += r; im[i] += m;
      }
    }
  }
}

/** `cents` is the offset from `note`, `fit` how clearly it stands out, and `octave` the semitones off when another pitch fits far better. */
export function tuning(x, rate, note) {
  const n = 1 << 17, re = new Float64Array(n), im = new Float64Array(n);
  const from = Math.min(Math.round(rate * 0.15), x.length >> 3), length = Math.min(x.length - from, n / 2);
  for (let i = 0; i < length; i++) re[i] = x[from + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / length));
  fft(re, im);
  const size = new Float64Array(n / 2);
  let total = 0;
  for (let i = 0; i < n / 2; i++) total += size[i] = Math.hypot(re[i], im[i]);
  // The strength of the first 8 overtones of a pitch, less what lies halfway between them, which a pitch an octave lower would hit.
  const near = f => { const b = (f * n) / rate, i = Math.floor(b); return i + 1 < n / 2 ? size[i] + (size[i + 1] - size[i]) * (b - i) : 0; };
  const score = midi => {
    const f = 440 * 2 ** ((midi - 69) / 12);
    let s = 0;
    for (let h = 1; h <= 8; h++) s += Math.sqrt(near(f * h)) - 0.5 * Math.sqrt(near(f * (h - 0.5)));
    return s;
  };
  const best = around => {
    let top = -Infinity, cents = 0;
    for (let c = -60; c <= 60; c++) { const s = score(around + c / 100); if (s > top) { top = s; cents = c; } }
    return { top, cents };
  };
  const here = best(note), mean = Math.sqrt(total / (n / 2)) * 8;
  let octave = 0, most = here.top * 1.25;
  for (let d = -24; d <= 24; d++) {
    if (!d) continue;
    const { top } = best(note + d);
    if (top > most) { most = top; octave = d; }
  }
  return { cents: here.cents, fit: here.top / mean, octave };
}
