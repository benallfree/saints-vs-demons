// Everything small or short-lived: puffs of dust, sparks, embers, debris, feathers, flashes. One draw for all of them.
import * as THREE from 'three';
import { paintPuffs } from '../stages/kit.js';
import { GRAIN, NOISE } from './fluid.js';

const MAX = 640, FIELDS = 16;
export const PUFF = 0, SPARK = 1, EMBER = 2, CHIP = 3, FEATHER = 4, FLASH = 5, GLINT = 6, BEAM = 7;
/** Solid things are drawn first, then dust, then light. */
const ORDER = [1, 2, 3, 0, 0, 2, 3, 2];

const vertex = `
  attribute vec4 place, way, tint, kind; varying vec2 vUv; varying vec4 vTint, vKind; varying float vLit, vHigh, vLong;
  vec3 spin(vec3 v, vec3 k, float a) { return v * cos(a) + cross(k, v) * sin(a) + k * dot(k, v) * (1. - cos(a)); }
  void main() { vUv = uv; vTint = tint; vKind = kind; vLit = 1.; vLong = way.w; vec2 q = position.xy; vec3 p = place.xyz, across = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    if (kind.x == 1. || kind.x == 7.) { vec3 along = normalize(way.xyz), side = normalize(cross(along, cameraPosition - p)); p += along * q.x * way.w + side * q.y * place.w; }
    else if (kind.x == 3. || kind.x == 4.) { vec3 k = normalize(way.xyz), x = spin(vec3(1, 0, 0), k, kind.w), y = spin(vec3(0, 1, 0), k, kind.w); p += (x * q.x + y * q.y * way.w) * place.w; vLit = .62 + .5 * abs(dot(cross(x, y), normalize(vec3(-.5, .7, .6)))); if (kind.x == 4.) vLit = .72 + .4 * vLit; }
    else { float a = kind.w; p += (across * (q.x * cos(a) - q.y * sin(a)) + up * (q.x * sin(a) + q.y * cos(a))) * place.w; }
    vHigh = p.y; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`;

// Each kind sets light, which adds to the picture, or body with the cover a, which hides what is behind it.
const fragment = `
  varying vec2 vUv; varying vec4 vTint, vKind; varying float vLit, vHigh, vLong; uniform sampler2D puff; ${NOISE}
  vec3 shown(vec3 c) {
    #ifdef TONE_MAPPING
      c = toneMapping(c);
    #endif
    return linearToOutputTexel(vec4(c, 1.)).rgb; }
  void main() { float kind = vKind.x, seed = vKind.y, age = vKind.z, a = 0., r = length(vUv - .5) * 2.; vec3 light = vec3(0), body = vec3(0); vec2 q = vUv - .5;
    if (kind == 0.) { vec2 cell = vec2(floor(fract(seed * 13.) * 2.), floor(fract(seed * 29.) * 2.)); vec4 t = texture2D(puff, (cell + clamp(vUv, .01, .99)) * .5); float turn = vKind.w, lit = (.5 * (t.r * cos(turn) + t.g * sin(turn)) + .8 * t.g + .3 * t.b);
      float worn = noise(vec3(vUv * 5., seed * 40. + age)) * .6 + noise(vec3(vUv * 11., seed * 70. + age)) * .4; a = smoothstep(age * .4, age * .4 + .8, t.a * (.5 + .8 * worn)) * smoothstep(1., .3, r) * vTint.a * smoothstep(0., 9., vHigh);
      body = vTint.rgb * mix(.66, 1.12, smoothstep(.05, .9, lit)); gl_FragColor = vec4(body * a, a); return; }
    if (kind == 1.) { float x = vUv.x, y = abs(q.y) * 2.; float head = pow(x, 1.6) * smoothstep(1., .93, x); light = vTint.rgb * (exp(-y * y * 26.) * 5. + exp(-y * y * 4.) * .35 * (1. - y)) * head * vTint.a; }
    else if (kind == 2.) { float flick = .65 + .35 * sin(age * 90. * (.6 + seed) + seed * 50.); light = vTint.rgb * (exp(-r * r * 60.) * 9. + exp(-r * r * 7.) * .22 * (1. - r)) * vTint.a * flick * step(r, 1.); }
    else if (kind == 3.) { float ang = atan(q.y, q.x), leaf = step(1.9, vLong), edge = mix(.55 + .42 * noise(vec3(cos(ang) * 1.7, sin(ang) * 1.7, seed * 90.)), 2. * sqrt(max(0., .25 - q.y * q.y)) * (1. - .35 * vUv.y) * (.75 + .25 * noise(vec3(vUv.y * 6., seed * 9., 0.))), leaf);
      float d = mix(r, abs(q.x) * 2.6, leaf); a = smoothstep(edge, edge - .16, d) * vTint.a; body = vTint.rgb * vLit * (.7 + .6 * noise(vec3(vUv * 4., seed * 60.))) * (1. - .25 * leaf * smoothstep(.06, .0, abs(q.x))); gl_FragColor = vec4(body * a, a); return; }
    else if (kind == 4.) { float y = vUv.y, bend = (y - .5) * (y - .5) * .5 - .06, x = q.x + bend * (seed > .5 ? 1. : -1.), side = sign(x), wide = .3 * pow(smoothstep(.1, .42, y), .7) * pow(max(0., 1. - y), .42) * (side > 0. ? 1. : .68);
      float barb = y * 34. - abs(x) * 52., split = smoothstep(.80, .92, noise(vec3(floor(barb * .22) * 3.1, side * 4., seed * 50.))) * smoothstep(.3, .9, abs(x) / max(wide, .01)); float shaft = smoothstep(.018, .008, abs(x)) * step(.02, y) * step(y, .96);
      a = max(smoothstep(wide, wide - .035, abs(x)) * (1. - split) * step(.1, y), shaft) * vTint.a; body = vTint.rgb * vLit * (.95 + .07 * sin(barb * 2.2)) * (.9 + .1 * smoothstep(0., .2, abs(x))) + shaft * .06; gl_FragColor = vec4(body * a, a); return; }
    else if (kind == 5.) { float s = max(0., 1. - r); light = vTint.rgb * (s * s * .6 + pow(s, 5.) * 2.2) * vTint.a * smoothstep(0., 16., vHigh); }
    else if (kind == 6.) { float arm = exp(-abs(q.x) * 120.) * exp(-abs(q.y) * 9.) + exp(-abs(q.y) * 120.) * exp(-abs(q.x) * 9.); light = vTint.rgb * (arm * 3. + exp(-r * r * 90.) * 6. + exp(-r * r * 9.) * .16) * vTint.a * smoothstep(1., .6, r); }
    else { float y = abs(q.y) * 2.; light = vTint.rgb * (exp(-y * y * 40.) + exp(-y * y * 5.) * .3) * smoothstep(0., .15, vUv.x) * smoothstep(1., .8, vUv.x) * smoothstep(1., .7, y) * vTint.a; }
    gl_FragColor = vec4(shown(light), 0.); }`;

export class Particles {
  constructor(scene) {
    this.list = [];
    const quad = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry();
    g.index = quad.index;
    g.attributes.position = quad.attributes.position;
    g.attributes.uv = quad.attributes.uv;
    this.data = new THREE.InstancedInterleavedBuffer(new Float32Array(MAX * FIELDS), FIELDS).setUsage(THREE.DynamicDrawUsage);
    ['place', 'way', 'tint', 'kind'].forEach((name, i) => g.setAttribute(name, new THREE.InterleavedBufferAttribute(this.data, 4, i * 4)));
    g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { ...GRAIN, puff: { value: paintPuffs() } }, vertexShader: vertex, fragmentShader: fragment, side: THREE.DoubleSide, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
    scene.add(this.mesh);
  }

  /**
   * Adds one. Colors are light for the kinds that shine and screen colors for the others. drag slows it, grow is its size
   * at the end of its life, wander lets the air carry it about, and spin turns it. cool makes a spark go from yellow to red.
   */
  add(kind, [x, y, z], [vx, vy, vz], { life = 30, size = 2, grow = 1, color = [1, 1, 1], alpha = 1, fall = 0, drag = 1, wander = 0, spin = 0, long = 1, axis = null, bounce = 0, cool = false, rise = 0.1 } = {}) {
    if (this.list.length >= MAX) this.list.shift();
    const seed = Math.random();
    this.list.push({ kind, x, y, z, vx, vy, vz, life, left: life, size, grow, color, alpha, fall, drag, wander, spin, long, bounce, cool, rise, seed, turn: seed * 6.28, axis: axis ?? [Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5] });
  }

  step(dt) {
    let n = 0;
    for (const p of this.list) {
      p.left -= dt;
      if (p.left <= 0) continue;
      const k = p.drag ** dt, t = p.left * 0.09 + p.seed * 60;
      p.vx = p.vx * k + p.wander * Math.sin(t * 1.3 + p.y * 0.07) * dt;
      p.vy = p.vy * k - p.fall * dt + p.wander * 0.6 * Math.sin(t * 1.9 + p.x * 0.09) * dt;
      p.vz = p.vz * k + p.wander * 0.5 * Math.cos(t * 1.1 + p.x * 0.05) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.turn += p.spin * dt;
      if (p.y < 0.5 && p.vy < 0 && p.kind !== PUFF) {
        p.y = 0.5;
        p.vy *= -p.bounce;
        p.vx *= 0.6;
        p.vz *= 0.6;
        if (Math.abs(p.vy) < 0.3) p.spin = p.vy = 0;
      }
      this.list[n++] = p;
    }
    this.list.length = n;
  }

  draw() {
    const { array } = this.data;
    this.list.sort((a, b) => ORDER[a.kind] - ORDER[b.kind]);
    this.list.forEach((p, i) => {
      const age = 1 - p.left / p.life, o = i * FIELDS, flying = p.kind === SPARK;
      const shade = Math.min(1, age / p.rise) * (p.kind === CHIP ? Math.min(1, (1 - age) * 5) : p.kind === PUFF ? (1 - age) ** 1.2 : Math.min(1, (1 - age) * 1.6));
      let [r, g, b] = p.color;
      // Hot metal cools from yellow to red.
      if (p.cool) [g, b] = [g * (1 - 0.72 * age), b * (1 - age) ** 2.5];
      const speed = flying ? Math.hypot(p.vx, p.vy, p.vz) : 0, way = flying ? [p.vx, p.vy, p.vz + 1e-4] : p.axis;
      array.set([p.x, p.y, p.z, p.size * (1 + (p.grow - 1) * (1 - (1 - age) ** 2)), ...way, flying ? Math.max(1.6, speed * p.long) : p.long, r, g, b, p.alpha * shade, p.kind, p.seed, age, p.turn], o);
    });
    this.data.clearUpdateRanges();
    this.data.addUpdateRange(0, this.list.length * FIELDS);
    this.data.needsUpdate = true;
    this.mesh.geometry.instanceCount = this.list.length;
  }
}
