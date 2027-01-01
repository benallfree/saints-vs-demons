// Sparks, dust, fire, embers and the Toll rings.
import * as THREE from 'three';
import { STAGE_W } from '../sim/match.js';
import { glowSprite } from './stage.js';

const MAX = 420;

export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.list = [];
    this.cubes = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial({ fog: false }), MAX);
    this.cubes.frustumCulled = false;
    this.cubes.count = 0;
    scene.add(this.cubes);
    this.flare = new THREE.PointLight(0xffffff, 0, 260, 1);
    scene.add(this.flare);
    this.bursts = [];
    this.rings = new Map();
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
    if (e.type === 'hit') {
      this.spray(e.x, e.y, e.heavy ? 30 : 14, e.heavy ? 6.5 : 4.5, [0xffffff, 0xffe27a, 0xff9a2e, 0xff4d20], { size: e.heavy ? 3 : 2.2 });
      this.burst(e.x, e.y, 0xffc060, e.heavy ? 95 : 55, e.heavy ? 320 : 150);
    } else if (e.type === 'block') {
      this.spray(e.x, e.y, 10, 3.6, [0xffffff, 0x8fc7ff, 0x4c86ff], { size: 1.8, life: 14 });
      this.burst(e.x, e.y, 0x7fb4ff, 46, 110);
    } else if (e.type === 'thud') this.dust(e.x, 18, 2.6);
    else if (e.type === 'land' || e.type === 'jump') this.dust(e.x, 7, 1.5);
    else if (e.type === 'shot') this.burst(e.x, e.y, 0xffd060, 80, 200);
  }

  dust(x, count, speed) {
    for (let i = 0; i < count; i++) {
      const s = (Math.random() - 0.5) * 2 * speed;
      this.spawn(x + s * 4, 2, Math.random() * 24 - 6, s, 0.3 + Math.random() * 0.9, Math.random() - 0.3, 20 + Math.random() * 12, 2.2, 0x77728a, 0.03);
    }
  }

  /** One simulation step. */
  step(m) {
    for (const f of m.fighters) {
      if (f.id === 'skarn' && f.move === 'special' && f.state === 'attack' && !m.stop) {
        for (let i = 0; i < 4; i++) {
          this.spawn(f.x - f.facing * (4 + Math.random() * 14), 14 + Math.random() * 56, Math.random() * 20 - 8, -f.facing * (1 + Math.random() * 2), Math.random() * 1.6, 0, 14 + Math.random() * 10, 1.8 + Math.random() * 2, [0xffe27a, 0xff8a1e, 0xe03a10][i % 3], -0.05);
        }
      }
    }
    if (Math.random() < 0.35) {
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
    for (const [owner, group] of this.rings) {
      if (shots.some(s => s.owner === owner)) continue;
      this.scene.remove(group);
      this.rings.delete(owner);
    }
    for (const s of shots) {
      let g = this.rings.get(s.owner);
      if (!g) {
        g = new THREE.Group();
        for (let i = 0; i < 3; i++) {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(18 - i * 4, 1.6 - i * 0.3, 6, 24), new THREE.MeshBasicMaterial({ color: [0xfff3c0, 0xffcf5a, 0xe79a30][i], fog: false }));
          ring.rotation.y = Math.PI / 2 - 0.5 * s.facing;
          g.add(ring);
        }
        g.add(glowSprite(0xffc84a, 78, 0.6));
        this.scene.add(g);
        this.rings.set(s.owner, g);
      }
      g.position.set(s.x, s.y, 0);
      g.children.forEach((ring, i) => {
        if (i > 2) return;
        ring.position.x = -s.facing * i * 8;
        ring.scale.setScalar(1 + 0.14 * Math.sin(s.t * 0.5 - i * 1.3));
      });
      if (s.t % 3 === 0) this.spawn(s.x - s.facing * 10, s.y + (Math.random() - 0.5) * 34, 0, -s.facing * 0.5, 0, 0, 18, 1.7, 0xffdf80, 0);
    }
  }

  draw() {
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
