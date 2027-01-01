// Padre Pio: dark habit, grey beard, fingerless gloves with a wound on each hand, and a rope belt.
import { ball, hoop, mixColor, noise2, Sculpture, smooth } from './engine.mjs';
import { bareLegs, cloth, gown, hand, robe, rope, sandal, SIDES, skinOf } from './parts.mjs';
import { beardLine, comb, human, TALL_FACE, JAW, longBeard, outline, whiskers } from './head.mjs';
import { LINKS, REST } from './rest.mjs';

const HABIT = [0.33, 0.2, 0.125], skin = skinOf([[0.85, 0.62, 0.48], [0.7, 0.46, 0.34]], 0.75);
const GREY = [[0.42, 0.4, 0.38], [0.85, 0.83, 0.8]];

function body() {
  const s = new Sculpture(REST);
  bareLegs(s, skin, HABIT);
  robe(s, cloth(HABIT, { shift: 2 }), {
    hood: cloth(HABIT.map(c => c * 0.8), { across: 0.28, down: 0.3, depth: 1.3, shift: 6 }), sleeve: 26, wide: 5.2,
    arm: cloth(HABIT, { across: 0.13, down: 0.42, depth: 1.8, shift: 8 }),
  });
  return s.mesh(0.6, LINKS);
}

const { head, hair } = human({
  age: 0.75, gaunt: 0.35, smile: -0.2, frown: 0.35, brow: 1.15, tone: [[0.82, 0.63, 0.54], [0.72, 0.51, 0.43]],
  eyes: { open: 0.95, color: [0.24, 0.15, 0.1] }, nose: { length: 0.25, width: 1.1, bridge: 0.4, tip: 1.1, out: 0.15 }, lips: { full: 0.8, color: [0.58, 0.36, 0.32] },
}, {
  origin: REST.head.origin, rest: REST.head, fine: TALL_FACE,
  // His hair has receded at the temples.
  scalp: { line: outline([[3.9, 7.2], [2.2, 5.6], [1.9, 4], [1.9, 2.6], [1.5, 1.5], [1.2, -1.5], [0.35, -1.6], [0.3, 0.9], [-0.7, 1.75], [-2.2, 1.3], [-3, -0.4], [-3.1, -2.6], [-3.9, -4], [-12, -4.3], [-12, 12], [4, 12]]), thick: 0.4,
    roots: [0.5, 0.45, 0.41], colors: GREY, grey: 0.25, count: 4200, flow: comb({ part: 0.1 }), length: 1.7, lift: t => 0.04 + 0.2 * t, steps: 5, width: 0.095, seed: 7 },
  beard: { line: beardLine(-0.2), thick: 0.4, mass: longBeard(1.6, 2.1), roots: [0.45, 0.4, 0.37], colors: GREY, grey: 0.3, count: 4200, flow: whiskers, length: ([x, y]) => (y > -4.4 ? 1.3 : 2.1), lift: t => 0.04 + 0.3 * t, steps: 5, width: 0.1, wave: 0.3, seed: 8, ...JAW },
  brow: { colors: [[0.3, 0.28, 0.27], [0.75, 0.73, 0.7]], thick: 1.25, long: 1.25, count: 240 },
});

/** The glove leaves the fingers bare and shows the wound on the back and the palm. */
function glovedHand(b) {
  const glove = {
    color: (x, y, z) => mixColor([0.2, 0.12, 0.08], [0.33, 0.21, 0.14], noise2(x, y, z)),
    bump: (x, y, z) => (noise2(x * 1.5, y * 1.5, z * 1.5) - 0.5) * 0.14, rough: 0.9, kind: 2,
  };
  const wound = { color: (x, y, z) => mixColor([0.5, 0.03, 0.03], [0.25, 0.01, 0.01], smooth(0.3, 0.7, noise2(x * 2, y * 2, z * 2))), rough: 0.25 };
  return hand(b, {
    style: skin, extra: (s, on) => {
      s.add(on, ball([0, 16.1, 0], [1.5, 2.6, 2.95]), glove, 0.25);
      s.add(on, hoop([0, 14.9, 0], 1.55, 0.5), glove, 0.4);
      for (const q of [-1, 1]) s.add(on, ball([q * 1.3, 16.5, 0], [0.42, 0.95, 0.85]), wound, 0.15);
    },
  });
}

const WHITE = [[0.6, 0.57, 0.5], [0.97, 0.95, 0.9]];
export const rest = REST;
export const pieces = {
  body: [body],
  detail: [head, ...SIDES.flatMap(b => [() => glovedHand(b), () => sandal(b, skin)]), () => rope(0, WHITE), () => rope(1, WHITE), () => rope(2, WHITE)],
  hair: [hair],
  cloth: [() => gown({ length: 38.5, color: () => HABIT, pleats: 15 })],
};
