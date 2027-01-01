// Things that several stages use: melted candles, rubble, columns and mist.
import * as THREE from 'three';
import { lathe, reshape, rockGeometry } from './geometry.js';
import { fractal, mix, noise, smooth } from './random.js';

/** One candle with a melted top and wax that ran down. Its foot is the origin. Returns the height of the wick's tip. */
export function candleGeometry(random, height, radius) {
  const around = 22, up = 16, position = [], color = [], index = [], seed = random() * 90, low = random() * 6.28;
  const drips = Array.from({ length: 7 }, () => ({ a: random() * 6.28, w: 0.16 + random() * 0.2, l: height * (0.2 + random() * 0.75), r: radius * (0.1 + random() * 0.16) }));
  const rows = [];
  for (let i = 0; i <= up; i++) rows.push({ t: i / up, r: 1 });
  rows.push({ t: 1, r: 0.9, lift: 0.1 }, { t: 1, r: 0.72, lift: -0.35 }, { t: 1, r: 0.4, lift: -0.5 }, { t: 1, r: 0.01, lift: -0.45 });
  for (const row of rows) for (let k = 0; k < around; k++) {
    const a = (k / around) * 6.2832, rim = height - radius * 0.35 * (0.5 + 0.5 * Math.cos(a - low)) - radius * 0.25 * noise(Math.cos(a) * 1.4 + seed, Math.sin(a) * 1.4);
    let r = radius * (1 + 0.07 * (noise(Math.cos(a) * 2 + seed, Math.sin(a) * 2, row.t * 3) - 0.5)), y = row.t * rim;
    for (const d of drips) {
      const away = Math.abs(((a - d.a + 9.4248) % 6.2832) - 3.1416), end = rim - d.l, s = smooth(d.w, 0, away);
      if (row.r === 1) r += d.r * s * smooth(end - 2, end + 1, y) * (1 + 0.9 * smooth(end + 4, end, y));
    }
    // Wax spreads at the foot.
    if (row.r === 1) r += radius * (0.35 + 0.5 * noise(a * 1.3 + seed, 3)) * smooth(2.2, 0, y);
    r *= row.r;
    y += (row.lift ?? 0) * radius;
    position.push(Math.cos(a) * r, y, Math.sin(a) * r);
    // The flame shines through the top of the wax.
    const g = row.r === 1 ? Math.exp(-(rim - y) / (radius * 2.6)) : 1.1, s = 0.5 + 0.5 * smooth(0, 5, y);
    color.push(mix(0.5 * s, 1.5, g), mix(0.42 * s, 0.92, g), mix(0.31 * s, 0.4, g));
  }
  for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k < around; k++) {
    const a = i * around + k, b = i * around + ((k + 1) % around);
    index.push(a, a + around, b, b, a + around, b + around);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Collects candles and makes their wax, wicks and flames in a few draws. */
export class Candles {
  constructor(kit) {
    this.kit = kit;
    this.wax = kit.builder();
    this.wick = kit.builder();
    this.flames = [];
  }

  add(x, y, z, height, radius = 3) {
    const r = this.kit.random;
    this.wax.add(candleGeometry(r, height, radius), { at: [x, y, z], turn: [0, r() * 6, 0] });
    const top = y + height - radius * 0.45;
    this.wick.add(new THREE.CylinderGeometry(0.16, 0.2, 2.4, 5), { at: [x + 0.1, top + 0.9, z], turn: [0, 0, (r() - 0.5) * 0.5], color: 0.03 });
    this.flames.push([x, top + 1.3, z, 6.2 + r() * 2.6 + radius * 0.4]);
  }

  finish(options) {
    const { kit } = this;
    kit.add(this.wax.mesh(kit.surface(null, { rough: 0.42, glow: 0.3, vary: 0 })), this.wick.mesh(kit.surface(null, { vary: 0 }), { cast: false }));
    kit.flames(this.flames, options);
  }
}

/** A column with a moulded foot, a shaft of stone drums and a leafy capital. Without a capital its top is broken off. */
export function column(b, x, z, { height = 150, radius = 9, shafts = 4, capital = true, color = 1, y = 0 } = {}) {
  const r = b.random, at = [x, y, z], R = radius;
  b.block(R * 3.3, 7, R * 3.3, { at: [x, y + 3.5, z], color });
  b.add(lathe([[R * 1.62, 7], [R * 1.62, 8], [R * 1.68, 9.2], [R * 1.62, 10.6], [R * 1.4, 11.4], [R * 1.28, 12.6], [R * 1.33, 13.8], [R * 1.42, 14.5], [R * 1.32, 15.6], [R * 1.05, 16.4], [R, 17]], 36), { at, color });
  const top = height - (capital ? 20 : 0), drum = 21;
  for (let h = 16.5; h < top - 1; h += drum) {
    const to = Math.min(h + drum, top), s = 0.88 + r() * 0.2, last = !capital && to >= top - 1, k = r() * 90, [tx, tz] = [(r() - 0.5) * 0.5, (r() - 0.5) * 0.5];
    // Four thin shafts stand out from the round core.
    const clustered = a => {
      if (!shafts) return 1;
      const step = 6.2832 / shafts, t = a - Math.round(a / step) * step, side = 0.8 * Math.sin(t), room = 0.0961 - side * side;
      return room > 0 ? Math.max(0.84, 0.8 * Math.cos(t) + Math.sqrt(room)) : 0.84;
    };
    const ring = (y, q) => [R * q, y];
    const outline = [ring(h + 0.05, 0.01), ring(h + 0.05, 0.96), ring(h + 0.5, 1), ring(mix(h, to, 0.35), 1), ring(mix(h, to, 0.7), 1), ring(to - 0.5, 1), ring(to - 0.05, 0.96), ring(to, 0.01)];
    const worn = a => clustered(a) * (1 - 0.05 * smooth(0.55, 0.8, fractal(Math.cos(a) * 2 + k, Math.sin(a) * 2, h * 0.1)));
    b.add(lathe(outline, 72, worn), { at: [x + tx, y, z + tz], color: s });
    if (last) b.add(rockGeometry(r, 3), { at: [x, y + to - 1, z], size: [R * 1.05, 6, R * 1.05], color: 0.9 });
  }
  if (!capital) return;
  const c = height - 20;
  b.add(lathe([[R * 1.02, c], [R * 1.22, c + 0.6], [R * 1.28, c + 1.6], [R * 1.2, c + 2.6], [R * 1.0, c + 3], [R * 1.02, c + 8], [R * 1.2, c + 13], [R * 1.5, c + 15.5]], 36), { at, color: 0.86 });
  const leaf = leafGeometry();
  for (const [n, h, size, out, turn] of [[8, 2.6, 7.4, 1.0, 0], [8, 6.6, 8.4, 1.06, 0.39]]) for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.2832 + turn;
    b.add(leaf, { at: [x + Math.cos(a) * R * out, y + c + h, z + Math.sin(a) * R * out], turn: [0, Math.PI / 2 - a, 0], size: [size * 0.85 * (R / 9), size, size * (R / 9)], color: 1.05 });
  }
  b.block(R * 3.1, 2.4, R * 3.1, { at: [x, y + c + 16.6, z], color, edge: 0.6 });
  b.block(R * 3.4, 2.6, R * 3.4, { at: [x, y + c + 18.9, z], color, edge: 0.8 });
}

let leafShape;
/** One carved leaf of a capital: it rises along y and curls out along z. */
function leafGeometry() {
  return leafShape ??= reshape(new THREE.BoxGeometry(1, 1, 0.16, 10, 12, 1), (x, y, z) => {
    const t = y + 0.5, w = 0.5 + 0.55 * Math.sin(Math.min(1, t * 1.05) * 2.6) - 0.35 * t, notch = 1 - 0.16 * Math.abs(Math.sin(t * 15)) * Math.abs(x) * 2;
    const curl = Math.pow(t, 3) * 0.55, px = x * w * notch;
    return [px, t - Math.pow(t, 6) * 0.22, z + curl + 0.1 - px * px * 0.5 + 0.035 * Math.cos(x * 22)];
  });
}

/** Fallen stones: some are broken blocks, some are round. spot() returns [x, z] or null. */
export function rubble(b, count, spot, { small = 3, large = 13, color = 1, y = 0 } = {}) {
  const r = b.random;
  for (let i = 0; i < count; i++) {
    const at = spot(r);
    if (!at) continue;
    const s = small + (large - small) * Math.pow(r(), 2.6), c = color * (0.75 + r() * 0.4);
    if (r() < 0.4) b.block(s * (1.4 + r()), s * (0.8 + r() * 0.5), s * (1 + r() * 0.6), { at: [at[0], y + s * 0.34, at[1]], turn: [(r() - 0.5) * 0.7, r() * 6, (r() - 0.5) * 0.7], color: c, wear: 2.4, edge: 1.3 });
    else b.add(rockGeometry(r, s > 6 ? 5 : 3), { at: [at[0], y + s * 0.3, at[1]], turn: [r() * 6, r() * 6, r() * 6], size: [s * (0.8 + r() * 0.5), s * (0.6 + r() * 0.4), s * (0.8 + r() * 0.4)], color: c });
  }
}

/** Flags, hanging cloth and washing. All pieces that share a material are one mesh that moves in the shader. */
export class Cloths {
  constructor(kit) {
    this.kit = kit;
    this.parts = { position: [], normal: [], uv: [], color: [], across: [], down: [], move: [] };
    this.index = [];
  }

  /**
   * corner is the fixed upper corner, across and down the two edges. free says which edge moves: 'side' for a flag on a pole,
   * 'bottom' for cloth on a line. part is the piece of the picture to use, as [u0, v0, u1, v1].
   */
  add(corner, across, down, { color = [1, 1, 1], free = 'bottom', amount = 1, droop = 0, part = [0, 0, 1, 1], nx = 26, ny = 18 } = {}) {
    const p = this.parts, base = p.position.length / 3, phase = this.kit.random() * 20;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const u = i / nx, v = j / ny;
      p.position.push(...corner);
      p.normal.push(0, 0, 1);
      p.color.push(...color);
      p.across.push(...across, u);
      p.down.push(...down, v);
      p.move.push(phase, free === 'side' ? amount : -amount, droop);
      p.uv.push(mix(part[0], part[2], u), mix(part[3], part[1], v));
      if (i < nx && j < ny) {
        const a = base + j * (nx + 1) + i, b = a + nx + 1;
        this.index.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }

  finish(material = {}) {
    const g = new THREE.BufferGeometry(), sizes = { uv: 2, across: 4, down: 4 };
    for (const [name, list] of Object.entries(this.parts)) g.setAttribute(name, new THREE.Float32BufferAttribute(list, sizes[name] ?? 3));
    g.setIndex(this.index);
    const head = `attribute vec4 across; attribute vec4 down; attribute vec3 move;
      vec3 cloth(vec3 corner, float u, float v, float t) { vec3 n = normalize(cross(down.xyz, across.xyz)), p = corner + across.xyz * u + down.xyz * v; float s = move.x;
        if (move.y > 0.) { float k = move.y * length(across.xyz) * .1; p += n * k * u * (sin(u * 7. - t * 5.2 + s + v * .8) + .45 * sin(u * 13. - t * 8.3 + s * 2. - v * 2.)); p.y -= move.z * u * u * length(across.xyz) * (1. + .12 * sin(t * 2.1 + s)); p -= across.xyz * u * .06 * (1. + sin(u * 7. - t * 5.2 + s)); }
        else { float k = -move.y * length(down.xyz); p += n * k * (.05 * v * (.25 + v) * (sin(t * 1.5 + s + u * 2.) + .5 * sin(t * 2.7 + s * 2. + u * 5.)) + .028 * (.3 + v) * sin(u * 17. + s + .8 * sin(v * 3. + s))); p.y -= move.z * 4. * u * (1. - u) * length(across.xyz) * (1. - .4 * v); }
        return p; }`;
    const vertex = `{ vec3 a = cloth(position, across.w, down.w, time), b = cloth(position, across.w + .012, down.w, time), d = cloth(position, across.w, down.w + .015, time); transformed = a; vNormal = normalize(normalMatrix * cross(d - a, b - a)); }`;
    const m = new THREE.Mesh(g, this.kit.surface(null, { side: THREE.DoubleSide, rough: 0.9, vary: 0.3, head, vertex, ...material }));
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    return this.kit.add(m);
  }
}

/** A flat floor at y = 0. */
export function floor(kit, surface, [x0, x1, z0, z1], options) {
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2), b = kit.builder();
  b.add(g);
  return kit.add(b.mesh(kit.surface(surface, options), { cast: false }));
}

/** A spoked wooden wheel that stands in the xy plane, with its middle at the origin. */
export function wheel(b, matrix, radius, { spokes = 12, color = 0.8 } = {}) {
  const put = (g, c = color) => b.add(g, { matrix, color: c });
  put(new THREE.TorusGeometry(radius, radius * 0.075, 8, 48));
  put(new THREE.TorusGeometry(radius * 1.03, radius * 0.05, 4, 48), 0.25);
  put(new THREE.CylinderGeometry(radius * 0.14, radius * 0.14, radius * 0.4, 16).rotateX(Math.PI / 2));
  for (let i = 0; i < spokes; i++) put(new THREE.CylinderGeometry(radius * 0.03, radius * 0.045, radius * 0.9, 7).translate(0, radius * 0.52, 0).rotateZ((i / spokes) * 6.2832));
}
