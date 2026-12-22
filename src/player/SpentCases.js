// Spent cases (Dec 22; docs/PART_ONE_AUDIT.md W11): brass out of the rifles
// and the pistol, red shells out of the shotguns. Thrown from the gun into
// the world, they tumble, bounce once and are gone in a couple of seconds.
// Two small instanced meshes (brass, shells), drawn only while some are in
// the air: one draw call as a rule. Unlit and tinted with the gun in hand
// (they share its colour). config.viewModel.cases.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

// A case along y, its base down: [radius, y, colour] rings from the base up.
function turned(rings, sides) {
  const parts = [];
  for (let i = 0; i < rings.length - 1; i++) {
    const [r0, y0, hex] = rings[i];
    const [r1, y1] = rings[i + 1];
    const g = new THREE.CylinderGeometry(r1, r0, Math.max(1e-5, y1 - y0), sides, 1, true).translate(0, (y0 + y1) / 2, 0);
    const c = new THREE.Color(hex);
    const nor = g.attributes.normal;
    const col = new Float32Array(nor.count * 3);
    for (let k = 0; k < nor.count; k++) {
      const v = 0.75 + 0.45 * Math.max(-0.6, nor.getX(k)); // a lit side and a dark one, so it's seen to tumble
      col[k * 3] = c.r * v;
      col[k * 3 + 1] = c.g * v;
      col[k * 3 + 2] = c.b * v;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    parts.push(g);
  }
  const out = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  return out;
}

// One case a step on (pure; the tests): falls, bounces once off its floor, then lies there. c: config.viewModel.cases.
export function stepCase(s, dt, c) {
  s.life -= dt;
  if (s.resting) return s;
  s.vy -= c.gravity * dt;
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.z += s.vz * dt;
  s.a += s.spin * dt;
  if (s.y <= s.floor && s.vy < 0) {
    s.y = s.floor;
    if (s.bounced) {
      s.resting = true;
      return s;
    }
    s.bounced = true;
    s.vy = Math.min(c.maxBounce, -s.vy * c.bounce);
    s.vx *= 0.5;
    s.vz *= 0.5;
    s.spin *= -0.6;
  }
  return s;
}

export class SpentCases {
  // color: the in-hand material's tint (shared, not copied).
  constructor(cfg, scene, color) {
    this.cfg = cfg;
    this.material = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });
    this.material.color = color;
    const k = cfg.scale;
    const geometry = {
      brass: turned([[0.0001, 0, cfg.brass], [0.0062, 0.0001, cfg.brass], [0.0062, 0.003, 0x4a3a18], [0.0058, 0.0032, cfg.brass], [0.0056, 0.038, cfg.brass], [0.0042, 0.044, cfg.brass], [0.0042, 0.051, cfg.brass]], 8).scale(k, k, k),
      shell: turned([[0.0001, 0, cfg.brass], [0.0115, 0.0001, cfg.brass], [0.0115, 0.004, cfg.brass], [0.0103, 0.0042, cfg.brass], [0.0103, 0.018, cfg.shell], [0.0104, 0.0182, cfg.shell], [0.0104, 0.062, cfg.shell]], 9).scale(k, k, k),
    };
    this.cap = cfg.pool; // how many of each at once (the quality preset's: ViewModel.setQuality)
    this.kinds = {};
    for (const kind of ['brass', 'shell']) {
      const mesh = new THREE.InstancedMesh(geometry[kind], this.material, cfg.pool);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.visible = false;
      for (let i = 0; i < cfg.pool; i++) mesh.setMatrixAt(i, HIDDEN);
      scene.add(mesh);
      const items = Array.from({ length: cfg.pool }, () => ({ life: 0, axis: new THREE.Vector3(1, 0, 0) }));
      this.kinds[kind] = { mesh, items, next: 0, live: 0 };
    }
    this.warm = 3; // drawn (all of them nowhere) for the first few frames, so the first shot doesn't stop to compile a shader
    this.m = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.p = new THREE.Vector3();
    this.one = new THREE.Vector3(1, 1, 1);
  }

  // Throw one. kind: 'brass' or 'shell'; from: a world point; right, up, back:
  // the camera's axes; vx, vz: his own movement; floor: the ground there.
  eject(kind, from, right, up, back, vx, vz, floor) {
    if (this.cap <= 0) return;
    const c = this.cfg;
    const k = this.kinds[kind];
    const s = k.items[k.next % this.cap];
    k.next = (k.next + 1) % this.cap;
    // Cosmetic only: not the run's dice.
    const out = c.out * (0.8 + Math.random() * 0.4);
    const lift = c.up * (0.8 + Math.random() * 0.4);
    const rear = c.back * (0.4 + Math.random());
    s.life = c.seconds;
    s.x = from.x;
    s.y = from.y;
    s.z = from.z;
    s.vx = right.x * out + up.x * lift + back.x * rear + vx;
    s.vy = right.y * out + up.y * lift + back.y * rear;
    s.vz = right.z * out + up.z * lift + back.z * rear + vz;
    s.a = Math.random() * 6;
    s.spin = c.spin * (0.7 + Math.random() * 0.6) * (Math.random() < 0.5 ? -1 : 1);
    s.axis.set(Math.random() - 0.5, Math.random() * 0.3, Math.random() - 0.5).normalize();
    s.floor = floor + 0.008;
    s.bounced = false;
    s.resting = false;
    k.live = c.pool;
  }

  update(dt) {
    const warming = this.warm > 0 && this.warm-- > 1;
    for (const kind in this.kinds) {
      const k = this.kinds[kind];
      if (!k.live) {
        k.mesh.visible = warming;
        continue;
      }
      let live = 0;
      for (let i = 0; i < k.items.length; i++) {
        const s = k.items[i];
        if (s.life <= 0) continue;
        stepCase(s, dt, this.cfg);
        if (s.life <= 0) {
          k.mesh.setMatrixAt(i, HIDDEN);
          continue;
        }
        live++;
        this.q.setFromAxisAngle(s.axis, s.a);
        k.mesh.setMatrixAt(i, this.m.compose(this.p.set(s.x, s.y, s.z), this.q, this.one));
      }
      k.live = live;
      k.mesh.visible = live > 0;
      k.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  clear() {
    for (const k of Object.values(this.kinds)) {
      for (let i = 0; i < k.items.length; i++) {
        k.items[i].life = 0;
        k.mesh.setMatrixAt(i, HIDDEN);
      }
      k.live = 0;
      k.mesh.visible = false;
    }
  }

  dispose() {
    for (const k of Object.values(this.kinds)) {
      k.mesh.geometry.dispose();
      k.mesh.dispose();
      k.mesh.removeFromParent();
    }
    this.material.dispose();
  }
}
