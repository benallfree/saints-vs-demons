// The two fighters as sets of simple low-poly shapes, one group per bone. Each bone runs up its own y axis from its start.
import * as THREE from 'three';
import { SIZE, solve } from './poses.js';

const UP = new THREE.Vector3(0, 1, 0);

const mat = (color, more = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.8, ...more });
const glow = (color, strength = 1.6) => mat(0x000000, { emissive: color, emissiveIntensity: strength });

function add(parent, geometry, material, [x = 0, y = 0, z = 0] = [], [rx = 0, ry = 0, rz = 0] = [], [sx = 1, sy = 1, sz = 1] = []) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.scale.set(sx, sy, sz);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
const tube = (top, bottom, height, sides = 8, open = false) => new THREE.CylinderGeometry(top, bottom, height, sides, 1, open);
const ball = (r, w = 8, h = 6) => new THREE.SphereGeometry(r, w, h);
const ring = (r, thick, sides = 6, around = 16) => new THREE.TorusGeometry(r, thick, sides, around);
const spike = (r, h, sides = 6) => new THREE.ConeGeometry(r, h, sides);

/** A tapering curved horn or tail made of short pieces through the points. */
function curved(parent, material, points, r0, r1) {
  const v = points.map(p => new THREE.Vector3(...p));
  for (let i = 0; i + 1 < v.length; i++) {
    const at = k => r0 + (r1 - r0) * (k / (v.length - 1));
    const d = v[i + 1].clone().sub(v[i]);
    const piece = add(parent, tube(at(i + 1), at(i), d.length() * 1.08, 7), material);
    piece.position.copy(v[i]).addScaledVector(d, 0.5);
    piece.quaternion.setFromUnitVectors(UP, d.normalize());
  }
}

const BONES = ['torso', 'skirt', 'head', 'armF', 'armB', 'foreF', 'foreB', 'thighF', 'thighB', 'shinF', 'shinB', 'footF', 'footB'];

function buildSaint(b) {
  const robe = mat(0x7a5230), dark = mat(0x4b3020), skin = mat(0xd9a27c), hair = mat(0x6b3f22);
  const bronze = mat(0xd08a3a, { metalness: 0.45, roughness: 0.35 }), rope = mat(0xe2cf9a), leather = mat(0x33221a);

  add(b.torso, tube(9.6, 7.6, 24, 9), robe, [0, 12, 0], [], [0.78, 1, 1.05]);
  add(b.torso, ball(7.5), robe, [1.5, 17, 0], [], [0.9, 0.9, 1.25]);
  add(b.torso, ring(6.2, 2.7, 6, 12), dark, [-0.5, 25, 0], [Math.PI / 2 - 0.15, 0, 0], [0.95, 1.15, 1]);
  add(b.torso, spike(5, 11, 7), dark, [-6.5, 19, 0], [0, 0, 2.8]);
  add(b.torso, ring(7.2, 1.1, 5, 14), rope, [0, 2, 0], [Math.PI / 2, 0, 0], [0.85, 1.1, 1.2]);
  add(b.torso, tube(0.7, 0.9, 14, 5), rope, [6.4, -5, 3], [0, 0, 0.08]);
  add(b.torso, tube(1.2, 3, 4.6, 8), bronze, [6.8, -13, 3]);
  add(b.torso, tube(0.5, 0.5, 11, 5), rope, [5.5, 20, 3.4], [0.5, 0, -0.2]);
  add(b.torso, tube(0.5, 0.5, 11, 5), rope, [5.5, 20, -3.4], [-0.5, 0, -0.2]);
  add(b.torso, ring(2.6, 0.8, 5, 10), bronze, [8.4, 13, 0], [0, Math.PI / 2, 0]);

  add(b.skirt, tube(7.6, 12, 21, 10, true), mat(0x6c4729, { side: THREE.DoubleSide }), [0, -8, 0], [], [0.85, 1, 1]);

  add(b.head, tube(3.2, 3.6, 6, 7), skin, [0, -7, 0]);
  add(b.head, ball(7.4, 10, 8), skin, [0, 0, 0], [], [0.95, 1.08, 0.9]);
  add(b.head, ring(5, 2.7, 6, 12), hair, [-1.5, 1.6, 0], [Math.PI / 2, 0.3, 0], [0.98, 0.98, 1.7]);
  add(b.head, ball(5, 8, 6), hair, [3.6, -5.2, 0], [], [0.85, 1.05, 1.05]);
  add(b.head, spike(3.6, 7, 7), hair, [4.2, -10, 0], [Math.PI, 0, 0]);
  add(b.head, spike(1.5, 3.4, 5), skin, [7.6, -0.8, 0], [0, 0, -0.5]);
  for (const z of [-2.8, 2.8]) {
    add(b.head, ball(1.15, 6, 5), mat(0xffffff), [6.1, 1.4, z]);
    add(b.head, ball(0.7, 6, 5), mat(0x1b2433), [6.95, 1.4, z]);
    add(b.head, new THREE.BoxGeometry(1.6, 1, 3.4), hair, [6.5, 3.4, z], [z > 0 ? 0.25 : -0.25, 0, 0]);
  }
  const halo = add(b.head, ring(8, 0.75, 6, 28), glow(0xffcc55, 2.2), [-2, 12.5, 0], [Math.PI / 2, 0.22, 0]);
  halo.castShadow = false;

  for (const s of ['F', 'B']) {
    add(b['arm' + s], ball(5), robe);
    add(b['arm' + s], tube(5.2, 4.2, 15, 8), robe, [0, 8, 0]);
    add(b['fore' + s], tube(3.9, 3.2, 10, 8), bronze, [0, 7, 0]);
    add(b['fore' + s], ring(3.9, 0.8, 5, 10), bronze, [0, 11, 0], [Math.PI / 2, 0, 0]);
    add(b['fore' + s], ring(3.4, 0.8, 5, 10), bronze, [0, 3.5, 0], [Math.PI / 2, 0, 0]);
    add(b['fore' + s], ball(4.3, 7, 5), bronze, [0, 15.6, 0], [], [1, 1.05, 0.9]);
    add(b['thigh' + s], tube(4.3, 6, 22, 8), dark, [0, 10, 0]);
    add(b['shin' + s], ball(4.2), dark);
    add(b['shin' + s], tube(3, 4.1, 20, 8), mat(0xb9a684), [0, 10, 0]);
    add(b['foot' + s], new THREE.BoxGeometry(12, 4.4, 6), leather, [2.6, -1.4, 0]);
    add(b['foot' + s], ball(3.5), leather);
  }
}

function buildDemon(b) {
  const red = mat(0xb02a22, { roughness: 0.6 }), deep = mat(0x6d1418, { roughness: 0.7 }), bone = mat(0xe3d2ac);
  const black = mat(0x1d1517), iron = mat(0x3b3a40, { metalness: 0.5, roughness: 0.45 }), fire = glow(0xff6a1a, 2);

  add(b.torso, tube(10.6, 6.6, 25, 9), red, [0, 12.5, 0], [], [0.75, 1, 1.15]);
  for (const z of [-4.8, 4.8]) add(b.torso, ball(5.6, 7, 6), red, [4, 18, z], [], [0.75, 0.85, 1]);
  for (const [y, z] of [[10, 2.2], [10, -2.2], [5.5, 2], [5.5, -2]]) add(b.torso, ball(2.4, 6, 5), deep, [5.6, y, z], [], [0.7, 1, 1]);
  add(b.torso, new THREE.BoxGeometry(0.8, 9, 1), fire, [8.3, 16, 0], [0.25, 0, 0]);
  add(b.torso, new THREE.BoxGeometry(0.8, 5, 0.9), fire, [8, 19, 2.4], [-0.9, 0, 0]);
  add(b.torso, new THREE.BoxGeometry(0.8, 5, 0.9), fire, [7.6, 12, -2], [-0.8, 0, 0]);
  for (let i = 0; i < 4; i++) add(b.torso, spike(1.8, 6, 5), bone, [-8 + i * 0.4, 21 - i * 5.5, 0], [0, 0, 1.9]);
  add(b.torso, ring(7, 1.6, 5, 12), iron, [0, 1.5, 0], [Math.PI / 2, 0, 0], [0.9, 1.15, 1]);
  add(b.torso, ball(2.6, 6, 5), bone, [7.2, 1.5, 0]);

  add(b.skirt, new THREE.BoxGeometry(1.4, 17, 8), black, [6, -8, 0], [0, 0, 0.1]);
  add(b.skirt, new THREE.BoxGeometry(1.4, 15, 9), black, [-6, -7, 0], [0, 0, -0.1]);
  add(b.skirt, tube(7.4, 7.8, 8, 9), black, [0, -3, 0], [], [0.9, 1, 1.05]);

  add(b.head, tube(4.2, 5, 7, 7), red, [-1, -7, 0]);
  add(b.head, ball(7.2, 9, 7), red, [0, 0, 0], [], [1, 1.05, 0.88]);
  add(b.head, new THREE.BoxGeometry(7, 4.4, 7), deep, [4, -4.6, 0], [0, 0, -0.12]);
  add(b.head, new THREE.BoxGeometry(4, 2.4, 10), deep, [5.2, 3.3, 0], [0, 0, -0.35]);
  add(b.head, spike(2.2, 7, 5), deep, [5.5, -9, 0], [Math.PI, 0, -0.25]);
  for (const z of [-2.7, 2.7]) {
    add(b.head, ball(1.4, 6, 5), glow(0xffd23a, 2.6), [6.6, 1, z], [], [0.7, 0.8, 1.2]);
    add(b.head, spike(0.8, 3.2, 5), bone, [7.2, -1.6, z * 0.8]);
    const s = Math.sign(z);
    curved(b.head, bone, [[1, 4, s * 4.5], [1, 8, s * 9], [2.5, 13, s * 11], [6, 17, s * 10.5], [9.5, 18.5, s * 8.5]], 2.7, 0.5);
    add(b.head, spike(1.9, 7, 5), red, [-1.5, 1.5, s * 8], [s * 1.25, 0, 0.3]);
  }

  for (const s of ['F', 'B']) {
    add(b['arm' + s], ball(6.2), red);
    add(b['arm' + s], spike(2.4, 8, 5), bone, [0, -5, 0], [Math.PI, 0, 0]);
    add(b['arm' + s], tube(3.8, 5.2, 16, 8), red, [0, 8, 0]);
    add(b['fore' + s], ball(4), red);
    add(b['fore' + s], tube(4.6, 3.6, 14, 8), deep, [0, 7.5, 0]);
    add(b['fore' + s], tube(4.9, 4.5, 5, 8), iron, [0, 8, 0]);
    add(b['fore' + s], ball(4.3, 7, 5), red, [0, 15.4, 0]);
    for (const z of [-2.4, 0, 2.4]) add(b['fore' + s], spike(1, 6, 4), bone, [1, 20, z]);
    add(b['thigh' + s], tube(4.4, 7, 23, 8), red, [0, 10.5, 0]);
    add(b['shin' + s], ball(4.6), deep);
    add(b['shin' + s], tube(2.9, 4.6, 21, 8), deep, [0, 10.5, 0]);
    add(b['foot' + s], tube(3.2, 5, 6, 7), black, [1, -1, 0], [], [1.25, 1, 1]);
    add(b['foot' + s], spike(1.6, 5, 5), bone, [-4, 2, 0], [0, 0, 1.9]);
  }
}

/** A fighter in the scene. place() puts every bone where the pose says. */
export class Model {
  constructor(id) {
    this.id = id;
    this.group = new THREE.Group();
    this.bones = {};
    for (const name of BONES) this.group.add(this.bones[name] = new THREE.Group());
    (id === 'skarn' ? buildDemon : buildSaint)(this.bones);
    for (const b of Object.values(this.bones)) b.scale.setScalar(SIZE[id]);
    if (id === 'skarn') this.addTail();
    this.materials = new Set();
    this.group.traverse(o => o.isMesh && this.materials.add(o.material));
    for (const m of this.materials) m.userData = { emissive: m.emissive.clone(), strength: m.emissiveIntensity };
  }

  addTail() {
    const red = mat(0xb02a22), tip = mat(0xe3d2ac);
    this.tail = [];
    for (let i = 0; i < 9; i++) {
      const piece = new THREE.Group();
      add(piece, tube(2.9 - i * 0.24, 3.2 - i * 0.24, 6.4, 6), red, [0, 3, 0]);
      if (i === 8) add(piece, spike(3.2, 8, 4), tip, [0, 9, 0], [], [0.5, 1, 1]);
      this.group.add(piece);
      this.tail.push(piece);
    }
  }

  place(pose, { x, y, facing, time, shake = 0 }) {
    const j = solve(pose, this.id), b = this.bones;
    this.group.position.set(x + shake, y, 0);
    // Mirroring instead of turning keeps the chest toward the camera on both sides.
    this.group.scale.set(facing, 1, 1);

    const upright = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), pose.roll - pose.lean);
    const yaw = a => new THREE.Quaternion().setFromAxisAngle(UP, a);
    b.torso.position.fromArray(j.hip);
    b.torso.quaternion.copy(upright).multiply(yaw(-pose.twist));
    b.skirt.position.fromArray(j.hip);
    b.skirt.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), pose.roll - pose.lean * 0.35).multiply(yaw(-pose.twist * 0.5));
    b.head.position.fromArray(j.head);
    b.head.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), pose.roll - pose.lean * 0.3 - pose.head).multiply(yaw(-0.45));

    const from = new THREE.Vector3(), to = new THREE.Vector3();
    const stretch = (bone, a, c) => {
      from.fromArray(j[a]);
      to.fromArray(j[c]).sub(from).normalize();
      bone.position.copy(from);
      bone.quaternion.setFromUnitVectors(UP, to);
    };
    for (const s of ['F', 'B']) {
      stretch(b['arm' + s], 'shoulder' + s, 'elbow' + s);
      stretch(b['fore' + s], 'elbow' + s, 'hand' + s);
      stretch(b['thigh' + s], 'pelvis' + s, 'knee' + s);
      stretch(b['shin' + s], 'knee' + s, 'ankle' + s);
      const foot = b['foot' + s], k = j['knee' + s], a = j['ankle' + s];
      foot.position.fromArray(a);
      // A foot on the floor stays flat. A raised one points the way the shin does.
      const raised = Math.min(1, Math.max(0, (a[1] + y - 6) / 12));
      const shin = Math.atan2(a[1] - k[1], a[0] - k[0]);
      foot.rotation.set(0, 0, raised * (shin + Math.PI / 2) * 0.8);
      foot.rotation.y = s === 'B' ? -0.35 : -0.1;
    }
    if (this.tail) this.swingTail(j.hip, pose, time);
  }

  swingTail(hip, pose, time) {
    let angle = 1.9 - pose.lean * 0.6 + pose.roll * 0.4;
    const at = new THREE.Vector3(hip[0] - 5, hip[1] - 1, -2);
    this.tail.forEach((piece, i) => {
      angle += i < 4 ? 0.1 : -0.27;
      const a = angle + Math.sin(time * 0.06 - i * 0.55) * 0.14;
      piece.position.copy(at);
      piece.rotation.set(Math.sin(time * 0.045 - i * 0.4) * 0.2, 0, a);
      at.add(new THREE.Vector3(0, 5.6, 0).applyEuler(piece.rotation));
      at.y = Math.max(at.y, 3);
    });
  }

  /** Lights the whole figure up, from 0 to 1. */
  flash(amount, color = 0xffffff) {
    if (amount === this.flashed) return;
    this.flashed = amount;
    const c = new THREE.Color(color);
    for (const m of this.materials) {
      m.emissive.copy(m.userData.emissive).lerp(c, amount);
      m.emissiveIntensity = m.userData.strength + (0.9 - m.userData.strength) * amount;
    }
  }
}
