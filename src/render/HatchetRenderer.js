// Every hatchet in the world (Dec 25; combat/Hatchets.js): one instanced mesh for the ones to be found, in the air and
// lying about; and a glint now and then, so one can be found again. The glint's off the reflective tape on the end of its
// handle, which sticks out however it lands: in the torch's beam it shines back, near or far (Dec 25, Aaron: "make them
// catch the torchlight a little better"). No lights.

import * as THREE from 'three';
import { hatchetGeometry, HATCHET } from './hatchetModel.js';

const between = (a, b, v) => Math.max(0, Math.min(1, (v - a) / (b - a)));

// How much of the torch is on something d metres off, `off` radians from the middle of the beam (0..1; config look.torch).
export function inBeam(d, off, t) {
  const DEG = Math.PI / 180;
  return (1 - between(t.inner * DEG, t.outer * DEG, off)) * (1 - between(t.reach * 0.6, t.reach, d));
}

export class HatchetRenderer {
  constructor(cfg) {
    this.cfg = cfg;
  }

  init(scene, most) {
    const look = this.cfg.look;
    this.geometry = hatchetGeometry({ look: look.world });
    this.material = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: look.faint });
    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, most);
    // The glint: a four-pointed star, turned to him.
    const star = new THREE.BufferGeometry();
    const at = [];
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const l = i % 2 ? 1 : 0.55;
      at.push(Math.cos(a) * l, Math.sin(a) * l, 0, Math.cos(a + 0.785) * 0.2, Math.sin(a + 0.785) * 0.2, 0, Math.cos(a - 0.785) * 0.2, Math.sin(a - 0.785) * 0.2, 0, 0, 0, 0, Math.cos(a - 0.785) * 0.2, Math.sin(a - 0.785) * 0.2, 0, Math.cos(a + 0.785) * 0.2, Math.sin(a + 0.785) * 0.2, 0);
    }
    star.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    this.starGeometry = star;
    this.starMaterial = new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.stars = new THREE.InstancedMesh(star, this.starMaterial, most);
    for (const m of [this.mesh, this.stars]) {
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      m.count = 0;
      scene.add(m);
    }
    this.m = new THREE.Matrix4();
    this.size = new THREE.Vector3();
    this.at = new THREE.Vector3();
    this.tape = new THREE.Vector3();
    this.eye = new THREE.Vector3();
    this.look = new THREE.Quaternion();
    this.fwd = new THREE.Vector3();
    this.tint = new THREE.Color();
    this.cold = new THREE.Color(look.glint);
    this.warm = new THREE.Color(look.torch.colour);
    this.time = 0;
  }

  // list: [{ pos, quat, state }]. torch: Tom's is lit (it follows his eye).
  update(dt, list, camera, torch = false) {
    const c = this.cfg;
    this.time += dt;
    camera.getWorldPosition(this.eye);
    camera.getWorldQuaternion(this.look);
    this.fwd.set(0, 0, -1).applyQuaternion(this.look);
    const T = c.look.torch;
    let n = 0;
    let s = 0;
    for (const h of list) {
      const d = this.eye.distanceTo(h.pos);
      if (d > c.look.range) continue;
      const beam = torch && h.state !== 'flying' ? inBeam(d, this.fwd.angleTo(this.at.subVectors(h.pos, this.eye)), T) : 0;
      this.mesh.setColorAt(n, this.tint.setScalar(1 + (T.bright - 1) * beam * between(T.near, T.far, d)));
      // One that's been thrown is drawn a bit over life-size, its edge where it was.
      const big = h.state === 'lying' ? c.look.lying : 1;
      this.at.set(HATCHET.edge.x, HATCHET.edge.y, HATCHET.edge.z).multiplyScalar(1 - big).applyQuaternion(h.quat).add(h.pos);
      this.mesh.setMatrixAt(n++, this.m.compose(this.at, h.quat, this.size.setScalar(big)));
      if (h.state === 'flying' || d < 1.2) continue;
      const wave = Math.sin(this.time * c.look.glintRate + h.pos.x * 1.7 + h.pos.z);
      const k = Math.max(Math.max(0, wave) ** 10, beam * T.glint * (0.85 + 0.15 * wave));
      if (k < 0.02) continue;
      this.stars.setColorAt(s, this.tint.lerpColors(this.cold, this.warm, beam));
      this.tape.set(0, (HATCHET.tape.from + HATCHET.tape.to) / 2, 0).multiplyScalar(big).applyQuaternion(h.quat).add(this.at);
      this.tape.addScaledVector(this.size.subVectors(this.eye, this.tape).normalize(), 0.06);
      this.stars.setMatrixAt(s++, this.m.compose(this.tape, this.look, this.size.setScalar(k * (0.03 + d * T.size))));
    }
    this.mesh.count = n;
    this.stars.count = s;
    for (const [m, some] of [[this.mesh, n], [this.stars, s]]) {
      if (!some) continue;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  dispose() {
    for (const m of [this.mesh, this.stars]) m.removeFromParent();
    for (const x of [this.geometry, this.material, this.starGeometry, this.starMaterial]) x.dispose();
  }
}
