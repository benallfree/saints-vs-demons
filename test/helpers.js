import { createMatch, stepMatch } from '../src/sim/match.js';

/** A match at the start of the fight, with the fighters at the given distance. */
export function fightAt(distance = 60, center = 320) {
  const m = createMatch();
  while (m.phase !== 'fight') stepMatch(m, [0, 0]);
  m.fighters[0].x = center - distance / 2;
  m.fighters[1].x = center + distance / 2;
  return m;
}

/** Steps the match with held inputs and returns every event. */
export function run(m, steps, left = 0, right = 0) {
  const events = [];
  for (let i = 0; i < steps; i++) {
    stepMatch(m, [left, right]);
    events.push(...m.events);
  }
  return events;
}

export const of = (events, type) => events.filter(e => e.type === type);
