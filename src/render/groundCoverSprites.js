// The forest floor's sprites, drawn in code at load (Dec 22; Aaron: art
// stays in code), in the trees' painted style (treeSprites.js): lit from the
// upper left, dark at the foot so a tuft sits in the ground. Eight pieces in
// one atlas, four across and two down, in world/groundCover.js's order: tall
// grass, grass, dry grass, a fern, dead stalks, a low plant, and (drawn from
// above, they lie flat) fallen leaves and twigs with needles.
//
// Returned as plain pixels rather than a canvas: a canvas loses the colour
// under its clear pixels, and the grass would get dark rims from far off.

import * as THREE from 'three';
import { css, makeCanvas } from './proceduralTextures.js';
import { PIECES } from '../world/groundCover.js';

export const COVER_COLUMNS = 4;
export const COVER_ROWS = 2;

// look: config.groundCover.look.
export function makeCoverAtlas(look, rng) {
  const s = look.cell;
  const { canvas, ctx } = makeCanvas(s * COVER_COLUMNS, s * COVER_ROWS);
  const draw = { tall: drawTall, grass: drawGrass, dry: drawDry, fern: drawFern, stalks: drawStalks, plant: drawPlant, leaves: drawLeaves, twigs: drawTwigs };
  PIECES.forEach((name, i) => {
    ctx.save();
    ctx.translate((i % COVER_COLUMNS) * s, Math.floor(i / COVER_COLUMNS) * s);
    ctx.beginPath();
    ctx.rect(2, 0, s - 4, s);
    ctx.clip();
    draw[name](ctx, s, look, rng.fork(`cover-${name}`));
    ctx.restore();
  });
  return pixelsTexture(ctx, canvas.width, canvas.height, s);
}

// The canvas as a DataTexture, each cell's clear pixels filled with its mean colour.
function pixelsTexture(ctx, w, h, s) {
  const src = ctx.getImageData(0, 0, w, h).data;
  const data = new Uint8Array(w * h * 4);
  for (let cy = 0; cy < h; cy += s) {
    for (let cx = 0; cx < w; cx += s) {
      let r = 0;
      let g = 0;
      let b = 0;
      let n = 1;
      for (let y = cy; y < cy + s; y++) {
        for (let x = cx; x < cx + s; x++) {
          const k = (y * w + x) * 4;
          if (src[k + 3] < 200) continue;
          r += src[k];
          g += src[k + 1];
          b += src[k + 2];
          n++;
        }
      }
      for (let y = cy; y < cy + s; y++) {
        for (let x = cx; x < cx + s; x++) {
          const k = (y * w + x) * 4;
          const to = ((h - 1 - y) * w + x) * 4; // flipped: v runs up
          const solid = src[k + 3] >= 60;
          data[to] = solid ? src[k] : r / n;
          data[to + 1] = solid ? src[k + 1] : g / n;
          data[to + 2] = solid ? src[k + 2] : b / n;
          data[to + 3] = src[k + 3];
        }
      }
    }
  }
  const texture = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

function mix(a, b, t) {
  const f = (sh) => Math.round(((a >> sh) & 255) + (((b >> sh) & 255) - ((a >> sh) & 255)) * t);
  return (f(16) << 16) | (f(8) << 8) | f(0);
}

// One blade: a tapering curve from the foot to a tip that bends over.
function blade(ctx, x, y, dx, dy, width, dark, color) {
  const tx = x + dx;
  const ty = y - dy;
  const mx = x + dx * 0.25;
  const my = y - dy * 0.72;
  const g = ctx.createLinearGradient(x, y, tx, ty);
  g.addColorStop(0, css(dark));
  g.addColorStop(0.35, css(mix(dark, color, 0.55)));
  g.addColorStop(1, css(color));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - width / 2, y);
  ctx.quadraticCurveTo(mx - width / 2, my, tx, ty);
  ctx.quadraticCurveTo(mx + width / 2, my, x + width / 2, y);
  ctx.closePath();
  ctx.fill();
}

// A tuft: dark blades behind, lit ones in front, brighter on the left (the moon side).
function tuft(ctx, s, look, rng, o) {
  for (let i = 0; i < o.count; i++) {
    const back = i < o.count * 0.45;
    const t = rng.range(-1, 1);
    const x = s / 2 + t * s * o.foot;
    const lean = t * 0.75 + rng.range(-0.45, 0.45);
    const tall = s * rng.range(o.height[0], o.height[1]) * (1 - Math.abs(t) * 0.35);
    const reach = Math.max(-x + 4, Math.min(s - 4 - x, lean * s * o.spread));
    const lit = rng.chance(0.62 - t * 0.3);
    const color = back ? look.grassDark : rng.chance(o.straw) ? rng.pick(look.straw) : lit ? rng.pick(look.grassLit) : rng.pick(look.grass);
    blade(ctx, x, s, reach, tall, rng.range(o.width[0], o.width[1]) * s, look.foot, color);
  }
}

function drawTall(ctx, s, look, rng) {
  tuft(ctx, s, look, rng, { count: 74, foot: 0.3, height: [0.5, 0.97], spread: 0.3, width: [0.016, 0.028], straw: 0.22 });
  // A few seed heads standing over it.
  for (let i = 0; i < 5; i++) {
    const x = s * rng.range(0.32, 0.68);
    const tx = Math.max(8, Math.min(s - 8, x + s * rng.range(-0.18, 0.18)));
    const ty = s * rng.range(0.03, 0.14);
    const color = rng.pick(look.straw);
    stem(ctx, x, s, tx, ty, s * 0.008, color);
    for (let k = 0; k < 9; k++) oval(ctx, tx + (x - tx) * k * 0.012 + rng.range(-3, 3), ty + k * s * 0.012, s * 0.014, s * 0.006, rng.range(0.9, 2.2), color);
  }
}

function drawGrass(ctx, s, look, rng) {
  tuft(ctx, s, look, rng, { count: 60, foot: 0.34, height: [0.35, 0.94], spread: 0.32, width: [0.018, 0.034], straw: 0.1 });
}

function drawDry(ctx, s, look, rng) {
  tuft(ctx, s, look, rng, { count: 46, foot: 0.28, height: [0.3, 0.92], spread: 0.42, width: [0.012, 0.024], straw: 0.85 });
}

function drawFern(ctx, s, look, rng) {
  // Fronds fanned out of one crown, the outer ones arching over: gaps between them, the back ones dark.
  const fan = [-0.34, 0.4, -0.12, 0.2, -0.95, 0.9, -0.66, 0.62, 0.04];
  fan.forEach((lean, f) => {
    const back = f < 4;
    const t = lean + rng.range(-0.05, 0.05);
    const side = t < 0 ? -1 : 1;
    const reach = s * 0.47 * Math.min(1, Math.abs(t) + 0.08) * side;
    const rise = s * (0.93 - Math.abs(t) * 0.42) * (f === 8 ? 0.72 : rng.range(0.88, 1));
    const base = !back && rng.chance(0.3) ? rng.pick(look.fernBrown) : rng.pick(look.fern);
    const x0 = s / 2;
    const x1 = x0 + reach;
    const y1 = s - rise + Math.abs(t) * s * 0.22;
    const cx = x0 + reach * 0.35;
    const cy = s - rise * 1.12;
    const at = (u) => [(1 - u) * (1 - u) * x0 + 2 * u * (1 - u) * cx + u * u * x1, (1 - u) * (1 - u) * s + 2 * u * (1 - u) * cy + u * u * y1];
    const dark = back ? 0.62 : 0.15;
    const steps = 19;
    ctx.strokeStyle = css(mix(base, look.foot, 0.6));
    ctx.lineWidth = s * 0.009;
    ctx.beginPath();
    for (let k = 0; k <= steps; k++) {
      const [px, py] = at(k / steps);
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    for (let k = 4; k <= steps; k++) {
      const u = k / steps;
      const [px, py] = at(u);
      const [qx, qy] = at(Math.min(1, u + 0.05));
      const a = k === steps ? Math.atan2(y1 - cy, x1 - cx) : Math.atan2(qy - py, qx - px);
      const len = s * 0.075 * Math.pow(1 - u, 0.6) + 2.5;
      for (const way of [-1, 1]) {
        const lit = way * side < 0 ? 0 : 0.18; // the upper row catches the light
        const c = mix(base, look.foot, Math.min(0.85, dark + lit + (1 - u) * 0.3));
        oval(ctx, px + Math.cos(a + way * 1.15) * len * 0.62, py + Math.sin(a + way * 1.15) * len * 0.62, len * 0.6, Math.max(1.6, len * 0.17), a + way * 1.15, c);
      }
    }
  });
}

function drawStalks(ctx, s, look, rng) {
  tuft(ctx, s, look, rng, { count: 24, foot: 0.22, height: [0.14, 0.42], spread: 0.3, width: [0.012, 0.022], straw: 0.7 });
  for (let i = 0; i < 6; i++) {
    const x = s * (0.3 + i * 0.075 + rng.range(-0.02, 0.02));
    const tx = Math.max(14, Math.min(s - 14, x + s * rng.range(-0.16, 0.16)));
    const ty = s * rng.range(0.05, 0.32);
    const color = rng.pick(look.stalk);
    stem(ctx, x, s, tx, ty, s * 0.013, color);
    // A dead flower head, and a curled leaf or two up the stem.
    for (let k = 0; k < 14; k++) oval(ctx, tx + rng.range(-1, 1) * s * 0.028, ty + rng.range(-0.6, 1) * s * 0.035, s * 0.012, s * 0.007, rng.range(0, 3), k % 3 ? color : look.stalkDark);
    for (let k = 0; k < 3; k++) {
      const u = rng.range(0.25, 0.8);
      const px = x + (tx - x) * u * u;
      const py = s + (ty - s) * u;
      const side = rng.chance(0.5) ? 1 : -1;
      oval(ctx, px + side * s * 0.028, py + s * 0.012, s * 0.03, s * 0.009, side * 0.6, rng.pick(look.stalk));
    }
  }
}

function drawPlant(ctx, s, look, rng) {
  for (let i = 0; i < 26; i++) {
    const back = i < 10;
    const a = -Math.PI / 2 + rng.range(-1.25, 1.25);
    const d = s * rng.range(0.2, back ? 0.62 : 0.5);
    const x = s / 2 + Math.cos(a) * d * 0.85;
    const y = s + Math.sin(a) * d * 1.15;
    stem(ctx, s / 2, s, x, y, s * 0.008, look.foot);
    const color = back ? look.plantDark : rng.chance(0.16) ? rng.pick(look.plantTurned) : rng.pick(look.plant);
    leaf(ctx, x, y, s * rng.range(0.14, 0.2), a + rng.range(-0.7, 0.7), color, look, 0.62);
  }
}

// Fallen leaves from above, heaped toward the middle.
function drawLeaves(ctx, s, look, rng) {
  for (let i = 0; i < 46; i++) {
    const a = rng.range(0, Math.PI * 2);
    const d = s * 0.41 * Math.sqrt(rng.next()) * rng.range(0.55, 1);
    const old = i < 18;
    leaf(ctx, s / 2 + Math.cos(a) * d, s / 2 + Math.sin(a) * d, s * rng.range(0.1, 0.165), rng.range(0, Math.PI * 2), old ? rng.pick(look.leavesOld) : rng.pick(look.leaves), look, 0.5);
  }
}

function drawTwigs(ctx, s, look, rng) {
  for (let i = 0; i < 46; i++) {
    const x = s * rng.range(0.16, 0.84);
    const y = s * rng.range(0.2, 0.8);
    const a = rng.range(-0.8, 0.8);
    stem(ctx, x, y, x + Math.cos(a) * s * 0.13, y + Math.sin(a) * s * 0.13, s * 0.01, rng.pick(look.needles));
  }
  for (let i = 0; i < 3; i++) {
    const x = s * rng.range(0.06, 0.24);
    const y = s * rng.range(0.25, 0.75);
    const ex = s * rng.range(0.72, 0.95);
    const ey = s * rng.range(0.2, 0.8);
    stick(ctx, x, y, ex, ey, s * rng.range(0.018, 0.032), look, rng);
  }
  for (let i = 0; i < 9; i++) leaf(ctx, s * rng.range(0.2, 0.8), s * rng.range(0.25, 0.75), s * rng.range(0.09, 0.13), rng.range(0, 6.3), rng.pick(look.leaves), look, 0.5);
}

// ---- strokes ---------------------------------------------------------------

function stem(ctx, x0, y0, x1, y1, width, color) {
  ctx.strokeStyle = css(color);
  ctx.lineWidth = Math.max(1.6, width);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(x0 + (x1 - x0) * 0.2, y0 + (y1 - y0) * 0.6, x1, y1);
  ctx.stroke();
}

function stick(ctx, x0, y0, x1, y1, width, look, rng) {
  const mx = (x0 + x1) / 2 + rng.range(-10, 10);
  const my = (y0 + y1) / 2 + rng.range(-10, 10);
  const line = (off, w, color) => {
    ctx.strokeStyle = css(color);
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0 + off);
    ctx.lineTo(mx, my + off);
    ctx.lineTo(x1, y1 + off);
    ctx.stroke();
  };
  line(width * 0.3, width, look.twigDark);
  line(0, width * 0.62, look.twig);
  const k = rng.range(0.4, 0.7);
  const bx = x0 + (mx - x0) * k;
  const by = y0 + (my - y0) * k;
  stem(ctx, bx, by, bx + rng.range(18, 40), by + rng.range(-34, 34), width * 0.4, look.twig);
}

function oval(ctx, x, y, rx, ry, angle, color) {
  ctx.fillStyle = css(color);
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.6, rx), Math.max(0.6, ry), angle, 0, Math.PI * 2);
  ctx.fill();
}

// A pointed leaf: its shadow, its body, a paler half on the lit side, the midrib.
function leaf(ctx, x, y, length, angle, color, look, fat) {
  const w = length * fat;
  const shape = (half) => {
    ctx.beginPath();
    ctx.moveTo(-length / 2, 0);
    if (half <= 0) ctx.quadraticCurveTo(-length * 0.05, -w, length / 2, 0);
    else ctx.lineTo(length / 2, 0);
    if (half >= 0) ctx.quadraticCurveTo(-length * 0.05, w, -length / 2, 0);
    ctx.closePath();
  };
  ctx.save();
  ctx.translate(x + length * 0.05, y + length * 0.08);
  ctx.rotate(angle);
  ctx.fillStyle = css(look.leafShadow);
  shape(0);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = css(color);
  shape(0);
  ctx.fill();
  // The half that faces up and left.
  ctx.fillStyle = css(mix(color, 0xffe0b0, 0.13));
  shape(Math.cos(angle) + Math.sin(angle) > 0 ? -1 : 1);
  ctx.fill();
  ctx.strokeStyle = css(mix(color, 0x000000, 0.45));
  ctx.lineWidth = Math.max(1, length * 0.045);
  ctx.beginPath();
  ctx.moveTo(-length * 0.62, 0);
  ctx.lineTo(length * 0.4, 0);
  ctx.stroke();
  ctx.restore();
}
