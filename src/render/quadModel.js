// The quad, made ahead of time (Dec 27; docs/VEHICLES_PLAN.md; tools/rooms/quad.py -> public/rooms/quad.*), and Tom's hands on
// its bars (his pick 3A). The bars and the front wheels turn with the stick, every wheel rolls, and his fists stay on the grips
// with his sleeves running back to him. world/Quad.js owns it, and has its own plain one till the file's here.
//
// Quad space: x right, y up, -z ahead, on the ground.

import * as THREE from 'three';
import { buildRoom } from './rooms.js';
import { buildHand, buildSleeve } from '../player/hands.js';

const SOFT = { knee: 0.12, top: 0.36, spread: 1.8 }; // the torch is right on it from the saddle
export const COLUMN = new THREE.Vector3(0, 0.934, -0.356).normalize(); // what the bars turn about
export const AXLES = [[-0.58, -0.66], [0.58, -0.66], [-0.58, 0.66], [0.58, 0.66]]; // [x, z]; the first two steer
const Z = new THREE.Vector3(0, 0, 1);

// His hands on the grips, about the foot of the column (the bars' own space; player/hands.js says what a hold is). The
// right thumb's out along the bar to the throttle's paddle, the left's round under its grip.
const GRIP = { x: 0.379, y: 0.3145, z: -0.0655, r: 0.0185 };
const rod = (side) => ({ rod: [side * 0.29, 0.3175, -0.078, side * 0.46, 0.3115, -0.052, GRIP.r] });
export const HOLDS = {
  right: {
    side: 'right', at: [GRIP.x, GRIP.y + 0.027, GRIP.z + 0.012], palm: [0, -1, -0.12], fingers: [0.05, 0.05, -1],
    thumb: [[-0.75, -0.42, -0.45], [-0.7, -0.5, -0.45], [-0.5, -0.35, -0.75]], nail: [-0.3, 0.9, 0.2], held: [rod(1)],
  },
  left: {
    side: 'left', at: [-GRIP.x, GRIP.y + 0.027, GRIP.z + 0.012], palm: [0, -1, -0.12], fingers: [-0.05, 0.05, -1],
    thumb: [[0.55, -0.6, -0.55], [0.2, -0.75, -0.65], [-0.2, -0.5, -0.85]], nail: [0.3, 0.9, 0.2], held: [rod(-1)],
  },
};
const ELBOWS = { right: [0.36, 1.02, 0.5], left: [-0.36, 1.02, 0.5] }; // quad space: past his elbows, back under where he's looking from

export class QuadModel {
  // wheel: config.quad.wheel; hands: config.viewModel.hands and the material his hands share (player/ViewModel.js), or null.
  constructor(wheel, hands = null) {
    const room = buildRoom('quad', { pivots: 'own', soft: SOFT });
    this.room = room;
    this.radius = wheel.radius;
    this.group = new THREE.Group();
    this.group.name = 'quad model';
    const { room: body, bars, wheel: tyre, lamp, tail } = room.meshes;
    for (const m of Object.values(room.meshes)) m.castShadow = false; // (Dec 22, Aaron: his torch threw its handlebars' ahead of him)
    // The lenses light up.
    const lit = () => {
      const m = new THREE.MeshLambertMaterial({ map: room.material.map });
      return m;
    };
    lamp.material = lit();
    tail.material = lit();
    this.lamp = lamp;
    this.tail = tail;
    this.bars = new THREE.Group();
    this.bars.position.copy(bars.position);
    bars.position.set(0, 0, 0);
    this.bars.add(bars);
    this.group.add(body, lamp, tail, this.bars);
    this.wheels = AXLES.map(([x, z], i) => {
      const steer = new THREE.Group();
      steer.position.set(x, wheel.radius, z);
      const spin = new THREE.Group();
      const mesh = i ? new THREE.Mesh(tyre.geometry, tyre.material) : tyre;
      mesh.position.set(0, 0, 0);
      mesh.rotation.set(0, x < 0 ? Math.PI : 0, 0);
      mesh.receiveShadow = true;
      spin.add(mesh);
      steer.add(spin);
      this.group.add(steer);
      return { steer, spin, front: z < 0 };
    });
    this.steer = 0;
    this.travel = 0;
    if (hands) this.buildHands(hands);
  }

  buildHands({ cfg, material }) {
    this.arms = Object.entries(HOLDS).map(([side, hold]) => {
      const { geometry, wrist } = buildHand(hold, cfg);
      const hand = new THREE.Mesh(geometry, material);
      hand.position.copy(wrist);
      const sleeve = new THREE.Mesh(buildSleeve(cfg, side), material);
      for (const m of [hand, sleeve]) {
        m.visible = false;
        m.frustumCulled = false;
      }
      this.bars.add(hand);
      this.group.add(sleeve);
      return { hand, sleeve, wrist, elbow: new THREE.Vector3(...ELBOWS[side]), long: cfg.sleeve.length };
    });
    this.at = new THREE.Vector3();
    this.dir = new THREE.Vector3();
  }

  // steer: -1 (left) .. 1, eased in; moved: metres since the last frame (+ ahead); riding: his hands are on it.
  update(dt, steer, moved, riding) {
    this.steer += (steer - this.steer) * Math.min(1, dt * 9);
    this.travel = (this.travel + moved / this.radius) % (Math.PI * 2);
    this.bars.quaternion.setFromAxisAngle(COLUMN, -this.steer * 0.42);
    for (const w of this.wheels) {
      if (w.front) w.steer.rotation.y = -this.steer * 0.46;
      w.spin.rotation.x = -this.travel;
    }
    for (const a of this.arms ?? []) {
      a.hand.visible = a.sleeve.visible = riding;
      if (!riding) continue;
      const at = this.at.copy(a.wrist).applyQuaternion(this.bars.quaternion).add(this.bars.position);
      const d = this.dir.subVectors(a.elbow, at);
      const long = d.length();
      a.sleeve.position.copy(at);
      a.sleeve.quaternion.setFromUnitVectors(Z, d.divideScalar(long));
      a.sleeve.scale.z = Math.max(1, long / a.long);
    }
  }

  dispose() {
    for (const a of this.arms ?? []) {
      a.hand.geometry.dispose();
      a.sleeve.geometry.dispose();
    }
    this.lamp.material.dispose();
    this.tail.material.dispose();
    this.room.dispose();
    this.group.removeFromParent();
  }
}
