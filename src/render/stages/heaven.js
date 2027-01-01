// A marble terrace above the clouds, with rays of light and angels far away.
import * as THREE from 'three';
import { angel, stand } from './figures.js';
import { lathe, limb } from './geometry.js';
import { MID } from './kit.js';
import { column, floor, rubble } from './props.js';
import { mix } from './random.js';

const EDGE = -150;

export function build(kit) {
  const r = kit.random;
  kit.sky({
    zenith: 0x3f78bd, middle: 0x86b4de, horizon: 0xdcc3a4, ground: 0xc9b9b4, sun: [30, 330, -900], sunColor: 0xffdf9c, glow: 0.16, lift: 2.6, seed: 4,
    clouds: [
      { base: -1.5, top: -0.7, cover: 0.68, size: 1.5, light: 0xe9dac6, dark: 0x8d86a6, thick: 8, far: 22 },
      { base: 1, top: 2.3, cover: 0.44, size: 1.9, light: 0xeee2d0, dark: 0x7f8bb0, thick: 6 },
    ],
    // Rays that fan out from the sun.
    extra: `{ vec2 q = ang - vec2(.033, .34); float a = atan(q.x, -q.y), ray = smoothstep(.42, .8, f3(vec3(a * 7., 3., 1.), 3)) + .5 * smoothstep(.45, .8, f3(vec3(a * 19., 9., 1.), 2)); c += vec3(1., .88, .62) * ray * .22 * smoothstep(.75, .05, length(q)); }`,
    environmentIntensity: 0.7,
  });
  kit.haze({ color: 0xc4c4d0, sun: 0xefdcb8, toward: [0.03, 0.3, -1], start: 300, thick: 0.0008 });
  kit.hemisphere(0xdbe8ff, 0xb39a86, 1.0);
  kit.key(0xfff0d2, 2.4, [-200, 300, 200]);
  kit.rim(0xfff0c4, 3.2, [40, 260, -260]);

  const b = kit.builder(), gold = kit.builder();
  // The edge of the terrace: thick slabs, some of them broken away.
  for (let x = -460; x < 1100;) {
    const w = 46 + r() * 34, d = 26 + r() * 22;
    b.block(w - 1, 15, d, { at: [x + w / 2, -7.7, EDGE - d / 2 + 4], color: 0.9 + r() * 0.15, edge: 1.6, wear: 1.6 });
    b.block(w * 0.9, 30, 24, { at: [x + w / 2, -30, EDGE - 6], color: 0.7, edge: 2, wear: 2 });
    x += w;
  }
  // A balustrade with gaps, between white columns.
  const baluster = lathe([[3.6, 0], [3.6, 2], [2.2, 3], [1.7, 5], [3.3, 11], [3.5, 14], [2, 20], [1.5, 23], [2.5, 25], [2.5, 27], [0.01, 27]], 18);
  const columns = [[-330, 0], [-196, 0], [196, 0], [330, 0], [-470, 60], [470, 88]];
  for (const [x, broken] of columns) {
    column(b, MID + x, EDGE + 14, { height: broken || 268, radius: 13, shafts: 16, capital: !broken });
    if (broken) continue;
    for (const y of [25, 245]) gold.add(new THREE.TorusGeometry(13.6, 1.2, 8, 48).rotateX(Math.PI / 2), { at: [MID + x, y, EDGE + 14] });
  }
  for (const [x0, x1] of [[-310, -216], [-176, -64], [70, 176], [216, 310], [-450, -350], [350, 450]]) {
    const wide = x1 - x0, z = EDGE + 14;
    b.block(wide, 5, 13, { at: [MID + (x0 + x1) / 2, 2.5, z], edge: 0.6 }).block(wide, 5.4, 12, { at: [MID + (x0 + x1) / 2, 36.5, z], edge: 0.7 });
    for (const x of [x0 + 5, x1 - 5]) b.block(11, 44, 13, { at: [MID + x, 22, z], edge: 0.8 }).add(new THREE.SphereGeometry(5.6, 24, 16), { at: [MID + x, 49.5, z] });
    for (let x = x0 + 17; x < x1 - 12; x += 10.6) b.add(baluster, { at: [MID + x, 6, z] });
  }
  rubble(b, 46, q => [MID + (q() < 0.5 ? -1 : 1) * (380 + q() * 150), EDGE + 10 + q() * 50], { small: 2, large: 17 });
  // Beams of stone on the two pairs of columns.
  for (const s of [-1, 1]) {
    b.block(176, 15, 32, { at: [MID + s * 263, 276, EDGE + 14], edge: 1.2 }).block(188, 7, 39, { at: [MID + s * 263, 287, EDGE + 14], edge: 1 });
    gold.block(177, 2, 33, { at: [MID + s * 263, 273, EDGE + 14], edge: 0.2 });
  }
  // Steps that lead up into the light.
  for (let i = 0; i < 9; i++) b.block(112 - i * 3, 9, 26, { at: [MID + 3, -1 + i * 8.5, EDGE - 26 - i * 25], color: 0.95 + r() * 0.1, edge: 1.2 });
  ivory(kit, gold);

  // Slabs of other ruins that float in the clouds.
  for (const [x, y, z, w] of [[-300, 40, -560, 120], [330, 78, -640, 130], [-90, 118, -930, 130]]) {
    b.block(w, 12, 70, { at: [MID + x, y, z], edge: 2, wear: 2 });
    for (const dx of [-0.36, 0, 0.36]) column(b, MID + x + dx * w, z, { y: y + 6, height: dx ? 105 : 62, radius: 7, shafts: 12, capital: !!dx });
  }
  kit.add(b.mesh(kit.surface('marble', { color: 0x9c978e, rough: 0.9, detail: 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.35, .33, .3), .72);' })), gold.mesh(kit.surface(null, { color: 0xc08a30, metalness: 1, rough: 0.3, vary: 0.3, envMapIntensity: 1.5 })));
  floor(kit, 'paving', [-460, 1100, EDGE, 560], { color: 0x8c8680, normal: 0.7, rough: 0.8, detail: 'diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.33))) * vec3(1.06, 1., .93), diffuseColor.rgb, .3);' });

  angels(kit);

  // A floor of cloud far below, for views that look down over the edge.
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000).rotateX(-Math.PI / 2).translate(MID, -190, 0), kit.effect({ tone: false, transparent: false, depthWrite: true, fragment: 'float n = fs(vAt.xz * .004 + time * .004) * .7 + fs(vAt.xz * .016) * .3; c = pow(mix(vec3(.55, .54, .68), vec3(.92, .87, .8), smoothstep(.3, .7, n)), vec3(2.2));' }));
  kit.add(deck);

  // Banks of cloud: below the edge, in towers far away, and around both sides.
  const near = [], far = [];
  for (let i = 0; i < 30; i++) near.push({ at: [MID + (i / 29 - 0.5) * 1700, -34 + r() * 22, EDGE - 70 - r() * 150], size: 130 + r() * 90, alpha: 0.9 });
  for (const s of [-1, 1]) for (let i = 0; i < 12; i++) near.push({ at: [MID + s * (800 + r() * 130), 5 + r() * 60, EDGE + i * 56], size: 190 + r() * 110, alpha: 0.95 });
  for (const [x, z, n, wide, high] of [[-520, -900, 13, 330, 250], [560, -1000, 14, 360, 290], [-60, -1300, 9, 420, 90], [-950, -500, 9, 260, 220], [1000, -500, 9, 260, 230]]) for (let i = 0; i < n; i++) {
    const t = i / n;
    far.push({ at: [MID + x + (r() - 0.5) * wide * (1.15 - t), t * high, z + r() * 80], size: mix(280, 150, t) * (0.8 + r() * 0.4), alpha: 0.95 });
  }
  kit.puffs(far, { light: 0xeeddc6, dark: 0x8a88ac, from: [0.4, 1, 0.7], floor: false, sway: 8, order: 1 });
  kit.puffs(near, { light: 0xf0e6da, dark: 0x9793b4, from: [0.4, 1, 0.4], floor: false, sway: 16, order: 1 });
  const mist = Array.from({ length: 12 }, (_, i) => ({ at: [MID + (i - 5.5) * 115, 9, -122 + r() * 30], size: 120 + r() * 50, alpha: 0.3 }));
  kit.puffs(mist, { light: 0xffffff, dark: 0xd5cbd6, flat: 0.34, sway: 30, order: 2 });
  kit.beams([[-250, -380], [-90, -170], [60, 50], [170, 260], [330, 470]].map(([t, x], i) => ({ a: [MID + 30 + t * 0.25, 420, -620], b: [MID + x, -20, -260 - (i % 2) * 60], wa: 26, wb: 120 })), { color: 0xffe6b0, power: 0.06 });
  kit.motes(160, { color: 0xfff2c8, size: 1, alpha: 0.7, speed: [3, 5, 1] });
}

/** Gold stands with lamps at the foot of the steps. */
function ivory(kit, gold) {
  const lamps = [];
  for (const s of [-1, 1]) {
    const x = MID + 3 + s * 52, z = EDGE + 16;
    gold.add(lathe([[9, 0], [9, 1.5], [4, 3], [1.8, 6], [1.5, 30], [3, 33], [1.5, 36], [1.4, 62], [3.4, 65], [8, 70], [9, 73], [8.4, 73], [0.01, 70]], 28), { at: [x, 0, z] });
    for (let i = 0; i < 3; i++) gold.add(limb([[x, 12, z, 0.9], [x + Math.cos(i * 2.1) * 8, 8, z + Math.sin(i * 2.1) * 8, 0.9], [x + Math.cos(i * 2.1) * 12, 0.6, z + Math.sin(i * 2.1) * 12, 1.2]], 7));
    lamps.push([x, 71, z, 17]);
  }
  kit.flames(lamps, { glow: 0.5, color: [1, 0.72, 0.36] });
}

function angels(kit) {
  const cloth = kit.surface('weave', { normal: 0.15, color: 0xb5aea4, vary: 0 }), shapes = [angel({ lift: 0.7 }).geometry(1.7), angel({ lift: 0.1, reach: 0.8 }).geometry(1.7)];
  for (const [n, x, y, z, size, turn] of [[0, -150, 118, -620, 0.66, 0.5], [1, 170, 150, -700, 0.68, -0.6], [0, 300, 190, -760, 0.75, -0.5], [1, -330, 215, -800, 0.75, 0.5], [1, -620, 150, -420, 0.8, 1], [0, 640, 160, -400, 0.8, -1]]) {
    const mesh = stand(kit, shapes[n], cloth, [{ at: [MID + x, y, z], size, turn }], false), phase = kit.random() * 9;
    kit.updates.push(t => mesh.position.set(5 * Math.sin(t * 0.31 + phase), 7 * Math.sin(t * 0.8 + phase), 0));
  }
}
