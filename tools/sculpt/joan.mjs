// Joan of Arc: silver plate armour, blue tabard with a gold lily, short cape, headband, sword and banner.
import { ball, chain, clamp, hoop, mix, mixColor, noise, noise2, rod, Sculpture, sheet, smooth } from './engine.mjs';
import { cape, CAPE_REST, cuirass, fleur, gold, GOLD, hand, leather, panel, plates, PROP_REST, SIDES, steel, sword, wood } from './parts.mjs';
import { comb, hang, human, mane, scalpLine } from './head.mjs';
import { LINKS, REST } from './rest.mjs';

const BLUE = [0.09, 0.2, 0.55], WHITE = [0.9, 0.89, 0.86];

function body() {
  const s = new Sculpture(REST);
  plates(s, steel, steel, { slim: 1 });
  cuirass(s, { ...steel, color: (x, y, z) => (x > 3 && fleur(z / 4.6, (y - 17) / 4.6) ? BLUE : steel.color(x, y, z)) }, gold, { slim: 1 });
  // Overlapping plates below the belt.
  for (let i = 0; i < 3; i++) s.add('skirt', hoop([0, -1.4 - i * 2.2, 0], 6.1 + i * 0.35, 1.25, 0.92, 1.12), steel, 0.3);
  return s.mesh(0.48, LINKS);
}

const { head, hair } = human({
  width: 0.95, jaw: 0.78, chin: 0.4, soft: 1, cheekbones: 1.1, brow: 0.05, brows: 0.18, neck: 3.25, throat: 0, frown: 0.3, blush: 0.9, tone: [[0.89, 0.72, 0.64], [0.83, 0.62, 0.54]],
  eyes: { open: 1.3, tilt: 0.1, color: [0.3, 0.19, 0.11] }, nose: { length: -0.15, width: 0.8, bridge: -0.15, tip: 0.84, out: -0.25 }, lips: { full: 1.2, width: 0.9, color: [0.74, 0.4, 0.38] }, ears: false,
}, {
  origin: REST.head.origin, rest: REST.head, lash: 1.35,
  // A bob to the jaw, with a fringe.
  scalp: { line: scalpLine(-0.2, -5), thick: 0.75, mass: mane(-6.3, { front: y => mix(0.9, 2.1, smooth(-5, 2, y)), wide: 5.9, deep: 7.3, flare: 0.35 }), roots: [0.11, 0.065, 0.045], colors: [[0.1, 0.055, 0.035], [0.36, 0.21, 0.13]], count: 5200,
    flow: hang(), length: ([x, y, z]) => (x > 2.5 && Math.abs(z) < 4 ? 2.7 : x > -0.8 && Math.abs(z) < 3.6 ? 5.5 : Math.max(2.5, y + 7.3)), lift: t => 0.06 + 0.3 * t, steps: 8, width: 0.13, wave: 0.25, seed: 5, stop: ([x, y, z], k) => x > 2.3 && Math.abs(z) < 5.2 && y < 1.9 + k * 1.3 + Math.abs(z) * 0.12 },
  brow: { colors: [[0.12, 0.07, 0.05], [0.3, 0.18, 0.12]], thick: 0.6, count: 120 },
  extra: s => {
    s.add('head', hoop([-1, 4.7, 0], 7.5, 0.3, 1.0, 0.86, -0.06), gold, 0.1);
    s.add('head', ball([6.45, 4.25, 0], [0.4, 0.62, 0.62]), { color: [0.1, 0.25, 0.8], rough: 0.05 }, 0.08);
  },
});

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
  detail: [head, ...SIDES.flatMap(b => [() => hand(b, { style: gauntlet, shape: 'grip', bare: 12, wrist: 1.9 }), () => sabaton(b)]), () => sword({ length: 41, blade: { ...steel, color: [0.86, 0.9, 0.96], rough: 0.16 }, grip: leather }), pole],
  hair: [hair],
  cloth: [() => panel({ color: tabard, length: 25, width: 5.6, out: 7.6 }), () => panel({ color: tabard, length: 22, width: 5.6, out: 7.4, front: false }),
    () => cape({ length: 40, width: 8.2, spread: 3.5, color: (z, v) => (v > 0.95 || Math.abs(z) > 0.95 ? GOLD : BLUE) }), banner],
};
