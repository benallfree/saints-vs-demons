// Saint Patrick: green vestments with gold trim, a mitre, a crosier, a white alb and a long white beard.
import { ball, chain, clamp, hoop, mix, mixColor, noise, noise2, rod, Sculpture, sheet, smooth } from './engine.mjs';
import { bareLegs, cloth, FAIR, gold, GOLD, gown, hand, PROP_REST, robe, sandal, shamrock, SIDES, skinOf, wood } from './parts.mjs';
import { beardLine, comb, human, longBeard, scalpLine, whiskers } from './head.mjs';
import { LINKS, REST } from './rest.mjs';

const GREEN = [0.06, 0.36, 0.13], WHITE = [0.9, 0.88, 0.82], BLUE = [0.12, 0.24, 0.55], skin = skinOf(FAIR, 0.55);
const SNOW = [[0.66, 0.64, 0.61], [0.95, 0.94, 0.91]];

function body() {
  const s = new Sculpture(REST);
  bareLegs(s, skin, WHITE);
  // The chest is green like the chasuble over it, with its gold band in front and behind.
  robe(s, cloth(GREEN, { paint: (x, y, z) => (Math.abs(z) < 2.1 ? GOLD.color : GREEN) }), { sleeve: 24, wide: 5.4, arm: cloth(WHITE, { across: 0.13, down: 0.4, depth: 1.7, shift: 5 }) });
  for (const b of SIDES) {
    s.add('arm' + b, rod([0, -1, 0], [0.4, 14, 0], 4.9, 7), cloth(GREEN, { across: 0.13, down: 0.4, depth: 1.6, shift: 7 }), 1);
    s.add('arm' + b, hoop([0.4, 14, 0], 6.6, 0.75), GOLD, 0.3);
  }
  return s.mesh(0.6, LINKS);
}

const { head, hair } = human({
  age: 0.6, gaunt: 0.15, brow: 1.2, frown: 0.25, eyes: { open: 0.95, color: [0.24, 0.4, 0.5] }, nose: { length: 0.15, width: 1.12, bridge: 0.3, tip: 1.12, out: 0.15 }, lips: { full: 0.8, color: [0.62, 0.38, 0.34] },
}, {
  origin: REST.head.origin, rest: REST.head,
  scalp: { line: scalpLine(0, -5.5), thick: 0.45, roots: [0.55, 0.52, 0.48], colors: SNOW, grey: 0.3, count: 2300, flow: comb(), length: ([x]) => (x < -1 ? 3.4 : 2), lift: t => 0.05 + 0.3 * t, steps: 6, width: 0.11, wave: 0.35, seed: 9 },
  beard: { line: beardLine(-0.3), thick: 0.5, mass: longBeard(7.5, 2.5), roots: [0.58, 0.55, 0.5], colors: SNOW, grey: 0.3, count: 3800, flow: whiskers, length: ([x, y]) => (y > -4.4 ? 2.6 : y > -7 ? 4 : 5), lift: t => 0.05 + 0.35 * t, steps: 8, width: 0.14, wave: 0.5, seed: 10, from: [3, -6.5, 0], box: { from: [-0.9, -1, -1], to: [1, 0.7, 1] } },
  brow: { colors: SNOW, thick: 1.35, long: 1.5, count: 260 },
});

/** The mitre: a gold band, two pointed halves and two ribbons behind. */
function mitre() {
  const s = new Sculpture({ head: REST.head }), tall = 17, base = 4.3;
  const wide = h => (h < 7.5 ? 6.6 + h * 0.1 : Math.max(0.5, 7.35 * (1 - ((h - 7.5) / (tall - 7.5)) ** 1.35))), deep = h => 6.7 * (1 - Math.max(0, h / tall) ** 1.5 * 0.8);
  const shell = Object.assign((x, y, z) => {
    const h = y - base + x * 0.14, w = wide(clamp(h, 0, tall)), d = deep(clamp(h, 0, tall));
    return Math.max((Math.hypot((x + 1.1) / d, z / w) - 1) * Math.max(1.2, Math.min(w, d)) * 0.75, -h, h - tall);
  }, { center: [-1, base + tall / 2, 0], reach: 12 });
  const look = (x, y, z) => {
    const h = y - base + x * 0.14, w = wide(clamp(h, 0, tall)), rim = Math.abs(z) > w * 0.86 - 0.5 && h > 5, stripe = Math.abs(z) < 0.95, mark = x > 0 && Math.abs(h - 8.5) < 0.9 && Math.abs(z) < 3;
    return h < 2.6 || rim || stripe || mark;
  };
  s.add('head', shell, {
    color: (x, y, z) => (look(x, y, z) ? GOLD.color : GREEN.map(c => c * (0.85 + 0.4 * noise2(x, y, z)))),
    bump: (x, y, z) => (look(x, y, z) ? 0.28 : 0), rough: 0.5, metal: 0.25, kind: 2,
  }, 0.2);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    s.add('head', ball([-1.1 + Math.cos(a) * 6.9, base + 1.4 - Math.cos(a) * 0.95, Math.sin(a) * 6.9], 0.55), { color: i % 2 ? [0.7, 0.05, 0.08] : [0.08, 0.45, 0.2], rough: 0.08 }, 0.1);
  }
  for (const q of [-1, 1]) s.add('head', chain([[-7.2, 5, q * 1.9, 0.9], [-7.6, -2, q * 2.4, 0.9], [-7.2, -9, q * 2.8, 1]]), { color: (x, y) => (y < -7.5 ? GOLD.color : GREEN), rough: 0.7, kind: 2 }, 0.2);
  return s.mesh(0.36, null);
}

/** The chasuble: a round green cloth over the shoulders that reaches the knees in front and behind. */
function chasuble() {
  return sheet(200, 90, (u, v) => {
    const a = u * Math.PI * 2, cx = Math.cos(a), cz = Math.sin(a), side = smooth(0.35, 0.95, Math.abs(cz)), over = smooth(0, 0.26, v), fall = clamp((v - 0.2) / 0.8);
    const bottom = mix(-19, 4, side), fold = Math.sin(a * 9 + noise(cx * 2, v * 2, cz * 2) * 4) * fall * 0.95;
    const rx = mix(4.9, 8.3, over) + fall * 2.2 + fold, rz = mix(5, 9.8, over) + fall * 2.4 + fold;
    const y = mix(27 - over * mix(5.5, 2.4, side) + cx * (1 - over) * -1.2, bottom, fall ** 0.9);
    const z = cz * rz, mid = Math.abs(z) < 2.1, edge = mid && Math.abs(z) > 1.55, diamond = mid && Math.abs(((y % 5) + 5) % 5 - 2.5) + Math.abs(z) * 1.3 < 1.35, leaf = cx > 0 && shamrock(z / 3.6, (y - 12.5) / 3.6);
    const trim = v > 0.965 || v < 0.05 || edge || diamond || (v > 0.925 && v < 0.94) || leaf;
    const color = trim ? GOLD.color : mid ? [0.5, 0.36, 0.12] : mixColor(GREEN, [0.03, 0.22, 0.08], noise2(cx * 4, v * 6, cz * 4) * 0.5), lit = mix(0.6, 1.15, clamp(0.5 + fold * 0.4));
    const arm = side * smooth(0.12, 0.3, v) * 0.12, low = smooth(3, -6, y), t = smooth(-4, -19, y) * 0.7, near = smooth(-0.8, 0.8, cz);
    const w = [['torso', (1 - arm) * (1 - low)], [cz > 0 ? 'armB' : 'armF', arm], ['skirt', (1 - arm) * low * (1 - t)], [near > 0.5 ? 'thighB' : 'thighF', (1 - arm) * low * t * Math.abs(near - 0.5) * 2]], sum = w.reduce((n, e) => n + e[1], 0);
    return { p: [cx * rx + 0.3, 43 + y, z], color: color.map(c => c * lit), rough: trim ? 0.4 : 0.8, metal: trim ? 0.6 : 0, kind: 2, weights: w.filter(e => e[1] > 0).map(([b, k]) => [b, k / sum]) };
  }, { closed: true });
}

function crosier() {
  const s = new Sculpture(PROP_REST), a = (shape, style = gold, k = 0.2) => s.add('staff', shape, style, k);
  a(rod([0, 0, 0], [0, 84, 0], 0.95, 0.95), wood);
  for (const y of [1, 28, 72, 84]) for (const d of [0, 1.1]) a(hoop([0, y + d, 0], 0.95, 0.5));
  a(ball([0, 86.5, 0], [1.9, 1.9, 1.9]));
  // The crook curls in on itself around a cross.
  a(chain(Array.from({ length: 34 }, (_, i) => {
    const t = i / 33, g = -2.2 + t * 8.2, r = 7.4 * (1 - t * 0.55);
    return [Math.cos(g) * r + 1, 96 + Math.sin(g) * r, 0, 1.05 * (1 - t * 0.45)];
  })));
  a(rod([0, 87, 0], [-3, 90.2, 0], 1.1, 1));
  for (let i = 0; i < 9; i++) {
    const g = -1.8 + i * 0.55;
    a(ball([Math.cos(g) * 8.4 + 1, 96 + Math.sin(g) * 8, 0], 0.75));
  }
  a(rod([1, 93.4, 0], [1, 98.8, 0], 0.5, 0.5));
  a(rod([-1.5, 96.6, 0], [3.4, 96.6, 0], 0.5, 0.5));
  return s.mesh(0.3, null);
}

const alb = (a, v) => {
  const d = (1 - v) * 39;
  if (d > 9.5 || d < 1) return WHITE;
  if (d > 8.7 || d < 1.8) return GOLD;
  const k = (((a * 12) / Math.PI) % 2 + 2) % 2 - 1, y = (d - 5.3) / 3;
  return shamrock(k * 1.3, y) ? (Math.floor((a * 6) / Math.PI) % 2 ? GOLD : [0.1, 0.55, 0.2]) : Math.abs(Math.abs(k) - 1) < 0.06 ? GOLD : BLUE;
};
export const rest = { ...REST, staff: PROP_REST.staff };
export const pieces = {
  body: [body],
  detail: [head, mitre, ...SIDES.flatMap(b => [() => hand(b, { style: skin, shape: b === 'F' ? 'grip' : 'open' }), () => sandal(b, skin)]), crosier],
  hair: [hair],
  cloth: [() => gown({ length: 39, color: alb, rows: 120, columns: 260, deep: 0.7 }), chasuble],
};
