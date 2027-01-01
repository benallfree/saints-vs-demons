// The shots: the ring of Tolliver's bell, Mother Teresa's light and Saint Patrick's snakes. Francis's wolf is a model.
import * as THREE from 'three';
import { GRAIN, NOISE } from './fluid.js';

const SHOWN = `vec3 shown(vec3 c) {
    #ifdef TONE_MAPPING
      c = toneMapping(c);
    #endif
    return linearToOutputTexel(vec4(c, 1.)).rgb; }`;

/** A flat picture of light. The code sets light, and body with its cover a. facing the camera unless it is turned. */
function picture(size, code, { turn = null, uniforms, order = 6 }) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.ShaderMaterial({
    uniforms: { ...GRAIN, ...uniforms }, side: THREE.DoubleSide, transparent: true, depthWrite: false, premultipliedAlpha: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: turn ? 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }'
      : `varying vec2 vAt; void main() { vAt = position.xy; vec4 v = modelViewMatrix * vec4(0., 0., 0., 1.); v.xy += position.xy; gl_Position = projectionMatrix * v; }`,
    fragmentShader: `varying vec2 vAt; uniform float time, fade, part; ${NOISE} ${SHOWN}
      void main() { vec3 light = vec3(0), body = vec3(0); float a = 0., r = length(vAt), ang = atan(vAt.y, vAt.x); vec2 dir = vAt / max(r, .01); ${code}
        gl_FragColor = vec4((shown(light) + body * a) * fade, a * fade); }`,
  }));
  if (turn) m.rotation.y = turn;
  m.renderOrder = order;
  m.frustumCulled = false;
  return m;
}

/** Waves of sound that shine like the gold of the bell, one behind the other. */
function toll(uniforms) {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const ring = picture(70, `
      float R = 18.5 * (1. + .05 * sin(time * .5 - part * 1.3)) * (1. - .05 * part), d = r - R, shimmer = .35 + 1.3 * noise(vec3(dir * 1.8, time * .07 + part * 5.)), strong = exp(-part * 1.05), soft = 1. + part * 2.4;
      float wire = exp(-d * d * 2.6 / (soft * soft)), bloom = exp(-abs(d) * .4), film = smoothstep(R * .2, R, r) * step(r, R) * (.3 + noise(vec3(vAt * .3, time * .08 + part * 9.)));
      float cut = smoothstep(35., 27., r);
      light = (vec3(2.6, 1.5, .5) * wire * shimmer / sqrt(soft) + vec3(1.3, .5, .08) * bloom * .32 * shimmer + vec3(.8, .34, .05) * film * .2) * strong * cut;
      body = vec3(.62, .38, .12); a = clamp(wire * .75 / soft + bloom * .08, 0., 1.) * strong * cut;`, { turn: Math.PI / 2 - 0.5, uniforms: { ...uniforms, part: { value: i } } });
    ring.position.x = -i * 7.5;
    g.add(ring);
  }
  return { group: g };
}

/** A soft light inside a slow circle of beads, like a rosary. */
function mercy(uniforms) {
  const g = new THREE.Group(), circle = new THREE.Group(), count = 30, at = new THREE.Matrix4();
  g.add(picture(120, `
    float swirl = ang + r * .05 - time * .016; vec3 q = vec3(cos(swirl) * 2.4, sin(swirl) * 2.4, r * .09 - time * .03); float wisps = noise(q) * .6 + noise(q * 2.3 + 4.) * .4, rays = pow(noise(vec3(dir * 5., time * .02)), 2.5);
    float core = exp(-r * r * .05), glow = exp(-r * .075), end = smoothstep(58., 30., r), breath = .9 + .1 * sin(time * .16);
    light = (vec3(1.3, 1.4, 1.7) * core + vec3(.34, .5, .95) * glow * (.15 + 1.2 * wisps * wisps) * .75 + vec3(.5, .64, 1.) * rays * exp(-r * .06) * .5) * end * breath;
    body = vec3(.5, .6, .82); a = clamp(glow * (.2 + .9 * wisps) * .6, 0., .55) * end;`, { uniforms: { ...uniforms, part: { value: 0 } }, order: 5 }));
  const pearl = new THREE.MeshStandardMaterial({ color: 0xe4ecff, roughness: 0.18, metalness: 0, emissive: 0x7f9dff, emissiveIntensity: 0.35, transparent: true });
  const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), pearl, count), tint = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2, size = i % 6 ? 1.15 : 1.8;
    beads.setMatrixAt(i, at.makeScale(size, size, size).setPosition(Math.cos(a) * 20, Math.sin(a) * 20, 0));
    beads.setColorAt(i, tint.set(i % 6 ? 0xffffff : 0x6f94ff));
  }
  const cord = new THREE.Mesh(new THREE.TorusGeometry(20, 0.28, 6, 90), pearl);
  for (const m of [beads, cord]) m.renderOrder = 6;
  circle.add(cord, beads);
  circle.rotation.y = -0.6;
  g.add(circle);
  return { group: g, lit: [pearl], move: t => { circle.rotation.z = t * 0.05; } };
}

/** Three snakes that wind along the floor. Their bodies are bent in the vertex shader. */
function serpents(uniforms) {
  const LONG = 84, AROUND = 16, place = [], index = [], g = new THREE.BufferGeometry();
  for (let k = 0; k < 3; k++) for (let i = 0; i <= LONG; i++) for (let j = 0; j <= AROUND; j++) place.push((i / LONG) * 16, (j / AROUND) * Math.PI * 2, k);
  for (let k = 0; k < 3; k++) for (let i = 0; i < LONG; i++) for (let j = 0; j < AROUND; j++) {
    const a = (k * (LONG + 1) + i) * (AROUND + 1) + j, b = a + AROUND + 1;
    index.push(a, a + 1, b, b, a + 1, b + 1);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(place, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(place.length), 3));
  g.setIndex(index);
  const skin = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, envMapIntensity: 0.6, metalness: 0, side: THREE.DoubleSide, transparent: true });
  skin.onBeforeCompile = s => {
    Object.assign(s.uniforms, GRAIN, { time: uniforms.time });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      uniform float time; varying vec3 vSkin;
      vec3 spine(float i, float k) { float turn = k * 2.1, lead = k == 1. ? 12. : 4.; return vec3(lead - i * 3., 3.6 + pow(max(0., 1. - i / 4.5), 1.5) * 8. + .7 * sin(time * .3 - i * .5 + turn) * smoothstep(4., 0., i), (k - 1.) * 10. + sin(time * .35 - i * .6 + turn) * (2.5 + .17 * i)); }
      float girth(float i) { float head = 3.3 * sqrt(max(0., 1. - pow((i - 1.05) / 1.05, 2.))), body = 2.75 * smoothstep(1., 4.5, i) * (1. - pow(i / 16., 2.2)) + 1.9 * (1. - smoothstep(1.5, 6., i)); return i < 1.4 ? max(head, body * smoothstep(.5, 1.5, i)) : max(body, head) + .04; }
      vec3 skinAt(float i, float a, float k) { vec3 along = normalize(spine(i - .05, k) - spine(i + .05, k)), side = normalize(cross(along, vec3(0, 1, 0))), up = cross(side, along); float g = girth(i), flat_ = mix(.72, 1., smoothstep(1., 2.6, i)); return spine(i, k) + side * cos(a) * g * mix(1.12, 1., smoothstep(1., 2.6, i)) + up * sin(a) * g * flat_; }`)
      .replace('#include <beginnormal_vertex>', `vSkin = position; vec3 here = skinAt(position.x, position.y, position.z); vec3 objectNormal = normalize(cross(skinAt(position.x, position.y + .05, position.z) - here, skinAt(position.x + .05, position.y, position.z) - here) + 1e-5); if (dot(objectNormal, here - spine(position.x, position.z)) < 0.) objectNormal = -objectNormal;`)
      .replace('#include <begin_vertex>', 'vec3 transformed = here;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform float time; varying vec3 vSkin; ${NOISE}`)
      .replace('#include <map_fragment>', `float i = vSkin.x, top = sin(vSkin.y); vec2 row = vec2(i * 2.6, vSkin.y * 22. / 6.2832); row.y += mod(floor(row.x), 2.) * .5; vec2 f = fract(row) - .5; float scale = smoothstep(.62, .28, length(f * vec2(.9, 1.)));
        float zigzag = smoothstep(.1, -.1, abs(fract(i * .62 + .12 * sin(vSkin.y * 3.)) - .5) - .17 - .1 * top) * smoothstep(-.45, -.1, top);
        vec3 green = mix(vec3(.022, .15, .018), vec3(.10, .29, .03), noise(vec3(i * 1.1, vSkin.y * 1.5, vSkin.z * 9.))); green = mix(green, vec3(.008, .03, .008), zigzag * .9); green = mix(green, vec3(.42, .46, .2), smoothstep(-.4, -.8, top));
        diffuseColor.rgb = green * mix(.45, 1.15, scale); float eye = smoothstep(.3, .22, length(vec2((i - .62) * 2.2, (top - .62) * 1.5)));`)
      .replace('#include <emissivemap_fragment>', `float rim = pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.5); totalEmissiveRadiance += vec3(.08, .75, .14) * (rim * .22 + .015) + vec3(1.6, 1.1, .1) * eye;`);
  };
  const m = new THREE.Mesh(g, skin), group = new THREE.Group();
  m.frustumCulled = false;
  m.castShadow = false;
  m.renderOrder = 4;
  group.add(m);
  return { group, lit: [skin] };
}

export class Shots {
  constructor(scene) {
    this.uniforms = { time: { value: 0 }, fade: { value: 0 } };
    this.looks = { toll: toll(this.uniforms), mercy: mercy(this.uniforms), serpents: serpents(this.uniforms) };
    for (const { group } of Object.values(this.looks)) {
      group.visible = false;
      scene.add(group);
    }
  }

  /** One step. One visual slot per fighter; each fighter has at most one shot. A shot that is gone fades for a moment. */
  step(shot) {
    const look = shot && this.looks[shot.spec.look ?? 'toll'], { fade, time } = this.uniforms;
    if (look && look !== this.now) {
      this.clear();
      this.now = look;
    }
    if (!this.now) return;
    const { group, lit = [], move } = this.now;
    fade.value = look ? Math.min(1, fade.value + 0.25) : fade.value - 0.16;
    if (fade.value <= 0) return this.clear();
    group.visible = true;
    for (const m of lit) m.opacity = fade.value;
    if (!look) return;
    time.value = shot.t;
    group.position.set(shot.x, shot.y, 0);
    group.scale.x = shot.facing;
    move?.(shot.t);
  }

  clear() {
    for (const { group } of Object.values(this.looks)) group.visible = false;
    this.uniforms.fade.value = 0;
    this.now = null;
  }
}
