// A small software painter for figures (Dec 22: the zombies redrawn; zombieFigure.js is what it draws). One frame at a
// time: rounded shapes (tapered limbs, ellipsoids and a lofted torso) are posed in three dimensions and drawn into a
// little depth buffer, so an arm held out at the viewer foreshortens, a far leg goes behind the near one, and every
// angle agrees with the others. Then each covered texel is painted once, by its shape's material: which part of the
// palette it belongs to and how light it is. The picture and its palette mask are written together from the same
// texel, so they can't disagree. No canvas and no WebGL: plain arrays (it runs in the tests too).
//
// View space, in texels: x right, y up from the ground, z toward the viewer.

// What a texel is. FIXED keeps its own colour; the rest are painted grey and coloured in by the renderer. A forearm is
// both sleeve and skin (long sleeves or short, per zombie).
export const FIXED = 0;
export const SHIRT = 1;
export const TROUSERS = 2;
export const HAIR = 3;
export const SKIN = 4;
export const FOREARM = 5;

// Each part's place in the mask: r shirt, g trousers, b hair, a skin.
const MASK = [
  [0, 0, 0, 0],
  [255, 0, 0, 0],
  [0, 255, 0, 0],
  [0, 0, 255, 0],
  [0, 0, 0, 255],
  [255, 0, 0, 255],
];

// The bake's light: from the upper left and in front (as the trees' and the old sprites').
const LIGHT = norm([-0.5, 0.72, 0.52]);

export function norm(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

export function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

export class FigurePainter {
  constructor(width, height, ground) {
    this.w = width;
    this.h = height;
    this.ground = ground; // the row the ground's at
    const n = width * height;
    this.z = new Float32Array(n);
    this.id = new Int16Array(n);
    this.nx = new Float32Array(n);
    this.ny = new Float32Array(n);
    this.lu = new Float32Array(n);
    this.lv = new Float32Array(n);
    this.lw = new Float32Array(n);
    this.rgb = new Uint8Array(n * 3);
    this.part = new Uint8Array(n);
    this.prims = [];
    // What a material reads and writes: u, v, w (where on the shape: see each one), nx, ny, nz (the normal), x, y
    // (texel); part, r, g, b (0-255, for FIXED), tone (how light, 1 = as lit).
    this.s = { u: 0, v: 0, w: 0, x: 0, y: 0, part: SHIRT, r: 0, g: 0, b: 0, tone: 1 };
  }

  begin() {
    this.z.fill(-1e9);
    this.id.fill(-1);
    this.prims.length = 0;
    this.x0 = this.w;
    this.x1 = -1;
    this.y0 = this.h;
    this.y1 = -1;
  }

  // Register a shape. mat(s): paints it. cut(u, v, w): true where it's torn away. group: shapes of one group don't
  // outline each other (an arm's two halves). Returns its index.
  add(mat, group = 0, cut = null) {
    this.prims.push({ mat, group, cut });
    return this.prims.length - 1;
  }

  // The rows and columns a box covers, clipped to the frame: [col0, col1, row0, row1].
  span(x0, x1, y0, y1) {
    const c0 = Math.max(0, Math.floor(x0));
    const c1 = Math.min(this.w - 1, Math.ceil(x1));
    const r0 = Math.max(0, Math.floor(this.ground - y1 - 1));
    const r1 = Math.min(this.h - 1, Math.ceil(this.ground - y0));
    if (c0 < this.x0) this.x0 = c0;
    if (c1 > this.x1) this.x1 = c1;
    if (r0 < this.y0) this.y0 = r0;
    if (r1 > this.y1) this.y1 = r1;
    return [c0, c1, r0, r1];
  }

  // A tapered limb from a (radius ra) to b (radius rb), round at both ends. front: the way its w faces (u across,
  // v 0..1 along it).
  limb(a, ra, b, rb, front, mat, group = 0, cut = null) {
    const id = this.add(mat, group, cut);
    let dx = b[0] - a[0];
    let dy = b[1] - a[1];
    let dz = b[2] - a[2];
    const L = Math.hypot(dx, dy, dz) || 1e-4;
    dx /= L;
    dy /= L;
    dz /= L;
    const U = norm(cross([dx, dy, dz], front));
    const W = cross(U, [dx, dy, dz]);
    const k = (rb - ra) / L;
    const A = 1 - dz * dz * (1 + k * k);
    const big = Math.max(ra, rb);
    const [c0, c1, r0, r1] = this.span(Math.min(a[0] - ra, b[0] - rb), Math.max(a[0] + ra, b[0] + rb), Math.min(a[1] - ra, b[1] - rb), Math.max(a[1] + ra, b[1] + rb));
    const { z: Z, w: width, ground } = this;
    const flat = Math.hypot(dx, dy) || 1e-6; // how much of it lies across the view
    for (let r = r0; r <= r1; r++) {
      const y = ground - r - 0.5;
      const my = y - a[1];
      for (let c = c0; c <= c1; c++) {
        const mx = c + 0.5 - a[0];
        if (Math.abs(mx * dy - my * dx) > big * flat + big * (1 - flat)) continue; // clear of its line
        let best = -1e9;
        let kind = 0;
        const s0 = mx * dx + my * dy;
        const m2 = mx * mx + my * my;
        if (A > 0.02) {
          const rr = ra + k * s0;
          const B = -(s0 * dz + rr * k * dz);
          const D = B * B - A * (m2 - s0 * s0 - rr * rr);
          if (D >= 0) {
            const t = (Math.sqrt(D) - B) / A;
            const s = s0 + t * dz;
            if (s >= 0 && s <= L) {
              best = t;
              kind = 1;
            }
          }
        }
        const qa = ra * ra - m2;
        if (qa > 0) {
          const t = Math.sqrt(qa);
          if (t > best) {
            best = t;
            kind = 2;
          }
        }
        const ex = c + 0.5 - b[0];
        const ey = y - b[1];
        const qb = rb * rb - ex * ex - ey * ey;
        if (qb > 0) {
          const t = Math.sqrt(qb) + b[2] - a[2];
          if (t > best) {
            best = t;
            kind = 3;
          }
        }
        if (kind === 0) continue;
        const zz = a[2] + best;
        const i = r * width + c;
        if (zz <= Z[i]) continue;
        const s = s0 + best * dz;
        let nx;
        let ny;
        let nz;
        if (kind === 1) {
          nx = mx - dx * s;
          ny = my - dy * s;
          nz = best - dz * s;
          const l = Math.hypot(nx, ny, nz) || 1;
          nx = nx / l - k * dx;
          ny = ny / l - k * dy;
          nz = nz / l - k * dz;
        } else if (kind === 2) {
          nx = mx / ra;
          ny = my / ra;
          nz = best / ra;
        } else {
          nx = ex / rb;
          ny = ey / rb;
          nz = (zz - b[2]) / rb;
        }
        const u = nx * U[0] + ny * U[1] + nz * U[2];
        const v = s < 0 ? 0 : s > L ? 1 : s / L;
        const w = nx * W[0] + ny * W[1] + nz * W[2];
        if (cut && cut(u, v, w)) continue;
        this.put(i, id, zz, nx, ny, u, v, w);
      }
    }
  }

  // An ellipsoid: centre, its three axes (unit) and its radii along them. u, v, w: where on the unit sphere.
  ball(c, U, V, W, ru, rv, rw, mat, group = 0, cut = null) {
    const id = this.add(mat, group, cut);
    const hx = Math.hypot(U[0] * ru, V[0] * rv, W[0] * rw);
    const hy = Math.hypot(U[1] * ru, V[1] * rv, W[1] * rw);
    const [c0, c1, r0, r1] = this.span(c[0] - hx, c[0] + hx, c[1] - hy, c[1] + hy);
    const ux = U[0] / ru;
    const uy = U[1] / ru;
    const uz = U[2] / ru;
    const vx = V[0] / rv;
    const vy = V[1] / rv;
    const vz = V[2] / rv;
    const wx = W[0] / rw;
    const wy = W[1] / rw;
    const wz = W[2] / rw;
    const A = uz * uz + vz * vz + wz * wz;
    const { z: Z, w: width, ground } = this;
    for (let r = r0; r <= r1; r++) {
      const my = ground - r - 0.5 - c[1];
      for (let col = c0; col <= c1; col++) {
        const mx = col + 0.5 - c[0];
        const pu = mx * ux + my * uy;
        const pv = mx * vx + my * vy;
        const pw = mx * wx + my * wy;
        const B = pu * uz + pv * vz + pw * wz;
        const D = B * B - A * (pu * pu + pv * pv + pw * pw - 1);
        if (D < 0) continue;
        const t = (Math.sqrt(D) - B) / A;
        const zz = c[2] + t;
        const i = r * width + col;
        if (zz <= Z[i]) continue;
        const u = pu + t * uz;
        const v = pv + t * vz;
        const w = pw + t * wz;
        if (cut && cut(u, v, w)) continue;
        let nx = u * ux + v * vx + w * wx;
        let ny = u * uy + v * vy + w * wy;
        const nz = u * uz + v * vz + w * wz;
        const l = Math.hypot(nx, ny, nz) || 1;
        nx /= l;
        ny /= l;
        this.put(i, id, zz, nx, ny, u, v, w);
      }
    }
  }

  // The torso: ellipses of changing width and depth up an axis. o: where v = 0 is; V the axis (unit), len the length
  // from v = 0 to v = 1; U across it (to the figure's left) and W its front. rings: { data: [half width, half depth, how
  // far forward its middle is] at each of steps + 1 even heights from v = from to from + span }. v0..v1: how much of it's
  // drawn. slope: how much higher (in v) the left side is than the right. u and w: -1..1 round it; v up it.
  loft(o, U, V, W, len, rings, v0, v1, slope, mat, group = 0, cut = null) {
    const id = this.add(mat, group, cut);
    const { data, from, steps } = rings;
    const per = steps / rings.span;
    // Its box, from a few of its rings.
    let bx0 = 1e9;
    let bx1 = -1e9;
    let by0 = 1e9;
    let by1 = -1e9;
    for (let i = 0; i <= 8; i++) {
      const v = v0 + ((v1 - v0) * i) / 8;
      const j = Math.max(0, Math.min(steps, Math.round((v - from) * per))) * 3;
      const hx = Math.hypot(U[0] * data[j], W[0] * data[j + 1]) + 1;
      const hy = Math.hypot(U[1] * data[j], W[1] * data[j + 1]) + 1 + Math.abs(slope) * len;
      const x = o[0] + V[0] * v * len + W[0] * data[j + 2];
      const y = o[1] + V[1] * v * len + W[1] * data[j + 2];
      if (x - hx < bx0) bx0 = x - hx;
      if (x + hx > bx1) bx1 = x + hx;
      if (y - hy < by0) by0 = y - hy;
      if (y + hy > by1) by1 = y + hy;
    }
    const [c0, c1, r0, r1] = this.span(bx0, bx1, by0, by1);
    const { z: Z, w: width, ground } = this;
    const vz = V[2] / len;
    const tries = Math.abs(V[2]) < 0.2 ? 2 : Math.abs(V[2]) < 0.45 ? 3 : 5;
    const lean = slope / 12;
    // How far each side of its line it can reach, so what's clear of it costs nothing.
    const flat = Math.hypot(V[0], V[1]) || 1e-6;
    const px = -V[1] / flat;
    const py = V[0] / flat;
    const pU = U[0] * px + U[1] * py;
    const pW = W[0] * px + W[1] * py;
    const play = 1 + 14 * Math.abs(V[2]) + Math.abs(slope) * len;
    const uz = U[2];
    const wz = W[2];
    const e = per / len;
    for (let r = r0; r <= r1; r++) {
      const my = ground - r - 0.5 - o[1];
      for (let c = c0; c <= c1; c++) {
        const mx = c + 0.5 - o[0];
        const pv = (mx * V[0] + my * V[1]) / len;
        const f0 = (pv - from) * per;
        const j0 = (f0 < 0 ? 0 : f0 > steps ? steps : f0 | 0) * 3;
        if (Math.abs(mx * px + my * py - pW * data[j0 + 2]) > Math.abs(pU) * data[j0] + Math.abs(pW) * data[j0 + 1] + play) continue;
        const pu = mx * U[0] + my * U[1];
        const pw = mx * W[0] + my * W[1];
        // Settle on the depth: the ring at this height, where the ray meets it, the ring there...
        let t = 0;
        let v = pv;
        let D = 0;
        let j = 0;
        let a = 1;
        let b = 1;
        let au = 0;
        let aw = 0;
        for (let k = 0; k < tries; k++) {
          v = pv + t * vz - lean * (pu + t * uz);
          let f = (v - from) * per;
          f = f < 0 ? 0 : f > steps ? steps : f;
          j = f | 0;
          f -= j;
          j *= 3;
          a = 1 / (data[j] + (data[j + 3] - data[j]) * f);
          b = 1 / (data[j + 1] + (data[j + 4] - data[j + 1]) * f);
          au = pu * a;
          aw = (pw - data[j + 2] - (data[j + 5] - data[j + 2]) * f) * b;
          const bu = uz * a;
          const bw = wz * b;
          const A = bu * bu + bw * bw + 1e-9;
          const B = au * bu + aw * bw;
          D = B * B - A * (au * au + aw * aw - 1);
          t = ((D > 0 ? Math.sqrt(D) : 0) - B) / A;
        }
        if (D < 0 || v < v0 || v > v1) continue;
        const zz = o[2] + t;
        const i = r * width + c;
        if (zz <= Z[i]) continue;
        const u = au + t * uz * a;
        const w = aw + t * wz * b;
        if (cut !== null && cut(u, v, w)) continue;
        // Its normal, with the slope of the body's outline there.
        const gu = u * a;
        const gw = w * b;
        const gv = -(u * gu * (data[j + 3] - data[j]) + w * gw * (data[j + 4] - data[j + 1]) + gw * (data[j + 5] - data[j + 2])) * e;
        const nx = gu * U[0] + gw * W[0] + gv * V[0];
        const ny = gu * U[1] + gw * W[1] + gv * V[1];
        const nz = gu * uz + gw * wz + gv * V[2];
        const l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
        this.put(i, id, zz, nx * l, ny * l, u, v, w);
      }
    }
  }

  put(i, id, z, nx, ny, u, v, w) {
    this.z[i] = z;
    this.id[i] = id;
    this.nx[i] = nx;
    this.ny[i] = ny;
    this.lu[i] = u;
    this.lv[i] = v;
    this.lw[i] = w;
  }

  // Paint every covered texel: its material, the light on it, and the shade of whatever's in front of or above it.
  paint() {
    const { z: Z, id: ID, prims, s, w, x0, x1, y0, y1 } = this;
    for (let r = y0; r <= y1; r++) {
      for (let c = x0; c <= x1; c++) {
        const i = r * w + c;
        const id = ID[i];
        if (id < 0) continue;
        const p = prims[id];
        const nx = this.nx[i];
        const ny = this.ny[i];
        const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
        const d = Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]);
        let light = 0.54 + 0.12 * ny + 0.55 * d;
        // Shaded from above by what's nearer (a chin over a throat, an arm over the ribs), and a dark line where
        // one shape passes in front of another.
        const z = Z[i];
        let dark = 0;
        if (r > 1) dark += over(Z[i - 2 * w] - z) * 0.3;
        if (r > 3) dark += over(Z[i - 4 * w] - z) * 0.24;
        if (r > 2 && c > 1) dark += over(Z[i - 3 * w - 2] - z) * 0.2;
        if (c > 0) dark += over(Z[i - 1] - z) * 0.1;
        if (c < w - 1) dark += over(Z[i + 1] - z) * 0.16;
        light *= 1 - dark;
        let line = 0;
        if (r > 0) line = Math.max(line, this.edge(i - w, z, p.group));
        if (c > 0) line = Math.max(line, this.edge(i - 1, z, p.group));
        if (c < w - 1) line = Math.max(line, this.edge(i + 1, z, p.group));
        if (r < this.h - 1) line = Math.max(line, this.edge(i + w, z, p.group));
        light *= 1 - 0.45 * line;
        s.u = this.lu[i];
        s.v = this.lv[i];
        s.w = this.lw[i];
        s.x = c;
        s.y = r;
        s.tone = 1;
        p.mat(s);
        let k = light * s.tone;
        k = k < 0.1 ? 0.1 : k > 1 ? 1 : k;
        this.part[i] = s.part;
        const j = i * 3;
        if (s.part === FIXED) {
          this.rgb[j] = s.r * k;
          this.rgb[j + 1] = s.g * k;
          this.rgb[j + 2] = s.b * k;
        } else {
          this.rgb[j] = this.rgb[j + 1] = this.rgb[j + 2] = 255 * k;
        }
      }
    }
  }

  // 1 where the neighbour at i is another body part well in front of depth z.
  edge(i, z, group) {
    const id = this.id[i];
    if (id < 0 || this.prims[id].group === group) return 0;
    return this.z[i] - z > 2.2 ? 1 : 0;
  }

  // Is this view-space point on the surface that shows there (not behind something)? slack: how far under is fine.
  shows(p, slack) {
    const c = Math.floor(p[0]);
    const r = Math.floor(this.ground - p[1]);
    if (c < 0 || r < 0 || c >= this.w || r >= this.h) return false;
    const i = r * this.w + c;
    return this.id[i] >= 0 && this.z[i] - p[2] < slack;
  }

  // A touch of the brush straight onto the painted frame, texel-crisp: a w x h block with its top left at (x, row),
  // in a fixed colour, only over what's already there. rgb: [r, g, b].
  dab(x, row, width, height, rgb) {
    for (let r = row; r < row + height; r++) {
      for (let c = x; c < x + width; c++) {
        if (c < 0 || r < 0 || c >= this.w || r >= this.h) continue;
        const i = r * this.w + c;
        if (this.id[i] < 0) continue;
        this.part[i] = FIXED;
        this.rgb[i * 3] = rgb[0];
        this.rgb[i * 3 + 1] = rgb[1];
        this.rgb[i * 3 + 2] = rgb[2];
      }
    }
  }

  // The same, over nothing too: something thin hanging past the outline (a tongue).
  paintOver(x, row, width, height, rgb) {
    for (let r = Math.max(0, row); r < Math.min(this.h, row + height); r++) {
      for (let c = Math.max(0, x); c < Math.min(this.w, x + width); c++) {
        this.id[r * this.w + c] = Math.max(0, this.id[r * this.w + c]);
        this.span(c, c, this.ground - r, this.ground - r);
      }
    }
    this.dab(x, row, width, height, rgb);
  }

  // Darken what's painted within r texels of (x, row).
  smudge(x, row, rx, ry, k) {
    for (let r = Math.floor(row - ry); r <= Math.ceil(row + ry); r++) {
      for (let c = Math.floor(x - rx); c <= Math.ceil(x + rx); c++) {
        if (c < 0 || r < 0 || c >= this.w || r >= this.h) continue;
        const i = r * this.w + c;
        if (this.id[i] < 0) continue;
        const e = ((c + 0.5 - x) / rx) ** 2 + ((r + 0.5 - row) / ry) ** 2;
        if (e > 1) continue;
        const f = k + (1 - k) * e * e;
        for (let q = i * 3; q < i * 3 + 3; q++) this.rgb[q] *= f;
      }
    }
  }

  // Copy the frame into the atlas's picture and mask (bottom row first, as a DataTexture wants) with its top left at
  // (ox, oy) from the atlas's top. The colour's spread two texels past the outline with no opacity, so the
  // mipmaps don't blend in black round the edges far off.
  write(map, mask, atlasW, atlasH, ox, oy) {
    const { w, h, id: ID, rgb, part } = this;
    const x0 = Math.max(0, this.x0 - 2);
    const x1 = Math.min(w - 1, this.x1 + 2);
    const y0 = Math.max(0, this.y0 - 2);
    const y1 = Math.min(h - 1, this.y1 + 2);
    for (let r = y0; r <= y1; r++) {
      let to = ((atlasH - 1 - (oy + r)) * atlasW + ox + x0) * 4;
      for (let c = x0; c <= x1; c++, to += 4) {
        let i = r * w + c;
        let alpha = 255;
        if (ID[i] < 0) {
          i = this.nearest(c, r);
          if (i < 0) continue;
          alpha = 0;
        }
        map[to] = rgb[i * 3];
        map[to + 1] = rgb[i * 3 + 1];
        map[to + 2] = rgb[i * 3 + 2];
        map[to + 3] = alpha;
        const m = MASK[part[i]];
        mask[to] = m[0];
        mask[to + 1] = m[1];
        mask[to + 2] = m[2];
        mask[to + 3] = m[3];
      }
    }
  }

  // A covered texel within two of (c, r), or -1.
  nearest(c, r) {
    const { w, h, id: ID } = this;
    const i = r * w + c;
    if (c > 0 && ID[i - 1] >= 0) return i - 1;
    if (c < w - 1 && ID[i + 1] >= 0) return i + 1;
    if (r > 0 && ID[i - w] >= 0) return i - w;
    if (r < h - 1 && ID[i + w] >= 0) return i + w;
    if (c > 1 && ID[i - 2] >= 0) return i - 2;
    if (c < w - 2 && ID[i + 2] >= 0) return i + 2;
    if (r > 1 && ID[i - 2 * w] >= 0) return i - 2 * w;
    if (r < h - 2 && ID[i + 2 * w] >= 0) return i + 2 * w;
    return -1;
  }
}

// How much a neighbour this much nearer the viewer shades you.
function over(dz) {
  return dz < 1.2 ? 0 : dz > 7 ? 1 : (dz - 1.2) / 5.8;
}
