// Saint Francis: brown habit, rope belt, sandals, short beard and a dove on his shoulder.
import { ball, chain, mixColor, noise, rod, Sculpture } from './engine.mjs';
import { bareLegs, beard, cloth, face, gown, hair, hand, robe, rope, sandal, shortHair, SIDES, skinOf, TAN } from './parts.mjs';
import { LINKS, REST } from './rest.mjs';

const HABIT = [0.47, 0.29, 0.17], skin = skinOf(TAN, 0.15), brown = hair([0.15, 0.08, 0.04], [0.42, 0.25, 0.13]);

function body() {
  const s = new Sculpture(REST), wool = cloth(HABIT), sleeves = cloth(HABIT, { across: 0.13, down: 0.4, depth: 1.8, shift: 4 });
  bareLegs(s, skin, HABIT);
  robe(s, wool, { hood: cloth(HABIT.map(c => c * 0.82), { across: 0.28, down: 0.3, depth: 1.2, shift: 9 }), sleeve: 25, wide: 5.6, arm: sleeves });
  return s.mesh(0.6, LINKS);
}

function head() {
  const s = new Sculpture({ head: REST.head });
  face(s, { skin, soft: 0.5, brows: hair([0.18, 0.1, 0.05], [0.42, 0.25, 0.13], 0, 0.4), eyes: [0.34, 0.2, 0.1], smile: 0.9, nose: 1 });
  beard(s, hair([0.15, 0.08, 0.04], [0.42, 0.25, 0.13], 0, 0.6), { size: 0.72 });
  shortHair(s, brown, { line: 5.6, thick: 0.75 });
  return s.mesh(0.22, null);
}

/** A dove, sitting on the shoulder on the camera's side. */
function dove() {
  const s = new Sculpture(REST), plume = {
    color: (x, y, z) => mixColor([0.72, 0.72, 0.76], [0.97, 0.96, 0.94], noise(x * 1.2, y * 3, z * 3)),
    bump: (x, y, z) => (noise(x * 1.5, y * 4, z * 4) - 0.5) * 0.09, rough: 0.8,
  };
  const a = (shape, style = plume, k = 0.4) => s.add('torso', shape, style, k), y = 29.6, z = 9.6;
  a(ball([-0.4, y, z], [2.9, 1.8, 1.7]));
  a(ball([2, y + 2, z], [1.35, 1.3, 1.15]), plume, 1);
  a(rod([1.3, y + 0.6, z], [1.9, y + 1.8, z], 1.25, 1), plume, 0.6);
  a(rod([-2.5, y - 0.1, z], [-6, y - 0.7, z], 1.1, 0.7, 1.4));
  for (const q of [-1, 1]) {
    a(chain([[0.8, y + 0.4, z + q * 1.5, 0.95], [-1.8, y + 0.3, z + q * 1.7, 0.9], [-4.4, y, z + q * 0.9, 0.3]]), plume, 0.25);
    a(ball([2.7, y + 2.3, z + q * 0.95], 0.24), { color: [0.02, 0.02, 0.02], rough: 0.1 }, 0.05);
    a(rod([0, y - 1.5, z + q * 0.6], [0.2, y - 2.9, z + q * 0.6], 0.22, 0.22), { color: [0.75, 0.35, 0.28], rough: 0.6 }, 0.1);
  }
  a(rod([3, y + 1.9, z], [4.3, y + 1.6, z], 0.42, 0.08), { color: [0.35, 0.28, 0.25], rough: 0.5 }, 0.1);
  return s.mesh(0.24, null);
}

const WHITE = [[0.56, 0.52, 0.45], [0.95, 0.92, 0.84]];
export const rest = REST;
export const pieces = {
  body: [body],
  detail: [head, ...SIDES.flatMap(b => [() => hand(b, { style: skin, turn: b === 'F' ? 0.5 : -0.5 }), () => sandal(b, skin)]), () => rope(0, WHITE), () => rope(1, WHITE), () => rope(2, WHITE), dove],
  cloth: [() => gown({ length: 38, color: () => HABIT })],
};
