// The light that a blade leaves in the air behind it.
import * as THREE from 'three';
import { GRAIN, NOISE } from './fluid.js';

/** Steps that the light lasts, and pieces of ribbon for each. */
const LASTS = 12, PIECES = 4, LENGTH = LASTS * PIECES + 1;
/** A smooth curve through b and c, with its neighbors a and d. */
const curve = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));

export class Trail {
  constructor(scene, color) {
    this.points = [];
    const g = this.geometry = new THREE.BufferGeometry(), uv = [], index = [];
    for (let i = 0; i < LENGTH; i++) uv.push(i / (LENGTH - 1), 0, i / (LENGTH - 1), 1);
    for (let i = 0; i < LENGTH - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(LENGTH * 6), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    this.fade = { value: 0 };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { ...GRAIN, fade: this.fade, color: { value: new THREE.Vector3(...color) } }, side: THREE.DoubleSide, transparent: true, depthWrite: false, premultipliedAlpha: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 vUv; uniform float fade; uniform vec3 color; ${NOISE}
        void main() { float old = vUv.x, y = vUv.y, silk = .45 + .9 * noise(vec3(y * 16., old * 1.5, 3.)) * noise(vec3(y * 43., old * 2.5, 9.)) * 1.6;
          float edge = smoothstep(.78, .97, y) * smoothstep(1., .985, y), k = (silk * smoothstep(0., .9, y) * smoothstep(1., .8, y) * .36 + edge * .5 * (1. - old)) * pow(1. - old, 1.5) * fade; vec3 c = color * k * 1.1;
          #ifdef TONE_MAPPING
            c = toneMapping(c);
          #endif
          float a = clamp(k * .55, 0., .8); gl_FragColor = vec4(linearToOutputTexel(vec4(c, 1.)).rgb * .6 + vec3(1., .86, .56) * a, a); }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  /** One step, with both ends of the blade, or null once the blade doesn't shine anymore. */
  step(blade) {
    if (blade && !this.fade.value) this.points = [];
    if (blade) this.points.unshift(blade);
    else if (this.points.length) this.points.pop();
    this.points.length = Math.min(this.points.length, LASTS + 1);
    this.fade.value = blade ? 1 : Math.max(0, this.fade.value - 0.07);
    this.mesh.visible = this.fade.value > 0 && this.points.length > 1;
    if (!this.mesh.visible) return;
    // The points are spread over the whole ribbon, so that its old end always fades out.
    const at = this.geometry.attributes.position, last = this.points.length - 1, point = i => this.points[Math.max(0, Math.min(last, i))];
    for (let i = 0; i < LENGTH; i++) {
      const s = (i / (LENGTH - 1)) * last, n = Math.min(last - 1, Math.floor(s)), near = [-1, 0, 1, 2].map(k => point(n + k));
      for (const end of [0, 1]) at.setXYZ(i * 2 + end, ...[0, 1, 2].map(v => curve(...near.map(p => p[end][v]), s - n)));
    }
    at.needsUpdate = true;
  }

  clear() {
    this.points = [];
    this.fade.value = 0;
    this.mesh.visible = false;
  }
}
