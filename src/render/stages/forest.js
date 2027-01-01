// A clearing in a forest: sunlight through the trees, a wolf, deer and birds, and a monastery far away.
import * as THREE from 'three';
import { birds, deer, stand, wolf } from './figures.js';
import { limb, rockGeometry, terrain, tint } from './geometry.js';
import { MID } from './kit.js';
import { fern, grass, leaves, tree } from './plants.js';
import { floor, rubble } from './props.js';
import { fractal, smooth } from './random.js';

const height = (x, z) => {
  const dx = x - MID, back = smooth(-46, -240, z), side = smooth(400, 700, Math.abs(dx)), lane = smooth(-34, -70, z);
  const h = -1.2 + lane * (1.4 + 3.4 * (fractal(x * 0.03, z * 0.05, 4, 3) - 0.42)) + back * 20 * (fractal(x * 0.011, z * 0.011, 0, 4) - 0.35) + 34 * smooth(-380, -1100, z);
  return h + side * 26 * fractal(x * 0.008, z * 0.008, 3);
};

export function build(kit) {
  const r = kit.random;
  kit.sky({
    zenith: 0x6e9a8c, middle: 0xbcc79a, horizon: 0xd6d29a, ground: 0x55602f, sun: [160, 260, -900], sunColor: 0xffe9a0, glow: 0.35, lift: 2.6, seed: 31,
    clouds: [{ base: 1, top: 1.8, cover: 0.45, size: 1.8, light: 0xe6e2b8, dark: 0x9aa47c, thick: 3 }], environmentIntensity: 0.65,
  });
  kit.haze({ color: 0x94a474, sun: 0xe8dea0, toward: [0.17, 0.2, -1], start: 250, thick: 0.001, mist: 0.0005, low: 45 });
  kit.hemisphere(0xd6e4b4, 0x46381e, 1.0);
  kit.key(0xfff0c8, 2.5, [-190, 300, 210]);
  kit.rim(0xffedb0, 3, [90, 230, -250]);

  const ground = new THREE.Mesh(tint(terrain({ x0: -1400, x1: 2040, z0: -1700, z1: 620, nx: 230, nz: 170, height }), () => 1), kit.surface('litter', {
    color: 0x94846c, detail: '{ float moss = smoothstep(.5, .72, sn(vAt.xz * .014 + 2.) * .65 + sn(vAt.xz * .07) * .35); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.085, .125, .03) * (.55 + .9 * sn(vAt.xz * .6)), moss * .8); }',
  }));
  ground.receiveShadow = true;
  kit.add(ground);
  // Old slabs under the leaves where the fight is.
  floor(kit, 'paving', [-420, 1060, -74, 560], { color: 0x6a6456, detail: '{ float l = dot(diffuseColor.rgb, vec3(.33)), moss = smoothstep(.15, .05, l) * .9 + smoothstep(.5, .72, sn(vAt.xz * .027) * .6 + sn(vAt.xz * .12) * .4) * .85; diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.08, .11, .03), vec3(.16, .095, .04), sn(vAt.xz * .05 + 9.)) * (.55 + .9 * sn(vAt.xz * .8)), min(moss, .92)); }' });

  // Big trees on both sides of a view to the monastery, and thinner ones behind them.
  const bark = kit.builder(), near = [], far = [];
  const big = [[-176, -186, 17, 0.05], [214, -204, 19, -0.05], [-330, -150, 22, 0.02], [372, -142, 21, 0], [-500, -90, 20, 0.04], [540, -70, 21, -0.05], [-620, 90, 20, 0], [660, 110, 20, 0]];
  for (const [x, z, radius, lean] of big) tree(bark, near, MID + x, z, { y: height(MID + x, z) - 4, height: 400 + r() * 60, radius, lean, from: 0.36, crown: 190, leaf: 27, count: 720, color: [0.9, 1, 0.75] });
  for (let i = 0; i < 26; i++) {
    const s = i % 2 ? 1 : -1, z = -290 - r() * 560, x = s * (90 + Math.max(0, -z - 300) * 0.12 + r() * 620);
    tree(bark, far, MID + x, z, { y: height(MID + x, z) - 4, height: 340 + r() * 130, radius: 9 + r() * 7, lean: (r() - 0.5) * 0.08, from: 0.34, crown: 170, leaf: 40, count: 190, color: [1, 1, 0.7] });
  }
  // Trees all around, for the views from the side.
  for (let i = 0; i < 22; i++) {
    const x = (i % 2 ? 1 : -1) * (800 + r() * 420), z = -330 + Math.floor(i / 2) * 58 + r() * 40;
    tree(bark, far, MID + x, z, { y: height(MID + x, z) - 4, height: 360 + r() * 120, radius: 11 + r() * 8, from: 0.3, crown: 190, leaf: 42, count: 190, color: [1, 1, 0.7] });
  }
  leaves(kit, near, { shine: 0.35, color: 0xa8b890, wind: 0.02 });
  leaves(kit, far, { shine: 0.5, color: 0xb0b890, wind: 0.02, cast: false });
  // A fallen trunk.
  bark.add(limb([[MID + 92, 9, -118, 11], [MID + 160, 11, -126, 10], [MID + 250, 10, -120, 8], [MID + 318, 12, -128, 5]], 16, 0.6), { keepUv: true });
  for (const [x, dx, h] of [[150, 12, 42], [232, -14, 36]]) bark.add(limb([[MID + x, 14, -124, 3.6], [MID + x + dx * 0.5, 14 + h * 0.6, -128, 2.4], [MID + x + dx, 14 + h, -134, 0.6]], 8, 0.4), { keepUv: true });
  kit.add(bark.mesh(kit.surface('bark', { color: 0x8d7f6c, detail: '{ float moss = smoothstep(70., 0., vAt.y) * smoothstep(.35, .7, sn(vAt.xy * .07 + vAt.z * .06)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.1, .14, .035) * (.6 + .8 * sn(vAt.xy * .6)), moss * .8); }' })));

  const rock = kit.builder();
  for (let i = 0; i < 20; i++) {
    const x = MID + (r() - 0.5) * 1000, z = -104 - r() * 170, s = 6 + r() * 15;
    rock.add(rockGeometry(r, 5), { at: [x, height(x, z), z], size: [s * 1.3, s * 0.75, s], turn: [0, r() * 6, 0] });
  }
  rubble(rock, 46, q => [MID + (q() - 0.5) * 900, -62 - q() * 60], { small: 0.8, large: 4 });
  kit.add(rock.mesh(kit.surface('rock', { color: 0x7f8070, detail: '{ float moss = smoothstep(.4, .7, sn(vAt.xz * .09)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.09, .13, .035), moss * .7); }' })));

  const ferns = [], tufts = [];
  for (let i = 0; i < 74; i++) {
    const x = MID + (r() - 0.5) * 1100, z = -88 - Math.pow(r(), 1.3) * 300;
    if (Math.abs(x - MID + 118) > 34 || z < -150) fern(ferns, r, x, height(x, z), z, 22 + r() * 20);
  }
  leaves(kit, ferns, { kind: 'fern', shine: 0.15, color: 0x8c9c70, wind: 0.03, cast: false });
  for (let i = 0; i < 4200 && tufts.length < 2200; i++) {
    const x = MID + (r() - 0.5) * 1300, z = -58 - Math.pow(r(), 1.4) * 380;
    if (fractal(x * 0.014, z * 0.018) > 0.46) tufts.push([x, height(x, z) - 0.5, z, 5 + r() * 12, 0.6 + r() * 0.6]);
  }
  grass(kit, tufts, { color: [0.13, 0.19, 0.04], tip: [0.25, 0.28, 0.075], wind: 0.7 });

  animals(kit);
  monastery(kit);

  kit.beams([[40, -330], [95, -190], [140, -60], [190, 60], [240, 190], [290, 330]].map(([t, x], i) => ({ a: [MID + 130 + t, 470, -560], b: [MID + x, -12, -170 - (i % 3) * 60], wa: 24, wb: 62 + (i % 2) * 40 })), { color: 0xfff0b0, power: 0.15 });
  const mist = Array.from({ length: 12 }, (_, i) => ({ at: [MID + (i - 5.5) * 110, 22, -260 - r() * 330], size: 210 + r() * 90, alpha: 0.24 }));
  kit.puffs(mist, { light: 0xd8d8a4, dark: 0x94a070, flat: 0.34, sway: 24 });
  kit.motes(220, { color: 0xfff3bc, size: 0.9, alpha: 0.8, speed: [3, 2, 1] });
  kit.motes(40, { color: 0x8a6a24, size: 2, alpha: 0.9, speed: [7, -11, 2], add: false });
}

function animals(kit) {
  const fur = kit.surface('fur', { normal: 0.5, rough: 0.95, vary: 0.2 }), at = (x, z) => [MID + x, height(MID + x, z) - 0.5, z];
  stand(kit, wolf().geometry(1), fur, [{ at: at(-118, -104), size: 0.86, turn: -0.55 }]);
  stand(kit, deer().geometry(1.2), fur, [{ at: at(52, -262), size: 0.72, turn: 2.7 }]);
  stand(kit, deer({ antlers: false, down: true }).geometry(1.2), fur, [{ at: at(128, -276), size: 0.64, turn: 3.5 }, { at: at(-60, -380), size: 0.62, turn: 0.4 }]);
  const r = kit.random;
  birds(kit, Array.from({ length: 9 }, (_, i) => ({ at: [MID - 130 + i * 36, 120 + r() * 70, -210 - r() * 260], size: 0.8, round: 50 + r() * 70, speed: (r() < 0.5 ? -1 : 1) * (0.35 + r() * 0.3) })), { color: [0.12, 0.09, 0.06], under: [0.5, 0.4, 0.28] });
}

/** Church, cloister and tower on a rise behind the trees. */
function monastery(kit) {
  const b = kit.builder(), roofs = kit.builder(), x = MID + 6, z = -1060, y = height(x, z) - 6, at = (dx, dy, dz) => [x + dx, y + dy, z + dz];
  const roof = (w, h, d, dx, dy, dz, turn = 0) => {
    const s = new THREE.Shape([[-d / 2, 0], [d / 2, 0], [0, h]].map(p => new THREE.Vector2(...p)));
    roofs.add(new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2).rotateY(Math.PI / 2), { at: at(dx, dy, dz), turn: [0, turn, 0] });
  };
  const box = (w, h, d, dx, dy, dz, color = 1) => b.add(new THREE.BoxGeometry(w, h, d), { at: at(dx, dy + h / 2, dz), color });
  box(190, 84, 70, 30, 0, 0);
  roof(200, 42, 82, 30, 84, 0);
  box(46, 176, 46, -88, 0, 8);
  box(52, 6, 52, -88, 134, 8, 1.1);
  box(52, 6, 52, -88, 174, 8, 1.1);
  roofs.add(new THREE.ConeGeometry(38, 62, 4).rotateY(Math.PI / 4), { at: at(-88, 211, 8) });
  b.add(new THREE.BoxGeometry(2, 20, 2), { at: at(-88, 250, 8), color: 0.2 }).add(new THREE.BoxGeometry(10, 2, 2), { at: at(-88, 253, 8), color: 0.2 });
  box(150, 46, 50, 120, 0, 60);
  roof(158, 26, 60, 120, 46, 60);
  box(330, 24, 8, 20, -4, 110, 0.9);
  const dark = [0.06, 0.06, 0.05], slit = (w, h, dx, dy, dz) => b.add(new THREE.BoxGeometry(w, h, 2), { at: at(dx, dy, dz), color: dark }).add(new THREE.CylinderGeometry(w / 2, w / 2, 2, 14).rotateX(Math.PI / 2), { at: at(dx, dy + h / 2, dz), color: dark });
  for (let i = 0; i < 5; i++) slit(9, 32, -32 + i * 30, 52, 35);
  for (const dx of [-98, -78]) slit(9, 22, dx, 154, 31);
  slit(8, 20, -88, 90, 31);
  for (let i = 0; i < 7; i++) slit(11, 18, 58 + i * 21, 16, 85.5);
  kit.add(b.mesh(kit.surface('masonry', { color: 0xa39a84 }), { cast: false }), roofs.mesh(kit.surface('tiles', { color: 0xa09484 }), { cast: false }));
}
