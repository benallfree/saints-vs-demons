// Mother Teresa: white sari with a blue border, sandals and a rosary with a cross.
import { ball, chain, clamp, mix, mixColor, noise, noise2, rod, Sculpture, sheet, slab, smooth } from './engine.mjs';
import { bareLegs, cloth, gown, hand, robe, sandal, SIDES, skinOf } from './parts.mjs';
import { human, TALL_FACE } from './head.mjs';
import { LINKS, REST } from './rest.mjs';

const WHITE = [0.93, 0.93, 0.95], BLUE = [0.1, 0.25, 0.72], skin = skinOf([[0.8, 0.57, 0.43], [0.63, 0.41, 0.3]], 1);
/** The border of the sari: one wide and two narrow stripes, by distance from the edge. */
const border = d => (d < 1.5 && d > 0.2) || (d > 2.1 && d < 2.6) || (d > 3.1 && d < 3.6) ? BLUE : WHITE;

/** The sari crosses the chest from the shoulder on the camera's side to the far hip. */
const sash = (x, y, z) => 19.5 + z * 1.15 + (x > 0 ? 0 : 3) - y;

function body() {
  const s = new Sculpture(REST), wrap = cloth(WHITE, { across: 0.3, down: 0.16, depth: 1.1, paint: (x, y, z) => (y > 0 ? border(sash(x, y, z)) : WHITE) });
  const layered = { ...wrap, bump: (x, y, z) => wrap.bump(x, y, z) + 0.5 * smooth(0, 0.35, sash(x, y, z)) };
  bareLegs(s, skin, WHITE);
  robe(s, layered, { sleeve: 21, wide: 4.5, female: 0.9, arm: cloth(WHITE, { across: 0.13, down: 0.42, depth: 1.5, shift: 3 }) });
  return s.mesh(0.5, LINKS);
}

/** The sari over her hair, open around the face. Each column of the sheet runs from the edge at the face to the back of the head. */
function hood() {
  const edge = ball([8, -0.9, 0], [7.9, 8.1, 5.1]), middle = [-1.3, -0.4, 0], top = ball([-1.2, 2.2, 0], [7.9, 6.6, 6.2]), low = rod([-2, -2, 0], [-1.6, -13, 0], 6, 7.2);
  const over = ([x, y, z]) => { const a = top(x, y, z), b = low(x, y, z), h = clamp(0.5 + (b - a) / 4); return mix(b, a, h) - 2 * h * (1 - h); };
  const find = (from, to, ok) => { for (let i = 0; i < 22; i++) { const m = (from + to) / 2; if (ok(m)) from = m; else to = m; } return from; };
  // A place on the cloth: angle from straight ahead, and around the face.
  const at = (tilt, a) => {
    const d = [Math.cos(tilt), Math.sin(tilt) * Math.cos(a), Math.sin(tilt) * Math.sin(a)], r = find(3, 22, k => over(middle.map((v, i) => v + d[i] * k)) < 0);
    return [d, r];
  };
  const starts = new Map(), start = a => {
    if (!starts.has(a)) starts.set(a, find(0.1, 2.4, t => { const [d, r] = at(t, a); return edge(...middle.map((v, i) => v + d[i] * r)) < 0; }));
    return starts.get(a);
  };
  return sheet(150, 76, (u, v) => {
    const a = u * Math.PI * 2, from = start(a), t = Math.max(0, v - 0.05) / 0.95, tilt = mix(from, Math.PI - 0.02, t ** 1.5), [d, r] = at(tilt, a), [d0, r0] = at(from, a), away = Math.hypot(...d.map((v, i) => v * r - d0[i] * r0));
    // Folds run from the edge toward the back.
    const fold = Math.sin(a * 11 + noise(Math.cos(a) * 2, Math.sin(a) * 2, t * 2) * 5) * (0.08 + 0.3 * smooth(0, 0.5, t) * smooth(1, 0.7, t)), rim = smooth(0.05, 0, v);
    const c = border(rim ? 0.5 : away + 0.2).map(k => k * mix(0.78, 1.04, clamp(0.55 + fold * 1.2)) * (1 - rim * 0.4));
    return { p: middle.map((q, i) => q + d[i] * (r + fold + 0.25 - rim * 1.1) + REST.head.origin[i]), color: c, rough: 0.92, kind: 2, weights: [['head', 1]] };
  }, { closed: true });
}
const { head, hair } = human({
  width: 0.97, jaw: 0.86, chin: 0.6, age: 1, gaunt: 0.5, smile: 0.25, brow: 0.7, neck: 3.3, throat: 0, tone: [[0.76, 0.57, 0.46], [0.64, 0.45, 0.35]], flush: [0.66, 0.38, 0.3],
  eyes: { open: 0.92, color: [0.26, 0.17, 0.11] }, nose: { length: 0.3, width: 1.1, bridge: 0.35, tip: 1.15, out: 0.1 }, lips: { full: 0.65, color: [0.56, 0.35, 0.3] }, ears: false,
}, { origin: REST.head.origin, rest: REST.head, fine: TALL_FACE, lash: 0.7, brow: { colors: [[0.35, 0.33, 0.31], [0.68, 0.66, 0.63]], thick: 0.8, count: 150 } });

/** The loose end of the sari, over the head and down the back. */
function veil() {
  return sheet(120, 90, (u, v) => {
    const t = (u - 0.5) * 2, a = t * mix(1.75, 1.45, v), y = 85 - v * 47 - Math.abs(t) * 3 * v, shoulder = smooth(0.12, 0.42, v);
    const wave = Math.sin(t * 10 + noise(u * 4, v * 2, 1) * 4) * (0.15 + v * 0.9), rx = mix(6.4, 8.6, shoulder) - smooth(0.1, 0, v) * 2.5 + v * 1.5 + wave, rz = mix(6.7, 11.5, shoulder) - smooth(0.1, 0, v) * 2.5 + wave * 0.6;
    const c = border(Math.min((1 - Math.abs(t)) * 15, (1 - v) * 47 - 0.3)), held = 1 - smooth(0.08, 0.34, v);
    return { p: [-1.6 - Math.cos(a) * rx, y, Math.sin(a) * rz], color: c.map(k => k * mix(0.72, 1.04, clamp(0.5 + wave * 0.5))), rough: 0.92, kind: 2, weights: [['head', held], ['torso', 1 - held]].filter(w => w[1] > 0) };
  });
}

function rosary() {
  const s = new Sculpture(REST), bead = { color: (x, y, z) => mixColor([0.1, 0.05, 0.03], [0.28, 0.15, 0.09], noise(x * 2, y * 2, z * 2)), rough: 0.3 };
  const path = t => [7.4 + Math.sin(t * Math.PI) * 1.3, 1 - Math.sin(t * Math.PI) * 15, 1.5 + t * 6];
  for (let i = 0; i <= 26; i++) s.add('skirt', ball(path(i / 26), i % 6 === 3 ? 0.68 : 0.48), bead, 0.1);
  s.add('skirt', chain([[...path(0.5), 0.2], [9, -17.2, 4.6, 0.2]]), bead, 0.1);
  s.add('skirt', slab([9.1, -19.8, 4.6], [0.35, 2.6, 0.45], 0.15), bead, 0.1);
  s.add('skirt', slab([9.1, -18.8, 4.6], [0.35, 0.45, 1.6], 0.15), bead, 0.1);
  return s.mesh(0.26, null);
}

/** Blue stripes around the hem, and down the front where the cloth overlaps. */
const sari = (a, v) => {
  const d = (1 - v) * 38, across = a - 1.15 + v * 1.1;
  return d < 4.2 ? border(d) : across > 0 && across < 0.55 ? border(across * 8) : WHITE;
};
export const rest = REST;
export const pieces = {
  body: [body],
  detail: [head, ...SIDES.flatMap(b => [() => hand(b, { style: skin, size: 0.9, wrist: 1.65 }), () => sandal(b, skin)]), rosary],
  hair: [hair],
  cloth: [() => gown({ length: 38, color: sari, pleats: 11, deep: 0.65, flare: 4.8, rows: 130, columns: 260 }), hood, veil],
};
