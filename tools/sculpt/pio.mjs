// Padre Pio: dark habit, grey beard, fingerless gloves with a wound on each hand, and a rope belt.
import { ball, hoop, mixColor, noise2, Sculpture, smooth } from './engine.mjs';
import { bareLegs, beard, cloth, face, gown, hair, hand, robe, rope, sandal, shortHair, SIDES, skinOf, turned } from './parts.mjs';
import { LINKS, REST } from './rest.mjs';

const HABIT = [0.33, 0.2, 0.125], skin = skinOf([[0.85, 0.62, 0.48], [0.7, 0.46, 0.34]], 0.75);
const grey = (depth = 0.95) => hair([0.4, 0.37, 0.34], [0.86, 0.84, 0.8], 0.6, depth);

function body() {
  const s = new Sculpture(REST);
  bareLegs(s, skin, HABIT);
  robe(s, cloth(HABIT, { shift: 2 }), {
    hood: cloth(HABIT.map(c => c * 0.8), { across: 0.28, down: 0.3, depth: 1.3, shift: 6 }), sleeve: 26, wide: 5.2,
    arm: cloth(HABIT, { across: 0.13, down: 0.42, depth: 1.8, shift: 8 }),
  });
  return s.mesh(0.6, LINKS);
}

function head() {
  const s = new Sculpture({ head: REST.head });
  face(s, { skin, brows: grey(0.5), eyes: [0.22, 0.14, 0.09], smile: -0.25, nose: 1.35, gaunt: 0.5 });
  beard(s, grey(), { size: 0.95, length: 3.5 });
  shortHair(s, grey(0.6), { line: 6.9, thick: 0.4 });
  return s.mesh(0.22, null);
}

/** The glove leaves the fingers bare and shows the wound on the back and the palm. */
function glovedHand(b) {
  const turn = b === 'F' ? 1 : 0.35;
  const glove = {
    color: (x, y, z) => mixColor([0.2, 0.12, 0.08], [0.33, 0.21, 0.14], noise2(x, y, z)),
    bump: (x, y, z) => (noise2(x * 1.5, y * 1.5, z * 1.5) - 0.5) * 0.14, rough: 0.9, kind: 2,
  };
  const wound = { color: (x, y, z) => mixColor([0.5, 0.03, 0.03], [0.25, 0.01, 0.01], smooth(0.3, 0.7, noise2(x * 2, y * 2, z * 2))), rough: 0.25 };
  return hand(b, {
    style: skin, turn, extra: (s, on) => {
      s.add(on, turned(ball([0, 16.1, 0], [1.5, 2.6, 2.95]), turn), glove, 0.25);
      s.add(on, hoop([0, 13.6, 0], 1.75, 0.7), glove, 0.4);
      for (const q of [-1, 1]) s.add(on, turned(ball([q * 1.3, 16.5, 0], [0.42, 0.95, 0.85]), turn), wound, 0.15);
    },
  });
}

const WHITE = [[0.6, 0.57, 0.5], [0.97, 0.95, 0.9]];
export const rest = REST;
export const pieces = {
  body: [body],
  detail: [head, ...SIDES.flatMap(b => [() => glovedHand(b), () => sandal(b, skin)]), () => rope(0, WHITE), () => rope(1, WHITE), () => rope(2, WHITE)],
  cloth: [() => gown({ length: 38.5, color: () => HABIT, pleats: 15 })],
};
