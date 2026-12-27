// The shovel (Dec 27; Aaron: "update the aesthetic of the shovel... it no longer really fits the aesthetic of the game"): a
// round-point digging shovel that's been in a ranger station's garage for years. A pressed steel blade, dished, its point worn
// down and its lip bright, the steps rolled over at the shoulders, the crease running down out of the socket; what's left of
// its black enamel, rust in the creases and dry earth on it; a riveted socket; an ash shaft gone dark where it's held; a
// D-grip, its bar polished by hands. One shape for Tom's hand, the garage, the quad's rack, Earl's spade and the others about.
//
// Its frame, as in his hands (player/ViewModel.js): the shaft along z, the blade toward -z, its dished face up (+y). Metres.
// upright: stood on its point at y 0, the dished face to -z. Colours are baked in; `light` bakes the light in too (his hand
// has no lights). fine: his hand's, close to; otherwise about a third of the triangles.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const SHOVEL = { point: -0.868, shoulder: -0.6, socket: -0.425, shaft: 0.016, grip: 0.158, half: 0.097 };
export const SHOVEL_LONG = SHOVEL.grip + 0.0135 - SHOVEL.point;

const OUT_THERE = 0.55; // its colours out in the world, dimmed: his torch is right on them

const clamp = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const hash = (a, b, c) => {
  const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
// Soft noise, 0..1, about `s` cells to the metre.
function noise(x, y, s, seed) {
  const X = x * s;
  const Y = y * s;
  const i = Math.floor(X);
  const j = Math.floor(Y);
  const u = smooth(0, 1, X - i);
  const v = smooth(0, 1, Y - j);
  return lerp(lerp(hash(i, j, seed), hash(i + 1, j, seed), u), lerp(hash(i, j + 1, seed), hash(i + 1, j + 1, seed), u), v);
}
const rough = (x, y, s, seed) => 0.6 * noise(x, y, s, seed) + 0.4 * noise(x, y, s * 2.3, seed + 7);

// Rows of points joined into a smooth skin. paint(p, n) -> THREE.Color.
function skin(rows, wrap, paint, flip = false) {
  const cols = rows[0].length;
  const pos = rows.flat(2);
  const index = [];
  for (let i = 0; i + 1 < rows.length; i++) {
    for (let k = 0; k < (wrap ? cols : cols - 1); k++) {
      const a = i * cols + k;
      const b = i * cols + ((k + 1) % cols);
      if (flip) index.push(a, b, a + cols, b, b + cols, a + cols);
      else index.push(a, a + cols, b, b, a + cols, b + cols);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const n = g.attributes.normal;
  const col = new Float32Array(n.count * 3);
  for (let i = 0; i < n.count; i++) paint([pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], [n.getX(i), n.getY(i), n.getZ(i)]).toArray(col, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n.count * 2), 2));
  return g;
}

// A tube through [x, y, z, rx, ry] rings (rx across, ry the other way), closed at both ends.
function tube(rings, sides, paint) {
  const at = rings.map((r) => new THREE.Vector3(r[0], r[1], r[2]));
  const rows = [];
  const t = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const side = new THREE.Vector3();
  rings.forEach(([x, y, z, rx, ry = rx], i) => {
    t.subVectors(at[Math.min(at.length - 1, i + 1)], at[Math.max(0, i - 1)]).normalize();
    side.crossVectors(up, t).normalize();
    const v = new THREE.Vector3().crossVectors(t, side);
    const row = [];
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const c = Math.cos(a) * rx;
      const s = Math.sin(a) * ry;
      row.push([x + side.x * c + v.x * s, y + side.y * c + v.y * s, z + side.z * c + v.z * s]);
    }
    rows.push(row);
  });
  const cap = (i) => Array.from({ length: sides }, () => at[i].toArray());
  return skin([cap(0), ...rows, cap(at.length - 1)], true, paint, true);
}

// Half the blade's width, v from the shoulders (0) to the point (1): straight-sided, then round to a point that's worn blunt.
export function bladeHalf(v) {
  const corner = 1 - 0.1 * (1 - smooth(0, 0.1, v));
  return SHOVEL.half * corner * Math.pow(Math.max(0, 1 - Math.pow(clamp((v - 0.3) / 0.7), 2.1)), 0.62);
}

// piece: only its 'wood' or its 'iron' (for the places that colour a whole piece at once).
export function shovelGeometry({ look, light = null, fine = true, upright = false, piece = null }) {
  const c = Object.fromEntries(Object.entries(look).filter(([, v]) => typeof v === 'number').map(([k, v]) => [k, new THREE.Color(v)]));
  const seed = look.seed ?? 1;
  const worn = look.worn ?? 0.5; // how much of the enamel's gone
  const muddy = look.muddy ?? 0.5;
  const out = new THREE.Color();
  // sheen: how much a hard light catches it (baked: only in his hand).
  const lit = (n, sheen = 0) => {
    if (!light) return out.multiplyScalar(OUT_THERE);
    const hot = Math.max(0, n[0] * -0.35 + n[1] * 0.75 + n[2] * 0.56);
    return out.multiplyScalar(light(n[0], n[1], n[2]) + sheen * hot ** 10);
  };
  let parts = [];

  // ---- the blade ----
  const long = SHOVEL.shoulder - SHOVEL.point;
  const crease = (x, v) => 0.0135 * (1 - smooth(0.05, 0.62, v)) * Math.exp(-((x / lerp(0.017, 0.008, v)) ** 2));
  const height = (x, v) => {
    const u = x / SHOVEL.half;
    return 0.02 * u * u * (1 - 0.35 * v) + 0.016 * v * v - 0.004 + crease(x, v) - 0.004 * noise(x, v, 9, seed) * smooth(0.6, 1, v);
  };
  const face = (p, n, back) => {
    const [x, y, z] = p;
    const v = (SHOVEL.shoulder - z) / long;
    const edge = Math.min(bladeHalf(clamp(v)) - Math.abs(x), 0.05); // metres in from the rim
    const low = smooth(0.35, 1, v);
    const patch = rough(x, z, 30, seed);
    const scratch = noise(x * 5.5, z, 30, seed + 3); // run up and down the blade, as digging does
    // Enamel by the shoulders, worn through from the point up; under it brown old steel; the lip itself bright.
    out.copy(c.paint).multiplyScalar(0.9 + 0.3 * patch);
    const bare = smooth(0.4, 0.75, v * 1.15 + (patch - 0.5) * 0.7 + (scratch - 0.5) * 0.45 + (worn - 0.5) * 0.6 + 0.16 * (1 - smooth(0, 0.014, edge)));
    out.lerp(new THREE.Color().copy(c.steel).multiplyScalar(0.6 + 0.3 * scratch + 0.16 * low), bare);
    // Rust: a brown bloom at the wear line and down the crease, not spots.
    const line = Math.exp(-(((bare - 0.5) / 0.34) ** 2));
    const rust = clamp(line * 0.55 * smooth(0.3, 0.7, rough(x, z, 24, seed + 11)) + 0.5 * (1 - smooth(0, 0.014, Math.abs(Math.abs(x) - lerp(0.02, 0.011, v)))) * (1 - smooth(0.25, 0.65, v)) + (back ? 0.12 : 0));
    out.lerp(c.rust, rust);
    const lip = (1 - smooth(0.002, 0.007 + 0.006 * scratch, edge)) * smooth(0.3, 0.55, v);
    out.lerp(c.edge, lip * 0.85);
    // Earth dried on in one patch down the dish, thinning to a stain at its edges.
    const dish = 1 - smooth(0.25, 0.85, Math.abs(x) / SHOVEL.half);
    const mud = back ? 0.45 : 1;
    const dirt = smooth(0.42, 0.8, dish * 0.55 + (rough(x, z, 20, seed + 23) - 0.5) * 0.8 + 0.35 * (1 - Math.abs(v - 0.55) / 0.45) + (muddy - 0.5) * 0.7) * mud * (1 - lip);
    out.lerp(new THREE.Color().copy(c.earth).multiplyScalar(0.8 + 0.35 * noise(x, z, 60, seed + 29)), dirt * 0.8);
    // Dark where the crease meets the dish, and under the rolled steps.
    const near = Math.abs(Math.abs(x) - lerp(0.02, 0.01, v));
    out.multiplyScalar(1 - 0.4 * (1 - smooth(0, 0.012, near)) * (1 - smooth(0.2, 0.6, v)));
    out.multiplyScalar(1 - 0.35 * (1 - smooth(0, 0.06, v)) * (y > 0.02 ? 0.3 : 1));
    return lit(n, bare * (1 - dirt) * (1 - rust) * 0.55);
  };
  const across = fine ? 30 : 12;
  const down = fine ? 32 : 12;
  const thick = 0.0014;
  const vs = Array.from({ length: down + 1 }, (_, i) => 1 - (1 - i / down) ** 1.25);
  const sheet = (dy) => {
    const rows = [];
    // The steps: the shoulders rolled forward for a boot, not where the socket runs in.
    const turns = fine ? [1.5, 1.1, 0.7, 0.35] : [1.4, 0.7];
    const r = 0.0085;
    const xs = (v) => Array.from({ length: across + 1 }, (_, k) => bladeHalf(v) * Math.sin(((k / across) * 2 - 1) * Math.PI / 2 * 0.94) / Math.sin(Math.PI / 2 * 0.94));
    for (const a of turns) {
      rows.push(xs(0).map((x) => {
        const roll = smooth(0.019, 0.03, Math.abs(x));
        const R = r - dy * 0.9;
        return [x, height(x, 0) + dy + roll * (R * (1 - Math.cos(a)) + (a > 1.4 ? 0.004 : 0)), SHOVEL.shoulder + roll * R * Math.sin(a)];
      }));
    }
    for (const v of vs) rows.push(xs(v).map((x) => [x, height(x, v) + dy, SHOVEL.shoulder - long * v]));
    return rows;
  };
  const top = sheet(thick);
  const under = sheet(-thick);
  parts.push(skin(top, false, (p, n) => face(p, n, false), true));
  parts.push(skin(under, false, (p, n) => face(p, n, true)));
  // The rim: round the outside, one sheet to the other.
  const ring = (rows) => [...rows.map((r) => r[0]), ...rows.at(-1).slice(1), ...rows.map((r) => r.at(-1)).reverse().slice(1), ...rows[0].slice(1, -1).reverse()];
  parts.push(skin([ring(top), ring(under)], true, (p, n) => {
    const v = (SHOVEL.shoulder - p[2]) / long;
    out.copy(c.steel).lerp(c.edge, smooth(0.3, 0.6, v)).lerp(c.rust, 0.5 * (1 - smooth(0.05, 0.4, v)));
    return lit(n, 0.3);
  }));

  // ---- the socket: out of the crease, round, up the shaft ----
  const sides = fine ? 16 : 8;
  const iron = (p, n) => {
    const patch = rough(p[0] + p[1], p[2], 60, seed + 31);
    out.copy(c.paint).multiplyScalar(0.8 + 0.5 * patch).lerp(c.steel, 0.55 * smooth(0.5, 0.75, patch + worn * 0.2)).lerp(c.rust, 0.7 * smooth(0.55, 0.8, rough(p[0] - p[1], p[2], 80, seed + 5)));
    if (p[2] > SHOVEL.socket - 0.005) out.multiplyScalar(0.72); // the mouth of it, against the wood
    return lit(n, 0.2);
  };
  const S = SHOVEL.shoulder;
  const sr = SHOVEL.shaft;
  parts.push(tube([
    [0, 0.0035, S - 0.085, 0.003, 0.002], [0, 0.0045, S - 0.055, 0.009, 0.0055], [0, 0.0035, S - 0.02, 0.0145, 0.0105], [0, 0.0015, S + 0.02, 0.0175, 0.0155],
    [0, 0, S + 0.055, sr + 0.0028], [0, 0, S + 0.11, sr + 0.0026], [0, 0, SHOVEL.socket - 0.006, sr + 0.0026], [0, 0, SHOVEL.socket - 0.004, sr + 0.004], [0, 0, SHOVEL.socket, sr + 0.004], [0, 0, SHOVEL.socket + 0.0005, sr - 0.001],
  ], sides, iron));
  // Two rivets through it.
  for (const z of [S + 0.075, S + 0.135]) {
    for (const s of [-1, 1]) {
      const g = tube([[0, 0, s * (sr + 0.001), 0.0052], [0, 0, s * (sr + 0.0045), 0.0046], [0, 0, s * (sr + 0.0058), 0.002]], 8, (p, n) => {
        out.copy(c.steel).multiplyScalar(0.85);
        return lit([n[0], n[2], -n[1]], 0.3);
      });
      parts.push(g.rotateX(-Math.PI / 2).translate(0, 0, z)); // built along z, stood up out of the socket
    }
  }

  if (piece === 'wood') parts = []; // (geometry never drawn holds nothing)
  const ironwork = parts.length;

  // ---- the shaft ----
  const wood = (dark) => (p, n) => {
    const a = Math.atan2(p[1], p[0]);
    const grain = noise(a * 0.9, p[2] * 0.07, 9, seed + 41);
    const fleck = noise(a * 2, p[2] * 0.35, 40, seed + 43);
    out.copy(c.wood).multiplyScalar(0.6 + 0.5 * grain + 0.22 * fleck);
    // Dark and smooth where it's held (his two hands, and the grip), grey and dry between.
    const held = Math.max(dark, Math.exp(-(((p[2] + 0.26) / 0.085) ** 2)), Math.exp(-(((p[2] - 0.0) / 0.08) ** 2)));
    out.lerp(c.hand, 0.62 * held);
    const split = smooth(0.93, 0.98, noise(a * 1.6, p[2] * 0.12, 11, seed + 47));
    out.multiplyScalar(1 - 0.45 * split);
    if (p[2] < SHOVEL.socket + 0.02) out.lerp(c.rust, 0.35 * (1 - smooth(SHOVEL.socket, SHOVEL.socket + 0.02, p[2]))); // stained by the iron
    return lit(n, 0.12 * held);
  };
  const N = fine ? 26 : 5;
  const shaft = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const z = lerp(SHOVEL.socket - 0.012, 0.072, t);
    shaft.push([0, 0, z, sr * (1 + 0.06 * smooth(0.85, 1, t)), sr * (1 - 0.04 * smooth(0.85, 1, t))]);
  }
  parts.push(tube(shaft, sides, wood(0)));

  // ---- the D-grip: the wood split and bent out to a bar, a strap of steel over each end ----
  const G = SHOVEL.grip;
  for (const s of [-1, 1]) {
    parts.push(tube([
      [s * 0.004, 0, 0.055, 0.011, 0.0145], [s * 0.012, 0, 0.078, 0.0105, 0.0135], [s * 0.026, 0, 0.098, 0.0095, 0.0125], [s * 0.041, 0, 0.115, 0.0088, 0.012],
      [s * 0.05, 0, 0.134, 0.0085, 0.012], [s * 0.052, 0, G, 0.008, 0.0125], [s * 0.052, 0, G + 0.012, 0.0072, 0.0105],
    ], fine ? 12 : 6, wood(0.35)));
    parts.push(turned(tube([[0, 0, -0.0035, 0.008], [0, 0, -0.003, 0.0095], [0, 0, 0.0012, 0.0095], [0, 0, 0.0034, 0.006]], fine ? 12 : 6, (p, n) => {
      out.copy(c.steel).multiplyScalar(0.7);
      return lit([s * n[2], n[1], 0], 0.3);
    }), s, s * 0.0615, G)); // the bar's end caps
  }
  parts.push(turned(tube([[0, 0, -0.056, 0.0118], [0, 0, -0.03, 0.0134], [0, 0, 0, 0.014], [0, 0, 0.03, 0.0134], [0, 0, 0.056, 0.0118]], fine ? 14 : 7, (p, n) => {
    const grain = noise(Math.atan2(p[1], p[0]), p[2] * 0.1, 9, seed + 51);
    out.copy(c.wood).multiplyScalar(0.7 + 0.35 * grain).lerp(c.hand, 0.7);
    return lit([n[2], n[1], 0], 0.22);
  }), 1, 0, G));

  if (piece === 'iron') parts.length = ironwork;
  const g = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  if (upright) g.rotateX(-Math.PI / 2).translate(0, -SHOVEL.point, 0);
  g.computeBoundingSphere();
  return g;
}

// Something built along z, laid along x at (x, 0, z), its far end to s.
function turned(g, s, x, z) {
  return g.rotateY((s * Math.PI) / 2).translate(x, 0, z);
}
