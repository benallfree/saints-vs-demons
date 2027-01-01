// All eight portraits use the existing models and the game's single WebGL context.
// Static portraits are cached in 2D canvases. Only fictional/angelic turntables redraw.
import * as THREE from 'three';
import { PROFILES } from '../selection.js';
import { createMatch } from '../sim/match.js';
import { targetPose } from './poses.js';

export class SelectionPreviews {
  constructor(view) {
    this.view = view;
    this.active = false;
    this.generation = 0;
    this.entries = [];
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)');
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x151523);
    this.scene.environment = view.scene.environment;
    this.scene.environmentIntensity = 0.65;
    this.camera = new THREE.OrthographicCamera(-80, 80, 130, -10, 1, 1000);
    const key = new THREE.DirectionalLight(0xffe2b2, 2.3);
    key.position.set(90, 180, 160);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -130, right: 130, top: 160, bottom: -100, near: 1, far: 600 });
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.04;
    const rim = new THREE.DirectionalLight(0xa5baff, 1.7);
    rim.position.set(-90, 80, -100);
    this.scene.add(key, new THREE.HemisphereLight(0xc4d4ff, 0x33243b, 1.2), rim);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), new THREE.ShadowMaterial({ opacity: 0.3 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);
  }

  async open(root, ids) {
    const generation = ++this.generation;
    this.active = true;
    this.entries = [];
    await this.view.load(ids);
    if (!this.active || this.generation !== generation) return;
    this.entries = ids.map(id => {
      const model = this.view.models[id];
      const f = createMatch({ saint: id }).fighters[0];
      // Freeze pose, cloth, gaze and all other time-dependent details at one existing frame.
      model.place(targetPose(f, 0), { x: 0, y: 0, yaw: 0.8, time: 0 });
      model.flash(0);
      model.group.visible = true;
      model.group.updateMatrixWorld(true);
      model.group.traverse(o => { if (o.isSkinnedMesh) { o.skeleton.update(); o.computeBoundingBox(); } });
      const box = new THREE.Box3().setFromObject(model.group);
      const size = box.getSize(new THREE.Vector3());
      // Allow room for wings, staff, banner, halo and tail at every turntable angle.
      const radius = Math.max(...[box.min.x, box.max.x, box.min.z, box.max.z].map(Math.abs));
      const canvas = root.querySelector(`[data-preview="${id}"]`);
      return { id, model, canvas, context: canvas.getContext('2d'), height: size.y, center: (box.max.y + box.min.y) / 2, radius, dirty: true, angle: -0.8 };
    });
    root.querySelector('.preview-status').textContent = 'All eight fighters ready';
  }

  close() {
    this.active = false;
    this.generation++;
    this.entries = [];
  }

  invalidate() { for (const entry of this.entries) entry.dirty = true; }

  render(now) {
    const renderer = this.view.renderer, source = renderer.domElement;
    // Copy only each small viewport, not a second full-screen scene or eight WebGL contexts.
    const ratio = renderer.getPixelRatio(), viewport = new THREE.Vector4();
    renderer.getViewport(viewport);
    renderer.setScissorTest(true);
    for (const e of this.entries) {
      const turning = PROFILES[e.id].rotate && !this.reduced.matches;
      if (!e.dirty && !turning) continue;
      const rect = e.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) continue;
      const w = Math.round(rect.width * ratio), h = Math.round(rect.height * ratio);
      e.canvas.width = w; e.canvas.height = h;
      const parent = e.model.group.parent;
      this.scene.add(e.model.group);
      // 12 degrees per second; no skeletal or pose animation is added.
      e.angle = turning ? -0.8 - now * Math.PI / 15000 : -0.8;
      e.model.group.rotation.y = e.angle;
      const half = Math.max(e.height * 0.59, e.radius * 1.12 / (w / h));
      Object.assign(this.camera, { left: -half * w / h, right: half * w / h, top: half, bottom: -half });
      this.camera.position.set(0, e.center + 10, 300);
      this.camera.lookAt(0, e.center, 0);
      this.camera.updateProjectionMatrix();
      renderer.setViewport(0, 0, w / ratio, h / ratio);
      renderer.setScissor(0, 0, w / ratio, h / ratio);
      renderer.render(this.scene, this.camera);
      e.context.drawImage(source, 0, source.height - h, w, h, 0, 0, w, h);
      this.scene.remove(e.model.group);
      parent?.add(e.model.group);
      e.dirty = false;
    }
    renderer.setScissorTest(false);
    renderer.setViewport(viewport);
  }
}
