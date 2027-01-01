// Small statues, people and animals, made by blending simple shapes. A shape gives the distance to its surface.
import * as THREE from 'three';
import { clamp, mix, noise } from './random.js';

const bounded = (fn, center, reach) => Object.assign(fn, { center, reach });

export function ball(c, r) {
  const [a, b, d] = typeof r === 'number' ? [r, r, r] : r, low = Math.min(a, b, d);
  return bounded((x, y, z) => (Math.hypot((x - c[0]) / a, (y - c[1]) / b, (z - c[2]) / d) - 1) * low, c, Math.max(a, b, d));
}

/** A rounded rod from a to b. wide and deep stretch its cross section; folds cuts that many pleats into it. */
export function rod(a, b, ra, rb = ra, { wide = 1, deep = 1, folds = 0, cut = 0.1 } = {}) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], dd = d[0] * d[0] + d[1] * d[1] + d[2] * d[2] || 1;
  return bounded((x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2], t = clamp((px * d[0] + py * d[1] + pz * d[2]) / dd);
    const qx = (px - d[0] * t) / wide, qy = py - d[1] * t, qz = (pz - d[2] * t) / deep;
    let r = mix(ra, rb, t);
    if (folds) r *= 1 - cut * (1 - t * 0.7) * (0.5 + 0.5 * Math.sin(Math.atan2(qz, qx) * folds + y * 0.25 + 2 * noise(y * 0.2, folds)));
    return (Math.hypot(qx, qy, qz) - r) * Math.min(wide, deep, 1);
  }, a.map((v, i) => (v + b[i]) / 2), Math.sqrt(dd) / 2 + Math.max(ra, rb) * Math.max(wide, deep, 1));
}

export const chain = points => points.slice(1).map((p, i) => rod(points[i].slice(0, 3), p.slice(0, 3), points[i][3], p[3]));

export class Figure {
  constructor() {
    this.shapes = [];
  }

  /** Adds a shape or a list of them. blend is how softly it joins what is already there. */
  add(shape, color = [1, 1, 1], blend = 1) {
    for (const s of [shape].flat()) this.shapes.push({ s, color, blend });
    return this;
  }

  cut(shape, blend = 0.5) {
    for (const s of [shape].flat()) this.shapes.push({ s, blend, cut: true });
    return this;
  }

  at(x, y, z, color) {
    let d = 1e3;
    for (const { s, color: c, blend, cut } of this.shapes) {
      const c0 = s.center, far = Math.hypot(x - c0[0], y - c0[1], z - c0[2]) - s.reach;
      if (cut) {
        if (far > 2) continue;
        const e = -s(x, y, z), h = clamp(0.5 - (0.5 * (d - e)) / blend);
        d = mix(d, e, h) + blend * h * (1 - h);
        continue;
      }
      if (far > d + blend) continue;
      const e = s(x, y, z), h = clamp(0.5 + (0.5 * (d - e)) / blend);
      if (color) for (let k = 0; k < 3; k++) color[k] = mix(color[k], c[k], h);
      d = mix(d, e, h) - blend * h * (1 - h);
    }
    return d;
  }

  /** The mesh of the surface, on a grid of the given step. */
  geometry(step) {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const { s, cut } of this.shapes) if (!cut) for (let k = 0; k < 3; k++) {
      lo[k] = Math.min(lo[k], s.center[k] - s.reach - step * 2);
      hi[k] = Math.max(hi[k], s.center[k] + s.reach + step * 2);
    }
    const B = 6, n = lo.map((v, k) => Math.ceil((hi[k] - v) / step / B) * B + 1), [nx, ny, nz] = n, id = (i, j, k) => i + nx * (j + ny * k);
    const field = new Float32Array(nx * ny * nz).fill(1e3), reach = (B * step * Math.sqrt(3)) / 2 + step * 2;
    for (let k = 0; k < nz - 1; k += B) for (let j = 0; j < ny - 1; j += B) for (let i = 0; i < nx - 1; i += B) {
      const d = this.at(lo[0] + (i + B / 2) * step, lo[1] + (j + B / 2) * step, lo[2] + (k + B / 2) * step);
      if (Math.abs(d) > reach * 1.6) {
        if (d < 0) for (let c = k; c <= k + B; c++) for (let b = j; b <= j + B; b++) for (let a = i; a <= i + B; a++) if (field[id(a, b, c)] === 1e3) field[id(a, b, c)] = -1e2;
        continue;
      }
      for (let c = k; c <= k + B; c++) for (let b = j; b <= j + B; b++) for (let a = i; a <= i + B; a++) field[id(a, b, c)] = this.at(lo[0] + a * step, lo[1] + b * step, lo[2] + c * step);
    }
    const cell = new Int32Array(nx * ny * nz).fill(-1), position = [], index = [];
    for (let k = 0; k + 1 < nz; k++) for (let j = 0; j + 1 < ny; j++) for (let i = 0; i + 1 < nx; i++) {
      let count = 0, sx = 0, sy = 0, sz = 0;
      const v = c => field[id(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))];
      for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) {
        if (a & bit) continue;
        const p = v(a), q = v(a | bit);
        if (p < 0 === q < 0) continue;
        const t = p / (p - q);
        sx += (a & 1) + (bit === 1 ? t : 0);
        sy += ((a >> 1) & 1) + (bit === 2 ? t : 0);
        sz += (a >> 2) + (bit === 4 ? t : 0);
        count++;
      }
      if (!count) continue;
      cell[id(i, j, k)] = position.length / 3;
      position.push(lo[0] + (i + sx / count) * step, lo[1] + (j + sy / count) * step, lo[2] + (k + sz / count) * step);
    }
    const quad = (a, b, c, d, flip) => index.push(...(flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d]));
    for (let k = 1; k + 1 < nz; k++) for (let j = 1; j + 1 < ny; j++) for (let i = 1; i + 1 < nx; i++) {
      const p = field[id(i, j, k)] < 0;
      if (p !== field[id(i + 1, j, k)] < 0) quad(cell[id(i, j - 1, k - 1)], cell[id(i, j, k - 1)], cell[id(i, j, k)], cell[id(i, j - 1, k)], !p);
      if (p !== field[id(i, j + 1, k)] < 0) quad(cell[id(i - 1, j, k - 1)], cell[id(i - 1, j, k)], cell[id(i, j, k)], cell[id(i, j, k - 1)], !p);
      if (p !== field[id(i, j, k + 1)] < 0) quad(cell[id(i - 1, j - 1, k)], cell[id(i, j - 1, k)], cell[id(i, j, k)], cell[id(i - 1, j, k)], !p);
    }
    const g = new THREE.BufferGeometry(), N = new Float32Array(position.length), C = new Float32Array(position.length), c = [0, 0, 0], e = step * 0.5;
    for (let i = 0; i < position.length; i += 3) {
      const [x, y, z] = position.slice(i, i + 3);
      c.fill(1);
      const d = this.at(x, y, z, c), v = [this.at(x + e, y, z) - d, this.at(x, y + e, z) - d, this.at(x, y, z + e) - d], l = Math.hypot(...v) || 1;
      // Hollows are darker: the surface is nearer than it should be a little way out.
      const out = step * 3, open = clamp(this.at(x + (v[0] / l) * out, y + (v[1] / l) * out, z + (v[2] / l) * out) / out, 0.25, 1);
      for (let k = 0; k < 3; k++) {
        N[i + k] = v[k] / l;
        C[i + k] = c[k] * open;
      }
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    g.setAttribute('color', new THREE.BufferAttribute(C, 3));
    g.setIndex(index);
    return g;
  }
}

/** A standing figure in a long robe, 50 units tall, hands joined. wings adds folded wings. */
export function robedStatue({ wings = false, hood = true } = {}) {
  const f = new Figure(), w = [1, 1, 1];
  f.add(rod([0, 1, 0], [0, 33, 0], 9.6, 5, { deep: 0.8, folds: 11, cut: 0.2 }), w);
  f.add(rod([-5.6, 38, 0], [5.6, 38, 0], 3.4, 3.4), w, 4);
  for (const s of [-1, 1]) {
    f.add(rod([s * 7.6, 37.5, 0], [s * 7.4, 28, 3], 2.6, 3.1), w, 1.6);
    f.add(rod([s * 7.4, 28, 3], [s * 0.9, 32, 7.6], 3.3, 1.9), w, 1.2);
    f.add(rod([s * 6, 26, 3.5], [s * 5, 17, 3], 2.6, 1, { deep: 0.5 }), w, 1);
    f.add(rod([s * 0.8, 31.6, 7.6], [s * 0.4, 36.4, 8], 0.95, 0.6), w, 0.3);
  }
  f.add(rod([0, 40, 0], [0, 43, 0.3], 2, 1.8), w, 1.2);
  f.add(ball([0, 46, 0.8], [2.9, 3.9, 3.3]), w, 0.8);
  f.add(ball([0, 45.6, 4], [0.55, 1, 0.9]), w, 0.5);
  f.cut(ball([-1.1, 46.6, 4.1], 0.65), 0.5).cut(ball([1.1, 46.6, 4.1], 0.65), 0.5);
  if (hood) f.add(ball([0, 46.4, -0.9], [4.1, 5, 3.9]), w, 0.5).add(rod([0, 42, -1.4], [0, 38, -1], 4.4, 5.6), w, 2).cut(ball([0, 46.1, 3.6], [2.9, 3.9, 2.4]), 0.5).add(ball([0, 46, 1.1], [2.5, 3.5, 2.7]), w, 0.3);
  if (wings) for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
    const t = i / 6;
    f.add(rod([s * (3 + t * 8), 42 + t * 5, -4.5 - t], [s * (5.5 + t * 7), 28 - t * 12 + i * 1.2, -6 - t], 1.9, 0.9, { deep: 0.45 }), w, 0.35);
  }
  return f;
}
