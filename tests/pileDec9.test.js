// Dec 9 (the Act One rework, Aaron's picks; DESIGN.md "Act One enemy rework"): the Pile throws bodies behind Tom
// when he keeps off, and shows a second charge as it slams or grabs close in.
import { describe, it, expect } from 'vitest';
import { Pile } from '../src/ai/Pile.js';
import { config } from '../src/config.js';

const C = config.pile;

function fighting(bodies = 30) {
  const events = [];
  const hurt = [];
  const blasts = [];
  const spawned = [];
  const bus = { emit: (e, d) => events.push([e, d]), on: () => () => {} };
  const enemies = {
    spawnZombie: (x, z, o) => {
      const zb = { x, z, variant: o.variant, state: 'walk', get alive() { return this.state !== 'free' && this.state !== 'dead'; }, get active() { return this.state !== 'free'; } };
      spawned.push(zb);
      return zb;
    },
    brain: { chase() {} },
    alert() {},
  };
  const player = { position: { x: 0, z: 30 }, shake() {} };
  let r = 0;
  const pile = new Pile(C, bus, {
    ground: { heightAt: () => 0, clamp() {} },
    player,
    combat: { enemies, weapons: { extraTargets: [] }, hurtPlayer: (d) => hurt.push(d), sfx: null },
    explosives: { ec: {}, blast: (x, y, z, e, s) => blasts.push({ s, e }) },
    rng: () => ((r = (r * 9301 + 49297) % 233280) / 233280),
  });
  const run = (s, dt = 0.05) => {
    for (let t = 0; t < s; t += dt) pile.update(dt, true);
  };
  pile.start(0, 0, 0);
  run(C.emergeSeconds + 0.05);
  pile.bodies = bodies;
  return { pile, events, hurt, blasts, spawned, player, run };
}

describe('the Pile, Dec 9: bodies thrown behind him', () => {
  it('far off, every stage throws (the large Pile has nothing else out there)', () => {
    for (const b of [30, 15, 5]) {
      const { pile } = fighting(b);
      pile.leapCool = 99; // (the middle and small would leap some of the time)
      expect(pile.pickAttack(pile.radius + C.attacks.fling.far + 2)).toBe('fling');
    }
  });

  it('the middle Pile mixes leaps and throws far off', () => {
    const seen = new Set();
    for (let i = 0; i < 20; i++) {
      const { pile } = fighting(15);
      for (let k = 0; k < i; k++) pile.rng();
      seen.add(pile.pickAttack(pile.radius + C.attacks.fling.far + 2));
    }
    expect(seen).toEqual(new Set(['leap', 'fling']));
  });

  it('lands a few metres behind him (away from it), and it gets up and comes for him', () => {
    const { pile, player, run, spawned } = fighting(30);
    pile.attackCool = 0;
    pile.surgeCool = 99;
    const F = C.attacks.fling;
    player.position = { x: 0, z: pile.z + pile.radius + F.far + 4 };
    run(0.05);
    expect(pile.attack?.kind).toBe('fling');
    expect(pile.attack.behind).toBe(true);
    const tom = { ...player.position };
    run(F.windup + F.farFlight + 0.2);
    const body = spawned.find((z) => z.z > tom.z);
    expect(body).toBeTruthy();
    const back = body.z - tom.z;
    expect(back).toBeGreaterThanOrEqual(F.behind[0] - 0.5);
    expect(back).toBeLessThanOrEqual(F.behind[1] + 0.5);
    expect(Math.abs(body.x - tom.x)).toBeLessThanOrEqual(F.side + 0.01);
    expect(pile.loose).toContain(body);
  });

  it('not again for fling.every seconds', () => {
    const { pile } = fighting(30);
    pile.flingCool = 1;
    expect(pile.pickAttack(pile.radius + C.attacks.fling.far + 2)).toBe(null); // the large Pile: nothing else out there
  });
});

describe('the Pile, Dec 9: the bonus charge close in', () => {
  const slamming = () => {
    const r = fighting(30);
    r.pile.attackCool = 0;
    r.pile.surgeCool = 99;
    r.pile.cycleT = 0; // (no timed charge yet)
    r.player.position = { x: 0, z: r.pile.z + r.pile.radius + 2 };
    r.pile.rng = () => 0; // the first of its stage's attacks in range: the slam
    r.run(0.05);
    return r;
  };

  it('shows as it winds up a slam close in, and is a target', () => {
    const { pile } = slamming();
    expect(pile.attack?.kind).toBe('slam');
    expect(pile.bonus).toMatchObject({ kind: 'slam' });
    expect(pile.targets).toContain(pile.bonusCharge);
  });

  it('shot: a full blast (bodies off, the eyes open) at half the hurt to Tom; then none for a while', () => {
    const { pile, blasts, events } = slamming();
    const magic = pile.magic;
    const bodies = pile.bodies;
    pile.bonusCharge.takeHit();
    expect(blasts).toHaveLength(1);
    expect(blasts[0].e.playerDamage).toBeCloseTo(C.charge.blast.playerDamage * C.bonus.playerDamageScale);
    expect(pile.magic).toBe(magic - C.charge.magic);
    expect(pile.bodies).toBeLessThan(bodies);
    expect(pile.cycle).toBe('reel');
    expect(events.some(([e, d]) => e === 'pile:blast' && d.bonus)).toBe(true);
    expect(pile.bonus).toBe(null);
    expect(pile.bonusCool).toBe(C.bonus.every);
  });

  it('sinks back unshot once the slam is over', () => {
    const { pile, run } = slamming();
    run(C.attacks.slam.windup + C.attacks.slam.recover + 0.2);
    expect(pile.bonus).toBe(null);
    expect(pile.targets).not.toContain(pile.bonusCharge);
  });

  it('not from further off, nor during its cooldown', () => {
    const far = fighting(30);
    far.pile.attackCool = 0;
    far.pile.surgeCool = 99;
    far.player.position = { x: 0, z: far.pile.z + far.pile.radius + C.bonus.within + 1 };
    far.pile.attack = null;
    far.run(0.05);
    expect(far.pile.bonus).toBe(null);
    const r = fighting(30);
    r.pile.bonusCool = 5;
    r.pile.attackCool = 0;
    r.pile.surgeCool = 99;
    r.player.position = { x: 0, z: r.pile.z + r.pile.radius + 2 };
    r.pile.rng = () => 0;
    r.run(0.05);
    expect(r.pile.attack?.kind).toBe('slam');
    expect(r.pile.bonus).toBe(null);
  });
});
