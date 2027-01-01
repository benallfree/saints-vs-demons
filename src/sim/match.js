// The match rules. A match is plain data; stepMatch advances it by one step (1/60 second) from two input masks.
import { FIGHTERS } from './fighters.js';
import { BUTTONS, DOWN, LEFT, LP, HP, MOTION_WINDOW, RIGHT, UP, clean, hasQuarterCircle } from './input.js';

export const STEPS_PER_SECOND = 60;
export const VIEW_W = 384;
export const STAGE_W = 640;
export const ROUND_SECONDS = 60;
export const WINS_NEEDED = 2;
export const INTRO_STEPS = 110;
export const FIGHT_CALL = 70;
export const ROUND_END_STEPS = 190;
/** The special meter fills from landed light and heavy hits; a full meter pays for one special move. */
export const METER_MAX = 100;
export const METER_LIGHT = 5;
export const METER_HEAVY = 10;

const WALL = 20;
const MAX_APART = VIEW_W - 2 * WALL;
const BUFFER = 8;
const PREJUMP = 4, LANDING = 4, DOWN_STEPS = 34, GETUP_STEPS = 18;
const SLIDE = 0.86;
const PUSH_HALF = 15;

const FREE = new Set(['idle', 'walkF', 'walkB', 'crouch']);
const UNTOUCHABLE = new Set(['launched', 'down', 'getup', 'win']);

export const data = f => FIGHTERS[f.id];
export const isFree = f => FREE.has(f.state);
export const isAirborne = f => f.y > 0 || f.state === 'air';
export const currentMove = f => (f.state === 'attack' ? data(f).moves[f.move] : null);
export const isActive = f => {
  const mv = currentMove(f);
  return !!mv && f.t >= mv.startup && f.t < mv.startup + mv.active;
};

function newFighter(id, side) {
  return {
    id, x: STAGE_W / 2 + (side ? 62 : -62), y: 0, vx: 0, vy: 0, facing: side ? -1 : 1,
    state: 'idle', t: 0, move: null, crouching: false, touched: false, fired: false, airUsed: false, jumpDir: 0, lag: 0,
    hp: FIGHTERS[id].health, stun: 0, slide: 0, ko: false, combo: 0, comboDamage: 0,
    held: 0, history: [], buffered: null, bufferAge: 0, wins: 0, meter: 0,
  };
}

export function createMatch({ saint = 'tolliver', demon = 'skarn' } = {}) {
  return {
    step: 0, round: 1, phase: 'intro', phaseT: 0, clock: ROUND_SECONDS * STEPS_PER_SECOND, stop: 0,
    fighters: [newFighter(saint, 0), newFighter(demon, 1)], shots: [], events: [],
    roundWinner: null, endedBy: null, matchWinner: null,
  };
}

function startRound(m) {
  m.round++;
  m.phase = 'intro';
  m.phaseT = 0;
  m.clock = ROUND_SECONDS * STEPS_PER_SECOND;
  m.stop = 0;
  m.shots = [];
  m.roundWinner = m.endedBy = null;
  m.fighters = m.fighters.map((f, i) => ({ ...newFighter(f.id, i), wins: f.wins, meter: f.meter }));
}

/** Left edge of the visible part of the stage. */
export function cameraX(m) {
  const mid = (m.fighters[0].x + m.fighters[1].x) / 2;
  return Math.max(0, Math.min(STAGE_W - VIEW_W, mid - VIEW_W / 2));
}

/** A fighter-relative box as a stage rectangle. */
export function place(b, x, y, facing) {
  return { x: facing > 0 ? x + b.x : x - b.x - b.w, y: y + b.y, w: b.w, h: b.h };
}
export const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

export function hurtBoxes(f) {
  if (UNTOUCHABLE.has(f.state) || f.ko) return [];
  const hidden = currentMove(f)?.hidden;
  if (hidden && f.t >= hidden[0] && f.t < hidden[1]) return [];
  const sets = data(f).hurt;
  const set = f.y > 0 ? sets.air : f.crouching ? sets.crouch : sets.stand;
  return set.map(b => place(b, f.x, f.y, f.facing));
}
export function hitBox(f) {
  const mv = currentMove(f);
  return mv?.hit && isActive(f) && !f.touched ? place(mv.hit, f.x, f.y, f.facing) : null;
}
export const shotBox = s => place(s.spec.box, s.x, s.y, s.facing);

function pushBox(f) {
  if (f.state === 'launched' || f.state === 'down') return null;
  const [y, h] = f.y > 0 ? [f.y + 20, 50] : [0, f.crouching ? 56 : 80];
  return { x: f.x - PUSH_HALF, y, w: PUSH_HALF * 2, h };
}

function enter(f, state) {
  f.state = state;
  f.t = 0;
  f.move = null;
}

function startMove(m, f, name) {
  enter(f, 'attack');
  f.move = name;
  f.touched = f.fired = false;
  f.buffered = null;
  if (!f.y) f.vx = 0;
  if (name === 'special') {
    f.crouching = false;
    f.meter = 0;
  }
  m.events.push({ type: 'swing', x: f.x, y: f.y + 60, heavy: !!data(f).moves[name].heavy, special: name === 'special', id: f.id, move: name });
}

function teleport(m, i) {
  const f = m.fighters[i], other = m.fighters[1 - i];
  const side = other.x >= f.x ? 1 : -1, inside = x => x >= WALL && x <= STAGE_W - WALL;
  m.events.push({ type: 'vanish', x: f.x, y: 45, id: f.id });
  // With a wall behind the opponent there is no room, so the fighter comes back in front.
  f.x = other.x + 38 * (inside(other.x + 38 * side) ? side : -side);
  f.facing = other.x > f.x ? 1 : -1;
  m.events.push({ type: 'vanish', x: f.x, y: 45, id: f.id, back: true });
}

function readInput(f, raw) {
  const bits = clean(raw);
  const pressed = bits & ~f.held;
  f.held = bits;
  f.history.push(bits);
  if (f.history.length > MOTION_WINDOW) f.history.shift();
  for (const [bit, name] of BUTTONS) {
    if (!(pressed & bit)) continue;
    const motion = (bit === LP || bit === HP) && hasQuarterCircle(f.history, f.facing);
    f.buffered = motion ? { name: 'SP', or: name } : { name };
    f.bufferAge = 0;
    break;
  }
}

const canSpecial = (m, i) => m.fighters[i].meter >= METER_MAX && (!data(m.fighters[i]).moves.special.shot || !m.shots.some(s => s.owner === i));

/** The move a buffered button gives on the ground right now, or null. */
function groundMove(m, i) {
  const f = m.fighters[i];
  if (!f.buffered) return null;
  let name = f.buffered.name;
  if (name === 'SP') {
    if (canSpecial(m, i)) return 'special';
    if (!f.buffered.or) return null;
    name = f.buffered.or;
  }
  return (f.held & DOWN ? 'crouch' : 'stand') + name;
}

function actFreely(m, i) {
  const f = m.fighters[i], other = m.fighters[1 - i];
  if (other.x !== f.x) f.facing = other.x > f.x ? 1 : -1;
  f.crouching = !!(f.held & DOWN);
  const move = groundMove(m, i);
  if (move) return startMove(m, f, move);
  const dir = (f.held & RIGHT ? 1 : 0) - (f.held & LEFT ? 1 : 0);
  if (f.held & UP) {
    f.jumpDir = dir;
    f.vx = 0;
    return enter(f, 'prejump');
  }
  const d = data(f);
  let next = 'idle';
  f.vx = 0;
  if (f.crouching) next = 'crouch';
  else if (dir) {
    next = dir === f.facing ? 'walkF' : 'walkB';
    f.vx = dir * (dir === f.facing ? d.walk : d.back);
  }
  if (f.state !== next) enter(f, next);
}

function updateFighter(m, i) {
  const f = m.fighters[i], d = data(f);
  f.t++;
  if (f.buffered && ++f.bufferAge > BUFFER) f.buffered = null;

  if (isFree(f)) actFreely(m, i);
  else if (f.state === 'prejump') {
    if (f.t >= PREJUMP) {
      enter(f, 'air');
      f.airUsed = false;
      f.vy = d.jump;
      f.vx = f.jumpDir * (f.jumpDir === f.facing ? d.jumpForward : d.jumpBack);
      f.y = 0.01;
      m.events.push({ type: 'jump', x: f.x, y: 0, id: f.id });
    }
  } else if (f.state === 'air') {
    if (f.buffered && f.buffered.name !== 'SP' && !f.airUsed) {
      const name = 'air' + f.buffered.name;
      startMove(m, f, name);
      f.airUsed = true;
    } else if (f.buffered?.or && !f.airUsed) {
      startMove(m, f, 'air' + f.buffered.or);
      f.airUsed = true;
    }
  } else if (f.state === 'attack') updateAttack(m, i);
  else if (f.state === 'hit' || f.state === 'block') {
    if (f.state === 'block') f.crouching = !!(f.held & DOWN);
    if (--f.stun <= 0) backToFree(m, i);
  } else if (f.state === 'landing') {
    if (f.t >= LANDING + f.lag) {
      f.lag = 0;
      backToFree(m, i);
    }
  } else if (f.state === 'down') {
    if (!f.ko && f.t >= DOWN_STEPS) enter(f, 'getup');
  } else if (f.state === 'getup') {
    if (f.t >= GETUP_STEPS) backToFree(m, i);
  }
}

function backToFree(m, i) {
  enter(m.fighters[i], 'idle');
  actFreely(m, i);
}

function updateAttack(m, i) {
  const f = m.fighters[i], mv = currentMove(f);
  if (mv.cancel && f.touched && !f.y && f.buffered?.name === 'SP' && canSpecial(m, i)) return startMove(m, f, 'special');
  if (mv.rush) f.vx = isActive(f) && !f.touched ? mv.rush * f.facing : 0;
  if (mv.teleport === f.t) teleport(m, i);
  if (mv.rise && f.t === mv.startup) {
    f.y = 0.01;
    f.vy = mv.rise.up;
    f.vx = mv.rise.forward * f.facing;
    f.airUsed = true;
    f.lag = mv.lag;
  }
  if (mv.shot && f.t >= mv.startup && !f.fired) {
    f.fired = true;
    const at = place(mv.shot.from, f.x, f.y, f.facing);
    m.shots.push({ owner: i, x: at.x, y: at.y, facing: f.facing, t: 0, spec: mv.shot });
    m.events.push({ type: 'shot', x: at.x, y: at.y, look: mv.shot.look, id: f.id });
  }
  if (f.t >= mv.startup + mv.active + mv.recovery) {
    if (mv.air || f.y > 0) enter(f, 'air');
    else backToFree(m, i);
  }
}

function moveFighter(m, i) {
  const f = m.fighters[i], other = m.fighters[1 - i];
  f.x += f.vx + f.slide;
  f.slide *= SLIDE;
  if (Math.abs(f.slide) < 0.1) f.slide = 0;
  if (f.y > 0) {
    f.y += f.vy;
    f.vy -= data(f).gravity;
    if (f.y <= 0) {
      f.y = f.vy = f.vx = 0;
      if (f.state === 'launched') {
        enter(f, 'down');
        m.events.push({ type: 'thud', x: f.x, y: 0, id: f.id });
      } else {
        enter(f, 'landing');
        f.crouching = false;
        m.events.push({ type: 'land', x: f.x, y: 0, id: f.id });
      }
    }
  }
  f.x = Math.max(other.x - MAX_APART, Math.min(other.x + MAX_APART, f.x));
  f.x = Math.max(WALL, Math.min(STAGE_W - WALL, f.x));
}

function separate(m) {
  const [a, b] = m.fighters;
  const pa = pushBox(a), pb = pushBox(b);
  if (!pa || !pb || !overlaps(pa, pb)) return;
  const depth = Math.min(10, PUSH_HALF * 2 - Math.abs(a.x - b.x));
  const sign = a.x < b.x || (a.x === b.x && a.facing > 0) ? -1 : 1;
  a.x += sign * depth / 2;
  b.x -= sign * depth / 2;
  // A fighter against the wall can't move, so the other one takes the whole push.
  for (const [f, o] of [[a, b], [b, a]]) {
    const inside = Math.max(WALL, Math.min(STAGE_W - WALL, f.x));
    o.x += inside - f.x;
    f.x = inside;
  }
}

/** Whether the fighter's held direction blocks an attack of this level from the opponent. */
export function blocks(f, attackerX, level) {
  if (f.y > 0 || !(isFree(f) || f.state === 'block')) return false;
  const away = attackerX >= f.x ? LEFT : RIGHT;
  if (!(f.held & away)) return false;
  const low = !!(f.held & DOWN);
  return level === 'mid' || (level === 'low' ? low : !low);
}

function applyHit(m, i, spec, at, blocked, fromShot, move) {
  const f = m.fighters[i], attacker = m.fighters[1 - i];
  const dir = at.dir;
  if (!fromShot) attacker.touched = true;
  m.stop = Math.max(m.stop, spec.stop);
  const event = { x: at.x, y: at.y, heavy: !!spec.heavy, target: i, id: attacker.id, move };

  const cornered = f.x <= WALL + 1 || f.x >= STAGE_W - WALL - 1;
  const shove = blocked ? spec.push * 0.85 : spec.push;
  f.slide = dir * shove;
  if (cornered && !fromShot && !attacker.y) attacker.slide = -dir * shove;
  f.facing = -dir;
  f.vx = 0;

  if (blocked) {
    f.hp = Math.max(0, f.hp - (spec.chip ?? 0));
    f.combo = 0;
    m.events.push({ ...event, type: 'block' });
  } else {
    f.combo = f.state === 'hit' ? f.combo + 1 : 1;
    const damage = Math.round(spec.damage * Math.max(0.5, 1 - 0.1 * (f.combo - 1)));
    f.comboDamage = f.combo === 1 ? damage : f.comboDamage + damage;
    f.hp = Math.max(0, f.hp - damage);
    if (spec.heal && !attacker.ko) attacker.hp = Math.min(data(attacker).health, attacker.hp + spec.heal);
    // Only a landed normal hit feeds the meter, so a special move never pays for itself.
    if (move !== 'special') attacker.meter = Math.min(METER_MAX, attacker.meter + (spec.heavy ? METER_HEAVY : METER_LIGHT));
    m.events.push({ ...event, type: 'hit', damage });
  }

  f.ko = f.hp <= 0;
  f.lag = 0;
  if (f.ko || (!blocked && (spec.knockdown || f.y > 0))) {
    enter(f, 'launched');
    f.crouching = false;
    f.y = Math.max(f.y, 0.01);
    f.vy = f.ko ? 6 : 4.6;
    f.vx = dir * (f.ko ? 2.6 : 1.8);
    f.slide = 0;
  } else {
    enter(f, blocked ? 'block' : 'hit');
    f.stun = blocked ? spec.blockStun : spec.stun;
  }
}

function resolveHits(m) {
  const found = [];
  const check = (target, spec, attackBox, dir, attackerX, shot) => {
    const f = m.fighters[target];
    const hurt = hurtBoxes(f).find(h => overlaps(attackBox, h));
    if (!hurt) return;
    const lo = Math.max(attackBox.x, hurt.x), hi = Math.min(attackBox.x + attackBox.w, hurt.x + hurt.w);
    const at = { x: (lo + hi) / 2, y: attackBox.y + attackBox.h / 2, dir };
    const move = shot ? 'special' : m.fighters[1 - target].move;
    found.push({ target, spec, at, blocked: blocks(f, attackerX, spec.level), shot, move });
  };
  m.fighters.forEach((f, i) => {
    const b = hitBox(f);
    const other = m.fighters[1 - i];
    if (b) check(1 - i, currentMove(f), b, other.x === f.x ? f.facing : Math.sign(other.x - f.x), f.x, null);
  });
  for (const s of m.shots) {
    const f = m.fighters[1 - s.owner];
    const mv = currentMove(f);
    if (mv?.ignoresShots && f.t < mv.startup + mv.active) continue;
    check(1 - s.owner, s.spec, shotBox(s), s.facing, s.x - s.facing * 40, s);
  }
  // Every hit is found before any is applied, so two attacks that land on the same step both count.
  const taken = new Set();
  for (const h of found) {
    if (h.shot) m.shots.splice(m.shots.indexOf(h.shot), 1);
    if (taken.has(h.target)) continue;
    taken.add(h.target);
    applyHit(m, h.target, h.spec, h.at, h.blocked, !!h.shot, h.move);
  }
}

function endRound(m, endedBy, winner) {
  m.phase = 'roundEnd';
  m.phaseT = 0;
  m.endedBy = endedBy;
  m.roundWinner = winner;
  const winners = winner === 'draw' ? [0, 1] : [winner];
  for (const i of winners) m.fighters[i].wins++;
  m.events.push({ type: endedBy, x: 0, y: 0 });
}

function checkRoundOver(m) {
  const [a, b] = m.fighters;
  if (a.ko || b.ko) {
    m.stop = 26;
    return endRound(m, 'ko', a.ko && b.ko ? 'draw' : a.ko ? 1 : 0);
  }
  if (--m.clock <= 0) {
    m.clock = 0;
    const share = f => f.hp / data(f).health;
    endRound(m, 'time', share(a) === share(b) ? 'draw' : share(a) > share(b) ? 0 : 1);
  }
}

function advanceRoundEnd(m) {
  if (m.phaseT >= 75 && m.roundWinner !== 'draw') {
    const f = m.fighters[m.roundWinner];
    if (isFree(f)) enter(f, 'win');
  }
  if (m.phaseT < ROUND_END_STEPS) return;
  const [a, b] = m.fighters;
  if (a.wins < WINS_NEEDED && b.wins < WINS_NEEDED) return startRound(m);
  m.phase = 'matchEnd';
  m.phaseT = 0;
  m.matchWinner = a.wins === b.wins ? 'draw' : a.wins > b.wins ? 0 : 1;
}

/** Advances the match one step. inputs is [left fighter's mask, right fighter's mask]. */
export function stepMatch(m, inputs) {
  m.events = [];
  m.step++;
  const fighting = m.phase === 'fight';
  m.fighters.forEach((f, i) => {
    if (fighting) readInput(f, inputs[i]);
    else {
      f.held = 0;
      f.history = [];
      f.buffered = null;
    }
  });
  if (m.stop > 0) {
    m.stop--;
    return m;
  }
  m.phaseT++;
  if (m.phase === 'matchEnd') {
    m.fighters.forEach(f => f.t++);
    return m;
  }

  m.fighters.forEach((_, i) => updateFighter(m, i));
  m.fighters.forEach((_, i) => moveFighter(m, i));
  separate(m);
  const cam = cameraX(m);
  for (const s of m.shots) {
    s.t++;
    s.x += s.spec.speed * s.facing;
  }
  m.shots = m.shots.filter(s => s.x > cam - 20 && s.x < cam + VIEW_W + 20);

  if (m.phase === 'intro') {
    if (m.phaseT === 1) m.events.push({ type: 'round' });
    if (m.phaseT === FIGHT_CALL) m.events.push({ type: 'fight' });
    if (m.phaseT >= INTRO_STEPS) {
      m.phase = 'fight';
      m.phaseT = 0;
      // Keys already held when the round starts don't count as new presses.
      m.fighters.forEach((f, i) => { f.held = clean(inputs[i]); });
    }
  } else if (m.phase === 'fight') {
    resolveHits(m);
    checkRoundOver(m);
  } else advanceRoundEnd(m);
  return m;
}
