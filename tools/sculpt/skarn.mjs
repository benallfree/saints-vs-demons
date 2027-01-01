// Skarn, the demon: a muscular horned body with claws, hooves and glowing cracks.
import { ball, chain, clamp, hoop, join, mix, mixColor, noise, noise2, rod, Sculpture, sheet, slab, smooth } from './engine.mjs';
import { addHead, FACE, person } from './head.mjs';
import { LINKS, REST, TAIL, TAIL_REST, TAIL_STEP } from './rest.mjs';

const RED = [0.66, 0.1, 0.075], DEEP = [0.3, 0.035, 0.045], DARK = [0.1, 0.03, 0.04], PALE = [0.78, 0.24, 0.13];

/** Red skin that darkens by amount dark(y), with blotches and fine bumps. crack(x, y, z) is where the game may draw glowing cracks. */
const skin = (dark = () => 0, crack = () => 0) => ({
  color: (x, y, z) => {
    const blotch = noise2(x * 0.22 + 3, y * 0.22, z * 0.22), fine = noise(x * 1.3, y * 1.3, z * 1.3);
    const c = mixColor(RED, PALE, smooth(0.55, 0.8, blotch) * 0.6);
    return mixColor(mixColor(c, DEEP, clamp(smooth(0.5, 0.2, blotch) * 0.6 + fine * 0.18 + dark(y))), DARK, crack(x, y, z) * 0.45);
  },
  glow: (x, y, z) => crack(x, y, z) * 0.65,
  bump: (x, y, z) => (noise2(x * 0.9, y * 0.9, z * 0.9) - 0.5) * 0.28,
  rough: 0.52, kind: 6,
});
const horn = {
  color: (x, y, z) => mixColor([0.2, 0.13, 0.1], [0.83, 0.74, 0.56], clamp(noise(x * 0.6, y * 2.4, z * 0.6) * 0.55 + 0.25)),
  bump: (x, y, z) => Math.sin((x + y * 1.4 + z * 0.3) * 2.6) * 0.09,
  rough: 0.45, kind: 5,
};
const claw = { color: (x, y, z) => mixColor([0.07, 0.05, 0.05], [0.5, 0.42, 0.32], noise(x, y, z)), rough: 0.3, kind: 5 };
const tooth = { color: [0.9, 0.84, 0.66], rough: 0.3, kind: 5 };
const iron = {
  color: (x, y, z) => mixColor([0.2, 0.2, 0.23], [0.33, 0.2, 0.13], smooth(0.55, 0.8, noise2(x * 0.5, y * 0.5, z * 0.5)) * 0.8),
  bump: (x, y, z) => (noise2(x * 1.1, y * 1.1, z * 1.1) - 0.5) * 0.22,
  rough: 0.42, metal: 0.85, kind: 3,
};
const leather = { color: (x, y, z) => mixColor([0.1, 0.06, 0.05], [0.2, 0.12, 0.08], noise2(x * 0.7, y * 0.7, z * 0.7)), rough: 0.7, kind: 7 };

const chestCrack = (x, y, z) => smooth(10, 4, Math.hypot(y - 15, z * 0.9)) * smooth(0, 4, x);
const armCrack = (x, y) => smooth(3, 9, y);
const shoulderCrack = (x, y) => smooth(8, 1, y) * 0.9;

function body() {
  const s = new Sculpture(REST);
  const torso = skin(y => smooth(8, 0, y) * 0.25, chestCrack), plain = skin();
  const both = fn => [-1, 1].forEach(fn);

  s.add('torso', ball([-0.4, 15.5, 0], [6.6, 10, 9.2]), torso, 1);
  s.add('torso', ball([0.6, 5, 0], [4.8, 8.5, 6.4]), torso, 3);
  s.add('skirt', ball([0, -1.5, 0], [5.4, 5.5, 7.4]), plain, 3);
  both(q => {
    s.add('torso', rod([-1.6, 29, q * 1.5], [-1.2, 23.6, q * 8.5], 3.1, 2.7), torso, 2.5);
    s.add('torso', ball([-3, 13.5, q * 7.2], [3.3, 8.5, 3.3]), torso, 1.6);
    s.add('torso', ball([-5, 19, q * 4.4], [2.1, 4.8, 3.2]), torso, 1.1);
    s.add('torso', rod([-5.6, 3, q * 1.9], [-5.8, 14, q * 2], 1.7, 1.5), torso, 1.2);
    s.add('torso', ball([5, 18.6, q * 4.5], [2.9, 3.9, 5]), torso, 0.8);
    s.add('torso', ball([4.3, 21.4, q * 6.2], [2.3, 2.6, 3.4]), torso, 1.2);
    for (let i = 0; i < 4; i++) s.add('torso', ball([5.3 - i * 0.12, 12.4 - i * 3.5, q * 2.05], [1.35, 1.75, 1.95]), torso, 0.55);
    s.add('torso', ball([2.7, 5.4, q * 5.3], [2.9, 5.2, 2.1]), torso, 0.9);
    for (let i = 0; i < 4; i++) s.add('torso', rod([4.4 - i * 0.35, 14 - i * 2.5, q * 5.6], [1.6, 15.6 - i * 2.4, q * 8.3], 0.85, 1.05), torso, 0.7);
    s.add('torso', rod([0.6, 30.5, q * 3], [4, 25.2, q * 1], 1.1, 0.9), torso, 0.8);
    s.add('torso', rod([3.2, 24.6, q * 1], [1.4, 24.8, q * 8.6], 0.95, 1.05), torso, 0.9);
    s.add('skirt', ball([-3.5, -3.6, q * 3.6], [3.9, 4.6, 3.9]), plain, 1.3);
  });
  s.add('torso', rod([-0.6, 22, 0], [-0.6, 29.5, 0], 4.9, 4), torso, 2);
  s.cut('torso', rod([-8.3, 4, 0], [-8.2, 22, 0], 1.4, 1.2), 1.5);
  s.cut('torso', ball([6.7, 3.4, 0], 0.55), 0.5);
  for (let i = 0; i < 6; i++) s.add('torso', rod([-5.6 - Math.sin(i * 0.6) * 0.8, 26 - i * 4, 0], [-10.4 - Math.sin(i * 0.6) * 1.6, 28 - i * 4.3, 0], 1.15, 0.12), horn, 0.5);

  for (const b of ['F', 'B']) {
    const q = b === 'F' ? -1 : 1, arm = 'arm' + b, fore = 'fore' + b, thigh = 'thigh' + b, shin = 'shin' + b;
    const upper = skin(y => smooth(8, 16, y) * 0.2, shoulderCrack), lower = skin(y => smooth(2, 15, y) * 0.75, armCrack);
    s.add(arm, rod([0, -1, 0], [0, 15, 0], 3, 2.7), upper, 2.2);
    s.add(arm, ball([-1.3, 2, 0], [4.1, 6, 4.3]), upper, 1.2);
    s.add(arm, ball([1.2, 2.2, q * 1.4], [3.7, 5.6, 3.9]), upper, 0.7);
    s.add(arm, ball([-1.9, 9.2, 0.5], [2.5, 4.7, 2.3]), upper, 0.6);
    s.add(arm, ball([-1.7, 9, -0.9], [2.3, 4.9, 2.2]), upper, 0.5);
    s.add(arm, ball([1.9, 8.2, 1.1], [2.3, 5.3, 2]), upper, 0.7);
    s.add(arm, ball([1.8, 8.8, -1.1], [2.2, 4.9, 2]), upper, 0.5);
    s.add(arm, rod([0, -1.5, q * 3.2], [-0.8, -6.8, q * 4.8], 1.7, 0.15), horn, 0.5);
    s.add(arm, rod([1.6, 1.4, q * 3.8], [1.6, -2.4, q * 6.4], 1.15, 0.12), horn, 0.5);

    s.add(fore, rod([0, 0, 0], [0, 14, 0], 2.9, 1.95), lower, 1.8);
    s.add(fore, ball([-1, 3.8, 0.9], [2.5, 5.4, 2.5]), lower, 0.7);
    s.add(fore, ball([1, 4.2, -0.8], [2.4, 5.6, 2.3]), lower, 0.6);
    s.add(fore, ball([0.3, 4.6, q * 1.9], [1.9, 5.4, 1.5]), lower, 0.5);
    s.add(fore, rod([1.9, -0.2, 0], [4.6, -2.8, 0], 1.3, 0.12), horn, 0.5);

    const leg = skin(y => smooth(10, 24, y) * 0.4), calf = skin(y => 0.3 + smooth(4, 18, y) * 0.6, (x, y) => smooth(7, 15, y));
    s.add(thigh, rod([0, 0, 0], [0, 20, 0], 5.3, 3.1), leg, 2.6);
    s.add(thigh, ball([-2.3, 9.3, 0], [3.2, 8.4, 2.5]), leg, 0.8);
    s.add(thigh, ball([-1.1, 11.3, q * 2.7], [2.9, 7, 2.3]), leg, 0.6);
    s.add(thigh, ball([-1.9, 16.8, -q * 1.9], [2, 3.4, 1.8]), leg, 0.5);
    s.add(thigh, ball([2.3, 9.6, 1.5], [2.7, 7.8, 2.2]), leg, 0.7);
    s.add(thigh, ball([2.3, 9.2, -1.6], [2.6, 7.4, 2.2]), leg, 0.5);
    s.add(shin, rod([0, 0, 0], [0, 20.5, 0], 3.2, 2.1), calf, 2);
    s.add(shin, ball([-2.3, 0.2, 0], [1.7, 2.3, 2]), calf, 0.7);
    s.add(shin, ball([2, 6, q * 1.3], [2.5, 5.6, 2]), calf, 0.7);
    s.add(shin, ball([1.9, 6.8, -q * 1.4], [2.4, 5.2, 1.9]), calf, 0.5);
    s.add(shin, rod([-1.8, 3, 0], [-1.5, 19, 0], 1, 0.8), calf, 0.9);
    s.add(shin, rod([1.9, 12, 0], [2, 20, 0], 0.9, 1), calf, 0.8);
    s.add('foot' + b, ball([0, 0.6, 0], [3.1, 2.8, 2.9]), calf, 1.5);
  }
  return s.mesh(0.6, LINKS);
}

// His skull is a person's, with heavier bones, and the same anatomy under the scales.
const FACE_OF = person({
  width: 1.04, jaw: 1.22, chin: 2, cheekbones: 1.9, brow: 2.6, neck: 4.9, gaunt: 1, age: 0.9, frown: 1, ears: false,
  nose: { length: -0.3, width: 1.35, bridge: 0.35, tip: 0.95, out: -0.15 }, eyes: { open: 1.05, tilt: 0.24, color: [1, 0.66, 0.1] }, lips: { full: 0.75, width: 1.25 }, smile: -0.5,
});
function head() {
  const s = new Sculpture({ head: REST.head }), both = fn => [-1, 1].forEach(fn), near = (x, y, z, c, r) => Math.exp(-(((x - c[0]) ** 2 + (y - c[1]) ** 2 + (Math.abs(z) - c[2]) ** 2) / (r * r)));
  const hide = skin(y => smooth(-3, -9, y) * 0.3, (x, y) => smooth(3.4, 6.5, y) * 0.8);
  const face = {
    ...hide,
    color: (x, y, z) => {
      const dark = clamp(0.95 * near(x, y, z, [5, 0, 2.3], 1.5) + 0.8 * near(x, y, z, [6.2, -5, 0.8], 1.5) + 0.6 * near(x, y, z, [4, -3.9, 3.6], 1.5) + 0.5 * near(x, y, z, [7.2, -3, 0.4], 0.8));
      return mixColor(hide.color(x, y, z), [0.13, 0.02, 0.03], dark);
    },
    bump: (x, y, z) => (noise2(x * 1.3, y * 1.3, z * 1.3) - 0.5) * 0.16,
  };
  const gum = { color: [0.16, 0.015, 0.02], rough: 0.3 }, a = (shape, style = face, k = 0.6) => s.add('head', shape, style, k);
  addHead(s, FACE_OF, face);
  // The mouth is open, with the corners pulled back.
  s.cut('head', Object.assign((x, y, z) => {
    const t = Math.abs(z) / 2.75, mid = -5.0 + 0.5 * t * t, high = 0.72 * Math.max(0, 1 - t * t) ** 0.6;
    return x < 2.6 ? 2 : Math.max(Math.abs(y - mid) - high, (t - 1) * 2);
  }, { center: [5, -5, 0], reach: 3.4 }), 0.18);
  a(ball([3.3, -5, 0], [1.9, 1.8, 2.5]), gum, 0.15);
  for (let i = -4; i <= 4; i++) {
    const t = i / 4.4, x = 5.75 - t * t * 1.55, z = t * 2.5, rise = 0.5 * t * t, fang = Math.abs(i) === 2;
    a(rod([x - 0.1, -4.15 + rise * 0.5, z], [x + (fang ? 0.3 : 0.08), (fang ? -6.15 : -4.95) + rise, z], fang ? 0.36 : 0.3, fang ? 0.05 : 0.14), tooth, 0.05);
    if (Math.abs(i) < 4) a(rod([x - 0.35, -6 + rise, z + 0.28], [x - 0.15, Math.abs(i) === 3 ? -4.1 : -5.2, z + 0.28], 0.27, 0.06), tooth, 0.05);
  }
  both(q => {
    // Pointed ears that lie back, horns from the temples, and a row of spikes on the brow and the jaw.
    a(chain([[-1.1, -0.6, q * 4.9, 1.15], [-2.2, 0.9, q * 6.3, 1.0], [-3.9, 3.0, q * 7.9, 0.6], [-5.3, 4.9, q * 9, 0.1]]), face, 0.5);
    s.cut('head', rod([0.0, -0.4, q * 5.9], [-3.1, 2.7, q * 8.3], 0.62, 0.16), 0.35);
    a(ball([0.8, 4.6, q * 3.8], [2.5, 1.7, 2.4]), face, 0.9);
    a(chain([[0.8, 4.6, q * 4, 2.1], [0.7, 7, q * 6.6, 2.0], [1.5, 10.2, q * 8.6, 1.75], [3.2, 13.5, q * 9.5, 1.42], [5.7, 16.1, q * 9.2, 1.0], [8.5, 17.7, q * 8.2, 0.56], [10.8, 18.1, q * 7.2, 0.1]]), horn, 0.4);
    a(chain([[4.9, 2.9, q * 1.7, 0.75], [5.9, 4.4, q * 2, 0.45], [6.2, 6.2, q * 2.2, 0.05]]), horn, 0.2);
    a(chain([[3.9, 2.8, q * 3.5, 0.65], [4.5, 4.1, q * 4.1, 0.38], [4.4, 5.6, q * 4.5, 0.05]]), horn, 0.2);
    for (const [x, y, z, r] of [[3.1, -7.1, 2.9, 0.62], [1.2, -5.8, 4, 0.52], [-0.2, -4.4, 4.7, 0.42]]) a(rod([x, y, q * z], [x - 0.4, y - 1.9 * r * 1.6, q * (z + 1.5 * r * 1.6)], r, 0.05), horn, 0.3);
  });
  a(rod([5.6, -8.3, 0], [6.9, -11.6, 0], 0.85, 0.06), horn, 0.45);
  return s.mesh(0.3, null, 1.5, FACE);
}

/** A clawed hand on its own bone, with the palm toward +x. */
function hand(b) {
  const s = new Sculpture({ ['hand' + b]: REST['hand' + b] }), on = 'hand' + b, side = b === 'F' ? 1 : -1;
  const dark = skin(() => 0.8, (x, y) => smooth(21, 16, y));
  s.add(on, rod([0, 14.6, 0], [0, 15.5, 0], 2.1, 2), dark, 1);
  s.add(on, ball([-0.1, 16.8, 0], [1.6, 2.8, 2.6]), dark, 1);
  for (let i = 0; i < 4; i++) {
    const z = (i - 1.5) * 1.35, l = [0.85, 1, 0.95, 0.75][side > 0 ? 3 - i : i], w = z * 1.25;
    s.add(on, chain([[-0.7, 18.3, z, 0.82], [-0.9, 18.3 + 2.5 * l, w, 0.72], [0.5, 18.3 + 4.5 * l, w * 1.08, 0.6]]), dark, 0.35);
    s.add(on, ball([-1, 18.3 + 2.5 * l, w], 0.8), dark, 0.3);
    s.add(on, chain([[0.3, 18.3 + 4.3 * l, w * 1.08, 0.58], [1.5, 18.3 + 5.8 * l, w * 1.1, 0.4], [3, 18.3 + 6.5 * l, w * 1.1, 0.06]]), claw, 0.15);
    s.add(on, rod([-1.2, 14.4, z * 0.7], [-1.5, 18, z], 0.3, 0.35), dark, 0.4);
  }
  s.add(on, chain([[0.5, 15, side * 2, 1.05], [1.6, 17.4, side * 3.4, 0.85], [2.2, 19.2, side * 3, 0.65]]), dark, 0.5);
  s.add(on, chain([[2.2, 19.1, side * 3, 0.6], [2.7, 20.6, side * 2.5, 0.38], [3.3, 21.9, side * 1.7, 0.06]]), claw, 0.15);
  const wrist = new Sculpture({ ['fore' + b]: REST['fore' + b] }).add('fore' + b, rod([0, 11.5, 0], [0, 14.6, 0], 2.1, 2.1), dark);
  return join([s.mesh(0.3, null), wrist.mesh(0.4, null)]);
}

/** Iron bracers with rivets and spikes. */
function bracer(b) {
  const s = new Sculpture(REST), on = 'fore' + b, side = b === 'F' ? -1 : 1;
  s.add(on, rod([0, 5.5, 0], [0, 12.4, 0], 3.75, 2.95), iron, 0.3);
  for (const [y, r] of [[5.2, 3.7], [8.7, 3.35], [12.3, 2.9]]) s.add(on, hoop([0, y, 0], r, 0.5), iron, 0.25);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    for (const [y, r] of [[7, 3.75], [10.5, 3.3]]) s.add(on, ball([Math.cos(a) * r, y, Math.sin(a) * r], 0.36), iron, 0.12);
  }
  for (const y of [7, 10.4]) s.add(on, rod([-0.5, y, side * 3], [-1, y - 1, side * 6.2], 0.95, 0.08), iron, 0.3);
  s.cut(on, rod([0, 2, 0], [0, 5.6, 0], 2.9, 2.9), 0.3);
  return s.mesh(0.33, null);
}

/** A cloven hoof with a tuft of hair above it. */
function hoof(b) {
  const s = new Sculpture(REST), on = 'foot' + b;
  const shell = { color: (x, y, z) => mixColor([0.05, 0.035, 0.035], [0.24, 0.17, 0.13], noise(x * 0.5, y * 3, z * 0.5)), bump: (x, y) => Math.sin(y * 5) * 0.06, rough: 0.35, kind: 5 };
  const fur = { color: (x, y, z) => mixColor([0.05, 0.02, 0.02], [0.24, 0.05, 0.04], noise(x * 2, y * 0.4, z * 2)), bump: (x, y, z) => (noise(x * 2.2, y * 0.35, z * 2.2) - 0.5) * 0.9, rough: 0.9, kind: 4 };
  s.add(on, rod([-0.2, 4.5, 0], [0, 0.2, 0], 2.4, 3.1), fur, 0.5);
  for (const q of [-1, 1]) {
    s.add(on, rod([0.3, -0.3, q * 1.45], [3.6, -2.5, q * 1.55], 2, 1.55), shell, 0.35);
    s.add(on, slab([1.6, -3, q * 1.6], [3.7, 1, 1.45], 0.7), shell, 0.5);
    s.add(on, rod([-2.3, 0.6, q * 1.5], [-3.9, -1.6, q * 1.8], 0.7, 0.3), shell, 0.3);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    s.add(on, rod([Math.cos(a) * 2.6, 2.2, Math.sin(a) * 2.5], [Math.cos(a) * 3.5, -1.2 - noise(i * 3.3, 0, 0), Math.sin(a) * 3.3], 0.75, 0.08), fur, 0.3);
  }
  return s.mesh(0.33, null);
}

/** Belt with a ram skull buckle. */
function belt() {
  const s = new Sculpture(REST), bone = { ...tooth, color: (x, y, z) => mixColor([0.42, 0.33, 0.22], [0.86, 0.78, 0.6], noise2(x, y, z)), rough: 0.55 };
  s.add('skirt', hoop([0, 0.8, 0], 7.2, 1.15, 0.83, 1.07), leather, 0.3);
  s.add('skirt', hoop([0, 2.1, 0], 7.25, 0.5, 0.83, 1.05), iron, 0.2);
  s.add('skirt', hoop([0, -0.5, 0], 7.4, 0.5, 0.83, 1.07), iron, 0.2);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    if (Math.cos(a) < 0.93) s.add('skirt', rod([Math.cos(a) * 6.9, 0.8, Math.sin(a) * 8.8], [Math.cos(a) * 7.7, 0.8, Math.sin(a) * 9.8], 0.62, 0.1), iron, 0.15);
  }
  s.add('skirt', ball([7, 1.2, 0], [1.5, 1.9, 1.75]), bone, 0.3);
  s.add('skirt', rod([7.3, 0, 0], [8, -2.6, 0], 1.25, 0.75), bone, 0.5);
  for (const q of [-1, 1]) {
    s.cut('skirt', ball([8.1, 1.1, q * 0.85], [0.8, 0.55, 0.5]), 0.25);
    s.cut('skirt', ball([8.7, -2, q * 0.3], [0.4, 0.5, 0.18]), 0.15);
    s.add('skirt', chain([[6.9, 2, q * 1.4, 0.75], [6.8, 2.8, q * 3, 0.65], [7, 1.9, q * 4.3, 0.52], [7.4, 0.5, q * 4.2, 0.38], [7.9, 0.1, q * 3.4, 0.1]]), horn, 0.2);
  }
  return s.mesh(0.3, null);
}

/** Torn cloth in front and behind, hanging from the belt. */
function loincloth(front) {
  const q = front ? 1 : -1;
  return sheet(56, 48, (u, v) => {
    const z = (u - 0.5) * 2, tear = noise(u * 9, front ? 2 : 8, 0) * 7 + noise(u * 31, 3, front ? 1 : 5) * 3.2;
    const y = 0.5 - v * (23 - tear - Math.abs(z) * 3), fold = Math.sin(z * 8.5 + noise(u * 4, v * 2, 9) * 3) * (0.25 + v * 0.85);
    const p = [q * (6.9 + v * 1.6 - z * z * (1.7 - v * 0.6) + fold), 43 + y, z * (5 + v * 0.6)];
    const t = smooth(0.1, 0.9, v) * 0.62, near = smooth(-0.9, 0.9, z), edge = smooth(0.82, 1, v);
    const stripe = smooth(0.12, 0.08, Math.abs(Math.abs(z) - 0.78));
    let color = mixColor([0.075, 0.05, 0.06], [0.17, 0.08, 0.08], noise2(u * 14, v * 9, 1));
    color = mixColor(color, [0.45, 0.26, 0.08], stripe * 0.75);
    color = mixColor(color, [0.03, 0.02, 0.02], edge * 0.8);
    return { p, color: color.map(c => c * mix(0.6, 1, clamp(0.5 + fold * 0.6))), rough: 0.95, kind: 2, weights: [['skirt', 1 - t], ['thighB', t * near], ['thighF', t * (1 - near)]] };
  }, { flip: !front });
}

/** The tail stands straight up in the rest pose, along its own bones. */
function tail() {
  const s = new Sculpture(TAIL_REST), length = TAIL * TAIL_STEP, look = skin(y => 0.25 + y * 0.03);
  for (let i = 0; i < TAIL; i++) {
    const r = k => 3.1 * (1 - k / (TAIL + 1.5)) + 0.25;
    s.add('tail' + i, rod([0, 0, 0], [0, TAIL_STEP, 0], r(i), r(i + 1)), look, 0.8);
    for (const at of [0.25, 0.75]) s.add('tail' + i, rod([r(i) * 0.7, TAIL_STEP * at, 0], [r(i) * 1.25 + 0.9, TAIL_STEP * (at + 0.3), 0], 0.6 * (1 - i / 14), 0.06), horn, 0.3);
  }
  const last = 'tail' + (TAIL - 1);
  s.add(last, rod([0, TAIL_STEP, 0], [0, TAIL_STEP + 9, 0], 0.8, 0.06), claw, 0.4);
  for (const q of [-1, 1]) s.add(last, chain([[0, TAIL_STEP + 5, 0, 0.75], [q * 2.6, TAIL_STEP + 2.2, 0, 0.6], [q * 4.2, TAIL_STEP - 1.4, 0, 0.07]]), claw, 0.6);
  const links = Object.fromEntries(Array.from({ length: TAIL }, (_, i) => ['tail' + i, ['tail' + (i - 1), 'tail' + (i + 1)]]));
  return s.mesh(0.42, links, 1.2);
}

export const rest = { ...REST, ...TAIL_REST };
/** The pieces to sculpt, each listed under the mesh it ends up in. */
export const pieces = {
  body: [body],
  detail: [head, () => hand('F'), () => hand('B'), () => bracer('F'), () => bracer('B'), () => hoof('F'), () => hoof('B'), belt, tail],
  cloth: [() => loincloth(true), () => loincloth(false)],
};
