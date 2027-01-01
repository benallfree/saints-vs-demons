// Decides which music a moment of the match needs.
import { data, WINS_NEEDED } from '../sim/match.js';

/** Steps after a round ends before the winner is announced, as in main.js. The ending starts then. */
const ANNOUNCED = 70;
/** Steps into the match result when the ending has finished and the title theme may return. */
const ENDING_OVER = 660;
const LOW_HEALTH = 0.25;

/** { theme, start, extra }: a theme from score.js or null for none, which of its starting points to use, and whether to add the extra parts. */
export function cue(m, title) {
  if (title) return { theme: 'title' };
  const [a, b] = m.fighters;
  const ending = a.wins === b.wins ? 'draw' : (a.wins > b.wins ? a : b).id === 'skarn' ? 'demon' : 'saint';
  if (m.phase === 'matchEnd') return { theme: m.phaseT > ENDING_OVER ? 'title' : ending };
  if (m.phase === 'roundEnd') {
    if (m.phaseT < ANNOUNCED) return { theme: null };
    return { theme: Math.max(a.wins, b.wins) >= WINS_NEEDED ? ending : 'round' };
  }
  const final = m.fighters.every(f => f.wins === WINS_NEEDED - 1);
  const low = m.fighters.some(f => f.hp / data(f).health < LOW_HEALTH);
  return { theme: 'fight', start: m.round - 1, extra: final || low };
}
