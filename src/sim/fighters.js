// Fighters and moves as data. Times are in steps (60 a second) and distances in pixels.
//
// Boxes are { x, y, w, h }: x is the distance in front of the fighter's center, y the height above its feet.
// A move hits from step `startup` for `active` steps, then recovers for `recovery` steps.
// level: 'mid' can be blocked standing or crouching, 'low' only crouching, 'over' only standing.
// stun and blockStun are how long the opponent can't act. push is the speed the opponent slides back at.
// cancel: once the move has touched the opponent, the special move can interrupt it.

const box = (x, y, w, h) => ({ x, y, w, h });

const light = { stun: 14, blockStun: 10, push: 2.3, stop: 6, cancel: true };
const heavy = { stun: 20, blockStun: 15, push: 4.6, stop: 10, heavy: true };
const air = { level: 'over', air: true, recovery: 30 };

const move = (kind, startup, active, recovery, damage, hit, more = {}) =>
  ({ level: 'mid', startup, active, recovery, damage, hit, ...kind, ...more });

const STAND = [box(-15, 0, 30, 90)];
const CROUCH = [box(-17, 0, 34, 60)];
const AIR = [box(-15, 18, 30, 66)];

export const FIGHTERS = {
  tolliver: {
    id: 'tolliver', name: 'TOLLIVER', title: 'THE SAINT', special: 'TOLL',
    health: 1000, walk: 1.9, back: 1.5, jump: 8.6, jumpForward: 2.9, jumpBack: 2.5, gravity: 0.42,
    hurt: { stand: STAND, crouch: CROUCH, air: AIR },
    moves: {
      standLP: move(light, 4, 3, 7, 40, box(8, 61, 38, 10)),
      standHP: move(heavy, 8, 4, 16, 90, box(8, 58, 48, 13)),
      standLK: move(light, 5, 3, 9, 45, box(8, 20, 42, 16)),
      standHK: move(heavy, 10, 4, 17, 100, box(8, 52, 54, 18)),
      crouchLP: move(light, 4, 3, 7, 35, box(8, 38, 36, 10)),
      crouchHP: move(heavy, 6, 6, 20, 100, box(4, 48, 32, 52)),
      crouchLK: move(light, 5, 3, 8, 35, box(8, 1, 42, 12), { level: 'low' }),
      crouchHK: move(heavy, 9, 4, 20, 85, box(8, 0, 58, 14), { level: 'low', knockdown: true }),
      airLP: move(light, 4, 12, 0, 50, box(2, 16, 34, 20), air),
      airHP: move(heavy, 6, 9, 0, 90, box(4, 10, 38, 26), air),
      airLK: move(light, 4, 14, 0, 50, box(0, 8, 36, 20), air),
      airHK: move(heavy, 7, 9, 0, 95, box(4, 12, 50, 20), air),
      special: {
        startup: 12, active: 1, recovery: 31,
        shot: {
          speed: 3.8, from: box(38, 52, 0, 0), box: box(-9, -20, 18, 40),
          level: 'mid', damage: 100, chip: 15, stun: 22, blockStun: 16, push: 4.2, stop: 8, heavy: true,
        },
      },
    },
  },
  skarn: {
    id: 'skarn', name: 'SKARN', title: 'THE DEMON', special: 'CINDER RUSH',
    health: 1000, walk: 2.3, back: 1.8, jump: 8.8, jumpForward: 3.3, jumpBack: 2.8, gravity: 0.44,
    hurt: { stand: STAND, crouch: CROUCH, air: AIR },
    moves: {
      standLP: move(light, 5, 3, 8, 40, box(8, 60, 42, 10)),
      standHP: move(heavy, 9, 4, 19, 95, box(8, 56, 56, 14)),
      standLK: move(light, 6, 3, 10, 45, box(8, 18, 46, 16)),
      standHK: move(heavy, 11, 4, 20, 105, box(8, 50, 60, 18)),
      crouchLP: move(light, 5, 3, 8, 35, box(8, 36, 40, 10)),
      crouchHP: move(heavy, 7, 6, 22, 100, box(4, 46, 36, 54)),
      crouchLK: move(light, 5, 3, 10, 35, box(8, 1, 46, 12), { level: 'low' }),
      crouchHK: move(heavy, 10, 4, 23, 90, box(8, 0, 64, 14), { level: 'low', knockdown: true }),
      airLP: move(light, 4, 12, 0, 50, box(2, 14, 38, 20), air),
      airHP: move(heavy, 6, 9, 0, 95, box(4, 8, 42, 28), air),
      airLK: move(light, 4, 14, 0, 50, box(0, 8, 38, 20), air),
      airHK: move(heavy, 7, 9, 0, 95, box(4, 10, 54, 20), air),
      special: {
        startup: 11, active: 18, recovery: 22, rush: 6.2, ignoresShots: true,
        hit: box(0, 20, 32, 46), level: 'mid', damage: 110, chip: 15,
        stun: 20, blockStun: 14, push: 4.6, stop: 11, heavy: true, knockdown: true,
      },
    },
  },
};
