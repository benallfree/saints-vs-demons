// A ruined abbey at night: candles on the saint's side, lava on the demon's side, rose window and altar in the middle.
import * as THREE from 'three';
import { arch, archRing, lathe, reshape, rockGeometry, sweep, terrain, tint, wall } from './geometry.js';
import { MID } from './kit.js';
import { Candles, column, rubble } from './props.js';
import { fractal, mix, noise, smooth } from './random.js';
import { robedStatue } from './sculpt.js';
import { paint, picture } from './textures.js';

const WALL = -190, BAY = 118;
const PIT = { x0: MID + 104, x1: MID + 384, z0: -152, z1: -58 };
const overLava = (x, z, margin = 0) => x > PIT.x0 - margin && x < PIT.x1 + margin && z > PIT.z0 - margin && z < PIT.z1 + margin;

export function build(kit) {
  const r = kit.random;
  kit.sky({
    zenith: 0x0b1024, middle: 0x1b2442, horizon: 0x39405f, ground: 0x1a1b2c, sun: [-40, 190, -980], sunColor: 0x9fb0e8, glow: 0.55, disc: 0.062, discColor: 0xf6efd8, stars: 1, lift: 3, seed: 4,
    clouds: [{ base: 1, top: 1.7, cover: 0.5, size: 1.5, light: 0xaab4d8, dark: 0x1c2138, thick: 5 }], environment: false,
  });
  kit.haze({ color: 0x232a47, sun: 0x3a4570, toward: [-0.05, 0.1, -1], start: 300, thick: 0.00075, mist: 0.0016, low: 26 });
  kit.hemisphere(0x8f9fe0, 0x3a2420, 0.9);
  kit.key(0xdfe6ff, 2.5, [-130, 300, 250]);
  kit.rim(0x9db2ff, 2.4, [120, 190, -260]);
  kit.point(0xffa550, 120, [MID - 215, 50, -62], 420, 0.14);
  kit.point(0xff5a1c, 190, [MID + 232, 30, -96], 460, 0.1);

  const stone = kit.surface('stone', { normal: 1, color: 0x7c7c86 }), carvedStone = kit.surface('stone', { normal: 0.45, color: 0x85858e }), shade = (x, y, z) => mix(0.5, 1, smooth(-2, 26, y)) * (overLava(x, z, 20) && y < 8 ? 0.6 : 1);
  const b = kit.builder(shade), carved = kit.builder(shade), cool = (x, y, s) => [0.92, 0.95, 1.06];

  walls(kit, b, carved, cool);
  roseWindow(kit, b, carved);
  altar(kit, carved);
  ground(kit, r);
  lava(kit, r);

  rubble(b, 90, q => {
    const x = MID + (q() - 0.5) * 1000, z = -172 + Math.pow(q(), 1.6) * 110;
    return overLava(x, z, 12) || (Math.abs(x - MID) < 62 && z < -110) ? null : [x, z];
  }, { small: 1.2, large: 13 });
  rubble(b, 60, q => {
    const x = MID + (q() - 0.5) * 1060, z = -60 + q() * 30;
    return overLava(x, z, 8) ? null : [x, z];
  }, { small: 0.5, large: 2.4 });

  // Two stone angels stand beside the altar.
  const angel = robedStatue({ wings: true }).geometry(0.55);
  for (const s of [-1, 1]) {
    b.block(26, 16, 24, { at: [MID + s * 88, 8, -146] }).block(22, 4, 20, { at: [MID + s * 88, 18, -146], color: 1.1 });
    carved.add(angel, { at: [MID + s * 88, 20, -146], turn: [0, -s * 0.3, 0], size: [s * 1.15, 1.15, 1.15], color: 1.12 });
  }

  const candles = new Candles(kit), lights = new Candles(kit);
  for (const [cx, cz, n] of [[-330, -98, 12], [-222, -112, 15], [-126, -118, 7]]) {
    const x = MID + cx;
    b.add(lathe([[31, 0], [31, 5], [30, 6.5], [24, 6.6], [23.4, 11], [22.6, 12.2], [0.01, 12.4]], 30, a => 1 + 0.07 * (noise(Math.cos(a) * 3 + cx, Math.sin(a) * 3) - 0.5)), { at: [x, 0, cz] });
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + r(), d = 19 * Math.sqrt((i + 0.4) / n), low = r() < 0.25;
      candles.add(x + Math.cos(a) * d, 12.2, cz + Math.sin(a) * d * 0.85, (low ? 4 : 9 + r() * 20) * (1 - 0.2 * (d / 19)), 2.1 + r() * 1.5);
    }
    for (let i = 0; i < 6; i++) {
      const a = r() * 3.14;
      candles.add(x + Math.cos(a) * 27.5, 6.6, cz + Math.sin(a) * 27.5, 2 + r() * 7, 1.6 + r());
    }
  }
  for (const s of [-1, 1]) for (const [dx, h] of [[20, 17], [27, 12], [33, 8]]) lights.add(MID + s * dx, 37.6, -139 + (dx - 20) * 0.2, h, 1.9);
  candles.finish({ glow: 0.4 });
  lights.finish();
  kit.add(b.mesh(stone), carved.mesh(carvedStone));

  // Moonlight comes in through the arches, and mist lies between the columns.
  kit.beams([-3, -2, -1, 1, 2, 3].map(i => ({ a: [MID + i * BAY - 12, 190, WALL - 20], b: [MID + i * BAY + 38, -6, -72], wa: 34, wb: 78 })), { color: 0x9db4ff, power: 0.13 });
  kit.beams([{ a: [MID - 4, 168, WALL + 26], b: [MID + 26, -4, -84], wa: 66, wb: 104 }], { color: 0xc8b6ff, power: 0.1 });
  const mist = [];
  for (let i = 0; i < 13; i++) mist.push({ at: [MID + (i - 6) * 85 + r() * 40, 8 + r() * 14, -235 + r() * 110], size: 120 + r() * 70, alpha: 0.16 + r() * 0.12 });
  kit.puffs(mist, { light: 0x9aa6d6, dark: 0x3c4468, flat: 0.45, sway: 14 });
  kit.motes(160, { color: 0xbfcaff, size: 0.9, alpha: 0.5 });
  kit.embers = true;
}

function walls(kit, b, carved, color) {
  const r = kit.random, opening = arch(36, 88, 1.7);
  const ruin = seed => x => 196 + 62 * (fractal(x * 0.013 + seed, seed, 0, 3) - 0.35);
  const arches = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => ({ ...opening, cx: (from + i) * BAY }));
  const open = list => list.map(o => Object.assign(Object.create(null), o));
  for (const [from, to] of [[-4, -1], [1, 4]]) {
    const m = new THREE.Matrix4().makeTranslation(MID, 0, 0), x0 = from * BAY - 59, x1 = to * BAY + 59;
    wall(b, { x0, x1, z: WALL, depth: 24, top: ruin(from + 9), openings: open(arches(from, to)), color, place: { matrix: m }, length: 27 });
    for (let i = from; i <= to; i++) {
      archRing(carved, opening, { cx: MID + i * BAY, z: WALL, depth: 24, color: [1.02, 1.04, 1.12] });
      tracery(carved, MID + i * BAY, WALL, r, i === 2);
    }
  }
  for (let i = -4; i <= 5; i++) {
    const x = MID + i * BAY - 59, whole = r() < 0.72 || i === 0 || i === 1;
    column(carved, x, -160, { height: whole ? 172 : 70 + r() * 70, radius: 9.5, capital: whole, color: [1.04, 1.06, 1.12] });
    if (whole) rib(b, x, r);
  }
  // The side walls come toward the camera, and are seen when it swings around.
  for (const s of [-1, 1]) {
    const m = new THREE.Matrix4().makeRotationY(-s * Math.PI / 2).setPosition(MID + s * 536, 0, -20);
    wall(b, { x0: -180, x1: 180, z: 0, depth: 24, top: ruin(s * 3 + 20), openings: open(arches(-1, 1)), color, place: { matrix: m }, length: 27 });
    for (let i = -1; i <= 1; i++) {
      const ring = kit.builder(b.shade);
      archRing(ring, opening, { cx: i * BAY, z: 0, depth: 24 });
      carved.add(ring.mesh(null).geometry, { matrix: m });
    }
    for (const z of [-99, 39]) column(carved, MID + s * 506, z, { height: 172, radius: 9.5, color: [1.04, 1.06, 1.12] });
  }
  // What is left of the far end of the church, and a tower.
  const far = kit.builder(), m = new THREE.Matrix4().makeTranslation(MID, 0, 0), high = arch(30, 120, 1.9);
  wall(far, { x0: -620, x1: 620, z: -640, depth: 30, top: x => 30 + 210 * Math.pow(fractal(x * 0.006 + 31, 2, 0, 3), 1.8) + 200 * smooth(95, 60, Math.abs(x + 150)), openings: [-4, -3, -2, 0, 1, 2, 3, 4].map(i => ({ ...high, cx: i * 128 + 20 })), course: 15, length: 32, color: () => 0.75, place: { matrix: m } });
  kit.add(far.mesh(kit.surface('stone', { color: 0x55555f }), { cast: false }));
}

/** Two small arches and a ring in the top of a window; some are broken out. */
function tracery(b, x, z, r, none) {
  if (none) return;
  const bar = [[-1.6, -2], [-1.1, 1.4], [0, 2.4], [1.1, 1.4], [1.6, -2]], small = arch(17, 74, 1.5);
  const keep = r(), ring = (cx, cy, rad) => sweep(Array.from({ length: 25 }, (_, i) => ({ x: cx + Math.cos((i / 24) * 6.2832) * -rad, y: cy + Math.sin((i / 24) * 6.2832) * rad, nx: -Math.cos((i / 24) * 6.2832), ny: Math.sin((i / 24) * 6.2832) })), bar);
  if (keep > 0.25) b.add(ring(0, 113, 14), { at: [x, 0, z], color: 1.05 });
  for (const s of [-1, 1]) if (keep > 0.25 || s > 0) b.add(sweep(small.path(9, 60), bar), { at: [x + s * 18, 0, z], color: 1.05 });
  const h = keep > 0.5 ? 78 : 20 + r() * 30;
  b.add(lathe([[2.6, 0], [2.6, 3], [1.9, 4.5], [1.8, h]], 12), { at: [x, 0, z], color: 1.05 });
  b.add(rockGeometry(r, 2), { at: [x, h, z], size: 2.4 });
}

/** The start of a broken vault: wedge stones that rise from a capital toward the camera. */
function rib(b, x, r) {
  for (const s of [-1, 1]) {
    const n = 2 + Math.floor(r() * 4);
    for (let i = 0; i < n; i++) {
      const a = 0.1 + i * 0.13, R = 96;
      b.block(9, 12.6, 9, { at: [x + s * (1 - Math.cos(a)) * R * 0.75 + s * 3, 176 + Math.sin(a) * R, -158 + (1 - Math.cos(a)) * R * 0.5], turn: [a * 0.4, 0, -s * a], wear: i === n - 1 ? 3 : 1, color: 0.95 });
    }
  }
}

function roseWindow(kit, b, carved) {
  const y = 158, R = 44, eye = { cx: 0, half: R, spring: y, top: y + R + 8, foot: y - R - 8, widthAt: (h, margin = 0) => Math.sqrt(Math.max(0, (R + margin) ** 2 - (h - y) ** 2)) };
  wall(b, { x0: -59, x1: 59, z: WALL, depth: 28, top: x => 272 - Math.abs(x) * 0.9, openings: [eye], ragged: 0.1, ring: 8, color: () => [0.98, 1, 1.1], place: { matrix: new THREE.Matrix4().makeTranslation(MID, 0, 0) }, length: 22, course: 12 });
  const at = [MID, y, WALL], circle = (rad, n = 48) => Array.from({ length: n + 1 }, (_, i) => ({ x: -Math.cos((i / n) * 6.2832) * rad, y: Math.sin((i / n) * 6.2832) * rad, nx: -Math.cos((i / n) * 6.2832), ny: Math.sin((i / n) * 6.2832) }));
  const roll = (c, rad, z) => Array.from({ length: 9 }, (_, i) => [c - Math.cos(Math.PI * i / 8) * rad, z + Math.sin(Math.PI * i / 8) * rad]);
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * 6.2832;
    carved.block(10.6, 9, 30, { at: [MID + Math.cos(a) * (R + 4), y + Math.sin(a) * (R + 4), WALL], turn: [0, 0, a + Math.PI / 2], color: 0.94 + 0.16 * kit.random(), edge: 0.7 });
  }
  carved.add(sweep(circle(R), [[-1.5, -6], [-1.5, 10], ...roll(0.6, 2, 13), ...roll(5, 1.5, 15), ...roll(9, 2, 15)]), { at, color: 1.08 });
  const bar = [[-1.5, -3], [-1, 1.6], [0, 2.8], [1, 1.6], [1.5, -3]], front = [MID, y, WALL + 6];
  carved.add(sweep(circle(12, 30), [[-2, -3], ...roll(0, 2, 1), [2, -3]]), { at: front, color: 1.1 });
  const petal = arch(6.6, 24.5, 1.01);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.2832;
    carved.add(lathe([[1.9, 13], [1.9, 14.5], [1.2, 15.6], [1.15, 22.5], [1.8, 23.6], [1.9, 25]], 10), { at: front, turn: [0, 0, a], color: 1.1 });
    carved.add(sweep(petal.path(8, 24), bar), { at: front, turn: [0, 0, a + Math.PI / 12], color: 1.1 });
    carved.add(sweep(circle(3.4, 16), bar.map(([o, z]) => [o * 0.8, z * 0.9])), { at: [MID + Math.cos(a) * 36.5, y + Math.sin(a) * 36.5, WALL + 6], color: 1.1 });
  }
  const px = 1024, data = paint(`void main() { vec2 p = (gl_FragCoord.xy / size - .5) * 90.; float d = length(p), a = atan(p.y, p.x) / 6.2831853, wob = vn(p * .9 + 50., 999., 3.) - .5;
      vec2 q; if (d < 12.) q = vec2(floor(a * 8. + .5 + 8.), floor(d / 5.)); else q = vec2(floor(a * 36. + 36.), 4. + floor((d + wob) / 4.2));
      vec2 g = d < 12. ? vec2(fract(a * 8. + .5 + 8.) * d * .78, fract(d / 5.) * 5.) : vec2(fract(a * 36. + 36.) * d * .1745, fract((d + wob) / 4.2) * 4.2); float w = d < 12. ? d * .78 : d * .1745, hh = d < 12. ? 5. : 4.2;
      float lead = min(min(g.x, w - g.x), min(g.y, hh - g.y)); float k = rnd(ivec3(ivec2(q), 4)), bay = floor(mod(a * 12. + 12.5, 3.));
      vec3 blue = mix(vec3(.05, .14, .6), vec3(.12, .4, .85), k), red = mix(vec3(.55, .02, .04), vec3(.85, .12, .06), k), gold = mix(vec3(.9, .5, .08), vec3(1., .8, .3), k), green = mix(vec3(.04, .32, .2), vec3(.2, .55, .3), k);
      vec3 c = bay < .5 ? blue : bay < 1.5 ? red : mix(blue, green, step(.5, k)); if (k > .86 || (d > 32. && d < 37.)) c = gold; if (d < 12.) c = mix(gold, red, step(5., d) * step(.5, k));
      float n = fb(p / 90. + .5, 10., 9., 5); c *= .45 + 1.1 * n; c *= 1. - .4 * smoothstep(.5, .7, vn(p * .5 + 9., 999., 12.)); float hole = step(.955, rnd(ivec3(ivec2(q), 11))) * step(12., d); c = mix(c, vec3(.05, .07, .15), hole);
      out0 = vec4(c * smoothstep(.16, .42, lead), 1); }`, px, px)[0];
  const map = picture(data, px, px, { wrap: THREE.ClampToEdgeWrapping });
  kit.owned.push(map);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(R + 1, 48), new THREE.MeshBasicMaterial({ map, color: new THREE.Color(1.15, 1.15, 1.3) }));
  glass.position.set(MID, y, WALL + 2);
  kit.add(glass);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(210, 210), kit.effect({ add: true, haze: false, fragment: 'float d = length(vUv - .5) * 2.; c = vec3(.34, .3, .62) * pow(max(0., 1. - d), 2.2) * .2; a = 1.;' }));
  halo.position.set(MID, y, WALL + 30);
  kit.add(halo);
}

function altar(kit, b) {
  for (const [w, h, d, y, z] of [[190, 6, 74, 3, -144], [150, 6, 54, 9, -148]]) for (let x = -w / 2, n = Math.round(w / 30); x < w / 2 - 1; x += w / n) b.block(w / n - 0.4, h, d, { at: [MID + x + w / n / 2, y, z], color: 0.92 + 0.16 * kit.random() });
  const y = 12, z = -147;
  b.block(76, 20, 24, { at: [MID, y + 10, z - 1] }).block(82, 3.4, 29, { at: [MID, y + 1.7, z], color: 1.05 });
  for (let i = 0; i < 5; i++) {
    const o = arch(5.4, 9, 1.5), x = MID - 30 + i * 15;
    b.add(sweep(o.path(8), [[-0.4, 0], [0, 1.2], [1.1, 1.6], [2, 1]]), { at: [x, y + 3.4, z + 11], color: 1.1 });
  }
  for (let i = 0; i <= 5; i++) b.add(lathe([[1.9, 0], [1.9, 1.4], [1.1, 2.2], [1.05, 13], [1.9, 14.6], [2, 16]], 14), { at: [MID - 37.5 + i * 15, y + 3.4, z + 12], color: 1.1 });
  b.block(86, 2.2, 31, { at: [MID, y + 21.4, z], color: 1.05 }).block(92, 3.2, 34, { at: [MID, y + 24, z], color: 1.16 });
  // A worn cloth hangs over the front of the altar.
  const cloth = kit.builder(), top = y + 25.8;
  const g = new THREE.PlaneGeometry(30, 46, 40, 46), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), t = 23 - P.getY(i), over = Math.max(0, t - 26), fray = Math.abs(x) > 14.2 ? 0.4 * noise(t * 2) : 0;
    const wave = over ? Math.sin(x * 0.9 + noise(x * 0.3) * 3) * Math.min(1, over / 14) * 0.9 : 0, k = Math.min(1, over / 2);
    P.setXYZ(i, x - Math.sign(x) * fray, over ? -over * (1 - 0.06 * noise(x * 0.5, 2)) + 0.2 : 0.35 + 0.25 * fractal(x * 0.2, t * 0.2), over ? 17.6 + k * 0.9 + wave : t - 8.4);
  }
  g.computeVertexNormals();
  const gold = (x, t) => Math.abs(Math.abs(x) - 12.4) < 0.7 || (t > 40 && t < 41.4) || (Math.hypot(x, t - 33) < 4 && (Math.abs(x) < 0.8 || Math.abs(t - 32.2) < 0.8));
  const C = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) C.set(gold(P.getX(i), i >= 0 ? (Math.floor(i / 41) / 46) * 46 : 0) ? [1.5, 0.95, 0.32] : [0.5, 0.035, 0.05], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  cloth.add(g, { at: [MID, top, z] });
  kit.add(cloth.mesh(kit.surface('weave', { side: THREE.DoubleSide, vary: 0.5, normal: 0.5 })));
  // A tall cross of gilded metal.
  const metal = kit.builder(), cz = z - 6;
  metal.add(lathe([[7, 0], [7, 1], [4, 2.2], [1.4, 3.4], [1.1, 6], [1.8, 7], [1.1, 8], [0.01, 8.4]], 24), { at: [MID, top, cz] });
  metal.block(2.2, 36, 1.5, { at: [MID, top + 25, cz], edge: 0.4, wear: 0 }).block(20, 2.2, 1.5, { at: [MID, top + 31, cz], edge: 0.4, wear: 0 });
  for (const [x, yy] of [[0, 43.5], [-10.5, 31], [10.5, 31]]) metal.add(new THREE.SphereGeometry(1.9, 16, 12), { at: [MID + x, top + yy, cz] });
  metal.add(new THREE.TorusGeometry(5.4, 0.6, 8, 32), { at: [MID, top + 31, cz] });
  kit.add(metal.mesh(kit.surface(null, { color: 0xc9923a, metalness: 0.9, rough: 0.34, vary: 1, envMapIntensity: 1.6 })));
}

function ground(kit, r) {
  // The pit has a ragged edge.
  const edge = [], n = 64;
  for (let i = 0; i < n; i++) {
    const t = (i / n) * 4, side = Math.floor(t), f = t - side, rough = (q, k) => (fractal(i * 0.55 + k, q, 0, 3) - 0.5) * 17;
    const [x, z] = side === 0 ? [mix(PIT.x0, PIT.x1, f), PIT.z0] : side === 1 ? [PIT.x1, mix(PIT.z0, PIT.z1, f)] : side === 2 ? [mix(PIT.x1, PIT.x0, f), PIT.z1] : [PIT.x0, mix(PIT.z1, PIT.z0, f)];
    edge.push([x + rough(1, 3), z + rough(2, 60)]);
  }
  const floor = new THREE.Shape([[-240, 560], [880, 560], [880, -214], [-240, -214]].map(p => new THREE.Vector2(p[0], -p[1])));
  floor.holes.push(new THREE.Path(edge.map(p => new THREE.Vector2(p[0], -p[1]))));
  const f = kit.builder(), flat = new THREE.ShapeGeometry(floor).rotateX(-Math.PI / 2);
  f.add(flat, { color: [1, 1.01, 1.06] });
  // Soft shadow where the floor meets the walls and the pit.
  const lay = kit.surface('flags', { wet: 0.85, normal: 1.3, color: 0x95949c, detail: `{ float w = min(vAt.z + 176., min(vAt.x + 204., 844. - vAt.x)); diffuseColor.rgb *= mix(.3, 1., smoothstep(0., 40., w));
    vec2 q = max(vec2(${PIT.x0}. - vAt.x, ${PIT.z0}. - vAt.z), vec2(vAt.x - ${PIT.x1}., vAt.z - ${PIT.z1}.)); float e = length(max(q, 0.)); diffuseColor.rgb *= mix(vec3(.22, .17, .16), vec3(1.), smoothstep(0., 26., e + sn(vAt.xz * .12) * 9. - 5.)); }` });
  kit.add(f.mesh(lay, { cast: false }));

  const pit = kit.builder((x, y) => mix(0.25, 1, smooth(-20, 2, y)));
  for (let i = 0; i < n; i++) {
    const [ax, az] = edge[i], [bx, bz] = edge[(i + 1) % n], s = r();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([ax, 0, az, ax, -26, az, bx, 0, bz, bx, 0, bz, ax, -26, az, bx, -26, bz], 3));
    g.computeVertexNormals();
    pit.add(g, { color: 0.6 });
    // Broken slabs and dark rocks around the rim, lower in front so that the lava stays in view.
    const front = az > -90, size = front ? 3 + s * 4.5 : 7 + s * 11;
    if (r() < 0.85) pit.add(rockGeometry(r, 5), { at: [ax, front ? -1 : 1, az], turn: [r() * 6, r() * 6, r() * 6], size: [size * 1.35, size * 0.8, size], color: 0.5 });
    if (r() < 0.3) pit.block(16 + r() * 12, 5, 13 + r() * 8, { at: [ax, -2.5, az + (front ? -4 : 3)], turn: [front ? -0.3 : 0.25, r() * 6, 0], color: 0.9, wear: 2 });
  }
  for (let i = 0; i < 15; i++) {
    const h = 26 + Math.pow(r(), 1.5) * 84, x = PIT.x0 + 10 + i * 19 + r() * 9;
    if (Math.abs(x - MID - 236) < 30) continue;
    const g = reshape(new THREE.ConeGeometry(1, 1, 18, 26), (px, y, pz) => {
      const k = i * 7.7, a = Math.atan2(pz, px), q = 0.7 + 0.55 * fractal(Math.cos(a) * 1.6 + k, Math.sin(a) * 1.6, y * 5, 4) + 0.12 * Math.abs(Math.sin(a * 3 + k + y * 2));
      return [px * q + (y + 0.5) * (noise(k) - 0.5) * 1.1, y + 0.5, pz * q];
    });
    pit.add(g, { at: [x, -6, -152 - r() * 14], size: [8 + h * 0.11, h, 8 + h * 0.1], color: 0.55 });
  }
  // The lava breaks through the wall here, between black rocks.
  for (let i = 0; i < 46; i++) {
    const s = i % 2 ? 1 : -1, y = r() * 150, x = MID + 236 + s * (19 + r() * 20 - y * 0.02), size = 11 + r() * 13;
    pit.add(rockGeometry(r, 5), { at: [x, y, WALL + 8 + r() * 16 * (1 - y / 190)], turn: [r() * 6, r() * 6, r() * 6], size: [size * 0.8, size * 1.2, size * 0.8], color: 0.55 });
  }
  for (let i = 0; i < 9; i++) pit.add(rockGeometry(r, 5), { at: [MID + 236 + (i - 4) * 9, 149 + 5 * Math.cos((i - 4) * 0.4) + r() * 4, WALL + 9 + r() * 8], turn: [r() * 6, r() * 6, r() * 6], size: 10 + r() * 4, color: 0.5 });
  pit.block(74, 150, 12, { at: [MID + 236, 75, WALL - 8], color: 0.25 });
  kit.add(pit.mesh(kit.surface('rock', { normal: 1.3, color: 0x6e6262 })));

  // Rough ground outside the church, then hills.
  const land = tint(terrain({ x0: -1500, x1: 2140, z0: -1900, z1: -200, nx: 120, nz: 70, bendZ: t => 1 - (1 - t) ** 1.8, height: (x, z) => {
    const d = smooth(-420, -1500, z);
    return -3 + 7 * fractal(x * 0.02, z * 0.02) * smooth(-205, -260, z) + d * (40 + 330 * Math.pow(fractal(x * 0.0028 + 4, z * 0.0028, 0, 6), 1.7));
  } }), () => 1);
  const dirt = kit.surface('turf', { vary: 1, color: 0x8a90a8 });
  const e = new THREE.Mesh(land, dirt);
  e.receiveShadow = true;
  kit.add(e);
  for (const s of [-1, 1]) {
    const side = tint(terrain({ x0: MID + s * 536, x1: MID + s * 1900, z0: -230, z1: 700, nx: 50, nz: 50, height: (x, z) => -3 + 8 * fractal(x * 0.02, z * 0.02) + 260 * smooth(620, 1500, Math.abs(x - MID)) * Math.pow(fractal(x * 0.003, z * 0.003 + 9, 0, 5), 1.5) }), () => 1);
    if (s < 0) side.index.array.reverse();
    side.computeVertexNormals();
    kit.add(new THREE.Mesh(side, dirt));
  }
}

const LAVA = `
  float crustAt(vec2 v, out float heat) { vec2 w = v + 2.4 * vec2(fs(v * .5 + 3.), fs(v * .5 + 9.)); float n = fs(w * .8), plate = fs(w * 2.6 + 4.); float vein = abs(n - .5) * 2.; heat = smoothstep(.30, .0, vein - .05 * plate); return smoothstep(.05, .26, vein + (plate - .5) * .22); }`;

function lava(kit) {
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(PIT.x1 - PIT.x0 + 40, PIT.z1 - PIT.z0 + 40).rotateX(-Math.PI / 2), kit.effect({
    transparent: false, depthWrite: true, tools: LAVA, fragment: `
      float heat, h2; vec2 v = vAt.xz * .034 + vec2(time * .035, time * .014) + .12 * vec2(sin(time * .2 + vAt.z * .05), cos(time * .17 + vAt.x * .04)); float crust = crustAt(v, heat); float e = crustAt(v + vec2(.05, .03), h2) - crust;
      vec3 hot = mix(vec3(.95, .07, .004), vec3(2.6, .72, .05), heat * (.75 + .35 * sin(time * .9 + v.x * 3.)));
      float fine = fs(v * 14.); vec3 rock = vec3(.035, .024, .022) * (.5 + 1.3 * fine) * (1. + e * 5.) + vec3(.35, .04, .005) * smoothstep(.95, .3, crust);
      c = mix(hot, rock, crust); float rim = smoothstep(0., 14., min(min(vAt.x - ${PIT.x0}., ${PIT.x1}. - vAt.x), min(vAt.z + ${-PIT.z0}., ${PIT.z1}. - vAt.z))); c *= mix(.55, 1., rim);` }));
  pool.position.set((PIT.x0 + PIT.x1) / 2, -4.5, (PIT.z0 + PIT.z1) / 2);
  kit.add(pool);
  const g = new THREE.PlaneGeometry(1, 1, 20, 60), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const t = 0.5 - P.getY(i), x = P.getX(i), w = 26 + 12 * fractal(t * 5, 3) + 14 * smooth(0.75, 1, t);
    P.setXYZ(i, x * w + 6 * (fractal(t * 3, 8) - 0.5), 150 * (1 - t) - 5, 12 * Math.sqrt(t) + 20 * smooth(0.55, 1, t) * t + 5 * (1 - 4 * x * x) + 5 * fractal(x * 6, t * 9, 2));
  }
  const fall = new THREE.Mesh(g, kit.effect({
    transparent: false, depthWrite: true, tools: LAVA, fragment: `
      float heat; vec2 v = vec2(vUv.x * 2.2 + .25 * sn(vec2(vUv.y * 5. + time * .4, 2.)), vUv.y * 4.2 + time * .42); float crust = crustAt(v, heat) * .8; float thread = fs(vec2(vUv.x * 16., vUv.y * 3. + time * .7));
      vec3 hot = mix(vec3(.8, .05, .003), vec3(3., .85, .07), clamp(heat * .6 + thread * thread * .9, 0., 1.)); c = mix(hot, vec3(.09, .018, .008) * (.5 + thread), crust * smoothstep(.0, .25, abs(vUv.x - .5) + .12)); c *= mix(1., .25, smoothstep(.34, .5, abs(vUv.x - .5)));` }));
  fall.position.set(MID + 236, 0, WALL + 12);
  kit.add(fall);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), kit.effect({ add: true, haze: false, fragment: 'vec2 q = (vUv - vec2(.5, .3)) * vec2(2., 1.9); float d = length(q); c = vec3(.95, .2, .03) * pow(max(0., 1. - d), 2.2) * (.22 + .03 * sin(time * 1.9)); a = 1.;' }));
  glow.position.set(MID + 240, 62, -128);
  glow.scale.set(420, 230, 1);
  glow.renderOrder = 1;
  kit.add(glow);
  // Heat and smoke above the pit.
  const smoke = [];
  for (let i = 0; i < 9; i++) smoke.push({ at: [PIT.x0 + 20 + kit.random() * 240, 2, -140 + kit.random() * 50], size: 60 + kit.random() * 50, alpha: 0.13, warm: 0.5 });
  kit.puffs(smoke, { light: 0x6a4a48, dark: 0x1d1518, rise: 13, drift: 3, life: 11, grow: 1.1 });
}
