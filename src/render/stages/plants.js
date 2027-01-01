// Trees, leaves, ferns and grass.
import * as THREE from 'three';
import { limb } from './geometry.js';
import { clamp, mix, noise, smooth } from './random.js';
import { paint, picture } from './textures.js';

const SPRIGS = {
  // A twig with leaves on both sides. Each loop draws one leaf and keeps the nearest.
  broad: `for (int k = 0; k < 15; k++) { float t = float(k) / 14.; vec2 stem = vec2(.5 + .05 * sin(t * 5.), .04 + .8 * t); float s = k % 2 == 0 ? 1. : -1.; if (k == 14) s = .05; float a = s * (1.15 - .55 * t) + (rnd(ivec3(k, 1, 1)) - .5) * .4; vec2 d = vec2(sin(a), cos(a)), q = p - stem; float l = .2 + .09 * sin(t * 3.14) + .04 * rnd(ivec3(k, 2, 1)), u = dot(q, d) / l, v = dot(q, vec2(d.y, -d.x)) / l; float w = .34 * sin(3.14159 * pow(clamp(u, 0., 1.), .72)) * (1. + .07 * sin(u * 40.)); if (u > 0. && u < 1. && abs(v) < w) { float vein = smoothstep(.02, .0, abs(v)) + .35 * smoothstep(.12, .0, abs(fract((u - abs(v) * .8) * 7.) - .5)); c = mix(vec3(.13, .24, .045), vec3(.3, .42, .1), rnd(ivec3(k, 5, 1)) * .7 + .3 * u) * (.82 + .3 * vein) * (v > 0. ? 1.1 : .88); a_ = 1.; } } if (abs(p.x - .5 - .05 * sin((p.y - .04) / .8 * 5.)) < .008 && p.y > .0 && p.y < .84) { c = vec3(.16, .11, .05); a_ = 1.; }`,
  ivy: `for (int k = 0; k < 12; k++) { vec2 m = vec2(.17 + .66 * rnd(ivec3(k, 1, 3)), .17 + .66 * rnd(ivec3(k, 2, 3))); float turn = rnd(ivec3(k, 3, 3)) * 1.6 - .8 + 3.14, l = .12 + .07 * rnd(ivec3(k, 4, 3)); vec2 q = p - m; float a = atan(q.x, q.y) - turn, r = length(q) / l; a = mod(a + 3.14159, 6.2831853) - 3.14159; float e = .62 + .38 * pow(abs(cos(a * 2.5)), 1.5) * (1. - .12 * abs(a)); if (r < e) { float vein = smoothstep(.06, .0, abs(sin(a * 2.5)) * r) * .5; c = mix(vec3(.045, .1, .03), vec3(.13, .22, .06), rnd(ivec3(k, 5, 3))) * (.8 + .5 * vein + .25 * r); a_ = 1.; } }`,
  fern: `float y = p.y; float half_ = .46 * pow(max(0., 1. - y), .8) * smoothstep(0., .1, y); float n = 22.; float d = abs(p.x - .5); float yy = y - d * .55; float f = fract(yy * n), i = floor(yy * n); float along = d / max(half_, .001); if (d < half_ && abs(f - .5) < .44 * (1. - along * along) * (.8 + .2 * sin(d * 220.))) { c = mix(vec3(.1, .2, .04), vec3(.27, .38, .1), rnd(ivec3(int(i), p.x > .5, 3)) * .6 + .4 * along) * (.7 + .5 * abs(f - .5) * 2.); a_ = 1.; } if (d < .009 * (1.2 - y)) { c = vec3(.18, .16, .06); a_ = 1.; }`,
};

/** The picture of a sprig, with see-through gaps. */
function sprig(kit, name) {
  kit.sprigs ??= {};
  if (!kit.sprigs[name]) {
    const px = 512, data = paint(`void main() { vec2 p = gl_FragCoord.xy / size; vec3 c = vec3(.14, .22, .06); float a_ = 0.; ${SPRIGS[name]} out0 = vec4(pow(c, vec3(1. / 2.2)), a_); }`, px, px)[0];
    kit.sprigs[name] = picture(data, px, px, { wrap: THREE.ClampToEdgeWrapping });
    kit.owned.push(kit.sprigs[name]);
  }
  return kit.sprigs[name];
}

/**
 * Many sprigs in one draw. Each is { at, size, out, color, turn }; out is the direction away from the middle of the plant, which
 * gives soft light over the whole crown. shine is how much light comes through the leaves.
 */
export function leaves(kit, list, { kind = 'broad', wind = 0.02, shine = 0.5, lie = 0, cast = true, color = 0xffffff } = {}) {
  const g = new THREE.PlaneGeometry(1, 1, 2, 2).translate(0, 0.5, 0), P = g.attributes.position, r = kit.random;
  for (let i = 0; i < P.count; i++) P.setZ(i, -0.5 * P.getX(i) ** 2 - 0.22 * P.getY(i) ** 2);
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(P.count * 3).fill(1), 3));
  const out = new Float32Array(list.length * 3), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(), v = new THREE.Vector3(), s = new THREE.Vector3();
  const material = kit.surface(null, {
    color, map: sprig(kit, kind), side: THREE.DoubleSide, alphaTest: 0.45, rough: 0.75, vary: 0.4, wind: 0, envMapIntensity: 0.6,
    vertex: `vOut = normalize(normalMatrix * outward); transformed.x += sin(time * 2.1 + instanceMatrix[3].x * .05 + position.y) * position.y * ${wind.toFixed(4)}; transformed.z += sin(time * 1.6 + instanceMatrix[3].y * .07) * position.y * ${wind.toFixed(4)};`, head: 'attribute vec3 outward; varying vec3 vOut;', fragmentHead: 'varying vec3 vOut;',
    after: `normal = normalize(mix(normal, vOut, .8)); totalEmissiveRadiance += diffuseColor.rgb * vec3(.9, 1., .5) * ${(shine * 0.5).toFixed(3)};`,
  });
  const mesh = new THREE.InstancedMesh(g, material, list.length);
  list.forEach((l, i) => {
    out.set(l.out ?? [0, 1, 0], i * 3);
    if (l.turn) e.set(...l.turn);
    else e.set((r() - 0.5) * 2.4 + lie, r() * 6.28, (r() - 0.5) * 2.4);
    m.compose(v.set(...l.at), q.setFromEuler(e), s.setScalar(l.size));
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, c.setRGB(...(l.color ?? [1, 1, 1])));
  });
  g.setAttribute('outward', new THREE.InstancedBufferAttribute(out, 3));
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  if (cast) mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: sprig(kit, kind), alphaTest: 0.45, side: THREE.DoubleSide });
  return kit.add(mesh);
}

/**
 * A tree at x, z: trunk and branches go into the builder, leaf sprigs into the list. crown is how wide the branches reach,
 * from the height where the lowest ones start.
 */
export function tree(b, sprigs, x, z, { height = 420, radius = 16, from = 0.45, crown = 150, leaf = 34, count = 260, lean = 0, color = [1, 1, 1], y = -4, bare = false } = {}) {
  const r = b.random, k = r() * 90, at = t => [x + lean * t * height + 14 * (noise(t * 3 + k) - 0.5) * t * 2, y + t * height, z + 14 * (noise(t * 3, k) - 0.5) * t * 2];
  const trunk = [0, 0.02, 0.06, 0.15, 0.35, 0.6, 0.85, 1].map(t => [...at(t), radius * (t < 0.02 ? 1.9 : t < 0.05 ? 1.45 : t < 0.1 ? 1.15 : mix(1, 0.2, t))]);
  b.add(limb(trunk, 18, 0.5), { keepUv: true });
  // Roots spread over the ground.
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + r() * 0.6, l = radius * (2.2 + r() * 1.6);
    b.add(limb([[x + Math.cos(a) * radius * 0.5, y + radius * 1.1, z + Math.sin(a) * radius * 0.5, radius * 0.5], [x + Math.cos(a) * radius * 1.4, y + radius * 0.45, z + Math.sin(a) * radius * 1.4, radius * 0.4], [x + Math.cos(a + 0.2) * l, y - 1, z + Math.sin(a + 0.2) * l, radius * 0.16]], 8, 0.5), { keepUv: true });
  }
  const ends = [], grow = (p, dir, len, rad, depth) => {
    const q = p.map((v, i) => v + dir[i] * len), bend = p.map((v, i) => (v + q[i]) / 2 + (r() - 0.5) * len * 0.22);
    b.add(limb([[...p, rad], [...bend, rad * 0.75], [...q, rad * 0.48]], depth > 1 ? 9 : 5, 0.4), { keepUv: true });
    if (!depth) return ends.push(q);
    if (depth < 2) ends.push(bend);
    for (let i = 0; i < 3; i++) {
      const d = dir.map(v => v + (r() - 0.5) * 1.5);
      d[1] += 0.25;
      const l = Math.hypot(...d);
      grow(i ? bend.map((v, n) => mix(v, q[n], r())) : q, d.map(v => v / l), len * (0.55 + r() * 0.2), rad * 0.45, depth - 1);
    }
  };
  for (let i = 0; i < 9; i++) {
    const t = mix(from, 0.97, i / 8), a = i * 2.4 + k, wide = crown * (1 - 0.55 * t) * 0.62;
    const d = [Math.cos(a), 0.45 + t * 0.5, Math.sin(a)], l = Math.hypot(...d);
    grow(at(t), d.map(v => v / l), wide, radius * mix(0.42, 0.18, t), 2);
  }
  if (bare) return;
  const mid = at(mix(from, 1, 0.5));
  for (let i = 0; i < count; i++) {
    const e = ends[Math.floor(r() * ends.length)], p = e.map(v => v + (r() - 0.5) * crown * 0.3), o = p.map((v, n) => v - mid[n]);
    o[1] += crown * 0.25;
    const l = Math.hypot(...o) || 1, depth = clamp(l / crown, 0.35, 1.1), s = depth * (0.75 + r() * 0.5);
    sprigs.push({ at: p, size: leaf * (0.7 + r() * 0.7), out: o.map(v => v / l), color: [color[0] * s * (0.85 + 0.4 * r()), color[1] * s, color[2] * s] });
  }
}

/** Grass: clumps of curved blades. spots are [x, y, z, height, shade]. */
export function grass(kit, spots, { color = [0.2, 0.3, 0.07], tip = [0.5, 0.56, 0.2], wind = 1, blades = 9, thin = 1 } = {}) {
  const r = kit.random, position = [], normal = [], col = [];
  for (let i = 0; i < blades; i++) {
    const a = r() * 6.28, d = r() * 0.34, h = 0.55 + r() * 0.45, w = (0.028 + r() * 0.02) * thin, lean = 0.12 + r() * 0.5, f = r() * 6.28, tone = 0.75 + r() * 0.5;
    const at = t => [Math.cos(a) * d + Math.cos(f) * lean * t * t, h * t * (1 - 0.18 * lean * t), Math.sin(a) * d + Math.sin(f) * lean * t * t], side = [-Math.sin(f + 0.5), 0, Math.cos(f + 0.5)];
    const row = t => [-1, 1].map(s => at(t).map((v, n) => v + side[n] * s * w * (1 - t) ** 0.6)), steps = [0, 0.35, 0.7, 1];
    for (let k = 0; k + 1 < steps.length; k++) {
      const [p, q] = row(steps[k]), [u, v] = row(steps[k + 1]);
      for (const [pt, t] of [[p, k], [q, k], [u, k + 1], ...(k < 2 ? [[q, k], [v, k + 1], [u, k + 1]] : [])]) {
        position.push(...pt);
        normal.push(Math.cos(f) * 0.25, 1, Math.sin(f) * 0.25);
        const c = steps[t];
        col.push(...[0, 1, 2].map(n => mix(color[n] * 0.35, mix(color[n], tip[n], c), smooth(0, 0.7, c)) * tone));
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const mesh = new THREE.InstancedMesh(g, kit.surface(null, {
    side: THREE.DoubleSide, rough: 0.8, vary: 0.8, envMapIntensity: 0.5, after: 'normal = normalize(vec3(viewMatrix[1][0], viewMatrix[1][1], viewMatrix[1][2]) + .35 * normal * faceDirection);',
    vertex: `{ float k = position.y * position.y * ${(0.2 * wind).toFixed(3)}; vec2 b = vec2(sin(time * 1.7 + instanceMatrix[3].x * .021 + instanceMatrix[3].z * .013) + .4 * sin(time * 4.3 + instanceMatrix[3].x * .3), .4 * sin(time * 2.3 + instanceMatrix[3].z * .05)); transformed.xz += k * (b + .5); }`,
  }), spots.length), m = new THREE.Matrix4(), c = new THREE.Color();
  spots.forEach(([x, y, z, h, s = 1], i) => {
    m.makeRotationY(r() * 6.28).scale(new THREE.Vector3(h * 1.1, h, h * 1.1)).setPosition(x, y, z);
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, c.setRGB(s * (0.9 + r() * 0.3), s, s));
  });
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return kit.add(mesh);
}

/** Fern or low bush: fronds that arch outward from x, z. */
export function fern(list, r, x, y, z, size, n = 9) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.28 + r() * 0.5;
    list.push({ at: [x, y, z], size: size * (0.8 + r() * 0.4), turn: [0.55 + r() * 0.55, a, 0], out: [Math.sin(a) * 0.4, 0.9, Math.cos(a) * 0.4], color: [0.9 + r() * 0.3, 1, 0.9] });
  }
}
