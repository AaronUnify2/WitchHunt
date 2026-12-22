// Part Two (docs/PART_TWO_PLAN.md): the pieces of the ship and the way home that work without the whole game.
import { describe, it, expect } from 'vitest';
import { config } from '../src/config.js';
import { AlienShield, hookTarget, worthOf } from '../src/combat/AlienShield.js';
import { Player } from '../src/player/Player.js';
import { ShipGuard } from '../src/encounters/shipGuard.js';
import { towerShape } from '../src/world/towerShape.js';
import { buildShipTower, LEVELS } from '../src/world/mothershipTower.js';
import { towStep } from '../src/world/Terminal.js';
import { STORY_POINTS, laterFlags } from '../src/debug/storyStart.js';
import progress from '../src/data/progress.json';

const S = config.alienShield;

describe('experience (the band drinks what he kills)', () => {
  it('pays more for the harder ones', () => {
    const w = (z) => worthOf(z, S.drink);
    expect(w({})).toBe(S.drink.zombie);
    expect(w({ siege: 'hollow' })).toBeGreaterThan(w({ siege: 'thrower' }));
    expect(w({ siege: 'thrower' })).toBeGreaterThan(w({ siege: 'riot' }));
    expect(w({ siege: 'riot' })).toBeGreaterThan(w({}));
    expect(S.drink.elite).toBeGreaterThan(S.drink.grey);
  });

  it('three upgrades, each dearer; the ship pays for the first (the elite tops it up), the mega night for the second', () => {
    expect(S.upgrades.length).toBe(3);
    expect(S.prices.length).toBe(3);
    for (let i = 1; i < 3; i++) expect(S.prices[i]).toBeGreaterThan(S.prices[i - 1]);
    const night = config.megaNight.waves.reduce((n, w) => n + (w.dead ?? 0) * S.drink.zombie + (w.riot ?? 0) * S.drink.riot + (w.throwers ?? 0) * S.drink.thrower + (w.hollows ?? 0) * S.drink.hollow + (w.screamers ?? 0) * S.drink.screamer, 0);
    expect(night).toBeGreaterThan(S.prices[1] * 2); // (some of it goes into the battery)
  });
});

describe('the band', () => {
  const band = () => {
    const s = new AlienShield(config, { emit() {}, on: () => () => {} });
    s.combat = { weapons: {} };
    return s;
  };
  it('comes off the guard part full; what he kills fills it, and past full is experience', () => {
    const s = band();
    s.kill(0, 0, 0, 50); // (nothing without it)
    expect(s.xp).toBe(0);
    s.take(0.5);
    expect(s.fraction).toBe(0.5);
    s.drink(30);
    expect([s.fraction, s.xp]).toEqual([0.8, 0]);
    s.drink(30);
    expect([s.fraction, s.xp]).toEqual([1, 10]);
  });
  it('buys any of the three in any order, each time for the next price', () => {
    const s = band();
    s.take(1);
    expect(s.buy('flit')).toBe(false);
    for (const [i, id] of ['flit', 'hook', 'shield'].entries()) {
      s.fill();
      s.drink(S.prices[i]);
      expect(s.canBuy).toBe(true);
      expect(s.buy(id)).toBe(true);
      expect(s.xp).toBe(0);
    }
    expect(s.price).toBeNull();
    s.drink(500);
    expect(s.xp).toBe(0);
  });
});

describe('the hook', () => {
  it('takes the tree nearest the middle of his look, in reach', () => {
    const from = { x: 0, z: 0 };
    const cs = [{ x: 0.6, z: -12, r: 0.4 }, { x: 0.1, z: -18, r: 0.4 }, { x: 5, z: -10, r: 0.4 }, { x: 0, z: -40, r: 0.4 }, { x: 0, z: -9, r: 3 }, { x: 0, z: -1, r: 0.4 }];
    expect(hookTarget(cs, from, 0, S.hook)).toMatchObject({ x: 0.1, z: -18 });
    expect(hookTarget(cs, from, Math.PI, S.hook)).toBeNull(); // nothing behind him
  });
});

const SHIP = buildShipTower();
const tower = towerShape(SHIP.solids);

describe('the dash aboard the ship', () => {
  it('runs along a deck and stops dead at its edge', () => {
    const deck = towerShape([{ kind: 'ring', x: 0, z: 0, r0: 0, r1: 5, a0: 0, a1: Math.PI * 2, y0: -0.3, y1: 0, style: 'deck' }]);
    const me = { platform: { x: 100, y: 7, z: 50, tower: deck, physics: config.mothership.physics }, cfg: config.player };
    const from = (x, to) => {
      const p = { x: 100 + to, y: 7, z: 50 };
      return { ok: Player.prototype.dashOnDeck.call(me, p, 100 + x, 50), x: p.x - 100, y: p.y };
    };
    expect(from(2, 2.3)).toMatchObject({ ok: true, y: 7 });
    const over = from(4.8, 5.6);
    expect(over.ok).toBe(false);
    expect(over.x).toBeCloseTo(4.8); // back where he was
    expect(S.flit.tower.metres).toBeLessThan(S.flit.metres);
  });
});

describe("the guard on deck 1, who has the band", () => {
  const ship = (taken = false) => {
    const flags = new Set(taken ? ['shieldTaken'] : []);
    const post = SHIP.posts.find((p) => p.zone === 'deck1' && p.role === 'guard') ?? SHIP.posts.find((p) => p.zone === 'deck1');
    const g = { zone: 'deck1', role: 'guard', x: post.x, y: post.y, z: post.z, post: { x: post.x, y: post.y, z: post.z }, health: 1, alive: true, state: 'aim' };
    const s = { greys: [g], has: (f) => flags.has(f), gate: null, setGate(on) { this.gate = on; }, toWorld: (x, z) => ({ x, z }), tower, floorY: 0, beamAt: { x: 0, z: 0 }, rng: () => 0.5, sc: config.mothership, combat: { hurts: [], hurtPlayer(d) { this.hurts.push(d); } }, player: { position: { x: 0, y: 0, z: 0 }, push() {}, shake() {} } };
    return { s, g, guard: new ShipGuard(config.mothership.guard, s) };
  };
  it('its shield takes the hits first, and the way up is shut till the band is off it', () => {
    const { s, g, guard } = ship();
    expect(s.gate).toBe(true);
    expect(g.health).toBe(config.mothership.guard.health);
    expect(guard.hit(10)).toBe(0);
    guard.hit(1000);
    expect(guard.shield).toBe(0);
    expect(guard.hit(10)).toBe(10);
    guard.died();
    expect(guard.band).toMatchObject({ x: g.x, z: g.z });
    expect(ship(true).s.gate).toBe(false);
  });
  it('leans before it flits at him, and it goes where he was: standing still is hit, stepping aside is not', () => {
    const run = (aside) => {
      const { s, g, guard } = ship();
      const spots = [0.35, -0.35, 0.25, -0.25].map((by) => ({ x: Math.sin(Math.atan2(g.x, g.z) + by) * Math.hypot(g.x, g.z), z: Math.cos(Math.atan2(g.x, g.z) + by) * Math.hypot(g.x, g.z) }));
      const at = spots.find((p) => guard.clearFloor(g, p));
      const tom = { x: at.x, y: g.y, z: at.z };
      guard.at = 99;
      guard.flitIn = 0;
      let led = 0;
      for (let t = 0; t < 3 && !(guard.dash === null && led && guard.lean <= 0); t += 1 / 60) {
        guard.step(1 / 60, tom, Math.hypot(tom.x - g.x, tom.z - g.z), {});
        if (guard.lean > 0) led += 1 / 60;
        if (guard.dash && aside) Object.assign(tom, { x: tom.x * 0.7, z: tom.z * 0.7 });
      }
      return { led, hurts: s.combat.hurts.length };
    };
    expect(run(false).led).toBeGreaterThan(config.mothership.guard.flit.lean - 0.1);
    expect(run(false).hurts).toBe(1);
    expect(run(true).hurts).toBe(0);
  });
});

describe('the way up from deck 1', () => {
  it('is shut by the field over both holes while it is on', () => {
    const y = LEVELS[2];
    const mid = (s) => { const r = (s.r0 + s.r1) / 2; const a = (s.a0 + s.a1) / 2; return [r * Math.sin(a), r * Math.cos(a)]; };
    expect(SHIP.gate.length).toBeGreaterThan(0);
    for (const s of SHIP.gate) {
      s.off = false;
      expect(towerShape(SHIP.solids).floorAt(...mid(s), y + 0.1, 0.4)).toBeCloseTo(y);
      s.off = true;
      expect(towerShape(SHIP.solids).floorAt(...mid(s), y + 0.1, 0.4)).toBeLessThan(y - 1);
    }
  });
});

describe('the trailer behind the quad', () => {
  it('keeps its length and swings round behind; a jump puts it straight behind', () => {
    const L = config.terminal.length;
    const t = { x: 0, z: 5, yaw: 0 };
    let hx = 0;
    for (let i = 0; i < 400; i++) towStep(t, (hx += 0.1), 0, -Math.PI / 2, L);
    expect(hx - t.x).toBeCloseTo(L, 1);
    expect(Math.abs(t.z)).toBeLessThan(0.1);
    towStep(t, 500, 500, 0, L);
    expect([t.x, t.z]).toEqual([500, 500 + L]);
  });
});

describe("Part Two's start points", () => {
  it('run in the new order, each on top of the one before, with flags that exist', () => {
    const ids = STORY_POINTS.map((s) => s.id);
    const order = ['junieHome', 'ufo', 'shipTop', 'shipHome', 'megaNight', 'plan', 'dozerCamp', 'dozerHome', 'cave', 'armory'];
    expect(ids.filter((i) => order.includes(i))).toEqual(order);
    const flags = new Set(progress.flags.map((f) => f.id));
    for (const id of ids) for (const f of laterFlags(id)) expect(flags.has(f) || f === 'shipElite', f).toBe(true);
    for (let i = 1; i < ids.length; i++) for (const f of laterFlags(ids[i - 1])) expect(laterFlags(ids[i])).toContain(f);
  });
});
