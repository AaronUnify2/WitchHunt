// The elite at the top of the mothership (encounters/shipElite.js), against the real ship: its rooms, its bolts, its
// run, its shield, the end of the fight; a whole fight for its length; and aboard, between Tom and the quad.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { config } from '../src/config.js';
import { EventBus } from '../src/core/EventBus.js';
import { AlienShield } from '../src/combat/AlienShield.js';
import { SHIP, SHIP_PLACES, SHIP_FLAGS, TOWER, Mothership } from '../src/encounters/Mothership.js';
import { EliteMind, eliteSpace, stepBolt, aimHeight } from '../src/encounters/shipElite.js';
import { stepBody } from '../src/world/towerShape.js';
import progress from '../src/data/progress.json';

const E = config.mothership.elite;
const space = eliteSpace(SHIP, TOWER);
const TOP = space.y;
const DT = 1 / 60;

const seeded = (seed) => () => {
  seed = (seed * 16807 + 7) % 2147483647;
  return seed / 2147483647;
};
const man = (x, z, more = {}) => ({ x, y: TOP, z, eye: TOP + 1.7, crouched: false, vx: 0, vz: 0, vy: 0, onGround: true, ...more });

// The fight on its feet and under way, it at (x, z), and everything it's said since.
function fight({ x = 24.5, z = 0, seed = 5 } = {}) {
  const said = [];
  const mind = new EliteMind(E, space, seeded(seed), (name, d) => said.push({ name, ...d }), config.player.radius);
  Object.assign(mind, { x, z, y: TOP, bloom: 1 });
  mind.set('duck');
  mind.duckFor = 0;
  const count = (name) => said.filter((s) => s.name === name).length;
  const run = (seconds, tom, each = () => {}) => {
    for (let t = 0; t < seconds; t += DT) {
      each(t);
      mind.step(DT, tom);
    }
  };
  // Until it does `name` (or `most` seconds).
  const until = (name, tom, each = () => {}, most = 20) => {
    const n = count(name);
    for (let t = 0; t < most; t += DT) {
      each(t);
      mind.step(DT, tom);
      if (count(name) > n) return t;
    }
    return Infinity;
  };
  return { mind, said, count, run, until };
}

// Tom's feet: the player's own step in the tower.
const PHYS = { ...config.mothership.physics, accel: config.player.acceleration, decel: config.player.deceleration, radius: config.player.radius, height: 1.8 };
const walk = (tom, wx, wz, dt = DT, jump = false) => {
  stepBody(tom, { x: wx, z: wz }, jump, dt, TOWER, PHYS);
  tom.eye = tom.y + (tom.crouched ? 1.1 : 1.7);
};
const WALK = config.player.walkSpeed;

describe('its rooms', () => {
  it('are the workshop and the hangar: not the crown, not the shaft, not the runway', () => {
    expect(space.inRooms(20, 5, TOP)).toBe(true);
    expect(space.inRooms(40, 9, TOP)).toBe(true);
    expect(space.inRooms(SHIP_PLACES.core.x, SHIP_PLACES.core.z, TOP)).toBe(false);
    expect(space.inRooms(13, 0, TOP)).toBe(false);
    expect(space.inRooms(50, 0, TOP)).toBe(false);
    expect(space.inRooms(20, 5, TOP - 9)).toBe(false);
    expect(space.free(21, 0)).toBe(false); // the lift
    for (const b of SHIP.benches) expect(space.free(b.x, b.z)).toBe(false);
    expect(space.spots.length).toBeGreaterThan(24);
    for (const s of space.spots) expect(space.free(s.x, s.z)).toBe(true);
  });

  it('can be walked from any spot to any other, round the lift and through the bay door', () => {
    for (const a of space.spots) {
      for (const b of space.spots) {
        if (a === b) continue;
        const way = space.way(a, b);
        expect(way.length).toBeGreaterThan(0);
        expect(way.at(-1)).toMatchObject({ x: b.x, z: b.z });
      }
    }
  });

  it('hold it for minutes, with Tom running all over them', () => {
    for (const seed of [3, 11, 29]) {
      const { mind, run } = fight({ seed });
      const tom = man(18, 4);
      const rand = seeded(seed * 7);
      let wish = [0, 0];
      const states = new Set();
      run(150, tom, (t) => {
        if (Math.floor(t * 1.5) !== Math.floor((t - DT) * 1.5)) {
          // About the two rooms, now and then up on the lift or back out on the crown's side.
          const a = rand() * Math.PI * 2;
          const k = rand() < 0.2 ? 0 : WALK * (rand() < 0.4 ? 1.6 : 1);
          wish = [Math.sin(a) * k, Math.cos(a) * k];
          if (tom.x < 12) wish = [WALK, 0];
          if (tom.x > 44) wish = [-WALK, 0];
          if (rand() < 0.35) mind.hit(25);
          if (mind.health < 200) mind.health = E.health; // it's to last
        }
        walk(tom, wish[0], wish[1], DT, rand() < 0.01);
        if (tom.y < TOP - 1) Object.assign(tom, man(18, 4)); // off the balcony: back up
        states.add(mind.state);
        expect(space.inRooms(mind.x, mind.z, mind.y, 0.3)).toBe(true);
        expect(mind.y).toBe(TOP);
        expect(space.free(mind.x, mind.z, 0.34)).toBe(true);
      });
      for (const s of ['go', 'aim', 'burst', 'wind', 'flit', 'hide', 'stagger']) expect([...states], s).toContain(s);
    }
  });
});

describe('its bolts', () => {
  it('come three at a time, after it has gathered them, and hit a man who stands there', () => {
    const { mind, said, count, until, run } = fight();
    mind.runT = 60;
    const tom = man(17, 0.6);
    mind.x = 24.5;
    mind.z = 3.4;
    const aimed = until('aim', tom);
    expect(aimed).toBeLessThan(3);
    expect(until('shot', tom)).toBeGreaterThan(E.burst.aim - 0.05); // the tell
    run(1.6, tom);
    expect(count('shot')).toBe(E.burst.shots);
    expect(said.filter((s) => s.name === 'hurt')).toHaveLength(E.burst.shots);
    expect(said.find((s) => s.name === 'hurt').damage).toBe(E.burst.damage);
  });

  it('miss a man who sidesteps at a walk, from any distance worth calling one', () => {
    for (const from of [22.6, 25, 31, 36]) {
      for (const way of [1, -1]) {
        const tom = man(17.2, -3 * way);
        const bolts = [];
        const { mind, count } = fight({ x: from, z: 0 });
        mind.runT = 60;
        // From where it stands, at where he is, as he goes.
        mind.facing = Math.atan2(tom.x - from, tom.z);
        for (let t = 0; t < 1.8; t += DT) {
          walk(tom, 0, way * WALK);
          if (t > 0.1 && bolts.length < 3 && t > 0.1 + bolts.length * E.burst.gap) {
            mind.fire(tom);
            bolts.push(1);
          }
          mind.stepBolts(DT, tom);
        }
        expect(count('hurt')).toBe(0);
      }
    }
  });

  it('are stopped by a bench, if he gets down behind it', () => {
    const b = SHIP.benches[0]; // its long side along the wall
    const tom = man(b.x - b.hx - 0.5, b.z, { crouched: true, eye: TOP + 1.1 });
    const { mind, count, run } = fight({ x: b.x + 6, z: b.z });
    mind.runT = 60;
    mind.facing = -Math.PI / 2;
    for (let i = 0; i < 3; i++) mind.fire(tom);
    for (let t = 0; t < 1.5; t += DT) mind.stepBolts(DT, tom);
    expect(count('bolt')).toBe(3);
    expect(count('hurt')).toBe(0);
    // Stood up, they're over it.
    Object.assign(tom, { crouched: false, eye: TOP + 1.7 });
    mind.fire(tom);
    for (let t = 0; t < 1.5; t += DT) mind.stepBolts(DT, tom);
    expect(count('hurt')).toBe(1);
    // And it doesn't stay put with a bench between them: it comes round.
    Object.assign(tom, { crouched: true, eye: TOP + 1.1 });
    run(14, tom);
    expect(count('hurt')).toBeGreaterThan(2);
  });

  it('stop at a wall', () => {
    const b = { x: 20, y: TOP + 1.3, z: 5, dx: 0, dy: 0, dz: 1, speed: 17, life: 2, r: 0.1 };
    const tom = man(20, 30);
    let r = null;
    for (let i = 0; i < 60 && !r; i++) r = stepBolt(b, tom, DT, TOWER, 0.35);
    expect(r).toBe('wall');
    expect(b.z).toBeGreaterThan(6.8);
    expect(b.z).toBeLessThan(7.05);
    expect(aimHeight({ crouched: true })).toBeLessThan(0.95); // under a bench's top
  });
});

describe('running him down', () => {
  // It, winding up at a man 8 m off with nothing between them.
  const winding = (tom, more = {}) => {
    const f = fight({ x: 40, z: 2 });
    f.mind.windUp(tom, more.runs ?? 1);
    if (more.health) f.mind.health = more.health;
    return f;
  };

  it('has a wind-up he can see coming, its line fixed just before it goes, and hits a man who stands there', () => {
    const tom = man(32, 2);
    const f = winding(tom);
    const lock = f.until('lock', tom);
    expect(lock).toBeCloseTo(E.run.wind - E.run.lock, 1);
    expect(E.run.wind).toBeGreaterThanOrEqual(0.65);
    expect(f.mind.white).toBeGreaterThan(0.95);
    expect(f.until('flit', tom)).toBeCloseTo(E.run.lock, 1);
    f.run(0.4, tom);
    expect(f.said.filter((s) => s.name === 'hurt')).toMatchObject([{ damage: E.run.damage, bolt: false }]);
    expect(f.count('open')).toBe(0);
    expect(f.mind.shield).toBe(E.shield.max); // it kept it
    expect(f.mind.x).toBeLessThan(32); // through him and on
  });

  it('misses a man who sidesteps at the lock, at a walk, and leaves itself open', () => {
    for (const way of [1, -1]) {
      const tom = man(32, 2);
      const f = winding(tom);
      f.until('lock', tom);
      f.until('open', tom, () => walk(tom, 0, way * WALK), 1);
      expect(f.count('hurt')).toBe(0);
      expect(f.count('open')).toBe(1);
      expect(f.mind.bare).toBe(true);
      expect(f.mind.health).toBe(E.health);
      // Open for about 1.3 s: what he lands then goes into it.
      let t = 0;
      for (; f.mind.state === 'open'; t += DT) f.mind.step(DT, tom);
      expect(t).toBeGreaterThan(1.2);
      expect(t).toBeLessThan(1.45);
      f.mind.hit(25);
      expect(f.mind.health).toBe(E.health - 25);
    }
  });

  it('misses a man already on the move across it at the lock, however near he is', () => {
    for (const d of [E.run.near, 3.5, 5, 9, 14]) {
      const tom = man(44 - d, 0);
      const f = fight({ x: 44, z: 2 });
      f.mind.windUp(tom, 1);
      f.until('open', tom, (t) => t > E.run.wind - 0.35 && walk(tom, 0, tom.z < 2 && d > 4 ? WALK : -WALK), 1.5);
      expect(f.count('hurt'), `${d} m`).toBe(0);
      expect(f.count('open')).toBe(1);
    }
  });

  it("follows him till the lock: stepping off early doesn't do it on its own", () => {
    const tom = man(32, 2);
    const f = winding(tom);
    f.until('lock', tom, (t) => walk(tom, 0, t < 0.25 ? WALK : 0));
    f.run(0.5, tom);
    expect(f.count('hurt')).toBe(1);
  });

  it("isn't tried through anything solid, or at him up on the lift, or from outside its rooms", () => {
    const { mind } = fight({ x: 24, z: 0 });
    expect(mind.lane(man(17.5, 0))).toBe(false); // the lift between them
    mind.z = 4;
    expect(mind.lane(man(18, 4))).toBe(true);
    expect(mind.lane(man(18, 4, { y: TOP + 1.3 }))).toBe(false);
    expect(mind.lane(man(8, 0))).toBe(false);
  });

  it('a wall ends it, open there', () => {
    const tom = man(40, 9.4);
    const f = winding(tom);
    f.until('lock', tom);
    Object.assign(tom, man(36, 5));
    f.until('open', tom, () => {}, 1);
    expect(f.count('wall')).toBe(1);
    expect(f.mind.state).toBe('open');
    expect(space.free(f.mind.x, f.mind.z, 0.34)).toBe(true);
  });
});

describe('its shield', () => {
  it('takes hits first, with no more for a head; bare, a head counts double', () => {
    const { mind } = fight();
    mind.hit(60, 'head');
    expect(mind.shield).toBe(E.shield.max - 60 / E.hit.headshotMultiplier);
    mind.shield = 0;
    mind.hit(50, 'head');
    expect(mind.health).toBe(E.health - 50);
  });

  it('refills if it is left alone, not while he keeps hitting it', () => {
    const { mind, run, count } = fight({ x: 24.5, z: 4 });
    const far = man(44, 8);
    mind.runT = 60;
    mind.hit(500);
    expect(mind.bare).toBe(true);
    let next = 0;
    run(8, far, (t) => {
      if (t < next) return;
      next = t + 1.5;
      mind.hit(1);
    });
    expect(mind.bare).toBe(true);
    run(E.shield.delay - 0.5, far);
    expect(mind.bare).toBe(true);
    run(0.6 + E.shield.refill, far);
    expect(mind.shield).toBeGreaterThan(E.shield.max * 0.9);
    expect(count('refill')).toBe(1);
  });

  it("bare, it gets out of his sight; and it won't be worn down from the crown", () => {
    const { mind, run } = fight({ x: 17.2, z: 0 });
    const crown = man(5, 0);
    mind.hit(500);
    run(1.2, crown);
    expect(space.shotClear(crown.x, crown.eye, crown.z, mind.x, TOP + 0.85, mind.z)).toBe(false);
    // Every line he gets from there, a round (the service rifle, never missing): its health hardly moves.
    let shots = 0;
    let next = 0;
    mind.health = E.health;
    run(60, crown, (t) => {
      if (t < next || !space.shotClear(crown.x, crown.eye, crown.z, mind.x, TOP + 1.3, mind.z)) return;
      shots++;
      next = t + (shots % 5 ? config.weapons.rifle.fireInterval : config.weapons.rifle.reloadSeconds);
      mind.hit(config.weapons.rifle.damage);
    });
    expect(shots).toBeGreaterThan(10);
    expect(mind.health).toBeGreaterThan(E.health * 0.8);
  });

  it("comes to the shaft's door to shoot at him out there", () => {
    const { mind, run, count } = fight({ x: 36, z: 4 });
    run(12, man(10, 0));
    expect(mind.x).toBeLessThan(20);
    expect(count('shot')).toBeGreaterThan(2);
  });

  it("bursts at once on Tom's own flit, whatever's left in it, and it's staggered", () => {
    const { mind } = fight();
    const struck = [];
    const target = { x: mind.x, y: TOP, z: mind.z, height: E.height, ...E.hit, takeHit: (amount, part, weapon) => mind.hit(amount, part, weapon.id) };
    const player = { position: { x: mind.x + 0.6, y: TOP, z: mind.z }, shake() {} };
    const shield = new AlienShield(config, new EventBus());
    shield.init({ player, combat: { weapons: { targets: () => [target], applyHit: (t, a, p, w) => (struck.push(a), t.takeHit(a, p, w)) }, sfx: null, fx: null } });
    shield.struck = new Set();
    expect(shield.ram()).toBe(false); // it's big enough to stop him
    expect(struck).toHaveLength(1);
    expect(mind.bare).toBe(true);
    expect(mind.health).toBe(E.health);
    expect(mind.state).toBe('stagger');
    const tom = man(mind.x + 2, mind.z);
    let t = 0;
    for (; mind.state === 'stagger' && t < 5; t += DT) mind.step(DT, tom);
    expect(t).toBeCloseTo(E.stagger.flit, 1);
  });

  it('shot away as it winds up, the run never comes', () => {
    const tom = man(32, 2);
    const f = fight({ x: 40, z: 2 });
    f.mind.windUp(tom, 1);
    f.run(0.3, tom);
    f.mind.hit(200);
    expect(f.mind.state).toBe('stagger');
    f.run(0.5, tom);
    expect(f.count('flit')).toBe(0);
  });
});

describe('under a third of its health', () => {
  it('is quicker, and runs him down twice in a row', () => {
    const tom = man(37, 2);
    const { mind, until, count, said } = fight({ x: 44, z: 2 });
    expect(mind.pace).toBe(1);
    mind.health = E.health * 0.3;
    expect(mind.pace).toBeLessThan(0.8);
    mind.runT = 0;
    until('wind', tom);
    expect(count('quick')).toBe(1);
    expect(said.find((s) => s.name === 'wind').seconds).toBeCloseTo(E.run.wind * E.last.quick);
    // Sidestepped, it doesn't stop to be shot: it comes round and goes again; the second leaves it open.
    let aside = 0;
    const dodge = () => {
      if (mind.state === 'wind' && mind.line.locked) aside = aside || (tom.z > 2 ? -1 : 1);
      if (mind.state === 'turn') aside = 0;
      walk(tom, 0, aside * WALK);
    };
    until('open', tom, dodge, 4);
    expect(count('hurt')).toBe(0);
    expect(count('flit')).toBe(2);
    expect(count('open')).toBe(1);
  });

  it("caught by the first, he doesn't get the second", () => {
    const tom = man(32, 2);
    const { mind, count, run } = fight({ x: 40, z: 2 });
    mind.health = E.health * 0.3;
    mind.windUp(tom, 2);
    run(1.4, tom);
    expect(count('flit')).toBe(1);
    expect(count('hurt')).toBe(1);
  });
});

// Aboard: Tom in the tower for real (encounters/Mothership.js), the elite wired in.
function aboard(flags = ['megaNightDone', 'shipEntered']) {
  const bus = new EventBus();
  const scene = new THREE.Scene();
  const set = new Set(flags);
  const extraTargets = [];
  const hurts = [];
  const bars = [];
  const interiors = {
    id: null,
    define(def) {
      this.def = def;
    },
    enter(id) {
      this.space = this.def.load(scene, -1200);
      this.id = id;
      this.def.onEnter();
      return true;
    },
    leave() {
      this.space?.dispose();
      this.id = null;
    },
  };
  const m = new Mothership(config, bus);
  const player = { position: new THREE.Vector3(100, -1200, 41), yaw: -Math.PI / 2, eyeHeight: 1.7, crouched: false, riding: null, camera: new THREE.PerspectiveCamera(), shake() {}, push(x, z) { this.pushed = [x, z]; } };
  m.init({
    scene,
    world: { ground: { heightAt: () => 0 } },
    site: { spots: { beam: { x: 100, y: 0, z: 50 } } },
    interiors,
    player,
    combat: { weapons: { extraTargets, spaceRays: new Map(), addAmmo: () => true }, hud: { pickup() {}, boss: (k, o) => bars.push([k, o]) }, hurtPlayer: (d) => hurts.push(d), inventory: {} },
    progress: { has: (f) => set.has(f), setFlag: (f, v = true) => (v ? set.add(f) : set.delete(f)) },
    notify() {},
  });
  m.rng = seeded(9);
  const put = (x, y, z) => player.position.set(100 + x, -1200 + y, 50 + z);
  const run = (seconds) => {
    for (let t = 0; t < seconds; t += DT) m.elite.update(DT, true);
  };
  return { m, bus, player, set, put, run, extraTargets, hurts, bars, elite: m.elite };
}
const QUAD = SHIP_PLACES.quad;

describe('aboard', () => {
  it("isn't there till he pulls the core; then it's between him and the quad till it's beaten", () => {
    const a = aboard();
    expect(a.m.enter()).toBe(true);
    expect(a.elite.awake).toBe(false);
    expect(a.elite.blocking).toBe(false);
    const c = SHIP_PLACES.core;
    a.put(c.x, c.y, c.z);
    a.m.takeCore();
    expect(a.elite.awake).toBe(true);
    expect(a.elite.blocking).toBe(true);
    // On the crown, looking the other way, nothing comes.
    a.player.yaw = Math.PI / 2;
    a.run(3);
    expect(a.elite.mind.state).toBe('wait');
    expect(a.extraTargets).toHaveLength(a.m.greys.length);
    expect(a.bars).toHaveLength(0);
    // Back toward the workshop: it drops in, and can be hit once it's down.
    a.player.yaw = -Math.PI / 2;
    a.put(10.8, TOP, 0);
    a.run(0.2);
    expect(a.elite.mind.state).toBe('drop');
    expect(Math.abs(a.elite.mind.x - 17.2)).toBeLessThan(0.1); // between him and the lift
    a.run(2.2);
    expect(a.extraTargets).toContain(a.elite.target);
    expect(a.elite.target.targetable).toBe(true);
    expect(a.elite.target.y).toBeCloseTo(-1200 + TOP);
    expect(a.bars.at(-1)[1]).toMatchObject({ name: E.name, owner: 'elite' });
    // The quad's not on offer while it stands; it is once it's dead.
    a.put(QUAD.x - 2, TOP, QUAD.z);
    const act = () => a.m.pick()?.key;
    expect(act()).not.toBe('quad');
    const gone = [];
    a.bus.on('ship:elite', (e) => gone.push(e));
    a.elite.kill();
    expect(gone).toHaveLength(1);
    expect(gone[0].y).toBeGreaterThan(-1200 + TOP + 1);
    expect(Math.hypot(gone[0].x - 100 - a.elite.mind.x, gone[0].z - 50 - a.elite.mind.z)).toBeLessThan(0.01);
    expect(a.set.has('shipElite')).toBe(true);
    expect(a.elite.blocking).toBe(false);
    expect(a.elite.mind.state).toBe('dying'); // on its feet yet
    expect(a.elite.target.targetable).toBe(false);
    expect(a.bars.at(-1)[0]).toBe(null);
    a.run(E.death.stand + E.death.fall + 0.2);
    expect(a.elite.mind.state).toBe('corpse');
    expect(act()).toBe('quad');
    a.m.leave();
    expect(a.elite.awake).toBe(false);
    expect(a.extraTargets).toHaveLength(a.m.greys.length);
  });

  it('is back, whole, if he dies there or leaves without beating it, and not if he has', () => {
    const a = aboard(['megaNightDone', 'shipEntered', 'shipCoreTaken']);
    a.m.enter();
    expect(a.elite.awake).toBe(true);
    a.put(10.8, TOP, 0);
    a.run(3);
    for (let i = 0; i < 2; i++) a.elite.target.takeHit(300, 'body', { id: 'rifle' }); // the shield, then it
    expect(a.elite.mind.health).toBeLessThan(E.health);
    a.elite.reset();
    expect(a.elite.mind.state).toBe('wait');
    expect(a.elite.mind.health).toBe(E.health);
    expect(a.extraTargets).toHaveLength(a.m.greys.length);
    a.m.leave();
    expect(a.elite.blocking).toBe(true);
    a.m.enter();
    expect(a.elite.awake).toBe(true);
    a.elite.kill();
    a.run(4);
    a.m.leave();
    a.m.enter();
    expect(a.elite.awake).toBe(false);
    expect(a.elite.blocking).toBe(false);
  });

  it("hurts him through the game's own door, and throws him when it runs him down", () => {
    const a = aboard(['megaNightDone', 'shipEntered', 'shipCoreTaken']);
    a.m.enter();
    a.put(17, TOP, -4.6);
    a.run(16);
    expect(a.hurts).toContain(E.burst.damage);
    expect(a.hurts).toContain(E.run.damage);
    expect(Math.hypot(...a.player.pushed)).toBeGreaterThan(8);
  });

  it("the hangar's guards leave it to him while it fights, unless they're shot", () => {
    const a = aboard(['megaNightDone', 'shipEntered', 'shipCoreTaken']);
    a.m.enter();
    a.put(18, TOP, 4);
    a.run(3);
    const guards = a.m.greys.filter((g) => g.zone === 'hangar');
    expect(guards.length).toBeGreaterThan(1);
    expect(guards.every((g) => g.seeT === Infinity)).toBe(true);
    guards[0].target.takeHit(5, 'body');
    a.run(0.1);
    expect(guards[0].seeT).not.toBe(Infinity);
    expect(guards[1].seeT).toBe(Infinity);
    a.elite.kill();
    a.run(E.death.stand + E.death.fall + 0.2);
    expect(guards.every((g) => g.seeT !== Infinity)).toBe(true);
  });

  it('an old save that has already ridden the quad out has no such thing in the way; its flag goes with the rest', () => {
    const a = aboard(['megaNightDone', 'shipEntered', 'shipCoreTaken', 'quadReturned']);
    a.m.enter();
    expect(a.elite.awake).toBe(false);
    expect(a.elite.blocking).toBe(false);
    expect(SHIP_FLAGS).toContain('shipElite');
    expect(progress.flags.map((f) => f.id)).toContain('shipElite');
    SHIP.lift.y1 = TOP + 1.3; // (that visit left it down)
  });
});

// A decent player: keeps his distance, moves when he's shot at, steps off a run about three times in four, shoots when
// he has a line and lands a bit over half: the service rifle, alien shells up close.
function playedFight(seed, { flits = 0 } = {}) {
  const DT = 1 / 30;
  const rand = seeded(seed);
  const f = fight({ x: 17.2, z: 0, seed: seed * 3 + 1 });
  const { mind } = f;
  mind.set('stand');
  const tom = man(10.5, 0);
  const rifle = config.weapons.rifle;
  const gun = config.weapons.shotgun;
  let cool = 1;
  let mag = 5;
  let shells = 4;
  let side = 1;
  let turnAt = 0;
  let sees = true;
  let taken = 0;
  let t = 0;
  let flitAt = 6;
  let findAt = 0;
  let toward = null;
  for (; mind.health > 0 && t < 300; t += DT) {
    const d = mind.distance(tom);
    const line = space.shotClear(tom.x, tom.eye, tom.z, mind.x, TOP + (mind.state === 'hide' ? 0.8 : 1.25), mind.z);
    const nx = (mind.x - tom.x) / (d || 1);
    const nz = (mind.z - tom.z) / (d || 1);
    if (t > turnAt) {
      turnAt = t + 0.7 + rand() * 1.4;
      side = rand() < 0.5 ? -1 : 1;
    }
    let wx = 0;
    let wz = 0;
    if (mind.state === 'wind') {
      if (mind.t < DT * 1.5) sees = rand() < 0.75; // does he catch this one
      if (sees && mind.t > mind.windFor - 0.35) [wx, wz] = [nz * side * WALK, -nx * side * WALK];
    } else if (tom.x < 16.2) {
      // In through the shaft's door: there's no beating it from outside.
      const wd = Math.hypot(Math.abs(tom.z) > 1.8 ? 0 : 1, tom.z) || 1;
      [wx, wz] = [((Math.abs(tom.z) > 1.8 ? 0 : 1) / wd) * WALK, (-tom.z / wd) * WALK];
    } else if (!line) {
      if (t >= findAt) {
        findAt = t + 0.3;
        toward = space.way(tom, mind)[0] ?? { x: 17.2, z: 0 };
      }
      const w = toward;
      const wd = Math.hypot(w.x - tom.x, w.z - tom.z) || 1;
      [wx, wz] = [((w.x - tom.x) / wd) * WALK, ((w.z - tom.z) / wd) * WALK];
    } else {
      const press = d > 9 || (mind.bare && d > 5) ? 0.8 : d < 4 ? -0.8 : 0;
      const across = mind.state === 'burst' || mind.bolts.some((b) => b.on) ? 1 : 0.3; // (one hand: he mostly stands to shoot)
      [wx, wz] = [(nx * press + nz * side * across) * WALK, (nz * press - nx * side * across) * WALK];
    }
    walk(tom, wx, wz, DT);
    if (tom.y < TOP - 1) Object.assign(tom, man(12, 0));
    cool -= DT;
    if (flits && line && d < 14 && !mind.bare && t > flitAt && mind.state !== 'flit') {
      flitAt = t + 60 / flits;
      mind.hit(60, 'body', 'flit');
    }
    if (line && cool <= 0 && mind.state !== 'flit') {
      const close = d < 8;
      const lands = rand() < (mind.state === 'go' ? 0.42 : 0.62);
      const part = mind.bare && rand() < 0.2 ? 'head' : 'body';
      const amount = (close ? gun.damage * gun.pellets * 1.5 * 0.7 : rifle.damage) * (part === 'head' ? E.hit.headshotMultiplier : 1);
      if (lands) mind.hit(amount, part);
      if (close) cool = --shells ? gun.fireInterval : ((shells = 4), 0.5 + 4 * gun.reloadSeconds);
      else cool = --mag ? rifle.fireInterval + 0.15 : ((mag = 5), rifle.reloadSeconds);
    }
    mind.step(DT, tom);
  }
  for (const s of f.said) if (s.name === 'hurt') taken += s.damage;
  return { seconds: t, taken, runs: f.count('wind') };
}

describe('a whole fight', () => {
  const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
  it('is about 60 to 90 seconds for a decent player, and it hurts', () => {
    const all = Array.from({ length: 36 }, (_, i) => playedFight(i * 13 + 5));
    const s = all.map((a) => a.seconds).sort((a, b) => a - b);
    expect(mean(s)).toBeGreaterThan(60);
    expect(mean(s)).toBeLessThan(90);
    expect(s[32]).toBeLessThan(140);
    expect(mean(all.map((a) => a.runs))).toBeGreaterThan(3);
    expect(mean(all.map((a) => a.taken))).toBeGreaterThan(100); // more than he has without his own shield or a bench
    // His own flit into its shield now and then: quicker, and worth the battery.
    const flits = Array.from({ length: 24 }, (_, i) => playedFight(i * 13 + 5, { flits: 3 }));
    expect(mean(flits.map((a) => a.seconds))).toBeLessThan(mean(s) - 8);
    expect(mean(flits.map((a) => a.seconds))).toBeGreaterThan(40);
  });

  it('kills a man who stands and takes it well inside half a minute', () => {
    const f = fight({ x: 17.2, z: 0 });
    const tom = man(17, -4.8);
    let hurt = 0;
    let t = 0;
    for (; hurt < 100 && t < 60; t += DT) {
      f.mind.step(DT, tom);
      hurt = f.said.filter((s) => s.name === 'hurt').reduce((a, s) => a + s.damage, 0);
    }
    expect(t).toBeLessThan(25);
  });
});
