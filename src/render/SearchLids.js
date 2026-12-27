// What can be searched stands a little open; what's been searched is left wide open (Dec 22, the text audit;
// Aaron's "show it instead"). Each search in a place's data can have an `ajar`:
//   { kind, x, y, z, yaw, w, h, d, color }
// in the place's own frame (y: metres above the floor there; yaw: the way it opens, degrees as the frame's). kind:
//  - 'box': a carton, tin or footlocker, its lid off the back edge;
//  - 'drawer': a drawer out of whatever it's set against;
//  - 'door': a cupboard's or a cooler's door, hung on one side (`frame`: a glass one, just its frame; `shelves`: what's
//    behind it is the room's own, seen past it).
// hinge: 'right': a door hung on its other side. rest: how far open it waits, if not as its kind does. made: (Dec 27) the
// name of its model in its place's made file, its lid's the same + 'Lid': dress(made) puts them on it (render/rooms.js).
// One small mesh or two each, no light, no collider.
//
// init(scene, searches, place(ajar) -> { x, y, z, yaw } (world: lidPlace()), wide(id) at once); update(dt, wide(id), near).

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { frameToWorld, frameYaw } from '../world/clearingFrame.js';

const HOLLOW = 0x070605;
const REST = { box: 0.34, drawer: 0.22, door: 0.3 }; // how far open it waits: radians, or a share of the drawer's depth
const WIDE = { box: 1.95, drawer: 0.78, door: 1.85 };

function painted(geometry, hex, k = 1) {
  const g = geometry.toNonIndexed();
  geometry.dispose();
  g.deleteAttribute('uv');
  const c = new THREE.Color(hex).multiplyScalar(k);
  const n = g.getAttribute('position').count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

const slab = (w, h, d, x, y, z, hex, k = 1) => painted(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex, k);

// An open-topped box, dark inside: its bottom at y 0, its front at z = front.
function tray(w, h, d, front, hex) {
  const t = 0.015;
  const mid = front - d / 2;
  return [
    slab(w - t, 0.01, d - t, 0, 0.012, mid, HOLLOW),
    slab(w, h, t, 0, h / 2, front - t / 2, hex),
    slab(w, h, t, 0, h / 2, front - d + t / 2, hex, 0.85),
    slab(t, h, d, -w / 2 + t / 2, h / 2, mid, hex, 0.9),
    slab(t, h, d, w / 2 - t / 2, h / 2, mid, hex, 0.9),
  ];
}

// Where an `ajar` stands in the world: its place's frame, and floorAt(x, z) (world) for the floor under it.
export function lidPlace(frame, floorAt) {
  return (a) => {
    const w = frameToWorld(frame, a.x, a.z);
    return { x: w.x, y: floorAt(w.x, w.z) + a.y, z: w.z, yaw: frameYaw(frame, a.yaw) };
  };
}

// Near enough to a place to see how its lids stand (metres past its clearing's edge).
export function nearLids(p, frame, past = 45) {
  return Math.hypot(p.x - frame.x, p.z - frame.z) < frame.radius + past;
}

// How open a lid of `kind` is, `t` 0 (as found) to 1 (searched). Pure.
export function lidOpen(kind, t, rest = REST[kind]) {
  return rest + (WIDE[kind] - rest) * t;
}

export class SearchLids {
  init(scene, searches, place, wide = () => false) {
    this.group = new THREE.Group();
    this.material = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.lids = [];
    for (const s of searches) {
      const a = s.ajar;
      if (!a) continue;
      const at = place(a);
      const root = new THREE.Group();
      root.position.set(at.x, at.y, at.z);
      root.rotation.y = at.yaw;
      const hinge = new THREE.Group();
      root.add(hinge);
      const mesh = (parts, parent) => {
        const m = new THREE.Mesh(mergeGeometries(parts), this.material);
        parts.forEach((g) => g.dispose());
        parent.add(m);
      };
      const { w, h, d } = a;
      if (a.kind === 'box') {
        mesh(tray(w, h, d, d / 2, a.color), root);
        hinge.position.set(0, h, -d / 2);
        mesh([slab(w + 0.02, 0.03, d + 0.02, 0, 0.015, d / 2, a.color, 1.08)], hinge);
      } else if (a.kind === 'drawer') {
        mesh([...tray(w * 0.94, h * 0.8, d, 0, a.color), slab(w, h, 0.02, 0, h / 2, 0.005, a.color, 1.05), slab(w * 0.22, 0.025, 0.03, 0, h * 0.55, 0.03, 0x24211d)], hinge);
      } else {
        const side = a.hinge === 'right' ? -1 : 1;
        hinge.position.set((-w / 2) * side, 0, 0.01);
        const handle = slab(0.03, 0.16, 0.035, (w - 0.07) * side, h * 0.52, 0.02, 0x24211d);
        if (a.frame) {
          // Dec 24: a glass door: its frame, and what's behind it seen through it.
          const t = 0.06;
          mesh([slab(t, h, 0.035, t / 2, h / 2, 0, a.color), slab(t, h, 0.035, w - t / 2, h / 2, 0, a.color), slab(w, t, 0.035, w / 2, t / 2, 0, a.color), slab(w, t, 0.035, w / 2, h - t / 2, 0, a.color), handle], hinge);
        } else {
          if (!a.shelves) mesh([slab(w * 0.96, h * 0.96, 0.006, 0, h / 2, 0, HOLLOW)], root);
          mesh([slab(w, h, 0.028, (w / 2) * side, h / 2, 0, a.color), handle], hinge);
        }
      }
      const lid = { id: s.id, kind: a.kind, rest: a.rest, side: a.hinge === 'right' ? -1 : 1, d, hinge, root, made: a.made, t: wide(s.id) ? 1 : 0 };
      this.lids.push(lid);
      this.pose(lid);
      this.group.add(root);
    }
    scene.add(this.group);
  }

  // The made models (buildRoom's), in place of the plain boxes.
  dress(made) {
    for (const lid of this.lids ?? []) {
      if (!made.meshes[lid.made]) continue;
      for (const [parent, name] of [[lid.root, lid.made], [lid.hinge, `${lid.made}Lid`]]) {
        for (const old of parent.children.filter((o) => o.isMesh)) {
          old.removeFromParent();
          old.geometry.dispose();
        }
        const mesh = new THREE.Mesh(made.meshes[name].geometry, made.material);
        mesh.castShadow = mesh.receiveShadow = true;
        parent.add(mesh);
      }
    }
  }

  pose(lid) {
    const open = lidOpen(lid.kind, lid.t, lid.rest);
    if (lid.kind === 'box') lid.hinge.rotation.x = -open;
    else if (lid.kind === 'drawer') lid.hinge.position.z = open * lid.d;
    else lid.hinge.rotation.y = -open * lid.side;
  }

  // near: false: out of sight, left as it is.
  update(dt, wide, near = true) {
    this.show(near);
    if (!near) return;
    for (const lid of this.lids ?? []) {
      const want = wide(lid.id) ? 1 : 0;
      if (lid.t === want) continue;
      const step = dt / 0.35;
      lid.t = want > lid.t ? Math.min(1, lid.t + step) : Math.max(0, lid.t - step);
      this.pose(lid);
    }
  }

  show(on) {
    if (this.group) this.group.visible = on;
  }

  dispose() {
    this.group?.removeFromParent();
    this.group?.traverse((o) => o.geometry?.dispose());
    this.material?.dispose();
  }
}
