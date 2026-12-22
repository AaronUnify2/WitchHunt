// Something big finding its way round the station's buildings (pure; the mega night's Pile, ai/SiegePile.js). The
// buildings are boxes square to the map: { x0, x1, z0, z1 }.

const EPS = 1e-6;

// Does the straight line from a to b go through the box, grown by `pad`? (Along its edge doesn't count.)
export function crossesBox(ax, az, bx, bz, box, pad = 0) {
  let t0 = 0;
  let t1 = 1;
  for (const [o, d, lo, hi] of [
    [ax, bx - ax, box.x0 - pad, box.x1 + pad],
    [az, bz - az, box.z0 - pad, box.z1 + pad],
  ]) {
    if (Math.abs(d) < EPS) {
      if (o <= lo + EPS || o >= hi - EPS) return false;
      continue;
    }
    const a = (lo - o) / d;
    const b = (hi - o) / d;
    t0 = Math.max(t0, Math.min(a, b));
    t1 = Math.min(t1, Math.max(a, b));
    if (t0 >= t1 - EPS) return false;
  }
  return true;
}

export function inBox(x, z, box, pad = 0) {
  return x > box.x0 - pad && x < box.x1 + pad && z > box.z0 - pad && z < box.z1 + pad;
}

// Push pos { x, z } (a circle, radius r) out of the box, the shortest way.
export function outOfBox(pos, box, r = 0) {
  const nx = Math.max(box.x0, Math.min(box.x1, pos.x));
  const nz = Math.max(box.z0, Math.min(box.z1, pos.z));
  const dx = pos.x - nx;
  const dz = pos.z - nz;
  const d = Math.hypot(dx, dz);
  if (d >= r) return d > EPS ? pos : throughSide(pos, box, r);
  if (d > EPS) {
    pos.x = nx + (dx / d) * r;
    pos.z = nz + (dz / d) * r;
    return pos;
  }
  return throughSide(pos, box, r);
}

// It's inside: out by the nearest side.
function throughSide(pos, box, r) {
  if (!inBox(pos.x, pos.z, box, EPS)) return pos;
  const sides = [pos.x - box.x0, box.x1 - pos.x, pos.z - box.z0, box.z1 - pos.z];
  const i = sides.indexOf(Math.min(...sides));
  if (i === 0) pos.x = box.x0 - r;
  else if (i === 1) pos.x = box.x1 + r;
  else if (i === 2) pos.z = box.z0 - r;
  else pos.z = box.z1 + r;
  return pos;
}

// The next place to make for on the shortest way from `from` to `to` round the boxes, keeping `room` metres off their
// corners: `to` itself if there's nothing in the way. fits(x, z): can it stand there (the fence may be close to a
// wall)? Writes { x, z } to out.
export function roundBoxes(from, to, boxes, room, out = {}, fits = null) {
  const pad = room * 0.5; // (a line may pass a wall closer than it goes round a corner: it's pushed off as it goes)
  const goal = { x: to.x, z: to.z };
  for (const b of boxes) if (inBox(goal.x, goal.z, b, pad)) outOfBox(goal, b, pad);
  const start = { x: from.x, z: from.z };
  for (const b of boxes) if (inBox(start.x, start.z, b, pad)) outOfBox(start, b, pad);
  const clear = (a, b) => !boxes.some((k) => crossesBox(a.x, a.z, b.x, b.z, k, pad));
  out.x = to.x;
  out.z = to.z;
  if (clear(start, goal)) return out;
  const nodes = [];
  for (const b of boxes) {
    for (const x of [b.x0 - room, b.x1 + room]) {
      for (const z of [b.z0 - room, b.z1 + room]) if (!boxes.some((k) => inBox(x, z, k, pad)) && (!fits || fits(x, z))) nodes.push({ x, z, d: Infinity, done: false });
    }
  }
  // From the goal back to the start, so the first corner on the way falls out of it.
  for (const n of nodes) if (clear(n, goal)) n.d = Math.hypot(n.x - goal.x, n.z - goal.z);
  for (;;) {
    let best = null;
    for (const n of nodes) if (!n.done && n.d < (best?.d ?? Infinity)) best = n;
    if (!best) break;
    best.done = true;
    for (const n of nodes) {
      const d = best.d + Math.hypot(n.x - best.x, n.z - best.z);
      if (!n.done && d < n.d && clear(n, best)) n.d = d;
    }
  }
  let next = null;
  let least = Infinity;
  for (const n of nodes) {
    const off = Math.hypot(n.x - start.x, n.z - start.z);
    const d = n.d + off;
    if (off > 0.6 && d < least && clear(start, n)) { // (not the corner it's at)
      least = d;
      next = n;
    }
  }
  if (!next) return out;
  out.x = next.x;
  out.z = next.z;
  return out;
}
