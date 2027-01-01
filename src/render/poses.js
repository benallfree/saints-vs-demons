// Turns a fighter's state into joint positions. No three.js here, so the tests can check that strikes reach their boxes.
//
// The frame is the fighter's own: x points at the opponent, y up, z to the fighter's right, with the feet at the origin.
// Poses are written for a fighter who faces right, whose right side is toward the camera. "Near" and "far" mean that view.
// facingLeft() changes them for the other side, where the body is turned around and its left side is toward the camera.
// A pose holds the hip position, body angles, and targets for the hands and ankles. Elbows and knees are solved from those.
// weapon is the angle of a sword in the near hand: 0 points at the opponent, and a quarter turn points up. staff leans a pole
// in the far hand forward. lift raises the near elbow, from 0 to 1. palmF and fingersF say where the far hand's palm and
// fingers point, and palmB and fingersB those of the near hand. Without fingers, a hand is in line with its forearm.
// Limbs ending in F are the left ones, on the far side, and lead the stance. Limbs ending in B are the right ones, at the rear.
// close turns the chest away from the camera for a fighter who faces left, where an arm needs the room.
// side is 1 for a fighter who faces right and -1 for left. stepF and stepB turn a foot ahead of the body during a turn.
import { currentMove, data, isActive } from '../sim/match.js';

const pose = (hip, [lean, twist, head, roll = 0], hf, hb, ff, fb, weapon = 0.7) => ({
  hx: hip[0], hy: hip[1], lean, twist, head, roll, weapon,
  hfx: hf[0], hfy: hf[1], hfz: hf[2], hbx: hb[0], hby: hb[1], hbz: hb[2],
  ffx: ff[0], ffy: ff[1], ffz: ff[2], fbx: fb[0], fby: fb[1], fbz: fb[2], staff: 0, lift: 0, side: 1, close: 0, stepF: 0, stepB: 0, ...aim(),
});
/** The keys for the directions of both hands, each as [palm, fingers]. */
function aim(far = [], near = []) {
  const out = {};
  for (const [b, [palm = [0, 0, 0], fingers = [0, 0, 0]]] of [['F', far], ['B', near]]) for (const k of [0, 1, 2]) Object.assign(out, { ['palm' + b + k]: palm[k], ['fingers' + b + k]: fingers[k] });
  return out;
}

const STANCE = pose([0, 41], [0.12, 0.65, 0], [21, 63, -6], [13, 56, 9], [13, 4, -7], [-13, 4, 8]);
const CROUCH = pose([-3, 23], [0.3, 0.65, -0.1], [19, 46, -6], [13, 40, 9], [13, 4, -8], [-15, 4, 9]);
const AIR = pose([0, 50], [0.25, 0.6, 0], [18, 70, -9], [8, 60, 13], [12, 24, -6], [-4, 18, 8]);
const PREJUMP = pose([0, 30], [0.4, 0.6, 0], [4, 38, -10], [-6, 36, 12], [12, 4, -7], [-12, 4, 8]);
const BLOCK = pose([-5, 39], [-0.08, 0.5, 0.1], [15, 76, -3], [14, 68, 5], [12, 4, -7], [-16, 4, 8], 1.9);
const BLOCK_LOW = pose([-6, 23], [0.15, 0.5, 0.15], [14, 55, -3], [14, 45, 5], [12, 4, -8], [-17, 4, 9], 1.9);
const HIT = pose([-7, 38], [-0.45, 0.8, -0.4], [12, 50, -12], [-4, 46, 15], [12, 4, -7], [-17, 4, 8]);
const HIT_LOW = pose([-8, 22], [-0.3, 0.8, -0.4], [10, 36, -12], [-6, 30, 15], [13, 4, -8], [-18, 4, 9]);
const LAUNCHED = pose([0, 40], [-0.2, 0.5, -0.3, 1.0], [16, 82, -12], [10, 84, 14], [10, 6, -7], [-2, 2, 8]);
const DOWN = pose([0, 9], [0, 0.9, 0, 1.5], [3, 46, -15], [-2, 20, 19], [8, -30, -7], [2, -33, 8], 0.06);
DOWN.lift = 1;
PREJUMP.close = 0.15;
const GETUP = pose([-4, 20], [0.7, 0.6, 0.2], [20, 15, -14], [6, 24, 12], [10, 4, -8], [-14, 4, 9]);

const with_ = (base, ...changes) => Object.assign({}, base, ...changes);
// Palms pressed together, and a hand on the heart beside a raised one.
const PRAYING = aim([[0, 0, 1], [0.35, 1, 0]], [[0, 0, -1], [0.35, 1, 0]]);
const BLESSING = aim([[1, 0, 0.25], [0.15, 1, 0]], [[-1, 0, -0.5], [0.3, 0.35, -1]]);

// A Shaolin bow stance: feet wide, knees bent, one open palm raised to the opponent and the other chambered at the hip.
const PIO_STANCE = pose([0, 35], [0.04, 0.55, 0], [22, 62, -4], [4, 44, 13], [16, 4, -8], [-14, 4, 9]);
// A kickboxer's guard: hands high and open, chin tucked, weight on the balls of the feet, ready to rock in the ginga.
const FRANCIS_STANCE = pose([0, 40], [0.14, 0.6, 0.12], [22, 70, -5], [12, 68, 8], [12, 4, -7], [-12, 4, 8]);

// How each saint stands. Bernard and Skarn use the first stance above.
const STANCES = {
  teresa: with_(pose([0, 42], [0.2, 0.55, 0.12], [15, 65, -0.7], [15, 65, 0.7], [8, 4, -6], [-9, 4, 7]), PRAYING),
  joan: pose([0, 41], [0.04, 0.7, 0], [22, 64, -11], [15, 50, 13], [14, 4, -8], [-14, 4, 9], 0.6),
  michael: pose([-1, 39], [-0.03, 0.75, 0.05], [27, 79, -10], [9, 47, 17], [18, 4, -9], [-17, 4, 10], 0.3),
  pio: with_(PIO_STANCE, aim([[1, 0.05, 0.25], [0.15, 1, 0]], [[0.2, 1, 0.1], [1, 0.15, 0]])),
  patrick: pose([0, 42.5], [0, 0.65, 0], [23, 62, -10], [14, 77, 14], [9, 4, -7], [-10, 4, 8]),
  francis: with_(FRANCIS_STANCE, aim([[1, 0.05, 0.25], [0.2, 1, 0]], [[1, 0.05, -0.25], [0.2, 1, 0]])),
};
const stance = f => STANCES[f.id] ?? STANCE;

const WIN = {
  teresa: with_(pose([0, 42], [0.15, 1.1, 0.25], [14, 64, 2.8], [14, 64, 4.2], [4, 4, -6], [-5, 4, 6]), PRAYING),
  joan: pose([0, 42], [-0.08, 1.1, -0.2], [14, 82, -12], [6, 84, 16], [10, 4, -8], [-10, 4, 9], 1.5),
  michael: pose([0, 42], [-0.1, 1.15, -0.15], [20, 52, -12], [4, 90, 16], [11, 4, -8], [-11, 4, 9], 1.45),
  pio: with_(pose([0, 42], [0.12, 1.1, 0.1], [18, 80, -4], [12, 60, 8], [5, 4, -7], [-5, 4, 7]), BLESSING),
  patrick: pose([0, 43], [-0.05, 1.1, -0.1], [18, 68, -8], [10, 86, 14], [6, 4, -7], [-6, 4, 7]),
  francis: with_(pose([0, 43], [-0.1, 1.2, -0.25], [20, 86, -18], [-10, 84, 20], [6, 4, -7], [-6, 4, 7]), aim([[0.2, 0.7, 0.6]], [[0.4, 0.7, -0.6]])),
  bernard: pose([0, 43], [-0.05, 1.1, -0.15], [14, 62, 0.5], [14, 62, 7.5], [5, 4, -7], [-5, 4, 7]),
  skarn: with_(pose([0, 38], [-0.25, 1.2, -0.45], [20, 92, -14], [-16, 92, 14], [12, 4, -9], [-12, 4, 10]), aim([[0.5, 0.2, 0.8]], [[0.5, 0.2, -0.8]])),
};

// Each attack names its striking limb, a windup pose and a strike pose. The limb's strike target comes from the hit box.
const ATTACKS = {
  standLP: ['hf', with_(STANCE, { hfx: 15, hfy: 60, hfz: -9, twist: 0.4 }), with_(STANCE, { hx: 3, lean: 0.2, twist: 1.0 })],
  standHP: ['hb', with_(STANCE, { hx: -4, lean: -0.05, twist: 1.2, hbx: -14, hby: 56, hbz: 16, weapon: 2.3 }),
    with_(STANCE, { hx: 9, hy: 37, lean: 0.35, twist: -0.6, weapon: 0.02, hfx: 10, hfy: 54, hfz: -12, ffx: 24, fbx: -16 })],
  standLK: ['ff', with_(STANCE, { hx: -3, ffx: 10, ffy: 18, lean: -0.05 }), with_(STANCE, { hx: -1, lean: -0.15, fbx: -6 })],
  // A side kick: the body turns its right side to the opponent, the knee chambers, then the heel drives out.
  standHK: ['fb', with_(STANCE, { hx: -2, hy: 40, lean: -0.1, twist: -1.0, fbx: 10, fby: 30, fbz: 8, ffx: 2, hfx: -4, hfy: 56, hfz: -14, hbx: 16, hby: 62, hbz: 10, weapon: 2.3 }),
    with_(STANCE, { hx: 8, hy: 42, lean: -0.35, twist: -1.45, hfx: -12, hfy: 54, hfz: -14, hbx: 18, hby: 60, hbz: 10, ffx: -4, weapon: 2.3 })],
  crouchLP: ['hf', with_(CROUCH, { hfx: 15, hfy: 42, hfz: -9 }), with_(CROUCH, { twist: 1.0, lean: 0.4 })],
  crouchHP: ['hb', with_(CROUCH, { hbx: 4, hby: 18, hbz: 14, twist: 1.1, lean: 0.5, weapon: 0.1 }),
    with_(STANCE, { hx: 4, hy: 42, lean: -0.05, twist: -0.6, weapon: 1.2, hfx: 6, hfy: 46, hfz: -12 })],
  crouchLK: ['ff', with_(CROUCH, { ffx: 10, ffy: 12 }), with_(CROUCH, { hx: -2, lean: -0.05 })],
  crouchHK: ['fb', with_(CROUCH, { fbx: -4, fby: 8, fbz: 18, twist: 1.0 }),
    with_(CROUCH, { hx: 2, hy: 19, lean: -0.5, twist: -0.3, hfx: -8, hfy: 20, hfz: -16, hbx: -20, hby: 12, hbz: 14, ffx: 2, weapon: 0.3 })],
  airLP: ['hf', with_(AIR, { hfx: 14, hfy: 63, hfz: -11 }), with_(AIR, { hy: 46, lean: 1.0, twist: 0.9, weapon: -0.2, close: 0.5 })],
  airHP: ['hb', with_(AIR, { hbx: -8, hby: 88, hbz: 14, lean: 0, weapon: 0.8 }), with_(AIR, { hy: 46, lean: 1.15, twist: -0.5, weapon: -0.35, hfx: 4, hfy: 56, hfz: -16 })],
  airLK: ['ff', with_(AIR, { ffx: 14, ffy: 34 }), with_(AIR, { lean: 0.1, fbx: -2, fby: 30 })],
  airHK: ['fb', with_(AIR, { fbx: 2, fby: 34, fbz: 12 }), with_(AIR, { hx: 4, lean: -0.35, twist: -0.3, ffx: 2, ffy: 32, hbx: -16, hby: 62, weapon: 2.3 })],
};
/** A sword reaches further than a fist, so the body stays back. */
const BLADED = { standHP: { hx: 4, lean: -0.1, twist: 0, lift: 0, close: 0.6 }, crouchHP: { lean: -0.2, twist: -0.2 } };
// Pio fights like a Shaolin monk: a low bow stance, one palm pushing out while the other stays chambered at the hip, and
// snap kicks from the same stance. Francis fights like a kickboxer with a capoeira sway: hands high, a jab and a cross,
// low kicks, and a spinning sweep from the crouch. Each keeps the limb the shared move strikes with.
const OWN_ATTACKS = {
  pio: {
    standLP: ['hf', with_(PIO_STANCE, { hx: -2, twist: 0.75, hfx: 10, hfy: 54, hfz: -5, hbx: 2, hby: 44, hbz: 13 }),
      with_(PIO_STANCE, { hx: 5, hy: 34, lean: 0.16, twist: 0.95, hbx: 2, hby: 42, hbz: 13, ffx: 19 })],
    standHP: ['hb', with_(PIO_STANCE, { hx: -4, hy: 34, lean: 0, twist: 0.85, hbx: -8, hby: 46, hbz: 14, hfx: 20, hfy: 60, hfz: -4 }),
      with_(PIO_STANCE, { hx: 10, hy: 33, lean: 0.3, twist: -0.75, hfx: 4, hfy: 46, hfz: -12, ffx: 26, fbx: -18 })],
    standLK: ['ff', with_(PIO_STANCE, { hx: -2, ffx: 12, ffy: 26, lean: 0.04, hfx: 16, hfy: 60, hfz: -4, hbx: 4, hby: 44, hbz: 13 }),
      with_(PIO_STANCE, { hx: 0, hy: 36, lean: -0.12, fbx: -12, hfx: 14, hfy: 58, hfz: -6, hbx: 2, hby: 44, hbz: 13 })],
    crouchLP: ['hf', with_(CROUCH, { hfx: 14, hfy: 40, hfz: -8, hbx: 4, hby: 32, hbz: 12, twist: 0.5 }),
      with_(CROUCH, { twist: 0.95, lean: 0.35, hbx: 4, hby: 30, hbz: 12 })],
    crouchHP: ['hb', with_(CROUCH, { hbx: 4, hby: 18, hbz: 14, twist: 0.9, lean: 0.45, hfx: 16, hfy: 40, hfz: -6 }),
      with_(PIO_STANCE, { hx: 5, hy: 37, lean: 0, twist: -0.7, hfx: 4, hfy: 44, hfz: -12, ffx: 19, fbx: -15 })],
    crouchLK: ['ff', with_(CROUCH, { ffx: 10, ffy: 12, hfx: 16, hfy: 40, hfz: -6, hbx: 4, hby: 32, hbz: 12 }),
      with_(CROUCH, { hx: -2, lean: -0.05, hbx: 4, hby: 32, hbz: 12 })],
    crouchHK: ['fb', with_(CROUCH, { fbx: -4, fby: 8, fbz: 18, twist: 1.0, hfx: 16, hfy: 40, hfz: -6, hbx: 4, hby: 32, hbz: 12 }),
      with_(CROUCH, { hx: 2, hy: 19, lean: -0.5, twist: -0.3, hfx: -8, hfy: 20, hfz: -16, hbx: -20, hby: 12, hbz: 14, ffx: 2 })],
    airLP: ['hf', with_(AIR, { hfx: 12, hfy: 66, hfz: -8, hbx: 4, hby: 52, hbz: 12 }),
      with_(AIR, { hy: 46, lean: 0.9, twist: 0.9, hbx: 4, hby: 52, hbz: 12, close: 0.5 })],
    airHP: ['hb', with_(AIR, { hbx: -6, hby: 84, hbz: 14, lean: 0, hfx: 14, hfy: 66, hfz: -8 }),
      with_(AIR, { hy: 46, lean: 1.0, twist: -0.5, hfx: 4, hfy: 56, hfz: -16 })],
    airLK: ['ff', with_(AIR, { ffx: 12, ffy: 36, hfx: 14, hfy: 66, hfz: -8, hbx: 4, hby: 52, hbz: 12 }),
      with_(AIR, { lean: 0.05, fbx: -2, fby: 30, hfx: 14, hfy: 66, hfz: -8, hbx: 4, hby: 52, hbz: 12 })],
    airHK: ['fb', with_(AIR, { fbx: 2, fby: 34, fbz: 12, twist: -0.8, hfx: 14, hfy: 66, hfz: -8, hbx: 4, hby: 52, hbz: 12 }),
      with_(AIR, { hx: 4, lean: -0.35, twist: -1.2, ffx: 2, ffy: 32, hfx: -10, hfy: 60, hfz: -14, hbx: 14, hby: 60, hbz: 10 })],
  },
  francis: {
    standLP: ['hf', with_(FRANCIS_STANCE, { hx: -2, twist: 0.7, hfx: 12, hfy: 66, hfz: -5, hbx: 10, hby: 64, hbz: 8 }),
      with_(FRANCIS_STANCE, { hx: 4, lean: 0.2, twist: 0.95, hbx: 10, hby: 62, hbz: 8, ffx: 18 })],
    standHP: ['hb', with_(FRANCIS_STANCE, { hx: -4, hy: 39, lean: 0.05, twist: 0.85, hbx: 6, hby: 62, hbz: 10, hfx: 18, hfy: 64, hfz: -5 }),
      with_(FRANCIS_STANCE, { hx: 9, hy: 37, lean: 0.32, twist: -0.75, hfx: 22, hfy: 68, hfz: -4, ffx: 24, fbx: -16, fby: 6, fbz: 14 })],
    standLK: ['ff', with_(FRANCIS_STANCE, { hx: -2, ffx: 12, ffy: 26, lean: 0.05, hfx: 14, hfy: 66, hfz: -5, hbx: 10, hby: 64, hbz: 8 }),
      with_(FRANCIS_STANCE, { hx: 0, hy: 39, lean: -0.15, fbx: -12, hfx: 12, hfy: 64, hfz: -6, hbx: 10, hby: 62, hbz: 8 })],
    crouchLP: ['hf', with_(CROUCH, { hfx: 14, hfy: 42, hfz: -8, hbx: 10, hby: 38, hbz: 8 }),
      with_(CROUCH, { twist: 0.9, lean: 0.4, hbx: 10, hby: 36, hbz: 8 })],
    crouchHP: ['hb', with_(CROUCH, { hbx: 4, hby: 18, hbz: 14, twist: 1.0, lean: 0.5, hfx: 14, hfy: 42, hfz: -6 }),
      with_(FRANCIS_STANCE, { hx: 4, hy: 39, lean: -0.05, twist: -0.6, hfx: 8, hfy: 48, hfz: -12, ffx: 18, fbx: -12 })],
    crouchLK: ['ff', with_(CROUCH, { ffx: 10, ffy: 12, hfx: 14, hfy: 42, hfz: -6, hbx: 10, hby: 36, hbz: 8 }),
      with_(CROUCH, { hx: -2, lean: -0.05, hfx: 12, hfy: 42, hfz: -6, hbx: 10, hby: 36, hbz: 8 })],
    crouchHK: ['fb', with_(CROUCH, { fbx: -4, fby: 8, fbz: 18, twist: 1.0, hfx: 14, hfy: 42, hfz: -6, hbx: 10, hby: 36, hbz: 8 }),
      with_(CROUCH, { hx: 2, hy: 19, lean: -0.5, twist: -0.3, hfx: -8, hfy: 20, hfz: -16, hbx: -20, hby: 12, hbz: 14, ffx: 2 })],
    airLP: ['hf', with_(AIR, { hfx: 12, hfy: 68, hfz: -6, hbx: 10, hby: 60, hbz: 8 }),
      with_(AIR, { hy: 46, lean: 0.9, twist: 0.9, hbx: 10, hby: 60, hbz: 8, close: 0.5 })],
    airHP: ['hb', with_(AIR, { hbx: -6, hby: 84, hbz: 14, lean: 0, hfx: 14, hfy: 66, hfz: -8 }),
      with_(AIR, { hy: 46, lean: 1.0, twist: -0.5, hfx: 6, hfy: 58, hfz: -14 })],
    airLK: ['ff', with_(AIR, { ffx: 12, ffy: 36, hfx: 14, hfy: 66, hfz: -8, hbx: 10, hby: 60, hbz: 8 }),
      with_(AIR, { lean: 0.05, fbx: -2, fby: 30, hfx: 14, hfy: 66, hfz: -8, hbx: 10, hby: 60, hbz: 8 })],
    airHK: ['fb', with_(AIR, { fbx: 2, fby: 34, fbz: 12, twist: -0.8, hfx: 12, hfy: 66, hfz: -8, hbx: 10, hby: 60, hbz: 8 }),
      with_(AIR, { hx: 4, lean: -0.35, twist: -1.2, ffx: 2, ffy: 32, hfx: -10, hfy: 60, hfz: -14, hbx: 14, hby: 60, hbz: 10 })],
  },
};
/** The attack poses a fighter uses: their own where they have them, and the shared ones for the rest. */
const attacksOf = id => (OWN_ATTACKS[id] ? { ...ATTACKS, ...OWN_ATTACKS[id] } : ATTACKS);
const SPECIALS = {
  teresa: [with_(STANCES.teresa, { lean: 0.4, head: 0.3, hfx: 12, hfy: 57, hbx: 12, hby: 57 }),
    with_(STANCES.teresa, { lean: 0.02, head: -0.15, hfx: 29, hfy: 68, hfz: -12, hbx: 27, hby: 66, hbz: 14 }, aim())],
  // She raises her banner, then levels it at the opponent and charges, its point leading.
  joan: [with_(STANCES.joan, { hx: -5, hy: 38, lean: 0.15, twist: 0.85, hfx: 6, hfy: 64, hfz: -13, staff: -0.2, hbx: -8, hby: 54, hbz: 16, weapon: 0.4, ffx: 10, fbx: -14 }),
    with_(STANCES.joan, { hx: 6, hy: 38, lean: 0.2, twist: -0.5, head: -0.1, hfx: 14, hfy: 48, hfz: -15, staff: 1.45, hbx: -14, hby: 56, hbz: 16, weapon: 2.6, ffx: 20, fbx: -16 })],
  michael: [with_(CROUCH, { hbx: 2, hby: 18, hbz: 16, twist: 1.0, lean: 0.4, weapon: 0.15 }),
    with_(AIR, { hy: 52, lean: -0.1, twist: -0.4, head: -0.3, hbx: 20, hby: 94, hbz: 2, hfx: -6, hfy: 52, hfz: -18, ffx: 8, ffy: 28, fbx: -8, fby: 4, weapon: 1.25 })],
  pio: [with_(PIO_STANCE, { hy: 34, lean: 0.3, head: 0.3, hfx: 13, hfy: 58, hfz: -0.7, hbx: 13, hby: 58, hbz: 0.7 }, PRAYING),
    with_(PIO_STANCE, { hx: 9, hy: 35, lean: 0.3, twist: -0.7, hfx: 4, hfy: 46, hfz: -12, hbx: 48, hby: 62, hbz: 0, ffx: 24, fbx: -16 })],
  patrick: [with_(STANCES.patrick, { hx: -3, lean: -0.12, hfx: 12, hfy: 88, hfz: -8, hbx: 2, hby: 62 }),
    with_(STANCES.patrick, { hx: 4, hy: 36, lean: 0.35, hfx: 28, hfy: 52, hfz: -6, hbx: -6, hby: 62, hbz: 20, ffx: 18, fbx: -14, staff: 0.3 })],
  francis: [with_(FRANCIS_STANCE, { hy: 38, lean: 0.25, hfx: 10, hfy: 52, hbx: 2, hby: 48, hbz: 18 }),
    with_(FRANCIS_STANCE, { hx: 3, lean: 0.2, twist: 0.4, hfx: 33, hfy: 66, hfz: -6, hbx: -8, hby: 56, hbz: 20, ffx: 15 }, aim([[0, -1, 0.1], [1, 0.1, 0]], [[0.2, -1, -0.4]]))],
  bernard: [with_(STANCE, { hx: -6, hy: 36, lean: -0.1, twist: 1.1, hfx: -6, hfy: 44, hfz: 8, hbx: -12, hby: 44, hbz: 14 }),
    with_(STANCE, { hx: 6, hy: 35, lean: 0.25, twist: 0.1, hfx: 37, hfy: 56, hfz: -5, hbx: 37, hby: 50, hbz: 6, ffx: 22, fbx: -18 }, aim([[0, -1, 0]], [[0, -1, 0]]))],
  skarn: [with_(CROUCH, { hx: -8, hy: 27, lean: 0.6, twist: 0.9, close: 0.2, hfx: 2, hfy: 30, hbx: -18, hby: 34, hbz: 16 }),
    with_(STANCE, { hx: 0, hy: 33, lean: 1.0, twist: 0.3, head: -0.5, hfx: 30, hfy: 42, hfz: -12, hbx: -12, hby: 40, hbz: 18 })],
};

// Where empty hands point, for the near hand as [palm, fingers]. The far hand does the same with z the other way around.
const AIMS = {
  // Knuckles lead, with the palm down. An uppercut turns the palm to the face.
  fist: { guard: [[0.2, 0, -1]], block: [[-0.8, 0, -0.6]], ahead: [[0, -1, 0]], up: [[-1, 0.4, 0]], down: [[-0.85, -0.5, 0]], loose: [[0, -0.6, -0.8]], floor: [[0, -1, -0.3]] },
  // Open hands are held up in front and push with the heel of the palm.
  open: { guard: [[1, 0.05, -0.3], [0.2, 1, 0]], block: [[1, 0.1, -0.2], [0, 1, -0.15]], ahead: [[1, 0, 0], [0, 1, 0]], up: [[0.7, 0.7, 0], [-0.6, 0.8, 0]], down: [[0.5, -0.85, 0], [0.85, 0.5, 0]], loose: [[0.3, -1, -0.2]], floor: [[0, -1, 0]] },
  // Claws rake downward, and upward with the palm up.
  claw: { guard: [[0.5, -0.8, -0.35], [0.7, 0.5, 0]], block: [[-0.8, 0, -0.6]], ahead: [[0.15, -1, 0], [1, 0.1, 0]], up: [[-0.8, 0.6, 0]], down: [[-0.85, -0.5, 0]], loose: [[0.2, -1, -0.3]], floor: [[0, -1, 0]] },
};
/** What each fighter does with the far and the near hand. A 'sword' or 'staff' hand points where its weapon says. */
export const HANDS = {
  bernard: ['fist', 'fist'], teresa: ['open', 'open'], joan: ['staff', 'sword'], michael: ['open', 'sword'], pio: ['open', 'open'], patrick: ['staff', 'open'], francis: ['open', 'open'], skarn: ['claw', 'claw'],
};
/** Points the hands that the pose itself doesn't aim. far and near name an entry of AIMS. */
function aimed(p, id, far = 'guard', near = far) {
  const sides = [[far, 0, 'F', -1], [near, 1, 'B', 1]].map(([role, i, b, q]) => {
    const own = ['palm', 'fingers'].map(n => [0, 1, 2].map(k => p[n + b + k]));
    return own[0].some(Boolean) ? own : (AIMS[HANDS[id][i]]?.[role] ?? []).map(([x, y, z]) => [x, y, z * q]);
  });
  return { ...p, ...aim(...sides) };
}

/**
 * The same pose for a fighter who faces left. The body is turned around, so the right hand is on the far side now, and each
 * hand and foot does what it does on the other side. Only the chest and the head turn further, toward the camera.
 */
function facingLeft(p, f) {
  const shown = f.state === 'win' || f.state === 'down' || f.state === 'launched';
  return { ...p, side: -1, twist: shown ? -p.twist : p.twist * 0.55 - 0.65 + p.close };
}

const KEYS = Object.keys(STANCE);
export function blend(a, b, k) {
  const out = {};
  for (const key of KEYS) out[key] = a[key] + (b[key] - a[key]) * k;
  return out;
}
const ease = k => k * k * (3 - 2 * k);
const clamp01 = k => Math.max(0, Math.min(1, k));

/** Puts the point of the sword near the far corner of the hit box. */
function bladePose(name, strike, mv, blade) {
  strike = { ...strike, ...BLADED[name] };
  const a = strike.weapon, up = a > 0.5 ? mv.hit.y + mv.hit.h - 4 : a < -0.2 ? mv.hit.y + 4 : mv.hit.y + mv.hit.h / 2;
  return { ...strike, hbx: mv.hit.x + mv.hit.w - 3 - Math.cos(a) * blade, hby: up - Math.sin(a) * blade, hbz: 2 };
}

/** Where the striking hand or ankle goes, so that the fist or foot fills the far end of the hit box. */
function strikePose(table, name, mv, blade) {
  const [limb, , strike] = table[name];
  const reach = limb[0] === 'f' ? 7 : 4;
  if (limb === 'hb' && blade) return bladePose(name, strike, mv, blade);
  const height = name === 'crouchHP' ? 0.78 : limb[0] === 'f' && mv.hit.y < 2 ? 0.4 : 0.5;
  return { ...strike, [limb + 'x']: mv.hit.x + mv.hit.w - reach, [limb + 'y']: mv.hit.y + mv.hit.h * height, [limb + 'z']: 0 };
}

/** Which way the hands point as a move strikes. */
function strikeAims(table, name) {
  const limb = table[name]?.[0], way = name.startsWith('air') ? 'down' : name === 'crouchHP' ? 'up' : 'ahead';
  return [limb === 'hf' ? way : 'guard', limb === 'hb' ? way : 'guard'];
}

function attackPose(f, mv) {
  const table = attacksOf(f.id), rest = aimed(f.y > 0 ? AIR : f.move.startsWith('crouch') ? CROUCH : stance(f), f.id);
  const [windup, strike] = (f.move === 'special' ? SPECIALS[f.id] : [table[f.move][1], strikePose(table, f.move, mv, data(f).blade)]).map((p, i) => aimed(p, f.id, ...(i ? strikeAims(table, f.move) : [])));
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

function walk(base, t, dir) {
  const a = t * 0.19 * dir, s = Math.sin(a), c = Math.cos(a) * dir;
  return with_(base, {
    ffx: 11 + s * 8, ffy: 4 + Math.max(0, c) * 5, fbx: -11 - s * 8, fby: 4 + Math.max(0, -c) * 5,
    hy: base.hy - 1 + Math.abs(s) * 1.5, hfy: base.hfy + s * 1.5, hby: base.hby - s * 1.5,
  });
}

const STATE_AIMS = { block: 'block', hit: 'loose', launched: 'loose', down: 'floor', getup: 'loose' };
/** The pose that a fighter's current state calls for. time is in steps and only drives breathing. */
export const targetPose = (f, time = 0) => {
  const p = aimed(statePose(f, time), f.id, STATE_AIMS[f.state]);
  return f.facing < 0 ? facingLeft(p, f) : p;
};

function statePose(f, time) {
  const breath = Math.sin(time * 0.07);
  switch (f.state) {
    case 'attack': return attackPose(f, currentMove(f));
    case 'walkF': return walk(stance(f), f.t, 1);
    case 'walkB': return walk(stance(f), f.t, -1);
    case 'crouch': return with_(CROUCH, { hfy: 46 + breath, hby: 40 + breath });
    case 'prejump': case 'landing': return PREJUMP;
    case 'air': return blend(AIR, with_(AIR, { ffy: 8, fby: 4, ffx: 9, fbx: -7 }), clamp01(-f.vy / data(f).jump));
    case 'block': return f.crouching ? BLOCK_LOW : BLOCK;
    case 'hit': return f.crouching ? HIT_LOW : HIT;
    case 'launched': return with_(LAUNCHED, { roll: f.vy > 0 ? 0.8 : 1.35, hy: f.vy > 0 ? 36 : 22 });
    case 'down': return DOWN;
    case 'getup': return f.t < 9 ? GETUP : CROUCH;
    case 'win': return with_(WIN[f.id], { hby: WIN[f.id].hby + breath * 2, hfy: WIN[f.id].hfy + breath * 2 });
    default: {
      const s = stance(f);
      if (f.id === 'francis') {
        // The ginga: the weight rocks from foot to foot and the hands swing across the body.
        const g = Math.sin(time * 0.11), c = Math.cos(time * 0.11);
        return with_(s, { hx: s.hx + g * 3, hy: s.hy + breath * 0.8 + Math.abs(c) * 1.2, lean: s.lean + g * 0.05, twist: s.twist - g * 0.12,
          hfx: s.hfx + g * 4, hfy: s.hfy + breath * 1.4 - c * 2, hbx: s.hbx - g * 4, hby: s.hby + breath * 1.4 + c * 2 });
      }
      return with_(s, { hy: s.hy + breath * 0.8, hfy: s.hfy + breath * 1.4, hby: s.hby + breath * 1.4 });
    }
  }
}

/** How fast the drawn pose should follow the target pose, per step. */
export const followRate = f => (f.state === 'attack' ? 0.8 : f.state === 'hit' || f.state === 'block' ? 0.6 : 0.3);

export const BONES = { thigh: 21.5, shin: 21.5, arm: 15.5, forearm: 16, torso: 25, neck: 11.6, shoulder: 9.5, pelvis: 5.5 };
const STRETCH = 1.12;
/** The heads are sculpted larger than they are drawn. At this size an adult is about seven heads tall. */
export const headSize = id => SIZE[id] * (id === 'skarn' ? 0.84 : 0.77);
export const SIZE = { bernard: 1, skarn: 1.05, teresa: 0.94, joan: 0.97, michael: 1.07, pio: 1, patrick: 1.02, francis: 1 };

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
  [j.elbowB, j.handB] = solveLimb(j.shoulderB, goal.hb, B.arm, B.forearm, [-0.5 - p.lift * 0.5, -1 + p.lift * 1.3, 0.6]);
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

// Hands and weapons

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = len(a); return l > 1e-6 ? a.map(v => v / l) : null; };
/** The part of a that is square to the unit vector b, as a unit vector, or null. */
const square = (a, b) => norm(along(a, b, -dot(a, b)));
/** Turns the unit vector a toward b by at most limit. */
function toward(a, b, limit) {
  const angle = Math.acos(Math.max(-1, Math.min(1, dot(a, b)))), side = square(b, a);
  if (angle <= limit || !side) return angle <= limit ? b : a;
  return along(a.map(v => v * Math.cos(limit)), side, Math.sin(limit));
}

/** From the elbow to the wrist, and the middle of a closed grip from the wrist, along the palm and the fingers. */
export const WRIST = 14.6, GRIP = [1.75, 4];
/** How far a wrist bends, and how far the forearm turns from its rest when the elbow is bent. A straight arm turns further, from the shoulder. */
export const BEND = 1.25, TWIST = 1.9;

/** Which way a sword or a pole points. */
export function weaponWay(p, kind) {
  const a = kind === 'sword' ? p.weapon : Math.PI / 2 + 0.05 + p.roll - p.lean * 0.35 - p.staff;
  return [Math.cos(a), Math.sin(a), 0];
}

/**
 * Both hands of a solved pose: the wrist, the unit vectors palm, fingers and thumb, and for a hand with a weapon its grip,
 * the way the weapon points and its edge. The thumb of a closed hand is on the side of the blade.
 */
export function solveHands(p, j, id) {
  const out = {};
  for (const [i, b] of [[0, 'F'], [1, 'B']]) {
    const elbow = j['elbow' + b], arm = norm(sub(j['hand' + b], elbow)), wrist = along(elbow, arm, WRIST * SIZE[id]), kind = HANDS[id][i], right = b === 'B';
    // With the arm at rest the thumb is on the side of the upper arm.
    const rest = square(sub(j['shoulder' + b], elbow), arm) ?? square([0, 1, 0], arm) ?? [0, 0, 1];
    if (kind === 'sword' || kind === 'staff') {
      // The handle lies aslant in the hand, and the wrist bends, when the blade is not square to the forearm.
      const way = weaponWay(p, kind), edge = square(along(along(arm, way, -dot(arm, way)), rest, -0.3), way) ?? [1, 0, 0];
      const lean = Math.asin(Math.max(-1, Math.min(1, dot(arm, way)))), slant = Math.max(-0.35, Math.min(0.7, lean * 0.55));
      const fingers = along(edge.map(v => v * Math.cos(slant)), way, Math.sin(slant)), thumb = along(way.map(v => v * Math.cos(slant)), edge, -Math.sin(slant));
      const palm = right ? cross(thumb, fingers) : cross(fingers, thumb), grip = along(along(wrist, palm, GRIP[0] * SIZE[id]), fingers, GRIP[1] * SIZE[id]);
      out[b] = { arm, rest, wrist, palm, fingers, thumb, way, edge, grip };
      continue;
    }
    const want = ['palm', 'fingers'].map(n => [0, 1, 2].map(k => p[n + b + k])), given = Math.min(1, len(want[1]));
    const fingers = toward(arm, norm(along(want[1], arm, 1 - given)) ?? arm, BEND);
    const palm = square(want[0], fingers) ?? square([0, -1, 0], fingers) ?? [0, 0, right ? -1 : 1];
    const upper = sub(j['shoulder' + b], elbow), straight = 1 - len(along(upper, arm, -dot(upper, arm))) / (BONES.arm * SIZE[id]);
    const ease = square(rest, fingers) ?? rest, thumb = toward(ease, right ? cross(fingers, palm) : cross(palm, fingers), TWIST + Math.max(0, straight - 0.3) * 2);
    out[b] = { arm, rest, wrist, palm: right ? cross(thumb, fingers) : cross(fingers, thumb), fingers, thumb };
  }
  return out;
}

/** The joint that strikes in a move, for the tests. */
export const strikingJoint = move => ({ hf: 'handF', hb: 'handB', ff: 'ankleF', fb: 'ankleB' })[ATTACKS[move][0]];
