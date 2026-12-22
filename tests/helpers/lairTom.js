// A stand-in Tom for the Mothman's fight in the cave (tests/lairMoth.test.js): he keeps his distance, shoots when he
// can, and answers a wind-up with a flit, the shield or his feet, or (his nerve gone: 1 - dodge) with nothing.
import { config } from '../../src/config.js';
import { LairMoth, lairPoint, inLair } from '../../src/ai/lairMoth.js';
import { CAVE } from '../../src/world/bigfootCaveShape.js';

export function seeded(seed) {
  let s = (seed * 2654435761) >>> 0;
  return () => ((s = (Math.imul(s ^ (s >>> 15), 2246822519) + 3266489917) >>> 0) / 4294967296);
}

export function fightTom({ gun = 'rifle', dodge = 0.88, shield = true, hits = 0.7, heads = 0.2, heal = 60, seed = 1, limit = 300, wander = false }) {
  const M = config.bigfootCave.mothman;
  const S = config.alienShield;
  const W = config.weapons[gun];
  const rng = seeded(seed);
  const tom = { x: 0, z: 45.5, hp: config.player.maxHealth ?? 100, charge: shield || dodge > 0 ? 100 : 0 };
  let up = 0; // seconds the shield's still up
  let dash = null;
  let vx = 0;
  let vz = 0;
  const out = { moves: {}, struck: 0, stunned: 0, minZ: Infinity, maxZ: -Infinity, wide: 0 };
  const spend = (n) => (tom.charge = Math.max(0, tom.charge - n));
  const m = new LairMoth(M, {
    hurt: (damage, dir) => {
      if (up > 0) spend(damage * S.shield.perDamage);
      else {
        tom.hp -= damage;
        out.struck++;
        if (dir) [vx, vz] = [dir.x * M.push, dir.z * M.push];
      }
    },
    shielded: () => up > 0,
    dashing: () => dash !== null,
    gust: (dir, push) => ([vx, vz] = [dir.x * push, dir.z * push]),
    brood: () => (tom.charge = Math.min(100, tom.charge + 2 * config.bigfootCave.beetleCharge)),
  }, rng);
  m.reset(CAVE.mothman.x, CAVE.mothman.z);
  let plan = null;
  let mag = W.magSize;
  let gunT = 0.4;
  let side = 1;
  const dt = 1 / 60;
  let t = 0;
  let was = '';
  for (; t < limit && m.alive && tom.hp > 0; t += dt) {
    m.update(dt, tom);
    const now = `${m.move} ${m.phase}`;
    if (now !== was) {
      if (m.phase === 'windup') {
        out.moves[m.move] = (out.moves[m.move] ?? 0) + 1;
        const r = rng();
        plan = r > dodge ? 'none' : r < dodge * 0.55 && tom.charge > S.flit.cost ? 'flit' : shield && r < dodge * 0.85 && tom.charge > 35 ? 'shield' : 'run';
        if (gunT < 0.35) gunT = 0.35; // a start
      }
      if (m.move === 'stunned') out.stunned++;
      if (m.move === 'stalk') plan = null;
      was = now;
    }
    // His feet: back and round, or straight off the red.
    let ax = tom.x - m.x;
    let az = tom.z - m.z;
    const d = Math.hypot(ax, az) || 1;
    ax /= d;
    az /= d;
    let speed = 3; // the aiming walk
    if (wander && Math.floor(t / 9) % 2) {
      ax = -tom.x * 0.3; // out into the passage and back in
      az = -1;
      speed = 6;
    } else if (m.mark.locked && m.mark.k > 0 && plan === 'run') {
      ax = tom.x - m.mark.x || side;
      az = tom.z - m.mark.z;
      speed = 4.5 * 1.6;
    } else if (d > 7) [ax, az] = [-az * side, ax * side];
    if (m.mark.locked && m.mark.k > 0 && plan === 'flit' && !dash) {
      spend(S.flit.cost);
      const a = rng() * Math.PI * 2;
      dash = { x: Math.sin(a), z: Math.cos(a), t: S.flit.seconds };
      up = S.flit.shieldFor * 0; // (its own shield would only flatter him)
      plan = null;
    }
    if (plan === 'shield' && m.phase === 'windup' && m.t < 0.5) {
      spend(S.shield.least);
      up = 1.4;
      plan = null;
    }
    up = Math.max(0, up - dt);
    const n = Math.hypot(ax, az) || 1;
    let sx = (ax / n) * speed + vx;
    let sz = (az / n) * speed + vz;
    vx *= Math.exp(-5 * dt);
    vz *= Math.exp(-5 * dt);
    if (dash) {
      sx = (dash.x * S.flit.metres) / S.flit.seconds;
      sz = (dash.z * S.flit.metres) / S.flit.seconds;
      if ((dash.t -= dt) <= 0) dash = null;
    }
    const low = wander ? 38 : 44.6;
    const nx = tom.x + sx * dt;
    const nz = Math.max(low, Math.min(60.5, tom.z + sz * dt));
    const wall = nz < 44.4 ? 2 : 8.6;
    if (Math.abs(nx) > wall || nz === low || nz === 60.5) side = -side;
    tom.x = Math.max(-wall, Math.min(wall, nx));
    tom.z = nz;
    if (tom.hp > 0 && tom.hp < 45 && heal > 0 && m.phase !== 'windup') {
      tom.hp += heal; // what he carries, the once
      heal = 0;
      gunT = Math.max(gunT, 1.2);
    }
    // His gun.
    gunT -= dt;
    if (gunT <= 0 && !dash && !m.hidden && inLair(tom.z)) {
      if (mag === 0) {
        mag = W.magSize;
        gunT = W.reloadStyle === 'single' ? W.reloadSeconds * W.magSize : W.reloadSeconds;
      } else {
        mag--;
        gunT = W.fireInterval;
        if (rng() < hits) {
          const off = Math.min(1, Math.max(0, (d - W.falloffStart) / Math.max(1, W.falloffEnd - W.falloffStart)));
          const land = W.pellets > 1 ? 0.65 : 1;
          m.hit(W.damage * W.pellets * land * (1 - off * (1 - W.falloffMin)) * (rng() < heads ? 2 : 1));
        }
      }
    }
    out.minZ = Math.min(out.minZ, m.z);
    out.maxZ = Math.max(out.maxZ, m.z);
    out.wide = Math.max(out.wide, Math.abs(m.x));
    const kept = lairPoint(m.x, m.z, M.radius);
    if (Math.hypot(kept.x - m.x, kept.z - m.z) > 0.01) out.astray = { x: m.x, z: m.z, at: now };
  }
  return { ...out, t, won: !m.alive, hp: tom.hp, charge: tom.charge };
}
