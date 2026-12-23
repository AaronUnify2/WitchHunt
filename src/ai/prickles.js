// The prickle zombie's prickles (Dec 23, to Aaron's concept art; docs/PRICKLE_PLAN.md): what they do, not how they look
// (render/prickles.js). Pure logic on a Zombie whose body has `prickles` (config.mutant.prickles).
//  - It throws them: its move 'throw' (ai/mutantMoves.js) sets z.volley; EnemyManager reports it ('mutant:throw');
//    combat/FlyingPrickles.js flies them. Its arm's bare then, and it can't throw till they've grown back.
//  - They snap off where it's shot. Fewer left, fewer thrown.
//
// z.prickles: { grown (0..1: its arm's, since it last threw), snapped (how many are gone for good), hitAt ({ x, y, z },
// where it was last hit: the ones nearest go) }.

export function initPrickles(z, cfg) {
  z.prickles = cfg ? { grown: 1, snapped: 0, hitAt: null } : null;
  z.volley = null;
  z.noThrow = false; // set by whoever has it somewhere there's no getting out of the way (the gas station's aisles)
}

export function growPrickles(z, cfg, dt) {
  const p = z.prickles;
  if (p && p.grown < 1) p.grown = Math.min(1, p.grown + dt / cfg.regrow);
}

export const canThrow = (z) => Boolean(z.prickles) && z.prickles.grown >= 1 && !z.noThrow && !z.space;

// How many it has to throw: one fewer for every few shot off, never none.
export function volleySize(z, cfg) {
  return Math.max(cfg.fewest, cfg.count - Math.floor(z.prickles.snapped / cfg.lostPer));
}

// Thrown: its arm's bare.
export function throwPrickles(z, cfg, at) {
  z.volley = { count: volleySize(z, cfg), x: at.x, z: at.z };
  z.prickles.grown = 0;
}

// A hit on its body: some snap off (more for a harder hit).
export function snapPrickles(z, cfg, damage, at) {
  const p = z.prickles;
  if (!p || damage <= 0) return;
  p.snapped = Math.min(cfg.most, p.snapped + Math.max(1, Math.round(damage / cfg.damagePer)));
  p.hitAt = { x: at.x, y: at.y, z: at.z };
}

// The fan: how each of `count` leaves `from`, to come down round `to` ({ x, y, z }: Tom's chest). The middle one's
// straight at him. rand(): 0..1. Returns [{ vx, vy, vz }].
export function fan(from, to, count, cfg, rand) {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const d = Math.max(1, Math.hypot(dx, dz));
  const yaw = Math.atan2(dx, dz);
  const t = d / cfg.speed;
  const out = [];
  for (let i = 0; i < count; i++) {
    const side = i - (count - 1) / 2;
    const mid = Math.abs(side) < 0.6;
    const a = yaw + ((side * cfg.apartDegrees + (mid ? 0 : (rand() - 0.5) * cfg.apartDegrees * 0.6)) * Math.PI) / 180;
    const up = (to.y - from.y + (mid ? 0 : (rand() - 0.5) * 0.9)) / t + (cfg.gravity * t) / 2;
    out.push({ vx: Math.sin(a) * cfg.speed, vy: up, vz: Math.cos(a) * cfg.speed });
  }
  return out;
}
