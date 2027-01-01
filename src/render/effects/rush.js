// Skarn's Cinder Rush: he burns while he runs, and leaves a trail of flames on the floor.
import { currentMove } from '../../sim/match.js';
import { solve } from '../poses.js';
import { onStage } from '../turning.js';
import { EMBER, FLASH } from './particles.js';
import { FIRE, FIRE_SETTINGS, Fluid } from './fluid.js';

/** How long the gas lasts after the last flame was fed, and a flame on the floor, in steps. */
const COOLING = 110, FLOOR_LIFE = 62;

export class Rush {
  constructor(scene, renderer, particles) {
    this.particles = particles;
    this.fluid = new Fluid(renderer, FIRE_SETTINGS, FIRE, [{ z: -11, order: 5, share: 0.95, seed: 3, veil: 0 }, { z: 15, order: 6, share: 0.6, seed: 41, veil: 0.85 }]);
    scene.add(this.fluid.group);
    this.floor = [];
    /** How strongly he burns, from 0 to 1. His glowing cracks and the light follow it. */
    this.heat = 0;
    this.glow = 0;
  }

  clear() {
    this.floor = [];
    this.heat = this.glow = this.fluid.asleep = 0;
    this.fluid.group.visible = false;
  }

  ember(x, y, push) {
    const r = () => Math.random() - 0.5;
    this.particles.add(EMBER, [x, y, r() * 44], [push + r() * 1.2, 0.5 + Math.random() * 1.5, r() * 0.6], { life: 28 + Math.random() * 55, size: 3 + Math.random() * 3.5, color: [1.6, 0.62, 0.1], cool: true, fall: -0.008, drag: 0.965, wander: 0.11, grow: 0.5 });
  }

  /** The flames that burst from a blow. */
  burst(x, y, dir) {
    for (let i = 0; i < 7; i++) {
      const a = -0.9 + i * 0.45, c = Math.cos(a) * dir, s = Math.sin(a);
      this.fluid.add([x, y], [x + c * 15, y + s * 15], [8, 3], 1.15, 0.2, c * 5.5, s * 5.5 + 1);
    }
    for (let i = 0; i < 26; i++) this.ember(x, y + (Math.random() - 0.5) * 20, dir * (0.5 + Math.random() * 4));
    this.particles.add(FLASH, [x, y, 18], [0, 0, 0], { life: 9, size: 120, color: [1, 0.42, 0.1], alpha: 0.5, rise: 0.01 });
  }

  /** One step. lamp is called with the place, the color and the strength of the light. */
  step(f, body, stop, lamp) {
    const mv = f.move === 'special' ? currentMove(f) : null, dt = stop ? 0.35 : 1, { fluid } = this;
    const end = mv ? mv.startup + mv.active : 0, running = mv && f.t >= mv.startup && f.t < end && !f.touched;
    const want = !mv ? 0 : f.t < mv.startup ? 0.15 + 0.85 * (f.t / mv.startup) : running ? 1 : 0;
    this.heat += (want - this.heat) * (want > this.heat ? 0.5 : 0.16) * dt;
    if (this.heat < 0.02) this.heat = 0;
    if (mv && f.t <= 1 && !this.started) fluid.aim(f.x + f.facing * 30);
    this.started = !!mv;

    const { heat } = this;
    if (heat > 0.1) {
      const j = solve(body.pose, f.id), at = (p, back = 0) => { const [x, y] = onStage(p, f, body); return [x - f.facing * back, Math.max(2, y)]; };
      const push = running ? f.facing * 2.9 : 0, hot = 0.35 + 0.8 * heat, grow = 0.55 + 0.45 * heat;
      const line = (a, b, back, width, h = 1) => fluid.add(at(a, back), at(b, back), [width].flat().map(w => w * grow), hot * h, 0, push, running ? 0.5 : 1.1);
      line(j.hip, j.chest, 8, [9, 8]);
      line(j.head, j.head, 5, 7, 0.95);
      for (const s of ['F', 'B']) {
        line(j['shoulder' + s], j['elbow' + s], 3, 4.5, 0.9);
        line(j['elbow' + s], j['hand' + s], 2, 4.5, 0.95);
        line(j['pelvis' + s], j['knee' + s], 4, 5.5, 0.9);
        line(j['knee' + s], j['ankle' + s], 3, 4.5, 1);
      }
    }
    if (heat > 0.25 && !stop) {
      for (let i = running ? 3 : 1; i > 0; i--) this.ember(f.x - f.facing * (4 + Math.random() * 22), f.y + 6 + Math.random() * 66, running ? f.facing * Math.random() * 2.2 : 0);
    }
    for (const s of this.floor) if (!stop && Math.random() < 0.035) this.ember(s.x, 4, 0);
    if (running && !stop && (!this.floor.length || Math.abs(this.floor.at(-1).x - f.x) > 10)) this.floor.push({ x: f.x - f.facing * 8, left: FLOOR_LIFE, size: 0.7 + Math.random() * 0.6 });
    for (const s of this.floor) {
      const k = Math.min(1, s.left / (FLOOR_LIFE * 0.7));
      fluid.add([s.x - 5, 1], [s.x + 5, 1], 5.5 * s.size * (0.4 + 0.6 * k), 0.95 * (0.35 + 0.65 * k), 0, 0, 0.9);
      s.left -= dt;
    }
    this.floor = this.floor.filter(s => s.left > 0);
    fluid.step(dt, COOLING);

    // The light flickers, and stays a moment with the flames he leaves behind.
    const burning = Math.max(heat, Math.min(0.5, this.floor.reduce((sum, s) => sum + s.left / FLOOR_LIFE, 0) / 16));
    this.glow += (burning - this.glow) * 0.2;
    const t = fluid.time, flicker = 0.82 + 0.18 * Math.sin(t * 0.9) * Math.sin(t * 0.37 + 1) + 0.12 * Math.sin(t * 1.7 + 2);
    if (heat > 0.2 || !this.floor.length) this.mid = f.x - f.facing * 22;
    else this.mid = this.floor.reduce((sum, s) => sum + s.x, 0) / this.floor.length;
    if (this.glow > 0.02) lamp(this.mid + 3 * Math.sin(t * 0.8), 20 + 26 * heat + 3 * Math.sin(t * 1.1), 34, 0xff6a1c, 1150 * this.glow * flicker);
  }
}
