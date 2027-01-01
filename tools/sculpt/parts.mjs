// Pieces that several saints share: faces, hair, hands, feet, robes, armour, capes and ropes.
import { ball, chain, clamp, hoop, mix, mixColor, noise, noise2, rod, Sculpture, sheet, slab, smooth } from './engine.mjs';
import { LINKS, REST } from './rest.mjs';

const both = fn => [-1, 1].forEach(fn);
export const SIDES = ['F', 'B'];
export const sign = b => (b === 'F' ? -1 : 1);

/** Turns a shape around the y axis. */
export const turned = (shape, angle) => {
  const c = Math.cos(angle), s = Math.sin(angle), [x, y, z] = shape.center;
  return Object.assign((px, py, pz) => shape(px * c - pz * s, py, px * s + pz * c), { center: [x * c + z * s, y, -x * s + z * c], reach: shape.reach });
};

// Materials

export const cloth = (base, { across = 0.35, down = 0.1, depth = 1.1, shift = 0, paint = null } = {}) => {
  const fold = (x, y, z) => Math.abs(noise2(x * across + 4 + shift, y * down, z * across) - 0.5) * 2;
  return {
    color: (x, y, z) => {
      const shade = (0.74 + 0.34 * clamp(fold(x, y, z) * 1.6)) * (0.88 + noise2(x * 0.25, y * 0.25, z * 0.25) * 0.24);
      return (paint?.(x, y, z) ?? base).map(c => c * shade);
    },
    bump: (x, y, z) => (fold(x, y, z) - 0.35) * depth,
    rough: 0.95, kind: 2,
  };
};
export const metal = (base, worn, rough = 0.28) => ({
  color: (x, y, z) => mixColor(base, worn, smooth(0.55, 0.85, noise2(x * 0.6, y * 0.6, z * 0.6)) * 0.55),
  bump: (x, y, z) => (noise2(x * 0.9, y * 0.9, z * 0.9) - 0.5) * 0.1,
  rough, metal: 0.92, kind: 3,
});
export const steel = metal([0.74, 0.77, 0.82], [0.42, 0.44, 0.5]), gold = metal([0.9, 0.64, 0.24], [0.6, 0.38, 0.14], 0.24);
export const leather = { color: (x, y, z) => mixColor([0.17, 0.09, 0.05], [0.36, 0.21, 0.12], noise2(x * 0.6, y * 0.6, z * 0.6)), rough: 0.65, kind: 7 };
export const wood = { color: (x, y, z) => mixColor([0.2, 0.11, 0.06], [0.42, 0.26, 0.15], noise(x * 2, y * 0.25, z * 2)), bump: (x, y, z) => (noise(x * 3, y * 0.3, z * 3) - 0.5) * 0.12, rough: 0.6, kind: 5 };

const strands = (x, y, z, k) => noise(x * k, y * 0.45, z * k) * 0.6 + noise(x * k * 2.1, y * 0.7, z * k * 2.1) * 0.4;
export const hair = (dark, light, grey = 0, depth = 0.95) => ({
  color: (x, y, z) => mixColor(mixColor(dark, light, strands(x, y, z, 1.7)), [0.86, 0.84, 0.8], smooth(0.45, 0.8, strands(x + 9, y, z, 1.3)) * grey),
  bump: (x, y, z) => (strands(x, y, z, 1.7) - 0.45) * depth,
  rough: 0.72, kind: 4,
});

/** Skin in two tones. age from 0 to 1 adds creases. */
export const skinOf = ([light, dark], age = 0) => ({
  color: (x, y, z) => mixColor(light, dark, clamp(noise2(x * 0.5, y * 0.5, z * 0.5) + age * 0.25 * noise(x * 2.5, y * 2.5, z * 2.5))),
  bump: (x, y, z) => (noise2(x * 1.4, y * 1.4, z * 1.4) - 0.5) * 0.08
    - age * 0.15 * smooth(0.13, 0.01, Math.abs(noise2(x * 0.35 + 3, y * 1.05, z * 0.45) - 0.5)),
  rough: 0.55, kind: 1,
});
export const FAIR = [[0.9, 0.67, 0.53], [0.8, 0.55, 0.42]], TAN = [[0.84, 0.59, 0.43], [0.72, 0.47, 0.33]], BROWN = [[0.72, 0.48, 0.34], [0.58, 0.36, 0.25]];

// Heads. The head's frame has the eyes near y = 1, the top of the skull at 8 and the chin at -9.

/** Skull, neck, eyes, nose, mouth and ears. soft makes the brow and jaw lighter. */
export function face(s, { skin, soft = 0, eyes = [0.3, 0.22, 0.14], brows = null, nose = 1, lips = [0.6, 0.3, 0.25], smile = 0, ears = true, neck = 3.9, gaunt = 0 }) {
  const a = (shape, style = skin, k = 0.8) => s.add('head', shape, style, k);
  const dim = c => (typeof c === 'function' ? c(0, 0, 0) : c).map((v, i) => v * [0.9, 0.84, 0.8][i]), lid = { ...skin, color: dim(skin.color), bump: null };
  const eye = {
    color: (x, y, z) => {
      const d = Math.hypot(y - 0.85, Math.abs(z) - 2.32 + (x - 6) * 0.05);
      const iris = mixColor(eyes.map(c => c * 0.5), eyes.map(c => Math.min(1, c * 1.5)), smooth(0.2, 0.5, d));
      return d < 0.22 ? [0.01, 0.01, 0.015] : d < 0.6 ? iris : mixColor([0.1, 0.1, 0.1], [0.9, 0.87, 0.82], smooth(0.6, 0.7, d));
    },
    rough: 0.08, shade: 0.25,
  };
  const r = 1 - soft * 0.35;
  a(ball([-0.9, 1.9, 0], [6.1, 6.1, 5.2]));
  a(ball([2.1, -1.5, 0], [4.3, 5.6, 4.3 - soft * 0.35]), skin, 1.6);
  a(rod([-1.2, -4, 0], [-0.8, -13, 0], neck, neck + 0.1), skin, 1.5);
  a(ball([4.9 - soft * 0.2, -6.4, 0], [1.7, 1.5, 2 - soft * 0.4]), skin, 1.2);
  both(q => {
    a(rod([5.1, 2.5, q * 0.9], [4.1, 2.7, q * 4], 0.95 * r, 0.85 * r), skin, 0.9);
    a(ball([4.3, -1.3 + gaunt * 0.3, q * 3.1], [1.6, 1.5 - gaunt * 0.3, 1.6]), skin, 1);
    if (gaunt) s.cut('head', ball([5.2, -4, q * 4.6], [2, 2.1, 1.3]), 1.6);
    s.cut('head', ball([6, 0.85, q * 2.35], [1.35, 1.05 + soft * 0.1, 1.5]), 0.6);
    a(ball([4.65, 0.85, q * 2.32], [1.25, 1.15 + soft * 0.08, 1.25]), eye, 0.06);
    a(chain([-1, -0.4, 0.3, 1].map(t => [5.85 - Math.abs(t) * 0.35 - (t > 0 ? t * 0.35 : 0), 1.62 + soft * 0.08 - t * t * 0.3, q * (2.35 + t * 1.3), 0.24 - soft * 0.05])), soft ? { ...lid, color: [0.2, 0.12, 0.09] } : lid, 0.25);
    a(chain([-1, 0, 1].map(t => [5.65 - t * t * 0.4, -0.04 + t * t * 0.25, q * (2.35 + t * 1.2), 0.2])), lid, 0.35);
    // A smile lifts the inner ends of the brows.
    if (brows) a(chain([[6, 2.9 + Math.max(0, smile) * 1.1, q * 0.9, 0.42 * r], [5.7, 3.5 + soft * 0.3, q * 2.4, 0.48 * r], [4.5, 3.2, q * 4.1, 0.28 * r]]), brows, 0.22);
    if (ears) {
      a(ball([-0.7, 0.1, q * 5.1], [1.5, 2.2, 0.75]), skin, 0.5);
      a(chain([[0.2, -1.3, q * 5.2, 0.35], [-1.6, -0.9, q * 6, 0.35], [-2.1, 1, q * 6.2, 0.42], [-1, 2.2, q * 5.9, 0.42], [0.1, 1.4, q * 5.3, 0.35]]), skin, 0.25);
      s.cut('head', ball([-0.6, 0.3, q * 6], [0.75, 1.25, 0.55]), 0.35);
    }
    a(ball([6.9, -1.1, q * 0.75 * nose], [0.72, 0.58, 0.55]), skin, 0.45);
    s.cut('head', ball([7.1, -1.7, q * 0.55], [0.42, 0.32, 0.27]), 0.2);
  });
  a(chain([[5.5, 2.5, 0, 0.72 * r], [6.3 + nose * 0.15, 0.6, 0, 0.66 * r], [6.7 + nose * 0.7, -0.95, 0, 0.72 + nose * 0.15]]), skin, 0.7);
  const mouth = (y, size, x) => chain([-1, -0.5, 0, 0.5, 1].map(t => [6.2 + x - t * t * 1.1, y + smile * t * t, t * 1.75, size * (1 - t * t * 0.5)]));
  a(mouth(-3.35, 0.42, 0.05), { color: lips, rough: 0.45, kind: 1 }, 0.28);
  a(mouth(-4.05, 0.5, 0), { color: lips, rough: 0.42, kind: 1 }, 0.28);
}

/** A beard from the ears to the chin and a moustache. length adds a long point. */
export function beard(s, style, { length = 0, size = 1 } = {}) {
  const a = (shape, k) => s.add('head', shape, style, k);
  a(chain([[0.6, -1.4, -4.7, 0.8 * size], [2.3, -4.6, -4.1, 1.35 * size], [4.5, -6.4, -2, 1.7 * size], [5.1, -6.8, 0, 1.9 * size], [4.5, -6.4, 2, 1.7 * size], [2.3, -4.6, 4.1, 1.35 * size], [0.6, -1.4, 4.7, 0.8 * size]]), 0.9);
  both(q => a(chain([[6.55, -2.5, q * 0.35, 0.55 * size], [6.2, -3, q * 1.9, 0.55 * size], [4.9, -4.9, q * 3, 0.5 * size]]), 0.4));
  if (!length) return;
  a(rod([4.7, -7, 0], [5, -7 - length * 0.6, 0], 2.6, 1.9), 1.4);
  a(rod([4.9, -7 - length * 0.5, 0.3], [5.5, -7 - length, 0], 2, 0.3), 1);
  both(q => a(rod([4.2, -8, q * 1.6], [4.5, -7 - length * 0.75, q * 1.6], 1.5, 0.35), 0.7));
}

/** Hair close to the skull, from the forehead line to the neck. */
export function shortHair(s, style, { line = 5.4, thick = 0.5, back = -3 } = {}) {
  const shell = ball([-1.5, 2.2, 0], [6 + thick, 6.1 + thick, 5.2 + thick]), h = line;
  s.add('head', Object.assign((x, y, z) => Math.max(shell(x, y, z), (h - y) * 0.7 + (x - 1.2) * 0.75 - Math.max(0, Math.abs(z) - 3.4) * 0.3, back - y), { center: shell.center, reach: shell.reach }), style, 0.5);
}

// Hands and feet

/**
 * A hand on the end of a forearm. shape is 'open' or 'fist'. turn rotates it around the forearm.
 * bare is how far up the forearm the skin goes, and nails gives the fingertips another color.
 */
export function hand(b, { style, shape = 'open', turn = 0, bare = 4, size = 1, extra = null, wrist = 1.75 }) {
  const s = new Sculpture(REST), on = 'fore' + b, thumb = -sign(b);
  const a = (shp, k = 0.35, st = style) => s.add(on, turned(shp, turn), st, k);
  s.add(on, rod([0, bare, 0], [0, 14.6, 0], 2.5 * size + 0.2, wrist * size), style, 0.6);
  if (shape === 'fist') {
    a(slab([0.3, 16.4, 0], [1.65, 2.7, 2.7], 1.1), 0.6);
    for (let i = 0; i < 4; i++) {
      const z = (i - 1.5) * 1.38;
      a(chain([[-1.1, 18, z, 0.85], [-0.6, 20.2, z, 0.78], [1.7, 20.3, z, 0.74], [2.3, 18.4, z, 0.66]]), 0.1);
      a(ball([-1.2, 18, z], 0.92), 0.25);
    }
    a(chain([[0.8, 14.8, thumb * 2.3, 1], [2.3, 16.8, thumb * 2.9, 0.88], [3.1, 18.5, thumb * 1.7, 0.78], [3.3, 19.2, thumb * 0.2, 0.62]]), 0.3);
  } else {
    a(ball([0, 16.9, 0], [1.3, 3, 2.75]), 0.8);
    for (let i = 0; i < 4; i++) {
      const z = (i - 1.5) * 1.34, l = [0.84, 1, 0.94, 0.74][thumb > 0 ? 3 - i : i], w = z * 1.12;
      a(chain([[-0.1, 18.8, z, 0.72], [-0.2, 19 + 2.6 * l, w, 0.66], [0.15, 19 + 5.2 * l, w * 1.05, 0.5]]), 0.25);
      a(ball([-0.35, 19 + 2.6 * l, w], 0.68), 0.25);
      a(ball([-0.25, 19.1 + 5.2 * l, w * 1.05], [0.3, 0.55, 0.36]), 0.12, { ...style, color: [0.86, 0.66, 0.56], rough: 0.3 });
    }
    a(chain([[0.2, 15, thumb * 1.9, 0.95], [0.9, 17.2, thumb * 3.5, 0.8], [1.1, 19.4, thumb * 4, 0.58]]), 0.6);
  }
  extra?.(s, on, a);
  return s.mesh(0.3, null);
}

/** A bare foot in a strapped sandal. */
export function sandal(b, skin, strap = leather) {
  const s = new Sculpture(REST), on = 'foot' + b, sole = { color: [0.12, 0.07, 0.045], rough: 0.85, kind: 7 };
  const a = (shape, k = 0.5, style = skin) => s.add(on, shape, style, k);
  a(rod([0, 4, 0], [0, 0, 0], 2.1, 2.1), 0.6);
  a(rod([0, -0.8, 0], [5, -2.3, 0], 2.1, 1.5), 1.2);
  a(ball([-1.7, -1.8, 0], [1.9, 1.7, 1.9]), 0.8);
  both(q => a(ball([0, -0.2, q * 1.9], 0.8), 0.6));
  for (let i = 0; i < 5; i++) {
    const z = (i - 2) * 0.98 * -sign(b), big = i === 0;
    a(rod([5, -2.5, z * 0.85], [7.6 - i * 0.35, -2.9, z], big ? 0.85 : 0.62, big ? 0.72 : 0.5), 0.3);
    a(ball([7.7 - i * 0.35, -2.6, z], [0.4, 0.22, big ? 0.5 : 0.34]), 0.08, { ...skin, color: [0.85, 0.66, 0.56], rough: 0.3 });
  }
  a(slab([2.7, -3.6, 0], [5.9, 0.45, 2.7], 0.35), 0.12, sole);
  for (const [x, y] of [[1.4, 0.4], [4.4, -0.9]]) a(chain([-1, -0.5, 0, 0.5, 1].map(t => [x - 0.2 * t * t, y - t * t * 2.3, t * 2.6, 0.42])), 0.12, strap);
  a(hoop([0, 2.3, 0], 2.15, 0.42), 0.12, strap);
  a(slab([2.4, 0.5, 0], [0.5, 0.35, 0.6], 0.15), 0.08, gold);
  return s.mesh(0.3, null);
}

// Robes

/** A robe from the neck to the hips, with sleeves. hood is the cloth of a shoulder cape, or null. */
export function robe(s, style, { hood = null, sleeve = 9, wide = 5.4, arm = style, female = 0 } = {}) {
  s.add('torso', ball([-0.3, 15, 0], [6.7, 11, 8.9 - female]), style, 1);
  s.add('torso', ball([0.8, 5, 0], [6 - female * 0.5, 8.5, 7.1 - female * 0.5]), style, 3);
  s.add('skirt', ball([0, -1.5, 0], [6.1, 6, 7.6]), style, 3);
  both(q => {
    s.add('torso', rod([-1, 24, q * 2], [-0.6, 23, q * (8.5 - female)], 3.1, 2.9), style, 2.5);
    s.add('torso', ball([3.3, 17.5, q * 4], [3.1 + female * 0.3, 4.4, 4.3]), style, 1.8);
    s.add('torso', ball([-3.5, 15, q * 5], [3, 8, 3.7]), style, 2);
  });
  if (hood) {
    s.add('torso', hoop([0.2, 21.6, 0], 6.2, 2.1, 0.98, 1.5, 0.14), hood, 1);
    s.add('torso', hoop([0.2, 24.6, 0], 4.9, 1.8, 1, 1.22, 0.18), hood, 0.7);
    s.add('torso', hoop([0.5, 27, 0], 4.3, 1.2, 1, 1.1, 0.24), hood, 0.5);
    s.add('torso', ball([-6.3, 20.5, 0], [3, 6, 5.4]), hood, 1.4);
    s.add('torso', rod([-7, 17, 0], [-7.6, 9.4, 0], 2.5, 0.7), hood, 1.4);
    s.cut('torso', ball([-5.8, 25.4, 0], [2.2, 2.6, 3.4]), 1);
  } else s.add('torso', hoop([0.2, 26.4, 0], 4.1, 0.9, 1, 1.08, 0.2), style, 0.7);
  for (const b of SIDES) {
    const end = sleeve - 15.5, upper = mix(3.9, wide, 0.55);
    if (end <= 0) {
      s.add('arm' + b, rod([0, -0.5, 0], [0.2, sleeve, 0], 4.1, wide), arm, 2.5);
      s.add('arm' + b, hoop([0.2, sleeve, 0], wide - 0.3, 0.6), arm, 0.5);
      s.cut('arm' + b, rod([0.2, sleeve + 0.5, 0], [0.2, sleeve + 4, 0], wide - 1, wide), 0.5);
    } else {
      s.add('arm' + b, rod([0, -0.5, 0], [0.3, 15, 0], 4.1, upper), arm, 2.5);
      s.add('fore' + b, rod([0.4, 0, 0], [1, end, 0], upper, wide), arm, 2);
      s.add('fore' + b, hoop([1, end, 0], wide - 0.3, 0.65), arm, 0.6);
      s.cut('fore' + b, rod([1, end + 0.6, 0], [1, end + 4, 0], wide - 0.8, wide), 0.5);
    }
  }
}

/** Bare legs for under a robe. */
/** Legs under a robe. They are thin and have the robe's color down to the calf, so that a bent knee doesn't show through. */
export function bareLegs(s, skin, robe) {
  const under = { color: robe.map(c => c * 0.8), rough: 0.95, kind: 2 };
  for (const b of SIDES) {
    s.add('thigh' + b, rod([0, 0, 0], [0, 21, 0], 2.8, 2.2), under, 1.5);
    s.add('shin' + b, rod([0, 0, 0], [0, 10, 0], 2.1, 2), under, 1.2);
    s.add('shin' + b, rod([0, 11, 0], [0, 20.5, 0], 2, 1.9), skin, 0.4);
    s.add('foot' + b, ball([0, 0.6, 0], [2.2, 2.2, 2.2]), skin, 1);
  }
}

/** A skirt of cloth around both legs. color(a, v, y, lit) gets the angle, the distance down from 0 to 1 and the height. */
export function gown({ length = 37, flare = 6, pleats = 13, deep = 0.8, color, top = 44, width = 7.1, rough = 0.95, columns = 220, rows = 84 }) {
  return sheet(columns, rows, (u, v) => {
    const a = u * Math.PI * 2, cx = Math.cos(a), cz = Math.sin(a), wide = smooth(0, 0.9, v), y = top - v * length + (noise(cx * 4, 2, cz * 4) - 0.5) * 1.2 * v;
    const pleat = Math.sin(a * pleats + noise(cx * 2 + 5, v * 1.5, cz * 2) * 5) * (0.1 + wide * deep) + (noise(cx * 3 + 5, v * 3, cz * 3) - 0.5) * 1.3 * wide;
    const r = width + v * (flare + smooth(0.3, -0.6, cx) * 2) + pleat, lit = mix(0.56, 1.1, clamp(0.5 + pleat * 0.45)) * (0.88 + noise2(cx * 3, v * 5, cz * 3) * 0.24);
    const t = smooth(0.03, 0.5, v * length / 37) * 0.9, near = smooth(-0.8, 0.8, cz), low = smooth(28, 12, y) * 0.9;
    return {
      p: [cx * r * 0.86, y, cz * r * 1.08], rough, kind: 2, ...paint(color(a, v, y), lit),
      weights: [['skirt', 1 - t], ['thighB', t * near * (1 - low)], ['thighF', t * (1 - near) * (1 - low)], ['shinB', t * near * low], ['shinF', t * (1 - near) * low]].filter(w => w[1] > 0.001).sort((p, q) => q[1] - p[1]).slice(0, 4),
    };
  }, { closed: true });
}
/** A color, or a color with a metal look, darkened by the folds. */
const paint = (c, lit) => (Array.isArray(c) ? { color: c.map(v => v * lit) } : { color: c.color.map(v => v * lit), rough: c.rough, metal: c.metal });
export const GOLD = { color: [0.86, 0.61, 0.22], rough: 0.38, metal: 0.65 };

/** A flat panel hanging from the belt in front or behind. color(z, v) gets the place across (-1 to 1) and down (0 to 1). */
export function panel({ front = true, top = 1, length = 26, width = 5, out = 8.2, flare = 1.6, color, tails = 0 }) {
  const q = front ? 1 : -1;
  return sheet(60, 110, (u, v) => {
    const z = (u - 0.5) * 2, long = length * (1 - tails * Math.abs(z)), y = top - v * long;
    const ripple = Math.sin(z * 5.5 + noise(z * 2, v * 3, q) * 4) * (0.1 + v * 0.6), t = smooth(0.08, 0.8, v) * 0.85, near = smooth(-0.9, 0.9, z);
    return {
      p: [q * (out + v * flare * 2 + ripple - z * z * 1.1), 43 + y, z * (width + v * 1.2)], rough: 0.9, kind: 2, ...paint(color(z, v), mix(0.72, 1.12, clamp(0.5 + ripple))),
      weights: [['skirt', 1 - t], ['thighB', t * near], ['thighF', t * (1 - near)]].filter(w => w[1] > 0),
    };
  }, { flip: !front });
}

// Things that hang and swing on their own bones

const upright = origin => ({ origin, x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] });
export const CAPE_STEP = 11;
export const CAPE_REST = Object.fromEntries([0, 1, 2, 3, 4].map(i => ['cape' + i, upright([-7, 66 - i * CAPE_STEP, 0])]));

/** A cape from the shoulders. color(z, v) as in panel. */
export function cape({ length = 50, color, spread = 6, width = 9.5 }) {
  return sheet(110, 90, (u, v) => {
    const z = (u - 0.5) * 2, hem = noise(u * 7, 1, 3) * 3 * smooth(0.7, 1, v), down = v * (length - hem), wave = Math.sin(z * 9 + noise(u * 3, v * 2, 7) * 3.5) * (0.15 + v * 1.5);
    const at = down / CAPE_STEP, i = Math.min(4, Math.floor(at)), k = clamp(at - i), held = smooth(0.16, 0.02, v);
    const w = [['torso', held], ['cape' + i, (1 - held) * (1 - (i < 4 ? smooth(0.5, 1, k) * 0.5 : 0))], ['cape' + Math.min(4, i + 1), i < 4 ? (1 - held) * smooth(0.5, 1, k) * 0.5 : 0]];
    return {
      p: [-7.4 + z * z * mix(5.2, 2.5, smooth(0, 0.4, v)) - v * 1.5 + wave, 67.5 - down - z * z * 0.8, z * (width + v * spread)], rough: 0.85, kind: 2,
      ...paint(color(z, v), mix(0.6, 1.12, clamp(0.5 + wave * 0.4))), weights: w.filter(e => e[1] > 0),
    };
  });
}

/** A sword along its own bone, with the hand at the origin and the point at length. */
export const PROP_REST = { sword: upright([60, 0, 0]), staff: upright([90, 0, 0]) };
export function sword({ length = 42, blade, hilt = gold, grip = leather }) {
  const s = new Sculpture(PROP_REST), a = (shape, style, k = 0.15) => s.add('sword', shape, style, k);
  a(rod([0, 4, 0], [0, length - 3, 0], 1.75, 1.15, 0.3), blade, 0.2);
  a(rod([0, length - 3.5, 0], [0, length, 0], 1.1, 0.15, 0.3), blade, 0.3);
  a(rod([0, -3.6, 0], [0, 3, 0], 0.72, 0.72), grip);
  for (let i = 0; i < 5; i++) a(hoop([0, -3 + i * 1.3, 0], 0.7, 0.16), grip, 0.1);
  a(chain([[-5.6, 4.6, 0, 0.75], [-3, 3.4, 0, 0.6], [0, 3.2, 0, 0.85], [3, 3.4, 0, 0.6], [5.6, 4.6, 0, 0.75]]), hilt, 0.2);
  a(ball([0, 3.3, 0], [1.3, 1.3, 1]), hilt, 0.2);
  a(ball([0, -4.6, 0], [1.25, 1.25, 1]), hilt, 0.2);
  return s.mesh(0.26, null);
}

// Armour

/** Plate on the chest, hips and shoulders. muscled shapes the chest plate like a body. */
export function cuirass(s, plate, trim, { muscled = false, slim = 0 } = {}) {
  s.add('torso', ball([-0.2, 15.5, 0], [6.9, 10.3, 9.2 - slim]), plate, 1);
  s.add('torso', ball([0.6, 5, 0], [5.3 - slim * 0.3, 8, 6.6 - slim * 0.6]), plate, 2.2);
  s.add('skirt', ball([0, -1.5, 0], [5.8, 5.6, 7.4]), plate, 2);
  both(q => {
    s.add('torso', rod([-1.4, 25.5, q * 1.5], [-0.9, 23.4, q * (8.3 - slim)], 3.1, 2.8), plate, 2.2);
    s.add('torso', ball([-3.4, 15, q * 5], [3.3, 8.5, 4]), plate, 1.4);
    if (muscled) {
      s.add('torso', ball([5, 18.5, q * 4.4], [2.9, 3.9, 4.8]), plate, 0.7);
      for (let i = 0; i < 3; i++) s.add('torso', ball([5.5, 12.2 - i * 3.5, q * 2.1], [1.4, 1.75, 2]), plate, 0.5);
      s.add('torso', rod([7, 22, q * 0.6], [4.6, 22.6, q * 8], 0.42, 0.42), trim, 0.15);
      s.add('torso', chain([[6.9, 14.3, q * 0.7, 0.4], [6.4, 13.9, q * 4.5, 0.4], [3.6, 15.5, q * 7.9, 0.4]]), trim, 0.15);
    } else s.add('torso', ball([3.4, 17.5, q * 3.5], [4, 5.2, 4.2]), plate, 1.1);
  });
  if (!muscled) {
    s.add('torso', rod([7.1, 21, 0], [6, 6, 0], 0.45, 0.3), plate, 0.9);
    for (let i = 0; i < 2; i++) s.add('torso', hoop([0.5, 7.6 - i * 2.9, 0], 5.6 - slim * 0.4, 0.42, 1.02, 1.17), plate, 0.5);
  }
  s.add('torso', hoop([0.3, 25.9, 0], 4.4, 1.1, 1, 1.12, 0.2), plate, 0.5);
  s.add('torso', hoop([0.5, 27.3, 0], 4.1, 0.5, 1, 1.08, 0.24), trim, 0.2);
  s.add('skirt', hoop([0, 1, 0], 6.6, 1.05, 0.9, 1.1), leather, 0.25);
  s.add('skirt', slab([6.7, 1, 0], [0.7, 1.7, 1.9], 0.4), trim, 0.2);
}

/** Shoulder, arm and leg plates. */
export function plates(s, plate, trim, { arms = true, slim = 0 } = {}) {
  for (const b of SIDES) {
    const q = sign(b), arm = 'arm' + b, fore = 'fore' + b, thigh = 'thigh' + b, shin = 'shin' + b, c = slim * 0.35;
    s.add(arm, ball([-0.2, -0.3, q * 1.4], [5.1 - c, 4.4, 4.9 - c]), plate, 0.5);
    for (const [y, r] of [[2.9, 4.5], [5.1, 4.2], [7.2, 3.9]]) {
      s.add(arm, hoop([0, y, q * 0.7], r - c, 0.85), plate, 0.25);
      s.add(arm, hoop([0, y + 0.95, q * 0.7], r - c + 0.25, 0.28), trim, 0.1);
    }
    s.add(arm, rod([0, 3, 0], [0, 15, 0], 3.7 - c, 3.1 - c), arms ? plate : leather, 0.6);
    s.add(fore, ball([0.5, 0, 0], [3.7 - c, 3.1, 3.7 - c]), plate, 0.5);
    s.add(fore, ball([0.9, 0, q * 3], [1.9, 2.1, 1]), plate, 0.4);
    s.add(fore, rod([0, 2.4, 0], [0, 13, 0], 3.3 - c, 2.3), plate, 0.4);
    for (const [y, r] of [[3.4, 3.2], [13, 2.35]]) s.add(fore, hoop([0, y, 0], r - c * 0.5, 0.45), trim, 0.15);
    s.add(thigh, rod([0, 0, 0], [0, 19, 0], 5.4 - c, 3.9 - c), plate, 1.6);
    s.add(thigh, ball([-1.6, 9, 0], [3.9 - c, 8.6, 3.8 - c]), plate, 0.9);
    s.add(thigh, hoop([0, 17.3, 0], 3.9 - c, 0.5), trim, 0.2);
    s.add(shin, ball([-1.5, 0, 0], [3.5 - c, 3.5, 3.5 - c]), plate, 0.5);
    s.add(shin, ball([-0.6, 0, q * 3], [2, 2.3, 1]), plate, 0.4);
    s.add(shin, hoop([0, 3.5, 0], 3.35 - c, 0.5), trim, 0.2);
    s.add(shin, rod([0, 3.6, 0], [0, 19.5, 0], 3.4 - c, 2.4), plate, 0.5);
    s.add(shin, ball([1.6, 8, 0], [2.7, 5.4, 2.9 - c]), plate, 0.9);
    s.add(shin, rod([-2.9, 4, 0], [-2.1, 18.5, 0], 0.6, 0.5), plate, 0.6);
    s.add(shin, hoop([0, 19.3, 0], 2.45, 0.5), trim, 0.2);
    s.add('foot' + b, ball([0, 0.8, 0], [2.6, 2.4, 2.6]), plate, 0.8);
  }
}

// Emblems: true inside the drawing, with x across and y up, about one unit in size.
export const fleur = (x, y) => {
  x = Math.abs(x);
  const petal = Math.hypot(x / 0.2, (y - 0.42) / 0.55) < 1 || (y > 0.7 && x < (1.05 - y) * 0.5);
  const side = Math.abs(Math.hypot(x - 0.36, (y - 0.2) * 0.9) - 0.25) < 0.1 && (y > 0.1 || x > 0.45);
  const foot = y < -0.08 && y > -0.75 && (Math.hypot(x / 0.13, (y + 0.4) / 0.36) < 1 || Math.abs(Math.hypot(x - 0.3, y + 0.25) - 0.2) < 0.075 && y < -0.25);
  return petal || side || foot || (Math.abs(y + 0.05) < 0.09 && x < 0.42);
};
export const shamrock = (x, y) => [[0, 0.38], [-0.36, -0.08], [0.36, -0.08]].some(([cx, cy]) => Math.hypot(x - cx, y - cy) < 0.33) || (y < 0 && y > -0.8 && Math.abs(x - y * y * 0.25) < 0.07);

// The rope belt

const upper = { ...Object.fromEntries(['torso', 'skirt'].map(k => [k, REST[k]])) };

/** The rope belt in three pieces: two turns around the waist, then the knot with its hanging ends. */
export function rope(piece, [dark, light] = [[0.38, 0.29, 0.16], [0.84, 0.75, 0.52]]) {
  const cord = { color: (x, y, z) => mixColor(dark, light, noise(x * 3, y * 3, z * 3)), rough: 0.9, kind: 2 };
  const wound = (center, turns, n, radius = 0.5) => [0, 1, 2].map(c => chain(Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, a = t * turns * Math.PI * 2 + (c * Math.PI * 2) / 3, [p, u, v] = center(t);
    return [0, 1, 2].map(k => p[k] + u[k] * Math.cos(a) * radius + v[k] * Math.sin(a) * radius).concat(radius * 1.05);
  })));
  const s = new Sculpture(upper);
  const around = y => t => {
    const a = t * Math.PI * 2, d = [Math.cos(a), 0, Math.sin(a)];
    return [[d[0] * 7.3, y + Math.cos(a) * 0.3, d[2] * 8.5], d, [0, 1, 0]];
  };
  if (piece < 2) {
    for (const c of wound(around([0.6, 2.4][piece]), 21, 126)) s.add('skirt', c, cord, 0.12);
    return s.mesh(0.3, null);
  }
  s.add('skirt', chain([[7.7, 2.7, 1.6, 0.95], [8.6, 1.4, 2.8, 1.05], [8.1, 0, 3.8, 0.95], [7.5, 1.3, 3.3, 0.95]]), cord, 0.25);
  for (const [z, end] of [[2.3, -19], [3.8, -15]]) {
    for (const c of wound(t => [[8.4 + Math.sin(t * 3) * 0.5, mix(0.5, end, t), z + Math.sin(t * 5) * 0.3], [1, 0, 0], [0, 0, 1]], 8, 44, 0.42)) s.add('skirt', c, cord, 0.12);
    for (const k of [0.35, 0.5, 0.65]) s.add('skirt', ball([8.4 + Math.sin(k * 3) * 0.5, mix(0.5, end, k), z + Math.sin(k * 5) * 0.3], [1.1, 0.95, 1.1]), cord, 0.2);
    for (let i = 0; i < 9; i++) s.add('skirt', rod([8.5, end, z], [8.5 + Math.cos(i * 0.7) * 0.8, end - 2.6, z + Math.sin(i * 0.7) * 0.8], 0.28, 0.16), cord, 0.12);
  }
  return s.mesh(0.3, null);
}

