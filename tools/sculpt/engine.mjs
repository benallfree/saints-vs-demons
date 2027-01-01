// Turns a body described as blended shapes into a mesh whose surface bends with the skeleton.
//
// Every shape belongs to a bone and is written in that bone's own frame. Shapes are distances: negative inside, positive
// outside. Blending them gives one continuous skin. The mesh is the zero surface, found with surface nets.

import { gzipSync } from 'node:zlib';

// Small vector helpers
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const mix = (a, b, t) => a + (b - a) * t;
export const mixColor = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

// Noise
const hash = (x, y, z) => {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647 - 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
export function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  const f = x - i, g = y - j, h = z - k;
  const u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), w = h * h * (3 - 2 * h);
  const row = (b, c) => mix(hash(i, j + b, k + c), hash(i + 1, j + b, k + c), u);
  return mix(mix(row(0, 0), row(1, 0), v), mix(row(0, 1), row(1, 1), v), w);
}
export const noise2 = (x, y, z) => noise(x, y, z) * 0.65 + noise(x * 2.1 + 7, y * 2.1, z * 2.1) * 0.35;

// Shapes, each a function of a point in the bone's frame
export const ball = (c, r) => {
  const [rx, ry, rz] = typeof r === 'number' ? [r, r, r] : r;
  return Object.assign((x, y, z) => {
    x -= c[0];
    y -= c[1];
    z -= c[2];
    const a = Math.hypot(x / rx, y / ry, z / rz), b = Math.hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz));
    return b < 1e-9 ? -Math.min(rx, ry, rz) : (a * (a - 1)) / b;
  }, { center: c, reach: Math.max(rx, ry, rz) });
};
/** A rounded rod from a to b whose thickness goes from ra to rb. flat squashes it along z. */
export const rod = (a, b, ra, rb = ra, flat = 1) => {
  const d = sub(b, a), dd = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
  return Object.assign((x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2];
    const t = clamp((px * d[0] + py * d[1] + pz * d[2]) / dd);
    return Math.hypot(px - d[0] * t, py - d[1] * t, (pz - d[2] * t) / flat) - mix(ra, rb, t);
  }, { center: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], reach: Math.sqrt(dd) / 2 + Math.max(ra, rb) * Math.max(1, flat) });
};
/** A chain of rods through points, each [x, y, z, radius]. */
export const chain = (points) => {
  const rods = points.slice(1).map((p, i) => rod(points[i].slice(0, 3), p.slice(0, 3), points[i][3], p[3]));
  const lo = [0, 1, 2].map(k => Math.min(...points.map(p => p[k] - p[3]))), hi = [0, 1, 2].map(k => Math.max(...points.map(p => p[k] + p[3])));
  return Object.assign((x, y, z) => {
    let best = Infinity;
    for (const r of rods) {
      const c = r.center, gap = best + r.reach, dx = x - c[0], dy = y - c[1], dz = z - c[2];
      if (dx * dx + dy * dy + dz * dz < gap * gap || best === Infinity) best = Math.min(best, r(x, y, z));
    }
    return best;
  }, { center: lo.map((v, k) => (v + hi[k]) / 2), reach: Math.hypot(...lo.map((v, k) => hi[k] - v)) / 2 });
};
/** A ring around the y axis, stretched to sx and sz. */
export const hoop = (c, R, r, sx = 1, sz = 1, tilt = 0) => Object.assign((x, y, z) => {
  x = x - c[0];
  y = y - c[1] - x * tilt;
  z = z - c[2];
  const l = Math.hypot(x / sx, z / sz);
  return Math.hypot((l - R) * Math.min(sx, sz), y) - r;
}, { center: c, reach: R * Math.max(sx, sz) + r + Math.abs(tilt) * R });
/** A box with rounded edges. */
export const slab = (c, half, round) => Object.assign((x, y, z) => {
  const q = [Math.abs(x - c[0]) - half[0] + round, Math.abs(y - c[1]) - half[1] + round, Math.abs(z - c[2]) - half[2] + round];
  return Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0), Math.max(q[2], 0)) + Math.min(Math.max(...q), 0) - round;
}, { center: c, reach: Math.hypot(...half) });

/**
 * Collects the shapes of one part.
 * add(bone, shape, style, blend) joins a shape on. cut(bone, shape, blend) carves one out.
 * A style gives { color, rough, metal, kind, glow, bump, shade }, where shade is how much creases darken it and color, glow and bump may be functions of the point.
 */
export class Sculpture {
  constructor(rest) {
    this.rest = rest;
    this.shapes = [];
  }

  add(bone, shape, style, blend = 1) {
    this.shapes.push({ bone, shape, style, blend });
    return this;
  }

  cut(bone, shape, blend = 0.6) {
    this.shapes.push({ bone, shape, blend, cut: true });
    return this;
  }

  prepare() {
    const names = [...new Set(this.shapes.map(s => s.bone))];
    this.bones = names.map(name => ({ name, ...this.rest[name], shapes: this.shapes.filter(s => s.bone === name), p: [0, 0, 0] }));
    const index = new Map(names.map((n, i) => [n, i]));
    for (const s of this.shapes) {
      s.b = index.get(s.bone);
      const b = this.bones[s.b], c = s.shape.center;
      s.middle = [0, 1, 2].map(k => b.origin[k] + b.x[k] * c[0] + b.y[k] * c[1] + b.z[k] * c[2]);
    }
    this.all = this.withBones(this.shapes);
  }

  withBones(shapes) {
    return { shapes, bones: [...new Set(shapes.map(s => s.b))].map(i => this.bones[i]) };
  }

  /** The shapes that can matter within r of a point. */
  around(x, y, z, r) {
    return this.withBones(this.shapes.filter(s => Math.hypot(x - s.middle[0], y - s.middle[1], z - s.middle[2]) < r + s.shape.reach + s.blend + 9));
  }

  toBones(x, y, z, bones) {
    for (const b of bones) {
      const dx = x - b.origin[0], dy = y - b.origin[1], dz = z - b.origin[2];
      b.p[0] = dx * b.x[0] + dy * b.x[1] + dz * b.x[2];
      b.p[1] = dx * b.y[0] + dy * b.y[1] + dz * b.y[2];
      b.p[2] = dx * b.z[0] + dy * b.z[1] + dz * b.z[2];
    }
  }

  /** Distance at a point of the rest pose. With info, also the blended surface and the distance to each bone. */
  at(x, y, z, info, among = this.all) {
    this.toBones(x, y, z, among.bones);
    let d = 1e3, bump = 0;
    if (info) {
      info.color = [0.5, 0.5, 0.5];
      info.shade = 1;
      info.rough = info.metal = info.glow = info.kind = 0;
      info.near = this.bones.map(() => 1e3);
    }
    for (const s of among.shapes) {
      const p = this.bones[s.b].p, { center: c, reach } = s.shape;
      const far = Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - reach;
      if (s.cut) {
        if (far > 2) continue;
        const e = -s.shape(p[0], p[1], p[2]), k = s.blend;
        const h = clamp(0.5 - (0.5 * (d - e)) / k);
        d = mix(d, e, h) + k * h * (1 - h);
        continue;
      }
      if (far > d + s.blend + 1 && !(info && far < 8)) continue;
      const e = s.shape(p[0], p[1], p[2]), k = s.blend;
      if (info) info.near[s.b] = Math.min(info.near[s.b], e);
      const h = clamp(0.5 + (0.5 * (d - e)) / k);
      if (h <= 0) continue;
      const st = s.style;
      const own = st.bump && e < 3 ? st.bump(p[0], p[1], p[2]) : 0;
      d = mix(d, e, h) - k * h * (1 - h);
      bump = mix(bump, own, h);
      if (info) {
        const col = typeof st.color === 'function' ? st.color(p[0], p[1], p[2]) : st.color;
        info.color = mixColor(info.color, col, h);
        info.shade = mix(info.shade, st.shade ?? 1, h);
        info.rough = mix(info.rough, st.rough ?? 0.8, h);
        info.metal = mix(info.metal, st.metal ?? 0, h);
        info.glow = mix(info.glow, typeof st.glow === 'function' ? st.glow(p[0], p[1], p[2]) : st.glow ?? 0, h);
        if (h > 0.5) info.kind = st.kind ?? 0;
      }
    }
    return d - bump;
  }

  bounds() {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const s of this.shapes) {
      if (s.cut) continue;
      const b = this.bones[s.b], c = s.shape.center;
      for (let k = 0; k < 3; k++) {
        const v = b.origin[k] + b.x[k] * c[0] + b.y[k] * c[1] + b.z[k] * c[2];
        lo[k] = Math.min(lo[k], v - s.shape.reach - 2);
        hi[k] = Math.max(hi[k], v + s.shape.reach + 2);
      }
    }
    return [lo, hi];
  }

  /**
   * The surface as a mesh, with cells of the given size. links says which bones may share a vertex.
   * fine gives smaller cells to a part of the space: { cell, from, to }, with corners in the rest pose.
   */
  mesh(cell, links = null, softness = 1.5, fine = null) {
    this.prepare();
    const [lo, hi] = this.bounds(), [xs, ys, zs] = lo.map((v, k) => lines(v, hi[k] + cell * 2, cell, fine && [fine.cell, fine.from[k], fine.to[k]]));
    const nx = xs.length, ny = ys.length, nz = zs.length, grid = new Float32Array(nx * ny * nz).fill(50), id = (i, j, k) => i + nx * (j + ny * k);
    // Blocks far from the surface are skipped after one look at their middle.
    const B = 4, diagonal = (B / 2 + 1) * cell * Math.sqrt(3) * 1.5 + 2;
    for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
      const center = [middle(xs, i, B), middle(ys, j, B), middle(zs, k, B)];
      const mid = this.at(...center, null, this.around(...center, diagonal));
      if (Math.abs(mid) > diagonal) {
        if (mid < 0) for (let c = k; c < Math.min(nz, k + B); c++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) grid[id(a, b, c)] = -50;
        continue;
      }
      const near = this.around(...center, B * cell);
      for (let c = k; c < Math.min(nz, k + B); c++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) {
        grid[id(a, b, c)] = this.at(xs[a], ys[b], zs[c], null, near);
      }
    }
    const cellVertex = new Map(), points = [], index = [];
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      let count = 0, sx = 0, sy = 0, sz = 0, mask = 0;
      const v = (a, b, c) => grid[id(i + a, j + b, k + c)];
      for (let q = 0; q < 8; q++) if (v(q & 1, (q >> 1) & 1, q >> 2) < 0) mask |= 1 << q;
      if (!mask || mask === 255) continue;
      for (let q = 0; q < 8; q++) for (const bit of [1, 2, 4]) {
        if (q & bit) continue;
        const r = q | bit;
        if (!((mask >> q) & 1) === !((mask >> r) & 1)) continue;
        const va = v(q & 1, (q >> 1) & 1, q >> 2), vb = v(r & 1, (r >> 1) & 1, r >> 2), t = va / (va - vb);
        sx += (q & 1) + (bit === 1 ? t : 0);
        sy += ((q >> 1) & 1) + (bit === 2 ? t : 0);
        sz += (q >> 2) + (bit === 4 ? t : 0);
        count++;
      }
      cellVertex.set(id(i, j, k), points.length);
      points.push([mix(xs[i], xs[i + 1], sx / count), mix(ys[j], ys[j + 1], sy / count), mix(zs[k], zs[k + 1], sz / count)]);
    }
    const quad = (a, b, c, d, flip) => {
      [a, b, c, d] = [a, b, c, d].map(q => cellVertex.get(q));
      if ([a, b, c, d].includes(undefined)) return;
      index.push(...(flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d]));
    };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const here = grid[id(i, j, k)] < 0;
      if (here !== grid[id(i + 1, j, k)] < 0) quad(id(i, j - 1, k - 1), id(i, j, k - 1), id(i, j, k), id(i, j - 1, k), !here);
      if (here !== grid[id(i, j + 1, k)] < 0) quad(id(i - 1, j, k - 1), id(i - 1, j, k), id(i, j, k), id(i, j, k - 1), !here);
      if (here !== grid[id(i, j, k + 1)] < 0) quad(id(i - 1, j - 1, k), id(i, j - 1, k), id(i, j, k), id(i - 1, j, k), !here);
    }
    return this.finish(points, index, fine?.cell ?? cell, links, softness);
  }

  finish(points, index, cell, links, softness) {
    const out = emptyMesh();
    const e = cell * 0.45, info = {}, lists = new Map(), room = 5;
    for (const p of points) {
      const [x, y, z] = p, box = p.map(v => Math.floor(v / room)), key = box.join();
      if (!lists.has(key)) lists.set(key, this.around(...box.map(v => (v + 0.5) * room), room));
      const list = lists.get(key), at = (a, b, c) => this.at(a, b, c, null, list);
      const n = unit([at(x + e, y, z) - at(x - e, y, z), at(x, y + e, z) - at(x, y - e, z), at(x, y, z + e) - at(x, y, z - e)]);
      // Creases get less light: look along the normal for nearby surface.
      let shade = 0;
      for (const [far, weight] of [[0.7, 0.5], [1.8, 0.35], [4, 0.3]]) shade += weight * clamp((far - at(x + n[0] * far, y + n[1] * far, z + n[2] * far)) / far);
      this.at(x, y, z, info, list);
      const light = 1 - 0.55 * clamp(shade) * info.shade;
      const near = Math.min(...info.near), main = info.near.indexOf(near), allowed = links?.[this.bones[main].name];
      let w = this.bones.map((b, i) => [b.name, i === main || allowed?.includes(b.name) ? Math.exp(-(info.near[i] - near) / softness) : 0]);
      w = w.filter(v => v[1] > 0.02).sort((a, b) => b[1] - a[1]).slice(0, 4);
      vertex(out, p, n, info.color.map(c => c * light), [info.rough, info.metal, info.glow], info.kind, w);
    }
    out.index = index;
    return out;
  }
}

export const emptyMesh = () => ({ position: [], normal: [], color: [], surface: [], kind: [], weights: [], index: [] });

function vertex(out, p, n, color, surface, kind, weights) {
  out.position.push(...p);
  out.normal.push(...n);
  out.color.push(...color);
  out.surface.push(...surface);
  out.kind.push(kind);
  const total = weights.reduce((s, w) => s + w[1], 0);
  out.weights.push(weights.map(([b, w]) => [b, w / total]));
}

/** Grid lines from a to b. Between from and to they are close together, and they spread out again on both sides. */
function lines(a, b, cell, fine) {
  const out = [a];
  while (out.at(-1) < b) {
    const v = out.at(-1), far = fine ? Math.max(fine[1] - v, v - fine[2], 0) : 0;
    out.push(v + (fine ? Math.min(cell, fine[0] + far * 0.25) : cell));
  }
  return out;
}
const middle = (list, i, size) => (list[i] + list[Math.min(list.length - 1, i + size)]) / 2;

/** A sheet of nu by nv quads. fn(u, v) gives { p, color, weights, rough, metal, glow, kind }, with p in the rest pose. */
export function sheet(nu, nv, fn, { closed = false, flip = false } = {}) {
  const out = emptyMesh(), at = (i, j) => fn(closed ? (i % nu) / nu : i / nu, j / nv), cols = closed ? nu : nu + 1;
  const e = 0.002;
  for (let j = 0; j <= nv; j++) for (let i = 0; i < cols; i++) {
    const u = i / nu, v = j / nv, s = at(i, j);
    const du = sub(fn(closed ? u + e : Math.min(1, u + e), v).p, fn(closed ? u - e : Math.max(0, u - e), v).p);
    const dv = sub(fn(u, Math.min(1, v + e)).p, fn(u, Math.max(0, v - e)).p);
    let n = unit(cross(dv, du));
    if (flip) n = n.map(c => -c);
    vertex(out, s.p, n, s.color, [s.rough ?? 0.9, s.metal ?? 0, s.glow ?? 0], s.kind ?? 0, s.weights);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * cols + i, b = j * cols + ((i + 1) % cols), c = a + cols, d = b + cols;
    out.index.push(...(flip ? [a, b, c, b, d, c] : [a, c, b, b, c, d]));
  }
  return out;
}

/** Joins meshes into one. */
export function join(meshes) {
  const out = emptyMesh();
  for (const m of meshes) {
    const base = out.position.length / 3;
    for (const key of ['position', 'normal', 'color', 'surface', 'kind', 'weights']) for (const v of m[key]) out[key].push(v);
    for (const i of m.index) out.index.push(i + base);
  }
  return out;
}

/** Saves numbers as differences from the one before in the same column, byte by byte. restore() in unpack.js undoes it. */
function differences(array, columns, bytes) {
  const n = array.length / columns, out = new Uint8Array(array.length * bytes), spare = 32 - 8 * bytes;
  for (let c = 0; c < columns; c++) {
    for (let i = 0, last = 0; i < n; i++) {
      const v = array[i * columns + c], d = ((v - last) << spare) >> spare, z = (d << 1) ^ (d >> 31);
      for (let b = 0; b < bytes; b++) out[(c * bytes + b) * n + i] = z >>> (8 * b);
      last = v;
    }
  }
  return out;
}

/** Packs meshes into one compressed file: a JSON header, then the arrays. src/render/unpack.js reads it. */
export function pack(parts, rest) {
  const bones = Object.keys(rest), chunks = [], header = { bones: bones.map(name => ({ name, ...rest[name] })), parts: [] };
  let offset = 0;
  const put = (array) => {
    chunks.push(array);
    offset += array.length;
    return offset - array.length;
  };
  const byte = v => Math.round(clamp(v) * 255);
  for (const [name, m] of Object.entries(parts)) {
    const n = m.position.length / 3;
    const tint = new Uint8Array(n * 4), surface = new Uint8Array(n * 4), normal = new Int8Array(n * 4), skinIndex = new Uint8Array(n * 4), skinWeight = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) {
        tint[i * 4 + k] = byte(m.color[i * 3 + k]);
        surface[i * 4 + k] = byte(m.surface[i * 3 + k]);
        normal[i * 4 + k] = Math.round(clamp(m.normal[i * 3 + k], -1, 1) * 127);
      }
      surface[i * 4 + 3] = m.kind[i];
      let left = 255;
      m.weights[i].forEach(([bone, w], k, all) => {
        const q = k === all.length - 1 ? left : Math.min(left, Math.round(w * 255));
        skinIndex[i * 4 + k] = bones.indexOf(bone);
        skinWeight[i * 4 + k] = q;
        left -= q;
      });
    }
    // Positions are kept in 65,535 steps over the longest side of the part, which is at most a few thousandths of a unit each.
    const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < n * 3; i++) {
      low[i % 3] = Math.min(low[i % 3], m.position[i]);
      high[i % 3] = Math.max(high[i % 3], m.position[i]);
    }
    const step = Math.max(...high.map((h, k) => h - low[k])) / 65535 || 1;
    const steps = Uint16Array.from(m.position, (v, i) => Math.round((v - low[i % 3]) / step));
    header.parts.push({
      name, vertices: n, indices: m.index.length, low, step, position: put(differences(steps, 3, 2)), normal: put(differences(normal, 4, 1)),
      tint: put(tint), surface: put(surface), skinIndex: put(skinIndex), skinWeight: put(skinWeight), index: put(differences(Uint32Array.from(m.index), 1, 4)),
    });
  }
  const head = Buffer.from(JSON.stringify(header)), size = Buffer.alloc(4);
  size.writeUInt32LE(head.length);
  return gzipSync(Buffer.concat([size, head, ...chunks]), { level: 9 });
}
