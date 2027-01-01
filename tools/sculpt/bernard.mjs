// Saint Bernard of Corleone: a bearded Capuchin lay brother in a folded habit and engraved bronze gauntlets.
import { ball, chain, clamp, hoop, join, mix, mixColor, noise, noise2, rod, Sculpture, sheet, slab, smooth } from './engine.mjs';
import { beardLine, comb, human, longBeard, scalpLine, whiskers } from './head.mjs';
import { rope, WRIST } from './parts.mjs';
import { LINKS, REST } from './rest.mjs';

const fold = (x, y, z, a, b) => Math.abs(noise2(x * a + 4, y * b, z * a) - 0.5) * 2;

/** Woven cloth. across and down set how close the folds are across and along the bone. */
const cloth = (base, across = 0.35, down = 0.1, depth = 1.1, shift = 0) => ({
  color: (x, y, z) => {
    const f = fold(x + shift, y, z, across, down), worn = noise2(x * 0.25, y * 0.25, z * 0.25);
    return base.map(c => c * (0.72 + 0.38 * clamp(f * 1.6)) * (0.85 + worn * 0.3));
  },
  bump: (x, y, z) => (fold(x + shift, y, z, across, down) - 0.35) * depth,
  rough: 0.95, kind: 2,
});
const HABIT = [0.52, 0.33, 0.19], DARK = [0.26, 0.165, 0.115];
const bronze = {
  color: (x, y, z) => mixColor([0.78, 0.49, 0.2], [0.24, 0.3, 0.22], smooth(0.58, 0.8, noise2(x * 0.7, y * 0.7, z * 0.7)) * 0.7),
  bump: (x, y, z) => (noise2(x * 1.2, y * 1.2, z * 1.2) - 0.5) * 0.1,
  rough: 0.3, metal: 0.9, kind: 3,
};
const engraved = {
  ...bronze,
  // Rows of small crosses and a wave, cut into the metal.
  bump: (x, y, z) => {
    const a = Math.atan2(z, x) * 3.2, cell = ((a % 2) + 2) % 2 - 1;
    const cross = Math.min(Math.max(Math.abs(cell) * 3, Math.abs(y - 6.6) * 0.75), Math.max(Math.abs(cell) * 0.9, Math.abs(y - 7.1) * 3));
    return -0.34 * smooth(0.75, 0.45, cross) - 0.2 * smooth(0.22, 0.08, Math.abs(y - 9.9 - Math.sin(a * 3.14) * 0.35));
  },
};
const leather = { color: (x, y, z) => mixColor([0.13, 0.07, 0.045], [0.27, 0.15, 0.09], noise2(x * 0.6, y * 0.6, z * 0.6)), rough: 0.65, kind: 7 };

function body() {
  const s = new Sculpture(REST), robe = cloth(HABIT), cowl = cloth(DARK, 0.28, 0.3, 1.2, 9), both = fn => [-1, 1].forEach(fn);
  s.add('torso', ball([-0.3, 15, 0], [6.9, 11, 9]), robe, 1);
  s.add('torso', ball([1, 5, 0], [6.3, 8.5, 7.4]), robe, 3);
  s.add('skirt', ball([0, -1.5, 0], [6.4, 6, 7.9]), robe, 3);
  both(q => {
    s.add('torso', rod([-1, 24, q * 2], [-0.6, 23, q * 8.6], 3.2, 3), robe, 2.5);
    s.add('torso', ball([3.6, 18, q * 4.2], [3.1, 4.6, 4.6]), robe, 1.8);
    s.add('torso', ball([-3.6, 15, q * 5], [3, 8, 3.8]), robe, 2);
  });
  // The shoulder cape, and the hood lying on the back.
  s.add('torso', hoop([0.2, 22.4, 0], 5.9, 2.2, 0.95, 1.45, 0.14), cowl, 1);
  s.add('torso', hoop([0.2, 25, 0], 4.9, 1.7, 1, 1.2, 0.18), cowl, 0.7);
  s.add('torso', hoop([0.6, 27.1, 0], 4.3, 1.15, 1, 1.1, 0.24), cowl, 0.5);
  s.add('torso', hoop([0.3, 29.4, 0], 4, 1.1, 1, 1.05, 0.3), cowl, 0.6);
  s.add('torso', ball([-6.2, 20.5, 0], [2.9, 6, 5]), cowl, 1.4);
  s.add('torso', rod([-7, 17, 0], [-7.4, 10.4, 0], 2.3, 0.6), cowl, 1.4);
  s.cut('torso', ball([-5.8, 25.4, 0], [2.2, 2.6, 3.4]), 1);

  for (const b of ['F', 'B']) {
    const q = b === 'F' ? -1 : 1, arm = 'arm' + b, fore = 'fore' + b, thigh = 'thigh' + b, shin = 'shin' + b;
    const sleeve = cloth(HABIT, 0.13, 0.42, 1.9, q * 5), hose = cloth(DARK, 0.4, 0.25, 0.7, q * 3);
    s.add(arm, rod([0, -0.5, 0], [0.4, 15, 0], 4.4, 4.9), sleeve, 2.5);
    s.add(fore, rod([0.4, 0, 0], [0.9, 4.6, 0], 4.8, 5.2), sleeve, 2);
    s.add(fore, hoop([0.9, 5.2, 0], 4.9, 0.7), sleeve, 0.7);
    s.cut(fore, rod([0.9, 5.6, 0], [0.9, 9, 0], 4.5, 5), 0.5);
    s.add(thigh, rod([0, 0, 0], [0, 20, 0], 5.6, 4), hose, 2.6);
    s.add(thigh, ball([-1.4, 9, 0], [4, 8.5, 3.9]), hose, 1);
    s.add(shin, ball([-1.6, 0, 0], [3, 3.4, 3.1]), hose, 1);
    // Linen strips wound around the lower leg.
    const wraps = {
      color: (x, y, z) => {
        const a = Math.atan2(z, x) / (Math.PI * 2), k = y / 2.3 + a, edge = Math.abs(k - Math.round(k));
        const tone = 0.8 + noise(Math.round(k) * 3.1, x * 0.3, z * 0.3) * 0.35;
        return mixColor([0.25, 0.19, 0.13], [0.72, 0.62, 0.46], smooth(0, 0.14, edge)).map(c => c * tone);
      },
      bump: (x, y, z) => {
        const k = y / 2.3 + Math.atan2(z, x) / (Math.PI * 2), f = k - Math.floor(k);
        return 0.35 * smooth(0, 0.18, f) * (1 - f * 0.7) - 0.1;
      },
      rough: 0.95, kind: 2,
    };
    s.add(shin, rod([0, 2, 0], [0, 20.5, 0], 3.3, 2.4), wraps, 0.8);
    s.add(shin, ball([1.5, 7, 0], [2.9, 6, 3]), wraps, 1);
    s.add('foot' + b, ball([0, 0.4, 0], [2.9, 2.4, 2.8]), wraps, 1);
  }
  return s.mesh(0.6, LINKS);
}

const AUBURN = [[0.12, 0.06, 0.035], [0.42, 0.25, 0.13]], crown = ball([-3.2, 9.6, 0], [6.6, 5.2, 5.9]);
const { head, hair } = human({
  age: 0.35, brow: 1.1, frown: 0.3, jaw: 1.05, tone: [[0.84, 0.65, 0.55], [0.76, 0.54, 0.44]],
  eyes: { color: [0.27, 0.38, 0.44] }, nose: { length: 0.1, width: 1.12, bridge: 0.25, tip: 1.15, out: 0.1 }, lips: { full: 0.9, color: [0.6, 0.35, 0.3] },
}, {
  origin: REST.head.origin, rest: REST.head,
  // The tonsure: a ring of hair around a shaved crown.
  scalp: { line: scalpLine(-0.5, -4.6), bald: (x, y, z) => -crown(x, y, z), thick: 0.7, edge: 0.45, roots: [0.15, 0.09, 0.06], colors: AUBURN, grey: 0.06, count: 4800, flow: comb({ part: 0.15, crown: [-3, 8, 0] }), length: 2, lift: t => 0.06 + 0.25 * t, steps: 5, width: 0.1, seed: 12 },
  beard: { line: beardLine(-0.3), thick: 0.45, mass: longBeard(5.5, 2.3), roots: [0.15, 0.085, 0.055], colors: AUBURN, grey: 0.08, count: 4800, flow: whiskers, length: ([x, y]) => (y > -4.4 ? 2.2 : 3.4), lift: t => 0.05 + 0.35 * t, steps: 7, width: 0.11, wave: 0.45, seed: 13, from: [3, -6.5, 0], box: { from: [-0.9, -1, -1], to: [1, 0.7, 1] } },
  brow: { colors: [[0.12, 0.06, 0.035], [0.34, 0.2, 0.11]], thick: 1.2 },
});

function gauntlet(b) {
  const cuff = new Sculpture({ ['fore' + b]: REST['fore' + b] }), s = new Sculpture({ ['hand' + b]: REST['hand' + b] }), thumb = b === 'F' ? 1 : -1;
  const a = (shape, style = bronze, k = 0.25) => cuff.add('fore' + b, shape, style, k), h = (shape, style = bronze, k = 0.25) => s.add('hand' + b, shape, style, k);
  a(rod([0, 4.2, 0], [0, 12.6, 0], 3.7, 2.55), engraved);
  for (const [y, r, t] of [[4, 3.75, 0.62], [5, 3.6, 0.35], [8.7, 3.1, 0.36], [11, 2.8, 0.36], [12.7, 2.65, 0.55]]) a(hoop([0, y, 0], r, t));
  for (let i = 0; i < 10; i++) {
    const t = (i / 10) * Math.PI * 2;
    a(ball([Math.cos(t) * 3.75, 4, Math.sin(t) * 3.75], 0.5), bronze, 0.15);
  }
  a(rod([0, 12, 0], [0, WRIST, 0], 2.3, 2.05), leather, 0.4);
  h(rod([0, WRIST, 0], [0.2, 16, 0], 2.05, 1.8), leather, 0.4);
  // Overlapping plates on the back of the hand, then four curled fingers in rings of bronze.
  for (let i = 0; i < 3; i++) h(ball([-0.75 - i * 0.12, 15.1 + i * 1.1, 0], [1.75, 1.35, 2.75 + i * 0.12]), bronze, 0.1);
  h(slab([0.3, 16, 0], [1.7, 2.7, 2.7], 1), leather, 0.4);
  for (let i = 0; i < 4; i++) {
    const z = (i - 1.5) * 1.42;
    h(ball([-1.3, 18.2, z], [0.95, 1, 0.8]), bronze, 0.12);
    h(rod([-1.2, 18.4, z], [-0.7, 20.5, z], 0.76, 0.74), bronze, 0.08);
    h(ball([-0.6, 20.6, z], 0.86), bronze, 0.1);
    h(rod([-0.4, 20.7, z], [1.8, 20.6, z], 0.72, 0.7), bronze, 0.08);
    h(ball([2, 20.5, z], 0.78), bronze, 0.1);
    h(rod([2.1, 20.3, z], [2.2, 18.2, z], 0.68, 0.6), bronze, 0.08);
  }
  h(chain([[0.8, 14.8, thumb * 2.4, 1.05], [2.3, 16.8, thumb * 3, 0.9], [3.2, 18.6, thumb * 1.8, 0.8], [3.5, 19.3, thumb * 0.3, 0.66]]), bronze, 0.3);
  return join([cuff.mesh(0.3, null), s.mesh(0.3, null)]);
}

function boot(b) {
  const s = new Sculpture(REST), on = 'foot' + b;
  const sole = { color: [0.06, 0.04, 0.03], rough: 0.85, kind: 7 };
  s.add(on, rod([0, 3.4, 0], [0.2, -0.6, 0], 2.9, 2.8), leather, 0.6);
  s.add(on, rod([0.5, -1.2, 0], [6, -2.1, 0], 2.6, 2.1, 1.1), leather, 1);
  s.add(on, ball([-1.4, -1.9, 0], [2.4, 2, 2.4]), leather, 0.8);
  s.add(on, slab([2.6, -3.5, 0], [5.9, 0.55, 2.75], 0.4), sole, 0.25);
  s.add(on, hoop([0, 3.5, 0], 2.8, 0.55), leather, 0.25);
  for (const [x, y] of [[2, 1.1], [3.7, 0.2], [5.3, -0.4]]) s.add(on, chain([-1, -0.5, 0, 0.5, 1].map(t => [x - 0.3 * t * t, y - t * t * 2.3, t * 2.75, 0.42])), leather, 0.15);
  s.add(on, slab([2.3, 1.3, 0], [0.7, 0.3, 0.8], 0.15), bronze, 0.1);
  return s.mesh(0.33, null);
}

/** The habit from the belt to below the knee. Each side follows its own leg, and the cloth stretches between them. */
function skirt() {
  return sheet(200, 56, (u, v) => {
    const a = u * Math.PI * 2, cx = Math.cos(a), cz = Math.sin(a), wide = smooth(0, 0.9, v);
    const pleat = Math.sin(a * 13 + noise(cx * 2 + 5, v * 1.5, cz * 2) * 5) * (0.12 + wide * 0.85) + (noise(cx * 3 + 5, v * 3, cz * 3) - 0.5) * 1.4 * wide;
    const r = 7.1 + v * (6.4 + smooth(0.3, -0.6, cx) * 2) + pleat, hem = smooth(0.93, 0.95, v), drop = 27.5 + noise(cx * 4, 2, cz * 4) * 1.6;
    const t = smooth(0.05, 0.85, v) * 0.86, near = smooth(-0.75, 0.75, cz), low = smooth(0.68, 1, v) * 0.45 * smooth(0.15, 0.6, Math.abs(cz));
    let color = mixColor(HABIT, DARK, hem * 0.8).map(c => c * mix(0.5, 1.12, clamp(0.5 + pleat * 0.45)) * (0.85 + noise2(cx * 3, v * 5, cz * 3) * 0.3));
    color = mixColor(color, [0.3, 0.25, 0.2], smooth(0.75, 1, v) * noise2(cx * 6, v * 6, cz * 6) * 0.7);
    return { p: [cx * r * 0.88, 44 - v * drop, cz * r * 1.1], color, rough: 0.95, kind: 2, weights: [['skirt', 1 - t], ['thighB', t * near * (1 - low)], ['thighF', t * (1 - near) * (1 - low)], [near > 0.5 ? 'shinB' : 'shinF', t * low * Math.max(near, 1 - near)]].filter(w => w[1] > 0) };
  }, { closed: true });
}

/** The scapular: a long dark panel over the front and back, with a gold border and cross. */
function scapular(front) {
  const q = front ? 1 : -1;
  return sheet(44, 130, (u, v) => {
    const z = (u - 0.5) * 2, y = 23 - v * 46, belly = y > 2 ? 7.9 + Math.sin(clamp((y - 2) / 21) * Math.PI) * 0.9 - smooth(14, 23, y) * 2 : 8.1 + (2 - y) * 0.215;
    const ripple = Math.sin(z * 6 + noise(z * 2, y * 0.12, q) * 4) * (0.1 + smooth(0, -20, y) * 0.55);
    const edge = smooth(0.8, 0.86, Math.abs(z)) * smooth(0.97, 0.93, Math.abs(z)) + smooth(0.945, 0.955, v) * smooth(0.985, 0.975, v);
    const mark = front && (Math.max(Math.abs(z) * 5.5, Math.abs(y - 13.5) / 4.4) < 1 || Math.max(Math.abs(z) / 0.56, Math.abs(y - 14.8) / 0.75) < 1);
    const gold = clamp(edge + (mark ? 1 : 0)), base = [0.21, 0.13, 0.1].map(c => c * (0.75 + 0.5 * noise2(z * 4, y * 0.3, q + 3)) * mix(0.7, 1.15, clamp(0.5 + ripple)));
    const t = smooth(0, -20, y) * 0.8, near = smooth(-0.9, 0.9, z), low = smooth(5, 0, y);
    return {
      p: [q * (belly + ripple - z * z * 1.1 + gold * 0.12), 43 + y, z * 4.7], color: mixColor(base, [0.8, 0.56, 0.2], gold), rough: mix(0.95, 0.4, gold), metal: gold * 0.6, kind: 2,
      weights: [['torso', 1 - low], ['skirt', low * (1 - t)], ['thighB', low * t * near], ['thighF', low * t * (1 - near)]].filter(w => w[1] > 0),
    };
  }, { flip: !front });
}

export const rest = REST;
/** The pieces to sculpt, each listed under the mesh it ends up in. */
export const pieces = {
  body: [body],
  detail: [head, () => gauntlet('F'), () => gauntlet('B'), () => boot('F'), () => boot('B'), () => rope(0), () => rope(1), () => rope(2)],
  hair: [hair],
  cloth: [skirt, () => scapular(true), () => scapular(false)],
};
