// The two fighters: sculpted meshes from models/, bent by a skeleton that follows the poses.
import * as THREE from 'three';
import { glowSprite } from './stage.js';
import { headSize, SIZE, solve, solveHands, WRIST } from './poses.js';
import { unpack } from './unpack.js';

const Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0);

/** Loads one fighter's meshes and bones, or the wolf's. */
export async function loadModel(id) {
  const reply = await fetch(import.meta.resolve(`../../models/${id}.bin`));
  if (!reply.ok) throw new Error(`models/${id}.bin is missing. Run npm run build.`);
  // The files are compressed already, so they are small on any web host, whatever its settings.
  const { bones, parts } = unpack(await new Response(reply.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const meshes = parts.map(p => {
    const g = new THREE.BufferGeometry();
    for (const [name, columns, normalized] of [['position', 3, false], ['normal', 4, true], ['tint', 4, true], ['surface', 4, true], ['skinIndex', 4, false], ['skinWeight', 4, true]]) {
      g.setAttribute(name, new THREE.BufferAttribute(p[name], columns, normalized));
    }
    g.setIndex(new THREE.BufferAttribute(p.index, 1));
    return { name: p.name, geometry: g };
  });
  return id === 'wolf' ? new Wolf(id, bones, meshes) : new Model(id, bones, meshes);
}

// Fine surface detail by kind of material, as a height over the skin. It sticks to the body because it uses the rest pose.
const DETAIL = `
  varying vec3 vRest; varying vec3 vTint; varying vec3 vSurf; flat varying float vKind;
  uniform float pulse; uniform vec3 glowColor;
  float h1(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float n1(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(mix(h1(i), h1(i + vec3(1,0,0)), f.x), mix(h1(i + vec3(0,1,0)), h1(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h1(i + vec3(0,0,1)), h1(i + vec3(1,0,1)), f.x), mix(h1(i + vec3(0,1,1)), h1(i + vec3(1,1,1)), f.x), f.y), f.z); }
  // Distance to the nearest border between random cells.
  float cells(vec3 p) { vec3 i = floor(p), f = fract(p); float a = 9., b = 9.;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
      vec3 o = vec3(x, y, z), q = i + o; vec3 r = o + vec3(h1(q), h1(q + 17.), h1(q + 43.)) * .8 - f; float d = dot(r, r);
      if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    return sqrt(b) - sqrt(a); }
  float crack(vec3 p) { vec3 q = p * .27 + n1(p * .55) * .8; return smoothstep(.02, .0, cells(q) - .07 * vSurf.z * (.35 + n1(p * .4))) * step(.05, vSurf.z); }
  float detail(vec3 p) {
    if (vKind < .5) return 0.;
    // Skin: pores, and a fine net of creases.
    if (vKind < 1.5) return n1(p * 14.) * .006 - smoothstep(.3, .0, cells(p * 11.)) * .0035;
    if (vKind < 2.5) return (sin(p.y * 8.) * sin((p.x + p.z) * 8.) * .5 + n1(p * 3.)) * .05;
    if (vKind < 3.5) return n1(p * vec3(1.5, 9., 1.5)) * .03 + n1(p * 2.5) * .03;
    if (vKind < 4.5) return n1(p * vec3(6., 1., 6.)) * .09;
    if (vKind < 5.5) return n1(p * vec3(2.5, 6., 2.5)) * .05;
    if (vKind > 7.5) return 0.;
    if (vKind < 6.5) return min(1., cells(p * (p.y > 74. ? 2.3 : 1.35)) * 2.5) * (p.y > 74. ? .04 : .07) + n1(p * 5.) * .03;
    return min(1., cells(p * 2.2) * 2.5) * .05;
  }
  vec3 roughen(vec3 pos, vec3 N, float side) {
    vec3 rx = dFdx(vRest), ry = dFdy(vRest); float fade = 1. - smoothstep(.08, .3, max(length(rx), length(ry)));
    if (fade <= 0.) return N;
    float h = detail(vRest);
    vec2 dH = vec2(detail(vRest + rx) - h, detail(vRest + ry) - h) * fade;
    vec3 sx = dFdx(pos), sy = dFdy(pos), r1 = cross(sy, N), r2 = cross(N, sx); float det = dot(sx, r1) * side;
    return normalize(abs(det) * N - sign(det) * (dH.x * r1 + dH.y * r2));
  }`;

// Cloth that would sink through the floor lies on it instead.
const keepAboveFloor = (s, uniforms) => {
  s.uniforms.ground = uniforms.ground;
  s.vertexShader = s.vertexShader
    .replace('#include <common>', '#include <common>\n uniform float ground;')
    .replace('#include <skinning_vertex>', '#include <skinning_vertex>\n transformed.y = max(transformed.y, ground + .25);');
};

/** One plain color for a whole figure, without the fine surface detail. The character browser uses it to show the shape. */
export function plainMaterial(rig, options) {
  const m = new THREE.MeshStandardMaterial(options);
  m.onBeforeCompile = s => keepAboveFloor(s, rig.uniforms);
  return m;
}

// Eyes are painted for every pixel: white with fine veins, an iris with fibers and a dark rim, and a pupil.
const EYES = `
  uniform vec4 eye; uniform vec2 gaze; uniform float slit;
  vec3 paintEye(vec3 p, vec3 tint) {
    vec3 q = p - eye.xyz; float side = sign(p.z); q.z = p.z - side * eye.z; q = normalize(q);
    vec3 g = normalize(vec3(1., gaze.y, gaze.x)), u = normalize(cross(vec3(0., 1., 0.), g)), v = cross(g, u);
    vec2 d = vec2(dot(q, u), dot(q, v)); float r = length(d) / eye.w, a = atan(d.y, d.x);
    float veins = smoothstep(.62, .8, n1(vec3(a * 5., r * 2.5, side * 3.) + n1(q * 9.) * 1.5)) * smoothstep(1.3, 2.6, r);
    vec3 white = mix(vec3(.66, .62, .58), vec3(.5, .2, .16), veins * .35 + smoothstep(1.7, 2.9, r) * .35);
    float fiber = n1(vec3(a * 14., r * 2., side * 7.)) * .6 + n1(vec3(a * 30., r * 4., 3.)) * .4;
    vec3 iris = tint * mix(.55, 1.5, fiber) * mix(1.35, .75, smoothstep(.35, .95, r)) * (1. + .5 * smoothstep(.1, -.8, d.y / eye.w));
    iris *= 1. - .8 * smoothstep(.78, 1., r);
    if (slit > 0.) white = vec3(.16, .03, .02);
    float hole = slit > 0. ? length(d / eye.w * vec2(3.2, 1.05)) : r;
    iris *= smoothstep(.36, .44, hole);
    // The upper lid shades the eyeball.
    return mix(iris, white, smoothstep(.94, 1.06, r)) * mix(1., .35, smoothstep(.1, .55, q.y));
  }`;

// Light goes a little way into skin and comes out redder, so the edge of a shadow is soft and warm.
const SKIN_LIGHT = THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', `
  vec3 irradiance = dotNL * directLight.color;
  if (vKind == 1.) { float raw = dot(geometryNormal, directLight.direction); vec3 w = vec3(.28, .1, .05); irradiance = directLight.color * pow(saturate((raw + w) / (1. + w)), 1. + w); }`);

function material(uniforms, options = {}) {
  const m = new THREE.MeshStandardMaterial({ emissive: 0x000000, envMapIntensity: 1, ...options });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms);
    keepAboveFloor(s, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 tint; attribute vec4 surface;
        varying vec3 vRest; varying vec3 vTint; varying vec3 vSurf; flat varying float vKind;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vRest = position; vTint = tint.rgb; vSurf = surface.rgb; vKind = floor(surface.a * 255. + .5);`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>' + DETAIL + EYES)
      .replace('#include <lights_physical_pars_fragment>', SKIN_LIGHT)
      .replace('#include <color_fragment>', `diffuseColor.rgb = pow(vTint, vec3(2.2));
        if (vKind == 8.) diffuseColor.rgb = paintEye(vRest, diffuseColor.rgb);
        float hot = max(vKind == 6. ? crack(vRest) * .7 : 0., smoothstep(.72, .85, vSurf.z));
        if (vKind == 6.) diffuseColor.rgb *= 1. - .85 * hot;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vSurf.x + (n1(vRest * 1.7) - .5) * .18, .05, 1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y;')
      .replace('#include <normal_fragment_maps>', 'normal = roughen(-vViewPosition, normal, faceDirection);')
      // Hair shines less than a flat ribbon would.
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        if (vKind == 9. || vKind == 4.) { material.specularColor *= .3; material.specularColorBlended *= .3; material.specularF90 = .25; }`)
      .replace('#include <emissivemap_fragment>', `if (vKind == 8. && slit > 0.) totalEmissiveRadiance += diffuseColor.rgb * .9;
        totalEmissiveRadiance += glowColor * hot * pulse + vec3(.3, .25, .03) * pow(hot, 5.) * pulse;`);
  };
  return m;
}

const gold = () => new THREE.MeshStandardMaterial({ color: 0xd9973f, metalness: 0.9, roughness: 0.25 });

/** Meshes bent by a set of bones. */
class Rig {
  constructor(id, bones, parts) {
    this.id = id;
    this.group = new THREE.Group();
    this.bones = {};
    const list = bones.map(b => {
      const bone = this.bones[b.name] = new THREE.Bone();
      bone.matrix.makeBasis(...[b.x, b.y, b.z].map(v => new THREE.Vector3(...v))).setPosition(...b.origin);
      bone.matrix.decompose(bone.position, bone.quaternion, bone.scale);
      this.group.add(bone);
      return bone;
    });
    this.group.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(list);
    const glowColor = new THREE.Color(...(id === 'skarn' ? [1, 0.2, 0.015] : [1, 0.62, 0.12]));
    this.uniforms = { pulse: { value: 1 }, ground: { value: 0 }, glowColor: { value: glowColor }, eye: { value: new THREE.Vector4(4.3, 81.8, 2.33, id === 'skarn' ? 0.56 : 0.46) }, gaze: { value: new THREE.Vector2(-0.22, 0) }, slit: { value: id === 'skarn' ? 1 : 0 } };
    this.materials = [];
    for (const { name, geometry } of parts) {
      const m = material(this.uniforms, name === 'cloth' || name === 'hair' ? { side: THREE.DoubleSide } : {});
      const mesh = new THREE.SkinnedMesh(geometry, m);
      mesh.castShadow = name !== 'hair';
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      mesh.bind(skeleton, new THREE.Matrix4());
      this.materials.push(m);
    }
    for (const b of list) b.scale.setScalar(SIZE[id] ?? 1);
    if (SIZE[id]) this.bones.head.scale.setScalar(headSize(id));
  }

  /** Makes the glowing cracks brighter, from 0 to 1. It holds until the figure is placed again. */
  heat(amount) {
    this.uniforms.pulse.value *= 1 + 1.6 * amount;
  }

  /** Lights the whole figure up, from 0 to 1. */
  flash(amount) {
    for (const m of this.materials) m.emissive.setRGB(0.8 * amount, 0.72 * amount, 0.6 * amount);
  }
}

/** A fighter in the scene. place() puts every bone where the pose says. */
export class Model extends Rig {
  constructor(id, bones, parts) {
    super(id, bones, parts);
    const chain = name => bones.filter(b => b.name.startsWith(name)).map(b => this.bones[b.name]);
    this.tail = chain('tail');
    this.cape = chain('cape');
    this.flag = chain('flag');
    // How fast the fighter is moving forward and up, smoothed, for the things that trail behind.
    this.drift = this.lift = 0;
    // How fast the fighter is turning around, smoothed.
    this.spin = 0;
    if (id === 'tolliver') this.addHalo();
  }

  addHalo() {
    const halo = this.halo = new THREE.Group(), light = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.95, 0.28), fog: false });
    const add = (geometry, mat, y = 0) => {
      const m = new THREE.Mesh(geometry, mat);
      m.position.y = y;
      halo.add(m);
      return m;
    };
    add(new THREE.TorusGeometry(7.6, 0.42, 10, 72), light).rotation.x = Math.PI / 2;
    add(new THREE.TorusGeometry(6.3, 0.16, 8, 64), light).rotation.x = Math.PI / 2;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2, long = i % 2 ? 1.1 : 2.3;
      const ray = add(new THREE.ConeGeometry(0.24, long, 5), light);
      ray.position.set(Math.cos(a) * (8 + long / 2), 0, Math.sin(a) * (8 + long / 2));
      ray.quaternion.setFromUnitVectors(Y, new THREE.Vector3(Math.cos(a), 0, Math.sin(a)));
    }
    halo.add(glowSprite(0xffc860, 30, 0.35));
    halo.position.set(-2, 12.6, 0);
    this.bones.head.add(halo);

    // The abbey's hand bell, hung from the belt on his right side.
    const bell = this.bell = new THREE.Group(), metal = gold();
    const outline = [[0, 4.4], [0.9, 4.3], [1.3, 3.7], [1.45, 2.4], [1.75, 1.2], [2.4, 0.35], [2.65, 0], [2.4, 0], [1.6, 1.1], [0, 3.6]].reverse().map(p => new THREE.Vector2(...p));
    const shell = new THREE.Mesh(new THREE.LatheGeometry(outline, 32), metal);
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.22, 8, 20), metal), tongue = new THREE.Mesh(new THREE.SphereGeometry(0.75, 14, 10), metal);
    shell.position.y = -5.4;
    loop.position.y = -0.5;
    tongue.position.y = -5.5;
    for (const m of [shell, loop, tongue]) m.castShadow = true;
    bell.add(shell, loop, tongue);
    bell.position.set(3.4, 0, 10.6);
    this.bones.skirt.add(bell);
  }

  /** yaw is how far the body is turned: 0 faces right, and half a circle faces left. Halfway the chest is toward the camera. */
  place(pose, { x, y, yaw, time, shake = 0 }) {
    const j = solve(pose, this.id), b = this.bones, size = SIZE[this.id];
    this.uniforms.ground.value = -y;
    if (time !== this.lastTime) {
      const limit = v => Math.max(-7, Math.min(7, v));
      this.drift += (limit((x - (this.lastX ?? x)) * Math.cos(yaw)) - this.drift) * 0.12;
      // A new round or Pio's reappearance turns the body in one step, and nothing swings from that.
      const turned = yaw - (this.lastYaw ?? yaw);
      this.spin += ((Math.abs(turned) > 1 ? 0 : turned) - this.spin) * 0.35;
      this.lift += (limit(y - (this.lastY ?? y)) - this.lift) * 0.15;
      Object.assign(this, { lastX: x, lastY: y, lastYaw: yaw, lastTime: time });
    }
    this.group.position.set(x + shake, y, 0);
    this.group.rotation.y = -yaw;
    // The head turns first, and cloth and everything that hangs follows late.
    const late = this.spin * 1.3, left = (1 - pose.side) / 2;
    const turn = (bone, at, roll, yaw) => {
      bone.position.fromArray(at);
      bone.quaternion.setFromAxisAngle(Z, roll).multiply(new THREE.Quaternion().setFromAxisAngle(Y, yaw));
    };
    turn(b.torso, j.hip, pose.roll - pose.lean, -pose.twist);
    turn(b.skirt, j.hip, pose.roll - pose.lean * 0.35, -pose.twist * 0.5 + late * 0.6);
    turn(b.head, j.head, pose.roll - pose.lean * 0.3 - pose.head, -0.45 * pose.side - late * 0.7);

    const dir = new THREE.Vector3(), across = new THREE.Vector3(), side = new THREE.Vector3(), m = new THREE.Matrix4();
    const stretch = (bone, a, c) => {
      dir.fromArray(j[c]).sub(side.fromArray(j[a])).normalize();
      across.crossVectors(dir, Z).normalize();
      side.crossVectors(across, dir);
      bone.position.fromArray(j[a]);
      bone.quaternion.setFromRotationMatrix(m.makeBasis(across, dir, side));
    };
    for (const s of ['F', 'B']) {
      stretch(b['arm' + s], 'shoulder' + s, 'elbow' + s);
      stretch(b['fore' + s], 'elbow' + s, 'hand' + s);
      stretch(b['thigh' + s], 'pelvis' + s, 'knee' + s);
      stretch(b['shin' + s], 'knee' + s, 'ankle' + s);
      const foot = b['foot' + s], k = j['knee' + s], a = j['ankle' + s];
      // A foot on the floor stays flat. A raised one points the way the shin does.
      const raised = Math.min(1, Math.max(0, (a[1] + y - 6) / 12));
      const shin = Math.atan2(a[1] - k[1], a[0] - k[0]);
      foot.position.fromArray(a);
      // The toes point outward, more so on the camera's side.
      foot.rotation.set(0, (s === 'B' ? -0.35 + left * 0.25 : -0.1 + left * 0.45) - pose['step' + s], raised * (shin + Math.PI / 2) * 0.8);
    }
    const hands = solveHands(pose, j, this.id), basis = (bone, ax, ay, at) => {
      across.fromArray(ax);
      dir.fromArray(ay);
      bone.quaternion.setFromRotationMatrix(m.makeBasis(across, dir, side.crossVectors(across, dir)));
      bone.position.fromArray(at);
    };
    for (const s of ['F', 'B']) {
      const h = hands[s];
      basis(b['hand' + s], h.palm, h.fingers, h.wrist.map((v, i) => v - h.fingers[i] * WRIST * size));
    }
    if (this.tail.length) this.swingTail(j.hip, pose, time, late);
    if (this.cape.length) this.swingCape(pose, size, time, late);
    if (b.wingB) this.beatWings(size, time, y, left, late);
    if (b.sword) basis(b.sword, hands.B.edge, hands.B.way, hands.B.grip);
    if (b.staff) this.holdStaff(pose, hands.F, size, y, time, left, late);
    this.uniforms.gaze.value.x = -0.22 * pose.side;
    this.uniforms.pulse.value = 1.5 + 0.5 * Math.sin(time * 0.07);
    if (this.bell) this.bell.rotation.set(Math.sin(time * 0.09) * 0.12 - late * 0.8, 0, pose.lean * 0.35 - pose.roll + Math.sin(time * 0.07) * 0.1);
  }

  swingTail(hip, pose, time, late) {
    const size = SIZE[this.id], step = 5.4 * size, at = new THREE.Vector3(hip[0] - 3.2 * size, hip[1] - 2, 0), move = new THREE.Vector3(), behind = new THREE.Quaternion();
    let angle = 2.1 - pose.lean * 0.6 + pose.roll * 0.4;
    this.tail.forEach((bone, i) => {
      angle += i < 4 ? 0.08 : -0.25;
      bone.position.copy(at);
      bone.rotation.set(Math.sin(time * 0.045 - i * 0.4) * 0.2, 0, angle + Math.sin(time * 0.06 - i * 0.55) * 0.14);
      bone.quaternion.premultiply(behind.setFromAxisAngle(Y, late * (0.5 + i * 0.2)));
      at.add(move.set(0, step, 0).applyQuaternion(bone.quaternion));
      at.y = Math.max(at.y, 3);
    });
  }

  /** The staff stands upright and slides through the hand, so that its foot stays above the floor. */
  holdStaff(pose, hand, size, y, time, left, late) {
    const staff = this.bones.staff, angle = Math.atan2(hand.way[1], hand.way[0]), up = Math.sin(angle);
    staff.position.fromArray(hand.grip);
    // A fighter who faces left has the staff on the camera's side. A banner would hide the face there, so it is carried higher.
    const raised = this.flag.length ? left * 12 * Math.max(0, up) : 0;
    const below = Math.min(58 * size, up > 0.25 ? (staff.position.y - 1 + y * 0.6) / up : 58 * size) - raised;
    staff.rotation.set(0, 0, angle - Math.PI / 2);
    staff.position.x -= Math.cos(angle) * below;
    staff.position.y -= up * below;
    if (!this.flag.length) return;
    const at = staff.position.clone(), move = new THREE.Vector3(), wind = Math.min(1, Math.abs(this.drift) * 0.2);
    at.add(move.set(0, 103 * size, 0).applyEuler(staff.rotation));
    this.flag.forEach((bone, i) => {
      bone.position.copy(at);
      const droop = (0.1 + i * 0.05) * (1 - wind) - this.lift * 0.04;
      bone.rotation.set(0, Math.sin(time * 0.1 - i * 1.05) * (0.16 + i * 0.1) + late * (0.4 + i * 0.25), pose.roll * 0.7 + droop + Math.sin(time * 0.07 - i * 0.8) * 0.06);
      at.add(move.set(-10.5 * size, 0, 0).applyEuler(bone.rotation));
    });
  }

  /** The cape hangs from the shoulders and trails behind when the fighter moves. */
  swingCape(pose, size, time, late) {
    const torso = this.bones.torso, at = new THREE.Vector3(-7, 23, 0).multiplyScalar(size).applyQuaternion(torso.quaternion).add(torso.position), move = new THREE.Vector3();
    const q = new THREE.Quaternion(), twist = new THREE.Quaternion().setFromAxisAngle(Y, -pose.twist * 0.8 + late * 0.5);
    const back = 0.1 + Math.max(-0.1, this.drift * 0.14) + Math.max(-0.1, Math.min(0.9, -this.lift * 0.14)) + Math.abs(late) * 0.35;
    this.cape.forEach((bone, i) => {
      const swing = -back * (0.55 + i * 0.28) - 0.05 * Math.sin(time * 0.055 - i * 0.8) * (1 + i * 0.5) - Math.max(0, pose.lean) * 0.35 * (i ? 0.5 : 1);
      bone.position.copy(at);
      bone.quaternion.setFromAxisAngle(Z, Math.max(-1.5, swing) + pose.roll * 0.6).multiply(twist);
      at.add(move.set(0, -11 * size, 0).applyQuaternion(q.copy(bone.quaternion)));
    });
  }

  /** left is 0 for a fighter who faces right and 1 for left. The wing on the far side is held higher, so that it can be seen. */
  beatWings(size, time, y, left, late) {
    const torso = this.bones.torso, flying = Math.min(1, y / 25), beat = Math.sin(time * (flying > 0.1 ? 0.3 : 0.05)) * (0.05 + flying * 0.35);
    for (const [name, q] of [['wingF', -1], ['wingB', 1]]) {
      const bone = this.bones[name];
      bone.position.set(-5.5, 17, q * 3.5).multiplyScalar(size).applyQuaternion(torso.quaternion).add(torso.position);
      bone.quaternion.copy(torso.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(q * (0.12 + beat * 0.5), q * (0.38 + beat) + late * 0.3, beat * 0.6 - 0.12 * flying - 0.5 * (q < 0 ? 1 - left : left), 'YXZ')));
    }
  }
}

/** The wolf runs, or stands and breathes when speed is 0. */
class Wolf extends Rig {
  place({ x, y, z, yaw, speed, time }) {
    const b = this.bones, t = time * 0.42, run = Math.min(1, speed / 4);
    this.group.position.set(x, y, z);
    this.group.rotation.y = -yaw;
    this.uniforms.ground.value = -y;
    const bob = Math.sin(t) * 2.4 * run + Math.sin(time * 0.06) * 0.25 * (1 - run), pitch = Math.cos(t) * 0.13 * run;
    b.body.position.set(0, 22 + bob, 0);
    b.body.rotation.set(0, 0, pitch);
    const attach = (bone, px, py, pz = 0) => bone.position.set(px, py, pz).applyEuler(b.body.rotation).add(b.body.position);
    attach(b.head, 17, 7);
    b.head.rotation.set(0, (1 - run) * (0.25 + Math.sin(time * 0.017) * 0.25) * Math.cos(yaw), -0.25 * run - pitch * 0.5 + Math.sin(time * 0.06) * 0.02);
    attach(b.tail, -15, 3);
    b.tail.rotation.set(0, Math.sin(time * 0.09) * 0.2 * (1 - run), 0.35 - 0.75 * run + Math.sin(t) * 0.15 * run);
    for (const [name, px, pz, phase] of [['legFF', 11, -3.6, 0], ['legFB', 11, 3.6, 0.7], ['legBF', -11, -3.4, 2.9], ['legBB', -11, 3.4, 3.6]]) {
      const swing = Math.sin(t + phase) * 0.95 * run, rear = name.startsWith('legB'), lower = this.bones[name + '2'];
      attach(b[name], px, -2, pz);
      b[name].rotation.set(0, 0, swing);
      lower.position.set(rear ? -1.5 : 0, -10, 0).applyEuler(b[name].rotation).add(b[name].position);
      lower.rotation.set(0, 0, swing - Math.max(0, Math.cos(t + phase)) * 1.1 * run);
    }
  }
}
