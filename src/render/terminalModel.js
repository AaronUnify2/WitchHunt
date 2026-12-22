// The alien terminal (Part Two, Aaron: "an alien terminal on a trailer behind the quad"): a low pod on two glowing
// hubs with a drawbar, hitched behind the quad the greys rebuilt; at home its legs drop, its mast goes up and its
// screen opens (world/Terminal.js). In the alien quad's own chitin and neon (config.alienQuad.look). No lights.
//
// The game's vehicle frame: front (the drawbar) at -z, y up, the origin on the ground under its axle.
// buildTerminal(cfg, look) returns { root, setUp(k), roll(d), turn(a), draw(dt, state), pick(origin, dir), dispose }.
//   setUp: 0 folded for the road, 1 stood up. turn: which way the screen faces, from +z. pick: which of the three
//   pictures a ray meets (0..2), or -1.
// The screen is three pictures and nothing else: a hook, a shield, a flit, each a small moving line drawing that
// fills with light as he earns it.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const W = 480;
const H = 180;
const TAU = Math.PI * 2;

const box = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  return g.translate(x, y, z);
};

function merged(parts) {
  const c = new THREE.Color();
  const list = parts.map(([g0, hex]) => {
    const g = g0.index ? g0.toNonIndexed() : g0;
    if (g !== g0) g0.dispose();
    g.deleteAttribute('uv');
    const n = g.attributes.normal;
    const col = new Float32Array(n.count * 3);
    for (let i = 0; i < n.count; i++) c.set(hex).multiplyScalar(0.72 + 0.28 * (n.getY(i) * 0.5 + 0.5)).toArray(col, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  });
  const out = mergeGeometries(list);
  list.forEach((g) => g.dispose());
  return out;
}

const plain = (list) => {
  const bare = list.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    if (n !== g) g.dispose();
    n.deleteAttribute('uv');
    return n;
  });
  const out = mergeGeometries(bare);
  bare.forEach((g) => g.dispose());
  return out;
};

export function buildTerminal(cfg, look) {
  const root = new THREE.Group();
  root.name = 'alien terminal';
  const lambert = new THREE.MeshLambertMaterial({ vertexColors: true });
  const neon = new THREE.MeshBasicMaterial({ color: new THREE.Color(look.vein).multiplyScalar(look.glow ?? 2) });
  const violet = new THREE.MeshBasicMaterial({ color: new THREE.Color(look.veinB).multiplyScalar(look.glow ?? 2) });
  const K = look;
  const add = (geo, mat, parent = root) => {
    const m = new THREE.Mesh(geo, mat);
    parent.add(m);
    return m;
  };
  // The pod: a low ribbed carapace between the hubs, the drawbar out of its nose.
  const shell = new THREE.SphereGeometry(0.62, 18, 10, 0, TAU, 0, Math.PI / 2).scale(0.85, 0.5, 1.25).translate(0, 0.44, 0);
  add(merged([
    [box(0.86, 0.14, 1.42, 0, 0.38, 0), K.frame],
    [shell, K.chitin],
    ...[-0.42, -0.14, 0.14, 0.42].map((z) => [box(0.9 - Math.abs(z) * 0.5, 0.035, 0.05, 0, 0.72 - Math.abs(z) * 0.16, z), K.body]),
    [box(1.24, 0.07, 0.09, 0, 0.33, 0.1), K.metal],
    [box(0.08, 0.07, 1.0, 0, 0.4, -1.12), K.metal],
    [box(0.16, 0.1, 0.14, 0, 0.42, -1.6), K.chitin],
  ]), lambert);
  const vein = (pts, r = 0.012) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 20, r, 5, false);
  add(plain([-1, 1].flatMap((s) => [vein([[s * 0.44, 0.47, -0.7], [s * 0.5, 0.52, 0], [s * 0.44, 0.47, 0.7]]), vein([[s * 0.05, 0.45, -0.7], [s * 0.05, 0.46, -1.55]], 0.008)])), neon);
  // The hubs: glowing rings on dark tyres (they roll).
  const wheels = [-1, 1].map((s) => {
    const w = new THREE.Group();
    w.position.set(s * 0.66, 0.3, 0.1);
    add(merged([[new THREE.TorusGeometry(0.22, 0.085, 8, 22).rotateY(Math.PI / 2), 0x14171a], ...[0, 1, 2].map((i) => [box(0.05, 0.4, 0.05, 0, 0, 0, (i * Math.PI) / 3), K.metal])]), lambert, w);
    add(new THREE.TorusGeometry(0.13, 0.014, 5, 22).rotateY(Math.PI / 2), neon, w);
    root.add(w);
    return w;
  });
  // Four legs, folded up along its sides, down to the ground when it's stood up.
  const legs = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => {
    const leg = new THREE.Group();
    leg.position.set(sx * 0.44, 0.42, sz * 0.58);
    add(merged([[box(0.07, 0.6, 0.07, 0, -0.3, 0), K.chitin], [box(0.2, 0.04, 0.2, 0, -0.6, 0), K.metal]]), lambert, leg);
    leg.userData = { sx, sz };
    root.add(leg);
    return leg;
  });
  // The mast, and the screen on it.
  const mast = new THREE.Group();
  mast.position.set(0, 0.68, 0);
  root.add(mast);
  const post = add(merged([[box(0.1, 1, 0.1, 0, 0.5, 0), K.chitin], [box(0.18, 0.06, 0.18, 0, 0.98, 0), K.metal]]), lambert, mast);
  const postVein = add(box(0.02, 0.9, 0.02, 0, 0.5, 0.056), violet, mast);
  const head = new THREE.Group();
  mast.add(head);
  const SW = cfg.screen[0];
  const SH = cfg.screen[1];
  add(merged([[box(SW + 0.14, SH + 0.12, 0.05, 0, 0, -0.035), K.chitin], [box(SW + 0.2, 0.05, 0.09, 0, SH / 2 + 0.07, -0.02), K.metal], [box(SW + 0.2, 0.05, 0.09, 0, -SH / 2 - 0.07, -0.02), K.metal]]), lambert, head);
  const canvas = typeof document === 'undefined' ? null : document.createElement('canvas');
  if (canvas) {
    canvas.width = W;
    canvas.height = H;
  }
  const g = canvas?.getContext('2d') ?? null;
  const tex = canvas ? new THREE.CanvasTexture(canvas) : null;
  if (tex) tex.colorSpace = THREE.SRGBColorSpace;
  const screenMat = new THREE.MeshBasicMaterial({ map: tex, color: 0xffffff });
  const screen = add(new THREE.PlaneGeometry(SW, SH), screenMat, head);
  screen.position.z = 0.002;

  let time = 0;
  let since = 1;
  const api = {
    root,
    screen,
    setUp(k) {
      const e = k * k * (3 - 2 * k);
      const drop = Math.min(1, e * 2);
      const rise = Math.max(0, e * 2 - 1);
      for (const leg of legs) {
        const { sx, sz } = leg.userData;
        leg.rotation.x = -sz * (1 - drop) * 1.45;
        leg.rotation.z = sx * 0.16 * drop;
      }
      const h = 0.12 + (cfg.mast - 0.12) * rise;
      post.scale.y = h;
      postVein.scale.y = h;
      head.position.set(0, h + SH / 2 - (1 - rise) * SH * 0.45, 0.04);
      head.rotation.x = -Math.PI / 2 + (Math.PI / 2 - 0.1) * rise; // lying on its back for the road
      head.scale.x = 0.55 + 0.45 * rise;
    },
    turn(a) {
      mast.rotation.y = a;
    },
    roll(d) {
      for (const w of wheels) w.rotation.x += d / 0.3;
    },
    // state: { fills: [0..1 of each], owned: [bool], at (looked at, -1 none), on (0 dark) }.
    draw(dt, state) {
      time += dt;
      since += dt;
      if (!g || since < 1 / 14) return;
      since = 0;
      drawScreen(g, time, state, look);
      tex.needsUpdate = true;
    },
    pick(origin, dir) {
      screen.updateWorldMatrix(true, false);
      const inv = new THREE.Matrix4().copy(screen.matrixWorld).invert();
      const o = new THREE.Vector3(origin.x, origin.y, origin.z).applyMatrix4(inv);
      const d = new THREE.Vector3(dir.x, dir.y, dir.z).transformDirection(inv);
      if (o.z <= 0 || d.z >= -1e-3) return -1;
      const t = -o.z / d.z;
      const x = o.x + d.x * t;
      const y = o.y + d.y * t;
      if (Math.abs(y) > SH * 0.75 || Math.abs(x) > SW * 0.55) return -1;
      return Math.max(0, Math.min(2, Math.floor((x / SW + 0.5) * 3)));
    },
    dispose() {
      root.removeFromParent();
      root.traverse((o) => o.geometry?.dispose());
      for (const m of [lambert, neon, violet, screenMat]) m.dispose();
      tex?.dispose();
    },
  };
  api.setUp(0);
  return api;
}

// ---- the three pictures ------------------------------------------------------------------------------

// A small standing figure at (x, y: its feet), h tall; lean: radians; arms: up (1) or by its sides (0).
function figure(g, x, y, h, lean = 0, arms = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(lean);
  g.beginPath();
  g.arc(0, -h * 0.88, h * 0.12, 0, TAU);
  g.moveTo(0, -h * 0.76);
  g.lineTo(0, -h * 0.4);
  g.lineTo(-h * 0.14, 0);
  g.moveTo(0, -h * 0.4);
  g.lineTo(h * 0.14, 0);
  g.moveTo(-h * 0.2, -h * (arms ? 0.95 : 0.42));
  g.lineTo(0, -h * 0.66);
  g.lineTo(h * 0.2, -h * (arms ? 0.95 : 0.42));
  g.stroke();
  g.restore();
}

const PICTURES = [
  // The hook: a line out to a tree, and he's there.
  (g, t) => {
    const c = t % 2.4;
    const out = Math.min(1, c / 0.5);
    const pull = Math.max(0, Math.min(1, (c - 0.7) / 0.6));
    g.beginPath();
    g.moveTo(118, 144);
    g.lineTo(118, 34);
    for (const [y, w] of [[62, 24], [46, 18], [32, 11]]) {
      g.moveTo(118 - w, y + 14);
      g.lineTo(118, y - 6);
      g.lineTo(118 + w, y + 14);
    }
    g.stroke();
    const x = 32 + pull * 66;
    figure(g, x, 144, 50, pull > 0 && pull < 1 ? 0.45 : 0);
    if (c < 1.35) {
      g.beginPath();
      g.moveTo(x + 8, 112);
      g.lineTo(x + 8 + (116 - x - 8) * out, 112 - 28 * out);
      g.stroke();
    }
  },
  // The shield: round him; it bursts, and they're thrown off.
  (g, t) => {
    const c = t % 2.6;
    const burst = Math.max(0, Math.min(1, (c - 1.3) / 0.45));
    figure(g, 80, 128, 50);
    g.save();
    g.globalAlpha *= 1 - burst;
    g.beginPath();
    g.arc(80, 102, 38 + burst * 34, 0, TAU);
    g.stroke();
    g.restore();
    const near = c < 1.3 ? Math.min(1, c / 1.1) : 1 - burst;
    figure(g, 28 + near * 10 - burst * 8, 134, 38, -0.6 * burst, 1);
    figure(g, 132 - near * 10 + burst * 8, 134, 38, 0.6 * burst, 1);
  },
  // The flit: straight through something big.
  (g, t) => {
    const c = t % 2.2;
    const go = Math.max(0, Math.min(1, (c - 0.5) / 0.28));
    g.save();
    g.lineWidth *= 1.25;
    figure(g, 82, 144, 92, go >= 1 ? 0.2 * Math.min(1, (c - 0.78) / 0.25) : 0, 1);
    g.restore();
    const x = 22 + go * 114;
    figure(g, x, 144, 50, go > 0 && go < 1 ? 0.5 : 0);
    if (go > 0 && c < 1.3) {
      g.save();
      g.globalAlpha *= 1 - Math.max(0, (c - 0.78) / 0.52);
      g.beginPath();
      for (const y of [106, 118, 130]) {
        g.moveTo(26, y);
        g.lineTo(x - 12, y);
      }
      g.stroke();
      g.restore();
    }
  },
];

// Each fills with light from the bottom as it's earned; full, it shines; his already, it stays lit and steady.
export function drawScreen(g, time, { fills, owned, at = -1, on = 1 }, look) {
  const hex = `#${new THREE.Color(look.vein).getHexString()}`;
  g.globalAlpha = 1;
  g.fillStyle = '#04100e';
  g.fillRect(0, 0, W, H);
  if (on <= 0) return;
  for (let i = 0; i < 3; i++) {
    const x = i * 160;
    const mine = owned[i];
    const f = mine ? 1 : Math.max(0, Math.min(1, fills[i] ?? 0));
    const ready = !mine && f >= 1;
    g.save();
    g.globalAlpha = on;
    g.beginPath();
    g.rect(x + 8, 10, 144, 160);
    g.clip();
    const top = 170 - 160 * f;
    const glow = g.createLinearGradient(0, 170, 0, 10);
    glow.addColorStop(0, hex);
    glow.addColorStop(1, '#0c3a33');
    g.globalAlpha = on * (mine ? 0.16 : ready ? 0.42 + 0.16 * Math.sin(time * 4) : 0.34);
    g.fillStyle = glow;
    g.fillRect(x + 8, top, 144, 170 - top);
    if (!mine && f > 0 && f < 1) {
      g.globalAlpha = on * 0.9;
      g.fillStyle = '#dffff6';
      g.fillRect(x + 8, top - 1, 144, 2);
    }
    g.translate(x, 0);
    g.globalAlpha = on * (mine || ready ? 1 : 0.45);
    g.strokeStyle = mine ? '#dffff6' : ready ? '#f2fffb' : hex;
    g.lineWidth = 3.2;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    PICTURES[i](g, time + i * 0.7);
    g.restore();
    g.globalAlpha = on * (i === at ? 1 : 0.4);
    g.strokeStyle = i === at ? '#dffff6' : hex;
    g.lineWidth = i === at ? 5 : 2;
    g.strokeRect(x + 8, 10, 144, 160);
    if (mine) {
      // His: a solid bar of light along its foot.
      g.globalAlpha = on;
      g.fillStyle = '#dffff6';
      g.fillRect(x + 20, 158, 120, 5);
    }
  }
  g.globalAlpha = 1;
}
