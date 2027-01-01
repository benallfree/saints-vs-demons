// Brother Wolf, who runs with Saint Francis. His legs, head and tail each have a bone.
import { ball, chain, mixColor, noise, noise2, rod, Sculpture, smooth } from './engine.mjs';

const upright = origin => ({ origin, x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] });
const LEGS = { legFF: [11, 20, -3.6], legFB: [11, 20, 3.6], legBF: [-11, 20, -3.4], legBB: [-11, 20, 3.4] };
export const rest = {
  body: upright([0, 22, 0]), head: upright([17, 29, 0]), tail: upright([-15, 25, 0]),
  ...Object.fromEntries(Object.entries(LEGS).flatMap(([k, o]) => [[k, upright(o)], [k + '2', upright([o[0] + (k[3] === 'B' ? -1.5 : 0), 10, o[2]])]])),
};
const links = { body: ['head', 'tail', ...Object.keys(LEGS)], head: ['body'], tail: ['body'] };
for (const k of Object.keys(LEGS)) {
  links[k] = ['body', k + '2'];
  links[k + '2'] = [k];
}

const fur = (tone = 0, along = 0) => ({
  color: (x, y, z) => {
    const n = noise(x * 0.5, y * 1.6, z * 1.6) * 0.6 + noise(x * 1.2, y * 3, z * 3) * 0.4;
    return mixColor(mixColor([0.17, 0.17, 0.19], [0.58, 0.56, 0.54], n), [0.84, 0.8, 0.74], smooth(along + 1, along - 4, y) * 0.75 + tone);
  },
  bump: (x, y, z) => (noise(x * 0.55, y * 1.8, z * 1.8) - 0.45) * 1.1 + (noise(x * 1.3, y * 3.5, z * 3.5) - 0.5) * 0.35, rough: 0.9, kind: 4,
});

function wolf() {
  const s = new Sculpture(rest), coat = fur(0, -4), a = (b, shape, style = coat, k = 1) => s.add(b, shape, style, k);
  a('body', ball([8, 0, 0], [8.5, 8.2, 5.8]));
  a('body', ball([-2, 0.6, 0], [11, 6.4, 5]), coat, 3);
  a('body', ball([-11, 0.4, 0], [6.5, 6.6, 5]), coat, 3);
  a('body', rod([11, 3, 0], [17, 8, 0], 6, 4.6), coat, 2.5);
  const mane = fur(0, -6);
  for (let i = 0; i < 9; i++) a('body', rod([14 - i * 2.4, 6.6, (i % 3) - 1], [10 - i * 2.6, 10 - i * 0.25, (i % 3) - 1], 1.7, 0.3), mane, 1);
  a('tail', chain([[0, 0, 0, 1.8], [-5, -2, 0, 2.6], [-11, -6, 0, 2.7], [-16, -9, 0, 1.2], [-18, -10, 0, 0.2]]), coat, 1.5);
  for (const k of Object.keys(LEGS)) {
    const hind = k[3] === 'B' ? 0 : 0, rear = k.startsWith('legB'), leg = fur(0.2, -30);
    a(k, rod([0, 1, 0], [rear ? -1.5 : 0, -10, 0], rear ? 3.7 : 3, 1.7), leg, 2);
    a(k + '2', rod([0, 0, 0], [rear ? 0.8 : hind, -8, 0], 1.65, 1.15), leg, 0.8);
    a(k + '2', ball([1.4, -9, 0], [2.3, 1.1, 1.5]), leg, 0.6);
    for (let i = -1; i <= 1; i++) a(k + '2', rod([3, -9.2, i * 0.8], [4, -9.7, i * 0.9], 0.34, 0.08), { color: [0.06, 0.05, 0.05], rough: 0.4 }, 0.1);
  }
  return s.mesh(0.42, links);
}

function head() {
  const s = new Sculpture(rest), coat = fur(0, -2.2), a = (shape, style = coat, k = 0.8) => s.add('head', shape, style, k), black = { color: [0.03, 0.03, 0.035], rough: 0.25 };
  a(ball([2, 2, 0], [5, 4.3, 4.2]));
  a(rod([4.5, 1, 0], [11.4, -0.4, 0], 2.7, 1.55), coat, 1.4);
  a(rod([3.5, -2, 0], [10, -2.5, 0], 1.7, 0.95), coat, 0.5);
  a(rod([-4, -3, 0], [1, 1, 0], 4.8, 4.4), coat, 2);
  s.cut('head', rod([7, -1.9, -4], [7.2, -1.9, 4], 0.35, 0.35), 0.3);
  a(ball([12.6, 0.2, 0], [0.9, 0.8, 0.95]), black, 0.2);
  for (const q of [-1, 1]) {
    a(rod([0.6, 4.6, q * 2.3], [-0.6, 10, q * 3.2], 1.75, 0.15, 0.7), coat, 0.5);
    s.cut('head', rod([1.9, 5.6, q * 2.6], [0.6, 8.8, q * 3.1], 0.7, 0.2), 0.3);
    a(rod([5.4, 3.1, q * 1.4], [3.8, 3.2, q * 3.2], 0.75, 0.6), coat, 0.5);
    a(ball([5.2, 2, q * 2.3], [0.8, 0.7, 0.7]), { color: (x, y, z) => (Math.hypot(y - 2, Math.abs(z) - 2.5) < 0.24 ? [0.01, 0.01, 0.01] : [0.95, 0.68, 0.16]), rough: 0.08 }, 0.08);
    a(rod([10.3, -1.3, q * 0.9], [10.4, -3, q * 0.95], 0.32, 0.06), { color: [0.93, 0.9, 0.8], rough: 0.25 }, 0.06);
    for (let i = 0; i < 4; i++) a(rod([-1, 0.5 - i * 1.5, q * 3.6], [-4.5, -1.5 - i * 1.8, q * 5], 1.4, 0.2), coat, 0.7);
  }
  return s.mesh(0.28, null);
}

export const pieces = { body: [wolf], detail: [head] };
