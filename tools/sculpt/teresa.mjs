// Mother Teresa: white sari with a blue border, sandals and a rosary with a cross.
import { ball, chain, clamp, mix, mixColor, noise, noise2, rod, Sculpture, sheet, slab, smooth } from './engine.mjs';
import { bareLegs, BROWN, cloth, face, gown, hair, hand, robe, sandal, SIDES, skinOf } from './parts.mjs';
import { LINKS, REST } from './rest.mjs';

const WHITE = [0.93, 0.93, 0.95], BLUE = [0.1, 0.25, 0.72], skin = skinOf([[0.8, 0.57, 0.43], [0.63, 0.41, 0.3]], 1);
/** The border of the sari: one wide and two narrow stripes, by distance from the edge. */
const border = d => (d < 1.5 && d > 0.2) || (d > 2.1 && d < 2.6) || (d > 3.1 && d < 3.6) ? BLUE : WHITE;

/** The sari crosses the chest from the shoulder on the camera's side to the far hip. */
const sash = (x, y, z) => 19.5 + z * 1.15 + (x > 0 ? 0 : 3) - y;

function body() {
  const s = new Sculpture(REST), wrap = cloth(WHITE, { across: 0.3, down: 0.16, depth: 1.1, paint: (x, y, z) => (y > 0 ? border(sash(x, y, z)) : WHITE) });
  const layered = { ...wrap, bump: (x, y, z) => wrap.bump(x, y, z) + 0.5 * smooth(0, 0.35, sash(x, y, z)) };
  bareLegs(s, skin, WHITE);
  robe(s, layered, { sleeve: 21, wide: 4.5, female: 0.9, arm: cloth(WHITE, { across: 0.13, down: 0.42, depth: 1.5, shift: 3 }) });
  return s.mesh(0.5, LINKS);
}

function head() {
  const s = new Sculpture({ head: REST.head }), edge = ball([8, -1.6, 0], [7.4, 7.8, 5.35]);
  const veil = {
    color: (x, y, z) => {
      const c = border((edge(x, y, z) - 0.15) * 1.25), f = Math.abs(noise2(x * 0.25, y * 0.3, z * 0.3) - 0.5) * 2;
      return c.map(v => v * (0.8 + 0.25 * clamp(f * 1.6)));
    },
    bump: (x, y, z) => (Math.abs(noise2(x * 0.25, y * 0.3, z * 0.3) - 0.5) * 2 - 0.3) * 0.9, rough: 0.9, kind: 2,
  };
  s.add('head', ball([-1.5, 2, 0], [7, 7.2, 6.25]), veil, 1);
  s.add('head', rod([-2.4, -2, 0], [-2.6, -12, 0], 5.9, 6.6), veil, 2);
  s.cut('head', edge, 0.3);
  face(s, { skin, soft: 0.25, brows: hair([0.45, 0.42, 0.4], [0.75, 0.72, 0.7], 0.5, 0.4), eyes: [0.26, 0.17, 0.1], nose: 1.3, smile: 0.25, ears: false, gaunt: 0.55, neck: 3.3 });
  return s.mesh(0.22, null);
}

/** The loose end of the sari, over the head and down the back. */
function veil() {
  return sheet(120, 90, (u, v) => {
    const t = (u - 0.5) * 2, a = t * mix(1.75, 1.45, v), y = 85 - v * 47 - Math.abs(t) * 3 * v, shoulder = smooth(0.12, 0.42, v);
    const wave = Math.sin(t * 10 + noise(u * 4, v * 2, 1) * 4) * (0.15 + v * 0.9), rx = mix(6.4, 8.6, shoulder) + v * 1.5 + wave, rz = mix(6.7, 11.5, shoulder) + wave * 0.6;
    const c = border(Math.min((1 - Math.abs(t)) * 15, (1 - v) * 47 - 0.3)), held = 1 - smooth(0.08, 0.34, v);
    return { p: [-1.6 - Math.cos(a) * rx, y, Math.sin(a) * rz], color: c.map(k => k * mix(0.72, 1.04, clamp(0.5 + wave * 0.5))), rough: 0.92, kind: 2, weights: [['head', held], ['torso', 1 - held]].filter(w => w[1] > 0) };
  });
}

function rosary() {
  const s = new Sculpture(REST), bead = { color: (x, y, z) => mixColor([0.1, 0.05, 0.03], [0.28, 0.15, 0.09], noise(x * 2, y * 2, z * 2)), rough: 0.3 };
  const path = t => [7.4 + Math.sin(t * Math.PI) * 1.3, 1 - Math.sin(t * Math.PI) * 15, 1.5 + t * 6];
  for (let i = 0; i <= 26; i++) s.add('skirt', ball(path(i / 26), i % 6 === 3 ? 0.68 : 0.48), bead, 0.1);
  s.add('skirt', chain([[...path(0.5), 0.2], [9, -17.2, 4.6, 0.2]]), bead, 0.1);
  s.add('skirt', slab([9.1, -19.8, 4.6], [0.35, 2.6, 0.45], 0.15), bead, 0.1);
  s.add('skirt', slab([9.1, -18.8, 4.6], [0.35, 0.45, 1.6], 0.15), bead, 0.1);
  return s.mesh(0.26, null);
}

/** Blue stripes around the hem, and down the front where the cloth overlaps. */
const sari = (a, v) => {
  const d = (1 - v) * 38, across = a - 1.15 + v * 1.1;
  return d < 4.2 ? border(d) : across > 0 && across < 0.55 ? border(across * 8) : WHITE;
};
export const rest = REST;
export const pieces = {
  body: [body],
  detail: [head, ...SIDES.flatMap(b => [() => hand(b, { style: skin, turn: Math.PI / 2, size: 0.9, wrist: 1.5 }), () => sandal(b, skin)]), rosary],
  cloth: [() => gown({ length: 38, color: sari, pleats: 11, deep: 0.65, flare: 4.8, rows: 130, columns: 260 }), veil],
};
