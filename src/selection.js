// Single-player roster and presentation data. Combat mechanics remain in sim/fighters.js.
import { FIGHTERS, SAINTS } from './sim/fighters.js';

export const ROSTER = [...SAINTS, 'skarn'];
export const PROFILES = {
  bernard: {
    origin: 'History · Sicily', role: 'Zoner',
    bio: 'Saint Bernard of Corleone, born Filippo Latini, was a Capuchin lay brother in Sicily, known for constant prayer, penance and care for the sick. He was canonized in 2001.',
    style: 'Balanced footwork and bell projectiles. Keep space, then punish an approach.',
    special: 'Sends a ringing projectile across the stage to strike at range.',
  },
  teresa: {
    origin: 'History · Calcutta', role: 'Healer',
    bio: 'Saint Teresa of Calcutta founded the Missionaries of Charity in 1950, dedicating her life to serving the poorest of the poor.',
    style: 'Patient projectile play with self-healing. Land Mercy rather than trading blows.',
    special: 'A slow light projectile. An unblocked hit restores up to 60 of her health.',
  },
  joan: {
    origin: 'History · France', role: 'Vanguard',
    bio: 'Saint Joan of Arc helped lead the French relief of Orléans in 1429 during the Hundred Years’ War. She was canonized in 1920.',
    style: 'Sword reach and forward pressure. Commit carefully: her charge has a long recovery.',
    special: 'Levels her banner and charges, striking with its point and knocking the opponent down on a hit.',
  },
  michael: {
    origin: 'Scripture · Archangel', role: 'Anti-air', rotate: true,
    bio: 'In Revelation 12, Michael and his angels battle the dragon. Catholic teaching identifies angels as spiritual creatures, not human saints.',
    style: 'Powerful sword strikes and aerial interception. Catch opponents as they jump in.',
    special: 'A rising, forward sword attack that intercepts jump-ins and knocks down.',
  },
  pio: {
    origin: 'History · Pietrelcina', role: 'Trickster',
    bio: 'Saint Pio of Pietrelcina was a Capuchin priest known for prayer and his ministry of confession at San Giovanni Rotondo.',
    style: 'Teleport mix-ups and measured strikes. Reappear behind an opponent’s guard.',
    special: 'Vanishes, teleports behind the opponent, then strikes. At a wall, he may reappear in front.',
  },
  patrick: {
    origin: 'History · Ireland', role: 'Tank / zoner',
    bio: 'Captured and enslaved in Ireland as a youth, Saint Patrick later returned as a bishop and missionary to preach the Christian faith.',
    style: 'The roster’s highest health, slower footwork and stronger blows. Control the floor.',
    special: 'Sends a low wave along the ground. It knocks down and must be blocked crouching.',
  },
  francis: {
    origin: 'History · Assisi', role: 'Summoner',
    bio: 'Saint Francis of Assisi founded the Friars Minor and embraced evangelical poverty. His Canticle of the Creatures praises God through creation.',
    style: 'Quick footwork and wolf-assisted pressure. Follow the wolf to close the distance.',
    special: 'Sends his wolf running at the opponent. A fast, mid-height projectile attack.',
  },
  skarn: {
    origin: 'Original character', role: 'Rushdown', rotate: true,
    bio: 'A fictional demon of the ruined abbey. Skarn’s horns, fiery hide and combat powers belong to the game’s fantasy, not a doctrinal depiction.',
    style: 'Fast movement and aggressive close-range pressure. Rush through projectile zoning.',
    special: 'Rushes forward through projectiles while active, knocking down on a hit.',
  },
};

/** One equal-width interval per eligible fighter: no retries or biased fallback. */
export function randomOpponent(player, random = Math.random) {
  if (!ROSTER.includes(player)) throw new RangeError('Unknown player fighter');
  const candidates = ROSTER.filter(id => id !== player), value = random();
  if (!(value >= 0 && value < 1)) throw new RangeError('Random value must be in [0, 1)');
  return candidates[Math.floor(value * candidates.length)];
}

/** P1's home stage; Skarn shares the abbey with Bernard. */
export const matchStage = player => FIGHTERS[player].stage;

/** Shared by gameplay and tests, independent of which identities occupy the slots. */
export const playerInputs = held => [held[0] | held[1], 0];
