// Joan of Arc: silver plate armour, blue tabard with a gold lily, short cape, headband, sword and banner.
import { ball, chain, clamp, hoop, mix, mixColor, noise, noise2, rod, Sculpture, sheet, smooth } from './engine.mjs';
import { cape, CAPE_REST, cuirass, face, FAIR, fleur, gold, GOLD, hair, hand, leather, panel, plates, PROP_REST, shortHair, SIDES, skinOf, steel, sword, wood } from './parts.mjs';
import { LINKS, REST } from './rest.mjs';

const BLUE = [0.09, 0.2, 0.55], WHITE = [0.9, 0.89, 0.86], skin = skinOf(FAIR), brown = hair([0.15, 0.08, 0.05], [0.4, 0.23, 0.13]);

function body() {
  const s = new Sculpture(REST);
  plates(s, steel, steel, { slim: 1 });
  cuirass(s, { ...steel, color: (x, y, z) => (x > 3 && fleur(z / 4.6, (y - 17) / 4.6) ? BLUE : steel.color(x, y, z)) }, gold, { slim: 1 });
  // Overlapping plates below the belt.
  for (let i = 0; i < 3; i++) s.add('skirt', hoop([0, -1.4 - i * 2.2, 0], 6.1 + i * 0.35, 1.25, 0.92, 1.12), steel, 0.3);
  return s.mesh(0.48, LINKS);
}

function head() {
  const s = new Sculpture({ head: REST.head });
  face(s, { skin, soft: 1, brows: brown, eyes: [0.3, 0.2, 0.11], nose: 0.7, lips: [0.72, 0.34, 0.32], neck: 3, ears: false });
  shortHair(s, brown, { line: 4.6, thick: 1.1, back: -4 });
  // A bob that hangs to the jaw, with locks beside the face.
  for (let i = 0; i < 13; i++) {
    const a = 1.15 + (i / 12) * (Math.PI * 2 - 2.3), x = Math.cos(a) * 6.3 - 1.4, z = Math.sin(a) * 5.9, n = noise(i * 2.3, 1, 1);
    s.add('head', chain([[x * 0.9, 4.5, z * 0.9, 1.7], [x * 1.06, 0, z * 1.05, 1.75], [x * 1.05, -4 - n * 2, z * 1.06, 1.3], [x * 0.95 + 0.5, -6.5 - n * 2, z * 0.98, 0.2]]), brown, 0.5);
  }
  for (let i = 0; i < 5; i++) s.add('head', chain([[2.6, 7.4, (i - 2) * 1.6, 1.1], [5, 6, (i - 2) * 1.9, 0.85], [5.7, 4.1, (i - 2) * 2.1 + 0.4, 0.15]]), brown, 0.4);
  s.add('head', hoop([-1, 4.6, 0], 6.75, 0.5, 1.03, 0.94, -0.06), gold, 0.15);
  s.add('head', ball([6, 4.3, 0], [0.5, 0.8, 0.8]), { color: [0.1, 0.25, 0.8], rough: 0.05 }, 0.1);
  return s.mesh(0.22, null);
}

const gauntlet = { color: steel.color, bump: steel.bump, rough: 0.3, metal: 0.9, kind: 3 };
/** A plated foot, pointed at the toe. */
function sabaton(b) {
  const s = new Sculpture(REST), on = 'foot' + b;
  s.add(on, rod([0, 2, 0], [0.4, -1, 0], 2.6, 2.6), steel, 0.6);
  for (let i = 0; i < 5; i++) s.add(on, ball([1 + i * 1.5, -1.4 - i * 0.28, 0], [1.9, 2.1 - i * 0.14, 2.6 - i * 0.22]), steel, 0.12);
  s.add(on, rod([7, -2.9, 0], [9.6, -3.4, 0], 1.3, 0.3), steel, 0.4);
  s.add(on, ball([-1.6, -1.8, 0], [2, 1.9, 2.2]), steel, 0.5);
  s.add(on, rod([-3, -0.6, 0], [-5.4, 0.2, 0], 0.4, 0.2), gold, 0.2);
  s.cut(on, rod([-8, -6, 0], [12, -6, 0], 2.1, 2.1, 3), 0.2);
  return s.mesh(0.3, null);
}

/** The banner's pole. Its cloth hangs on a chain of five bones behind it. */
const FLAG = 5, FLAG_STEP = 10.5, FLAG_LONG = 50;
const FLAG_REST = Object.fromEntries(Array.from({ length: FLAG }, (_, i) => ['flag' + i, { origin: [-60 - i * FLAG_STEP, 0, 0], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }]));
function pole() {
  const s = new Sculpture(PROP_REST), a = (shape, style = gold, k = 0.2) => s.add('staff', shape, style, k);
  a(rod([0, 0, 0], [0, 105, 0], 0.85, 0.75), wood);
  for (const y of [0.6, 52, 72, 104]) a(hoop([0, y, 0], 0.8, 0.5));
  a(ball([0, 106, 0], 1.3));
  a(rod([0, 106.5, 0], [0, 110.5, 0], 1.9, 0.15, 0.35));
  return s.mesh(0.28, null);
}
function banner() {
  return sheet(190, 120, (u, v) => {
    const across = u * FLAG_LONG, split = Math.max(0, u - 0.72) * 18 * (1 - Math.abs(v - 0.5) * 2), y = -v * 31 + (v - 0.5) * u * 5, x = -Math.min(across, FLAG_LONG - split);
    const at = across / FLAG_STEP, i = Math.min(FLAG - 1, Math.floor(at)), k = smooth(0.5, 1, at - i) * 0.5, wave = Math.sin(u * 11 - v * 2.5) * u * 1.1;
    const edge = v < 0.05 || v > 0.95 || across > FLAG_LONG - split - 1.6, line = (v > 0.075 && v < 0.09) || (v < 0.925 && v > 0.91);
    // Lilies in rows, every other row moved by half a step.
    const row = Math.floor(v * 3), cx = ((across / 11 + (row % 2) * 0.5) % 1) - 0.5, cy = v * 3 - row - 0.5, lily = across > 2 && across < 46 - split && fleur(cx * 2.9, -cy * 2.5);
    const gilt = edge || line || lily;
    return {
      p: [-60 + x, y, wave], color: (gilt ? GOLD.color : WHITE).map(c => c * mix(0.78, 1.05, clamp(0.5 + Math.cos(u * 11 - v * 2.5) * 0.5)) * (0.9 + 0.15 * noise2(u * 8, v * 8, 1))),
      rough: gilt ? 0.45 : 0.9, metal: gilt ? 0.5 : 0, kind: 2, weights: [['flag' + i, i < FLAG - 1 ? 1 - k : 1], ['flag' + (i + 1), i < FLAG - 1 ? k : 0]].filter(w => w[1] > 0),
    };
  });
}

const tabard = (z, v) => {
  const rim = Math.abs(z) > 0.84 && Math.abs(z) < 0.95 || v > 0.94 && v < 0.98;
  return rim || fleur(z * 1.35, (0.56 - v) * 4.2) ? GOLD : mixColor(BLUE, [0.05, 0.11, 0.35], noise2(z * 3, v * 8, 2) * 0.5);
};
export const rest = { ...REST, ...CAPE_REST, sword: PROP_REST.sword, staff: PROP_REST.staff, ...FLAG_REST };
export const pieces = {
  body: [body],
  detail: [head, ...SIDES.flatMap(b => [() => hand(b, { style: gauntlet, shape: 'fist', turn: Math.PI / 2, bare: 12, wrist: 1.9 }), () => sabaton(b)]), () => sword({ length: 41, blade: { ...steel, color: [0.86, 0.9, 0.96], rough: 0.16 }, grip: leather }), pole],
  cloth: [() => panel({ color: tabard, length: 25, width: 5.6, out: 7.6 }), () => panel({ color: tabard, length: 22, width: 5.6, out: 7.4, front: false }),
    () => cape({ length: 40, width: 8.2, spread: 3.5, color: (z, v) => (v > 0.95 || Math.abs(z) > 0.95 ? GOLD : BLUE) }), banner],
};
