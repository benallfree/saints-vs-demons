// A poor street in old Calcutta, with soft sunlight through clouds, washing on lines and children in the distance.
import * as THREE from 'three';
import { person, stand, birds } from './figures.js';
import { lathe, limb, rockGeometry } from './geometry.js';
import { MID } from './kit.js';
import { Cloths, floor, rubble, wheel } from './props.js';
import { mix } from './random.js';

const FRONT = -150;

export function build(kit) {
  const r = kit.random;
  kit.sky({
    zenith: 0x7d8590, middle: 0xc0ad8c, horizon: 0xf0d6a2, ground: 0x8a7458, sun: [-90, 250, -900], sunColor: 0xffe0a0, glow: 0.75, lift: 2.6, seed: 9,
    clouds: [{ base: 1, top: 2, cover: 0.56, size: 1.7, light: 0xffe9bd, dark: 0x8b7c6c, thick: 4 }], environmentIntensity: 0.7,
  });
  kit.haze({ color: 0xd9bd8c, sun: 0xffe6b4, toward: [-0.1, 0.25, -1], start: 360, thick: 0.0008, mist: 0.0003, low: 40 });
  kit.hemisphere(0xf0dcc0, 0x6a4c34, 0.95);
  kit.key(0xffe2b4, 2.4, [-210, 300, 190]);
  kit.rim(0xffdfa6, 2.8, [-90, 210, -260]);

  const set = { plaster: kit.builder(), wood: kit.builder(), tin: kit.builder(), tiles: kit.builder(), dark: kit.builder(), metal: kit.builder(), clay: kit.builder() };
  const cloth = new Cloths(kit), at = (x, z, turn) => new THREE.Matrix4().makeRotationY(turn).setPosition(x, 0, z);
  const tones = [[1, 0.9, 0.74], [0.82, 0.86, 0.8], [1.05, 0.84, 0.66], [0.78, 0.84, 0.92], [0.96, 0.92, 0.84], [0.9, 0.78, 0.62]];
  const house = (x, z, turn, w, d, floors, n, options) => facade(kit, set, cloth, at(x, z, turn), { w, d, floors, tone: tones[n % 6], ...options });

  // Two rows that face the fight, then a street that leads away between them.
  house(MID - 232, FRONT, 0, 250, 130, 2, 0, { shop: true, balcony: true });
  house(MID - 482, FRONT - 14, 0, 250, 130, 2, 2, { balcony: false, roof: 'tin' });
  house(MID + 238, FRONT - 6, 0, 262, 130, 2, 3, { shop: true, roof: 'tiles', awning: 'cloth' });
  house(MID + 494, FRONT + 4, 0, 250, 130, 3, 5, { balcony: true });
  for (const s of [-1, 1]) {
    let z = FRONT - 60;
    for (let i = 0; i < 6; i++) {
      const w = 130 + r() * 60;
      house(MID + s * (107 + (i ? r() * 14 : 0)), z - w / 2, s * -Math.PI / 2, w, 100, i % 3 === 1 ? 3 : 2, i + (s > 0 ? 2 : 0), { balcony: i % 2 === 0, roof: ['tiles', 'flat', 'tin'][i % 3], shop: i % 2 === 1 });
      z -= w + 4;
    }
    // The ends of the cross street.
    for (const [zz, n] of [[-20, 1], [215, 4]]) house(MID + s * 640, zz, s * -Math.PI / 2, 232, 100, 2, n + (s > 0 ? 3 : 0), { balcony: n === 1, shop: n === 4, roof: n === 1 ? 'tiles' : 'flat' });
  }
  house(MID + 20, FRONT - 1130, 0, 330, 80, 3, 1, { balcony: true });

  // Poles and wires.
  const pole = (x, z, h) => {
    set.wood.add(limb([[x, -2, z, 3.1], [x + 1.5, h * 0.5, z, 2.8], [x, h, z, 2.2]], 9, 0.3), { keepUv: true, color: 0.6 });
    for (const y of [h - 14, h - 28]) {
      set.wood.block(40, 3, 3, { at: [x, y, z + 2.4], color: 0.55, edge: 0.4 });
      for (const dx of [-17, -9, 9, 17]) set.clay.add(lathe([[0.01, 0], [1.5, 0], [1.5, 1.4], [0.9, 1.9], [1.4, 2.6], [0.7, 4], [0.01, 4.2]], 10), { at: [x + dx, y + 1.5, z + 2.4], color: [1.3, 1.5, 1.6] });
    }
    return [x, h - 10, z + 2.4];
  };
  const wire = (p, q, sag) => set.dark.add(limb([0, 0.25, 0.5, 0.75, 1].map(t => [mix(p[0], q[0], t), mix(p[1], q[1], t) - sag * 4 * t * (1 - t), mix(p[2], q[2], t), 0.32]), 4), { color: 0.02 });
  const p1 = pole(MID - 92, FRONT + 24, 222), p2 = pole(MID + 90, FRONT - 190, 222), p3 = pole(MID + 372, FRONT + 26, 222), p4 = pole(MID - 90, FRONT - 420, 222);
  for (const dx of [-17, -9, 9, 17]) for (const [p, q, s] of [[p1, p2, 14], [p1, p3, 22], [p2, p4, 14], [p1, [p1[0] - 460, 236, p1[2]], 18]]) wire([p[0] + dx, p[1] - (Math.abs(dx) > 10 ? 0 : 14), p[2]], [q[0] + dx, q[1] - (Math.abs(dx) > 10 ? 0 : 14), q[2]], s + r() * 5);

  // Washing between the houses.
  const lines = [[[MID - 106, 158, FRONT - 120], [MID + 106, 164, FRONT - 128]], [[MID - 104, 176, FRONT - 330], [MID + 104, 170, FRONT - 345]], [[MID - 330, 148, FRONT + 20], [MID - 130, 152, FRONT + 20]]];
  const dyes = [[0.66, 0.62, 0.52], [0.5, 0.14, 0.07], [0.62, 0.4, 0.1], [0.12, 0.22, 0.36], [0.64, 0.6, 0.54], [0.16, 0.28, 0.2], [0.5, 0.26, 0.24]];
  for (const [a, c] of lines) {
    wire(a, c, 7);
    const long = Math.hypot(c[0] - a[0], c[2] - a[2]), dir = [(c[0] - a[0]) / long, 0, (c[2] - a[2]) / long];
    for (let t = 14; t < long - 34;) {
      const w = 16 + r() * 24, h = 20 + r() * 30, k = (t + w / 2) / long;
      cloth.add([a[0] + dir[0] * t, mix(a[1], c[1], k) - 7 * 4 * k * (1 - k), a[2] + dir[2] * t], [dir[0] * w, 0, dir[2] * w], [0, -h, 0], { color: dyes[Math.floor(r() * 7)].map(v => v * (0.8 + r() * 0.4)), droop: 0.02 });
      t += w + 3 + r() * 10;
    }
  }

  things(kit, set, cloth);
  people(kit);

  // Smoke of cooking fires, and dust in the light.
  kit.beams([[-120, 0], [-40, 30], [30, 70], [-190, -40]].map(([x, dx], i) => ({ a: [MID + x - 60, 330, -760 + i * 90], b: [MID + x + 90 + dx, -10, -230 - i * 40], wa: 50, wb: 130 })), { color: 0xffe2ac, power: 0.11 });
  const haze = [];
  for (let i = 0; i < 9; i++) haze.push({ at: [MID + (r() - 0.5) * 190, 20 + r() * 20, FRONT - 120 - i * 70], size: 130 + r() * 60, alpha: 0.13 });
  kit.puffs(haze, { light: 0xffe3b0, dark: 0xb59468, flat: 0.5, sway: 12 });
  kit.puffs(Array.from({ length: 7 }, () => ({ at: [MID + 330 + r() * 12, 150, FRONT - 40], size: 60 + r() * 30, alpha: 0.3 })), { light: 0xe8d4b4, dark: 0x8d7a66, rise: 14, drift: 7, life: 10, grow: 1.3, floor: false });
  kit.motes(140, { color: 0xffeccb, size: 0.8, alpha: 0.5 });
  birds(kit, Array.from({ length: 9 }, (_, i) => ({ at: [MID - 60 + i * 30, 215 + r() * 60, -620 - r() * 200], size: 1, round: 90 + r() * 90, speed: (r() < 0.5 ? -1 : 1) * (0.25 + r() * 0.2) })));

  kit.add(set.plaster.mesh(kit.surface('plaster', { color: 0x94897a, detail: 'diffuseColor.rgb *= mix(vec3(.42, .36, .3), vec3(1.), smoothstep(-6., 52., vAt.y + 34. * (sn(vAt.xz * .05 + vAt.y * .03) - .5)));' })));
  kit.add(set.wood.mesh(kit.surface('wood', { color: 0xb5a392 })), set.tin.mesh(kit.surface('tin')), set.tiles.mesh(kit.surface('tiles')), set.dark.mesh(kit.surface(null, { vary: 0 }), { cast: false }));
  kit.add(set.metal.mesh(kit.surface(null, { color: 0x8c7a62, metalness: 0.8, rough: 0.42 })), set.clay.mesh(kit.surface('weave', { rough: 0.9, color: 0xa09080 })));
  cloth.finish({ color: 0x9a9288 });
  floor(kit, 'paving', [-420, 1060, -1400, 560], { wet: 0.3, color: 0x776855, detail: `{ float soil = smoothstep(.42, .66, sn(vAt.xz * .017) * .6 + sn(vAt.xz * .06) * .4) * .75; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.21, .145, .085) * (.7 + .5 * sn(vAt.xz * .9)), soil); diffuseColor.rgb *= mix(.45, 1., smoothstep(${FRONT}., ${FRONT + 44}., vAt.z) + step(vAt.z, ${FRONT - 20}.) * smoothstep(104., 64., abs(vAt.x - ${MID}.))); }` });
}

/** One house front with its rooms, shutters, doors, balcony, awning and roof. In its own frame the front is z = 0 and faces +z. */
function facade(kit, set, cloth, M, { w, d, floors, tone, balcony, shop, roof = 'flat', awning = 'tin' }) {
  const r = kit.random, storey = 104, h = floors * storey + 18, k = r() * 40, local = (x, y, z, turn = [0, 0, 0]) => M.clone().multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)).setPosition(x, y, z));
  const box = (b, bw, bh, bd, x, y, z, color = 1, turn) => b.add(new THREE.BoxGeometry(bw, bh, bd), { matrix: local(x, y, z, turn), color });
  const point = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(M).toArray(), way = (x, y, z) => new THREE.Vector3(x, y, z).transformDirection(M).multiplyScalar(Math.hypot(x, y, z)).toArray();
  const shape = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]].map(p => new THREE.Vector2(...p))), bays = Math.max(2, Math.round(w / 66)), step = w / bays, doorBay = Math.floor(r() * bays);
  const frame = (x, y, ow, oh) => {
    shape.holes.push(new THREE.Path([[x - ow / 2, y], [x - ow / 2, y + oh], [x + ow / 2, y + oh], [x + ow / 2, y]].map(p => new THREE.Vector2(...p))));
    box(set.wood, 3.4, oh, 7, x - ow / 2 + 1.6, y + oh / 2, -3, 0.6);
    box(set.wood, 3.4, oh, 7, x + ow / 2 - 1.6, y + oh / 2, -3, 0.6);
    box(set.wood, ow + 9, 5, 10, x, y + oh + 1.4, -1, 0.7);
  };
  for (let f = 0; f < floors; f++) for (let i = 0; i < bays; i++) {
    const x = (i - bays / 2 + 0.5) * step, y = f * storey, paint = [[0.35, 0.62, 0.6], [0.45, 0.6, 0.38], [0.9, 0.78, 0.6], [0.4, 0.5, 0.72]][Math.floor(k) % 4], leaf = paint.map(v => v * (0.9 + r() * 0.3));
    if (!f && shop && i !== doorBay) {
      // An open shop with shelves of goods in the shade.
      frame(x, 15, step * 0.8, 74);
      box(set.plaster, step * 0.9, 15, 18, x, 7.5, 6, tone.map(v => v * 0.8));
      for (const sy of [38, 58]) {
        box(set.wood, step * 0.76, 2, 14, x, sy, -20, 0.5);
        for (let g = -3; g <= 3; g++) set.clay.add(r() < 0.5 ? new THREE.CylinderGeometry(2.6, 3, 9, 9) : new THREE.BoxGeometry(6, 9, 6), { matrix: local(x + g * step * 0.1 + r() * 2, sy + 5.5, -18), color: [[0.32, 0.1, 0.05], [0.3, 0.2, 0.06], [0.1, 0.16, 0.1], [0.28, 0.24, 0.18]][Math.floor(r() * 4)] });
      }
    } else if (!f && i === doorBay || (balcony && f === 1 && i % 2 === 0)) {
      const y0 = y + (f ? 2 : 3), oh = f ? 82 : 86;
      frame(x, y0, 38, oh);
      const open = r() < 0.5 ? 0.95 : 0.1;
      for (const s of [-1, 1]) {
        const a = s < 0 ? -open : open * 0.4, mx = x + s * 17 - s * Math.cos(a) * 8.5;
        box(set.wood, 16.6, oh - 3, 2, mx, y0 + oh / 2, -3 - Math.sin(Math.abs(a)) * 8.5, leaf, [0, -s * Math.abs(a), 0]);
        for (const q of [0.28, 0.72]) box(set.wood, 12, oh * 0.34, 1.4, mx, y0 + oh * q, -1.6 - Math.sin(Math.abs(a)) * 8.5, leaf.map(v => v * 0.75), [0, -s * Math.abs(a), 0]);
      }
    } else {
      const oh = 46, y0 = y + 34;
      frame(x, y0, 32, oh);
      box(set.plaster, 42, 4, 9, x, y0 - 2, 2, tone.map(v => v * 0.9));
      for (let g = -3; g <= 3; g++) set.metal.add(new THREE.CylinderGeometry(0.55, 0.55, oh, 5), { matrix: local(x + g * 4, y0 + oh / 2, -3), color: 0.3 });
      for (const s of [-1, 1]) {
        if (r() < 0.14) continue;
        const a = 0.35 + r() * 1.1;
        box(set.wood, 15, oh, 1.6, x + s * (16 + Math.cos(a) * 7.5), y0 + oh / 2, 1 + Math.sin(a) * 7.5, leaf, [0, -s * a, r() < 0.15 ? 0.06 : 0]);
        for (let q = 0; q < 9; q++) box(set.wood, 12.4, 2.6, 1, x + s * (16 + Math.cos(a) * 7.5), y0 + 5 + q * 4.5, 2 + Math.sin(a) * 7.5, leaf.map(v => v * 0.8), [0.5, -s * a, 0]);
      }
      if (r() < 0.3) cloth.add(point(x - 15, y0 + 10, 4), way(30, 0, 0), way(0, -24 - r() * 12, 0), { color: [0.5 + r() * 0.2, 0.3 + r() * 0.25, 0.16 + r() * 0.2], amount: 0.6, nx: 12, ny: 10 });
    }
  }
  set.plaster.add(new THREE.ExtrudeGeometry(shape, { depth: 9, bevelEnabled: false }), { matrix: local(0, 0, -9), color: tone });
  box(set.plaster, 9, h, d, -w / 2 + 4.5, h / 2, -d / 2 - 9, tone.map(v => v * 0.9));
  box(set.plaster, 9, h, d, w / 2 - 4.5, h / 2, -d / 2 - 9, tone.map(v => v * 0.9));
  box(set.dark, w - 12, h - 4, 2, 0, h / 2 - 3, -42, [0.018, 0.013, 0.01]);
  for (let f = 1; f <= floors; f++) box(set.plaster, w + 5, 5, 6, 0, f * storey + (f === floors ? 6 : -4), 2, tone.map(v => v * 0.95));
  for (let f = 0; f <= floors; f++) box(set.dark, w - 14, 2, 36, 0, f * storey + 1, -26, [0.05, 0.035, 0.025]);
  // A drain pipe and stains under it.
  set.metal.add(new THREE.CylinderGeometry(2, 2, h, 8), { matrix: local(w / 2 - 9, h / 2, 2.6), color: 0.5 });

  const roofY = h;
  if (roof === 'flat') {
    box(set.plaster, w + 4, 16, 6, 0, roofY + 6, -2, tone.map(v => v * 0.92));
    box(set.plaster, w, 3, d, 0, roofY, -d / 2, 0.6);
  } else {
    const b = roof === 'tin' ? set.tin : set.tiles, deep = d * 0.62, a = 0.42;
    for (let i = 0, n = Math.round(w / 38); i < n; i++) {
      const g = new THREE.BoxGeometry(w / n + 2, 2.4, deep), U = g.attributes.uv, P = g.attributes.position;
      for (let q = 0; q < P.count; q++) U.setXY(q, P.getX(q) + i * 38, -P.getZ(q));
      b.add(g, { matrix: local(-w / 2 + (i + 0.5) * (w / n), roofY + deep * 0.5 * Math.sin(a) - 5 + r() * 1.4, 14 - deep * 0.5 * Math.cos(a), [a + (r() - 0.5) * 0.02, 0, (r() - 0.5) * 0.02]), keepUv: true });
    }
  }
  if (balcony) {
    const y = storey + 2, out = 36;
    box(set.wood, w - 10, 4, out, 0, y - 2, out / 2, 0.6);
    for (let i = 0, n = Math.round(w / 9); i <= n; i++) box(set.wood, 1.7, 24, 1.7, -w / 2 + 7 + (i / n) * (w - 14), y + 13, out - 2, 0.65, [0, 0, r() < 0.06 ? 0.4 : 0]);
    for (const yy of [2.5, 26]) box(set.wood, w - 10, 3, 3.4, 0, y + yy, out - 2, 0.7);
    for (let i = 0; i <= 4; i++) {
      const x = -w / 2 + 7 + (i / 4) * (w - 14);
      box(set.wood, 4.4, 92, 4.4, x, y + 46, out - 2, 0.6);
      box(set.wood, 3.6, 46, 3.6, x, y - 18, out * 0.48, 0.5, [0.85, 0, 0]);
    }
    const b = roof === 'tin' ? set.tiles : set.tin;
    for (let i = 0, n = Math.round(w / 42); i < n; i++) box(b, w / n + 1.5, 1.6, out + 14, -w / 2 + (i + 0.5) * (w / n), y + 97 + r() * 1.5, out * 0.55, 1, [0.24 + (r() - 0.5) * 0.03, 0, (r() - 0.5) * 0.04]);
  }
  if (shop) {
    const y = 97, out = 34, wide = w * 0.92;
    for (const x of [-wide / 2 + 3, 0, wide / 2 - 3]) set.wood.add(limb([[0, 0, 0, 2], [0.8, 44, 0, 1.8], [0, 86, 0, 1.6]], 7, 0.3), { matrix: local(x, 0, out), keepUv: true, color: 0.7 });
    if (awning === 'tin') for (let i = 0, n = Math.round(wide / 40); i < n; i++) box(set.tin, wide / n + 2, 1.3, out + 9, -wide / 2 + (i + 0.5) * (wide / n), y - 5 + r() * 1.5, out / 2 + 1, 1, [0.27 + (r() - 0.5) * 0.04, 0, (r() - 0.5) * 0.05]);
    else for (let i = 0; i < 3; i++) cloth.add(point(-wide / 2 + (i * wide) / 3, y, 2), way(wide / 3, 0, 0), way(0, -12, out + 5), { color: [[0.5, 0.3, 0.14], [0.6, 0.54, 0.4], [0.24, 0.33, 0.3]][i], amount: 0.5, droop: 0.02 });
  }
}

/** A hand cart, pots, baskets, crates and rubbish along the houses. */
function things(kit, set, cloth) {
  const r = kit.random, { wood, clay, metal } = set;
  const pot = (x, z, s, c) => clay.add(lathe([[0.01, 0], [4, 0], [7.4, 4], [8.6, 8.6], [7.2, 13], [4.2, 15.4], [3.9, 16.6], [5.4, 18], [4.8, 18], [3.3, 16.4], [3.2, 12]], 24), { at: [x, 0, z], size: s, color: c });
  const basket = (x, y, z, s, fill) => {
    clay.add(lathe([[0.01, 0], [7, 0], [8.4, 3], [9.4, 7], [10.3, 8.4], [9.8, 9], [9, 7.6], [0.01, 6.6]], 24), { at: [x, y, z], size: s, color: [0.44, 0.3, 0.15] });
    for (let i = 0; i < 22; i++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * 7.4;
      clay.add(new THREE.SphereGeometry(2, 8, 6), { at: [x + Math.cos(a) * d * s, y + (8.4 + (1 - d / 7.4) * 3) * s, z + Math.sin(a) * d * s], size: s * (0.8 + r() * 0.4), color: fill.map(v => v * (0.7 + r() * 0.5)) });
    }
  };
  const terracotta = () => [0.5 + r() * 0.1, 0.22 + r() * 0.05, 0.1];
  for (const [x, z, s] of [[-128, -118, 1.5], [-146, -106, 1.1], [-112, -104, 0.9], [-330, -112, 1.6], [-352, -104, 1.1], [118, -122, 1.3], [352, -112, 1.5], [330, -104, 1]]) pot(MID + x, z, s, terracotta());
  for (const [x, z, s, c] of [[-206, -104, 1.15, [0.55, 0.3, 0.06]], [-232, -100, 1.05, [0.3, 0.36, 0.1]], [-258, -103, 1.15, [0.5, 0.1, 0.05]], [196, -108, 1.15, [0.5, 0.38, 0.14]], [224, -104, 1.05, [0.42, 0.1, 0.12]], [252, -107, 1.1, [0.26, 0.33, 0.1]]]) {
    wood.block(22, 9, 20, { at: [MID + x, 4.5, z], color: 0.8, edge: 0.4 });
    basket(MID + x, 9, z, s, c);
  }
  const crate = (x, y, z, s, turn) => {
    const M = new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z), part = (w, h, d, px, py, pz) => wood.add(new THREE.BoxGeometry(w, h, d), { matrix: M.clone().multiply(new THREE.Matrix4().makeTranslation(px, py, pz)), color: 0.75 + r() * 0.4 });
    for (let i = 0; i < 4; i++) for (const q of [-1, 1]) {
      part(s, s * 0.2, 1.2, 0, (i + 0.5) * s * 0.25, (q * s) / 2);
      part(1.2, s * 0.2, s, (q * s) / 2, (i + 0.5) * s * 0.25, 0);
    }
    for (const a of [-1, 1]) for (const q of [-1, 1]) part(2, s, 2, a * s * 0.46, s / 2, q * s * 0.46);
    part(s, 1, s, 0, s * 0.96, 0);
  };
  crate(MID + 292, 0, -112, 24, 0.2);
  crate(MID + 290, 24, -113, 20, -0.2);
  crate(MID + 314, 0, -102, 18, 0.5);
  crate(MID - 300, 0, -108, 22, -0.3);

  // The cart.
  const cx = MID + 88, cz = -176, tilt = 0.13;
  for (const s of [-1, 1]) wheel(wood, new THREE.Matrix4().makeRotationY(0.12).setPosition(cx, 21, cz + s * 21), 20, { color: 0.85 });
  for (let i = 0; i < 6; i++) wood.block(78, 2.4, 6, { at: [cx - 2, 31, cz - 15 + i * 6.2], turn: [0, 0.12, tilt], color: 0.9 + r() * 0.3, edge: 0.3 });
  for (const s of [-1, 1]) wood.add(limb([[cx - 84, 18, cz + s * 13 + 8, 1.7], [cx, 29, cz + s * 15, 2], [cx + 38, 35, cz + s * 16 - 4, 1.9]], 8), { keepUv: true });
  for (const [x, y, z, s] of [[8, 43, -4, 11], [26, 46, 4, 10], [17, 58, 0, 9.5]]) clay.add(rockGeometry(r, 4, 0.25), { at: [cx + x, y, cz + z], size: [s * 1.25, s * 0.85, s], turn: [0, r() * 3, 0.1], color: [0.45, 0.35, 0.22] });

  // A bicycle leans on the wall at the left.
  const by = MID - 402, bz = -116;
  for (const dx of [-24, 24]) {
    metal.add(new THREE.TorusGeometry(15, 0.9, 6, 36), { at: [by + dx, 16, bz], turn: [-0.16, 0, 0], color: 0.15 });
    for (let i = 0; i < 9; i++) metal.add(new THREE.CylinderGeometry(0.14, 0.14, 29, 3), { at: [by + dx, 16, bz], turn: [-0.16, 0, i * 0.349], color: 0.6 });
  }
  for (const pts of [[[-24, 16], [-8, 17], [-12, 42], [-24, 16]], [[-8, 17], [16, 40], [-11, 38]], [[24, 16], [15, 48], [9, 51]], [[-13, 45], [-7, 45.5]]]) metal.add(limb(pts.map(([x, y]) => [by + x, y, bz - (y - 16) * 0.16, 0.9]), 6), { color: 0.3 });

  for (let i = 0; i < 2; i++) cloth.add([MID - 118 + i * 480, 30, -128], [34, 0, 0], [3, -6, 20], { color: [0.4, 0.3, 0.18], amount: 0.4 });
  const stones = kit.builder();
  rubble(stones, 130, q => [MID + (q() - 0.5) * 1180, FRONT + 8 + Math.pow(q(), 2) * 70], { small: 0.6, large: 5 });
  rubble(stones, 60, q => [MID + (q() < 0.5 ? -1 : 1) * (78 + q() * 22), FRONT - 30 - q() * 700], { small: 0.8, large: 6 });
  kit.add(stones.mesh(kit.surface('stone', { color: 0xa08a72 })));
}

function people(kit) {
  const r = kit.random, skins = [[0.25, 0.13, 0.075], [0.19, 0.095, 0.055], [0.3, 0.165, 0.095]], cloth = kit.surface('weave', { color: 0xa09888, normal: 0.3 });
  const looks = [
    { shirt: [0.5, 0.46, 0.36], lower: [0.2, 0.16, 0.12], arms: [0.3, -0.3], step: 0.5 },
    { shirt: [0.46, 0.16, 0.1], lower: [0.3, 0.1, 0.08], skirt: true, arms: [0.1, 0.85], step: 0.2 },
    { shirt: [0.25, 0.33, 0.38], lower: [0.38, 0.33, 0.25], arms: [-0.2, 0.15], step: -0.4 },
    { shirt: [0.56, 0.4, 0.16], lower: [0.44, 0.28, 0.12], skirt: true, arms: [0.25, 0.2], step: 0.1 },
    { shirt: [0.55, 0.5, 0.42], lower: [0.55, 0.5, 0.42], sari: true, child: false, arms: [0.3, 0.35], step: 0.1 },
    { shirt: [0.42, 0.18, 0.2], lower: [0.42, 0.18, 0.2], sari: true, child: false, arms: [0.5, 0.1], step: 0.2 },
    { shirt: [0.52, 0.48, 0.4], lower: [0.56, 0.52, 0.46], skirt: true, child: false, arms: [0.1, -0.1], step: 0.3 },
  ].map((o, i) => person({ ...o, skin: skins[i % 3] }).geometry(1.25));
  const places = looks.map(() => []);
  // Children stay near the houses in front; the street behind is fuller.
  const put = (n, x, z, size, turn) => places[n].push({ at: [MID + x, 0, z], size, turn });
  put(0, -64, -236, 0.62, 0.3);
  put(1, -48, -246, 0.56, -0.4);
  put(2, -76, -262, 0.66, 1);
  put(3, 62, -262, 0.58, -0.6);
  put(0, 40, -282, 0.64, -0.2);
  put(1, -298, -122, 0.58, 0.5);
  put(2, 158, -126, 0.6, -0.3);
  put(3, 172, -130, 0.5, -0.8);
  put(4, -82, -282, 0.94, 0.9);
  put(5, 78, -330, 0.93, -1.1);
  put(6, -268, -126, 0.95, 0.4);
  for (let i = 0; i < 17; i++) {
    const s = r() < 0.5 ? -1 : 1, n = Math.floor(r() * 7);
    put(n, s * (18 + r() * 68), -430 - r() * 620, n < 4 ? 0.5 + r() * 0.2 : 0.9 + r() * 0.1, r() * 6.28);
  }
  looks.forEach((g, i) => stand(kit, g, cloth, places[i]));
}
