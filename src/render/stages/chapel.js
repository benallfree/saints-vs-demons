// A small stone chapel: a crucifix on the wall, many candles, and a beam of light from above.
import * as THREE from 'three';
import { corpus } from './figures.js';
import { arch, lathe, limb, sweep, wall } from './geometry.js';
import { MID } from './kit.js';
import { Candles, Cloths, column, floor } from './props.js';
import { mix, smooth } from './random.js';
import { robedStatue } from './sculpt.js';

const WALL = -160, X0 = -200, X1 = 840, TOP = 268;

export function build(kit) {
  const r = kit.random;
  kit.sky({
    zenith: 0x1a1512, middle: 0x2e2620, horizon: 0x5a4a3a, ground: 0x2a1c12, sun: [-0.5, 0.8, 0.5], sunColor: 0xffe2b0, glow: 1, environmentIntensity: 0.75, width: 64, height: 16,
  });
  kit.haze({ color: 0x3a2e28, start: 260, thick: 0.0005 });
  kit.hemisphere(0xbfae9c, 0x3a2416, 0.75);
  kit.key(0xffe9c8, 2.3, [-150, 330, 210]);
  kit.rim(0xffdcae, 2.3, [-140, 260, -220]);
  kit.point(0xffa04a, 130, [MID - 168, 78, -104], 400, 0.12);
  kit.point(0xffa04a, 130, [MID + 168, 78, -104], 400, 0.12);

  const b = kit.builder((x, y) => mix(0.45, 1, smooth(0, 30, y)) * mix(1, 0.5, smooth(140, 250, y))), carved = kit.builder(b.shade), wood = kit.builder(), roof = kit.builder(), metal = kit.builder();
  const warm = () => [1.05, 0.98, 0.88], window = { ...arch(21, 142, 1.01), foot: 92 }, m = new THREE.Matrix4().makeTranslation(MID, 0, 0);

  // The back wall, with two windows.
  const openings = [-292, -98 - 70, 168, 292].filter(x => Math.abs(x) > 200).map(cx => ({ ...window, widthAt: window.widthAt, cx }));
  wall(b, { x0: X0 - MID, x1: X1 - MID, z: WALL, depth: 26, top: () => TOP, ragged: 0, openings, color: warm, place: { matrix: m }, course: 15, length: 30 });
  for (const s of [-1, 1]) {
    const side = new THREE.Matrix4().makeRotationY(-s * Math.PI / 2).setPosition(MID + s * 520, 0, 90);
    wall(b, { x0: -260, x1: 260, z: 0, depth: 26, top: () => TOP, ragged: 0, openings: [-130, 60].map(cx => ({ ...window, widthAt: window.widthAt, cx: cx * s })), color: warm, place: { matrix: side }, course: 15, length: 30 });
    for (const cx of [-130, 60]) lancet(kit, new THREE.Matrix4().multiplyMatrices(side, new THREE.Matrix4().makeTranslation(cx * s, 0, 0)), carved, window);
    lancet(kit, new THREE.Matrix4().makeTranslation(MID + s * 292, 0, WALL), carved, window);
  }
  for (const x of [-430, -210, -92, 92, 210, 430]) {
    column(carved, MID + x, WALL + 20, { height: 176, radius: 9, shafts: 0, color: [1.08, 1, 0.9] });
  }
  for (const [x0, x1] of [[-430, -210], [-210, -92], [-92, 92], [92, 210], [210, 430]]) {
    const half = (x1 - x0) / 2, o = arch(half, 176, 1.0001), low = half > 90 ? 0.72 : half > 70 ? 0.85 : 1;
    const roll = (c, rad, z) => Array.from({ length: 9 }, (_, i) => [c - Math.cos(Math.PI * i / 8) * rad, z + Math.sin(Math.PI * i / 8) * rad]);
    carved.add(sweep(o.path(20, 176), [[-7, -14], [-7, 6], ...roll(-3, 3.4, 7), ...roll(4, 3, 6), [7, -14]]), { matrix: new THREE.Matrix4().makeScale(1, low, 1).setPosition(MID + (x0 + x1) / 2, 176 * (1 - low), WALL + 22), color: [1.08, 1, 0.9] });
  }
  // Roof beams.
  for (let i = -4; i <= 4; i++) roof.block(13, 15, 330, { at: [MID + i * 118, TOP - 6, -10], color: 0.45 });
  roof.block(1060, 4, 560, { at: [MID, TOP + 4, 90], color: 0.28 });

  // The roof casts no shadow, because the main light stands outside.
  kit.add(roof.mesh(kit.surface('wood', { color: 0xa88a72 }), { cast: false }));
  crucifix(kit, wood);
  altar(kit, carved, wood);
  for (const s of [-1, 1]) {
    sideTable(wood, MID + s * 168);
    carved.block(30, 9, 24, { at: [MID + s * 292, 74, WALL + 22] }).add(lathe([[2, 52], [6, 56], [9, 62], [13, 70]], 20), { at: [MID + s * 292, 0, WALL + 20] });
    carved.add(robedStatue({}).geometry(0.6), { at: [MID + s * 292, 78, WALL + 23], size: 1.15, color: [1.25, 1.18, 1.08] });
  }

  const candles = new Candles(kit), stick = (x, y, z, h, size = 1) => {
    metal.add(lathe([[6, 0], [6.2, 0.8], [5, 1.6], [2.2, 2.6], [1.2, 4], [1.9, 5.4], [1.1, 7], [0.9, h * 0.5], [1.8, h * 0.54], [0.9, h * 0.58], [0.9, h - 5], [2, h - 3.4], [4.2, h - 1.4], [4.6, h], [3.4, h], [0.01, h - 0.6]], 24), { at: [x, y, z], size: [size, 1, size] });
    return y + h - 0.6;
  };
  for (const s of [-1, 1]) {
    for (const [dx, h, c] of [[-36, 8, 20], [-25, 17, 24], [-12, 8, 15], [2, 20, 26], [15, 10, 13], [27, 15, 22], [38, 8, 17]]) candles.add(MID + s * 168 + dx, stick(MID + s * 168 + dx, 53.5, -122 + (dx % 3) * 2, h, 0.7), -122 + (dx % 3) * 2, c, 2.5);
    for (let i = 0; i < 8; i++) candles.add(MID + s * 168 - 40 + i * 11 + r() * 3, 53.5, -109 + r() * 5, 3 + r() * 8, 2 + r());
    // Tall candlesticks beside the altar.
    for (const [x, h] of [[66, 84], [80, 66]]) candles.add(MID + s * x, stick(MID + s * x, 12, -126, h, 1.5), -126, 26, 3.4);
    for (const dx of [26, 35]) candles.add(MID + s * dx, stick(MID + s * dx, 57.4, -138, 15, 0.8), -138, 20 - (dx - 26), 2.3);
    for (let i = 0; i < 7; i++) candles.add(MID + s * (232 + i * 15 + r() * 8), 0, -126 - r() * 12, 4 + r() * 15, 2.4 + r() * 1.3);
  }
  candles.finish({ glow: 0.7 });

  kit.add(b.mesh(kit.surface('stone', { color: 0x86796c })), carved.mesh(kit.surface('stone', { normal: 0.45, color: 0x94877a })));
  kit.add(wood.mesh(kit.surface('wood', { color: 0xa88a72, rough: 0.8 })), metal.mesh(kit.surface(null, { color: 0xa87530, metalness: 0.85, rough: 0.36, envMapIntensity: 1.5 })));
  floor(kit, 'paving', [X0, X1, WALL, 560], { wet: 0.25, color: 0x9a8672, detail: 'diffuseColor.rgb *= mix(.35, 1., smoothstep(0., 46., min(vAt.z + 148., min(vAt.x + 190., 830. - vAt.x))));' });

  kit.beams([{ a: [MID - 190, 292, -70], b: [MID + 20, -8, -72], wa: 46, wb: 150 }, { a: [MID - 176, 292, -84], b: [MID + 34, -8, -96], wa: 24, wb: 70 }, { a: [MID - 196, 292, -60], b: [MID - 14, -8, -56], wa: 14, wb: 40 }], { color: 0xfff0cf, power: 0.15 });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(330, 130).rotateX(-Math.PI / 2), kit.effect({ add: true, haze: false, fragment: 'float d = length(vUv - .5) * 2.; c = vec3(1., .82, .55) * pow(max(0., 1. - d), 1.5) * .22; a = 1.;' }));
  pool.position.set(MID + 20, 0.4, -40);
  kit.add(pool);
  kit.motes(190, { box: [[MID - 190, MID + 130], [4, 210], [-125, -25]], color: 0xffe7bd, size: 0.8, alpha: 0.75 });
  const smoke = [];
  for (let i = 0; i < 8; i++) smoke.push({ at: [MID + (i - 3.5) * 130, 90 + r() * 70, -128], size: 130 + r() * 60, alpha: 0.1 });
  kit.puffs(smoke, { light: 0xd8c0a0, dark: 0x5a4636, flat: 0.6, sway: 16, floor: false });
}

/** A window with small panes of pale glass and a deep frame. */
function lancet(kit, matrix, b, o) {
  const shape = new THREE.Shape(), pts = o.path(14, o.foot);
  pts.forEach((p, i) => shape[i ? 'lineTo' : 'moveTo'](p.x, p.y));
  const glass = new THREE.Mesh(new THREE.ShapeGeometry(shape), kit.effect({
    transparent: false, depthWrite: true, haze: false, vertex: 'vec3 p = position; vUv = position.xy;', fragment: `vec2 q = vec2(vUv.x + vUv.y, vUv.x - vUv.y) / 8.5; vec2 i = floor(q), f = abs(fract(q) - .5); float k = hs(i); float lead = smoothstep(.5, .44, max(f.x, f.y));
      c = mix(vec3(.9, .72, .42), vec3(.55, .62, .6), k) * (.5 + .8 * fs(vUv * .22 + k * 9.)); if (k > .86) c = vec3(.75, .2, .08); if (k < .1) c = vec3(.15, .3, .6); c *= (.45 + .75 * smoothstep(90., 165., vUv.y)) * 1.25 * lead + .012;`,
  }));
  glass.applyMatrix4(matrix);
  kit.add(glass);
  const section = [[-1.5, -8], [-1.5, 8], [0, 12], [2, 13.5], [4, 13], [5.2, 14.6], [7, 14.6], [8, 12.5]];
  b.add(sweep(pts, section), { matrix, color: [1.1, 1.02, 0.92] });
  const sill = matrix.clone().multiply(new THREE.Matrix4().makeTranslation(0, o.foot - 2, 8));
  b.add(new THREE.BoxGeometry(56, 5, 18), { matrix: sill, color: [1.1, 1.02, 0.92] });
}

function crucifix(kit, wood) {
  const y = 62, z = WALL + 17, k = 0.8;
  wood.block(8, 110, 6, { at: [MID, y + 42, z], color: 0.42, edge: 0.8 }).block(72, 8, 6, { at: [MID, y + 69.6, z + 0.8], color: 0.42, edge: 0.8 });
  const figure = corpus().geometry(0.62), body = new THREE.Mesh(figure, kit.surface(null, { rough: 0.55, vary: 0.3 }));
  body.position.set(MID, y + 14.4, z + 2);
  body.scale.setScalar(1.06 * k);
  body.castShadow = body.receiveShadow = true;
  kit.add(body);
  const paper = kit.builder();
  paper.block(14, 6, 1, { at: [MID, y + 88, z + 4.4], turn: [0, 0, 0.03], color: [0.62, 0.52, 0.36], edge: 0.2 });
  // The crown of thorns.
  const ring = Array.from({ length: 17 }, (_, i) => [Math.cos((i / 16) * 6.28) * 3.7, 0.6 * Math.sin(i * 2.1), Math.sin((i / 16) * 6.28) * 3.7, 0.42]);
  paper.add(limb(ring, 5), { at: [MID + 2, y + 71.6, z + 7.6], size: k, turn: [0.25, 0, -0.2], color: [0.1, 0.06, 0.03] });
  for (let i = 0; i < 12; i++) paper.add(new THREE.ConeGeometry(0.2, 1.9, 4), { at: [MID + 2 + Math.cos(i * 0.52) * 3.3, y + 71.7, z + 7.6 + Math.sin(i * 0.52) * 3.3], turn: [i, 0, i * 2.3], color: [0.1, 0.06, 0.03] });
  kit.add(paper.mesh(kit.surface(null, { vary: 0 })));
  // Light on the wall behind the cross.
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(260, 250), kit.effect({ add: true, haze: false, fragment: 'float d = length((vUv - .5) * vec2(2., 1.8)); c = vec3(1., .78, .48) * pow(max(0., 1. - d), 1.8) * .13; a = 1.;' }));
  glow.position.set(MID, 132, WALL + 14.5);
  kit.add(glow);
}

function altar(kit, b, wood) {
  for (const [w, h, d, y, z] of [[200, 6, 66, 3, -126], [164, 6, 48, 9, -132]]) for (let i = 0, n = Math.round(w / 29); i < n; i++) b.block(w / n - 0.4, h, d, { at: [MID - w / 2 + (i + 0.5) * (w / n), y, z], color: [1, 0.94, 0.86] });
  b.block(86, 40, 24, { at: [MID, 32, -137], color: [1, 0.95, 0.86] }).block(96, 5, 31, { at: [MID, 54.4, -137], color: [1.12, 1.05, 0.95] });
  for (let i = 0; i < 4; i++) {
    const o = arch(7.4, 30, 1.01);
    b.add(sweep(o.path(10, 15), [[-0.6, 0], [0, 1.6], [1.4, 2], [2.6, 1]]), { at: [MID - 30 + i * 20, 0, -125], color: [1.1, 1.03, 0.93] });
  }
  const linen = new Cloths(kit);
  linen.add([MID - 46, 57.3, -121.6], [92, 0, 0], [0, -11, 0.8], { color: [0.4, 0.37, 0.31], amount: 0.25, nx: 60, ny: 6 });
  for (const s of [-1, 1]) linen.add([MID + s * 48.4, 57.3, s < 0 ? -152 : -122], [0, 0, s < 0 ? 30 : -30], [s * 0.6, -24, 0], { color: [0.4, 0.37, 0.31], amount: 0.3, nx: 20 });
  linen.finish();
  b.block(97, 0.7, 31.5, { at: [MID, 57.3, -137], color: [0.95, 0.9, 0.8], edge: 0.2 });
}

/** A heavy carved table for candles. */
function sideTable(wood, x) {
  const z = -117, c = 0.7;
  wood.block(98, 4, 33, { at: [x, 51.5, z], turn: [0, 0, 0], color: c * 1.2, edge: 0.7 }).block(92, 9, 28, { at: [x, 45, z], color: c, edge: 0.5 }).block(96, 5, 31, { at: [x, 2.5, z], color: c });
  wood.block(84, 33, 4, { at: [x, 24, z - 9], color: c * 0.6 });
  for (const dx of [-42, -14, 14, 42]) for (const dz of dx === -42 || dx === 42 ? [-10, 10] : [10]) wood.add(lathe([[3.6, 5], [4.4, 7], [3, 9], [2.4, 11], [4, 17], [4.6, 21], [3.4, 27], [2.2, 31], [3.8, 34], [2.6, 36], [4.2, 39], [4.2, 41]], 18), { at: [x + dx, 0, z + dz], color: c });
}
