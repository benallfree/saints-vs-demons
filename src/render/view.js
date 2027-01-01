// Draws a match. step() follows each simulation step, render() draws a picture.
import * as THREE from 'three';
import { currentMove, hitBox, hurtBoxes, shotBox, STAGE_W } from '../sim/match.js';
import { Effects } from './effects.js';
import { loadModel } from './models.js';
import { Stage } from './stage.js';
import { Follower, isHidden, turnOn, yawAt } from './turning.js';

const FOV = 30;
/** How many steps the wolf takes to turn around. */
const WOLF_TURN = 8;

export class View {
  constructor(canvas) {
    // Explicit software-renderer test tier; normal/default play retains full quality.
    this.low = new URLSearchParams(location.search).get('quality') === 'low';
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !this.low });
    this.renderer.shadowMap.enabled = !this.low;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 10, 2400);
    this.stage = new Stage(this.scene);
    this.effects = new Effects(this.scene, this.renderer);
    this.models = {};
    this.boxes = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0.45, depthTest: false, fog: false, side: THREE.DoubleSide, toneMapped: false,
    }));
    this.boxes.renderOrder = 10;
    this.boxes.frustumCulled = false;
    this.boxes.visible = false;
    this.scene.add(this.boxes);
    this.reflections();
    this.time = 0;
    this.shake = 0;
    this.focus = { x: STAGE_W / 2, y: 58, width: 300, swing: 0 };
    this.orbit = 0;
    this.orbitSide = 1;
    /** The side to show close up while a player chooses a fighter, or null. */
    this.closeUp = null;
  }

  /** Loads the fighters that aren't loaded yet. A match can start once its fighters are loaded. */
  async load(ids) {
    const wanted = ids.includes('francis') ? [...ids, 'wolf'] : ids;
    this.loading ??= {};
    await Promise.all(wanted.map(id => (this.loading[id] ??= loadModel(id).then(model => { this.models[id] = model; }, e => {
      delete this.loading[id];
      throw e;
    }))));
  }

  /** A small surrounding of soft lights, so that metal and wet surfaces have something to reflect. */
  reflections() {
    const room = new THREE.Scene(), panel = (color, power, w, h, x, y, z) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      room.add(m);
    };
    room.background = new THREE.Color(0x14162c);
    panel(0xaebcff, 5, 8, 5, -3, 9, 5);
    panel(0xffb066, 6, 3, 5, -9, 1, 1);
    panel(0xff5a20, 6, 4, 4, 9, 0, 1);
    panel(0x8f9dff, 2.5, 10, 4, 0, 4, -9);
    panel(0x3a3448, 1, 20, 20, 0, -6, 0);
    const maker = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = maker.fromScene(room, 0.03).texture;
    this.scene.environmentIntensity = 0.5;
    maker.dispose();
  }

  start(m) {
    for (const { group } of Object.values(this.models)) this.scene.remove(group);
    this.fighters = m.fighters.map(f => {
      const model = this.models[f.id];
      this.scene.add(model.group);
      return { model, body: new Follower(f), flash: 0 };
    });
    this.round = m.round;
    this.orbit = 0;
    this.effects.start(m, this.stage);
    const friend = m.fighters.findIndex(f => f.id === 'francis');
    this.wolf = friend < 0 ? null : { owner: friend, x: m.fighters[friend].x - m.fighters[friend].facing * 50, z: -30, turn: m.fighters[friend].facing < 0 ? 1 : 0, speed: 0 };
    if (this.wolf) this.scene.add(this.models.wolf.group);
    this.warm(m);
  }

  /**
   * The first picture on a stage builds its shaders, which takes a while. This draws one behind the loading screen, with the
   * effects, so that the first special move doesn't stutter. Only one pixel of it reaches the page.
   */
  warm(m) {
    const key = [this.stage.id, ...m.fighters.map(f => f.id)].join();
    if (key === this.warmed) return;
    this.warmed = key;
    this.renderer.setScissor(0, 0, 1, 1);
    this.renderer.setScissorTest(true);
    this.effects.warm(() => this.render(m));
    this.renderer.setScissorTest(false);
  }

  /** The wolf waits behind Francis, runs when he is sent, and comes back. */
  moveWolf(m) {
    const w = this.wolf, f = m.fighters[w.owner], shot = m.shots.find(s => s.owner === w.owner);
    if (shot) {
      Object.assign(w, { x: shot.x + shot.facing * 8, turn: turnOn(w.turn, shot.facing, WOLF_TURN), speed: shot.spec.speed });
      w.z += (2 - w.z) * 0.25;
      return;
    }
    const gap = f.x - f.facing * 50 - w.x, near = Math.abs(gap) < 7;
    const step = near ? gap * 0.06 : Math.sign(gap) * Math.min(5, 1 + Math.abs(gap) * 0.06);
    w.x += step;
    w.z += (-30 - w.z) * 0.1;
    w.speed += ((near ? 0 : Math.abs(step) + 1.5) - w.speed) * 0.2;
    w.turn = turnOn(w.turn, near ? f.facing : Math.sign(gap), WOLF_TURN);
  }

  step(m) {
    this.time++;
    if (m.round !== this.round) this.start(m);
    for (const e of m.events) {
      this.effects.event(e, m);
      if (e.type === 'hit') {
        this.fighters[e.target].flash = 1;
        this.shake = Math.max(this.shake, e.heavy ? 5 : 2);
      }
      if (e.type === 'thud') this.shake = Math.max(this.shake, 4);
      if (e.type === 'ko') this.shake = 9;
    }
    this.shake *= 0.86;
    if (!m.stop) {
      this.fighters.forEach((v, i) => v.body.step(m.fighters[i], this.time));
    }
    for (const v of this.fighters) v.flash = Math.max(0, v.flash - 0.22);
    if (this.wolf && !m.stop) this.moveWolf(m);
    this.effects.step(m, this.fighters.map(v => v.body));
    this.follow(m);
  }

  follow(m) {
    const [a, b] = m.fighters, to = this.focus;
    const celebrating = (m.phase === 'roundEnd' && m.phaseT > 75 || m.phase === 'matchEnd') && m.roundWinner !== 'draw' && m.roundWinner !== null;
    let x = (a.x + b.x) / 2, y = 62, width = Math.max(275, Math.abs(a.x - b.x) + 118), rate = 0.12;
    // A jump moves the camera back and up, so the fighter's head stays in the picture.
    const top = Math.max(a.y, b.y) + 122, height = width / this.camera.aspect;
    if (top > y + height / 2) {
      width = Math.max(width, (top + 10) * this.camera.aspect);
      y = Math.max(y, top - width / this.camera.aspect / 2);
    }
    if (celebrating) {
      x = m.fighters[m.roundWinner].x;
      width = 190;
      y = 56;
      rate = 0.04;
      // Circle toward the winner's chest.
      this.orbitSide = m.fighters[m.roundWinner].facing;
      this.orbit = Math.min(1, this.orbit + 0.008);
    } else this.orbit *= 0.9;
    if (this.closeUp !== null) {
      x = m.fighters[this.closeUp].x + (this.closeUp ? -14 : 14);
      width = 250;
      y = 50;
    }
    if (m.phase === 'intro' && m.phaseT < 60) width = Math.max(width, 400 - m.phaseT * 2);
    to.x += (x - to.x) * rate;
    to.y += (y - to.y) * rate;
    to.width += (width - to.width) * rate;
    // The camera turns a little toward the middle of the stage as the fight moves sideways.
    const swing = -((to.x - STAGE_W / 2) / (STAGE_W / 2)) * 0.34 + Math.sin(this.time * 0.004) * 0.05 + this.orbit * 0.75 * this.orbitSide;
    to.swing += (swing - to.swing) * 0.06;
  }

  drawBoxes(m) {
    const points = [], colors = [];
    const box = ({ x, y, w, h }, color) => {
      const c = new THREE.Color(color);
      for (const [dx, dy] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
        points.push(x + dx * w, y + dy * h, 0);
        colors.push(c.r, c.g, c.b);
      }
    };
    for (const f of m.fighters) {
      for (const h of hurtBoxes(f)) box(h, 0x40ff80);
      const hit = hitBox(f);
      if (hit) box(hit, 0xff3030);
    }
    for (const s of m.shots) box(shotBox(s), 0xff3030);
    this.boxes.geometry.dispose();
    this.boxes.geometry = new THREE.BufferGeometry();
    this.boxes.geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    this.boxes.geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  }

  resize(width, height) {
    this.renderer.setPixelRatio(this.low ? 0.5 : Math.min(2, devicePixelRatio));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  render(m) {
    this.fighters.forEach((v, i) => {
      const f = m.fighters[i];
      const struck = m.stop > 0 && f.state !== 'attack' && v.flash > 0;
      // A fighter who vanishes turns to light first, and comes back out of it.
      const hidden = currentMove(f)?.hidden, light = hidden ? Math.max(0, 1 - Math.abs(f.t - hidden[f.t < hidden[1] ? 0 : 1]) / 5) : 0;
      v.model.place(v.body.pose, { x: f.x, y: f.y, yaw: v.body.yaw, time: this.time, shake: struck ? (this.time % 2 ? 2 : -2) : 0 });
      v.model.flash(Math.max(v.flash * 0.4, light * 0.16));
      if (f.id === 'skarn') v.model.heat(this.effects.rush.heat);
      v.model.group.visible = !isHidden(f) && (this.closeUp === null || this.closeUp === i);
    });
    if (this.wolf) this.models.wolf.place({ ...this.wolf, yaw: yawAt(this.wolf.turn), y: 0, time: this.time });
    this.effects.draw();
    this.stage.update(this.time / 60, this.focus.x);
    if (this.boxes.visible) this.drawBoxes(m);

    const { x, y, width, swing } = this.focus;
    const distance = width / (2 * Math.tan((FOV * Math.PI) / 360) * this.camera.aspect);
    const jitter = () => (Math.random() - 0.5) * this.shake;
    this.camera.position.set(x + Math.sin(swing) * distance + jitter(), y + 16 + distance * 0.06 + jitter(), Math.cos(swing) * distance);
    this.camera.lookAt(x + jitter() * 0.3, y, 0);
    this.renderer.render(this.scene, this.camera);
  }
}
