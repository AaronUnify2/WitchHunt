// The people on the Pile (Dec 22, to Aaron's concept art, docs/concept-art/pile-eyes.jpg): solid, in their own coloured
// clothes, standing on it, clinging to it, carrying it, reaching and holding on to each other. Six small models made
// ahead of time (tools/people/townsfolk.py), any number of each in one draw call: every body's bones go into a row of
// one texture, worked out here from its pose. A pose is two ends it moves between, so nobody on it is ever still.

import * as THREE from 'three';
import { buildPerson, hasPerson, PILE_PEOPLE } from './people.js';

const DYED = new Set(['pile1', 'pile2', 'pile3', 'pile4', 'pile5']); // (the soldier's in his own camouflage)
const D = Math.PI / 180;

// ---- the poses ---------------------------------------------------------------------------------------------------------
// Each: { joint: [[x, y, z] at one end, the same at the other] } in degrees, from hanging straight down. x -: an arm or a
// thigh forward; x +: a knee, a back or a head bent forward; z: the left out to its side (+), the right (-).
const both = (joint, a, b = a) => ({ [`${joint}L`]: [a, b], [`${joint}R`]: [[a[0], -a[1], -a[2]], [b[0], -b[1], -b[2]]] });
const POSES = {
  reachUp: { hips: [[10, 0, 4], [18, 14, -3]], spine: [[10, 0, 0], [2, 10, 6]], neck: [[14, 14, 18], [-20, -16, -14]], shoulderL: [[-118, 0, 6], [-150, 0, 16]], elbowL: [[-52, 0, 0], [-14, 0, 0]], shoulderR: [[-24, 0, -10], [-62, 0, -18]], elbowR: [[-48, 0, 0], [-26, 0, 0]], hipL: [[-26, 0, 8], [-18, 0, 8]], kneeL: [[36, 0, 0], [20, 0, 0]], hipR: [[2, 0, -8], [-6, 0, -10]], kneeR: [[18, 0, 0], [12, 0, 0]] },
  hold: { hips: [[10, -10, 6], [16, 8, -6]], spine: [[12, 0, 4], [6, 0, 8]], neck: [[30, 14, 16], [14, -24, 22]], shoulderL: [[-56, 0, 46], [-38, 0, 62]], elbowL: [[-52, 0, 0], [-26, 0, 0]], shoulderR: [[-76, 0, -22], [-48, 0, -34]], elbowR: [[-30, 0, 0], [-78, 0, 0]], hipL: [[-14, 0, 10], [-22, 0, 10]], kneeL: [[20, 0, 0], [34, 0, 0]], hipR: [[0, 0, -8], [-10, 0, -8]], kneeR: [[12, 0, 0], [24, 0, 0]] },
  grab: { hips: [[24, 0, 0], [34, -10, 0]], spine: [[12, 0, 0], [18, 8, 0]], neck: [[-26, 0, 0], [-34, 12, 0]], shoulderL: [[-96, 0, 10], [-128, 0, 4]], elbowL: [[-34, 0, 0], [-6, 0, 0]], shoulderR: [[-124, 0, -8], [-88, 0, -14]], elbowR: [[-8, 0, 0], [-46, 0, 0]], hipL: [[-46, 0, 10], [-56, 0, 10]], kneeL: [[42, 0, 0], [54, 0, 0]], hipR: [[-14, 0, -10], [-20, 0, -10]], kneeR: [[22, 0, 0], [30, 0, 0]] },
  clutch: { hips: [[12, 24, 0], [20, 34, 4]], spine: [[14, 12, 0], [20, 4, 0]], neck: [[34, -10, 14], [18, -30, -10]], shoulderR: [[-92, 24, -12], [-112, 34, -22]], elbowR: [[-62, 0, 0], [-34, 0, 0]], shoulderL: [[-36, 0, 24], [-14, 0, 38]], elbowL: [[-84, 0, 0], [-48, 0, 0]], hipL: [[-14, 0, 8], [-20, 0, 8]], kneeL: [[18, 0, 0], [30, 0, 0]], hipR: [[-26, 0, -8], [-18, 0, -8]], kneeR: [[36, 0, 0], [24, 0, 0]] },
  cling: { hips: [[-6, 0, 6], [4, 0, -6]], spine: [[-4, 10, 0], [6, -8, 0]], neck: [[-18, 34, 0], [-8, -30, 0]], shoulderL: [[-158, 0, 26], [-128, 0, 34]], elbowL: [[-22, 0, 0], [-68, 0, 0]], shoulderR: [[-124, 0, -36], [-160, 0, -22]], elbowR: [[-72, 0, 0], [-18, 0, 0]], hipL: [[-64, 0, 26], [-24, 0, 16]], kneeL: [[92, 0, 0], [50, 0, 0]], hipR: [[-16, 0, -14], [-58, 0, -26]], kneeR: [[40, 0, 0], [88, 0, 0]], ...both('ankle', [30, 0, 0]) },
  hang: { hips: [[16, 0, 0], [26, 0, 0]], spine: [[14, 8, 0], [22, -8, 0]], neck: [[-14, 0, 0], [-30, 16, 0]], shoulderL: [[-62, 0, 26], [-104, 0, 16]], elbowL: [[-40, 0, 0], [-8, 0, 0]], shoulderR: [[-98, 0, -14], [-56, 0, -34]], elbowR: [[-10, 0, 0], [-46, 0, 0]], hipL: [[-34, 0, 8], [-6, 0, 12]], kneeL: [[44, 0, 0], [18, 0, 0]], hipR: [[-4, 0, -10], [-30, 0, -8]], kneeR: [[16, 0, 0], [46, 0, 0]], ...both('ankle', [34, 0, 0]) },
  sit: { hips: [[4, 0, 0], [14, 12, 0]], spine: [[10, 0, 0], [18, 6, 0]], neck: [[-8, 14, 0], [-16, -18, 0]], shoulderL: [[-84, 0, 18], [-116, 0, 6]], elbowL: [[-30, 0, 0], [-6, 0, 0]], shoulderR: [[24, 0, -30], [10, 0, -26]], elbowR: [[-14, 0, 0], [-30, 0, 0]], hipL: [[-82, 0, 14], [-74, 0, 16]], kneeL: [[74, 0, 0], [58, 0, 0]], hipR: [[-74, 0, -16], [-84, 0, -12]], kneeR: [[52, 0, 0], [78, 0, 0]], ...both('ankle', [20, 0, 0]) },
  // Under it: pushing up at it with both hands; or bent double, its weight on their back, one hand out.
  heave: { hips: [[20, 0, 0], [30, 0, 0]], spine: [[10, 0, 0], [16, 6, 0]], neck: [[24, 0, 0], [34, 0, 0]], shoulderL: [[-162, 0, 18], [-140, 0, 14]], elbowL: [[-30, 0, 0], [-58, 0, 0]], shoulderR: [[-146, 0, -12], [-168, 0, -20]], elbowR: [[-54, 0, 0], [-26, 0, 0]] },
  stoop: { hips: [[46, 0, 0], [58, 0, 0]], spine: [[20, 10, 0], [26, -8, 0]], neck: [[-30, 10, 0], [-12, -16, 0]], shoulderL: [[-88, 0, 12], [-124, 0, 10]], elbowL: [[-26, 0, 0], [-8, 0, 0]], shoulderR: [[-34, 0, -20], [-62, 0, -12]], elbowR: [[-22, 0, 0], [-40, 0, 0]] },
  dragged: { spine: [[-10, 0, 0], [-18, 8, 0]], neck: [[-30, 16, 0], [-14, -20, 0]], shoulderL: [[-168, 0, 8], [-156, 0, 20]], elbowL: [[-10, 0, 0], [-26, 0, 0]], shoulderR: [[-90, 0, -60], [-140, 0, -30]], elbowR: [[-60, 0, 0], [-20, 0, 0]], hipL: [[6, 0, 8], [-16, 0, 14]], kneeL: [[10, 0, 0], [40, 0, 0]], hipR: [[0, 0, -10], [8, 0, -6]], kneeR: [[30, 0, 0], [6, 0, 0]], ...both('ankle', [40, 0, 0]) },
  tumble: { hips: [[20, 0, 0], [-16, 0, 0]], spine: [[16, 10, 0], [-14, -10, 0]], neck: [[20, 0, 0], [-20, 0, 0]], shoulderL: [[-60, 0, 110], [-150, 0, 60]], elbowL: [[-50, 0, 0], [-14, 0, 0]], shoulderR: [[-140, 0, -70], [-40, 0, -120]], elbowR: [[-16, 0, 0], [-60, 0, 0]], hipL: [[-70, 0, 20], [10, 0, 26]], kneeL: [[80, 0, 0], [30, 0, 0]], hipR: [[14, 0, -24], [-60, 0, -18]], kneeR: [[30, 0, 0], [84, 0, 0]] },
};
const WALKS = new Set(['heave', 'stoop']);
export const STANDING = ['hold', 'reachUp', 'grab', 'clutch'];

const euler = new THREE.Euler();
const quat = ([x, y, z]) => new THREE.Quaternion().setFromEuler(euler.set(x * D, y * D, z * D, 'YXZ'));
let ends = null; // pose -> joint -> [quaternion, quaternion]
function poseEnds() {
  ends ??= Object.fromEntries(Object.entries(POSES).map(([name, joints]) => [name, Object.fromEntries(Object.entries(joints).map(([j, [a, b]]) => [j, [quat(a), quat(b)]]))]));
  return ends;
}

// Their clothes, dyed (each one's jumper or shirt; the art's: rust, green, red, tan, brown, navy).
const DYES = [0xa04c1a, 0x1f6a40, 0x8a1c1a, 0x9c8258, 0x6e4422, 0x2c4260, 0x4b5a2c, 0x7a2f3e, 0x8f8d86, 0x35606a, 0x4a2c44, 0x55534e].map((h) => new THREE.Color(h));

export class PileBodies {
  // group: where they're drawn; cap: how many at most; shade: render/pileParts.js's (the light on everything on it).
  constructor(group, cap, shade) {
    this.cap = cap;
    this.n = 0;
    this.meshes = [];
    if (!PILE_PEOPLE.every(hasPerson)) return; // (the tests, or the files not come: the heap alone)
    const first = buildPerson(PILE_PEOPLE[0]);
    this.names = Object.keys(first.joints);
    const J = this.names.length;
    this.width = J * 3;
    this.data = new Float32Array(this.width * cap * 4);
    this.texture = new THREE.DataTexture(this.data, this.width, cap, THREE.RGBAFormat, THREE.FloatType);
    this.texture.needsUpdate = true;
    const uniforms = { uBones: { value: this.texture } };
    for (const id of PILE_PEOPLE) {
      const body = buildPerson(id);
      const geometry = new THREE.InstancedBufferGeometry();
      geometry.index = body.geometry.index;
      for (const [k, a] of Object.entries(body.geometry.attributes)) geometry.setAttribute(k, a);
      geometry.setAttribute('aTop', topOf(body, DYED.has(id)));
      const slots = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1).setUsage(THREE.DynamicDrawUsage);
      const dyes = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute('aSlot', slots);
      geometry.setAttribute('aDye', dyes);
      geometry.instanceCount = 0;
      const material = new THREE.MeshPhongMaterial({ map: body.map, shininess: 18, specular: 0x0c0c0c });
      material.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, uniforms);
        skinned(s);
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aTop;\nattribute vec3 aDye;\nvarying vec3 vDye;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDye = mix(vec3(1.0), aDye, aTop);\ntransformed = bodyAt;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vDye;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= vDye;');
        shade.apply(s, 0.08, 0.5);
      };
      material.customProgramCacheKey = () => 'pile-body';
      const mesh = new THREE.Mesh(geometry, material);
      mesh.frustumCulled = false;
      mesh.receiveShadow = true; // (they cast none: the heap does, and thirty of them drawn twice is too much for the tablet)
      group.add(mesh);
      // Its bones: where each hangs from the one before it, and the way back to how it was sculpted.
      const off = this.names.map((n) => { const j = body.joints[n]; return j.parent ? j.p.clone().sub(body.joints[j.parent].p) : j.p.clone(); });
      this.meshes.push({ mesh, slots, dyes, off, inverses: body.inverses, parents: this.names.map((n) => (body.joints[n].parent ? this.names.indexOf(body.joints[n].parent) : -1)) });
    }
    this.world = Array.from({ length: J }, () => new THREE.Matrix4());
    this.local = new THREE.Matrix4();
    this.bone = new THREE.Matrix4();
    this.root = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.q2 = new THREE.Quaternion();
    this.one = new THREE.Vector3(1, 1, 1);
    this.at = new THREE.Vector3();
  }

  get ready() {
    return this.meshes.length > 0;
  }

  begin() {
    this.n = 0;
    for (const m of this.meshes) m.mesh.geometry.instanceCount = 0;
  }

  // One more. who: which body it is (its model, its clothes, its own time); pose: its name; k: 0..1 between its ends;
  // (x, y, z): its feet (or, for `about`, that joint); yaw: the way it faces; tilt: leaning ahead, roll: to its side;
  // walk: its legs' stride, in turns (null: as the pose has them).
  add(who, pose, k, x, y, z, yaw, { tilt = 0, roll = 0, about = null, walk = null } = {}) {
    if (!this.ready || this.n >= this.cap) return;
    const m = this.meshes[(who * 5 + Math.floor(who / 6)) % this.meshes.length];
    const E = poseEnds()[pose];
    const s = k * k * (3 - 2 * k);
    const g = m.mesh.geometry;
    const W = this.world;
    this.root.makeRotationFromEuler(euler.set(tilt, yaw, roll, 'YXZ'));
    for (let i = 0; i < this.names.length; i++) {
      const name = this.names[i];
      const e = E[name];
      if (e) this.q.copy(e[0]).slerp(e[1], s);
      else this.q.identity();
      if (walk !== null && WALKS.has(pose)) {
        const side = name.endsWith('L') ? 0 : 0.5;
        const a = (walk + side) * Math.PI * 2;
        if (name.startsWith('hip') && name !== 'hips') this.q.setFromEuler(euler.set((-30 - 34 * Math.sin(a)) * D, 0, (side ? -7 : 7) * D));
        else if (name.startsWith('knee')) this.q.setFromEuler(euler.set((34 + 34 * Math.cos(a)) * D, 0, 0));
      }
      this.local.compose(m.off[i], this.q, this.one);
      if (m.parents[i] < 0) W[i].multiplyMatrices(this.root, this.local);
      else W[i].multiplyMatrices(W[m.parents[i]], this.local);
    }
    // Put down where it's asked: on its lower foot, or by a joint.
    const a = this.at;
    if (about) a.setFromMatrixPosition(W[this.names.indexOf(about)]);
    else {
      const l = W[this.names.indexOf('ankleL')].elements;
      const r = W[this.names.indexOf('ankleR')].elements;
      const e = l[13] < r[13] ? l : r;
      a.set(e[12] * 0.5 + (l[12] + r[12]) * 0.25, e[13] - 0.07, e[14] * 0.5 + (l[14] + r[14]) * 0.25);
    }
    const slot = this.n++;
    const d = this.data;
    for (let i = 0; i < W.length; i++) {
      const b = this.bone.multiplyMatrices(W[i], m.inverses[i]).elements;
      let o = (slot * this.width + i * 3) * 4;
      d[o++] = b[0]; d[o++] = b[4]; d[o++] = b[8]; d[o++] = b[12] - a.x + x;
      d[o++] = b[1]; d[o++] = b[5]; d[o++] = b[9]; d[o++] = b[13] - a.y + y;
      d[o++] = b[2]; d[o++] = b[6]; d[o++] = b[10]; d[o] = b[14] - a.z + z;
    }
    const at = g.instanceCount++;
    m.slots.array[at] = slot;
    DYES[(who * 7 + 3) % DYES.length].toArray(m.dyes.array, at * 3);
  }

  end() {
    if (!this.ready) return;
    this.texture.needsUpdate = true;
    for (const m of this.meshes) {
      m.mesh.visible = m.mesh.geometry.instanceCount > 0;
      m.slots.needsUpdate = m.dyes.needsUpdate = true;
    }
  }

  dispose() {
    for (const { mesh } of this.meshes) {
      mesh.removeFromParent();
      mesh.geometry.dispose(); // (its own attributes; the person's are shared, and uploaded again if they're wanted)
      mesh.material.dispose();
    }
    this.texture?.dispose();
  }
}

// 1 on what's dyed: its jumper or shirt.
function topOf(body, dyed) {
  const top = new Uint8Array(body.geometry.attributes.position.count);
  const [from, count] = body.header.parts.top;
  if (dyed) for (let i = from; i < from + count; i++) top[body.geometry.index.array[i]] = 255;
  return new THREE.BufferAttribute(top, 1, true);
}

// The vertex, bent by its body's row of bones: `bodyAt`, and its normal.
function skinned(s) {
  s.vertexShader = s.vertexShader
    .replace('#include <common>', `#include <common>
      uniform sampler2D uBones;
      attribute vec4 skinIndex;
      attribute vec4 skinWeight;
      attribute float aSlot;
      vec3 bodyAt;
      mat3 bodyTurn;
      void bendBody() {
        vec4 r0 = vec4(0.0), r1 = vec4(0.0), r2 = vec4(0.0);
        for (int i = 0; i < 4; i++) {
          float w = skinWeight[i];
          if (w <= 0.0) continue;
          ivec2 at = ivec2(int(skinIndex[i] + 0.5) * 3, int(aSlot + 0.5));
          r0 += w * texelFetch(uBones, at, 0);
          r1 += w * texelFetch(uBones, at + ivec2(1, 0), 0);
          r2 += w * texelFetch(uBones, at + ivec2(2, 0), 0);
        }
        vec4 p = vec4(position, 1.0);
        bodyAt = vec3(dot(r0, p), dot(r1, p), dot(r2, p));
        bodyTurn = transpose(mat3(r0.xyz, r1.xyz, r2.xyz));
      }`)
    .replace('void main() {', 'void main() {\nbendBody();')
    .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = bodyTurn * objectNormal;');
}
