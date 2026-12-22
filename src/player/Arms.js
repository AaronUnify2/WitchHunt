// Tom's arms on whatever's in his hands (Dec 22; docs/PART_ONE_AUDIT.md G2):
// two hands and two sleeves (player/hands.js), four draw calls in the gun's own
// material, moved every frame. The hands go where the weapon goes; each sleeve
// runs from its wrist back to an elbow that stays with his body, off the bottom
// of the screen, so tipping the gun bends his wrists and not the picture.
//
// Holds, elbows and the reload's path: config.viewModel.hands.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildHand, buildSleeve } from './hands.js';

const SIDES = ['right', 'left'];
const ease = (t) => t * t * (3 - 2 * t);
const Z = new THREE.Vector3(0, 0, 1);

// Where the left hand is in a reload (pure): from the fore-end to the loading
// place (`load`) and down to his belt (`belt`), 0..1 each. p: 0..1 through it.
// A magazine is one trip; shells are a trip each, starting and ending at the gun.
export function reloadReach(p, style, out = {}) {
  const trip = (a, b) => ease(Math.max(0, Math.min(1, (p - a) / (b - a))));
  if (style === 'single') {
    out.load = 1;
    out.belt = trip(0.05, 0.42) * (1 - trip(0.5, 0.9));
    return out;
  }
  out.load = trip(0, 0.16) * (1 - trip(0.86, 1));
  out.belt = trip(0.16, 0.42) * (1 - trip(0.5, 0.76));
  return out;
}

// When in a reload the round or the magazine goes in (0..1).
export const reloadSeat = (style) => (style === 'single' ? 0.92 : 0.78);

// How far a fist turns round a shaft (along z, through ax, ay) to bring its
// wrist toward the elbow (pure; radians). All in weapon space.
export function shaftTurn(wx, wy, ex, ey, ax, ay, limit) {
  let d = Math.atan2(ey - ay, ex - ax) - Math.atan2(wy - ay, wx - ax);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return Math.max(-limit, Math.min(limit, d));
}

export class Arms {
  // root: the camera's weapon group; material: the steel's.
  constructor(cfg, root, material) {
    this.cfg = cfg;
    this.holds = {}; // weapon id -> { right, left }: { geometry, wrist }
    const made = new Map(); // the same hold on two guns is one mesh
    for (const [id, set] of Object.entries(cfg.holds)) {
      this.holds[id] = {};
      for (const which of ['right', 'left', 'bolt']) {
        if (!set[which]) continue;
        // Another weapon's name: its hold, moved along by `by` if there is one ([name, by]).
        const [name, by] = Array.isArray(set[which]) ? set[which] : [set[which], [0, 0, 0]];
        const hold = typeof name === 'string' ? cfg.holds[name][which] : name;
        const side = which === 'left' ? 'left' : 'right';
        if (!made.has(hold)) made.set(hold, buildHand({ ...hold, side }, cfg));
        const { geometry, wrist } = made.get(hold);
        const palm = new THREE.Vector3(...hold.at).sub(wrist).addScaledVector(new THREE.Vector3(...hold.palm).normalize(), 0.014); // just off the palm: where he'd carry something
        this.holds[id][which] = { geometry, palm, wrist: wrist.clone().add(new THREE.Vector3(...by)), shaft: hold.shaft ? by : null };
      }
    }
    this.geometries = [...made.values()].map((h) => h.geometry);
    this.arms = {};
    for (const side of SIDES) {
      const hand = new THREE.Mesh(this.geometries[0], material);
      const sleeve = new THREE.Mesh(buildSleeve(cfg, side), material);
      this.geometries.push(sleeve.geometry);
      for (const m of [hand, sleeve]) {
        m.frustumCulled = false;
        m.visible = false;
        root.add(m);
      }
      this.arms[side] = { hand, sleeve, off: new THREE.Vector3(), want: new THREE.Vector3(), local: new THREE.Vector3(), elbow: new THREE.Vector3(), dir: new THREE.Vector3(), turn: 0, roll: 0 };
    }
    // What the left hand brings up: a magazine, or a red shell (seen only while it does).
    const tint = (g, hex) => {
      const c = new THREE.Color(hex);
      const n = g.attributes.normal;
      const col = new Float32Array(n.count * 3);
      for (let i = 0; i < n.count; i++) {
        const v = cfg.light.base + cfg.light.top * n.getY(i) + cfg.light.side * n.getX(i);
        col.set([c.r * v, c.g * v, c.b * v], i * 3);
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      return g;
    };
    const L = cfg.loading;
    this.rounds = {
      magazine: tint(new THREE.BoxGeometry(...L.magazine.size), L.magazine.color),
      single: mergeGeometries([
        tint(new THREE.CylinderGeometry(0.0104, 0.0104, 0.05, 10).rotateX(Math.PI / 2).translate(0, 0, -0.008), L.shell.color),
        tint(new THREE.CylinderGeometry(0.0115, 0.0115, 0.016, 10).rotateX(Math.PI / 2).translate(0, 0, 0.024), L.shell.brass),
      ]),
    };
    this.geometries.push(this.rounds.magazine, this.rounds.single);
    this.round = new THREE.Mesh(this.rounds.magazine, material);
    this.round.frustumCulled = false;
    this.round.visible = false;
    root.add(this.round);
    this.roundAt = new THREE.Vector3();
    this.reach = {};
    this.back = new THREE.Quaternion();
    this.q = new THREE.Quaternion();
    this.m = new THREE.Matrix4();
    this.id = null;
  }

  hide() {
    this.round.visible = false;
    for (const side of SIDES) this.arms[side].hand.visible = this.arms[side].sleeve.visible = false;
  }

  // id: the weapon; carrier: the group its holds are measured in (hidden, and so
  // are his arms); pose: { zoom, drop (metres the whole lot is lowered), pump (metres
  // back), bolt (gunMotion.js boltPose, or null) and its knob (how far that has
  // moved, weapon space), reload: null or { p, style } }.
  update(dt, id, carrier, pose) {
    const holds = this.holds[id];
    const root = this.arms.right.hand.parent;
    let shown = Boolean(holds);
    for (let o = carrier; o && o !== root; o = o.parent) shown &&= o.visible;
    if (!shown) {
      this.hide();
      this.id = null;
      return;
    }
    const c = this.cfg;
    const fresh = this.id !== id;
    this.id = id;
    carrier.updateMatrix();
    this.m.copy(carrier.matrix);
    for (let o = carrier.parent; o && o !== root; o = o.parent) {
      o.updateMatrix();
      this.m.premultiply(o.matrix);
    }
    this.q.setFromRotationMatrix(this.m);
    this.back.copy(this.q).invert();
    for (const side of SIDES) {
      const arm = this.arms[side];
      const hold = holds[side];
      arm.hand.visible = arm.sleeve.visible = Boolean(hold);
      if (!hold) continue;
      arm.hand.geometry = hold.geometry;
      const e = c.elbows[id]?.[side] ?? c.elbow[side];
      const ea = c.elbowsAim[id]?.[side] ?? c.elbowAim[side];
      arm.elbow.set(e[0] + (ea[0] - e[0]) * pose.zoom, e[1] + (ea[1] - e[1]) * pose.zoom - pose.drop, e[2] + (ea[2] - e[2]) * pose.zoom);
      const at = arm.local.copy(hold.wrist);
      if (hold.shaft) {
        // A fist round a shaft turns on it, so the wrist follows his arm through a swing.
        const el = arm.dir.copy(arm.elbow).sub(carrier.position).applyQuaternion(this.back);
        const [ax, ay] = hold.shaft;
        const roll = shaftTurn(at.x, at.y, el.x, el.y, ax, ay, c.shaftTurn);
        arm.roll += (roll - arm.roll) * (fresh ? 1 : Math.min(1, c.follow * dt));
        const cos = Math.cos(arm.roll);
        const sin = Math.sin(arm.roll);
        const x = at.x - ax;
        const y = at.y - ay;
        at.x = ax + x * cos - y * sin;
        at.y = ay + x * sin + y * cos;
      } else arm.roll = 0;
      // Where this hand is off its hold: weapon space, then his body's.
      arm.want.set(0, 0, 0);
      let belt = 0;
      if (side === 'left') {
        if (pose.reload) {
          const r = reloadReach(pose.reload.p, pose.reload.style, this.reach);
          const load = c.loads[id] ?? c.load;
          arm.want.set(load[0], load[1], load[2]).multiplyScalar(r.load);
          belt = r.belt;
        }
        at.z += pose.pump ?? 0;
      } else if (pose.bolt?.hand > 0 && holds.bolt) {
        // Off the grip and onto the bolt's knob; the hand changes its shape on the way.
        const k = pose.bolt.hand;
        if (k > 0.5) arm.hand.geometry = holds.bolt.geometry;
        arm.want.subVectors(holds.bolt.wrist, hold.wrist).add(pose.knob).multiplyScalar(k);
      }
      // A reload eases over (it can start and stop at any moment); the bolt has its own timing.
      const soft = side === 'left' && !fresh ? Math.min(1, c.follow * dt) : 1;
      arm.off.lerp(arm.want, soft);
      arm.turn = belt ? arm.turn + (belt - arm.turn) * soft : arm.turn * (1 - soft);
      at.add(arm.off).applyMatrix4(this.m);
      if (side === 'left') at.addScaledVector(arm.dir.set(c.belt[0], c.belt[1], c.belt[2]), arm.turn);
      arm.hand.position.copy(at);
      arm.hand.quaternion.copy(this.q);
      if (arm.roll) arm.hand.rotateZ(arm.roll);
      if (side === 'left') {
        const r = pose.reload;
        const carrying = Boolean(r) && r.p < reloadSeat(r.style) && r.p > (r.style === 'single' ? 0.42 : 0.4);
        this.round.visible = carrying;
        if (carrying) {
          this.round.geometry = this.rounds[r.style];
          this.round.position.copy(at).add(this.roundAt.copy(hold.palm).applyQuaternion(this.q));
          this.round.quaternion.copy(this.q);
        }
      }
      // The sleeve: from the wrist to the elbow, stretched if his arm's right out.
      const d = arm.dir.subVectors(arm.elbow, at);
      const long = d.length();
      arm.sleeve.position.copy(at);
      arm.sleeve.quaternion.setFromUnitVectors(Z, d.divideScalar(long || 1));
      arm.sleeve.scale.z = Math.max(1, Math.min(1.6, long / c.sleeve.length));
    }
  }

  dispose() {
    for (const g of this.geometries) g.dispose();
  }
}
