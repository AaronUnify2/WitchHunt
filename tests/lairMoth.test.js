// The Mothman in the cave's last chamber (ai/lairMoth.js): his moves, one at a time, and the fight's length.
import { describe, it, expect } from 'vitest';
import { config } from '../src/config.js';
import { LairMoth, lairPoint, inLair } from '../src/ai/lairMoth.js';
import { CAVE, CAVE_SECTIONS, halfAt } from '../src/world/bigfootCaveShape.js';
import { fightTom, seeded } from './helpers/lairTom.js';

const M = config.bigfootCave.mothman;
const DT = 1 / 60;

function rig({ shielded = false, dashing = false } = {}) {
  const log = { hurt: [], gusts: 0, dark: 0, broods: 0, sounds: [] };
  const on = {
    is: { shielded, dashing },
    hurt: (damage, dir) => log.hurt.push({ damage, dir: dir && { ...dir } }),
    shielded: () => on.is.shielded,
    dashing: () => on.is.dashing,
    gust: () => log.gusts++,
    torchOut: (s) => (log.dark = s),
    sound: (n) => log.sounds.push(n),
    brood: () => log.broods++,
  };
  const m = new LairMoth(M, on, seeded(3));
  m.reset(CAVE.mothman.x, CAVE.mothman.z);
  return { m, on, log };
}

// Into a move's wind-up, as he'd choose it.
function windUp(m, move) {
  m.go(move, 'windup', M[move].windup ?? M[move].hang);
  if (move === 'drop') m.y = M.drop.y;
}

function until(m, tom, done, max = 10) {
  let t = 0;
  while (!done() && t < max) {
    m.update(DT, tom);
    t += DT;
  }
  return t;
}

describe('every move is seen coming', () => {
  const tom = { x: 0, z: 48 };
  for (const move of ['leap', 'rake', 'gust', 'drop']) {
    it(`${move}: nothing's done to Tom till its wind-up's over`, () => {
      const { m, log } = rig();
      const at = move === 'rake' ? { x: m.x, z: m.z - 3 } : tom;
      windUp(m, move);
      const wind = until(m, at, () => m.phase !== 'windup' || m.t <= DT);
      expect(wind).toBeGreaterThan(0.55);
      expect(log.hurt).toEqual([]);
      until(m, at, () => log.hurt.length > 0, 2);
      expect(log.hurt.length).toBeGreaterThan(0);
    });
  }

  it('the red on the floor follows him, then stops: off it, the leap comes down where he was', () => {
    const { m, log } = rig();
    const at = { x: 0, z: 48 };
    windUp(m, 'leap');
    until(m, at, () => m.mark.locked);
    expect(m.t).toBeLessThanOrEqual(M.lock);
    expect(m.mark).toMatchObject({ x: 0, z: 48 });
    at.x = 3.2; // about what a walk covers before it lands
    until(m, at, () => m.phase === 'recover');
    expect(log.hurt).toEqual([]);
    expect(m.x).toBeCloseTo(0, 1);
    expect(m.z).toBeCloseTo(48, 1);
  });

  it('a flit is clear of it, standing on the very spot', () => {
    const { m, on, log } = rig();
    windUp(m, 'leap');
    until(m, tom, () => m.phase === 'act');
    on.is.dashing = true;
    until(m, tom, () => m.phase === 'recover');
    expect(log.hurt).toEqual([]);
  });

  it('the leap knocks him the way it was going', () => {
    const { m, log } = rig();
    windUp(m, 'leap');
    until(m, tom, () => log.hurt.length > 0);
    expect(log.hurt[0].damage).toBe(M.leap.damage);
    expect(log.hurt[0].dir.z).toBeLessThan(-0.8);
  });
});

describe('the shield', () => {
  for (const move of ['leap', 'rake', 'drop']) {
    it(`takes a ${move}, and he's thrown off it and down`, () => {
      const { m, log } = rig({ shielded: true });
      const at = move === 'rake' ? { x: m.x, z: m.z - 3 } : { x: 0, z: 50 };
      windUp(m, move);
      until(m, at, () => m.move === 'stunned');
      expect(m.move).toBe('stunned');
      expect(m.open).toBe(true);
      expect(m.y).toBe(0);
      expect(log.hurt).toEqual([{ damage: M[move].shield, dir: null }]);
      expect(Math.hypot(m.x - at.x, m.z - at.z)).toBeGreaterThan(2);
      const down = until(m, at, () => m.move !== 'stunned');
      expect(down).toBeGreaterThan(2);
    });
  }

  it('a battery takes three or four of them, no more', () => {
    for (const move of ['leap', 'rake', 'drop']) {
      const cost = M[move].shield * config.alienShield.shield.perDamage;
      expect(cost).toBeGreaterThan(15);
      expect(config.alienShield.battery.capacity / cost).toBeLessThan(6);
    }
  });

  it('holds him in the gust; the torch goes out either way', () => {
    const { m, log } = rig({ shielded: true });
    windUp(m, 'gust');
    until(m, { x: 0, z: 48 }, () => m.phase === 'recover');
    expect(log.gusts).toBe(0);
    expect(log.dark).toBe(M.gust.torch);
    const bare = rig();
    windUp(bare.m, 'gust');
    until(bare.m, { x: 0, z: 48 }, () => bare.m.phase === 'recover');
    expect(bare.log.gusts).toBe(M.gust.beats);
  });
});

describe('hurting him', () => {
  it('his wings, shut round him, take most of it', () => {
    const { m } = rig();
    expect(m.shut).toBe(true);
    expect(m.hit(100).dealt).toBeCloseTo(100 * M.wings);
    windUp(m, 'leap');
    expect(m.hit(100).dealt).toBe(100);
  });

  it('hurt enough in one move, he breaks out of it, away from Tom', () => {
    const { m } = rig();
    const tom = { x: m.x, z: m.z - 3 };
    m.update(DT, tom);
    m.go('stunned', 'act', M.stun);
    const lots = M.breakAt * M.health;
    m.hit(lots * 0.6);
    expect(m.move).toBe('stunned');
    m.hit(lots * 0.6);
    expect(m.move).toBe('away');
    until(m, tom, () => m.move === 'stalk');
    expect(Math.hypot(m.x - tom.x, m.z - tom.z)).toBeGreaterThan(5);
  });

  it("twice he can't be hurt past a point till he's called a clutch; after the last he's quicker", () => {
    const { m, log } = rig();
    const tom = { x: 0, z: 48 };
    for (let i = 0; i < M.broodAt.length; i++) {
      windUp(m, 'leap');
      m.hit(1e6);
      expect(m.health).toBeCloseTo(M.broodAt[i] * M.health);
      expect(m.alive).toBe(true);
      expect(log.broods).toBe(i);
      expect(until(m, tom, () => log.broods === i + 1)).toBeLessThan(4);
      until(m, tom, () => m.move !== 'roar');
    }
    expect(m.quicker).toBe(true);
    expect(m.pace).toBe(M.quick);
    windUp(m, 'leap');
    expect(m.hit(1e6).killed).toBe(true);
    expect(m.alive).toBe(false);
  });
});

describe('the chamber', () => {
  const lair = CAVE_SECTIONS.find((s) => s.id === 'lair');

  it('Tom back out in the passage: he goes up over its mouth, out of sight, and drops on him as he comes in', () => {
    const { m, log } = rig();
    const tom = { x: 0, z: 40 };
    until(m, tom, () => m.hidden && m.phase === 'act');
    expect(m.y).toBeCloseTo(M.waitAt.y);
    until(m, tom, () => false, 6);
    expect(log.hurt).toEqual([]);
    expect(m.hidden).toBe(true);
    tom.z = 46;
    m.update(DT, tom);
    expect(m.move).toBe('drop');
    expect(m.phase).toBe('windup');
    until(m, tom, () => log.hurt.length > 0);
    expect(log.hurt[0].damage).toBe(M.drop.damage);
  });

  it('he never leaves it, or goes into its rock or the silk, whatever Tom does', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const f = fightTom({ seed, dodge: 0.95, hits: 0.4, heal: 1e6, wander: seed % 2 === 0 });
      expect(f.astray).toBeUndefined();
      expect(f.minZ).toBeGreaterThan(lair.z0 + 1);
      expect(f.maxZ).toBeLessThan(CAVE.cocoon.z - 1.5);
      expect(f.wide).toBeLessThanOrEqual(halfAt(50) - M.radius + 0.01);
    }
  });

  it('a point is kept in it from anywhere', () => {
    for (const [x, z] of [[0, 0], [50, 50], [-50, 500], [0, 44]]) {
      const p = lairPoint(x, z, M.radius);
      expect(inLair(p.z - M.radius)).toBe(true);
      expect(Math.abs(p.x)).toBeLessThanOrEqual(lair.half - M.radius);
    }
  });
});

describe('the fight', () => {
  const many = (o) => Array.from({ length: 24 }, (_, i) => fightTom({ ...o, seed: i + 1 }));
  const middle = (list) => list.map((f) => f.t).sort((a, b) => a - b)[list.length >> 1];

  it('is about a minute with the service rifle, and never over in seconds with the quickest guns', () => {
    const won = many({ gun: 'rifle' }).filter((f) => f.won);
    expect(won.length).toBeGreaterThan(5);
    expect(middle(won)).toBeGreaterThan(50);
    expect(middle(won)).toBeLessThan(90);
    for (const f of many({ gun: 'autoShotgun' })) expect(f.t).toBeGreaterThan(20);
  });

  it('kills a man who stands there, wind-ups and all', () => {
    for (const f of many({ dodge: 0, shield: false })) {
      expect(f.won).toBe(false);
      expect(f.t).toBeLessThan(60);
    }
  });

  it('shows all four of his moves', () => {
    const seen = {};
    for (const f of many({ gun: 'rifle' })) for (const [k, n] of Object.entries(f.moves)) seen[k] = (seen[k] ?? 0) + n;
    for (const k of ['leap', 'rake', 'gust', 'drop']) expect(seen[k]).toBeGreaterThan(10);
  });
});
