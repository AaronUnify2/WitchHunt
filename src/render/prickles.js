// Drawing the prickle zombies' prickles (Dec 23; docs/PRICKLE_PLAN.md): every one of them, on all of them, flying, stuck in
// things and lying about, in one instanced mesh and one draw call. Where they grow comes with the body
// (tools/people/prickle.py: `prickles` in its file); what they're doing from ai/prickles.js and combat/FlyingPrickles.js.
// Calm, they lie back along it; roused they stand; about to throw, they stand right up and rattle.

import * as THREE from 'three';
import { softTorch } from './torchSoft.js';

const UP = new THREE.Vector3(0, 1, 0);
const v = new THREE.Vector3();
const w = new THREE.Vector3();
const q = new THREE.Quaternion();
const m = new THREE.Matrix4();
const local = new THREE.Matrix4();

// One, 1 m long and 1 m thick at the root (each is scaled): a little curved, blunt-tipped, raw where it breaks out.
export function prickleGeometry(look) {
  const g = new THREE.CylinderGeometry(0.06, 1, 1, 7, 4, true).translate(0, 0.5, 0);
  const p = g.attributes.position;
  const colour = new Float32Array(p.count * 3);
  const tip = new THREE.Color(look.colour);
  const root = new THREE.Color(look.root);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const thin = y > 0 && y < 1 ? 1 - 0.12 * Math.sin(y * Math.PI) : 1; // hollow-sided, like a thorn
    p.setXYZ(i, p.getX(i) * thin, y - 0.08, p.getZ(i) * thin + 0.55 * y * y);
    c.copy(root).lerp(tip, Math.min(1, y * 2.6)).multiplyScalar(0.86 + 0.28 * y);
    c.toArray(colour, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colour, 3));
  g.computeVertexNormals();
  return g;
}

// Where each grows, from the body's file: [bone, x, y, z, dx, dy, dz, long, thick, kind] ('arm': the ones it throws).
// k: the body's scale. joints: { name: { i, p } }.
export function growths(header, joints, k, look) {
  const flow = (bone) => (/R$/.test(bone) ? v.set(0.15, -1, -0.25) : bone === 'head' ? v.set(0, 0.1, -1) : v.set(0, -0.55, -0.85));
  return header.prickles.map(([bone, x, y, z, dx, dy, dz, long, thick, kind], i) => {
    const out = new THREE.Vector3(dx, dy, dz).normalize();
    const lain = out.clone().addScaledVector(flow(bone).normalize(), look.lie).normalize();
    return {
      bone: joints[bone].i, kind, long: long * k * look.long, thick: thick * k * look.thick, seed: (i * 0.618034) % 1,
      at: new THREE.Vector3(x * k, y * k, z * k).sub(joints[bone].p),
      out: new THREE.Quaternion().setFromUnitVectors(UP, out), lain: new THREE.Quaternion().setFromUnitVectors(UP, lain),
    };
  });
}

export class PrickleMesh {
  constructor(scene, cfg, most) {
    this.cfg = cfg;
    const look = cfg.look;
    this.base = new THREE.Color().setScalar(look.albedo);
    this.material = new THREE.MeshLambertMaterial({ vertexColors: true, color: this.base });
    this.material.onBeforeCompile = (s) => softTorch(s);
    this.mesh = new THREE.InstancedMesh(prickleGeometry(look), this.material, most);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.most = most;
    scene.add(this.mesh);
  }

  begin() {
    this.n = 0;
  }

  // One body's: bones (THREE.Bone, matrixWorld up to date); stand 0..1 (1: rattling); z.prickles.
  // off: the ones snapped off (a Set of indices); onOff(growth, matrix): one's just gone.
  body(list, bones, p, stand, off, time) {
    const look = this.cfg.look;
    const shake = look.rattle * Math.max(0, stand - 0.75) * 4;
    for (let i = 0; i < list.length && this.n < this.most; i++) {
      const g = list[i];
      let size = 1;
      if (off?.has(i)) size = look.stub;
      else if (g.kind === 'arm' && p.grown < 1) size = Math.min(1, Math.max(0, p.grown * 1.5 - g.seed * 0.5));
      if (size <= 0.01) continue;
      q.copy(g.lain).slerp(g.out, stand);
      const long = g.long * (1 + (look.stand - 1) * stand) * size;
      const thick = g.thick * (size < 1 ? 0.45 + 0.55 * size : 1);
      local.compose(g.at, q, v.set(thick, long, thick));
      if (shake > 0) {
        const a = time * 95 + g.seed * 40;
        local.multiply(m.makeRotationFromEuler(shaken.set(Math.sin(a) * shake, 0, Math.cos(a * 1.13) * shake)));
      }
      this.mesh.setMatrixAt(this.n++, m.multiplyMatrices(bones[g.bone].matrixWorld, local));
    }
  }

  // The ones off it (combat/FlyingPrickles.js). They're held by the middle.
  loose(list) {
    for (const p of list) {
      if (this.n >= this.most) return;
      if (p.size <= 0.01) continue;
      q.setFromUnitVectors(UP, w.set(p.dx, p.dy, p.dz).normalize());
      const back = p.state === 'stuck' ? 0.72 : 0.5; // (stuck: its point's in)
      m.compose(v.set(p.x, p.y, p.z).addScaledVector(w, -p.long * back), q, w.set(p.thick * p.size, p.long * p.size, p.thick * p.size));
      this.mesh.setMatrixAt(this.n++, m);
    }
  }

  end() {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.mesh.dispose();
  }
}
const shaken = new THREE.Euler();

// Which prickles have gone, as p.snapped climbs: the nearest to where it was hit first. off: a Set, added to. Returns
// the ones that have just gone. bones as above.
export function pluck(list, bones, p, off) {
  const gone = [];
  while (off.size < Math.min(p.snapped, list.length)) {
    let best = -1;
    let least = Infinity;
    for (let i = 0; i < list.length; i++) {
      if (off.has(i)) continue;
      v.copy(list[i].at).applyMatrix4(bones[list[i].bone].matrixWorld);
      const d = p.hitAt ? Math.hypot(v.x - p.hitAt.x, v.y - p.hitAt.y, v.z - p.hitAt.z) : i;
      if (d < least) {
        least = d;
        best = i;
      }
    }
    off.add(best);
    gone.push(best);
  }
  return gone;
}
