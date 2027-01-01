// The Archangel Michael: gold and silver armour, blue cloak, white wings, sandals and a sword of light.
import { ball, chain, clamp, hoop, mix, mixColor, noise, noise2, rod, Sculpture, smooth } from './engine.mjs';
import { cape, CAPE_REST, cuirass, face, FAIR, gold, GOLD, gown, hair, hand, leather, panel, PROP_REST, sandal, shortHair, SIDES, sign, skinOf, steel, sword } from './parts.mjs';
import { LINKS, REST } from './rest.mjs';

const BLUE = [0.08, 0.2, 0.62], skin = skinOf([[0.89, 0.66, 0.5], [0.76, 0.51, 0.38]]), blond = hair([0.5, 0.33, 0.13], [0.95, 0.8, 0.48]);

function body() {
  const s = new Sculpture(REST);
  cuirass(s, steel, gold, { muscled: true });
  for (const b of SIDES) {
    const q = sign(b), arm = 'arm' + b, fore = 'fore' + b, thigh = 'thigh' + b, shin = 'shin' + b;
    s.add(arm, rod([0, -1, 0], [0, 15, 0], 3, 2.8), skin, 1.6);
    s.add(arm, ball([-1.9, 9.2, 0], [2.6, 4.8, 3]), skin, 0.6);
    s.add(arm, ball([1.9, 8.6, 0], [2.4, 5.2, 2.9]), skin, 0.6);
    s.add(arm, hoop([0, 9.5, 0], 3.9, 0.7), gold, 0.2);
    // Winged shoulder plates: three rows of gold feathers over a silver cap.
    s.add(arm, ball([-0.2, -0.4, q * 1.5], [5.5, 4.9, 5.4]), steel, 0.4);
    for (let row = 0; row < 3; row++) for (let i = 0; i < 5; i++) {
      const a = (i - 2) * 0.55, r = 4.6 + row * 0.5;
      s.add(arm, rod([Math.sin(a) * r, -2.6 + row * 2.3, q * (1.2 + Math.cos(a) * r)], [Math.sin(a) * (r + 1.6), 1.4 + row * 2.5, q * (1.4 + Math.cos(a) * (r + 1.1))], 1.15, 0.3), gold, 0.12);
    }
    s.add(arm, chain([[-1.5, -4, q * 2, 1.1], [-3.5, -7, q * 4, 0.7], [-7, -9, q * 5, 0.15]]), gold, 0.3);
    s.add(fore, rod([0, -0.5, 0], [0, 13, 0], 3.1, 2.1), skin, 1.4);
    s.add(fore, ball([0.2, 4, q * 1.2], [2.9, 5.4, 2.4]), skin, 0.6);
    s.add(fore, rod([0, 4, 0], [0, 12.6, 0], 3.35, 2.45), gold, 0.15);
    for (const [y, r] of [[4, 3.4], [8, 3.05], [12.6, 2.5]]) s.add(fore, hoop([0, y, 0], r, 0.55), steel, 0.15);
    s.add(thigh, rod([0, 0, 0], [0, 20, 0], 5.5, 3.7), steel, 1.8);
    s.add(thigh, ball([-2.1, 9.3, 0], [3.5, 8.4, 3.6]), steel, 0.8);
    s.add(thigh, hoop([0, 15.5, 0], 4, 0.55), gold, 0.2);
    s.add(shin, ball([-1.6, 0, 0], [3.5, 3.9, 3.5]), gold, 0.4);
    s.add(shin, rod([-3.6, 1.5, 0], [-4.6, -3.4, 0], 1.3, 0.2), gold, 0.3);
    s.add(shin, rod([0, 3.4, 0], [0, 18.5, 0], 3.5, 2.4), steel, 0.5);
    s.add(shin, ball([1.7, 7.5, 0], [2.6, 5.4, 2.9]), steel, 0.8);
    s.add(shin, rod([-3, 4, 0], [-2.1, 18, 0], 0.75, 0.55), gold, 0.3);
    for (const [y, r] of [[4.2, 3.55], [18.4, 2.5]]) s.add(shin, hoop([0, y, 0], r, 0.6), gold, 0.15);
    s.add('foot' + b, ball([0, 1, 0], [2.2, 2.2, 2.2]), skin, 0.8);
  }
  return s.mesh(0.5, LINKS);
}

function head() {
  const s = new Sculpture({ head: REST.head });
  face(s, { skin, soft: 0.25, brows: hair([0.45, 0.29, 0.12], [0.75, 0.55, 0.28], 0, 0.5), eyes: [0.15, 0.36, 0.62], nose: 0.95, neck: 4.5, lips: [0.66, 0.38, 0.32] });
  shortHair(s, blond, { line: 5.2, thick: 0.9, back: -5 });
  // Long locks, swept back.
  for (let i = 0; i < 17; i++) {
    const a = 1.25 + (i / 16) * (Math.PI * 2 - 2.5), x = Math.cos(a), z = Math.sin(a), n = noise(i * 1.7, 4, 2), side = Math.abs(z);
    s.add('head', chain([[x * 4.8 - 0.8, 6, z * 4.2, 1.6], [x * 6.4 - 1.6, 1.8, z * 5.9, 1.5], [x * 6.6 - 2.3 - n, -4, z * 6.1, 1.35], [x * 7.6 - 2.5 - n * 2, -9 - n * 3, z * (6.4 + n), 0.95], [x * 8.6 - 3.4, -13 - n * 3, z * 7.4, 0.12]]), blond, 0.35 + side * 0.1);
  }
  for (let i = 0; i < 6; i++) s.add('head', chain([[3.6, 6.4, (i - 2.5) * 1.3, 1.1], [1.5, 7.9, (i - 2.5) * 1.35, 1.05], [-3, 7.9, (i - 2.5) * 1.5, 1]]), blond, 0.5);
  s.add('head', hoop([-1, 4.9, 0], 6.55, 0.42, 1.03, 0.95, -0.05), gold, 0.12);
  return s.mesh(0.27, null);
}

// Each wing is sculpted once, upright, and turned by its own bone.
const WING_REST = Object.fromEntries([['F', -1], ['B', 1]].map(([b, q]) => ['wing' + b, { origin: [-90, 0, q * 40], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }]));
function wing(b) {
  const s = new Sculpture(WING_REST), on = 'wing' + b, q = sign(b);
  const bow = t => (t < 0.45 ? [-16 * (t / 0.45), 21 * (t / 0.45)] : [-16 - 21 * ((t - 0.45) / 0.55), 21 + 9 * Math.sin(((t - 0.45) / 0.55) * 1.7)]);
  const feather = (from, angle, long, wide, layer) => {
    const d = [Math.cos(angle), Math.sin(angle)], end = [from[0] + d[0] * long, from[1] + d[1] * long], z = q * layer;
    const look = {
      color: (x, y) => {
        const along = (x - from[0]) * d[0] + (y - from[1]) * d[1], across = (x - from[0]) * d[1] - (y - from[1]) * d[0];
        const barb = 0.92 + 0.08 * Math.sin((along + Math.abs(across) * 0.9) * 3.2);
        return mixColor([0.99, 0.98, 0.96], [0.68, 0.74, 0.86], clamp(smooth(0.55, 0, along / long) * 0.55 + smooth(0.25, 0.05, Math.abs(across)) * 0.3)).map(c => c * barb);
      },
      rough: 0.75,
    };
    const mid = [mix(from[0], end[0], 0.55) + d[1] * 0.9, mix(from[1], end[1], 0.55) - d[0] * 0.9];
    s.add(on, rod([from[0], from[1], z], [mid[0], mid[1], z], wide * 0.75, wide, 0.42), look, 0.12);
    s.add(on, rod([mid[0], mid[1], z], [end[0], end[1], z - q * 0.5], wide, wide * 0.45, 0.42), look, 0.12);
  };
  for (const [count, size, wide, layer] of [[17, 1, 2.1, 0], [15, 0.62, 1.9, 1], [13, 0.34, 1.7, 1.9]]) {
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1), from = bow(0.06 + t * 0.94), angle = mix(-1.45, -3.55, t ** 1.25);
      feather(from, angle, mix(17, 37, smooth(0, 0.9, t)) * size, wide, layer + (i % 2) * 0.35);
    }
  }
  const down = { color: (x, y, z) => mixColor([0.8, 0.83, 0.9], [1, 1, 0.98], noise(x * 1.5, y * 1.5, z * 1.5)), bump: (x, y, z) => (noise2(x * 1.2, y * 1.2, z * 1.2) - 0.5) * 0.5, rough: 0.8, kind: 4 };
  s.add(on, chain(Array.from({ length: 12 }, (_, i) => [...bow(i / 11), q * 1.2, 2.5 - i * 0.12])), down, 0.5);
  return s.mesh(0.42, null);
}

const kilt = (a, v) => {
  const k = (((a * 11) / Math.PI) % 1 + 1) % 1;
  return v > 0.9 || Math.abs(k - 0.5) > 0.44 ? GOLD : v > 0.6 && Math.abs(k - 0.5) < 0.12 && v < 0.75 ? GOLD : mixColor([0.3, 0.17, 0.09], [0.45, 0.27, 0.15], noise2(a * 5, v * 5, 1));
};
const sash = (z, v) => (Math.abs(z) > 0.84 || v > 0.95 || (Math.abs(z) < 0.1 && v > 0.25 && v < 0.75) || (Math.abs(v - 0.4) < 0.025 && Math.abs(z) < 0.45) ? GOLD : BLUE);
const LIGHT = { color: [1, 0.86, 0.4], glow: 1, rough: 0.2 };
export const rest = { ...REST, ...CAPE_REST, sword: PROP_REST.sword, ...WING_REST };
export const pieces = {
  body: [body],
  detail: [head, ...SIDES.flatMap(b => [() => hand(b, { style: skin, shape: b === 'B' ? 'fist' : 'open', turn: b === 'B' ? Math.PI / 2 : 0.9, bare: 12 }), () => sandal(b, skin), () => wing(b)]), () => sword({ length: 43, blade: LIGHT })],
  cloth: [() => gown({ length: 15, flare: 3.4, color: kilt, pleats: 22, deep: 0.35, width: 6.9, rows: 60 }), () => panel({ color: sash, length: 27, width: 4.4, out: 8.4 }),
    () => cape({ length: 56, width: 10, spread: 9, color: (z, v) => (v > 0.965 || Math.abs(z) > 0.965 ? GOLD : mixColor(BLUE, [0.04, 0.1, 0.4], noise2(z * 3, v * 5, 1) * 0.6)) })],
};
