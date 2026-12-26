// The witch's strips and roots (Dec 26; docs/WITCH_PLAN.md): what streams from her hips, her arms and her back. Long torn black
// strips, wider than they were and a third as many, with thorny roots among them, moving like something under water.
//
// Each is a rope of points (POINTS) that hangs from a bone and is dragged about by what she does: they fall slowly, lag behind her
// as she moves, stream out as she flies, and lie on the ground as she sinks to it. Then a shape made once (a torn ribbon, or a
// root with thorns) is bent along it. All of them are one mesh and one draw call.

import * as THREE from 'three';

const POINTS = 9; // on each rope
const ROWS = 22; // cuts along each shape
const STEP = 1 / 60; // seconds: the ropes are worked out in steps this long
const MOST_STEPS = 3; // a frame (slower than 20 a second, they lag a little)
const SETTLE = 24; // steps, for fresh ropes to hang
const UP = new THREE.Vector3(0, 1, 0);

// bone; at (from the bone's joint, metres); which way it leaves her; how long; how wide (0: a root); how stiffly it holds that way.
export function stripList(rng) {
  const out = [];
  const add = (bone, at, dir, len, wide, stiff = 0.5) => out.push({ bone, at: new THREE.Vector3(...at), dir: new THREE.Vector3(...dir).normalize(), len: len * rng.range(0.92, 1.08), wide: wide * rng.range(0.85, 1.15), stiff, seed: rng.next() * 100 });
  // Round her hips: strips and roots by turns, open at the front (her legs show there), longest behind.
  const n = 11;
  for (let i = 0; i < n; i++) {
    const a = 0.62 + (i / (n - 1)) * (Math.PI * 2 - 1.24); // 0: her front
    const back = 0.5 - 0.5 * Math.cos(a);
    const x = Math.sin(a);
    const z = Math.cos(a);
    add('hips', [x * 0.098, 0.02 + 0.015 * (i % 3), z * 0.052 - 0.004], [x * 0.3, -1, z * 0.3 - 0.12], 0.95 + back * 0.55, i % 2 ? 0 : 0.062 + back * 0.022);
  }
  for (const s of [1, -1]) {
    const side = s > 0 ? 'L' : 'R';
    add(`shoulder${side}`, [0, -0.06, -0.02], [s * 0.25, -0.7, -0.8], 1.0, 0.046, 0.4); // the long one off the back of each shoulder
    add(`elbow${side}`, [0, -0.12, -0.014], [s * 0.1, -1, -0.5], 0.62, 0.034, 0.3);
    add(`elbow${side}`, [s * 0.012, -0.3, -0.008], [s * 0.2, -1, -0.4], 0.42, 0, 0.3);
  }
  return out;
}

// One shape: vertices as { row, x, n, t: how far off the rope (across, out, along) }, their normals the same way, how open each is, and faces.
function ribbon(s, rng) {
  const cols = 5;
  const v = [];
  const faces = [];
  // Torn across the end: each column stops at its own place; and holes and nicks further down.
  const ends = Array.from({ length: cols }, (_, j) => ROWS - Math.floor(rng.range(0, 1) * 7) - (j % 2 ? 0 : 2));
  for (let i = 0; i <= ROWS; i++) {
    const t = i / ROWS;
    const half = s.wide * (0.75 + 0.35 * Math.sin(Math.min(1, t * 3) * Math.PI * 0.5) - 0.72 * Math.pow(t, 1.5));
    for (let j = 0; j < cols; j++) {
      const u = (j / (cols - 1)) * 2 - 1;
      const edge = Math.abs(u) === 1;
      const nick = edge && t > 0.12 ? rng.range(0.55, 1.18) : 1;
      const wander = Math.sin(t * 9 + s.seed + j * 0.4) * 0.12;
      const bow = 0.42 * (1 - u * u) + 0.14 * Math.sin(u * 5 + t * 7 + s.seed); // it's draped, not a flat card
      const tilt = u * 0.95 + 0.35 * Math.cos(u * 5 + t * 7 + s.seed);
      v.push({ row: i, p: [(u * nick + wander * t) * half, bow * half, edge ? rng.range(-0.012, 0.012) : 0], n: [Math.sin(tilt), Math.cos(tilt), 0], open: 0.1 + 0.4 * u * u });
    }
    if (i === ROWS) break;
    for (let j = 0; j < cols - 1; j++) {
      if (i >= Math.min(ends[j], ends[j + 1])) continue;
      const a = i * cols + j;
      if (t > 0.3 && rng.next() < 0.11 + t * 0.1) {
        if (rng.next() < 0.5) faces.push(a, a + 1, a + cols); // half a square gone: a tear
        continue;
      }
      faces.push(a, a + 1, a + cols, a + 1, a + cols + 1, a + cols);
    }
  }
  return { v, faces };
}

function rootShape(s, rng) {
  const sides = 5;
  const v = [];
  const faces = [];
  const r = (t) => (0.0145 * Math.pow(1 - t, 0.85) + 0.0016) * (1 + 0.22 * Math.sin(t * 23 + s.seed) * Math.sin(t * 9 + s.seed * 2));
  for (let i = 0; i <= ROWS; i++) {
    const t = i / ROWS;
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const kx = Math.sin(t * 11 + s.seed) * 0.02 * t; // it kinks
      const kn = Math.cos(t * 13 + s.seed * 1.7) * 0.02 * t;
      v.push({ row: i, p: [Math.cos(a) * r(t) + kx, Math.sin(a) * r(t) + kn, 0], n: [Math.cos(a), Math.sin(a), 0], open: 0.22 });
      if (i < ROWS) {
        const b = i * sides + j;
        const c = i * sides + ((j + 1) % sides);
        faces.push(b, b + sides, c, c, b + sides, c + sides);
      }
    }
  }
  // Thorns: little three-sided spikes, raked to the tip.
  for (let k = 0; k < 9; k++) {
    const i = Math.floor(rng.range(2, ROWS * 0.85));
    const t = i / ROWS;
    const a = rng.range(0, Math.PI * 2);
    const long = rng.range(0.02, 0.036);
    const base = v.length;
    const c = [Math.cos(a), Math.sin(a)];
    const kx = Math.sin(t * 11 + s.seed) * 0.02 * t;
    const kn = Math.cos(t * 13 + s.seed * 1.7) * 0.02 * t;
    for (let q = 0; q < 3; q++) {
      const w = (q / 3) * Math.PI * 2;
      v.push({ row: i, p: [c[0] * r(t) * 0.6 - c[1] * Math.cos(w) * 0.006 + kx, c[1] * r(t) * 0.6 + c[0] * Math.cos(w) * 0.006 + kn, Math.sin(w) * 0.007], n: [-c[1] * Math.cos(w), c[0] * Math.cos(w), Math.sin(w)], open: 0.05 });
      faces.push(base + q, base + ((q + 1) % 3), base + 3);
    }
    v.push({ row: i, p: [c[0] * (r(t) + long) + kx, c[1] * (r(t) + long) + kn, long * 0.5], n: [c[0], c[1], 0], open: 0.05 });
  }
  return { v, faces };
}

export class WitchStrips {
  // bones: { name: Bone }; root: what they're drawn under (her whole figure); rng: for their shapes; material: hers.
  constructor(root, bones, material, rng) {
    this.root = root;
    this.bones = bones;
    this.strips = stripList(rng);
    const shapes = this.strips.map((s) => (s.wide ? ribbon(s, rng) : rootShape(s, rng)));
    const count = shapes.reduce((n, s) => n + s.v.length, 0);
    this.count = count;
    this.row = new Uint16Array(count); // which cut of which strip each vertex is on
    this.local = new Float32Array(count * 3);
    this.localN = new Float32Array(count * 3);
    const uv = new Float32Array(count * 2);
    const index = [];
    let at = 0;
    shapes.forEach((s, k) => {
      for (const i of s.faces) index.push(i + at);
      for (const v of s.v) {
        this.row[at] = k * (ROWS + 1) + v.row;
        this.local.set(v.p, at * 3);
        this.localN.set(v.n, at * 3);
        uv[at * 2] = v.open;
        at++;
      }
    });
    const g = new THREE.BufferGeometry();
    this.position = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.normal = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.position);
    g.setAttribute('normal', this.normal);
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(index);
    g.userData.bent = true; // (story/cutsceneSmear.js)
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    root.add(this.mesh);

    const n = this.strips.length * POINTS;
    this.now = new Float32Array(n * 3); // the ropes, in the world
    this.was = new Float32Array(n * 3);
    // Each cut's place and the three ways round it: along the rope (t), across (x), out (o).
    this.frames = new Float32Array(this.strips.length * (ROWS + 1) * 12);
    this.side = new Float32Array(this.strips.length * 3); // which way across starts, in the bone's space (round her)
    this.strips.forEach((s, k) => {
      const out = new THREE.Vector3(s.dir.x, 0, s.dir.z).normalize();
      const x = new THREE.Vector3().crossVectors(UP, out);
      this.side.set([x.x, x.y, x.z], k * 3);
    });
    this.time = 0;
    this.placed = false;
    this.last = new THREE.Vector3();
    this.yaw = 0;
    this.inverse = new THREE.Matrix4();
    this.v = new THREE.Vector3();
    this.d = new THREE.Vector3();
  }

  // Fresh ropes, hanging as they leave her.
  place() {
    this.strips.forEach((s, k) => {
      const m = this.bones[s.bone].matrixWorld;
      const p = this.v.copy(s.at).applyMatrix4(m);
      const d = this.d.copy(s.dir).transformDirection(m);
      for (let i = 0; i < POINTS; i++) {
        const l = (s.len * i) / (POINTS - 1);
        const j = (k * POINTS + i) * 3;
        this.now[j] = this.was[j] = p.x + d.x * l;
        this.now[j + 1] = this.was[j + 1] = p.y + d.y * l;
        this.now[j + 2] = this.was[j + 2] = p.z + d.z * l;
      }
    });
    this.placed = true;
  }

  // wild: how agitated she is (1: calm). wind: metres a second past her that her own moving doesn't already make (posed on the
  // spot), as a Vector3. ground: the ground's height under her, in the world.
  update(dt, wild, wind, ground) {
    const root = this.root;
    root.updateWorldMatrix(true, true);
    const e = root.matrixWorld.elements;
    const jump = Math.hypot(e[12] - this.last.x, e[13] - this.last.y, e[14] - this.last.z);
    const yaw = Math.atan2(e[8], e[10]);
    const turn = Math.abs(Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)));
    this.last.set(e[12], e[13], e[14]);
    this.yaw = yaw;
    // The first time, and whenever she's somewhere else at once (a cut, a flit) or turned right round: they're with her.
    if (!this.placed || jump > 1.2 || turn > 1) {
      this.place();
      for (let i = 0; i < SETTLE; i++) this.step(wild, wind, ground);
    }
    const steps = Math.min(MOST_STEPS, Math.max(dt > 0 ? 1 : 0, Math.round(dt / STEP)));
    for (let i = 0; i < steps; i++) this.step(wild, wind, ground);
    this.bend();
  }

  step(wild, wind, ground) {
    this.time += STEP * (1 + (wild - 1) * 0.5);
    const { now, was } = this;
    const drag = 0.935;
    const h2 = STEP * STEP;
    const floor = ground + 0.015;
    this.strips.forEach((s, k) => {
      const m = this.bones[s.bone].matrixWorld;
      const p = this.v.copy(s.at).applyMatrix4(m);
      const d = this.d.copy(s.dir).transformDirection(m);
      const seg = s.len / (POINTS - 1);
      const j0 = k * POINTS * 3;
      now[j0] = p.x;
      now[j0 + 1] = p.y;
      now[j0 + 2] = p.z;
      for (let i = 1; i < POINTS; i++) {
        const j = j0 + i * 3;
        const t = i / (POINTS - 1);
        // A slow, wandering push, growing down the strip.
        const a = this.time * 1.5 + s.seed + t * 2.6;
        const push = (1.4 + 1.8 * t) * wild;
        const ax = Math.sin(a) * push + Math.sin(a * 2.3 + 1) * push * 0.4;
        const az = Math.cos(a * 0.83 + s.seed) * push + Math.cos(a * 1.9) * push * 0.4;
        const ay = -5.5 + Math.sin(a * 0.7 + 2) * push * 0.5;
        for (let q = 0; q < 3; q++) {
          const w = q === 0 ? wind.x : q === 1 ? wind.y : wind.z;
          const v = (now[j + q] - was[j + q]) * drag + w * STEP * (1 - drag) * (0.8 + 0.5 * t);
          was[j + q] = now[j + q];
          now[j + q] += v + (q === 0 ? ax : q === 1 ? ay : az) * h2;
        }
        // Near her it holds the way it leaves her.
        const hold = s.stiff * Math.pow(1 - t, 3) * 0.6;
        if (hold > 0.002) {
          now[j] += (p.x + d.x * seg * i - now[j]) * hold;
          now[j + 1] += (p.y + d.y * seg * i - now[j + 1]) * hold;
          now[j + 2] += (p.z + d.z * seg * i - now[j + 2]) * hold;
        }
      }
      // As long as it is, no longer: from her down, the lower end giving way.
      for (let r = 0; r < 2; r++) {
        for (let i = 1; i < POINTS; i++) {
          const j = j0 + i * 3;
          const x = now[j] - now[j - 3];
          const y = now[j + 1] - now[j - 2];
          const z = now[j + 2] - now[j - 1];
          const l = Math.hypot(x, y, z) || 1e-6;
          const pull = (seg - l) / l;
          const up = i === 1 || r === 1 ? 0 : 0.18; // (the last time through, only down: it never stretches)
          now[j - 3] -= x * pull * up;
          now[j - 2] -= y * pull * up;
          now[j - 1] -= z * pull * up;
          now[j] += x * pull * (1 - up);
          now[j + 1] += y * pull * (1 - up);
          now[j + 2] += z * pull * (1 - up);
          if (now[j + 1] < floor) {
            now[j + 1] = floor;
            was[j] += (now[j] - was[j]) * 0.4; // it drags
            was[j + 2] += (now[j + 2] - was[j + 2]) * 0.4;
          }
        }
      }
    });
  }

  // The shapes bent along the ropes, in her own space (so whatever moves her next moves them too).
  bend() {
    const f = this.frames;
    const inv = this.inverse.copy(this.root.matrixWorld).invert().elements;
    const P = this.pts ?? (this.pts = new Float32Array((POINTS + 2) * 3));
    const v = this.v;
    this.strips.forEach((s, k) => {
      for (let i = 0; i < POINTS; i++) {
        const j = (k * POINTS + i) * 3;
        const x = this.now[j];
        const y = this.now[j + 1];
        const z = this.now[j + 2];
        P[i * 3 + 3] = inv[0] * x + inv[4] * y + inv[8] * z + inv[12];
        P[i * 3 + 4] = inv[1] * x + inv[5] * y + inv[9] * z + inv[13];
        P[i * 3 + 5] = inv[2] * x + inv[6] * y + inv[10] * z + inv[14];
      }
      for (let q = 0; q < 3; q++) {
        P[q] = 2 * P[3 + q] - P[6 + q];
        P[(POINTS + 1) * 3 + q] = 2 * P[POINTS * 3 + q] - P[(POINTS - 1) * 3 + q];
      }
      v.set(this.side[k * 3], this.side[k * 3 + 1], this.side[k * 3 + 2]).transformDirection(this.bones[s.bone].matrixWorld);
      let ax = inv[0] * v.x + inv[4] * v.y + inv[8] * v.z;
      let ay = inv[1] * v.x + inv[5] * v.y + inv[9] * v.z;
      let az = inv[2] * v.x + inv[6] * v.y + inv[10] * v.z;
      for (let i = 0; i <= ROWS; i++) {
        const u = (i / ROWS) * (POINTS - 1);
        const a = Math.min(POINTS - 2, Math.floor(u));
        const t = u - a;
        const j = a * 3;
        const c0 = -0.5 * t + t * t - 0.5 * t * t * t;
        const c1 = 1 - 2.5 * t * t + 1.5 * t * t * t;
        const c2 = 0.5 * t + 2 * t * t - 1.5 * t * t * t;
        const c3 = -0.5 * t * t + 0.5 * t * t * t;
        const d0 = -0.5 + 2 * t - 1.5 * t * t;
        const d1 = -5 * t + 4.5 * t * t;
        const d2 = 0.5 + 4 * t - 4.5 * t * t;
        const d3 = -t + 1.5 * t * t;
        let tx = d0 * P[j] + d1 * P[j + 3] + d2 * P[j + 6] + d3 * P[j + 9];
        let ty = d0 * P[j + 1] + d1 * P[j + 4] + d2 * P[j + 7] + d3 * P[j + 10];
        let tz = d0 * P[j + 2] + d1 * P[j + 5] + d2 * P[j + 8] + d3 * P[j + 11];
        const tl = Math.hypot(tx, ty, tz) || 1;
        tx /= tl;
        ty /= tl;
        tz /= tl;
        // Across: carried down from the last cut, turning slowly, square to the rope.
        const dot = ax * tx + ay * ty + az * tz;
        ax -= tx * dot;
        ay -= ty * dot;
        az -= tz * dot;
        let l = Math.hypot(ax, ay, az);
        if (l < 1e-4) {
          ax = 1;
          ay = 0;
          az = 0;
          l = 1;
        }
        ax /= l;
        ay /= l;
        az /= l;
        const ox = ty * az - tz * ay;
        const oy = tz * ax - tx * az;
        const oz = tx * ay - ty * ax;
        const w = Math.sin(this.time * 0.6 + s.seed) * 0.045 * (s.wide ? 1 : 0); // each cut turns this much on the last
        ax += ox * w;
        ay += oy * w;
        az += oz * w;
        const o = (k * (ROWS + 1) + i) * 12;
        f[o] = c0 * P[j] + c1 * P[j + 3] + c2 * P[j + 6] + c3 * P[j + 9];
        f[o + 1] = c0 * P[j + 1] + c1 * P[j + 4] + c2 * P[j + 7] + c3 * P[j + 10];
        f[o + 2] = c0 * P[j + 2] + c1 * P[j + 5] + c2 * P[j + 8] + c3 * P[j + 11];
        f[o + 3] = ax;
        f[o + 4] = ay;
        f[o + 5] = az;
        // (out: away from her)
        f[o + 6] = -ox;
        f[o + 7] = -oy;
        f[o + 8] = -oz;
        f[o + 9] = tx;
        f[o + 10] = ty;
        f[o + 11] = tz;
      }
    });
    const { local: q, localN: n, row } = this;
    const p = this.position.array;
    const m = this.normal.array;
    for (let i = 0, j = 0; i < this.count; i++, j += 3) {
      const o = row[i] * 12;
      for (let c = 0; c < 3; c++) {
        p[j + c] = f[o + c] + f[o + 3 + c] * q[j] + f[o + 6 + c] * q[j + 1] + f[o + 9 + c] * q[j + 2];
        m[j + c] = f[o + 3 + c] * n[j] + f[o + 6 + c] * n[j + 1] + f[o + 9 + c] * n[j + 2];
      }
    }
    this.position.needsUpdate = true;
    this.normal.needsUpdate = true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
  }
}
