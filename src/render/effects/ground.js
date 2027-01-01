// What the floor of each stage gives off: the color of its dust, and the bits that fly up. Colors are screen colors.
import { CHIP, PUFF } from './particles.js';

const LEAF = true, BIT = false;
/** dust is its color, haze how thick it is, and bits are [color, whether it is a blade or a leaf], more often the earlier ones. */
const GROUNDS = {
  abbey: { dust: [0.56, 0.55, 0.64], haze: 0.42, bits: [[[0.36, 0.35, 0.4], BIT]], loose: 0.35 },
  calcutta: { dust: [0.8, 0.67, 0.49], haze: 0.55, bits: [[[0.5, 0.38, 0.26], BIT]], loose: 0.45 },
  battlefield: { dust: [0.66, 0.56, 0.45], haze: 0.62, bits: [[[0.2, 0.135, 0.09], BIT], [[0.27, 0.19, 0.12], BIT], [[0.52, 0.46, 0.23], LEAF]], loose: 1 },
  heaven: { dust: [1, 0.97, 0.93], haze: 0.5, bits: [], loose: 0 },
  chapel: { dust: [0.68, 0.59, 0.49], haze: 0.4, bits: [[[0.4, 0.34, 0.28], BIT]], loose: 0.25 },
  ireland: { dust: [0.58, 0.57, 0.43], haze: 0.34, bits: [[[0.25, 0.4, 0.1], LEAF], [[0.19, 0.13, 0.08], BIT], [[0.36, 0.48, 0.16], LEAF]], loose: 1 },
  forest: { dust: [0.72, 0.66, 0.48], haze: 0.62, bits: [[[0.52, 0.3, 0.1], LEAF], [[0.24, 0.17, 0.1], BIT], [[0.4, 0.42, 0.13], LEAF]], loose: 0.8 },
};
const any = (from, to) => from + Math.random() * (to - from);

export class Ground {
  constructor(particles) {
    this.particles = particles;
    this.set('abbey');
  }

  set(stage) {
    this.kind = GROUNDS[stage] ?? GROUNDS.abbey;
  }

  /** Dust from the floor at x. wide is how far apart it starts, push which way it goes, and strong how hard the blow was. */
  dust(x, { count = 6, wide = 10, push = 0, strong = 1, y = 2, size = 1 } = {}) {
    const { dust, haze } = this.kind;
    for (let i = 0; i < count; i++) {
      const tone = any(0.92, 1.04), side = count > 1 ? (i / (count - 1)) * 2 - 1 : 0, front = i % 3 > 0;
      this.particles.add(PUFF, [x + side * wide + any(-3, 3), y + any(1, 5), front ? any(16, 26) : any(-26, -15)], [side * strong * any(0.5, 1.3) + push * any(0.5, 1), any(0.15, 0.5) * strong, 0], {
        life: any(26, 48), size: any(13, 21) * size, grow: 2.3, color: dust.map(c => c * tone), alpha: haze * any(1.1, 1.7), drag: 0.93, fall: -0.004, spin: any(-0.012, 0.012), rise: 0.12,
      });
    }
  }

  /** Bits of earth, grass, leaves or stone that fly up. */
  bits(x, count, { push = 0, strong = 1, y = 1, wide = 6 } = {}) {
    const { bits, loose } = this.kind;
    for (let i = 0; i < count; i++) {
      if (Math.random() > loose) continue;
      const [color, leaf] = bits[Math.floor(Math.random() ** 1.4 * bits.length)];
      this.particles.add(CHIP, [x + any(-wide, wide), y + any(0, 3), any(-16, 22)], [push * any(0.4, 1.2) + any(-0.9, 0.9) * strong, any(0.9, 2.9) * strong, any(-0.5, 0.5)], {
        life: any(34, 62), size: leaf ? any(1.3, 2.3) : any(0.9, 2.9), long: leaf ? any(2.2, 3.4) : any(0.8, 1.3), color: color.map(c => c * any(0.8, 1.2)),
        fall: leaf ? 0.07 : 0.16, drag: leaf ? 0.95 : 0.99, spin: any(-0.35, 0.35), wander: leaf ? 0.05 : 0, bounce: leaf ? 0 : 0.3, rise: 0.02,
      });
    }
  }
}
