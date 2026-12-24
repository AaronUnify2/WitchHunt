// Somebody in one of the films (Dec 24: out of render/westernFilm.js, for the training film too): a skinned figure posed
// by hand, every frame from the film's own time. Bones are set outright; arms and legs are put where they're to go by
// reaching for a point.

import * as THREE from 'three';
import { buildBones } from './figureKit.js';

const V = () => new THREE.Vector3();
const tmp = { s: V(), t: V(), d: V(), p: V(), e: V(), r: V(), q: new THREE.Quaternion() };

export class FilmActor {
  // body: { geometry, joints, inverses? } (figureKit.js buildFigure's, or people.js buildPerson's).
  constructor(body, material, parent) {
    const { root, bones, list } = buildBones(body.joints);
    this.geometry = body.geometry;
    this.bones = bones;
    this.root = root;
    this.mesh = new THREE.SkinnedMesh(body.geometry, material);
    this.mesh.add(root);
    if (body.inverses) this.mesh.bind(new THREE.Skeleton(list, body.inverses), new THREE.Matrix4());
    else this.mesh.bind(new THREE.Skeleton(list));
    this.mesh.frustumCulled = false;
    this.rest = root.position.clone();
    parent.add(this.mesh);
  }

  // Stand it at x, y, z facing (radians, 0 toward the camera), every joint straight.
  stand(x, y, z, facing) {
    this.mesh.visible = true;
    this.mesh.position.set(x, y, z);
    this.mesh.rotation.set(0, facing, 0);
    for (const b of Object.values(this.bones)) b.rotation.set(0, 0, 0);
    this.root.position.copy(this.rest);
  }

  set(bone, x = 0, y = 0, z = 0) {
    this.bones[bone].rotation.set(x, y, z);
  }

  // Put a hand ('R' | 'L') on a point in the set, its elbow out toward pole (both in the set's
  // own space).
  reach(side, x, y, z, pole = [0, -1, 0]) {
    const sh = this.bones[`shoulder${side}`];
    const el = this.bones[`elbow${side}`];
    const wr = this.bones[`wrist${side}`];
    this.mesh.updateWorldMatrix(true, true);
    const parent = this.mesh.parent;
    const s = sh.getWorldPosition(tmp.s);
    const to = parent.localToWorld(tmp.t.set(x, y, z));
    const l1 = el.position.length();
    const l2 = wr.position.length();
    const d = tmp.d.copy(to).sub(s);
    const dist = Math.min(l1 + l2 - 0.002, Math.max(Math.abs(l1 - l2) + 0.002, d.length()));
    d.normalize();
    const a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
    const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    const p = tmp.p.set(...pole).transformDirection(parent.matrixWorld);
    p.addScaledVector(d, -p.dot(d)).normalize();
    const elbow = tmp.e.copy(s).addScaledVector(d, a).addScaledVector(p, h);
    const hand = tmp.r.copy(s).addScaledVector(d, dist);
    aim(sh, el.position, elbow.clone().sub(s));
    sh.updateWorldMatrix(false, true);
    aim(el, wr.position, hand.sub(elbow));
    el.updateWorldMatrix(false, true);
  }

  // Turn a hand: which way its fingers point and its palm faces (set space).
  hand(side, fingers, palm) {
    const wrist = this.bones[`wrist${side}`];
    const m = this.mesh.parent.matrixWorld;
    // (At rest an arm hangs: its fingers point down, its palm's to the thigh.)
    basis(BASIS.from, tmp.d.set(0, -1, 0), tmp.p.set(side === 'L' ? -1 : 1, 0, 0));
    basis(BASIS.to, tmp.d.set(...fingers).transformDirection(m), tmp.p.set(...palm).transformDirection(m));
    tmp.q.setFromRotationMatrix(BASIS.to.multiply(BASIS.from.transpose()));
    wrist.parent.getWorldQuaternion(wrist.quaternion).invert().multiply(tmp.q);
    wrist.updateWorldMatrix(false, true);
  }

  // Close a hand round something: a stick (a mug's body, a handle) lying along `dir` through its fist, thumb end first; its fingers
  // carry on the way the forearm's going (set space).
  grip(side, dir) {
    const m = this.mesh.parent.matrixWorld;
    const d = GRIP.d.set(...dir).transformDirection(m);
    const f = this.bones[`wrist${side}`].getWorldPosition(GRIP.f).sub(this.bones[`elbow${side}`].getWorldPosition(tmp.p));
    f.addScaledVector(d, -f.dot(d)).normalize();
    const p = side === 'L' ? GRIP.p.crossVectors(f, d) : GRIP.p.crossVectors(d, f);
    basis(BASIS.from, tmp.d.set(0, -1, 0), tmp.p.set(side === 'L' ? -1 : 1, 0, 0));
    basis(BASIS.to, f, p);
    tmp.q.setFromRotationMatrix(BASIS.to.multiply(BASIS.from.transpose()));
    const wrist = this.bones[`wrist${side}`];
    wrist.parent.getWorldQuaternion(wrist.quaternion).invert().multiply(tmp.q);
    wrist.updateWorldMatrix(false, true);
  }

  // The middle of a closed hand, in set space (out: how far off the palm).
  fist(side, out, off = 0.03) {
    this.mesh.updateWorldMatrix(true, true);
    out.set(side === 'L' ? -off : off, -0.085, 0.004).applyMatrix4(this.bones[`wrist${side}`].matrixWorld);
    return this.mesh.parent.worldToLocal(out);
  }

  // Both: the hand round a stick at x, y, z lying along dir. (The wrist's put where that leaves it, found by trying.)
  hold(side, x, y, z, dir, pole, off = 0.03) {
    let [hx, hy, hz] = [x, y, z];
    for (let i = 0; i < 4; i++) {
      this.reach(side, hx, hy, hz, pole);
      this.grip(side, dir);
      const at = this.fist(side, GRIP.at, off);
      hx += x - at.x;
      hy += y - at.y;
      hz += z - at.z;
    }
  }

  // Sat down: hips as high as `seat` metres, thighs ahead, shins down.
  sit(x, seat, z, facing) {
    this.stand(x, 0, z, facing);
    this.root.position.y = this.rest.y - (this.bones.hipL.getWorldPosition(tmp.s).y - this.mesh.getWorldPosition(tmp.t).y - seat);
    for (const side of ['L', 'R']) {
      this.set(`hip${side}`, -1.52, 0, side === 'L' ? 0.08 : -0.08);
      this.set(`knee${side}`, 1.5);
    }
  }

  // Where a hand's palm is, in set space.
  palm(side, out) {
    this.mesh.updateWorldMatrix(true, true);
    out.set(0, -0.07, 0.01).applyMatrix4(this.bones[`wrist${side}`].matrixWorld);
    return this.mesh.parent.worldToLocal(out);
  }
}

const GRIP = { d: V(), f: V(), p: V(), at: V() };
const BASIS = { from: new THREE.Matrix4(), to: new THREE.Matrix4() };
// The turn that stands on a direction (its second axis) with another square to it (its first).
function basis(out, along, across) {
  along.normalize();
  across.addScaledVector(along, -across.dot(along)).normalize();
  return out.makeBasis(across, along, tmp.e.crossVectors(across, along));
}

// Turn a bone so the child at rest (its own offset) lies along a world direction.
function aim(bone, rest, dir) {
  bone.parent.getWorldQuaternion(tmp.q).invert();
  const want = dir.normalize().applyQuaternion(tmp.q);
  bone.quaternion.setFromUnitVectors(rest.clone().normalize(), want);
}

