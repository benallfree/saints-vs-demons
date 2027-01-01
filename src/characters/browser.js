// The character browser: shows one character at a time from any side, in any move and at any step. It is for checking the
// models, so it has its own plain scene and doesn't load the match, the stages or the sound.
import * as THREE from 'three';
import { loadModel, plainMaterial } from '../render/models.js';
import { solve } from '../render/poses.js';
import { STEPS_PER_SECOND } from '../sim/match.js';
import { axes, FOV, mirrorView, orbit, pan, presetView, readAddress, SURFACES, VIEWS, writeAddress, zoom } from './camera.js';
import { CHARACTERS, describe, hasMove, isHidden, moveList, Playback, titleOf } from './moves.js';

const SPEEDS = [1, 0.5, 0.25, 0.1];
/** Degrees a second. */
const TURNTABLE = 24;
const TILE = 20;

const first = readAddress(location.search);
/** What is shown. view, move, facing, surface and skeleton are as in readAddress. */
const state = { ...first, playing: first.step === null, speed: 1, turning: false };
let model = null, play = null;
/** True when the picture has to be drawn again. */
let changed = true;

// The page

document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('style.css', import.meta.url).href }));
document.body.className = 'characters';
document.body.innerHTML = `
<canvas id="figure"></canvas>
<section id="left">
  <h1></h1><p id="size"></p>
  <div class="row"><button data-do="previous" title="Previous character ([)">Previous</button><button data-do="next" title="Next character (])">Next</button></div>
  <div id="who" class="list"></div>
  <h2>View</h2><div id="views" class="grid"></div>
  <div class="row"><button data-do="reset" title="R">Reset</button><button data-do="turntable" title="T">Turntable</button></div>
  <h2>Surface</h2><div id="surfaces" class="row"></div>
  <div class="row"><button data-do="skeleton" title="K">Skeleton</button><button data-do="mirrored" title="M. The game mirrors the fighter on the right.">Mirrored</button></div>
</section>
<section id="right"><h2>Move</h2><div id="moves" class="list"></div></section>
<section id="bottom">
  <div class="row">
    <button data-do="play" title="Space"></button>
    <button data-do="back" title="Left arrow or comma">Step back</button><button data-do="forward" title="Right arrow or period">Step</button>
    <span id="speeds" class="row"></span><output id="where"></output>
  </div>
  <input id="scrub" type="range" min="0" value="0" aria-label="Step">
  <p>Drag to turn, right-drag or Shift-drag to move, scroll or pinch to zoom. 1 to ${Object.keys(VIEWS).length} choose a view, [ and ] the character, up and down the move. H hides the panels. Esc opens the game.</p>
</section>
<p id="notice"></p>`;
const $ = s => document.querySelector(s);
const canvas = $('#figure'), scrub = $('#scrub'), notice = $('#notice');

/** Fills a panel with buttons that set a value. Returns a function that marks the current one. */
function choices(panel, entries, choose) {
  const buttons = entries.map(([value, label, title = '']) => {
    const b = Object.assign(document.createElement('button'), { textContent: label, title });
    b.onclick = () => choose(value);
    return b;
  });
  $(panel).replaceChildren(...buttons);
  return value => buttons.forEach((b, i) => {
    const on = entries[i][0] === value;
    if (on && !b.classList.contains('on')) b.scrollIntoView({ block: 'nearest' });
    b.classList.toggle('on', on);
  });
}

// The scene

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
// The same color handling as the game, so that the colors match.
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 1, 4000);
scene.background = new THREE.Color(0x5b5f66);
{
  // Light from everywhere, a little stronger from above, and a lamp that moves with the camera, so no side is dark.
  const room = new THREE.Scene(), ball = new THREE.SphereGeometry(10, 32, 16), colors = [], at = ball.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const v = 0.5 + 0.4 * (at.getY(i) / 10) + 0.5 * Math.max(0, Math.sin(Math.atan2(at.getZ(i), at.getX(i)) * 3)) ** 4;
    colors.push(v, v, v);
  }
  ball.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  room.add(new THREE.Mesh(ball, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const maker = new THREE.PMREMGenerator(renderer);
  scene.environment = maker.fromScene(room, 0.02).texture;
  maker.dispose();
  const lamp = new THREE.DirectionalLight(0xffffff, 1.5);
  lamp.position.set(-0.5, 0.7, 1);
  lamp.target.position.set(0, 0, 0);
  camera.add(lamp, lamp.target);
  scene.add(camera);
}
const floor = new THREE.GridHelper(TILE * 20, 20, 0x9a9fa8, 0x9a9fa8);
scene.add(floor);

/** Lines of the skeleton, drawn as thin rods over everything else, because lines are always one pixel wide. */
const bones = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6), new THREE.MeshBasicMaterial({ depthTest: false, transparent: true, toneMapped: false }), 200);
bones.renderOrder = 10;
bones.frustumCulled = false;

const LIMBS = [['hip', 'chest'], ['chest', 'head'], ['shoulderF', 'shoulderB'], ['pelvisF', 'pelvisB'],
  ...['F', 'B'].flatMap(s => [['shoulder', 'elbow'], ['elbow', 'hand'], ['pelvis', 'knee'], ['knee', 'ankle']].map(pair => pair.map(j => j + s)))];
const WOLF_LIMBS = [['tail', 'body'], ['body', 'head'], ...['FF', 'FB', 'BF', 'BB'].flatMap(s => [['body', 'leg' + s], ['leg' + s, `leg${s}2`]])];

/** Yellow rods join the joints. Every bone also has its own axes: x red, y green and z blue. */
function drawBones() {
  const thick = Math.min(1, state.view.distance / 290) * 0.45, color = new THREE.Color(), place = new THREE.Matrix4();
  const from = new THREE.Vector3(), to = new THREE.Vector3(), turn = new THREE.Quaternion(), size = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let n = 0;
  const rod = (a, b, hex, width) => {
    from.set(...a);
    to.set(...b).sub(from);
    const length = to.length();
    if (length < 0.01) return;
    place.compose(from.addScaledVector(to, 0.5), turn.setFromUnitVectors(up, to.divideScalar(length)), size.set(width, length, width));
    bones.setMatrixAt(n, place);
    bones.setColorAt(n++, color.set(hex));
  };
  const at = name => model.bones[name].position.toArray(), join = (a, b) => rod(a, b, 0xffd91a, thick);
  for (const { position, quaternion } of Object.values(model.bones)) {
    [0xff3333, 0x33ff4d, 0x598cff].forEach((hex, i) => {
      rod(position, new THREE.Vector3().setComponent(i, 5).applyQuaternion(quaternion).add(position), hex, thick * 0.6);
    });
  }
  if (play.pose) {
    const joints = solve(play.pose, state.id);
    for (const [a, b] of LIMBS) join(joints[a], joints[b]);
    for (const chain of ['tail', 'cape', 'flag']) for (let i = 1; model.bones[chain + i]; i++) join(at(chain + (i - 1)), at(chain + i));
  } else for (const [a, b] of WOLF_LIMBS) join(at(a), at(b));
  bones.count = n;
  bones.instanceMatrix.needsUpdate = bones.instanceColor.needsUpdate = true;
}

/** Gives every mesh its own colors, plain gray, or lines instead of surfaces. */
function dress() {
  model.group.traverse(o => {
    if (o.isSprite) o.visible = state.surface === 'colors';
    if (!o.isMesh || o === bones) return;
    o.userData.colors ??= o.material;
    const look = { color: 0x808080, roughness: 0.7, side: o.material.side };
    o.userData.gray ??= o.isSkinnedMesh ? plainMaterial(model, look) : new THREE.MeshStandardMaterial(look);
    o.material = state.surface === 'gray' ? o.userData.gray : o.userData.colors;
    o.material.wireframe = state.surface === 'wire';
  });
}

// What is shown

const models = {};
async function showCharacter(id, step = null) {
  state.id = id;
  const move = hasMove(id, state.move) ? state.move : 'idle', title = titleOf(id);
  document.title = `${title} - Saints versus Demons`;
  $('#left h1').textContent = title;
  $('#size').textContent = '';
  markWho(id);
  notice.textContent = `Loading ${title}`;
  if (model) scene.remove(model.group);
  model = play = null;
  changed = true;
  let loaded;
  try {
    loaded = await (models[id] ??= loadModel(id));
  } catch (e) {
    delete models[id];
    if (state.id === id) notice.textContent = e.message;
    console.error(e);
    return;
  }
  // Another character may have been chosen in the meantime.
  if (state.id !== id || model === loaded) return;
  notice.textContent = '';
  model = loaded;
  scene.add(model.group);
  model.group.add(bones);
  const meshes = [];
  model.group.traverse(o => o.isSkinnedMesh && meshes.push(o.geometry));
  const sum = count => meshes.reduce((n, g) => n + count(g), 0).toLocaleString('en-US');
  $('#size').textContent = `${sum(g => g.index.count / 3)} triangles, ${sum(g => g.attributes.position.count)} vertices, ${Object.keys(model.bones).length} bones`;
  markMove = choices('#moves', moveList(id), m => showMove(m));
  dress();
  showMove(move, step);
}
let markMove = () => {};
function showMove(move, step = null) {
  state.move = move;
  if (!model) return;
  play = new Playback(state.id, move);
  scrub.max = play.length - 1;
  markMove(move);
  goTo(step ?? 0);
}
function goTo(time) {
  if (!model) return;
  play.seek(time, model, state.facing);
  owed = 0;
  changed = true;
}
function pauseAt(time) {
  setPlaying(false);
  goTo(time);
}
function setPlaying(on) {
  state.playing = on;
  $('[data-do=play]').textContent = on ? 'Pause' : 'Play';
  changed = true;
}
function setView(view) {
  state.view = view;
  changed = true;
}
function setSurface(surface) {
  state.surface = surface;
  markSurface(surface);
  if (model) dress();
  changed = true;
}
function toggle(name, on) {
  state[name] = on;
  $(`[data-do=${name === 'turning' ? 'turntable' : name}]`).classList.toggle('on', on);
  changed = true;
}
const neighbor = (list, now, by) => list[(list.indexOf(now) + by + list.length) % list.length];
const nextCharacter = by => changeCharacter(neighbor(CHARACTERS, state.id, by));
/** The wolf is much smaller than the fighters, so going to it or from it starts with a new view. */
function changeCharacter(id) {
  if ((id === 'wolf') !== (state.id === 'wolf')) setView(presetView(state.view.head ? 'face' : 'angled', id, state.facing));
  showCharacter(id);
}
const nextMove = by => showMove(neighbor(moveList(state.id).map(([m]) => m), state.move, by));
const view = name => setView(presetView(name, state.id, state.facing));

const actions = {
  previous: () => nextCharacter(-1),
  next: () => nextCharacter(1),
  reset: () => {
    toggle('turning', false);
    view('angled');
  },
  turntable: () => toggle('turning', !state.turning),
  skeleton: () => toggle('skeleton', !state.skeleton),
  mirrored: () => {
    state.facing = -state.facing;
    toggle('mirrored', state.facing < 0);
    setView(mirrorView(state.view));
    if (play) goTo(play.time);
  },
  play: () => setPlaying(!state.playing),
  back: () => play && pauseAt(play.time - 1),
  forward: () => play && pauseAt(play.time + 1),
  gray: () => setSurface(state.surface === 'gray' ? 'colors' : 'gray'),
  wire: () => setSurface(state.surface === 'wire' ? 'colors' : 'wire'),
  hide: () => document.body.classList.toggle('bare'),
  leave: () => location.assign(location.pathname),
  moveUp: () => nextMove(-1),
  moveDown: () => nextMove(1),
};
const markWho = choices('#who', CHARACTERS.map(id => [id, titleOf(id)]), changeCharacter);
const markSurface = choices('#surfaces', Object.entries(SURFACES).map(([id, name]) => [id, name, { gray: 'G', wire: 'W' }[id]]), setSurface);
choices('#views', Object.entries(VIEWS).map(([id, [name]], i) => [id, name, String(i + 1)]), view);
const markSpeed = choices('#speeds', SPEEDS.map(s => [s, s === 1 ? 'Full speed' : `${s}x`]), speed => {
  state.speed = speed;
  markSpeed(speed);
});
for (const b of document.querySelectorAll('[data-do]')) b.onclick = () => actions[b.dataset.do]();
scrub.oninput = () => play && pauseAt(play.time - play.index + Number(scrub.value));

// Keys and pointer

const KEYS = {
  Space: 'play', ArrowLeft: 'back', Comma: 'back', ArrowRight: 'forward', Period: 'forward', ArrowUp: 'moveUp', ArrowDown: 'moveDown',
  BracketLeft: 'previous', BracketRight: 'next', KeyR: 'reset', KeyT: 'turntable', KeyK: 'skeleton', KeyM: 'mirrored', KeyG: 'gray', KeyW: 'wire', KeyH: 'hide', Escape: 'leave',
};
const REPEATS = ['back', 'forward', 'moveUp', 'moveDown'];
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const number = /^Digit([1-9])$/.exec(e.code), preset = number && Object.keys(VIEWS)[number[1] - 1], action = KEYS[e.code];
  if (!preset && !action) return;
  e.preventDefault();
  if (e.repeat && !REPEATS.includes(action)) return;
  if (preset) view(preset);
  else actions[action]();
});

const fingers = new Map();
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => {
  canvas.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, moves: e.button !== 0 || e.shiftKey });
});
canvas.addEventListener('pointermove', e => {
  const f = fingers.get(e.pointerId);
  if (!f) return;
  const dx = e.clientX - f.x, dy = e.clientY - f.y, height = canvas.clientHeight;
  const other = [...fingers.values()].find(o => o !== f);
  if (other) {
    // Two fingers zoom by their distance, and each moves the picture by half of its own movement.
    const apart = Math.hypot(f.x - other.x, f.y - other.y), now = Math.hypot(e.clientX - other.x, e.clientY - other.y);
    setView(zoom(pan(state.view, dx / 2, dy / 2, height), Math.max(1, apart) / Math.max(1, now)));
  } else if (f.moves) setView(pan(state.view, dx, dy, height));
  else setView(orbit(state.view, (dx / height) * 270, (dy / height) * 270));
  Object.assign(f, { x: e.clientX, y: e.clientY });
});
for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, e => fingers.delete(e.pointerId));
canvas.addEventListener('wheel', e => {
  e.preventDefault();
  // A pinch on a trackpad arrives as a wheel with ctrlKey and small steps.
  const pixels = e.deltaY * (e.deltaMode ? 30 : 1);
  setView(zoom(state.view, Math.exp(Math.max(-150, Math.min(150, pixels)) * (e.ctrlKey ? 0.01 : 0.002))));
}, { passive: false });

// Drawing

function draw() {
  const { view } = state, center = new THREE.Vector3(...view.offset);
  if (play) {
    const { frame, x } = play;
    // The character stays in the middle and the floor moves under it. A jump moves the floor down.
    model.group.position.x = 0;
    floor.position.x = -((x * state.facing) % TILE);
    center.y += frame.y;
    if (view.head) {
      center.x += model.bones.head.position.x * state.facing;
      center.y += model.bones.head.position.y;
      center.z += model.bones.head.position.z;
    }
    const hidden = isHidden(frame.f);
    model.group.traverse(o => { if (o.isMesh && o !== bones) o.visible = !hidden; });
    bones.visible = state.skeleton;
    if (state.skeleton) drawBones();
    scrub.value = play.index;
    $('#where').textContent = `Step ${play.index} of ${play.length - 1}: ${describe(frame)}`;
  }
  const { out, up } = axes(view);
  camera.position.set(...out).multiplyScalar(view.distance).add(center);
  camera.up.set(...up);
  camera.lookAt(center);
  camera.near = Math.max(0.5, view.distance / 40);
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
}

let last = performance.now(), owed = 0, savedAt = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const passed = Math.min(now - last, 100);
  last = now;
  if (state.playing && play) {
    owed += (passed / 1000) * STEPS_PER_SECOND * state.speed;
    for (; owed >= 1; owed--) {
      play.next(model, state.facing);
      changed = true;
    }
  }
  if (state.turning) setView(orbit(state.view, (TURNTABLE * passed) / 1000, 0));
  if (changed) {
    changed = false;
    draw();
  }
  // Browsers limit how often a page may change its address.
  if (now - savedAt > 500) {
    savedAt = now;
    const address = writeAddress({ ...state, step: state.playing || !play ? null : play.time });
    if (address !== location.search && play) history.replaceState(null, '', address);
  }
}

new ResizeObserver(() => {
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  camera.aspect = canvas.clientWidth / canvas.clientHeight;
  changed = true;
  draw();
}).observe(canvas);
markSurface(state.surface);
markSpeed(state.speed);
toggle('skeleton', state.skeleton);
toggle('mirrored', state.facing < 0);
setPlaying(state.playing);
showCharacter(state.id, state.step);
requestAnimationFrame(loop);
window.characters = { state, actions, renderer, scene, camera, goTo, setView, get play() { return play; }, get model() { return model; } };
