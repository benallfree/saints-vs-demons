// What every stage is built with: surfaces with textures and distance haze, lights, the painted sky, flames, smoke and beams.
import * as THREE from 'three';
import { STAGE_W } from '../../sim/match.js';
import { Builder } from './geometry.js';
import { seeded } from './random.js';
import { paint, picture, RECIPES, surfaceMaps } from './textures.js';

export const MID = STAGE_W / 2;
/** A color as it appears on the screen, for the sky and the haze. */
const screenVector = c => {
  const o = new THREE.Color(c).getRGB({}, THREE.SRGBColorSpace);
  return new THREE.Vector3(o.r, o.g, o.b);
};
const screen = c => `vec3(${screenVector(c).toArray().map(v => v.toFixed(4)).join()})`;
const num = v => Number(v).toFixed(5);

const HAZE = `
  varying vec3 vAt; uniform vec3 airColor; uniform vec3 airSun; uniform vec3 airDir; uniform vec4 airShape;
  // airShape: where the haze starts, how thick it is, the height of ground mist, and how thick the mist is.
  vec3 haze(vec3 c) { vec3 ray = vAt - cameraPosition; float away = max(0., length(vAt.xz - vec2(${num(MID)}, 0.)) - airShape.x);
    float f = 1. - exp(-away * airShape.y - away * airShape.w * exp(-max(vAt.y, 0.) / airShape.z));
    return mix(c, mix(airColor, airSun, pow(max(0., dot(normalize(ray), airDir)), 5.)), f); }`;

const PUFF = `
  float n3(vec3 p) { ivec3 i = ivec3(floor(p)); vec3 f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(mix(rnd(i), rnd(i + ivec3(1,0,0)), f.x), mix(rnd(i + ivec3(0,1,0)), rnd(i + ivec3(1,1,0)), f.x), f.y), mix(mix(rnd(i + ivec3(0,0,1)), rnd(i + ivec3(1,0,1)), f.x), mix(rnd(i + ivec3(0,1,1)), rnd(i + ivec3(1,1,1)), f.x), f.y), f.z); }
  float f3(vec3 p, int n) { float s = 0., a = .5, t = 0.; for (int i = 0; i < n; i++) { s += a * n3(p); t += a; a *= .5; p = p * 2.03 + 7.3; } return s / t; }`;

/** A picture of four balls of smoke. */
export function paintPuffs() {
  // Four balls of smoke, with the light from the left in red, from above in green, from behind in blue.
  const data = paint(`${PUFF}
    float dens(vec3 p, float s) { float n = f3(p * 2.1 + s, 5); return clamp((n * 1.5 - .28 - dot(p, p) * .95) * 3.2, 0., 1.); }
    void main() { vec2 uv = gl_FragCoord.xy / size * 2.; vec2 i = floor(uv); float s = (i.x + i.y * 2.) * 17.3 + 3.; vec2 q = (fract(uv) * 2. - 1.) * 1.08; float T = 1.; vec3 l = vec3(0);
      for (int k = 0; k < 30; k++) { vec3 p = vec3(q, 1. - float(k) / 15.); float v = dens(p, s); if (v <= 0.) continue; vec3 sh = vec3(0); for (int j = 1; j < 5; j++) { float u = float(j) * .16; sh += vec3(dens(p + vec3(-u, u * .4, 0), s), dens(p + vec3(0, u, u * .3), s), dens(p + vec3(0, u * .3, -u), s)); }
        float e = exp(-v * .42); l += T * (1. - e) * exp(-sh * .7); T *= e; }
      float a = 1. - T; out0 = vec4(a > 0. ? l / a : vec3(0), smoothstep(0., .9, a) * smoothstep(1.08, .8, length(q))); }`, 1024, 1024, 1, 8)[0];
  return picture(data, 1024, 1024, { color: false, wrap: THREE.ClampToEdgeWrapping });
}

export class Kit {
  constructor(scene, seed) {
    this.scene = scene;
    this.random = seeded(seed);
    this.group = new THREE.Group();
    this.time = { value: 0 };
    this.maps = new Map();
    this.owned = [];
    this.updates = [];
    this.air = { airColor: { value: new THREE.Vector3() }, airSun: { value: new THREE.Vector3() }, airDir: { value: new THREE.Vector3(0, 1, 0) }, airShape: { value: new THREE.Vector4(400, 0, 20, 0) } };
    this.environment = null;
    this.environmentIntensity = 0.5;
  }

  add(...objects) {
    this.group.add(...objects);
    return objects[0];
  }

  builder(shade) {
    const b = new Builder(this.random);
    if (shade) b.shade = shade;
    return b;
  }

  /** Haze that hides the distance but never the fighters. Colors are screen colors, to match the sky. */
  haze({ color, sun = color, toward = [0, 0, -1], start = 380, thick = 0.001, mist = 0, low = 25 }) {
    this.air.airColor.value.copy(screenVector(color));
    this.air.airSun.value.copy(screenVector(sun));
    this.air.airDir.value.set(...toward).normalize();
    this.air.airShape.value.set(start, thick, low, mist);
  }

  texture(name) {
    if (!this.maps.has(name)) {
      const maps = surfaceMaps(name);
      for (const t of Object.values(maps)) {
        t.repeat.setScalar(1 / RECIPES[name].tile);
        this.owned.push(t);
      }
      this.maps.set(name, maps);
    }
    return this.maps.get(name);
  }

  /**
   * A material. name is a recipe from textures.js, or null for a plain surface. wind bends points by their height, glow
   * makes the vertex colors shine, and wet adds shallow puddles.
   */
  surface(name, { color = 0xffffff, normal = 1, rough = 1, wind = 0, glow = 0, wet = 0, vary = 1, detail = '', vertex = '', head = '', fragmentHead = '', after = '', ...options } = {}) {
    const maps = name ? this.texture(name) : {};
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, color, roughness: rough, metalness: 0, ...(maps.map && { ...maps, aoMap: maps.roughnessMap, normalScale: new THREE.Vector2(normal, normal) }), ...options });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.air, { time: this.time });
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform float time;\n' + head)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertex}`)
        .replace('#include <project_vertex>', `
          vec4 at = vec4(transformed, 1.);
          #ifdef USE_INSTANCING
            at = instanceMatrix * at;
          #endif
          at = modelMatrix * at;
          ${wind ? `{ float k = ${num(wind)} * max(0., position.y); at.x += k * (sin(time * 1.7 + at.x * .031 + at.z * .05) + .5 * sin(time * 3.9 + at.x * .11)); at.z += k * .5 * sin(time * 2.3 + at.x * .07); }` : ''}
          vAt = at.xyz; vec4 mvPosition = viewMatrix * at; gl_Position = projectionMatrix * mvPosition;`);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\nuniform float time;${fragmentHead}${HAZE}
          float hs(vec2 i) { return fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453); }
          float sn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hs(i), hs(i + vec2(1, 0)), f.x), mix(hs(i + vec2(0, 1)), hs(i + vec2(1, 1)), f.x), f.y); }`)
        .replace('#include <map_fragment>', `#include <map_fragment>
          ${vary ? 'vec2 wide = vAt.xz * .0137 + vAt.y * vec2(.011, .019); float broad = sn(wide * 1.7); diffuseColor.rgb *= mix(1., .62 + .76 * broad, ' + num(vary * 0.7) + ');' : ''}
          ${wet ? `float pool = smoothstep(.56, .66, sn(vAt.xz * .021 + 3.) * .7 + sn(vAt.xz * .083) * .3) * ${num(wet)}; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .25 + .006, pool * .85);` : ''}
          ${detail}`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${wet ? 'normal = normalize(mix(normal, nonPerturbedNormal, smoothstep(0., .5, pool) * .985));' : ''}`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${wet ? 'roughnessFactor = mix(roughnessFactor, .08, pool);' : ''}`)
        .replace('#include <emissivemap_fragment>', glow ? `#ifdef USE_COLOR\n totalEmissiveRadiance += vColor.rgb * ${num(glow)};\n #endif` : '')
        .replace('#include <lights_physical_fragment>', `${after}\n#include <lights_physical_fragment>`)
        .replace('#include <fog_fragment>', 'gl_FragColor.rgb = haze(gl_FragColor.rgb);');
    };
    m.customProgramCacheKey = () => JSON.stringify([!!name, wind, glow, wet, vary, detail, vertex, after]);
    return m;
  }

  /** A material of its own shader, with time, the haze function and the vAt position. The fragment sets c (linear light) and a. */
  effect({ vertex = 'vec3 p = position;', head = '', tools = '', fragment, uniforms = {}, add = false, tone = true, haze = true, ...options }) {
    return new THREE.ShaderMaterial({
      uniforms: { ...this.air, time: this.time, ...uniforms }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: tone, ...options,
      vertexShader: `varying vec2 vUv; varying vec3 vAt; uniform float time; ${head}
        void main() { vUv = uv; ${vertex} vec4 w = modelMatrix * vec4(p, 1.); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `varying vec2 vUv; uniform float time; ${HAZE} ${head.replace(/attribute [^;]+;/g, '')}
        float hs(vec2 i) { return fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453); }
        float sn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hs(i), hs(i + vec2(1, 0)), f.x), mix(hs(i + vec2(0, 1)), hs(i + vec2(1, 1)), f.x), f.y); }
        float fs(vec2 p) { return sn(p) * .5 + sn(p * 2.03 + 3.1) * .25 + sn(p * 4.1 + 7.7) * .15 + sn(p * 8.3 + 1.3) * .1; }
        ${tools}
        void main() { vec3 c = vec3(0); float a = 1.; ${fragment}
          gl_FragColor = vec4(c, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          ${haze ? 'gl_FragColor.rgb = haze(gl_FragColor.rgb);' : ''} }`,
    });
  }

  // Lights

  hemisphere(sky, ground, power) {
    return this.add(new THREE.HemisphereLight(sky, ground, power));
  }

  /** The main light. from is its direction from the fight; it follows the camera and casts the shadows. */
  key(color, power, from, { reach = 430, size = 4096, soft = 2 } = {}) {
    const l = new THREE.DirectionalLight(color, power), dir = new THREE.Vector3(...from).normalize();
    l.castShadow = true;
    l.shadow.mapSize.set(size, size);
    l.shadow.radius = soft;
    l.shadow.bias = -0.0005;
    l.shadow.normalBias = 0.5;
    Object.assign(l.shadow.camera, { left: -reach, right: reach, top: reach * 0.8, bottom: -reach * 0.55, near: 100, far: 1900 });
    this.add(l, l.target);
    this.updates.push((time, focus) => {
      // Whole steps keep the shadow edges still while the camera moves.
      const x = Math.round((focus * 0.6 + MID * 0.4) / 8) * 8;
      l.target.position.set(x, 30, -60);
      l.position.copy(dir).multiplyScalar(950).add(l.target.position);
    });
    return l;
  }

  /** A light from behind, which draws the fighters' outlines. */
  rim(color, power, from) {
    const l = new THREE.DirectionalLight(color, power);
    this.add(l, l.target);
    this.updates.push((time, focus) => {
      l.position.set(focus + from[0], from[1], from[2]);
      l.target.position.set(focus, 50, 0);
    });
    return l;
  }

  point(color, power, at, reach, flicker = 0) {
    const l = new THREE.PointLight(color, power, reach, 1), phase = this.random() * 9;
    l.position.set(...at);
    this.add(l);
    if (flicker) this.updates.push(t => { l.intensity = power * (1 + flicker * (Math.sin(t * 9 + phase) * 0.5 + Math.sin(t * 21 + phase * 3) * 0.3 + Math.sin(t * 3.1 + phase) * 0.4)); });
    return l;
  }

  /**
   * Paints the sky once. Colors are screen colors. sun is its direction, lift how much higher the sky seems than it is (the
   * camera only sees a narrow strip), and clouds is a list of layers { base, top, cover, size, light, dark, thick }.
   */
  sky({ zenith, middle, horizon, ground = horizon, sun = [0, 0.3, -1], sunColor = 0xffffff, glow = 0.5, disc = 0, discColor = sunColor, stars = 0, lift = 3, clouds = [], seed = 1, width = 4096, height = 640, extra = '', environment = true, environmentIntensity = 0.6 }) {
    const layer = (l, i) => `
      float dens${i}(vec3 p) { float h = (p.y - ${num(l.base)}) / ${num(l.top - l.base)}; if (h < 0. || h > 1.) return 0.; vec3 q = p * ${num(1 / l.size)} + ${num(seed * 13.7 + i * 5.1)};
        float n = f3(q, 3) * .72 + f3(q * 5.3, 3) * .28; return clamp((n - ${num(1 - l.cover)} - .30 * h * h + .06 * smoothstep(.0, .25, h)) * 6., 0., 1.) * smoothstep(0., .1, h); }
      vec3 layer${i}(vec3 sky, vec3 d, vec3 s) { float a = ${num(l.base)} / d.y, b = ${num(l.top)} / d.y; float from = min(a, b), to = max(a, b); if (to < 0.) return sky; from = max(from, 0.); if (from > ${num(l.far ?? 16)}) return sky; to = min(to, from + ${num((l.top - l.base) * 3.5)});
        float step_ = (to - from) / ${l.steps ?? 36}., T = 1.; vec3 sum = vec3(0); float t = from + step_ * rnd(ivec3(gl_FragCoord.xy, 7)), seen = 0., w = 0.;
        float phase = .35 + 1.3 * pow(max(0., dot(d, s)), 6.);
        for (int k = 0; k < ${l.steps ?? 36}; k++) { vec3 p = d * t; float v = dens${i}(p); if (v > .01) { float shade = 0.; for (int j = 1; j <= 4; j++) shade += dens${i}(p + s * ${num(l.size * 0.16)} * float(j)); float lit = exp(-shade * 1.1) * (1. - .5 * exp(-v * 4.)) * 1.4;
              float hh = clamp((p.y - ${num(l.base)}) / ${num(l.top - l.base)}, 0., 1.); vec3 c = mix(${screen(l.dark)} * (.75 + .5 * hh), ${screen(l.light)} * (.8 + .5 * phase), clamp(lit, 0., 1.)); float e = exp(-v * step_ * ${num(l.thick ?? 9)}); sum += T * (1. - e) * c; seen += T * (1. - e) * t; w += T * (1. - e); T *= e; if (T < .02) break; }
          t += step_; }
        float fade = smoothstep(${num(l.far ?? 16)}, ${num((l.far ?? 16) * 0.25)}, w > 0. ? seen / w : from); return mix(sky, sum + T * sky, fade); }`;
    const source = `${PUFF}
      ${clouds.map(layer).join('\n')}
      const vec3 sunDir = vec3(${new THREE.Vector3(...sun).normalize().toArray().map(num).join()});
      vec3 sky(vec3 d, vec2 ang, float lift, bool full) {
        float e = asin(clamp(d.y, -1., 1.)) * lift; vec3 r = normalize(vec3(d.x, sin(clamp(e, -1.5, 1.5)) / max(.2, cos(clamp(e, -1.5, 1.5))) * length(d.xz), d.z));
        vec3 sunUp = normalize(vec3(sunDir.x, sin(min(1.5, asin(sunDir.y) * lift)) / max(.2, cos(min(1.5, asin(sunDir.y) * lift))) * length(sunDir.xz), sunDir.z));
        float h = clamp(e / 1.2, 0., 1.); vec3 c = mix(${screen(horizon)}, ${screen(middle)}, smoothstep(0., .35, h)); c = mix(c, ${screen(zenith)}, smoothstep(.2, 1., h)); if (e < 0.) c = mix(c, ${screen(ground)}, smoothstep(0., -.25, e));
        float near = max(0., dot(d, sunDir)); c += ${screen(sunColor)} * ${num(glow)} * (pow(near, 8.) * .35 + pow(near, 60.) * .4 + pow(near, 900.) * .5);
        ${stars ? `{ vec2 g = ang * vec2(520., 520.); ivec2 i = ivec2(floor(g)); float q = rnd(ivec3(i, 5)); vec2 o = fract(g) - .3 - .4 * vec2(rnd(ivec3(i, 6)), rnd(ivec3(i, 8))); float b = rnd(ivec3(i, 9)); if (q > .985) c += vec3(.85, .9, 1.) * smoothstep(.28, .0, length(o)) * (.25 + b * b * .9) * ${num(stars)}; }` : ''}
        ${disc ? `{ float a = acos(clamp(dot(d, sunDir), -1., 1.)); vec2 m = (ang - vec2(atan(sunDir.x, -sunDir.z), asin(sunDir.y))) / ${num(disc)}; float face = .78 + .4 * f3(vec3(m * 2.1 + 9., 2.), 5) - .28 * smoothstep(.45, .6, f3(vec3(m * 1.3, 5.), 3)); c = mix(c, ${screen(discColor)} * face, smoothstep(${num(disc)}, ${num(disc * 0.965)}, a)); }` : ''}
        ${extra}
        ${clouds.map((l, i) => `c = layer${i}(c, r, sunUp);`).join('\n')}
        return c; }`;
    const pano = `${source}
      void main() { vec2 uv = gl_FragCoord.xy / size, ang = vec2((uv.x - .5) * 3.84, mix(-.17, .42, uv.y)); vec3 d = vec3(sin(ang.x) * cos(ang.y), sin(ang.y), -cos(ang.x) * cos(ang.y));
        out0 = vec4(clamp(sky(d, ang, ${num(lift)}, false), 0., 1.) + (rnd(ivec3(gl_FragCoord.xy, 3)) - .5) / 255., 1); }`;
    const map = picture(paint(pano, width, height, 1, 16)[0], width, height, { wrap: THREE.ClampToEdgeWrapping });
    this.owned.push(map);
    const g = new THREE.PlaneGeometry(1, 1, 96, 12), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const a = P.getX(i) * 3.84, e = -0.17 + (P.getY(i) + 0.5) * 0.59, R = 2250;
      P.setXYZ(i, Math.sin(a) * Math.cos(e) * R, Math.sin(e) * R, -Math.cos(a) * Math.cos(e) * R);
    }
    const dome = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide, fog: false, toneMapped: false, depthWrite: false }));
    dome.frustumCulled = false;
    dome.renderOrder = -5;
    dome.onBeforeRender = (renderer, scene, camera) => dome.matrixWorld.setPosition(camera.position);
    this.add(dome);
    if (environment) {
      const env = `${source}
        void main() { vec2 uv = gl_FragCoord.xy / size; float a = (uv.x - .5) * 6.2831853, e = (uv.y - .5) * 3.14159265; vec3 d = vec3(cos(a) * cos(e), sin(e), sin(a) * cos(e));
          out0 = vec4(clamp(sky(d, vec2(atan(d.x, -d.z), e), 1., true), 0., 1.), 1); }`;
      const t = picture(paint(env, 512, 256, 1, 4)[0], 512, 256);
      t.mapping = THREE.EquirectangularReflectionMapping;
      this.owned.push(t);
      this.environment = t;
      this.environmentIntensity = environmentIntensity;
    }
    return dome;
  }

  // Fire, smoke and light in the air

  /** Candle and torch flames. Each is [x, y, z, height]. One draw for all of them. */
  flames(list, { glow = 1, color = [1, 0.48, 0.14] } = {}) {
    const quad = new THREE.PlaneGeometry(1, 1), base = new THREE.InstancedBufferGeometry();
    base.index = quad.index;
    base.attributes.position = quad.attributes.position;
    base.attributes.uv = quad.attributes.uv;
    base.setAttribute('spot', new THREE.InstancedBufferAttribute(new Float32Array(list.flat()), 4));
    const head = 'attribute vec4 spot; varying float vSeed;';
    const turn = (w, h, up) => `vSeed = fract(spot.x * .137 + spot.z * .271) * 40.; vec3 side = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0])); vec3 p = spot.xyz + side * position.x * spot.w * ${w} + vec3(0, 1, 0) * (position.y * ${h} + ${up}) * spot.w;`;
    const fire = new THREE.Mesh(base, this.effect({
      head, haze: false, add: true, vertex: turn('.95', '1.15', '.5'), fragment: `
        float y = vUv.y, x = (vUv.x - .5) * 2.; x += (sn(vec2(y * 2.2 - time * 2.6, vSeed)) - .5) * 1.1 * y * y + .1 * sin(time * 1.3 + vSeed) * y;
        float flick = .9 + .2 * sn(vec2(time * 7., vSeed)); y /= flick; float w = .78 * pow(max(y, 0.), .5) * pow(max(1. - y, 0.), .72) + .001; float d = abs(x) / w;
        a = smoothstep(1., .2, d) * smoothstep(1., .75, y); float core = smoothstep(.95, .1, d) * smoothstep(.02, .3, y);
        c = mix(vec3(1.9, .42, .03), vec3(3.2, 2., .75), core) * a; c += vec3(.05, .16, .9) * smoothstep(.24, .0, y) * a; c *= mix(.35, 1., smoothstep(.02, .22, y)); a = 1.;`,
    }));
    const halo = new THREE.Mesh(base, this.effect({
      head, haze: false, add: true, vertex: turn('5.6', '5.6', '.5'), fragment: `
        float d = length(vUv - .5) * 2.; float f = .85 + .3 * sn(vec2(time * 6., vSeed)); float g = pow(max(0., 1. - d), 2.) * .1 + pow(max(0., 1. - d * 2.), 2.) * .24; c = vec3(${color.map(num).join()}) * g * f * ${num(glow * 0.55)}; a = 1.;`,
    }));
    for (const m of [fire, halo]) m.frustumCulled = false;
    halo.renderOrder = 2;
    fire.renderOrder = 3;
    this.add(halo, fire);
  }

  puffTexture() {
    if (!this.puff) this.owned.push(this.puff = paintPuffs());
    return this.puff;
  }

  /**
   * Smoke, mist or cloud made of soft balls that always face the camera. Each is { at, size, alpha }. rise and drift move
   * them in units per second over a life in seconds; without a life they stay and only sway. Colors are screen colors.
   */
  puffs(list, { light = 0xffffff, dark = 0x808080, from = [0.5, 1, 0.2], drift = 0, rise = 0, life = 0, grow = 0.6, sway = 6, add = false, floor = true, flat = 1, haze = false, order = 1 } = {}) {
    const sorted = list.slice().sort((p, q) => p.at[2] - q.at[2]), quad = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry();
    g.index = quad.index;
    g.attributes.position = quad.attributes.position;
    g.attributes.uv = quad.attributes.uv;
    g.setAttribute('spot', new THREE.InstancedBufferAttribute(new Float32Array(sorted.flatMap(p => [...p.at, p.size])), 4));
    g.setAttribute('kind', new THREE.InstancedBufferAttribute(new Float32Array(sorted.flatMap(p => [this.random(), p.alpha ?? 1, p.warm ?? 0])), 3));
    const m = new THREE.Mesh(g, this.effect({
      add, tone: false, haze, uniforms: { puff: { value: this.puffTexture() } },
      head: 'attribute vec4 spot; attribute vec3 kind; varying vec3 vKind; varying float vAge; uniform sampler2D puff;',
      vertex: `vKind = kind; float age = ${life ? `fract(time / ${num(life)} + kind.x * 7.)` : '0.5'}; vAge = age; float big = spot.w * ${life ? `(.45 + ${num(grow)} * age)` : '1.'}, turn = (kind.x - .5) * ${flat === 1 ? '6.' : '.5'} + time * .02 * (kind.x - .5);
        vec3 mid = spot.xyz + vec3(${num(drift)}, ${num(rise)}, 0.) * ${life ? `age * ${num(life)}` : '0.'} + vec3(${num(sway)} * sin(time * .13 + kind.x * 30.), 0., 0.);
        vec3 side = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0])), up = vec3(0, 1, 0); vec2 q = position.xy; q = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * q; vec3 p = mid + (side * q.x + up * q.y * ${num(flat)}) * big; vUv = uv;`,
      fragment: `vec2 cell = vec2(floor(fract(vKind.x * 13.) * 2.), floor(fract(vKind.x * 29.) * 2.)); vec4 t = texture2D(puff, (cell + clamp(vUv, .01, .99)) * .5);
        float lit = dot(t.rgb, vec3(${from.map(num).join()})) / ${num(from.reduce((p, q) => p + q, 0))}; c = mix(${screen(dark)}, ${screen(light)}, smoothstep(.05, .75, lit)); c += vec3(1., .42, .1) * vKind.z * (1. - smoothstep(0., .35, vAge)) * .9;
        a = t.a * vKind.y ${life ? '* smoothstep(0., .12, vAge) * smoothstep(1., .45, vAge)' : ''} ${floor ? '* smoothstep(0., 16., vAt.y)' : ''}; c = pow(c, vec3(2.2));`,
    }));
    m.frustumCulled = false;
    m.renderOrder = order;
    return this.add(m);
  }

  /** Beams of light. Each goes from a to b, and is wa wide at a and wb wide at b. */
  beams(list, { color = 0xffffff, power = 0.3, order = 1 } = {}) {
    const quad = new THREE.PlaneGeometry(1, 1, 1, 6), g = new THREE.InstancedBufferGeometry();
    g.index = quad.index;
    g.attributes.position = quad.attributes.position;
    g.attributes.uv = quad.attributes.uv;
    g.setAttribute('from', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(b => [...b.a, b.wa])), 4));
    g.setAttribute('to', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(b => [...b.b, b.wb])), 4));
    const m = new THREE.Mesh(g, this.effect({
      add: true, haze: false, tone: false, head: 'attribute vec4 from; attribute vec4 to; varying float vSeed;',
      vertex: `vSeed = from.x * .37 + to.x; vec3 mid = mix(to.xyz, from.xyz, uv.y), along = normalize(from.xyz - to.xyz), side = normalize(cross(along, cameraPosition - mid)); vec3 p = mid + side * position.x * mix(to.w, from.w, uv.y);`,
      fragment: `float x = abs(vUv.x - .5) * 2.; float soft = (1. - x) * (1. - .4 * x), dust = .6 + .7 * sn(vec2(vUv.x * 4. + vSeed, vUv.y * 5. + time * .05)), streak = .65 + .6 * sn(vec2(vUv.x * 9. + vSeed + time * .05, 1.)); c = pow(${screen(color)}, vec3(2.2)) * soft * dust * streak * smoothstep(0., .35, vUv.y) * smoothstep(1., .8, vUv.y) * ${num(power)}; a = 1.;`,
    }));
    m.frustumCulled = false;
    m.renderOrder = order;
    return this.add(m);
  }

  /** Small things that float through the air: dust, ash or petals. */
  motes(count, { box = [[-200, 840], [5, 200], [-170, -25]], color = 0xffffff, size = 1.2, alpha = 0.6, speed = [4, 3, 1], add = true } = {}) {
    const r = this.random, g = new THREE.BufferGeometry(), p = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) p[i * 3 + k] = r();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const lo = box.map(b => num(b[0])).join(), span = box.map(b => num(b[1] - b[0])).join();
    const m = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { time: this.time }, transparent: true, depthWrite: false, toneMapped: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `uniform float time; varying float vA; void main() { vec3 s = vec3(${speed.map(num).join()}), q = fract(position + s * time * (.5 + position.zxy) / vec3(${span})); vec3 e = smoothstep(0., .1, q) * smoothstep(1., .9, q); vA = e.x * e.y * (.4 + .6 * sin(time * (1. + position.x) + position.y * 40.) * .5 + .3);
        vec3 p = vec3(${lo}) + q * vec3(${span}) + vec3(3. * sin(time * .7 + position.x * 50.), 2. * sin(time * .9 + position.z * 50.), 0.); vec4 v = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; gl_PointSize = ${num(size * 2000)} / -v.z * (.5 + position.y); }`,
      fragmentShader: `varying float vA; void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(${screen(color)}, smoothstep(1., .1, d) * vA * ${num(alpha)}); }`,
    }));
    m.frustumCulled = false;
    m.renderOrder = 2;
    return this.add(m);
  }

  update(time, focus) {
    this.time.value = time;
    for (const f of this.updates) f(time, focus);
  }

  dispose() {
    this.group.removeFromParent();
    this.group.traverse(o => {
      o.geometry?.dispose();
      for (const m of [o.material].flat()) m?.dispose();
      o.shadow?.dispose();
      if (o.isInstancedMesh) o.dispose();
    });
    for (const t of this.owned) t.dispose();
  }
}
