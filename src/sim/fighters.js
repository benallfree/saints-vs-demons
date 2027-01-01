// Fighters and moves as data. Times are in steps (60 a second) and distances in pixels.
//
// Boxes are { x, y, w, h }: x is the distance in front of the fighter's center, y the height above its feet.
// A move hits from step `startup` for `active` steps, then recovers for `recovery` steps.
// level: 'mid' can be blocked standing or crouching, 'low' only crouching, 'over' only standing.
// stun and blockStun are how long the opponent can't act. push is the speed the opponent slides back at.
// A special move can send out a shot, rush forward, rise into the air or teleport behind the opponent. reach is how far
// away the computer uses it.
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

/** The saints share one set of moves. Each has its own speed, reach, strength and special move. */
function saint({ reach = 0, blade = 0, power = 1, slow = 0, special, ...rest }) {
  const hit = (b, extra = 0) => box(b.x, b.y, b.w + reach + extra, b.h), d = n => Math.round((n * power) / 5) * 5;
  return {
    health: 1000, walk: 1.9, back: 1.5, jump: 8.6, jumpForward: 2.9, jumpBack: 2.5, gravity: 0.42, blade,
    hurt: { stand: STAND, crouch: CROUCH, air: AIR }, ...rest,
    moves: {
      standLP: move(light, 4, 3, 7 + slow, d(40), hit(box(8, 61, 38, 10))),
      standHP: move(heavy, 8 + slow, 4, 16 + slow, d(90), hit(box(8, 56, 48, 15), blade * 0.45)),
      standLK: move(light, 5, 3, 9 + slow, d(45), hit(box(8, 20, 42, 16))),
      standHK: move(heavy, 10 + slow, 4, 17, d(100), hit(box(8, 52, 54, 18))),
      crouchLP: move(light, 4, 3, 7 + slow, d(35), hit(box(8, 38, 36, 10))),
      crouchHP: move(heavy, 6 + slow, 6, 20 + slow, d(100), box(4, 48, 32 + reach, 52 + blade * 0.35)),
      crouchLK: move(light, 5, 3, 8 + slow, d(35), hit(box(8, 1, 42, 12)), { level: 'low' }),
      crouchHK: move(heavy, 9 + slow, 4, 20, d(85), hit(box(8, 0, 58, 14)), { level: 'low', knockdown: true }),
      airLP: move(light, 4, 12, 0, d(50), box(2, 16, 34, 20), air),
      airHP: move(heavy, 6 + slow, 9, 0, d(90), box(4, 10, 38 + blade * 0.45, 26), air),
      airLK: move(light, 4, 14, 0, d(50), box(0, 8, 36, 20), air),
      airHK: move(heavy, 7, 9, 0, d(95), hit(box(4, 12, 50, 20)), air),
      special: { level: 'mid', heavy: true, ...special },
    },
  };
}

export const FIGHTERS = {
  bernard: {
    id: 'bernard', name: 'SAINT BERNARD', title: 'Saint Bernard of Corleone', specialName: 'TOLL', about: 'The ring of his bell flies across the stage.', stage: 'abbey',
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
    id: 'skarn', name: 'SKARN', title: 'Skarn the demon', specialName: 'CINDER RUSH', about: 'He runs through shots in a cloud of fire.', stage: 'abbey',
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
        startup: 11, active: 18, recovery: 22, rush: 6.2, reach: 190, ignoresShots: true,
        hit: box(0, 20, 32, 46), level: 'mid', damage: 110, chip: 15,
        stun: 20, blockStun: 14, push: 4.6, stop: 11, heavy: true, knockdown: true,
      },
    },
  },
  teresa: saint({
    id: 'teresa', name: 'MOTHER TERESA', title: 'Mother Teresa', specialName: 'MERCY', about: 'A slow light. It heals her when it lands.', stage: 'calcutta',
    walk: 2.1, back: 1.8, jump: 8.4, reach: -1,
    special: {
      startup: 15, active: 1, recovery: 27,
      shot: {
        look: 'mercy', speed: 2.5, from: box(34, 54, 0, 0), box: box(-13, -24, 26, 48), heal: 60,
        level: 'mid', damage: 70, chip: 10, stun: 26, blockStun: 20, push: 3.4, stop: 8, heavy: true,
      },
    },
  }),
  joan: saint({
    id: 'joan', name: 'JOAN OF ARC', title: 'Saint Joan of Arc', specialName: 'SIEGE CHARGE', about: 'She levels her banner and charges, striking with its point.', stage: 'battlefield',
    walk: 2.2, back: 1.6, jump: 8.5, blade: 38, slow: 1,
    special: {
      startup: 14, active: 16, recovery: 27, rush: 5.8, reach: 170, hit: box(4, 42, 54, 16), damage: 95, chip: 15,
      stun: 22, blockStun: 15, push: 5, stop: 11, knockdown: true,
    },
  }),
  michael: saint({
    id: 'michael', name: 'MICHAEL', title: 'Archangel Michael', specialName: 'ASCENSION', about: 'He flies up and forward with his sword. It stops jump attacks.', stage: 'heaven',
    walk: 2, back: 1.5, jump: 9, jumpForward: 3.2, jumpBack: 2.8, gravity: 0.43, blade: 40, power: 1.1, slow: 1,
    special: {
      startup: 9, active: 14, recovery: 30, rise: { up: 8.2, forward: 5 }, lag: 22, reach: 120, antiAir: true, hit: box(-4, 40, 44, 74), damage: 120, chip: 15,
      stun: 20, blockStun: 14, push: 4, stop: 12, knockdown: true,
    },
  }),
  pio: saint({
    id: 'pio', name: 'PADRE PIO', title: 'Padre Pio', specialName: 'BILOCATION', about: 'He vanishes and strikes from behind.', stage: 'chapel',
    walk: 1.8, back: 1.6, power: 1.05,
    special: {
      startup: 22, active: 4, recovery: 22, teleport: 13, hidden: [7, 15], reach: 340, hit: box(6, 54, 46, 20), damage: 95, chip: 15,
      stun: 22, blockStun: 14, push: 4.4, stop: 10,
    },
  }),
  patrick: saint({
    id: 'patrick', name: 'SAINT PATRICK', title: 'Saint Patrick', specialName: 'SERPENT BANE', about: 'A wave along the ground. Crouch to block it.', stage: 'ireland',
    walk: 1.7, back: 1.4, jump: 8.3, reach: 4, power: 1.1, slow: 1, health: 1050,
    special: {
      startup: 14, active: 1, recovery: 33,
      shot: {
        look: 'serpents', speed: 4.2, from: box(34, 0, 0, 0), box: box(-16, 0, 32, 20),
        level: 'low', damage: 85, chip: 15, stun: 22, blockStun: 16, push: 3.6, stop: 8, heavy: true, knockdown: true,
      },
    },
  }),
  francis: saint({
    id: 'francis', name: 'SAINT FRANCIS', title: 'Saint Francis', specialName: 'BROTHER WOLF', about: 'His wolf runs at the opponent.', stage: 'forest',
    walk: 2.3, back: 2, jump: 8.8, jumpForward: 3.2, reach: 1, power: 1.05,
    special: {
      startup: 16, active: 1, recovery: 30,
      shot: {
        look: 'wolf', speed: 5.6, from: box(-6, 0, 0, 0), box: box(-8, 4, 34, 34),
        level: 'mid', damage: 90, chip: 15, stun: 22, blockStun: 15, push: 4.2, stop: 9, heavy: true,
      },
    },
  }),
};

export const SAINTS = Object.keys(FIGHTERS).filter(id => id !== 'skarn');
