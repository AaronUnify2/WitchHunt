// Dec 22: the mega night's Pile (ai/SiegePile.js): no charges and no weak spots; the bodies on it are its armour.
import { describe, it, expect } from 'vitest';
import { Pile } from '../src/ai/Pile.js';
import { SiegePile, siegePileConfig, layOver, buildings, panelAt } from '../src/ai/SiegePile.js';
import { roundBoxes, crossesBox, inBox, outOfBox } from '../src/ai/roundBoxes.js';
import { Tunnel } from '../src/encounters/Tunnel.js';
import { stationLayout, zoneOf } from '../src/base/stationLayout.js';
import { StationState } from '../src/base/StationState.js';
import { makeMap, makeGround, config } from './mapFixture.js';

const S = siegePileConfig(config);
const map = makeMap(1234);
const home = map.clearings[map.homeIndex];
const layout = stationLayout(home, makeGround(1234), config.station.layout);
const C = layout.centre;

const makeBus = () => {
  const events = [];
  const handlers = new Map();
  return {
    events,
    of: (name) => events.filter((e) => e[0] === name).map((e) => e[1]),
    emit(e, d) {
      events.push([e, d]);
      for (const h of handlers.get(e) ?? []) h(d);
    },
    on(e, h) {
      if (!handlers.has(e)) handlers.set(e, []);
      handlers.get(e).push(h);
      return () => {};
    },
  };
};

const rig = ({ cfg = config, tom = { x: C.x + 2, z: C.z + 15 }, quads = [], clearing = null } = {}) => {
  const bus = makeBus();
  const state = new StationState(config.station, layout);
  state.init();
  for (const s of state.segments) Object.assign(s, { health: s.max }); // (it starts the story with some of it down)
  const broken = [];
  const station = { layout, state, world: { home }, onBreak: (b) => broken.push(b) };
  const fallen = [];
  const enemies = {
    spawnZombie: (x, z, o) => {
      const zb = { x, z, variant: o.variant, state: 'walk', get alive() { return this.state !== 'free' && this.state !== 'dead'; }, get active() { return this.state !== 'free'; } };
      fallen.push(zb);
      return zb;
    },
    brain: { chase() {} },
    alert() {},
  };
  const hurt = [];
  const shoved = [];
  const bars = [];
  const player = { position: { x: tom.x, y: 0, z: tom.z }, shake() {}, push: (vx, vz) => shoved.push({ vx, vz }), rooted: false };
  const combat = { enemies, weapons: { extraTargets: [] }, hurtPlayer: (d, k, from) => hurt.push({ d, from }), sfx: null, hud: { boss: (f, o) => bars.push([f, o]) } };
  let r = 7;
  const pile = new SiegePile(cfg, bus, { ground: { heightAt: () => 0, clamp() {} }, player, combat, station, quads, clearing, rng: () => ((r = (r * 9301 + 49297) % 233280) / 233280) });
  const run = (s, each, dt = 0.05) => {
    for (let t = 0; t < s; t += dt) {
      pile.update(dt, true);
      if (each?.() === false) return;
    }
  };
  // Out of the trees, `a` round the fence.
  const come = (a = 0.45) => {
    const at = pile.treeline(a);
    pile.start(at.x, at.z, at.facing, { from: 'trees' });
  };
  const shoot = (n = 1, weapon = { id: 'rifle' }) => {
    for (let i = 0; i < n; i++) pile.mass.takeHit(25, 'body', weapon, null, player.position);
  };
  return { pile, bus, station, state, broken, fallen, hurt, shoved, bars, player, combat, run, come, shoot };
};

describe('config.siegePile, laid over config.pile', () => {
  it("leaves the tunnel's as it was", () => {
    const before = JSON.stringify(config.pile);
    siegePileConfig(config);
    rig().come();
    expect(JSON.stringify(config.pile)).toBe(before);
    expect(config.pile.charge).toBeTruthy();
    expect(config.pile.bonus).toBeTruthy();
    expect(config.pile.armour).toBeUndefined();
  });

  it('keeps everything it does not say, all the way down', () => {
    expect(S.charge).toBeNull();
    expect(S.bodies).toBe(config.pile.bodies);
    expect(S.attacks.grab.windup).toBe(config.pile.attacks.grab.windup);
    expect(S.attacks.slam).toEqual(config.pile.attacks.slam);
    expect(S.look.flesh).toEqual(config.pile.look.flesh);
    expect(layOver({ a: { b: 1, c: [1, 2] } }, { a: { c: [3] } })).toEqual({ a: { b: 1, c: [3] } });
  });
});

describe('its bodies are its armour', () => {
  it('a hit does a tenth with all of them on it, about what it says at half, twice that with none', () => {
    const { pile, come } = rig();
    come();
    const at = (n) => {
      pile.bodies = n;
      return pile.softness;
    };
    expect(at(30)).toBeCloseTo(0.1);
    expect(at(15)).toBeGreaterThan(0.9);
    expect(at(15)).toBeLessThan(1.2);
    expect(at(0)).toBeCloseTo(2);
    for (let n = 1; n <= 30; n++) expect(at(n)).toBeLessThan(at(n - 1));
  });

  it('about 85 rifle hits, seen at all three sizes, falling with a few still on it', () => {
    const { pile, come, shoot } = rig();
    come();
    const seen = { large: 0, medium: 0, small: 0 };
    let hits = 0;
    let left = 0;
    while (pile.alive && hits < 500) {
      seen[pile.stage]++;
      left = pile.bodies;
      shoot();
      hits++;
    }
    expect(hits).toBeGreaterThan(75);
    expect(hits).toBeLessThan(95);
    expect(left).toBeGreaterThanOrEqual(5);
    expect(left).toBeLessThanOrEqual(8);
    expect(Math.min(seen.large, seen.medium, seen.small)).toBeGreaterThanOrEqual(8);
  });

  it('a body dragged back is armour going back on', () => {
    const { pile, come } = rig();
    come();
    pile.bodies = 10;
    const soft = pile.softness;
    pile.bodies = 11;
    expect(pile.softness).toBeLessThan(soft);
  });

  it('with none left it is not dead: the heart has to be shot out', () => {
    const { pile, come, shoot } = rig();
    come();
    pile.shed(30);
    expect(pile.bodies).toBe(0);
    expect(pile.alive).toBe(true);
    expect(pile.bare).toBe(1);
    pile.magic = 1;
    shoot();
    expect(pile.phase).toBe('dead');
  });

  it('an explosion does less through them too, and knocks some off', () => {
    const { pile, come, bus } = rig();
    come();
    bus.emit('explosion', { x: pile.x, z: pile.z, radius: 4 });
    expect(pile.bodies).toBe(30 - S.dynamite.shed);
    expect(pile.magic).toBeCloseTo(100 - S.dynamite.magic * 0.1);
  });

  it('THE PILE, and no number', () => {
    const { bars, come, run } = rig();
    come();
    run(0.1);
    expect(bars.at(-1)[1]).toEqual({ name: 'THE PILE', owner: 'siegePile' });
  });
});

describe('no charges', () => {
  it('nothing of the kind in minutes of a fight', () => {
    const { pile, come, run, bus, player, shoot, fallen } = rig();
    come();
    let t = 0;
    let n = 0;
    run(240, () => {
      t += 0.05;
      player.position.x = C.x + Math.sin(t * 0.3) * 18;
      player.position.z = C.z + Math.cos(t * 0.3) * 18;
      player.position.y = 0;
      if (++n % 20 === 0) shoot();
      if (n % 100 === 0) for (const z of fallen) if (z.alive && z.pileOwner) z.state = 'dead';
      pile.magic = Math.max(pile.magic, 50); // (kept going)
      if (n % 600 === 0) pile.bodies = [30, 14, 5][(n / 600) % 3]; // (at every size)
      expect(pile.cycle).toBe('scramble');
      expect(pile.bonus).toBeNull();
      expect(pile.targets).not.toContain(pile.charge);
      expect(pile.targets).not.toContain(pile.bonusCharge);
      expect(pile.targets.some((k) => pile.seams.includes(k))).toBe(false);
    });
    expect(bus.of('pile:charge')).toHaveLength(0);
    expect(bus.of('pile:blast')).toHaveLength(0);
    expect(new Set(bus.of('pile:attack').map((e) => e.kind)).size).toBeGreaterThan(4); // (it did fight)
  });
});

describe('through the fence', () => {
  it('out of the trees, to the wire, and one panel of it goes', () => {
    for (const a of [-1.8, -1.0, 0, 0.45, 1.3, 1.8]) {
      const { pile, state, broken, bus, come, run } = rig();
      come(a);
      expect(zoneOf(layout, pile.x, pile.z)).toBe(0);
      const fromFence = Math.hypot(pile.x - C.x, pile.z - C.z) - layout.radius;
      expect(fromFence).toBeGreaterThan(6);
      run(40, () => zoneOf(layout, pile.x, pile.z) === 0 || pile.crossing !== null);
      expect(zoneOf(layout, pile.x, pile.z)).toBe(1);
      expect(state.segments.filter((s) => s.health <= 0)).toHaveLength(1);
      expect(broken).toHaveLength(1);
      const [at] = bus.of('pile:breach');
      expect(at.segment).toBe(panelAt(layout, a));
      expect(at.id).toBe('siege');
      run(30);
      expect(state.segments.filter((s) => s.health <= 0)).toHaveLength(1); // no more than the one
    }
  });

  it('winds up to it: a slam he can see coming', () => {
    const { pile, state, come, run, bus } = rig({ tom: { x: C.x - 18, z: C.z + 8 } });
    come(0.6);
    run(40, () => pile.attack?.panel === undefined);
    expect(pile.attack.kind).toBe('slam');
    expect(state.segments.every((s) => s.health > 0)).toBe(true);
    run(S.attacks.slam.windup + 0.1);
    expect(bus.of('pile:breach')).toHaveLength(1);
  });

  it('a panel already down is just walked through', () => {
    const { pile, state, broken, come, run } = rig();
    state.segments[panelAt(layout, 0.45)].health = 0;
    come(0.45);
    run(40, () => zoneOf(layout, pile.x, pile.z) === 0 || pile.crossing !== null);
    expect(zoneOf(layout, pile.x, pile.z)).toBe(1);
    expect(broken).toHaveLength(0);
  });

  it('after him wherever he goes: round the buildings, never in them, out by the hole and back', () => {
    const { pile, state, player, come, run } = rig();
    const boxes = buildings(layout);
    come();
    run(30);
    const at = (x, z) => Object.assign(player.position, { x: C.x + x, z: C.z + z });
    let was = zoneOf(layout, pile.x, pile.z);
    const near = () => {
      pile.attackCool = 9; // (walking only)
      for (const b of boxes) expect(inBox(pile.x, pile.z, b, -0.01)).toBe(false);
      const now = zoneOf(layout, pile.x, pile.z);
      if (now !== was) {
        const a = Math.atan2(pile.x - C.x, pile.z - C.z);
        const seg = state.segments[panelAt(layout, a)];
        expect(seg.health).toBe(0);
      }
      was = now;
    };
    for (const bodies of [30, 15, 4]) {
      pile.bodies = bodies;
      for (const [x, z] of [[-10, -9], [14, -8], [-22, 4], [2, 16], [40, 10], [-38, 14], [3, 15]]) {
        at(x, z);
        run(60, () => {
          pile.bodies = bodies;
          near();
          return Math.hypot(pile.x - player.position.x, pile.z - player.position.z) > pile.radius + 0.9;
        });
        expect(Math.hypot(pile.x - player.position.x, pile.z - player.position.z)).toBeLessThan(pile.radius + 1.2);
      }
    }
    expect(state.segments.filter((s) => s.health <= 0)).toHaveLength(1);
  });

  it('trees go down in front of it, and only so many', () => {
    const felled = [];
    const trees = Array.from({ length: 40 }, (_, i) => ({ x: 0, z: 0, i }));
    const clearing = { treesNear: (x, z, r, out) => { out.length = 0; trees.forEach((tree, index) => !felled.includes(index) && out.push({ tree: { x: x + (C.x - x) * 0.1, z: z + (C.z - z) * 0.1 }, index })); return out; }, fell: (i) => felled.push(i) };
    const { come, run } = rig({ clearing });
    come();
    run(5);
    expect(felled.length).toBeGreaterThan(0);
    expect(felled.length).toBeLessThanOrEqual(S.trees.max);
  });
});

describe('what he can do to it, and it to him', () => {
  // In the yard with him, `d` metres off its edge.
  const inYard = (d = 6) => {
    const R = rig({ tom: { x: C.x, z: C.z + 20 } });
    R.pile.start(C.x - 6 - 2.6 - d, C.z + 20, 0, { from: 'trees' });
    R.player.position.x = C.x - 6;
    R.pile.update(0.01, true);
    R.pile.attackCool = 99;
    return R;
  };
  const flit = (R, run) => {
    const { pile, player, bus } = R;
    const x = pile.x + pile.radius + 0.4;
    bus.emit('player:flit', { x: x + run, z: player.position.z });
    return pile.mass.takeHit(config.alienShield.flit.other, 'body', { id: 'flit' }, null, { x, z: player.position.z });
  };

  it('a flit with a run at it takes four off, and stops him', () => {
    const R = inYard();
    expect(flit(R, 8)).toBeFalsy(); // not killed: stopped by it (AlienShield.ram)
    expect(R.pile.bodies).toBe(30 - 4);
    expect(R.pile.mass.hitRadius).toBeGreaterThan(config.alienShield.flit.stoppedBy);
  });

  it('...and none from right against it', () => {
    const R = inYard();
    flit(R, 0.3);
    expect(R.pile.bodies).toBe(30);
  });

  it('a flit breaks what it was winding up to, but not the blow at the fence', () => {
    const R = inYard();
    R.pile.attack = { kind: 'slam', state: 'windup', t: 0.2, at: { x: 0, z: 0 } };
    flit(R, 8);
    expect(R.pile.attack).toBeNull();
    R.pile.attack = { kind: 'slam', state: 'windup', t: 0.2, at: { x: 0, z: 0 }, panel: 3 };
    flit(R, 8);
    expect(R.pile.attack).not.toBeNull();
  });

  it('a flit goes on through its tendrils, cutting them', () => {
    const R = inYard();
    const t = { head: { x: R.pile.x + 5, z: R.pile.z }, zombie: null, body: { x: R.pile.x + 5, z: R.pile.z }, state: 'drag', t: 0 };
    R.pile.tendrils.push(t);
    R.pile.rebuildTargets();
    expect(t.targets[0].takeHit(60, 'body', { id: 'flit' })).toBe(true);
    expect(R.pile.tendrils).toHaveLength(0);
    expect(R.fallen).toHaveLength(1); // (what it was dragging gets up)
  });

  it('either quad ridden into it knocks bodies off', () => {
    const earl = { riding: false, speed: 0, x: 0, z: 0 };
    const alien = { riding: true, speed: 14, boosting: false, x: 0, z: 0 };
    const R = rig({ quads: [earl, alien] });
    R.pile.start(C.x, C.z + 20, 0, { from: 'trees' });
    alien.x = R.pile.x + 1;
    alien.z = R.pile.z;
    R.pile.updateRam(0.05);
    expect(R.pile.bodies).toBe(30 - S.ram.shed);
    R.pile.ramCool = 0;
    R.pile.chipped = 0; // (the blow itself counts toward the next, as a shot does)
    Object.assign(alien, { speed: 25, boosting: true });
    R.pile.updateRam(0.05);
    expect(R.pile.bodies).toBe(30 - S.ram.shed - S.ram.shedBoosting);
    expect(alien.boosting).toBe(false);
  });

  it('its grab slides off the shield, and a flit tears him out of it', () => {
    const R = inYard();
    R.pile.grab = { state: 'hold', head: { ...R.player.position }, t: 0, travelled: 0 };
    R.player.rooted = true;
    expect(R.pile.tearOut()).toBe(true);
    expect(R.player.rooted).toBe(false);
    expect(R.pile.tearOut()).toBe(false);
    R.pile.grab = { state: 'hold', head: { ...R.player.position }, t: 0, travelled: 0 };
    R.player.rooted = true;
    R.combat.alienShield = { up: true };
    R.pile.updateGrab(0.05);
    expect(R.player.rooted).toBe(false);
    expect(R.hurt.at(-1).d).toBe(S.attacks.grab.shielded);
  });

  it('a wall stops all of it, and up the tower only what it throws or whips reaches him', () => {
    const R = inYard();
    const { pile, player, hurt } = R;
    Object.assign(player.position, { x: layout.cabin.x, z: layout.cabin.z });
    pile.t += 1;
    for (const how of ['slam', 'lash', 'snap', 'leap', 'contact']) pile.hurt(10, 1, how);
    expect(hurt).toHaveLength(0);
    Object.assign(player.position, { x: layout.tower.x, y: 9, z: layout.tower.z });
    player.platform = { x: 0, z: 0 };
    pile.t += 1;
    pile.hurt(10, 1, 'slam');
    pile.hurt(10, 1, 'contact');
    expect(hurt).toHaveLength(0);
    pile.hurt(10, 1, 'lash');
    expect(hurt).toHaveLength(1);
    expect(hurt[0].from).toEqual({ x: pile.x, z: pile.z });
  });

  it('none of its bodies come down in the cabin', () => {
    const R = inYard();
    R.pile.throwBody(layout.cabin.x, layout.cabin.z, 0.5, true);
    R.run(1);
    expect(R.fallen).toHaveLength(1);
    expect(zoneOf(layout, R.fallen[0].x, R.fallen[0].z)).toBeLessThan(2);
  });
});

describe('the end of it', () => {
  it('the last of them stand up, and it says when they are down', () => {
    const { pile, come, run, bus, fallen } = rig();
    come();
    pile.bodies = 7;
    expect(pile.lastStanding).toBeNull();
    pile.hurtMagic(1000);
    expect(pile.alive).toBe(false);
    expect(pile.lastStanding).toBe(7);
    run(2);
    expect(pile.lastStanding).toBe(7);
    expect(bus.of('pile:over')).toHaveLength(0);
    fallen.forEach((z) => (z.state = 'dead'));
    run(0.2);
    expect(pile.lastStanding).toBe(0);
    run(2);
    expect(bus.of('pile:over')).toHaveLength(1);
    expect(bus.of('pile:over')[0].id).toBe('siege');
  });

  it('stops with him, and can come again', () => {
    const { pile, come, bus, bars } = rig();
    come();
    pile.update(0.05, true);
    pile.bodies = 3;
    bus.emit('player:respawned');
    expect(pile.alive).toBe(false);
    expect(bars.at(-1)[0]).toBeNull();
    come();
    expect(pile.alive).toBe(true);
    expect(pile.bodies).toBe(30);
  });
});

describe("it isn't the tunnel's", () => {
  it("nothing that waits on the tunnel's Pile answers for it", () => {
    const R = rig();
    const flags = new Set(['night2Done', 'tunnelCall', 'tunnelSeen']);
    new Tunnel(config, R.bus).init({ progress: { has: (f) => flags.has(f), setFlag: (f) => flags.add(f) }, pile: null });
    R.come();
    R.pile.hurtMagic(1000);
    const pileEvents = R.bus.events.filter(([n]) => n.startsWith('pile:'));
    expect(pileEvents.map(([n]) => n)).toContain('pile:dead');
    for (const [, d] of pileEvents) expect(d.id).toBe('siege');
    expect(flags.has('tunnelCleared')).toBe(false);
    R.bus.emit('pile:dead', { x: 0, z: 0 }); // the tunnel's own
    expect(flags.has('tunnelCleared')).toBe(true);
  });

  it("the tunnel's says nothing of the kind", () => {
    const bus = makeBus();
    const pile = new Pile(config.pile, bus, { ground: { heightAt: () => 0 }, player: { position: { x: 0, z: 9 }, shake() {} }, combat: { weapons: { extraTargets: [] } } });
    pile.start(0, 0, 0);
    expect(bus.events[0]).toEqual(['pile:emerge', { x: 0, z: 0 }]);
    expect(pile.softness).toBe(1);
  });
});

describe('round the buildings (roundBoxes)', () => {
  const box = { x0: -4, x1: 4, z0: -3, z1: 3 };
  it('straight there with nothing in the way; by a corner if there is', () => {
    expect(roundBoxes({ x: -10, z: 8 }, { x: 10, z: 8 }, [box], 1)).toEqual({ x: 10, z: 8 });
    const via = roundBoxes({ x: -10, z: 0.5 }, { x: 10, z: 0.5 }, [box], 1);
    expect(via).toEqual({ x: -5, z: 4 });
    expect(crossesBox(-10, 0.5, 10, 0.5, box)).toBe(true);
    expect(crossesBox(-10, 3, 10, 3, box)).toBe(false); // along its side
  });
  it('gets there, a step at a time, from anywhere to anywhere', () => {
    const boxes = [box, { x0: 6, x1: 9, z0: -8, z1: 1 }];
    const pos = { x: -9, z: -1 };
    const to = { x: 11, z: -4 };
    let n = 0;
    while (Math.hypot(pos.x - to.x, pos.z - to.z) > 0.3 && n++ < 600) {
      const g = roundBoxes(pos, to, boxes, 1.2);
      const d = Math.hypot(g.x - pos.x, g.z - pos.z) || 1;
      pos.x += ((g.x - pos.x) / d) * Math.min(d, 0.1);
      pos.z += ((g.z - pos.z) / d) * Math.min(d, 0.1);
      for (const b of boxes) outOfBox(pos, b, 0.5);
    }
    expect(n).toBeLessThan(600);
  });
});
