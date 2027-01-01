// Turns a fighter's state into joint positions. No three.js here, so the tests can check that strikes reach their boxes.
//
// The frame is the fighter's own: x points at the opponent, y up, z at the camera, with the feet at the origin.
// A pose holds the hip position, body angles, and targets for the hands and ankles. Elbows and knees are solved from those.
// Limbs ending in F are on the far side and lead the stance. Limbs ending in B are on the near side, at the rear.
import { currentMove, data, isActive } from '../sim/match.js';

const pose = (hip, [lean, twist, head, roll = 0], hf, hb, ff, fb) => ({
  hx: hip[0], hy: hip[1], lean, twist, head, roll,
  hfx: hf[0], hfy: hf[1], hfz: hf[2], hbx: hb[0], hby: hb[1], hbz: hb[2],
  ffx: ff[0], ffy: ff[1], ffz: ff[2], fbx: fb[0], fby: fb[1], fbz: fb[2],
});

const STANCE = pose([0, 41], [0.12, 0.65, 0], [21, 63, -6], [13, 56, 9], [13, 4, -7], [-13, 4, 8]);
const CROUCH = pose([-3, 23], [0.3, 0.65, -0.1], [19, 46, -6], [13, 40, 9], [13, 4, -8], [-15, 4, 9]);
const AIR = pose([0, 50], [0.25, 0.6, 0], [18, 70, -9], [8, 60, 13], [12, 24, -6], [-4, 18, 8]);
const PREJUMP = pose([0, 30], [0.4, 0.6, 0], [4, 38, -10], [-6, 36, 12], [12, 4, -7], [-12, 4, 8]);
const BLOCK = pose([-5, 39], [-0.08, 0.5, 0.1], [15, 76, -3], [14, 68, 5], [12, 4, -7], [-16, 4, 8]);
const BLOCK_LOW = pose([-6, 23], [0.15, 0.5, 0.15], [14, 55, -3], [14, 45, 5], [12, 4, -8], [-17, 4, 9]);
const HIT = pose([-7, 38], [-0.45, 0.8, -0.4], [12, 50, -12], [-4, 46, 15], [12, 4, -7], [-17, 4, 8]);
const HIT_LOW = pose([-8, 22], [-0.3, 0.8, -0.4], [10, 36, -12], [-6, 30, 15], [13, 4, -8], [-18, 4, 9]);
const LAUNCHED = pose([0, 40], [-0.2, 0.5, -0.3, 1.0], [16, 82, -12], [10, 84, 14], [10, 6, -7], [-2, 2, 8]);
const DOWN = pose([0, 9], [0, 0.9, 0, 1.5], [3, 46, -15], [-2, 20, 19], [8, -30, -7], [2, -33, 8]);
const GETUP = pose([-4, 20], [0.7, 0.6, 0.2], [18, 12, -8], [6, 24, 12], [10, 4, -8], [-14, 4, 9]);

const WIN = {
  tolliver: pose([0, 43], [-0.05, 1.1, -0.15], [14, 62, 4], [14, 62, 7], [5, 4, -7], [-5, 4, 7]),
  skarn: pose([0, 38], [-0.25, 1.2, -0.45], [20, 92, -14], [-16, 92, 14], [12, 4, -9], [-12, 4, 10]),
};

// Each attack names its striking limb, a windup pose and a strike pose. The limb's strike target comes from the hit box.
const with_ = (base, changes) => ({ ...base, ...changes });
const ATTACKS = {
  standLP: ['hf', with_(STANCE, { hfx: 9, hfy: 60, twist: 0.4 }), with_(STANCE, { hx: 3, lean: 0.2, twist: 1.0 })],
  standHP: ['hb', with_(STANCE, { hx: -4, lean: -0.05, twist: 1.2, hbx: -14, hby: 56, hbz: 16 }),
    with_(STANCE, { hx: 9, hy: 37, lean: 0.35, twist: -0.6, hfx: 10, hfy: 54, hfz: -12, ffx: 24, fbx: -16 })],
  standLK: ['ff', with_(STANCE, { hx: -3, ffx: 10, ffy: 18, lean: -0.05 }), with_(STANCE, { hx: -1, lean: -0.15, fbx: -6 })],
  standHK: ['fb', with_(STANCE, { hx: 2, fbx: 4, fby: 30, fbz: 14, twist: 0.9 }),
    with_(STANCE, { hx: 5, hy: 43, lean: -0.55, twist: -0.5, hfx: 4, hfy: 62, hfz: -14, hbx: -18, hby: 52, hbz: 14, ffx: 4 })],
  crouchLP: ['hf', with_(CROUCH, { hfx: 8, hfy: 42 }), with_(CROUCH, { twist: 1.0, lean: 0.4 })],
  crouchHP: ['hb', with_(CROUCH, { hbx: 4, hby: 18, hbz: 14, twist: 1.1, lean: 0.5 }),
    with_(STANCE, { hx: 4, hy: 42, lean: -0.05, twist: -0.6, hfx: 6, hfy: 46, hfz: -12 })],
  crouchLK: ['ff', with_(CROUCH, { ffx: 10, ffy: 12 }), with_(CROUCH, { hx: -2, lean: -0.05 })],
  crouchHK: ['fb', with_(CROUCH, { fbx: -4, fby: 8, fbz: 18, twist: 1.0 }),
    with_(CROUCH, { hx: 2, hy: 19, lean: -0.5, twist: -0.3, hfx: -8, hfy: 20, hfz: -16, hbx: -20, hby: 12, hbz: 14, ffx: 2 })],
  airLP: ['hf', with_(AIR, { hfx: 8, hfy: 66 }), with_(AIR, { hy: 46, lean: 1.0, twist: 0.9 })],
  airHP: ['hb', with_(AIR, { hbx: -8, hby: 88, hbz: 14, lean: 0 }), with_(AIR, { hy: 46, lean: 1.15, twist: -0.5, hfx: 4, hfy: 56, hfz: -16 })],
  airLK: ['ff', with_(AIR, { ffx: 14, ffy: 34 }), with_(AIR, { lean: 0.1, fbx: -2, fby: 30 })],
  airHK: ['fb', with_(AIR, { fbx: 2, fby: 34, fbz: 12 }), with_(AIR, { hx: 4, lean: -0.35, twist: -0.3, ffx: 2, ffy: 32, hbx: -16, hby: 62 })],
};
const SPECIALS = {
  tolliver: [with_(STANCE, { hx: -6, hy: 36, lean: -0.1, twist: 1.1, hfx: -6, hfy: 44, hfz: 8, hbx: -12, hby: 44, hbz: 14 }),
    with_(STANCE, { hx: 6, hy: 35, lean: 0.25, twist: 0.1, hfx: 37, hfy: 56, hfz: -5, hbx: 37, hby: 50, hbz: 6, ffx: 22, fbx: -18 })],
  skarn: [with_(CROUCH, { hx: -8, hy: 27, lean: 0.6, twist: 0.9, hfx: 2, hfy: 30, hbx: -18, hby: 34, hbz: 16 }),
    with_(STANCE, { hx: 0, hy: 33, lean: 1.0, twist: 0.3, head: -0.5, hfx: 30, hfy: 42, hfz: -12, hbx: -12, hby: 40, hbz: 18 })],
};

const KEYS = Object.keys(STANCE);
export function blend(a, b, k) {
  const out = {};
  for (const key of KEYS) out[key] = a[key] + (b[key] - a[key]) * k;
  return out;
}
const ease = k => k * k * (3 - 2 * k);
const clamp01 = k => Math.max(0, Math.min(1, k));

/** Where the striking hand or ankle goes, so that the fist or foot fills the far end of the hit box. */
function strikePose(name, mv) {
  const [limb, , strike] = ATTACKS[name];
  const reach = limb[0] === 'f' ? 7 : 4;
  const height = name === 'crouchHP' ? 0.78 : limb[0] === 'f' && mv.hit.y < 2 ? 0.4 : 0.5;
  return { ...strike, [limb + 'x']: mv.hit.x + mv.hit.w - reach, [limb + 'y']: mv.hit.y + mv.hit.h * height, [limb + 'z']: 0 };
}

function attackPose(f, mv) {
  const rest = f.y > 0 ? AIR : f.move.startsWith('crouch') ? CROUCH : STANCE;
  const [windup, strike] = f.move === 'special' ? SPECIALS[f.id] : [ATTACKS[f.move][1], strikePose(f.move, mv)];
  const cocked = mv.startup * 0.55;
  if (f.t < cocked) return blend(rest, windup, ease(clamp01((f.t + 1) / cocked)));
  if (f.t < mv.startup) return blend(windup, strike, clamp01((f.t - cocked + 1) / (mv.startup - cocked)));
  if (isActive(f)) return mv.rush && !f.touched ? run(strike, f.t, 20, 0.75) : strike;
  const back = clamp01((f.t - mv.startup - mv.active) / Math.max(1, mv.recovery));
  return blend(strike, rest, ease(clamp01(back * 1.5 - 0.35)));
}

function run(base, t, stride, speed) {
  const s = Math.sin(t * speed), c = Math.cos(t * speed);
  return with_(base, {
    ffx: base.hx + s * stride, ffy: 4 + Math.max(0, c) * 9, fbx: base.hx - s * stride, fby: 4 + Math.max(0, -c) * 9,
    hy: base.hy + Math.abs(c) * 1.5,
  });
}

function walk(t, dir) {
  const a = t * 0.19 * dir, s = Math.sin(a), c = Math.cos(a) * dir;
  return with_(STANCE, {
    ffx: 11 + s * 8, ffy: 4 + Math.max(0, c) * 5, fbx: -11 - s * 8, fby: 4 + Math.max(0, -c) * 5,
    hy: 40 + Math.abs(s) * 1.5, hfy: 62 + s * 1.5, hby: 56 - s * 1.5,
  });
}

/** The pose that a fighter's current state calls for. time is in steps and only drives breathing. */
export function targetPose(f, time = 0) {
  const breath = Math.sin(time * 0.07);
  switch (f.state) {
    case 'attack': return attackPose(f, currentMove(f));
    case 'walkF': return walk(f.t, 1);
    case 'walkB': return walk(f.t, -1);
    case 'crouch': return with_(CROUCH, { hfy: 46 + breath, hby: 40 + breath });
    case 'prejump': case 'landing': return PREJUMP;
    case 'air': return blend(AIR, with_(AIR, { ffy: 8, fby: 4, ffx: 9, fbx: -7 }), clamp01(-f.vy / data(f).jump));
    case 'block': return f.crouching ? BLOCK_LOW : BLOCK;
    case 'hit': return f.crouching ? HIT_LOW : HIT;
    case 'launched': return with_(LAUNCHED, { roll: f.vy > 0 ? 0.8 : 1.35, hy: f.vy > 0 ? 36 : 22 });
    case 'down': return DOWN;
    case 'getup': return f.t < 9 ? GETUP : CROUCH;
    case 'win': return with_(WIN[f.id], { hby: WIN[f.id].hby + breath * 2, hfy: WIN[f.id].hfy + breath * 2 });
    default: return with_(STANCE, { hy: 41 + breath * 0.8, hfy: 63 + breath * 1.4, hby: 56 + breath * 1.4 });
  }
}

/** How fast the drawn pose should follow the target pose, per step. */
export const followRate = f => (f.state === 'attack' ? 0.8 : f.state === 'hit' || f.state === 'block' ? 0.6 : 0.3);

export const BONES = { thigh: 21.5, shin: 21.5, arm: 15.5, forearm: 16, torso: 25, neck: 14, shoulder: 9.5, pelvis: 5.5 };
const STRETCH = 1.12;
export const SIZE = { tolliver: 1, skarn: 1.05 };

const len = v => Math.hypot(v[0], v[1], v[2]);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const along = (a, d, k) => [a[0] + d[0] * k, a[1] + d[1] * k, a[2] + d[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Middle and end joints of a two-bone limb from a toward target, bent toward hint. */
function solveLimb(a, target, l1, l2, hint) {
  const to = sub(target, a), wanted = Math.max(len(to), 0.01);
  const unit = to.map(c => c / wanted);
  const scale = Math.max(1, Math.min(STRETCH, wanted / (l1 + l2)));
  l1 *= scale;
  l2 *= scale;
  const d = Math.max(Math.abs(l1 - l2) + 0.5, Math.min(l1 + l2 - 0.01, wanted));
  const first = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const bend = Math.sqrt(Math.max(0, l1 * l1 - first * first));
  let n = along(hint, unit, -dot(hint, unit));
  n = n.map(c => c / Math.max(len(n), 0.001));
  return [along(along(a, unit, first), n, bend), along(a, unit, d)];
}

/** Every joint of a pose, in the fighter's frame. */
export function solve(p, id) {
  const s = SIZE[id], B = Object.fromEntries(Object.entries(BONES).map(([k, v]) => [k, v * s]));
  const tw = p.twist, hipTw = tw * 0.5;
  const limbs = (hx) => {
    const hip = [hx, p.hy * (p.roll ? 1 : s), 0];
    const chest = along(hip, [Math.sin(p.lean), Math.cos(p.lean), 0], B.torso);
    const side = (c, t, w, sign) => [c[0] - sign * Math.sin(t) * w, c[1], sign * Math.cos(t) * w];
    return {
      hip, chest,
      shoulderF: side(chest, tw, B.shoulder, -1), shoulderB: side(chest, tw, B.shoulder, 1),
      pelvisF: side(hip, hipTw, B.pelvis, -1), pelvisB: side(hip, hipTw, B.pelvis, 1),
    };
  };
  const goal = { hf: [p.hfx, p.hfy, p.hfz], hb: [p.hbx, p.hby, p.hbz], ff: [p.ffx, p.ffy, p.ffz], fb: [p.fbx, p.fby, p.fbz] };
  const j = limbs(p.hx);
  [j.elbowF, j.handF] = solveLimb(j.shoulderF, goal.hf, B.arm, B.forearm, [-0.5, -1, -0.5]);
  [j.elbowB, j.handB] = solveLimb(j.shoulderB, goal.hb, B.arm, B.forearm, [-0.5, -1, 0.6]);
  [j.kneeF, j.ankleF] = solveLimb(j.pelvisF, goal.ff, B.thigh, B.shin, [1, 0.25, -0.15]);
  [j.kneeB, j.ankleB] = solveLimb(j.pelvisB, goal.fb, B.thigh, B.shin, [1, 0.25, 0.3]);
  const nod = p.lean * 0.5 + p.head;
  j.head = along(j.chest, [Math.sin(nod), Math.cos(nod), 0], B.neck);
  if (p.roll) {
    const c = Math.cos(p.roll), n = Math.sin(p.roll), h = j.hip;
    for (const key of Object.keys(j)) {
      const [x, y, z] = sub(j[key], h);
      j[key] = [h[0] + x * c - y * n, Math.max(3, h[1] + x * n + y * c), z];
    }
  }
  return j;
}

/** The joint that strikes in a move, for the tests. */
export const strikingJoint = move => ({ hf: 'handF', hb: 'handB', ff: 'ankleF', fb: 'ankleB' })[ATTACKS[move][0]];
