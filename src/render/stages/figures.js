// People, angels and animals in the distance.
import * as THREE from 'three';
import { mix } from './random.js';
import { ball, chain, Figure, rod } from './sculpt.js';

const shade = (c, k) => c.map(v => v * k);

/** A standing person, 100 units tall, facing z. Legs and arms move with the options, so that no two look alike. */
export function person({ skin = [0.25, 0.13, 0.075], shirt = [0.5, 0.45, 0.36], lower = [0.3, 0.25, 0.2], hair = [0.02, 0.015, 0.012], skirt = false, sari = false, step = 0.3, arms = [0.2, -0.2], child = true } = {}) {
  const f = new Figure(), head = child ? 1.22 : 1;
  for (const s of [-1, 1]) {
    const k = s * step * 12;
    f.add(chain([[s * 5, 50, 0, 6.2], [s * 5.4, 27, k * 0.6, 4.3], [s * 5.6, 5, k, 2.9]]), skin, 1.4);
    f.add(rod([s * 5.6, 2.6, k - 1.5], [s * 6.4, 1.8, k + 7], 2.5, 1.8), skin, 1);
    if (!skirt && !sari) f.add(rod([s * 4.9, 52, 0], [s * 5.4, 31, k * 0.5], 7.6, 6.8, { folds: 5, cut: 0.08 }), lower, 1);
    const a = arms[s < 0 ? 0 : 1], elbow = [s * (13.5 + Math.abs(a) * 4), 63 + Math.max(0, a) * 6, a * 9], hand = [s * (13 - Math.abs(a) * 5), 47 + Math.max(0, a) * 34, 4 + Math.abs(a) * 15];
    f.add(chain([[s * 10.6, 79, 0, 4], [...elbow, 3], [...hand, 2.1]]), skin, 0.8);
    f.add(ball(hand, [2.6, 3.3, 2.2]), skin, 1);
    f.add(rod([s * 9.5, 79.5, 0], elbow.map((v, i) => mix([s * 9.5, 79.5, 0][i], v, 0.62)), 5.2, 5.4), shirt, 1.6);
  }
  f.add(rod([0, 54, 0], [0, 77, 0], 10, 9.4, { deep: 0.72, folds: 9, cut: 0.06 }), shirt, 2);
  f.add(rod([-6, 79, 0], [6, 79, 0], 5.4, 5.4), shirt, 2);
  if (skirt || sari) f.add(rod([0, 54, 0], [0, sari ? 8 : 30, 0], 10, sari ? 13 : 15, { deep: 0.85, folds: 12, cut: 0.14 }), lower, 1.5);
  if (sari) f.add(rod([-9, 82, -2], [8, 54, 7], 5, 6, { deep: 0.5 }), shade(shirt, 1.1), 2).add(ball([0, 93.6, -1.6], [6.9, 8.6, 7.2]), shade(shirt, 1.1), 1);
  f.add(rod([0, 82, 0], [0, 88, 0.6], 3.3, 3.1), skin, 1);
  f.add(ball([0, 93.5, 1], [5.6 * head, 7.1 * head, 6.4 * head]), skin, 0.8).add(ball([0, 92.4, 1 + 6.6 * head], [1.2, 1.7, 1.5]), skin, 0.8);
  for (const s of [-1, 1]) f.add(ball([s * 2.3 * head, 94.6, 1 + 5.5 * head], [1.2, 0.8, 0.9]), [0.03, 0.02, 0.02], 0.2).add(ball([s * 5.8 * head, 93, 0.6], [0.9, 1.9, 1.3]), skin, 0.4);
  if (!sari) f.add(ball([0, 96, -0.9], [5.9 * head, 6.5 * head, 6.2 * head]), hair, 0.3);
  return f;
}

/** A sitting wolf that looks along x. About 75 units tall. */
export function wolf() {
  const f = new Figure(), back = [0.085, 0.082, 0.08], side = [0.17, 0.158, 0.145], pale = [0.34, 0.31, 0.27], dark = [0.03, 0.028, 0.028];
  f.add(rod([-14, 17, 0], [5, 36, 0], 15, 13.5, { deep: 0.82 }), side, 4).add(rod([-17, 23, 0], [4, 46, 0], 9, 9.5, { deep: 0.8 }), back, 6);
  f.add(rod([5, 36, 0], [13, 55, 0], 12, 9.5), side, 5).add(rod([12, 34, 0], [16, 50, 0], 8, 7.5, { folds: 7, cut: 0.14 }), pale, 4).add(rod([2, 46, 0], [9, 61, 0], 8, 8), back, 5);
  for (const s of [-1, 1]) {
    f.add(chain([[10, 32, s * 6, 6.2], [12.5, 17, s * 6.5, 3.8], [13, 5, s * 6.5, 2.9]]), side, 2.5).add(rod([13, 2.8, s * 6.5], [18, 2.2, s * 6.8], 3.3, 2.7), pale, 1.4);
    f.add(ball([-10, 14, s * 9], [14, 12.5, 7]), side, 3).add(rod([-4, 7, s * 11], [-9, 3.6, s * 11], 4, 3.4), side, 2).add(rod([-9, 3, s * 11], [6, 2.4, s * 11.4], 3.2, 2.7), pale, 1.4);
    f.add(rod([12.5, 71, s * 4.6], [11.5, 80, s * 5.8], 2.9, 0.5, { deep: 0.6 }), back, 1).add(rod([14, 62, s * 5], [9, 56, s * 8], 4, 2), pale, 3);
    f.add(ball([19.8, 67.2, s * 3.1], [1.1, 0.8, 0.75]), [0.5, 0.28, 0.04], 0.2).add(ball([20.5, 67.2, s * 3.3], 0.45), dark, 0.1);
  }
  f.add(ball([14.5, 66, 0], [7.6, 7, 6.6]), side, 2).add(ball([13, 69.5, 0], [6.5, 4.5, 5.5]), back, 2);
  f.add(rod([19, 64.4, 0], [28, 62, 0], 4, 2.5), side, 2).add(rod([18, 61.6, 0], [26.5, 59.8, 0], 2.9, 1.8), pale, 0.8).add(ball([30, 62.8, 0], [1.5, 1.3, 1.5]), dark, 0.3);
  f.add(chain([[-22, 12, 4, 4.5], [-34, 6, 10, 6], [-40, 5, 22, 5.5], [-38, 5, 32, 2]]), back, 3);
  return f;
}

/** A deer that looks along x, 95 units to the top of its back. down lowers its head to graze, antlers gives it antlers. */
export function deer({ antlers = true, down = false } = {}) {
  const f = new Figure(), coat = [0.26, 0.14, 0.062], back = [0.25, 0.133, 0.059], pale = [0.36, 0.24, 0.14], dark = [0.03, 0.02, 0.018];
  f.add(rod([-26, 68, 0], [22, 67, 0], 14.5, 15.5, { deep: 0.8 }), coat, 5).add(rod([-27, 77, 0], [20, 77, 0], 7, 7.5, { deep: 0.9 }), back, 6).add(rod([-14, 58, 0], [12, 57, 0], 8, 8.5), pale, 6);
  f.add(ball([-27, 69, 0], [13, 15, 11]), coat, 4).add(ball([-39, 72, 0], [3.5, 7, 4]), pale, 2);
  for (const s of [-1, 1]) {
    f.add(chain([[20, 58, s * 7, 7.5], [22, 37, s * 7, 3.5], [20.5, 19, s * 7, 2.1], [22, 5, s * 7, 1.9]]), coat, 3).add(rod([22, 3.5, s * 7], [24, 1.5, s * 7], 2.5, 2.3), dark, 0.6);
    f.add(chain([[-27, 62, s * 7, 10], [-23, 42, s * 8, 5], [-32, 27, s * 8, 2.6], [-29, 5, s * 8, 2]]), coat, 3).add(rod([-29, 3.5, s * 8], [-27, 1.5, s * 8], 2.5, 2.3), dark, 0.6);
  }
  const H = down ? [58, 34] : [46, 118], n = down ? [[24, 72, 0, 11], [40, 56, 0, 7.5], [54, 38, 0, 5.5]] : [[22, 74, 0, 11.5], [32, 93, 0, 8], [40, 113, 0, 6]];
  f.add(chain(n), coat, 4);
  const at = (dx, dy, z) => (down ? [H[0] + dx * 0.55 + dy * 0.6, H[1] - dx * 0.85 + dy * 0.5, z] : [H[0] + dx, H[1] + dy - dx * 0.25, z]);
  f.add(rod(at(-3, 2, 0), at(7, 0.5, 0), 6, 4.6), coat, 2).add(rod(at(7, 0, 0), at(19, -1.5, 0), 4, 2.8), coat, 1.5).add(ball(at(21, -1, 0), [2, 1.8, 2]), dark, 0.5).add(rod(at(4, -4, 0), at(16, -4, 0), 2.4, 1.8), pale, 1);
  for (const s of [-1, 1]) {
    f.add(ball(at(5, 2.6, s * 4.4), 1.3), dark, 0.2).add(rod(at(-4, 6, s * 5), at(-7, 11, s * 14), 2.6, 1, { deep: 0.9 }), coat, 1);
    if (!antlers) continue;
    const q = (dx, dy, z, r) => [...at(dx, dy, z), r], horn = [0.42, 0.33, 0.22];
    f.add(chain([q(-1, 6, s * 3, 1.7), q(-7, 20, s * 11, 1.4), q(-7, 36, s * 17, 1.2), q(1, 50, s * 16, 0.6)]), horn, 0.4);
    f.add(chain([q(-2, 9, s * 4, 1.1), q(8, 18, s * 7, 0.5)]), horn, 0.5).add(chain([q(-7, 24, s * 13, 1.1), q(6, 32, s * 15, 0.5)]), horn, 0.5).add(chain([q(-7, 36, s * 17, 1), q(-12, 50, s * 20, 0.5)]), horn, 0.5);
  }
  return f;
}

/** An angel in the air, 100 units tall, with open wings. */
export function angel({ lift = 0.5, reach = 1 } = {}) {
  const f = new Figure(), robe = [0.85, 0.8, 0.7], skin = [0.8, 0.56, 0.42], feather = [0.92, 0.9, 0.86];
  f.add(rod([0, 72, 0], [0, 44, -2], 9, 9.5, { deep: 0.75, folds: 9 }), robe, 2).add(chain([[0, 46, -2, 10], [-4, 20, -8, 11], [-13, -4, -18, 5]]).map(s => s), robe, 4).add(chain([[2, 40, 0, 7], [5, 14, -8, 6], [1, -10, -20, 2]]), robe, 3);
  f.add(rod([-8, 74, 0], [8, 74, 0], 4.4, 4.4), robe, 2).add(rod([0, 78, 0], [0, 84, 1], 2.8, 2.6), skin, 1).add(ball([0, 89, 1.4], [4.7, 6, 5.3]), skin, 0.6).add(ball([0, 91, -0.8], [5.4, 6, 5.4]), [0.55, 0.36, 0.14], 0.4).add(rod([0, 90, -3], [-2, 78, -6], 4, 1.6), [0.55, 0.36, 0.14], 1);
  for (const s of [-1, 1]) {
    f.add(chain([[s * 9, 74, 0, 3.6], [s * (17 * reach), 66 + 8 * lift, 6, 3], [s * (21 * reach), 74 + 16 * lift, 14, 1.8]]), robe, 1).add(ball([s * 21.5 * reach, 76 + 17 * lift, 15], [1.8, 2.6, 1.6]), skin, 0.5);
    // The arm of the wing, then long feathers that fan out, and short ones over them.
    const arm = t => [s * (4 + 36 * t), 72 + 40 * Math.sin(t * 2.3) * (0.6 + lift * 0.6), -7 - 8 * t];
    f.add(chain([0, 0.25, 0.5, 0.75, 1].map(t => [...arm(t), 3.4 - 1.6 * t])), feather, 1.2);
    for (let i = 0; i < 15; i++) {
      const t = i / 14, p = arm(t), a = mix(-1.75, 0.35 + lift * 0.3, t), l = mix(24, 62, Math.sin(t * 1.9));
      f.add(rod(p, [p[0] + s * Math.cos(a) * l, p[1] + Math.sin(a) * l, p[2] - 6], 2.8, 2.5, { deep: 0.62 }), shade(feather, 0.9 + 0.15 * (i % 2)), 0.3);
      f.add(rod(p, [p[0] + s * Math.cos(a - 0.1) * l * 0.5, p[1] + Math.sin(a - 0.1) * l * 0.5, p[2] - 1], 2.9, 2.4, { deep: 0.6 }), feather, 0.3);
    }
  }
  return f;
}

/** The figure of a crucifix, 74 units tall, arms spread, for a cross behind it at z = 0. */
export function corpus() {
  const f = new Figure(), skin = [0.58, 0.42, 0.29], cloth = [0.66, 0.6, 0.5], hair = [0.08, 0.045, 0.025];
  f.add(rod([0, 39, 4], [0, 53, 5], 4.6, 6.9, { deep: 0.64 }), skin, 2).add(ball([0, 37.5, 4.4], [5.2, 4, 3.6]), skin, 2).cut(rod([0, 40, 9], [0, 56, 10.3], 0.5), 1.2).cut(ball([0, 43.5, 9.6], [3.2, 2.6, 1.7]), 1.6);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) f.cut(rod([s * 2.2, 49.4 - i * 1.9, 9.2 - i * 0.2], [s * 6.2, 47.6 - i * 1.9, 6.6], 0.3), 0.7);
  for (const s of [-1, 1]) {
    f.add(ball([s * 3.2, 53, 7.3], [3.6, 2.8, 1.8]), skin, 1.6).add(chain([[s * 6.6, 56, 4.4, 2.7], [s * 18, 60.5, 3.4, 2], [s * 31, 66.5, 2.2, 1.4]]), skin, 1.5).add(ball([s * 33, 67.4, 2.4], [2.4, 1.5, 1]), skin, 0.7).add(ball([s * 32.4, 67.2, 3.4], 0.55), [0.05, 0.05, 0.05], 0.1);
    f.add(chain([[s * 3, 34, 4.4, 3.9], [s * 2.6 + 1.6, 20, 7.4, 2.8], [s * 1.2, 6, 3.6, 1.7]]), skin, 1.2).add(rod([s * 1.1, 5, 3.8], [s * 0.8, -0.5, 5.6], 1.6, 1.2), skin, 0.8);
  }
  f.add(rod([-3, 36.4, 4.6], [3, 37.6, 4.6], 4.4, 4.3, { deep: 0.9 }), cloth, 0.5).add(rod([5.6, 38, 6], [6.8, 25, 6], 2, 1.3, { folds: 4, cut: 0.2 }), cloth, 0.8).add(rod([0, 33, 5.4], [0.6, 29, 6], 3.6, 2.4, { folds: 5, cut: 0.15 }), cloth, 1.2);
  f.add(rod([0.5, 57, 4.8], [1.4, 61, 6], 2.1, 2), skin, 1).add(ball([2.4, 64.4, 7.6], [2.7, 3.6, 3.1]), skin, 0.5).add(ball([2.2, 66, 6.2], [3.1, 3.4, 3.2]), hair, 0.3).add(rod([4.4, 64, 6.4], [5, 57, 7], 1.2, 0.7), hair, 0.5).add(rod([-0.2, 64, 5.6], [-0.8, 57.5, 6], 1.2, 0.7), hair, 0.5).add(rod([2.8, 61.6, 9.6], [2.9, 59.6, 9.6], 1.5, 0.6), hair, 0.5);
  return f;
}

/** A flock of birds that circle and flap. Each is { at, size, round, speed }. */
export function birds(kit, list, { color = [0.1, 0.09, 0.09], under = [0.35, 0.33, 0.3] } = {}) {
  const position = [], flap = [], tint = [], tri = (pts, f, c) => pts.forEach((p, i) => (position.push(...p), flap.push(f[i]), tint.push(...c)));
  const ring = (x, r) => [0, 1, 2, 3, 4, 5].map(i => [x, Math.sin(i * 1.047) * r, Math.cos(i * 1.047) * r]), body = [[-5, 0.05], [-3, 0.8], [0, 1.35], [3, 1.1], [4.6, 1], [5.6, 0.5], [7, 0.03]].map(p => ring(...p));
  for (let k = 0; k + 1 < body.length; k++) for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6, c = i > 2 ? under : color;
    tri([body[k][i], body[k + 1][i], body[k][j]], [0, 0, 0], c);
    tri([body[k][j], body[k + 1][i], body[k + 1][j]], [0, 0, 0], c);
  }
  tri([[-4, 0.3, 0], [-9, 0.3, 2.4], [-9, 0.3, -2.4]], [0, 0, 0], color);
  for (const s of [-1, 1]) {
    tri([[3, 0.6, s * 0.8], [-1.6, 0.5, s * 0.8], [3.6, 0.6, s * 6]], [0, 0, s], color);
    tri([[3.6, 0.6, s * 6], [-1.6, 0.5, s * 0.8], [-1.9, 0.5, s * 6.4]], [s, 0, s], color);
    tri([[3.6, 0.6, s * 6], [-1.9, 0.5, s * 6.4], [-0.8, 0.5, s * 14]], [s, s, s * 2.1], color.map(v => v * 0.7));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  g.setAttribute('flap', new THREE.Float32BufferAttribute(flap, 1));
  g.computeVertexNormals();
  const way = new Float32Array(list.flatMap(b => [b.round, b.speed, kit.random() * 9, 7 + kit.random() * 3]));
  g.setAttribute('way', new THREE.InstancedBufferAttribute(way, 4));
  const mesh = new THREE.InstancedMesh(g, kit.surface(null, {
    side: THREE.DoubleSide, vary: 0, rough: 0.8, head: 'attribute float flap; attribute vec4 way;',
    vertex: `{ float beat = sin(time * way.w + way.z) * (.55 + .45 * sin(time * .7 + way.z * 3.)); transformed.y += abs(flap) * 3.4 * beat; float th = time * way.y + way.z; vec3 o = vec3(cos(th), .18 * sin(th * 1.7), .45 * sin(th)) * way.x; vec2 d = normalize(vec2(-sin(th), .45 * cos(th)) * sign(way.y)); transformed = vec3(transformed.x * d.x - transformed.z * d.y, transformed.y, transformed.x * d.y + transformed.z * d.x) + o / length(instanceMatrix[0].xyz); }`,
  }), list.length), m = new THREE.Matrix4();
  list.forEach((b, i) => mesh.setMatrixAt(i, m.makeScale(b.size, b.size, b.size).setPosition(...b.at)));
  mesh.frustumCulled = false;
  return kit.add(mesh);
}

/** Puts a figure's mesh into the scene, or many copies of it. places are { at, turn, size }. */
export function stand(kit, geometry, material, places, cast = true) {
  const mesh = new THREE.InstancedMesh(geometry, material, places.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  if (!geometry.attributes.uv) {
    const P = geometry.attributes.position, uv = new Float32Array(P.count * 2);
    for (let i = 0; i < P.count; i++) uv.set([P.getX(i) + P.getZ(i) * 0.7, P.getY(i)], i * 2);
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  places.forEach((p, i) => mesh.setMatrixAt(i, m.compose(new THREE.Vector3(...p.at), q.setFromEuler(e.set(0, p.turn ?? 0, 0)), new THREE.Vector3().setScalar(p.size ?? 1))));
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return kit.add(mesh);
}
