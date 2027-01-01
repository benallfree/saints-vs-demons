// The computer opponent. It presses the same buttons a player does and sees the opponent a few steps late.
import { currentMove, data, isActive, isFree, METER_MAX } from './match.js';
import { DOWN, HK, HP, LEFT, LK, LP, RIGHT, SP, UP } from './input.js';

export const LEVELS = {
  easy: { name: 'EASY', delay: 24, block: 0.3, antiAir: 0.15, attack: 0.45, wait: 26 },
  normal: { name: 'NORMAL', delay: 16, block: 0.6, antiAir: 0.45, attack: 0.7, wait: 12 },
  hard: { name: 'HARD', delay: 9, block: 0.88, antiAir: 0.85, attack: 0.92, wait: 3 },
};

// Forward and back depend on which way the fighter faces.
const F = 1 << 12, B = 1 << 13;

export const createAI = (level = 'normal', seed = 1) =>
  ({ level, rng: seed >>> 0 || 1, seen: [], plan: [], threat: null, guard: 0, guardBits: 0 });

function random(ai) {
  ai.rng = (ai.rng + 0x6d2b79f5) >>> 0;
  let t = ai.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function pick(ai, options) {
  let r = random(ai) * options.reduce((sum, o) => sum + o[0], 0);
  for (const [weight, plan] of options) if ((r -= weight) < 0) return plan;
  return options[0][1];
}

const tap = bits => [[bits, 2], [bits & (DOWN | F | B), 3]];

function choose(ai, me, distance, hasShot) {
  const level = LEVELS[ai.level];
  const special = !!data(me).moves.special.shot, reach = data(me).moves.special.reach ?? 0;
  // The computer pays for its special move from the same meter a person does.
  const ready = me.meter >= METER_MAX;
  const jumpIn = [[UP | F, 6], [0, 20], [HK, 2], [0, 14]];
  if (random(ai) > level.attack) return pick(ai, [[3, [[F, 14]]], [3, [[B, 16]]], [2, [[0, 14]]], [1, [[DOWN | B, 18]]]]);
  if (distance > 150) {
    return pick(ai, special
      ? [[hasShot || !ready ? 0 : 5, [...tap(SP), [0, 30]]], [4, [[F, 22]]], [1, [[B, 14]]]]
      : [[6, [[F, 26]]], [2, [[UP | F, 6], [0, 36]]], [ready && distance < reach ? 2 : 0, tap(SP)]]);
  }
  if (distance > 76) {
    return pick(ai, [
      [5, [[F, 12]]], [2, jumpIn], [1, [[B, 14]]],
      [special ? (hasShot || !ready ? 0 : 2) : ready && distance < reach ? 2 : 0, [...tap(SP), [0, 12]]],
      [distance < 90 ? 2 : 0, tap(HK)],
    ]);
  }
  return pick(ai, [
    [ready ? 3 : 0, [...tap(LP), ...tap(SP)]], [3, tap(HP)], [2, tap(HK)], [3, tap(DOWN | LK)],
    [2, tap(DOWN | HK)], [2, [...tap(DOWN | LP), ...tap(HP)]], [1, tap(LK)], [2, [[B, 18]]], [1, jumpIn],
  ]);
}

/** One step of input for fighter i. */
export function aiInput(ai, m, i) {
  const me = m.fighters[i], foe = m.fighters[1 - i], level = LEVELS[ai.level];
  const mv = currentMove(foe);
  const shot = m.shots.find(s => s.owner !== i);
  ai.seen.push({
    x: foe.x, y: foe.y, vx: foe.vx, state: foe.state, level: mv?.level ?? 'mid',
    danger: !!mv?.hit && (foe.t < mv.startup || isActive(foe)), attack: mv ? m.step - foe.t : 0,
    shotX: shot?.x ?? null,
  });
  const late = ai.seen.length > level.delay ? ai.seen.shift() : ai.seen[0];
  if (m.phase !== 'fight') {
    ai.plan = [];
    ai.guard = 0;
    return 0;
  }

  const facing = foe.x > me.x ? 1 : -1;
  const toBits = bits => (bits & 0xfff) | (bits & F ? (facing > 0 ? RIGHT : LEFT) : 0) | (bits & B ? (facing > 0 ? LEFT : RIGHT) : 0);
  const distance = Math.abs(late.x - me.x);

  // Each attack it notices gets one decision: guard, answer or ignore.
  const shotNear = late.shotX !== null && Math.abs(late.shotX - me.x) < 110;
  const threat = shotNear ? 'shot' : late.danger && distance < 120 ? 'attack' + late.attack
    : late.y > 20 && distance < 95 && late.state === 'air' ? 'jump' : null;
  if (threat !== ai.threat) {
    ai.threat = threat;
    const ready = me.meter >= METER_MAX;
    if (threat && isFree(me)) {
      if (threat === 'shot' && data(me).moves.special.ignoresShots && distance < 170 && random(ai) < level.antiAir && ready) ai.plan = tap(SP);
      else if (threat === 'shot' && random(ai) < 0.35) ai.plan = [[UP | F, 6], [0, 30]];
      else if (threat === 'jump' && random(ai) < level.antiAir) ai.plan = tap(data(me).moves.special.antiAir && ready ? SP : DOWN | HP);
      else if (random(ai) < level.block) {
        ai.guard = threat === 'shot' ? 34 : 22;
        ai.guardBits = late.y > 0 || threat === 'jump' ? B : random(ai) < 0.85 || late.level === 'low' ? B | DOWN : B;
        ai.plan = [];
      }
    }
  }
  if (me.state === 'block') ai.guard = Math.max(ai.guard, 4);
  if (ai.guard > 0) {
    ai.guard--;
    return toBits(ai.guardBits || B);
  }

  if (!ai.plan.length) {
    if (!isFree(me)) return 0;
    ai.plan = [...choose(ai, me, distance, m.shots.some(s => s.owner === i)), [0, 1 + Math.floor(random(ai) * level.wait)]];
  }
  const [bits, steps] = ai.plan[0];
  if (steps <= 1) ai.plan = ai.plan.slice(1);
  else ai.plan = [[bits, steps - 1], ...ai.plan.slice(1)];
  return toBits(bits);
}
