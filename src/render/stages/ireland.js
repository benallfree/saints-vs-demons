// Green hills above the sea in Ireland: an old stone cross, graves, dry stone walls, castles far away and a cloudy sky.
import * as THREE from 'three';
import { birds } from './figures.js';
import { arch, lathe, limb, rockGeometry, terrain, tint, wall } from './geometry.js';
import { MID } from './kit.js';
import { grass } from './plants.js';
import { floor, rubble } from './props.js';
import { fractal, mix, smooth } from './random.js';

const SEA = -70;

/** How far inland a place is, from 0 in the sea to 1. The coast runs away to the left, with two headlands on the right. */
function inland(x, z) {
  const dx = x - MID, wave = 130 * (fractal(x * 0.006, z * 0.006, 2, 4) - 0.5);
  const main = smooth(-560, -500, z + wave + Math.max(0, -dx - 40) * 1.5 + 20), head = smooth(1, 0.84, Math.hypot((dx - 620) / 420, (z + 1180) / 170) + wave * 0.002), far = smooth(1, 0.86, Math.hypot((dx - 180) / 330, (z + 1780) / 120) + wave * 0.002);
  return Math.max(main, head, far);
}

function height(x, z) {
  const dx = x - MID, back = smooth(-46, -210, z), in_ = inland(x, z);
  let h = back * (13 * (fractal(x * 0.014, z * 0.014, 0, 4) - 0.4)) - 1.2 + 3.2 * (fractal(x * 0.03, z * 0.05, 4, 3) - 0.42) * smooth(-34, -70, z) + 1.4 * smooth(-50, -74, z);
  h += 185 * smooth(40, 900, -dx) * smooth(-240, -1100, z) * (0.55 + 0.8 * fractal(x * 0.0035, z * 0.0035, 1, 4)) + 130 * smooth(470, 950, Math.abs(dx)) * smooth(260, -200, z) * (0.5 + fractal(x * 0.005, z * 0.005, 8));
  if (z < -900 && dx > -60) h += 60 * smooth(-200, 500, dx) + 24 * fractal(x * 0.012, z * 0.012);
  return z > -30 ? -1.5 + h * smooth(430, 700, Math.abs(dx)) : mix(SEA - 30, h, in_);
}

export function build(kit) {
  const r = kit.random;
  kit.sky({
    zenith: 0x5c7f9f, middle: 0x93aec0, horizon: 0xdfe3dc, ground: 0x66735c, sun: [-420, 260, -900], sunColor: 0xfff0d0, glow: 0.45, lift: 2.6, seed: 12,
    clouds: [{ base: 1, top: 2.2, cover: 0.58, size: 1.6, light: 0xeae8e2, dark: 0x66727f, thick: 7 }], environmentIntensity: 0.7,
  });
  kit.haze({ color: 0xb9c6c9, sun: 0xefe6cf, toward: [-0.42, 0.2, -0.9], start: 380, thick: 0.00052, mist: 0.0002, low: 50 });
  kit.hemisphere(0xc8d8e8, 0x4c5634, 1.0);
  kit.key(0xfff0d8, 2.5, [-230, 280, 200]);
  kit.rim(0xfff2d4, 2.5, [-130, 210, -250]);

  const land = tint(terrain({ x0: -1700, x1: 2340, z0: -2000, z1: 620, nx: 300, nz: 240, height }), () => 1);
  const g = new THREE.Mesh(land, kit.surface('turf', {
    color: 0x8f9a78, detail: `{ vec3 up = (vec4(normalize(vNormal), 0.) * viewMatrix).xyz; float steep = smoothstep(.8, .55, abs(up.y) + .12 * (sn(vAt.xz * .05) - .5)); float bands = sn(vec2(vAt.y * .22, (vAt.x + vAt.z) * .012));
      diffuseColor.rgb *= mix(vec3(.72, .8, .6), vec3(1.16, 1.06, .74), sn(vAt.xz * .009)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.15, .135, .115) * (.25 + .8 * bands + .7 * sn(vec2((vAt.x - vAt.z) * .05, vAt.y * .03))), steep); }`,
  }));
  g.receiveShadow = true;
  kit.add(g);
  // Old paving shows through the turf where the fight is. Grass grows in its gaps.
  floor(kit, 'paving', [-420, 1060, -74, 560], { color: 0x848278, detail: '{ float l = dot(diffuseColor.rgb, vec3(.33)), moss = smoothstep(.15, .05, l) * .9 + smoothstep(.6, .8, sn(vAt.xz * .03) * .6 + sn(vAt.xz * .13) * .4) * .8; diffuseColor.rgb = mix(vec3(l) * vec3(1.02, 1., .93), vec3(.075, .115, .03) * (.6 + .9 * sn(vAt.xz * .7)), min(moss, .92)); }' });
  sea(kit);

  const stone = kit.builder((x, y) => mix(0.6, 1, smooth(0, 22, y))), rock = kit.builder();
  cross(stone, MID + 150, -112, 1, 0.05);
  graves(stone, r);
  // Dry stone walls: rough flat stones in courses.
  for (const [x0, z0, x1, z1] of [[-520, -176, -92, -190], [-92, -190, -140, -420], [236, -200, 560, -176], [-760, -520, -240, -470], [-560, -60, -520, -176], [590, -40, 560, -176]]) {
    const long = Math.hypot(x1 - x0, z1 - z0), a = -Math.atan2(z1 - z0, x1 - x0), big = z0 < -400 ? 2 : 1;
    for (let c = 0; c < 5; c++) for (let d = r() * 8; d < long;) {
      const w = (7 + r() * 11) * big, h = 5.6 + r() * 2.2, x = MID + mix(x0, x1, d / long), z = mix(z0, z1, d / long), gap = fractal(d * 0.02 + x0, 3) > 0.66 && c > 1;
      if (!gap) stone.block(w, h, 13 - c * 1.3, { at: [x, height(x, z) + 2 + c * 5.9, z + (r() - 0.5) * 2], turn: [(r() - 0.5) * 0.12, a + (r() - 0.5) * 0.14, (r() - 0.5) * 0.14], color: 0.72 + r() * 0.45, wear: 2, edge: 1.1 });
      d += w * 0.97;
    }
  }
  for (let i = 0; i < 34; i++) {
    const x = MID + (r() - 0.5) * 1300, z = -130 - r() * 330, s = 5 + r() * 16;
    rock.add(rockGeometry(r, 5), { at: [x, height(x, z), z], size: [s * 1.3, s * 0.7, s], turn: [0, r() * 6, 0] });
  }
  rubble(rock, 50, q => [MID + (q() - 0.5) * 900, -62 - q() * 70], { small: 1, large: 4 });
  castles(kit);
  kit.add(stone.mesh(kit.surface('stone', { color: 0x8a8b84, detail: '{ float moss = smoothstep(.56, .78, sn(vAt.xy * .09 + vAt.z * .05) * .6 + sn(vAt.xy * .31) * .4); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.13, .15, .06), moss * .65); }' })), rock.mesh(kit.surface('rock', { color: 0x85857e })));

  const tufts = [];
  for (let i = 0; i < 7000 && tufts.length < 3600; i++) {
    const x = MID + (r() - 0.5) * 1500, z = -58 - Math.pow(r(), 1.4) * 400, y = height(x, z);
    if (y > -1 && fractal(x * 0.014, z * 0.02) > 0.4) tufts.push([x, y - 0.5, z, 5 + r() * 11, 0.6 + r() * 0.6]);
  }
  for (let i = 0; i < 420; i++) {
    const x = MID + (r() - 0.5) * 1100, z = -50 + r() * 330;
    if (fractal(x * 0.02, z * 0.02) > 0.5) tufts.push([x, 0, z, 1.4 + r() * 2.4, 0.7]);
  }
  grass(kit, tufts, { color: [0.11, 0.19, 0.045], tip: [0.24, 0.29, 0.085], wind: 1.5 });
  const low = Array.from({ length: 9 }, (_, i) => ({ at: [MID - 700 + i * 170, 24, -640 - r() * 400], size: 300 + r() * 120, alpha: 0.22 }));
  kit.puffs(low, { light: 0xe8ecea, dark: 0xa9b4b6, flat: 0.3, sway: 30, floor: false });
  kit.beams([[-420, -330], [-300, -130], [-170, 90]].map(([p, q]) => ({ a: [MID + p, 420, -900], b: [MID + q, -40, -620], wa: 40, wb: 150 })), { color: 0xfff2d2, power: 0.13 });
  birds(kit, Array.from({ length: 10 }, (_, i) => ({ at: [MID + 20 + i * 42, 110 + r() * 90, -420 - r() * 340], size: 1.3, round: 70 + r() * 110, speed: (r() < 0.5 ? -1 : 1) * (0.2 + r() * 0.2) })), { color: [0.5, 0.52, 0.54], under: [0.8, 0.8, 0.78] });
}

function sea(kit) {
  const g = new THREE.PlaneGeometry(4400, 2100, 1, 1).rotateX(-Math.PI / 2).translate(MID, SEA, -1350), b = kit.builder();
  b.add(g);
  kit.add(b.mesh(kit.surface(null, {
    color: 0x2c5560, rough: 0.22, vary: 0.5, envMapIntensity: 1.1,
    detail: '{ vec2 q = vAt.xz * vec2(.02, .07) + vec2(time * .12, time * .3); float crest = sn(q) * .55 + sn(q * 2.7 + 4.) * .3 + sn(q * 6.1) * .15; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.6, .66, .66), smoothstep(.72, .84, crest)); }',
    after: '{ vec2 q = vAt.xz * vec2(.05, .13) + vec2(time * .2, time * .6); float h0 = sn(q) + .5 * sn(q * 2.3), hx = sn(q + vec2(.2, 0.)) + .5 * sn((q + vec2(.2, 0.)) * 2.3), hz = sn(q + vec2(0., .2)) + .5 * sn((q + vec2(0., .2)) * 2.3); normal = normalize((viewMatrix * vec4(normalize(vec3((h0 - hx) * .8, 1., (h0 - hz) * 1.1)), 0.)).xyz); }',
  }), { cast: false }));
}

/** A high cross: a tapered shaft, arms with a ring, and carved knots. 150 units tall at size 1. */
function cross(b, x, z, size, lean = 0, plain = false) {
  const M = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, -0.16, lean)).setPosition(x, 0, z).scale(new THREE.Vector3(size, size, size)), put = (g, color = 1) => b.add(g, { matrix: M, color });
  const H = 112, pts = [[-10, 16], [10, 16], [7.4, 92], [9, 103], [20, 105.5], [29, 103], [29, 121], [20, 118.5], [9, 121], [7.6, 132], [9.4, 148], [-9.4, 148], [-7.6, 132], [-9, 121], [-20, 118.5], [-29, 121], [-29, 103], [-20, 105.5], [-9, 103], [-7.4, 92]];
  put(new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), { depth: 9, bevelEnabled: true, bevelSize: 1, bevelThickness: 1, bevelSegments: 2 }).translate(0, 0, -4.5));
  const ring = new THREE.Shape();
  ring.absarc(0, 0, 25, 0, 6.2832);
  ring.holes.push(new THREE.Path().absarc(0, 0, 18.5, 0, 6.2832));
  put(new THREE.ExtrudeGeometry(ring, { depth: 5.4, bevelEnabled: true, bevelSize: 0.7, bevelThickness: 0.7, curveSegments: 48 }).translate(0, H, -2.7), 0.95);
  put(new THREE.BoxGeometry(36, 9, 27, 2, 1, 2).translate(0, 4, 0), 0.9);
  put(new THREE.CylinderGeometry(13, 17.5, 12, 4, 1).rotateY(Math.PI / 4).translate(0, 14, 0), 0.95);
  if (plain) return;
  // Two strands that cross over and under each other, on the shaft and on each arm.
  const knot = (from, to, across, wide, turns) => {
    for (const s of [0, Math.PI]) {
      const n = turns * 8, line = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n, a = t * turns * Math.PI + s, w = Math.sin(a) * wide * (1 - 0.18 * t);
        line.push([mix(from[0], to[0], t) + across[0] * w, mix(from[1], to[1], t) + across[1] * w, 5.9 + 0.5 * Math.cos(a), 0.85]);
      }
      put(limb(line, 6), 1.15);
    }
  };
  knot([0, 24], [0, 94], [1, 0], 5.6, 8);
  knot([12, H], [27, H], [0, 1], 4.6, 2);
  knot([-12, H], [-27, H], [0, 1], 4.6, 2);
  knot([0, 124], [0, 145], [1, 0], 4.8, 3);
  for (const radius of [8.6, 5.2]) put(new THREE.TorusGeometry(radius, 0.8, 7, 40).translate(0, H, 5.8), 1.15);
  put(new THREE.SphereGeometry(3, 18, 10, 0, 6.3, 0, 1.6).rotateX(Math.PI / 2).translate(0, H, 5.4), 1.1);
}

function graves(b, r) {
  cross(b, MID - 208, -150, 0.5, -0.1);
  cross(b, MID + 300, -158, 0.42, 0.12, true);
  cross(b, MID - 372, -134, 0.62, 0.06);
  for (const [x, z] of [[-150, -138], [-262, -128], [-104, -158], [226, -132], [262, -118], [366, -140], [64, -160], [-430, -150], [430, -128]]) {
    const w = 15 + r() * 7, h = 25 + r() * 17, s = new THREE.Shape();
    s.moveTo(-w / 2, -6);
    s.lineTo(w / 2, -6);
    s.lineTo(w / 2, h * 0.75);
    s.quadraticCurveTo(w / 2, h, 0, h);
    s.quadraticCurveTo(-w / 2, h, -w / 2, h * 0.75);
    b.add(new THREE.ExtrudeGeometry(s, { depth: 4, bevelEnabled: true, bevelSize: 0.8, bevelThickness: 0.6, curveSegments: 10 }), { at: [MID + x, height(MID + x, z), z], turn: [(r() - 0.6) * 0.3, (r() - 0.5) * 0.5, (r() - 0.5) * 0.28], color: 0.75 + r() * 0.35 });
  }
}

/** A ruined keep on the near cliff, a round tower, and two castles far away. */
function castles(kit) {
  const b = kit.builder(), r = kit.random, window = { ...arch(7, 24, 1.3), foot: 52, cx: 0 };
  const keep = (x, z, size, turn) => {
    const y = height(MID + x, z) - 8;
    for (const [dx, dz, a, w, k] of [[0, 52, 0, 150, 1], [75, 0, Math.PI / 2, 104, 0.8], [0, -52, 0, 150, 1.25], [-75, 0, -Math.PI / 2, 104, 0.9]]) {
      const m = new THREE.Matrix4().makeRotationY(turn).setPosition(MID + x, y, z).multiply(new THREE.Matrix4().makeScale(size, size, size)).multiply(new THREE.Matrix4().makeRotationY(a).setPosition(dx, 0, dz)), seed = r() * 50;
      wall(b, { x0: -w / 2, x1: w / 2, z: 0, depth: 12, top: q => (70 + 75 * fractal(q * 0.03 + seed, 2)) * k, ragged: 0.4, course: 9, length: 17, openings: w > 120 ? [{ ...window, widthAt: window.widthAt, cx: -34 }, { ...window, widthAt: window.widthAt, cx: 30 }] : [], place: { matrix: m } });
    }
    const round = (dx, dz, h) => b.add(lathe([[20, 0], [17, 14], [16, h], [17.6, h + 1], [17.6, h + 9], [12, h + 9], [12, h - 3], [0.01, h - 3]], 24), { at: [MID + x + dx * size, y, z + dz * size], size: [size, size, size] });
    round(-78, 54, 130);
    round(78, -54, 168);
  };
  keep(-170, -640, 0.75, 0.3);
  keep(560, -1190, 1.3, -0.4);
  keep(210, -1780, 1.2, 0.2);
  const X = MID - 400, Z = -560, Y = height(X, Z) - 4;
  b.add(lathe([[17, 0], [13, 190], [14.6, 191], [14.6, 195], [0.4, 226], [0.01, 226]], 28), { at: [X, Y, Z] });
  for (const h of [44, 90, 160]) b.block(5, 12, 4, { at: [X + 3, Y + h, Z + 15 - h * 0.02], color: 0.06, edge: 0.2 });
  kit.add(b.mesh(kit.surface('masonry', { color: 0x84837c }), { cast: false }));
}
