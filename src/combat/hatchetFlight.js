// A thrown hatchet in flight (pure; Dec 25: combat/Hatchets.js).
//  - It goes where the crosshair is: the throw is worked out to land there, drop and all.
//  - At one of the dead it's generous: near enough counts (cfg.slack), and it keeps with it as it walks, as a man's eye
//    does; one that leaps out of the way (cfg.follow) is missed.
//  - Trunks, walls and the ground stop it.

import { rayEnemiesAll } from './hitscan.js';

const hits = [];

// Who the crosshair's on, or as good as: { target, up (metres above its feet to aim at), distance }, or null.
// eye, fwd: the camera's. targets: weapons.targets(). clear(x, y, z, reach): nothing solid on the way there.
export function throwTarget(eye, fwd, targets, cfg, clear = () => true) {
  let best = null;
  const flat = Math.hypot(fwd.x, fwd.z);
  if (flat < 0.05) return null; // straight up or down
  for (const e of targets) {
    if (e.noAssist) continue;
    const along = ((e.x - eye.x) * fwd.x + (e.z - eye.z) * fwd.z) / (flat * flat); // along the look, where it's level with it
    if (along <= 0 || along * flat > cfg.range) continue;
    const px = eye.x + fwd.x * along;
    const py = eye.y + fwd.y * along;
    const pz = eye.z + fwd.z * along;
    const foot = e.y ?? 0;
    const side = Math.max(0, Math.hypot(e.x - px, e.z - pz) - e.hitRadius);
    const over = Math.max(0, foot + 0.15 - py, py - (foot + e.height));
    const miss = Math.hypot(side, over);
    if (miss > cfg.slack.base + cfg.slack.perMetre * along) continue;
    if (best && (miss > best.miss + 1e-6 || (Math.abs(miss - best.miss) <= 1e-6 && along > best.distance))) continue;
    const up = Math.min(e.height * 0.94, Math.max(e.height * 0.35, py - foot));
    if (!clear(e.x, foot + up, e.z, along - e.hitRadius)) continue;
    best = { target: e, up, distance: along, miss };
  }
  return best;
}

// Thrown from `from` to be at `goal` after its flight. Returns the hatchet: { x, y, z, vx, vy, vz, left (seconds), age }.
export function throwAt(from, goal, cfg) {
  const h = { x: from.x, y: from.y, z: from.z, vx: 0, vy: 0, vz: 0, age: 0, target: null, up: 0 };
  h.left = Math.max(0.05, Math.hypot(goal.x - from.x, goal.y - from.y, goal.z - from.z) / cfg.speed);
  steer(h, goal, cfg);
  return h;
}

function steer(h, goal, cfg) {
  h.vx = (goal.x - h.x) / h.left;
  h.vz = (goal.z - h.z) / h.left;
  h.vy = (goal.y - h.y) / h.left + (cfg.gravity * h.left) / 2;
}

// A step on. world: { targets, stop(origin, dir, reach) => how far before something solid (reach: nothing) }. Returns null
// while it flies, else { kind: 'target' | 'solid' | 'spent', x, y, z, dir, target?, part? }.
export function stepHatchet(h, dt, cfg, world) {
  h.age += dt;
  const t = h.target;
  if (t) {
    h.from ??= { x: t.x, z: t.z };
    const gone = t.alive === false || t.targetable === false || Math.hypot(t.x - h.from.x, t.z - h.from.z) > cfg.follow;
    if (gone) h.target = null;
    else {
      h.left = Math.max(h.left, 1e-3);
      steer(h, { x: t.x, y: (t.y ?? 0) + h.up, z: t.z }, cfg);
    }
  }
  const step = h.target ? Math.min(dt, h.left) : dt;
  const mx = h.vx * step;
  const mz = h.vz * step;
  const my = h.vy * step - (cfg.gravity * step * step) / 2;
  const len = Math.hypot(mx, my, mz);
  h.left -= step;
  if (len < 1e-6) return h.target ? { kind: 'target', x: h.x, y: h.y, z: h.z, dir: { x: 0, y: 0, z: 1 }, target: h.target, part: 'body' } : null;
  const dir = { x: mx / len, y: my / len, z: mz / len };
  const origin = { x: h.x, y: h.y, z: h.z };
  const stop = world.stop(origin, dir, len);
  const at = (d) => ({ x: origin.x + dir.x * d, y: origin.y + dir.y * d, z: origin.z + dir.z * d, dir });
  if (rayEnemiesAll(origin, dir, world.targets, stop, hits) > 0) return { kind: 'target', ...at(hits[0].distance), target: hits[0].enemy, part: hits[0].part };
  if (stop < len) return { kind: 'solid', ...at(stop) };
  h.x += mx;
  h.y += my;
  h.z += mz;
  h.vy -= cfg.gravity * step;
  if (h.target && h.left <= 1e-3) return { kind: 'target', x: h.x, y: h.y, z: h.z, dir, target: h.target, part: 'body' };
  if (h.age >= cfg.maxFlight) return { kind: 'spent', x: h.x, y: h.y, z: h.z, dir };
  return null;
}
