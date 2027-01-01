// A battlefield in France: a castle with a breached wall, smoke and fires, and banners in the wind.
import * as THREE from 'three';
import { birds } from './figures.js';
import { arch, archRing, blockGeometry, lathe, limb, rockGeometry, terrain, tint, wall } from './geometry.js';
import { MID } from './kit.js';
import { grass, tree } from './plants.js';
import { Cloths, rubble, wheel } from './props.js';
import { fractal, mix, smooth } from './random.js';
import { paint, picture } from './textures.js';

export function build(kit) {
  const r = kit.random;
  kit.sky({
    zenith: 0x27313f, middle: 0x53606f, horizon: 0xa8a097, ground: 0x4a443e, sun: [420, 110, -900], sunColor: 0xffb878, glow: 0.6, lift: 2.6, seed: 21,
    clouds: [{ base: 1, top: 2.1, cover: 0.62, size: 1.5, light: 0xc9c0b4, dark: 0x39414d, thick: 7 }], environmentIntensity: 0.65,
  });
  kit.haze({ color: 0x8c8880, sun: 0xd8a878, toward: [0.42, 0.1, -0.9], start: 330, thick: 0.00085, mist: 0.0005, low: 35 });
  kit.hemisphere(0xb4c0d2, 0x4c3a2c, 1.05);
  kit.key(0xf4e6d4, 2.9, [-170, 290, 230]);
  kit.rim(0xffc890, 2.9, [190, 170, -250]);
  kit.point(0xff7a2a, 120, [MID + 250, 40, -150], 360, 0.25);

  const stone = kit.builder((x, y) => mix(0.55, 1, smooth(0, 34, y))), rock = kit.builder(), wood = kit.builder(), steel = kit.builder();
  castle(kit);
  nearRuin(stone, r);
  litter(kit, { stone, rock, wood, steel });
  banners(kit, wood, steel);

  // Mud in front, a field that rises toward the castle behind.
  const ground = (x, z) => {
    const back = smooth(-70, -230, z), side = smooth(430, 760, Math.abs(x - MID));
    return Math.min(1, back + side) * (9 * (fractal(x * 0.018, z * 0.018, 0, 4) - 0.45) + 15 * smooth(-250, -700, z)) - 0.3 * back;
  };
  const land = tint(terrain({ x0: -1500, x1: 2140, z0: -1900, z1: 620, nx: 220, nz: 170, height: (x, z) => ground(x, z) + 240 * smooth(-900, -1800, z) * Math.pow(fractal(x * 0.0024, z * 0.0024 + 3, 0, 5), 1.4) + 170 * smooth(800, 1500, Math.abs(x - MID)) * fractal(x * 0.004, z * 0.004) }), () => 1);
  const g = new THREE.Mesh(land, kit.surface('earth', { wet: 0.95, normal: 0.8, color: 0xa39a90, detail: '{ float burnt = smoothstep(.55, .8, sn(vAt.xz * .011 + 4.)); diffuseColor.rgb *= mix(vec3(1.), vec3(.38, .36, .36), burnt * .8); float green = smoothstep(-90., -330., vAt.z) * smoothstep(.35, .65, sn(vAt.xz * .02)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.075, .09, .035) * (.6 + .8 * sn(vAt.xz * .5)), green * .75); }' }));
  g.receiveShadow = true;
  kit.add(g);
  const tufts = [];
  for (let i = 0; i < 2600; i++) {
    const x = MID + (r() - 0.5) * 1500, z = -62 - Math.pow(r(), 1.5) * 420;
    if (fractal(x * 0.016, z * 0.016) > 0.46) tufts.push([x, ground(x, z) - 0.6, z, 5 + r() * 13, 0.5 + r() * 0.6]);
  }
  for (let i = 0; i < 500; i++) {
    const x = MID + (r() - 0.5) * 1100, z = -50 + r() * 330;
    if (fractal(x * 0.02, z * 0.02) > 0.57) tufts.push([x, 0, z, 1.5 + r() * 2.2, 0.6]);
  }
  grass(kit, tufts, { color: [0.17, 0.18, 0.07], tip: [0.42, 0.38, 0.19], wind: 1.5 });

  // Dead trees at both sides.
  const bark = kit.builder();
  tree(bark, [], MID - 372, -196, { height: 300, radius: 13, crown: 190, from: 0.3, bare: true, lean: 0.12 });
  tree(bark, [], MID + 430, -260, { height: 330, radius: 14, crown: 200, from: 0.28, bare: true, lean: -0.1 });
  tree(bark, [], MID - 560, 30, { height: 300, radius: 13, crown: 180, from: 0.3, bare: true });
  kit.add(bark.mesh(kit.surface('bark', { color: 0x6f6660 })));
  kit.add(stone.mesh(kit.surface('stone', { color: 0x8a867f })), rock.mesh(kit.surface('rock', { color: 0x86807a })), wood.mesh(kit.surface('wood', { color: 0x9c8a78 })));
  kit.add(steel.mesh(kit.surface(null, { color: 0x9a9ea6, metalness: 0.9, rough: 0.38, envMapIntensity: 1.4 })));

  // Fires with their smoke.
  const fires = [], smoke = [];
  for (const [x, z, n, size] of [[250, -150, 9, 30], [-262, -232, 7, 26], [60, -430, 9, 46], [330, -600, 9, 62], [-470, -560, 8, 56]]) {
    for (let i = 0; i < n; i++) fires.push([MID + x + (r() - 0.5) * size * 1.5, ground(MID + x, z) + 1, z + (r() - 0.5) * 16, size * (0.5 + r() * 0.7)]);
    for (let i = 0; i < 9; i++) smoke.push({ at: [MID + x + (r() - 0.5) * size * 0.8, 24, z - 6], size: size * 4.2, alpha: 0.62, warm: 0.22 });
  }
  kit.flames(fires, { glow: 0.35, color: [1, 0.38, 0.09] });
  kit.puffs(smoke, { light: 0x97908a, dark: 0x23211f, rise: 20, drift: 15, life: 13, grow: 1.5, order: 4 });
  const low = [];
  for (let i = 0; i < 12; i++) low.push({ at: [MID + (i - 6) * 110 + r() * 50, 22 + r() * 14, -210 - r() * 260], size: 190 + r() * 110, alpha: 0.24 });
  kit.puffs(low, { light: 0xbab2a8, dark: 0x6a665f, flat: 0.4, sway: 26 });
  kit.motes(170, { box: [[-200, 840], [2, 210], [-240, -25]], color: 0xffa050, size: 0.9, alpha: 0.9, speed: [22, 13, 2] });
  kit.motes(150, { color: 0x3a3634, size: 1.3, alpha: 0.7, speed: [18, -5, 1], add: false });
  birds(kit, Array.from({ length: 11 }, (_, i) => ({ at: [MID - 200 + i * 45, 170 + r() * 90, -520 - r() * 300], size: 1.5, round: 70 + r() * 120, speed: 0.2 + r() * 0.2 })), { color: [0.015, 0.015, 0.018], under: [0.02, 0.02, 0.024] });
}

function castle(kit) {
  const r = kit.random, b = kit.builder((x, y) => mix(0.6, 1, smooth(10, 60, y))), Z = -960, m = new THREE.Matrix4().makeTranslation(MID, 12, 0), merlon = x => (((x % 26) + 26) % 26 < 14 ? 13 : 0);
  const gate = { ...arch(27, 52, 1.6), cx: 0 };
  // The wall has a wide breach at the right.
  wall(b, { x0: -420, x1: 430, z: Z, depth: 34, top: x => 152 + merlon(x) - 128 * smooth(70, 26, Math.abs(x - 205)) * (0.75 + 0.4 * fractal(x * 0.06, 2)), openings: [gate], ragged: 0.05, course: 9, length: 19, place: { matrix: m } });
  archRing(b, gate, { cx: MID, z: Z, depth: 34, size: 7, mould: false });
  for (let i = -7; i <= 7; i++) if (Math.abs(i * 28 - 205) > 80) b.block(4, 22, 5, { at: [MID + i * 52 + 26, 118, Z + 15.6], color: 0.05, edge: 0.3, wear: 0 });
  const tower = (x, z, R, h, { hat = false, broken = 0 } = {}) => {
    for (let y = 0; y < h; y += 9) {
      const n = Math.round((R * 6.28) / 19), rad = R * (1 + 0.14 * smooth(40, 0, y)) + (y > h - 27 ? 5 : 0);
      for (let i = 0; i < n; i++) {
        const a = ((i + (Math.round(y / 9) % 2) * 0.5) / n) * 6.2832;
        if (Math.sin(a) < -0.35 || (broken && y > h - broken * (0.5 + 0.5 * Math.sin(a * 1.5 + x)) - r() * 12) || (y > h - 11 && i % 2)) continue;
        b.add(blockGeometry(18.4, 8.6, 9, 0.8, 1, r), { at: [MID + x + Math.cos(a) * rad, 12 + y + 4.5, z + Math.sin(a) * rad], turn: [0, Math.PI / 2 - a, 0], color: 0.82 + r() * 0.32 });
      }
    }
    b.add(new THREE.CylinderGeometry(R - 3, R * 1.1 - 3, h - 14, 24), { at: [MID + x, 12 + (h - 14) / 2, z], color: 0.25 });
    for (let i = 0; i < 5; i++) {
      const a = 0.5 + i * 0.55, y = 50 + ((i * 53) % (h - 90));
      b.block(4, 20, 4, { at: [MID + x + Math.cos(a) * (R + 3.4), 12 + y, z + Math.sin(a) * (R + 3.4)], turn: [0, Math.PI / 2 - a, 0], color: 0.05, edge: 0.3 });
    }
    if (hat) roofs.add(lathe([[R + 9, 0], [R * 0.72, 30], [R * 0.36, 66], [1, 108], [0.01, 110]], 30), { at: [MID + x, h + 10, z], color: [0.42, 0.45, 0.55] });
  };
  const roofs = kit.builder();
  tower(-52, Z + 6, 25, 205);
  tower(52, Z + 6, 25, 205, { broken: 30 });
  tower(-236, Z + 4, 37, 226, { hat: true });
  tower(-430, Z, 40, 240);
  tower(330, Z + 4, 38, 236, { broken: 90 });
  tower(470, Z - 10, 36, 200);
  // The keep stands behind the wall.
  wall(b, { x0: -150, x1: 40, z: Z - 210, depth: 60, top: x => 300 + merlon(x) * 1.2, ragged: 0, course: 11, length: 24, place: { matrix: m } });
  for (const x of [-150, 40]) tower(x, Z - 190, 26, 335, { hat: x < 0 });
  for (const [x, y] of [[-100, 200], [-55, 200], [-10, 200], [-80, 250], [-30, 250]]) b.block(8, 24, 4, { at: [MID + x, y, Z - 179], color: 0.05, edge: 0.3 });
  rubble(b, 110, q => [MID + 205 + (q() - 0.5) * 190, Z + 12 + q() * 60], { small: 4, large: 17, y: 10 });
  kit.add(b.mesh(kit.surface('stone', { color: 0x8b867e, normal: 0.8 })), roofs.mesh(kit.surface('tiles', { color: 0x9a9fb0 })));
}

/** Broken walls close to the fight, left and right. */
function nearRuin(b, r) {
  const m = new THREE.Matrix4().makeRotationY(0.16).setPosition(MID - 250, 0, -176), o = { ...arch(25, 62, 1.5), cx: 30 };
  wall(b, { x0: -170, x1: 112, z: 0, depth: 24, top: x => 148 * smooth(118, -30, x) * (0.68 + 0.6 * fractal(x * 0.03, 5)) + 14, openings: [o], ragged: 0.5, course: 12, length: 24, place: { matrix: m } });
  const n = new THREE.Matrix4().makeRotationY(-0.22).setPosition(MID + 330, 0, -196);
  wall(b, { x0: -110, x1: 200, z: 0, depth: 24, top: x => 130 * smooth(-100, 60, x) * (0.5 + 0.8 * fractal(x * 0.03, 9)) + 8, ragged: 0.5, course: 12, length: 24, place: { matrix: n } });
  for (const s of [-1, 1]) wall(b, { x0: -150, x1: 120, z: 0, depth: 24, top: x => 40 + 110 * fractal(x * 0.022 + s * 4, 7), ragged: 0.5, course: 12, length: 24, place: { matrix: new THREE.Matrix4().makeRotationY(-s * 1.45).setPosition(MID + s * 600, 0, -40) } });
}

/** What the fight left: stakes, a wagon, shields, swords, helmets and arrows. */
function litter(kit, { stone, rock, wood, steel }) {
  const r = kit.random;
  rubble(stone, 90, q => [MID - 300 + (q() - 0.5) * 380, -158 + q() * 74], { small: 1.4, large: 12 });
  rubble(stone, 70, q => [MID + 330 + (q() - 0.5) * 360, -168 + q() * 80], { small: 1.4, large: 11 });
  rubble(rock, 80, q => [MID + (q() - 0.5) * 1100, -60 - q() * 130], { small: 0.7, large: 4 });
  for (let i = 0; i < 9; i++) rock.add(rockGeometry(r, 5), { at: [MID + (i - 4) * 130 + r() * 50, 0, -210 - r() * 90], size: [14 + r() * 20, 8 + r() * 12, 12 + r() * 12], turn: [0, r() * 6, 0] });
  // Sharpened stakes that point at the enemy.
  for (const [x0, n, z] of [[-120, 9, -152], [96, 6, -138]]) for (let i = 0; i < n; i++) {
    const x = MID + x0 + i * 15 + r() * 5, l = 58 + r() * 16, lean = (r() - 0.5) * 0.25, g = limb([[0, -6, 0, 3], [0.6, l * 0.5, 0, 2.8], [0, l * 0.86, 0, 2.5], [0, l, 0, 0.15]], 9, 0.3);
    wood.add(g, { at: [x, 0, z + (i % 2) * 9], turn: [0.72 + r() * 0.15, 0, lean], keepUv: true, color: 0.8 + r() * 0.3 });
  }
  wood.add(limb([[MID - 128, 20, -138, 2], [MID - 60, 22, -139, 2.2], [MID + 8, 19, -138, 2]], 8, 0.3), { keepUv: true, color: 0.8 });
  // A wagon that lost a wheel.
  const M = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.05, -0.35, -0.2)).setPosition(MID + 176, 24, -164), part = (w, h, d, x, y, z, c = 1) => wood.add(blockGeometry(w, h, d, 0.4, 1, r), { matrix: M.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z)), color: c * (0.75 + r() * 0.35) });
  for (let i = 0; i < 6; i++) part(104, 2.6, 7, 0, 0, -18 + i * 7.3);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) if (s < 0 || i < 2) part(104, 6.4, 2, 0, 6 + i * 7.4, s * 21);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) part(3, 27, 2.6, -48 + i * 19, 11, s * 23);
  part(3, 22, 44, -52, 10, 0);
  for (const [x, z] of [[-34, 27], [-34, -27], [34, -27]]) wheel(wood, M.clone().multiply(new THREE.Matrix4().makeTranslation(x, -4, z)), 21);
  wheel(wood, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-1.35, 0, 0.3)).setPosition(MID + 246, 5, -112), 21);

  const sword = (x, z, turn, deep = 0) => {
    const S = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)).setPosition(x, 34 - deep, z), blade = new THREE.CylinderGeometry(0.01, 1.9, 46, 4).scale(1, 1, 0.28).rotateX(Math.PI).translate(0, -13, 0);
    steel.add(blade, { matrix: S });
    steel.add(new THREE.BoxGeometry(14, 1.6, 1.8).translate(0, 10, 0), { matrix: S, color: 0.7 });
    steel.add(new THREE.SphereGeometry(1.7, 12, 9).translate(0, 21, 0), { matrix: S, color: 0.7 });
    wood.add(new THREE.CylinderGeometry(0.9, 1, 9, 8).translate(0, 15, 0), { matrix: S, color: 0.25 });
  };
  sword(MID - 72, -92, [0.12, 0.4, 0.16]);
  sword(MID + 128, -98, [-0.1, -0.5, -0.24]);
  sword(MID - 216, -104, [0.2, 0.9, -0.12]);
  for (const [x, z, a] of [[30, -102, 0.4], [-160, -98, -0.9], [214, -96, 1.9]]) {
    const H = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.5, a, 0.9)).setPosition(MID + x, 5.5, z);
    steel.add(lathe([[7.2, 0], [7, 4], [7.1, 8], [6, 12.6], [3.4, 15.6], [0.6, 17.2], [0.01, 17.3]], 28), { matrix: H });
    steel.add(new THREE.BoxGeometry(1.3, 9, 1).translate(0, 1, 7), { matrix: H });
    steel.add(new THREE.TorusGeometry(7.3, 0.6, 6, 30).rotateX(Math.PI / 2), { matrix: H, color: 0.7 });
  }
  const shields = kit.builder(), face = new THREE.Shape();
  face.moveTo(-10, 13);
  face.quadraticCurveTo(0, 15, 10, 13);
  face.quadraticCurveTo(11, -4, 0, -15);
  face.quadraticCurveTo(-11, -4, -10, 13);
  for (const [x, y, z, turn, c, d] of [[-44, 4, -96, [-1.25, 0.1, 0.5], [0.06, 0.1, 0.36], [0.62, 0.42, 0.1]], [92, 12, -124, [-0.35, 0.3, -0.3], [0.42, 0.045, 0.035], [0.6, 0.57, 0.5]], [-206, 13, -146, [-0.3, -0.2, 0.25], [0.06, 0.1, 0.36], [0.62, 0.42, 0.1]], [282, 3, -92, [-1.3, 0, 2], [0.5, 0.46, 0.38], [0.42, 0.05, 0.04]]]) {
    const g = new THREE.ExtrudeGeometry(face, { depth: 1.4, bevelEnabled: true, bevelSize: 0.7, bevelThickness: 0.5, curveSegments: 14 }), S = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)).setPosition(MID + x, y, z);
    shields.add(g, { matrix: S, color: c });
    for (const [w, h, px, py] of [[2.6, 25, 0, 0], [18, 2.6, 0, 5]]) shields.add(new THREE.BoxGeometry(w, h, 0.8).translate(px, py, 2.3), { matrix: S, color: d });
    steel.add(new THREE.SphereGeometry(2.6, 14, 8).translate(0, 5, 2.4), { matrix: S });
  }
  kit.add(shields.mesh(kit.surface('weave', { rough: 0.65 })));
  const feathers = [];
  for (let i = 0; i < 26; i++) {
    const x = MID + (r() - 0.5) * 760, z = -58 - r() * 110, turn = new THREE.Euler(-0.5 + r() * 0.3, r() * 0.8, (r() - 0.5) * 0.5), A = new THREE.Matrix4().makeRotationFromEuler(turn).setPosition(x, 0, z);
    wood.add(new THREE.CylinderGeometry(0.3, 0.3, 26, 5).translate(0, 11, 0), { matrix: A, color: 1.2 });
    for (let k = 0; k < 3; k++) feathers.push([new THREE.PlaneGeometry(1, 4.6).translate(0.6, 20.8, 0).rotateY(k * 2.1), A]);
  }
  const f = kit.builder();
  for (const [g, matrix] of feathers) f.add(g, { matrix, color: [0.26, 0.23, 0.19] });
  kit.add(f.mesh(kit.surface(null, { side: THREE.DoubleSide, vary: 0 })));
}

function banners(kit, wood, steel) {
  const px = 768, data = paint(`
    float lily(vec2 p) { p.x = abs(p.x); float m = 0.; float t = (p.y + .22) / 1.16; if (t > 0. && t < 1.) m = step(p.x, .19 * sin(3.1416 * pow(t, .62)) + .012); vec2 q = p - vec2(.35, .2); float d = length(q), a = atan(q.y, q.x); if (abs(d - .25) < .085 * (.5 + .5 * smoothstep(-2.4, 1.6, a)) + .02 && (a > -.5 || a < -2.6)) m = 1.; if (length(p - vec2(.56, .1)) < .075) m = 1.; if (abs(p.y + .24) < .055 && p.x < .34) m = 1.; float l = (-.3 - p.y) / .5; if (l > 0. && l < 1.) { if (p.x < .12 * (1. - l) + .03 * sin(l * 3.1)) m = 1.; if (abs(p.x - .2 * (1. - (1. - l) * (1. - l)) - .06) < .065 * (1. - l)) m = 1.; } return m; }
    void main() { vec2 uv = gl_FragCoord.xy / size; float k = floor(uv.x * 3.); vec2 p = vec2(fract(uv.x * 3.), uv.y); float weave = .9 + .1 * sin(gl_FragCoord.x * 1.5) * sin(gl_FragCoord.y * 1.5), dirt = fb(uv, 6., 3., 6);
      vec3 cream = vec3(.72, .67, .56), gold = vec3(.66, .42, .08), blue = vec3(.035, .07, .33), c; vec2 g = p * vec2(4., 4.); g.x += .5 * mod(floor(g.y), 2.); float f = lily((fract(g) - vec2(.5, .47)) * 2.7); float edge = min(min(p.x, 1. - p.x), min(p.y, 1. - p.y));
      if (k < .5) { c = mix(cream, gold, f); if (edge < .035) c = gold; if (edge > .045 && edge < .055) c = blue; } else if (k < 1.5) { c = mix(blue, gold, f); if (edge < .03) c = gold; } else { c = cream; if (abs(p.x - .5) < .1 || abs(p.y - .5) < .1) c = vec3(.45, .03, .03); }
      c *= weave * (.62 + .6 * dirt); c = mix(c, vec3(.1, .075, .05), smoothstep(.56, .75, fb(uv + 3., 9., 9., 5)) * .7); float tear = step(.985 - .16 * vn(vec2(p.y * 14., k), 999., 4.) * vn(vec2(p.y * 41., k), 999., 7.), p.x);
      out0 = vec4(pow(c, vec3(1. / 2.2)), 1. - tear); }`, px * 3, px)[0], map = picture(data, px * 3, px, { wrap: THREE.ClampToEdgeWrapping });
  kit.owned.push(map);
  const flags = new Cloths(kit);
  for (const [x, z, h, w, t, k, lean] of [[-104, -128, 196, 84, 54, 0, 0.06], [122, -176, 190, 76, 52, 1, -0.07], [-330, -214, 220, 84, 56, 1, 0.05], [392, -150, 180, 78, 52, 0, -0.1], [18, -330, 200, 78, 52, 0, 0.1], [-190, -440, 230, 90, 60, 0, -0.04], [250, -470, 220, 90, 60, 2, 0.08], [-430, 60, 200, 84, 54, 1, 0], [1010 - MID, 60, 200, 84, 54, 0, 0]]) {
    const X = MID + x, at = y => X + lean * y;
    wood.add(limb([[X, -4, z, 2.1], [at(h / 2), h / 2, z, 1.9], [at(h), h, z, 1.5]], 9, 0.1), { keepUv: true, color: 0.85 });
    steel.add(lathe([[1.7, 0], [2.2, 1.6], [1.3, 3], [2.6, 6], [1.2, 11], [0.01, 15]], 12), { at: [at(h), h - 1, z] });
    flags.add([at(h - 4) + 1, h - 4, z], [w, -2, 6], [-lean * t, -t, 0], { free: 'side', droop: 0.1, part: [(k + 0.003) / 3, 0.002, (k + 0.997) / 3, 0.998], nx: 46, ny: 22 });
  }
  flags.finish({ map, alphaTest: 0.5 });
}
