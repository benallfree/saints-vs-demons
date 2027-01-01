// What a character can do in the character browser. No three.js here, so the tests can run it.
//
// Every move is recorded from the real match rules, one frame for each step, so that it has the poses and the timing of a
// fight. The steps in which a hit stops both fighters are left out.
import { Follower, isHidden, yawAt } from '../render/turning.js';
import { FIGHTERS, SAINTS } from '../sim/fighters.js';
import { DOWN, HK, HP, LEFT, LK, LP, RIGHT, SP, UP } from '../sim/input.js';
import { createMatch, currentMove, data, METER_MAX, STAGE_W, stepMatch } from '../sim/match.js';

export const CHARACTERS = [...SAINTS, 'skarn', 'wolf'];
export const titleOf = id => FIGHTERS[id]?.title ?? "Francis's wolf";

// Directions relative to the opponent, which become left and right when the move is recorded.
const AWAY = 1 << 10, TOWARD = 1 << 11;
/** When the opponent changes sides and when it comes back, in the move that turns around. */
const CROSSINGS = [10, 50];
/** Standing steps before and after a move, so that it begins and ends at rest. */
const LEAD = 10, TAIL = 25;

// A move is a list of [first step, number of steps, buttons]. foe is an attack by an opponent who stands close.
const press = (button, before = []) => [...before, [before.length ? 30 : LEAD, 1, button]];
const ducked = [[LEAD, 70, DOWN]];
const jumped = [[LEAD, 1, UP]];
const struck = (name, button, more = {}) => ({ name, foe: button, keys: [], ...more });

const FIGHTER_MOVES = {
  idle: { name: 'Stand', loop: 90, keys: [] },
  walkF: { name: 'Walk forward', loop: 33, keys: [[0, 999, TOWARD]] },
  walkB: { name: 'Walk back', loop: 33, keys: [[0, 999, AWAY]] },
  crouch: { name: 'Crouch', keys: [[LEAD, 60, DOWN]] },
  jump: { name: 'Jump', keys: jumped },
  jumpF: { name: 'Jump forward', keys: [[LEAD, 1, UP | TOWARD]] },
  jumpB: { name: 'Jump back', keys: [[LEAD, 1, UP | AWAY]] },
  special: { name: 'Special move', keys: press(SP) },
  standLP: { name: 'Light punch', keys: press(LP) },
  standHP: { name: 'Heavy punch', keys: press(HP) },
  standLK: { name: 'Light kick', keys: press(LK) },
  standHK: { name: 'Heavy kick', keys: press(HK) },
  crouchLP: { name: 'Crouching light punch', keys: press(LP, ducked) },
  crouchHP: { name: 'Crouching heavy punch', keys: press(HP, ducked) },
  crouchLK: { name: 'Crouching light kick', keys: press(LK, ducked) },
  crouchHK: { name: 'Crouching heavy kick', keys: press(HK, ducked) },
  airLP: { name: 'Jumping light punch', keys: press(LP, jumped) },
  airHP: { name: 'Jumping heavy punch', keys: press(HP, jumped) },
  airLK: { name: 'Jumping light kick', keys: press(LK, jumped) },
  airHK: { name: 'Jumping heavy kick', keys: press(HK, jumped) },
  block: struck('Block', HP, { blocks: true }),
  blockLow: struck('Crouching block', HP, { blocks: true, keys: ducked }),
  hit: struck('Hit', HP),
  hitLow: struck('Hit while crouching', HP, { keys: ducked }),
  knockdown: struck('Knocked down', DOWN | HK),
  ko: struck('Knocked out', HP, { ko: true }),
  turn: { name: 'Turn around', keys: [], turns: true },
  win: { name: 'Win', keys: [], wins: true },
};
const WOLF_MOVES = {
  idle: { name: 'Stand', loop: 370, speed: 0 },
  trot: { name: 'Run slowly', loop: 15, speed: 2 },
  run: { name: 'Run', loop: 15, speed: FIGHTERS.francis.moves.special.shot.speed },
};
const movesOf = id => (id === 'wolf' ? WOLF_MOVES : FIGHTER_MOVES);

/** The moves of a character as [id, name]. */
export const moveList = id => Object.entries(movesOf(id)).map(([key, m]) => [key, key === 'special' ? `${m.name}: ${FIGHTERS[id].specialName.toLowerCase()}` : m.name]);
export const hasMove = (id, move) => Object.hasOwn(movesOf(id), move);

/**
 * Records a move. Each frame has the fighter's state in f, the height y, and x, how far it has moved toward the side that it
 * faced at the start. facing in f is 1 while it faces that side.
 * travel is how far the whole move goes. loop is true if the last frame leads into the first.
 */
export function record(id, move) {
  const spec = movesOf(id)[move];
  if (id === 'wolf') {
    const frames = Array.from({ length: spec.loop }, (_, i) => ({ speed: spec.speed, x: i * spec.speed, y: 0 }));
    return { loop: true, travel: spec.loop * spec.speed, frames };
  }
  const side = id === 'skarn' ? 1 : 0, m = createMatch({ saint: side ? 'tolliver' : id }), gap = spec.foe ? 42 : 225;
  m.phase = 'fight';
  m.fighters.forEach((f, i) => { f.x = STAGE_W / 2 + (i ? gap : -gap) / 2; f.meter = METER_MAX; });
  if (spec.ko) m.fighters[side].hp = 1;
  if (spec.wins) Object.assign(m, { phase: 'roundEnd', phaseT: 74 - LEAD, roundWinner: side, endedBy: 'ko' });

  const frames = [], lastKey = Math.max(0, ...spec.keys.map(([from, steps]) => from + steps));
  const warmUp = spec.loop ? 5 : 0, most = spec.loop ? warmUp + spec.loop : spec.wins ? 110 : 400;
  const start = m.fighters[side].facing;
  let x = 0, rest = 0;
  for (let step = 0; frames.length < most && (spec.loop || rest < TAIL); step++) {
    const foe = m.fighters[1 - side], before = m.fighters[side], frozen = m.stop > 0, from = before.x, facing = before.facing;
    if (spec.turns && CROSSINGS.includes(step)) foe.x = 2 * from - foe.x;
    let keys = 0;
    for (const [first, steps, buttons] of spec.keys) if (step >= first && step < first + steps) keys |= buttons;
    // The opponent attacks at step 20. Holding away only while the attack lands keeps the fighter from walking off.
    const mv = currentMove(foe);
    if (spec.blocks && mv && foe.t >= mv.startup - 2) keys |= AWAY;
    const forward = facing > 0 ? RIGHT : LEFT, back = facing > 0 ? LEFT : RIGHT;
    const mine = (keys & 1023) | (keys & TOWARD ? forward : 0) | (keys & AWAY ? back : 0);
    const theirs = spec.foe && step >= 20 && step < 22 ? (step === 20 ? spec.foe & DOWN : spec.foe) : 0;
    stepMatch(m, side ? [theirs, mine] : [mine, theirs]);
    // A shot that reached the opponent would stop the match.
    m.shots = [];
    if (frozen) continue;
    const f = m.fighters[side];
    if (frames.length) x += (f.x - from) * start;
    frames.push({ x, y: f.y, f: { id, facing: f.facing * start, state: f.state, t: f.t, move: f.move, y: f.y, vy: f.vy, crouching: f.crouching, touched: f.touched } });
    if (step >= lastKey && step > (spec.turns ? CROSSINGS[1] : 24) && (f.state === 'idle' || (f.ko && f.state === 'down'))) rest++;
  }
  if (!spec.loop) return { loop: false, travel: x, frames };
  const cut = frames.slice(warmUp), speed = cut[1].x - cut[0].x, begin = cut[0].x;
  return { loop: true, travel: speed * cut.length, frames: cut.map(c => ({ ...c, x: c.x - begin })) };
}

/** Says what the game is doing in a frame, such as "attack standHP, startup 3 of 8". */
export function describe({ f, speed }) {
  if (!f) return speed ? `running at ${speed}` : 'standing';
  const mv = currentMove(f);
  if (!mv) return `${f.state}${f.crouching && f.state !== 'crouch' ? ' crouching' : ''}`;
  const parts = [['startup', mv.startup], ['active', mv.active], ['recovery', mv.recovery]];
  let t = f.t, part = '';
  for (const [name, steps] of parts) {
    if (t < steps) {
      part = `, ${name} ${t + 1} of ${steps}`;
      break;
    }
    t -= steps;
  }
  return `attack ${f.move}${part}${isHidden(f) ? ', hidden' : ''}`;
}
/** Steps to replay before a frame, until the pose and the things that trail behind no longer depend on where it began. */
const SETTLE = 60;

/**
 * Plays one move of a character, over and over. time counts steps from the start of the move and never wraps, because
 * cloth, wings and breathing follow it. The same time always gives the same picture.
 */
export class Playback {
  constructor(id, move) {
    Object.assign(this, { id, move, clip: record(id, move), time: 0, body: null });
  }

  get length() { return this.clip.frames.length; }
  get index() { return ((this.time % this.length) + this.length) % this.length; }
  get frame() { return this.clip.frames[this.index]; }
  /** The pose that is drawn now, or null for the wolf. */
  get pose() { return this.body?.pose ?? null; }
  get x() { return Math.floor(this.time / this.length) * this.clip.travel + this.frame.x; }

  place(model, facing) {
    const { f, y, speed } = this.frame, at = { x: this.x * facing, y, time: this.time };
    if (!f) return model.place({ ...at, z: 0, yaw: yawAt(facing < 0 ? 1 : 0), speed });
    const shown = { ...f, facing: f.facing * facing };
    if (!this.body || (!this.clip.loop && this.index === 0)) this.body = new Follower(shown, this.time);
    else this.body.step(shown, this.time);
    model.place(this.body.pose, { ...at, yaw: this.body.yaw });
  }

  /** Goes one step forward. */
  next(model, facing = 1) {
    this.time++;
    this.place(model, facing);
  }

  /** Goes to any step, forward or back. */
  seek(time, model, facing = 1) {
    this.body = null;
    Object.assign(model, { drift: 0, lift: 0, spin: 0, lastYaw: undefined, lastX: undefined, lastY: undefined, lastTime: undefined });
    for (this.time = time - SETTLE; this.time < time; this.time++) this.place(model, facing);
    this.place(model, facing);
  }
}
