// The demo: the computer plays one round with each saint in turn. main.js shows it; this file chooses the rounds.
import { aiInput, createAI } from './sim/ai.js';
import { SAINTS } from './sim/fighters.js';
import { createMatch, METER_MAX, ROUND_END_STEPS, stepMatch, STEPS_PER_SECOND } from './sim/match.js';

/** The demo starts by itself after this long without input on the title screen. */
export const IDLE_STEPS = 30 * STEPS_PER_SECOND;
/** How long the fighting in a demo round should last, in steps. */
export const SHORTEST = 12 * STEPS_PER_SECOND, LONGEST = 35 * STEPS_PER_SECOND;
const TRIES = 60;

/** The saint for a turn. After the last one it starts again with the first. */
export const demoSaint = turn => SAINTS[turn % SAINTS.length];

/** The two computer players of a demo round. The same seed always gives the same round. */
export const demoPlayers = seed => [createAI('normal', seed), createAI('normal', seed + 1)];

/** Whether the round and its result have been shown. This comes just before the match would start another round. */
export const demoOver = m => m.phase === 'roundEnd' && m.phaseT >= ROUND_END_STEPS - 1;

/** A demo round starts with both meters full, so that the saint shows its special move. */
export const demoMatch = saint => {
  const m = createMatch({ saint });
  for (const f of m.fighters) f.meter = METER_MAX;
  return m;
};

/** Plays a demo round without drawing it. */
export function rehearse(saint, seed) {
  const m = demoMatch(saint), ais = demoPlayers(seed);
  const shots = () => m.shots.filter(s => s.owner === 0).length;
  let steps = 0, specialHits = 0;
  while (m.phase !== 'roundEnd') {
    const before = shots();
    stepMatch(m, ais.map((ai, i) => aiInput(ai, m, i)));
    if (m.phase !== 'intro') steps++;
    const special = m.fighters[0].move === 'special' || shots() < before;
    if (special && m.events.some(e => e.type === 'hit' && e.target === 1)) specialHits++;
  }
  return { steps, specialHits, endedBy: m.endedBy };
}

/** The first seed from `seed` on that gives a good round: a knockout, not too long, in which the saint's special move lands. */
export function demoSeed(saint, seed) {
  for (let i = 0; i < TRIES; i++) {
    const r = rehearse(saint, seed + i);
    if (r.endedBy === 'ko' && r.specialHits && r.steps >= SHORTEST && r.steps <= LONGEST) return seed + i;
  }
  return seed;
}
