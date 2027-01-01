// The pose the bodies are sculpted in: upright, arms out, legs apart. Lengths match BONES in src/render/poses.js.
//
// Bone frames: y runs along the bone. On arms and legs -x is the front (biceps, kneecap) and z points at the camera.
// On the torso, head and feet x is forward and y is up.
const along = (o, d, k) => [o[0] + d[0] * k, o[1] + d[1] * k, o[2] + d[2] * k];
const upright = origin => ({ origin, x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] });
const limb = (origin, y) => ({ origin, x: [-1, 0, 0], y, z: [0, y[2], -y[1]] });

const HIP = [0, 43, 0], CHEST = 68;
export const REST = { torso: upright(HIP), skirt: upright(HIP), head: upright([0, CHEST + 14, 0]) };
for (const [s, side] of [['F', -1], ['B', 1]]) {
  const arm = [0, -0.6, 0.8 * side], leg = [0, -Math.cos(0.17), Math.sin(0.17) * side];
  const shoulder = [0, CHEST, 9.5 * side], pelvis = [0, 43, 5.5 * side];
  REST['arm' + s] = limb(shoulder, arm);
  // The hand is written in the forearm's measures, with the wrist at y = 14.6. It turns around the wrist.
  REST['fore' + s] = REST['hand' + s] = limb(along(shoulder, arm, 15.5), arm);
  REST['thigh' + s] = limb(pelvis, leg);
  REST['shin' + s] = limb(along(pelvis, leg, 21.5), leg);
  REST['foot' + s] = upright(along(pelvis, leg, 43));
}
export const TAIL = 10, TAIL_STEP = 5.4;
export const TAIL_REST = Object.fromEntries(Array.from({ length: TAIL }, (_, i) => ['tail' + i, upright([-60, i * TAIL_STEP, 0])]));

/** Which bones may share a stretch of skin. */
export const LINKS = { torso: ['skirt', 'head', 'armF', 'armB'], head: ['torso'], skirt: ['torso', 'thighF', 'thighB'] };
for (const s of ['F', 'B']) {
  LINKS['arm' + s] = ['torso', 'fore' + s];
  LINKS['fore' + s] = ['arm' + s];
  LINKS['thigh' + s] = ['skirt', 'shin' + s];
  LINKS['shin' + s] = ['thigh' + s, 'foot' + s];
  LINKS['foot' + s] = ['shin' + s];
}
