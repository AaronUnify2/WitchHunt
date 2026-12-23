// Hit-scan and melee maths (pure). Bullets are instant rays; enemies are
// an upright body cylinder with a narrower head cylinder on top, standing
// at their ground height `y`, and maybe a weak spot (a sphere on the
// back: the mutant's); trees and rocks block shots with their
// trunk or rock body, and the ground stops shots aimed into it.

import { FLAT_GROUND, raySegment } from '../world/collision.js';

const GROUND_STEP = 1; // metres per step when marching a shot over the terrain

// Distance along a ray (origin + t * dir, dir a unit vector) to an
// upright cylinder at (cx, cz) between heights y0 and y1, or Infinity.
// Hits the side or, coming from above or below, the flat cap.
export function rayCylinder(origin, dir, cx, cz, r, y0, y1) {
  const ox = origin.x - cx;
  const oz = origin.z - cz;
  const flat = dir.x * dir.x + dir.z * dir.z;
  const c = ox * ox + oz * oz - r * r;
  let tEnter = 0;
  let tExit = Infinity;
  if (flat > 1e-12) {
    const b = ox * dir.x + oz * dir.z;
    const disc = b * b - flat * c;
    if (disc < 0) return Infinity;
    const sq = Math.sqrt(disc);
    tEnter = (-b - sq) / flat;
    tExit = (-b + sq) / flat;
  } else if (c > 0) {
    return Infinity; // vertical ray outside the circle
  } else {
    tEnter = -Infinity;
  }
  // Clip against the height slab.
  if (Math.abs(dir.y) < 1e-12) {
    if (origin.y < y0 || origin.y > y1) return Infinity;
  } else {
    let ta = (y0 - origin.y) / dir.y;
    let tb = (y1 - origin.y) / dir.y;
    if (ta > tb) [ta, tb] = [tb, ta];
    tEnter = Math.max(tEnter, ta);
    tExit = Math.min(tExit, tb);
  }
  if (tEnter > tExit || tExit < 0) return Infinity;
  return Math.max(tEnter, 0);
}

// Distance along a ray to a sphere at (cx, cy, cz), or Infinity.
export function raySphere(origin, dir, cx, cy, cz, r) {
  const ox = origin.x - cx;
  const oy = origin.y - cy;
  const oz = origin.z - cz;
  const b = ox * dir.x + oy * dir.y + oz * dir.z;
  const c = ox * ox + oy * oy + oz * oz - r * r;
  if (c <= 0) return 0; // inside it
  const disc = b * b - c;
  if (b >= 0 || disc < 0) return Infinity;
  return -b - Math.sqrt(disc);
}

// Distance along a ray to an enemy's weak spot (a sphere on its back:
// e.weakSpot = { back, height, radius }, placed from its facing), or
// Infinity if it has none or the ray misses it.
export function rayWeakSpot(origin, dir, e) {
  const w = e.weakSpot;
  if (!w) return Infinity;
  const y = (e.y ?? 0) + w.height;
  return raySphere(origin, dir, e.x - Math.sin(e.facing) * w.back, y, e.z - Math.cos(e.facing) * w.back, w.radius);
}

// Which part a ray hits first: 'weak' (the weak spot, which stands out
// from the body so it's only reachable from behind), 'head' or 'body'.
// Writes { t, part } into `out` (t Infinity on a miss).
function rayParts(origin, dir, e, out) {
  const y = e.y ?? 0;
  const h = e.headAt; // (Dec 23: one that stoops)
  const tBody = rayCylinder(origin, dir, e.x, e.z, e.hitRadius, y, y + (h ? h.hump : e.headBottom));
  const tHead = h
    ? rayCylinder(origin, dir, e.x + Math.sin(e.facing) * h.ahead, e.z + Math.cos(e.facing) * h.ahead, e.headRadius, y + h.bottom, y + h.top)
    : rayCylinder(origin, dir, e.x, e.z, e.headRadius, y + e.headBottom, y + e.height);
  const tWeak = rayWeakSpot(origin, dir, e);
  out.t = Math.min(tBody, tHead);
  out.part = tHead <= tBody ? 'head' : 'body';
  if (tWeak <= out.t) {
    out.t = tWeak;
    out.part = 'weak';
  }
  return out;
}
const parts = { t: 0, part: 'body' };

// Distance to the nearest blocking static collider (tree trunk, rock) or
// the ground along the ray, or maxDistance. Uses the solid radius `r`,
// not a tree's canopy; a collider runs from `base` (or unbounded below)
// to `top` (or unbounded above). ground: anything with rayDistance().
export function rayBlockers(origin, dir, blockers, maxDistance, ground = FLAT_GROUND) {
  let best = maxDistance;
  for (const b of blockers) {
    if (b.off || b.glareOnly) continue; // glare-only shapes (M5) never stop a shot
    if (b.seg) {
      // Wall pieces (M5): walls and doors stop shots; the chain-link fence doesn't.
      if (b.blocksShots) best = Math.min(best, raySegment(origin, dir, b));
      continue;
    }
    const t = rayCylinder(origin, dir, b.x, b.z, b.r, b.base ?? -Infinity, b.top ?? Infinity);
    if (t < best) best = t;
  }
  return Math.min(best, ground.rayDistance(origin, dir, best, GROUND_STEP));
}

// Dec 22: what the first thing along dir is made of ('wood', 'stone', 'metal'; null: the ground, or nothing), for the
// sound of a shovel on it. A trunk is wood, as are the buildings' walls; rock and car bodies say so in `what`.
const STONE = new Set(['rock', 'railwayCutting']);
const METAL = new Set(['gateCar', 'garage', 'crashedPlane', 'crashedUfo', 'barrier']);
export function surfaceAlong(origin, dir, blockers, reach) {
  let best = reach;
  let hit = null;
  for (const b of blockers) {
    if (b.off || b.glareOnly || (b.seg && !b.blocksShots)) continue;
    const t = b.seg ? raySegment(origin, dir, b) : rayCylinder(origin, dir, b.x, b.z, b.r, b.base ?? -Infinity, b.top ?? Infinity);
    if (t < best) {
      best = t;
      hit = b;
    }
  }
  if (!hit) return null;
  return STONE.has(hit.what) ? 'stone' : METAL.has(hit.what) || hit.vehicle || hit.metal ? 'metal' : 'wood';
}

// Which enemy a ray hits first, and where. enemies: [{ x, y, z, hitRadius,
// height, headBottom, headRadius, weakSpot? }] (y = the ground they stand
// on, 0 if missing). Returns { enemy, distance, part } ('head', 'body' or
// 'weak') or null if nothing is hit before maxDistance.
export function rayEnemies(origin, dir, enemies, maxDistance) {
  let best = null;
  let bestT = maxDistance;
  for (const e of enemies) {
    rayParts(origin, dir, e, parts);
    if (parts.t < bestT) {
      bestT = parts.t;
      best = { enemy: e, distance: parts.t, part: parts.part };
    }
  }
  return best;
}

// Every enemy a ray passes through before maxDistance, nearest first, for
// bullets that penetrate. Fills `out` with { enemy, distance, part },
// reusing its objects; returns the number of hits.
export function rayEnemiesAll(origin, dir, enemies, maxDistance, out) {
  let n = 0;
  for (const e of enemies) {
    rayParts(origin, dir, e, parts);
    if (parts.t >= maxDistance) continue;
    if (n === out.length) out.push({ enemy: null, distance: 0, part: 'body' });
    const hit = out[n++];
    hit.enemy = e;
    hit.distance = parts.t;
    hit.part = parts.part;
  }
  // Insertion sort: a handful of hits at most.
  for (let i = 1; i < n; i++) {
    const h = out[i];
    let j = i - 1;
    while (j >= 0 && out[j].distance > h.distance) {
      out[j + 1] = out[j];
      j--;
    }
    out[j + 1] = h;
  }
  return n;
}

// How much a hit on `part` is worth: the weak spot's own multiplier, the
// enemy's headshot multiplier (else `headshot`, the weapons' default), or 1.
export function partMultiplier(enemy, part, headshot) {
  if (part === 'weak') return enemy.weakSpot?.multiplier ?? 1;
  if (part === 'head') return enemy.headshotMultiplier ?? headshot;
  return 1;
}

// Session 17 (M9.4; DESIGN.md "Zombies", Aaron Oct 16): an army zombie's
// helmet blocks the headshot bonus. A shot to the head of one still wearing
// it lands as 'helmet' (worth a body shot), unless the round punches straight
// through (weapon.helmetPierce: the hunting rifle), which lands as 'head'.
export function helmetPart(enemy, part, weapon) {
  if (part !== 'head' || !(enemy.helmet > 0) || weapon?.helmetPierce) return part;
  return 'helmet';
}

// A hit on a helmet wears it by the hit's damage; a round through it (a
// 'head' hit while it's still on: helmetPierce) knocks it clean off. Returns
// true if it came off with this hit (and marks the enemy helmetOff).
export function wearHelmet(enemy, amount, part) {
  if (!(enemy.helmet > 0) || (part !== 'helmet' && part !== 'head')) return false;
  enemy.helmet = part === 'head' ? 0 : Math.max(0, enemy.helmet - amount);
  if (enemy.helmet > 0) return false;
  enemy.helmetOff = true;
  return true;
}

// Dec 22: a riot shield, held in front (enemy.shield, laid on by ai/SiegeDead.js: { up, aside (seconds left of it hanging
// at its side), rock (seconds of it rocking from a hit), cos (how far round it covers), ahead, bottom, top (metres: how
// far in front it's held, and between what heights), asideFor, rockFor }). Is it in the way of a blow from `from` to `at`?
// Only what comes from the front, and at the height the shield is where it crosses it: over the top from the tower,
// or under it at the shins, gets by. A blow with no height to it (a ram, the fence's bite, spikes) isn't a shot: false.
export function shieldStops(enemy, at, from) {
  const s = enemy.shield;
  if (!s?.up || s.aside > 0 || !Number.isFinite(from?.y) || !Number.isFinite(at?.y)) return false;
  const fx = Math.sin(enemy.facing);
  const fz = Math.cos(enemy.facing);
  const dx = from.x - enemy.x;
  const dz = from.z - enemy.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.05) return false;
  const ahead = dx * fx + dz * fz;
  if (ahead / d < s.cos) return false;
  const near = (at.x - enemy.x) * fx + (at.z - enemy.z) * fz;
  const y = ahead > s.ahead && ahead > near ? from.y + ((at.y - from.y) * (ahead - s.ahead)) / (ahead - near) : at.y;
  const up = y - (enemy.y ?? 0);
  return up >= s.bottom && up <= s.top;
}

// What a blow does to it, and does it: 'off' (a flit or a vehicle: out of its hands for good), 'aside' (a blast: it
// drops to its side for a moment), 'stopped' (the shield took it), or null (it got by, or there's none).
const KNOCKS_OFF = new Set(['flit', 'quad', 'alienQuad', 'ute', 'dozer']);
export function meetShield(enemy, weapon, at, from) {
  const s = enemy.shield;
  if (!s?.up) return null;
  if (KNOCKS_OFF.has(weapon?.id)) {
    s.up = false;
    return 'off';
  }
  if (weapon?.blast) {
    s.aside = s.asideFor;
    return 'aside';
  }
  if (!shieldStops(enemy, at, from)) return null;
  s.rock = s.rockFor;
  return 'stopped';
}

// Is a swing from `eye` coming from behind `e` (inside its weak spot's
// meleeBehindDegrees of straight behind)? Then the shovel lands on the spot.
export function meleeFromBehind(eye, e) {
  const w = e.weakSpot;
  if (!w) return false;
  const dx = eye.x - e.x;
  const dz = eye.z - e.z;
  const d = Math.hypot(dx, dz) || 1;
  const ahead = (dx * Math.sin(e.facing) + dz * Math.cos(e.facing)) / d; // 1 = in front of it
  return ahead <= -Math.cos((w.meleeBehindDegrees * Math.PI) / 180);
}

// Damage multiplier for range: 1 up to start, falling linearly to `min` at end.
export function falloff(distance, start, end, min) {
  if (distance <= start) return 1;
  if (distance >= end) return min;
  return 1 - ((distance - start) / (end - start)) * (1 - min);
}

// A random direction inside a cone of half-angle `spreadRad` round
// `forward`, using the camera's `right` and `up` (all unit vectors).
// Uniform over the cone's disc. Writes into `out` and returns it.
export function spreadDirection(forward, right, up, spreadRad, rng, out) {
  const radius = Math.tan(spreadRad) * Math.sqrt(rng.next());
  const angle = rng.next() * Math.PI * 2;
  const a = Math.cos(angle) * radius;
  const b = Math.sin(angle) * radius;
  out.x = forward.x + right.x * a + up.x * b;
  out.y = forward.y + right.y * a + up.y * b;
  out.z = forward.z + right.z * a + up.z * b;
  const len = Math.hypot(out.x, out.y, out.z);
  out.x /= len;
  out.y /= len;
  out.z /= len;
  return out;
}

// The enemy a melee swing hits: within `reach` (eye to the body's
// surface, on the ground plane) and inside the swing's arc round the
// facing direction (fx, fz unit). Picks the one nearest the centre of
// the arc. Returns the enemy or null.
export function meleeTarget(eye, fx, fz, enemies, reach, arcRad) {
  let best = null;
  let bestAngle = arcRad / 2;
  for (const e of enemies) {
    const dx = e.x - eye.x;
    const dz = e.z - eye.z;
    const dist = Math.hypot(dx, dz);
    if (dist - e.hitRadius > reach) continue;
    if (dist < 1e-6) return e;
    // Widen the arc by the body's angular size, so close bodies are easy to hit.
    const angle = Math.acos(Math.max(-1, Math.min(1, (dx * fx + dz * fz) / dist))) - Math.atan(e.hitRadius / dist);
    if (angle <= bestAngle) {
      bestAngle = angle;
      best = e;
    }
  }
  return best;
}

// Dec 22: is a body at the swing's height? A swing covers from the ground he
// stands on to over his head, `slack` metres either way (hills, a low deck):
// not the dead at the foot of a tower he's up.
export function inSwingHeight(eyeY, e, slack = 0.6, stand = 1.7) {
  const feet = e.y ?? 0;
  return feet <= eyeY + slack && feet + (e.height ?? 2) >= eyeY - stand - slack;
}

// Session 27: every target in a heavy swing's arc (the spike maul cleaves), nearest first, at most
// `max`. The same test as meleeTarget's, for each.
export function meleeTargets(eye, fx, fz, enemies, reach, arcRad, max = 3) {
  const out = [];
  for (const e of enemies) {
    const dx = e.x - eye.x;
    const dz = e.z - eye.z;
    const dist = Math.hypot(dx, dz);
    if (dist - e.hitRadius > reach) continue;
    const angle = dist < 1e-6 ? 0 : Math.acos(Math.max(-1, Math.min(1, (dx * fx + dz * fz) / dist))) - Math.atan(e.hitRadius / dist);
    if (angle <= arcRad / 2) out.push({ e, dist });
  }
  out.sort((a, b) => a.dist - b.dist);
  return out.slice(0, max).map((h) => h.e);
}
