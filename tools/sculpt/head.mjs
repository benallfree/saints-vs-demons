// Human heads with the proportions of real ones.
//
// The head's frame has x forward, y up and z toward the camera. One unit is about 1.35 cm: the chin is at y = -8.6 and the
// top of the skull at y = 8, so the eyes, at EYE, lie halfway down. Distances below come from average adult measurements:
// eyes 2.33 from the middle, an eye opening 2.25 wide, a nose 2.6 wide, a mouth 3.7 wide, ears from the brow to the nose.
import { ball, chain, clamp, emptyMesh, join, mix, mixColor, noise, noise2, rod, Sculpture, smooth } from './engine.mjs';

/** The middle of the eyeball on the +z side, and its radius. The shader in src/render/models.js paints the iris around it. */
export const EYE = [4.3, -0.2, 2.33], EYE_RADIUS = 0.92;

const smin = (a, b, k) => {
  const h = clamp(0.5 + (0.5 * (b - a)) / k);
  return mix(b, a, h) - k * h * (1 - h);
};
const smax = (a, b, k) => -smin(-a, -b, k);

/** A smooth curve through [y, value] points, given from high y to low y. */
function curve(points) {
  return y => {
    let i = 0;
    while (i < points.length - 2 && y < points[i + 1][0]) i++;
    const [p0, p1, p2, p3] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
    const t = clamp((p1[0] - y) / (p1[0] - p2[0])), m = (a, b, c) => (a === b ? c[1] - b[1] : ((c[1] - a[1]) / (a[0] - c[0])) * (p1[0] - p2[0]));
    const m1 = i ? m(p0, p1, p2) : p2[1] - p1[1], m2 = i < points.length - 2 ? m(p1, p2, p3) : p2[1] - p1[1], t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * m1 + (3 * t2 - 2 * t3) * p2[1] + (t3 - t2) * m2;
  };
}

/** Distance to a line of points, and how far along it, from 0 to 1. Distance along x counts for a third, as the line lies near the skin. */
function toLine(points, x, y, z) {
  let best = 1e9, at = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i], b = points[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const t = clamp(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz || 1));
    const d = Math.hypot((x - a[0] - dx * t) / 3, y - a[1] - dy * t, z - a[2] - dz * t);
    if (d < best) [best, at] = [d, (i + t) / (points.length - 1)];
  }
  return [best, at];
}

const DEFAULTS = {
  /** Width of the skull and of the jaw, and how far the chin stands out. 1 is average for a man. */
  width: 1, jaw: 1, chin: 1, cheekbones: 1, brow: 1, neck: 4, throat: 1,
  /** Hollow cheeks, loose skin and wrinkles, from 0 to 1. */
  gaunt: 0, age: 0,
  /** Fuller cheeks, from 0 to 1. */
  soft: 0,
  nose: { length: 0, width: 1, bridge: 0, tip: 1, out: 0 },
  /** How far the lids are open, and how much the outer corner is raised. */
  eyes: { open: 1, tilt: 0.06, color: [0.3, 0.2, 0.12], gaze: 1 },
  lips: { full: 1, width: 1, color: [0.66, 0.38, 0.34] },
  /** -1 to 1: the corners of the mouth. */
  smile: 0,
  /** Brows pulled down and together, from 0 to 1. */
  frown: 0,
  ears: true, stubble: 0, tone: [[0.86, 0.68, 0.6], [0.79, 0.57, 0.49]], flush: [0.8, 0.42, 0.37], blush: 0.75,
};

/** Describes one person: fills in what is missing. */
export function person(p = {}) {
  const out = { ...DEFAULTS, ...p };
  for (const k of ['nose', 'eyes', 'lips']) out[k] = { ...DEFAULTS[k], ...p[k] };
  return out;
}

// The opening of the eye, seen from the front. u runs from the inner corner (-1) to the outer one (1).
const LID = 1.14;
function opening(p) {
  const { open, tilt } = p.eyes, squint = Math.max(0, p.smile) * 0.16;
  return {
    upper: u => tilt * u + (0.43 * open - p.age * 0.05) * Math.max(0, 1 - Math.abs(u + 0.12) ** 2.2 / (u > -0.12 ? 1.28 : 0.775)) ** 0.8,
    lower: u => tilt * u - (0.3 * open - squint) * Math.max(0, 1 - Math.abs(u - 0.12) ** 2.2 / (u < 0.12 ? 1.28 : 0.755)) ** 0.8,
  };
}

/** The line between the lips at z. */
const mouthLine = p => z => -5.02 + p.smile * (Math.abs(z) / 1.8) ** 2 * 0.62 - 0.07 * Math.cos(z * 2.4);
const mouthHalf = p => 1.78 * p.lips.width * (1 + Math.max(0, p.smile) * 0.2);
/** How much of a point is lip, from 0 to 1, and its place above (+) or below (-) the line. */
function lipAt(p, x, y, z) {
  const half = mouthHalf(p), t = Math.abs(z) / half;
  if (t >= 1 || x < 4) return [0, 0];
  const v = y - mouthLine(p)(z), full = p.lips.full;
  const up = (0.58 * (1 - t ** 1.7) + 0.07 * Math.exp(-(((Math.abs(z) - 0.42) / 0.25) ** 2)) - 0.05 * Math.exp(-((z / 0.2) ** 2))) * full, down = 0.7 * (1 - t ** 2.2) * full;
  return [smooth(0.06, -0.06, v > 0 ? v - up : -v - down), v > 0 ? v / Math.max(0.05, up) : v / Math.max(0.05, down)];
}

/** The wrinkles of a face: lines of points with a depth and a half width. They are mirrored to both sides. */
function wrinkles(p) {
  const a = p.age, s = Math.max(0, p.smile), list = [], add = (depth, wide, ...points) => depth > 0.01 && list.push({ depth, wide, points, mid: points[points.length >> 1], reach: 0 });
  // From the nostril around the mouth.
  add(0.06 + a * 0.2 + s * 0.2, 0.22 + a * 0.05, [6.3, -2.5, 1.45], [6.0, -3.4, 1.95 + s * 0.25], [5.6, -4.5, 2.45 + s * 0.35], [5.15, -5.5, 2.7 + s * 0.3]);
  // The fold of the upper lid.
  add(0.13 + a * 0.04, 0.09, [5.0, 0.18, 1.28], [5.3, 0.5, 1.9], [5.25, 0.54, 2.6], [4.9, 0.28, 3.35]);
  // Under the eye.
  add(0.05 + a * 0.1, 0.2, [5.3, -0.7, 1.35], [5.3, -1.15, 1.95], [5.05, -1.2, 2.75], [4.5, -0.85, 3.5]);
  add(a * 0.1 + p.frown * 0.08, 0.17, [6.2, 1.9, 0.42], [6.1, 1.2, 0.5], [5.9, 0.7, 0.62]);
  if (a > 0.1) {
    for (const [i, y] of [2.5, 3.35, 4.2].entries()) add(a * 0.1, 0.17, [6.1 - i * 0.18, y + 0.08, 0], [5.9 - i * 0.2, y + 0.18, 1.5], [5.3 - i * 0.22, y + 0.02, 2.7], [4.5 - i * 0.25, y - 0.25, 3.7]);
    add(a * 0.17, 0.15, [5.55, -5.35, 1.85], [5.45, -6.1, 2.1], [5.1, -7, 2.25]);
    add(a * 0.14, 0.14, [4.7, -2.4, 3.1], [4.3, -3.9, 3.5], [3.6, -5.3, 3.6]);
    if (a > 0.85) {
      for (const [i, z] of [0.3, 0.85, 1.35].entries()) add(0.1, 0.08, [6.45 - i * 0.12, -3.6 - i * 0.1, z], [6.35 - i * 0.15, -4.5, z * 1.05]);
      for (const y of [1.9, 2.95, 3.8]) add(0.07, 0.15, [6.1, y, 0], [5.85, y + 0.15, 1.3], [5.2, y - 0.1, 2.6]);
      for (const z of [0.4, 1.1]) add(0.09, 0.09, [6.1, -5.75, z], [5.75, -6.5, z * 1.1]);
      for (const i of [0, 1, 2]) add(0.13, 0.17, [4.9 - i * 0.55, -2.2 + i * 0.25, 2.9 + i * 0.45], [4.75 - i * 0.6, -3.5, 3.15 + i * 0.4], [4.35 - i * 0.7, -5.1 + i * 0.2, 3.15 + i * 0.3]);
      add(0.1, 0.15, [5.3, -1.75, 2.1], [4.95, -1.7, 2.9], [4.4, -1.3, 3.6]);
    }
    for (const q of [0, 1]) add(a * 0.1, 0.16, [0.6 + q * 0.6, -9.5 - q * 1.6, 3.4], [2.0, -10 - q * 1.6, 1.8], [2.35, -10.1 - q * 1.6, 0]);
  }
  if (a + s > 0.1) for (const [dy, dz] of [[0.35, 0.72], [-0.05, 0.8], [-0.42, 0.7]]) add(a * 0.09 + s * 0.05, 0.11, [4.15, -0.12 + dy * 0.5, 3.75], [3.8, -0.1 + dy * 1.2, 3.75 + dz * 0.6], [3.3, -0.1 + dy * 1.9, 3.75 + dz]);
  for (const w of list) w.reach = Math.max(...w.points.map(q => Math.hypot(...q.map((v, k) => v - w.mid[k])))) + w.wide * 3.2;
  return list;
}

/** The bare head as one shape: skull, face, jaw, neck, nose, lips and ears. */
export function headShape(p) {
  const W = p.width, J = p.jaw, both = z => Math.abs(z), N = p.nose, A = p.age, G = p.gaunt, sm = Math.max(0, p.smile), mouth = mouthLine(p), half = mouthHalf(p), lines = wrinkles(p);
  const skull = ball([-1.25, 2.15, 0], [7.25, 5.85, 5.5 * W]), back = ball([-3.6, 0.6, 0], [4.7, 4.6, 4.8 * W]), forehead = ball([1.2, 2.9, 0], [4.75, 4, 4.5 * W]);
  // The front of the face, without nose and lips, and its width and squareness at each height.
  const front = curve([[3, 5.9], [1.5, 5.85], [0.4, 5.45], [-1, 5.5], [-2.5, 5.7], [-4, 5.85], [-5.5, 5.75], [-6.6, 5.5], [-7.6, 5.55], [-8.6, 5.0]]);
  const wide = curve([[3, 4.9 * W], [1, 4.95 * W], [-1, 4.85 * W], [-2.5, 4.55 * mix(W, J, 0.25)], [-4, 4.2 * mix(W, J, 0.6)], [-5.5, 3.75 * mix(W, J, 0.9)], [-6.6, 3.15 * J], [-7.6, 2.4 * J], [-8.6, 1.7 * J]]);
  const middle = curve([[3, 0.6], [0, 1], [-2.5, 0.8], [-4.5, 0.5], [-5.8, 1.2], [-7, 2.3], [-8.6, 3.2]]), rear = curve([[3, -3], [-3, -2.4], [-4.6, -1.7], [-5.8, -0.4], [-7, 1.2], [-8.6, 2.4]]);
  const mask = (x, y, z) => {
    const f = front(y), m = middle(y), r = rear(y), w = wide(y), t = x - m, a = t > 0 ? f - m : m - r, n = t > 0 ? 2.35 : 2;
    const q = ((Math.abs(t) / a) ** n + (Math.abs(z) / w) ** n) ** (1 / n), s = Math.hypot(t, z) || 1e-3;
    // The section's own distance, corrected for how the radius changes with the angle.
    return smax((s - s / Math.max(q, 1e-3)) * 0.93, Math.max(-8.35 - y, y - 3) * 0.9, 1);
  };
  const chin = ball([4.45, -7.6, 0], [1.45 + 0.15 * p.chin, 1.15, 1.45 * J]), chinSide = ball([4.1, -7.75, 0.75 * J], [1.3, 0.95, 1.1]);
  const jaw = rod([-0.9, -4.3, 3.95 * J], [3.9, -7.55, 1.45 * J], 0.85, 0.85), ramus = rod([-0.7, -1, 4.6 * W], [-1, -4.3, 3.95 * J], 0.7, 0.85);
  const neck = rod([-2, -3, 0], [-1.3, -15, 0], p.neck, p.neck * 1.04), cord = rod([-2.6, -3.4, 4.3 * W], [0.9, -14, 0.9], 0.95, 0.75), nape = rod([-4.3, -3.5, 1.4], [-4.1, -14, 2.2], 1.9, 2.4);
  const arch = rod([4.05, -1.55, 3.3 * W], [-0.4, -0.9, 4.95 * W], 0.78, 0.42), cheek = ball([4.1, -1.9, 3.05 * W], [1.25, 1.15, 1.3]);
  const ridge = chain([[5.25, 1.5, 0.3, 0.72], [5.25, 1.72, 1.9, 0.72], [4.35, 1.6, 3.7 * W, 0.62], [3.5, 0.6, 4.35 * W, 0.5]]);
  const len = N.length, tip = [7.25 + N.out, -2.55 - len, 0], hump = N.bridge;
  const bridge = chain([[5.55, 1.15, 0, 0.5], [5.72, 0.35, 0, 0.42], [6.35 + hump * 0.4, -0.75, 0, 0.44], [6.95 + N.out * 0.8 + hump * 0.15, -1.8 - len * 0.6, 0, 0.5]]);
  const core = rod([4.75, 0.9, 0], [5.6, -2.2 - len * 0.6, 0], 0.66, 0.98), side = rod([5.1, -0.3, 0.55], [5.75, -2.5 - len * 0.7, 0.85 * N.width], 0.42, 0.62), bulb = ball(tip, [0.72 * N.tip, 0.62 * N.tip, 0.72 * N.tip * N.width]), septum = rod([tip[0] - 0.15, tip[1] - 0.4, 0], [5.95, -3.25 - len * 0.5, 0], 0.27, 0.3);
  const wing = ball([6.25, -2.85 - len * 0.7, 0.9 * N.width], [0.72, 0.55, 0.42]), nostril = ball([6.55, -3.28 - len * 0.75, 0.48 * N.width], [0.5, 0.36, 0.24]);
  const lid = ball(EYE, EYE_RADIUS + 0.17), apple = ball([4.75, -2.15, 2.9], [1.15, 1.0, 1.2]);
  // Soft pushes out (+) and in (-): middle, radius, amount.
  const pushes = [
    [[5.9, 0.35, 2.0], [1.3, 0.85, 1.15], -0.62 - G * 0.15 - A * 0.12], [[5.8, -0.1, 1.25], [1, 0.6, 0.5], -0.35],
    [[3.6, 2.6, 4.9 * W], [1.9, 1.7, 1.2], -0.28 - G * 0.25], [[5.7, 2.05, 1.9], [1.2, 0.55, 1.2], 0.14 * p.brow], [[5.9, 3.7, 1.7], [1.4, 1, 1.3], 0.14],
    [[3.6, -3.9, 3.9 * J], [1.9, 1.5, 1.3], -0.12 - G * 0.62], [[3.9, -3.9, 3.3], [1.8, 1.8, 1.4], 0.5 * p.soft], [[4.7, -2.9, 2.6], [1.1, 0.8, 1], 0.1 + A * 0.12 + sm * 0.25],
    [[5.6, -6.35, 0], [1, 0.45, 1.3], -0.2], [[5.9, -6.9, 1.7], [0.9, 0.7, 0.6], -0.08], [[2.2, -6.6, 2.9 * J], [1.5, 0.9, 1.1], A * 0.28],
    [[2.3, -9.2, 0], [0.8, 0.7, 0.7], 0.32 * p.throat], [[3.4, -8.8, 0], [1.3, 0.8, 1.6], A * 0.15],
    [[6.2, -4.1, 0.35], [0.5, 0.55, 0.16], 0.07], [[6.2, -4.05, 0], [0.5, 0.5, 0.17], -0.12], [[5.6, -5.05, half + 0.15], [0.7, 0.35, 0.3], -0.16 - sm * 0.12], [[5.3, -5.1, half + 0.55], [0.7, 0.6, 0.4], 0.1 + sm * 0.12],
    [[5.15, 0.95, 2.6], [0.8, 0.4, 1.1], 0.16 + A * 0.2 + p.frown * 0.12], [[5.2, -1.05, 2.1], [0.7, 0.4, 0.9], A * 0.2],
  ];
  const measure = (x, y, z) => {
    const s = both(z);
    let d = smin(smin(skull(x, y, z), back(x, y, z), 2), forehead(x, y, z), 1.5);
    if (y > 9 || x < -10) return d;
    d = smin(d, mask(x, y, z), 1.1);
    d = smin(d, smin(smin(jaw(x, y, s), ramus(x, y, s), 0.8), smin(chin(x, y, z), chinSide(x, y, s), 0.5), 0.8), 0.9);
    const n = smin(smin(neck(x, y, z), cord(x, y, s), 0.7), nape(x, y, s), 1.6);
    d = smin(d, n, 1);
    if (x > -3 && y < 4) {
      d = smin(d, smin(arch(x, y, s), cheek(x, y, s), 1) + 0.28 - 0.3 * (p.cheekbones - 1) - G * 0.1, 0.8);
      if (sm) d = smin(d, apple(x, y, s) + 0.62 - sm * 0.42, 1.1);
      d = smin(d, ridge(x, y, s) + 0.38 - 0.3 * p.brow, 0.7);
    }
    if (d < 3 && x > 0) {
      for (const [c, r, k] of pushes) {
        const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], e = ((c[2] ? s : z) - c[2]) / r[2], q = a * a + b * b + e * e;
        if (q < 7) d -= k * Math.exp(-q);
      }
    }
    if (x > 3 && y < 3 && y > -7) {
      let nose = smin(smin(bridge(x, y, z), bulb(x, y, z), 0.55), septum(x, y, z), 0.3);
      nose = smin(smin(nose, core(x, y, z), 0.6), side(x, y, s), 0.5);
      nose -= 0.05;
      nose = smin(nose, wing(x, y, s), 0.24);
      d = smin(d, nose, 0.6);
      d = smax(d, -nostril(x, y, s), 0.14);
      // Lips: the upper one overhangs the lower one a little, with a crease between them.
      const t = s / half;
      if (t < 1.15 && d < 1.5) {
        const v = y - mouth(z), edge = Math.max(0, 1 - t * t), full = p.lips.full;
        d -= 0.42 * full * edge ** 0.7 * Math.exp(-(((v - 0.24 * full) / 0.36) ** 2)) + 0.5 * full * edge ** 0.8 * Math.exp(-(((v + 0.38 * full) / 0.34) ** 2));
        d += 0.26 * smooth(1.05, 0.7, t) * Math.exp(-((v / 0.1) ** 2));
      }
      d = smin(d, lid(x, y, s), 0.3);
    }
    if (d < 1) for (const w of lines) {
      if (Math.hypot(x - w.mid[0], y - w.mid[1], s - w.mid[2]) > w.reach) continue;
      const [far, at] = toLine(w.points, x, y, s);
      if (far < w.wide * 3) d += w.depth * (w.points[0][2] ? smooth(0, 0.15, at + 0.02) : 1) * smooth(1, 0.8, at - 0.02) * Math.exp(-((far / w.wide) ** 2));
    }
    return d;
  };
  // Hair asks for the same point again, so the last answer is kept.
  let last = [NaN, 0, 0], answer = 0;
  const shape = (x, y, z) => {
    if (x === last[0] && y === last[1] && z === last[2]) return answer;
    last = [x, y, z];
    return (answer = measure(x, y, z));
  };
  return Object.assign(shape, { center: [-0.6, -3.2, 0], reach: 14 });
}

/** Skin with the color of each part of a face. */
export function faceSkin(p) {
  const [light, dark] = p.tone, lip = p.lips.color, A = p.age, near = (x, y, z, c, r) => Math.exp(-(((x - c[0]) / r) ** 2 + ((y - c[1]) / r) ** 2 + ((z - c[2]) / r) ** 2));
  const open = opening(p);
  return {
    color: (x, y, z) => {
      const s = Math.abs(z);
      let c = mixColor(light, dark, clamp(0.15 + 0.5 * noise2(x * 0.35 + 5, y * 0.35, z * 0.35) + 0.2 * (noise(x * 3, y * 3, z * 3) - 0.5)));
      const red = 0.3 * near(x, y, s, [4.6, -2.3, 3.1], 1.5) + 0.4 * near(x, y, s, [7.3, -2.6, 0.3], 1) + 0.45 * (p.ears ? near(x, y, s, [-1.8, -1, 6], 2) : 0) + 0.16 * near(x, y, s, [5.6, -7.6, 0], 1.2);
      c = mixColor(c, p.flush, clamp(red * p.blush));
      // Thin skin around the eyes is darker.
      c = mixColor(c, [dark[0] * 0.84, dark[1] * 0.75, dark[2] * 0.76], clamp((0.5 + A * 0.25) * near(x, y * 1.5, s, [5, -0.85, 1.9], 1.1) + 0.35 * near(x, y, s, [5.2, 0.6, 2.2], 0.9)));
      if (p.stubble) c = mixColor(c, [0.33, 0.28, 0.27], p.stubble * smooth(-2.4, -4, y + Math.max(0, 3 - x) * 0.3) * smooth(-9.6, -8.4, y) * smooth(-0.6, 1.5, x));
      if (A > 0.4) c = mixColor(c, [0.5, 0.33, 0.25], smooth(0.74, 0.8, noise2(x * 1.1 + 20, y * 1.1, z * 1.1)) * 0.35 * A);
      const [on, v] = lipAt(p, x, y, z);
      if (on) c = mixColor(c, mixColor(lip, lip.map(k => k * 0.62), smooth(0.35, 0, Math.abs(v))), on * 0.85);
      // The roots of the lashes.
      const u = (s - EYE[2]) / LID, w = y - EYE[1];
      if (x > 4 && Math.abs(u) < 1) c = mixColor(c, [0.2, 0.12, 0.1], 0.6 * smooth(0.14, 0.03, Math.abs(w - open.upper(u) - 0.03)) * smooth(1, 0.85, Math.abs(u)) + 0.3 * smooth(0.1, 0.02, Math.abs(w - open.lower(u))));
      return c;
    },
    bump: (x, y, z) => (noise2(x * 1.6, y * 1.6, z * 1.6) - 0.5) * 0.035 * (1 + A * 1.5), rough: 0.52, kind: 1,
  };
}

/** Both ears, in small cells. They lean back and stand out from the skull. */
function ears(p, rest) {
  const W = p.width, out = new Sculpture({ head: rest });
  const EAR = 0.86, turn = 0.45, c = Math.cos(turn), s = Math.sin(turn), tilt = 0.2, ct = Math.cos(tilt), st = Math.sin(tilt);
  const rim = chain([[0.1, 0.45, 0.2, 0.2], [0.25, 0.9, 0.38, 0.27], [0.35, 1.6, 0.42, 0.3], [-0.45, 2.15, 0.5, 0.32], [-1.4, 1.85, 0.6, 0.32], [-1.9, 0.85, 0.6, 0.31], [-1.75, -0.35, 0.5, 0.29], [-1.2, -1.25, 0.34, 0.28]]);
  const inner = chain([[-0.3, 1.25, 0.15, 0.22], [-0.85, 0.7, 0.34, 0.28], [-0.9, -0.3, 0.34, 0.28], [-0.45, -0.95, 0.3, 0.28]]), plate = ball([-0.7, 0.35, -0.05], [1.35, 1.95, 0.32]);
  const lobe = ball([-0.35, -1.65, 0.12], [0.62, 0.7, 0.3]), tragus = ball([0.38, -0.35, 0.25], [0.3, 0.42, 0.28]), root = ball([-0.3, 0, -0.7], [0.9, 1.6, 0.9]), bowl = ball([-0.1, 0, 0.35], [0.55, 0.85, 0.75]);
  const ear = (x, y, z) => {
    let u = (x + 1.35) / EAR, v = (y + 1.05) / EAR, w = (z - 5.1 * W) / EAR;
    if (u * u + v * v + w * w > 20) return (Math.sqrt(u * u + v * v + w * w) - 3.2) * EAR;
    [u, v] = [u * ct + v * st, v * ct - u * st];
    [u, w] = [u * c + w * s, w * c - u * s];
    let d = smin(smin(plate(u, v, w), rim(u, v, w), 0.16), inner(u, v, w), 0.2);
    d = smin(smin(d, lobe(u, v, w), 0.35), root(u, v, w), 0.4);
    d = smax(d, -bowl(u, v, w), 0.2);
    return smin(d, tragus(u, v, w), 0.15) * EAR;
  };
  for (const q of [-1, 1]) out.add('head', Object.assign((x, y, z) => ear(x, y, q * z), { center: [-1.6, -1, q * 5.5 * W], reach: 2.8 }), faceSkin(p), 0.01);
  return out.mesh(0.15, null);
}

/** Adds a whole head without hair to a sculpture. */
export function addHead(s, p, skin = faceSkin(p)) {
  const open = opening(p);
  s.add('head', headShape(p), skin, 0.01);
  for (const q of [-1, 1]) {
    s.cut('head', Object.assign((x, y, z) => {
      const u = (q * z - EYE[2]) / LID, w = y - EYE[1];
      if (x < 3.5) return 2;
      const k = clamp(u, -1, 1);
      return Math.max((w - open.upper(k)) * 0.8, (open.lower(k) - w) * 0.8, (Math.abs(u) - 1) * LID * 0.9);
    }, { center: [EYE[0] + 0.8, EYE[1], q * EYE[2]], reach: 1.4 }), 0.05);
    s.add('head', ball([EYE[0], EYE[1], q * EYE[2]], EYE_RADIUS), { color: p.eyes.color, rough: 0.05, shade: 0, kind: 8 }, 0.01);
  }
}

// Hair made of separate thin ribbons

/** A source of random numbers that gives the same hair every time. */
const randoms = seed => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const UNIT = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
const CROSS = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Remembers a shape's distance on a grid, as far as it is asked for. Returns the distance and the direction away from the surface. */
function remembered(shape, cell = 0.24) {
  const n = 220, seen = new Float32Array(n ** 3).fill(NaN), lo = -26;
  const at = (i, j, k) => {
    const q = i + n * (j + n * k);
    if (Number.isNaN(seen[q])) seen[q] = shape(lo + i * cell, lo + j * cell, lo + k * cell);
    return seen[q];
  };
  return p => {
    const g = p.map(v => (v - lo) / cell), [i, j, k] = g.map(v => clamp(Math.floor(v), 0, n - 2)), x = g[0] - i, y = g[1] - j, z = g[2] - k;
    const a = at(i, j, k), b = at(i + 1, j, k), c = at(i, j + 1, k), d = at(i + 1, j + 1, k), e = at(i, j, k + 1), f = at(i + 1, j, k + 1), m = at(i, j + 1, k + 1), o = at(i + 1, j + 1, k + 1);
    return {
      d: mix(mix(mix(a, b, x), mix(c, d, x), y), mix(mix(e, f, x), mix(m, o, x), y), z),
      n: UNIT([mix(mix(b - a, d - c, y), mix(f - e, o - m, y), z), mix(mix(c - a, d - b, x), mix(m - e, o - f, x), z), mix(mix(e - a, f - b, x), mix(m - c, o - d, x), y)]),
    };
  };
}

/**
 * Grows hair from a shape. root(random) proposes a point near the surface, or null. flow(p, t) is the direction the hair takes
 * at p, t of the way to its tip. Each hair keeps lift(t) above the shape. colors are [dark, light], and grey is the share of
 * white hairs. A hair ends early where stop(p, random) is true. The result is a mesh in the rest pose of the head bone.
 */
export function strands(shape, { count, root, flow, length, steps = 7, width = 0.13, lift = t => 0.1 + 0.15 * t, colors, grey = 0, seed = 1, free = 0, wave = 0.12, stop = null, origin }) {
  const out = emptyMesh(), random = randoms(seed), near = shape.near ??= remembered(shape);
  for (let made = 0, tries = 0; made < count && tries < count * 20; tries++) {
    let p = root(random);
    if (!p) continue;
    for (let i = 0; i < 3; i++) {
      const { n, d } = near(p);
      p = p.map((v, k) => v - n[k] * d);
    }
    if (root.keep && !root.keep(p)) continue;
    const spot = out.position.length;
    const long = (typeof length === 'function' ? length(p) : length) * (0.7 + 0.6 * random()), step = long / steps, tone = random(), white = random() < grey, phase = random() * 9, extra = random() * 0.16, sway = [random() - 0.5, random() - 0.5, random() - 0.5];
    const base = spot / 3, path = [];
    let lost = false, ended = false;
    for (let i = 0; i <= steps; i++) {
      if (ended) { path.push(path[i - 1]); continue; }
      const t = i / steps, { n, d } = near(p), want = lift(t) + extra * (0.3 + t), push = t > free && free ? Math.max(0, want - d) : want - d;
      // A hair that ran off a sharp edge would jump back in a zigzag.
      if (i && Math.abs(push) > Math.max(0.5, step * 0.8)) { lost = true; break; }
      p = p.map((v, k) => v + n[k] * push);
      path.push([p, n]);
      if (ended ||= stop?.(p, tone)) continue;
      const f = UNIT(flow(p, t).map((v, k) => v + sway[k] * 0.35)), w = wave * Math.sin(phase + t * 7);
      p = p.map((v, k) => v + f[k] * step + sway[k] * w * step);
    }
    if (lost) continue;
    made++;
    const shade = white ? mixColor(colors[1], [0.84, 0.82, 0.78], 0.55) : mixColor(colors[0], colors[1], clamp(0.15 + tone * 0.85));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, [q, n] = path[i], along = UNIT(path[Math.min(steps, i + 1)][0].map((v, k) => v - path[Math.max(0, i - 1)][0][k])), side = UNIT(CROSS(along, n)), w = width * (i ? 1 : 0.35) * (t < 0.6 ? 1 : 1 - ((t - 0.6) / 0.4) ** 1.5 * 0.92) / 2;
      const color = shade.map(c => c * mix(0.55, 1.08, smooth(0, 0.55, t)));
      for (const a of [-1, 1]) {
        out.position.push(...q.map((v, k) => v + side[k] * w * a + origin[k]));
        out.normal.push(...UNIT(n.map((v, k) => v + side[k] * a * 0.6 + (tone - 0.5) * 0.3 * side[k])));
        out.color.push(...color);
        out.surface.push(0.5, 0, 0);
        out.kind.push(9);
        out.weights.push([['head', 1]]);
      }
      if (i) {
        const k = base + i * 2;
        out.index.push(k - 2, k, k - 1, k - 1, k, k + 1);
      }
    }
  }
  return out;
}

/** Roots spread evenly over a box of directions from a middle point. keep(p) decides which stay, once they are on the surface. */
export const around = (middle, keep, { far = 6, from = [-1, -1, -1], to = [1, 1, 1] } = {}) => Object.assign(random => {
  const d = [0, 1, 2].map(k => mix(from[k], to[k], random())), l = Math.hypot(...d);
  return l > 1 || l < 0.05 ? null : d.map((v, k) => middle[k] + (v / l) * far);
}, { keep });

/** Distance to an outline of [x, y] points seen from the side: negative inside. */
export function outline(points) {
  return (x, y) => {
    let d = 1e9, inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [ax, ay] = points[i], [bx, by] = points[j], ex = bx - ax, ey = by - ay, t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey));
      d = Math.min(d, Math.hypot(x - ax - ex * t, y - ay - ey * t));
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    }
    return inside ? -d : d;
  };
}
/** Where short hair grows: behind the forehead, in front of and around the ear, and down to the neck. high moves the front line. */
export const scalpLine = (high = 0, back = -4.2) => outline([[5.6, 5 + high], [4.4, 4.5 + high], [3.3, 3 + high * 0.6], [2, 2.7], [1.5, 1.5], [1.25, -1.5], [0.35, -1.6], [0.3, 0.9], [-0.7, 1.75], [-2.2, 1.3], [-3, -0.4], [-3.1, -2.6], [-3.9, back], [-12, back - 0.3], [-12, 12], [9, 12], [7, 6]]);
/** Where a beard grows: the jaw, the chin, under the chin and the upper lip. */
export const beardLine = (low = 0) => outline([[1.3, -1.2], [1.9, -2.7], [3.1, -3.9 - low], [4.6, -4.1 - low * 0.4], [5.5, -3.55], [5.9, -3.3], [8, -3.3], [8, -10], [3.2, -10.2], [1.4, -9.4], [0, -7], [-0.5, -4.6], [0.3, -1.3]]);

/**
 * Hair that covers a part of the head: a dark layer on the skin, and hairs over it. line is a region from scalpLine or beardLine.
 * Returns the sculpted layer and the shape that the hairs should lie on.
 */
export function pelt(p, head, line, { thick = 0.35, lips = false, edge = 0.8, mass = null, bald = null } = {}) {
  // No hair on the lips or the ears.
  const bare = (x, y, z) => Math.max(lips ? lipAt(p, x, y, z)[0] : 0, p.ears ? 3.1 - Math.hypot(x + 1.1, (y + 1) * 0.85, Math.abs(z) - 5.9 * p.width) : 0);
  const close = (x, y, z) => {
    const d = head(x, y, z);
    if (d > thick + 1 || d < -2) return d - thick;
    const r = Math.max(line(x, y), bald ? bald(x, y, z) : -9);
    return Math.max(d - thick * smooth(0, -edge * 2, r) + 0.02, r * 0.8, bare(x, y, z) - 0.7);
  };
  const layer = Object.assign(mass ? (x, y, z) => smin(close(x, y, z), mass(x, y, z), 0.6) : close, { center: head.center, reach: head.reach + (mass ? 6 : 0) });
  return { layer, over: (x, y, z) => Math.min(head(x, y, z), layer(x, y, z)), inside: q => line(q[0], q[1]) < 0.3 * noise(q[0] * 9, q[1] * 9, q[2] * 9) && bare(...q) < 0.3 && !(bald?.(...q) > 0) };
}

/** Eyebrows and lashes, hair by hair. */
export function brows(p, shape, { colors, grey = 0, thick = 1, count = 170, long = 1, origin }) {
  const raise = Math.max(0, p.smile) * 0.2, f = p.frown, meshes = [];
  const arcY = u => 1.2 + raise + 0.5 * Math.sin(clamp(u * 0.68 + 0.02) * Math.PI) - 0.28 * u ** 3 - f * 0.45 * (1 - u) ** 2 + p.brow * 0.05 + (p.brows ?? 0);
  for (const q of [-1, 1]) {
    const root = Object.assign(random => {
      const u = random() ** 0.9, band = (0.27 - 0.17 * u ** 2) * thick * smooth(-0.1, 0.18, u);
      return [5.7 - u * u * 1.5, arcY(u) + (random() - 0.5) * 2 * band, q * (0.85 - f * 0.12 + u * 3)];
    }, {});
    meshes.push(strands(shape, {
      count, root, colors, grey, origin, steps: 3, width: 0.07, length: 0.75 * long, lift: t => 0.02 + 0.09 * t * long, wave: 0, seed: 11 + q,
      flow: ([, , z]) => { const u = clamp((Math.abs(z) - 0.85) / 3); return [-0.3 * u, mix(0.6, -0.35, smooth(0, 0.6, u)), q * mix(0.6, 1, smooth(0, 0.35, u))]; },
    }));
  }
  return meshes;
}
export function lashes(p, color = [0.09, 0.06, 0.05], long = 1, origin) {
  const open = opening(p), out = [];
  for (const q of [-1, 1]) for (const [upper, n] of [[true, 34], [false, 18]]) {
    const ball_ = Object.assign((x, y, z) => Math.hypot(x - EYE[0], y - EYE[1], z - q * EYE[2]) - EYE_RADIUS - 0.13, {});
    let i = 0;
    out.push(strands(ball_, {
      count: n, origin, colors: [color, color], steps: 3, width: 0.05, wave: 0, seed: 5, length: (upper ? 0.42 : 0.2) * long, lift: t => t * t * 0.5 * (upper ? 1 : 0.6),
      root: Object.assign(() => { const u = -0.8 + 1.72 * ((i++ % n) / (n - 1)); return [EYE[0] + 0.95, EYE[1] + (upper ? open.upper(u) : open.lower(u)), q * (EYE[2] + u * LID)]; }, {}),
      flow: ([, , z]) => [0.9, upper ? 0.25 : -0.5, q * (q * z - EYE[2]) * 0.5],
    }));
  }
  return out;
}

/**
 * A person's head in two pieces: the skin with the dark roots of the hair, and the hairs. hair and beard are lists for strands
 * with a pelt: { line, thick, mass, bald, root, ...strands }. extra(s) adds hats and the like.
 */
export function human(who, { origin, rest, scalp = null, beard = null, brow = null, lash = 1, extra = null, cell = 0.32, fine = FACE }) {
  const me = person(who), skull = headShape(me), pelts = [scalp, beard].filter(Boolean).map(h => ({ ...h, pelt: pelt(me, skull, h.line, { lips: h === beard, ...h }) }));
  const colors = brow?.colors ?? (scalp ?? beard)?.colors;
  return {
    head: () => {
      const s = new Sculpture({ head: rest });
      addHead(s, me);
      for (const h of pelts) s.add('head', h.pelt.layer, { color: (x, y, z) => mixColor(me.tone[1].map((c, i) => mix(c, h.roots[i], 0.35)), h.roots, h.mass?.(x, y, z) < 0.3 ? 1 : smooth(0.15, -0.7, h.line(x, y))), rough: 0.85, kind: 4 }, 0.1);
      extra?.(s, skull);
      const made = s.mesh(cell, null, 1.5, fine);
      return me.ears ? join([made, ears(me, rest)]) : made;
    },
    hair: () => join([
      ...pelts.map(h => strands(h.pelt.over, { origin, ...h, root: around(h.from ?? [-1.5, 1.5, 0], h.pelt.inside, h.box) })),
      ...brows(me, skull, { colors, origin, ...brow }), ...lashes(me, undefined, lash, origin),
    ]),
  };
}

/** Small cells for the front of the face, for Sculpture.mesh. A wrinkled forehead needs them higher up. */
export const TALL_FACE = { cell: 0.14, from: [3.4, 82 - 6.6, -4], to: [8, 82 + 4.6, 4] };
export const FACE = { cell: 0.125, from: [3.6, 82 - 6.2, -3.7], to: [8, 82 + 1.6, 3.7] };

/** Short hair lies away from the crown, and forward and to the side over the forehead. */
export const comb = ({ part = 0.5, crown = [-4, 7.5, 0] } = {}) => ([x, y, z]) => {
  const d = UNIT([x - crown[0], y - crown[1], z - crown[2]]), f = smooth(0, 5, x) * smooth(2, 5, y);
  return [d[0] + 0.1, d[1] - 0.35, d[2] + f * part * (z > -1 ? 1 : -1)];
};
/** Beard hair grows down and a little forward. On the upper lip it goes to the sides. */
export const whiskers = ([x, y, z]) => {
  const lip = smooth(5, 5.6, x) * smooth(-5.3, -4.4, y), side = z < 0 ? -1 : 1;
  return [mix(0.25, -0.15, lip), -1 + lip * 0.35, side * lip * 1.1 - z * 0.06 * (1 - lip)];
};

/** Loose hair that leaves the crown and then hangs. */
export const hang = (top = 5, crown = [-2.5, 8, 0]) => ([x, y, z]) => {
  const d = UNIT([x - crown[0], y - crown[1], z - crown[2]]), k = smooth(top + 2, top - 1.5, y);
  return [mix(d[0], -0.02 * x, k), mix(d[1] - 0.35, -1, k), mix(d[2], -0.03 * z, k)];
};

/** The box of directions in which a beard grows, from a point inside the jaw. */
export const JAW = { from: [2.5, -5, 0], box: { from: [-0.9, -1, -1], to: [1, 0.6, 1] } };
/** The mass of a long beard, from the chin down. */
export const longBeard = (length, wide = 2.3) => {
  const main = rod([4.1, -7.2, 0], [4.9, -7.5 - length * 0.55, 0], wide, wide * 0.8), tip = rod([4.9, -7.5 - length * 0.5, 0], [5.3, -7.2 - length, 0], wide * 0.8, 0.25);
  return (x, y, z) => smin(main(x, y, z), tip(x, y, z), 1);
};
/** Long hair that hangs to y = low behind the line x = front(y). wide and deep are its size at the top, and flare is how much it spreads. */
export const mane = (low, { front = y => mix(1.2, 2.2, smooth(-6, 2, y)), wide = 6.2, deep = 7.5, flare = 0.5 } = {}) => (x, y, z) => {
  const down = clamp((3 - y) / (3 - low)), rx = deep + flare * down - down ** 4 * 0.9, rz = wide + flare * down - down ** 4 * 0.9, t = x + 1.5;
  const q = Math.hypot(t / rx, z / rz), s = Math.hypot(t, z);
  return Math.max(smax(smax((s - s / Math.max(q, 1e-3)) * 0.9, x - front(y), 1.2), y - 3.2, 2), low - y);
};
