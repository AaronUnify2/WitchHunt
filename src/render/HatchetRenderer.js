// Every hatchet in the world (Dec 25; combat/Hatchets.js): one instanced mesh for the ones to be found, in the air and
// lying about; and a glint off the steel now and then, so one can be found again in the dark. No lights.

import * as THREE from 'three';
import { hatchetGeometry, HATCHET } from './hatchetModel.js';

export class HatchetRenderer {
  constructor(cfg) {
    this.cfg = cfg;
  }

  init(scene, most) {
    const look = this.cfg.look;
    this.geometry = hatchetGeometry({ look: look.world });
    this.material = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: look.faint });
    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, most);
    // The glint: a thin four-pointed star, turned to him.
    const star = new THREE.BufferGeometry();
    const at = [];
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const l = i % 2 ? 1 : 0.55;
      at.push(Math.cos(a) * l, Math.sin(a) * l, 0, Math.cos(a + 1.571) * 0.07, Math.sin(a + 1.571) * 0.07, 0, Math.cos(a - 1.571) * 0.07, Math.sin(a - 1.571) * 0.07, 0);
    }
    star.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    this.starGeometry = star;
    this.starMaterial = new THREE.MeshBasicMaterial({ color: look.glint, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.stars = new THREE.InstancedMesh(star, this.starMaterial, most);
    for (const m of [this.mesh, this.stars]) {
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      m.count = 0;
      scene.add(m);
    }
    this.m = new THREE.Matrix4();
    this.one = new THREE.Vector3(1, 1, 1);
    this.size = new THREE.Vector3();
    this.at = new THREE.Vector3();
    this.eye = new THREE.Vector3();
    this.look = new THREE.Quaternion();
    this.time = 0;
  }

  // list: [{ pos, quat, state }].
  update(dt, list, camera) {
    const c = this.cfg;
    this.time += dt;
    camera.getWorldPosition(this.eye);
    camera.getWorldQuaternion(this.look);
    let n = 0;
    let s = 0;
    for (const h of list) {
      const d = this.eye.distanceTo(h.pos);
      if (d > c.look.range) continue;
      this.mesh.setMatrixAt(n++, this.m.compose(h.pos, h.quat, this.one));
      if (h.state === 'flying' || d < 1.2) continue;
      const wave = Math.sin(this.time * c.look.glintRate + h.pos.x * 1.7 + h.pos.z);
      const k = Math.max(0, wave) ** 14;
      if (k < 0.02) continue;
      this.at.set(0.012, HATCHET.edge.y + 0.02, HATCHET.edge.z + 0.03).applyQuaternion(h.quat).add(h.pos);
      this.at.addScaledVector(this.size.subVectors(this.eye, this.at).normalize(), 0.05);
      this.stars.setMatrixAt(s++, this.m.compose(this.at, this.look, this.size.setScalar(k * (0.05 + d * 0.008))));
    }
    this.mesh.count = n;
    this.stars.count = s;
    if (n) this.mesh.instanceMatrix.needsUpdate = true;
    if (s) this.stars.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    for (const m of [this.mesh, this.stars]) m.removeFromParent();
    for (const x of [this.geometry, this.material, this.starGeometry, this.starMaterial]) x.dispose();
  }
}
