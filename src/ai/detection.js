// The detection model (pure): one model for every enemy (DESIGN.md
// "Movement, flashlight and stealth"). Distance, line of sight over the
// hills, light level, the torch, crouching, the brush, and noise.
//
// Sight: how far away the player can be seen depends on the daylight, the
// torch, stance and the undergrowth they stand in, and is shorter behind
// the enemy. It needs a clear line over the ground (trees don't block it;
// the forest is too dense to be worth ray-testing every trunk).
// Dec 22: crouched right behind one, it doesn't see him at all (cfg.behind).
// Hearing: footsteps carry a short way whatever the light; crouched
// footsteps are silent. Gunfire is a separate, louder event (alert()).
// Everything multiplies by the zombie level's `notice`.

import { FLAT_GROUND } from '../world/collision.js';
import { isBehind } from '../combat/stealth.js';

// 0 at night, 1 by day, ramping through dusk and dawn.
export function daylightLevel(phase, progress) {
  switch (phase) {
    case 'day':
      return 1;
    case 'dusk':
      return 1 - progress;
    case 'dawn':
      return progress;
    default:
      return 0;
  }
}

// How far away (metres) the player can be seen from in front, before line
// of sight. p: { daylight, torchOn, crouched, sprinting, undergrowth }.
export function sightDistance(p, cfg, notice = 1) {
  const s = cfg.sight;
  let d = s.night + (s.day - s.night) * p.daylight;
  if (p.torchOn) d *= cfg.torchNight + (cfg.torchDay - cfg.torchNight) * p.daylight;
  if (p.crouched) d *= cfg.crouch;
  else if (p.sprinting) d *= cfg.sprint;
  d *= 1 + (cfg.undergrowth - 1) * p.undergrowth;
  d *= notice;
  // Hiding (M6): crouched, torch off, in the brush: no further than this.
  if (isHidden(p, cfg)) d = Math.min(d, cfg.hidden.sight);
  return d;
}

// The furthest (metres) a zombie that isn't chasing yet could notice the player, whatever the light: the worst
// case of sightDistance (standing in the open, sprinting, torch on or off, any daylight), footsteps and touch,
// in front of it (behind it only sees less). For scripted beats that must start before anything can notice
// him (the campground's arrival sweep). notice: the zombie level's.
export function noticeReach(cfg, notice = 1) {
  let d = Math.max(cfg.touch ?? 0, hearingDistance({ crouched: false, sprinting: true, speed: Infinity }, cfg, notice));
  for (let i = 0; i <= 20; i++) {
    for (const torchOn of [false, true]) {
      d = Math.max(d, sightDistance({ daylight: i / 20, torchOn, crouched: false, sprinting: true, undergrowth: 0 }, cfg, notice));
    }
  }
  return d;
}

// Crouched with the torch off in the brush (M6, Aaron: sneaking).
export function isHidden(p, cfg) {
  const h = cfg.hidden;
  return Boolean(h && p.crouched && !p.torchOn && p.undergrowth >= h.minUndergrowth);
}

// How far away (metres) the player's footsteps can be heard. p: { crouched,
// sprinting, speed }.
export function hearingDistance(p, cfg, notice = 1) {
  const h = cfg.hearing;
  if (p.crouched || p.speed < h.minSpeed) return h.crouch * notice;
  return (p.sprinting ? h.sprint : h.walk) * notice;
}

// The facts about the player every check this frame shares. Fills and
// returns `out`. player: { x, z, eyeY, daylight, torchOn, crouched,
// sprinting, speed, undergrowth }.
export function playerSenses(player, cfg, notice, out = {}) {
  out.x = player.x;
  out.z = player.z;
  out.eyeY = player.eyeY;
  out.sight = sightDistance(player, cfg, notice);
  out.hidden = isHidden(player, cfg);
  out.hearing = hearingDistance(player, cfg, notice);
  out.touch = cfg.touch;
  // Dec 22 (stealth): crouched, and no torch giving him away in the dark: he can get right up behind one.
  out.sneaking = Boolean(player.crouched && !(player.torchOn && player.daylight < 0.5));
  out.aloft = Boolean(player.aloft);
  // Session 19: while an "unseen" cutscene plays (an arrival sweep with the world running) nothing notices him.
  if (player.unseen) {
    out.sight = 0;
    out.hearing = 0;
    out.touch = 0;
  }
  return out;
}

const origin = { x: 0, y: 0, z: 0 };
const dir = { x: 0, y: 0, z: 0 };

// Can an eye at (x, y, z) see a point at (tx, ty, tz) over the ground?
export function lineOfSight(x, y, z, tx, ty, tz, ground = FLAT_GROUND, step = 2) {
  const dx = tx - x;
  const dy = ty - y;
  const dz = tz - z;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < 1e-6) return true;
  origin.x = x;
  origin.y = y;
  origin.z = z;
  dir.x = dx / dist;
  dir.y = dy / dist;
  dir.z = dz / dist;
  // A little short of the target, so the ground under the player's feet
  // on a crest doesn't count as blocking.
  const reach = Math.max(0, dist - 0.5);
  return ground.rayDistance(origin, dir, reach, step) >= reach;
}

// Does enemy `e` ({ x, y, z, facing }) notice the player now? senses: from
// playerSenses(). chasing: it is already after the player (sees further).
export function notices(e, senses, cfg, chasing = false, ground = FLAT_GROUND) {
  const dx = senses.x - e.x;
  const dz = senses.z - e.z;
  const dist = Math.hypot(dx, dz);
  // Dec 22: crept up on from behind: it knows nothing till he's all but touching it.
  const B = cfg.behind;
  if (B && senses.sneaking && !chasing && isBehind(e, senses.x, senses.z, B.degrees)) return dist <= Math.min(B.touch, senses.touch);
  if (dist <= senses.touch) return true;
  if (dist <= senses.hearing && !e.deaf) return true; // Plan #14: deaf: an encounter's one who stays put (Earl at his hatch)
  // Plan #12: an encounter can dull one's eyes for a while (the gas station's forecourt pack, unaware).
  // Dec 22: and one stood staring at a radio (ZombieBrain.stare) has eyes for little else. unaware: a crowd at a
  // story place who don't know he's about yet (config.stealth.unaware).
  let sight = senses.sight * (chasing ? cfg.pursuit : 1) * (e.sightScale ?? 1) * (chasing ? 1 : e.unaware ?? 1) * (e.rapt ? cfg.behind?.rapt ?? 1 : 1);
  if (dist > sight) return false;
  // Behind it (outside its front half): seen from closer.
  const ahead = dist > 0 ? (dx * Math.sin(e.facing) + dz * Math.cos(e.facing)) / dist : 1;
  if (ahead < 0) {
    sight *= cfg.rearSight;
    if (dist > sight) return false;
  }
  return lineOfSight(e.x, (e.y ?? 0) + cfg.eyeHeight, e.z, senses.x, senses.eyeY, senses.z, ground, cfg.losStep);
}
