// The place where the fight happens. Each place is a file in stages/; x 0 of the stage is x 0 of the scene.
import * as THREE from 'three';
import { build as abbey } from './stages/abbey.js';
import { build as battlefield } from './stages/battlefield.js';
import { build as calcutta } from './stages/calcutta.js';
import { build as chapel } from './stages/chapel.js';
import { build as forest } from './stages/forest.js';
import { build as heaven } from './stages/heaven.js';
import { build as ireland } from './stages/ireland.js';
import { Kit } from './stages/kit.js';

/** Every stage, with the seed that fixes its random details. */
const STAGES = { abbey: [abbey, 77], calcutta: [calcutta, 31], battlefield: [battlefield, 52], heaven: [heaven, 5], chapel: [chapel, 18], ireland: [ireland, 63], forest: [forest, 41] };
export const STAGE_IDS = Object.keys(STAGES);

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

export class Stage {
  constructor(scene) {
    this.scene = scene;
    this.show('abbey');
  }

  /** Switches to another stage. An unknown id shows the abbey. The stage it replaces is freed and built again when needed. */
  show(id) {
    if (!Object.hasOwn(STAGES, id)) id = 'abbey';
    if (id === this.id) return;
    const { scene } = this, [build, seed] = STAGES[id], kit = new Kit(scene, seed);
    build(kit);
    // A stage without its own reflections uses the ones the view made.
    if (this.kit && !this.kit.environment) this.plain = [scene.environment, scene.environmentIntensity];
    this.kit?.dispose();
    this.kit = kit;
    this.id = id;
    /** True if the lava throws embers into the air here. */
    this.embers = !!kit.embers;
    scene.background = null;
    scene.fog = null;
    if (kit.environment) {
      scene.environment = kit.environment;
      scene.environmentIntensity = kit.environmentIntensity;
    } else if (this.plain) [scene.environment, scene.environmentIntensity] = this.plain;
    scene.add(kit.group);
  }

  /** time in seconds, focus is the stage x the camera follows. */
  update(time, focus) {
    this.kit.update(time, focus);
  }
}
