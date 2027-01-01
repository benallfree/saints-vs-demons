// Builds many shapes into one mesh. Texture coordinates are in stage units, so stone has the same grain everywhere.
import * as THREE from 'three';
import { clamp, fractal, mix, noise } from './random.js';

const WHITE = [1, 1, 1];
const tone = c => (typeof c === 'number' ? [c, c, c] : c);

export class Builder {
  constructor(random) {
    this.random = random;
    this.position = [];
    this.normal = [];
    this.uv = [];
    this.color = [];
    /** How light a point is, from 0 to 1: corners and the foot of a wall are darker. */
    this.shade = () => 1;
  }

  vertex(p, n, u, v, c) {
    const s = this.shade(p[0], p[1], p[2], n);
    this.position.push(p[0], p[1], p[2]);
    this.normal.push(n[0], n[1], n[2]);
    this.uv.push(u, v);
    this.color.push(c[0] * s, c[1] * s, c[2] * s);
  }

  /** Adds any three.js geometry. color is a tint, or a function of the point that gives one. */
  add(geometry, { at = [0, 0, 0], turn = [0, 0, 0], size = 1, color = 1, matrix, keepUv = false } = {}) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    const m = matrix ?? new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), typeof size === 'number' ? new THREE.Vector3(size, size, size) : new THREE.Vector3(...size));
    const nm = new THREE.Matrix3().getNormalMatrix(m), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, C = g.attributes.color;
    const p = [0, 1, 2].map(() => new THREE.Vector3()), n = [0, 1, 2].map(() => new THREE.Vector3()), face = new THREE.Vector3(), e = new THREE.Vector3();
    const du = this.random() * 90, dv = this.random() * 90, flip = m.determinant() < 0;
    for (let i = 0; i < P.count; i += 3) {
      for (let k = 0; k < 3; k++) {
        p[k].fromBufferAttribute(P, i + k).applyMatrix4(m);
        n[k].fromBufferAttribute(N, i + k).applyMatrix3(nm).normalize();
      }
      face.subVectors(p[1], p[0]).cross(e.subVectors(p[2], p[0]));
      const ax = Math.abs(face.x), ay = Math.abs(face.y), az = Math.abs(face.z);
      for (const k of flip ? [0, 2, 1] : [0, 1, 2]) {
        const v = p[k], [a, b] = keepUv ? [U.getX(i + k), U.getY(i + k)] : ay > ax && ay > az ? [v.x + du, v.z + dv] : ax > az ? [v.z + du, v.y + dv] : [v.x + du, v.y + dv];
        let c = typeof color === 'function' ? tone(color(v.x, v.y, v.z, n[k])) : tone(color);
        if (C) c = [c[0] * C.getX(i + k), c[1] * C.getY(i + k), c[2] * C.getZ(i + k)];
        this.vertex([v.x, v.y, v.z], [n[k].x, n[k].y, n[k].z], a, b, c);
      }
    }
    return this;
  }

  /** A cut stone with worn edges. */
  block(w, h, d, { at = [0, 0, 0], turn, color = 1, wear = 1, edge = 1 } = {}) {
    return this.add(blockGeometry(w, h, d, edge, wear, this.random), { at, turn, color });
  }

  mesh(material, { cast = true, receive = true } = {}) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    const m = new THREE.Mesh(g, material);
    m.castShadow = cast;
    m.receiveShadow = receive;
    return m;
  }
}

/** A box with rounded, uneven edges. Its middle is the origin. */
export function blockGeometry(w, h, d, edge, wear, random) {
  const half = [w / 2, h / 2, d / 2], corners = [], position = [], normal = [];
  for (let i = 0; i < 8; i++) {
    const s = [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1], bite = edge * (0.6 + random() * 0.8 + (random() < 0.14 * wear ? random() * 2.6 * wear : 0));
    corners.push({ s, at: s.map((v, k) => v * (half[k] - random() * 0.35 * wear * edge)), bite: half.map(v => Math.min(bite, v * 0.6)) });
  }
  // Each corner has one point on each of the three faces that meet there.
  const point = (i, axis) => corners[i].at.map((v, k) => (k === axis ? v : v - corners[i].s[k] * corners[i].bite[k]));
  const push = (list, outward) => {
    const [a, b, c] = list.map(q => q.p), u = b.map((v, k) => v - a[k]), v = c.map((x, k) => x - a[k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const ok = n[0] * outward[0] + n[1] * outward[1] + n[2] * outward[2] > 0;
    for (const q of ok ? list : [list[0], list[2], list[1]]) {
      position.push(...q.p);
      normal.push(...q.n);
    }
  };
  const vert = (i, axis) => ({ p: point(i, axis), n: [0, 1, 2].map(k => (k === axis ? corners[i].s[k] : corners[i].s[k] * 0.18)) });
  const quad = (a, b, c, e, out) => {
    push([a, b, c], out);
    push([a, c, e], out);
  };
  for (let axis = 0; axis < 3; axis++) {
    const u = 1 << ((axis + 1) % 3), v = 1 << ((axis + 2) % 3);
    for (const side of [0, 1 << axis]) {
      const out = [0, 0, 0];
      out[axis] = side ? 1 : -1;
      quad(vert(side, axis), vert(side | u, axis), vert(side | u | v, axis), vert(side | v, axis), out);
    }
    // The four edges that run along this axis.
    const A = (axis + 1) % 3, B = (axis + 2) % 3;
    for (let e = 0; e < 4; e++) {
      const i = (e & 1 ? u : 0) | (e & 2 ? v : 0), j = i | (1 << axis), out = [0, 0, 0];
      out[A] = corners[i].s[A];
      out[B] = corners[i].s[B];
      quad(vert(i, A), vert(i, B), vert(j, B), vert(j, A), out);
    }
  }
  for (let i = 0; i < 8; i++) push([vert(i, 0), vert(i, 1), vert(i, 2)], corners[i].s);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  return g;
}

/** Joins equal points, so that normals computed afterward are smooth. */
export function weld(g) {
  const P = g.attributes.position, seen = new Map(), position = [], index = [];
  const old = g.index ? Array.from(g.index.array) : Array.from({ length: P.count }, (_, i) => i);
  const to = new Int32Array(P.count);
  for (let i = 0; i < P.count; i++) {
    const key = [P.getX(i), P.getY(i), P.getZ(i)].map(v => Math.round(v * 1e3)).join();
    if (!seen.has(key)) {
      seen.set(key, position.length / 3);
      position.push(P.getX(i), P.getY(i), P.getZ(i));
    }
    to[i] = seen.get(key);
  }
  for (let i = 0; i < old.length; i += 3) {
    const t = [to[old[i]], to[old[i + 1]], to[old[i + 2]]];
    if (t[0] !== t[1] && t[1] !== t[2] && t[0] !== t[2]) index.push(...t);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  out.setIndex(index);
  return out;
}

/** Moves every point with fn(x, y, z), which returns the new point, and computes the normals again. */
export function reshape(g, fn) {
  const w = weld(g), P = w.attributes.position;
  for (let i = 0; i < P.count; i++) P.setXYZ(i, ...fn(P.getX(i), P.getY(i), P.getZ(i)));
  w.computeVertexNormals();
  return w;
}

/** A broken stone: a ball cut by random flat planes, then roughened. */
export function rockGeometry(random, detail = 4, sharp = 1) {
  const cuts = Array.from({ length: 13 }, () => {
    const a = random() * Math.PI * 2, z = random() * 2 - 1, r = Math.sqrt(1 - z * z);
    return [Math.cos(a) * r, z, Math.sin(a) * r, 0.58 + random() * 0.34];
  });
  const k = random() * 90;
  return reshape(new THREE.IcosahedronGeometry(1, detail), (x, y, z) => {
    let s = 1;
    for (const [a, b, c, d] of cuts) {
      const t = x * a + y * b + z * c;
      if (t > 0) s = Math.min(s, mix(1, d / t, sharp));
    }
    s *= 0.93 + 0.16 * fractal(x * 2.6 + k, y * 2.6, z * 2.6, 3);
    return [x * s, y * s, z * s];
  });
}

/** Turns an outline, a list of [radius, height], around the y axis. Repeat a point for a sharp edge. */
export function lathe(outline, around = 24, lobes) {
  const g = new THREE.LatheGeometry(outline.map(p => new THREE.Vector2(...p)), around);
  if (!lobes) return g;
  return reshape(g, (x, y, z) => {
    const s = lobes(Math.atan2(z, x), y);
    return [x * s, y, z * s];
  });
}

/** Pulls a cross section along a flat path. path has points { x, y, nx, ny }, section has points [out, z]. */
export function sweep(path, section) {
  const position = [], index = [], n = section.length;
  // Every strip of the cross section has its own points, which keeps the edges of a moulding crisp.
  for (let s = 0; s + 1 < n; s++) {
    const base = position.length / 3;
    for (const p of path) for (const [o, z] of [section[s], section[s + 1]]) position.push(p.x + p.nx * o, p.y + p.ny * o, z);
    for (let i = 0; i + 1 < path.length; i++) {
      const a = base + i * 2;
      index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** The outline of a pointed arch: half is half its width, spring the height where the curve starts, sharp at least 1 (1 is round). */
export function arch(half, spring, sharp = 1.7) {
  const R = half * sharp, off = R - half, rise = Math.sqrt(R * R - off * off);
  return {
    half, spring, rise, top: spring + rise,
    /** Half the width of the opening at a height, with a margin around it. */
    widthAt(y, margin = 0) {
      if (y <= spring) return half + margin;
      const r = R + margin, dy = y - spring;
      return dy >= Math.sqrt(Math.max(0, r * r - off * off)) ? 0 : Math.max(0, Math.sqrt(r * r - dy * dy) - off);
    },
    /** The points from the left foot over the top to the right foot. */
    path(steps = 14, foot = 0) {
      const list = [], end = Math.acos(off / R);
      if (foot < spring) list.push({ x: -half, y: foot, nx: -1, ny: 0 });
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * end;
        list.push({ x: off - Math.cos(a) * R, y: spring + Math.sin(a) * R, nx: -Math.cos(a), ny: Math.sin(a) });
      }
      const right = list.slice().reverse().map(p => ({ ...p, x: -p.x, nx: -p.nx }));
      // At the point, the cross section stands straight up.
      const tip = list.pop();
      right.shift();
      list.push({ x: 0, y: tip.y, nx: 0, ny: 1 / tip.ny });
      return list.concat(right);
    },
  };
}

/**
 * A wall of single stones at z from back to front, between x0 and x1. top(x) is its height there, openings are arches with a
 * cx. Stones near a broken top are missing at random.
 */
export function wall(b, { x0, x1, z, depth, top, openings = [], course = 13, length = 24, color = () => 1, ring = 9, ragged = 0.35, place = {} }) {
  const r = b.random, highest = Math.max(...Array.from({ length: 30 }, (_, i) => top(mix(x0, x1, i / 29))));
  const put = (w, h, d, x, y, dz, options) => {
    const g = blockGeometry(w, h, d, options.edge ?? 1, options.wear ?? 1, r), m = new THREE.Matrix4().makeRotationZ(options.roll ?? 0).setPosition(x, y, z + dz);
    if (place.matrix) m.premultiply(place.matrix);
    b.add(g, { matrix: m, color: options.color });
  };
  // Nothing rests on a missing stone.
  const gaps = [];
  let y = 0;
  while (y < highest) {
    const h = course * (0.82 + r() * 0.36), mid = y + h / 2;
    let spans = [[x0, x1]];
    for (const o of openings) {
      const half = mid < o.top + ring ? Math.max(o.widthAt(mid, mid > o.spring ? ring : 0), 0) : 0;
      if (!half || mid < (o.foot ?? 0)) continue;
      spans = spans.flatMap(([a, c]) => [[a, Math.min(c, o.cx - half)], [Math.max(a, o.cx + half), c]].filter(s => s[1] - s[0] > 1.5));
    }
    for (const [a, c] of spans) {
      let x = a + (x0 === a ? -r() * length * 0.5 : 0);
      while (x < c - 0.5) {
        let w = length * (0.6 + r() * 0.8);
        if (c - x - w < length * 0.35) w = c - x;
        const from = Math.max(x, a), to = Math.min(x + w, c), cx = (from + to) / 2, over = mid - top(cx);
        x += w;
        if (to - from < 1) continue;
        if (over > 0 || (over > -course * 1.6 && r() < ragged) || gaps.some(g => cx > g[0] && cx < g[1])) {
          gaps.push([from, to]);
          continue;
        }
        const loose = over > -course * 2 ? 1 : 0, s = 0.8 + r() * 0.34;
        put(to - from - 0.5, h - 0.5, depth * (0.97 + r() * 0.06), cx, mid, (r() - 0.5) * 1.2 + loose * (r() - 0.5) * 2, { roll: loose * (r() - 0.5) * 0.06, wear: 1 + loose * 1.5, color: tone(color(cx, mid, s)).map(v => v * s) });
        // A dark core keeps light from shining through the joints.
        put(to - from + 1, h + 1, depth - 4, cx, mid, 0, { color: 0.22, wear: 0 });
      }
    }
    y += h;
  }
}

/** The wedge stones and mouldings around an arch. */
export function archRing(b, o, { cx, z, depth, size = 9, color = 1, mould = true, front = depth / 2 }) {
  const path = o.path(15), r = b.random;
  for (let i = 0; i + 1 < path.length; i++) {
    const p = path[i], q = path[i + 1];
    if (p.y < o.spring || q.y < o.spring) continue;
    const len = Math.hypot(q.x - p.x, q.y - p.y) * 1.16, nx = (p.nx + q.nx) / 2, ny = (p.ny + q.ny) / 2, l = Math.hypot(nx, ny), s = 0.86 + r() * 0.26;
    b.block(len - 0.4, size, depth + 1.5, { at: [cx + (p.x + q.x) / 2 + (nx / l) * size / 2, (p.y + q.y) / 2 + (ny / l) * size / 2, z], turn: [0, 0, Math.atan2(q.y - p.y, q.x - p.x)], color: tone(color).map(v => v * s), edge: 0.7 });
  }
  if (!mould) return;
  // Two rolls and a hollow, in front of the wedge stones.
  const roll = (c, rad, zc) => Array.from({ length: 9 }, (_, i) => [c + Math.cos(Math.PI * (1 - i / 8)) * rad, zc + Math.sin(Math.PI * (i / 8)) * rad]);
  const section = [...roll(1.6, 1.7, front), ...roll(6, 1.3, front), ...roll(9.4, 1.8, front + 0.4)];
  b.add(sweep(path, section), { at: [cx, 0, z], color });
}

/** A hilly ground. height(x, z) gives its shape. It leaves out cells where skip(x, z) is true. */
export function terrain({ x0, x1, z0, z1, nx, nz, height, bendX = t => t, bendZ = t => t }) {
  const g = new THREE.PlaneGeometry(1, 1, nx, nz), P = g.attributes.position, U = g.attributes.uv;
  for (let i = 0; i < P.count; i++) {
    const x = mix(x0, x1, bendX(P.getX(i) + 0.5)), z = mix(z0, z1, bendZ(0.5 - P.getY(i)));
    P.setXYZ(i, x, height(x, z), z);
    U.setXY(i, x, -z);
  }
  g.computeVertexNormals();
  return g;
}

/** Colors a terrain with fn(x, y, z, normal), which returns a tint. */
export function tint(g, fn) {
  const P = g.attributes.position, N = g.attributes.normal, c = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) c.set(tone(fn(P.getX(i), P.getY(i), P.getZ(i), [N.getX(i), N.getY(i), N.getZ(i)])), i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

/** A round limb through points [x, y, z, radius], for branches, ropes and poles. */
export function limb(points, around = 8, rough = 0) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(p[0], p[1], p[2]))), steps = Math.max(2, (points.length - 1) * 4), frames = curve.computeFrenetFrames(steps), position = [], uv = [], index = [], p = new THREE.Vector3();
  const long = curve.getLength();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, k = t * (points.length - 1), j = Math.min(points.length - 2, Math.floor(k)), rad = mix(points[j][3], points[j + 1][3], k - j);
    curve.getPoint(t, p);
    for (let a = 0; a <= around; a++) {
      const th = (a / around) * Math.PI * 2, s = rad * (1 + rough * (noise(Math.cos(th) * 1.7 + 9, Math.sin(th) * 1.7 + 4, t * long * 0.05) - 0.5)), N = frames.normals[i], B = frames.binormals[i];
      position.push(p.x + (N.x * Math.cos(th) + B.x * Math.sin(th)) * s, p.y + (N.y * Math.cos(th) + B.y * Math.sin(th)) * s, p.z + (N.z * Math.cos(th) + B.z * Math.sin(th)) * s);
      uv.push((a / around) * Math.max(1, Math.round((points[0][3] * 6.3) / 60)) * 60, t * long);
    }
  }
  for (let i = 0; i < steps; i++) for (let a = 0; a < around; a++) {
    const q = i * (around + 1) + a, w = q + around + 1;
    index.push(q, q + 1, w, q + 1, w + 1, w);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
export { clamp, noise };
