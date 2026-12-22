// Session 22 (M10.3 spike): a flying enemy's movement, as pure maths
// (tested). It steers: its velocity turns toward where it wants to go at
// a rate (config steer), so it banks round in curves instead of snapping.
// Where it wants to go comes from its move: circling Tom, a pass over him,
// a dive at his chest, a climb away, leaving.

// Turn velocity v ({ x, y, z }) toward the direction from p to target at
// `speed`, by `steer` per second. Returns the distance to the target.
export function steerTo(p, v, target, speed, steer, dt) {
  const dx = target.x - p.x;
  const dy = target.y - p.y;
  const dz = target.z - p.z;
  const d = Math.hypot(dx, dy, dz);
  if (d > 1e-6) {
    const k = Math.min(1, steer * dt);
    v.x += ((dx / d) * speed - v.x) * k;
    v.y += ((dy / d) * speed - v.y) * k;
    v.z += ((dz / d) * speed - v.z) * k;
  }
  p.x += v.x * dt;
  p.y += v.y * dt;
  p.z += v.z * dt;
  return d;
}

// A point on the circle round (cx, cz) at angle a, `height` above y.
export function circlePoint(cx, cy, cz, radius, height, a) {
  return { x: cx + Math.sin(a) * radius, y: cy + height, z: cz + Math.cos(a) * radius };
}

// Where a pass over Tom (tx, tz) ends: across him from the flyer at p,
// `past` metres beyond him, `height` above his feet ty.
export function passEnd(p, tx, ty, tz, past, height) {
  const dx = tx - p.x;
  const dz = tz - p.z;
  const d = Math.hypot(dx, dz) || 1;
  return { x: tx + (dx / d) * past, y: ty + height, z: tz + (dz / d) * past };
}

// Where a climb after a dive ends: on away from Tom, up to `height`.
export function climbEnd(p, v, ty, distance, height) {
  const f = Math.hypot(v.x, v.z) || 1;
  return { x: p.x + (v.x / f) * distance, y: ty + height, z: p.z + (v.z / f) * distance };
}

// The move after `index` in the script, or 'leave' at its end.
export function nextMove(script, index) {
  return index < script.length ? script[index] : 'leave';
}

// The bug-zapper night's dive: a straight line from p to `up` metres over mark, and on past it a little. Fills out
// with the way ({ x, y, z }, a unit vector) and how far (left).
export function lineDive(p, mark, up, out) {
  const dx = mark.x - p.x;
  const dy = mark.y + up - p.y;
  const dz = mark.z - p.z;
  const d = Math.hypot(dx, dy, dz) || 1;
  out.x = dx / d;
  out.y = dy / d;
  out.z = dz / d;
  out.left = d + 0.4;
  return out;
}

// Did something going from a to b (this frame) come within r of (x, y, z)?
export function passedWithin(a, b, x, y, z, r) {
  const ex = b.x - a.x;
  const ey = b.y - a.y;
  const ez = b.z - a.z;
  const len2 = ex * ex + ey * ey + ez * ez;
  const t = len2 > 1e-9 ? Math.max(0, Math.min(1, ((x - a.x) * ex + (y - a.y) * ey + (z - a.z) * ez) / len2)) : 0;
  return Math.hypot(x - a.x - ex * t, y - a.y - ey * t, z - a.z - ez * t) < r;
}
