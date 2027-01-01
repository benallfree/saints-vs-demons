// Fire, light, sparks, dust and the shots. It follows the steps of the match, so everything stands still with it.
import * as THREE from 'three';
import { ARMORED, withSword } from '../sfx/choose.js';
import { STAGE_W } from '../sim/match.js';
import { Ground } from './effects/ground.js';
import { CHIP, EMBER, FLASH, Particles, PUFF, SPARK } from './effects/particles.js';
import { Rush } from './effects/rush.js';
import { Saints } from './effects/saints.js';
import { Shots } from './effects/shots.js';

/** The light of a shot that appears or lands: its color on the screen, and as a lamp. */
const GLOWS = { tolliver: [[1, 0.6, 0.18], 0xffc050], teresa: [[0.5, 0.68, 1.1], 0xbcd2ff], patrick: [[0.15, 0.7, 0.22], 0x58ff7a] };
/** What a blow knocks off a fighter who wears no armor: dust from cloth, ash from the demon. Screen colors. */
const CLOTH = { dust: [0.74, 0.67, 0.57], fleck: [0.5, 0.42, 0.34] }, ASH = { dust: [0.34, 0.27, 0.25], fleck: [0.13, 0.08, 0.07] };
const any = (from, to) => from + Math.random() * (to - from);

export class Effects {
  constructor(scene, renderer) {
    this.scene = scene;
    this.particles = new Particles(scene);
    this.ground = new Ground(this.particles);
    this.rush = new Rush(scene, renderer, this.particles);
    this.saints = [0, 1].map(() => new Saints(scene, renderer, this.particles, this.ground));
    this.shots = [0, 1].map(() => new Shots(scene));
    // One lamp serves the fire, the blows and the light of the saints, because every lamp costs time on the whole stage. It fades
    // unless something feeds it.
    this.lamp = new THREE.PointLight(0xffffff, 0, 300, 1);
    scene.add(this.lamp);
    this.shine = (x, y, z, color, power) => {
      if (power < this.lamp.intensity) return;
      this.lamp.color.set(color);
      this.lamp.position.set(x, y, z);
      this.lamp.intensity = power;
    };
  }

  /** Begins a match or a round, and removes what is left of the one before. */
  start(m, stage) {
    this.embers = stage.embers;
    this.ground.set(stage.id);
    this.particles.list.length = 0;
    this.lamp.intensity = 0;
    this.rush.clear();
    this.shots.forEach(shots => shots.clear());
    this.saints.forEach((saint, i) => saint.start(m.fighters[i].id));
  }

  /**
   * Runs draw once with everything visible, so that the graphics card has all the shaders before the match. Afterwards the
   * next start() hides it all again.
   */
  warm(draw) {
    const parts = [this.rush.fluid.group, ...this.saints.flatMap(s => [s.mist.group, s.trail.mesh]), ...this.shots.flatMap(s => Object.values(s.looks).map(l => l.group))], shown = parts.map(p => p.visible);
    for (const fluid of [this.rush.fluid, ...this.saints.map(s => s.mist)]) {
      fluid.aim(0);
      fluid.add([0, 50], [0, 50], 1, 0, 0, 0, 0);
      fluid.step(1, 1);
      fluid.asleep = 0;
    }
    this.particles.add(PUFF, [0, 0, 0], [0, 0, 0]);
    this.particles.draw();
    for (const p of parts) p.visible = true;
    draw();
    parts.forEach((p, i) => { p.visible = shown[i]; });
    this.particles.list.pop();
  }

  /** Metal on metal: streaks that fly off, bounce and cool. dir is the way the blow went. */
  sparks(x, y, dir, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = any(-1.25, 1.25) + (Math.random() < 0.25 ? Math.PI : 0), s = speed * any(0.25, 1) ** 1.3;
      this.particles.add(SPARK, [x, y, any(8, 18)], [Math.cos(a) * s * dir, Math.sin(a) * s + any(0, 1.2), any(-0.5, 0.9) * s * 0.5], {
        life: any(10, 30), size: any(0.8, 1.5), long: any(1.6, 2.6), color: [1.5, 0.95, 0.42], cool: true, fall: 0.17, drag: 0.955, bounce: 0.45, rise: 0.01,
      });
    }
  }

  flash(x, y, size, color, alpha = 1, life = 7) {
    this.particles.add(FLASH, [x, y, 19], [0, 0, 0], { life, size, color, alpha, grow: 1.25, rise: 0.01 });
  }

  /** A blow on cloth or hide: dust that jumps off, and a few flecks. */
  puff(x, y, dir, { dust, fleck }, heavy) {
    for (let i = heavy ? 6 : 3; i > 0; i--) {
      this.particles.add(PUFF, [x + any(-4, 4), y + any(-6, 6), any(17, 24)], [dir * any(0.2, heavy ? 2.6 : 1.5), any(-0.5, 1), 0], {
        life: any(16, heavy ? 34 : 24), size: any(7, heavy ? 15 : 10), grow: 2.1, color: dust, alpha: heavy ? 0.5 : 0.4, drag: 0.88, spin: any(-0.02, 0.02), rise: 0.04,
      });
    }
    for (let i = heavy ? 16 : 7; i > 0; i--) {
      const a = any(-1.3, 1.3), s = any(1, heavy ? 5 : 3.4);
      this.particles.add(CHIP, [x, y + any(-4, 4), any(12, 20)], [Math.cos(a) * s * dir, Math.sin(a) * s + 0.8, any(-0.6, 0.6)], {
        life: any(14, 32), size: any(0.45, 1.2), long: any(0.8, 1.5), color: fleck.map(c => c * any(0.7, 1.4)), fall: 0.14, drag: 0.95, spin: any(-0.4, 0.4), rise: 0.01,
      });
    }
  }

  hit(e, m) {
    const victim = m.fighters[e.target], dir = -victim.facing, glow = e.move === 'special' && GLOWS[e.id], metal = ARMORED.has(victim.id);
    if (e.id === 'skarn' && e.move === 'special') {
      this.rush.burst(e.x, e.y, dir);
      if (metal) this.sparks(e.x, e.y, dir, 14, 7);
      return;
    }
    if (glow) this.glow(e, glow, 1, m);
    else this.flash(e.x, e.y, e.heavy ? 44 : 30, [0.9, 0.68, 0.42], e.heavy ? 0.24 : 0.17);
    if (!glow) this.shine(e.x, e.y, 42, 0xffd9a0, e.heavy ? 190 : 80);
    if (withSword(e.id, e.move) || metal) this.sparks(e.x, e.y, dir, e.heavy ? 30 : 13, e.heavy ? 8 : 5.5);
    this.puff(e.x, e.y, dir, victim.id === 'skarn' ? ASH : CLOTH, e.heavy);
  }

  block(e, m) {
    const victim = m.fighters[e.target], dir = -victim.facing, glow = e.move === 'special' && GLOWS[e.id], metal = ARMORED.has(victim.id) || withSword(e.id, e.move);
    if (glow) this.glow(e, glow, 0.6, m);
    if (e.id === 'skarn' && e.move === 'special') this.rush.burst(e.x, e.y, -dir);
    if (metal) {
      this.sparks(e.x, e.y, -dir, e.heavy ? 22 : 12, e.heavy ? 6.5 : 5);
      this.flash(e.x, e.y, 32, [1, 0.8, 0.5], 0.35, 5);
      this.shine(e.x, e.y, 42, 0xffe0b0, 110);
    } else this.puff(e.x, e.y, -dir, victim.id === 'skarn' ? ASH : CLOTH, false);
  }

  /** The light of a shot, when it leaves the hand or lands. */
  glow({ x, y, id }, [color, lamp], strong = 1, m) {
    this.flash(x, Math.max(8, y), 84 * strong, color, 0.6, 10);
    this.shine(x, Math.max(14, y), 40, lamp, 140 * strong);
    const owner = m.fighters.findIndex(f => f.id === id);
    this.saints[owner]?.burst(x, Math.max(8, y), strong);
  }

  event(e, m) {
    if (e.type === 'hit') this.hit(e, m);
    else if (e.type === 'block') this.block(e, m);
    else if (e.type === 'thud') {
      this.ground.dust(e.x, { count: 13, wide: 32, strong: 1.7, size: 1.35 });
      this.ground.bits(e.x, 12, { wide: 26 });
    } else if (e.type === 'land') {
      this.ground.dust(e.x, { count: 7, wide: 12, strong: 1.3 });
      this.ground.bits(e.x, 4, { wide: 10, strong: 0.7 });
    } else if (e.type === 'jump') this.ground.dust(e.x, { count: 4, wide: 9, strong: 0.9, size: 0.85 });
    else if (e.type === 'shot') {
      if (GLOWS[e.id]) this.glow(e, GLOWS[e.id], 0.5, m);
      else this.ground.dust(e.x, { count: 6, strong: 1.3 });
    }
  }

  /** One simulation step. bodies has the pose and the yaw of both fighters. */
  step(m, bodies) {
    const stop = m.stop > 0;
    this.lamp.intensity *= 0.8;
    if (this.lamp.intensity < 1) this.lamp.intensity = 0;
    m.fighters.forEach((f, i) => {
      if (f.id === 'skarn') this.rush.step(f, bodies[i], stop, this.shine);
      else this.saints[i].step(f, bodies[i], m.shots.find(s => s.owner === i), stop, this.shine);
    });
    this.shots.forEach((shots, i) => shots.step(m.shots.find(s => s.owner === i)));
    // The lava throws embers into the air.
    if (this.embers && Math.random() < 0.3) {
      this.particles.add(EMBER, [STAGE_W / 2 + any(110, 370), 2, any(-140, -70)], [any(-0.25, 0.25), any(0.7, 1.5), 0.1], { life: any(90, 160), size: any(3, 6), color: [1.5, 0.5, 0.08], cool: true, wander: 0.05, drag: 0.995, grow: 0.5 });
    }
    this.particles.step(stop ? 0.5 : 1);
  }

  draw() {
    this.particles.draw();
  }
}
