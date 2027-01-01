// The stage: a ruined abbey at night, with candles on the left and lava on the right. Stage x 0 is scene x 0.
import * as THREE from 'three';
import { STAGE_W } from '../sim/match.js';

const MID = STAGE_W / 2;
const stone = color => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.95 });

// A fixed sequence, so the ruins look the same every time.
function seeded(seed) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.35, 'rgba(255,255,255,0.35)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
let shared;
export function glowSprite(color, size, opacity = 0.6) {
  shared ??= glowTexture();
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map: shared, color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  }));
  s.scale.setScalar(size);
  return s;
}

const LAVA = {
  vertexShader: `varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    varying vec2 p; uniform float time; uniform vec2 flow;
    float hash(vec2 v) { return fract(sin(dot(v, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 v) { vec2 i = floor(v), f = fract(v); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    void main() {
      vec2 v = p * 0.05 + flow * time;
      float n = noise(v) * 0.6 + noise(v * 2.3 - flow * time * 0.7) * 0.4;
      float crust = smoothstep(0.35, 0.62, n);
      vec3 c = mix(vec3(1.0, 0.78, 0.25), vec3(0.95, 0.25, 0.03), smoothstep(0.2, 0.5, n));
      gl_FragColor = vec4(mix(c, vec3(0.16, 0.03, 0.02), crust), 1.0);
      #include <colorspace_fragment>
    }`,
};
const lavaMaterial = (x, y) => new THREE.ShaderMaterial({ ...LAVA, uniforms: { time: { value: 0 }, flow: { value: new THREE.Vector2(x, y) } } });

/** One wall panel with a pointed arch cut through it and a broken top. */
function archPanel(width, height, random) {
  const s = new THREE.Shape();
  s.moveTo(-width / 2, 0);
  s.lineTo(width / 2, 0);
  for (let i = 0; i <= 7; i++) s.lineTo(width / 2 - (i / 7) * width, height - random() * 42);
  s.closePath();
  const w = width * 0.31, spring = 92, top = 146;
  const hole = new THREE.Path();
  hole.moveTo(-w, 0);
  hole.lineTo(-w, spring);
  hole.quadraticCurveTo(-w, top - 18, 0, top);
  hole.quadraticCurveTo(w, top - 18, w, spring);
  hole.lineTo(w, 0);
  hole.closePath();
  s.holes.push(hole);
  return new THREE.ExtrudeGeometry(s, { depth: 20, bevelEnabled: false, curveSegments: 6 });
}

export class Stage {
  constructor(scene) {
    this.random = seeded(77);
    this.group = new THREE.Group();
    scene.add(this.group);
    scene.background = new THREE.Color(0x0d0f22);
    scene.fog = new THREE.Fog(0x15142c, 420, 1100);
    this.lava = [];
    this.flames = [];
    this.lights(scene);
    this.sky();
    this.floor();
    this.walls();
    this.candles();
    this.pit();
  }

  lights(scene) {
    scene.add(new THREE.HemisphereLight(0x8f9fe0, 0x3a2420, 1.25));
    this.moonlight = new THREE.DirectionalLight(0xdfe6ff, 2.5);
    this.moonlight.castShadow = true;
    this.moonlight.shadow.mapSize.set(2048, 2048);
    Object.assign(this.moonlight.shadow.camera, { left: -260, right: 260, top: 230, bottom: -60, near: 50, far: 800 });
    this.moonlight.shadow.bias = -0.0006;
    this.moonlight.shadow.normalBias = 0.6;
    scene.add(this.moonlight, this.moonlight.target);
    // Light from behind picks out the fighters' outlines.
    this.rim = new THREE.DirectionalLight(0x9db2ff, 2.2);
    scene.add(this.rim, this.rim.target);
    const point = (color, power, x, y, z, reach) => {
      const l = new THREE.PointLight(color, power, reach, 1);
      l.position.set(x, y, z);
      scene.add(l);
      return l;
    };
    this.candleLight = point(0xffb45a, 110, MID - 215, 62, -40, 380);
    this.lavaLight = point(0xff5a1c, 170, MID + 215, 46, -45, 420);
  }

  mesh(geometry, material, x, y, z, shadow = true) {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = shadow;
    this.group.add(m);
    return m;
  }

  sky() {
    const r = this.random;
    const stars = new Float32Array(260 * 3);
    for (let i = 0; i < 260; i++) stars.set([MID + (r() - 0.5) * 1900, 60 + r() * 620, -1000], i * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(stars, 3));
    this.group.add(new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0xcfd6ff, size: 2.4, fog: false, sizeAttenuation: false })));
    this.mesh(new THREE.CircleGeometry(74, 32), new THREE.MeshBasicMaterial({ color: 0xf3ecd2, fog: false }), MID - 40, 285, -980, false);
    const halo = glowSprite(0x9fb0ff, 460, 0.5);
    halo.position.set(MID - 40, 285, -970);
    this.group.add(halo);
    for (let i = 0; i < 16; i++) {
      const h = 110 + r() * 190;
      this.mesh(new THREE.ConeGeometry(90 + r() * 70, h, 5), new THREE.MeshBasicMaterial({ color: 0x181a38, fog: false }), MID - 980 + i * 130, h / 2 - 30, -860 + r() * 40, false);
    }
  }

  floor() {
    const r = this.random, size = 40, cols = 26, rows = 10;
    const tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(size - 1.2, 10, size - 1.2), stone(0xffffff), cols * rows);
    const m = new THREE.Matrix4(), c = new THREE.Color();
    let n = 0;
    for (let i = 0; i < cols; i++) {
      for (let k = 0; k < rows; k++) {
        const x = MID + (i - cols / 2 + 0.5) * size, z = 200 - k * size;
        if (this.overLava(x, z)) continue;
        const sunk = Math.abs(z) < 30 ? 0 : r() * 1.6;
        tiles.setMatrixAt(n, m.makeTranslation(x, -5 - sunk, z));
        c.setHSL(0.66 - 0.05 * r(), 0.08, 0.27 + r() * 0.1);
        tiles.setColorAt(n++, c);
      }
    }
    tiles.count = n;
    tiles.receiveShadow = true;
    this.group.add(tiles);
    this.mesh(new THREE.BoxGeometry(1200, 6, 500), stone(0x0c0a14), MID, -14, 0);
  }

  overLava(x, z) {
    return x > MID + 100 && x < MID + 380 && z < -60 && z > -150;
  }

  walls() {
    const r = this.random, rock = stone(0x4c4a63), trim = stone(0x625f7c);
    for (let i = -4; i <= 4; i++) {
      const x = MID + i * 118;
      if (i) this.mesh(archPanel(112, 205 + r() * 30, r), rock, x, 0, -190);
      const cx = x - 59, h = 150 + r() * 70;
      this.mesh(new THREE.CylinderGeometry(9, 10, h, 8), trim, cx, h / 2, -166);
      this.mesh(new THREE.BoxGeometry(28, 12, 28), trim, cx, 6, -166);
      this.mesh(new THREE.CylinderGeometry(14, 9, 10, 8), trim, cx, h, -166);
    }
    this.roseWindow(rock, trim);
    for (let i = 0; i < 26; i++) {
      const x = MID + (r() - 0.5) * 820, z = -95 - r() * 60;
      if (this.overLava(x, z)) continue;
      const s = 5 + r() * 10;
      this.mesh(new THREE.DodecahedronGeometry(s), rock, x, s * 0.4, z).rotation.set(r() * 3, r() * 3, r() * 3);
    }
  }

  roseWindow(rock, trim) {
    const s = new THREE.Shape();
    s.moveTo(-58, 0);
    s.lineTo(58, 0);
    s.lineTo(58, 215);
    s.lineTo(0, 268);
    s.lineTo(-58, 215);
    s.closePath();
    const eye = new THREE.Path();
    eye.absarc(0, 158, 44, 0, Math.PI * 2);
    s.holes.push(eye);
    this.mesh(new THREE.ExtrudeGeometry(s, { depth: 24, bevelEnabled: false, curveSegments: 20 }), rock, MID, 0, -192);
    this.mesh(new THREE.TorusGeometry(44, 4.5, 6, 28), trim, MID, 158, -166);
    this.mesh(new THREE.TorusGeometry(15, 3, 6, 18), trim, MID, 158, -168);
    const colors = [0x3f6fe0, 0xd8434e, 0xe8b040, 0x3fae8c];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const pane = new THREE.RingGeometry(17, 43, 4, 1, a + 0.05, Math.PI / 6 - 0.1);
      this.mesh(pane, new THREE.MeshBasicMaterial({ color: new THREE.Color(colors[i % 4]).multiplyScalar(0.85), side: THREE.DoubleSide }), MID, 158, -176, false);
      const spoke = this.mesh(new THREE.BoxGeometry(28, 2.6, 4), trim, MID + Math.cos(a) * 30, 158 + Math.sin(a) * 30, -168);
      spoke.rotation.z = a;
    }
    this.mesh(new THREE.CircleGeometry(14, 16), new THREE.MeshBasicMaterial({ color: 0xffe2a0 }), MID, 158, -176, false);
    const glow = glowSprite(0xa8a0ff, 190, 0.35);
    glow.position.set(MID, 158, -150);
    this.group.add(glow);
    this.mesh(new THREE.BoxGeometry(74, 30, 26), trim, MID, 15, -140);
    this.mesh(new THREE.BoxGeometry(84, 6, 32), stone(0x77748f), MID, 33, -140);
  }

  candle(x, y, z, height) {
    this.mesh(new THREE.CylinderGeometry(2.6, 3.2, height, 7), stone(0xe8dcc0), x, y + height / 2, z);
    const flame = this.mesh(new THREE.ConeGeometry(1.8, 7, 6), new THREE.MeshBasicMaterial({ color: 0xffdf8a, fog: false }), x, y + height + 4, z, false);
    const glow = glowSprite(0xffa040, 34, 0.55);
    glow.position.copy(flame.position);
    this.group.add(glow);
    this.flames.push({ flame, glow, phase: this.random() * 9 });
  }

  candles() {
    const r = this.random;
    for (const [cx, cz, n] of [[-330, -95, 7], [-225, -115, 9], [-120, -120, 6]]) {
      this.mesh(new THREE.CylinderGeometry(24, 28, 12, 9), stone(0x5b586f), MID + cx, 6, cz);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        this.candle(MID + cx + Math.cos(a) * 15, 12, cz + Math.sin(a) * 13, 8 + r() * 20);
      }
    }
    for (const x of [-20, 20]) this.candle(MID + x, 36, -140, 14);
  }

  pit() {
    const r = this.random, rock = stone(0x2a1d24);
    const add = (w, h, x, y, z, flat, material) => {
      const m = this.mesh(new THREE.PlaneGeometry(w, h), material, x, y, z, false);
      if (flat) m.rotation.x = -Math.PI / 2;
      this.lava.push(material);
    };
    add(290, 100, MID + 240, -3, -105, true, lavaMaterial(0.12, 0.05));
    add(40, 150, MID + 236, 75, -164, false, lavaMaterial(0, 0.45));
    for (let i = 0; i < 34; i++) {
      const t = i / 34, left = t < 0.2, s = 7 + r() * 9;
      const x = left ? MID + 100 : MID + 100 + ((t - 0.2) / 0.8) * 290, z = left ? -60 - (t / 0.2) * 90 : i % 2 ? -62 : -148;
      this.mesh(new THREE.DodecahedronGeometry(s), rock, x, 1, z).rotation.set(r() * 3, r() * 3, r() * 3);
    }
    for (let i = 0; i < 9; i++) {
      const h = 40 + r() * 75;
      this.mesh(new THREE.ConeGeometry(8 + r() * 8, h, 5), rock, MID + 118 + i * 32, h / 2 - 4, -150 - r() * 8).rotation.z = (r() - 0.5) * 0.4;
    }
  }

  /** time in seconds, focus is the stage x the camera follows. */
  update(time, focus) {
    for (const m of this.lava) m.uniforms.time.value = time;
    for (const { flame, glow, phase } of this.flames) {
      const f = 1 + 0.16 * Math.sin(time * 11 + phase) + 0.1 * Math.sin(time * 23 + phase * 2);
      flame.scale.set(1, f, 1);
      glow.scale.setScalar(32 * f);
    }
    this.candleLight.intensity = 110 * (1 + 0.07 * Math.sin(time * 9) + 0.05 * Math.sin(time * 21));
    this.lavaLight.intensity = 170 * (1 + 0.12 * Math.sin(time * 2.1));
    this.moonlight.position.set(focus - 130, 330, 250);
    this.moonlight.target.position.set(focus, 30, 0);
    this.rim.position.set(focus + 120, 190, -260);
    this.rim.target.position.set(focus, 50, 0);
  }
}
