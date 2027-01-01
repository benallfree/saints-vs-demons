// Fire and mist as a flowing gas: a small simulation on the graphics card, in the upright plane where the fighters stand.
// It moves with the steps of the match, so it stands still while the match is paused.
import * as THREE from 'three';

/** The part of the plane that is simulated, in stage units, and its cells per unit for the flow and for the gas. */
const WIDE = 400, HIGH = 180, FLOW = 0.72, GAS = 2, ROUNDS = 14, SOURCES = 28;

/** Smooth noise in three dimensions, read from a small texture of random numbers. A material that uses it needs the uniform GRAIN. */
export const NOISE = `
  uniform sampler2D grains;
  float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 v = textureLod(grains, (i.xy + vec2(37., 17.) * i.z + f.xy + .5) / 256., 0.).yx; return mix(v.x, v.y, f.z); }`;
export const GRAIN = { grains: { value: grains() } };

function grains() {
  // Green holds the numbers of the layer in front of it, so that one reading gives both.
  const size = 256, data = new Uint8Array(size * size * 2), one = Uint8Array.from({ length: size * size }, () => Math.random() * 256);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x;
    data[i * 2] = one[((y + 17) % size) * size + ((x + 37) % size)];
    data[i * 2 + 1] = one[i];
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

const HEAD = `precision highp float; precision highp sampler2D;
  in vec2 uv; out vec4 o; const vec2 size = vec2(${WIDE}., ${HIGH}.);
  uniform sampler2D flow, gas, other; uniform vec2 cell, shift; uniform float dt, time; ${NOISE}`;

/** Every source is a line from a to b with a radius: how hot it is, how much mist it gives, and which way it pushes the air. */
const FROM = `uniform vec4 lines[${SOURCES}], pushes[${SOURCES}]; uniform vec2 widths[${SOURCES}]; uniform int count;
  float inside(int i, vec2 p) { vec2 a = lines[i].xy, b = lines[i].zw - a; float t = clamp(dot(p - a, b) / max(dot(b, b), 1e-4), 0., 1.); return 1. - smoothstep(.35, 1., length(p - a - b * t) / mix(widths[i].x, widths[i].y, t)); }`;

const PASSES = {
  // The air carries itself along, hot gas pulls it up, and the sources push it.
  move: `${FROM} uniform float lift, churn, drag;
    void main() { vec2 v = texture(flow, uv + shift).xy; v = texture(flow, uv + shift - v * dt / size).xy * pow(drag, dt);
      vec2 p = uv * size, g = texture(gas, uv + shift).xy; v.y += lift * min(g.x, 1.2) * dt + lift * .12 * g.y * dt;
      vec3 q = vec3(p * .045, time * .035); q.y -= time * .05; float live = min(1., g.x * 2. + g.y * .5);
      vec2 r = vec2(noise(q) - noise(q + 31.7), noise(q + 57.3) - noise(q + 83.1)) + .6 * vec2(noise(q * 2.7 + 9.) - noise(q * 2.7 + 41.), noise(q * 2.7 + 67.) - noise(q * 2.7 + 93.));
      v += r * churn * live * dt;
      for (int i = 0; i < count; i++) { float k = inside(i, p); v = mix(v, pushes[i].xy, k * min(1., .45 * dt)); }
      o = vec4(v, 0, 0); }`,
  curl: `void main() { vec2 e = vec2(cell.x, 0), f = vec2(0, cell.y);
      o = vec4(texture(flow, uv + e).y - texture(flow, uv - e).y - texture(flow, uv + f).x + texture(flow, uv - f).x, 0, 0, 0) * .5; }`,
  // Strengthens the small whirls that the coarse grid would smooth away.
  whirl: `uniform float curls; void main() { vec2 e = vec2(cell.x, 0), f = vec2(0, cell.y); float c = texture(other, uv).x;
      vec2 g = vec2(abs(texture(other, uv + e).x) - abs(texture(other, uv - e).x), abs(texture(other, uv + f).x) - abs(texture(other, uv - f).x)); g /= length(g) + 1e-3;
      vec2 v = texture(flow, uv).xy + vec2(g.y, -g.x) * c * curls * dt; o = vec4(clamp(v, -14., 14.), 0, 0); }`,
  // Where gas is burning it spreads, which pushes the flames apart.
  spread: `${FROM} uniform float burst; void main() { vec2 e = vec2(cell.x, 0), f = vec2(0, cell.y); vec2 v = texture(flow, uv).xy;
      float l = texture(flow, uv - e).x, r = texture(flow, uv + e).x, d = texture(flow, uv - f).y, u = texture(flow, uv + f).y; if (uv.y < cell.y) d = -v.y;
      float hot = 0.; for (int i = 0; i < count; i++) hot = max(hot, inside(i, uv * size) * pushes[i].z);
      o = vec4(.5 * (r - l + u - d) - burst * hot, 0, 0, 0); }`,
  press: `void main() { vec2 e = vec2(cell.x, 0), f = vec2(0, cell.y); float l = texture(gas, uv - e).x, r = texture(gas, uv + e).x, d = texture(gas, uv - f).x, u = texture(gas, uv + f).x;
      if (uv.x < cell.x) l = 0.; if (uv.x > 1. - cell.x) r = 0.; if (uv.y > 1. - cell.y) u = 0.; o = vec4((l + r + d + u - texture(other, uv).x) * .25, 0, 0, 0); }`,
  settle: `void main() { vec2 e = vec2(cell.x, 0), f = vec2(0, cell.y); vec2 v = texture(flow, uv).xy - .5 * vec2(texture(gas, uv + e).x - texture(gas, uv - e).x, texture(gas, uv + f).x - texture(gas, uv - f).x);
      if (uv.y < cell.y) v.y = max(v.y, 0.); o = vec4(v, 0, 0); }`,
  // x is heat and y is smoke or mist. A sharper way of reading the old picture keeps the edges of the flames.
  burn: `${FROM} uniform float cool, fade, soot; uniform vec2 grain;
    vec4 sharp(vec2 at) { vec2 p = at / cell - .5, i = floor(p), f = p - i; vec2 w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f), m = w1 + w2;
      vec2 a = (i - .5) * cell, b = (i + .5 + w2 / m) * cell, c = (i + 2.5) * cell; vec4 mid = texture(gas, b);
      vec4 s = mid * m.x * m.y + texture(gas, vec2(b.x, a.y)) * m.x * w0.y + texture(gas, vec2(b.x, c.y)) * m.x * w3.y + texture(gas, vec2(a.x, b.y)) * w0.x * m.y + texture(gas, vec2(c.x, b.y)) * w3.x * m.y;
      return max(s / (m.x * m.y + m.x * (w0.y + w3.y) + m.y * (w0.x + w3.x)), 0.); }
    void main() { vec2 was = uv + shift - texture(flow, uv).xy * dt / size; vec4 g = sharp(was); if (was.x < 0. || was.x > 1. || was.y > 1.) g = vec4(0);
      float before = g.x; g.x = max(0., g.x - cool * (.35 + 1.1 * g.x * g.x) * dt); g.y += (before - g.x) * soot; g.y *= pow(fade, dt); g.y = max(0., g.y - .0006 * dt);
      vec2 p = uv * size; for (int i = 0; i < count; i++) { float k = inside(i, p); if (k <= 0.) continue;
        vec3 q = vec3(p * grain, time * .11 + float(i) * 3.7); q.y -= time * .16; float n = noise(q) * .62 + noise(q * 2.3 + 5.) * .38; k *= smoothstep(.42, .66, n + .22 * (k - .5));
        g.x = mix(g.x, max(g.x, pushes[i].z), min(1., k * dt)); g.y = mix(g.y, max(g.y, pushes[i].w), min(1., k * .6 * dt)); }
      o = vec4(min(g.xy, 3.), 0, 0); }`,
};

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), scene = new THREE.Scene(), camera = new THREE.Camera();
quad.frustumCulled = false;
scene.add(quad);
const target = (scale, type = THREE.HalfFloatType) => new THREE.WebGLRenderTarget(Math.round(WIDE * scale), Math.round(HIGH * scale), { type, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
const pair = scale => [target(scale), target(scale)];

export class Fluid {
  /** settings are the numbers the passes use. look is the code that turns gas into light c and cover a. */
  constructor(renderer, settings, look, layers) {
    this.renderer = renderer;
    this.flow = pair(FLOW);
    this.press = pair(FLOW);
    this.work = target(FLOW);
    this.gas = pair(GAS);
    this.left = 0;
    this.time = 0;
    this.asleep = 0;
    this.sources = [];
    const shared = { time: { value: 0 }, dt: { value: 1 }, shift: { value: new THREE.Vector2() }, count: { value: 0 }, grain: { value: new THREE.Vector2(0.11, 0.085) },
      lines: { value: Array.from({ length: SOURCES }, () => new THREE.Vector4()) }, pushes: { value: Array.from({ length: SOURCES }, () => new THREE.Vector4()) }, widths: { value: Array.from({ length: SOURCES }, () => new THREE.Vector2()) } };
    for (const [name, value] of Object.entries(settings)) shared[name] = { value };
    this.shared = shared;
    this.passes = Object.fromEntries(Object.entries(PASSES).map(([name, code]) => [name, new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: { ...GRAIN, ...shared, flow: { value: null }, gas: { value: null }, other: { value: null }, cell: { value: new THREE.Vector2() } },
      vertexShader: 'in vec3 position; out vec2 uv; void main() { uv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0, 1); }',
      fragmentShader: HEAD + code,
    })]));

    const plane = new THREE.PlaneGeometry(WIDE, HIGH).translate(WIDE / 2, HIGH / 2, 0);
    this.group = new THREE.Group();
    this.group.visible = false;
    this.seen = { value: null };
    for (const { z, order, ...uniforms } of layers) {
      const m = new THREE.Mesh(plane, new THREE.ShaderMaterial({
        uniforms: { ...GRAIN, gas: this.seen, time: shared.time, ...Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])) },
        transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `varying vec2 vUv; uniform sampler2D gas; uniform float time, share, seed, veil; uniform float gleam; uniform vec3 tint; const vec2 size = vec2(${WIDE}., ${HIGH}.); ${NOISE}
          vec3 shown(vec3 c) {
            #ifdef TONE_MAPPING
              c = toneMapping(c);
            #endif
            return linearToOutputTexel(vec4(c, 1.)).rgb; }
          void main() { vec2 p = vUv * size; vec3 light = vec3(0), body = vec3(0); float a = 0.;
            // Most of the plane is empty, and is left out before the costly part.
            vec2 n = 6. / size, m = texture2D(gas, vUv).xy + texture2D(gas, vUv + n).xy + texture2D(gas, vUv - n).xy + texture2D(gas, vUv + vec2(n.x, -n.y)).xy + texture2D(gas, vUv + vec2(-n.x, n.y)).xy; if (m.x + m.y < .03) discard;
            ${look}
            float edge = smoothstep(0., .06, vUv.x) * smoothstep(1., .94, vUv.x) * smoothstep(1., .85, vUv.y) * smoothstep(0., 2. + 9. * noise(vec3(p.x * .13, seed, time * .05)), p.y);
            if (edge * (a + light.r + light.b) < .002) discard;
            gl_FragColor = vec4((shown(light) + shown(body) * a) * edge, a * edge); }`,
      }));
      m.position.z = z;
      m.renderOrder = order;
      m.frustumCulled = false;
      this.group.add(m);
    }
  }

  get awake() {
    return this.asleep > 0;
  }

  /** Adds a source for the next step, in stage units: a line with a width at each end. */
  add(a, b, width, heat, mist, vx, vy) {
    if (this.sources.length < SOURCES) this.sources.push([a, b, [width].flat(), heat, mist, vx, vy]);
  }

  /** Puts the middle of the simulated part at x. Gas that is still there stays where it was on the stage. */
  aim(x) {
    const left = Math.round(x - WIDE / 2);
    if (!this.awake) this.clear();
    else this.shared.shift.value.x += (left - this.left) / WIDE;
    this.left = left;
  }

  clear() {
    const { renderer } = this, was = renderer.getRenderTarget(), color = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
    renderer.setClearColor(0, 0);
    for (const t of [...this.flow, ...this.press, ...this.gas]) {
      renderer.setRenderTarget(t);
      renderer.clearColor();
    }
    renderer.setClearColor(color, alpha);
    renderer.setRenderTarget(was);
    this.shared.shift.value.set(0, 0);
  }

  pass(name, to, { flow = null, gas = null, other = null }) {
    const m = this.passes[name];
    m.uniforms.flow.value = flow?.texture;
    m.uniforms.gas.value = gas?.texture;
    m.uniforms.other.value = other?.texture;
    m.uniforms.cell.value.set(1 / to.width, 1 / to.height);
    quad.material = m;
    this.renderer.setRenderTarget(to);
    this.renderer.render(scene, camera);
  }

  /** One step of the match. dt under 1 makes it slow, for the moment a hit stops the fighters. life is how long gas lasts. */
  step(dt, life) {
    if (this.sources.length) this.asleep = life;
    else if (!this.awake) return;
    else this.asleep -= dt;
    this.group.visible = this.awake;
    if (!this.awake) return;
    const u = this.shared, { renderer } = this, was = renderer.getRenderTarget(), clears = renderer.autoClear;
    renderer.autoClear = false;
    this.time += dt;
    u.time.value = this.time;
    u.dt.value = dt;
    u.count.value = this.sources.length;
    this.sources.forEach(([a, b, w, heat, mist, vx, vy], i) => {
      u.lines.value[i].set(a[0] - this.left, a[1], b[0] - this.left, b[1]);
      u.pushes.value[i].set(vx, vy, heat, mist);
      u.widths.value[i].set(w[0], w.at(-1));
    });
    const swap = p => p.reverse();
    this.pass('move', this.flow[1], { flow: this.flow[0], gas: this.gas[0] });
    swap(this.flow);
    this.pass('curl', this.work, { flow: this.flow[0] });
    this.pass('whirl', this.flow[1], { flow: this.flow[0], other: this.work });
    swap(this.flow);
    this.pass('spread', this.work, { flow: this.flow[0] });
    for (let i = 0; i < ROUNDS; i++) {
      this.pass('press', this.press[1], { gas: this.press[0], other: this.work });
      swap(this.press);
    }
    this.pass('settle', this.flow[1], { flow: this.flow[0], gas: this.press[0] });
    swap(this.flow);
    this.pass('burn', this.gas[1], { flow: this.flow[0], gas: this.gas[0] });
    swap(this.gas);
    renderer.autoClear = clears;
    renderer.setRenderTarget(was);
    u.shift.value.set(0, 0);
    this.sources.length = 0;
    this.seen.value = this.gas[0].texture;
    this.group.position.x = this.left;
  }
}

/** Flames: dark red where they are cool, then orange and yellow, and smoke above them. */
export const FIRE = `
  vec3 q = vec3(p * .16 + seed, time * .05); q.y -= time * .22; vec2 wob = vec2(noise(q) - .5, noise(q + 19.) - .5) * 3.4 + vec2(noise(q * 2.6 + 7.) - .5, noise(q * 2.6 + 23.) - .5) * 1.6;
  vec2 g = texture2D(gas, vUv + wob / size).xy; float ragged = noise(vec3(p * vec2(.3, .2) + seed * 3., time * .06) - vec3(0., time * .2, 0.));
  float t = max(0., g.x * (.42 + .95 * ragged) - .07 - veil * noise(vec3(p * .05 + seed, time * .04))); float body_ = smoothstep(.0, .2, t) * share;
  light = mix(vec3(.24, .008, .0), vec3(.72, .085, .004), smoothstep(.03, .26, t)); light = mix(light, vec3(1.35, .33, .025), smoothstep(.24, .55, t)); light = mix(light, vec3(2.3, .95, .16), smoothstep(.52, .88, t)); light = mix(light, vec3(3.4, 2., .7), smoothstep(.88, 1.3, t)); light *= body_;
  vec2 far = 3.2 / size; float soot = g.y * .28 + .18 * (texture2D(gas, vUv + far).y + texture2D(gas, vUv - far).y + texture2D(gas, vUv + far * vec2(1, -1)).y + texture2D(gas, vUv - far * vec2(1, -1)).y); float s = 1. - exp(-soot * (.6 + .8 * noise(vec3(p * .09 + seed, time * .02))) * 1.5 * share); body = mix(vec3(.07, .034, .018), vec3(.2, .115, .068), noise(vec3(p * .06, time * .01))) + vec3(.5, .1, .01) * smoothstep(0., .25, g.x) * .5; a = clamp(s * .4 * (1. - body_ * .5) + body_ * .5, 0., 1.);`;
export const FIRE_SETTINGS = { lift: 0.2, churn: 0.62, drag: 0.985, curls: 0.35, burst: 0.1, cool: 0.075, fade: 0.976, soot: 0.8 };

/** Mist in the color tint. gleam is how much it shines, and veil how much it hides what is behind it. */
export const MIST = `
  vec3 q = vec3(p * .11 + seed, time * .03); vec2 wob = vec2(noise(q) - .5, noise(q + 19.) - .5) * 5. + vec2(noise(q * 2.7 + 7.) - .5, noise(q * 2.7 + 23.) - .5) * 2.4;
  float fine = noise(vec3(p * .22 + seed * 3., time * .035)) * .6 + noise(vec3(p * .55 + seed * 5., time * .05)) * .4, d = max(0., texture2D(gas, vUv + wob / size).y * (.35 + 1.3 * fine) - .03) * share;
  light = tint * (d * .5 + d * d * .5) * gleam; body = mix(tint, vec3(1), .4) * (.62 + .4 * fine); a = clamp((1. - exp(-d * 1.6)) * veil, 0., .85);`;
export const MIST_SETTINGS = { lift: 0.32, churn: 0.34, drag: 0.965, curls: 0.3, burst: 0, cool: 0.1, fade: 0.955, soot: 0 };
