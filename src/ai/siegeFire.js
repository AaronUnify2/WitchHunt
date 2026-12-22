// The green fire's flight (pure; Dec 22): how long a throw's in the air, where it is on the way, and where it's aimed.
// ai/SiegeDead.js throws it, render/SiegeDeadRenderer.js draws it. t: config.siegeDead.thrower.

// Seconds in the air for a throw of `d` metres.
export function flightSeconds(d, t) {
  return t.flight.base + t.flight.perMetre * d;
}

// Where a throw (b: from fx, fy, fz to tx, ty, tz in `seconds`) is `s` seconds in, falling at `gravity`. Into out.
export function lobAt(b, s, gravity, out) {
  const k = Math.min(1, s / b.seconds);
  out.x = b.fx + (b.tx - b.fx) * k;
  out.z = b.fz + (b.tz - b.fz) * k;
  out.y = b.fy + (b.ty - b.fy) * k + (gravity / 2) * s * (b.seconds - s);
  return out;
}

// Where to throw at someone at (x, z) going (vx, vz): `share` of the way to where they'll be when it lands, at most
// `max` metres ahead of them. Into out.
export function leadPoint(x, z, vx, vz, seconds, share, max, out) {
  let dx = vx * seconds * share;
  let dz = vz * seconds * share;
  const d = Math.hypot(dx, dz);
  if (d > max) {
    dx *= max / d;
    dz *= max / d;
  }
  out.x = x + dx;
  out.z = z + dz;
  return out;
}
