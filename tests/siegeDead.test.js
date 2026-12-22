// Dec 22: the mega night's three new kinds of the dead (ai/SiegeDead.js): riot dead, throwers, Hollows.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { makeMap, makeGround, config } from './mapFixture.js';
import { SiegeDead, panelFor } from '../src/ai/SiegeDead.js';
import { flightSeconds, lobAt, leadPoint } from '../src/ai/siegeFire.js';
import { EnemyManager } from '../src/ai/EnemyManager.js';
import { EventBus } from '../src/core/EventBus.js';
import { Rng } from '../src/core/Rng.js';
import { SpatialGrid } from '../src/world/SpatialGrid.js';
import { stationLayout, zoneOf } from '../src/base/stationLayout.js';
import { StationState, passable } from '../src/base/StationState.js';
import { routeTo } from '../src/base/siegeRouting.js';
import { TowerSniper } from '../src/base/TowerSniper.js';
import { AlienShield } from '../src/combat/AlienShield.js';
import { Combat } from '../src/combat/Combat.js';
import { Weapons } from '../src/player/Weapons.js';

const S = config.siegeDead;
const DT = 1 / 30;
const FLAT = { heightAt: () => 0, undergrowthAt: () => 0, clamp: () => {}, rayDistance: (o, d, max) => max };

// A field with nothing in it, Tom at (0, 0). home: the station from a real map (its layout and defences; no walls or
// trees), him in its yard.
function world({ home = false, level = 1, colliders = [] } = {}) {
  const bus = new EventBus();
  bus.init();
  const map = makeMap(1234);
  const ground = home ? makeGround(1234) : { ...FLAT };
  const grid = new SpatialGrid(config.world.colliderCellSize);
  for (const c of colliders) grid.insert(c);
  const enemies = new EnemyManager(config, new Rng(5), bus, { map, ground, variantMixAt: () => ({ citizen: 1 }) });
  enemies.init(grid);
  enemies.setLevel(level);
  const broke = [];
  let station = null;
  if (home) {
    const layout = stationLayout(map.clearings[map.homeIndex], ground, config.station.layout);
    const state = new StationState(config.station, layout);
    state.init();
    for (const s of state.segments) s.health = s.max; // (one starts the run down)
    station = { layout, state, onBreak: (b) => broke.push(b) };
    const c = layout.cabin.commsCentre;
    const siege = config.station.siege;
    enemies.station = { x: c.x, z: c.z, baseRadius: siege.baseRadius, routeRadius: siege.baseRadius + 10, reach: siege.reach, route: (fx, fz, tx, tz, out) => routeTo(layout, state, config.station, fx, fz, tx, tz, out) };
  }
  const start = home ? station.layout.at(0.2, 14) : { x: 0, z: 0 };
  const player = { position: { x: start.x, y: 0, z: start.z }, yaw: 0, platform: null, space: null, riding: null, shake: () => {}, push: (...a) => (player.pushed = a) };
  const hurt = [];
  const combat = { hurtPlayer: (damage, shake, from) => hurt.push({ damage, from }), fx: {} };
  const ducks = [];
  const sniper = { posted: home, duck: (s) => ducks.push(s) };
  const dead = new SiegeDead(config, bus);
  dead.init({ enemies, player, combat, station, sniper, colliders: grid, ground, sfx: { play: () => {} }, rng: new Rng(9) });
  dead.gap = 0;
  const seen = { get x() { return player.position.x; }, get z() { return player.position.z; }, eyeY: 1.6, daylight: 0, torchOn: true, crouched: false, sprinting: false, speed: 3, undergrowth: 0 };
  const struck = [];
  bus.on('enemy:strike', (e) => struck.push(e));
  // move(t): what Tom does each step.
  const run = (seconds, move = null, until = null) => {
    let t = 0;
    for (; t < seconds; t += DT) {
      move?.(DT, t);
      enemies.update(DT, seen);
      dead.update(DT, true);
      if (until?.()) return t;
    }
    return t;
  };
  return { bus, enemies, player, combat, hurt, ducks, sniper, station, broke, dead, run, struck, grid, ground, seen };
}

const RIFLE = config.weapons.rifle;
// A shot at the chest of `z` from `d` metres off, `round` radians round from dead ahead of it, at height y.
function shot(w, z, round, { d = 10, y = 1.6, at = 1.2, weapon = RIFLE, part = 'body', damage = 25 } = {}) {
  const a = z.facing + round;
  const from = { x: z.x + Math.sin(a) * d, y: z.y + y, z: z.z + Math.cos(a) * d };
  const on = { x: z.x + Math.sin(a) * z.hitRadius, y: z.y + at, z: z.z + Math.cos(a) * z.hitRadius };
  const before = z.health;
  w.enemies.damage(z, damage, part, weapon, on, from);
  return before - z.health;
}

describe('the riot dead', () => {
  it('stop a round on the shield from the front; not from the side, from behind, over the top or at the shins', () => {
    const w = world();
    const z = w.dead.spawn('riot', 0, 12);
    expect(z.siege).toBe('riot');
    const what = [];
    w.bus.on('enemy:shield', (e) => what.push(e.what));
    expect(shot(w, z, 0)).toBe(0);
    expect(shot(w, z, 0, { part: 'head', at: 1.62, y: 1.6 })).toBe(0); // its head's behind it too, from the ground
    expect(shot(w, z, 0.7)).toBe(0);
    expect(what).toEqual(['stopped', 'stopped', 'stopped']);
    expect(shot(w, z, Math.PI / 2)).toBe(25);
    expect(shot(w, z, Math.PI)).toBe(25);
    expect(shot(w, z, 0, { at: 0.25 })).toBe(25); // the shins
    w.dead.spawn('riot', 5, 12);
    const other = w.dead.list('riot')[1];
    expect(shot(w, other, 0, { d: 5, y: 10.6, at: 1.6 })).toBe(25); // down over it, from the tower
    expect(shot(w, other, 0, { d: 40, y: 10.6, at: 1.3 })).toBe(0); // but from the tower a good way off, no
  });

  it("take no damage from Tom's own rifle and shotgun in front, and die to them from behind", () => {
    for (const [id, shots] of [['rifle', 4], ['shotgun', 3]]) {
      const w = world();
      const z = w.dead.spawn('riot', 0, -5, { facing: 0 }); // facing him
      const g = new Weapons(config.weapons, config.aiming, config.aimAssist, config.player, new Rng(1), w.bus);
      w.enemies.living.push(z);
      g.init({}, w.enemies, w.grid, FLAT);
      g.take(id);
      g.select(g.order.indexOf(id));
      Object.assign(g, { eye: new THREE.Vector3(0, 1.65, 0), forward: new THREE.Vector3(0, -0.08, -1).normalize(), right: new THREE.Vector3(1, 0, 0), up: new THREE.Vector3(0, 1, 0) });
      const parts = [];
      w.bus.on('weapon:hit', (e) => parts.push(e.part));
      const full = z.health;
      g.fireHitscan(g.weapon);
      expect(parts.at(-1)).toBe('shield');
      expect(z.health).toBe(full);
      z.facing = Math.PI; // its back to him
      let n = 0;
      while (z.alive && n < 20) {
        z.x = z.kbX = z.kbZ = 0;
        z.z = -5;
        g.fireHitscan(g.weapon);
        n++;
      }
      expect(n).toBeLessThanOrEqual(shots);
    }
  });

  it('lose the shield to a flit or a ram for good; a blast knocks it aside for a moment', () => {
    const w = world();
    const flit = { id: 'flit', stagger: 1, knockback: 8 };
    const a = w.dead.spawn('riot', 0, 12);
    shot(w, a, 0, { weapon: flit, damage: config.alienShield.flit.damage });
    expect(a.alive).toBe(false);
    const b = w.dead.spawn('riot', 4, 12);
    let off = 0;
    w.bus.on('siege:disarmed', () => off++);
    expect(shot(w, b, 0, { weapon: { id: 'quad', stagger: 1, knockback: 5 }, damage: 30 })).toBe(30);
    w.run(DT);
    expect(off).toBe(1);
    expect(b.shield).toBe(null);
    expect(b.turnMax).toBe(null);
    expect(shot(w, b, 0)).toBe(25);
    expect(w.dead.dropped.length).toBeGreaterThanOrEqual(1);
    const c = w.dead.spawn('riot', -4, 12);
    expect(shot(w, c, 0, { weapon: { stagger: 1, knockback: 0, blast: true }, damage: 20 })).toBe(20);
    expect(shot(w, c, 0)).toBe(25); // open
    w.run(S.riot.shield.asideFor + 0.1);
    expect(c.shield.up).toBe(true);
    expect(shot(w, c, 0)).toBe(0); // up again
  });

  it('can be got round at a walk; stood in front of, it shoves him', () => {
    // Round it at 4.5 m/s, 3 m off: how far round from dead ahead of it does he get?
    const w = world();
    const z = w.dead.spawn('riot', 0, 6);
    w.run(1);
    let a = Math.atan2(w.player.position.x - z.x, w.player.position.z - z.z);
    let r = 3;
    w.player.position.x = z.x + Math.sin(a) * r;
    w.player.position.z = z.z + Math.cos(a) * r;
    let open = null;
    w.run(4, (dt, t) => {
      a += (config.player.walkSpeed / r) * dt;
      w.player.position.x = z.x + Math.sin(a) * r;
      w.player.position.z = z.z + Math.cos(a) * r;
      const to = Math.atan2(w.player.position.x - z.x, w.player.position.z - z.z) - z.facing;
      if (open === null && Math.cos(to) < Math.cos((S.riot.shield.coversDegrees * Math.PI) / 180)) open = t;
    });
    expect(open).toBeLessThan(1.6);
    // And stood still, he's shoved, thrown back.
    const v = world();
    v.dead.spawn('riot', 0, 4);
    v.run(4);
    expect(v.struck.length).toBeGreaterThan(0);
    const { hit, damage } = v.struck[0];
    expect(damage).toBeCloseTo(S.riot.body.attackDamage * v.enemies.stats.damage);
    expect(Math.hypot(hit.push.x, hit.push.z)).toBeCloseTo(S.riot.body.blow.push);
    expect(hit.push.z).toBeLessThan(0); // away from it
  });

  it('left alone on their way to the station, they turn up', () => {
    const w = world({ home: true });
    const at = w.station.layout.at(0.4, w.station.layout.radius + 30);
    const z = w.dead.spawn('riot', at.x, at.z, { mode: 'siege' });
    const t = w.run(40, null, () => Math.hypot(z.x - w.station.layout.centre.x, z.z - w.station.layout.centre.z) < w.station.layout.radius + 2);
    expect(t).toBeLessThan(25);
    expect(z.shield.up).toBe(true);
  });
});

describe('the thrower', () => {
  const T = S.thrower;

  // One out ahead of Tom in the open, and its first throw: { thrown, landed, hurt } once it's down.
  function throwAt(w, move, seconds = 14) {
    const events = {};
    w.bus.on('siege:thrown', (e) => (events.thrown ??= { ...e, orb: { ...w.dead.orbs.at(-1) } }));
    w.bus.on('siege:landed', (e) => (events.landed ??= e));
    const z = w.dead.spawn('thrower', 0, 34);
    w.run(seconds, (dt, t) => move?.(dt, t, events), () => events.landed);
    return { ...events, z };
  }

  it("throws in a slow high arc that comes down where the glow was, and hits a man who stands there", () => {
    const w = world();
    const { thrown, landed } = throwAt(w);
    expect(thrown.at).toBe('tom');
    expect([landed.x, landed.z]).toEqual([thrown.orb.tx, thrown.orb.tz]);
    expect(Math.hypot(landed.x, landed.z)).toBeLessThan(0.3);
    expect(thrown.orb.seconds).toBeCloseTo(flightSeconds(34, T), 1);
    expect(thrown.orb.seconds).toBeGreaterThan(1.8);
    // Its top's well up over the trees' lower branches.
    const p = { x: 0, y: 0, z: 0 };
    expect(lobAt(thrown.orb, thrown.orb.seconds / 2, T.flight.gravity, p).y).toBeGreaterThan(7);
    lobAt(thrown.orb, thrown.orb.seconds, T.flight.gravity, p);
    expect(p.y).toBeCloseTo(0);
    expect(w.hurt.length).toBe(1);
    expect(w.hurt[0].damage).toBeCloseTo(T.damage * w.enemies.stats.damage);
    // It burns there: he's hurt again while he stays in it, and not once he's stepped out.
    w.run(1.2);
    const burnt = w.hurt.length;
    expect(burnt).toBeGreaterThan(2);
    w.player.position.x = 4;
    w.run(1);
    expect(w.hurt.length).toBe(burnt);
    w.run(T.patch.seconds);
    expect(w.dead.patches.length).toBe(0);
  });

  it('winds up first, long enough to see, its hands alight', () => {
    const w = world();
    const z = w.dead.spawn('thrower', 0, 34);
    let thrown = 0;
    w.bus.on('siege:thrown', () => thrown++);
    w.run(10, null, () => z.lob.state === 'gather');
    const before = z.witchLit;
    const t = w.run(5, null, () => thrown);
    expect(t).toBeGreaterThan(1.5);
    expect(z.witchLit).toBeGreaterThan(before + 0.5);
  });

  it('misses a man who sidesteps once it is in the air, even one walking when it was thrown', () => {
    const still = world();
    throwAt(still, (dt, t, e) => {
      if (e.thrown) still.player.position.x += 4.5 * dt;
    });
    expect(still.hurt.length).toBe(0);
    // Walking along: it leads him, so he turns back (or stops).
    const walking = world();
    const led = throwAt(walking, (dt, t, e) => {
      walking.player.position.x += e.thrown ? -4.5 * dt : 4.5 * dt * Math.sign(Math.sin(t * 0.7) || 1);
    });
    expect(Math.abs(led.landed.x - led.thrown.x)).toBeLessThan(1e-9);
    expect(walking.hurt.length).toBe(0);
    // But not one who only walks on as he was: it lands near enough him to matter.
    const out = leadPoint(0, 0, 4.5, 0, 2.2, T.lead.walking, T.lead.most, {});
    expect(out.x).toBeGreaterThan(4);
    expect(out.x).toBeLessThanOrEqual(T.lead.most);
  });

  it("is stopped by Tom's alien shield", () => {
    const w = world();
    const combat = Object.create(Combat.prototype);
    const hits = [];
    Object.assign(w.player, { velocity: { x: 0, z: 0 } });
    Object.assign(combat, { cfg: config, bus: w.bus, player: w.player, alive: true, godMode: false, sfx: { play: () => {} }, hud: { hurt: () => {} }, health: { value: 100, cfg: config.health, takeDamage: (d) => (hits.push(d), { taken: d }) }, fx: {}, enemies: w.enemies, weapons: { targets: () => [] } });
    const shield = new AlienShield(config, w.bus);
    shield.init({ player: w.player, combat, alienQuad: { riding: false, speed: 0 } });
    shield.give();
    shield.up = true;
    w.dead.combat = combat;
    const before = shield.charge;
    throwAt(w);
    expect(hits).toEqual([]);
    expect(shield.charge).toBeLessThan(before);
  });

  it('share one gap: six of them up are no more of a hail than two', () => {
    const count = (n) => {
      const w = world();
      const at = [];
      let t = 0;
      w.bus.on('siege:thrown', () => at.push(t));
      for (let i = 0; i < n; i++) w.dead.spawn('thrower', (i - n / 2) * 5, 34);
      w.run(60, (dt) => (t += dt));
      for (let i = 1; i < at.length; i++) expect(at[i] - at[i - 1]).toBeGreaterThan(T.gap - 0.1);
      return at.length;
    };
    const one = count(1);
    const six = count(6);
    expect(one).toBeGreaterThan(4);
    expect(one).toBeLessThan(60 / T.cooldown + 2);
    expect(six).toBeLessThanOrEqual(60 / (T.gap + T.windup) + 2);
  });

  it('loses the throw if it is hit, and dies to a couple of rounds', () => {
    const w = world();
    const z = w.dead.spawn('thrower', 0, 34);
    let thrown = 0;
    w.bus.on('siege:thrown', () => thrown++);
    w.run(10, null, () => z.lob.state === 'gather' && z.lob.t > 1);
    shot(w, z, 0);
    w.run(1);
    expect(thrown).toBe(0);
    expect(z.alive).toBe(true);
    shot(w, z, 0);
    expect(z.alive).toBe(false);
  });

  it('at home: stands out among the trees, throws at the tower when Tom is no target, and Wyatt ducks', () => {
    const w = world({ home: true });
    const L = w.station.layout;
    w.player.space = 'cellar';
    const p = L.at(0.5, L.radius + 32);
    const z = w.dead.spawn('thrower', p.x, p.z);
    const at = [];
    w.bus.on('siege:thrown', (e) => at.push(e.at));
    w.run(20);
    expect(at.length).toBeGreaterThan(0);
    expect(new Set(at)).toEqual(new Set(['tower']));
    expect(w.ducks[0]).toBe(T.duckSeconds);
    expect(w.hurt.length).toBe(0);
    const r = Math.hypot(z.x - L.centre.x, z.z - L.centre.z) - L.radius;
    expect(r).toBeGreaterThan(T.out[0] - 1);
    expect(r).toBeLessThan(T.out[1] + 1);
    // Out in the yard again: at him.
    w.player.space = null;
    at.length = 0;
    w.run(20);
    expect(at).toContain('tom');
  });

  it('comes for him if he walks up to it, and goes back to throwing when he is away', () => {
    const w = world();
    const z = w.dead.spawn('thrower', 0, 34);
    w.run(0.2);
    w.player.position.z = 30;
    w.run(0.3);
    expect(z.mode).toBe('chase');
    w.player.position.z = -5;
    w.run(0.3);
    expect(z.mode).toBe('driven');
  });
});

describe('Wyatt ducking', () => {
  it('does not shoot while he is down, and gets up again', () => {
    const bus = new EventBus();
    bus.init();
    const target = { x: 0, z: 30, y: 0, alive: true, headBottom: 1.5 };
    const poses = [];
    const station = { layout: { tower: { x: 0, z: 0, height: 9 }, centre: { x: 0, z: 0 } }, placeFamily: () => {}, renderer: { family: {}, familyRenderer: { setPose: (id, p) => poses.push(p) } } };
    const s = new TowerSniper(config, bus);
    s.init({ station, enemies: { living: [target], damage: () => false }, clock: { phase: 'night' }, progress: { has: (f) => f === 'wyattRifle' || f === 'night2Done' }, fx: { tracer: () => {}, muzzleFlash: () => {} }, sfx: { play: () => {} }, dialogue: null, rng: new Rng(3), ground: FLAT });
    let shots = 0;
    bus.on('wyatt:fired', () => shots++);
    for (let t = 0; t < 12; t += DT) s.update(DT, true);
    expect(shots).toBeGreaterThan(0);
    shots = 0;
    expect(s.duck(5)).toBe(true);
    for (let t = 0; t < 4.9; t += DT) s.update(DT, true);
    expect(shots).toBe(0);
    for (let t = 0; t < 12; t += DT) s.update(DT, true);
    expect(shots).toBeGreaterThan(0);
    expect(poses).toContain('kneel');
    expect(poses.at(-1)).not.toBe('kneel');
  });
});

describe('the Hollow', () => {
  const H = S.hollow;

  function comeIn({ out = 14, bearing = 0.45 } = {}) {
    const w = world({ home: true });
    const L = w.station.layout;
    w.player.space = 'cellar'; // out of it
    const p = L.at(bearing, L.radius + out);
    const z = w.dead.spawn('hollow', p.x, p.z);
    return { w, L, z, S: w.station.state.segments };
  }

  it('walks in from the trees in about ten seconds, and takes out exactly one panel, barricade and all', () => {
    const { w, z, S: segs } = comeIn();
    const target = panelFor(w.station.layout.segments, segs, 0.45);
    segs[target].barricade.built = true;
    segs[target].barricade.health = 100;
    const arrive = w.run(60, null, () => z.tear);
    expect(arrive).toBeGreaterThan(7);
    expect(arrive).toBeLessThan(14);
    expect(segs.every((s) => !passable(s))).toBe(true);
    const tore = w.run(10, null, () => z.tore);
    expect(tore).toBeCloseTo(H.tearSeconds, 1);
    expect(segs.filter((s) => passable(s)).map((s) => segs.indexOf(s))).toEqual([target]);
    expect(w.broke.length).toBe(1);
    // On in through the hole; and that was the one.
    w.run(40);
    expect(segs.filter((s) => passable(s)).length).toBe(1);
    expect(zoneOf(w.station.layout, z.x, z.z)).toBeGreaterThanOrEqual(1);
  });

  it('from the far trees gives a fair time to bring it down', () => {
    const { w, z } = comeIn({ out: 30 });
    const t = w.run(90, null, () => z.tear);
    expect(t).toBeGreaterThan(20);
    expect(t).toBeLessThan(35);
  });

  it('reels from a flit and has to start its wind-up again', () => {
    const { w, z, S: segs } = comeIn({ out: 5 });
    w.run(30, null, () => z.tear?.t > H.tearSeconds * 0.7);
    // The real thing: Tom's ram.
    const shield = new AlienShield(config, w.bus);
    w.player.space = null;
    Object.assign(w.player.position, { x: z.x + Math.sin(z.facing), y: z.y, z: z.z + Math.cos(z.facing) });
    shield.init({ player: w.player, combat: { weapons: { targets: () => [z], applyHit: (t, d, part, weapon, at, from) => w.enemies.damage(t, d, part, weapon, at, from) }, enemies: w.enemies, fx: {}, sfx: { play: () => {} } }, alienQuad: {} });
    shield.struck = new Set();
    const before = z.health;
    expect(shield.ram()).toBe(false); // he's stopped dead by it
    expect(z.health).toBeLessThan(before);
    expect(z.alive).toBe(true);
    expect(z.tear).toBe(null);
    expect(z.state).toBe('stagger');
    Object.assign(w.player.position, w.station.layout.at(0, 5));
    w.player.space = 'cellar';
    w.run(0.9);
    expect(z.state).toBe('stagger');
    expect(segs.every((s) => !passable(s))).toBe(true);
    const again = w.run(10, null, () => z.tore);
    expect(again).toBeGreaterThan(H.tearSeconds);
  });

  it('swings at Tom, slowly, and throws him; its swing is lost to a flit too', () => {
    const w = world();
    const z = w.dead.spawn('hollow', 0, 2.6);
    expect(z.mode).not.toBe('driven');
    w.run(1, null, () => z.state === 'attack');
    const t = w.run(4, null, () => w.struck.length);
    expect(t).toBeGreaterThan(1.1);
    expect(Math.hypot(w.struck[0].hit.push.x, w.struck[0].hit.push.z)).toBeCloseTo(H.body.blow.push);
    const v = world();
    const y = v.dead.spawn('hollow', 0, 2.6);
    v.run(2, null, () => y.state === 'attack' && y.timer > 0.8);
    y.reel(1);
    v.run(0.8);
    expect(v.struck.length).toBe(0);
  });

  it('is brought down by the alien quad\'s guns well inside its walk in, and hardly at all by his rifle', () => {
    const { z } = comeIn();
    const p = config.alienQuad.plasma;
    // All its cells, a wait for them, and again.
    const n = Math.ceil(z.health / p.bolt.damage);
    const full = Math.floor((n - 1) / p.cells);
    const seconds = full * (p.cells * p.bolt.every + p.rechargeDelay + p.cells / p.recharge) + (n - full * p.cells) * p.bolt.every;
    expect(seconds).toBeGreaterThan(5);
    expect(seconds).toBeLessThan(16);
    expect(z.health / RIFLE.damage).toBeGreaterThan(40);
  });

  it('only so many at once, and its panel already down it just comes in', () => {
    const { w, z, S: segs } = comeIn();
    for (let i = 1; i < H.most; i++) expect(w.dead.spawn('hollow', z.x + i * 4, z.z)).not.toBe(null);
    expect(w.dead.spawn('hollow', z.x - 4, z.z)).toBe(null);
    w.dead.clear();
    const p = w.station.layout.at(0.45, w.station.layout.radius + 8);
    const y = w.dead.spawn('hollow', p.x, p.z);
    w.run(1);
    segs[y.panel].health = 0;
    w.run(0.1);
    expect(y.loose).toBe(true);
    w.run(30);
    expect(segs.filter((s) => passable(s)).length).toBe(1);
  });
});

describe('the slots', () => {
  it('come back ordinary once they are reused', () => {
    const w = world();
    const slots = ['riot', 'thrower', 'hollow'].map((k, i) => w.dead.spawn(k, i * 4, 20));
    expect(w.dead.list().length).toBe(3);
    w.run(1);
    for (const z of slots) z.state = 'free';
    const again = slots.map((_, i) => w.enemies.spawnZombie(i * 4, 20, { variant: 'citizen', mode: 'chase' }));
    for (const z of again) {
      expect(slots).toContain(z);
      expect(z.siege).toBe(null);
      expect(z.shield).toBe(null);
      expect(z.reel).toBe(null);
      expect(z.posed).toBe(null);
      expect(z.witchLit).toBe(0);
      expect(z.unmoved).toBe(false);
      expect(z.blow).toBe(null);
      expect(z.turnMax).toBe(null);
      expect(z.height).toBeLessThan(config.zombies.height * 1.15);
      expect(z.health).toBeCloseTo(config.zombies.health * w.enemies.stats.health);
    }
    w.run(0.5);
    expect(w.dead.list().length).toBe(0);
    expect(w.dead.all.length).toBe(0);
    for (const z of again) expect(z.alive).toBe(true);
  });

  it('clear() takes them, their fire and their shields away, and nothing else', () => {
    const w = world();
    w.dead.spawn('thrower', 0, 34);
    w.dead.spawn('riot', 4, 20);
    const other = w.enemies.spawnZombie(10, 20, { variant: 'citizen' });
    w.run(12, null, () => w.dead.orbs.length);
    w.dead.clear();
    expect(w.dead.list().length + w.dead.orbs.length + w.dead.patches.length + w.dead.dropped.length).toBe(0);
    expect(w.enemies.pool.filter((z) => z.active)).toEqual([other]);
  });
});
