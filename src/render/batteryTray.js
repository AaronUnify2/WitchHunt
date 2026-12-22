// The empty battery tray (Dec 22, the text audit; Aaron's "show it instead"): one look on everything that wants a
// car battery (Earl's scanner, the outpost's machine gun, its floodlights' generator): an open tray, and a red and
// a black clamp hanging out of it on their leads. Seen once, it's known everywhere, so nothing has to say "it needs
// a battery". Fitted: the battery sits in it with the clamps on its posts.
//
// new BatteryTray({ x, y, z, yaw, colors }): group to add to the scene; setFitted(on); dispose().

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const COLORS = { tray: 0x2c3032, hollow: 0x0a0a0a, red: 0x7a1a12, black: 0x141414, jaw: 0x5a4a30, case: 0x1a1c1e, top: 0x26282a, post: 0x5a5e60 };
const W = 0.36; // the tray
const D = 0.24;
const H = 0.13;

function painted(geometry, hex) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  if (g !== geometry) geometry.dispose();
  g.deleteAttribute('uv');
  const c = new THREE.Color(hex);
  const n = g.getAttribute('position').count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

const box = (w, h, d, x, y, z, hex, rx = 0, rz = 0) => painted(new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateZ(rz).translate(x, y, z), hex);

// A lead through `pts`, and the clamp on its end: two jaws and a sprung handle, pointing `down` (hanging) or up on a post.
function lead(pts, hex, c, hanging) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  const [x, y, z] = pts[pts.length - 1];
  const s = hanging ? -1 : 1;
  return [
    painted(new THREE.TubeGeometry(curve, 12, 0.011, 5, false), hex),
    box(0.03, 0.075, 0.018, x - 0.013, y + s * 0.03, z, hex, 0, s * 0.18),
    box(0.03, 0.075, 0.018, x + 0.013, y + s * 0.03, z, hex, 0, -s * 0.18),
    box(0.045, 0.05, 0.022, x, y + s * 0.08, z, c.jaw),
  ];
}

export class BatteryTray {
  constructor({ x, y, z, yaw = 0, colors = {} }) {
    const c = { ...COLORS, ...colors };
    this.group = new THREE.Group();
    this.group.position.set(x, y, z);
    this.group.rotation.y = yaw;
    this.material = new THREE.MeshLambertMaterial({ vertexColors: true });
    const t = 0.014;
    const mesh = (parts) => {
      const m = new THREE.Mesh(mergeGeometries(parts), this.material);
      parts.forEach((g) => g.dispose());
      this.group.add(m);
      return m;
    };
    this.tray = mesh([
      box(W, 0.012, D, 0, 0.006, 0, c.hollow),
      box(W, H, t, 0, H / 2, -D / 2, c.tray),
      box(W, H, t, 0, H / 2, D / 2, c.tray),
      box(t, H, D, -W / 2, H / 2, 0, c.tray),
      box(t, H, D, W / 2, H / 2, 0, c.tray),
    ]);
    // Hanging over the front edge, one either side.
    this.loose = mesh([
      ...lead([[-0.06, 0.03, -0.05], [-0.09, H + 0.05, 0.05], [-0.1, H + 0.02, D / 2 + 0.05], [-0.105, 0.02, D / 2 + 0.07]], c.red, c, true),
      ...lead([[0.06, 0.03, -0.05], [0.09, H + 0.05, 0.05], [0.1, H + 0.02, D / 2 + 0.05], [0.115, -0.02, D / 2 + 0.07]], c.black, c, true),
    ]);
    this.battery = mesh([
      box(0.3, 0.19, 0.19, 0, 0.105, 0, c.case),
      box(0.3, 0.02, 0.19, 0, 0.21, 0, c.top),
      box(0.03, 0.03, 0.03, -0.1, 0.23, 0.04, c.post),
      box(0.03, 0.03, 0.03, 0.1, 0.23, 0.04, c.post),
      ...lead([[-0.17, 0.03, -0.06], [-0.18, 0.24, -0.04], [-0.14, 0.33, 0.02], [-0.1, 0.23, 0.04]], c.red, c, false),
      ...lead([[0.17, 0.03, -0.06], [0.18, 0.24, -0.04], [0.14, 0.33, 0.02], [0.1, 0.23, 0.04]], c.black, c, false),
    ]);
    this.setFitted(false);
  }

  setFitted(on) {
    this.loose.visible = !on;
    this.battery.visible = Boolean(on);
  }

  dispose() {
    this.group.removeFromParent();
    for (const m of [this.tray, this.loose, this.battery]) m.geometry.dispose();
    this.material.dispose();
  }
}
