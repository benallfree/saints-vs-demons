// One step of input for one fighter is a bit mask.
export const LEFT = 1, RIGHT = 2, UP = 4, DOWN = 8;
export const LP = 16, HP = 32, LK = 64, HK = 128, SP = 256;

export const BUTTONS = [[SP, 'SP'], [HP, 'HP'], [HK, 'HK'], [LP, 'LP'], [LK, 'LK']];

/** Opposite directions held together cancel out. */
export function clean(bits) {
  if ((bits & LEFT) && (bits & RIGHT)) bits &= ~(LEFT | RIGHT);
  if ((bits & UP) && (bits & DOWN)) bits &= ~(UP | DOWN);
  return bits;
}

/** The held direction as a number-pad digit, for a fighter facing right (6 is forward, 2 is down). */
export function direction(bits, facing) {
  const fwd = facing > 0 ? RIGHT : LEFT, back = facing > 0 ? LEFT : RIGHT;
  const col = bits & fwd ? 2 : bits & back ? 0 : 1;
  const row = bits & UP ? 6 : bits & DOWN ? 0 : 3;
  return 1 + col + row;
}

export const MOTION_WINDOW = 18;

/** True when down, down-forward, forward were held in that order within the recent history (oldest first). */
export function hasQuarterCircle(history, facing) {
  let want = 0;
  for (const bits of history) {
    if (direction(bits, facing) === [2, 3, 6][want]) want++;
    if (want === 3) return true;
  }
  return false;
}
