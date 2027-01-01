// Where the camera of the character browser is, and the page address that brings back what it shows.
import { CHARACTERS, hasMove } from './moves.js';

export const FOV = 30;
const NEAREST = 12, FARTHEST = 1500, STEEPEST = 89.5;
const RAD = Math.PI / 180;
const clamp = (v, low, high) => Math.max(low, Math.min(high, v));

/**
 * The preset views, as [name, yaw, pitch, follows the head]. Yaw 0 is in front of the character, where the opponent
 * stands. Yaw 90 is the side that the game's camera sees.
 */
export const VIEWS = {
  angled: ['Angled', 50, 8],
  front: ['Front', 0, 0],
  near: ['Game side', 90, 0],
  back: ['Back', 180, 0],
  far: ['Far side', 270, 0],
  top: ['Top', 90, STEEPEST],
  below: ['Below', 90, -STEEPEST],
  face: ['Face', 26, 0, true],
};

/** offset moves the middle of the picture away from the point the camera follows: the feet, or the head for the face. */
export function presetView(name, id, facing = 1) {
  const [, yaw, pitch, head] = VIEWS[name], wolf = id === 'wolf';
  // The wolf's head points straight ahead. The fighters look a little toward the game's camera.
  const at = head && wolf ? 0 : yaw, turned = facing > 0 ? at : 180 - at;
  return head
    ? { yaw: turned, pitch, distance: wolf ? 90 : 80, offset: [0, wolf ? 2 : 4, 0], head: true }
    : { yaw: turned, pitch, distance: wolf ? 190 : id === 'michael' ? 350 : 290, offset: [0, wolf ? 20 : id === 'michael' ? 62 : 52, 0], head: false };
}

/** The unit vectors from the middle of the picture to the camera, to the right of the picture and up. */
export function axes({ yaw, pitch }) {
  const a = yaw * RAD, p = pitch * RAD, [c, s, h, v] = [Math.cos(a), Math.sin(a), Math.cos(p), Math.sin(p)];
  return { out: [c * h, v, s * h], right: [s, 0, -c], up: [-c * v, h, -s * v] };
}

/** Turns the camera around the character, in degrees. It can go around forever but not over the top. */
export const orbit = (view, yaw, pitch) => ({ ...view, yaw: view.yaw + yaw, pitch: clamp(view.pitch + pitch, -STEEPEST, STEEPEST) });
export const zoom = (view, factor) => ({ ...view, distance: clamp(view.distance * factor, NEAREST, FARTHEST) });
/** Moves the picture by pixels, so that the character stays under the pointer. height is the picture's height in pixels. */
export function pan(view, dx, dy, height) {
  const { right, up } = axes(view), unit = (2 * view.distance * Math.tan((FOV / 2) * RAD)) / height;
  return { ...view, offset: view.offset.map((v, i) => v + (up[i] * dy - right[i] * dx) * unit) };
}
/** The view from the same place relative to the character and the game's camera, when the character faces the other way. */
export const sideView = view => ({ ...view, yaw: 180 - view.yaw, offset: [-view.offset[0], view.offset[1], view.offset[2]] });

export const SURFACES = { colors: 'Colors', gray: 'Gray', wire: 'Wireframe' };

/** Reads what to show from the page address, and replaces anything missing or unknown with a default. */
export function readAddress(search) {
  const q = new URLSearchParams(search), id = CHARACTERS.includes(q.get('characters')) ? q.get('characters') : CHARACTERS[0];
  const facing = q.get('facing') === 'left' ? -1 : 1, move = hasMove(id, q.get('move')) ? q.get('move') : 'idle';
  const named = q.get('view'), numbers = (named ?? '').split(',').map(Number);
  let view = presetView(Object.hasOwn(VIEWS, named ?? '') ? named : 'angled', id, facing);
  if (numbers.length === 7 && numbers.every(Number.isFinite)) {
    const [yaw, pitch, distance, x, y, z, head] = numbers;
    view = zoom(orbit({ yaw, pitch, distance, offset: [x, y, z], head: !!head }, 0, 0), 1);
  }
  const step = /^-?\d{1,7}$/.test(q.get('step') ?? '') ? Number(q.get('step')) : null;
  return { id, move, facing, view, step, surface: Object.hasOwn(SURFACES, q.get('surface') ?? '') ? q.get('surface') : 'colors', skeleton: q.has('skeleton') };
}

/** The address for what is shown. step is null while the move plays. */
export function writeAddress({ id, move, facing, view, step, surface, skeleton }) {
  const short = v => String(Math.round(v * 10) / 10), yaw = ((view.yaw % 360) + 360) % 360;
  const parts = [`characters=${id}`, `move=${move}`];
  if (step !== null) parts.push(`step=${step}`);
  parts.push('view=' + [yaw, view.pitch, view.distance, ...view.offset].map(short).concat(view.head ? 1 : 0).join());
  if (surface !== 'colors') parts.push(`surface=${surface}`);
  if (skeleton) parts.push('skeleton=1');
  if (facing < 0) parts.push('facing=left');
  return '?' + parts.join('&');
}
