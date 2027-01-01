// What the saints' special moves leave in the air and on the floor.
import { currentMove } from '../../sim/match.js';
import { SIZE, solve, solveHands } from '../poses.js';
import { onStage } from '../turning.js';
import { Fluid, MIST, MIST_SETTINGS } from './fluid.js';
import { BEAM, EMBER, FEATHER, GLINT } from './particles.js';
import { Trail } from './trail.js';

/** The mist of each saint: its color, how much it shines, and how much it hides. Joan and Francis have none. */
const LIGHTS = { bernard: [[1, 0.56, 0.14], 0.8, 0.12], teresa: [[0.5, 0.68, 1], 0.5, 0.4], michael: [[1, 0.7, 0.26], 0.3, 0.5], pio: [[1, 0.8, 0.52], 0.15, 0.42], patrick: [[0.2, 0.62, 0.2], 0.45, 0.35] };
const LASTING = 90;
const any = (from, to) => from + Math.random() * (to - from);

export class Saints {
  constructor(scene, renderer, particles, ground) {
    Object.assign(this, { particles, ground });
    const tint = { x: 1, y: 1, z: 1 };
    this.layers = [{ z: -12, order: 5, share: 1, seed: 11, veil: 0.3, gleam: 1, tint }, { z: 17, order: 6, share: 0.55, seed: 53, veil: 0.3, gleam: 1, tint }];
    this.mist = new Fluid(renderer, MIST_SETTINGS, MIST, this.layers);
    this.trail = new Trail(scene, [1, 0.62, 0.2]);
    this.tint = tint;
    scene.add(this.mist.group);
  }

  start(id) {
    const [color, gleam, veil] = LIGHTS[id] ?? LIGHTS.michael;
    [this.tint.x, this.tint.y, this.tint.z] = color;
    for (const { material: { uniforms } } of this.mist.group.children) {
      uniforms.veil.value = veil;
      uniforms.gleam.value = gleam;
    }
    this.mist.asleep = 0;
    this.mist.group.visible = false;
    this.trail.clear();
  }

  /** Keeps x inside the part that is simulated. */
  around(x) {
    if (!this.mist.awake || Math.abs(x - this.mist.left - 200) > 105) this.mist.aim(x);
  }

  /** Mist that bursts from a point to all sides. */
  burst(x, y, strong = 1) {
    this.around(x);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      this.mist.add([x + c * 4, y + s * 4], [x + c * 13, Math.max(2, y + s * 13)], [7, 3], 0, 1.3 * strong, c * 3.4 * strong, s * 3.4 * strong);
    }
  }

  /** Mist from the whole body. */
  body(f, own, thick, width, push = [0, 0]) {
    this.around(f.x);
    const j = solve(own.pose, f.id), at = p => { const [x, y] = onStage(p, f, own); return [x, Math.max(2, y)]; };
    const line = (a, b, w) => this.mist.add(at(j[a]), at(j[b]), w * width, 0, thick, ...push);
    line('hip', 'chest', 10);
    line('head', 'head', 8);
    for (const s of ['F', 'B']) {
      line('shoulder' + s, 'elbow' + s, 5);
      line('elbow' + s, 'hand' + s, 5);
      line('pelvis' + s, 'knee' + s, 7);
      line('knee' + s, 'ankle' + s, 6);
    }
  }

  /** Both ends of the blade. */
  blade(f, { pose, yaw }) {
    const { grip, way } = solveHands(pose, solve(pose, f.id), f.id).B, size = SIZE[f.id];
    return [6, 42].map(d => onStage(grip.map((v, i) => v + way[i] * d * size), f, { yaw }));
  }

  /** The hand and the point of the banner's pole. */
  banner(f, { pose, yaw }) {
    const { grip, way } = solveHands(pose, solve(pose, f.id), f.id).F, size = SIZE[f.id];
    return [0, 47].map(d => onStage(grip.map((v, i) => v + way[i] * d * size), f, { yaw }));
  }

  step(f, body, shot, stop, lamp) {
    const mv = f.move === 'special' ? currentMove(f) : null, running = mv && f.t >= mv.startup && f.t < mv.startup + mv.active && !f.touched;
    if (!stop) {
      if (mv) this[f.id]?.(f, body, mv, running, lamp);
      if (shot) this.flying(shot, lamp);
    }
    if (!stop || f.id !== 'michael') this.trail.step(f.id === 'michael' && mv && f.t > mv.startup - 6 && f.t < mv.startup + mv.active + 4 ? this.blade(f, body) : null);
    this.mist.step(stop ? 0.4 : 1, LASTING);
  }

  joan(f, body, mv, running, lamp) {
    const [from, to] = this.banner(f, body), part = f.t - mv.startup;
    if (part > -8 && part < mv.active + 4) {
      // A glint runs along the banner's pole, and its point catches the light.
      const k = ((part + 8) % 14) / 14, mid = from.map((v, i) => v + (to[i] - v) * k), half = from.map((v, i) => (v + to[i]) / 2);
      this.particles.add(GLINT, [mid[0], mid[1], mid[2] + 3], [0, 0, 0], { life: 1.5, size: 15 * Math.sin(k * Math.PI) + 2, color: [1, 1.05, 1.2], rise: 0.001 });
      this.particles.add(BEAM, [half[0], half[1], half[2] + 2], [0, 0, 0], { life: 1.5, size: 2.6, long: 45, axis: to.map((v, i) => v - from[i]), color: [0.3, 0.36, 0.5], alpha: 0.6, rise: 0.001 });
      lamp(mid[0], mid[1], 30, 0xdfe8ff, 50);
    }
    if (!running) return;
    const j = solve(body.pose, f.id);
    for (const s of ['F', 'B']) {
      const foot = j['ankle' + s];
      if (foot[1] > 5.5) continue;
      const x = onStage(foot, f, body)[0] - f.facing * 4;
      this.ground.dust(x, { count: 2, wide: 5, push: -f.facing * 1.1, strong: 1.7, size: 1.35 });
      this.ground.bits(x, 5, { push: -f.facing * 2, strong: 1.15, wide: 3 });
    }
  }

  michael(f, body, mv, running, lamp) {
    const flying = f.t >= mv.startup && f.y > 0 && f.vy > -2;
    if (f.t > mv.startup - 5 && (flying || f.t <= mv.startup)) {
      this.body(f, body, flying ? 0.62 : 0.4, 0.85, [f.facing * 0.8, flying ? 0.6 : 0.3]);
      const [from, to] = this.blade(f, body);
      this.mist.add(from, to, [3, 4], 0, 0.9, f.facing * 1.5, 1.5);
      lamp(f.x + f.facing * 14, f.y + 70, 36, 0xffd488, 190);
      for (let i = 0; i < 2; i++) this.mote(f.x + any(-16, 16), f.y + any(5, 80), [1.3, 0.85, 0.3]);
    }
    if (f.t === mv.startup) this.ground.dust(f.x, { count: 8, wide: 14, strong: 1.8, size: 1.2 });
    if (flying && (f.t === mv.startup ? 8 : f.t % 3 === 0 ? 1 : 0)) for (let i = f.t === mv.startup ? 7 : 1; i > 0; i--) this.feather(f);
  }

  feather(f) {
    this.particles.add(FEATHER, [f.x - f.facing * any(4, 34), f.y + any(38, 92), any(-22, 26)], [-f.facing * any(-0.3, 1.8), any(-0.6, 1.4), any(-0.4, 0.4)], {
      life: any(80, 130), size: any(6, 10), long: 1.7, color: [0.97, 0.95, 0.9], fall: 0.022, drag: 0.955, wander: 0.07, spin: any(0.02, 0.07) * (Math.random() < 0.5 ? -1 : 1), rise: 0.03,
    });
  }

  /** A speck of light that floats and fades. */
  mote(x, y, color) {
    this.particles.add(EMBER, [x, y, any(-18, 24)], [any(-0.4, 0.4), any(-0.1, 0.5), 0], { life: any(24, 50), size: any(2, 4.5), color, drag: 0.96, wander: 0.05, grow: 0.5, alpha: 0.8 });
  }

  pio(f, body, mv, running, lamp) {
    const [gone] = mv.hidden, going = f.t >= gone - 4 && f.t < gone + 2, coming = f.t >= mv.teleport && f.t < mv.hidden[1] + 2;
    if (!going && !coming) return;
    const x = f.x;
    this.body(f, body, going ? 0.62 : 0.55, 1.1, [0, going ? 0.9 : 0.2]);
    lamp(x, 55, 36, 0xffdca0, 230);
    for (let i = 0; i < 4; i++) this.mote(x + any(-16, 16), any(4, 88), [1.2, 0.85, 0.45]);
  }

  flying(s, lamp) {
    const look = s.spec.look ?? 'toll', back = -s.facing;
    if (look === 'wolf') {
      if (s.t % 2 === 0) this.ground.dust(s.x + back * any(2, 20), { count: 1, push: back * 0.6, strong: 1.2, size: 1.05 });
      if (s.t % 2 === 0) this.ground.bits(s.x + back * any(0, 20), 3, { push: back * 1.3, strong: 0.95 });
      return;
    }
    this.around(s.x);
    if (look === 'serpents') {
      this.mist.add([s.x + back * 36, 2], [s.x + s.facing * 8, 3], [3, 6], 0, 0.2, s.facing * 2, 0.3);
      if (s.t % 4 === 0) this.ground.dust(s.x, { count: 1, push: back * 0.3, strong: 0.8, size: 0.8 });
      if (s.t % 3 === 0) this.ground.bits(s.x + s.facing * 6, 2, { strong: 0.6 });
      lamp(s.x, 14, 26, 0x7dff90, 30);
    } else if (look === 'mercy') {
      this.mist.add([s.x + back * 20, s.y], [s.x + back * 10, s.y], [5, 9], 0, 0.3, s.facing * 1.1, 0.2);
      if (s.t % 2 === 0) this.mote(s.x + back * any(0, 20), s.y + any(-20, 20), [0.5, 0.7, 1.3]);
      lamp(s.x, s.y, 34, 0xbcd2ff, 75);
    } else {
      for (const q of [-1, 1]) this.mist.add([s.x + back * 6, s.y + q * 17], [s.x + back * 2, s.y + q * 18], 4, 0, 0.5, s.facing * 1.6, 0);
      if (s.t % 2 === 0) this.mote(s.x + back * any(4, 20), s.y + any(-20, 20), [1.3, 0.75, 0.2]);
      lamp(s.x, s.y, 30, 0xffc050, 80);
    }
  }
}
