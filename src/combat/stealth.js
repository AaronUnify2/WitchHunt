// Stealth (Dec 22, Aaron: "I wanted to make stealth an element of the game"). Pure.
//  - A silent kill: one swing of the melee weapon from behind puts down any ordinary zombie that hasn't noticed him.
//    What's behind is judged as the swing starts, so its own noise can't spoil it. The big ones (config.stealth.tough,
//    and every mutant) take it as an ordinary hit.
//  - The witch in her ritual: the same swing takes a share of her health (config.stealth.witchShare) and breaks it.
//  - The eye on the HUD: hidden, one of them wondering, or seen.
//
// Told about in ai/ZombieBrain.js ("What was that?") and ai/detection.js (getting close behind one).

const DEG_TO_RAD = Math.PI / 180;

// Is (x, z) within `degrees` of straight behind e?
export function isBehind(e, x, z, degrees) {
  const dx = x - e.x;
  const dz = z - e.z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-6) return false;
  return (dx * Math.sin(e.facing) + dz * Math.cos(e.facing)) / d <= -Math.cos(degrees * DEG_TO_RAD);
}

// Dec 25: one of the ordinary dead, up and about, that hasn't noticed him: a thrown hatchet puts it down from any side
// (combat/Hatchets.js).
export function unsuspecting(e, cfg) {
  if (!cfg || !e.alive || e.mode === 'chase' || !ordinary(e, cfg)) return false;
  return e.state !== 'rise' && e.state !== 'dormant' && e.state !== 'wake' && e.state !== 'move';
}

// The dead who stop and wonder, and who a silent kill works on: not a mutant, nor the named and the big ones.
export function ordinary(e, cfg) {
  return e.kind !== 'mutant' && !(cfg?.tough ?? []).includes(e.variant);
}

// Would a swing from `eye` that starts now be a silent kill on e (or, on the witch, an ambush)?
export function canTakeDown(eye, e, cfg) {
  if (!cfg) return false;
  if (e.takeHit) return Boolean(e.entranced); // the witch: from any side, while she's lost in it
  return unsuspecting(e, cfg) && isBehind(e, eye.x, eye.z, cfg.behindDegrees);
}

// Dec 25 (Aaron: "an indication whether or not that will be successful"): the eye by the crosshair with a hatchet in his
// hand, crouched or not. On one of them (target) it's what a throw would do: 'hidden' or 'wary' (it's wondering), it goes
// down to it; 'seen', it's a hit like any other; null, a big one or one it's no good to, nothing's promised. On nobody,
// it's whether any of them has noticed him.
export function throwEye(target, cfg, { chasing, wary }) {
  if (!target) return chasing ? 'seen' : wary ? 'wary' : 'hidden';
  if (unsuspecting(target, cfg)) return target.mode === 'suspicious' ? 'wary' : 'hidden';
  return target.mode === 'chase' ? 'seen' : null;
}

// The eye on the HUD: 'seen' (one of them's after him: while he's crouched, or for a moment after it noticed him),
// 'wary' (one's stopped to look), 'hidden', or null.
export function eyeState({ hidden, crouched, chasing, wary, justSeen }) {
  if (chasing && (crouched || justSeen)) return 'seen';
  if (wary) return 'wary';
  return hidden ? 'hidden' : null;
}
