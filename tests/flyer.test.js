import { describe, it, expect } from 'vitest';
import { config } from '../src/config.js';
import { steerTo, circlePoint, passEnd, climbEnd, nextMove, passedWithin } from '../src/ai/flyerPath.js';
import { Flyer } from '../src/ai/Flyer.js';
import { rayEnemiesAll } from '../src/combat/hitscan.js';

const f = config.spikes.flyer;

describe('The flyer spike (Session 22): its flight', () => {
  it('steers round toward a target and reaches it', () => {
    const p = { x: 0, y: 20, z: 0 };
    const v = { x: f.circleSpeed, y: 0, z: 0 }; // heading east
    const target = { x: 0, y: 2, z: 40 }; // south and down
    let d = Infinity;
    for (let i = 0; i < 600 && d > f.strikeRange; i++) d = steerTo(p, v, target, f.diveSpeed, f.steer * 1.6, 1 / 60);
    expect(d).toBeLessThan(f.strikeRange);
  });

  it('turns gradually, not in a snap', () => {
    const p = { x: 0, y: 0, z: 0 };
    const v = { x: 10, y: 0, z: 0 };
    steerTo(p, v, { x: -100, y: 0, z: 0 }, 10, f.steer, 1 / 60);
    expect(v.x).toBeGreaterThan(8); // still mostly going the old way after one frame
  });

  it('a pass goes over Tom and carries on past him', () => {
    const end = passEnd({ x: -50, y: 20, z: 0 }, 0, 0, 0, f.flyoverPast, f.flyoverHeight);
    expect(end.x).toBeCloseTo(f.flyoverPast);
    expect(end.y).toBe(f.flyoverHeight);
  });

  it('circles at its radius and climbs away after a dive', () => {
    const c = circlePoint(10, 0, 10, f.circleRadius, f.circleHeight, 1.2);
    expect(Math.hypot(c.x - 10, c.z - 10)).toBeCloseTo(f.circleRadius);
    const up = climbEnd({ x: 0, y: 1, z: 0 }, { x: 0, y: -5, z: 10 }, 0, f.climbDistance, f.circleHeight);
    expect(up.z).toBeCloseTo(f.climbDistance);
    expect(up.y).toBe(f.circleHeight);
  });

  it('works through its script and then leaves', () => {
    expect(nextMove(f.script, 0)).toBe(f.script[0]);
    expect(nextMove(f.script, f.script.length)).toBe('leave');
    expect(f.script).toContain('flyover');
    expect(f.script).toContain('dive');
  });

  it('can be shot where it flies (the hitscan finds its shape up in the air)', () => {
    const target = { x: 0, y: 12 - f.height * 0.55, z: -20, hitRadius: f.hitRadius, height: f.height, headBottom: f.headBottom, headRadius: f.headRadius };
    const origin = { x: 0, y: 1.6, z: 0 };
    const dx = 0;
    const dy = 12 - 1.6;
    const dz = -20;
    const len = Math.hypot(dx, dy, dz);
    const out = [];
    const n = rayEnemiesAll(origin, { x: dx / len, y: dy / len, z: dz / len }, [target], 100, out);
    expect(n).toBe(1);
    expect(out[0].distance).toBeLessThan(len);
  });
});

// The bug-zapper night's fight: the flyer on that encounter's tune, without its drawing.
class Bare extends Flyer {
  build() {
    this.renderer = { update() {} };
    this.gaze = { eyes() {}, off() {}, spot: (k, x, y, z, r, locked) => (this.shown = { k, x, z, locked }) };
    this.look = { facing: 0, roll: 0 };
    this.flap = this.flash = this.strikeShow = this.stand = 0;
    this.mark = { x: 0, y: 0, z: 0 };
    this.line = { x: 0, y: 0, z: 0, left: 0 };
  }
}

function fight() {
  const T = config.bugZapper.tune;
  const events = [];
  const shield = { up: false };
  const player = { position: { x: 0, y: 0, z: 0 }, dashing: false, riding: null, pushed: null, push(x, z, hop) { this.pushed = { x, z, hop }; } };
  const combat = { alienShield: shield, weapons: { extraTargets: [] }, hits: [], hurtPlayer(d) { this.hits.push(d); } };
  const flyer = new Bare(config, { emit: (e) => events.push(e) });
  flyer.init({ player, combat, sfx: { play() {} }, rng: { range: (a, b) => (a + b) / 2 }, ground: { heightAt: () => 0 } });
  flyer.send({ script: ['dive'], tune: T, unbeatable: true, at: { x: 0, y: 13, z: -31 }, first: 'dive' });
  const run = (done, max = 12) => {
    let t = 0;
    while (!done() && t < max) {
      flyer.update(1 / 60, true);
      t += 1 / 60;
    }
    return t;
  };
  return { T, flyer, player, combat, shield, events, run };
}

describe("the bug-zapper night's dives", () => {
  it('wind up first, for long enough to see, the red on the ground following Tom and then stopping', () => {
    const r = fight();
    expect(r.flyer.move).toBe('windup');
    expect(r.events).toContain('flyer:windup');
    r.player.position.x = 3;
    r.run(() => r.flyer.moveTimer < r.T.lock + 0.1);
    expect(r.flyer.mark.x).toBe(3);
    r.run(() => r.flyer.locked);
    r.player.position.x = 9;
    r.run(() => r.flyer.move === 'dive');
    expect(r.flyer.mark.x).toBe(3);
    expect(r.flyer.shown.locked).toBe(true);
    expect(r.combat.hits).toEqual([]);
  });

  it('come down the line they picked: off it, they miss', () => {
    const r = fight();
    r.run(() => r.flyer.locked);
    r.player.position.x = 4; // three quarters of a second's run
    r.run(() => r.flyer.move === 'climb');
    expect(r.combat.hits).toEqual([]);
    expect(r.player.pushed).toBeNull();
  });

  it('hurt without the shield, and carry him off his feet along the line', () => {
    const r = fight();
    r.run(() => r.combat.hits.length > 0);
    expect(r.combat.hits).toEqual([r.T.strikeDamage]);
    expect(r.player.pushed.z).toBeGreaterThan(8); // it came from -z
    expect(r.player.pushed.hop).toBeGreaterThan(0);
    expect(r.flyer.move).toBe('climb');
  });

  it("on a machine, he's knocked out of the seat, shield or no shield", () => {
    const r = fight();
    let out = 0;
    r.shield.up = true;
    r.player.riding = { eject: () => { out++; r.player.riding = null; } };
    r.run(() => r.combat.hits.length > 0);
    expect(out).toBe(1);
    expect(r.combat.hits).toEqual([r.T.strikeDamage]);
  });

  it('stop dead on the shield: thrown off it, down close by, and stunned for a few seconds', () => {
    const r = fight();
    r.shield.up = true;
    r.run(() => r.flyer.move === 'thrown');
    expect(r.combat.hits).toEqual([r.T.shieldStrike]); // (the shield's to take: a good part of a battery)
    const cost = (r.T.shieldStrike * config.alienShield.shield.perDamage) / config.alienShield.battery.capacity;
    expect(cost).toBeGreaterThan(0.2);
    expect(cost).toBeLessThan(0.5);
    expect(r.player.pushed).toBeNull();
    r.run(() => r.flyer.move === 'stunned');
    const off = Math.hypot(r.flyer.p.x, r.flyer.p.z);
    expect(off).toBeGreaterThan(2);
    expect(off).toBeLessThan(9);
    expect(r.flyer.p.y).toBe(0);
    expect(r.flyer.target.targetable).toBe(true);
    const down = r.run(() => r.flyer.move !== 'stunned');
    expect(down).toBeCloseTo(r.T.stunSeconds, 1);
    expect(r.flyer.move).toBe('climb');
  });

  it('a flit is clear of them', () => {
    const r = fight();
    r.run(() => r.flyer.move === 'dive');
    r.player.dashing = true;
    r.flyer.update(1 / 60, true);
    expect(r.flyer.target.noRam).toBe(true);
    r.run(() => r.flyer.move === 'climb');
    expect(r.combat.hits).toEqual([]);
  });

  it("go by when he can't be got at (indoors)", () => {
    const r = fight();
    r.flyer.canDive = () => false;
    r.flyer.begin('dive');
    expect(r.flyer.move).toBe('flyover');
  });

  it("don't skip over him between frames", () => {
    expect(passedWithin({ x: 0, y: 0, z: -5 }, { x: 0, y: 0, z: 5 }, 0.5, 0, 0, 1)).toBe(true);
    expect(passedWithin({ x: 0, y: 0, z: -5 }, { x: 0, y: 0, z: -3 }, 0, 0, 0, 1)).toBe(false);
  });
});
