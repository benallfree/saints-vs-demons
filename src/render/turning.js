// Follows one fighter from step to step: moves the drawn pose toward the pose that the match calls for, and turns the body
// around when the fighter changes sides. No three.js here, so the tests can run it.
//
// The match changes sides at once. The drawn body needs a few steps, and passes with its chest toward the camera.
import { currentMove } from '../sim/match.js';
import { blend, followRate, targetPose } from './poses.js';

/** How many steps a turn takes when the fighter is free, and at most when it attacks, blocks or is hit. */
export const TURN_STEPS = 10, HURRIED_STEPS = 4;
const HURRIED = new Set(['attack', 'block', 'hit', 'launched']);

const clamp01 = k => Math.max(0, Math.min(1, k));
/** The angle of the body at a point of the turn: 0 faces right, and half a circle faces left. */
export const yawAt = turn => Math.PI * turn * turn * (3 - 2 * turn);
/** Where a point of the fighter's own frame is on the stage. body has the yaw. */
export const onStage = ([x, y, z], f, { yaw }) => [f.x + x * Math.cos(yaw) - z * Math.sin(yaw), f.y + y, x * Math.sin(yaw) + z * Math.cos(yaw)];
/** Moves a turn from 0 (right) or 1 (left) on toward the side that is faced now. */
export const turnOn = (turn, facing, steps) => clamp01(turn + (facing < 0 ? 1 : -1) / steps);

/** True while a fighter can't be seen during its special move. */
export function isHidden(f) {
  const hidden = currentMove(f)?.hidden;
  return !!hidden && f.t >= hidden[0] && f.t < hidden[1];
}

/** Sets the feet down one after the other during a turn. They would slide around like a statue's otherwise. */
export function withSteps(pose, turn) {
  if (turn <= 0 || turn >= 1) return pose;
  const out = { ...pose, hy: pose.hy - 1.5 * Math.sin(Math.PI * turn) };
  for (const [b, late] of [['F', 0], ['B', 0.2]]) {
    const own = clamp01((turn - late) / 0.8), a = yawAt(own) - yawAt(turn), c = Math.cos(a), s = Math.sin(a), k = 'f' + b.toLowerCase();
    Object.assign(out, { [k + 'x']: pose[k + 'x'] * c - pose[k + 'z'] * s, [k + 'z']: pose[k + 'x'] * s + pose[k + 'z'] * c, [k + 'y']: pose[k + 'y'] + 4 * Math.sin(Math.PI * own), ['step' + b]: a });
  }
  return out;
}

export class Follower {
  constructor(f, time = 0) {
    this.held = targetPose(f, time);
    this.turn = f.facing < 0 ? 1 : 0;
  }

  /** One step of the match. */
  step(f, time) {
    this.held = blend(this.held, targetPose(f, time), followRate(f));
    this.turn = turnOn(this.turn, f.facing, isHidden(f) ? 1 : HURRIED.has(f.state) ? HURRIED_STEPS : TURN_STEPS);
  }

  /** The pose to draw, in the frame of a body that is turned by yaw. */
  get pose() { return withSteps(this.held, this.turn); }
  get yaw() { return yawAt(this.turn); }
}
