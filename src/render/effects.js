// Sparks, dust, fire, embers and the shots.
import * as THREE from 'three';
import { STAGE_W } from '../sim/match.js';
import { Particles } from './effects/particles.js';
import { Rush } from './effects/rush.js';
import { glowSprite } from './stage.js';

const MAX = 420;

/** What each kind of shot looks like: a group to draw and a function that moves it. */
const SHOTS = {
  toll(facing) {
    const g = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(18 - i * 4, 1.6 - i * 0.3, 6, 24), new THREE.MeshBasicMaterial({ color: [0xfff3c0, 0xffcf5a, 0xe79a30][i], fog: false }));
      ring.rotation.y = Math.PI / 2 - 0.5 * facing;
      g.add(ring);
    }
    g.add(glowSprite(0xffc84a, 78, 0.6));
    return [g, t => g.children.forEach((ring, i) => {
      if (i > 2) return;
      ring.position.x = -facing * i * 8;
      ring.scale.setScalar(1 + 0.14 * Math.sin(t * 0.5 - i * 1.3));
    })];
  },
  /** A soft light with a slow circle of beads, like a rosary. */
  mercy(facing) {
    const g = new THREE.Group(), circle = new THREE.Group(), bead = new THREE.SphereGeometry(1.5, 12, 8);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2, m = new THREE.Mesh(bead, new THREE.MeshBasicMaterial({ color: i % 6 ? 0xdfeaff : 0x6f9cff, fog: false }));
      m.position.set(Math.cos(a) * 19, Math.sin(a) * 19, 0);
      if (i % 6 === 0) m.scale.setScalar(1.6);
      circle.add(m);
    }
    circle.rotation.y = -0.6 * facing;
    g.add(circle, glowSprite(0xbcd2ff, 92, 0.75), glowSprite(0xffffff, 44, 0.9));
    return [g, t => {
      circle.rotation.z = t * 0.05;
      g.scale.setScalar(1 + 0.07 * Math.sin(t * 0.16));
    }];
  },
  /** Three green snakes of light that wind along the floor. */
  serpents(facing) {
    const g = new THREE.Group(), snakes = [0, 1, 2].map(k => {
      const body = Array.from({ length: 16 }, (_, i) => {
        const m = new THREE.Mesh(new THREE.SphereGeometry(i ? 2.5 * (1 - i / 19) : 3.4, 10, 8), new THREE.MeshBasicMaterial({ color: i ? [0x3fdc6a, 0x9bff8a][i % 2] : 0xe8ffc0, fog: false }));
        g.add(m);
        return m;
      });
      return { body, z: (k - 1) * 10, phase: k * 2.1, lead: k === 1 ? 10 : 2 };
    });
    const glow = glowSprite(0x58ff7a, 70, 0.5);
    glow.position.y = 8;
    g.add(glow);
    return [g, t => snakes.forEach(({ body, z, phase, lead }) => body.forEach((m, i) => {
      m.position.set(facing * (lead - i * 3), 3.2 + Math.max(0, 1 - i / 4) * 7 + Math.sin(t * 0.3 - i * 0.5 + phase), z + Math.sin(t * 0.35 - i * 0.6 + phase) * 4);
    }))];
  },
  /** The view moves the wolf himself. */
  wolf: () => [new THREE.Group(), () => {}],
};
const SPARK = { toll: 0xffdf80, mercy: 0xcfe0ff, serpents: 0x8aff9a, wolf: 0x8a8478 }, FLASH = { toll: 0xffd060, mercy: 0xb0ccff, serpents: 0x60ff80 };

/** What trails behind a fighter during a special move: colors, size and how it falls. */
const TRAILS = {
  joan: { colors: [0xffffff, 0xffd766, 0x6f9cff], size: 1.3, fall: 0.06 },
  michael: { colors: [0xffffff, 0xfff0b8, 0xffcf5a], size: 1.8, fall: 0.05 },
};

export class Effects {
  constructor(scene, renderer) {
    this.particles = new Particles(scene);
    this.rush = new Rush(scene, renderer, this.particles);
    this.scene = scene;
    this.list = [];
    this.cubes = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial({ fog: false }), MAX);
    this.cubes.frustumCulled = false;
    this.cubes.count = 0;
    scene.add(this.cubes);
    this.flare = new THREE.PointLight(0xffffff, 0, 260, 1);
    scene.add(this.flare);
    this.bursts = [];
    this.shots = new Map();
    this.embers = true;
  }

  /** Removes what is left of the match before. */
  clear() {
    this.particles.list.length = 0;
    this.rush.clear();
  }

  spawn(x, y, z, vx, vy, vz, life, size, color, gravity = 0.25) {
    if (this.list.length >= MAX) this.list.shift();
    this.list.push({ x, y, z, vx, vy, vz, life, left: life, size, color: new THREE.Color(color), gravity });
  }

  spray(x, y, count, speed, colors, { size = 2.4, life = 22, up = 0, gravity = 0.25, z = 12 } = {}) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, s = speed * (0.35 + Math.random() * 0.65);
      this.spawn(x, y, z, Math.cos(a) * s, Math.sin(a) * s + up, (Math.random() - 0.3) * s, life * (0.6 + Math.random() * 0.6), size * (0.6 + Math.random() * 0.8), colors[i % colors.length], gravity);
    }
  }

  burst(x, y, color, size, light = 200) {
    const s = glowSprite(color, size, 1);
    s.position.set(x, y, 16);
    this.scene.add(s);
    this.bursts.push({ s, size, left: 10 });
    this.flare.color.set(color);
    this.flare.position.set(x, y, 40);
    this.flare.intensity = light;
  }

  event(e) {
    if (e.type === 'hit' && e.id === 'skarn' && e.move === 'special') this.rush.burst(e.x, e.y, e.dir ?? 1);
    else if (e.type === 'hit') {
      this.spray(e.x, e.y, e.heavy ? 30 : 14, e.heavy ? 6.5 : 4.5, [0xffffff, 0xffe27a, 0xff9a2e, 0xff4d20], { size: e.heavy ? 3 : 2.2 });
      this.burst(e.x, e.y, 0xffc060, e.heavy ? 95 : 55, e.heavy ? 320 : 150);
    } else if (e.type === 'block') {
      this.spray(e.x, e.y, 10, 3.6, [0xffffff, 0x8fc7ff, 0x4c86ff], { size: 1.8, life: 14 });
      this.burst(e.x, e.y, 0x7fb4ff, 46, 110);
    } else if (e.type === 'thud') this.dust(e.x, 18, 2.6);
    else if (e.type === 'land' || e.type === 'jump') this.dust(e.x, 7, 1.5);
    else if (e.type === 'shot') {
      if (FLASH[e.look]) this.burst(e.x, e.y + (e.y ? 0 : 8), FLASH[e.look], 80, 200);
      else this.dust(e.x, 8, 2);
    } else if (e.type === 'vanish') {
      this.spray(e.x, e.y, 26, 3.4, [0xffffff, 0xffe9b0, 0xffc860], { size: 2, life: 26, gravity: -0.03 });
      this.burst(e.x, e.y, 0xffe2a0, 120, 260);
    }
  }

  dust(x, count, speed) {
    for (let i = 0; i < count; i++) {
      const s = (Math.random() - 0.5) * 2 * speed;
      this.spawn(x + s * 4, 2, Math.random() * 24 - 6, s, 0.3 + Math.random() * 0.9, Math.random() - 0.3, 20 + Math.random() * 12, 2.2, 0x77728a, 0.03);
    }
  }

  /** One simulation step. */
  step(m, poses) {
    m.fighters.forEach((f, i) => f.id === 'skarn' && this.rush.step(f, poses[i], m.stop));
    this.particles.step(m.stop ? 0.5 : 1);
    for (const f of m.fighters) {
      const trail = TRAILS[f.id];
      if (trail && f.move === 'special' && f.state === 'attack' && !m.stop) {
        for (let i = 0; i < 4; i++) {
          this.spawn(f.x - f.facing * (4 + Math.random() * 14), f.y + 14 + Math.random() * 56, Math.random() * 20 - 8, -f.facing * (1 + Math.random() * 2), Math.random() * 1.6, 0, 14 + Math.random() * 10, trail.size * (1 + Math.random()), trail.colors[i % 3], trail.fall);
        }
      }
    }
    if (this.embers && Math.random() < 0.35) {
      this.spawn(STAGE_W / 2 + 110 + Math.random() * 260, 2, -70 - Math.random() * 70, (Math.random() - 0.5) * 0.5, 0.7 + Math.random() * 0.8, 0.1, 90 + Math.random() * 60, 1.5, 0xff8a30, -0.002);
    }
    for (const p of this.list) {
      p.x += p.vx;
      p.y += p.vy;
      p.z += p.vz;
      p.vy -= p.gravity;
      if (p.y < 1 && p.vy < 0) {
        p.y = 1;
        p.vy *= -0.4;
        p.vx *= 0.7;
      }
      p.left--;
    }
    this.list = this.list.filter(p => p.left > 0);
    for (const b of this.bursts) {
      b.left--;
      b.s.material.opacity = b.left / 10;
      b.s.scale.setScalar(b.size * (1.5 - b.left / 20));
      if (!b.left) {
        this.scene.remove(b.s);
        b.s.material.dispose();
      }
    }
    this.bursts = this.bursts.filter(b => b.left > 0);
    this.flare.intensity *= 0.8;
    this.updateShots(m.shots);
  }

  updateShots(shots) {
    for (const [owner, { group }] of this.shots) {
      if (shots.some(s => s.owner === owner)) continue;
      this.scene.remove(group);
      group.traverse(o => {
        if (!o.isSprite) o.geometry?.dispose();
        o.material?.dispose();
      });
      this.shots.delete(owner);
    }
    for (const s of shots) {
      const look = s.spec.look ?? 'toll';
      if (!this.shots.has(s.owner)) {
        const [group, move] = SHOTS[look](s.facing);
        this.scene.add(group);
        this.shots.set(s.owner, { group, move });
      }
      const { group, move } = this.shots.get(s.owner), low = look === 'wolf' || look === 'serpents';
      group.position.set(s.x, s.y, 0);
      move(s.t);
      if (s.t % 3 === 0) this.spawn(s.x - s.facing * 10, low ? 2 : s.y + (Math.random() - 0.5) * 34, 0, -s.facing * 0.5, low ? 0.6 : 0, 0, 18, 1.7, SPARK[look], low ? 0.03 : 0);
    }
  }

  draw() {
    this.particles.draw();
    const m = new THREE.Matrix4();
    this.list.forEach((p, i) => {
      const s = p.size * Math.min(1, (p.left / p.life) * 1.6);
      m.makeScale(s, s, s).setPosition(p.x, p.y, p.z);
      this.cubes.setMatrixAt(i, m);
      this.cubes.setColorAt(i, p.color);
    });
    this.cubes.count = this.list.length;
    this.cubes.instanceMatrix.needsUpdate = true;
    if (this.cubes.instanceColor) this.cubes.instanceColor.needsUpdate = true;
  }
}
